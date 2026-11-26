import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Compass,
  FileText,
  Lock,
  Network,
  NotebookPen,
  Search,
  Shield,
} from 'lucide-react';
import { PWAInstallButton } from '../components/ui/PWAInstallButton';
import { useResearchStore } from '../hooks/useResearchStore';
import { useToast } from '../hooks/useToast';
import type { AppView, CitationStyle } from '../types/research';

interface LandingPageProps {
  onNavigate: (view: AppView) => void;
}

const SAMPLE_PREVIEW_NODES = [
  { id: 'n1', label: 'Local-First Core', x: 95, y: 110, color: '#8B5CF6' },
  { id: 'n2', label: 'IndexedDB Store', x: 250, y: 65, color: '#38BDF8' },
  { id: 'n3', label: 'Source Citations', x: 265, y: 175, color: '#22C55E' },
  { id: 'n4', label: 'Structured Report', x: 410, y: 115, color: '#F59E0B' },
];

const SAMPLE_PREVIEW_CITATIONS: Record<CitationStyle, string> = {
  apa: 'Kleppmann, M., Wiggins, A., van Hardenberg, P., & McGranaghan, M. (2019). Local-first software: You own your data, in spite of the cloud. Ink & Switch. https://www.inkandswitch.com/local-first/',
  mla: 'Kleppmann, Martin, et al. "Local-First Software: You Own Your Data, in Spite of the Cloud." Ink & Switch, 2019, https://www.inkandswitch.com/local-first/.',
  chicago: 'Kleppmann, Martin, Adam Wiggins, Peter van Hardenberg, and Mark McGranaghan. "Local-First Software: You Own Your Data, in Spite of the Cloud." Ink & Switch. Published 2019. https://www.inkandswitch.com/local-first/.',
};

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const { projects, createProject } = useResearchStore();
  const { notify } = useToast();
  const [topicInput, setTopicInput] = useState('');
  const [previewCitationStyle, setPreviewCitationStyle] = useState<CitationStyle>('apa');
  const [activePreviewNode, setActivePreviewNode] = useState('n1');
  const [heroImgOk, setHeroImgOk] = useState(true);
  const [vaultImgOk, setVaultImgOk] = useState(true);

  const handleStartTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = topicInput.trim();
    if (!trimmed) {
      onNavigate({ page: 'dashboard' });
      return;
    }
    const created = await createProject({
      title: trimmed,
      topic: trimmed,
      description: `Research workspace initialized for ${trimmed}.`,
    });
    notify(`Created workspace "${created.title}".`, 'success');
    onNavigate({ page: 'workspace', projectId: created.id, tab: 'discovery' });
  };

  return (
    <div className="min-h-screen bg-[var(--dr-bg)] text-[var(--dr-text)]">
      {/* Three-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--dr-border)] bg-[var(--dr-bg)]/90 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-[var(--dr-text)] whitespace-nowrap shrink-0"
          >
            DeepResearch
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--dr-secondary)]">
            <a
              href="#capabilities"
              className="hover:text-[var(--dr-text)] transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#workflow"
              className="hover:text-[var(--dr-text)] transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#knowledge-graph"
              className="hover:text-[var(--dr-text)] transition-colors whitespace-nowrap shrink-0"
            >
              Knowledge Graph
            </a>
            <a
              href="#privacy"
              className="hover:text-[var(--dr-text)] transition-colors whitespace-nowrap shrink-0"
            >
              Privacy
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'dashboard' })}
              className="rounded-lg bg-[var(--dr-primary)] px-4 py-2 text-xs sm:text-sm font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              {projects.length > 0 ? 'Open Workspace' : 'Launch App'}
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-14 pb-20 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <div className="text-xs font-medium text-[var(--dr-accent)]">
                Research. Discover. Organize. Understand.
              </div>
              <h1
                className="font-bold tracking-tight text-[var(--dr-text)] leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', textWrap: 'balance' }}
              >
                Local-first research intelligence for rigorous synthesis.
              </h1>
              <p className="text-base sm:text-lg text-[var(--dr-secondary)] max-w-2xl leading-relaxed">
                Discover scholarly sources, verify references, map concept relationships on an interactive knowledge graph, author Markdown notes, and publish structured reports—stored directly in your browser.
              </p>

              <form
                onSubmit={handleStartTopic}
                className="flex flex-col sm:flex-row gap-2.5 max-w-xl pt-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[var(--dr-secondary)] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    value={topicInput}
                    onChange={(e) => setTopicInput(e.target.value)}
                    placeholder="Enter a research topic to start a workspace..."
                    className="w-full rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] pl-10 pr-4 py-3 text-sm text-[var(--dr-text)] placeholder:text-[var(--dr-secondary)] focus:border-[var(--dr-primary)] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--dr-primary)] px-5 py-3 text-sm font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                >
                  <span>Start Research</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[var(--dr-secondary)]">
                <span>IndexedDB + LocalStorage persistence</span>
                <span aria-hidden="true">·</span>
                <span>Offline PWA ready</span>
                <span aria-hidden="true">·</span>
                <span>No mandatory accounts or paid keys</span>
                <PWAInstallButton variant="compact" />
              </div>
            </div>

            {/* Animated Research Constellation + Generated Hero Visual */}
            <div className="lg:col-span-5 relative rounded-2xl border border-[var(--dr-border)] bg-[var(--dr-card)] overflow-hidden min-h-[340px] flex flex-col justify-between">
              {heroImgOk ? (
                <img
                  src="/src/assets/images/hero_research_constellation_1795690539226.jpg"
                  alt="Dark obsidian research workstation with luminous knowledge network"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgOk(false)}
                  className="absolute inset-0 w-full h-full object-cover opacity-75"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-[#171B24] via-[#0B0D12] to-[#11141B]" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D12] via-[#0B0D12]/35 to-transparent" />

              {/* Lightweight animated SVG research constellation overlay */}
              <svg
                viewBox="0 0 440 240"
                className="relative z-10 w-full h-56 pointer-events-none"
                aria-hidden="true"
              >
                <g stroke="#38BDF8" strokeOpacity="0.4" strokeWidth="1.2">
                  <line x1="80" y1="80" x2="210" y2="55" />
                  <line x1="210" y1="55" x2="345" y2="95" />
                  <line x1="80" y1="80" x2="165" y2="155" />
                  <line x1="165" y1="155" x2="295" y2="165" />
                  <line x1="210" y1="55" x2="295" y2="165" />
                  <line x1="345" y1="95" x2="295" y2="165" />
                </g>
                {[
                  { x: 80, y: 80, r: 5, c: '#8B5CF6', dur: '4s' },
                  { x: 210, y: 55, r: 6, c: '#38BDF8', dur: '5.5s' },
                  { x: 345, y: 95, r: 5, c: '#8B5CF6', dur: '4.8s' },
                  { x: 165, y: 155, r: 5.5, c: '#22C55E', dur: '6s' },
                  { x: 295, y: 165, r: 5, c: '#38BDF8', dur: '5s' },
                ].map((pt, i) => (
                  <g key={i}>
                    <circle cx={pt.x} cy={pt.y} r={pt.r + 5} fill={pt.c} fillOpacity="0.16">
                      <animate
                        attributeName="r"
                        values={`${pt.r + 3};${pt.r + 8};${pt.r + 3}`}
                        dur={pt.dur}
                        repeatCount="indefinite"
                      />
                    </circle>
                    <circle cx={pt.x} cy={pt.y} r={pt.r} fill={pt.c} />
                  </g>
                ))}
              </svg>

              <div className="relative z-10 p-6 space-y-1">
                <div className="text-xs font-medium text-[var(--dr-accent)]">
                  Unified Workspace
                </div>
                <p className="text-sm text-[var(--dr-text)] font-medium">
                  Questions, verified sources, concept graphs, and structured reports linked in one local vault.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Overview (Asymmetric Bento Grid) */}
        <section
          id="capabilities"
          className="max-w-7xl mx-auto px-6 py-16 border-t border-[var(--dr-border)]"
        >
          <div className="max-w-2xl space-y-2 mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--dr-text)]">
              Built for end-to-end inquiry
            </h2>
            <p className="text-sm sm:text-base text-[var(--dr-secondary)]">
              Every stage of serious research—from framing initial questions to exporting print-ready reports—lives inside a fast, lightweight workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="md:col-span-2 rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-3">
              <Compass className="w-5 h-5 text-[var(--dr-accent)]" />
              <h3 className="text-lg font-semibold text-[var(--dr-text)]">
                01. Live Discovery & Question Tracking
              </h3>
              <p className="text-sm text-[var(--dr-secondary)] leading-relaxed">
                Search OpenAlex scholarly works, Crossref DOI metadata, and Wikipedia references directly from your project. Break topics into subtopics, track unresolved questions, and organize findings into themes.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-3">
              <BookOpen className="w-5 h-5 text-[var(--dr-primary)]" />
              <h3 className="text-lg font-semibold text-[var(--dr-text)]">
                02. Source Library
              </h3>
              <p className="text-sm text-[var(--dr-secondary)] leading-relaxed">
                Manage metadata, run URL reachability checks, detect duplicate references automatically, and generate APA, MLA, or Chicago citations.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-3">
              <NotebookPen className="w-5 h-5 text-[var(--dr-success)]" />
              <h3 className="text-lg font-semibold text-[var(--dr-text)]">
                03. Autosaved Markdown Notes
              </h3>
              <p className="text-sm text-[var(--dr-secondary)] leading-relaxed">
                Write in split-pane Markdown with sanitized preview, automatic IndexedDB saving, tag filtering, and direct source linking.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-3">
              <Calendar className="w-5 h-5 text-[var(--dr-accent)]" />
              <h3 className="text-lg font-semibold text-[var(--dr-text)]">
                04. Chronological Timeline
              </h3>
              <p className="text-sm text-[var(--dr-secondary)] leading-relaxed">
                Plot publications, policy shifts, and milestones chronologically with source links to trace how ideas evolved.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-3">
              <FileText className="w-5 h-5 text-[var(--dr-primary)]" />
              <h3 className="text-lg font-semibold text-[var(--dr-text)]">
                05. Provenance-Aware Reports
              </h3>
              <p className="text-sm text-[var(--dr-secondary)] leading-relaxed">
                Compile structured reports that clearly separate source-backed evidence from interpretations, then export to Markdown, HTML, or PDF.
              </p>
            </div>
          </div>
        </section>

        {/* Research Workflow */}
        <section
          id="workflow"
          className="max-w-7xl mx-auto px-6 py-16 border-t border-[var(--dr-border)]"
        >
          <div className="max-w-2xl space-y-2 mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--dr-text)]">
              Structured research workflow
            </h2>
            <p className="text-sm sm:text-base text-[var(--dr-secondary)]">
              Move methodically from raw questions to verified synthesis without losing provenance.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: '01. Frame Inquiry',
                detail: 'Define your topic, break it into subtopics, and track open vs. resolved research questions.',
              },
              {
                step: '02. Collect & Verify',
                detail: 'Discover scholarly records or add sources manually, validate links, and flag duplicates.',
              },
              {
                step: '03. Map & Annotate',
                detail: 'Connect concepts on the knowledge graph, plot timeline events, and capture Markdown notes.',
              },
              {
                step: '04. Author & Export',
                detail: 'Assemble sections with explicit source-backed provenance and export clean Markdown, HTML, or PDF.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-5 space-y-2"
              >
                <div className="text-sm font-semibold text-[var(--dr-accent)]">{item.step}</div>
                <p className="text-sm text-[var(--dr-secondary)] leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Knowledge Graph & Source Management Showcases */}
        <section
          id="knowledge-graph"
          className="max-w-7xl mx-auto px-6 py-16 border-t border-[var(--dr-border)] space-y-10"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--dr-primary)]">
                <Network className="w-4 h-4" />
                <span>Interactive Knowledge Graph</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--dr-text)]">
                Visualize how concepts, evidence, and questions connect
              </h2>
              <p className="text-sm sm:text-base text-[var(--dr-secondary)] leading-relaxed">
                Rendered in lightweight SVG for crisp performance even on integrated graphics and 8 GB RAM laptops. Drag nodes, pan and zoom, link nodes to specific sources and questions, and export graph JSON anytime.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-4">
              <svg viewBox="0 0 480 230" className="w-full h-56 rounded-lg bg-[var(--dr-bg)]">
                <g stroke="#334155" strokeWidth="1.5">
                  <line x1="95" y1="110" x2="250" y2="65" />
                  <line x1="95" y1="110" x2="265" y2="175" />
                  <line x1="250" y1="65" x2="410" y2="115" />
                  <line x1="265" y1="175" x2="410" y2="115" />
                </g>
                {SAMPLE_PREVIEW_NODES.map((n) => {
                  const selected = activePreviewNode === n.id;
                  return (
                    <g
                      key={n.id}
                      transform={`translate(${n.x}, ${n.y})`}
                      className="cursor-pointer"
                      onClick={() => setActivePreviewNode(n.id)}
                    >
                      {selected && (
                        <circle
                          r={24}
                          fill="none"
                          stroke="#F3F4F6"
                          strokeWidth="1.5"
                          strokeDasharray="3 3"
                        />
                      )}
                      <circle r={17} fill="#171B24" stroke={n.color} strokeWidth="2.5" />
                      <circle r={4} fill={n.color} />
                      <text
                        y={32}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="600"
                        fill="#F3F4F6"
                      >
                        {n.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
              <div className="mt-3 flex items-center justify-between text-xs text-[var(--dr-secondary)] px-1">
                <span>
                  Selected node:{' '}
                  <strong className="text-[var(--dr-text)]">
                    {SAMPLE_PREVIEW_NODES.find((x) => x.id === activePreviewNode)?.label}
                  </strong>
                </span>
                <span>Click nodes to inspect</span>
              </div>
            </div>
          </div>

          {/* Source Management & Reports Showcase */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-[var(--dr-text)]">
                  Source Library & Citation Templates
                </h3>
                <div className="flex items-center gap-1 rounded-lg bg-[var(--dr-bg)] p-1 border border-[var(--dr-border)]">
                  {(['apa', 'mla', 'chicago'] as const).map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setPreviewCitationStyle(style)}
                      className={`px-2.5 py-1 text-xs rounded uppercase transition-colors ${
                        previewCitationStyle === style
                          ? 'bg-[var(--dr-card)] text-[var(--dr-text)] font-medium'
                          : 'text-[var(--dr-secondary)]'
                      }`}
                    >
                      {style}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-xs text-[var(--dr-secondary)]">
                Citations are formatted strictly from saved metadata—no fabricated dates, authors, or DOIs.
              </p>
              <div className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-4 text-xs leading-relaxed text-[var(--dr-text)] font-mono">
                {SAMPLE_PREVIEW_CITATIONS[previewCitationStyle]}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 space-y-4">
              <h3 className="text-lg font-semibold text-[var(--dr-text)]">
                Structured Reports with Claim Provenance
              </h3>
              <p className="text-xs text-[var(--dr-secondary)]">
                Every report section distinguishes verifiable evidence from researcher interpretation before export to Markdown, HTML, or Print/PDF.
              </p>
              <div className="space-y-2.5">
                <div className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-3.5">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-[var(--dr-text)]">05. Findings</span>
                    <span className="text-[var(--dr-success)]">Source-Backed Evidence</span>
                  </div>
                  <p className="text-xs text-[var(--dr-secondary)]">
                    Claims tied directly to reviewed sources and cited in your References list.
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-bg)] p-3.5">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-[var(--dr-text)]">06. Analysis</span>
                    <span className="text-[var(--dr-accent)]">Researcher Interpretation</span>
                  </div>
                  <p className="text-xs text-[var(--dr-secondary)]">
                    Synthetic arguments, trade-offs, and open hypotheses clearly marked as interpretation.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Privacy Section */}
        <section
          id="privacy"
          className="max-w-7xl mx-auto px-6 py-16 border-t border-[var(--dr-border)]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 rounded-2xl border border-[var(--dr-border)] bg-[var(--dr-card)] overflow-hidden aspect-[4/3]">
              {vaultImgOk ? (
                <img
                  src="/src/assets/images/privacy_vault_architecture_1795690540000.jpg"
                  alt="Obsidian local storage vault prism"
                  referrerPolicy="no-referrer"
                  onError={() => setVaultImgOk(false)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[var(--dr-card)]">
                  <Lock className="w-12 h-12 text-[var(--dr-primary)]" />
                </div>
              )}
            </div>
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--dr-success)]">
                <Shield className="w-4 h-4" />
                <span>Local-First Privacy Architecture</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--dr-text)]">
                Your research library stays on your machine
              </h2>
              <p className="text-sm sm:text-base text-[var(--dr-secondary)] leading-relaxed">
                Projects, sources, notes, graphs, timelines, and reports are persisted in your browser&apos;s IndexedDB. Export complete JSON backups anytime, restore across devices, and work offline as an installable PWA. Optional AI assistance runs strictly on-demand through server endpoints without exposing keys to the browser.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-sm">
                <div className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] p-4">
                  <div className="font-semibold text-[var(--dr-text)]">Zero Vendor Lock-In</div>
                  <p className="text-xs text-[var(--dr-secondary)] mt-1">
                    Full JSON archive export/import, Markdown notes, and standalone HTML reports.
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] p-4">
                  <div className="font-semibold text-[var(--dr-text)]">Optional AI Integration</div>
                  <p className="text-xs text-[var(--dr-secondary)] mt-1">
                    Works 100% without AI keys; server-side assistant activates only when configured.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="max-w-7xl mx-auto px-6 py-16 border-t border-[var(--dr-border)] text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--dr-text)]">
            Ready to organize your next investigation?
          </h2>
          <p className="text-sm sm:text-base text-[var(--dr-secondary)] max-w-xl mx-auto">
            Open your local workspace in seconds. No sign-up required.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'dashboard' })}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--dr-primary)] px-6 py-3 text-sm font-medium text-white hover:opacity-90 transition-opacity"
            >
              <span>Open Research Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--dr-border)] bg-[var(--dr-sidebar)]">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--dr-secondary)]">
          <span>DeepResearch — Research. Discover. Organize. Understand.</span>
          <span>
            Developed by Ameen —{' '}
            <a
              href="https://iamameen.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--dr-accent)] hover:underline"
            >
              https://iamameen.vercel.app/
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
};
