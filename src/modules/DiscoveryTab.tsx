import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  ExternalLink,
  HelpCircle,
  Layers,
  Loader2,
  Plus,
  Search,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { uid, useResearchStore } from '../hooks/useResearchStore';
import { useToast } from '../hooks/useToast';
import { discoverSources, type DiscoverResult } from '../services/apiClient';
import type {
  ClaimType,
  Finding,
  Project,
  QuestionPriority,
  QuestionStatus,
  ResearchQuestion,
  Source,
  WorkspaceTab,
} from '../types/research';
import { generateCitation } from '../utils/citations';
import { findDuplicateSources } from '../utils/duplicateDetection';

interface DiscoveryTabProps {
  project: Project;
  onSwitchTab: (tab: WorkspaceTab) => void;
}

export const DiscoveryTab: React.FC<DiscoveryTabProps> = ({ project, onSwitchTab }) => {
  const {
    questions,
    sources,
    findings,
    preferences,
    updateProject,
    saveQuestion,
    deleteQuestion,
    saveSource,
    saveFinding,
    deleteFinding,
  } = useResearchStore();
  const isOnline = useOnlineStatus();
  const { notify } = useToast();

  // Live Discovery Search State
  const [searchQuery, setSearchQuery] = useState(project.topic || project.title);
  const [provider, setProvider] = useState<'openalex' | 'crossref' | 'wikipedia' | 'serper'>(
    preferences.preferredDiscoveryProvider
  );
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<DiscoverResult[]>([]);

  // Subtopic State
  const [subTitle, setSubTitle] = useState('');
  const [subSummary, setSubSummary] = useState('');

  // Question State
  const [newQuestion, setNewQuestion] = useState('');
  const [newPriority, setNewPriority] = useState<QuestionPriority>('medium');
  const [questionFilter, setQuestionFilter] = useState<'all' | 'unresolved' | 'resolved'>('all');

  // Finding State
  const [findingTitle, setFindingTitle] = useState('');
  const [findingContent, setFindingContent] = useState('');
  const [findingTheme, setFindingTheme] = useState('Core Evidence');
  const [findingClaimType, setFindingClaimType] = useState<ClaimType>('source-backed');
  const [findingSourceId, setFindingSourceId] = useState('');
  const [selectedThemeFilter, setSelectedThemeFilter] = useState('all');

  const projectQuestions = useMemo(
    () => questions.filter((q) => q.projectId === project.id),
    [questions, project.id]
  );
  const projectSources = useMemo(
    () => sources.filter((s) => s.projectId === project.id),
    [sources, project.id]
  );
  const projectFindings = useMemo(
    () => findings.filter((f) => f.projectId === project.id),
    [findings, project.id]
  );

  const filteredQuestions = projectQuestions.filter((q) => {
    if (questionFilter === 'unresolved') return q.status !== 'resolved';
    if (questionFilter === 'resolved') return q.status === 'resolved';
    return true;
  });

  const themes = useMemo(
    () => Array.from(new Set(projectFindings.map((f) => f.theme || 'General'))),
    [projectFindings]
  );

  const filteredFindings = projectFindings.filter(
    (f) => selectedThemeFilter === 'all' || (f.theme || 'General') === selectedThemeFilter
  );

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    if (!isOnline) {
      setSearchError('You are offline. Live discovery requires internet connectivity; use Manual Source Entry in the Sources tab.');
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const res = await discoverSources(searchQuery.trim(), provider);
      setResults(res.results);
      if (res.results.length === 0) {
        setSearchError('No matching records returned by this provider. Try broader terms, another provider, or add sources manually.');
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Discovery query failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleSaveResultToSources = async (item: DiscoverResult) => {
    const dupes = findDuplicateSources({ title: item.title, url: item.url }, projectSources);
    if (dupes.length > 0) {
      notify(`Similar source already saved: "${dupes[0].source.title}".`, 'info');
      return;
    }
    const now = new Date().toISOString();
    const newSource: Source = {
      id: uid('src'),
      projectId: project.id,
      title: item.title,
      url: item.url,
      description: item.description,
      author: item.author,
      publicationDate: item.publicationDate,
      collectionDate: now.slice(0, 10),
      sourceType: item.sourceType,
      tags: [item.provider],
      notes: '',
      summary: item.description,
      citation: '',
      reviewStatus: 'unreviewed',
      favorite: false,
      provider: item.provider,
      createdAt: now,
      updatedAt: now,
    };
    newSource.citation = generateCitation(newSource, preferences.defaultCitationStyle);
    await saveSource(newSource, true);
    notify(`Saved "${item.title}" to Sources (status: unreviewed).`, 'success');
  };

  const handleAddSubtopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subTitle.trim()) return;
    await updateProject(
      {
        ...project,
        subtopics: [
          ...project.subtopics,
          {
            id: uid('sub'),
            title: subTitle.trim(),
            summary: subSummary.trim(),
            status: 'in-progress',
          },
        ],
      },
      'Added research subtopic'
    );
    setSubTitle('');
    setSubSummary('');
    notify('Subtopic added.', 'success');
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestion.trim()) return;
    const now = new Date().toISOString();
    const q: ResearchQuestion = {
      id: uid('q'),
      projectId: project.id,
      question: newQuestion.trim(),
      status: 'open',
      priority: newPriority,
      answerSummary: '',
      linkedSourceIds: [],
      createdAt: now,
      updatedAt: now,
    };
    await saveQuestion(q, true);
    setNewQuestion('');
    notify('Research question added.', 'success');
  };

  const handleAddFinding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!findingTitle.trim() || !findingContent.trim()) return;
    const now = new Date().toISOString();
    const finding: Finding = {
      id: uid('find'),
      projectId: project.id,
      title: findingTitle.trim(),
      content: findingContent.trim(),
      theme: findingTheme.trim() || 'General',
      claimType: findingClaimType,
      linkedSourceIds: findingSourceId ? [findingSourceId] : [],
      linkedQuestionIds: [],
      createdAt: now,
      updatedAt: now,
    };
    await saveFinding(finding, true);
    setFindingTitle('');
    setFindingContent('');
    setFindingSourceId('');
    notify('Finding recorded.', 'success');
  };

  return (
    <div className="space-y-8">
      {/* Live Discovery Search */}
      <section className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--dr-text)]">
              Source Discovery
            </h2>
            <p className="text-xs text-[var(--dr-secondary)] mt-0.5">
              Query live academic and reference indexes. Saved results default to unreviewed until verified.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSwitchTab('sources')}
            className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs font-medium text-[var(--dr-text)] hover:border-[var(--dr-accent)] transition-colors whitespace-nowrap"
          >
            Add Source Manually
          </button>
        </div>

        <form onSubmit={handleDiscover} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Enter research topic, keywords, or DOI query..."
            className="flex-1 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3.5 py-2 text-sm text-[var(--dr-text)] placeholder:text-[var(--dr-secondary)] focus:border-[var(--dr-primary)] focus:outline-none"
          />
          <select
            value={provider}
            onChange={(e) =>
              setProvider(e.target.value as 'openalex' | 'crossref' | 'wikipedia' | 'serper')
            }
            aria-label="Discovery provider"
            className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
          >
            <option value="openalex">OpenAlex (Papers)</option>
            <option value="crossref">Crossref (DOI)</option>
            <option value="wikipedia">Wikipedia (Overview)</option>
            <option value="serper">Serper Web (Optional Key)</option>
          </select>
          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--dr-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {searching ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Searching...</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                <span>Search Sources</span>
              </>
            )}
          </button>
        </form>

        {!isOnline && (
          <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-300">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>Offline mode active. Live discovery providers are unavailable; add sources manually in the Sources tab.</span>
          </div>
        )}

        {searchError && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{searchError}</span>
          </div>
        )}

        {results.length > 0 && (
          <div className="divide-y divide-[var(--dr-border)] rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)]">
            {results.map((item) => {
              const alreadySaved = findDuplicateSources(
                { title: item.title, url: item.url },
                projectSources
              ).length > 0;
              return (
                <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[var(--dr-secondary)]">
                      <span>{item.provider}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.publicationDate || 'Date unknown'}</span>
                      <span aria-hidden="true">·</span>
                      <span>Unverified external record</span>
                    </div>
                    <h3 className="text-sm font-semibold text-[var(--dr-text)]">{item.title}</h3>
                    <p className="text-xs text-[var(--dr-secondary)] line-clamp-2">
                      {item.author ? `${item.author} — ` : ''}
                      {item.description}
                    </p>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[var(--dr-accent)] hover:underline break-all"
                      >
                        <span>{item.url}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSaveResultToSources(item)}
                    disabled={alreadySaved}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      alreadySaved
                        ? 'border border-[var(--dr-border)] text-[var(--dr-success)] cursor-default'
                        : 'border border-[var(--dr-border)] bg-[var(--dr-card)] text-[var(--dr-text)] hover:border-[var(--dr-primary)]'
                    }`}
                  >
                    {alreadySaved ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="w-3.5 h-3.5 text-[var(--dr-accent)]" />
                        <span>Save Source</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Research Questions & Subtopics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Research Questions */}
        <section className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[var(--dr-accent)]" />
              <h2 className="text-base font-semibold text-[var(--dr-text)]">
                Research Questions
              </h2>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-[var(--dr-bg)] p-1 border border-[var(--dr-border)]">
              {(['all', 'unresolved', 'resolved'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setQuestionFilter(f)}
                  className={`px-2.5 py-1 text-xs rounded-md capitalize transition-colors ${
                    questionFilter === f
                      ? 'bg-[var(--dr-card)] text-[var(--dr-text)] font-medium'
                      : 'text-[var(--dr-secondary)] hover:text-[var(--dr-text)]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleAddQuestion} className="flex gap-2">
            <input
              type="text"
              value={newQuestion}
              onChange={(e) => setNewQuestion(e.target.value)}
              placeholder="Formulate a focused research question..."
              className="flex-1 min-w-0 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
            />
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as QuestionPriority)}
              aria-label="Question priority"
              className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-2.5 py-2 text-xs text-[var(--dr-text)]"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <button
              type="submit"
              aria-label="Add question"
              className="rounded-lg bg-[var(--dr-primary)] px-3 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>

          <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
            {filteredQuestions.length === 0 ? (
              <p className="text-xs text-[var(--dr-secondary)] py-4">
                No questions in this view yet. Add questions to guide your investigation.
              </p>
            ) : (
              filteredQuestions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-medium text-[var(--dr-text)]">{q.question}</div>
                    <button
                      type="button"
                      onClick={() => deleteQuestion(q)}
                      aria-label="Delete question"
                      className="text-[var(--dr-secondary)] hover:text-rose-400 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <select
                      value={q.status}
                      onChange={(e) =>
                        saveQuestion({ ...q, status: e.target.value as QuestionStatus })
                      }
                      aria-label="Question status"
                      className="rounded border border-[var(--dr-border)] bg-[var(--dr-card)] px-2 py-1 text-xs text-[var(--dr-text)]"
                    >
                      <option value="open">Open</option>
                      <option value="investigating">Investigating</option>
                      <option value="resolved">Resolved</option>
                    </select>
                    <span className="text-[var(--dr-secondary)]">Priority: {q.priority}</span>
                  </div>
                  <textarea
                    rows={2}
                    value={q.answerSummary}
                    onChange={(e) => saveQuestion({ ...q, answerSummary: e.target.value })}
                    placeholder="Record emerging evidence or resolution notes..."
                    className="w-full rounded border border-[var(--dr-border)] bg-[var(--dr-card)] px-2.5 py-1.5 text-xs text-[var(--dr-text)] placeholder:text-[var(--dr-secondary)] focus:border-[var(--dr-primary)] focus:outline-none"
                  />
                </div>
              ))
            )}
          </div>
        </section>

        {/* Subtopics Breakdown */}
        <section className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--dr-primary)]" />
            <h2 className="text-base font-semibold text-[var(--dr-text)]">
              Topic Subtopics
            </h2>
          </div>

          <form onSubmit={handleAddSubtopic} className="space-y-2">
            <input
              type="text"
              value={subTitle}
              onChange={(e) => setSubTitle(e.target.value)}
              placeholder="Subtopic name..."
              className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={subSummary}
                onChange={(e) => setSubSummary(e.target.value)}
                placeholder="Brief scope or angle to investigate..."
                className="flex-1 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-2 text-xs text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-sidebar)] px-3.5 py-2 text-xs font-medium text-[var(--dr-text)] hover:border-[var(--dr-primary)] whitespace-nowrap"
              >
                Add Subtopic
              </button>
            </div>
          </form>

          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {project.subtopics.length === 0 ? (
              <p className="text-xs text-[var(--dr-secondary)] py-4">
                Break your main research topic into smaller subtopics to track coverage.
              </p>
            ) : (
              project.subtopics.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-sm font-medium text-[var(--dr-text)]">{sub.title}</div>
                    {sub.summary && (
                      <p className="text-xs text-[var(--dr-secondary)]">{sub.summary}</p>
                    )}
                    <select
                      value={sub.status}
                      onChange={(e) =>
                        updateProject({
                          ...project,
                          subtopics: project.subtopics.map((s) =>
                            s.id === sub.id
                              ? {
                                  ...s,
                                  status: e.target.value as 'pending' | 'in-progress' | 'covered',
                                }
                              : s
                          ),
                        })
                      }
                      aria-label="Subtopic coverage status"
                      className="mt-1 rounded border border-[var(--dr-border)] bg-[var(--dr-card)] px-2 py-0.5 text-xs text-[var(--dr-text)]"
                    >
                      <option value="pending">Pending</option>
                      <option value="in-progress">In Progress</option>
                      <option value="covered">Covered</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateProject({
                        ...project,
                        subtopics: project.subtopics.filter((s) => s.id !== sub.id),
                      })
                    }
                    aria-label="Delete subtopic"
                    className="text-[var(--dr-secondary)] hover:text-rose-400 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Findings & Themes Synthesis */}
      <section className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--dr-text)]">
              Findings & Thematic Grouping
            </h2>
            <p className="text-xs text-[var(--dr-secondary)]">
              Distinguish source-backed evidence from your own interpretations or hypotheses.
            </p>
          </div>
          {themes.length > 0 && (
            <select
              value={selectedThemeFilter}
              onChange={(e) => setSelectedThemeFilter(e.target.value)}
              aria-label="Filter findings by theme"
              className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] px-3 py-1.5 text-xs text-[var(--dr-text)]"
            >
              <option value="all">All Themes ({projectFindings.length})</option>
              {themes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}
        </div>

        <form onSubmit={handleAddFinding} className="grid grid-cols-1 md:grid-cols-4 gap-3 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-4">
          <input
            type="text"
            value={findingTitle}
            onChange={(e) => setFindingTitle(e.target.value)}
            placeholder="Finding headline..."
            className="md:col-span-2 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
          />
          <input
            type="text"
            value={findingTheme}
            onChange={(e) => setFindingTheme(e.target.value)}
            placeholder="Theme (e.g., Methodology)"
            className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
          />
          <select
            value={findingClaimType}
            onChange={(e) => setFindingClaimType(e.target.value as ClaimType)}
            aria-label="Claim provenance type"
            className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] px-3 py-2 text-sm text-[var(--dr-text)]"
          >
            <option value="source-backed">Source-Backed</option>
            <option value="interpretation">Interpretation</option>
            <option value="hypothesis">Hypothesis</option>
          </select>
          <textarea
            rows={2}
            value={findingContent}
            onChange={(e) => setFindingContent(e.target.value)}
            placeholder="Describe the evidence, nuance, or analytical takeaway..."
            className="md:col-span-3 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] px-3 py-2 text-sm text-[var(--dr-text)] focus:border-[var(--dr-primary)] focus:outline-none"
          />
          <div className="flex flex-col gap-2">
            <select
              value={findingSourceId}
              onChange={(e) => setFindingSourceId(e.target.value)}
              aria-label="Link supporting source"
              className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] px-3 py-2 text-xs text-[var(--dr-text)]"
            >
              <option value="">No source linked</option>
              {projectSources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-lg bg-[var(--dr-primary)] px-3 py-2 text-xs font-medium text-white hover:opacity-90"
            >
              Record Finding
            </button>
          </div>
        </form>

        {filteredFindings.length === 0 ? (
          <p className="text-xs text-[var(--dr-secondary)] py-3">
            No findings recorded yet. Group observations under themes to feed directly into your reports.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredFindings.map((f) => {
              const linked = projectSources.filter((s) => f.linkedSourceIds.includes(s.id));
              return (
                <div
                  key={f.id}
                  className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 text-xs text-[var(--dr-secondary)]">
                        <span>{f.theme}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            f.claimType === 'source-backed'
                              ? 'text-[var(--dr-success)]'
                              : f.claimType === 'interpretation'
                                ? 'text-[var(--dr-accent)]'
                                : 'text-amber-400'
                          }
                        >
                          {f.claimType === 'source-backed'
                            ? 'Source-Backed'
                            : f.claimType === 'interpretation'
                              ? 'Interpretation'
                              : 'Hypothesis'}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-[var(--dr-text)]">{f.title}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteFinding(f)}
                      aria-label="Delete finding"
                      className="text-[var(--dr-secondary)] hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--dr-secondary)]">{f.content}</p>
                  {linked.length > 0 && (
                    <div className="text-xs text-[var(--dr-accent)] pt-1">
                      Source: {linked.map((s) => s.title).join(', ')}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
