import { icon } from './icons';

/** A little party while a hung picture is admired: balloons float up and the child pops them one by one. */
const COUNT = 10;
const SHORTEST = 4000;    // ms: the picture must have time to land, however fast the balloons are popped
const LONGEST = 10000;    // ms: the party ends by itself
const HUES = [0, 28, 55, 115, 200, 265];     // the red balloon picture turned into other colors

/** Fill `host` with balloons; resolves when all are popped or the time is up. */
export function balloons(host: HTMLElement) {
  return new Promise<void>(resolve => {
    const began = Date.now();
    let left = COUNT, over = false;
    const end = () => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      host.querySelectorAll('.balloon').forEach(b => b.remove());
      resolve();
    };
    const timer = setTimeout(end, LONGEST);
    for (let i = 0; i < COUNT; i++) {
      const b = document.createElement('div');   // not a <button>: a touch then sounds like a pop
      b.className = 'balloon';
      const lane = (i * 3) % COUNT;              // neighbours in time are apart on the screen
      b.style.cssText = `--x:${lane / (COUNT - 1)};--h:${HUES[i % HUES.length]}deg;animation-delay:${i * .25}s;animation-duration:${3.6 + (i % 3) * .5}s`;
      b.innerHTML = icon('balloon');
      b.onpointerdown = () => {
        if (b.classList.contains('popped')) return;
        b.classList.add('popped');
        setTimeout(() => b.remove(), 300);
        if (--left === 0) setTimeout(end, Math.max(600, SHORTEST - (Date.now() - began)));
      };
      host.append(b);
    }
  });
}
