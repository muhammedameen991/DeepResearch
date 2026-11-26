import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Compass,
  FileText,
  Link2,
  Network,
  NotebookPen,
  Plus,
  Save,
  Star,
  Trash2,
} from 'lucide-react';
import { computeProjectProgress, uid, useResearchStore } from '../hooks/useResearchStore';
import { useToast } from '../hooks/useToast';
import type { Project, ProjectStatus, WorkspaceTab } from '../types/research';

interface ProjectOverviewTabProps {
  project: Project;
  onSwitchTab: (tab: WorkspaceTab) => void;
}

export const ProjectOverviewTab: React.FC<ProjectOverviewTabProps> = ({
  project,
  onSwitchTab,
}) => {
  const {
    questions,
    sources,
    findings,
    notes,
    graphNodes,
    timelineEvents,
    reports,
    activities,
    updateProject,
  } = useResearchStore();
  const { notify } = useToast();

  const [title, setTitle] = useState(project.title);
  const [topic, setTopic] = useState(project.topic);
  const [description, setDescription] = useState(project.description);
  const [status, setStatus] = useState<ProjectStatus>(project.status);
  const [tagsRaw, setTagsRaw] = useState(project.tags.join(', '));
  const [newGoalLabel, setNewGoalLabel] = useState('');

  const pQuestions = questions.filter((q) => q.projectId === project.id);
  const pSources = sources.filter((s) => s.projectId === project.id);
  const pFindings = findings.filter((f) => f.projectId === project.id);
  const pNotes = notes.filter((n) => n.projectId === project.id);
  const pNodes = graphNodes.filter((g) => g.projectId === project.id);
  const pEvents = timelineEvents.filter((e) => e.projectId === project.id);
  const pReports = reports.filter((r) => r.projectId === project.id);
  const pActivities = activities.filter((a) => a.projectId === project.id).slice(0, 6);

  const progress = computeProjectProgress({
    project,
    questions: pQuestions,
    sources: pSources,
    notes: pNotes,
    reports: pReports,
  });

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify('Project title cannot be empty.', 'error');
      return;
    }
    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    await updateProject(
      {
        ...project,
        title: title.trim(),
        topic: topic.trim(),
        description: description.trim(),
        status,
        tags,
      },
      'Updated project details'
    );
    notify('Project details saved.', 'success');
  };

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalLabel.trim()) return;
    await updateProject(
      {
        ...project,
        goals: [
          ...project.goals,
          { id: uid('goal'), label: newGoalLabel.trim(), completed: false },
        ],
      },
      'Added research goal'
    );
    setNewGoalLabel('');
  };

  const handleToggleGoal = async (goalId: string) => {
    await updateProject({
      ...project,
      goals: project.goals.map((g) =>
        g.id === goalId ? { ...g, completed: !g.completed } : g
      ),
    });
  };

  const handleDeleteGoal = async (goalId: string) => {
    await updateProject({
      ...project,
      goals: project.goals.filter((g) => g.id !== goalId),
    });
  };

  const handleToggleFavorite = async () => {
    await updateProject({ ...project, favorite: !project.favorite });
  };

  return (
    <div className="space-y-6">
      {/* Summary Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {[
          { label: 'Questions', value: pQuestions.length, tab: 'discovery' as WorkspaceTab },
          { label: 'Sources', value: pSources.length, tab: 'sources' as WorkspaceTab },
          { label: 'Findings', value: pFindings.length, tab: 'discovery' as WorkspaceTab },
          { label: 'Notes', value: pNotes.length, tab: 'notes' as WorkspaceTab },
          { label: 'Graph Nodes', value: pNodes.length, tab: 'graph' as WorkspaceTab },
          { label: 'Reports', value: pReports.length, tab: 'reports' as WorkspaceTab },
        ].map((stat) => (
          <button
            key={stat.label}
            type="button"
            onClick={() => onSwitchTab(stat.tab)}
            className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-4 text-left hover:border-[var(--dr-primary)]/60 transition-colors"
          >
            <div className="text-xs text-[var(--dr-secondary)]">{stat.label}</div>
            <div className="mt-1 font-mono-tabular text-2xl font-semibold text-[var(--dr-text)]">
              {stat.value}
            </div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Project Details Form */}
        <form
          onSubmit={handleSaveDetails}
          className="lg:col-span-2 rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-4 border-b border-[var(--dr-border)] pb-3">
            <h2 className="text-base font-semibold text-[var(--dr-text)]">
              Project Metadata & Scope
            </h2>
            <button
              type="button"
              onClick={handleToggleFavorite}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--dr-border)] px-3 py-1.5 text-xs font-medium text-[var(--dr-text)] hover:bg-[var(--dr-sidebar)] transition-colors"
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  project.favorite ? 'text-amber-400 fill-amber-400' : 'text-[var(--dr-secondary)]'
                }`}
              />
              <span>{project.favorite ? 'Favorited' : 'Favorite'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1.5">
                Project Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1.5">
                Research Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
              >
                <option value="planning">Planning</option>
                <option value="active">Active</option>
                <option value="review">In Review</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1.5">
              Core Topic
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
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
              className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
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
              placeholder="e.g., policy, methodology, primary-sources"
              className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="font-mono-tabular text-xs text-[var(--dr-secondary)]">
              Updated {new Date(project.updatedAt).toLocaleDateString()}
            </span>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--dr-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity"
            >
              <Save className="w-4 h-4" />
              <span>Save Changes</span>
            </button>
          </div>
        </form>

        {/* Research Goals & Progress */}
        <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--dr-text)]">Research Goals</h2>
              <span className="font-mono-tabular text-sm font-semibold text-[var(--dr-success)]">
                {progress}%
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-[var(--dr-bg)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--dr-success)] transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {project.goals.length === 0 ? (
                <p className="text-xs text-[var(--dr-secondary)] py-3">
                  No custom goals yet. Add goals below to track completion.
                </p>
              ) : (
                project.goals.map((goal) => (
                  <div
                    key={goal.id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleGoal(goal.id)}
                      className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                    >
                      {goal.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-[var(--dr-success)] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-4 h-4 text-[var(--dr-secondary)] shrink-0 mt-0.5" />
                      )}
                      <span
                        className={`text-xs leading-relaxed ${
                          goal.completed
                            ? 'line-through text-[var(--dr-secondary)]'
                            : 'text-[var(--dr-text)]'
                        }`}
                      >
                        {goal.label}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteGoal(goal.id)}
                      aria-label="Remove goal"
                      className="text-[var(--dr-secondary)] hover:text-rose-400 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddGoal} className="flex gap-2">
              <input
                type="text"
                value={newGoalLabel}
                onChange={(e) => setNewGoalLabel(e.target.value)}
                placeholder="Add research milestone..."
                className="flex-1 min-w-0 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs text-[var(--dr-text)] placeholder:text-[var(--dr-secondary)] focus:border-[var(--dr-primary)] focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Add goal"
                className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-sidebar)] px-2.5 py-1.5 text-xs font-medium text-[var(--dr-text)] hover:border-[var(--dr-primary)]"
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>
          </div>

          <div className="pt-4 border-t border-[var(--dr-border)] space-y-2">
            <div className="text-xs font-semibold text-[var(--dr-secondary)]">Quick Actions</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSwitchTab('discovery')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-2.5 py-2 text-xs text-[var(--dr-text)] hover:border-[var(--dr-accent)]"
              >
                <Compass className="w-3.5 h-3.5 text-[var(--dr-accent)]" />
                <span>Discover</span>
              </button>
              <button
                type="button"
                onClick={() => onSwitchTab('sources')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-2.5 py-2 text-xs text-[var(--dr-text)] hover:border-[var(--dr-accent)]"
              >
                <Link2 className="w-3.5 h-3.5 text-[var(--dr-accent)]" />
                <span>Sources</span>
              </button>
              <button
                type="button"
                onClick={() => onSwitchTab('notes')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-2.5 py-2 text-xs text-[var(--dr-text)] hover:border-[var(--dr-primary)]"
              >
                <NotebookPen className="w-3.5 h-3.5 text-[var(--dr-primary)]" />
                <span>Notes</span>
              </button>
              <button
                type="button"
                onClick={() => onSwitchTab('graph')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-2.5 py-2 text-xs text-[var(--dr-text)] hover:border-[var(--dr-primary)]"
              >
                <Network className="w-3.5 h-3.5 text-[var(--dr-primary)]" />
                <span>Graph</span>
              </button>
              <button
                type="button"
                onClick={() => onSwitchTab('reports')}
                className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-2.5 py-2 text-xs text-[var(--dr-text)] hover:border-[var(--dr-success)]"
              >
                <FileText className="w-3.5 h-3.5 text-[var(--dr-success)]" />
                <span>Open Report Builder ({pEvents.length} timeline events)</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Project Activity */}
      <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-[var(--dr-text)]">Recent Project Activity</h2>
          <button
            type="button"
            onClick={() => onSwitchTab('activity')}
            className="text-xs text-[var(--dr-accent)] hover:underline"
          >
            View all
          </button>
        </div>
        {pActivities.length === 0 ? (
          <p className="text-xs text-[var(--dr-secondary)]">No recorded activity yet.</p>
        ) : (
          <div className="divide-y divide-[var(--dr-border)]">
            {pActivities.map((act) => (
              <div key={act.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <span className="text-[var(--dr-secondary)]">{act.action}: </span>
                  <span className="font-medium text-[var(--dr-text)]">{act.entityTitle}</span>
                </div>
                <span className="font-mono-tabular text-[var(--dr-secondary)] shrink-0">
                  {new Date(act.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
