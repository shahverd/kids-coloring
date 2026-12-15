import { asset } from './assets';
import { unlocked } from './vault';
import { lists } from './lists';
import { familyIcon, icon, type IconName } from './icons';

/** Two child-friendly pages: 'pick' = big picture cards by topic, 'art' = the wall of colored pictures. */
export interface GalleryOptions {
  bindParents: (button: HTMLElement, early: () => void) => void;   // the parents' 3-second button
  files: Record<string, string>;
  thumbs: Record<string, string>;     // colored pictures, as image URLs
  download: (path: string) => void;
  isDone: (path: string) => boolean;  // the child pressed "done" on it
  paths: () => string[];
  listOf: (path: string) => string;
  current: () => string;
  prepare: () => void;                // save a thumbnail of the picture being left
  pick: (path: string) => void;    // leave the gallery for this picture
  back: () => void;                // leave the gallery, same picture
}

const tabIcon: Record<string, IconName> = { free: 'palette', numbers: 'numbers', hygiene: 'toothbrush', dressing: 'shirt', animals: 'paw', fruits: 'apple', shapes: 'shapes', vehicles: 'truck', nature: 'tree', sea: 'fish', space: 'rocket', guards: 'dog', icequeen: 'crown', catmouse: 'mouse', racers: 'racecar', littlefish: 'fish' };
const arrow = icon('back');

