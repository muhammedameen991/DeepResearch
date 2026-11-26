import { GoogleGenAI } from '@google/genai';
import { stripHtmlTags, validateSafeExternalUrl } from './security.ts';

export type DiscoveryProvider = 'openalex' | 'crossref' | 'wikipedia' | 'serper';

export interface DiscoveryResultItem {
  id: string;
  title: string;
  url: string;
  description: string;
  author: string;
  publicationDate: string;
  sourceType: 'paper' | 'article' | 'web';
  provider: DiscoveryProvider;
  verified: false;
}

export interface HealthStatusPayload {
  ok: true;
  aiConfigured: boolean;
  aiModel: string;
  providers: Array<{
    id: DiscoveryProvider;
    name: string;
    configured: boolean;
    requiresKey: boolean;
    description: string;
  }>;
}

export function getHealthPayload(): HealthStatusPayload {
  const aiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
  const serperConfigured = Boolean(process.env.SERPER_API_KEY && process.env.SERPER_API_KEY.trim().length > 0);

  return {
    ok: true,
    aiConfigured,
    aiModel: 'gemini-4-hydrogen',
    providers: [
      {
        id: 'openalex',
        name: 'OpenAlex Scholarly Index',
        configured: true,
        requiresKey: false,
        description: 'Open catalog of academic papers, authors, and DOI records.',
      },
      {
        id: 'crossref',
        name: 'Crossref Metadata',
        configured: true,
        requiresKey: false,
        description: 'Peer-reviewed bibliographic metadata and publication records.',
      },
      {
        id: 'wikipedia',
        name: 'Wikipedia Reference',
        configured: true,
        requiresKey: false,
        description: 'Encyclopedic overview articles for background terminology.',
      },
      {
        id: 'serper',
        name: 'Web Search (Serper)',
        configured: serperConfigured,
        requiresKey: true,
        description: serperConfigured
          ? 'Configured via server environment secret.'
          : 'Optional web search provider. Requires SERPER_API_KEY in server environment.',
      },
    ],
  };
}

function reconstructAbstract(invertedIndex?: Record<string, number[]> | null): string {
  if (!invertedIndex || typeof invertedIndex !== 'object') return '';
  const words: Array<[number, string]> = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    if (Array.isArray(positions)) {
      for (const pos of positions) {
        words.push([pos, word]);
      }
    }
  }
  words.sort((a, b) => a[0] - b[0]);
  return words.map(([, w]) => w).join(' ').slice(0, 600);
}

