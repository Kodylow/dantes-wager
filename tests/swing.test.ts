import { describe, expect, it } from 'vitest';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { T } from '../src/sim/tuning.ts';
import { NO_INPUT, type Input, type Level, type SimEvent } from '../src/sim/types.ts';

/** The chain of the gate as a way to move (docs/WAYS.md): a gulf 30 m wide, a floor far below, and rings over it. */
const gulf = (rings: [number, number, number][], o: Partial<Level> = {}) => { const k = new Kit(); k.slab(0, 0, 0, 8, 8, 2); k.slab(0, 0, -44, 12, 20, 2); k.slab(0, -30, -20, 60, 90, 1); for (const r of rings) k.ring(...r); return new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -60, triggers: [], gifts: { ways: ['chain'] }, ...o })); };
const run = (s: Sim, n: number, f: (i: number) => Partial<Input>) => { const ev: SimEvent[] = []; for (let i = 0; i < n; i++) ev.push(...s.step({ ...NO_INPUT, ...f(i) })); return ev; };
/** Off the edge at a run, with the hand out from the top of the jump. */
const leap = (s: Sim) => { run(s, 30, () => ({})); for (let i = 0; i < 200 && s.player.p.z > -3.4; i++) run(s, 1, () => ({ mz: -1, sprint: true })); run(s, 14, i => ({ mz: -1, sprint: true, jump: i < 10 })); };

describe('the chain', () => {
  it('hooks a ring in the air and swings: down, up the far side, never further from it than the chain is long', () => {
    const s = gulf([[0, 9, -12]]); leap(s); expect(s.swing.at?.id).toBe('ring:1'); const y0 = s.player.p.y; let low = 99, high = -99, fast = 0, z = 0; run(s, 1, () => ({ hand: true })); expect(s.player.air.swing).not.toBeNull();
    for (let i = 0; i < 75; i++) { run(s, 1, () => ({ hand: true, mz: -1 })); const P = s.player, W = P.air.swing!; expect(Math.hypot(P.p.x - W.p.x, P.p.y + T.chain.hand - W.p.y, P.p.z - W.p.z)).toBeLessThan(W.len + 0.6); low = Math.min(low, P.p.y); if (P.p.z < -13) high = Math.max(high, P.p.y); fast = Math.max(fast, Math.hypot(P.vel.x, P.vel.y, P.vel.z)); z = Math.min(z, P.p.z); }
    expect(low).toBeLessThan(y0 - 1); expect(high).toBeGreaterThan(low + 3); expect(fast).toBeGreaterThan(11); expect(fast).toBeLessThanOrEqual(T.chain.most + 0.4); expect(z).toBeLessThan(-18);
  });
  it('lets go with the hand, and one ring carries him over thirty metres that no leap crosses', () => {
    const cross = (hooks: boolean) => { const s = gulf([[0, 9, -13]]); leap(s); let off = false, was = false; for (let i = 0; i < 260 && s.player.state !== 'ground' && s.player.p.y > -20; i++) { const P = s.player; if (was && P.vel.y > 5.5 && P.p.z < -14) off = true; was = !!P.air.swing; run(s, 1, () => ({ mz: -1, sprint: true, hand: hooks && !off })); } return s.player; };
    expect(cross(false).state).not.toBe('ground'); const P = cross(true); expect(P.state).toBe('ground'); expect(P.p.z).toBeLessThan(-34);
  });
  it('goes from ring to ring', () => {
    const s = gulf([[0, 9, -12], [0, 9, -26]]); leap(s); const on = new Set<string>(); let off = 0; for (let i = 0; i < 300 && s.player.state === 'air'; i++) { const W = s.player.air.swing; if (W) on.add(W.id); if (W && s.player.vel.y > 5 && W.t > 0.4) off = 8; run(s, 1, () => ({ mz: -1, hand: off-- <= 0 })); } expect([...on]).toEqual(['ring:1', 'ring:2']); expect(s.deaths).toBe(0);
  });
  it('from the floor it draws him up and throws him over', () => {
    const s = gulf([[0, 9, -8]]); run(s, 30, () => ({})); run(s, 1, () => ({ hand: true })); expect(s.player.air.swing?.pull).toBe(true); let high = 0; run(s, 90, () => ({})); void high; const t = gulf([[0, 9, -8]]); run(t, 30, () => ({})); for (let i = 0; i < 70; i++) { run(t, 1, () => ({ hand: true })); high = Math.max(high, t.player.p.y); } expect(high).toBeGreaterThan(7.5); expect(t.player.p.z).toBeLessThan(-8);
  });
  it('keeps his feet off a floor that is nearer than the chain is long', () => {
    const k = new Kit(); k.slab(0, 0, 0, 8, 80, 2); k.ring(0, 6.5, -12); const s = new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -60, triggers: [], gifts: { ways: ['chain'] } })); run(s, 30, () => ({})); for (let i = 0; i < 30; i++) run(s, 1, () => ({ mz: -1, sprint: true })); run(s, 14, i => ({ mz: -1, sprint: true, jump: i < 10 })); let low = 9;
    run(s, 1, () => ({ hand: true })); expect(s.player.air.swing).not.toBeNull(); for (let i = 0; i < 50; i++) { run(s, 1, () => ({ hand: true, mz: -1 })); expect(s.player.state).toBe('air'); low = Math.min(low, s.player.p.y); } expect(low).toBeGreaterThan(0.05);
  });
  it('is not his before it is won, takes nothing through stone, and nothing behind him', () => {
    const a = gulf([[0, 9, -12]], { gifts: {} }); leap(a); expect(a.swing.at).toBeNull(); const b = gulf([[0, 9, 14]]); leap(b); expect(b.swing.at).toBeNull(); const c = gulf([[0, 9, -12]]); c.world.add({ id: 'wall', c: at(0, 6, -8), h: at(9, 3.4, 0.5), yaw: 0, skin: 'rock' } as never); leap(c); expect(c.swing.at).toBeNull();
  });
});

