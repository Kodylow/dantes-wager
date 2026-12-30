import { existsSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { LONG, secs, shares } from './share.ts';
const all = ['src', 'tests'].flatMap(d => readdirSync(d, { recursive: true }).map(f => `${d}/${String(f).replaceAll('\\', '/')}`)).filter(f => f.endsWith('.test.ts'));
it('every test file is run by exactly one machine, and none has much more to do than another', () => {
  for (const n of [2, 3, 4]) { const s = shares(all, n); expect(s.flat().sort()).toEqual([...all].sort()); const t = s.map(fs => fs.reduce((a, f) => a + secs(f), 0)); expect(Math.max(...t) - Math.min(...t)).toBeLessThan(60); }
});
it('the long files it knows are there', () => { for (const f of Object.keys(LONG)) expect(existsSync(f), f).toBe(true); });
