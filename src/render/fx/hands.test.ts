import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../levels/index.ts';
import { Sim } from '../../sim/sim.ts';
import { prints } from './hands.ts';

describe('the hands on a wall that can be climbed', () => {
  for (const level of Object.values(LEVELS)) it(`${level.id}: every climb of the way is signed, and nothing that cannot be climbed`, () => {
    const sim = new Sim(level), { at, of, runs } = prints(sim), rides = new Set(sim.movers.map(m => m.solid)), bare: string[] = [];
    expect(at.length / 4).toBeLessThanOrEqual(14000); expect(of.every(s => s.climb)).toBe(true); expect(runs.at(-1)?.[1] ?? 0).toBe(at.length / 4);
    level.route.forEach((r, i) => {
      if (r.mode !== 'climb') return; const from = level.route[i - 1]?.p ?? level.spawn, foot = Math.min(from.y, r.p.y), near = (x: number, z: number) => Math.min(Math.hypot(x - r.p.x, z - r.p.z), Math.hypot(x - from.x, z - from.z));
      let n = 0; for (let k = 0; k < at.length; k += 4) if (at[k + 1] > foot - 1 && at[k + 1] < r.p.y + 1 && near(at[k], at[k + 2]) < 9) n++;
      // Where only boats, or steps low enough to spring up, lead on there is no wall to sign.
      if (n < 3 && level.solids.some(s => s.climb && !rides.has(s.id) && s.c.y + s.h.y > r.p.y - 2 && s.c.y - s.h.y < r.p.y && near(s.c.x, s.c.z) < 3 + Math.max(s.h.x, s.h.z))) bare.push(`${i} at ${[r.p.x, r.p.y, r.p.z].map(v => v.toFixed(1))}: ${n}`);
    });
    expect(bare).toEqual([]);
  });
});
