// Fails when a source file is missing from ai/structure.md, or the map names a file that no longer exists.
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const map = readFileSync('ai/structure.md', 'utf8');
const sources = [
  ...readdirSync('src').filter(f => /\.(ts|js|css)$/.test(f)).map(f => `src/${f}`),
  ...readdirSync('scripts').map(f => `scripts/${f}`),
  'index.html', 'vite.config.ts', 'public/manifest.webmanifest',
];
const missing = sources.filter(f => !map.includes(`\`${f}\``));
const stale = [...map.matchAll(/`((?:src|scripts|public)\/[\w.-]+\.\w+)`/g)].map(m => m[1]).filter(f => !existsSync(f));
if (missing.length || stale.length) {
  if (missing.length) console.error('ai/structure.md does not describe:', missing.join(', '));
  if (stale.length) console.error('ai/structure.md names files that do not exist:', stale.join(', '));
  process.exit(1);
}
