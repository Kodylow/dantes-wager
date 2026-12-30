import { Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { sizeOf, skinAt } from './gash.ts';

/** A barrel 0.15 m through, and an arm that hangs before it. */
const P: [number, number, number][] = []; for (let y = 0.9; y < 1.5; y += 0.02) for (let a = 0; a < 6.28; a += 0.1) P.push([Math.cos(a) * 0.15, y, Math.sin(a) * 0.15]); for (let y = 1; y < 1.4; y += 0.02) P.push([0.02, y, -0.3]);
const G = { count: P.length, getX: (i: number) => P[i]![0], getY: (i: number) => P[i]![1], getZ: (i: number) => P[i]![2] }, arm = (_: number, __: number, z: number) => z < -0.2;
describe('a cut that stands open', () => {
  it('lies on the skin of the trunk, on the side the blow came from, and not on an arm before it', () => { expect(skinAt(G, new Vector3(0, 1.2, 0), new Vector3(0, 0, -1), arm)).toBeCloseTo(0.15, 2); expect(skinAt(G, new Vector3(0, 1.2, 0), new Vector3(0, 0, 1), arm)).toBeCloseTo(0.15, 2); expect(skinAt(G, new Vector3(0, 1.2, 0), new Vector3(0, 0, -1), () => false)).toBeCloseTo(0.3, 2); });
  it('is nowhere when the line misses him', () => { expect(skinAt(G, new Vector3(0, 3, 0), new Vector3(0, 0, -1), arm)).toBeNull(); });
  it('is long and gaping after a cut, small and deep after a thrust, and wider the heavier the blow', () => { const c = sizeOf(0.3, false), h = sizeOf(1, false), t = sizeOf(0.3, true); expect(h.long).toBeGreaterThan(c.long); expect(h.wide).toBeGreaterThan(c.wide); expect(t.long).toBeLessThan(c.long / 2); expect(t.deep).toBeGreaterThan(c.deep); });
});
