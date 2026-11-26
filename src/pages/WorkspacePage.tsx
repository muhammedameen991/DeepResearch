import React from 'react';
import {
  Calendar,
  Compass,
  FileText,
  History,
  LayoutGrid,
  Link2,
  Network,
  NotebookPen,
} from 'lucide-react';
import { useResearchStore } from '../hooks/useResearchStore';
import { ActivityTab } from '../modules/ActivityTab';
import { DiscoveryTab } from '../modules/DiscoveryTab';
import { GraphTab } from '../modules/GraphTab';
import { NotesTab } from '../modules/NotesTab';
import { ProjectOverviewTab } from '../modules/ProjectOverviewTab';
import { ReportsTab } from '../modules/ReportsTab';
import { SourcesTab } from '../modules/SourcesTab';
import { TimelineTab } from '../modules/TimelineTab';
import type { AppView, WorkspaceTab } from '../types/research';

interface WorkspacePageProps {
  projectId: string;
  activeTab: WorkspaceTab;
  focusEntityId?: string;
  onNavigate: (view: AppView) => void;
}

const TABS: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'Overview', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
  { id: 'discovery', label: 'Discovery', icon: <Compass className="w-3.5 h-3.5" /> },
  { id: 'sources', label: 'Sources', icon: <Link2 className="w-3.5 h-3.5" /> },
  { id: 'notes', label: 'Notes', icon: <NotebookPen className="w-3.5 h-3.5" /> },
  { id: 'timeline', label: 'Timeline', icon: <Calendar className="w-3.5 h-3.5" /> },
  { id: 'graph', label: 'Knowledge Graph', icon: <Network className="w-3.5 h-3.5" /> },
  { id: 'reports', label: 'Reports', icon: <FileText className="w-3.5 h-3.5" /> },
  { id: 'activity', label: 'Activity', icon: <History className="w-3.5 h-3.5" /> },
];

export const WorkspacePage: React.FC<WorkspacePageProps> = ({
  projectId,
  activeTab,
  focusEntityId,
  onNavigate,
}) => {
  const { projects } = useResearchStore();
  const project = projects.find((p) => p.id === projectId);

  if (!project) {
    return (
      <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-10 text-center space-y-3">
        <p className="text-sm font-medium text-[var(--dr-text)]">Project not found</p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'projects' })}
          className="rounded-lg bg-[var(--dr-primary)] px-4 py-2 text-sm font-medium text-white"
        >
          Back to Projects
        </button>
      </div>
    );
  }

  const switchTab = (tab: WorkspaceTab) =>
    onNavigate({ page: 'workspace', projectId: project.id, tab });

  return (
    <div className="space-y-6">
      <div className="no-print space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--dr-text)] truncate">
              {project.title}
            </h1>
            {project.topic && (
              <p className="text-xs sm:text-sm text-[var(--dr-secondary)] mt-0.5 truncate">
                {project.topic}
              </p>
            )}
          </div>
          <span className="text-xs capitalize text-[var(--dr-accent)] shrink-0">
            Status: {project.status}
          </span>
        </div>

        {/* Workspace Tab Navigation */}
        <nav
          aria-label="Workspace modules"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[var(--dr-border)]"
        >
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => switchTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--dr-card)] text-[var(--dr-text)] border border-[var(--dr-border)]'
                    : 'text-[var(--dr-secondary)] hover:text-[var(--dr-text)] border border-transparent'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {activeTab === 'overview' && (
        <ProjectOverviewTab project={project} onSwitchTab={switchTab} />
      )}
      {activeTab === 'discovery' && (
        <DiscoveryTab project={project} onSwitchTab={switchTab} />
      )}
      {activeTab === 'sources' && (
        <SourcesTab project={project} focusEntityId={focusEntityId} />
      )}
      {activeTab === 'notes' && (
        <NotesTab project={project} focusEntityId={focusEntityId} />
      )}
      {activeTab === 'timeline' && <TimelineTab project={project} />}
      {activeTab === 'graph' && (
        <GraphTab project={project} focusEntityId={focusEntityId} />
      )}
      {activeTab === 'reports' && <ReportsTab project={project} />}
      {activeTab === 'activity' && <ActivityTab project={project} />}
    </div>
  );
};
