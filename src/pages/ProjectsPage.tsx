import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Copy,
  Edit3,
  FolderPlus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { computeProjectProgress, useResearchStore } from '../hooks/useResearchStore';
import { useToast } from '../hooks/useToast';
import type { AppView, Project, ProjectStatus } from '../types/research';

interface ProjectsPageProps {
  onNavigate: (view: AppView) => void;
  onOpenNewProject: () => void;
}

export const ProjectsPage: React.FC<ProjectsPageProps> = ({
  onNavigate,
  onOpenNewProject,
}) => {
  const {
    projects,
    questions,
    sources,
    notes,
    reports,
    updateProject,
    duplicateProject,
    deleteProject,
  } = useResearchStore();
  const { notify } = useToast();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'favorites' | ProjectStatus>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'created' | 'name' | 'progress'>('updated');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);

  const progressMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of projects) {
      map.set(
        p.id,
        computeProjectProgress({
          project: p,
          questions: questions.filter((q) => q.projectId === p.id),
          sources: sources.filter((s) => s.projectId === p.id),
          notes: notes.filter((n) => n.projectId === p.id),
          reports: reports.filter((r) => r.projectId === p.id),
        })
      );
    }
    return map;
  }, [notes, projects, questions, reports, sources]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (statusFilter === 'favorites' && !p.favorite) return false;
        if (
          statusFilter !== 'all' &&
          statusFilter !== 'favorites' &&
          p.status !== statusFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.topic.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.title.localeCompare(b.title);
        if (sortBy === 'created') return b.createdAt.localeCompare(a.createdAt);
        if (sortBy === 'progress')
          return (progressMap.get(b.id) ?? 0) - (progressMap.get(a.id) ?? 0);
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [progressMap, projects, query, sortBy, statusFilter]);

  const commitRename = async (proj: Project) => {
    if (renameText.trim() && renameText.trim() !== proj.title) {
      await updateProject({ ...proj, title: renameText.trim() }, 'Renamed project');
      notify('Project renamed.', 'success');
    }
    setRenamingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--dr-text)]">
            Research Projects
          </h1>
          <p className="text-sm text-[var(--dr-secondary)]">
            Create, filter, duplicate, archive, and track project workspaces.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenNewProject}
          className="inline-flex items-center gap-2 rounded-lg bg-[var(--dr-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 whitespace-nowrap shrink-0"
        >
          <FolderPlus className="w-4 h-4" />
          <span>Create Project</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[var(--dr-secondary)] absolute left-3 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects by title, topic, or tag..."
            className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] pl-9 pr-3 py-1.5 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'all' | 'favorites' | ProjectStatus)
          }
          aria-label="Filter projects"
          className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs text-[var(--dr-text)]"
        >
          <option value="all">All Projects</option>
          <option value="favorites">Favorites</option>
          <option value="planning">Planning</option>
          <option value="active">Active</option>
          <option value="review">In Review</option>
          <option value="completed">Completed</option>
          <option value="archived">Archived</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) =>
            setSortBy(e.target.value as 'updated' | 'created' | 'name' | 'progress')
          }
          aria-label="Sort projects"
          className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs text-[var(--dr-text)]"
        >
          <option value="updated">Recently Updated</option>
          <option value="created">Recently Created</option>
          <option value="name">Alphabetical</option>
          <option value="progress">Highest Progress</option>
        </select>
      </div>

      {/* Projects Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-12 text-center space-y-3">
          <p className="text-sm font-medium text-[var(--dr-text)]">
            {projects.length === 0
              ? 'No projects created yet.'
              : 'No projects match your current search or filter.'}
          </p>
          {projects.length === 0 && (
            <button
              type="button"
              onClick={onOpenNewProject}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--dr-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              <FolderPlus className="w-4 h-4" />
              <span>New Project</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((proj) => {
            const prog = progressMap.get(proj.id) ?? 0;
            const pSources = sources.filter((s) => s.projectId === proj.id).length;
            const pNotes = notes.filter((n) => n.projectId === proj.id).length;
            const isArchived = proj.status === 'archived';

            return (
              <article
                key={proj.id}
                className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs text-[var(--dr-secondary)] mb-1">
                        <span className="capitalize">{proj.status}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {new Date(proj.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                      {renamingId === proj.id ? (
                        <input
                          type="text"
                          autoFocus
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          onBlur={() => commitRename(proj)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(proj);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          className="w-full rounded border border-[var(--dr-primary)] bg-[var(--dr-bg)] px-2.5 py-1 text-base font-semibold text-[var(--dr-text)] focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate({ page: 'workspace', projectId: proj.id, tab: 'overview' })
                          }
                          className="text-base font-semibold text-[var(--dr-text)] hover:text-[var(--dr-accent)] text-left transition-colors"
                        >
                          {proj.title}
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => updateProject({ ...proj, favorite: !proj.favorite })}
                      aria-label={proj.favorite ? 'Unfavorite project' : 'Favorite project'}
                      className="p-1"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          proj.favorite
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-[var(--dr-secondary)]'
                        }`}
                      />
                    </button>
                  </div>

                  {proj.description && (
                    <p className="text-xs text-[var(--dr-secondary)] line-clamp-2 leading-relaxed">
                      {proj.description}
                    </p>
                  )}

                  {proj.tags.length > 0 && (
                    <div className="text-xs text-[var(--dr-secondary)]">
                      Tags: {proj.tags.join(', ')}
                    </div>
                  )}
                </div>

                <div className="space-y-3 pt-2 border-t border-[var(--dr-border)]">
                  <div className="flex items-center justify-between text-xs text-[var(--dr-secondary)]">
                    <span className="font-mono-tabular">
                      {pSources} sources · {pNotes} notes
                    </span>
                    <span className="font-mono-tabular">{prog}% complete</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--dr-bg)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--dr-primary)]"
                      style={{ width: `${prog}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(proj.id);
                          setRenameText(proj.title);
                        }}
                        title="Rename project"
                        className="rounded-lg border border-[var(--dr-border)] p-1.5 text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const copy = await duplicateProject(proj.id);
                          if (copy) notify(`Duplicated "${copy.title}".`, 'success');
                        }}
                        title="Duplicate project"
                        className="rounded-lg border border-[var(--dr-border)] p-1.5 text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await updateProject(
                            { ...proj, status: isArchived ? 'active' : 'archived' },
                            isArchived ? 'Restored project' : 'Archived project'
                          );
                          notify(
                            isArchived ? 'Project restored.' : 'Project archived.',
                            'info'
                          );
                        }}
                        title={isArchived ? 'Restore project' : 'Archive project'}
                        className="rounded-lg border border-[var(--dr-border)] p-1.5 text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
                      >
                        {isArchived ? (
                          <ArchiveRestore className="w-3.5 h-3.5" />
                        ) : (
                          <Archive className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(proj)}
                        title="Delete project"
                        className="rounded-lg border border-[var(--dr-border)] p-1.5 text-[var(--dr-secondary)] hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({ page: 'workspace', projectId: proj.id, tab: 'overview' })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--dr-sidebar)] border border-[var(--dr-border)] px-3 py-1.5 text-xs font-medium text-[var(--dr-text)] hover:border-[var(--dr-primary)]"
                    >
                      <span>Open Workspace</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Research Project"
        description={`Permanently delete "${deleteTarget?.title}" and all of its sources, notes, findings, graph nodes, timeline events, and reports?`}
        confirmLabel="Delete Project"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteProject(deleteTarget.id);
            notify(`Deleted "${deleteTarget.title}".`, 'success');
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
