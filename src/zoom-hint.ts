/**
 * Teaches pinch-to-zoom without words: two cartoon fingers spread apart over the picture and the picture grows with
 * them. It never blocks a touch (the child can copy the move right on top of it), and it stops for good once the
 * child has zoomed. Only on touch screens.
 */
import { icon } from './icons';
const KEY = 'shahan-zoomed';
const IDLE = 3000;     // ms without a touch before the first lesson
const AGAIN = 30000;   // ms between two lessons
const SHOW = 6000;     // ms one lesson lasts
const TIMES = 4;       // lessons per visit

const hand = `<svg viewBox="0 0 100 130">
  <path d="M34 14 c0-14 22-14 22 0 v42 c4-7 17-6 18 3 c5-6 17-3 17 7 v26 c0 22-13 34-33 34 c-20 0-27-9-38-28 L8 78 c-7-12 8-21 17-10 l9 10Z"
    fill="#ffd9b3" stroke="#17324d" stroke-width="5" stroke-linejoin="round"/>
  <path d="M39 16 q6-7 12 0 v9 h-12Z" fill="#ff8fb3"/>
</svg>`;
const arrow = `<svg viewBox="0 0 60 60"><path d="M8 52 Q22 26 48 12 M28 10 L50 10 L49 32"/></svg>`;

export function setupZoomHint(box: HTMLElement, unzoom: HTMLElement) {
  const touchScreen = navigator.maxTouchPoints > 0;
  let learned = false;
  try { learned = !!localStorage.getItem(KEY); } catch { /* private mode */ }

  const el = document.createElement('div');
  el.id = 'zoom-hint';
  el.hidden = true;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<span class="lens">${icon('lens')}</span>
    <div class="finger one">${arrow}${hand}</div><div class="finger two">${arrow}${hand}</div>`;
  box.append(el);

  let shown = 0, quietSince = Date.now(), lastShown = 0, hideTimer = 0;

  function hide() {
    clearTimeout(hideTimer);
    el.hidden = true;
    box.classList.remove('teaching');
  }
  function show() {
    shown++;
    lastShown = Date.now();
    el.hidden = false;
    box.classList.add('teaching');
    hideTimer = window.setTimeout(hide, SHOW);
  }
  const touched = () => { quietSince = Date.now(); hide(); };
  window.addEventListener('pointerdown', touched, true);

  if (touchScreen) setInterval(() => {
    // wait while anything else is on top of the picture
    const covered = document.hidden || document.querySelector('#welcome, #transition, dialog[open], #gallery:not([hidden]), #loader:not([hidden])');
    if (covered) { quietSince = Date.now(); hide(); return; }
    const now = Date.now();
    if (!learned && el.hidden && unzoom.hidden && shown < TIMES && now - quietSince > IDLE && now - lastShown > AGAIN) show();
  }, 500);

  return {
    /** Call with every zoom level: the first real zoom ends the lessons. */
    zoomed(z: number) {
      if (z < 1.25) return;
      hide();
      if (learned) return;
      learned = true;
      unzoom.classList.add('wiggle');   // and now: this button makes it small again
      try { localStorage.setItem(KEY, '1'); } catch { /* private mode */ }
    },
  };
}
