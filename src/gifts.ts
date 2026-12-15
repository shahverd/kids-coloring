/** Presents for progress: the 1st, 3rd, 5th and 7th picture on the wall each win a new prize. */
const KEY = 'shahan-gifts';
const O = 'stroke="#17324d" stroke-width="4" stroke-linejoin="round"';
const prize = (body: string) => `<svg viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;

export const gifts = [
  { at: 1, id: 'medal', name: 'مدال', svg: prize(`<path d="M24 6 L44 46 H58 L40 6Z" fill="#38b6ff" ${O}/><path d="M76 6 L56 46 H42 L60 6Z" fill="#ff5a76" ${O}/><circle cx="50" cy="66" r="28" fill="#ffd93b" ${O}/><path d="M50 50 L55 61 L67 62 L58 70 L61 82 L50 75 L39 82 L42 70 L33 62 L45 61Z" fill="#fff" ${O}/>`) },
  { at: 3, id: 'diamond', name: 'الماس', svg: prize(`<path d="M24 20 H76 L94 42 L50 90 L6 42Z" fill="#6fe3f2" ${O}/><path d="M6 42 H94 M24 20 L36 42 L50 90 L64 42 L76 20 M36 42 L50 20 L64 42" fill="none" ${O}/>`) },
  { at: 5, id: 'cup', name: 'کاپ قهرمانی', svg: prize(`<path d="M28 22 H10 Q10 50 34 52 M72 22 H90 Q90 50 66 52" fill="none" stroke="#17324d" stroke-width="7"/><path d="M26 10 H74 V34 Q74 62 50 64 Q26 62 26 34Z" fill="#ffd93b" ${O}/><path d="M44 62 H56 V76 H44Z" fill="#ff9a3d" ${O}/><path d="M30 76 H70 V92 H30Z" fill="#a66bff" ${O}/>`) },
  { at: 7, id: 'crown', name: 'تاج', svg: prize(`<path d="M14 82 L8 28 L32 50 L50 14 L68 50 L92 28 L86 82Z" fill="#ffd93b" ${O}/><circle cx="50" cy="64" r="9" fill="#ff5a76" ${O}/>`) },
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
