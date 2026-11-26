import type { Source } from '../types/research';

export function normalizeUrlForComparison(rawUrl: string): string {
  if (!rawUrl.trim()) return '';
  try {
    const url = new URL(rawUrl.trim());
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const cleanParams = new URLSearchParams();
    for (const [k, v] of url.searchParams.entries()) {
      if (!k.toLowerCase().startsWith('utm_') && k.toLowerCase() !== 'ref' && k.toLowerCase() !== 'fbclid') {
        cleanParams.append(k, v);
      }
    }
    const query = cleanParams.toString();
    const pathname = url.pathname.replace(/\/+$/, '') || '';
    return `${host}${pathname}${query ? `?${query}` : ''}`;
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

function getTrigrams(text: string): Set<string> {
  const normalized = `  ${text.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim()}  `;
  const grams = new Set<string>();
  for (let i = 0; i <= normalized.length - 3; i++) {
    grams.add(normalized.slice(i, i + 3));
  }
  return grams;
}

export function titleSimilarity(a: string, b: string): number {
  const s1 = a.trim().toLowerCase();
  const s2 = b.trim().toLowerCase();
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;
  const g1 = getTrigrams(s1);
  const g2 = getTrigrams(s2);
  let overlap = 0;
  for (const g of g1) {
    if (g2.has(g)) overlap += 1;
  }
  return (2 * overlap) / (g1.size + g2.size);
}

export interface DuplicateMatch {
  source: Source;
  reason: 'exact-url' | 'similar-title';
  score: number;
}

export function findDuplicateSources(
  candidate: { title: string; url: string; ignoreId?: string },
  existingSources: Source[]
): DuplicateMatch[] {
  const normCandidateUrl = normalizeUrlForComparison(candidate.url);
  const matches: DuplicateMatch[] = [];

  for (const s of existingSources) {
    if (candidate.ignoreId && s.id === candidate.ignoreId) continue;

    if (normCandidateUrl && normalizeUrlForComparison(s.url) === normCandidateUrl) {
      matches.push({ source: s, reason: 'exact-url', score: 1 });
      continue;
    }

    const sim = titleSimilarity(candidate.title, s.title);
    if (sim >= 0.78) {
      matches.push({ source: s, reason: 'similar-title', score: sim });
    }
  }

  return matches;
}
