import { asset } from './assets';
import { lists } from './lists';
import { addRecordedTip, recordedTipsOf, removeRecordedTip, builtInCount } from './tips';

/**
 * The parents' tip recorder, drawn inside the settings dialog.
 * Pick a picture, press record, talk, press stop: the tip is stored in the browser and a cartoon friend will say it while the child colors that picture.
 * No microphone permission (e.g. the page is not https)? Then the phone's own recorder app is offered instead.
 */
export interface PictureInfo { path: string; url: string; list: string }
export interface EditorOptions {
  pictures: PictureInfo[];
  current: string;                       // picture open behind the dialog (selected first)
  onRecording: (on: boolean) => void;    // true while the microphone is open: the app mutes itself
  onChanged: () => void;                 // a tip was added, changed or removed
  back: () => void;
}

const MAX_SECONDS = 90, MIN_SECONDS = 1;
const MIMES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'];
const clock = (s: number) => `${Math.floor(s / 60).toLocaleString('fa')}:${String(Math.floor(s % 60)).padStart(2, '0').replace(/\d/g, d => Number(d).toLocaleString('fa'))}`;
const canRecord = () => !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

export function tipsEditor(dialog: HTMLDialogElement, o: EditorOptions) {
  let path = o.pictures.some(p => p.path === o.current) ? o.current : o.pictures[0]?.path ?? '';
  let recorder: MediaRecorder | null = null;
  let discard = false;
  let player: HTMLAudioElement | null = null;
  let playing = '';

  const label = (p: PictureInfo) => {
    const same = o.pictures.filter(x => x.list === p.list);
    const meta = lists.find(l => l.id === p.list);
    return `${meta?.icon ?? '🎨'} ${meta?.title ?? ''} — نقاشی ${(same.indexOf(p) + 1).toLocaleString('fa')}`;
  };

  dialog.innerHTML = `<form><h2>🎙️ نکته‌های صوتی</h2>
    <p><small>برای هر نقاشی می‌توانید نکته‌ی آموزشی با صدای خودتان ضبط کنید. هنگام نقاشی، یکی از دوستان کارتونی آن را به کودک می‌گوید.
    (دوستان کارتونی را در تنظیمات تیک بزنید.) ضبط‌ها فقط روی همین دستگاه و همین مرورگر می‌مانند.</small></p>
    <div class="pick"><img alt=""><select aria-label="نقاشی">${o.pictures.map(p => `<option value="${p.path}">${label(p)}</option>`).join('')}</select></div>
    <p class="built"><small></small></p>
    <ul class="tiplist"></ul>
    <div class="rec"></div>
    <p class="msg" role="status"></p>
    <div class="row"><button type="button" class="back">بازگشت</button></div></form>`;
  const $ = <T extends Element>(s: string) => dialog.querySelector<T>(s)!;
  const select = $<HTMLSelectElement>('select');
  select.value = path;
  const msg = (text: string) => { $('.msg').textContent = text; };

  function stopPlayer() { player?.pause(); player = null; playing = ''; dialog.querySelectorAll('.play').forEach(b => { b.textContent = '▶'; }); }

  function drawList() {
    const own = recordedTipsOf(path);
    const url = o.pictures.find(p => p.path === path)?.url;
    if (url) asset(url).then(b => { $<HTMLImageElement>('.pick img').src = URL.createObjectURL(new Blob([b], { type: 'image/svg+xml' })); }).catch(() => {});
    const builtIn = builtInCount(path);
    $('.built small').textContent = builtIn > 0 ? `این نقاشی ${builtIn.toLocaleString('fa')} نکته‌ی آماده هم دارد؛ نکته‌های شما بعد از آن‌ها گفته می‌شود.` : '';
    const ul = $('.tiplist');
    ul.replaceChildren();
    if (!own.length) { const li = document.createElement('li'); li.className = 'none'; li.textContent = 'هنوز نکته‌ای برای این نقاشی ضبط نکرده‌اید.'; ul.append(li); }
    own.forEach((tip, i) => {
      const li = document.createElement('li');
      const play = document.createElement('button'); play.type = 'button'; play.className = 'play'; play.textContent = '▶'; play.setAttribute('aria-label', `پخش نکته ${i + 1}`);
      play.onclick = () => {
        const was = playing === tip.id;
        stopPlayer();
        if (was) return;
        playing = tip.id; play.textContent = '■';
        player = new Audio(tip.url);
        player.onended = player.onerror = stopPlayer;
        player.play().catch(stopPlayer);
      };
      const del = document.createElement('button'); del.type = 'button'; del.className = 'del'; del.textContent = '🗑'; del.setAttribute('aria-label', 'حذف نکته');
      let armed = 0;
      del.onclick = async () => {                                    // two taps, so one stray touch does not delete
        if (!armed) { del.textContent = '؟ حذف'; armed = window.setTimeout(() => { armed = 0; del.textContent = '🗑'; }, 2500); return; }
        clearTimeout(armed);
        if (playing === tip.id) stopPlayer();
        await removeRecordedTip(tip.id);
        o.onChanged(); drawList();
      };
      li.append(play, del);
      ul.append(li);
    });
  }

  async function keep(blob: Blob) {
    const tip = await addRecordedTip(path, blob);
    if (!tip) { msg('ذخیره نشد؛ شاید جای دستگاه پر است یا مرورگر ذخیره‌سازی را بسته است.'); return; }
    msg('نکته ذخیره شد ✔');
    o.onChanged(); drawList();
  }

  function drawControls() {
    const box = $('.rec');
    box.replaceChildren();
    const file = (capture: boolean, text: string) => {
      const l = document.createElement('label'); l.className = 'filebtn';
      const input = document.createElement('input'); input.type = 'file'; input.accept = 'audio/*'; input.hidden = true;
      if (capture) input.setAttribute('capture', '');
      input.onchange = async () => {
        const f = input.files?.[0]; input.value = '';
        if (!f) return;
        if (f.size > 15e6) { msg('این فایل خیلی بزرگ است (بیشتر از ۱۵ مگابایت).'); return; }
        await keep(f);
      };
      l.append(input, document.createTextNode(text));
      return l;
    };
    if (!canRecord()) {                                              // e.g. http:// on a phone: no microphone access
      box.append(file(true, '🎙️ ضبط با برنامه‌ی ضبط گوشی'));
      msg('این صفحه اجازه‌ی استفاده‌ی مستقیم از میکروفون را ندارد (به https نیاز است)، پس ضبط با برنامه‌ی خود گوشی انجام می‌شود.');
      return;
    }
    const record = document.createElement('button'); record.type = 'button'; record.className = 'record'; record.textContent = '🎙️ ضبط کن';
    record.onclick = () => recorder ? recorder.stop() : void start(record);
    box.append(record, file(false, '📁 افزودن فایل صوتی'));
  }

  async function start(button: HTMLButtonElement) {
    stopPlayer(); msg('');
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { msg('اجازه‌ی میکروفون داده نشد. در تنظیمات مرورگر میکروفون را برای این سایت مجاز کنید.'); return; }
    const mimeType = MIMES.find(m => MediaRecorder.isTypeSupported?.(m));
    let r: MediaRecorder;
    try { r = new MediaRecorder(stream, mimeType ? { mimeType } : undefined); }
    catch { stream.getTracks().forEach(t => t.stop()); msg('این مرورگر ضبط صدا را پشتیبانی نمی‌کند.'); return; }
    const chunks: Blob[] = [];
    const began = Date.now();
    discard = false;
    r.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const tick = window.setInterval(() => {
      const s = (Date.now() - began) / 1000;
      button.textContent = `■ توقف  ${clock(s)}`;
      if (s >= MAX_SECONDS) r.stop();
    }, 250);
    r.onstop = async () => {
      clearInterval(tick);
      stream.getTracks().forEach(t => t.stop());
      recorder = null; o.onRecording(false);
      button.classList.remove('live'); button.textContent = '🎙️ ضبط کن';
      if (discard) return;
      const seconds = (Date.now() - began) / 1000;
      if (seconds < MIN_SECONDS || !chunks.length) { msg('ضبط خیلی کوتاه بود؛ دوباره امتحان کنید.'); return; }
      await keep(new Blob(chunks, { type: r.mimeType || mimeType || 'audio/webm' }));
    };
    recorder = r;
    o.onRecording(true);
    button.classList.add('live'); button.textContent = `■ توقف  ${clock(0)}`;
    r.start();
    msg('در حال ضبط… حرف بزنید.');
  }

  select.onchange = () => { path = select.value; stopPlayer(); msg(''); drawList(); };
  $<HTMLElement>('.back').onclick = () => { dispose(); o.back(); };
  $('form').addEventListener('submit', e => e.preventDefault());
  drawList(); drawControls();

  /** Stop everything (the dialog is closing or going back): an unfinished recording is thrown away. */
  function dispose() {
    stopPlayer();
    if (recorder) { discard = true; recorder.stop(); }
  }
  return dispose;
}
