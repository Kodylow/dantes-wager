import { describe, expect, it } from 'vitest';
import { Ground, type Tinder } from '../src/sim/elements/ground.ts';
import { Sim } from '../src/sim/sim.ts';
import elements from '../src/levels/elements.ts';
import { NO_INPUT } from '../src/sim/types.ts';
import { DT, v } from '../src/sim/math.ts';

const plain: Tinder = { id: 'g', kind: 'grass', zone: { c: v(), h: v(12, 2, 12) } }, still = () => v();
const run = (g: Ground, secs: number, wind = still) => { for (let i = 0; i < secs / DT; i++) g.step(DT, wind); };
/** How far fire has reached along a direction. */
const reach = (g: Ground, dx: number, dz: number) => { let r = 0; for (let d = 0; d < 12; d += 0.25) if (g.patches[0].lit[g.patches[0].index(dx * d, dz * d)] <= g.now) r = d; return r; };

describe('burning ground', () => {
  it('spreads as a round front in still air', () => {
    const g = new Ground([plain], 3); g.ignite(v(), 0.5); run(g, 5); const r = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7]].map(([x, z]) => reach(g, x, z));
    expect(Math.min(...r)).toBeGreaterThan(3); expect(Math.max(...r) - Math.min(...r)).toBeLessThan(2);
  });
  it('runs before the wind and crawls against it', () => { const g = new Ground([plain], 3); g.ignite(v(), 0.5); run(g, 2, () => v(8, 0, 0)); expect(reach(g, 1, 0)).toBeGreaterThan(reach(g, -1, 0) * 2.5); });
  it('hurts only while it burns, and never burns twice', () => { const g = new Ground([plain], 1); expect(g.heat(v())).toBe(0); g.ignite(v(), 0.5); g.step(DT, still); expect(g.heat(v())).toBeGreaterThan(0); run(g, 6); expect(g.heat(v())).toBe(0); g.ignite(v(), 0.5); expect(g.heat(v())).toBe(0); });
  it('stops at wet ground', () => { const g = new Ground([plain], 2); for (let z = -12; z <= 12; z++) g.douse(v(3, 0, z), 1.1); g.ignite(v(), 0.5); run(g, 9); expect(reach(g, 1, 0)).toBeLessThan(3); expect(reach(g, -1, 0)).toBeGreaterThan(6); });
  it('can be put out', () => { const g = new Ground([plain], 2); g.ignite(v(), 0.5); run(g, 1); g.douse(v(), 4); run(g, 0.5); expect(g.heat(v())).toBe(0); expect(g.patches[0].alight).toBe(false); });
  it('goes back to the checkpoint on death', () => {
    const s = new Sim(elements, 1), was = s.ground.save(); s.ground.ignite(v(0, 0, -30), 2); expect(s.ground.heat(v(0, 0, -30))).toBeGreaterThan(0);
    s.kill('fall'); for (let i = 0; i < 60 * 8 && s.player.state === 'dead'; i++) s.step(NO_INPUT); expect(s.player.state).not.toBe('dead'); expect(s.ground.heat(v(0, 0, -30))).toBe(0); expect(was.patches.length).toBe(1);
  });
});
