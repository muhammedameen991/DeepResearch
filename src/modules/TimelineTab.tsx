import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Calendar, Edit3, Plus, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { uid, useResearchStore } from '../hooks/useResearchStore';
import { useToast } from '../hooks/useToast';
import type { Project, TimelineEvent } from '../types/research';

interface TimelineTabProps {
  project: Project;
}

export const TimelineTab: React.FC<TimelineTabProps> = ({ project }) => {
  const { timelineEvents, sources, saveTimelineEvent, deleteTimelineEvent } = useResearchStore();
  const { notify } = useToast();

  const [sortAsc, setSortAsc] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<'all' | TimelineEvent['category']>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TimelineEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TimelineEvent | null>(null);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<TimelineEvent['category']>('milestone');
  const [description, setDescription] = useState('');
  const [linkedSourceIds, setLinkedSourceIds] = useState<string[]>([]);

  const projectSources = useMemo(
    () => sources.filter((s) => s.projectId === project.id),
    [sources, project.id]
  );

  const sortedEvents = useMemo(() => {
    return timelineEvents
      .filter((e) => e.projectId === project.id)
      .filter((e) => categoryFilter === 'all' || e.category === categoryFilter)
      .sort((a, b) => (sortAsc ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
  }, [timelineEvents, project.id, categoryFilter, sortAsc]);

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setDate(new Date().toISOString().slice(0, 10));
    setCategory('milestone');
    setDescription('');
    setLinkedSourceIds([]);
    setModalOpen(true);
  };

  const openEdit = (ev: TimelineEvent) => {
    setEditing(ev);
    setTitle(ev.title);
    setDate(ev.date);
    setCategory(ev.category);
    setDescription(ev.description);
    setLinkedSourceIds(ev.linkedSourceIds);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) {
      notify('Event title and date are required.', 'error');
      return;
    }
    const ev: TimelineEvent = {
      id: editing?.id || uid('ev'),
      projectId: project.id,
      title: title.trim(),
      date,
      category,
      description: description.trim(),
      linkedSourceIds,
      createdAt: editing?.createdAt || new Date().toISOString(),
    };
    await saveTimelineEvent(ev, !editing);
    notify(editing ? 'Timeline event updated.' : 'Timeline event added.', 'success');
    setModalOpen(false);
  };

  const toggleSource = (id: string) => {
    setLinkedSourceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'all' | TimelineEvent['category'])
            }
            aria-label="Filter timeline category"
            className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs text-[var(--dr-text)]"
          >
            <option value="all">All Categories</option>
            <option value="milestone">Milestone</option>
            <option value="publication">Publication</option>
            <option value="policy">Policy</option>
            <option value="discovery">Discovery</option>
            <option value="other">Other</option>
          </select>
          <button
            type="button"
            onClick={() => setSortAsc((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs text-[var(--dr-text)] hover:border-[var(--dr-primary)]"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>{sortAsc ? 'Oldest First' : 'Newest First'}</span>
          </button>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--dr-primary)] px-3.5 py-1.5 text-sm font-medium text-white hover:opacity-90"
        >
          <Plus className="w-4 h-4" />
          <span>Add Event</span>
        </button>
      </div>

      {sortedEvents.length === 0 ? (
        <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-12 text-center space-y-3">
          <Calendar className="w-8 h-8 text-[var(--dr-secondary)] mx-auto" />
          <p className="text-sm font-medium text-[var(--dr-text)]">No timeline events yet</p>
          <p className="text-xs text-[var(--dr-secondary)]">
            Plot key publications, milestones, and historical context chronologically.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--dr-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            <span>Add First Event</span>
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6">
          <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-[var(--dr-border)]">
            {sortedEvents.map((ev) => {
              const linked = projectSources.filter((s) => ev.linkedSourceIds.includes(s.id));
              return (
                <div key={ev.id} className="relative">
                  <div className="absolute -left-[22px] top-1.5 h-3 w-3 rounded-full border-2 border-[var(--dr-accent)] bg-[var(--dr-card)]" />
                  <div className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-4 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[var(--dr-secondary)]">
                          <span className="font-mono-tabular font-semibold text-[var(--dr-accent)]">
                            {ev.date}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{ev.category}</span>
                        </div>
                        <h3 className="text-sm font-semibold text-[var(--dr-text)] mt-0.5">
                          {ev.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(ev)}
                          aria-label="Edit event"
                          className="rounded p-1 text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ev)}
                          aria-label="Delete event"
                          className="rounded p-1 text-[var(--dr-secondary)] hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {ev.description && (
                      <p className="text-xs leading-relaxed text-[var(--dr-secondary)]">
                        {ev.description}
                      </p>
                    )}
                    {linked.length > 0 && (
                      <div className="text-xs text-[var(--dr-accent)]">
                        Linked sources: {linked.map((s) => s.title).join(', ')}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--dr-border)] pb-3">
              <h3 className="text-base font-semibold text-[var(--dr-text)]">
                {editing ? 'Edit Timeline Event' : 'Add Timeline Event'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                  Event Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as TimelineEvent['category'])}
                    className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)]"
                  >
                    <option value="milestone">Milestone</option>
                    <option value="publication">Publication</option>
                    <option value="policy">Policy</option>
                    <option value="discovery">Discovery</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
                />
              </div>
              {projectSources.length > 0 && (
                <div>
                  <span className="block text-xs font-medium text-[var(--dr-secondary)] mb-1.5">
                    Link Sources
                  </span>
                  <div className="max-h-28 overflow-y-auto rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] divide-y divide-[var(--dr-border)]">
                    {projectSources.map((s) => (
                      <label
                        key={s.id}
                        className="flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={linkedSourceIds.includes(s.id)}
                          onChange={() => toggleSource(s.id)}
                          className="accent-violet-500"
                        />
                        <span className="truncate text-[var(--dr-text)]">{s.title}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[var(--dr-border)] px-4 py-2 text-sm text-[var(--dr-text)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[var(--dr-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
                >
                  Save Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Timeline Event"
        description={`Remove "${deleteTarget?.title}" from the project timeline?`}
        confirmLabel="Delete Event"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteTimelineEvent(deleteTarget);
            notify('Event deleted.', 'success');
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
