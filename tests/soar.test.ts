import { describe, expect, test } from 'vitest';
import { Kit, level, at } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type Input } from '../src/sim/types.ts';

const yard = (build: (k: Kit) => void) => { const k = new Kit(); k.slab(0, 0, 0, 60, 60, 2); build(k); k.go('run', 0, 0, -3); return new Sim(level(k, { id: 'arena', title: '', canto: '', mood: { sky: 0, fog: 0, fogDensity: 0, key: 0, keyDir: at(0, 1, 0), ambient: 0, accent: 0, weather: 'none' } as never, spawn: at(0, 0, 0), yaw: 0, killY: -20, ire: false, soar: true }), 1); };
const play = (s: Sim, sec: number, i: Partial<Input> = {}, see: () => void = () => {}) => { for (let n = 0; n < Math.round(sec * 60); n++) { s.step({ ...NO_INPUT, ...i }); see(); } };
const press = (s: Sim, i: Partial<Input> = {}) => { play(s, 1 / 60, i); play(s, 2 / 60, { ...i, jump: true }); };

describe('height', () => {
  test('a second leap takes him about three metres up, and there is no third', () => {
    const s = yard(() => {}), P = s.player; let top = 0; const see = () => { top = Math.max(top, P.p.y); }; play(s, 0.3); press(s); play(s, 0.25, { jump: true }, see); expect(P.air.leap).toBe(true); press(s); expect(P.air.leap).toBe(false); play(s, 0.3, { jump: true }, see); const mid = P.vel.y; press(s); expect(P.vel.y).toBeLessThan(mid); play(s, 1.5, {}, see); expect(top).toBeGreaterThan(2.5); expect(top).toBeLessThan(3.2); expect(P.state).toBe('ground'); expect(P.air.leap).toBe(true); expect(P.hp).toBe(100);
  });
  test('a press just above the floor is kept for the floor', () => { const s = yard(() => {}), P = s.player; play(s, 0.3); press(s); while (P.vel.y > 0 || P.p.y > 0.5) play(s, 1 / 60); press(s); play(s, 0.1); expect(P.air.leap).toBe(true); expect(P.vel.y).toBeGreaterThan(3); });
  test('he runs along a wall, holds his height, and leaps off it to the one across', () => {
    const s = yard(k => { k.wall(1.1, 0, -14, 0.5, 40, 8); k.wall(-5.5, 0, -14, 0.5, 40, 8); }), P = s.player, go = { mz: -1, sprint: true }; play(s, 0.6, go); press(s, go); play(s, 0.15, { ...go, jump: true }); press(s, go); expect(P.air.wall).not.toBeNull(); const y = P.p.y, z = P.p.z; play(s, 0.6, go); expect(P.air.wall).not.toBeNull(); expect(z - P.p.z).toBeGreaterThan(3.5); expect(P.p.y).toBeGreaterThan(y); press(s, go); expect(P.air.wall).toBeNull(); expect(P.vel.x).toBeLessThan(-3); expect(P.air.leap).toBe(true);
    while (P.p.x > -4.2 && P.state === 'air') play(s, 1 / 60, go); press(s, go); expect(P.air.wall?.nx).toBeCloseTo(1);
  });
  test('he runs up a wall to a lip four and a half metres high', () => { const s = yard(k => { k.slab(0, 4.5, -10, 10, 6, 4.5); }), P = s.player, go = { mz: -1, sprint: true }; play(s, 0.4, go); let up = false; for (let n = 0; n < 300 && P.p.y < 4.4; n++) { const near = P.p.z < -5.2; play(s, 1 / 60, { ...go, jump: near && n % 6 < 2 }); up ||= !!P.air.wall; } expect(up).toBe(true); play(s, 0.5); expect(P.p.y).toBeCloseTo(4.5); expect(P.state).toBe('ground'); });
  test('a wall lets go of him when he lets go of the stick, and cannot be run twice in one flight', () => { const s = yard(k => { k.wall(1.1, 0, -14, 0.5, 40, 12); }), P = s.player, go = { mz: -1, sprint: true }; play(s, 0.6, go); press(s, go); play(s, 0.15, { ...go, jump: true }); press(s, go); expect(P.air.wall).not.toBeNull(); play(s, 0.05); expect(P.air.wall).toBeNull(); press(s, { ...go, mx: 0.3 }); expect(P.air.wall).toBeNull(); });
  /** Along a row of stones beside his way, this wide and this far apart: how long he runs before the wall ends for him, and how many times he can take it in one flight. */
  const row = (wide: number, gap: number, bend = 0) => {
    const s = yard(k => { for (let n = 0; n < 24; n++) k.wall(1.1 - bend * n * n * 0.01, 0, 2 - n * (wide + gap), 0.5, wide, 14); }), P = s.player, go = { mz: -1, sprint: true }; play(s, 0.6, go); press(s, go); play(s, 0.15, { ...go, jump: true }); press(s, go); const z = P.p.z; let far = 0, was = false, times = 0;
    for (let n = 0; n < 200 && P.state === 'air'; n++) { const on = !!P.air.wall; if (on && !was) times++; if (on && times === 1) far = z - P.p.z; was = on; play(s, 1 / 60, { ...go, jump: !on && n % 6 < 2 }); } return { far, times };
  };
  test('one run goes on from stone to stone, along a bend, and over gaps no wider than a stride', () => { for (const r of [row(2, 0), row(2, 0, 0.6), row(1.3, 0.85), row(2, 1.2)]) expect(r.far).toBeGreaterThan(6); expect(row(1.6, 3).far).toBeLessThan(3); });
  test('the next stone of a wall is no new wall', () => { expect(row(2, 0).times).toBeLessThanOrEqual(2); });
});
