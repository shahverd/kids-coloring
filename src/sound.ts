import { asset, isStored } from './assets';
import { musicRing } from './music-ring';
/**
 * Sound effects and background music.
 *
 * - Every touch makes a small childlike sound: a pop on the picture, a xylophone note on a pencil, a bloop on buttons.
 *   Files live in src/audio/sfx/<kind>/1.mp3, 2.mp3 … (kinds: paint, crayon, button, hello); one is picked at random,
 *   with a slight pitch change so it never sounds the same twice.
 * - Music: every file in src/audio/music/ goes into a shuffled playlist. It starts with the first touch (browsers do not
 *   allow sound before that), plays track after track with a short pause, and gets quieter while a friend is talking.
 * - While a parent records a tip, everything is muted so the microphone hears only the voice.
 * - Parents set both volumes (0-100) in the settings panel. 0 = off.
 * Everything goes through Web Audio, so the volume also works on iPhones (where <audio>.volume is ignored).
 */
export type Kind = 'paint' | 'crayon' | 'button' | 'hello';
export interface Volumes { musicVolume: number; sfxVolume: number }
export interface SoundApi { apply(v: Volumes): void; play(kind: Kind): void; note(i: number): void; preview(): void; duck(on: boolean): void; mute(on: boolean): void; prepare(): Promise<void> }

