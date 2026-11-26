import React, { useMemo } from 'react';
import { History } from 'lucide-react';
import { useResearchStore } from '../hooks/useResearchStore';
import type { Project } from '../types/research';

export const ActivityTab: React.FC<{ project: Project }> = ({ project }) => {
  const { activities } = useResearchStore();

  const projectActivities = useMemo(
    () =>
      activities
        .filter((a) => a.projectId === project.id)
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [activities, project.id]
  );

  return (
    <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-4">
      <div className="flex items-center justify-between border-b border-[var(--dr-border)] pb-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[var(--dr-accent)]" />
          <h2 className="text-base font-semibold text-[var(--dr-text)]">
            Research Activity Audit Trail
          </h2>
        </div>
        <span className="font-mono-tabular text-xs text-[var(--dr-secondary)]">
          {projectActivities.length} events
        </span>
      </div>

      {projectActivities.length === 0 ? (
        <p className="text-xs text-[var(--dr-secondary)] py-6 text-center">
          No activity recorded for this project yet.
        </p>
      ) : (
        <div className="divide-y divide-[var(--dr-border)]">
          {projectActivities.map((act) => (
            <div
              key={act.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
            >
              <div className="min-w-0">
                <span className="capitalize text-xs text-[var(--dr-accent)] mr-2">
                  {act.entityType}
                </span>
                <span className="text-[var(--dr-secondary)]">{act.action}: </span>
                <span className="font-medium text-[var(--dr-text)]">{act.entityTitle}</span>
              </div>
              <span className="font-mono-tabular text-xs text-[var(--dr-secondary)] shrink-0">
                {new Date(act.timestamp).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
