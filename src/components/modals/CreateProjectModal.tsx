import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useResearchStore } from '../../hooks/useResearchStore';
import { useToast } from '../../hooks/useToast';
import type { Project } from '../../types/research';

interface CreateProjectModalProps {
  open: boolean;
  initialTopic?: string;
  onClose: () => void;
  onCreated: (project: Project) => void;
}

export const CreateProjectModal: React.FC<CreateProjectModalProps> = ({
  open,
  initialTopic = '',
  onClose,
  onCreated,
}) => {
  const { createProject } = useResearchStore();
  const { notify } = useToast();
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState(initialTopic);
  const [description, setDescription] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(initialTopic);
      setTopic(initialTopic);
      setDescription('');
      setTagsRaw('');
    }
  }, [open, initialTopic]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify('Please enter a project title.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const tags = tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const created = await createProject({
        title: title.trim(),
        topic: topic.trim() || title.trim(),
        description: description.trim(),
        tags,
      });
      notify(`Created project "${created.title}".`, 'success');
      onCreated(created);
      onClose();
    } catch {
      notify('Failed to save project to IndexedDB.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-project-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--dr-border)] pb-3">
          <h2 id="create-project-title" className="text-base font-semibold text-[var(--dr-text)]">
            Create Research Project
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1.5">
              Project Title
            </label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Solid-State Battery Electrolyte Stability"
              className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3.5 py-2 text-sm text-[var(--dr-text)] placeholder:text-[var(--dr-secondary)] focus:border-[var(--dr-primary)] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1.5">
              Core Research Topic
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Focused inquiry scope or search domain"
              className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3.5 py-2 text-sm text-[var(--dr-text)] placeholder:text-[var(--dr-secondary)] focus:border-[var(--dr-primary)] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Objectives, scope boundaries, and key deliverables..."
              className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3.5 py-2 text-sm text-[var(--dr-text)] placeholder:text-[var(--dr-secondary)] focus:border-[var(--dr-primary)] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1.5">
              Tags (comma separated)
            </label>
            <input
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="materials, energy, literature-review"
              className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3.5 py-2 text-sm text-[var(--dr-text)] placeholder:text-[var(--dr-secondary)] focus:border-[var(--dr-primary)] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--dr-border)] px-4 py-2 text-sm font-medium text-[var(--dr-text)] hover:bg-[var(--dr-sidebar)] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[var(--dr-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
