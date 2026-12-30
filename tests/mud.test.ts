import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels/index.ts';
import { Ground } from '../src/sim/elements/ground.ts';
import { Matter, spread, type Mark, type MatterEvent } from '../src/sim/elements/matter.ts';
import { DT, v } from '../src/sim/math.ts';
import { Sim } from '../src/sim/sim.ts';
import { World } from '../src/sim/world.ts';

function place(cold = false, marks: Mark[] = []) {
  const world = new World([{ id: 'floor', c: v(0, -1, 0), h: v(20, 1, 20), yaw: 0, skin: 'rock' }]), log: MatterEvent[] = [], m = new Matter({ world, ground: new Ground([], 1), windAt: () => v(), cold: () => cold, marks: () => marks }, [], 1);
  return { world, m, log, run: (s: number) => { for (let i = 0; i < Math.round(s / DT); i++) { m.step(); log.push(...m.drain()); } } };
}
const soft = (cold = false) => { const q = place(cold); q.m.spawn('earth', 2, v(0, 0.6, 0)); q.run(0.8); q.m.spawn('water', 2, v(0, 2.4, 0)); q.run(0.6); return q; };

describe('mud', () => {
  it('is what a stone becomes when water is thrown on it, and it stands no longer', () => { const q = soft(), b = q.m.bodies.find(o => o.kind === 'earth')!; expect(b.flat).toBe(true); expect(b.solid).toBeUndefined(); expect(q.world.ground(0, 0, 3)!.y).toBe(0); expect(spread(b)).toBeGreaterThan(2); expect(q.m.mud(v(1, 0, 0))).toBe(true); expect(q.m.slick(v(1, 0, 0))).toBe(false); });
  it('takes more than a splash', () => { const q = place(); q.m.spawn('earth', 2, v(0, 0.6, 0)); q.run(0.8); q.m.spawn('water', 0.3, v(0, 2.4, 0)); q.run(0.6); expect(q.m.mud(v(0, 0, 0))).toBe(false); expect(q.world.ground(0, 0, 3)!.y).toBeGreaterThan(0.5); });
  it('sets hard when fire is thrown on it, and is gone', () => { const q = soft(); q.m.spawn('fire', 2, v(0.4, 1.5, 0)); q.run(1); expect(q.log.some(e => e.t === 'set' && e.by === 'fire')).toBe(true); expect(q.m.mud(v())).toBe(false); });
  it('and in the cold', () => { const q = place(true); const e = q.m.spawn('earth', 2, v()); e.at = 'lying'; e.flat = true; q.run(2); expect(q.log.some(o => o.t === 'set' && o.by === 'ice')).toBe(true); });
  it('cannot be lifted, and dries up in the end', () => { const q = soft(); expect(q.m.reach(v(0, 0, 1), 0, 4)).toEqual([]); q.run(200); expect(q.m.mud(v())).toBe(false); });
  it('slows whoever runs through it, and holds him when it sets', () => {
    const s = new Sim(LEVELS.gym), P = s.player; const y = s.world.ground(P.p.x, P.p.z, P.p.y + 1)!.y, far = (mud: boolean) => { const q = new Sim(LEVELS.gym), h = q.player; for (let i = 0; i < 30; i++) q.step({ mx: 0, mz: 0 } as never); if (mud) for (let i = 0; i < 4; i++) { const b = q.matter.spawn('earth', 3, v(h.p.x, y, h.p.z - i * 2.4)); b.at = 'lying'; b.flat = true; } const z = h.p.z; for (let i = 0; i < 60; i++) q.step({ mx: 0, mz: -1 } as never); return Math.abs(h.p.z - z); };
    expect(far(true)).toBeLessThan(far(false) * 0.8);
  });
});
describe('what a guardian may ask of loose matter', () => {
  it('offers something once, and takes it away', () => { const q = place(); q.m.offer({ id: 'star', kind: 'fire', p: v(0, 0.3, -1.5), full: 1, once: true }); for (let i = 0; i < 90; i++) { q.m.draw('hero', v(), 0, 4, 2); q.m.step(); } expect(q.m.held('hero')!.kind).toBe('fire'); expect(q.m.left('star')).toBeLessThan(0.06); q.run(5); expect(q.m.left('star')).toBeLessThan(0.06); q.m.withdraw('star'); expect(q.m.wells.length).toBe(0); });
  it('forgets offers when the fight begins again', () => { const q = place(), s = q.m.save(); q.m.offer({ id: 'x', kind: 'ice', p: v(0, 0, -2) }); q.m.load(s); expect(q.m.wells.length).toBe(0); });
  it('hears what strikes a target', () => { const q = place(); q.m.targets = [{ id: 'hand', p: v(0, 0, -6), r: 1.5, h: 2 }]; q.m.spawn('fire', 2, v(0, 1.2, 0), v(0, 1, -12), 'hero'); const got: string[] = []; for (let i = 0; i < 60; i++) { q.m.step(); got.push(...q.m.struck.map(o => `${o.target} ${o.kind} ${o.by} ${o.mass > 1.5}`)); } expect(got).toEqual(['hand fire hero true']); });
  it('sees a block that stands, breaks it, and it shelters no more', () => { const q = place(), b = q.m.spawn('ice', 3, v(0, 1, 0)); b.at = 'held'; b.by = 'hero'; q.m.set('hero', v()); const ray = () => q.world.ray(v(0, 0.8, -4), v(0, 0.8, 4)); expect(ray()).toBeLessThan(1); expect(q.m.blocks.length).toBe(1); q.m.crush(q.m.blocks[0].id); expect(q.m.blocks.length).toBe(0); expect(ray()).toBe(1); });
});
