/** Pictures the child has hung on the wall (they get the golden frame), and the hanging animation. */
const KEY = 'shahan-done';
const read = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };
export const isDone = (path: string) => read().includes(path);
export function markDone(path: string, done: boolean) {
  const list = read().filter(p => p !== path);
  if (done) list.push(path);
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* private mode */ }
}

const COLORS = ['#ff5a76', '#ff9a3d', '#ffd93b', '#5ccf63', '#38b6ff', '#a66bff'];

/** The picture drops onto the wall, gets pinned and swings; stars burst around it. */
export function hang(item: HTMLElement, praise: () => void) {
  item.scrollIntoView({ block: 'center' });
  item.classList.add('hanging');
  const stars = document.createElement('span');
  stars.className = 'burst';
  stars.setAttribute('aria-hidden', 'true');
  stars.innerHTML = Array.from({ length: 14 }, (_, i) => `<i style="--a:${i * 360 / 14}deg;color:${COLORS[i % 6]}">★</i>`).join('');
  item.append(stars);
  setTimeout(praise, 900);                                       // when it has landed
  setTimeout(() => { item.classList.remove('hanging'); stars.remove(); }, 2600);
}
