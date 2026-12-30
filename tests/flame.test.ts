import { describe, expect, it } from 'vitest';
import { ASHEN, at, Kit, level, zone } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type Input, type Level, type SimEvent } from '../src/sim/types.ts';

/** Through the Flame (docs/WAYS.md): a plain with a wall of fire across it, from z -6 to -10. */
const fire = (o: Partial<Level> = {}, more: (k: Kit) => void = () => {}, dps = 120) => { const k = new Kit(); k.slab(0, 0, 0, 80, 200, 1); k.jet(zone(0, 3, -8, 60, 8, 4), { id: 'wall', rest: 0, warn: 0, on: 1, dps }); more(k); return new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -60, triggers: [], gifts: { ways: ['flame'] }, ...o })); };
const run = (s: Sim, n: number, f: (i: number) => Partial<Input> = () => ({})) => { const ev: SimEvent[] = []; for (let i = 0; i < n; i++) ev.push(...s.step({ ...NO_INPUT, ...f(i) })); return ev; };
/** A sprint at it, a leap, and a dash as he comes to it. */
const through = (s: Sim) => { run(s, 10); const ev: SimEvent[] = []; let dashed = false; for (let i = 0; i < 150 && s.player.p.z > -14 && s.player.state !== 'dead'; i++) { const z = s.player.p.z, d = !dashed && s.player.state === 'air' && z < -4.9; if (d) dashed = true; ev.push(...run(s, 1, () => ({ mz: -1, sprint: true, jump: z < -2.6 && z > -4.4, dodge: d }))); } return ev; };

describe('Through the Flame', () => {
  it('takes him through four metres of fire unhurt, and lights his steel', () => { const s = fire(), ev = through(s); expect(ev.filter(e => e.t === 'ablaze').length).toBeGreaterThan(0); expect(s.player.hp).toBe(100); expect(s.player.p.z).toBeLessThan(-13.9); expect(s.arsenal.edge?.element).toBe('fire'); run(s, 300); expect(s.arsenal.edge).toBeNull(); });
  it('is only fire to whoever has not won it', () => { const s = fire({ gifts: {} }); const ev = through(s); expect(ev.some(e => e.t === 'ablaze')).toBe(false); expect(s.player.hp).toBeLessThan(90); });
  it('leaves small fires behind him that burn a man and not him', () => {
    const s = fire(); through(s); const own = s.matter.bodies.filter(b => b.kind === 'fire'); expect(own.length).toBeGreaterThan(1); expect(own.length).toBeLessThan(9);
    const last = own.at(-1)!; s.player.p = { ...last.p }; s.player.vel = { x: 0, y: 0, z: 0 }; run(s, 40); expect(s.player.hp).toBe(100); run(s, 2400); expect(s.matter.bodies.length).toBe(0);
  });
  it('carries him once in a flight, however he turns about in it', () => { const s = fire(), ev = through(s); expect(ev.some(e => e.t === 'ablaze')).toBe(true); s.player.p = at(0, 4, -5); s.player.vel = { x: 0, y: 2, z: -3 }; s.player.state = 'air'; s.player.t = 0; s.player.air.ready = true; let n = 0; for (let i = 0; i < 300 && s.player.state === 'air'; i++) n += run(s, 1, () => ({ mz: Math.floor(i / 30) % 2 ? 1 : -1, dodge: i % 6 === 0 })).filter(e => e.t === 'ablaze').length; expect(n).toBe(1); });
  it('does not take him through a wall of fire that is there to be put out', () => { const s = fire({}, () => {}, 1500); through(s); expect(s.arsenal.edge).toBeNull(); expect(s.player.state === 'dead' || s.deaths > 0).toBe(true); });
  it('does not let him stand in it', () => { const s = fire(); through(s); s.player.p = at(0, 0, -8); run(s, 12); expect(s.player.hp).toBeLessThan(85); });
});
