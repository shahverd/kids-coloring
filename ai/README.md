# AI notes — start here

**نقاشک (Naghashak)**: a Persian, RTL coloring book for small children who cannot read. Vite + TypeScript, no framework,
no backend. Installable PWA, deployed to Cloudflare (Workers static assets) from `master` (`.github/workflows/cloudflare.yml`, `wrangler.jsonc`).

| Read | When |
|---|---|
| `ai/structure.md` | always: which file does what |
| `ai/architecture.md` | before changing painting, storage, loading, audio, layout or offline behavior |
| `ai/changelog.md` | to see what changed recently |

Commands: `npm install`, `npm run dev`, `npm run build`, `npm run preview`, `npm run check:ai`.

## Product rules
- The child cannot read: use pictures, motion and sound; text is for parents (all UI text is Persian).
- Big touch targets; nothing destructive on one tap; parent settings stay behind the 3 s hold + multiplication.
- Style: thick navy outline `#17324d`, round corners, glossy gel buttons, free cheerful icon pictures (`src/art/`, via `src/icons.ts`), no text emoji in
  child-facing UI. Fonts: Lalezar (headings, buttons), Vazirmatn (text).
- Honor `prefers-reduced-motion`.

## Keeping this folder current (required after every change)
- File added, removed, renamed or given a new job → `ai/structure.md`.
- Behavior, data format, storage key or invariant changed → `ai/architecture.md`.
- Always add one line at the top of `ai/changelog.md`.
- User-visible feature changed → also `README.md` (Persian).
`npm run build` only verifies that the file map lists the right files; the descriptions are your responsibility.
