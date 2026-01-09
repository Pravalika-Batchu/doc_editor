# Tiptap Document Editor with Real-Time Pagination

Production-ready prototype for OpenSphere's LegalBridge: Tiptap editor with dynamic page breaks matching US Letter print (8.5x11in, 1in margins). Visualizes USCIS doc layout like Google Docs/Word.



## Setup
1. Clone: `git clone <repo>`
2. Install: `npm install`
3. Dev: `npm run dev` (localhost:3000)
4. Build: `npm run build`
5. Deploy: Vercel (GitHub connect)

## Features
- **Visual Breaks (Req 1)**: Gray lines separate pages; updates on type/edit/paste/delete (debounced 300ms).
- **Print Match (Req 2)**: CSS `@media print` + 1in margins; Ctrl+P yields exact output (tested Chrome).
- **Formatting (Req 3)**: StarterKit: Headings (# H1), bold/italic (**bold**), bullets (- item). Breaks calc w/ mixed (bold lines ~40px vs para 35px).
- **Edges (Req 4)**: Reflows edits; DOM measures varying heights (long paras orphan to new page; no split for MVP).
- **Optional: Page Numbers**: "Page X" below breaks (screen footer, print @page)—tracks USCIS multi-page.

## Approach
1. **Update Hook**: Debounce → Get JSON → Remove old `pageBreak`/`pageNumber` nodes (recursive filter, compact holes).
2. **Measure**: Parse JSON to ProseMirror Node/Fragment → Serialize to hidden `<div>` (672px wide, Times 12pt) → Sum `offsetHeight` of top-level blocks until >872px.
3. **Insert**: Rebuild JSON w/ `{ type: 'pageBreak' }` + `{ type: 'pageNumber', attrs: { page: X } }` at overflows → Set via `setContent({ emitUpdate: false })` (no loops).
4. **Visual/Print**: Screen: Gray border w/ margins; Print: `page-break-before: always` (hides line).

Uses ProseMirror DOMSerializer for accuracy (mixed content paginates correctly, e.g., bullets + bold).

## Trade-Offs/Limitations
| Aspect | Trade-Off |
|--------|------------|
| Perf | DOM re-render per update: Fine for <10pg legal docs; lags 100+pg (cache heights next). |
| Splitting | Long unsplittable blocks (e.g., 2pg para) full to next page (add hyphenation lib w/ time). |
| Browser | Heights at 96dpi; ~2-5% variance print (test per browser). |
| Nested | Top-level blocks only; tables need `@tiptap/table` extension. |
| Initial | 500ms delay for first paginate (user sees typing first). |

No backend (client-only); assumes short sessions.

## Improvements w/ More Time
- **Split Overflow**: Break long paras at sentences (regex + insert soft break).
- **Enhancements**: Header/footer inputs, PDF export (html2pdf.js w/ print styles), tables (extension + span breaks).
- **Perf/UX**: Virtual measure (estimate heights w/o DOM), zoom/print preview button, Y.js collab.
- **Testing**: Jest for reflow edges; Lighthouse for perf.

## Stack
- Next.js 14 + Tailwind v4 (CSS-first, `@import "tailwindcss"`)
- Tiptap v2 + StarterKit + Custom PageBreak/PageNumber (block/atom nodes)
- ProseMirror for Fragment/serialize (height accuracy)

AI (Grok) assisted boilerplate/debug (e.g., TS guards, "unknown node type" fixed via flatMap/filter). I owned logic (DOM measure, reflow), tested edges (paste formatted list → correct heights). Explored LegalBridge demo (login: legalbridge-demo@legalbridge.ai / LegalBridgedemo1234#)—pagination fits Drafting for multi-page petitions.

Questions? pravalikabatchu14@gmail.com
