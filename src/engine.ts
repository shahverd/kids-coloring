import { drawStamp } from './stamps';

export type Tool = 'paint' | 'erase' | 'stamp';   // stamp: color = sticker id, size = its width
export type Paint = string | CanvasPattern;
type Point = [number, number];
export interface Stroke { region: number; color: Paint; size: number; tool: Tool; points: Point[] }
export interface Picture {
  size: number; scale: number;
  labels: Uint8Array;   // region owning each pixel (1..255)
  lines: Uint8Array;    // 1 where a black outline is
  outlines: string;     // SVG markup drawn on top
  base: HTMLCanvasElement; strokes: Stroke[];
  baseDirty?: boolean;  // the merged base layer changed since it was last saved
}
const SIZE = 1536, STAMP = 230, UNDO_LIMIT = 20;

function canvas(size = SIZE) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

/** Data URL of the SVG at canvas size. */
function dataUrl(doc: Document) {
  doc.documentElement.setAttribute('width', String(SIZE));
  doc.documentElement.setAttribute('height', String(SIZE));
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(doc));
}

/** Ordinary black-and-white art: every enclosed light area becomes a region. */
async function loadLineArt(url: string): Promise<Picture> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const ctx = canvas().getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(img, 0, 0, SIZE, SIZE);
  const data = ctx.getImageData(0, 0, SIZE, SIZE).data;
  const total = SIZE * SIZE;
  const lines = new Uint8Array(total);
  for (let i = 0; i < total; i++) if (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.6 + data[i * 4 + 2] * 0.1 < 128) lines[i] = 1;

  const neighbours = (i: number) => [i % SIZE ? i - 1 : -1, i % SIZE < SIZE - 1 ? i + 1 : -1, i - SIZE, i + SIZE < total ? i + SIZE : -1];
  const seen = new Uint8Array(total);
  const areas: number[][] = [];
  for (let start = 0; start < total; start++) {
    if (lines[start] || seen[start]) continue;
    const area = [start];
    seen[start] = 1;
    for (let k = 0; k < area.length; k++)
      for (const n of neighbours(area[k])) if (n >= 0 && !lines[n] && !seen[n]) { seen[n] = 1; area.push(n); }
    if (area.length >= 300) areas.push(area); // ignore specks
  }
  const labels = new Uint8Array(total);
  let edge: number[] = [];
  areas.sort((a, b) => b.length - a.length).slice(0, 255).forEach((area, n) => {
    for (const i of area) { labels[i] = n + 1; edge.push(i); }
  });
  // Let each region reach a few pixels under its lines, avoiding white fringes.
  for (let step = 0; step < 4; step++) {
    const next: number[] = [];
    for (const i of edge)
      for (const n of neighbours(i)) if (n >= 0 && lines[n] && !labels[n]) { labels[n] = labels[i]; next.push(n); }
    edge = next;
  }
  return { size: SIZE, scale: 1, labels, lines, outlines: url, base: canvas(), strokes: [] };
}

