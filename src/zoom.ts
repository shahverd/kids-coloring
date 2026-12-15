/** Two-finger zoom and pan. Only CSS-transforms the stage, so the layers stay aligned. */
export function setupZoom(box: HTMLElement, stage: HTMLElement, onStart: () => void, onZoom: (z: number) => void) {
  const fingers = new Map<number, [number, number]>();
  let z = 1, x = 0, y = 0, pinching = false;
  let frame = 0;
  let start = { d: 1, z: 1, cx: 0, cy: 0 };

  function apply(nz: number, nx: number, ny: number) {
    z = Math.min(4, Math.max(1, nz));
    const min = box.clientWidth * (1 - z);
    x = Math.min(0, Math.max(min, nx));
    y = Math.min(0, Math.max(min, ny));
    frame ||= requestAnimationFrame(() => {   // at most one update per screen frame
      frame = 0;
      stage.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
      onZoom(z);
    });
  }
  function pair() {
    const [a, b] = [...fingers.values()], r = box.getBoundingClientRect();
    return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2 - r.left, y: (a[1] + b[1]) / 2 - r.top };
  }

  box.addEventListener('pointerdown', e => {
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2) {
      onStart();
      pinching = true;
      const p = pair();
      start = { d: p.d, z, cx: (p.x - x) / z, cy: (p.y - y) / z };
    }
    if (pinching) e.stopPropagation();
  }, true);
  box.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (!pinching) return;
    e.stopPropagation(); // no painting until every finger is lifted
    if (fingers.size < 2) return;
    const p = pair(), nz = Math.min(4, Math.max(1, start.z * p.d / start.d));
    apply(nz, p.x - start.cx * nz, p.y - start.cy * nz);
  }, true);
  for (const type of ['pointerup', 'pointercancel'] as const)
    window.addEventListener(type, e => { fingers.delete(e.pointerId); if (!fingers.size) pinching = false; });
  // Desktop: mouse wheel.
  box.addEventListener('wheel', e => {
    e.preventDefault();
    const r = box.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const nz = Math.min(4, Math.max(1, z * (e.deltaY < 0 ? 1.15 : 0.87)));
    apply(nz, px - (px - x) / z * nz, py - (py - y) / z * nz);
  }, { passive: false });

  // Rotating the phone changes the box: keep the same part of the picture in view.
  let width = box.clientWidth;
  new ResizeObserver(() => {
    const now = box.clientWidth;
    if (now && width && now !== width && z > 1) apply(z, x * now / width, y * now / width);
    width = now || width;
  }).observe(box);

  return () => apply(1, 0, 0);
}
