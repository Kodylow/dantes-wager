import { expect, test } from 'vitest';
import { DT } from '../../sim/math.ts';
import type { Enemy, Player } from '../../sim/sim.ts';
import { foeNow, heroNow, NOW } from './flow.ts';

const hero = () => ({ state: 'attack', t: 0, still: 0, sinceGuard: 9, sinceDodge: 9, sinceHurt: 9, act: { id: 'l1', t: 0 }, ask: null, hand: null }) as unknown as Player;
/** Two pictures to a tick, as on a screen that shows 120. */
const watch = (ticks: number, step: (i: number) => void, read: () => number) => { const out: number[] = []; for (let i = 0; i < ticks; i++) { NOW.tick++; step(i); for (const on of [0, DT / 2]) { NOW.on = on; out.push(read()); } } return out; };
const steps = (a: number[]) => a.slice(1).map((v, i) => +(v - a[i]!).toFixed(6)), half = +(DT / 2).toFixed(6);

test('a blow moves by the same step in every picture', () => { const p = hero(), l = heroNow(p); expect(new Set(steps(watch(8, () => { p.act!.t += DT; }, () => l.act!.t)))).toEqual(new Set([half])); });
test('a body held at contact does not creep, and goes on from there', () => {
  const p = hero(), l = heroNow(p), a = steps(watch(9, i => { if (i === 3) p.still = 3; else if (p.still) { p.still--; return; } p.act!.t += DT; }, () => l.act!.t)); expect(new Set(a)).toEqual(new Set([half, 0])); expect(a.filter(x => x === 0).length).toBe(6); /* and lets go without a leap */
});
test('a finisher that runs slower than the world is not overshot', () => { const p = hero(), l = heroNow(p); expect(steps(watch(8, () => { p.t += DT * 0.4; }, () => l.t)).slice(2).every(x => Math.abs(x - half * 0.4) < 2e-6)).toBe(true); });
test('a new blow starts at its own beginning', () => { const p = hero(), l = heroNow(p); watch(5, () => { p.act!.t += DT; }, () => l.act!.t); const old = l.act; p.act = { ...p.act!, t: 0 }; NOW.tick++; NOW.on = DT / 2; expect(l.act).not.toBe(old); expect(l.act!.t).toBeCloseTo(DT / 2); expect(l.act).toBe(l.act); });
test('a foe is the same look each time, its clock runs down, and up once it is dead; the sim is untouched', () => {
  const e = { state: 'recover', t: 1, still: 0, act: null } as unknown as Enemy, l = foeNow(e); expect(foeNow(e)).toBe(l); expect(steps(watch(4, () => { e.t -= DT; }, () => l.t)).every(x => x === -half)).toBe(true);
  const was = e.t; e.state = 'dead'; e.t = 0; NOW.tick++; NOW.on = DT / 2; expect(l.t).toBeCloseTo(DT / 2); expect(e.t).toBe(0); expect(was).toBeLessThan(1);
});
test('a speed is drawn between the last two ticks, but a leap is there at once', () => { const p = { ...hero(), vel: { x: 0, y: 0, z: 0 } } as Player, l = heroNow(p), out: number[] = []; for (const y of [0, 0, 1, 8]) { NOW.tick++; p.vel.y = y; for (const k of [0, 0.5]) { NOW.k = k; out.push(l.vel.y); } } expect(out).toEqual([0, 0, 0, 0, 0, 0.5, 8, 8]); });
