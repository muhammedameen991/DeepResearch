import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { uid, useResearchStore } from '../hooks/useResearchStore';
import { useToast } from '../hooks/useToast';
import { validateSourceUrl } from '../services/apiClient';
import type {
  CitationStyle,
  Project,
  ReviewStatus,
  Source,
  SourceType,
} from '../types/research';
import { generateCitation } from '../utils/citations';
import { findDuplicateSources } from '../utils/duplicateDetection';

interface SourcesTabProps {
  project: Project;
  focusEntityId?: string;
}

const EMPTY_FORM = {
  title: '',
  url: '',
  description: '',
  author: '',
  publicationDate: '',
  collectionDate: new Date().toISOString().slice(0, 10),
  sourceType: 'article' as SourceType,
  tagsRaw: '',
  notes: '',
  summary: '',
  reviewStatus: 'unreviewed' as ReviewStatus,
  favorite: false,
};

export const SourcesTab: React.FC<SourcesTabProps> = ({ project, focusEntityId }) => {
  const { sources, preferences, saveSource, deleteSource } = useResearchStore();
  const isOnline = useOnlineStatus();
  const { notify } = useToast();

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | SourceType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ReviewStatus | 'favorites'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'title' | 'status'>('newest');
  const [citationStyle, setCitationStyle] = useState<CitationStyle>(
    preferences.defaultCitationStyle
  );

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<Source | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [validatingId, setValidatingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Source | null>(null);

  const projectSources = useMemo(
    () => sources.filter((s) => s.projectId === project.id),
    [sources, project.id]
  );

  const duplicateWarnings = useMemo(() => {
    if (!editorOpen || (!form.title.trim() && !form.url.trim())) return [];
    return findDuplicateSources(
      { title: form.title, url: form.url, ignoreId: editingSource?.id },
      projectSources
    );
  }, [editorOpen, editingSource?.id, form.title, form.url, projectSources]);

  const filteredSources = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projectSources
      .filter((s) => {
        if (typeFilter !== 'all' && s.sourceType !== typeFilter) return false;
        if (statusFilter === 'favorites' && !s.favorite) return false;
        if (
          statusFilter !== 'all' &&
          statusFilter !== 'favorites' &&
          s.reviewStatus !== statusFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          s.title.toLowerCase().includes(q) ||
          s.author.toLowerCase().includes(q) ||
          s.url.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        if (sortBy === 'status') return a.reviewStatus.localeCompare(b.reviewStatus);
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [projectSources, query, sortBy, statusFilter, typeFilter]);

  const openNewModal = () => {
    setEditingSource(null);
    setForm({ ...EMPTY_FORM, collectionDate: new Date().toISOString().slice(0, 10) });
    setEditorOpen(true);
  };

  const openEditModal = (src: Source) => {
    setEditingSource(src);
    setForm({
      title: src.title,
      url: src.url,
      description: src.description,
      author: src.author,
      publicationDate: src.publicationDate,
      collectionDate: src.collectionDate || new Date().toISOString().slice(0, 10),
      sourceType: src.sourceType,
      tagsRaw: src.tags.join(', '),
      notes: src.notes,
      summary: src.summary,
      reviewStatus: src.reviewStatus,
      favorite: src.favorite,
    });
    setEditorOpen(true);
  };

  const handleSaveSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      notify('Source title is required.', 'error');
      return;
    }
    const now = new Date().toISOString();
    const tags = form.tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const base: Source = {
      id: editingSource?.id || uid('src'),
      projectId: project.id,
      title: form.title.trim(),
      url: form.url.trim(),
      description: form.description.trim(),
      author: form.author.trim(),
      publicationDate: form.publicationDate.trim(),
      collectionDate: form.collectionDate,
      sourceType: form.sourceType,
      tags,
      notes: form.notes.trim(),
      summary: form.summary.trim(),
      citation: '',
      reviewStatus: form.reviewStatus,
      favorite: form.favorite,
      provider: editingSource?.provider || 'Manual entry',
      validationInfo: editingSource?.validationInfo,
      createdAt: editingSource?.createdAt || now,
      updatedAt: now,
    };
    base.citation = generateCitation(base, citationStyle);
    await saveSource(base, !editingSource);
    notify(editingSource ? 'Source updated.' : 'Source added to library.', 'success');
    setEditorOpen(false);
  };

  const handleValidateSource = async (src: Source) => {
    if (!src.url.trim()) {
      notify('Add a URL before validating reachability.', 'error');
      return;
    }
    if (!isOnline) {
      notify('Source URL validation requires an internet connection.', 'error');
      return;
    }
    setValidatingId(src.id);
    try {
      const res = await validateSourceUrl(src.url);
      const updated: Source = {
        ...src,
        title: src.title || res.extracted?.title || src.title,
        description: src.description || res.extracted?.description || '',
        author: src.author || res.extracted?.author || '',
        publicationDate: src.publicationDate || res.extracted?.publicationDate || '',
        validationInfo: {
          reachable: res.reachable,
          httpStatus: res.httpStatus,
          checkedAt: res.checkedAt,
          error: res.error,
        },
      };
      await saveSource(updated, false);
      if (res.reachable) {
        notify(`URL reachable (HTTP ${res.httpStatus}).`, 'success');
      } else {
        notify(`URL check failed: ${res.error || `HTTP ${res.httpStatus}`}`, 'error');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Validation request failed.', 'error');
    } finally {
      setValidatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[var(--dr-secondary)] absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search sources by title, author, URL, tag..."
              className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] pl-9 pr-3 py-1.5 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | SourceType)}
            aria-label="Filter by source type"
            className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-2.5 py-1.5 text-xs text-[var(--dr-text)]"
          >
            <option value="all">All Types</option>
            <option value="paper">Paper</option>
            <option value="article">Article</option>
            <option value="book">Book</option>
            <option value="report">Report</option>
            <option value="dataset">Dataset</option>
            <option value="video">Video</option>
            <option value="web">Web</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | ReviewStatus | 'favorites')
            }
            aria-label="Filter by review status"
            className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-2.5 py-1.5 text-xs text-[var(--dr-text)]"
          >
            <option value="all">All Statuses</option>
            <option value="favorites">Favorites Only</option>
            <option value="verified">Verified</option>
            <option value="unreviewed">Unreviewed</option>
            <option value="disputed">Disputed</option>
            <option value="archived">Archived</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'title' | 'status')}
            aria-label="Sort sources"
            className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-2.5 py-1.5 text-xs text-[var(--dr-text)]"
          >
            <option value="newest">Newest Updated</option>
            <option value="title">Title A–Z</option>
            <option value="status">Review Status</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={citationStyle}
            onChange={(e) => setCitationStyle(e.target.value as CitationStyle)}
            aria-label="Citation template"
            className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-2.5 py-1.5 text-xs text-[var(--dr-text)]"
          >
            <option value="apa">APA 7th</option>
            <option value="mla">MLA 9th</option>
            <option value="chicago">Chicago 17th</option>
          </select>
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--dr-primary)] px-3.5 py-1.5 text-sm font-medium text-white hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Source</span>
          </button>
        </div>
      </div>

      {/* Sources List */}
      {filteredSources.length === 0 ? (
        <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-10 text-center space-y-3">
          <p className="text-sm font-medium text-[var(--dr-text)]">
            {projectSources.length === 0
              ? 'Your source library is empty.'
              : 'No sources match your current filters.'}
          </p>
          <p className="text-xs text-[var(--dr-secondary)]">
            Add articles, papers, datasets, or web references manually or save them from Discovery.
          </p>
          {projectSources.length === 0 && (
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--dr-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Source</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredSources.map((src) => {
            const generatedCitation = generateCitation(src, citationStyle);
            const focused = focusEntityId === src.id;
            return (
              <article
                key={src.id}
                className={`rounded-xl border bg-[var(--dr-card)] p-5 space-y-3 transition-colors ${
                  focused ? 'border-[var(--dr-accent)]' : 'border-[var(--dr-border)]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--dr-secondary)]">
                      <span className="capitalize">{src.sourceType}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          src.reviewStatus === 'verified'
                            ? 'text-[var(--dr-success)]'
                            : src.reviewStatus === 'disputed'
                              ? 'text-rose-400'
                              : 'text-[var(--dr-secondary)]'
                        }
                      >
                        {src.reviewStatus}
                      </span>
                      {src.publicationDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{src.publicationDate}</span>
                        </>
                      )}
                      {src.tags.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{src.tags.join(', ')}</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-[var(--dr-text)]">{src.title}</h3>
                    {src.author && (
                      <div className="text-xs text-[var(--dr-secondary)]">By {src.author}</div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => saveSource({ ...src, favorite: !src.favorite })}
                      aria-label={src.favorite ? 'Remove favorite' : 'Favorite source'}
                      className="rounded-lg border border-[var(--dr-border)] p-1.5 hover:bg-[var(--dr-sidebar)]"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          src.favorite
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-[var(--dr-secondary)]'
                        }`}
                      />
                    </button>
                    {src.url && (
                      <button
                        type="button"
                        onClick={() => handleValidateSource(src)}
                        disabled={validatingId === src.id}
                        title="Check URL reachability"
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--dr-border)] px-2.5 py-1.5 text-xs text-[var(--dr-text)] hover:bg-[var(--dr-sidebar)] disabled:opacity-50"
                      >
                        {validatingId === src.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5 text-[var(--dr-accent)]" />
                        )}
                        <span>Validate</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditModal(src)}
                      aria-label="Edit source"
                      className="rounded-lg border border-[var(--dr-border)] p-1.5 text-[var(--dr-secondary)] hover:text-[var(--dr-text)] hover:bg-[var(--dr-sidebar)]"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(src)}
                      aria-label="Delete source"
                      className="rounded-lg border border-[var(--dr-border)] p-1.5 text-[var(--dr-secondary)] hover:text-rose-400 hover:bg-[var(--dr-sidebar)]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {src.description && (
                  <p className="text-sm text-[var(--dr-secondary)] leading-relaxed">
                    {src.description}
                  </p>
                )}

                {src.notes && (
                  <div className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3.5 py-2.5 text-xs text-[var(--dr-text)]">
                    <span className="font-semibold text-[var(--dr-secondary)]">Notes: </span>
                    {src.notes}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[var(--dr-border)] text-xs">
                  <div className="min-w-0 flex-1 text-[var(--dr-secondary)]">
                    <span className="font-semibold text-[var(--dr-text)] uppercase mr-1.5">
                      {citationStyle}:
                    </span>
                    <span className="break-words">{generatedCitation}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {src.validationInfo && (
                      <span
                        className={`inline-flex items-center gap-1 ${
                          src.validationInfo.reachable ? 'text-[var(--dr-success)]' : 'text-rose-400'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {src.validationInfo.reachable
                            ? `HTTP ${src.validationInfo.httpStatus}`
                            : 'Unreachable'}
                        </span>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(generatedCitation);
                        notify(`Copied ${citationStyle.toUpperCase()} citation.`, 'success');
                      }}
                      className="inline-flex items-center gap-1 text-[var(--dr-accent)] hover:underline"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Citation</span>
                    </button>
                    {src.url && (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--dr-accent)] hover:underline"
                      >
                        <span>Visit</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Source Modal */}
      {editorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingSource ? 'Edit source' : 'Add source'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setEditorOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--dr-border)] pb-3">
              <h3 className="text-base font-semibold text-[var(--dr-text)]">
                {editingSource ? 'Edit Source' : 'Add Source'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close source modal"
                className="text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {duplicateWarnings.length > 0 && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Potential duplicate source detected</div>
                  <div>
                    Matches existing source &ldquo;{duplicateWarnings[0].source.title}&rdquo; (
                    {duplicateWarnings[0].reason === 'exact-url'
                      ? 'matching URL'
                      : 'similar title'}
                    ).
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleSaveSource} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                    URL
                  </label>
                  <input
                    type="url"
                    value={form.url}
                    onChange={(e) => setForm({ ...form, url: e.target.value })}
                    placeholder="https://..."
                    className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                    Author(s)
                  </label>
                  <input
                    type="text"
                    value={form.author}
                    onChange={(e) => setForm({ ...form, author: e.target.value })}
                    className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                    Publication Date
                  </label>
                  <input
                    type="text"
                    value={form.publicationDate}
                    onChange={(e) => setForm({ ...form, publicationDate: e.target.value })}
                    placeholder="YYYY-MM-DD or Year"
                    className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                    Collection Date
                  </label>
                  <input
                    type="date"
                    value={form.collectionDate}
                    onChange={(e) => setForm({ ...form, collectionDate: e.target.value })}
                    className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                    Source Type
                  </label>
                  <select
                    value={form.sourceType}
                    onChange={(e) =>
                      setForm({ ...form, sourceType: e.target.value as SourceType })
                    }
                    className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)]"
                  >
                    <option value="article">Article</option>
                    <option value="paper">Academic Paper</option>
                    <option value="book">Book</option>
                    <option value="report">Report</option>
                    <option value="dataset">Dataset</option>
                    <option value="video">Video</option>
                    <option value="web">Web Page</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                    Review Status
                  </label>
                  <select
                    value={form.reviewStatus}
                    onChange={(e) =>
                      setForm({ ...form, reviewStatus: e.target.value as ReviewStatus })
                    }
                    className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)]"
                  >
                    <option value="unreviewed">Unreviewed</option>
                    <option value="verified">Verified</option>
                    <option value="disputed">Disputed</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                    Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={form.tagsRaw}
                    onChange={(e) => setForm({ ...form, tagsRaw: e.target.value })}
                    className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                    Description / Abstract
                  </label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                    Researcher Notes
                  </label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--dr-border)]">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-lg border border-[var(--dr-border)] px-4 py-2 text-sm font-medium text-[var(--dr-text)] hover:bg-[var(--dr-sidebar)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[var(--dr-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
                >
                  {editingSource ? 'Save Source' : 'Add Source'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Source"
        description={`Are you sure you want to remove "${deleteTarget?.title}" from this project?`}
        confirmLabel="Delete Source"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteSource(deleteTarget);
            notify('Source deleted.', 'success');
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
