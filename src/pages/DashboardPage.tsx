import React, { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  Copy,
  FolderPlus,
  History,
  NotebookPen,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import { computeProjectProgress, useResearchStore } from '../hooks/useResearchStore';
import { useToast } from '../hooks/useToast';
import type { AppView } from '../types/research';

interface DashboardPageProps {
  onNavigate: (view: AppView) => void;
  onOpenNewProject: () => void;
  onOpenGlobalSearch: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onOpenNewProject,
  onOpenGlobalSearch,
}) => {
  const {
    loading,
    error,
    projects,
    sources,
    notes,
    questions,
    reports,
    activities,
    updateProject,
    duplicateProject,
    loadSampleProject,
  } = useResearchStore();
  const { notify } = useToast();

  const activeProjects = useMemo(
    () => projects.filter((p) => p.status !== 'archived'),
    [projects]
  );

  const favoriteProjects = useMemo(
    () => activeProjects.filter((p) => p.favorite),
    [activeProjects]
  );

  const projectProgressMap = useMemo(() => {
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

  const averageProgress = useMemo(() => {
    if (activeProjects.length === 0) return 0;
    const sum = activeProjects.reduce((acc, p) => acc + (projectProgressMap.get(p.id) ?? 0), 0);
    return Math.round(sum / activeProjects.length);
  }, [activeProjects, projectProgressMap]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-24 rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-6 text-sm text-rose-300">
        Unable to access IndexedDB storage: {error}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <section className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--dr-text)]">
            Research Dashboard
          </h1>
          <p className="text-sm text-[var(--dr-secondary)]">
            All metrics reflect live records persisted in your local IndexedDB workspace.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenGlobalSearch}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3.5 py-2 text-sm font-medium text-[var(--dr-text)] hover:border-[var(--dr-accent)] transition-colors whitespace-nowrap"
          >
            <Search className="w-4 h-4 text-[var(--dr-accent)]" />
            <span>Quick Search</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewProject}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--dr-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <FolderPlus className="w-4 h-4" />
            <span>Quick Create Project</span>
          </button>
        </div>
      </section>

      {/* Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-5">
          <div className="text-xs text-[var(--dr-secondary)]">Total Projects</div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-[var(--dr-text)]">
            {projects.length}
          </div>
          <div className="mt-1 font-mono-tabular text-xs text-[var(--dr-secondary)]">
            {activeProjects.length} active
          </div>
        </div>

        <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-5">
          <div className="text-xs text-[var(--dr-secondary)]">Total Sources</div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-[var(--dr-text)]">
            {sources.length}
          </div>
          <div className="mt-1 font-mono-tabular text-xs text-[var(--dr-secondary)]">
            {sources.filter((s) => s.reviewStatus === 'verified').length} verified
          </div>
        </div>

        <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-5">
          <div className="text-xs text-[var(--dr-secondary)]">Total Notes</div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-[var(--dr-text)]">
            {notes.length}
          </div>
          <div className="mt-1 font-mono-tabular text-xs text-[var(--dr-secondary)]">
            {reports.length} reports
          </div>
        </div>

        <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-5">
          <div className="text-xs text-[var(--dr-secondary)]">Research Progress</div>
          <div className="mt-2 font-mono-tabular text-3xl font-bold text-[var(--dr-success)]">
            {averageProgress}%
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--dr-bg)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--dr-success)] transition-all duration-300"
              style={{ width: `${averageProgress}%` }}
            />
          </div>
        </div>
      </section>

      {projects.length === 0 ? (
        <section className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-12 text-center space-y-4">
          <h2 className="text-lg font-semibold text-[var(--dr-text)]">
            Your local research vault is ready
          </h2>
          <p className="text-sm text-[var(--dr-secondary)] max-w-md mx-auto">
            Create your first research project to start discovering sources, organizing notes, and mapping knowledge graphs—or load an optional starter example to explore the workspace immediately.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenNewProject}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--dr-primary)] px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Create First Project</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                const sample = await loadSampleProject();
                notify('Loaded starter research project into IndexedDB.', 'success');
                onNavigate({ page: 'workspace', projectId: sample.id, tab: 'overview' });
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-4 py-2.5 text-sm font-medium text-[var(--dr-text)] hover:border-[var(--dr-accent)]"
            >
              <Sparkles className="w-4 h-4 text-[var(--dr-accent)]" />
              <span>Load Sample Research Project</span>
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Recent & Favorite Projects */}
          <div className="lg:col-span-8 space-y-6">
            {favoriteProjects.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-[var(--dr-text)]">Favorites</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {favoriteProjects.map((proj) => {
                    const prog = projectProgressMap.get(proj.id) ?? 0;
                    return (
                      <div
                        key={proj.id}
                        className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate({ page: 'workspace', projectId: proj.id, tab: 'overview' })
                            }
                            className="text-left text-sm font-semibold text-[var(--dr-text)] hover:text-[var(--dr-accent)] transition-colors"
                          >
                            {proj.title}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateProject({ ...proj, favorite: false })}
                            aria-label="Unfavorite project"
                          >
                            <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between text-xs text-[var(--dr-secondary)]">
                          <span className="capitalize">{proj.status}</span>
                          <span className="font-mono-tabular">{prog}% complete</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--dr-text)]">Recent Projects</h2>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'projects' })}
                  className="text-xs text-[var(--dr-accent)] hover:underline"
                >
                  Manage all projects
                </button>
              </div>
              <div className="space-y-3">
                {projects.slice(0, 5).map((proj) => {
                  const prog = projectProgressMap.get(proj.id) ?? 0;
                  const pSources = sources.filter((s) => s.projectId === proj.id).length;
                  const pNotes = notes.filter((n) => n.projectId === proj.id).length;
                  return (
                    <div
                      key={proj.id}
                      className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-5 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 text-xs text-[var(--dr-secondary)]">
                            <span className="capitalize">{proj.status}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular">
                              Updated {new Date(proj.updatedAt).toLocaleDateString()}
                            </span>
                            {proj.tags.length > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{proj.tags.join(', ')}</span>
                              </>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate({ page: 'workspace', projectId: proj.id, tab: 'overview' })
                            }
                            className="text-base font-semibold text-[var(--dr-text)] hover:text-[var(--dr-accent)] text-left transition-colors"
                          >
                            {proj.title}
                          </button>
                          {proj.description && (
                            <p className="text-xs text-[var(--dr-secondary)] line-clamp-2">
                              {proj.description}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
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
                            onClick={() =>
                              onNavigate({ page: 'workspace', projectId: proj.id, tab: 'overview' })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs font-medium text-[var(--dr-text)] hover:border-[var(--dr-primary)]"
                          >
                            <span>Open</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs text-[var(--dr-secondary)]">
                        <span className="inline-flex items-center gap-1 font-mono-tabular">
                          <BookOpen className="w-3.5 h-3.5" />
                          {pSources} sources
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono-tabular">
                          <NotebookPen className="w-3.5 h-3.5" />
                          {pNotes} notes
                        </span>
                        <div className="flex-1 flex items-center gap-2">
                          <div className="h-1.5 flex-1 rounded-full bg-[var(--dr-bg)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--dr-primary)]"
                              style={{ width: `${prog}%` }}
                            />
                          </div>
                          <span className="font-mono-tabular">{prog}%</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Recent Activity Feed */}
          <aside className="lg:col-span-4 rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-5 space-y-4 h-fit">
            <div className="flex items-center gap-2 border-b border-[var(--dr-border)] pb-3">
              <History className="w-4 h-4 text-[var(--dr-accent)]" />
              <h2 className="text-sm font-semibold text-[var(--dr-text)]">Recent Activity</h2>
            </div>
            {activities.length === 0 ? (
              <p className="text-xs text-[var(--dr-secondary)] py-4">
                Actions across projects will appear here.
              </p>
            ) : (
              <div className="space-y-3 max-h-[440px] overflow-y-auto pr-1">
                {activities.slice(0, 12).map((act) => (
                  <div key={act.id} className="text-xs space-y-0.5 pb-2.5 border-b border-[var(--dr-border)] last:border-b-0">
                    <div className="text-[var(--dr-text)]">
                      <span className="text-[var(--dr-secondary)]">{act.action}: </span>
                      <span className="font-medium">{act.entityTitle}</span>
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[var(--dr-secondary)]">
                      {new Date(act.timestamp).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};
