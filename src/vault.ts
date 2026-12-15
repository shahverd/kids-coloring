/** The parents' 3-digit code opens an encrypted manifest and the files it lists (see scripts/vault.mjs). The code itself is stored nowhere. */
const KEY = 'naghashak-key';
const MANIFEST = './vault/manifest.bin';
const read = () => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } };
const bytes = (s: string) => new TextEncoder().encode(s);
const fromText = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

/** Themed files that are available now: `./illustrations/<topic>/<file>` -> address. Empty while locked. */
export const vaultFiles: Record<string, string> = {};
export const vaultOf = (ext: RegExp) => Object.fromEntries(Object.entries(vaultFiles).filter(([p]) => ext.test(p)));

async function derive(code: string) {
  const base = await crypto.subtle.importKey('raw', bytes(code), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: bytes('naghashak-vault'), iterations: 100000, hash: 'SHA-256' }, base, 256));
}
async function decrypt(data: Uint8Array, raw: Uint8Array) {
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(4, 16) }, key, data.slice(16));
}
/** The manifest always comes fresh from the network; the last copy is kept for offline use. */
async function manifest(): Promise<Uint8Array> {
  const cache = 'caches' in window ? await caches.open('shahan-manifest').catch(() => null) : null;
  try {
    const r = await fetch(MANIFEST, { cache: 'no-cache' });
    if (!r.ok) throw new Error(String(r.status));
    await cache?.put(MANIFEST, r.clone()).catch(() => {});
    return new Uint8Array(await r.arrayBuffer());
  } catch (e) {
    const old = await cache?.match(MANIFEST);
    if (old) return new Uint8Array(await old.arrayBuffer());
    throw e;
  }
}
async function list(raw: Uint8Array) {
  const { files } = JSON.parse(new TextDecoder().decode(await decrypt(await manifest(), raw))) as { files: Record<string, string> };
  return files;
}

export const unlocked = () => !!read();
/** Call once at start. A wrong or outdated key simply gives an empty app. */
export async function loadVault() {
  if (!unlocked()) return;
  try { for (const [rel, name] of Object.entries(await list(fromText(read())))) vaultFiles[`./illustrations/${rel}`] = `./vault/${name}`; } catch { /* offline for the first time, or the code was changed */ }
}
/** A wrong code cannot decrypt the manifest, so it opens nothing. */
export async function unlock(code: string) {
  const raw = await derive(code);
  try { await list(raw); localStorage.setItem(KEY, btoa(String.fromCharCode(...raw))); return true; } catch { return false; }
}
export function lock() { try { localStorage.removeItem(KEY); } catch { /* private mode */ } }

export async function openFile(blob: Blob): Promise<Blob> {
  if (await blob.slice(0, 4).text() !== 'NQV1') return blob;
  return new Blob([await decrypt(new Uint8Array(await blob.arrayBuffer()), fromText(read()))], { type: blob.type });
}
