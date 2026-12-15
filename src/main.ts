import './style.css';
import { unlocked, vaultOf, vaultFiles } from './vault';
import { transition } from './transition';
import { setupZoomHint } from './zoom-hint';
import { welcome } from './welcome';
import { familyIcon, icon, unzoomIcon } from './icons';
import { stamps, stampSvg } from './stamps';
import { setupInstall } from './install';
import { setupNames, nameUrls } from './names';
import { hang, markDone, isDone } from './done';
import { balloons } from './balloons';
import { countHung, openGift, won } from './gifts';
import '@fontsource/lalezar/arabic-400.css';
import '@fontsource/vazirmatn/arabic-400.css';
import '@fontsource/vazirmatn/arabic-700.css';
import { Engine, loadPicture, packStrokes, unpackStrokes, type Picture, type Paint } from './engine';

import { solids, makePatterns, makeMetals } from './crayons';
import { setupGallery } from './gallery';
import { setupZoom } from './zoom';
import { coverage, lastAreas, nearlyFinished, worthHanging } from './coverage';
import { setupAreaHint } from './area-hint';
import { characterById, friendOf, smiling } from './characters';
import { loadSettings, setupParents } from './parents';
import { setupBuddies } from './buddies';
import { setupSound, musicUrls } from './sound';
import { pictureCountWithTips, loadRecordedTips, loadTips, tipUrls } from './tips';
import { asset, pruneAssets } from './assets';
import { withProgress, hideLoader } from './loader';
import { getAll, put, remove, keepForever, type PaintingRecord } from './store';

// Only the addresses are part of the app; a picture is downloaded when it is chosen.
// ./illustrations/x.svg is "free"; ./illustrations/<list>/x.svg belongs to <list>.
const everyFile = { ...import.meta.glob('./illustrations/**/*.svg', { query: '?url', import: 'default', eager: true }) as Record<string, string>, ...vaultOf(/\.svg$/) };
const listOf = (path: string) => path.split('/').length > 3 ? path.split('/')[2] : 'free';
// Without the parents' code the themed pictures do not exist for the app.
const files = Object.fromEntries(Object.entries(everyFile).filter(([p]) => unlocked() || listOf(p) === 'free'));
const counts: Record<string, number> = {};
for (const path in files) counts[listOf(path)] = (counts[listOf(path)] ?? 0) + 1;

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const paint = $<HTMLCanvasElement>('#paint');
const lines = $<HTMLImageElement>('#lines');
const settings = loadSettings();
const sound = setupSound(settings);
let voiceVolume = settings.sfxVolume;
const say = setupNames(() => voiceVolume, on => sound.duck(on));
const engine = new Engine(paint);
/** The friend who asks questions and opens presents. */
const mascot = () => characterById(settings.buddies[0] ?? friendOf(settings.theme))!.svg;
const buddies = setupBuddies(engine, { onArrive: () => sound.play('hello'), onSpeak: on => sound.duck(on) });
const unzoom = $('#unzoom');
const zoomHint = setupZoomHint($('main'), unzoom);
const resetZoom = setupZoom($('main'), $('#stage'), () => engine.interrupt(), z => { engine.zoom = z; unzoom.hidden = z <= 1.01; zoomHint.zoomed(z); });
unzoom.onclick = () => { unzoom.classList.remove('wiggle'); resetZoom(); };

const LAST = 'shahan-last';                   // the picture that was open last
const cache: Record<string, Picture> = {};
const thumbs: Record<string, string> = {};
const patternPaints = () => patterns.map(p => p.paint as CanvasPattern);

// ---- permanent storage of the paintings ---------------------------------------------------------
// Saved in IndexedDB after every stroke (and when the page is left), so a reload or a closed browser loses nothing.
const saved = new Map<string, PaintingRecord>();      // what is in storage (read once at start)
const restored = new Set<string>();
const baseBlobs: Record<string, Blob | null> = {};    // the last saved base layer of each picture

