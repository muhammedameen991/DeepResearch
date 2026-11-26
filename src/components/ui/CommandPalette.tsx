import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  FolderPlus,
  LayoutDashboard,
  Link2,
  Network,
  NotebookPen,
  Search,
  Settings,
  Sparkles,
} from 'lucide-react';
import { useResearchStore } from '../../hooks/useResearchStore';
import type { AppView } from '../../types/research';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  currentProjectId?: string;
  onNavigate: (view: AppView) => void;
  onOpenNewProject: () => void;
  onOpenGlobalSearch: () => void;
  onOpenAiAssistant: () => void;
}

interface PaletteItem {
  id: string;
  label: string;
  hint: string;
  icon: React.ReactNode;
  run: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  currentProjectId,
  onNavigate,
  onOpenNewProject,
  onOpenGlobalSearch,
  onOpenAiAssistant,
}) => {
  const { projects, notes, sources } = useResearchStore();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const activeTargetProjectId = currentProjectId || projects[0]?.id;

  const items = useMemo<PaletteItem[]>(() => {
    const baseCommands: PaletteItem[] = [
      {
        id: 'cmd-new-project',
        label: 'Create project',
        hint: 'Start a new research workspace',
        icon: <FolderPlus className="w-4 h-4 text-[var(--dr-primary)]" />,
        run: () => {
          onClose();
          onOpenNewProject();
        },
      },
      {
        id: 'cmd-search-projects',
        label: 'Search all research',
        hint: 'Projects, sources, notes, findings, graph',
        icon: <Search className="w-4 h-4 text-[var(--dr-accent)]" />,
        run: () => {
          onClose();
          onOpenGlobalSearch();
        },
      },
      {
        id: 'cmd-dashboard',
        label: 'Open dashboard',
        hint: 'Overview, progress, and recent activity',
        icon: <LayoutDashboard className="w-4 h-4 text-[var(--dr-secondary)]" />,
        run: () => {
          onClose();
          onNavigate({ page: 'dashboard' });
        },
      },
      {
        id: 'cmd-settings',
        label: 'Open settings',
        hint: 'Theme, fonts, storage, backups, API status',
        icon: <Settings className="w-4 h-4 text-[var(--dr-secondary)]" />,
        run: () => {
          onClose();
          onNavigate({ page: 'settings' });
        },
      },
      {
        id: 'cmd-ai',
        label: 'Open AI research assistant',
        hint: 'Optional synthesis & question suggestions',
        icon: <Sparkles className="w-4 h-4 text-[var(--dr-primary)]" />,
        run: () => {
          onClose();
          onOpenAiAssistant();
        },
      },
    ];

    if (activeTargetProjectId) {
      baseCommands.push(
        {
          id: 'cmd-new-note',
          label: 'Create note',
          hint: 'Open Markdown notes editor in workspace',
          icon: <NotebookPen className="w-4 h-4 text-[var(--dr-accent)]" />,
          run: () => {
            onClose();
            onNavigate({ page: 'workspace', projectId: activeTargetProjectId, tab: 'notes' });
          },
        },
        {
          id: 'cmd-add-source',
          label: 'Add source',
          hint: 'Open Source Library in workspace',
          icon: <Link2 className="w-4 h-4 text-[var(--dr-accent)]" />,
          run: () => {
            onClose();
            onNavigate({ page: 'workspace', projectId: activeTargetProjectId, tab: 'sources' });
          },
        },
        {
          id: 'cmd-open-graph',
          label: 'Open knowledge graph',
          hint: 'Interactive concept map',
          icon: <Network className="w-4 h-4 text-[var(--dr-primary)]" />,
          run: () => {
            onClose();
            onNavigate({ page: 'workspace', projectId: activeTargetProjectId, tab: 'graph' });
          },
        },
        {
          id: 'cmd-open-reports',
          label: 'Open reports',
          hint: 'Build & export structured research reports',
          icon: <FileText className="w-4 h-4 text-[var(--dr-success)]" />,
          run: () => {
            onClose();
            onNavigate({ page: 'workspace', projectId: activeTargetProjectId, tab: 'reports' });
          },
        }
      );
    }

    const projectItems: PaletteItem[] = projects.slice(0, 12).map((p) => ({
      id: `proj-${p.id}`,
      label: p.title,
      hint: `Project · ${p.status}`,
      icon: <LayoutDashboard className="w-4 h-4 text-[var(--dr-secondary)]" />,
      run: () => {
        onClose();
        onNavigate({ page: 'workspace', projectId: p.id, tab: 'overview' });
      },
    }));

    const noteItems: PaletteItem[] = notes.slice(0, 10).map((n) => ({
      id: `note-${n.id}`,
      label: n.title || 'Untitled Note',
      hint: 'Note',
      icon: <NotebookPen className="w-4 h-4 text-[var(--dr-secondary)]" />,
      run: () => {
        onClose();
        onNavigate({ page: 'workspace', projectId: n.projectId, tab: 'notes', focusEntityId: n.id });
      },
    }));

    const sourceItems: PaletteItem[] = sources.slice(0, 10).map((s) => ({
      id: `src-${s.id}`,
      label: s.title,
      hint: `Source · ${s.sourceType}`,
      icon: <Link2 className="w-4 h-4 text-[var(--dr-secondary)]" />,
      run: () => {
        onClose();
        onNavigate({ page: 'workspace', projectId: s.projectId, tab: 'sources', focusEntityId: s.id });
      },
    }));

    const q = query.trim().toLowerCase();
    const combined = q
      ? [...baseCommands, ...projectItems, ...sourceItems, ...noteItems]
      : [...baseCommands, ...projectItems.slice(0, 5)];

    if (!q) return combined;
    return combined.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q)
    );
  }, [
    activeTargetProjectId,
    notes,
    onClose,
    onNavigate,
    onOpenAiAssistant,
    onOpenGlobalSearch,
    onOpenNewProject,
    projects,
    query,
    sources,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[selectedIndex]) {
      e.preventDefault();
      items[selectedIndex].run();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 pt-20 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-[var(--dr-border)] px-4 py-3">
          <Search className="w-4 h-4 text-[var(--dr-secondary)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or jump to project, source, note..."
            className="w-full bg-transparent text-sm text-[var(--dr-text)] placeholder:text-[var(--dr-secondary)] focus:outline-none"
          />
          <kbd className="rounded border border-[var(--dr-border)] bg-[var(--dr-sidebar)] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[var(--dr-secondary)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto py-2">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-[var(--dr-secondary)]">
              No matching commands or research items.
            </div>
          ) : (
            items.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={item.run}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                    active ? 'bg-[var(--dr-sidebar)]' : 'hover:bg-[var(--dr-sidebar)]/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.icon}
                    <span className="text-sm font-medium text-[var(--dr-text)] truncate">
                      {item.label}
                    </span>
                  </div>
                  <span className="text-xs text-[var(--dr-secondary)] shrink-0">
                    {item.hint}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
