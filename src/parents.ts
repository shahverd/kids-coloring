import { unlock, unlocked, lock } from './vault';
import { installBox } from './install';
import { updateBox } from './update';
import { lists } from './lists';
import { characters, friendOf } from './characters';
import { tipsEditor, type PictureInfo } from './voices';

export interface Settings { theme: 'boy' | 'girl'; lists: string[]; buddies: string[]; musicVolume: number; sfxVolume: number }
const KEY = 'shahan-settings';

export function loadSettings(): Settings {
  const fallback: Settings = { theme: 'boy', lists: lists.map(l => l.id), buddies: [friendOf('boy')], musicVolume: 50, sfxVolume: 80 };
  const level = (v: unknown, d: number) => Number.isFinite(Number(v)) ? Math.max(0, Math.min(100, Number(v))) : d;
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    const s = { ...fallback, ...stored };
    // A topic the parents have never seen is switched on once. `known` = topics that existed when they last saved;
    // older saves lack it: v 2 knew today's eleven, before that only these three had pictures.
    if (stored.lists) {
      const known: string[] = stored.known ?? (stored.v
        ? ['free', 'numbers', 'hygiene', 'dressing', 'animals', 'fruits', 'shapes', 'vehicles', 'nature', 'sea', 'space']
        : ['free', 'numbers', 'vehicles']);
      s.lists = [...new Set([...stored.lists, ...lists.map(l => l.id).filter(id => !known.includes(id))])];
    }
    // Never chosen, or only friends that no longer exist: the theme decides. An empty choice stays empty.
    const known = (s.buddies as string[]).filter(id => characters.some(c => c.id === id));
    s.buddies = !stored.buddies || (stored.buddies.length && !known.length) ? [friendOf(s.theme)] : known;
    return { ...s, musicVolume: level(s.musicVolume, 50), sfxVolume: level(s.sfxVolume, 80) };
  } catch { return fallback; }
}

