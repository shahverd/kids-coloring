/**
 * Permanent storage in the browser (IndexedDB). Survives reloads and closing the browser.
 *   paintings: one record per picture (key = its svg path): the strokes, the merged base layer and the wall thumbnail.
 *   voices:    one record per tip recorded by the parents (key = random id).
 * Every call is safe to use when storage is blocked (private mode…): reads give nothing, writes are ignored.
 */
export interface PaintingRecord {
  path: string;
  strokes: unknown[];          // packed strokes (see engine.ts)
  base: Blob | null;           // strokes older than the undo limit, merged into one transparent PNG
  thumb: string | null;        // small JPEG data URL for the gallery wall
  updated: number;
}
export interface VoiceRecord {
  id: string;
  picture: string;             // svg path of the picture this tip belongs to
  blob: Blob;
  text: string;                // unused: kept so older recordings still load
  created: number;
}
type StoreName = 'paintings' | 'voices';

let opened: Promise<IDBDatabase | null> | null = null;
function db() {
  return opened ??= new Promise<IDBDatabase | null>(resolve => {
    try {
      const request = indexedDB.open('shahan-coloring', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('paintings', { keyPath: 'path' });
        request.result.createObjectStore('voices', { keyPath: 'id' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = request.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
}

async function run<T>(name: StoreName, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const database = await db();
  if (!database) return undefined;
  return new Promise<T | undefined>(resolve => {
    try {
      const tx = database.transaction(name, mode);
      const request = work(tx.objectStore(name));
      let result: T | undefined;
      request.onsuccess = () => { result = request.result; };
      tx.oncomplete = () => resolve(result);
      tx.onerror = tx.onabort = () => resolve(undefined);
    } catch { resolve(undefined); }
  });
}

export const getAll = <T>(name: StoreName) => run<T[]>(name, 'readonly', s => s.getAll()).then(r => r ?? []);
export const get = <T>(name: StoreName, key: string) => run<T>(name, 'readonly', s => s.get(key));
/** Resolves true when the record was really written (false: storage full or blocked). */
export const put = (name: StoreName, value: PaintingRecord | VoiceRecord) => run(name, 'readwrite', s => s.put(value)).then(r => r !== undefined);
export const remove = (name: StoreName, key: string) => run(name, 'readwrite', s => s.delete(key)).then(() => undefined);

/** Ask the browser not to clear our data when the phone runs low on space. */
let asked = false;
export function keepForever() {
  if (asked) return;
  asked = true;
  void navigator.storage?.persist?.().catch(() => {});
}
