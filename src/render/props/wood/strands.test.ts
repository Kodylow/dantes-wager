import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { sow } from './strands.ts';

it('sows strands that stay on her head and breast, thin and whole', () => {
  const b = readFileSync('public/assets/body/beatrice-hair.bin'), g = sow(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, y => y > 1.5 ? 1 : 0, 3, 1), p = g.getAttribute('position'), n = p.count;
  let low = 9, high = -9, wide = 0; for (let i = 0; i < n; i++) { const y = p.getY(i); low = Math.min(low, y); high = Math.max(high, y); wide = Math.max(wide, Math.hypot(p.getX(i), p.getZ(i))); }
  expect(low).toBeGreaterThan(0.95); expect(high).toBeLessThan(1.82); expect(wide).toBeLessThan(0.32); expect(Math.max(...[...g.index!.array.slice(-6)])).toBe(n - 1); expect(g.index!.count / 3).toBeLessThan(1.3e6);
});