describe('the chain in a fight', () => {
  const pit = () => { const k = new Kit(); k.slab(0, 0, -20, 40, 80, 2); k.ring(0, 7.5, -12); for (const [i, x] of [-0.8, 0, 0.8].entries()) k.enemy(`m${i}`, 'umbra', x, 0, -12, 'many', { rank: 'common' }); const s = new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -60, triggers: [], gifts: { ways: ['chain'] } })); leap(s); return s; };
  it('goes through men feet first, and they fly the way he is going', () => {
    const s = pit(), z0 = s.enemies.map(e => e.p.z); run(s, 1, () => ({ hand: true })); expect(s.player.air.swing).not.toBeNull(); const flew = new Set<string>(); for (let i = 0; i < 70; i++) { run(s, 1, () => ({ hand: true, mz: -1 })); for (const e of s.enemies) if (e.state === 'launch') flew.add(e.id); }
    expect(flew.size).toBeGreaterThan(1); expect(s.enemies.filter((e, i) => e.p.z < z0[i]! - 1.5).length).toBeGreaterThan(1);
  });
  it('lets go for a blow, and comes down on somebody', () => {
    const s = pit(); run(s, 1, () => ({ hand: true })); for (const e of s.enemies) e.p.z = -19; let i = 0; for (; i < 60 && s.player.vel.y < 3; i++) run(s, 1, () => ({ hand: true, mz: -1 })); run(s, 1, () => ({ hand: true, mz: -1, attack: true })); expect(s.player.air.swing).toBeNull(); let hit = false; for (let k = 0; k < 120; k++) { run(s, 1, () => ({ mz: -1 })); hit ||= s.enemies.some(e => e.hp < 36 || e.state === 'dead'); } expect(hit).toBe(true); expect(s.player.state).not.toBe('dead');
  });
});
