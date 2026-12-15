/** When only a little is left, the white areas glow softly after a quiet moment. Touching the picture stops it. */
const QUIET = 4000;   // ms without painting
const SIZE = 768;     // the glow needs no detail; a smaller canvas saves memory

export interface Glow { labels: Uint8Array; size: number; regions: number[] }

export function setupAreaHint(stage: HTMLElement, lines: Element, paint: Element, find: () => Glow | null) {
  const el = document.createElement('canvas');
  el.id = 'glow';
  el.hidden = true;
  el.width = el.height = SIZE;
  stage.insertBefore(el, lines);           // under the black outlines
  let timer = 0;

  function stop() { clearTimeout(timer); el.hidden = true; }
  function show() {
    const glow = find();
    if (!glow?.regions.length || document.hidden) return;
    const g = el.getContext('2d')!, image = g.createImageData(SIZE, SIZE);
    const step = glow.size / SIZE;
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++)
        if (glow.regions.includes(glow.labels[y * step * glow.size + x * step])) image.data.set([255, 200, 0, 255], (y * SIZE + x) * 4);
    g.putImageData(image, 0, 0);
    el.hidden = false;                     // the CSS animation runs three times, then stays invisible
  }
  paint.addEventListener('pointerdown', stop);

  return {
    stop,
    /** Something changed (a stroke, another picture): look again after a quiet moment. */
    later() { stop(); timer = window.setTimeout(show, QUIET); },
  };
}
