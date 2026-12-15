/**
 * On-demand downloads. A file is fetched the first time it is needed, then kept in the browser's Cache Storage
 * (https or localhost only), so the next visit does not download it again. Built file names contain a content
 * hash, so a changed picture gets a new address and can never be served stale.
 */
import { openFile } from './vault';

const CACHE = 'shahan-assets';
const STALL = 20000;   // ms without a single byte before giving up
const memory = new Map<string, Blob>();
const open = () => 'caches' in window ? caches.open(CACHE).catch(() => null) : Promise.resolve(null);
const absolute = (url: string) => new URL(url, location.href).href;

/** Get one file. `progress` receives 0…1. */
export async function asset(url: string, progress: (part: number) => void = () => {}): Promise<Blob> {
  const known = memory.get(url);
  if (known) { progress(1); return known; }
  const cache = import.meta.env.PROD ? await open() : null;   // in dev the names do not change with the content
  let blob = await (await cache?.match(url).catch(() => undefined))?.blob();
  if (!blob) {
    const abort = new AbortController();
    let timer = window.setTimeout(() => abort.abort(), STALL);
    try {
      const response = await fetch(url, { signal: abort.signal });
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      const type = response.headers.get('content-type') ?? '';
      const total = Number(response.headers.get('content-length')) || 0;   // may be the compressed size
      if (response.body) {
        const reader = response.body.getReader(), chunks: Uint8Array[] = [];
        for (let got = 0;;) {
          const { done, value } = await reader.read();
          if (done) break;
          clearTimeout(timer);
          timer = window.setTimeout(() => abort.abort(), STALL);
          chunks.push(value);
          got += value.length;
          if (total) progress(Math.min(got / total, .95));
        }
        blob = new Blob(chunks, { type });
      } else blob = await response.blob();
      await cache?.put(url, new Response(blob, { headers: { 'content-type': type } })).catch(() => {});   // storage full: fine
    } finally { clearTimeout(timer); }
  }
  blob = await openFile(blob);   // the device cache keeps it encrypted
  memory.set(url, blob);
  progress(1);
  return blob;
}

/** Is this file already on the device from an earlier visit? */
export async function isStored(url: string) {
  const cache = import.meta.env.PROD ? await open() : null;
  return !!await cache?.match(url).catch(() => undefined);
}

/** Forget stored files that no longer belong to this version of the app. */
export async function pruneAssets(current: string[]) {
  const cache = await open();
  if (!cache) return;
  const keep = new Set(current.map(absolute));
  for (const request of await cache.keys()) if (!keep.has(request.url)) await cache.delete(request);
}
