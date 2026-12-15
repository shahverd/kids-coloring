/**
 * Tips a cartoon friend says while a picture is being colored.
 * They live in a folder named after the picture, right next to it:
 *
 *   src/illustrations/01-house.svg
 *   src/illustrations/01-house.audio/1.mp3     <- what the friend says (mp3, m4a, ogg, wav, webm)
 *   src/illustrations/01-house.audio/1.txt     <- optional: the words of the audio (for editing; never shown)
 *
 * Tips are played in the order of their file names (1, 2, … 10). Only tips with audio are played.
 * Works the same inside a themed list: src/illustrations/hygiene/02-soap.audio/1.mp3
 */
import { getAll, get, put, remove, keepForever, type VoiceRecord } from './store';
import { vaultOf } from './vault';
import { asset } from './assets';

export interface Tip { audio?: string; text?: string; audioUrl?: string; textUrl?: string }
export interface RecordedTip { id: string; picture: string; url: string; text: string; created: number }

const audio = { ...import.meta.glob('./illustrations/**/*.{mp3,m4a,aac,ogg,wav,webm}', { query: '?url', import: 'default', eager: true }) as Record<string, string>, ...vaultOf(/\.(mp3|m4a|aac|ogg|wav|webm)$/i) };
const texts = { ...import.meta.glob('./illustrations/**/*.txt', { query: '?url', import: 'default', eager: true }) as Record<string, string>, ...vaultOf(/\.txt$/) };

const FILE = /^(.*)\.audio\/([^/]+)\.[a-z0-9]+$/i;
const byPicture: Record<string, Map<string, Tip>> = {};

function add(path: string, apply: (tip: Tip) => void) {
  const m = FILE.exec(path);
  if (!m) return;
  const picture = `${m[1]}.svg`;
  const tips = (byPicture[picture] ??= new Map());
  apply(tips.get(m[2]) ?? tips.set(m[2], {}).get(m[2])!);
}
for (const p in audio) add(p, tip => { tip.audioUrl = audio[p]; });
for (const p in texts) add(p, tip => { tip.textUrl = texts[p]; });

/** Spoken lessons for every picture that has no tips of its own. */
const common = import.meta.glob('./common-tips/*.mp3', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const lessons: Tip[] = Object.keys(common).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map(p => ({ audioUrl: common[p] }));
/** A picture's own tips, or the lessons (each picture starts at a different one). */
function builtInOf(picture: string): Tip[] {
  const own = byPicture[picture];
  if (own) return [...own.entries()].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true })).map(([, tip]) => tip);
  const start = [...picture].reduce((n, c) => n + c.charCodeAt(0), 0) % (lessons.length || 1);
  return [...lessons.slice(start), ...lessons.slice(0, start)];
}

/** Addresses of all built-in tip files (nothing is downloaded by listing them). */
export const tipUrls = [...Object.values(audio), ...Object.values(texts), ...Object.values(common)];
export const builtInCount = (picture: string) => byPicture[picture]?.size ?? 0;

/** Download one picture's tips. A tip that fails does not block the picture; it is tried again next time. */
export async function loadTips(picture: string, progress: (part: number) => void) {
  const jobs: ((p: (part: number) => void) => Promise<void>)[] = [];
  for (const tip of builtInOf(picture)) {
    if (tip.audioUrl && !tip.audio) jobs.push(async p => { tip.audio = URL.createObjectURL(await asset(tip.audioUrl!, p)); });
    if (tip.textUrl && tip.text === undefined) jobs.push(async p => { tip.text = (await (await asset(tip.textUrl!, p)).text()).trim(); });
  }
  const parts = jobs.map(() => 0);
  await Promise.allSettled(jobs.map((job, i) => job(p => { parts[i] = p; progress(parts.reduce((a, b) => a + b, 0) / parts.length); })));
  progress(1);
}

// ---- tips recorded by the parents (kept in the browser, see store.ts) ------------------------------
const recorded = new Map<string, RecordedTip>();   // id -> tip (its url is an object URL of the stored sound)

/** Load every recorded tip from permanent storage. Call once at start. */
export async function loadRecordedTips() {
  for (const v of await getAll<VoiceRecord>('voices'))
    recorded.set(v.id, { id: v.id, picture: v.picture, url: URL.createObjectURL(v.blob), text: v.text, created: v.created });
}
/** The parents' tips of one picture, oldest first. */
export const recordedTipsOf = (picture: string) =>
  [...recorded.values()].filter(t => t.picture === picture).sort((a, b) => a.created - b.created);

/** Save a new recording. Returns the tip, or null when the browser refused to store it. */
export async function addRecordedTip(picture: string, blob: Blob): Promise<RecordedTip | null> {
  keepForever();
  const record: VoiceRecord = { id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`, picture, blob, text: '', created: Date.now() };
  if (!await put('voices', record)) return null;
  const tip: RecordedTip = { id: record.id, picture, url: URL.createObjectURL(blob), text: '', created: record.created };
  recorded.set(tip.id, tip);
  return tip;
}
export async function removeRecordedTip(id: string) {
  const tip = recorded.get(id);
  if (tip) URL.revokeObjectURL(tip.url);
  recorded.delete(id);
  await remove('voices', id);
}

/** The tips of one picture (key = its svg path), in speaking order: the built-in ones, then the parents' own. */
export function tipsOf(picturePath: string): Tip[] {
  const own = recordedTipsOf(picturePath).map((t): Tip => ({ audio: t.url, text: t.text || undefined }));
  const first = builtInOf(picturePath);
  return [...first, ...own].filter(t => t.audio);   // children cannot read: friends only speak
}

/** How many pictures have at least one tip. */
export function pictureCountWithTips() {
  const pictures = new Set([...Object.keys(byPicture), ...[...recorded.values()].map(t => t.picture)]);
  return [...pictures].filter(p => builtInCount(p) || recordedTipsOf(p).length).length;
}
