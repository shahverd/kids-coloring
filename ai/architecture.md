# How it works

## Painting
- Canvases are 1536×1536. `#paint` holds color; `#lines` (transparent PNG of the outlines) lies on top.
- Pictures with `<g id="regions">` + `<g id="outlines">` use those paths (square viewBox at `0 0`, no transforms);
  other SVGs are line art and regions are flood-filled.
- A stroke is clipped to the region where it started. Stroke: `{region, color, size, tool, points}`.
  `size 0` = magic wand; `tool 'stamp'` = sticker (`color` is its id, `region 0`, not clipped).
- Only 20 strokes are undoable; older ones are merged into `picture.base`. After "clear all", undo restores it.

## Start-up and loading
`main.ts`: read IndexedDB and recordings → `applySettings()` → `show(path)`: loader over `main`, controls off, `fetchPicture` (SVG + tips) →
restore painting → `engine.show` → friends and music. `show` ignores calls while loading. Only 3 pictures stay in memory. Page changes go through
`transition(swap)`, which swaps while the screen is covered.

## Storage — do not rename (users would lose paintings)
The `shahan-*` names are from the old app name, kept on purpose.
- IndexedDB `shahan-coloring`: `paintings` (key = picture path: strokes, base PNG, 1024 px JPEG thumb), `voices`.
- localStorage: `shahan-settings`, `shahan-last`, `shahan-done`, `shahan-zoomed`, `shahan-welcomed`.
- Cache Storage: `shahan-assets` (downloads), `naghashak-shell-<hash>` (service worker).
Changing a picture's file path orphans its saved painting. Changing the stroke format needs backward compatibility in `unpackStrokes`.

A new topic needs: `src/lists.ts`, an icon in `tabIcon` (`gallery.ts`), and pictures in `src/illustrations/<id>/`.
`parents.ts` turns a topic on once if the saved settings have never seen it (`known`).
Gallery previews: the whole topic is loaded when its tab opens (not on scroll).

## Audio
Browsers allow sound only after a touch. Effects and music: Web Audio (`sound.ts`). Tips and names: `<audio>`;
they call `sound.duck`. Music volume 0 = off; button names follow the effects volume.

## Offline
Service worker only in production. Navigation is network-first; other files cache-first. An update copies unchanged `assets/` files from older caches and downloads only new ones. Everything is precached except
songs (only `starter.mp3`). Range requests are answered with 206 for iOS. CI builds with `--base=./`, so use relative URLs
(`import.meta.env.BASE_URL` in code). `public/_headers` (Cloudflare cache rules) is not served, so `vite.config.ts` keeps every
file starting with `_` out of the precache list; otherwise the worker install would fail on a 404.

## Layout
Portrait phone (`max-width 699`), landscape phone (`max-height 520`), wide grid (`landscape, min-width 700`).
Check 320×620, 360×740, 844×390 and 1280×800 after UI changes. z-index: transition 70, welcome 60, 
loader 40, gallery 20, friend 15.

## Vault
Themed content exists in git only as `public/vault/*.bin` (AES-GCM, key = PBKDF2 of the 3-digit code; random-looking names; real paths only in the encrypted `manifest.bin`). Plain originals live in `private/` (gitignored). After changing them run `VAULT_CODE=… npm run vault` and commit `public/vault/`. The device keeps only the derived key. `asset()` decrypts; never use a themed URL directly in `img`/`audio`.

### Adding or changing themed content (for AI assistants)
1. Ask the owner for the **parents' 3-digit code** (رمز سه‌رقمی والدین). It is never written in the repo, the docs or memory; use it only as the `VAULT_CODE` environment variable of the command, and do not echo it in logs or commit messages.
2. Put the new files in `src/illustrations/<topic>/` (picture `NN-name.svg`; tips in `NN-name.audio/1.mp3` and optional `1.txt`). A new topic also needs an entry in `src/lists.ts`.
3. Run `VAULT_CODE=<code> npm run vault`. It moves the topic folders to `private/` (git ignores it), decrypts what is already in `public/vault/`, adds or replaces the new files and encrypts everything again. A wrong code changes nothing. To delete a file: `VAULT_CODE=<code> node scripts/vault.mjs --remove <topic>/<file>`.
4. Check that `git status` shows no plain themed file, then commit `public/vault/` and push; the Cloudflare workflow deploys it and needs no vault secret.
5. A fresh clone has no `private/`: that is fine, the encrypted files are the only copy in git, so never delete `public/vault/`.
