import { describe, expect, it } from 'vitest';
import avarice, { HOIST, onSlope, SLOPE } from '../../src/levels/avarice.ts';
import { polar } from '../../src/levels/avarice/layout.ts';
import { Sim } from '../../src/sim/sim.ts';
import { NO_INPUT, type Level } from '../../src/sim/types.ts';

const from = (spawn: Level['spawn']): Level => ({ ...avarice, spawn, enemies: [] });
describe('the sloping strongroom', () => {
  it('is one straight floor at least 8 m wide and 25 m long, that a stone 1.1 m high can roll on, up or down', () => {
    const { world } = new Sim(avarice, 1); let last: number = SLOPE.from; // its head lies in the corner of the ledge, which stands a little askew
    for (let s = 3; s < SLOPE.len; s += 0.35) for (const x of [-4.2, 0, 4.2]) {
      const p = onSlope(s, x), g = world.ground(p.x, p.z, p.y + 0.35, 0.1)!; expect(g.y).toBeCloseTo(p.y, 5); expect(last - g.y).toBeLessThan(0.3); last = g.y;
      const q = { ...p }; world.push(q, 1, 2, 0.3); expect(Math.hypot(q.x - p.x, q.z - p.z), `${s},${x}`).toBeLessThan(0.02);
    }
    expect(SLOPE.from - last).toBeGreaterThan(2);
  });
  it('ends in a drop, with the ledge he comes in by over its head', () => {
    const { world } = new Sim(avarice, 1), end = onSlope(SLOPE.len + 1.4), head = onSlope(-1.4);
    expect(world.ground(end.x, end.z, SLOPE.from, 0.1)?.y ?? -99).toBeLessThan(0); expect(world.ground(head.x, head.z, 45, 0.1)!.y - SLOPE.from).toBeCloseTo(4, 5);
  });
  it('has a floor on a rope that rises when it is cut, and always comes back for whoever is left below', () => {
    const p = polar(HOIST.r, HOIST.a, HOIST.low), s = new Sim(from(p), 1), top = HOIST.low + HOIST.rise; for (let i = 0; i < 90; i++) s.step(NO_INPUT); expect(s.player.p.y).toBeCloseTo(HOIST.low, 1);
    s.step({ ...NO_INPUT, interact: true }); let high = 0, back = 0; for (let i = 0; i < 1200; i++) { s.step(NO_INPUT); if (s.player.p.y > top - 0.1) high++; if (high && s.player.p.y < HOIST.low + 0.1) back++; }
    expect(high / 60).toBeGreaterThan(3); expect(back / 60).toBeGreaterThan(3); expect(s.deaths).toBe(0);
  });
  it.each([['down', 6], ['up', -6]])('takes a weight sent %s it, as slowly as he ever sends one, over the end of it', (_, v) => {
    const f = avarice.enemies.find(e => e.breed === 'roller' && e.group === 'keep')!, s = new Sim({ ...avarice, spawn: polar(HOIST.r, HOIST.a, HOIST.low), enemies: [{ ...f, dormant: false }] }, 1); for (let i = 0; i < 30; i++) s.step(NO_INPUT);
    const w = s.breeds.rolls.all[0]!, a = onSlope(0), b = onSlope(SLOPE.len), l = Math.hypot(b.x - a.x, b.z - a.z); Object.assign(w, { mode: 'loose', by: null, v: { x: (b.x - a.x) / l * v, z: (b.z - a.z) / l * v } }); s.enemies[0]!.state = 'dead';
    let low = w.p.y; for (let i = 0; i < 1200; i++) { s.step(NO_INPUT); low = Math.min(low, w.p.y); } expect(low).toBeLessThan(0); expect(s.deaths).toBe(0);
  });
});
