import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Eye, FileEdit, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { uid, useResearchStore } from '../hooks/useResearchStore';
import { useToast } from '../hooks/useToast';
import type { Note, Project } from '../types/research';
import { downloadTextFile, slugifyFilename } from '../utils/exportHelpers';
import { renderSafeMarkdown } from '../utils/markdown';

interface NotesTabProps {
  project: Project;
  focusEntityId?: string;
}

export const NotesTab: React.FC<NotesTabProps> = ({ project, focusEntityId }) => {
  const { notes, sources, saveNote, deleteNote } = useResearchStore();
  const { notify } = useToast();

  const projectNotes = useMemo(
    () =>
      notes
        .filter((n) => n.projectId === project.id)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [notes, project.id]
  );

  const projectSources = useMemo(
    () => sources.filter((s) => s.projectId === project.id),
    [sources, project.id]
  );

  const [search, setSearch] = useState('');
  const [activeNoteId, setActiveNoteId] = useState<string | null>(
    focusEntityId || projectNotes[0]?.id || null
  );
  const [viewMode, setViewMode] = useState<'split' | 'edit' | 'preview'>('split');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [linkedSourceIds, setLinkedSourceIds] = useState<string[]>([]);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);

  const activeNote = useMemo(
    () => projectNotes.find((n) => n.id === activeNoteId) || null,
    [projectNotes, activeNoteId]
  );

  const autosaveTimer = useRef<number | null>(null);

  useEffect(() => {
    if (focusEntityId && projectNotes.some((n) => n.id === focusEntityId)) {
      setActiveNoteId(focusEntityId);
    }
  }, [focusEntityId, projectNotes]);

  useEffect(() => {
    if (activeNote) {
      setTitle(activeNote.title);
      setContent(activeNote.content);
      setTagsRaw(activeNote.tags.join(', '));
      setLinkedSourceIds(activeNote.linkedSourceIds);
      setSaveState('saved');
    } else if (projectNotes.length > 0 && !activeNoteId) {
      setActiveNoteId(projectNotes[0].id);
    }
  }, [activeNote?.id]);

  const scheduleAutosave = (
    nextTitle: string,
    nextContent: string,
    nextTagsRaw: string,
    nextLinked: string[]
  ) => {
    if (!activeNote) return;
    setSaveState('saving');
    if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    autosaveTimer.current = window.setTimeout(async () => {
      await saveNote({
        ...activeNote,
        title: nextTitle.trim() || 'Untitled Note',
        content: nextContent,
        tags: nextTagsRaw
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        linkedSourceIds: nextLinked,
      });
      setSaveState('saved');
    }, 450);
  };

  const handleCreateNote = async () => {
    const now = new Date().toISOString();
    const created: Note = {
      id: uid('note'),
      projectId: project.id,
      title: 'Untitled Research Note',
      content: '## Observations\n\nRecord synthesis, quotes, and methodological questions here.',
      tags: [],
      linkedSourceIds: [],
      createdAt: now,
      updatedAt: now,
    };
    await saveNote(created, true);
    setActiveNoteId(created.id);
    setTitle(created.title);
    setContent(created.content);
    setTagsRaw('');
    setLinkedSourceIds([]);
    notify('Created new note.', 'success');
  };

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projectNotes;
    return projectNotes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [projectNotes, search]);

  const toggleLinkedSource = (sourceId: string) => {
    const next = linkedSourceIds.includes(sourceId)
      ? linkedSourceIds.filter((id) => id !== sourceId)
      : [...linkedSourceIds, sourceId];
    setLinkedSourceIds(next);
    scheduleAutosave(title, content, tagsRaw, next);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Note List Sidebar */}
      <aside className="lg:col-span-4 xl:col-span-3 rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--dr-text)]">
            Notes ({projectNotes.length})
          </h2>
          <button
            type="button"
            onClick={handleCreateNote}
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--dr-primary)] px-2.5 py-1.5 text-xs font-medium text-white hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--dr-secondary)] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes..."
            className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] pl-8 pr-3 py-1.5 text-xs text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
          {filteredNotes.length === 0 ? (
            <p className="text-xs text-[var(--dr-secondary)] py-6 text-center">
              No notes yet. Click New to start writing.
            </p>
          ) : (
            filteredNotes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setActiveNoteId(n.id)}
                className={`w-full rounded-lg border p-3 text-left transition-colors ${
                  activeNoteId === n.id
                    ? 'border-[var(--dr-primary)] bg-[var(--dr-sidebar)]'
                    : 'border-[var(--dr-border)] bg-[var(--dr-bg)] hover:bg-[var(--dr-sidebar)]/60'
                }`}
              >
                <div className="text-sm font-medium text-[var(--dr-text)] truncate">
                  {n.title || 'Untitled Note'}
                </div>
                <div className="mt-1 font-mono-tabular text-[11px] text-[var(--dr-secondary)]">
                  {new Date(n.updatedAt).toLocaleDateString()}
                  {n.tags.length > 0 ? ` · ${n.tags.join(', ')}` : ''}
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Markdown Editor & Preview */}
      <section className="lg:col-span-8 xl:col-span-9 rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-5 flex flex-col gap-4">
        {!activeNote ? (
          <div className="py-16 text-center space-y-3">
            <p className="text-sm font-medium text-[var(--dr-text)]">No note selected</p>
            <p className="text-xs text-[var(--dr-secondary)]">
              Create a Markdown note with automatic local persistence and source linking.
            </p>
            <button
              type="button"
              onClick={handleCreateNote}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--dr-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              <Plus className="w-4 h-4" />
              <span>Create Note</span>
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--dr-border)] pb-3">
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  scheduleAutosave(e.target.value, content, tagsRaw, linkedSourceIds);
                }}
                aria-label="Note title"
                className="flex-1 min-w-[200px] bg-transparent text-lg font-semibold text-[var(--dr-text)] focus:outline-none"
              />
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs text-[var(--dr-secondary)]">
                  {saveState === 'saving' ? 'Saving...' : 'Autosaved'}
                </span>
                <div className="flex items-center rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('edit')}
                    className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs ${
                      viewMode === 'edit'
                        ? 'bg-[var(--dr-card)] text-[var(--dr-text)]'
                        : 'text-[var(--dr-secondary)]'
                    }`}
                  >
                    <FileEdit className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('split')}
                    className={`hidden sm:inline-flex items-center gap-1 rounded px-2 py-1 text-xs ${
                      viewMode === 'split'
                        ? 'bg-[var(--dr-card)] text-[var(--dr-text)]'
                        : 'text-[var(--dr-secondary)]'
                    }`}
                  >
                    <span>Split</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('preview')}
                    className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs ${
                      viewMode === 'preview'
                        ? 'bg-[var(--dr-card)] text-[var(--dr-text)]'
                        : 'text-[var(--dr-secondary)]'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    downloadTextFile(
                      `${slugifyFilename(title)}.md`,
                      `# ${title}\n\n${content}`,
                      'text/markdown;charset=utf-8'
                    );
                    notify('Exported Markdown note.', 'success');
                  }}
                  title="Export Markdown"
                  className="rounded-lg border border-[var(--dr-border)] p-1.5 text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(activeNote)}
                  title="Delete note"
                  className="rounded-lg border border-[var(--dr-border)] p-1.5 text-[var(--dr-secondary)] hover:text-rose-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={tagsRaw}
                onChange={(e) => {
                  setTagsRaw(e.target.value);
                  scheduleAutosave(title, content, e.target.value, linkedSourceIds);
                }}
                placeholder="Tags (comma separated)..."
                className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
              />
              {projectSources.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs">
                  <span className="text-[var(--dr-secondary)] mr-1">Linked Sources:</span>
                  {projectSources.slice(0, 4).map((s) => {
                    const active = linkedSourceIds.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleLinkedSource(s.id)}
                        className={`px-2 py-0.5 rounded border text-[11px] truncate max-w-[130px] ${
                          active
                            ? 'border-[var(--dr-accent)] bg-[var(--dr-accent)]/15 text-[var(--dr-text)]'
                            : 'border-[var(--dr-border)] text-[var(--dr-secondary)]'
                        }`}
                      >
                        {s.title}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div
              className={`grid gap-4 min-h-[400px] ${
                viewMode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {(viewMode === 'edit' || viewMode === 'split') && (
                <textarea
                  value={content}
                  onChange={(e) => {
                    setContent(e.target.value);
                    scheduleAutosave(title, e.target.value, tagsRaw, linkedSourceIds);
                  }}
                  placeholder="Write Markdown notes..."
                  className="w-full h-[420px] rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-4 font-mono text-sm leading-relaxed text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none resize-none"
                />
              )}
              {(viewMode === 'preview' || viewMode === 'split') && (
                <div
                  className="dr-prose h-[420px] overflow-y-auto rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-4"
                  dangerouslySetInnerHTML={{ __html: renderSafeMarkdown(content) }}
                />
              )}
            </div>
          </>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Note"
        description={`Delete "${deleteTarget?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Note"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteNote(deleteTarget);
            setActiveNoteId(null);
            setDeleteTarget(null);
            notify('Note deleted.', 'success');
          }
        }}
      />
    </div>
  );
};
