import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Loader2, NotebookPen, Sparkles, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { uid, useResearchStore } from '../../hooks/useResearchStore';
import { useToast } from '../../hooks/useToast';
import { fetchServerHealth, runAiResearchTask } from '../../services/apiClient';
import { renderSafeMarkdown } from '../../utils/markdown';

interface AiAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  activeProjectId?: string;
}

type TaskOption = {
  id:
    | 'explain_concept'
    | 'summarize_sources'
    | 'compare_sources'
    | 'generate_outline'
    | 'suggest_questions'
    | 'explain_terminology'
    | 'structure_report';
  label: string;
  placeholder: string;
};

const TASKS: TaskOption[] = [
  { id: 'explain_concept', label: 'Explain Concept', placeholder: 'Which concept or mechanism would you like unpacked?' },
  { id: 'summarize_sources', label: 'Summarize Sources', placeholder: 'Specify focus or leave a brief summary instruction for selected sources...' },
  { id: 'compare_sources', label: 'Compare Sources', placeholder: 'What dimensions should be compared across the selected sources?' },
  { id: 'generate_outline', label: 'Research Outline', placeholder: 'Topic or scope for the research outline...' },
  { id: 'suggest_questions', label: 'Suggest Questions', placeholder: 'Topic or gap where you need stronger inquiry questions...' },
  { id: 'explain_terminology', label: 'Explain Terminology', placeholder: 'Enter domain terms or jargon to define and contrast...' },
  { id: 'structure_report', label: 'Structure Report', placeholder: 'Target audience and structure goals for your report...' },
];

