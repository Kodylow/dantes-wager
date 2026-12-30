import { describe, expect, it } from 'vitest';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type Input, type Level, type SimEvent } from '../src/sim/types.ts';

/** The Pendent Rock (docs/WAYS.md): 14 m of shelf at the top, `n` courses down toward -z, and a floor. */
const slope = (n = 40, drop = 0.4, deep = 1.2, o: Partial<Level> = {}, more: (k: Kit, foot: number) => void = () => {}) => {
  const k = new Kit(); k.slab(0, 0, 7, 20, 14, 30); for (let i = 0; i < n; i++) k.slab(0, -drop * (i + 1), -deep * (i + 0.5), 20, deep, 30); k.slab(0, -drop * n, -deep * n - 40, 20, 80, 30); more(k, -drop * n);
  return new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 5), yaw: 0, killY: -160, triggers: [], gifts: { ways: ['slide'] }, ...o }));
};
const run = (s: Sim, n: number, f: (i: number) => Partial<Input> = () => ({})) => { const ev: SimEvent[] = []; for (let i = 0; i < n; i++) ev.push(...s.step({ ...NO_INPUT, ...f(i) })); return ev; };
/** Runs to the brow and throws himself on to it. */
const go = (s: Sim) => { run(s, 10); for (let i = 0; i < 120 && s.player.p.z > -0.6; i++) run(s, 1, () => ({ mz: -1, sprint: true })); return run(s, 2, i => ({ mz: -1, sprint: true, dodge: i === 0 })); };

describe('The Pendent Rock', () => {
  it('takes him down the whole slope, faster than he can run, and stands him up at the foot', () => {
    const s = slope(), ev = go(s); expect(ev.some(e => e.t === 'slide')).toBe(true); let top = 0, jolt = 0, was = s.player.vel.y, n = 0;
    while (s.player.air.slide && n++ < 900) { run(s, 1, () => ({ mz: -1 })); const P = s.player; if (!P.air.slide) break; top = Math.max(top, P.air.slide.sp); if (P.air.slide.t > 0.3) jolt = Math.max(jolt, Math.abs(P.vel.y - was)); was = P.vel.y; }
    expect(top).toBeGreaterThan(9); expect(top).toBeLessThanOrEqual(14); expect(jolt).toBeLessThan(3); expect(s.player.state).toBe('ground'); expect(s.player.p.z).toBeLessThan(-46); expect(s.player.hp).toBe(100);
  });
  it('gives a leap all the speed he has', () => { const s = slope(60); go(s); run(s, 130, () => ({ mz: -1 })); const sp = s.player.air.slide!.sp, z = s.player.p.z, y = s.player.p.y; run(s, 1, () => ({ mz: -1, jump: true })); expect(s.player.air.slide).toBeNull(); run(s, 2, () => ({ mz: -1, jump: true })); let n = 0; while (s.player.p.y > y && n++ < 200) run(s, 1, () => ({ mz: -1, jump: true })); expect(sp).toBeGreaterThan(9); expect(z - s.player.p.z).toBeGreaterThan(8.5); });
  it('steers', () => { const s = slope(60); go(s); run(s, 60, () => ({ mz: -0.7, mx: 0.7 })); expect(s.player.p.x).toBeGreaterThan(2); });
  it('takes the legs from whoever stands in the way', () => { const s = slope(40, 0.4, 1.2, {}, k => { k.enemy('a', 'umbra', 0.2, -3.6, -10.2, 'g'); k.enemy('b', 'umbra', -0.3, -6.8, -19.8, 'g'); }); go(s); let down = 0; for (let i = 0; i < 200; i++) { run(s, 1, () => ({ mz: -1 })); down = Math.max(down, s.enemies.filter(e => e.state === 'down' || e.state === 'launch' || e.state === 'dead').length); } expect(down).toBeGreaterThan(0); expect(s.enemies.filter(e => e.hp < (s.enemies[0]!.spawn ? 1e9 : 0)).length).toBe(2); });
  it('is a dodge like any other on the flat, down a flight of ledges, and before he has learnt it', () => {
    const flat = slope(40, 0); go(flat); expect(flat.player.air.slide).toBeNull(); const ledges = slope(10, 2.4, 3); go(ledges); expect(ledges.player.air.slide).toBeNull(); const green = slope(40, 0.4, 1.2, { gifts: {} }); go(green); expect(green.player.air.slide).toBeNull(); });
  it('flies on where the slope ends in the air', () => { const k = new Kit(); k.slab(0, 0, 7, 20, 14, 30); for (let i = 0; i < 16; i++) k.slab(0, -0.4 * (i + 1), -1.2 * (i + 0.5), 20, 1.2, 1); k.slab(0, -16, -60, 40, 80, 2); const s = new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 5), yaw: 0, killY: -60, triggers: [], gifts: { ways: ['slide'] } })); go(s); let n = 0; while (s.player.air.slide && n++ < 400) run(s, 1, () => ({ mz: -1 })); expect(s.player.state).toBe('air'); expect(Math.hypot(s.player.vel.x, s.player.vel.z)).toBeGreaterThan(7.6); });
});
