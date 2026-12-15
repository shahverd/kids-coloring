import { characterById } from './characters';
import type { Engine } from './engine';
import { tipsOf, type Tip } from './tips';

/**
 * Chosen friends peek in from the side while the child colors and say the picture's tips, one after another.
 * - First tip: a short while after the picture opens (and after the first touch, so the browser lets audio play).
 * - Next tips: after a few finished strokes, or after a long quiet pause. Never while a finger is painting.
 * - A friend is never touchable: painting goes straight through it.
 */
const FIRST_DELAY = 2500;   // ms after the picture opens
const MIN_GAP = 10000;      // ms between two tips when the child is busy…
const STROKES_NEEDED = 3;   // …and has painted at least this many strokes
const QUIET_GAP = 45000;    // ms of quiet after which the next tip comes anyway
const ARRIVE = 700, LINGER = 900;

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, reduce ? Math.min(ms, 200) : ms));

export interface BuddyHooks { onArrive?: () => void; onSpeak?: (on: boolean) => void }

export function setupBuddies(engine: Engine, hooks: BuddyHooks = {}) {
  const el = document.createElement('div');
  el.className = 'buddy';
  el.hidden = true;
  document.body.append(el);

  let chosen: string[] = [];
  let path = '';
  let tips: Tip[] = [];
  const next = new Map<string, number>();   // picture -> index of the next tip (kept until reload)
  let strokes = 0, shownAt = 0, lastEnd = 0, turn = 0;
  let speaking = false, touched = navigator.userActivation?.hasBeenActive ?? false;
  let token = 0;                            // changes whenever a talk is cancelled
  let release: (() => void) | null = null;  // ends the wait inside the current talk
  let audio: HTMLAudioElement | null = null;
  let hideTimer = 0;

  window.addEventListener('pointerdown', () => { touched = true; }, { capture: true, once: true });
  engine.onStroke = () => { strokes++; };

  /** Wait until the audio ends (or fails). */
  function speak(tip: Tip) {
    return new Promise<void>(done => {
      release = () => { audio?.pause(); audio = null; release = null; done(); };
      const a = audio = new Audio(tip.audio);
      a.onended = a.onerror = () => release?.();
      a.play().catch(() => release?.());
    });
  }

  async function say(i: number) {
    const tip = tips[i];
    const who = characterById(chosen[turn++ % chosen.length]);
    if (!tip || !who) return;
    const mine = ++token;
    speaking = true;
    next.set(path, i + 1);
    clearTimeout(hideTimer);

    el.innerHTML = who.svg;
    el.className = `buddy ${Math.random() < .5 ? 'left' : 'right'}`;
    el.hidden = false;
    void el.offsetWidth;                    // let the browser see the hidden position first
    el.classList.add('in');
    hooks.onArrive?.();
    await wait(ARRIVE);
    if (mine !== token) return;

    el.classList.add('talking');
    hooks.onSpeak?.(true);
    await speak(tip);
    if (mine !== token) return;

    el.classList.remove('talking');
    await wait(LINGER);
    if (mine !== token) return;
    leave();
  }

  function leave() {
    el.classList.remove('in', 'talking');
    hooks.onSpeak?.(false);
    speaking = false;
    lastEnd = Date.now();
    strokes = 0;
    const mine = token;
    hideTimer = window.setTimeout(() => { if (mine === token && !speaking) el.hidden = true; }, 800);
  }

  /** Cancel whatever is happening: the friend leaves at once and the voice stops. */
  function stop() {
    token++;
    release?.();
    if (!el.hidden) leave();
  }

  function tick() {
    if (document.querySelector('#welcome') || speaking || !chosen.length || document.hidden || !touched || engine.drawing) return;
    const i = next.get(path) ?? 0;
    if (i >= tips.length) return;
    const now = Date.now();
    const ready = i === 0 && !lastEnd
      ? now - shownAt > FIRST_DELAY
      : (strokes >= STROKES_NEEDED && now - lastEnd > MIN_GAP) || now - lastEnd > QUIET_GAP;
    if (ready) void say(i);
  }
  setInterval(tick, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  return {
    /** Which friends the parents ticked. */
    setChosen(ids: string[]) { stop(); chosen = ids.filter(id => characterById(id)); turn = Math.floor(Math.random() * 100); },
    /** A picture was opened (key = its svg path). */
    load(picture: string) { stop(); path = picture; tips = tipsOf(picture); shownAt = Date.now(); lastEnd = next.get(picture) ? Date.now() : 0; strokes = 0; },
    /** The child cleared the picture: the tips start again. */
    restart() { stop(); next.delete(path); shownAt = Date.now(); lastEnd = 0; strokes = 0; },
    stop,
  };
}