async function fetchJsonWithTimeout(url: string, init?: RequestInit, timeoutMs = 8000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'User-Agent': 'DeepResearchPlatform/1.0 (mailto:research@local.app)',
        Accept: 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      throw new Error(`Upstream provider returned HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function handleDiscover(params: {
  query?: unknown;
  provider?: unknown;
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const rawQuery = typeof params.query === 'string' ? params.query.trim() : '';
  if (rawQuery.length < 2 || rawQuery.length > 300) {
    return {
      status: 400,
      body: { error: 'Search query must be between 2 and 300 characters.' },
    };
  }

  const provider: DiscoveryProvider =
    params.provider === 'crossref' ||
    params.provider === 'wikipedia' ||
    params.provider === 'serper'
      ? params.provider
      : 'openalex';

  try {
    if (provider === 'openalex') {
      const endpoint = `https://api.openalex.org/works?search=${encodeURIComponent(rawQuery)}&per-page=10`;
      const data = (await fetchJsonWithTimeout(endpoint)) as {
        results?: Array<{
          id?: string;
          title?: string;
          doi?: string;
          publication_date?: string;
          publication_year?: number;
          primary_location?: { landing_page_url?: string };
          authorships?: Array<{ author?: { display_name?: string } }>;
          abstract_inverted_index?: Record<string, number[]> | null;
        }>;
      };
      const items: DiscoveryResultItem[] = (data.results ?? [])
        .filter((w) => Boolean(w.title))
        .map((w, idx) => {
          const url = w.doi || w.primary_location?.landing_page_url || w.id || '';
          const authors = (w.authorships ?? [])
            .slice(0, 4)
            .map((a) => a.author?.display_name)
            .filter(Boolean)
            .join(', ');
          const abstract = reconstructAbstract(w.abstract_inverted_index);
          return {
            id: w.id || `openalex-${idx}`,
            title: String(w.title ?? 'Untitled work'),
            url,
            description: abstract || 'No abstract available in OpenAlex metadata.',
            author: authors || 'Unknown author',
            publicationDate: w.publication_date || (w.publication_year ? String(w.publication_year) : ''),
            sourceType: 'paper',
            provider: 'openalex',
            verified: false,
          };
        });
      return { status: 200, body: { provider, query: rawQuery, results: items } };
    }

    if (provider === 'crossref') {
      const endpoint = `https://api.crossref.org/works?query=${encodeURIComponent(rawQuery)}&rows=10`;
      const data = (await fetchJsonWithTimeout(endpoint)) as {
        message?: {
          items?: Array<{
            DOI?: string;
            URL?: string;
            title?: string[];
            author?: Array<{ given?: string; family?: string }>;
            abstract?: string;
            'container-title'?: string[];
            issued?: { 'date-parts'?: number[][] };
          }>;
        };
      };
      const items: DiscoveryResultItem[] = (data.message?.items ?? []).map((item, idx) => {
        const title = item.title?.[0] ? stripHtmlTags(item.title[0]) : 'Untitled Crossref Record';
        const authors = (item.author ?? [])
          .slice(0, 4)
          .map((a) => [a.given, a.family].filter(Boolean).join(' '))
          .filter(Boolean)
          .join(', ');
        const dateParts = item.issued?.['date-parts']?.[0] ?? [];
        const pubDate = dateParts.length
          ? dateParts.map((n) => String(n).padStart(2, '0')).join('-')
          : '';
        const container = item['container-title']?.[0] || '';
        const desc = item.abstract
          ? stripHtmlTags(item.abstract).slice(0, 500)
          : container
            ? `Published in ${container}`
            : 'Crossref bibliographic record';
        return {
          id: item.DOI || `crossref-${idx}`,
          title,
          url: item.URL || (item.DOI ? `https://doi.org/${item.DOI}` : ''),
          description: desc,
          author: authors || 'Unknown author',
          publicationDate: pubDate,
          sourceType: 'paper',
          provider: 'crossref',
          verified: false,
        };
      });
      return { status: 200, body: { provider, query: rawQuery, results: items } };
    }

    if (provider === 'wikipedia') {
      const endpoint = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        rawQuery
      )}&format=json&srlimit=8&utf8=1`;
      const data = (await fetchJsonWithTimeout(endpoint)) as {
        query?: {
          search?: Array<{
            pageid?: number;
            title?: string;
            snippet?: string;
            timestamp?: string;
          }>;
        };
      };
      const items: DiscoveryResultItem[] = (data.query?.search ?? []).map((entry) => {
        const title = entry.title || 'Wikipedia Article';
        const slug = encodeURIComponent(title.replace(/\s+/g, '_'));
        return {
          id: String(entry.pageid ?? title),
          title,
          url: `https://en.wikipedia.org/wiki/${slug}`,
          description: entry.snippet ? stripHtmlTags(entry.snippet) : 'Wikipedia encyclopedia entry.',
          author: 'Wikipedia Contributors',
          publicationDate: entry.timestamp ? entry.timestamp.slice(0, 10) : '',
          sourceType: 'article',
          provider: 'wikipedia',
          verified: false,
        };
      });
      return { status: 200, body: { provider, query: rawQuery, results: items } };
    }

    // Optional Serper web search provider
    const serperKey = process.env.SERPER_API_KEY?.trim();
    if (!serperKey) {
      return {
        status: 503,
        body: {
          configured: false,
          error:
            'Web search provider (Serper) is not configured on this server. Use OpenAlex, Crossref, Wikipedia, or manual source entry.',
        },
      };
    }

    const data = (await fetchJsonWithTimeout('https://google.serper.dev/search', {
      method: 'POST',
      headers: {
        'X-API-KEY': serperKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ q: rawQuery, num: 10 }),
    })) as {
      organic?: Array<{
        title?: string;
        link?: string;
        snippet?: string;
        date?: string;
      }>;
    };

    const items: DiscoveryResultItem[] = (data.organic ?? []).map((r, idx) => ({
      id: `serper-${idx}-${r.link ?? idx}`,
      title: r.title || 'Web Result',
      url: r.link || '',
      description: r.snippet || '',
      author: '',
      publicationDate: r.date || '',
      sourceType: 'web',
      provider: 'serper',
      verified: false,
    }));
    return { status: 200, body: { provider, query: rawQuery, results: items } };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Discovery provider request failed.';
    return {
      status: 502,
      body: {
        error: `Discovery request failed: ${message}. You can still add sources manually.`,
      },
    };
  }
}

function extractMeta(html: string, pattern: RegExp): string {
  const match = html.match(pattern);
  return match?.[1] ? stripHtmlTags(match[1]).slice(0, 400) : '';
}

