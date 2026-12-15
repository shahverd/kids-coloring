/**
 * Installing as an app. Browsers that can (Android, desktop Chrome/Edge) get a button; iPhones and iPads get the two
 * steps written out, because Safari has no button for it. Shown to parents: on the start page and in their panel.
 */
type InstallEvent = Event & { prompt(): Promise<void> };
let offer: InstallEvent | null = null;

const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

function fill(box: HTMLElement) {
  box.hidden = installed() || (!offer && !ios);
  box.innerHTML = offer ? '<button type="button" class="install">📲 نصب برنامه روی گوشی</button>'
    : 'برای نصب: در سافاری دکمه‌ی «اشتراک‌گذاری» را بزنید و بعد «Add to Home Screen» را انتخاب کنید.';
  box.querySelector('button')?.addEventListener('click', async () => {
    const event = offer;
    offer = null;                 // a prompt can be used only once
    await event?.prompt();
    refresh();
  });
}
const refresh = () => document.querySelectorAll<HTMLElement>('.install-box').forEach(fill);

/** Put the install button (or instructions) at the end of `parent`. */
export function installBox(parent: Element) {
  const box = document.createElement('div');
  box.className = 'install-box';
  parent.append(box);
  fill(box);
}

export function setupInstall() {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e as InstallEvent; refresh(); });
  window.addEventListener('appinstalled', () => { offer = null; refresh(); });
  if (import.meta.env.PROD && 'serviceWorker' in navigator)
    window.addEventListener('load', () => { navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(e => console.warn(e)); });
}
