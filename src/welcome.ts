/**
 * The start page, shown the first time the app is opened on a device (add ?welcome to the address to see it again).
 * A drawn sky and rainbow, one huge play button for the child, and a small note that shows parents their button.
 */
import { installBox } from './install';
import { familyIcon } from './icons';
import { transition } from './transition';
import { smiling } from './characters';

const KEY = 'shahan-welcomed';

const COLORS = ['#ff5a76', '#ff9a3d', '#ffd93b', '#5ccf63', '#38b6ff', '#a66bff'];
const rainbow = `<svg class="rainbow" viewBox="0 0 300 170" aria-hidden="true">${COLORS.map((c, i) =>
  `<path d="M${22 + i * 15} 160 A ${128 - i * 15} ${128 - i * 15} 0 0 1 ${278 - i * 15} 160" stroke="${c}" pathLength="1" style="--i:${i}"/>`).join('')}
  <g class="clouds" fill="#fff" stroke="#17324d" stroke-width="3">
    <path d="M8 164 a20 20 0 0 1 14-32 a24 24 0 0 1 44-2 a18 18 0 0 1 24 34Z"/>
    <path d="M210 164 a20 20 0 0 1 14-32 a24 24 0 0 1 44-2 a18 18 0 0 1 24 34Z"/>
  </g></svg>`;

/** Show the page if this is the first visit. */
export function welcome() {
  let seen = false;
  try { seen = !!localStorage.getItem(KEY); } catch { /* private mode */ }
  if (seen && !new URLSearchParams(location.search).has('welcome')) return;

  const el = document.createElement('section');
  el.id = 'welcome';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'welcome-title');
  el.innerHTML = `
    <div class="hero">${rainbow}
      <h1 id="welcome-title"><span class="brand">نقاشک</span></h1>
      <p class="slogan">رنگ بزن، کیف کن!</p>
      <div class="friends"><img src="${smiling.hapoo}" alt="هاپو"><img src="${smiling.pishi}" alt="پیشی"></div>
      <div class="pals"><button class="play" aria-label="بزن بریم"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M13 8 L32 20 L13 32Z"/></svg></button></div>
      <p class="go" aria-hidden="true">بزن بریم!</p>
    </div>
    <p class="grownups"><i>${familyIcon}</i><span><b>پدر و مادر عزیز</b>دکمه‌ی «والدین» در بالای صفحه برای شماست؛ سه ثانیه نگهش دارید.</span></p>`;
  document.body.append(el);
  installBox(el);
  const app = [...document.querySelectorAll<HTMLElement>('body > header, body > main, body > #palette, body > nav')];
  app.forEach(e => { e.inert = true; });

  el.querySelector<HTMLButtonElement>('.play')!.onclick = () => {
    try { localStorage.setItem(KEY, '1'); } catch { /* private mode */ }
    void transition(() => {
      el.remove();
      app.forEach(e => { e.inert = false; });
    });
  };
}
