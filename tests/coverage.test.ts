import { describe, expect, it } from 'vitest';
import { coverage, lastAreas, nearlyFinished, worthHanging } from '../src/coverage';

const size = 40;
// Four equal horizontal bands: background (1) and three areas (2, 3, 4).
const labels = new Uint8Array(size * size).map((_, i) => 1 + Math.floor(i / (size * 10)));
const lines = new Uint8Array(size * size);
const colored = (...regions: number[]) =>
  new Uint8ClampedArray(size * size * 4).map((_, i) => i % 4 === 3 && regions.includes(labels[i >> 2]) ? 255 : 0);

describe('coverage', () => {
  it('needs half of the areas; the background does not count', () => {
    expect(worthHanging(coverage(labels, lines, colored(), size))).toBe(false);
    expect(worthHanging(coverage(labels, lines, colored(1), size))).toBe(false);
    expect(worthHanging(coverage(labels, lines, colored(2), size))).toBe(false);
    expect(worthHanging(coverage(labels, lines, colored(2, 3), size))).toBe(true);
    expect(worthHanging(coverage(labels, lines, colored(2, 3, 4), size))).toBe(true);
  });
  it('hangs without asking only when nearly finished', () => {
    expect(nearlyFinished(coverage(labels, lines, colored(2, 3), size))).toBe(false);
    expect(nearlyFinished(coverage(labels, lines, colored(2, 3, 4), size))).toBe(true);
  });
  it('points at the last one or two areas', () => {
    expect(lastAreas(coverage(labels, lines, colored(2, 3), size))).toEqual([4]);
    expect(lastAreas(coverage(labels, lines, colored(2), size))).toEqual([]);
    expect(lastAreas(coverage(labels, lines, colored(2, 3, 4), size))).toEqual([]);
  });
});
