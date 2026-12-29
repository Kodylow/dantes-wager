import { describe, expect, it } from 'vitest';
import { BoxGeometry, SphereGeometry, type BufferGeometry } from 'three/webgpu';
import { bakeWear } from './wear.ts';
const mean = (g: BufferGeometry, k: 'getX' | 'getY', on: (x: number, y: number, z: number) => boolean) => { const p = g.getAttribute('position'), w = g.getAttribute('wear'); let s = 0, n = 0; for (let i = 0; i < p.count; i++) if (on(p.getX(i), p.getY(i), p.getZ(i))) { s += w[k](i); n++; } return s / n; };
describe('wear on a shape', () => {
  it('finds the edges of a block and leaves its faces alone', () => { const g = bakeWear(new BoxGeometry(1, 1, 1, 8, 8, 8)), rim = (x: number, y: number, z: number) => [x, y, z].filter(v => Math.abs(v) > 0.49).length > 1; expect(mean(g, 'getX', rim)).toBeGreaterThan(0.6); expect(mean(g, 'getX', (x, y, z) => !rim(x, y, z))).toBeLessThan(0.02); expect(mean(g, 'getY', () => true)).toBeLessThan(0.02); });
  it('finds a hollow from within', () => { const g = new SphereGeometry(0.2, 16, 12); g.scale(-1, 1, 1); g.computeVertexNormals(); const n = g.getAttribute('normal'), p = g.getAttribute('position'); for (let i = 0; i < n.count; i++) n.setXYZ(i, -p.getX(i) * 5, -p.getY(i) * 5, -p.getZ(i) * 5); expect(mean(bakeWear(g, 0.1), 'getY', () => true)).toBeGreaterThan(0.6); });
  it('keeps the open air that was baked before', () => { const g = bakeWear(new BoxGeometry(1, 1, 1, 2, 2, 2)); g.getAttribute('wear').setZ(0, 0.4); expect(bakeWear(g).getAttribute('wear').getZ(0)).toBeCloseTo(0.4, 1); });
});
