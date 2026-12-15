/* Service worker (filled in by vite.config.ts): the whole app, except the big songs, works without internet. */
const FILES = __FILES__;
const SHELL = 'naghashak-shell-__VERSION__';

// An update downloads only what is new: a file under assets/ has its content hash in its name, so a stored copy
// (from the previous version or from the app's own downloads) is still right. The other files are always re-read.
async function install(fresh) {
  const cache = await caches.open(SHELL);
  const queue = [...FILES];
  const worker = async () => {
    for (let file; (file = queue.shift());) {
      const hashed = file.startsWith('./assets/');
      const old = hashed && !fresh ? await caches.match(new URL(file, location.href).href, { ignoreVary: true }) : undefined;
      const response = old ?? await fetch(file, hashed && !fresh ? {} : { cache: 'reload' });
      if (!response.ok) throw new Error(`${response.status} ${file}`);   // try the whole update again later
      await cache.put(file, response);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
}
self.addEventListener('install', e => e.waitUntil(install()));
// The parents' update button: download every file again over the stored one, so offline use never has a gap.
self.addEventListener('message', e => {
  if (e.data === 'refresh') e.waitUntil(install(true).then(() => e.ports[0].postMessage(true), () => e.ports[0].postMessage(false)));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('naghashak-shell-') && key !== SHELL) await caches.delete(key);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const request = e.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    if (request.mode === 'navigate') {            // newest page when online, the stored one when not
      try { return await fetch(request); } catch { return (await caches.match('./index.html')) ?? Response.error(); }
    }
    const stored = await caches.match(request.url, { ignoreVary: true });
    if (!stored) return fetch(request);
    const range = /bytes=(\d+)-(\d*)/.exec(request.headers.get('range') ?? '');   // iPhones ask for audio in pieces
    if (!range) return stored;
    const blob = await stored.blob();
    const from = Number(range[1]), to = range[2] ? Math.min(Number(range[2]), blob.size - 1) : blob.size - 1;
    return new Response(blob.slice(from, to + 1), { status: 206, headers: {
      'content-type': stored.headers.get('content-type') ?? '', 'content-range': `bytes ${from}-${to}/${blob.size}`,
      'content-length': String(to - from + 1), 'accept-ranges': 'bytes' } });
  })());
});
