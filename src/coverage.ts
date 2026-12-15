/**
 * Is a picture colored enough for the wall, or nearly finished? Counted by areas, not pixels, so one big sky does not decide:
 * region 1 (the background) and tiny details are ignored, an area counts when half of it is colored,
 * and a share of the areas must count.
 */
const STEP = 4;              // every 4th pixel in both directions is enough
const TINY = 0.003;          // share of the canvas below which an area (an eye, a button) does not matter
const AREA_DONE = 0.5;       // share of one area that must be colored
export const ENOUGH = 0.5;   // share of the areas that must be done before asking about the wall
export const NEARLY = 0.7;   // …and before the picture is hung without asking

/** How many areas matter, and which of them are still waiting for color. */
export function coverage(labels: Uint8Array, lines: Uint8Array, rgba: Uint8ClampedArray, size: number) {
  const total = new Array<number>(256).fill(0), inked = new Array<number>(256).fill(0);
  let samples = 0;
  for (let y = 0; y < size; y += STEP)
    for (let x = 0; x < size; x += STEP) {
      const i = y * size + x, region = labels[i];
      samples++;
      if (region < 2 || lines[i]) continue;
      total[region]++;
      if (rgba[i * 4 + 3] > 0) inked[region]++;
    }
  let areas = 0;
  const left: number[] = [];
  for (let r = 2; r < 256; r++) {
    if (total[r] < samples * TINY) continue;
    areas++;
    if (inked[r] < total[r] * AREA_DONE) left.push(r);
  }
  return { areas, left };
}

type Coverage = ReturnType<typeof coverage>;
/** So far along that it goes on the wall by itself. */
export const nearlyFinished = ({ areas, left }: Coverage) => areas > 0 && areas - left.length >= areas * NEARLY;
/** Good enough to ask about the wall. */
export const worthHanging = ({ areas, left }: Coverage) => areas > 0 && areas - left.length >= areas * ENOUGH;
/** Only one or two areas are still white (and more than that is already colored): worth pointing at. */
export const lastAreas = ({ areas, left }: Coverage) => left.length > 0 && left.length <= 2 && areas - left.length > left.length ? left : [];
