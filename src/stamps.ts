/** Stickers the child can stamp on a picture. Drawn from paths (100×100), so canvas and button look the same. */
type Layer = [path: string, fill: string];
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const eyes = (x: number, y: number): Layer => [circle(x - 10, y, 4.5) + circle(x + 10, y, 4.5), '#17324d'];
export const stamps: { id: string; name: string; layers: Layer[] }[] = [
  { id: 'star', name: 'ستاره', layers: [['M50 6L62 36L95 38L69 59L78 91L50 73L22 91L31 59L5 38L38 36Z', '#ffd93b'], eyes(50, 52)] },
  { id: 'heart', name: 'قلب', layers: [['M50 90C14 66 4 48 8 30C14 8 40 8 50 28C60 8 86 8 92 30C96 48 86 66 50 90Z', '#ff5a76'], eyes(50, 42)] },
  { id: 'flower', name: 'گل', layers: [[[0, 1, 2, 3, 4, 5].map(i => circle(50 + 27 * Math.cos(i * 1.047), 50 + 27 * Math.sin(i * 1.047), 18)).join(''), '#a66bff'], [circle(50, 50, 21), '#ffe14d'], eyes(50, 48)] },
  { id: 'fish', name: 'ماهی', layers: [['M68 50L95 26L92 74Z', '#ff9a3d'], ['M6 50C24 14 62 18 76 50C62 82 24 86 6 50Z', '#38b6ff'], [circle(28, 44, 5), '#17324d']] },
  { id: 'cat', name: 'گربه', layers: [['M14 50L16 8L40 24Q50 21 60 24L84 8L86 50Q90 92 50 92Q10 92 14 50Z', '#ff9a3d'], eyes(50, 52), ['M43 66h14l-7 8Z', '#c2334d']] },
  { id: 'butterfly', name: 'پروانه', layers: [['M50 45C30 2 0 14 10 44C2 62 18 96 50 58C82 96 98 62 90 44C100 14 70 2 50 45Z', '#ff5fa2'], ['M46 30h8v50a4 4 0 0 1-8 0Z', '#17324d'], [circle(28, 38, 8) + circle(72, 38, 8), '#ffd93b']] },
];
export function drawStamp(c: CanvasRenderingContext2D, id: string, x: number, y: number, size: number) {
  const stamp = stamps.find(s => s.id === id);
  if (!stamp) return;
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 100, size / 100);
  c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = '#17324d';
  for (const [d, fill] of stamp.layers) {
    const path = new Path2D(d);
    c.stroke(path);            // under the fill: only the outer half shows
    c.fillStyle = fill;
    c.fill(path);
  }
  c.restore();
}
export const stampSvg = (id: string) => `<svg class="ic" viewBox="-4 -4 108 108" aria-hidden="true">${stamps.find(s => s.id === id)!.layers
  .map(([d, fill]) => `<path d="${d}" fill="#17324d" stroke="#17324d" stroke-width="6" stroke-linejoin="round"/><path d="${d}" fill="${fill}"/>`).join('')}</svg>`;