export function setupGallery(o: GalleryOptions) {
  const root = document.querySelector<HTMLElement>('#gallery')!;
  let tab = '';
  let mode: 'pick' | 'art' = 'pick';

  function card(path: string) {
    const i = Object.keys(o.files).sort().indexOf(path), done = o.thumbs[path];
    const img = done ? `<img src="${done}" alt="">` : `<img data-src="${o.files[path]}" alt="">`;
    const gold = done && o.isDone(path);
    const card = `<button class="card${path === o.current() ? ' now' : ''}${gold ? ' gold' : ''}" data-path="${path}" aria-label="نقاشی ${i + 1}">${img}${done && (mode === 'pick' || gold) ? `<em>${icon('star')}</em>` : ''}</button>`;
    return mode === 'art' ? `<div class="item">${card}<div class="acts"><button class="resume" data-path="${path}">${icon('crayon')}<b>ادامه</b></button><button class="dl" data-save="${path}" data-say="save" aria-label="ذخیره">${icon('download')}</button></div></div>` : card;
  }

  function build() {
    const all = o.paths();
    const tabs = lists.filter(l => all.some(p => o.listOf(p) === l.id));
    const topics = mode === 'pick' && !tab;   // first page: the topics; then the pictures of one topic
    const shown = mode === 'pick' ? all.filter(p => o.listOf(p) === tab) : Object.keys(o.files).sort().filter(p => o.thumbs[p]);   // also from topics that are switched off
    const title = lists.find(l => l.id === tab)?.title;
    const header = `<div class="top">${mode === 'pick' && tab ? `<button class="close back" data-back="1" aria-label="برگشت">${arrow}</button>` : ''}<button class="close" aria-label="برگشت به نقاشی">${icon('brush')}</button>${mode === 'art' ? `<button class="close goto" data-goto="1" aria-label="فهرست نقاشی‌ها">${icon('palette')}<b>نقاشی‌ها</b></button>` : ''}
        <h2>${mode === 'art' ? `${icon('cup')} گالری من` : title ?? 'کدوم رو رنگ کنیم؟'}</h2>${topics ? `<button class="lock2" aria-label="والدین (سه ثانیه نگه دارید)"><span class="icon">${familyIcon}</span><b>والدین</b></button>` : ''}</div>`;
    const body = topics
      ? `<div class="cats">${tabs.map(l => `<button data-tab="${l.id}"><b>${icon(tabIcon[l.id] ?? 'palette')}</b>${l.title}</button>`).join('')}</div>
         ${unlocked() ? '' : '<p class="cats-note">🔐 بابا و مامان! برای دیدن دسته‌بندی‌های آموزشی بیشتر، دکمه‌ی «والدین» بالای همین صفحه را <b>۳ ثانیه</b> نگه دارید و رمز سه‌رقمی والدین را وارد کنید 👆</p>'}`
      : `<div class="grid">${shown.map(card).join('') || `<button class="card none close">${icon('palette')}<span>اولین نقاشیت رو رنگ کن!</span></button>`}</div>`;
    root.className = 'page-' + mode;
    root.innerHTML = header + body;
    const lock = root.querySelector<HTMLElement>('.lock2');
    if (lock) o.bindParents(lock, () => note('بابا و مامان! این دکمه را ۳ ثانیه نگه دارید.'));
    loadPreviews();
  }

  /** Previews are loaded for the whole topic at once (also the cards below the fold), a few at a time. */
  const previews = new Map<string, string>();       // picture address -> object URL, kept while the app is open
  function loadPreviews() {
    const waiting = [...root.querySelectorAll<HTMLImageElement>('img[data-src]')];
    const next = async (): Promise<void> => {
      const img = waiting.shift();
      if (!img) return;
      const address = img.dataset.src!;
      for (let attempt = 0; attempt < 3 && img.isConnected && !img.src; attempt++) {
        try {
          let url = previews.get(address);
          if (!url) previews.set(address, url = URL.createObjectURL(new Blob([await asset(address)], { type: 'image/svg+xml' })));
          img.src = url;
        } catch { await new Promise(r => setTimeout(r, 1500)); }   // offline or a bad connection: try again
      }
      return next();
    };
    for (let i = 0; i < 4; i++) void next();
  }

  root.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.save) {                                        // touch and mouse go through the 2 s hold below
      if (e.detail === 0) o.download(b.dataset.save);            // keyboard
      return;
    }
    if (b.dataset.tab) { tab = b.dataset.tab; build(); root.scrollTo(0, 0); return; }
    if (b.dataset.goto) { mode = 'pick'; tab = ''; build(); root.scrollTo(0, 0); return; }
    if (b.dataset.back) { tab = ''; build(); root.scrollTo(0, 0); return; }
    if (b.dataset.path) o.pick(b.dataset.path); else o.back();
  });

  // Saving to the phone is for parents: the button must be held, so a child's taps do not fill the phone with copies.
  const HOLD = 2000;
  let holding: HTMLElement | null = null;
  let timer = 0, tipTimer = 0;
  const tip = document.createElement('div');
  tip.className = 'save-tip';
  tip.setAttribute('role', 'status');
  function note(text: string) {
    clearTimeout(tipTimer);
    tip.textContent = text;
    root.append(tip);
    tipTimer = window.setTimeout(() => tip.remove(), 3500);
  }
  function release() {
    clearTimeout(timer);
    holding?.classList.remove('holding');
    holding = null;
  }
  root.addEventListener('pointerdown', e => {
    const b = (e.target as Element).closest<HTMLElement>('.dl');
    if (!b || e.button !== 0) return;
    release();
    tip.remove();
    holding = b;
    b.classList.add('holding');
    timer = window.setTimeout(() => { release(); o.download(b.dataset.save!); note('عکس ذخیره شد ✔'); }, HOLD);
  });
  root.addEventListener('pointerup', () => {
    if (holding) note('بابا و مامان! برای ذخیره‌ی عکس، دکمه را ۲ ثانیه نگه دارید.');   // let go too early
    release();
  });
  for (const type of ['pointercancel', 'pointerout'] as const)
    root.addEventListener(type, e => { if (holding && !holding.contains(e.relatedTarget as Node | null)) release(); });
  root.addEventListener('contextmenu', e => { if ((e.target as Element).closest('.dl')) e.preventDefault(); });

  return (next: 'pick' | 'art') => {
    release();
    tip.remove();
    o.prepare();
    mode = next;
    tab = '';
    build();
    root.hidden = false;
  };
}
