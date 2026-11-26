import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileCheck,
  Folder,
  HelpCircle,
  Link2,
  Network,
  NotebookPen,
  Search,
  X,
} from 'lucide-react';
import { useResearchStore } from '../../hooks/useResearchStore';
import type { AppView, WorkspaceTab } from '../../types/research';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: AppView) => void;
}

interface SearchHit {
  id: string;
  title: string;
  subtitle: string;
  projectId: string;
  tab: WorkspaceTab;
  focusEntityId?: string;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  onClose,
  onNavigate,
}) => {
  const { projects, sources, notes, findings, questions, graphNodes } = useResearchStore();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const projectTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) map.set(p.id, p.title);
    return map;
  }, [projects]);

  const categorized = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        projects: projects.slice(0, 4).map<SearchHit>((p) => ({
          id: p.id,
          title: p.title,
          subtitle: p.topic || p.description || p.status,
          projectId: p.id,
          tab: 'overview',
        })),
        sources: [] as SearchHit[],
        notes: [] as SearchHit[],
        findings: [] as SearchHit[],
        questions: [] as SearchHit[],
        nodes: [] as SearchHit[],
      };
    }

    const match = (...fields: Array<string | string[] | undefined>) =>
      fields.some((f) =>
        Array.isArray(f)
          ? f.some((x) => x.toLowerCase().includes(q))
          : Boolean(f && f.toLowerCase().includes(q))
      );

    return {
      projects: projects
        .filter((p) => match(p.title, p.topic, p.description, p.tags))
        .slice(0, 8)
        .map<SearchHit>((p) => ({
          id: p.id,
          title: p.title,
          subtitle: p.topic || p.status,
          projectId: p.id,
          tab: 'overview',
        })),
      sources: sources
        .filter((s) => match(s.title, s.description, s.author, s.url, s.tags, s.notes))
        .slice(0, 10)
        .map<SearchHit>((s) => ({
          id: s.id,
          title: s.title,
          subtitle: `${projectTitleMap.get(s.projectId) || 'Project'} · ${s.author || s.sourceType}`,
          projectId: s.projectId,
          tab: 'sources',
          focusEntityId: s.id,
        })),
      notes: notes
        .filter((n) => match(n.title, n.content, n.tags))
        .slice(0, 10)
        .map<SearchHit>((n) => ({
          id: n.id,
          title: n.title || 'Untitled Note',
          subtitle: projectTitleMap.get(n.projectId) || 'Project',
          projectId: n.projectId,
          tab: 'notes',
          focusEntityId: n.id,
        })),
      findings: findings
        .filter((f) => match(f.title, f.content, f.theme))
        .slice(0, 10)
        .map<SearchHit>((f) => ({
          id: f.id,
          title: f.title,
          subtitle: `${projectTitleMap.get(f.projectId) || 'Project'} · Theme: ${f.theme || 'General'}`,
          projectId: f.projectId,
          tab: 'discovery',
          focusEntityId: f.id,
        })),
      questions: questions
        .filter((rq) => match(rq.question, rq.answerSummary))
        .slice(0, 10)
        .map<SearchHit>((rq) => ({
          id: rq.id,
          title: rq.question,
          subtitle: `${projectTitleMap.get(rq.projectId) || 'Project'} · ${rq.status}`,
          projectId: rq.projectId,
          tab: 'discovery',
          focusEntityId: rq.id,
        })),
      nodes: graphNodes
        .filter((gn) => match(gn.label, gn.description, gn.category))
        .slice(0, 10)
        .map<SearchHit>((gn) => ({
          id: gn.id,
          title: gn.label,
          subtitle: `${projectTitleMap.get(gn.projectId) || 'Project'} · ${gn.category}`,
          projectId: gn.projectId,
          tab: 'graph',
          focusEntityId: gn.id,
        })),
    };
  }, [findings, graphNodes, notes, projectTitleMap, projects, query, questions, sources]);

  if (!open) return null;

  const groups: Array<{ key: string; label: string; icon: React.ReactNode; hits: SearchHit[] }> = [
    { key: 'projects', label: 'Projects', icon: <Folder className="w-3.5 h-3.5 text-[var(--dr-primary)]" />, hits: categorized.projects },
    { key: 'sources', label: 'Sources', icon: <Link2 className="w-3.5 h-3.5 text-[var(--dr-accent)]" />, hits: categorized.sources },
    { key: 'notes', label: 'Notes', icon: <NotebookPen className="w-3.5 h-3.5 text-emerald-400" />, hits: categorized.notes },
    { key: 'findings', label: 'Findings', icon: <FileCheck className="w-3.5 h-3.5 text-amber-400" />, hits: categorized.findings },
    { key: 'questions', label: 'Research Questions', icon: <HelpCircle className="w-3.5 h-3.5 text-sky-400" />, hits: categorized.questions },
    { key: 'nodes', label: 'Graph Nodes', icon: <Network className="w-3.5 h-3.5 text-violet-400" />, hits: categorized.nodes },
  ];

  const totalHits = groups.reduce((acc, g) => acc + g.hits.length, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global research search"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 pt-16 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--dr-border)] px-4 py-3.5">
          <Search className="w-4 h-4 text-[var(--dr-accent)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search across projects, sources, notes, findings, questions, graph nodes..."
            className="w-full bg-transparent text-sm text-[var(--dr-text)] placeholder:text-[var(--dr-secondary)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          {totalHits === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--dr-secondary)]">
              No matches found for &ldquo;{query}&rdquo; in your local IndexedDB workspace.
            </div>
          ) : (
            groups
              .filter((g) => g.hits.length > 0)
              .map((group) => (
                <div key={group.key}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--dr-secondary)]">
                      {group.icon}
                      <span>{group.label}</span>
                    </div>
                    <span className="font-mono-tabular text-xs text-[var(--dr-secondary)]">
                      {group.hits.length}
                    </span>
                  </div>
                  <div className="divide-y divide-[var(--dr-border)] rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)]">
                    {group.hits.map((hit) => (
                      <button
                        key={hit.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigate({
                            page: 'workspace',
                            projectId: hit.projectId,
                            tab: hit.tab,
                            focusEntityId: hit.focusEntityId,
                          });
                        }}
                        className="w-full flex items-center justify-between gap-4 px-3.5 py-2.5 text-left hover:bg-[var(--dr-sidebar)] transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[var(--dr-text)] truncate">
                            {hit.title}
                          </div>
                          <div className="text-xs text-[var(--dr-secondary)] truncate mt-0.5">
                            {hit.subtitle}
                          </div>
                        </div>
                        <span className="text-xs text-[var(--dr-accent)] shrink-0">Open</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))
          )}
        </div>
      </div>
    </div>
  );
};
