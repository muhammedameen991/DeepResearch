import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  Shield,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { PWAInstallButton } from '../components/ui/PWAInstallButton';
import {
  estimateStorageUsage,
  loadFullSnapshot,
  type StoreName,
} from '../db/indexedDb';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useResearchStore } from '../hooks/useResearchStore';
import { useToast } from '../hooks/useToast';
import { fetchServerHealth, type HealthResponse } from '../services/apiClient';
import type {
  AiStylePreference,
  CitationStyle,
  FontPreference,
  ThemeMode,
} from '../types/research';
import { downloadTextFile } from '../utils/exportHelpers';

function formatBytes(bytes: number | null): string {
  if (bytes === null) return 'Unavailable';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SettingsPage: React.FC = () => {
  const { preferences, updatePreferences, importBackup, clearAllData } = useResearchStore();
  const isOnline = useOnlineStatus();
  const { notify } = useToast();

  const [storageInfo, setStorageInfo] = useState<{
    quotaBytes: number | null;
    usageBytes: number | null;
    snapshotBytes: number;
    counts: Record<StoreName, number>;
  } | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadDiagnostics = async () => {
    const est = await estimateStorageUsage();
    setStorageInfo(est);
  };

  useEffect(() => {
    void loadDiagnostics();
    fetchServerHealth()
      .then((res) => {
        setHealth(res);
        setHealthError(false);
      })
      .catch(() => setHealthError(true));
  }, []);

  const handleExportAll = async () => {
    const snap = await loadFullSnapshot();
    const filename = `deepresearch-backup-${new Date().toISOString().slice(0, 10)}.json`;
    downloadTextFile(filename, JSON.stringify(snap, null, 2), 'application/json;charset=utf-8');
    notify('Exported full JSON backup.', 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const result = await importBackup(parsed, importMode);
      await loadDiagnostics();
      notify(
        `Imported ${result.importedProjects} project(s) and ${result.importedRecords} total records.`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Invalid backup JSON file.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--dr-text)]">
          Platform Settings
        </h1>
        <p className="text-sm text-[var(--dr-secondary)]">
          Manage appearance, local IndexedDB backups, offline PWA state, and server integration status.
        </p>
      </div>

      {/* Appearance & Typography */}
      <section className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-5">
        <h2 className="text-base font-semibold text-[var(--dr-text)] border-b border-[var(--dr-border)] pb-3">
          Appearance & Preferences
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1.5">
              Color Theme
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['dark', 'light'] as ThemeMode[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => updatePreferences({ theme: t })}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize transition-colors ${
                    preferences.theme === t
                      ? 'border-[var(--dr-primary)] bg-[var(--dr-primary)]/15 text-[var(--dr-text)]'
                      : 'border-[var(--dr-border)] bg-[var(--dr-bg)] text-[var(--dr-secondary)]'
                  }`}
                >
                  {t} Mode
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1.5">
              Typography Preference
            </label>
            <select
              value={preferences.fontFamily}
              onChange={(e) =>
                updatePreferences({ fontFamily: e.target.value as FontPreference })
              }
              className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)]"
            >
              <option value="jakarta">Plus Jakarta Sans (Default)</option>
              <option value="inter">Inter</option>
              <option value="dm-sans">DM Sans</option>
              <option value="serif">Source Serif 4</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1.5">
              Default Citation Format
            </label>
            <select
              value={preferences.defaultCitationStyle}
              onChange={(e) =>
                updatePreferences({
                  defaultCitationStyle: e.target.value as CitationStyle,
                })
              }
              className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)]"
            >
              <option value="apa">APA 7th Edition</option>
              <option value="mla">MLA 9th Edition</option>
              <option value="chicago">Chicago 17th Edition</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1.5">
              AI Synthesis Style (when enabled)
            </label>
            <select
              value={preferences.aiStyle}
              onChange={(e) =>
                updatePreferences({ aiStyle: e.target.value as AiStylePreference })
              }
              className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)]"
            >
              <option value="analytical">Analytical & Structured</option>
              <option value="concise">Concise Bullet Synthesis</option>
              <option value="critical">Critical & Methodological</option>
            </select>
          </div>
        </div>
      </section>

      {/* Storage Usage & JSON Backup */}
      <section className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-[var(--dr-border)] pb-3">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[var(--dr-accent)]" />
            <h2 className="text-base font-semibold text-[var(--dr-text)]">
              Local Storage & Data Portability
            </h2>
          </div>
          <span className="font-mono-tabular text-xs text-[var(--dr-secondary)]">
            Dataset: {formatBytes(storageInfo?.snapshotBytes ?? null)}
          </span>
        </div>

        {storageInfo && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Projects', count: storageInfo.counts.projects },
              { label: 'Sources', count: storageInfo.counts.sources },
              { label: 'Notes', count: storageInfo.counts.notes },
              { label: 'Graph Nodes', count: storageInfo.counts.graphNodes },
              { label: 'Reports', count: storageInfo.counts.reports },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-3"
              >
                <div className="text-xs text-[var(--dr-secondary)]">{item.label}</div>
                <div className="mt-1 font-mono-tabular text-lg font-semibold text-[var(--dr-text)]">
                  {item.count}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="text-xs text-[var(--dr-secondary)] font-mono-tabular">
          Browser Storage Estimate: {formatBytes(storageInfo?.usageBytes ?? null)} used of{' '}
          {formatBytes(storageInfo?.quotaBytes ?? null)} available origin quota.
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleExportAll}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--dr-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            <Download className="w-4 h-4" />
            <span>Export All Data (JSON)</span>
          </button>

          <div className="inline-flex items-center gap-2 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5">
            <select
              value={importMode}
              onChange={(e) => setImportMode(e.target.value as 'merge' | 'replace')}
              aria-label="Import strategy"
              className="bg-transparent text-xs text-[var(--dr-text)] focus:outline-none"
            >
              <option value="merge">Merge with existing</option>
              <option value="replace">Replace local database</option>
            </select>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded bg-[var(--dr-card)] px-2.5 py-1 text-xs font-medium text-[var(--dr-text)] hover:text-[var(--dr-accent)]"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-500/40 px-4 py-2 text-sm font-medium text-rose-400 hover:bg-rose-500/10"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear All Data</span>
          </button>
        </div>
      </section>

      {/* Offline & PWA Status */}
      <section className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--dr-border)] pb-3">
          <div className="flex items-center gap-2">
            {isOnline ? (
              <Wifi className="w-4 h-4 text-[var(--dr-success)]" />
            ) : (
              <WifiOff className="w-4 h-4 text-amber-400" />
            )}
            <h2 className="text-base font-semibold text-[var(--dr-text)]">
              Offline Readiness & PWA
            </h2>
          </div>
          <span
            className={`text-xs font-medium ${
              isOnline ? 'text-[var(--dr-success)]' : 'text-amber-400'
            }`}
          >
            {isOnline ? 'Online' : 'Offline'}
          </span>
        </div>

        <p className="text-xs text-[var(--dr-secondary)] leading-relaxed">
          DeepResearch caches its application shell locally via Service Worker while keeping{' '}
          <code className="font-mono-tabular">/api/*</code> requests uncached. Your notes, sources,
          knowledge graphs, and reports remain readable and editable offline.
        </p>

        <PWAInstallButton variant="compact" />
      </section>

      {/* Server API & Discovery Integration Status */}
      <section className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-[var(--dr-border)] pb-3">
          <Database className="w-4 h-4 text-[var(--dr-primary)]" />
          <h2 className="text-base font-semibold text-[var(--dr-text)]">
            Server API & Discovery Integrations
          </h2>
        </div>

        {healthError ? (
          <p className="text-xs text-[var(--dr-secondary)]">
            Unable to query server integration status right now (offline or unreachable).
          </p>
        ) : !health ? (
          <p className="text-xs text-[var(--dr-secondary)]">Checking server integrations...</p>
        ) : (
          <div className="space-y-3">
            <div className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-[var(--dr-text)]">
                  Optional AI Synthesis Endpoint
                </div>
                <div className="text-xs text-[var(--dr-secondary)]">
                  Server-side only ({health.aiModel}). Configured via server environment variables.
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                  health.aiConfigured ? 'text-[var(--dr-success)]' : 'text-[var(--dr-secondary)]'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{health.aiConfigured ? 'Configured' : 'Disabled'}</span>
              </span>
            </div>

            <div className="divide-y divide-[var(--dr-border)] rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)]">
              {health.providers.map((prov) => (
                <div
                  key={prov.id}
                  className="p-3.5 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-sm font-medium text-[var(--dr-text)]">{prov.name}</div>
                    <div className="text-xs text-[var(--dr-secondary)]">{prov.description}</div>
                  </div>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      prov.configured ? 'text-[var(--dr-success)]' : 'text-[var(--dr-secondary)]'
                    }`}
                  >
                    {prov.configured ? 'Active' : 'Not Configured'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Privacy Notice */}
      <section className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-2">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[var(--dr-success)]" />
          <h2 className="text-sm font-semibold text-[var(--dr-text)]">Privacy Architecture</h2>
        </div>
        <p className="text-xs text-[var(--dr-secondary)] leading-relaxed">
          All research records are stored locally in IndexedDB and LocalStorage. No analytics trackers, telemetry beacons, or hidden remote sync services are active. Server calls occur only when you explicitly click Search Sources, Validate URL, or Run AI Assistant.
        </p>
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear All Local Research Data"
        description="This will permanently erase every project, source, note, finding, graph, timeline event, and report from IndexedDB. Export a JSON backup first if needed."
        confirmLabel="Erase Everything"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={async () => {
          await clearAllData();
          await loadDiagnostics();
          setConfirmClearOpen(false);
          notify('Cleared all IndexedDB research data.', 'info');
        }}
      />
    </div>
  );
};
