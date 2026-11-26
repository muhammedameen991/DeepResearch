import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  FileCode,
  FileEdit,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import {
  createDefaultReportSections,
  uid,
  useResearchStore,
} from '../hooks/useResearchStore';
import { useToast } from '../hooks/useToast';
import type { CitationStyle, Project, Report, ReportSection } from '../types/research';
import { generateCitation } from '../utils/citations';
import {
  buildStandaloneHtmlReport,
  downloadTextFile,
  slugifyFilename,
} from '../utils/exportHelpers';
import { renderSafeMarkdown } from '../utils/markdown';

interface ReportsTabProps {
  project: Project;
}

export const ReportsTab: React.FC<ReportsTabProps> = ({ project }) => {
  const {
    reports,
    sources,
    notes,
    findings,
    preferences,
    saveReport,
    deleteReport,
  } = useResearchStore();
  const { notify } = useToast();

  const projectReports = useMemo(
    () =>
      reports
        .filter((r) => r.projectId === project.id)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [reports, project.id]
  );
  const projectSources = useMemo(
    () => sources.filter((s) => s.projectId === project.id),
    [sources, project.id]
  );
  const projectNotes = useMemo(
    () => notes.filter((n) => n.projectId === project.id),
    [notes, project.id]
  );
  const projectFindings = useMemo(
    () => findings.filter((f) => f.projectId === project.id),
    [findings, project.id]
  );

  const [activeReportId, setActiveReportId] = useState<string | null>(
    projectReports[0]?.id || null
  );
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [deleteTarget, setDeleteTarget] = useState<Report | null>(null);

  const activeReport = useMemo(
    () => projectReports.find((r) => r.id === activeReportId) || projectReports[0] || null,
    [projectReports, activeReportId]
  );

  const handleCreateReport = async () => {
    const now = new Date().toISOString();
    const rep: Report = {
      id: uid('rep'),
      projectId: project.id,
      title: `${project.title} — Research Report`,
      citationStyle: preferences.defaultCitationStyle,
      sections: createDefaultReportSections(),
      selectedSourceIds: projectSources.map((s) => s.id),
      selectedNoteIds: [],
      selectedFindingIds: projectFindings.map((f) => f.id),
      createdAt: now,
      updatedAt: now,
    };
    await saveReport(rep, true);
    setActiveReportId(rep.id);
    notify('Created structured report draft.', 'success');
  };

  const updateActive = (patch: Partial<Report>) => {
    if (!activeReport) return;
    void saveReport({ ...activeReport, ...patch });
  };

  const updateSection = (sectionId: string, patch: Partial<ReportSection>) => {
    if (!activeReport) return;
    updateActive({
      sections: activeReport.sections.map((s) =>
        s.id === sectionId ? { ...s, ...patch } : s
      ),
    });
  };

  const moveSection = (index: number, dir: -1 | 1) => {
    if (!activeReport) return;
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= activeReport.sections.length) return;
    const copy = [...activeReport.sections];
    const [item] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, item);
    updateActive({ sections: copy });
  };

  const compiledReferences = useMemo(() => {
    if (!activeReport) return [];
    return projectSources
      .filter((s) => activeReport.selectedSourceIds.includes(s.id))
      .map((s) => generateCitation(s, activeReport.citationStyle));
  }, [activeReport, projectSources]);

  const insertMaterialIntoSection = (sectionKey: ReportSection['key'], textToAppend: string) => {
    if (!activeReport) return;
    const target = activeReport.sections.find((s) => s.key === sectionKey) || activeReport.sections[0];
    if (!target) return;
    const nextContent = target.content.trim()
      ? `${target.content.trim()}\n\n${textToAppend}`
      : textToAppend;
    updateSection(target.id, { content: nextContent });
    notify(`Inserted content into "${target.title}".`, 'success');
  };

  const handleExportMarkdown = () => {
    if (!activeReport) return;
    const body = activeReport.sections
      .map(
        (s) =>
          `## ${s.title}\n*Provenance: ${
            s.provenance === 'source-backed'
              ? 'Source-Backed Evidence'
              : s.provenance === 'interpretation'
                ? 'Researcher Interpretation'
                : 'Mixed Synthesis'
          }*\n\n${s.content || '_No content authored._'}`
      )
      .join('\n\n');
    const refs = compiledReferences.length
      ? `## References (${activeReport.citationStyle.toUpperCase()})\n\n${compiledReferences
          .map((r, i) => `${i + 1}. ${r}`)
          .join('\n')}`
      : '## References\n\n_No sources selected._';
    const md = `# ${activeReport.title}\n\nProject: ${project.title}\n\n${body}\n\n${refs}\n`;
    downloadTextFile(
      `${slugifyFilename(activeReport.title)}.md`,
      md,
      'text/markdown;charset=utf-8'
    );
    notify('Exported Markdown report.', 'success');
  };

  const handleExportHtml = () => {
    if (!activeReport) return;
    const html = buildStandaloneHtmlReport({
      title: activeReport.title,
      projectTitle: project.title,
      sections: activeReport.sections,
      references: compiledReferences,
    });
    downloadTextFile(
      `${slugifyFilename(activeReport.title)}.html`,
      html,
      'text/html;charset=utf-8'
    );
    notify('Exported standalone HTML report.', 'success');
  };

  const handlePrintPdf = () => {
    if (!activeReport) return;
    setMode('preview');
    window.setTimeout(() => window.print(), 120);
  };

  return (
    <div className="space-y-5">
      {/* Report Toolbar */}
      <div className="no-print rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {projectReports.length > 0 && (
            <select
              value={activeReport?.id || ''}
              onChange={(e) => setActiveReportId(e.target.value)}
              aria-label="Select report"
              className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-sm text-[var(--dr-text)] max-w-xs"
            >
              {projectReports.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={handleCreateReport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--dr-primary)] px-3.5 py-1.5 text-sm font-medium text-white hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            <span>New Report</span>
          </button>
        </div>

        {activeReport && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-0.5">
              <button
                type="button"
                onClick={() => setMode('edit')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs ${
                  mode === 'edit'
                    ? 'bg-[var(--dr-card)] text-[var(--dr-text)] font-medium'
                    : 'text-[var(--dr-secondary)]'
                }`}
              >
                <FileEdit className="w-3.5 h-3.5" />
                <span>Builder</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('preview')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs ${
                  mode === 'preview'
                    ? 'bg-[var(--dr-card)] text-[var(--dr-text)] font-medium'
                    : 'text-[var(--dr-secondary)]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
            </div>
            <button
              type="button"
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs font-medium text-[var(--dr-text)] hover:border-[var(--dr-accent)]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Markdown</span>
            </button>
            <button
              type="button"
              onClick={handleExportHtml}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs font-medium text-[var(--dr-text)] hover:border-[var(--dr-accent)]"
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>HTML</span>
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs font-medium text-[var(--dr-text)] hover:border-[var(--dr-success)]"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(activeReport)}
              aria-label="Delete report"
              className="rounded-lg border border-[var(--dr-border)] p-1.5 text-[var(--dr-secondary)] hover:text-rose-400"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {!activeReport ? (
        <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-12 text-center space-y-3">
          <p className="text-sm font-medium text-[var(--dr-text)]">No research reports yet</p>
          <p className="text-xs text-[var(--dr-secondary)] max-w-md mx-auto">
            Build structured reports combining verified sources, notes, and findings with strict citation provenance and print-ready PDF export.
          </p>
          <button
            type="button"
            onClick={handleCreateReport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--dr-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            <span>Create Report</span>
          </button>
        </div>
      ) : mode === 'edit' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Sections Editor */}
          <div className="xl:col-span-8 space-y-4">
            <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-5 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1">
                <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                  Report Title
                </label>
                <input
                  type="text"
                  value={activeReport.title}
                  onChange={(e) => updateActive({ title: e.target.value })}
                  className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-base font-semibold text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-1">
                  References Style
                </label>
                <select
                  value={activeReport.citationStyle}
                  onChange={(e) =>
                    updateActive({ citationStyle: e.target.value as CitationStyle })
                  }
                  className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)]"
                >
                  <option value="apa">APA 7th</option>
                  <option value="mla">MLA 9th</option>
                  <option value="chicago">Chicago 17th</option>
                </select>
              </div>
            </div>

            {activeReport.sections.map((section, idx) => (
              <div
                key={section.id}
                className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-xs text-[var(--dr-secondary)]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <input
                      type="text"
                      value={section.title}
                      onChange={(e) => updateSection(section.id, { title: e.target.value })}
                      className="bg-transparent text-sm font-semibold text-[var(--dr-text)] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={section.provenance}
                      onChange={(e) =>
                        updateSection(section.id, {
                          provenance: e.target.value as ReportSection['provenance'],
                        })
                      }
                      aria-label="Section provenance classification"
                      className="rounded border border-[var(--dr-border)] bg-[var(--dr-bg)] px-2 py-1 text-xs text-[var(--dr-text)]"
                    >
                      <option value="source-backed">Source-Backed</option>
                      <option value="mixed">Mixed Synthesis</option>
                      <option value="interpretation">Interpretation</option>
                    </select>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSection(idx, -1)}
                      aria-label="Move section up"
                      className="rounded border border-[var(--dr-border)] p-1 text-[var(--dr-secondary)] hover:text-[var(--dr-text)] disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeReport.sections.length - 1}
                      onClick={() => moveSection(idx, 1)}
                      aria-label="Move section down"
                      className="rounded border border-[var(--dr-border)] p-1 text-[var(--dr-secondary)] hover:text-[var(--dr-text)] disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <textarea
                  rows={4}
                  value={section.content}
                  onChange={(e) => updateSection(section.id, { content: e.target.value })}
                  placeholder={`Author ${section.title.toLowerCase()} in Markdown...`}
                  className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-3 text-sm text-[var(--dr-text)] placeholder:text-[var(--dr-secondary)] focus:border-[var(--dr-primary)] focus:outline-none"
                />
              </div>
            ))}
          </div>

          {/* Evidence Selector Sidebar */}
          <aside className="xl:col-span-4 space-y-4">
            <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[var(--dr-text)]">
                Cited Sources ({activeReport.selectedSourceIds.length}/{projectSources.length})
              </h3>
              <p className="text-xs text-[var(--dr-secondary)]">
                Only selected sources appear in References. Citations are generated strictly from verified metadata.
              </p>
              <div className="max-h-48 overflow-y-auto rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] divide-y divide-[var(--dr-border)]">
                {projectSources.length === 0 ? (
                  <p className="p-3 text-xs text-[var(--dr-secondary)]">No project sources yet.</p>
                ) : (
                  projectSources.map((s) => {
                    const checked = activeReport.selectedSourceIds.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className="flex items-start gap-2 px-3 py-2 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const next = checked
                              ? activeReport.selectedSourceIds.filter((id) => id !== s.id)
                              : [...activeReport.selectedSourceIds, s.id];
                            updateActive({ selectedSourceIds: next });
                          }}
                          className="mt-0.5 accent-violet-500"
                        />
                        <span className="text-[var(--dr-text)]">{s.title}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[var(--dr-text)]">
                Select & Insert Findings ({projectFindings.length})
              </h3>
              <div className="max-h-48 overflow-y-auto space-y-2">
                {projectFindings.length === 0 ? (
                  <p className="text-xs text-[var(--dr-secondary)]">No recorded findings yet.</p>
                ) : (
                  projectFindings.map((f) => {
                    const selected = activeReport.selectedFindingIds.includes(f.id);
                    return (
                      <div
                        key={f.id}
                        className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-2.5 text-xs space-y-1.5"
                      >
                        <label className="flex items-start gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => {
                              const next = selected
                                ? activeReport.selectedFindingIds.filter((id) => id !== f.id)
                                : [...activeReport.selectedFindingIds, f.id];
                              updateActive({ selectedFindingIds: next });
                            }}
                            className="mt-0.5 accent-violet-500"
                          />
                          <span className="font-medium text-[var(--dr-text)]">{f.title}</span>
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            insertMaterialIntoSection(
                              f.claimType === 'interpretation' ? 'analysis' : 'findings',
                              `**${f.title}** *(${f.claimType})* — ${f.content}`
                            )
                          }
                          className="text-[var(--dr-accent)] hover:underline"
                        >
                          Insert into {f.claimType === 'interpretation' ? 'Analysis' : 'Findings'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[var(--dr-text)]">
                Select & Insert Notes ({projectNotes.length})
              </h3>
              <div className="max-h-48 overflow-y-auto space-y-2">
                {projectNotes.length === 0 ? (
                  <p className="text-xs text-[var(--dr-secondary)]">No notes yet.</p>
                ) : (
                  projectNotes.map((n) => {
                    const selected = activeReport.selectedNoteIds.includes(n.id);
                    return (
                      <div
                        key={n.id}
                        className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-2.5 text-xs space-y-1.5"
                      >
                        <label className="flex items-start gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => {
                              const next = selected
                                ? activeReport.selectedNoteIds.filter((id) => id !== n.id)
                                : [...activeReport.selectedNoteIds, n.id];
                              updateActive({ selectedNoteIds: next });
                            }}
                            className="mt-0.5 accent-violet-500"
                          />
                          <span className="font-medium text-[var(--dr-text)]">{n.title}</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => insertMaterialIntoSection('background', n.content)}
                          className="text-[var(--dr-accent)] hover:underline"
                        >
                          Insert into Background
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </aside>
        </div>
      ) : (
        /* Compiled Print-Ready Report Preview */
        <article className="print-only-report rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-8 max-w-4xl mx-auto space-y-8">
          <header className="border-b border-[var(--dr-border)] pb-6 space-y-2">
            <div className="text-xs text-[var(--dr-secondary)]">
              {project.title} · Compiled {new Date().toLocaleDateString()}
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-[var(--dr-text)]">
              {activeReport.title}
            </h1>
          </header>

          {activeReport.sections.map((section) => (
            <section key={section.id} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--dr-border)] pb-2">
                <h2 className="text-lg font-semibold text-[var(--dr-text)]">{section.title}</h2>
                <span
                  className={`text-xs ${
                    section.provenance === 'source-backed'
                      ? 'text-[var(--dr-success)]'
                      : section.provenance === 'interpretation'
                        ? 'text-[var(--dr-accent)]'
                        : 'text-[var(--dr-secondary)]'
                  }`}
                >
                  {section.provenance === 'source-backed'
                    ? 'Source-Backed Evidence'
                    : section.provenance === 'interpretation'
                      ? 'Researcher Interpretation'
                      : 'Mixed Synthesis'}
                </span>
              </div>
              {section.content.trim() ? (
                <div
                  className="dr-prose"
                  dangerouslySetInnerHTML={{ __html: renderSafeMarkdown(section.content) }}
                />
              ) : (
                <p className="text-xs italic text-[var(--dr-secondary)]">
                  No content authored in this section.
                </p>
              )}
            </section>
          ))}

          <section className="space-y-3 pt-4 border-t border-[var(--dr-border)]">
            <h2 className="text-lg font-semibold text-[var(--dr-text)]">
              References ({activeReport.citationStyle.toUpperCase()})
            </h2>
            {compiledReferences.length === 0 ? (
              <p className="text-xs text-[var(--dr-secondary)]">
                No sources attached to this report.
              </p>
            ) : (
              <ol className="list-decimal pl-5 space-y-2 text-sm text-[var(--dr-text)]">
                {compiledReferences.map((ref, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {ref}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </article>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Report"
        description={`Delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete Report"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteReport(deleteTarget);
            setActiveReportId(null);
            setDeleteTarget(null);
            notify('Report deleted.', 'success');
          }
        }}
      />
    </div>
  );
};