/** Put the stored painting of `path` onto its freshly loaded picture (once per picture per page load). */
async function restore(path: string, picture: Picture) {
  if (restored.has(path)) return;
  restored.add(path);
  const record = saved.get(path);
  if (!record) { baseBlobs[path] = null; return; }   // nothing stored: the base layer is empty, no need to encode it
  try {
    if (record.base) {
      const bitmap = await createImageBitmap(record.base);
      picture.base.getContext('2d')!.drawImage(bitmap, 0, 0);
      bitmap.close();
    }
    picture.strokes = unpackStrokes(record.strokes, patternPaints());
    baseBlobs[path] = record.base;
  } catch { /* damaged record: start this picture blank */ }
}

let saveTimer = 0;
let writing: Promise<void> = Promise.resolve();
/** Save the current painting now (the work is serialized, so two saves never overlap). */
function save() {
  clearTimeout(saveTimer);
  if (loading) return;   // saved just before loading began; nothing can change until it ends
  const path = current;
  const picture = cache[path];
  if (!path || !picture || !restored.has(path)) return;
  const strokes = packStrokes(picture.strokes, patternPaints());       // snapshot taken right now…
  const dirty = picture.baseDirty;
  picture.baseDirty = false;
  const thumb = makeThumb();
  const baseNow = dirty ? new Promise<Blob | null>(r => picture.base.toBlob(r, 'image/png')) : Promise.resolve(baseBlobs[path] ?? null);  // …and so is the base layer
  writing = writing.then(async () => {
    const base = await baseNow;
    baseBlobs[path] = base;
    if (!thumb) { saved.delete(path); await remove('paintings', path); return; }
    const record: PaintingRecord = { path, strokes, base, thumb, updated: Date.now() };
    saved.set(path, record);   // kept in memory even if storage refuses, so an unloaded picture can come back
    keepForever();
    await put('paintings', record);
  });
}
const saveSoon = () => { clearTimeout(saveTimer); saveTimer = window.setTimeout(save, 300); };
const done = $('#done');
const painted = () => !!cache[current]?.strokes.length || !!thumbs[current] || !!saved.get(current);
engine.onChange = () => {
  done.hidden = !cache[current]?.strokes.length;
  if (done.hidden) { markDone(current, false); asked.delete(current); }   // cleared: start over
  saveSoon();
  areaHint.later();
};
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
addEventListener('pagehide', () => save());
let paths: string[] = [];
let loading = false;   // another picture is on its way: the canvas is covered and the buttons are off
let current = '';   // the picture on screen (stays put while another one is downloading)

/** Download everything one picture needs (drawing and tips) and prepare it. */
async function fetchPicture(path: string, report: (part: number) => void) {
  const parts = [0, 0];
  const part = (n: number) => (p: number) => { parts[n] = p; report(parts[0] * .5 + parts[1] * .5); };
  const [picture] = await Promise.all([
    (async () => cache[path] ?? loadPicture(await (await asset(files[path], part(0))).text()))(),
    loadTips(path, part(1)),
  ]);
  return (cache[path] = picture);
}

/** Turn the outline SVG into one transparent PNG, once, so zooming never has to redraw the vector art. */
const bitmaps = new Map<string, string>();
async function bitmapLines(svg: string) {
  const known = bitmaps.get(svg);
  if (known) return known;
  const img = new Image();
  img.src = svg;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = 1536;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 1536, 1536);
  g.drawImage(img, 0, 0, 1536, 1536);
  const data = g.getImageData(0, 0, 1536, 1536), d = data.data;
  for (let i = 0; i < d.length; i += 4) {   // white -> transparent, dark -> black
    d[i + 3] = 255 - (d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1);
    d[i] = d[i + 1] = d[i + 2] = 0;
  }
  g.putImageData(data, 0, 0);
  const url = URL.createObjectURL(await new Promise<Blob>(r => c.toBlob(b => r(b!), 'image/png')));
  bitmaps.set(svg, url);
  return url;
}

/** A few recently used pictures stay ready; a picture takes several megabytes, too much to keep them all. */
const KEEP = 3;
const recent: string[] = [];
function forgetOld(path: string) {
  recent.splice(0, recent.length, path, ...recent.filter(p => p !== path));
  for (const old of recent.splice(KEEP)) {
    const picture = cache[old];
    if (!picture) continue;
    const url = bitmaps.get(picture.outlines);
    if (url) URL.revokeObjectURL(url);
    bitmaps.delete(picture.outlines);
    engine.forget(picture);
    delete cache[old];
    delete baseBlobs[old];
    restored.delete(old);   // painted again from `saved` next time
  }
}