/** Gate: hold the lock for 3 seconds, then answer a multiplication written in words. */
export interface ParentHooks {
  tipped: number;                          // pictures that have tips
  onOpen: () => void;                      // the gate or panel opened
  onPreview: (v: Settings) => void;        // sound settings changed in the panel (not saved yet)
  onSave: () => void;
  pictures: () => PictureInfo[];           // every picture, for the tip recorder
  current: () => string;                   // path of the picture open now
  onRecording: (on: boolean) => void;      // the microphone is open: stay silent
  onTipsChanged: () => void;               // the parents' recorded tips changed
}
export function setupParents(button: HTMLElement, settings: Settings, counts: Record<string, number>, hooks: ParentHooks) {
  const dialog = document.querySelector<HTMLDialogElement>('#parents')!;
  const words = ['شش', 'هفت', 'هشت', 'نه'];
  let timer = 0;
  let disposeEditor: (() => void) | null = null;
  let tipsChanged = false;

  function gate() {
    const a = Math.floor(Math.random() * 4), b = Math.floor(Math.random() * 4);
    dialog.innerHTML = `<form><h2>ویژه‌ی پدر و مادر</h2><p>حاصل «${words[a]} ضرب‌در ${words[b]}» چند می‌شود؟</p>
      <input inputmode="numeric" autocomplete="off"><div class="row"><button>ورود</button><button type="button" class="close">بستن</button></div></form>`;
    dialog.querySelector('form')!.onsubmit = e => {
      e.preventDefault();
      const typed = dialog.querySelector('input')!.value.replace(/[۰-۹٠-٩]/g, d => String(d.charCodeAt(0) & 15));
      if (Number(typed) === (a + 6) * (b + 6)) panel(); else dialog.close();
    };
    dialog.querySelector<HTMLElement>('.close')!.onclick = () => dialog.close();
    hooks.onOpen();
    dialog.showModal();
  }

  const percent = (v: number) => `${Math.round(v).toLocaleString('fa')}٪`;
  const volume = (name: string, label: string, value: number) =>
    `<div class="vol"><span>${label}</span><input type="range" name="${name}" min="0" max="100" step="5" value="${value}" aria-label="${label}"><output>${percent(value)}</output></div>`;

  function panel() {
    const radio = (v: string, label: string) => `<label><input type="radio" name="theme" value="${v}" ${settings.theme === v ? 'checked' : ''}> ${label}</label>`;
    dialog.innerHTML = `<form><h2>تنظیمات</h2><fieldset><legend>تم</legend>${radio('boy', '🚀 پسرانه')}${radio('girl', '🦄 دخترانه')}</fieldset>
      <fieldset><legend>🔐 محتوای آموزشی</legend>${unlocked()
        ? `<p>✅ روی این دستگاه باز است.</p><button type="button" class="vault-lock">قفل کردن دوباره</button>`
        : `<p><b>بخش‌های آموزشی قفل‌اند.</b> الان فقط «نقاشی آزاد» نمایش داده می‌شود و بقیه‌ی موضوع‌ها انگار وجود ندارند. برای دیدن آن‌ها کد سه‌رقمی خانواده را وارد کنید.</p>
           <input class="vault-code" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="کد سه‌رقمی"><button type="button" class="vault-open">باز کردن</button><p class="vault-msg" role="status"></p>`}
      <small>کد روی همین دستگاه می‌ماند و روی هر دستگاه تازه باید یک بار وارد شود. با باز یا قفل کردن، صفحه دوباره بارگذاری می‌شود.</small></fieldset>
      <fieldset><legend>فهرست نقاشی‌ها</legend>${lists.filter(l => unlocked() || l.id === 'free').map(l => `<label><input type="checkbox" name="list" value="${l.id}" ${settings.lists.includes(l.id) ? 'checked' : ''}>
      <span>${l.icon} ${l.title}<small>${counts[l.id] ? `${counts[l.id].toLocaleString('fa')} نقاشی آماده` : `به‌زودی: ${l.planned}`}</small></span></label>`).join('')}</fieldset>
      <fieldset><legend>دوستان کارتونی</legend>${characters.map(c => `<label><input type="checkbox" name="buddy" value="${c.id}" ${settings.buddies.includes(c.id) ? 'checked' : ''}>
      <span class="mini">${c.svg}</span><span>${c.name}<small>${c.blurb}</small></span></label>`).join('')}
      <small>دوستان هنگام نقاشی سرشان را از کنار صفحه می‌آورند و نکته‌هایی را که برای آن نقاشی ضبط شده می‌گویند. ${hooks.tipped ? `${hooks.tipped.toLocaleString('fa')} نقاشی نکته دارد.` : 'هنوز نقاشی‌ای نکته ندارد.'} اگر هیچ‌کدام را تیک نزنید، دوستی نمی‌آید.</small></fieldset>
      <fieldset><legend>صدا</legend>${volume('music', '🎵 موسیقی', settings.musicVolume)}${volume('sfx', '🔔 افکت‌ها', settings.sfxVolume)}
      <small>صفر یعنی خاموش. وقتی یکی از دوستان حرف می‌زند، موسیقی خودکار آرام‌تر می‌شود.</small></fieldset>
      <button type="button" class="tips-btn">🎙️ ضبط نکته‌های صوتی برای نقاشی‌ها</button>
      <p><small>تا وقتی فهرست انتخابی نقاشی نداشته باشد، نقاشی آزاد نشان داده می‌شود.</small></p><button>ذخیره</button></form>`;
    dialog.querySelector<HTMLElement>('.vault-lock')?.addEventListener('click', () => { lock(); location.reload(); });
    dialog.querySelector<HTMLElement>('.vault-open')?.addEventListener('click', async () => {
      const typed = dialog.querySelector<HTMLInputElement>('.vault-code')!.value.replace(/[۰-۹٠-٩]/g, d => String(d.charCodeAt(0) & 15));
      if (await unlock(typed)) location.reload(); else dialog.querySelector('.vault-msg')!.textContent = 'کد درست نیست.';
    });
    installBox(dialog.querySelector('form')!);
    updateBox(dialog.querySelector('form')!);
    // Changing the theme picks its friend; the parents can still tick or untick afterwards.
    for (const theme of dialog.querySelectorAll<HTMLInputElement>('[name=theme]')) theme.onchange = () => {
      for (const box of dialog.querySelectorAll<HTMLInputElement>('[name=buddy]'))
        box.checked = box.value === friendOf(theme.value as Settings['theme']);
    };
    const slider = (name: string) => dialog.querySelector<HTMLInputElement>(`[name=${name}]`)!;
    const heard = () => ({ ...settings, musicVolume: Number(slider('music').value), sfxVolume: Number(slider('sfx').value) });
    for (const name of ['music', 'sfx']) slider(name).oninput = () => {
      slider(name).nextElementSibling!.textContent = percent(Number(slider(name).value));
      hooks.onPreview(heard());
    };
    dialog.querySelector<HTMLElement>('.tips-btn')!.onclick = () => {
      disposeEditor = tipsEditor(dialog, {
        pictures: hooks.pictures(), current: hooks.current(), onRecording: hooks.onRecording,
        onChanged: () => { tipsChanged = true; }, back: () => { disposeEditor = null; panel(); },
      });
    };
    dialog.querySelector('form')!.onsubmit = e => {
      e.preventDefault();
      settings.theme = dialog.querySelector<HTMLInputElement>('[name=theme]:checked')!.value as Settings['theme'];
      const hidden = unlocked() ? [] : settings.lists.filter(id => id !== 'free');   // keep the choices made before locking
      settings.lists = [...hidden, ...[...dialog.querySelectorAll<HTMLInputElement>('[name=list]:checked')].map(i => i.value)];
      settings.buddies = [...dialog.querySelectorAll<HTMLInputElement>('[name=buddy]:checked')].map(i => i.value);
      settings.musicVolume = Number(slider('music').value);
      settings.sfxVolume = Number(slider('sfx').value);
      try { localStorage.setItem(KEY, JSON.stringify({ ...settings, v: 2, known: lists.map(l => l.id) })); } catch { /* private mode */ }
      dialog.close();
      hooks.onSave();
    };
  }

  dialog.addEventListener('close', () => {
    disposeEditor?.(); disposeEditor = null;
    hooks.onPreview(settings);                                       // closed without saving: back to the saved volumes
    if (tipsChanged) { tipsChanged = false; hooks.onTipsChanged(); }
  });

  const tip = document.querySelector<HTMLElement>('#lock-tip')!;
  let tipTimer = 0;
  /** Make any button open the gate after a 3 s hold; `early` says how it works when let go too soon. */
  const bind = (button: HTMLElement, early?: () => void) => {
  const cancel = () => { clearTimeout(timer); button.classList.remove('holding'); };
  button.onpointerdown = () => {
    tip.hidden = true;
    button.classList.add('holding');
    timer = window.setTimeout(() => { cancel(); gate(); }, 3000);
  };
  button.onpointerleave = button.onpointercancel = cancel;
  button.onpointerup = () => {
    if (button.classList.contains('holding')) {   // let go too early: say how it works
      if (early) early(); else {
        tip.hidden = false;
        clearTimeout(tipTimer);
        tipTimer = window.setTimeout(() => { tip.hidden = true; }, 4000);
      }
    }
    cancel();
  };
  button.oncontextmenu = e => e.preventDefault();
  };
  bind(button);
  return bind;
}
