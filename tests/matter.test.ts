import { describe, expect, it } from 'vitest';
import { Ground } from '../src/sim/elements/ground.ts';
import { Matter, M, type Kind, type Mark, type MatterEvent, type Spring } from '../src/sim/elements/matter.ts';
import type { Solid, V3 } from '../src/sim/types.ts';
import { World } from '../src/sim/world.ts';
import { DT, v } from '../src/sim/math.ts';

const box = (id: string, c: V3, h: V3): Solid => ({ id, c, h, yaw: 0, skin: 'rock' });
/** A stone floor with a pool cut into it from x 10 to 20: bed at -1, water at -0.2. */
function place(o: { springs?: Spring[]; marks?: Mark[]; cold?: boolean; grass?: boolean } = {}) {
  const world = new World([box('floor', v(-10, -1, 0), v(20, 1, 20)), box('bed', v(15, -2, 0), v(5, 1, 20))]);
  const ground = new Ground(o.grass ? [{ id: 'g', kind: 'grass', zone: { c: v(), h: v(9, 2, 9) } }] : [], 1), marks = o.marks ?? [];
  const m = new Matter({ world, ground, windAt: () => v(), cold: () => !!o.cold, marks: () => marks }, [...o.springs ?? [], { id: 'pool', kind: 'water', zone: { c: v(15, -0.6, 0), h: v(5, 0.4, 20) } }], 1), log: MatterEvent[] = [];
  const run = (secs: number, each?: () => void) => { for (let i = 0; i < Math.round(secs / DT); i++) { each?.(); ground.step(DT, () => v()); m.step(); log.push(...m.drain()); } };
  return { world, ground, m, log, run, of: (k: Kind) => m.bodies.filter(b => b.kind === k), sum: (k: Kind) => m.bodies.filter(b => b.kind === k).reduce((a, b) => a + b.m, 0) };
}
const brazier: Spring = { id: 'b', kind: 'fire', p: v(0, 0.8, -2) }, drop = (q: ReturnType<typeof place>, k: Kind, mass: number, p: V3) => q.m.spawn(k, mass, v(p.x, p.y + 0.6, p.z));

