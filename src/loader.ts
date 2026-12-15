import { icon } from './icons';
/** The waiting screen: a pencil draws a fat line while a snail walks along it. No words, for children who cannot read. */
// It covers the drawing area only: the old picture disappears at once and this takes its place.

const el = document.createElement('div');
el.id = 'loader';
el.hidden = true;
el.innerHTML = `<div class="card">
  <div class="bar" role="progressbar" aria-label="در حال آماده کردن نقاشی" aria-valuemin="0" aria-valuemax="100">
    <div class="fill"></div><span class="walker" aria-hidden="true">${icon('snail')}</span><span class="goal" aria-hidden="true">${icon('picture')}</span>
  </div>
  <div class="actions"><button class="retry" aria-label="دوباره">${icon('again')}</button><button class="cancel" aria-label="برگشت">${icon('cross')}</button></div>
</div>`;
document.querySelector('main')!.append(el);
const track = el.querySelector<HTMLElement>('.bar')!;
const cancel = el.querySelector<HTMLButtonElement>('.cancel')!;

export const hideLoader = () => { el.hidden = true; };

/**
 * Run `job` behind the progress bar. If it fails, the child (or a parent) can try again.
 * Returns undefined when they give up (only offered when there is a picture to go back to).
 */
export async function withProgress<T>(job: (report: (part: number) => void) => Promise<T>, canCancel: boolean): Promise<T | undefined> {
  for (;;) {
    let real = 0, shown = 0;
    const draw = () => {
      // creep a little even when no bytes arrive, so the snail never looks frozen
      shown = Math.max(shown + (.9 - Math.min(shown, .9)) * .02, real);
      el.style.setProperty('--p', String(shown));
      track.setAttribute('aria-valuenow', String(Math.round(shown * 100)));
    };
    el.classList.remove('failed');
    draw();
    el.hidden = false;
    const began = Date.now();
    const tick = window.setInterval(draw, 100);
    try {
      const result = await job(part => { real = Math.max(real, part); draw(); });
      if (Date.now() - began > 250) { real = 1; draw(); await new Promise(r => setTimeout(r, 350)); }   // let the snail arrive
      // stays up: the caller hides it once the new picture is on screen
      return result;
    } catch (error) {
      console.warn(error);
      el.hidden = false;
      el.classList.add('failed');
      cancel.hidden = !canCancel;
      const again = await new Promise<boolean>(answer => {
        el.querySelector<HTMLButtonElement>('.retry')!.onclick = () => answer(true);
        cancel.onclick = () => answer(false);
      });
      if (!again) { el.hidden = true; return undefined; }
    } finally {
      clearInterval(tick);
    }
  }
}
