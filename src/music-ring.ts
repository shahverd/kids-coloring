import { icon } from './icons';
/** A small ring around a note in the corner of the picture while the first song downloads. It never blocks touches. */
export function musicRing() {
  const el = document.createElement('div');
  el.id = 'music-ring';
  el.setAttribute('role', 'progressbar');
  el.setAttribute('aria-label', 'در حال آماده شدن موسیقی');
  el.innerHTML = icon('note');
  document.querySelector('main')!.append(el);
  return {
    draw: (part: number) => { el.style.setProperty('--p', `${Math.round(part * 100)}%`); },
    remove: () => el.remove(),
  };
}
