# Changelog (newest first)

- 2026-12-15: Cloudflare workflow pins Wrangler 4.173.1 (the action's default version failed with "Missing entry-point").
- 2026-12-15: hosting moved from GitHub Pages to Cloudflare (Workers static assets): `wrangler.jsonc`, `public/_headers`, `.github/workflows/cloudflare.yml` replaces `static.yml`; `_`-files are kept out of the service worker's file list.
- 2026-12-15: crayons are now slim colored pencils (half as wide, wood tip, lead in its color); choosing one rings a xylophone note (pentatonic, by position). Fixed gel buttons that lost their background (invalid `min()` in a gradient).
- 2026-12-15: buttons restyled as glossy "gel" candies (pills for wide buttons, round balls for tools, white letters with colored outline); icons unchanged.
- 2026-12-15: all icons (tools, buttons, topics, prizes, balloons, gift, wand, parents' sign) replaced by free cheerful artwork in `src/art/` (Fluent Emoji Flat, Noto eraser); credits added.
- Gallery page has a direct button to the pictures list.

- 3D button skin (gloss, bevel, thickness, shadow) across the app; parents' hold-button also on the topics page with a hint for parents.

- Gallery picks a topic first, then pictures (back arrow); 9 new guard-dog pictures added (guards/05–13).

- Themed content is encrypted in the build and hidden until parents enter the 3-digit code.
- 2026-12-14: parents can clear the cache and load the newest version.
- 2026-12-13: all spoken lines redone with a child-like Gemini TTS voice; ten new common tips; house and target tips now have audio.
- 2026-12-13: speech bubbles removed (children cannot read); friends only speak.
- 2026-12-13: the friends’ cap badge is now a plain star (icons rebuilt).
- 2026-12-13: five story topics with original drawings (guards, icequeen, catmouse, racers, littlefish).
- 2026-12-13: rounded friend pictures, prizes instead of accessories, new icon and start page with both friends.
- 2026-12-13: friends are now two PNG characters (هاپو, پیشی), chosen by theme; presents not yet re-placed.
- 2026-12-13: presents for progress (hat, glasses, bow tie, crown) that the friends then wear.
- 2026-12-13: after hanging, balloons to pop; no page changes until the party ends.
- 2026-12-13: at 70% of areas the picture is hung without asking (50–70% still asks); "continue" button under each picture on the wall.
- 2026-12-13: the wall question now comes on opening the pictures or the wall page, shows a framed preview; "not yet" has its own animation.
- 2026-12-13: the wall question comes at half of the areas (was 70%) and returns after "not yet" if more was colored.
- 2026-12-13: leaving a nearly finished picture now asks (hang / not yet); last white areas glow.
- 2026-12-13: leaving a nearly finished picture hangs it on the wall first (fox says so).
- 2026-12-13: saving a picture from the wall needs a 2 s hold; a short tap explains it.
- 2026-12-13: "done" is now "hang it on the wall" and animates into the gallery; smaller save button.
- 2026-12-13: only 3 pictures kept in memory; loader replaces the old picture inside the drawing area; no empty speech bubble; wall shows all painted pictures; zoom survives rotation; first tests.
- 2026-12-13: magic wand moved from the toolbar into the crayon box, drawn as a special sparkling wand.
- 2026-12-13: gallery previews load per topic; updates download only new files; new topics switch on by themselves.
- 2026-12-13: removed PAW Patrol pictures (copyright); 58 drawn pictures with spoken tips; topics nature, sea, space.
- 2026-12-13: fixed the loader snail facing backwards and the square loader card; full Persian README; added `ai/`, `CLAUDE.md`, `AGENTS.md`, `check:ai`.
- 2026-12-13: installable PWA with offline support.
- 2026-12-13: renamed to نقاشک; logo, icons, manifest.
- 2026-12-12: spoken button names, "done" celebration, stickers, brush sizes, undo of clear, drawn icons, fonts, layouts.
- 2026-12-12: page transitions, zoom lesson, start page, clearer parents' button.
