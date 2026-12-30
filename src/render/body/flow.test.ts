import { expect, test } from 'vitest';
import { DT } from '../../sim/math.ts';
import type { Enemy, Player } from '../../sim/sim.ts';
import { BACK, foeNow, heroNow, NOW, THROUGH } from './flow.ts';

const hero = () => ({ state: 'attack', t: 0, still: 0, sinceGuard: 9, sinceDodge: 9, sinceHurt: 9, act: { id: 'l1', t: 0 }, ask: null, hand: null }) as unknown as Player;
/** Two pictures to a tick, as on a screen that shows 120. */
const watch = (ticks: number, step: (i: number) => void, read: () => number) => { const out: number[] = []; for (let i = 0; i < ticks; i++) { NOW.tick++; step(i); for (const on of [0, DT / 2]) { NOW.on = on; out.push(read()); } } return out; };
const steps = (a: number[]) => a.slice(1).map((v, i) => +(v - a[i]!).toFixed(6)), half = +(DT / 2).toFixed(6);

test('a blow moves by the same step in every picture', () => { const p = hero(), l = heroNow(p); expect(new Set(steps(watch(8, () => { p.act!.t += DT; }, () => l.act!.t)))).toEqual(new Set([half])); });
/** Dante's blow, held for `held` ticks from the fourth on. */
const cut = (held: number, ticks: number) => { const p = hero(), l = heroNow(p), at = watch(ticks, i => { if (i === 3) p.still = held; else if (p.still) { p.still--; return; } p.act!.t += DT; }, () => l.act!.t); return { p, at }; };
test('a blade held at contact is drawn on through the flesh: it never stands, never goes back and never leaps', () => {
  for (const held of [3, 5, 8]) { const { at } = cut(held, held + 14), a = steps(at); for (const x of a) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(half * 1.6); } const inside = at[(3 + held) * 2]! - at[3 * 2]!; expect(inside).toBeGreaterThan(THROUGH * 0.8); expect(inside).toBeLessThan(THROUGH + DT * 1.01); }
});
test('and it has given that time back soon after, so that the blow ends when the sim says', () => { const { p, at } = cut(5, 5 + 5 + Math.ceil(BACK / DT)); expect(at.at(-2)!).toBeCloseTo(p.act!.t, 5); });
test('the body it has met is held still, and goes on from there', () => {
  const e = { state: 'stagger', t: 1, still: 0, act: null } as unknown as Enemy, l = foeNow(e), a = steps(watch(9, i => { if (i === 3) e.still = 3; else if (e.still) { e.still--; return; } e.t -= DT; }, () => l.t)); expect(new Set(a.map(x => x || 0))).toEqual(new Set([-half, 0])); expect(a.filter(x => !x).length).toBe(6);
});
test('a finisher that runs slower than the world is not overshot', () => { const p = hero(), l = heroNow(p); expect(steps(watch(8, () => { p.t += DT * 0.4; }, () => l.t)).slice(2).every(x => Math.abs(x - half * 0.4) < 2e-6)).toBe(true); });
test('a new blow starts at its own beginning', () => { const p = hero(), l = heroNow(p); watch(5, () => { p.act!.t += DT; }, () => l.act!.t); const old = l.act; p.act = { ...p.act!, t: 0 }; NOW.tick++; NOW.on = DT / 2; expect(l.act).not.toBe(old); expect(l.act!.t).toBeCloseTo(DT / 2); expect(l.act).toBe(l.act); });
test('a foe is the same look each time, its clock runs down, and up once it is dead; the sim is untouched', () => {
  const e = { state: 'recover', t: 1, still: 0, act: null } as unknown as Enemy, l = foeNow(e); expect(foeNow(e)).toBe(l); expect(steps(watch(4, () => { e.t -= DT; }, () => l.t)).every(x => x === -half)).toBe(true);
  const was = e.t; e.state = 'dead'; e.t = 0; NOW.tick++; NOW.on = DT / 2; expect(l.t).toBeCloseTo(DT / 2); expect(e.t).toBe(0); expect(was).toBeLessThan(1);
});
test('a speed is drawn between the last two ticks, but a leap is there at once', () => { const p = { ...hero(), vel: { x: 0, y: 0, z: 0 } } as Player, l = heroNow(p), out: number[] = []; for (const y of [0, 0, 1, 8]) { NOW.tick++; p.vel.y = y; for (const k of [0, 0.5]) { NOW.k = k; out.push(l.vel.y); } } expect(out).toEqual([0, 0, 0, 0, 0, 0.5, 8, 8]); });
