# DeepResearch

**Research. Discover. Organize. Understand.**

DeepResearch is a local-first research intelligence web application built for collecting sources, structuring inquiry questions, mapping concept relationships, writing Markdown notes, tracking timelines, and exporting structured reports.

## Key Features

- **Local-First Persistence:** All projects, sources, notes, findings, research questions, knowledge graphs, timelines, and reports are stored locally in IndexedDB, with UI preferences in LocalStorage.
- **Source Discovery & Library:** Query live public scholarly indexes (OpenAlex, Crossref, Wikipedia) or add sources manually. Includes duplicate URL/title detection, reachability checks, and APA / MLA / Chicago citation formatting.
- **Interactive Knowledge Graph:** Lightweight SVG canvas supporting node creation, labeled edges, smooth dragging, pan/zoom, search, source/question linking, and JSON export.
- **Markdown Notes & Reports:** Autosaved Markdown editor with sanitized HTML preview, plus a structured 8-section Report Builder with explicit source-backed vs. interpretation provenance and Markdown, HTML, and Print/PDF export.
- **Optional Server-Side AI Assistant:** Disabled gracefully when unconfigured; activates when `GEMINI_API_KEY` is provided in server environment variables without exposing secrets to the browser.
- **Installable PWA:** Offline-capable application shell with explicit `/api/*` cache exclusion and JSON backup/restore.

## Environment Variables

Copy `.env.example` to `.env` for local development if using optional server integrations:

- `GEMINI_API_KEY` (optional): Enables the server-side `/api/ai` assistant endpoint.
- `SERPER_API_KEY` (optional): Enables expanded web search in `/api/discover`.
- `APP_URL` (optional): Public deployment URL.

All core workspace features work locally without any API keys.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Production Build

```bash
npm run build
npm start
```

## Deploying to Vercel

1. Push this repository to GitHub (`.env` files are ignored by `.gitignore`; never commit secrets).
2. Import the repository in the Vercel dashboard.
3. Vercel automatically detects `vercel.json`, builds the Vite frontend into `dist/`, and deploys `/api/*.ts` as serverless functions.
4. Optionally configure `GEMINI_API_KEY` and `SERPER_API_KEY` in **Vercel Project Settings -> Environment Variables**.

## Footer

Developed by Ameen — https://iamameen.vercel.app/
