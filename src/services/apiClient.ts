import type { AiStylePreference } from '../types/research';

export interface ServerProviderStatus {
  id: 'openalex' | 'crossref' | 'wikipedia' | 'serper';
  name: string;
  configured: boolean;
  requiresKey: boolean;
  description: string;
}

export interface HealthResponse {
  ok: boolean;
  aiConfigured: boolean;
  aiModel: string;
  providers: ServerProviderStatus[];
}

export interface DiscoverResult {
  id: string;
  title: string;
  url: string;
  description: string;
  author: string;
  publicationDate: string;
  sourceType: 'paper' | 'article' | 'web';
  provider: string;
  verified: false;
}

export interface ValidationResult {
  reachable: boolean;
  httpStatus?: number;
  finalUrl?: string;
  checkedAt: string;
  error?: string;
  extracted?: {
    title: string;
    description: string;
    author: string;
    publicationDate: string;
  };
}

export async function fetchServerHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Unable to check server integration status');
  }
  return (await res.json()) as HealthResponse;
}

export async function discoverSources(
  query: string,
  provider: 'openalex' | 'crossref' | 'wikipedia' | 'serper'
): Promise<{ results: DiscoverResult[]; error?: string }> {
  const res = await fetch('/api/discover', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, provider }),
  });
  const data = (await res.json()) as { results?: DiscoverResult[]; error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Discovery request failed (${res.status})`);
  }
  return { results: data.results ?? [] };
}

export async function validateSourceUrl(url: string): Promise<ValidationResult> {
  const res = await fetch('/api/validate-source', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  const data = (await res.json()) as ValidationResult & { error?: string };
  if (!res.ok && res.status >= 400 && !data.checkedAt) {
    throw new Error(data.error || 'Validation failed');
  }
  return data;
}

export async function runAiResearchTask(params: {
  task:
    | 'explain_concept'
    | 'summarize_sources'
    | 'compare_sources'
    | 'generate_outline'
    | 'suggest_questions'
    | 'explain_terminology'
    | 'structure_report';
  prompt: string;
  context?: string;
  style?: AiStylePreference;
}): Promise<{ output: string; model: string }> {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as { output?: string; model?: string; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'AI request failed');
  }
  return {
    output: data.output || '',
    model: data.model || 'gemini-4-hydrogen',
  };
}
