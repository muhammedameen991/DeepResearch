import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  clearAllDatabaseStores,
  deleteFromStore,
  deleteProjectCascadeFromDb,
  importDatabaseSnapshot,
  loadFullSnapshot,
  putInStore,
} from '../db/indexedDb';
import {
  applyPreferencesToDocument,
  loadPreferences,
  savePreferences,
} from '../db/preferences';
import type {
  ActivityLog,
  Finding,
  GraphEdge,
  GraphNode,
  Note,
  Project,
  Report,
  ReportSection,
  ResearchQuestion,
  Source,
  TimelineEvent,
  UserPreferences,
} from '../types/research';
import { generateCitation } from '../utils/citations';

export function uid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultReportSections(): ReportSection[] {
  return [
    { id: uid('sec'), key: 'abstract', title: 'Abstract', content: '', provenance: 'mixed' },
    { id: uid('sec'), key: 'introduction', title: 'Introduction', content: '', provenance: 'mixed' },
    { id: uid('sec'), key: 'research_questions', title: 'Research Questions', content: '', provenance: 'source-backed' },
    { id: uid('sec'), key: 'background', title: 'Background', content: '', provenance: 'source-backed' },
    { id: uid('sec'), key: 'findings', title: 'Findings', content: '', provenance: 'source-backed' },
    { id: uid('sec'), key: 'analysis', title: 'Analysis', content: '', provenance: 'interpretation' },
    { id: uid('sec'), key: 'limitations', title: 'Limitations', content: '', provenance: 'interpretation' },
    { id: uid('sec'), key: 'conclusion', title: 'Conclusion', content: '', provenance: 'interpretation' },
  ];
}

export function computeProjectProgress(params: {
  project: Project;
  questions: ResearchQuestion[];
  sources: Source[];
  notes: Note[];
  reports: Report[];
}): number {
  const { project, questions, sources, notes, reports } = params;
  const goals = project.goals ?? [];
  if (goals.length > 0) {
    const done = goals.filter((g) => g.completed).length;
    return Math.round((done / goals.length) * 100);
  }

  let score = 0;
  if (project.topic.trim().length > 0) score += 10;
  if (questions.length > 0) score += 15;
  if (questions.some((q) => q.status === 'resolved')) score += 15;
  if (sources.length >= 2) score += 20;
  else if (sources.length === 1) score += 10;
  if (sources.some((s) => s.reviewStatus === 'verified')) score += 15;
  if (notes.length > 0) score += 15;
  if (reports.length > 0) score += 10;
  return Math.min(100, score);
}

interface ResearchStoreValue {
  loading: boolean;
  error: string | null;
  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => void;

  projects: Project[];
  questions: ResearchQuestion[];
  sources: Source[];
  findings: Finding[];
  notes: Note[];
  graphNodes: GraphNode[];
  graphEdges: GraphEdge[];
  timelineEvents: TimelineEvent[];
  reports: Report[];
  activities: ActivityLog[];

  refreshAll: () => Promise<void>;

  createProject: (input: {
    title: string;
    topic?: string;
    description?: string;
    tags?: string[];
  }) => Promise<Project>;
  updateProject: (project: Project, activityAction?: string) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  duplicateProject: (projectId: string) => Promise<Project | null>;

  saveQuestion: (q: ResearchQuestion, isNew?: boolean) => Promise<void>;
  deleteQuestion: (q: ResearchQuestion) => Promise<void>;

  saveSource: (s: Source, isNew?: boolean) => Promise<void>;
  deleteSource: (s: Source) => Promise<void>;

  saveFinding: (f: Finding, isNew?: boolean) => Promise<void>;
  deleteFinding: (f: Finding) => Promise<void>;

  saveNote: (n: Note, isNew?: boolean) => Promise<void>;
  deleteNote: (n: Note) => Promise<void>;

  saveGraphNode: (node: GraphNode, isNew?: boolean) => Promise<void>;
  deleteGraphNode: (node: GraphNode) => Promise<void>;
  saveGraphEdge: (edge: GraphEdge) => Promise<void>;
  deleteGraphEdge: (edge: GraphEdge) => Promise<void>;

