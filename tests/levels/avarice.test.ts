import { describe, expect, it } from 'vitest';
import avarice, { BACK, CLERKS, SECRET, STONE, YARD } from '../../src/levels/avarice.ts';
import { polar } from '../../src/levels/avarice/layout.ts';
import { Bot, EXPERT, NOVICE, play } from '../../src/bot/bot.ts';
import { Sim } from '../../src/sim/sim.ts';
import { NO_INPUT, type Level, type RoutePoint } from '../../src/sim/types.ts';

/** A copy of the level that starts somewhere else and goes somewhere else, over the same stone. */
const from = (spawn: { x: number; y: number; z: number }, route: RoutePoint[], end: string): Level => ({ ...avarice, spawn, route, enemies: [], strikes: [], triggers: [{ ...avarice.triggers.find(t => t.id === end)!, after: undefined, actions: [{ do: 'next', level: 'end' }] }] });
const pt = (mode: RoutePoint['mode'], x: number, y: number, z: number): RoutePoint => ({ mode, p: { x, y, z } });

describe('avarice', () => {
  it.each([1, 5, 9, 13, 17])('is finished by the bot on 20 of 20 seeds, four from %i', a => { for (let s = a; s < a + 4; s++) { const r = play(new Sim(avarice, s), EXPERT, s); expect(r.ok, `seed ${s} ${JSON.stringify(r)}`).toBe(true); } });
  it('is no trap: the novice averages at most 3 deaths and always gets out', () => { let d = 0; for (let s = 1; s <= 10; s++) { const r = play(new Sim(avarice, s), NOVICE, s); expect(r.ok, `seed ${s} ${JSON.stringify(r)}`).toBe(true); d += r.deaths; } expect(d / 10).toBeLessThanOrEqual(3); });
  it('lets the hard climb reach the soul on the mast', () => {
    const p = (r: number, a: number, y: number) => polar(r, a, y), a = p(68, 3, 52), b = p(73.5, 3, 59), c = p(73.5, -2, 66);
    const r = play(new Sim(from(a, [pt('climb', b.x, b.y, b.z), pt('climb', c.x, c.y, c.z), pt('run', -7.8, 67, 71.5), pt('climb', -13.2, 77, 70), pt('interact', SECRET.x, SECRET.y, 65)], 'secret')), EXPERT, 1, 120);
    expect(r.ok, JSON.stringify(r)).toBe(true);
  });
  it('lets the player dive back from the mast to the high road', () => {
    const d = BACK, l = from({ x: -13.2, y: 77, z: 65 }, [pt('leap', d.x, d.y, d.z), pt('run', polar(68, 10, 52).x, 52, polar(68, 10, 52).z)], 'secret');
    const s = new Sim(l, 1), r = play(s, EXPERT, 1, 12); expect(r.deaths).toBe(0); expect(s.player.p.y).toBeLessThan(53);
  });
  it('cannot be finished without the clash: the last climb is out of reach from the crowds’ terrace', () => { for (const s of STONE.filter(s => s.climb && Math.hypot(s.c.x, s.c.z) > 70 && Math.hypot(s.c.x, s.c.z) < 100 && s.c.z < 0)) expect(s.c.y - s.h.y).toBeGreaterThan(36 + 3.5); });
  it('keeps every fall inside the bowl lethal, so nobody is stranded on the shelf', () => { for (const s of STONE.filter(s => Math.hypot(s.c.x, s.c.z) > 40 && Math.hypot(s.c.x, s.c.z) < 70 && s.c.y > -10)) expect(s.c.y + s.h.y).toBeGreaterThan(-16 + 14.3); });
  it('gives someone who stops for a second after every landing time to outrun the crowd', () => {
    const s = new Sim(avarice, 1), b = new Bot(s, EXPERT, 1); let rest = 0, stops = 0, caught = 0;
    while (s.time < 900 && !s.done) {
      if (s.cutscene) { s.endCutscene(); continue; } const inp = b.think(), hunted = s.chases[0].on, d = s.deaths;
      for (const e of s.step(rest > 0 ? NO_INPUT : inp)) if (hunted && e.t === 'land') { rest = 1; stops++; } rest -= 1 / 60; if (hunted) caught += s.deaths - d;
    }
    expect(s.done).toBe(true); expect(stops).toBeGreaterThan(8); expect(caught).toBe(0);
  });
  it('never catches anyone after the crash, and cannot be left without seeing it', () => {
    const s = new Sim(avarice, 1), b = new Bot(s, EXPERT, 1); while (s.time < 900 && !s.seenScenes.has('avarice-clash')) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); }
    s.endCutscene(); const d = s.deaths; for (let i = 0; i < 900; i++) s.step(NO_INPUT); expect(s.deaths).toBe(d); expect(s.chases[0].on).toBe(false);
    expect(avarice.triggers.find(t => t.id === 'exit')!.after).toBe('avarice-fortune');
  });
  it('lets the player climb from one wheel to the other, to the clerks, and dive to the shore', () => {
    const car = (id: string) => avarice.movers.find(m => m.id === id)!.solid, ride = (id: string, y: number): RoutePoint => ({ mode: 'ride', p: { x: id[0] === 'h' ? 9.5 : 0, y, z: -170 }, on: car(id), r: 1 });
    const l = from({ x: 0, y: 46.55, z: -152 }, [pt('run', 0, 46.55, -154.3), ride('seat0', 52), ride('high4', 74), pt('interact', CLERKS.x, CLERKS.y, CLERKS.z)], 'clerks');
    for (const s of [1, 2, 3]) { const r = play(new Sim(l, s), EXPERT, s, 200); expect(r.ok, JSON.stringify(r)).toBe(true); }
    const sim = new Sim(from({ x: 17, y: 73.6, z: -170 }, [pt('leap', 9, 20, -191), pt('run', 5, 20, -195)], 'clerks'), 1); expect(play(sim, EXPERT, 1, 14).deaths).toBe(0); expect(sim.player.p.y).toBeLessThan(21);
  });
  it('lets the dam be broken in any order', () => {
    for (const o of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
      const l: Level = { ...avarice, spawn: { x: 0, y: 20, z: -189 }, route: [...o.flatMap(i => YARD[i]), pt('run', 0, 20, -228), pt('run', 0, 18.6, -244.5)], triggers: avarice.triggers.map(t => t.id === 'clear' ? { ...t, actions: [{ do: 'next', level: 'end' }] } : t) };
      const r = play(new Sim(l, 1), EXPERT, 1, 200); expect(r.ok, o + JSON.stringify(r)).toBe(true);
    }
  });
});
