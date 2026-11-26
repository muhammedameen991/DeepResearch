import { escapeHtml, renderSafeMarkdown } from './markdown';

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function slugifyFilename(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'deepresearch-export'
  );
}

export function buildStandaloneHtmlReport(params: {
  title: string;
  projectTitle: string;
  sections: Array<{ title: string; content: string; provenance: string }>;
  references: string[];
}): string {
  const sectionHtml = params.sections
    .map((sec) => {
      const provenanceLabel =
        sec.provenance === 'source-backed'
          ? 'Source-Backed Evidence'
          : sec.provenance === 'interpretation'
            ? 'Researcher Interpretation'
            : 'Mixed Synthesis';
      return `
      <section style="margin-bottom: 28px;">
        <div style="display:flex; justify-content:space-between; align-items:baseline; border-bottom:1px solid #e2e8f0; padding-bottom:6px; margin-bottom:12px;">
          <h2 style="margin:0; font-size:1.25rem; color:#0f172a;">${escapeHtml(sec.title)}</h2>
          <span style="font-size:0.75rem; color:#475569;">${escapeHtml(provenanceLabel)}</span>
        </div>
        <div class="prose">${renderSafeMarkdown(sec.content || '_No content authored._')}</div>
      </section>`;
    })
    .join('\n');

  const refsHtml = params.references.length
    ? `<ol style="padding-left:20px; line-height:1.6;">${params.references
        .map((r) => `<li style="margin-bottom:8px;">${escapeHtml(r)}</li>`)
        .join('')}</ol>`
    : '<p style="color:#64748b;">No references attached to this report.</p>';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.title)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background: #ffffff; max-width: 820px; margin: 48px auto; padding: 0 24px; line-height: 1.65; }
    h1 { font-size: 2rem; margin-bottom: 6px; letter-spacing: -0.02em; }
    .meta { color: #475569; font-size: 0.875rem; margin-bottom: 36px; border-bottom: 2px solid #0f172a; padding-bottom: 16px; }
    .prose p { margin-bottom: 12px; }
    .prose ul, .prose ol { margin-bottom: 12px; padding-left: 24px; }
    .prose blockquote { border: 1px solid #e2e8f0; background: #f8fafc; padding: 10px 14px; border-radius: 6px; color: #334155; }
    .prose code { background: #f1f5f9; padding: 2px 5px; border-radius: 4px; font-size: 0.875em; }
    a { color: #0284c7; }
    footer { margin-top: 48px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 0.75rem; color: #64748b; }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(params.title)}</h1>
    <div class="meta">Project: ${escapeHtml(params.projectTitle)} &middot; Exported ${escapeHtml(
      new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    )}</div>
  </header>
  ${sectionHtml}
  <section style="margin-top: 32px;">
    <h2 style="font-size:1.25rem; border-bottom:1px solid #e2e8f0; padding-bottom:6px; margin-bottom:12px;">References</h2>
    ${refsHtml}
  </section>
  <footer>Generated with DeepResearch — Local-First Research Intelligence Platform</footer>
</body>
</html>`;
}
