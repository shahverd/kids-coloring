/** Presents for progress: the 1st, 3rd, 5th and 7th picture on the wall each win a new prize. */
import { icon } from './icons';
const KEY = 'shahan-gifts';

export const gifts = [
  { at: 1, id: 'medal', name: 'مدال', svg: icon('medal') },
  { at: 3, id: 'diamond', name: 'الماس', svg: icon('gem') },
  { at: 5, id: 'cup', name: 'کاپ قهرمانی', svg: icon('cup') },
  { at: 7, id: 'crown', name: 'تاج', svg: icon('crown') },
];

interface State { hung: string[]; opened: number }
function read(): State {
  const state: State = { hung: [], opened: 0 };
  try {
    Object.assign(state, JSON.parse(localStorage.getItem(KEY) ?? '{}'));
    const done: string[] = JSON.parse(localStorage.getItem('shahan-done') ?? '[]');   // pictures hung before presents existed count too
    state.hung = [...new Set([...state.hung, ...done])];
  } catch { /* private mode */ }
  return state;
}
const write = (state: State) => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ } };

/** A picture went on the wall. Each picture counts once, however often it is hung again. */
export function countHung(path: string) {
  const state = read();
  if (!state.hung.includes(path)) state.hung.push(path);
  write(state);
}

/** The next present that is earned but not yet opened; marks it as opened. */
export function openGift() {
  const state = read(), gift = gifts[state.opened];
  if (!gift || state.hung.length < gift.at) return null;
  state.opened++;
  write(state);
  return gift;
}

/** The prizes won so far, the newest last. */
export const won = () => gifts.slice(0, read().opened);
