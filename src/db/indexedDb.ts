import type {
  ActivityLog,
  Finding,
  GraphEdge,
  GraphNode,
  Note,
  Project,
  Report,
  ResearchQuestion,
  Source,
  TimelineEvent,
} from '../types/research';

const DB_NAME = 'DeepResearchDB';
const DB_VERSION = 1;

export const STORE_NAMES = [
  'projects',
  'questions',
  'sources',
  'findings',
  'notes',
  'graphNodes',
  'graphEdges',
  'timelineEvents',
  'reports',
  'activities',
] as const;

export type StoreName = (typeof STORE_NAMES)[number];

export interface DatabaseSnapshot {
  version: number;
  exportedAt: string;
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
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      for (const storeName of STORE_NAMES) {
        if (!db.objectStoreNames.contains(storeName)) {
          const store = db.createObjectStore(storeName, { keyPath: 'id' });
          if (storeName !== 'projects') {
            store.createIndex('projectId', 'projectId', { unique: false });
          }
        }
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('Failed to open IndexedDB'));
    };
  });

  return dbPromise;
}

export async function getAllFromStore<T>(storeName: StoreName): Promise<T[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error || new Error(`Failed reading ${storeName}`));
  });
}

export async function putInStore<T extends { id: string }>(
  storeName: StoreName,
  record: T
): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error(`Failed writing ${storeName}`));
  });
}

export async function deleteFromStore(storeName: StoreName, id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error(`Failed deleting from ${storeName}`));
  });
}

export async function loadFullSnapshot(): Promise<DatabaseSnapshot> {
  const [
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
  ] = await Promise.all([
    getAllFromStore<Project>('projects'),
    getAllFromStore<ResearchQuestion>('questions'),
    getAllFromStore<Source>('sources'),
    getAllFromStore<Finding>('findings'),
    getAllFromStore<Note>('notes'),
    getAllFromStore<GraphNode>('graphNodes'),
    getAllFromStore<GraphEdge>('graphEdges'),
    getAllFromStore<TimelineEvent>('timelineEvents'),
    getAllFromStore<Report>('reports'),
    getAllFromStore<ActivityLog>('activities'),
  ]);

  return {
    version: DB_VERSION,
    exportedAt: new Date().toISOString(),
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
  };
}

export async function clearAllDatabaseStores(): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([...STORE_NAMES], 'readwrite');
    for (const storeName of STORE_NAMES) {
      tx.objectStore(storeName).clear();
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to clear IndexedDB'));
  });
}

export async function importDatabaseSnapshot(
  raw: unknown,
  mode: 'merge' | 'replace'
): Promise<{ importedProjects: number; importedRecords: number }> {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid JSON backup file.');
  }
  const snap = raw as Partial<DatabaseSnapshot>;
  if (!Array.isArray(snap.projects)) {
    throw new Error('Backup file is missing a valid projects array.');
  }

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([...STORE_NAMES], 'readwrite');

    if (mode === 'replace') {
      for (const storeName of STORE_NAMES) {
        tx.objectStore(storeName).clear();
      }
    }

    let totalRecords = 0;
    const putArray = <T extends { id?: string }>(storeName: StoreName, list?: unknown) => {
      if (!Array.isArray(list)) return;
      const store = tx.objectStore(storeName);
      for (const item of list) {
        if (item && typeof item === 'object' && typeof (item as T).id === 'string') {
          store.put(item);
          totalRecords += 1;
        }
      }
    };

    putArray('projects', snap.projects);
    putArray('questions', snap.questions);
    putArray('sources', snap.sources);
    putArray('findings', snap.findings);
    putArray('notes', snap.notes);
    putArray('graphNodes', snap.graphNodes);
    putArray('graphEdges', snap.graphEdges);
    putArray('timelineEvents', snap.timelineEvents);
    putArray('reports', snap.reports);
    putArray('activities', snap.activities);

    tx.oncomplete = () =>
      resolve({
        importedProjects: snap.projects?.length ?? 0,
        importedRecords: totalRecords,
      });
    tx.onerror = () => reject(tx.error || new Error('Failed to import snapshot'));
  });
}

export async function deleteProjectCascadeFromDb(projectId: string): Promise<void> {
  const db = await openDatabase();
  const childStores: StoreName[] = [
    'questions',
    'sources',
    'findings',
    'notes',
    'graphNodes',
    'graphEdges',
    'timelineEvents',
    'reports',
    'activities',
  ];

  return new Promise((resolve, reject) => {
    const tx = db.transaction(['projects', ...childStores], 'readwrite');
    tx.objectStore('projects').delete(projectId);

    for (const storeName of childStores) {
      const store = tx.objectStore(storeName);
      const index = store.index('projectId');
      const req = index.getAllKeys(projectId);
      req.onsuccess = () => {
        for (const key of req.result) {
          store.delete(key);
        }
      };
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to delete project records'));
  });
}

export async function estimateStorageUsage(): Promise<{
  quotaBytes: number | null;
  usageBytes: number | null;
  snapshotBytes: number;
  counts: Record<StoreName, number>;
}> {
  const snap = await loadFullSnapshot();
  const jsonSize = new Blob([JSON.stringify(snap)]).size;

  let quotaBytes: number | null = null;
  let usageBytes: number | null = null;

  if (navigator.storage && typeof navigator.storage.estimate === 'function') {
    try {
      const est = await navigator.storage.estimate();
      quotaBytes = est.quota ?? null;
      usageBytes = est.usage ?? null;
    } catch {
      // Ignore unsupported estimate
    }
  }

  return {
    quotaBytes,
    usageBytes,
    snapshotBytes: jsonSize,
    counts: {
      projects: snap.projects.length,
      questions: snap.questions.length,
      sources: snap.sources.length,
      findings: snap.findings.length,
      notes: snap.notes.length,
      graphNodes: snap.graphNodes.length,
      graphEdges: snap.graphEdges.length,
      timelineEvents: snap.timelineEvents.length,
      reports: snap.reports.length,
      activities: snap.activities.length,
    },
  };
}
