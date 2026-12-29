import { describe, expect, it } from 'vitest';
import gluttony from '../../src/levels/gluttony.ts';
import { G } from '../../src/levels/gluttony/plan.ts';
import { EXPERT, NOVICE, play } from '../../src/bot/bot.ts';
import { Sim } from '../../src/sim/sim.ts';
import { NO_INPUT } from '../../src/sim/types.ts';

const placed = (x: number, y: number, z: number) => { const s = new Sim({ ...gluttony, spawn: { x, y, z }, enemies: [], triggers: [], strikes: [] }); for (let i = 0; i < 30; i++) s.step(NO_INPUT); return s; };
describe('gluttony', () => {
  it('is finished by the expert on 20 seeds', () => { for (let s = 1; s <= 20; s++) { const r = play(new Sim(gluttony, s), EXPERT, s); expect(r.ok, JSON.stringify(r)).toBe(true); } });
  it('is no trap for a novice', () => { let d = 0; for (let s = 1; s <= 10; s++) { const r = play(new Sim(gluttony, s), NOVICE, s); expect(r.ok, JSON.stringify(r)).toBe(true); d += r.deaths; } expect(d / 10).toBeLessThan(4); });
  it('drags at whoever stands in the mire, and lets go on a table', () => {
    const low = placed(-4, 0, -70), z = low.player.p.z; for (let i = 0; i < 60; i++) low.step(NO_INPUT); expect(low.player.p.z).toBeGreaterThan(z + 1);
    const high = placed(0, 1.8, -61), h = high.player.p.z; for (let i = 0; i < 60; i++) high.step(NO_INPUT); expect(high.player.p.z).toBeCloseTo(h, 3);
  });
  it('turns the rule round: the torrent cannot be crossed without its current', () => {
    expect(play(new Sim({ ...gluttony, winds: gluttony.winds.filter(w => w.dir.z >= 0) }, 1), EXPERT, 1).ok).toBe(false);
  });
  it('has no way round the granary through the mire', () => {
    for (const x of [-34, -28, -15, 15, 28, 34]) { const s = placed(x, 0, -245); for (let i = 0; i < 900; i++) s.step({ ...NO_INPUT, mz: -1, sprint: true, jump: i % 40 < 3 }); expect(s.player.p.z).toBeGreaterThan(G.granary.z); }
  });
  it('gives Cerberus the ground docs/GUARDIANS.md asks for', () => {
    G.stubs.forEach(([x, z], i) => G.stubs.forEach(([a, b], j) => { if (i !== j) expect(Math.hypot(x - a, z - b)).toBeGreaterThanOrEqual(8); }));
    expect(G.stubs.length).toBeGreaterThanOrEqual(4); expect(G.earth.length).toBeGreaterThanOrEqual(4);
    for (const [x, z] of G.earth) expect(Math.hypot(x, z + 7)).toBeGreaterThanOrEqual(10);
  });
});
