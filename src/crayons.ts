export const solids: [string, string][] = [
  ['#e53935','قرمز'],['#ff7043','مرجانی'],['#fb8c00','نارنجی'],['#fdd835','زرد'],['#c0ca33','مغزپسته‌ای'],['#43a047','سبز'],
  ['#1b6e3c','سبز تیره'],['#26a69a','فیروزه‌ای'],['#4fc3f7','آبی آسمانی'],['#1e4fd0','آبی'],['#283593','سرمه‌ای'],['#8e24aa','بنفش'],
  ['#b39ddb','یاسی'],['#f06292','صورتی'],['#ffcc9c','رنگ پوست'],['#8d5a3b','قهوه‌ای'],['#9e9e9e','خاکستری'],['#333333','مشکی'],
];

type Draw = (c: CanvasRenderingContext2D) => void;
const symbol = (char: string): Draw => c => {
  c.font = '44px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(char, 24, 24); c.fillText(char, 72, 72);
};
const patterns: [string, string, Draw][] = [
  ['خال‌خالی', '#e53935', c => { for (const p of [24, 72]) { c.beginPath(); c.arc(p, p, 15, 0, 7); c.fill(); } }],
  ['راه‌راه', '#1e4fd0', c => { for (let x = 0; x < 96; x += 32) c.fillRect(x, 0, 16, 96); }],
  ['ستاره', '#8e24aa', symbol('★')],
  ['قلب', '#ec407a', symbol('♥')],
  ['شطرنجی', '#2e7d32', c => { c.fillRect(0, 0, 48, 48); c.fillRect(48, 48, 48, 48); }],
  ['رنگین‌کمان', '#e53935', c => ['#e53935','#fb8c00','#fdd835','#43a047','#1e88e5','#8e24aa'].forEach((h, i) => { c.fillStyle = h; c.fillRect(0, i * 16, 96, 16); })],
];

export function makePatterns() {
  return patterns.map(([name, base, draw]) => {
    const t = document.createElement('canvas');
    t.width = t.height = 96;
    const c = t.getContext('2d')!;
    c.fillStyle = base; c.fillRect(0, 0, 96, 96);
    c.fillStyle = '#ffeb8a'; draw(c);
    return { name, paint: c.createPattern(t, 'repeat')!, css: `url(${t.toDataURL()}) center / 24px` };
  });
}

/** Shiny crayons. Listed after the patterns, so saved paintings keep their pattern numbers. */
const metals: [string, string, string, string][] = [
  ['طلایی', '#a86f00', '#ffc61a', '#fff6b0'], ['نقره‌ای', '#6f7d8c', '#b9c6d3', '#ffffff'], ['مسی', '#8a3d17', '#d9773d', '#ffd2ac'],
  ['قرمز براق', '#8f0018', '#f0213f', '#ffb3c0'], ['صورتی براق', '#a80d6b', '#ff4fb3', '#ffd0ec'], ['بنفش براق', '#4b148c', '#9b4dff', '#e0c7ff'],
  ['آبی براق', '#063a8f', '#1f8bff', '#bfe4ff'], ['فیروزه‌ای براق', '#00696e', '#12cfc4', '#c6fff6'], ['سبز براق', '#0b6b2a', '#24c95a', '#cdffd5'], ['نارنجی براق', '#a63d00', '#ff8a14', '#ffe0ac'],
];
export function makeMetals() {
  return metals.map(([name, dark, mid, light]) => {
    const t = document.createElement('canvas');
    t.width = t.height = 96;
    const c = t.getContext('2d')!;
    const g = c.createLinearGradient(0, 0, 96, 96);   // repeats seamlessly in both directions
    [dark, mid, light, mid, dark, mid, light, mid, dark].forEach((color, i) => g.addColorStop(i / 8, color));
    c.fillStyle = g; c.fillRect(0, 0, 96, 96);
    c.fillStyle = '#fff';
    for (const [x, y, r] of [[18, 40, 7], [66, 16, 4], [74, 70, 6], [36, 82, 3], [48, 50, 2]]) {   // sparkles
      c.beginPath();
      c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
      c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
    }
    return { name, paint: c.createPattern(t, 'repeat')!, css: `url(${t.toDataURL()}) center / 48px` };
  });
}
