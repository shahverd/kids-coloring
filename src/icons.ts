/**
 * Every icon in the app is free, cheerful artwork from `src/art/`: Fluent Emoji Flat (MIT, Microsoft) and one Noto Emoji
 * (Apache-2.0, Google). Credits and licenses: `src/art/CREDITS.md`. They are drawn pictures, so they look the same on every
 * phone (text emoji do not). Add a picture by dropping `<name>.svg` into `src/art/` and listing the name in `IconName`.
 */
export type IconName =
  | 'again' | 'apple' | 'back' | 'balloon' | 'bin' | 'brush' | 'check' | 'child' | 'crayon' | 'cross' | 'crown' | 'cup' | 'dog'
  | 'download' | 'eraser' | 'fish' | 'gem' | 'gift' | 'lens' | 'man' | 'medal' | 'mouse' | 'note' | 'numbers' | 'palette' | 'paw'
  | 'picture' | 'pin' | 'racecar' | 'rainbow' | 'rocket' | 'shapes' | 'shirt' | 'snail' | 'sparkle' | 'star' | 'toothbrush' | 'tree'
  | 'truck' | 'undo' | 'wand' | 'woman';

const files = import.meta.glob('./art/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const art = new Map<string, { view: string; body: string }>();
for (const [path, raw] of Object.entries(files)) {
  const m = /<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*)<\/svg>/.exec(raw);
  if (m) art.set(path.slice('./art/'.length, -'.svg'.length), { view: m[1], body: m[2].trim() });
}

let copies = 0;
/** Gradients and clips are found by id: every copy on the page needs its own, or a hidden copy would break the others. */
const own = (body: string) => {
  if (!body.includes(' id="')) return body;
  const n = ++copies;
  return body.replace(/ id="([^"]+)"/g, ` id="$1-${n}"`).replace(/url\(#([^)]+)\)/g, `url(#$1-${n})`).replace(/href="#([^"]+)"/g, `href="#$1-${n}"`);
};
const get = (name: IconName) => {
  const a = art.get(name);
  if (!a) throw new Error(`Missing picture src/art/${name}.svg`);
  return a;
};

export const icon = (name: IconName) => `<svg class="ic" viewBox="${get(name).view}" aria-hidden="true">${own(get(name).body)}</svg>`;

/** The magnifying glass with a minus in it: "see the whole picture again". */
export const unzoomIcon = () => `<svg class="ic" viewBox="${get('lens').view}" aria-hidden="true">${own(get('lens').body)}<path d="M8.500 13h9" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/></svg>`;

/** A picture placed inside another one (a group, not a nested <svg>: the global `svg` CSS would resize that). */
const placed = (name: IconName, x: number, y: number, size: number) => {
  const [, , w] = get(name).view.split(' ').map(Number);
  return `<g transform="translate(${x} ${y}) scale(${size / w})">${own(get(name).body)}</g>`;
};

/** Two grown-ups and a child: the sign of the parents' button. */
export const familyIcon = `<svg class="family" viewBox="0 0 48 36" aria-hidden="true">${placed('man', 0, 3, 23)}${placed('woman', 25, 3, 23)}${placed('child', 13, 15, 21)}</svg>`;
