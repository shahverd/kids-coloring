# File map

## Entry and UI
- `index.html` — static markup: header (`#lock`, `#places`), `main` (canvas layers, `#done`, `#unzoom`), `#palette` (holds the magic wand `#wand`), `nav`, `#gallery`, `#parents` dialog.
- `src/main.ts` — wires everything: picture loading, save/restore, crayon boxes and stickers, toolbar, done, download, start-up.
- `src/style.css` — all styles. Appended in layers: **later rules override earlier ones**; media queries at the end matter.

## Painting
- `src/balloons.ts` — balloons to pop while a hung picture is admired.
- `src/gifts.ts` — prizes earned by hanging pictures (medal, diamond, cup, crown).
- `src/coverage.ts` — how much of a picture is colored (wall question at half of the areas, automatic hanging at 70%, glowing last areas).
- `src/area-hint.ts` — makes the last one or two white areas glow after a quiet moment.
- `src/update.ts` — parents’ button: download the app’s cached files again, reload (keeps the child’s data).
- `src/engine.ts` — canvas engine: region detection, strokes, stickers, magic wand, eraser, undo (also of "clear all"), pack/unpack.
- `src/crayons.ts` — solid colors, pattern and metallic colors of the colored pencils.
- `src/stamps.ts` — stickers as SVG paths (used by canvas and buttons).
- `src/zoom.ts` — two-finger zoom/pan (CSS transform of `#stage`) and mouse wheel.

## Screens and helpers
- `src/gallery.ts` — (also hosts a second parents button on the topics page) picture picker and art gallery (save button, golden frame).
- `src/parents.ts` — lock gate and settings panel (`Settings` type, defaults).
- `src/voices.ts` — parents' tip recorder inside the settings dialog.
- `src/welcome.ts` — start page, first visit only (`?welcome` shows it again).
- `src/transition.ts` — paint-and-rainbow animation between pages.
- `src/zoom-hint.ts` — pinch lesson on touch screens.
- `src/done.ts` — hanging animation and the list of pictures hung on the wall.
- `src/loader.ts` — download screen with the snail, retry/cancel.
- `src/music-ring.ts` — ring shown while the first song downloads.
- `src/icons.ts` — `familyIcon`, `unzoomIcon` and `icon(name)`: inline SVG from the free pictures in `src/art/` (name list `IconName`).

## Friends, sound, data
- `src/buddies.ts` — cartoon friends that say tips. `src/characters.ts` — their SVGs.
- `src/tips.ts` — built-in tips, common lessons, parents' recordings.
- `src/sound.ts` — tap effects, the xylophone note of each pencil (`note(i)`, synthesized) and music playlist (Web Audio).
- `src/names.ts` — spoken button names (`data-say`) and praise.
- `src/assets.ts` — on-demand download + Cache Storage.
- `src/store.ts` — IndexedDB (`paintings`, `voices`).
- `src/lists.ts` — picture topics.

## Tests
- `tests/engine.test.ts` — stroke packing, undo and the coverage rules (`npm test`).

## PWA and build
- `src/install.ts` — service-worker registration, install button / iOS instructions.
- `src/sw-template.js` — service worker source; `vite.config.ts` fills in the file list and writes `dist/sw.js`.
- `vite.config.ts` — no asset inlining; offline plugin.
- `wrangler.jsonc` — Cloudflare deploy config (serves `dist/` as static assets). `public/_headers` — Cloudflare cache rules (not served, not precached).
- `.github/workflows/cloudflare.yml` — test, build and deploy to Cloudflare on push to `master`.
- `public/manifest.webmanifest` — app name and icons; PNG icons (both friends on a rainbow) sit next to it.
- `scripts/check-ai-docs.mjs` — checks this file. `scripts/make-voices.py` + `scripts/voice-lines.json` — all spoken lines (Gemini TTS, run by `.github/workflows/voices.yml`).
- `scripts/make-pictures.py` — source of the drawn pictures in the root (`10-`…`13-`), `animals/ fruits/ shapes/ hygiene/ dressing/ nature/ sea/ space/` and their spoken tips. Edit there and re-run; do not hand-edit those SVGs.

## Content folders
- `src/illustrations/` — free pictures; subfolders (`numbers/`, `vehicles/`, …) are topics from `src/lists.ts`; `<name>.audio/` holds tips.
- `src/art/` — free icon pictures (Fluent Emoji Flat MIT, one Noto Emoji Apache-2.0), licenses and `CREDITS.md`. Not pictures to color: never put them in `illustrations/`.
- `src/audio/` — `music/`, `sfx/<kind>/`, `names/`, `CREDITS.md`. `src/common-tips/` — lessons for pictures without tips.

- `scripts/vault.mjs` — `npm run vault`: moves themed folders to private/ and encrypts them into public/vault/.
- `src/vault.ts` — parents' code, encrypted manifest, decryption.
- `src/entry.ts` — start-up: loads the vault, then the app.
