import type { CitationStyle, Source } from '../types/research';

function extractYear(dateStr: string): string {
  const match = dateStr.match(/\b(1[6-9]\d{2}|20\d{2}|21\d{2})\b/);
  return match ? match[1] : '';
}

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function generateCitation(source: Pick<Source, 'title' | 'author' | 'publicationDate' | 'collectionDate' | 'url' | 'sourceType'>, style: CitationStyle): string {
  const author = source.author.trim();
  const title = source.title.trim() || 'Untitled source';
  const year = extractYear(source.publicationDate);
  const domain = getDomain(source.url);
  const urlPart = source.url.trim();
  const accessed = source.collectionDate
    ? new Date(source.collectionDate).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  if (style === 'apa') {
    const authorSeg = author ? `${author}. ` : '';
    const dateSeg = year ? `(${year}). ` : '(n.d.). ';
    const titleSeg = `${title}. `;
    const publisherSeg = domain ? `${domain}. ` : '';
    return `${authorSeg}${dateSeg}${titleSeg}${publisherSeg}${urlPart}`.trim();
  }

  if (style === 'mla') {
    const authorSeg = author ? `${author}. ` : '';
    const titleSeg = `"${title}." `;
    const siteSeg = domain ? `${domain}, ` : '';
    const dateSeg = year ? `${year}, ` : '';
    const urlSeg = urlPart ? `${urlPart}. ` : '';
    const accessSeg = accessed ? `Accessed ${accessed}.` : '';
    return `${authorSeg}${titleSeg}${siteSeg}${dateSeg}${urlSeg}${accessSeg}`.trim();
  }

  // Chicago 17th Notes & Bibliography style
  const authorSeg = author ? `${author}. ` : '';
  const titleSeg = `"${title}." `;
  const siteSeg = domain ? `${domain}. ` : '';
  const pubSeg = year ? `Published ${year}. ` : '';
  const accessSeg = accessed ? `Accessed ${accessed}. ` : '';
  return `${authorSeg}${titleSeg}${siteSeg}${pubSeg}${accessSeg}${urlPart}`.trim();
}