describe('taking hold', () => {
  it('draws fire from a brazier, and it grows', () => { const q = place({ springs: [brazier] }); q.run(1, () => q.m.draw('hero', v(), 0, 4, 1.5)); expect(q.m.held('hero')!.kind).toBe('fire'); expect(q.m.held('hero')!.m).toBeCloseTo(1.5, 0); expect(q.m.wells[0].m).toBeLessThan(2); });
  it('never holds more than the most, and never two kinds', () => { const q = place({ springs: [{ ...brazier, full: 9 }, { id: 'e', kind: 'earth', p: v(0.4, 0, -1) }] }); q.run(6, () => q.m.draw('hero', v(), 0, 4, 1.5)); expect(q.m.bodies.filter(b => b.at === 'held').length).toBe(1); expect(q.m.held('hero')!.m).toBeLessThanOrEqual(M.most); });
  it('leaves what is behind alone', () => { const q = place({ springs: [brazier] }); expect(q.m.draw('hero', v(), Math.PI, 4, 1)).toBeNull(); });
  it('puts out burning grass as it takes it', () => { const q = place({ grass: true }); q.ground.ignite(v(0, 0, -2), 0.8); q.run(0.2); q.run(1.2, () => q.m.draw('hero', v(), 0, 4, 1.5)); expect(q.m.held('hero')!.kind).toBe('fire'); expect(q.ground.heat(v(0, 0, -2))).toBe(0); });
  it('catches what is thrown at it', () => { const hero: Mark = { id: 'hero', p: v(), r: 0.4, h: 1.8 }, q = place({ marks: [hero] }); q.m.spawn('fire', 1, v(0, 1.4, -8), v(0, 1.2, 14), 'foe'); q.run(1.2, () => q.m.draw('hero', v(), 0, 4, 1.5)); expect(q.m.held('hero')?.kind).toBe('fire'); expect(q.log.some(e => e.t === 'hit')).toBe(false); expect(q.log.some(e => e.t === 'caught')).toBe(true); });
  it('is struck by it otherwise', () => { const q = place({ marks: [{ id: 'hero', p: v(), r: 0.4, h: 1.8 }] }); q.m.spawn('fire', 1, v(0, 1.4, -8), v(0, 1.2, 14), 'foe'); q.run(1.2); expect(q.log.some(e => e.t === 'hit' && e.target === 'hero' && e.by === 'foe')).toBe(true); });
});
describe('letting go', () => {
  it('hits what it is aimed at, at any range', () => { for (const k of ['fire', 'water', 'ice', 'earth'] as const) for (const d of [3, 8, 14]) { const foe: Mark = { id: 'foe', p: v(0, 0, -d), r: 0.45, h: 1.8 }, q = place({ marks: [foe] }), b = q.m.spawn(k, 1, v(0.3, 1.3, 0), v(), 'hero'); b.v = q.m.aim(k, b.p, v(0, 1, -d), 17); q.run(1.6); expect(q.log.some(e => e.t === 'hit' && e.target === 'foe'), `${k} at ${d}`).toBe(true); } });
  it('never strikes the one who threw it', () => { const q = place({ marks: [{ id: 'hero', p: v(), r: 0.4, h: 1.8 }] }); q.m.spawn('earth', 1, v(0, 1.3, 0), v(0, 0, -4), 'hero'); q.run(1); expect(q.log.some(e => e.t === 'hit')).toBe(false); });
  it('splits without making more', () => { const q = place(); const h = q.m.spawn('water', 2.4, v(0, 1.3, 0), v(), 'hero'); h.at = 'held'; expect(q.m.split('hero', 3, 1, 0, 14).length).toBe(3); expect(q.sum('water')).toBeCloseTo(2.4, 5); });
  it('leaves a stone that can be stood on', () => { const q = place(); drop(q, 'earth', 2, v()); q.run(1); expect(q.world.ground(0, 0, 3)!.y).toBeGreaterThan(0.5); expect(q.world.ground(5, 5, 3)!.y).toBe(0); });
});
describe('what meets what', () => {
  it('a flame that burns out in the air is gone, and strikes nobody with less than nothing', () => { const q = place(); q.m.spawn('fire', 0.01, v(0, 6, 0), v(0, 0, 0)); const all: MatterEvent[] = []; for (let i = 0; i < 30; i++) { q.m.step(); all.push(...q.m.drain()); for (const b of q.m.bodies) expect(b.m).toBeGreaterThan(0); } expect(all.filter(e => e.t === 'hit' && e.mass <= 0)).toEqual([]); });
  it('water and fire eat each other and leave steam', () => { const q = place(); drop(q, 'fire', 1.5, v()); q.run(0.6); drop(q, 'water', 1.5, v()); q.run(0.8); expect(q.sum('fire')).toBeLessThan(0.2); expect(q.sum('steam')).toBeGreaterThan(0.5); expect(q.m.veil(v(0, 0.5, 0))).toBeGreaterThan(0.3); });
  it('fire melts ice to water', () => { const q = place(); drop(q, 'ice', 1, v()); q.run(0.6); drop(q, 'fire', 1, v()); q.run(1); expect(q.sum('ice')).toBeLessThan(0.3); expect(q.sum('water')).toBeGreaterThan(0.4); });
  it('water let go in the cold is ice before it lands', () => { const q = place({ cold: true }); q.m.spawn('water', 0.3, v(0, 2, 0), v(0, 3, -4)); q.run(0.4); expect(q.of('water').length).toBe(0); expect(q.of('ice').length).toBeGreaterThan(0); });
  it('ice on the pool is a floe to stand on, and fire takes it away', () => { const q = place(); drop(q, 'ice', 2, v(15, 0, 0)); q.run(1); expect(q.world.ground(15, 0, 2)!.y).toBeCloseTo(-0.14, 1); drop(q, 'fire', 3, v(15, 0.3, 0)); q.run(2); expect(q.world.ground(15, 0, 2)!.y).toBe(-1); });
  it('fire in the pool is gone in steam', () => { const q = place(); drop(q, 'fire', 1, v(15, 0, 3)); q.run(1); expect(q.sum('fire')).toBe(0); expect(q.sum('steam')).toBeGreaterThan(0.3); });
  it('stone smothers fire', () => { const q = place(); drop(q, 'fire', 1, v()); q.run(0.6); drop(q, 'earth', 1, v()); q.run(0.6); expect(q.sum('fire')).toBe(0); });
  it('a heavy blow turns ice to splinters that fly the way it was struck', () => { const q = place({ marks: [{ id: 'foe', p: v(0, 0, -4), r: 0.45, h: 1.8 }] }); drop(q, 'ice', 2, v(0, 0, -1)); q.run(0.6); q.m.smash(v(0, 0, -0.8), 1, 'hero', 0); q.run(0.6); expect(q.log.filter(e => e.t === 'hit' && e.kind === 'ice').length).toBeGreaterThan(0); });
  it('thrown stone turned by a gust? no: too heavy. Thrown fire: yes', () => { for (const [k, back] of [['fire', true], ['earth', false]] as const) { const q = place(), b = q.m.spawn(k, 1, v(0, 1.6, -4), v(0, 1, 10), 'foe'); q.m.gust(v(), 0, 1, 'hero'); expect(b.v.z < 0).toBe(back); expect(b.by).toBe(back ? 'hero' : 'foe'); } });
  it('a gust feeds fire, and throws a brazier forward', () => { const q = place({ springs: [brazier] }); q.m.gust(v(), 0, 1, 'hero'); expect(q.of('fire').length).toBe(1); expect(q.of('fire')[0].v.z).toBeLessThan(-5); drop(q, 'fire', 1, v(3, 0, 0)); q.run(0.5); const b = q.of('fire').find(f => f.p.x > 2)!, was = b.m; q.m.gust(v(3, 0, 2), 0, 1, 'hero'); expect(b.m).toBeGreaterThan(was * 1.1); });
  it('a gust drives a grass fire on ahead', () => { const far = (gust: boolean) => { const q = place({ grass: true }); q.ground.ignite(v(0, 0, 0), 0.5); q.run(0.3); if (gust) q.m.gust(v(0, 0, 3), 0, 1, 'hero'); q.run(0.6); let d = 0; for (let z = 0; z < 8; z += 0.5) if (q.ground.heat(v(0, 0, -z)) > 0) d = z; return d; }; expect(far(true)).toBeGreaterThan(far(false) + 1.5); });
  it('fire lights a dead brazier, water puts out a live one', () => { const q = place({ springs: [{ ...brazier, out: true }, { ...brazier, id: 'c', p: v(4, 0.8, -2) }] }); q.m.spawn('fire', 1, v(0, 1.4, 0), q.m.aim('fire', v(0, 1.4, 0), v(0, 1.2, -2), 12)); q.m.spawn('water', 1, v(4, 1.4, 0), q.m.aim('water', v(4, 1.4, 0), v(4, 1.2, -2), 12)); q.run(0.6); expect(q.m.wells[0].lit).toBe(true); expect(q.m.wells[1].lit).toBe(false); });
});
it('replays exactly, and stays within its limit', () => {
  const go = () => { const q = place({ springs: [{ ...brazier, hurls: { every: 0.5, mass: 1, speed: 12, reach: 30 } }] }); for (let i = 0; i < 1200; i++) { if (i % 7 === 0) q.m.spawn((['fire', 'water', 'ice', 'earth'] as const)[i % 4], 1, v((i * 37 % 100) / 10 - 5, 2, (i * 53 % 100) / 10 - 5)); if (i % 90 === 0) q.m.gust(v(0, 0, 5), i, 1, null); q.m.step(v(2, 0, 4)); q.m.drain(); expect(q.m.bodies.length).toBeLessThanOrEqual(M.limit + 9); } return JSON.stringify(q.m.bodies); };
  expect(go()).toBe(go());
});

describe('a stone and whoever it strikes', () => {
  it('comes to rest beside him, never in him', () => { const him: Mark = { id: 'hero', p: v(0, 0, 0), r: 0.35, h: 1.8 } as Mark, q = place({ marks: [him] }); q.m.spawn('earth', 2, v(0.05, 1.2, 0.05), v(0, -3, 0), 'x'); q.run(2); const b = q.of('earth')[0]!; expect(b.at).toBe('lying'); const s = q.world; expect(s.blocked(0, 0.05, 0, 0.3, 1.6)).toBeFalsy(); expect(Math.hypot(b.p.x, b.p.z)).toBeGreaterThan(0.6); });
  it('does not balance on another stone', () => { const q = place(); drop(q, 'earth', 3, v(0, 0, 0)); q.run(1); drop(q, 'earth', 1.4, v(0.3, 2, 0.1)); q.run(3); expect(q.of('earth').length).toBe(2); for (const b of q.of('earth')) { expect(b.at).toBe('lying'); expect(b.p.y).toBeLessThan(0.05); } });
});
