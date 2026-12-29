import { describe, expect, it } from 'vitest';
import avarice, { BACK, SECRET, STONE } from '../../src/levels/avarice.ts';
import { polar } from '../../src/levels/avarice/layout.ts';
import { EXPERT, NOVICE, play } from '../../src/bot/bot.ts';
import { Sim } from '../../src/sim/sim.ts';
import type { Level, RoutePoint } from '../../src/sim/types.ts';

/** A copy of the level that starts somewhere else and goes somewhere else, over the same stone. */
const from = (spawn: { x: number; y: number; z: number }, route: RoutePoint[], end: string): Level => ({ ...avarice, spawn, route, enemies: [], strikes: [], triggers: [{ ...avarice.triggers.find(t => t.id === end)!, after: undefined, actions: [{ do: 'next', level: 'end' }] }] });
const pt = (mode: RoutePoint['mode'], x: number, y: number, z: number): RoutePoint => ({ mode, p: { x, y, z } });

describe('avarice', () => {
  it.each([1, 5, 9, 13, 17])('is finished by the bot on 20 of 20 seeds, four from %i', a => { for (let s = a; s < a + 4; s++) { const r = play(new Sim(avarice, s), EXPERT, s); expect(r.ok, `seed ${s} ${JSON.stringify(r)}`).toBe(true); } });
  it('is no trap: the novice averages at most 3 deaths and always gets out', () => { let d = 0; for (let s = 1; s <= 10; s++) { const r = play(new Sim(avarice, s), NOVICE, s); expect(r.ok, `seed ${s} ${JSON.stringify(r)}`).toBe(true); d += r.deaths; } expect(d / 10).toBeLessThanOrEqual(3); });
  it('lets the hard climb reach the soul on the mast', () => {
    const p = (r: number, a: number, y: number) => polar(r, a, y), a = p(68, 3, 52), b = p(73.5, 3, 59), c = p(73.5, -2, 66);
    const r = play(new Sim(from(a, [pt('climb', b.x, b.y, b.z), pt('climb', c.x, c.y, c.z), pt('run', -10.6, 67, 71.5), pt('climb', -16, 77, 70), pt('interact', SECRET.x, SECRET.y, 65)], 'secret')), EXPERT, 1, 120);
    expect(r.ok, JSON.stringify(r)).toBe(true);
  });
  it('lets the player dive back from the mast to the high road', () => {
    const d = BACK, l = from({ x: -16, y: 77, z: 65 }, [pt('leap', d.x, d.y, d.z), pt('run', polar(68, 10, 52).x, 52, polar(68, 10, 52).z)], 'secret');
    const s = new Sim(l, 1), r = play(s, EXPERT, 1, 12); expect(r.deaths).toBe(0); expect(s.player.p.y).toBeLessThan(53);
  });
  it('cannot be finished without the clash: the last climb is out of reach from the crowds’ terrace', () => { for (const s of STONE.filter(s => s.climb && Math.hypot(s.c.x, s.c.z) > 70 && Math.hypot(s.c.x, s.c.z) < 100 && s.c.z < 0)) expect(s.c.y - s.h.y).toBeGreaterThan(36 + 3.5); });
  it('keeps every fall inside the bowl lethal, so nobody is stranded on the shelf', () => { for (const s of STONE.filter(s => Math.hypot(s.c.x, s.c.z) > 40 && Math.hypot(s.c.x, s.c.z) < 70 && s.c.y > -10)) expect(s.c.y + s.h.y).toBeGreaterThan(-16 + 14.3); });
});