export const AiAssistantDrawer: React.FC<AiAssistantDrawerProps> = ({
  open,
  onClose,
  activeProjectId,
}) => {
  const isOnline = useOnlineStatus();
  const { notify } = useToast();
  const { projects, sources, notes, findings, preferences, saveNote } = useResearchStore();

  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [task, setTask] = useState<TaskOption['id']>('explain_concept');
  const [prompt, setPrompt] = useState('');
  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const project = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const projectSources = useMemo(
    () => (activeProjectId ? sources.filter((s) => s.projectId === activeProjectId) : []),
    [sources, activeProjectId]
  );

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetchServerHealth()
      .then((res) => {
        if (!cancelled) setAiConfigured(res.aiConfigured);
      })
      .catch(() => {
        if (!cancelled) setAiConfigured(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const activeTask = TASKS.find((t) => t.id === task) || TASKS[0];

  const toggleSource = (id: string) => {
    setSelectedSourceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const buildContext = (): string => {
    const parts: string[] = [];
    if (project) {
      parts.push(`Project: ${project.title}\nTopic: ${project.topic}\nDescription: ${project.description}`);
    }
    const chosen = projectSources.filter((s) => selectedSourceIds.includes(s.id));
    if (chosen.length > 0) {
      parts.push(
        'Selected Sources:\n' +
          chosen
            .map(
              (s, idx) =>
                `[${idx + 1}] ${s.title} (${s.author || 'Unknown'}, ${s.publicationDate || 'n.d.'})\nURL: ${s.url}\nDescription: ${s.description}\nNotes: ${s.notes}`
            )
            .join('\n\n')
      );
    }
    if (activeProjectId && task === 'structure_report') {
      const pNotes = notes.filter((n) => n.projectId === activeProjectId).slice(0, 4);
      const pFindings = findings.filter((f) => f.projectId === activeProjectId).slice(0, 6);
      if (pFindings.length > 0) {
        parts.push(
          'Recorded Findings:\n' +
            pFindings.map((f) => `- [${f.claimType}] ${f.title}: ${f.content}`).join('\n')
        );
      }
      if (pNotes.length > 0) {
        parts.push(
          'Note Titles:\n' + pNotes.map((n) => `- ${n.title}: ${n.content.slice(0, 300)}`).join('\n')
        );
      }
    }
    return parts.join('\n\n');
  };

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() && selectedSourceIds.length === 0) return;

    setRunning(true);
    setErrorMsg(null);
    try {
      const effectivePrompt =
        prompt.trim() || `Perform "${activeTask.label}" for the selected research material.`;
      const res = await runAiResearchTask({
        task,
        prompt: effectivePrompt,
        context: buildContext(),
        style: preferences.aiStyle,
      });
      setOutput(res.output);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
    } finally {
      setRunning(false);
    }
  };

  const handleSaveAsNote = async () => {
    if (!output || !activeProjectId) return;
    const now = new Date().toISOString();
    await saveNote(
      {
        id: uid('note'),
        projectId: activeProjectId,
        title: `AI Synthesis: ${activeTask.label}`,
        content: output,
        tags: ['ai-synthesis'],
        linkedSourceIds: selectedSourceIds,
        createdAt: now,
        updatedAt: now,
      },
      true
    );
    notify('Saved AI synthesis as a project note.', 'success');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Optional AI Research Assistant"
      className="no-print fixed inset-0 z-50 flex justify-end bg-black/60"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-lg h-full border-l border-[var(--dr-border)] bg-[var(--dr-sidebar)] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--dr-border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[var(--dr-primary)]" />
            <h2 className="text-sm font-semibold text-[var(--dr-text)]">
              Optional AI Research Assistant
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI assistant"
            className="text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!isOnline && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-300">
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
              <span>You are currently offline. AI synthesis requires connectivity; local notes, sources, graph, and reports remain fully usable.</span>
            </div>
          )}

          {aiConfigured === false && (
            <div className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] p-4 text-xs leading-relaxed text-[var(--dr-secondary)]">
              <p className="font-semibold text-[var(--dr-text)] mb-1">
                Server AI provider not configured
              </p>
              <p>
                DeepResearch keeps AI strictly optional and server-side. Configure{' '}
                <code className="font-mono-tabular text-[var(--dr-accent)]">GEMINI_API_KEY</code>{' '}
                in your server environment to enable concept explanation, source comparison, and
                outline assistance. All local research modules continue working normally.
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--dr-secondary)] mb-2">
              Research Task
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {TASKS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTask(t.id)}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium text-left transition-colors whitespace-nowrap truncate ${
                    task === t.id
                      ? 'border-[var(--dr-primary)] bg-[var(--dr-primary)]/15 text-[var(--dr-text)]'
                      : 'border-[var(--dr-border)] bg-[var(--dr-card)] text-[var(--dr-secondary)] hover:text-[var(--dr-text)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {projectSources.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-[var(--dr-secondary)]">
                  Ground with Project Sources ({selectedSourceIds.length} selected)
                </span>
                {selectedSourceIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedSourceIds([])}
                    className="text-xs text-[var(--dr-accent)] hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="max-h-36 overflow-y-auto rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] divide-y divide-[var(--dr-border)]">
                {projectSources.map((src) => {
                  const checked = selectedSourceIds.includes(src.id);
                  return (
                    <label
                      key={src.id}
                      className="flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-[var(--dr-sidebar)]"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSource(src.id)}
                        className="accent-violet-500 rounded"
                      />
                      <span className="truncate text-[var(--dr-text)]">{src.title}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <form onSubmit={handleRun} className="space-y-3">
            <label className="block text-xs font-medium text-[var(--dr-secondary)]">
              Inquiry Prompt
            </label>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={activeTask.placeholder}
              disabled={aiConfigured === false || !isOnline}
              className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] px-3.5 py-2.5 text-sm text-[var(--dr-text)] placeholder:text-[var(--dr-secondary)] focus:border-[var(--dr-primary)] focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={running || aiConfigured === false || !isOnline}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--dr-primary)] px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 transition-opacity disabled:opacity-40"
            >
              {running ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Synthesizing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Run {activeTask.label}</span>
                </>
              )}
            </button>
          </form>

          {errorMsg && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {errorMsg}
            </div>
          )}

          {output && (
            <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--dr-border)] pb-2.5">
                <span className="text-xs font-semibold text-[var(--dr-secondary)]">
                  Assistant Output (Verify against primary sources)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(output);
                      notify('Copied output to clipboard.', 'success');
                    }}
                    className="inline-flex items-center gap-1 text-xs text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </button>
                  {activeProjectId && (
                    <button
                      type="button"
                      onClick={handleSaveAsNote}
                      className="inline-flex items-center gap-1 text-xs text-[var(--dr-accent)] hover:underline"
                    >
                      <NotebookPen className="w-3.5 h-3.5" />
                      <span>Save Note</span>
                    </button>
                  )}
                </div>
              </div>
              <div
                className="dr-prose text-sm"
                dangerouslySetInnerHTML={{ __html: renderSafeMarkdown(output) }}
              />
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
