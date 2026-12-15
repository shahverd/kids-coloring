/**
 * Cartoon friends that peek in from the side of the screen.
 * Each one is two PNGs of the same size that differ in the mouth: `closed` and `open` (talking).
 * They are wrapped in an SVG; CSS swaps .smile / .open while talking.
 * To add a character: put the pictures in src/characters/ and add an entry below,
 * it shows up in the parents' settings by itself.
 */
import hapooClosed from './characters/hapoo-closed.png';
import hapooOpen from './characters/hapoo-open.png';
import pishiClosed from './characters/pishi-closed.png';
import pishiOpen from './characters/pishi-open.png';

export interface Character { id: string; name: string; blurb: string; svg: string }

const wrap = (closed: string, open: string, height: number) =>
  `<svg class="char" viewBox="0 0 200 ${height}" aria-hidden="true"><g class="art">`
  + `<image class="smile" href="${closed}" width="200" height="${height}"/>`
  + `<image class="open" href="${open}" width="200" height="${height}"/>`
  + `</g></svg>`;

export const characters: Character[] = [
  { id: 'hapoo', name: 'هاپو', blurb: 'بازیگوش و مهربون', svg: wrap(hapooClosed, hapooOpen, 200) },
  { id: 'pishi', name: 'پیشی', blurb: 'ملوس و خوش‌خنده', svg: wrap(pishiClosed, pishiOpen, 267) },
];

/** The friend that belongs to a theme. */
export const friendOf = (theme: 'boy' | 'girl') => theme === 'girl' ? 'pishi' : 'hapoo';

/** The two pictures of the smiling (open mouth) friends, for the start page and the prizes. */
export const smiling: Record<string, string> = { hapoo: hapooOpen, pishi: pishiOpen };

export const characterById = (id: string) => characters.find(c => c.id === id);
