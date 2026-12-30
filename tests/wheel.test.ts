import { describe, expect, it } from 'vitest';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type Input, type Level, type SimEvent } from '../src/sim/types.ts';

/** Geryon's Wheel (docs/WAYS.md): a pillar 30 m high, a plain below it. */
const high = (o: Partial<Level> = {}, more: (k: Kit) => void = () => {}) => { const k = new Kit(); k.slab(0, 30, 0, 6, 6, 30); k.slab(0, 0, 0, 400, 400, 1); more(k); return new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 30, 0), yaw: 0, killY: -60, triggers: [], gifts: { ways: ['wheel'] }, ...o })); };
const run = (s: Sim, n: number, f: (i: number) => Partial<Input> = () => ({})) => { const ev: SimEvent[] = []; for (let i = 0; i < n; i++) ev.push(...s.step({ ...NO_INPUT, ...f(i) })); return ev; };
/** Over the edge at a run, jump held down. */
const off = (s: Sim, i: Partial<Input> = {}) => { run(s, 20); for (let k = 0; k < 200 && s.player.p.z > -2.7; k++) run(s, 1, () => ({ mz: -1, sprint: true })); run(s, 60, () => ({ mz: -1, jump: true, ...i })); };

describe("Geryon's Wheel", () => {
  it('carries him about four metres out for each one down, and sets him on his feet unhurt', () => {
    const s = high(); off(s); expect(s.player.air.wheel).not.toBeNull(); const a = { ...s.player.p }; for (let i = 0; i < 1200 && s.player.p.y > 4; i++) run(s, 1, () => ({ mz: -1, jump: true })); const k = (a.z - s.player.p.z) / (a.y - s.player.p.y); expect(k).toBeGreaterThan(3.4); expect(k).toBeLessThan(5.2);
    run(s, 400, () => ({ mz: -1, jump: s.player.state === 'air' })); expect(s.player.state).toBe('ground'); expect(s.player.hp).toBe(100); expect(s.deaths).toBe(0);
  });
  it('is a fall for whoever lets go, and for whoever has not won it', () => {
    for (const s of [high(), high({ gifts: {} })]) { off(s); run(s, 400); expect(s.deaths + (s.player.hp < 100 ? 1 : 0)).toBeGreaterThan(0); }
  });
  it('wheels round on itself when he leans, and dives and slows when he asks', () => {
    const s = high(); off(s); let turned = 0, last = s.player.yaw; for (let i = 0; i < 260; i++) { const y = s.player.yaw, w = y + Math.PI / 2; run(s, 1, () => ({ mx: -Math.sin(w), mz: -Math.cos(w), jump: true })); let d = s.player.yaw - last; d = Math.atan2(Math.sin(d), Math.cos(d)); turned += d; last = s.player.yaw; } expect(turned).toBeGreaterThan(Math.PI * 2);
    const pace = (i: Partial<Input>) => { const s = high(); off(s); const y = s.player.p.y; run(s, 70, () => ({ jump: true, ...i })); return { sp: Math.hypot(s.player.vel.x, s.player.vel.z), down: y - s.player.p.y }; }, dive = pace({ mz: -1, sprint: true }), glide = pace({ mz: -1 }), slow = pace({ mz: 1 });
    expect(dive.sp).toBeGreaterThan(glide.sp + 2); expect(glide.sp).toBeGreaterThan(slow.sp + 1); expect(dive.down).toBeGreaterThan(glide.down + 1);
  });
  it('goes up where the wind goes up', () => {
    const s = high({ winds: [{ zone: { c: at(0, 30, -30), h: at(12, 40, 12) }, dir: at(0, 1, 0), strength: 14, period: 1, on: 1, phase: 0 }] }); off(s); for (let i = 0; i < 300 && s.player.p.z > -20; i++) run(s, 1, () => ({ mz: -1, jump: true })); const y = s.player.p.y; for (let i = 0; i < 150; i++) { const P = s.player, a = Math.atan2(-(0 - P.p.x), -(-30 - P.p.z)), w = a; run(s, 1, () => ({ mx: -Math.sin(w), mz: -Math.cos(w), jump: true })); } expect(s.player.p.y).toBeGreaterThan(y + 5);
  });
  it('is never in the way of a jump on level ground', () => { const s = high({ spawn: at(0, 0, 60) }); run(s, 30); let open = false; for (let i = 0; i < 300; i++) { run(s, 1, () => ({ mz: -1, sprint: true, jump: true })); open ||= !!s.player.air.wheel; } expect(open).toBe(false); });
  it('lets go for a blow and comes down on somebody', () => {
    const s = high({}, k => { k.enemy('m', 'umbra', 0, 0, -30, 'g'); }); off(s); for (let i = 0; i < 400 && s.player.p.z > -22; i++) run(s, 1, () => ({ mz: -1, sprint: true, jump: true })); const hp = s.enemies[0]!.hp; run(s, 2, () => ({ mz: -1, jump: true, attack: true })); run(s, 100, () => ({ mz: -1 })); expect(s.enemies[0]!.hp).toBeLessThan(hp); expect(s.deaths).toBe(0);
  });
});
