import { describe, expect, it } from 'vitest';
import { thin } from './corpses.ts';

describe('a thinned body', () => {
  // A flat sheet of 40 by 40 squares, 5 mm each.
  const n = 41, grain: number[] = [], uv: number[] = [], index: number[] = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { grain.push(x * 0.005, y * 0.005, 0); uv.push(x / 40, y / 40); if (x < 40 && y < 40) { const a = y * n + x; index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } }
  const t = thin(grain, uv, index, 0.02);
  it('is far lighter and leaves no hole', () => { expect(t.index.length).toBeLessThan(index.length / 4); const area = (q: ArrayLike<number>, at: (i: number) => number) => { let s = 0; for (let i = 0; i < q.length; i += 3) { const [a, b, c] = [at(q[i]), at(q[i + 1]), at(q[i + 2])].map(j => j * 3); s += ((grain[b] - grain[a]) * (grain[c + 1] - grain[a + 1]) - (grain[c] - grain[a]) * (grain[b + 1] - grain[a + 1])) / 2; } return s; }; expect(area(t.index, i => t.place[i])).toBeCloseTo(0.04, 2); });
  it('draws only triangles whose corners are apart', () => { for (let i = 0; i < t.index.length; i += 3) expect(new Set([t.place[t.index[i]], t.place[t.index[i + 1]], t.place[t.index[i + 2]]]).size).toBe(3); });
});
