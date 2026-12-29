import { describe, expect, it } from 'vitest';
import gate, { PLAN, SECRET } from '../../src/levels/gate.ts';
import { INSCRIPTION } from '../../src/levels/gate/inscription.ts';
import { Sim } from '../../src/sim/sim.ts';
import { EXPERT, NOVICE, play } from '../../src/bot/bot.ts';
import { NO_INPUT, type Level, type RoutePoint } from '../../src/sim/types.ts';
import { at } from '../../src/levels/kit.ts';
import poem from '../../content/poem/longfellow.json';

/** The level cut down to a start, a route and an ending, for testing one stretch. */
const stretch = (from: [number, number, number], yaw: number, route: RoutePoint[], end: RoutePoint, over: Partial<Level> = {}): Level =>
  ({ ...gate, spawn: at(...from), yaw, enemies: [], strikes: [], route, triggers: [{ id: 'x', zone: { c: { ...end.p, y: end.p.y + 1 }, h: at(3, 2, 3) }, actions: [{ do: 'next', level: 'end' }] }], ...over });

describe('gate', () => {
  it('is finished by the expert on 20 seeds', () => { for (let s = 1; s <= 20; s++) { const r = play(new Sim(gate, s), EXPERT, s); expect(r.ok, JSON.stringify(r)).toBe(true); } });
  it('never traps the novice', () => { let deaths = 0; for (let s = 1; s <= 20; s++) { const r = play(new Sim(gate, s), NOVICE, s); expect(r.ok, JSON.stringify(r)).toBe(true); deaths += r.deaths; } expect(deaths / 20).toBeLessThan(3); });
  it('carves the poem, word for word', () => expect(INSCRIPTION).toEqual((poem as Record<string, string[]>)['3'].slice(0, 9).map(l => l.replace(/[“”]/g, ''))));
  // The rule of the circle: every break in the road needs the current. One at a time, so an easy gap cannot hide behind a hard one.
  describe.each(PLAN.lanes.flatMap(l => l.gaps.map(g => [l.dir, g[0], g[1], (l.z0 + l.z1) / 2] as const)))('gap, direction %i, %f to %f', (dir, a, b, z) => {
    const near = dir > 0 ? a : b, far = dir > 0 ? b : a, end: RoutePoint = { p: at(far + dir * 2.5, PLAN.road, z), mode: 'gust' }, l = stretch([near - dir * 6, PLAN.road, z], -dir * Math.PI / 2, [end], end);
    it('opens with the current', () => expect(play(new Sim(l), EXPERT, 1, 30)).toMatchObject({ ok: true, deaths: 0 }));
    it('is shut without it', () => expect(play(new Sim({ ...l, winds: [], route: [{ ...end, mode: 'run' }] }), EXPERT, 1, 30).ok).toBe(false));
  });
  it('carries off whoever stands still in the road', () => { const s = new Sim(stretch([14, PLAN.road, -110], 0, [], { p: at(0, 900, 0), mode: 'run' })); while (!s.deaths && s.time < 40) s.step(NO_INPUT); expect(s.deaths).toBe(1); });
  it('lets the wasps find whoever only drifts, on both straights, and not whoever runs', () => {
    for (const [x, y, z, dir] of [[-36, PLAN.road, -112, 1], [63, PLAN.road, -112, 1], [30, PLAN.road, -182, -1]] as const) for (const run of [false, true]) {
      const s = new Sim(stretch([x, y, z], 0, [], { p: at(0, 900, 0), mode: 'run' }, { strikes: gate.strikes, triggers: [{ id: 'on', actions: [{ do: 'strikes', id: 'hornets', on: true }, { do: 'strikes', id: 'hornets2', on: true }] }] }));
      while (s.time < 4.2 && !s.deaths) s.step({ ...NO_INPUT, mx: run ? dir : 0, sprint: run }); expect(s.player.hp < 100, `${x} ${run}`).toBe(!run);
    }
  });
  it('makes the lee of a stone safe, and the open road beside it not', () => {
    const S = PLAN.stragglers, hp = (x: number, z: number) => { const s = new Sim(stretch([x, S.y, z], 0, [], { p: at(0, 900, 0), mode: 'run' }, { strikes: gate.strikes, triggers: gate.triggers.filter(t => t.id === 'against').map(t => ({ ...t, zone: undefined, actions: t.actions.filter(a => a.do === 'strikes') })) })); while (s.time < 6) s.step(NO_INPUT); return s.player.hp; };
    for (const [x, z] of S.stones) expect(hp(x - 1.5, z)).toBe(100); expect(hp(-90, -220)).toBeLessThan(100);
  });
  it('has a secret that can be climbed to', () => { const e = SECRET[SECRET.length - 1]; expect(play(new Sim(stretch([-10, -44, -140], Math.PI / 2, SECRET, e)), EXPERT, 1, 60).ok).toBe(true); });
  it('lets the ferryman be answered only once the deck is held', () => {
    const held = new Set(['crew3']), only = (keep: boolean) => { const s = new Sim({ ...gate, spawn: at(-60, PLAN.boat.castle, -376) }); if (keep) for (const e of s.enemies) if (held.has(e.spawn.group)) { e.state = 'dead'; e.hp = 0; } return s; };
    for (const keep of [false, true]) { const s = only(keep); for (let i = 0; i < 200; i++) { if (s.cutscene) s.endCutscene(); s.step({ ...NO_INPUT, interact: i % 20 < 2 }); } expect(s.seenScenes.has('gate.swoon')).toBe(keep); }
  });
});