const sfxFiles = import.meta.glob('./audio/sfx/*/*.{mp3,m4a,ogg,wav}', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const musicFiles = import.meta.glob('./audio/music/*.{mp3,m4a,ogg,wav}', { query: '?url', import: 'default', eager: true }) as Record<string, string>;

const GAP = 2500;          // ms of quiet between two songs
const FADE_IN = 2;         // seconds
export const musicUrls = Object.values(musicFiles);
const DUCK = 0.25;         // music level while a friend talks
const curve = (v: number) => (Math.max(0, Math.min(100, v)) / 100) ** 1.5; // slider 0-100 -> loudness

export function setupSound(initial: Volumes): SoundApi {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return { apply() {}, play() {}, note() {}, preview() {}, duck() {}, mute() {}, async prepare() {} };
  const ctx = new AC();
  const sfxBus = ctx.createGain(); sfxBus.connect(ctx.destination);
  const musicBus = ctx.createGain(); musicBus.connect(ctx.destination);
  const trackBus = ctx.createGain(); trackBus.connect(musicBus);   // per-song fade-in

  let music = initial.musicVolume, sfx = initial.sfxVolume, ducked = false, muted = false;

  // ---- effects -------------------------------------------------------------------------------
  const buffers: Record<string, AudioBuffer[]> = {};
  const last: Record<string, AudioBuffer | undefined> = {};
  void Promise.all(Object.entries(sfxFiles).map(async ([path, url]) => {
    const kind = path.split('/')[3];                                // ./audio/sfx/<kind>/<n>.mp3
    try { (buffers[kind] ??= []).push(await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer())); } catch { /* one bad file is not fatal */ }
  }));

  function play(kind: Kind) {
    const list = buffers[kind];
    if (!list?.length || sfx <= 0 || muted) return;
    let buffer = list[Math.floor(Math.random() * list.length)];
    if (list.length > 1 && buffer === last[kind]) buffer = list[(list.indexOf(buffer) + 1) % list.length];
    last[kind] = buffer;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.94 + Math.random() * 0.14;
    source.connect(sfxBus);
    source.start();
  }

  /** Choosing a pencil rings a soft xylophone note. The scale is pentatonic, so any two notes sound good together. */
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];   // semitones above C5
  function note(i: number) {
    if (sfx <= 0 || muted) return;
    const t = ctx.currentTime, f = 523.25 * 2 ** (SCALE[i % SCALE.length] / 12);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.6, t + 0.008);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    out.connect(sfxBus);
    for (const [mult, level, type] of [[1, 1, 'triangle'], [2, 0.3, 'sine'], [3, 0.07, 'sine']] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = f * mult; g.gain.value = level;
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + 0.65);
    }
  }

  // ---- music ---------------------------------------------------------------------------------
  const tracks = Object.values(musicFiles);
  const starter = Object.entries(musicFiles).find(([path]) => /\/starter\.\w+$/.test(path))?.[1];
  const el = new Audio();
  el.preload = 'auto';
  ctx.createMediaElementSource(el).connect(trackBus);
  let queue: string[] = [], current = '', gap = false, touched = false;

  // Songs play from downloaded copies only, so a slow connection can never cut one off half way.
  const ready = new Map<string, string>();       // song address -> object URL of the downloaded file
  let fetching = false;

  async function download(url: string, progress?: (part: number) => void) {
    const ring = ready.size ? null : musicRing();   // only the very first song shows its download
    try {
      const blob = await asset(url, p => { ring?.draw(p); progress?.(p); });
      ready.set(url, URL.createObjectURL(blob));
    } finally { ring?.remove(); }
    sync();
  }
  /** One song ahead, in the background. A failure is simply tried again at the next song. */
  function fetchNext() {
    const missing = tracks.filter(t => !ready.has(t));
    if (fetching || !missing.length || music <= 0) return;
    fetching = true;
    void download(missing[Math.floor(Math.random() * missing.length)]).catch(() => {}).finally(() => { fetching = false; });
  }
  /** The first song: one from an earlier visit, otherwise the tiny starter.mp3. Nobody waits for it. */
  async function prepare() {
    if (!tracks.length || music <= 0 || ready.size || fetching) return;
    fetching = true;
    try {
      const stored = (await Promise.all(tracks.map(async t => await isStored(t) ? t : ''))).filter(Boolean);
      const from = stored.length ? stored : starter ? [starter] : tracks;
      await download(from[Math.floor(Math.random() * from.length)]);
    } catch (e) { console.warn('music', e); }
    finally { fetching = false; }
  }
  function pick() {
    if (!queue.length) {                                           // shuffled bag, so every song gets its turn
      const songs = [...ready.keys()].filter(t => t !== starter);   // the starter only fills in until a song is here
      queue = (songs.length ? songs : [...ready.keys()]).sort(() => Math.random() - .5);
      if (queue.length > 1 && queue[queue.length - 1] === current) queue.reverse(); // not the same song twice in a row
    }
    return queue.pop()!;
  }
  function startTrack() {
    current = pick();
    el.src = ready.get(current)!;
    el.play().catch(() => { /* not allowed yet: the next touch tries again */ });
  }
  el.addEventListener('playing', () => {                          // every real start (or restart) fades in softly
    const t = ctx.currentTime;
    trackBus.gain.cancelScheduledValues(t);
    trackBus.gain.setValueAtTime(0, t);
    trackBus.gain.linearRampToValueAtTime(1, t + FADE_IN);
    setTimeout(fetchNext, 15000);                                 // the picture gets the connection first
  });
  el.addEventListener('ended', () => {
    gap = true;
    setTimeout(() => { gap = false; sync(true); }, GAP);
  });

  /** Make the music match what is wanted right now (volume > 0, app visible, a touch has happened). */
  function sync(next = false) {
    if (!touched) return;                                          // browsers allow sound only after a touch
    if (ctx.state !== 'running') void ctx.resume();
    const want = music > 0 && !document.hidden && tracks.length > 0;
    if (want && !ready.size) { void prepare(); return; }   // nothing downloaded yet
    if (!want) { if (!el.paused) el.pause(); return; }
    if (gap || !el.paused) return;
    if (current && !next && !el.ended) el.play().catch(() => {}); else startTrack();
  }

  function levels() {
    const t = ctx.currentTime;
    sfxBus.gain.setTargetAtTime(muted ? 0 : curve(sfx), t, 0.03);
    musicBus.gain.setTargetAtTime(muted ? 0 : curve(music) * (ducked ? DUCK : 1), t, ducked || muted ? 0.2 : 0.5);
  }
  levels();

  // ---- touches -------------------------------------------------------------------------------
  const kindOf = (target: Element): Kind =>
    target.closest('.crayon') ? 'crayon' : target.closest('button, label, input, .frame, .floor-art') ? 'button' : 'paint';

  const touch = () => { touched = true; sync(); };
  window.addEventListener('pointerdown', e => {
    touch();                                                        // first touch: sound is allowed from now on
    if (!e.isPrimary || !(e.target instanceof Element)) return;       // the second finger of a pinch stays silent
    const pencil = e.target.closest<HTMLElement>('.crayon');
    if (pencil) note(Number(pencil.dataset.note ?? 0)); else play(kindOf(e.target));
  }, true);
  for (const type of ['pointerup', 'click', 'keydown'] as const) window.addEventListener(type, touch, true);
  document.addEventListener('visibilitychange', () => sync());

  let previewed = 0;
  return {
    prepare,
    /** New volumes (from the settings panel). */
    apply(v: Volumes) { music = v.musicVolume; sfx = v.sfxVolume; levels(); sync(); },
    play,
    note,
    /** A pop to hear the effects volume while the slider moves. */
    preview() { const now = Date.now(); if (now - previewed > 160) { previewed = now; play('crayon'); } },
    /** Quieter music while somebody is talking. */
    duck(on: boolean) { ducked = on; levels(); },
    /** Total silence (while a parent records a tip, so the microphone hears only the voice). */
    mute(on: boolean) { muted = on; levels(); },
  };
}