const controls = document.querySelectorAll<HTMLElement>('#places, #palette, nav, #done');
function setLoading(on: boolean) {
  loading = on;
  controls.forEach(el => { el.inert = on; });
}

async function show(path: string) {
  if (loading || !files[path]) return;
  engine.stop();                              // finish a stroke in progress…
  if (current) save();                        // …and keep the picture we are leaving
  areaHint.stop();
  setLoading(true);
  buddies.stop();
  resetZoom();
  try {
    const ready = await withProgress(async report => {
      await writing;                          // the leaving picture is fully saved before anything is unloaded
      const picture = await fetchPicture(path, p => report(p * .9));
      await restore(path, picture);
      const outlines = await bitmapLines(picture.outlines);
      const img = new Image();
      img.src = outlines;
      await img.decode();
      return { picture, outlines };
    }, !!current);
    if (!ready) return;                       // gave up: the previous picture is still there
    lines.src = ready.outlines;
    await lines.decode();
    // Everything on screen changes in one step.
    current = path;
    engine.show(ready.picture);
    forgetOld(path);
    try { localStorage.setItem(LAST, path); } catch { /* private mode */ }
    done.hidden = !painted();
    buddies.load(path);
    areaHint.later();
    void sound.prepare();                     // after the picture, so it gets the connection first
    if (location.search.includes('debug')) debug(ready.picture);
  } finally {
    setLoading(false);
    hideLoader();
  }
}

function applySettings() {
  document.documentElement.dataset.theme = settings.theme;
  const all = Object.keys(files).sort();
  let wanted = current;
  if (!wanted) try { wanted = localStorage.getItem(LAST) ?? ''; } catch { /* private mode */ }
  sound.apply(settings);
  voiceVolume = settings.sfxVolume;
  buddies.setChosen(settings.buddies);
  paths = all.filter(p => settings.lists.includes(listOf(p)));
  if (!paths.length) paths = all.filter(p => listOf(p) === 'free');
  void show(paths.includes(wanted) ? wanted : paths[0]);
}

/** Open with ?debug to see the region map. */
function debug(p: Picture) {
  const c = $<HTMLCanvasElement>('#debug');
  c.width = c.height = p.size;
  const image = new ImageData(p.size, p.size);
  p.labels.forEach((id, i) => image.data.set([(id * 97) % 256, (id * 57) % 256, (id * 157) % 256, 150], i * 4));
  c.getContext('2d')!.putImageData(image, 0, 0);
}

