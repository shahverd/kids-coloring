/**
 * The happy page between two pages: a big brush paints the screen in rainbow stripes, a smiling sun says hello,
 * then the paint fades away and the new page is there. No words, so a child who cannot read follows it too.
 * Touches are swallowed while it runs, so a double tap cannot open two pages.
 */
const COVER = 650;    // ms until the screen is fully painted (the page is swapped now)
const HOLD = 350;     // ms the sun stays
const LEAVE = 400;    // ms to fade away

const COLORS = ['#ff5a76', '#ff9a3d', '#ffd93b', '#5ccf63', '#38b6ff', '#5b7cfa', '#a66bff'];

// One wavy brush stroke per colour, alternating direction; together they cover the whole screen.
const stripes = COLORS.map((color, i) => {
  const y = 4 + i * 15.4;
  const d = i % 2
    ? `M112 ${y} C 82 ${y - 7}, 66 ${y + 7}, 48 ${y} S 14 ${y - 7}, -12 ${y}`
    : `M-12 ${y} C 18 ${y - 7}, 34 ${y + 7}, 52 ${y} S 86 ${y - 7}, 112 ${y}`;
  return `<path d="${d}" stroke="${color}" pathLength="1" style="--i:${i}"/>`;
}).join('');

const brush = `<svg class="brush" viewBox="0 0 100 200">
  <path d="M40 8 Q50 -4 60 8 L58 112 L42 112Z" fill="#c98d5b" stroke="#17324d" stroke-width="5"/>
  <rect x="34" y="108" width="32" height="28" rx="5" fill="#cfd8e3" stroke="#17324d" stroke-width="5"/>
  <path d="M34 136 H66 C78 160 66 176 50 196 C34 176 22 160 34 136Z" fill="#ff5fa2" stroke="#17324d" stroke-width="5"/>
</svg>`;

const sun = `<svg class="face" viewBox="0 0 200 200">
  <g class="rays" stroke="#ffb300" stroke-width="13" stroke-linecap="round">${Array.from({ length: 10 }, (_, i) =>
    `<path d="M100 8 V30" transform="rotate(${i * 36} 100 100)"/>`).join('')}</g>
  <circle cx="100" cy="100" r="60" fill="#ffe14d" stroke="#17324d" stroke-width="6"/>
  <g fill="#17324d"><circle cx="80" cy="88" r="8"/><circle cx="120" cy="88" r="8"/></g>
  <path d="M70 112 Q100 146 130 112Z" fill="#c2334d" stroke="#17324d" stroke-width="6" stroke-linejoin="round"/>
  <g fill="#ff7a8a" opacity=".7"><circle cx="62" cy="112" r="9"/><circle cx="138" cy="112" r="9"/></g>
</svg>`;

const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
let running = false;

/** Paint over the screen, run `swap` while it is hidden, then show the result. */
export async function transition(swap: () => unknown) {
  if (running) return;
  running = true;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = document.createElement('div');
  el.id = 'transition';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg class="paint" viewBox="0 0 100 100" preserveAspectRatio="none">${stripes}</svg>${brush}${sun}`;
  document.body.append(el);
  try {
    await wait(still ? 100 : COVER);
    // Give a new picture a moment to arrive; a slow download goes on behind (the snail screen takes over).
    await Promise.all([Promise.race([Promise.resolve(swap()), wait(900)]), wait(still ? 200 : HOLD)]);
    el.classList.add('out');
    await wait(still ? 100 : LEAVE);
  } finally {
    el.remove();
    running = false;
  }
}
