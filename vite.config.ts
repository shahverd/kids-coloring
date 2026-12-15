import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Write dist/sw.js with the list of files to keep for offline use (everything but the songs and host config files such as _headers). */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      // songs are big: only the tiny starter is kept, the others are stored when the app downloads them
      const songs = readdirSync('src/audio/music').filter(n => !n.startsWith('starter.')).map(n => `assets/${n.replace(/\.\w+$/, '')}-`);
      const built = Object.keys(bundle).filter(f => !f.endsWith('.map') && !f.endsWith('.woff') && !songs.some(s => f.startsWith(s)));
      const files = ['./index.html', ...[...new Set([...built, ...readdirSync('public', { withFileTypes: true }).filter(d => d.isFile() && !d.name.startsWith('_')).map(d => d.name)])].filter(f => f !== 'index.html').map(f => './' + f)].sort();
      const template = readFileSync('src/sw-template.js', 'utf8');
      const version = createHash('sha256').update(files.join() + template + readFileSync('index.html', 'utf8')).digest('hex').slice(0, 10);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: template.replace('__FILES__', JSON.stringify(files)).replace('__VERSION__', version) });
    },
  };
}

// Never inline assets into the JavaScript: every picture and sound stays a separate file, downloaded only when needed.
export default defineConfig({ build: { assetsInlineLimit: 0 }, plugins: [offline()] });