  saveTimelineEvent: (ev: TimelineEvent, isNew?: boolean) => Promise<void>;
  deleteTimelineEvent: (ev: TimelineEvent) => Promise<void>;

  saveReport: (r: Report, isNew?: boolean) => Promise<void>;
  deleteReport: (r: Report) => Promise<void>;

  importBackup: (raw: unknown, mode: 'merge' | 'replace') => Promise<{ importedProjects: number; importedRecords: number }>;
  clearAllData: () => Promise<void>;
  loadSampleProject: () => Promise<Project>;
}

const ResearchStoreContext = createContext<ResearchStoreValue | null>(null);

export const ResearchStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    const loaded = loadPreferences();
    applyPreferencesToDocument(loaded);
    return loaded;
  });

  const [projects, setProjects] = useState<Project[]>([]);
  const [questions, setQuestions] = useState<ResearchQuestion[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [graphNodes, setGraphNodes] = useState<GraphNode[]>([]);
  const [graphEdges, setGraphEdges] = useState<GraphEdge[]>([]);
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const snap = await loadFullSnapshot();
      setProjects(snap.projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
      setQuestions(snap.questions);
      setSources(snap.sources);
      setFindings(snap.findings);
      setNotes(snap.notes);
      setGraphNodes(snap.graphNodes);
      setGraphEdges(snap.graphEdges);
      setTimelineEvents(snap.timelineEvents);
      setReports(snap.reports);
      setActivities(snap.activities.sort((a, b) => b.timestamp.localeCompare(a.timestamp)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load local research database.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next);
      applyPreferencesToDocument(next);
      return next;
    });
  }, []);

  const logActivity = useCallback(
    async (
      projectId: string,
      action: string,
      entityType: ActivityLog['entityType'],
      entityTitle: string
    ) => {
      const entry: ActivityLog = {
        id: uid('act'),
        projectId,
        action,
        entityType,
        entityTitle,
        timestamp: new Date().toISOString(),
      };
      await putInStore('activities', entry);
      setActivities((prev) => [entry, ...prev].slice(0, 250));
    },
    []
  );

  const touchProject = useCallback(async (projectId: string) => {
    setProjects((prev) =>
      prev
        .map((p) => {
          if (p.id !== projectId) return p;
          const updated = { ...p, updatedAt: new Date().toISOString() };
          void putInStore('projects', updated);
          return updated;
        })
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    );
  }, []);

  const createProject = useCallback(
    async (input: { title: string; topic?: string; description?: string; tags?: string[] }) => {
      const now = new Date().toISOString();
      const project: Project = {
        id: uid('proj'),
        title: input.title.trim() || 'Untitled Research Project',
        topic: (input.topic ?? input.title).trim(),
        description: (input.description ?? '').trim(),
        status: 'active',
        favorite: false,
        tags: input.tags ?? [],
        goals: [
          { id: uid('goal'), label: 'Define primary research questions', completed: false },
          { id: uid('goal'), label: 'Collect and verify core sources', completed: false },
          { id: uid('goal'), label: 'Map key concepts and synthesize report', completed: false },
        ],
        subtopics: [],
        createdAt: now,
        updatedAt: now,
      };
      await putInStore('projects', project);
      setProjects((prev) => [project, ...prev]);
      await logActivity(project.id, 'Created research project', 'project', project.title);
      return project;
    },
    [logActivity]
  );

  const updateProject = useCallback(
    async (project: Project, activityAction?: string) => {
      const updated = { ...project, updatedAt: new Date().toISOString() };
      await putInStore('projects', updated);
      setProjects((prev) =>
        prev
          .map((p) => (p.id === updated.id ? updated : p))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      );
      if (activityAction) {
        await logActivity(updated.id, activityAction, 'project', updated.title);
      }
    },
    [logActivity]
  );

  const deleteProject = useCallback(async (projectId: string) => {
    await deleteProjectCascadeFromDb(projectId);
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    setQuestions((prev) => prev.filter((x) => x.projectId !== projectId));
    setSources((prev) => prev.filter((x) => x.projectId !== projectId));
    setFindings((prev) => prev.filter((x) => x.projectId !== projectId));
    setNotes((prev) => prev.filter((x) => x.projectId !== projectId));
    setGraphNodes((prev) => prev.filter((x) => x.projectId !== projectId));
    setGraphEdges((prev) => prev.filter((x) => x.projectId !== projectId));
    setTimelineEvents((prev) => prev.filter((x) => x.projectId !== projectId));
    setReports((prev) => prev.filter((x) => x.projectId !== projectId));
    setActivities((prev) => prev.filter((x) => x.projectId !== projectId));
  }, []);

  const duplicateProject = useCallback(
    async (projectId: string) => {
      const original = projects.find((p) => p.id === projectId);
      if (!original) return null;

      const now = new Date().toISOString();
      const newProjectId = uid('proj');
      const clonedProject: Project = {
        ...original,
        id: newProjectId,
        title: `${original.title} (Copy)`,
        favorite: false,
        goals: original.goals.map((g) => ({ ...g, id: uid('goal') })),
        subtopics: original.subtopics.map((s) => ({ ...s, id: uid('sub') })),
        createdAt: now,
        updatedAt: now,
      };
      await putInStore('projects', clonedProject);

      const sourceIdMap = new Map<string, string>();
      const clonedSources: Source[] = [];
      for (const s of sources.filter((x) => x.projectId === projectId)) {
        const nid = uid('src');
        sourceIdMap.set(s.id, nid);
        const copy: Source = { ...s, id: nid, projectId: newProjectId, createdAt: now, updatedAt: now };
        clonedSources.push(copy);
        await putInStore('sources', copy);
      }

      const questionIdMap = new Map<string, string>();
      const clonedQuestions: ResearchQuestion[] = [];
      for (const q of questions.filter((x) => x.projectId === projectId)) {
        const nid = uid('q');
        questionIdMap.set(q.id, nid);
        const copy: ResearchQuestion = {
          ...q,
          id: nid,
          projectId: newProjectId,
          linkedSourceIds: q.linkedSourceIds.map((id) => sourceIdMap.get(id) || id),
          createdAt: now,
          updatedAt: now,
        };
        clonedQuestions.push(copy);
        await putInStore('questions', copy);
      }

      const findingIdMap = new Map<string, string>();
      const clonedFindings: Finding[] = [];
      for (const f of findings.filter((x) => x.projectId === projectId)) {
        const nid = uid('find');
        findingIdMap.set(f.id, nid);
        const copy: Finding = {
          ...f,
          id: nid,
          projectId: newProjectId,
          linkedSourceIds: f.linkedSourceIds.map((id) => sourceIdMap.get(id) || id),
          linkedQuestionIds: f.linkedQuestionIds.map((id) => questionIdMap.get(id) || id),
          createdAt: now,
          updatedAt: now,
        };
        clonedFindings.push(copy);
        await putInStore('findings', copy);
      }

      const noteIdMap = new Map<string, string>();
      const clonedNotes: Note[] = [];
      for (const n of notes.filter((x) => x.projectId === projectId)) {
        const nid = uid('note');
        noteIdMap.set(n.id, nid);
        const copy: Note = {
          ...n,
          id: nid,
          projectId: newProjectId,
          linkedSourceIds: n.linkedSourceIds.map((id) => sourceIdMap.get(id) || id),
          createdAt: now,
          updatedAt: now,
        };
        clonedNotes.push(copy);
        await putInStore('notes', copy);
      }

      const nodeIdMap = new Map<string, string>();
      const clonedNodes: GraphNode[] = [];
      for (const gn of graphNodes.filter((x) => x.projectId === projectId)) {
        const nid = uid('node');
        nodeIdMap.set(gn.id, nid);
        const copy: GraphNode = {
          ...gn,
          id: nid,
          projectId: newProjectId,
          linkedSourceIds: gn.linkedSourceIds.map((id) => sourceIdMap.get(id) || id),
          linkedQuestionIds: gn.linkedQuestionIds.map((id) => questionIdMap.get(id) || id),
        };
        clonedNodes.push(copy);
        await putInStore('graphNodes', copy);
      }

      const clonedEdges: GraphEdge[] = [];
      for (const ge of graphEdges.filter((x) => x.projectId === projectId)) {
        const copy: GraphEdge = {
          ...ge,
          id: uid('edge'),
          projectId: newProjectId,
          sourceNodeId: nodeIdMap.get(ge.sourceNodeId) || ge.sourceNodeId,
          targetNodeId: nodeIdMap.get(ge.targetNodeId) || ge.targetNodeId,
        };
        clonedEdges.push(copy);
        await putInStore('graphEdges', copy);
      }

      const clonedEvents: TimelineEvent[] = [];
      for (const ev of timelineEvents.filter((x) => x.projectId === projectId)) {
        const copy: TimelineEvent = {
          ...ev,
          id: uid('ev'),
          projectId: newProjectId,
          linkedSourceIds: ev.linkedSourceIds.map((id) => sourceIdMap.get(id) || id),
          createdAt: now,
        };
        clonedEvents.push(copy);
        await putInStore('timelineEvents', copy);
      }

      const clonedReports: Report[] = [];
      for (const rep of reports.filter((x) => x.projectId === projectId)) {
        const copy: Report = {
          ...rep,
          id: uid('rep'),
          projectId: newProjectId,
          sections: rep.sections.map((s) => ({ ...s, id: uid('sec') })),
          selectedSourceIds: rep.selectedSourceIds.map((id) => sourceIdMap.get(id) || id),
          selectedNoteIds: rep.selectedNoteIds.map((id) => noteIdMap.get(id) || id),
          selectedFindingIds: rep.selectedFindingIds.map((id) => findingIdMap.get(id) || id),
          createdAt: now,
          updatedAt: now,
        };
        clonedReports.push(copy);
        await putInStore('reports', copy);
      }

      setProjects((prev) => [clonedProject, ...prev]);
      setSources((prev) => [...clonedSources, ...prev]);
      setQuestions((prev) => [...clonedQuestions, ...prev]);
      setFindings((prev) => [...clonedFindings, ...prev]);
      setNotes((prev) => [...clonedNotes, ...prev]);
      setGraphNodes((prev) => [...clonedNodes, ...prev]);
      setGraphEdges((prev) => [...clonedEdges, ...prev]);
      setTimelineEvents((prev) => [...clonedEvents, ...prev]);
      setReports((prev) => [...clonedReports, ...prev]);

      await logActivity(newProjectId, 'Duplicated project from template', 'project', clonedProject.title);
      return clonedProject;
    },
    [projects, sources, questions, findings, notes, graphNodes, graphEdges, timelineEvents, reports, logActivity]
  );

  const saveQuestion = useCallback(
    async (q: ResearchQuestion, isNew = false) => {
      const updated = { ...q, updatedAt: new Date().toISOString() };
      await putInStore('questions', updated);
      setQuestions((prev) =>
        isNew ? [updated, ...prev] : prev.map((x) => (x.id === updated.id ? updated : x))
      );
      await touchProject(updated.projectId);
      await logActivity(
        updated.projectId,
        isNew ? 'Added research question' : 'Updated research question',
        'question',
        updated.question
      );
    },
    [logActivity, touchProject]
  );

  const deleteQuestion = useCallback(
    async (q: ResearchQuestion) => {
      await deleteFromStore('questions', q.id);
      setQuestions((prev) => prev.filter((x) => x.id !== q.id));
      await logActivity(q.projectId, 'Removed research question', 'question', q.question);
    },
    [logActivity]
  );

  const saveSource = useCallback(
    async (s: Source, isNew = false) => {
      const updated: Source = {
        ...s,
        citation: s.citation.trim() || generateCitation(s, preferences.defaultCitationStyle),
        updatedAt: new Date().toISOString(),
      };
      await putInStore('sources', updated);
      setSources((prev) =>
        isNew ? [updated, ...prev] : prev.map((x) => (x.id === updated.id ? updated : x))
      );
      await touchProject(updated.projectId);
      await logActivity(
        updated.projectId,
        isNew ? 'Collected source' : 'Updated source',
        'source',
        updated.title
      );
    },
    [logActivity, preferences.defaultCitationStyle, touchProject]
  );

  const deleteSource = useCallback(
    async (s: Source) => {
      await deleteFromStore('sources', s.id);
      setSources((prev) => prev.filter((x) => x.id !== s.id));
      await logActivity(s.projectId, 'Deleted source', 'source', s.title);
    },
    [logActivity]
  );

  const saveFinding = useCallback(
    async (f: Finding, isNew = false) => {
      const updated = { ...f, updatedAt: new Date().toISOString() };
      await putInStore('findings', updated);
      setFindings((prev) =>
        isNew ? [updated, ...prev] : prev.map((x) => (x.id === updated.id ? updated : x))
      );
      await touchProject(updated.projectId);
      await logActivity(
        updated.projectId,
        isNew ? 'Recorded finding' : 'Updated finding',
        'finding',
        updated.title
      );
    },
    [logActivity, touchProject]
  );

  const deleteFinding = useCallback(
    async (f: Finding) => {
      await deleteFromStore('findings', f.id);
      setFindings((prev) => prev.filter((x) => x.id !== f.id));
      await logActivity(f.projectId, 'Deleted finding', 'finding', f.title);
    },
    [logActivity]
  );

  const saveNote = useCallback(
    async (n: Note, isNew = false) => {
      const updated = { ...n, updatedAt: new Date().toISOString() };
      await putInStore('notes', updated);
      setNotes((prev) => {
        const exists = prev.some((x) => x.id === updated.id);
        return exists ? prev.map((x) => (x.id === updated.id ? updated : x)) : [updated, ...prev];
      });
      await touchProject(updated.projectId);
      if (isNew) {
        await logActivity(updated.projectId, 'Created note', 'note', updated.title);
      }
    },
    [logActivity, touchProject]
  );

  const deleteNote = useCallback(
    async (n: Note) => {
      await deleteFromStore('notes', n.id);
      setNotes((prev) => prev.filter((x) => x.id !== n.id));
      await logActivity(n.projectId, 'Deleted note', 'note', n.title);
    },
    [logActivity]
  );

  const saveGraphNode = useCallback(
    async (node: GraphNode, isNew = false) => {
      await putInStore('graphNodes', node);
      setGraphNodes((prev) => {
        const exists = prev.some((x) => x.id === node.id);
        return exists ? prev.map((x) => (x.id === node.id ? node : x)) : [...prev, node];
      });
      if (isNew) {
        await touchProject(node.projectId);
        await logActivity(node.projectId, 'Added graph node', 'graph', node.label);
      }
    },
    [logActivity, touchProject]
  );

  const deleteGraphNode = useCallback(
    async (node: GraphNode) => {
      await deleteFromStore('graphNodes', node.id);
      const connectedEdges = graphEdges.filter(
        (e) => e.sourceNodeId === node.id || e.targetNodeId === node.id
      );
      for (const edge of connectedEdges) {
        await deleteFromStore('graphEdges', edge.id);
      }
      setGraphNodes((prev) => prev.filter((x) => x.id !== node.id));
      setGraphEdges((prev) =>
        prev.filter((e) => e.sourceNodeId !== node.id && e.targetNodeId !== node.id)
      );
      await logActivity(node.projectId, 'Removed graph node', 'graph', node.label);
    },
    [graphEdges, logActivity]
  );

  const saveGraphEdge = useCallback(
    async (edge: GraphEdge) => {
      await putInStore('graphEdges', edge);
      setGraphEdges((prev) => {
        const exists = prev.some((x) => x.id === edge.id);
        return exists ? prev.map((x) => (x.id === edge.id ? edge : x)) : [...prev, edge];
      });
      await touchProject(edge.projectId);
      await logActivity(edge.projectId, 'Connected graph nodes', 'graph', edge.label || 'relates to');
    },
    [logActivity, touchProject]
  );

  const deleteGraphEdge = useCallback(
    async (edge: GraphEdge) => {
      await deleteFromStore('graphEdges', edge.id);
      setGraphEdges((prev) => prev.filter((x) => x.id !== edge.id));
      await logActivity(edge.projectId, 'Removed graph relationship', 'graph', edge.label);
    },
    [logActivity]
  );

  const saveTimelineEvent = useCallback(
    async (ev: TimelineEvent, isNew = false) => {
      await putInStore('timelineEvents', ev);
      setTimelineEvents((prev) =>
        isNew ? [...prev, ev] : prev.map((x) => (x.id === ev.id ? ev : x))
      );
      await touchProject(ev.projectId);
      await logActivity(
        ev.projectId,
        isNew ? 'Added timeline event' : 'Updated timeline event',
        'timeline',
        ev.title
      );
    },
    [logActivity, touchProject]
  );

  const deleteTimelineEvent = useCallback(
    async (ev: TimelineEvent) => {
      await deleteFromStore('timelineEvents', ev.id);
      setTimelineEvents((prev) => prev.filter((x) => x.id !== ev.id));
      await logActivity(ev.projectId, 'Removed timeline event', 'timeline', ev.title);
    },
    [logActivity]
  );

  const saveReport = useCallback(
    async (r: Report, isNew = false) => {
      const updated = { ...r, updatedAt: new Date().toISOString() };
      await putInStore('reports', updated);
      setReports((prev) => {
        const exists = prev.some((x) => x.id === updated.id);
        return exists ? prev.map((x) => (x.id === updated.id ? updated : x)) : [updated, ...prev];
      });
      await touchProject(updated.projectId);
      if (isNew) {
        await logActivity(updated.projectId, 'Created research report', 'report', updated.title);
      }
    },
    [logActivity, touchProject]
  );

  const deleteReport = useCallback(
    async (r: Report) => {
      await deleteFromStore('reports', r.id);
      setReports((prev) => prev.filter((x) => x.id !== r.id));
      await logActivity(r.projectId, 'Deleted report', 'report', r.title);
    },
    [logActivity]
  );

  const importBackup = useCallback(
    async (raw: unknown, mode: 'merge' | 'replace') => {
      const res = await importDatabaseSnapshot(raw, mode);
      await refreshAll();
      return res;
    },
    [refreshAll]
  );

  const clearAllData = useCallback(async () => {
    await clearAllDatabaseStores();
    await refreshAll();
  }, [refreshAll]);

  // Explicit user-triggered sample starter workspace (never auto-loaded)
  const loadSampleProject = useCallback(async () => {
    const now = new Date().toISOString();
    const projectId = uid('proj');
    const proj: Project = {
      id: projectId,
      title: 'Local-First Software Architecture & Browser Storage',
      topic: 'IndexedDB, CRDTs, and offline-first web applications',
      description:
        'Comparative technical investigation into browser persistence limits, conflict resolution, and PWA caching boundaries for research tools.',
      status: 'active',
      favorite: true,
      tags: ['architecture', 'local-first', 'indexeddb', 'pwa'],
      goals: [
        { id: uid('goal'), label: 'Compare IndexedDB vs. OPFS throughput on low-RAM devices', completed: true },
        { id: uid('goal'), label: 'Document service worker cache exclusion patterns for APIs', completed: true },
        { id: uid('goal'), label: 'Synthesize architectural recommendations in final report', completed: false },
      ],
      subtopics: [
        { id: uid('sub'), title: 'Browser Storage Quotas', summary: 'Eviction policies and persistent storage APIs.', status: 'covered' },
        { id: uid('sub'), title: 'Sync & Backup Portability', summary: 'JSON snapshot portability without vendor lock-in.', status: 'in-progress' },
      ],
      createdAt: now,
      updatedAt: now,
    };

    const s1: Source = {
      id: uid('src'),
      projectId,
      title: 'Local-First Software: You Own Your Data, in spite of the Cloud',
      url: 'https://www.inkandswitch.com/local-first/',
      description: 'Foundational essay detailing seven ideals for local-first software ownership, offline availability, and longevity.',
      author: 'Martin Kleppmann, Adam Wiggins, Peter van Hardenberg, Mark McGranaghan',
      publicationDate: '2019-04-01',
      collectionDate: now.slice(0, 10),
      sourceType: 'paper',
      tags: ['local-first', 'crdt', 'ownership'],
      notes: 'Highlights offline reads/writes as primary rather than fallback.',
      summary: 'Establishes local storage as source of truth with optional sync.',
      citation: '',
      reviewStatus: 'verified',
      favorite: true,
      provider: 'Manual entry',
      createdAt: now,
      updatedAt: now,
    };
    s1.citation = generateCitation(s1, preferences.defaultCitationStyle);

    const s2: Source = {
      id: uid('src'),
      projectId,
      title: 'MDN Web Docs: Storage quotas and eviction criteria',
      url: 'https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria',
      description: 'Browser specification guide covering IndexedDB quota calculation and navigator.storage.estimate().',
      author: 'Mozilla Contributors',
      publicationDate: '2025-01-15',
      collectionDate: now.slice(0, 10),
      sourceType: 'article',
      tags: ['indexeddb', 'storage-api'],
      notes: 'Notes best-effort vs persistent storage modes.',
      summary: 'Explains origin-based quota calculation across Chromium and Firefox.',
      citation: '',
      reviewStatus: 'verified',
      favorite: false,
      provider: 'Manual entry',
      createdAt: now,
      updatedAt: now,
    };
    s2.citation = generateCitation(s2, preferences.defaultCitationStyle);

    const q1: ResearchQuestion = {
      id: uid('q'),
      projectId,
      question: 'How much structured text metadata can IndexedDB reliably hold on 8 GB RAM systems?',
      status: 'resolved',
      priority: 'high',
      answerSummary: 'IndexedDB handles tens of thousands of structured records with minimal memory overhead when queried asynchronously via object stores and indexes.',
      linkedSourceIds: [s2.id],
      createdAt: now,
      updatedAt: now,
    };

    const q2: ResearchQuestion = {
      id: uid('q'),
      projectId,
      question: 'Which backup serialization patterns best protect researchers against browser profile resets?',
      status: 'investigating',
      priority: 'medium',
      answerSummary: '',
      linkedSourceIds: [s1.id],
      createdAt: now,
      updatedAt: now,
    };

    const f1: Finding = {
      id: uid('find'),
      projectId,
      title: 'Zero-latency UI reads depend on local primary writes',
      content: 'Applications that write directly to IndexedDB avoid network blocking and remain fully responsive offline.',
      theme: 'Offline Resilience',
      claimType: 'source-backed',
      linkedSourceIds: [s1.id],
      linkedQuestionIds: [q1.id],
      createdAt: now,
      updatedAt: now,
    };

    const n1: Note = {
      id: uid('note'),
      projectId,
      title: 'Storage Architecture Notes',
      content: '## Key Architectural Takeaways\n\n- Store primary research records in **IndexedDB** (`projects`, `sources`, `notes`, `graphNodes`).\n- Keep small UI settings (`theme`, `fontFamily`) in `localStorage`.\n- Exclude `/api/*` endpoints from Service Worker caches to protect dynamic responses.',
      tags: ['architecture', 'notes'],
      linkedSourceIds: [s1.id, s2.id],
      createdAt: now,
      updatedAt: now,
    };

    const nA: GraphNode = {
      id: uid('node'),
      projectId,
      label: 'Local-First Storage',
      category: 'concept',
      description: 'Primary data lives on the user device in IndexedDB.',
      x: 240,
      y: 190,
      linkedSourceIds: [s1.id],
      linkedQuestionIds: [q2.id],
    };
    const nB: GraphNode = {
      id: uid('node'),
      projectId,
      label: 'IndexedDB Quotas',
      category: 'evidence',
      description: 'Origin-scoped asynchronous storage inspected via navigator.storage.',
      x: 520,
      y: 150,
      linkedSourceIds: [s2.id],
      linkedQuestionIds: [q1.id],
    };
    const nC: GraphNode = {
      id: uid('node'),
      projectId,
      label: 'JSON Snapshot Portability',
      category: 'method',
      description: 'Human-readable backup and restore across devices.',
      x: 430,
      y: 340,
      linkedSourceIds: [s1.id],
      linkedQuestionIds: [q2.id],
    };

    const e1: GraphEdge = {
      id: uid('edge'),
      projectId,
      sourceNodeId: nA.id,
      targetNodeId: nB.id,
      label: 'relies on',
    };
    const e2: GraphEdge = {
      id: uid('edge'),
      projectId,
      sourceNodeId: nA.id,
      targetNodeId: nC.id,
      label: 'requires',
    };

    const ev1: TimelineEvent = {
      id: uid('ev'),
      projectId,
      title: 'Ink & Switch Local-First Manifesto Published',
      date: '2019-04-01',
      description: 'Formalized the seven ideals of local-first software.',
      category: 'publication',
      linkedSourceIds: [s1.id],
      createdAt: now,
    };
    const ev2: TimelineEvent = {
      id: uid('ev'),
      projectId,
      title: 'MDN Storage Quotas Guidance Updated',
      date: '2025-01-15',
      description: 'Clarified Storage API quota estimation across modern engines.',
      category: 'milestone',
      linkedSourceIds: [s2.id],
      createdAt: now,
    };

    const sections = createDefaultReportSections();
    sections[0].content = 'This study examines local-first storage architecture for browser-based research workspaces, evaluating IndexedDB capacity and backup portability.';
    sections[4].content = 'Evidence from Kleppmann et al. (2019) and MDN storage specifications demonstrates that asynchronous IndexedDB stores support responsive offline workflows.';

    const rep: Report = {
      id: uid('rep'),
      projectId,
      title: 'Local-First Research Storage Brief',
      citationStyle: preferences.defaultCitationStyle,
      sections,
      selectedSourceIds: [s1.id, s2.id],
      selectedNoteIds: [n1.id],
      selectedFindingIds: [f1.id],
      createdAt: now,
      updatedAt: now,
    };

    await putInStore('projects', proj);
    await putInStore('sources', s1);
    await putInStore('sources', s2);
    await putInStore('questions', q1);
    await putInStore('questions', q2);
    await putInStore('findings', f1);
    await putInStore('notes', n1);
    await putInStore('graphNodes', nA);
    await putInStore('graphNodes', nB);
    await putInStore('graphNodes', nC);
    await putInStore('graphEdges', e1);
    await putInStore('graphEdges', e2);
    await putInStore('timelineEvents', ev1);
    await putInStore('timelineEvents', ev2);
    await putInStore('reports', rep);
    await logActivity(projectId, 'Loaded sample research workspace', 'project', proj.title);
    await refreshAll();
    return proj;
  }, [logActivity, preferences.defaultCitationStyle, refreshAll]);

  return (
    <ResearchStoreContext.Provider
      value={{
        loading,
        error,
        preferences,
        updatePreferences,
        projects,
        questions,
        sources,
        findings,
        notes,
        graphNodes,
        graphEdges,
        timelineEvents,
        reports,
        activities,
        refreshAll,
        createProject,
        updateProject,
        deleteProject,
        duplicateProject,
        saveQuestion,
        deleteQuestion,
        saveSource,
        deleteSource,
        saveFinding,
        deleteFinding,
        saveNote,
        deleteNote,
        saveGraphNode,
        deleteGraphNode,
        saveGraphEdge,
        deleteGraphEdge,
        saveTimelineEvent,
        deleteTimelineEvent,
        saveReport,
        deleteReport,
        importBackup,
        clearAllData,
        loadSampleProject,
      }}
    >
      {children}
    </ResearchStoreContext.Provider>
  );
};

export function useResearchStore(): ResearchStoreValue {
  const ctx = useContext(ResearchStoreContext);
  if (!ctx) {
    throw new Error('useResearchStore must be used within ResearchStoreProvider');
  }
  return ctx;
}
