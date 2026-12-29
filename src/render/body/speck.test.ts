import { expect, test } from 'vitest';
import { speckled } from './speck.ts';

test('the baked noise is as strong as the kind it stands in for, and meets itself at the edges', () => {
  const v = speckled(), N = Math.round(Math.cbrt(v.length)); expect(N ** 3).toBe(v.length); let sum = 0, sq = 0; for (const x of v) { sum += x; sq += x * x; } const mean = sum / v.length, dev = Math.sqrt(sq / v.length - mean * mean); expect(Math.abs(mean)).toBeLessThan(0.02); expect(dev).toBeGreaterThan(0.2); expect(dev).toBeLessThan(0.36);
  let seam = 0, inside = 0; for (let y = 0; y < N; y++) for (let z = 0; z < N; z++) { const r = (z * N + y) * N; seam += Math.abs(v[r]! - v[r + N - 1]!); inside += Math.abs(v[r + 4]! - v[r + 3]!); } expect(seam / inside).toBeLessThan(1.25);
});