const eraser = $('#eraser');
function select(button: Element) {
  document.querySelectorAll('[aria-pressed]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
}
const patterns = [...makePatterns(), ...makeMetals()];
// Three crayon boxes; the crayons stick out of the open box in two rows.
const boxes = [
  { title: `${icon('crayon')}معمولی`, crayons: solids.map(([hex, name]) => ({ name, paint: hex as Paint, css: hex })) },
  { title: `${icon('rainbow')}طرح‌دار`, crayons: patterns.slice(0, 6) },
  { title: `${icon('sparkle')}براق`, crayons: patterns.slice(6) },
];
const tabs = document.createElement('div');
tabs.className = 'boxtabs';
$('#palette').append(tabs);
function openBox(n: number) {
  tabs.querySelectorAll('button').forEach((t, i) => t.setAttribute('aria-selected', String(i === n)));
  document.querySelectorAll<HTMLElement>('.box').forEach((box, i) => { box.hidden = i !== n; });
  document.querySelector<HTMLElement>('#wand')!.hidden = n >= boxes.length;   // the wand works with crayons, not stickers
}
boxes.forEach((set, n) => {
  const tab = document.createElement('button');
  tab.innerHTML = set.title;
  tab.dataset.say = `box${n}`;
  tab.onclick = () => {
    openBox(n);
    if (engine.tool === 'stamp') document.querySelectorAll('.box')[n].querySelector<HTMLButtonElement>('.crayon')!.click();   // back to painting
  };
  tabs.append(tab);
  const box = document.createElement('div');
  box.className = 'box';
  const half = set.crayons.length > 6 ? Math.ceil(set.crayons.length / 2) : 0;
  let note = 0;
  for (const part of [set.crayons.slice(0, half), set.crayons.slice(half)]) {
    const row = document.createElement('div');
    row.className = 'row-c';
    for (const crayon of part) {
      const b = document.createElement('button');
      b.className = 'crayon';
      b.innerHTML = '<u></u><i></i>';
      b.style.setProperty('--paint', crayon.css);
      b.dataset.note = String(note++);                // its note on the xylophone scale (sound.ts)
      b.setAttribute('aria-label', crayon.name);
      b.setAttribute('aria-pressed', String(crayon.paint === engine.color));
      b.onclick = () => { engine.color = crayon.paint; engine.tool = 'paint'; select(b); };
      row.append(b);
    }
    box.append(row);
  }
  $('#palette').append(box);
});
// The fourth box: stickers.
{
  const tab = document.createElement('button');
  tab.innerHTML = `${icon('star')}برچسب`;
  tab.dataset.say = 'box3';
  const box = document.createElement('div');
  box.className = 'box stickers';
  for (const s of stamps) {
    const b = document.createElement('button');
    b.className = 'sticker';
    b.innerHTML = stampSvg(s.id);
    b.setAttribute('aria-label', s.name);
    b.setAttribute('aria-pressed', 'false');
    b.onclick = () => { engine.sticker = s.id; engine.tool = 'stamp'; select(b); };
    box.append(b);
  }
  tab.onclick = () => { openBox(boxes.length); box.querySelector<HTMLButtonElement>('button')!.click(); };
  tabs.append(tab);
  $('#palette').append(box);
}
// The magic wand stands in the crayon box, next to the crayons.
const tray = document.createElement('div');
tray.className = 'tray';
tray.append(...document.querySelectorAll('#palette .box'), $('#wand'));
$('#palette').append(tray);
openBox(0);
// Brush size: each touch goes to the next one; the dot shows it.
const sizeButton = $('#size');
const SIZES = [28, 52, 96];
let size = 1;
sizeButton.onclick = () => {
  size = (size + 1) % SIZES.length;
  engine.brush = SIZES[size];
  sizeButton.dataset.size = String(size);
};
eraser.onclick = () => { engine.tool = 'erase'; select(eraser); };
const wand = $('#wand');
wand.onclick = () => {
  engine.magic = !engine.magic;
  wand.setAttribute('aria-checked', String(engine.magic));
  $('#palette').classList.toggle('magic', engine.magic);
};
$('#undo').onclick = () => engine.undo();

// Two taps to clear, so a stray touch does not wipe the picture.
const reset = $('#reset');
let armed = 0;
reset.onclick = () => {
  const confirmed = armed !== 0;
  clearTimeout(armed);
  armed = 0;
  if (confirmed) { engine.reset(); buddies.restart(); }
  else armed = window.setTimeout(() => { armed = 0; reset.classList.remove('armed'); }, 2500);
  reset.classList.toggle('armed', !confirmed);
};
const praise = () => say(Math.random() < .5 ? 'praise-1' : 'praise-2');
/** Mark the open picture as hung, go to the wall and play the animation there. */
async function hangOnWall(voice: () => void) {
  const path = current;
  markDone(path, true);
  countHung(path);
  save();
  buddies.stop();
  await transition(() => {
    openGallery('art');
    const item = document.querySelector<HTMLElement>(`#gallery [data-path="${path}"]`)?.parentElement;
    if (!item) return;
    item.style.visibility = 'hidden';                           // starts once the page is uncovered
    setTimeout(() => { item.style.visibility = ''; hang(item, voice); }, 800);
  });
}
done.onclick = () => { if (makeThumb()) void hangOnWall(praise); };

/** Which areas of the open picture are still white. */
function look() {
  const picture = cache[current];
  if (!picture || loading) return null;
  const rgba = paint.getContext('2d')!.getImageData(0, 0, paint.width, paint.height).data;
  return coverage(picture.labels, picture.lines, rgba, picture.size);
}
const areaHint = setupAreaHint($('#stage'), lines, paint, () => {
  const seen = look();
  return seen && { labels: cache[current].labels, size: cache[current].size, regions: lastAreas(seen) };
});

const asked = new Map<string, number>();   // colored areas when last asked (per visit): ask again only after more coloring
/** What to do about the wall when the child leaves this picture. */
function wallPlan(): 'hang' | 'ask' | null {
  if (isDone(current)) return null;
  const seen = look();
  if (!seen || !worthHanging(seen)) return null;
  if (nearlyFinished(seen)) return 'hang';
  const colored = seen.areas - seen.left.length;
  if (colored <= (asked.get(current) ?? 0)) return null;
  asked.set(current, colored);
  return 'ask';
}
const openPage = (mode: 'pick' | 'art') => transition(() => openGallery(mode));
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
/** The child goes looking for another picture: first the wall, if this one is colored enough. */
function browse(mode: 'pick' | 'art') {
  engine.stop();
  buddies.stop();
  const plan = wallPlan();
  if (plan === 'ask') ask(mode);
  else if (plan === 'hang') { areaHint.stop(); void celebrate(mode, shield()); }
  else void openPage(mode);
}
/** An invisible cover: swallows taps while a show is running. */
function shield() {
  const host = document.createElement('div');
  host.id = 'helper';
  host.className = 'quiet';
  document.body.append(host);
  return host;
}
/** A new present, if one is earned: the child taps the box; the smiling friends show the prizes won. */
async function present(host: HTMLElement) {
  const gift = openGift();
  if (!gift) return;
  host.classList.remove('quiet');
  host.innerHTML = `<div class="present"><button aria-label="هدیه">${icon('gift')}</button></div>`;
  const box = host.querySelector('button')!;
  await new Promise<void>(open => { box.onclick = () => open(); setTimeout(open, 8000); });
  const friends = settings.buddies.length ? settings.buddies : [friendOf(settings.theme)];
  box.parentElement!.innerHTML = `<div class="winners">${friends.map(id => `<img src="${smiling[id]}" alt="">`).join('')}</div>
    <div class="prizes">${won().map(p => `<figure${p.id === gift.id ? ' class="new"' : ''}>${p.svg}<figcaption>${p.name}</figcaption></figure>`).join('')}</div>`;
  praise();
  await wait(4000);
}
/** Praise, hang the picture, play with balloons, then go where the child wanted to go. */
async function celebrate(mode: 'pick' | 'art', host: HTMLElement) {
  const behind = document.querySelectorAll<HTMLElement>('body > header, body > main, body > #palette, body > nav, #gallery');
  behind.forEach(el => { el.inert = true; });                // no page changes during the party, by touch or keyboard
  await hangOnWall(praise);
  await balloons(host);
  await present(host);
  if (mode === 'pick') await openPage(mode);                  // the wall is already on screen
  behind.forEach(el => { el.inert = false; });
  host.remove();
}
/** A friend shows the picture in a frame and asks about the wall; either answer gets its own little show. */
function ask(mode: 'pick' | 'art') {
  areaHint.stop();
  const host = document.createElement('div');                   // also swallows taps meanwhile
  host.id = 'helper';
  host.innerHTML = `<div class="say">${mascot()}<figure><img src="${makeThumb()}" alt="نقاشی تو"><span aria-hidden="true">${icon('crayon')}</span></figure>
    <p role="status">چه قشنگ شد! بزنمش به دیوار؟</p>
    <button class="yes">${icon('picture')}<b>بزن به دیوار</b></button><button class="no">${icon('crayon')}<b>هنوز نه</b></button></div>`;
  document.body.append(host);
  say('ask-hang');
  host.querySelector<HTMLButtonElement>('.no')!.onclick = async () => {
    host.classList.add('later');
    await putBack(host.querySelector('figure')!);
    await openPage(mode);
    host.remove();
  };
  host.querySelector<HTMLButtonElement>('.yes')!.onclick = () => {
    host.replaceChildren();                                     // stays as an invisible shield during the show
    host.classList.add('quiet');
    void celebrate(mode, host);
  };
}
/** "Not yet": the frame hops and flies back to the drawing table, to be colored later. */
async function putBack(frame: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const from = frame.getBoundingClientRect(), to = $('main').getBoundingClientRect();
  const x = to.left + to.width / 2 - (from.left + from.width / 2);
  const y = to.top + to.height / 2 - (from.top + from.height / 2);
  const end = `translate(${x}px, ${y}px) scale(${Math.min(to.width, to.height) / from.width})`;
  await frame.animate([
    { transform: 'none' },
    { transform: 'translateY(-16px) rotate(-8deg)', offset: .15 },
    { transform: 'translateY(-16px) rotate(8deg)', offset: .3 },
    { transform: 'translateY(-16px) rotate(-5deg)', offset: .45 },
    { transform: end, opacity: 1, offset: .85 },
    { transform: end, opacity: 0 },
  ], { duration: 1600, easing: 'ease-in-out', fill: 'forwards' }).finished;
}
function pickPicture(path: string) {
  void transition(() => {
    document.querySelector<HTMLElement>('#gallery')!.hidden = true;
    if (path !== current) return show(path);
    areaHint.later();
  });
}
/** Download a finished painting (the button sits under it in the gallery). */
function download(path: string) {
  const a = document.createElement('a');
  a.href = thumbs[path];
  a.download = `naghashak-${Object.keys(files).sort().indexOf(path) + 1}.jpg`;
  a.click();
}
/** A small image of the picture being colored, or null if it is blank. */
function makeThumb(): string | null {
  const path = current;
  if (!path) return null;
  const probe = document.createElement('canvas');
  probe.width = probe.height = 96;
  const pc = probe.getContext('2d', { willReadFrequently: true })!;
  pc.drawImage(paint, 0, 0, 96, 96);
  const inked = pc.getImageData(0, 0, 96, 96).data.some((v, i) => i % 4 === 3 && v);
  if (!inked && !cache[path]?.strokes.length) return null;
  const out = document.createElement('canvas');
  out.width = out.height = 1024;
  const c = out.getContext('2d')!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 1024, 1024);
  c.drawImage(paint, 0, 0, 1024, 1024);
  c.globalCompositeOperation = 'multiply';
  c.drawImage(lines, 0, 0, 1024, 1024);
  return out.toDataURL('image/jpeg', 0.85);
}
/** Remember the current picture as finished (or forget it if it is blank). */
function snapshot() {
  const path = current;
  if (!path || loading) return;
  const thumb = makeThumb();
  if (thumb) thumbs[path] = thumb; else delete thumbs[path];
}
let bindParents: (b: HTMLElement, early?: () => void) => void = () => {};   // set by setupParents below
const openGallery = setupGallery({ bindParents: (b, early) => bindParents(b, early), files, thumbs, download, isDone, paths: () => paths, listOf, current: () => current, prepare: () => { save(); snapshot(); }, pick: pickPicture, back: () => void transition(() => { document.querySelector<HTMLElement>('#gallery')!.hidden = true; }) });
$('#pick').onclick = () => browse('pick');
$('#wall').onclick = () => browse('art');
$('#lock .icon').innerHTML = familyIcon;
$('#pick b').innerHTML = icon('crayon');
$('#undo').innerHTML = icon('undo');
$('#eraser').innerHTML = icon('eraser');
$('#reset').innerHTML = `<span class="bin">${icon('bin')}</span><span class="ok">${icon('check')}</span>`;
$('#wand').innerHTML = icon('wand');
$('#unzoom').innerHTML = unzoomIcon();
$('#done').insertAdjacentHTML('afterbegin', icon('pin'));
$('#wall b').innerHTML = icon('picture');
bindParents = setupParents($('#lock'), settings, counts, {
  get tipped() { return pictureCountWithTips(); },
  onOpen: () => { save(); buddies.stop(); }, onPreview: sound.apply, onSave: applySettings,
  pictures: () => Object.keys(files).sort().map(path => ({ path, url: files[path], list: listOf(path) })),
  current: () => current,
  onRecording: sound.mute,
  onTipsChanged: () => { if (current) buddies.load(current); },
});

// The start page covers the app while the first picture gets ready behind it.
setupInstall();
welcome();

// Start: read everything that was stored, then open the last picture that was being colored.
(async () => {
  const [paintings] = await Promise.all([getAll<PaintingRecord>('paintings'), loadRecordedTips()]);
  for (const r of paintings) { saved.set(r.path, r); if (r.thumb) thumbs[r.path] = r.thumb; }
  applySettings();
  if (import.meta.env.PROD) void pruneAssets([...Object.values(everyFile), ...tipUrls, ...musicUrls, ...nameUrls]);
})();
