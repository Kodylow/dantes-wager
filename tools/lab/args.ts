/** Command-line helpers shared by the lab's tools. */
import { LEVELS } from '../../src/levels/index.ts';
const a = process.argv.slice(2);
export const has = (k: string) => a.includes('--' + k);
export const flag = (k: string, d: string) => { const i = a.indexOf('--' + k); if (i < 0) return d; const x = a[i + 1]; if (x === undefined || x.startsWith('--')) { console.error(`--${k} needs a value`); process.exit(1); } return x; };
export const whole = (k: string, d: number) => { const n = Number(flag(k, String(d))); if (!Number.isInteger(n) || n < 1) { console.error(`--${k} needs a whole number above 0`); process.exit(1); } return n; };
export function levelsFrom(x = 'all'): string[] {
  if (x.startsWith('--')) { console.error('name a level first, or all'); process.exit(1); }
  const ids = x === 'all' ? Object.keys(LEVELS) : x.split(','); for (const i of ids) if (!Object.hasOwn(LEVELS, i)) { console.error(`unknown level ${i}; choose from ${Object.keys(LEVELS).join(', ')}`); process.exit(1); }
  return ids;
}