export async function handleValidateSource(params: {
  url?: unknown;
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const rawUrl = typeof params.url === 'string' ? params.url : '';
  const check = await validateSafeExternalUrl(rawUrl);
  if (!check.ok) {
    return { status: 400, body: { reachable: false, error: check.reason } };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const res = await fetch(check.url.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'DeepResearchValidator/1.0',
        Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
      },
    });

    // Re-validate final URL after redirects against SSRF
    const finalCheck = await validateSafeExternalUrl(res.url || check.url.toString());
    if (!finalCheck.ok) {
      return {
        status: 400,
        body: { reachable: false, error: 'Redirect target blocked by network safety rules.' },
      };
    }

    const contentType = res.headers.get('content-type') || '';
    let title = '';
    let description = '';
    let author = '';
    let publicationDate = '';

    if (contentType.includes('text/html') || contentType.includes('application/xhtml')) {
      const reader = res.body?.getReader();
      let html = '';
      if (reader) {
        const decoder = new TextDecoder();
        let bytesRead = 0;
        while (bytesRead < 131_072) {
          const { done, value } = await reader.read();
          if (done) break;
          bytesRead += value.byteLength;
          html += decoder.decode(value, { stream: true });
          if (html.includes('</head>')) break;
        }
        await reader.cancel().catch(() => undefined);
      }

      title = extractMeta(html, /<title[^>]*>([\s\S]*?)<\/title>/i);
      description =
        extractMeta(html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
        extractMeta(html, /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
      author =
        extractMeta(html, /<meta[^>]+name=["']author["'][^>]+content=["']([^"']+)["']/i) ||
        extractMeta(html, /<meta[^>]+name=["']citation_author["'][^>]+content=["']([^"']+)["']/i);
      publicationDate =
        extractMeta(html, /<meta[^>]+name=["']citation_publication_date["'][^>]+content=["']([^"']+)["']/i) ||
        extractMeta(html, /<meta[^>]+property=["']article:published_time["'][^>]+content=["']([^"']+)["']/i);
    }

    return {
      status: 200,
      body: {
        reachable: res.ok,
        httpStatus: res.status,
        finalUrl: res.url,
        contentType,
        checkedAt: new Date().toISOString(),
        extracted: { title, description, author, publicationDate },
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach URL';
    return {
      status: 200,
      body: {
        reachable: false,
        checkedAt: new Date().toISOString(),
        error: message,
      },
    };
  } finally {
    clearTimeout(timer);
  }
}

export type AiTaskType =
  | 'explain_concept'
  | 'summarize_sources'
  | 'compare_sources'
  | 'generate_outline'
  | 'suggest_questions'
  | 'explain_terminology'
  | 'structure_report';

export async function handleAiRequest(params: {
  task?: unknown;
  prompt?: unknown;
  context?: unknown;
  style?: unknown;
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      status: 503,
      body: {
        configured: false,
        error: 'Optional AI assistant is not configured on the server. Add GEMINI_API_KEY to enable it.',
      },
    };
  }

  const prompt = typeof params.prompt === 'string' ? params.prompt.trim() : '';
  const context = typeof params.context === 'string' ? params.context.trim().slice(0, 24_000) : '';
  const task = typeof params.task === 'string' ? params.task : 'explain_concept';
  const style = typeof params.style === 'string' ? params.style : 'analytical';

  if (prompt.length < 2 || prompt.length > 6000) {
    return { status: 400, body: { error: 'Prompt must be between 2 and 6000 characters.' } };
  }

  const taskDirectives: Record<string, string> = {
    explain_concept: 'Explain the requested concept clearly, accurately, and rigorously for a researcher.',
    summarize_sources: 'Summarize the provided source metadata and notes. Only state claims present in the provided material.',
    compare_sources: 'Compare the provided sources: highlight agreements, contradictions, methodological differences, and gaps.',
    generate_outline: 'Generate a structured Markdown research outline with clear sections and open inquiry points.',
    suggest_questions: 'Suggest 5–7 focused, non-trivial research questions that advance investigation.',
    explain_terminology: 'Define the technical terminology clearly with domain context and distinctions.',
    structure_report: 'Organize the provided findings, notes, and sources into a structured report draft, clearly separating source-backed claims from interpretations.',
  };

  const systemInstruction = [
    'You are an optional research synthesis assistant inside DeepResearch.',
    taskDirectives[task] || taskDirectives.explain_concept,
    `Response style preference: ${style}.`,
    'CRITICAL INTEGRITY RULES:',
    '1. Never invent citations, DOIs, URLs, publication dates, or author names.',
    '2. Only cite sources explicitly supplied in the provided context.',
    '3. Explicitly distinguish between claims directly supported by supplied sources and general background reasoning or open hypotheses.',
  ].join('\n');

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const fullPrompt = context ? `RESEARCH CONTEXT:\n${context}\n\nUSER REQUEST:\n${prompt}` : prompt;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: fullPrompt,
      config: {
        systemInstruction,
      },
    });

    const text = response.text?.trim() || '';
    if (!text) {
      return { status: 502, body: { error: 'AI provider returned an empty response.' } };
    }

    return {
      status: 200,
      body: {
        configured: true,
        model: 'gemini-4-hydrogen',
        output: text,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI request failed.';
    return {
      status: 502,
      body: {
        error: message,
      },
    };
  }
}
