import { describe, expect, it } from 'vitest';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type Input, type Level, type SimEvent } from '../src/sim/types.ts';

/** The Glass (docs/WAYS.md): a frozen lake 160 m each way. */
const lake = (o: Partial<Level> = {}, more: (k: Kit) => void = () => {}, deep = 160) => { const k = new Kit(); k.slab(0, 0, 0, 160, deep, 4, { skin: 'ice' }); more(k); return new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -60, triggers: [], gifts: { ways: ['glass'] }, ...o })); };
const run = (s: Sim, n: number, f: (i: number) => Partial<Input> = () => ({})) => { const ev: SimEvent[] = []; for (let i = 0; i < n; i++) ev.push(...s.step({ ...NO_INPUT, ...f(i) })); return ev; };
const on = { mz: -1, sprint: true };

describe('The Glass', () => {
  it('grows out of a sprint, faster than he can run', () => { const s = lake(); run(s, 10); run(s, 200, () => on); expect(s.player.skate!.sp).toBeGreaterThan(11); expect(s.player.skate!.sp).toBeLessThanOrEqual(12.5); expect(s.player.state).toBe('ground'); });
  it('comes round in a curve, and is stopped by the sword', () => { const s = lake(); run(s, 200, () => on); const z = s.player.p.z; run(s, 90, () => ({ mx: 1, sprint: true })); expect(s.player.vel.x).toBeGreaterThan(9); expect(z - s.player.p.z).toBeGreaterThan(3); const x = s.player.p.x; run(s, 90); expect(s.player.skate).toBeNull(); expect(Math.hypot(s.player.vel.x, s.player.vel.z)).toBeLessThan(1); expect(s.player.p.x - x).toBeLessThan(9); });
  it('gives a leap all the speed he has', () => { const s = lake(); run(s, 200, () => on); const z = s.player.p.z; run(s, 1, () => ({ ...on, jump: true })); let n = 0; while (s.player.state === 'air' && n++ < 200) run(s, 1, () => ({ ...on, jump: true })); expect(z - s.player.p.z).toBeGreaterThan(9); });
  it('takes him through the ice, unseen and unhurt, and up beneath a man', () => {
    const s = lake({}, k => k.enemy('m', 'umbra', 0, 0, -36, 'g')); run(s, 10); const was = s.enemies[0]!.hp; while (s.player.p.z > -21.5) run(s, 1, () => on); let ev = run(s, 1, () => ({ ...on, dodge: true })); expect(ev.some(e => e.t === 'sunder')).toBe(true); expect(s.player.air.under).not.toBeNull(); expect(s.untouchable).toBe(true);
    let high = 0; for (let i = 0; i < 100; i++) { ev = [...ev, ...run(s, 1, () => ({ mz: -1 }))]; high = Math.max(high, s.player.p.y); } expect(ev.some(e => e.t === 'upburst')).toBe(true); expect(high).toBeGreaterThan(3.5); expect(s.player.p.z).toBeLessThan(-35); expect(s.enemies[0]!.hp).toBeLessThan(was); expect(s.player.hp).toBe(100);
  });
  it('never brings him up where there is no ice, nor through a wall', () => { const s = lake({}, () => {}, 60); run(s, 10); while (s.player.p.z > -22) run(s, 1, () => on); run(s, 1, () => ({ ...on, dodge: true })); run(s, 60, () => ({})); expect(s.player.p.z).toBeGreaterThan(-31); const w = lake({}, k => k.slab(0, 6, -34, 60, 2, 6)); run(w, 10); while (w.player.p.z > -22) run(w, 1, () => on); run(w, 1, () => ({ ...on, dodge: true })); run(w, 100); expect(w.player.p.z).toBeGreaterThan(-33); });
  it('begins only on open ice, and where it ends he is running before the edge, and can still leap with all his speed', () => {
    const near = lake({}, () => {}, 20); run(near, 60, () => on); expect(near.player.skate).toBeNull();
    const s = lake({}, () => {}, 100); let last = 0; run(s, 10); while (s.player.p.z > -30 || s.player.skate) { run(s, 1, () => on); last = s.player.p.z; expect(s.player.state).toBe('ground'); } expect(last).toBeGreaterThan(-48); run(s, 1, () => ({ ...on, jump: true })); expect(s.player.state).toBe('air'); expect(-s.player.vel.z).toBeGreaterThan(11);
    const w = lake({}, () => {}, 100); run(w, 10); while (w.player.p.z > -30 || w.player.skate) run(w, 1, () => on); run(w, 60); expect(w.player.state).toBe('ground');
  });
  it('is only a run to whoever has not learnt it, and off the ice', () => { const s = lake({ gifts: {} }); run(s, 200, () => on); expect(s.player.skate).toBeNull(); const k = lake({}, q => { q.solids[0]!.skin = 'rock'; }); run(k, 200, () => on); expect(k.player.skate).toBeNull(); });
});
