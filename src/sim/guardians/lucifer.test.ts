import { describe, expect, it } from 'vitest';
import { NO_INPUT, type Input } from '../types.ts';
import { DT } from '../math.ts';
import { ARENAS } from './arenas.ts';
import { GuardedSim } from './index.ts';
import type { LuciferSpec } from './types.ts';
import type { Lucifer } from './lucifer.ts';
import { GuardianBot, trial } from './trial.ts';

const start = () => { const s = new GuardedSim(ARENAS.lucifer); return { s, g: s.guardians.all[0] as Lucifer, P: () => s.player }; };
const run = (s: GuardedSim, secs: number, i: Partial<Input> = {}) => { for (let k = 0; k < secs / DT; k++) s.step({ ...NO_INPUT, ...i }); };
/** Bot-plays until the player is on his flank and the wind is about to be `phase`. */
const onFlank = (phase: string) => { const o = start(), b = new GuardianBot(o.s); let k = 0; while (!(o.P().state === 'climb' && o.P().p.y < -5 && o.g.phase === phase && o.g.wind === (phase === 'wind' ? 1 : 0)) && k++ < 9000) o.s.step(b.think()); expect(k).toBeLessThan(9000); return o; };

describe('Lucifer', () => {
  // Nothing here is random, so what varies is the clock.
  const other = (i: number) => { const l = ARENAS.lucifer, g = l.guardians![0] as LuciferSpec; return { ...l, guardians: [{ ...g, clock: { still: 4 + (i % 5) * 0.7, opening: 1.6 + (i % 3) * 0.4, wind: 2 + (i % 4) * 0.5 } }] }; };
  it('is climbed by the expert whatever the clock', () => { for (let i = 1; i <= 20; i++) { const r = trial(other(i), i); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBeLessThanOrEqual(1); } });
  it('is climbed by most novices', () => { let n = 0; for (let i = 1; i <= 10; i++) n += +trial(other(i), i, { skill: 0.45, aggression: 0.6 }).ok; expect(n).toBeGreaterThanOrEqual(8); });
  it('replays exactly', () => expect(trial(ARENAS.lucifer, 3).hash).toBe(trial(ARENAS.lucifer, 3).hash));
  it('carries off whoever stands in the open, and spares whoever shelters', () => {
    for (const [x, z, moved] of [[8, 10, true], [0, 15.6, false]] as const) { const { s, g, P } = start(); P().p = { x, y: 0, z }; while (g.phase !== 'wind') s.step(NO_INPUT); const z0 = P().p.z; run(s, 2); expect(P().p.z - z0 > 5, `${x}`).toBe(moved); }
  });
  it('throws the climber who moves in the wind, and keeps the one who holds fast', () => {
    const a = onFlank('wind'); run(a.s, 1); expect(a.P().state).toBe('climb');
    const b = onFlank('wind'), c = b.P().climb!; run(b.s, 1, { mx: c.nx, mz: c.nz }); expect(b.P().state).not.toBe('climb');
  });
  it('changes the player’s place only when the picture is upside down, and leaves them holding on', () => {
    const o = start(), b = new GuardianBot(o.s); let last = 0, jumps = 0, k = 0, x = 0;
    while (!o.g.turned && k++ < 60 * 200) { last = o.s.guardians.camera?.roll ?? 0; x = o.P().p.x; o.s.step(b.think()); if (Math.abs(o.P().p.x - x) > 50) { jumps++; expect(last).toBeGreaterThan(3.1); } }
    expect(jumps).toBe(1); run(o.s, 1); expect(o.P().state).toBe('climb'); expect(o.P().p.x).toBeGreaterThan(150);
  });
  it('can leave the rolling to the level: the player stays put and upright', () => {
    const l = ARENAS.lucifer, spec = l.guardians![0] as LuciferSpec, s = new GuardedSim({ ...l, guardians: [{ ...spec, turn: { ...spec.turn, zone: { c: { x: 8, y: 1, z: 25 }, h: { x: 3, y: 2, z: 3 } }, world: true, seconds: 7, dist: 24 } }] }), g = s.guardians.all[0] as Lucifer;
    s.player.p = { x: 8, y: 0, z: 25 }; run(s, 0.2); const p = { ...s.player.p }; run(s, 0.1, { interact: true }); let far = 0, last = 0;
    for (let k = 0; k < 8 / DT; k++) { s.step(NO_INPUT); const c = s.guardians.camera; expect(c?.roll ?? 0).toBe(0); far = Math.max(far, c?.dist ?? 0); expect(g.rolled).toBeGreaterThanOrEqual(last); last = g.rolled; expect(Math.hypot(s.player.p.x - p.x, s.player.p.y - p.y, s.player.p.z - p.z)).toBeLessThan(0.2); }
    expect(far).toBeCloseTo(24, 0); expect(g.rolled).toBe(1); expect(s.fired.has('lucifer.turned')).toBe(true); expect(s.player.state).toBe('ground');
  });
  describe('as a labour, with the way barred', () => {
    const bar = { c: { x: 8, y: 1, z: 31 }, h: { x: 4, y: 2, z: 0.4 } };
    const held = (b?: typeof bar) => { const l = ARENAS.lucifer, spec = l.guardians![0] as LuciferSpec, s = new GuardedSim({ ...l, guardians: [{ ...spec, turn: { ...spec.turn, zone: { c: { x: 8, y: 1, z: 25 }, h: { x: 3, y: 2, z: 3 } }, world: true, seconds: 6, hold: true, bar: b } }] }), g = s.guardians.all[0] as Lucifer; Object.assign(s.player.p, { x: 8, y: 0, z: 25 }); run(s, 0.2); return { s, g }; };
    it('goes on while held, sinks a third as fast, and sets you free at nothing', () => {
      const { s, g } = held(); expect(s.prompt()?.interact).toBe('Hold to turn round'); run(s, 3, { interact: true }); const a = g.rolled; expect(a).toBeCloseTo(0.5, 1); expect(s.prompt()?.interact).toBe('Hold to turn round');
      run(s, 3); expect(a - g.rolled).toBeCloseTo(1 / 6, 2); run(s, 1, { interact: true }); expect(g.rolled).toBeCloseTo(0.5, 1); run(s, 10); expect(g.rolled).toBe(0); expect(g.turned).toBe(false); expect(s.guardians.riding).toBe(false); const z = s.player.p.z; run(s, 0.5, { mz: -1 }); expect(s.player.p.z).toBeLessThan(z - 0.5);
      Object.assign(s.player.p, { x: 8, y: 0, z: 25 }); run(s, 0.2); run(s, 6.2, { interact: true }); expect(g.turned).toBe(true); expect(s.fired.has('lucifer.turned')).toBe(true); expect(g.rolled).toBe(1);
    });
    it('keeps the bar until the turn is whole, and puts it back if a death undoes it', () => {
      const { s, g } = held(bar), id = 'lucifer.bar0'; expect(s.world.present(id)).toBe(true); run(s, 5.8, { interact: true }); expect(s.world.present(id)).toBe(true); run(s, 1.2, { interact: true }); expect(g.turned).toBe(true); expect(s.world.present(id)).toBe(false);
      s.guardians.kill(); run(s, 4); expect(g.turned).toBe(false); expect(s.world.present(id)).toBe(true);
    });
    it('is held by the bot', () => { const l = ARENAS.lucifer, spec = l.guardians![0] as LuciferSpec, r = trial({ ...l, guardians: [{ ...spec, turn: { ...spec.turn, hold: true } }] }); expect(r.ok, JSON.stringify(r)).toBe(true); });
  });
  it('asks for the turn again only after a fall to a checkpoint from before it', () => {
    for (const saved of [false, true]) { const { s, g, P } = start(), b = new GuardianBot(s); while (!g.turned) s.step(b.think()); run(s, 1); if (saved) { P().climb = null; P().state = 'air'; Object.assign(P().p, s.level.spawn); s.level = { ...s.level, triggers: [{ id: 'cp2', actions: [{ do: 'checkpoint' }] }] }; run(s, 0.3); } P().climb = null; P().state = 'air'; P().p.y = -60; const d = s.deaths; run(s, 2); expect(s.deaths).toBeGreaterThan(d); expect(g.turned).toBe(saved); }
  });
  it('is not passed by standing still', () => expect(trial(ARENAS.lucifer, 1, undefined, 60, () => NO_INPUT).ok).toBe(false));
});
