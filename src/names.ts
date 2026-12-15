/**
 * A child cannot read: every button says its name the first time it is touched (once per visit).
 * Also speaks the praise after "done". Voice: Gemini TTS (scripts/make-voices.py), files in src/audio/names/.
 */
const files = import.meta.glob('./audio/names/*.mp3', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
export const nameUrls = Object.values(files);

export function setupNames(volume: () => number, duck: (on: boolean) => void) {
  const player = new Audio();
  const said = new Set<string>();
  player.onended = player.onpause = () => duck(false);
  function say(name: string) {
    const url = files[`./audio/names/${name}.mp3`];
    if (!url || volume() <= 0) return;
    player.src = url;
    player.volume = volume() / 100;
    duck(true);
    player.play().catch(() => duck(false));
  }
  window.addEventListener('click', e => {
    const name = (e.target as Element).closest<HTMLElement>('[data-say]')?.dataset.say;
    if (name && !said.has(name)) { said.add(name); say(name); }
  }, true);
  return say;
}
