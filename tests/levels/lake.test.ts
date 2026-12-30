import { describe, expect, it } from 'vitest';
import cocytus from '../../src/levels/cocytus.ts';
import lake from '../../src/levels/lake.ts';
import { FIRM, SHOAL } from '../../src/levels/cocytus/yard.ts';
import { polar } from '../../src/levels/cocytus/plan.ts';
import { NO_INPUT } from '../../src/sim/types.ts';
import { ICE } from '../../src/sim/ice.ts';
import { Sim } from '../../src/sim/sim.ts';

describe('the yard of Caina', () => {
  const s = new Sim(cocytus, 1), I = s.ice!, y = I.spec.y;
  it('has every mouth in the water where the ice can open, and every one of them comes out on the floor', () => {
    for (const m of SHOAL.mouths) { if (m.from.y < y) { const k = I.at(m.from.x, m.from.z); expect(k, JSON.stringify(m.from)).toBeGreaterThanOrEqual(0); expect(I.firm[k], JSON.stringify(m.from)).toBe(0); } expect(s.world.ground(m.to.x, m.to.z, y + 0.3, 0.05)?.y).toBeCloseTo(y, 1); expect(s.clear({ x: m.to.x, y, z: m.to.z }), JSON.stringify(m.to)).toBe(true); }
  });
  it('cannot shut him in: the ways in and out hold however hard they are struck', () => { const t = new Sim(cocytus, 1); for (const z of FIRM) for (let i = 0; i < 6; i++) t.ice!.strike({ x: z.c.x, y, z: z.c.z }, 7, 2); for (const z of FIRM) for (const u of [-0.8, 0, 0.8]) expect(t.ice!.isOpen(z.c.x + z.h.x * u, z.c.z)).toBe(false); });
  it('never has more of the floor open than leaves room to fight', () => { const t = new Sim(lake, 1); let worst = 0; for (let i = 0; i < 40; i++) { t.ice!.strike({ x: -30 + i % 8 * 3.4, y, z: -103 + Math.floor(i / 8) * 4 }, 4, 2); worst = Math.max(worst, t.ice!.openNow); } expect(worst).toBeGreaterThan(30); expect(worst).toBeLessThanOrEqual(ICE.most); });
  it('lets no giant follow him on to the first lock', () => {
    const t = new Sim(cocytus, 1), g = t.enemies.filter(e => e.spawn.group.startsWith('mirror-')); expect(g).toHaveLength(3); for (const e of g) t.summon(e.spawn.group); expect(g.every(e => e.state !== 'dormant')).toBe(true);
    for (const to of [polar(156, 94, y), polar(173, 73, y)]) for (let n = 0; n < 10; n++) { Object.assign(t.player.p, to); while (t.cutscene) t.endCutscene(); t.step(NO_INPUT); } expect(g.map(e => e.state)).toEqual(['dormant', 'dormant', 'dormant']);
  });
});