export async function loadPicture(source: string): Promise<Picture> {
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
  if (!doc.querySelector('#regions')) return loadLineArt(dataUrl(doc));
  const root = doc.documentElement;
  const [x, y, w, h] = (root.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
  if (x !== 0 || y !== 0 || !w || w !== h) throw new Error('viewBox must be square and start at 0 0');
  const regions = [...doc.querySelectorAll('#regions path')];
  const outline = doc.querySelector('#outlines');
  if (!regions.length || regions.length > 255 || !outline) throw new Error('Missing #regions or #outlines');
  if (doc.querySelector('[transform]')) throw new Error('Transforms are not supported');

  const scale = SIZE / w;
  const ctx = canvas().getContext('2d', { willReadFrequently: true })!;
  const raster = (draw: () => void, write: (i: number) => void) => {
    ctx.resetTransform();
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.scale(scale, scale);
    draw();
    const data = ctx.getImageData(0, 0, SIZE, SIZE).data;
    for (let i = 0; i < SIZE * SIZE; i++) if (data[i * 4 + 3] >= 128) write(i);
  };

  // One region at a time, so anti-aliasing can never invent a false ID.
  const labels = new Uint8Array(SIZE * SIZE);
  regions.forEach((el, n) => raster(
    () => ctx.fill(new Path2D(el.getAttribute('d')!), el.getAttribute('fill-rule') === 'evenodd' ? 'evenodd' : 'nonzero'),
    i => { labels[i] = n + 1; },
  ));
  const lines = new Uint8Array(SIZE * SIZE);
  ctx.lineWidth = Number(outline.getAttribute('stroke-width') ?? 12);
  ctx.lineJoin = 'round';
  raster(() => outline.querySelectorAll('path').forEach(p => ctx.stroke(new Path2D(p.getAttribute('d')!))),
    i => { lines[i] = 1; });

  return { size: SIZE, scale, labels, lines, outlines: dataUrl(doc), base: canvas(), strokes: [] };
}

export class Engine {
  private ctx: CanvasRenderingContext2D;
  private scratch = canvas().getContext('2d')!;
  private mask = canvas().getContext('2d')!;
  private backup = canvas().getContext('2d')!;
  private masked: [Picture, number] | null = null;
  private picture!: Picture;
  private active: { id: number; stroke: Stroke } | null = null;
  color: Paint = '#e53935';
  brush = 52;
  sticker = 'star';
  private cleared: { picture: Picture; strokes: Stroke[]; base: HTMLCanvasElement } | null = null;   // for undoing "clear all"
  zoom = 1; // brush gets finer when zoomed in
  tool: Tool = 'paint';
  magic = false; // magic wand: one touch colors the whole area (saved as a stroke of size 0)
  onStroke?: () => void; // called after every finished stroke (used by the cartoon friends)
  onChange?: () => void; // called after anything that changes the painting (stroke, undo, reset): time to save

  /** True while a finger is painting. */
  get drawing() { return this.active !== null; }

  constructor(private view: HTMLCanvasElement) {
    view.width = view.height = SIZE;
    this.ctx = view.getContext('2d')!;
    view.addEventListener('pointerdown', e => this.down(e));
    view.addEventListener('pointermove', e => this.move(e));
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      view.addEventListener(type, e => { if (e.pointerId === this.active?.id) this.end(); });
  }

  show(picture: Picture) { this.end(); this.picture = picture; this.redraw(); }

  /** Finish the stroke in progress, if any. */
  stop() { this.end(); }

  /** A picture is being unloaded: drop every reference to it and free its canvas. */
  forget(picture: Picture) {
    if (this.cleared?.picture === picture) this.cleared = null;
    if (this.masked?.[0] === picture) this.masked = null;
    picture.base.width = picture.base.height = 0;
  }

  undo() {
    if (this.active) return;
    if (!this.picture.strokes.pop()) {                  // nothing left to take back: bring back a cleared picture
      const old = this.cleared;
      if (old?.picture !== this.picture) return;
      this.cleared = null;
      this.picture.strokes = old.strokes;
      this.picture.base.getContext('2d')!.drawImage(old.base, 0, 0);
      this.picture.baseDirty = true;
    }
    this.redraw();
    this.onChange?.();
  }

  reset() {
    this.end();
    const blank = !this.picture.strokes.length && this.cleared?.picture === this.picture;   // clearing twice keeps the first copy
    if (!blank) {
      const copy = canvas();
      copy.getContext('2d')!.drawImage(this.picture.base, 0, 0);
      this.cleared = { picture: this.picture, strokes: this.picture.strokes, base: copy };
    }
    this.picture.strokes = [];
    this.picture.base.getContext('2d')!.clearRect(0, 0, SIZE, SIZE);
    this.picture.baseDirty = true;
    this.redraw();
    this.onChange?.();
  }

  /** A second finger arrived: keep a real stroke, discard an accidental dot. */
  interrupt() {
    if (!this.active) return;
    if (this.active.stroke.points.length > 12) this.end();
    else {
      this.active = null;
      this.ctx.clearRect(0, 0, SIZE, SIZE);
      this.ctx.drawImage(this.backup.canvas, 0, 0);
    }
  }

  private point(e: PointerEvent): Point {
    const r = this.view.getBoundingClientRect();
    return [(e.clientX - r.left) * SIZE / r.width, (e.clientY - r.top) * SIZE / r.height];
  }

  private down(e: PointerEvent) {
    if (!this.picture || this.active || e.button !== 0) return;
    const p = this.point(e);
    const x = Math.floor(p[0]), y = Math.floor(p[1]);
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    const i = y * SIZE + x;
    const region = this.picture.labels[i];
    const stamping = this.tool === 'stamp';                 // stickers may sit on lines
    if (!stamping && (!region || this.picture.lines[i])) return; // touching a line does nothing
    this.view.setPointerCapture(e.pointerId);
    if (!stamping) this.setMask(region);
    this.backup.clearRect(0, 0, SIZE, SIZE);
    this.backup.drawImage(this.view, 0, 0);
    const stroke: Stroke = stamping
      ? { region: 0, color: this.sticker, size: STAMP / this.zoom, tool: 'stamp', points: [p] }
      : { region, color: this.color, size: this.magic ? 0 : this.brush / this.zoom, tool: this.tool, points: [p] };
    this.active = { id: e.pointerId, stroke };
    this.segment(this.ctx, stroke, p, p);
  }

  private move(e: PointerEvent) {
    if (e.pointerId !== this.active?.id) return;
    const { stroke } = this.active;
    if (!stroke.size || stroke.tool === 'stamp') return;
    const events = e.getCoalescedEvents?.() ?? [];
    for (const ev of events.length ? events : [e]) {
      const p = this.point(ev);
      this.segment(this.ctx, stroke, stroke.points[stroke.points.length - 1], p);
      stroke.points.push(p);
    }
  }

  private end() {
    if (!this.active) return;
    const { strokes, base } = this.picture;
    strokes.push(this.active.stroke);
    this.active = null;
    this.onStroke?.();
    while (strokes.length > UNDO_LIMIT) { this.cleared = null; this.replay(base.getContext('2d')!, strokes.shift()!); this.picture.baseDirty = true; }
    this.onChange?.();
  }

  private setMask(region: number) {
    if (this.masked?.[0] === this.picture && this.masked[1] === region) return;   // already built
    this.masked = [this.picture, region];
    const image = this.mask.createImageData(SIZE, SIZE);
    const { labels } = this.picture;
    for (let i = 0; i < labels.length; i++) if (labels[i] === region) image.data[i * 4 + 3] = 255;
    this.mask.putImageData(image, 0, 0);
  }

  /** The only place paint is applied: draw, cut to the region mask, then merge. */
  private segment(target: CanvasRenderingContext2D, s: Stroke, a: Point, b: Point) {
    if (s.tool === 'stamp') { drawStamp(target, s.color as string, a[0], a[1], s.size); return; }
    const pad = (s.size || SIZE * 3) / 2 + 2;   // the wand covers the whole canvas
    const x = Math.max(0, Math.floor(Math.min(a[0], b[0]) - pad));
    const y = Math.max(0, Math.floor(Math.min(a[1], b[1]) - pad));
    const w = Math.min(SIZE, Math.ceil(Math.max(a[0], b[0]) + pad)) - x;
    const h = Math.min(SIZE, Math.ceil(Math.max(a[1], b[1]) + pad)) - y;
    if (w <= 0 || h <= 0) return;
    const c = this.scratch;
    c.clearRect(x, y, w, h);
    c.save();
    c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.strokeStyle = s.color; c.lineWidth = s.size; c.lineCap = 'round';
    if (s.size) { c.beginPath(); c.moveTo(...a); c.lineTo(b[0] + 0.01, b[1]); c.stroke(); }
    else { c.fillStyle = s.color; c.fillRect(x, y, w, h); }
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(this.mask.canvas, x, y, w, h, x, y, w, h);
    c.restore();
    target.globalCompositeOperation = s.tool === 'erase' ? 'destination-out' : 'source-over';
    target.drawImage(c.canvas, x, y, w, h, x, y, w, h);
    target.globalCompositeOperation = 'source-over';
  }

  private replay(target: CanvasRenderingContext2D, s: Stroke) {
    if (s.tool !== 'stamp') this.setMask(s.region);
    s.points.forEach((p, i) => this.segment(target, s, s.points[Math.max(0, i - 1)], p));
  }

  private redraw() {
    this.ctx.clearRect(0, 0, SIZE, SIZE);
    this.ctx.drawImage(this.picture.base, 0, 0);
    this.picture.strokes.forEach(s => this.replay(this.ctx, s));
  }
}

/** Strokes <-> plain data for storage. A pattern crayon is saved as its number in `patterns`. */
export function packStrokes(strokes: Stroke[], patterns: CanvasPattern[]) {
  return strokes.map(s => ({
    r: s.region, z: s.size, t: s.tool,
    c: typeof s.color === 'string' ? s.color : patterns.indexOf(s.color),
    p: s.points.flatMap(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]),
  }));
}
export function unpackStrokes(saved: unknown[], patterns: CanvasPattern[]): Stroke[] {
  const out: Stroke[] = [];
  for (const raw of saved as { r: number; z: number; t: Tool; c: string | number; p: number[] }[]) {
    const color = typeof raw?.c === 'string' ? raw.c : patterns[raw?.c];
    if (!color || !Array.isArray(raw.p) || raw.p.length < 2) continue;
    const points: Point[] = [];
    for (let i = 0; i + 1 < raw.p.length; i += 2) points.push([raw.p[i], raw.p[i + 1]]);
    out.push({ region: raw.r, color, size: raw.z, tool: raw.t === 'erase' || raw.t === 'stamp' ? raw.t : 'paint', points });
  }
  return out;
}
