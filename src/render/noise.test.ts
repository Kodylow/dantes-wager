import { describe, expect, it } from 'vitest';
import { bake, curved, hash } from './noise.ts';
/** The value the shader comes to at x along a line of the volume: the straight reading, rounded by the bend. */
const W = 6, F = 4, n = W * F, [v, bx, by, bz] = curved(W, F) as [Float32Array, Float32Array, Float32Array, Float32Array];
const read = (p: [number, number, number]) => {
  const q = p.map(x => x * F - 0.5), i = q.map(Math.floor), t = q.map((x, k) => x - i[k]!), m = (x: number) => ((x % n) + n) % n; let s = 0; const b = [0, 0, 0];
  for (let c = 0; c < 8; c++) { const o = [c & 1, c >> 1 & 1, c >> 2], w = o.reduce((a, d, k) => a * (d ? t[k]! : 1 - t[k]!), 1), at = (m(i[2]! + o[2]!) * n + m(i[1]! + o[1]!)) * n + m(i[0]! + o[0]!); s += w * v[at]!; [bx, by, bz].forEach((a, k) => { b[k]! += w * a[at]!; }); }
  return { flat: s, round: s - 0.5 * b.reduce((a, x, k) => a + x * t[k]! * (1 - t[k]!), 0) };
};
describe('the shared noise', () => {
  // These were checked on the graphics side against mx_noise_float itself: the two agree to 4% of the signal.
  it("uses three's hash", () => { expect([hash(0, 0, 0), hash(1, 2, 3), hash(-1, 0, 5)].map(h => h & 15)).toMatchInlineSnapshot(`
    [
      11,
      10,
      0,
    ]
  `); });
  it('stands about nought and keeps to its range', () => { let sum = 0, most = 0; for (const x of v) { sum += x; most = Math.max(most, Math.abs(x)); } expect(Math.abs(sum / v.length)).toBeLessThan(0.05); expect(most).toBeGreaterThan(0.5); expect(most).toBeLessThan(1.1); });
  it('repeats without a seam', () => { const d = (a: number, b: number) => Math.abs(v[a]! - v[b]!); let seam = 0, inside = 0; for (let j = 0; j < n * n; j++) { seam = Math.max(seam, d(j * n + n - 1, j * n)); inside = Math.max(inside, d(j * n + 7, j * n + 8)); } expect(seam).toBeLessThan(inside * 1.5); });
  it('has no edge in its slope at a reading, where a straight line has one: relief would show it as blocks', () => {
    const e = 1e-3, edge = (k: 'flat' | 'round') => { let sum = 0, c = 0; for (let i = 0; i < n; i++) for (let j = 0; j < 9; j++) { const x = (i + 0.5) / F, y = j * 0.61 + 0.13, z = j * 0.37 + 0.29, f = (a: number) => read([a, y, z])[k]; sum += Math.abs((f(x + e) - f(x)) / e - (f(x) - f(x - e)) / e); c++; } return sum / c; };
    expect(edge('flat')).toBeGreaterThan(0.2); expect(edge('round')).toBeLessThan(edge('flat') * 0.1);
  });
  it('reads between its values as the finer noise runs', () => { const fine = bake(W, 20), N = W * 20; let flat = 0, round = 0; for (let k = 0; k < 400; k++) { const c = [k * 7 % N, k * 13 % N, k * 29 % N], r = read(c.map(x => (x + 0.5) / 20) as [number, number, number]), t = fine[(c[2]! * N + c[1]!) * N + c[0]!]!; flat += Math.abs(r.flat - t); round += Math.abs(r.round - t); } expect(round / 400).toBeLessThan(0.02); expect(round).toBeLessThan(flat * 0.6); });
});
