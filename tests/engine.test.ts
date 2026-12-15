import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Engine, packStrokes, unpackStrokes, type Picture, type Stroke } from '../src/engine';

// Node has no canvas: every drawing call does nothing.
const context = () => new Proxy({} as Record<string, unknown>, {
  get: (t, k: string) => k in t ? t[k] : k === 'createImageData' ? () => ({ data: [] }) : () => {},
  set: (t, k: string, v) => { t[k] = v; return true; },
});
const canvas = () => { const c = context(); return { width: 0, height: 0, getContext: () => c, addEventListener() {} }; };
beforeAll(() => { vi.stubGlobal('document', { createElement: canvas }); });

const stroke = (n: number): Stroke => ({ region: 1, color: '#000', size: 10, tool: 'paint', points: [[n, n]] });
const picture = (strokes: Stroke[]) => ({ labels: new Uint8Array(1), base: canvas(), strokes }) as unknown as Picture;

describe('saved strokes', () => {
  it('come back the same after packing', () => {
    const list = [stroke(1), { ...stroke(2), tool: 'erase' as const }];
    expect(unpackStrokes(packStrokes(list, []), [])).toEqual(list);
  });
  it('skip damaged records', () => {
    expect(unpackStrokes([null, { c: '#000', p: [1] }], [])).toEqual([]);
  });
});

describe('undo', () => {
  it('removes the last stroke and brings back a cleared picture', () => {
    const engine = new Engine(canvas() as unknown as HTMLCanvasElement);
    const p = picture([stroke(1), stroke(2)]);
    engine.show(p);
    engine.undo();
    expect(p.strokes).toHaveLength(1);
    engine.reset();
    expect(p.strokes).toHaveLength(0);
    engine.undo();
    expect(p.strokes).toHaveLength(1);
  });
});
