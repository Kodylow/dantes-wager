import { describe, expect, it } from 'vitest';
import avarice, { SECRET, STONE } from '../../src/levels/avarice.ts';
import { polar } from '../../src/levels/avarice/layout.ts';
import { EXPERT, NOVICE, play } from '../../src/bot/bot.ts';
import { Sim } from '../../src/sim/sim.ts';
import type { Level, RoutePoint } from '../../src/sim/types.ts';

/** A copy of the level that starts somewhere else and goes somewhere else, over the same stone. */
const from = (spawn: { x: number; y: number; z: number }, route: RoutePoint[], end: string): Level => ({ ...avarice, spawn, route, enemies: [], strikes: [], triggers: [{ ...avarice.triggers.find(t => t.id === end)!, after: undefined, actions: [{ do: 'next', level: 'end' }] }] });
const pt = (mode: RoutePoint['mode'], x: number, y: number, z: number): RoutePoint => ({ mode, p: { x, y, z } });

describe('avarice', () => {
  it('is finished by the bot on 20 of 20 seeds', () => { for (let s = 1; s <= 20; s++) { const r = play(new Sim(avarice, s), EXPERT, s); expect(r.ok, `seed ${s} ${JSON.stringify(r)}`).toBe(true); } });
  it('is no trap: the novice averages at most 3 deaths and always gets out', () => { let d = 0; for (let s = 1; s <= 10; s++) { const r = play(new Sim(avarice, s), NOVICE, s); expect(r.ok, `seed ${s} ${JSON.stringify(r)}`).toBe(true); d += r.deaths; } expect(d / 10).toBeLessThanOrEqual(3); });
  it('lets the hard climb reach the soul on the mast', () => {
    const p = (r: number, a: number, y: number) => polar(r, a, y), a = p(68, 3, 52), b = p(73.5, 3, 59), c = p(73.5, -2, 66);
    const r = play(new Sim(from(a, [pt('climb', b.x, b.y, b.z), pt('climb', c.x, c.y, c.z), pt('run', -10.6, 67, 71.5), pt('climb', -16, 77, 70), pt('interact', SECRET.x, SECRET.y, 65)], 'secret')), EXPERT, 1, 120);
    expect(r.ok, JSON.stringify(r)).toBe(true);
  });
  it('keeps every fall inside the bowl lethal, so nobody is stranded on the shelf', () => { for (const s of STONE.filter(s => Math.hypot(s.c.x, s.c.z) > 40 && Math.hypot(s.c.x, s.c.z) < 70 && s.c.y > -10)) expect(s.c.y + s.h.y).toBeGreaterThan(-16 + 14.3); });
});
