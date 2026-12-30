import { describe, expect, it } from 'vitest';
import { CHOIR, GYRE, polar } from '../../src/levels/gate/gyre.ts';
import { STOPS } from '../../src/levels/gate/barge.ts';
import gate, { BARS, LAMPS, PLAN, SECRET, YARDS } from '../../src/levels/gate.ts';
import { INSCRIPTION } from '../../src/levels/gate/inscription.ts';
import { Sim } from '../../src/sim/sim.ts';
import { Bot, EXPERT, NOVICE, play } from '../../src/bot/bot.ts';
import { NO_INPUT, type Level, type RoutePoint } from '../../src/sim/types.ts';
import { at } from '../../src/levels/kit.ts';
import poem from '../../content/poem/longfellow.json';

/** The level cut down to a start, a route and an ending, for testing one stretch. */
const stretch = (from: [number, number, number], yaw: number, route: RoutePoint[], end: RoutePoint, over: Partial<Level> = {}): Level =>
  ({ ...gate, spawn: at(...from), yaw, enemies: [], strikes: [], route, triggers: [{ id: 'x', zone: { c: { ...end.p, y: end.p.y + 1 }, h: at(3, 2, 3) }, actions: [{ do: 'next', level: 'end' }] }], ...over });

describe('gate', () => {
  it.each(Array.from({ length: 20 }, (_, i) => i + 1))('is finished by the expert, seed %i', s => { const r = play(new Sim(gate, s), EXPERT, s); expect(r.ok, JSON.stringify(r)).toBe(true); });
  it('never traps the novice', () => { let deaths = 0; for (let s = 1; s <= 20; s++) { const r = play(new Sim(gate, s), NOVICE, s); expect(r.ok, JSON.stringify(r)).toBe(true); deaths += r.deaths; } expect(deaths / 20).toBeLessThan(3); }, 90000);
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
  // The wheels. `out` and `spill` are the current; every break in either road needs it.
  describe.each([['outer 45', 34, 54, 54, 54], ['outer 144', 134, 54, 154, 54], ['outer 225', 214, 54, 236, 54], ['inner 189', 208, 27, 172, 27], ['spill in', 256, 46, 256, 32], ['spill out', 332, 34, 332, 46]] as const)('wheel gap %s', (_n, a0, r0, a1, r1) => {
    const p = polar(a0, r0), q = polar(a1, r1), end: RoutePoint = { p: q, mode: 'gust' }, l = stretch([p.x, p.y, p.z], Math.atan2(p.x - q.x, p.z - q.z), [end], end);
    it('opens with the current', () => expect(play(new Sim(l), EXPERT, 1, 30)).toMatchObject({ ok: true, deaths: 0 }));
    it('is shut without it', () => expect(play(new Sim({ ...l, winds: [], route: [{ ...end, mode: 'run' }] }), EXPERT, 1, 30).ok).toBe(false));
  });
  it('needs all three chains to climb out of the wheels, in any order', () => {
    const top = at(GYRE.x + 2, -22, GYRE.z), i0 = gate.route.findIndex(r => r.p.y === -41 && r.mode === 'climb'), i1 = gate.route.findIndex(r => r.p.y === -22), route = [{ p: at(GYRE.x + 10.8, GYRE.y, GYRE.z + 10.8), mode: 'run' as const }, ...gate.route.slice(i0 - 1, i1 + 1)];
    for (const on of [[1, 2, 3], [3, 1, 2], [2, 3], [1, 3], [1, 2]]) {
      const l = stretch([GYRE.x - 10.8, GYRE.y, GYRE.z + 10.8], 0, route, { p: top, mode: 'climb' }); l.triggers = [...l.triggers, { id: 'loose', actions: on.map(n => ({ do: 'switch' as const, id: `net${n}`, on: true })) }];
      const s = new Sim(l); expect(play(s, EXPERT, 1, 60).ok, on.join()).toBe(on.length === 3);
    }
  });
  it('lets the low road reach the first chain too', () => {
    const go = (mode: RoutePoint['mode'], a: number, r: number, y: number = GYRE.y): RoutePoint => ({ p: polar(a, r, y), mode }), p = polar(24, 54), end = go('run', 97, 67, -28);
    expect(play(new Sim(stretch([p.x, p.y, p.z], 0, [go('gust', 55, 54), go('run', 74, 58), go('climb', 75, 66, -28), go('run', 86, 67, -28.6), end], end)), EXPERT, 1, 60).ok).toBe(true);
  });
  it('has a hard secret over the wheel, shut in still air, with a way back', () => {
    const p = polar(86, 67, -28.6), e = CHOIR[CHOIR.length - 1], l = stretch([p.x, p.y, p.z], Math.PI, CHOIR, e);
    expect(play(new Sim(l), EXPERT, 1, 60).ok).toBe(true); expect(play(new Sim({ ...l, winds: [], route: CHOIR.map(c => ({ ...c, mode: c.mode === 'gust' ? 'run' : c.mode })) }), EXPERT, 1, 60).ok).toBe(false);
    const s = new Sim({ ...gate, spawn: e.p, enemies: [], strikes: [], triggers: [] }); for (let i = 0; i < 400; i++) s.step({ ...NO_INPUT, jump: i > 20 && i < 24 }); expect(s.deaths).toBe(0); expect(s.player.p.y).toBeCloseTo(-28, 0);
  });
  it('fights the hall over the pit in the hall, every wave of it, whoever walks in and however', () => {
    for (const who of [EXPERT, NOVICE]) {
      const s = new Sim(gate, 1), b = new Bot(s, who, 1), met = new Set<string>(); while (!s.done && s.time < 400 && s.player.p.z > -200) { if (s.cutscene) s.endCutscene(); s.step(b.think()); const p = s.player.p; if (p.y > -47 && p.z < -127 && p.z > -163) for (const e of s.enemies) if (/^[ms]\d/.test(e.id) && e.state === 'dead') met.add(e.id); }
      expect([...met].sort()).toEqual(gate.enemies.filter(e => /^[ms]\d/.test(e.id)).map(e => e.id).sort());
    }
  });
  it('has a secret that can be climbed to', () => { const e = SECRET[SECRET.length - 1]; expect(play(new Sim(stretch([-10, -44, -140], Math.PI / 2, SECRET, e)), EXPERT, 1, 60).ok).toBe(true); });
  // The bay of the three lamps.
  const lampIds = ['lampW', 'lampN', 'lampC'], light = (s: Sim, i: number) => { s.player.p = { ...LAMPS[i] }; for (let t = 0; t < 40 && !s.fired.has(lampIds[i]); t++) s.step({ ...NO_INPUT, interact: t % 4 === 1 }); };
  it('opens the margin for three lamps, in any order, and for no two', () => {
    for (const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
      const s = new Sim({ ...gate, spawn: LAMPS[order[0]], enemies: gate.enemies.filter(e => e.group === 'bay'), strikes: [] }); for (const e of s.enemies) e.state = 'dead'; for (let t = 0; t < 30; t++) { if (s.cutscene) s.endCutscene(); s.step(NO_INPUT); }
      order.forEach((i, n) => { light(s, i); for (let t = 0; t < 5; t++) s.step(NO_INPUT); expect(s.fired.has(lampIds[i]), order.join()).toBe(true); expect(s.hidden.has(BARS), `${order} after ${n + 1}`).toBe(n === 2); });
    }
  });
  it('lets the lamp in the heart be lit while a hound that has lost him sleeps on the rim', () => {
    // A hound can vault on to the parapet, lose sight of whoever climbs, and lie there out of reach. The lamp may not wait for it without a word.
    const s = new Sim({ ...gate, spawn: LAMPS[2], enemies: gate.enemies.filter(e => e.group === 'bay'), strikes: [] }); for (const e of s.enemies) { e.state = 'idle'; e.p = at(-112, -45.3, -317); }
    for (let t = 0; t < 30; t++) { if (s.cutscene) s.endCutscene(); s.step(NO_INPUT); } light(s, 2); expect(s.enemies.some(e => e.state !== 'dead')).toBe(true); expect(s.fired.has('lampC')).toBe(true);
  });
  it('shuts the end of the margin until the lamps burn', () => {
    const y = -20, run = (on: boolean) => { const end: RoutePoint = { p: at(-60, PLAN.boat.deck, -334), mode: 'leap' }, l = stretch([-60, y, -290], 0, [{ p: at(-60, y, -297), mode: 'run' }, end], end); l.triggers = [...l.triggers, { id: 'b', actions: [{ do: 'switch', id: BARS, on }] }]; return play(new Sim(l), EXPERT, 1, 30).ok; };
    expect(run(false)).toBe(true); expect(run(true)).toBe(false);
    // Not round the wings either: sprint and leap at every angle.
    for (const x of [-66, -60, -54]) for (let a = -80; a <= 80; a += 10) { const l = stretch([x, y, -297], 0, [], { p: at(0, 900, 0), mode: 'run' }), s = new Sim(l), r = a * Math.PI / 180; for (let t = 0; t < 240 && !s.deaths; t++) { s.step({ ...NO_INPUT, mx: Math.sin(r), mz: -Math.cos(r), sprint: true, jump: t % 20 < 3 }); expect(s.player.p.y < -45 && s.player.p.z < -320, `${x} ${a}`).toBe(false); } }
  });
  it('lets nobody climb round the bars, on either side, high or low', () => {
    // Up the flank of the margin for `up` ticks, north along it, then up over the end.
    const round = (x: number, z: number, up: number, open: boolean) => {
      const l = stretch([x, -32, z], 0, [], { p: at(0, 900, 0), mode: 'run' }); l.triggers = [...l.triggers, { id: 'b', actions: [{ do: 'switch', id: BARS, on: !open }] }]; const s = new Sim(l), side = x < -60 ? 1 : -1;
      for (let t = 0; t < 700 && !s.deaths; t++) { s.step({ ...NO_INPUT, mx: t < up || t > up + 420 ? side : side * 0.2, mz: t < up || t > up + 420 ? 0 : -1, jump: t < 6 }); if (s.player.p.z < -300 && s.player.p.y > -31) return true; } return false;
    };
    let ever = false; for (const x of [-51.8, -68.2]) for (const z of [-291, -289]) for (const up of [20, 40, 60, 80, 100]) { expect(round(x, z, up, false), `${x} ${z} ${up}`).toBe(false); ever ||= round(x, z, up, true); }
    expect(ever, 'the climb is real when the bars are gone').toBe(true);
  });
  it('keeps the ferryman away until the lamps burn', () => {
    const s = new Sim({ ...gate, spawn: at(-60, -20, -293), enemies: [], strikes: [] }); for (let t = 0; t < 120; t++) { if (s.cutscene) s.endCutscene(); s.step(NO_INPUT); } expect(s.fired.has('margin')).toBe(false); expect(s.seenScenes.has('gate.charon')).toBe(false);
  });
  it('carries whoever stands on a hulk all the way round the bay', () => {
    const h = gate.movers.find(m => m.id === 'hulk1')!, d = gate.solids.find(q => q.id === h.solid)!, l = stretch([d.c.x, d.c.y + d.h.y, d.c.z], 0, [], { p: at(0, 900, 0), mode: 'run' }); l.triggers = [...l.triggers, { id: 'go', actions: [0, 1, 2, 3].map(i => ({ do: 'switch' as const, id: `hulk${i}`, on: true })) }];
    const s = new Sim(l); let far = 0; while (s.time < 40) { s.step(NO_INPUT); far = Math.max(far, Math.hypot(s.player.p.x - d.c.x, s.player.p.z - d.c.z)); } expect(s.deaths).toBe(0); expect(far).toBeGreaterThan(36);
  });
  // The barge. It is a real thing on a real river: these start from the leap aboard.
  const aboard = (over: Partial<Level> = {}): Level => ({ ...gate, spawn: at(-60, PLAN.boat.deck, -332), route: gate.route.slice(gate.route.findIndex(r => r.mode === 'leap' && r.p.z < -300) + 1), ...over });
  const hull = (s: Sim) => s.movers.find(m => m.id === 'sail0')!;
  it('carries the player over the river, and stops where the story stops it', () => {
    const s = new Sim(aboard(), 1), b = new Bot(s, EXPERT, 1), home = hull(s).c.z, rest: number[] = []; let still = 0;
    while (!s.done && s.time < 400) { if (s.cutscene) s.endCutscene(); s.step(b.think()); const m = hull(s); still = m.on ? 0 : still + 1; if (still === 3) rest.push(m.c.z - home); }
    expect(s.done).toBe(true); expect(rest.map(z => Math.round(z))).toEqual([...STOPS]); expect(s.player.p.z).toBeLessThan(-600);
  });
  it('never sails without both chains loosed and both boardings beaten', () => {
    for (const skip of ['chainW', 'chainE']) { const s = new Sim(aboard({ triggers: gate.triggers.map(t => t.id === skip ? { ...t, interact: undefined, after: 'never' } : t) }), 1), b = new Bot(s, EXPERT, 1); while (!s.done && s.time < 200) s.step(b.think()); expect(s.fired.has('fouled'), skip).toBe(true); expect(s.fired.has('free'), skip).toBe(false); }
  });
  it('is as far across after a death as it was at the checkpoint', () => {
    const s = new Sim(aboard(), 1), b = new Bot(s, EXPERT, 1), dz = () => hull(s).c.z; while (!s.fired.has('cast2')) s.step(b.think()); const at0 = dz(); for (let i = 0; i < 400; i++) s.step(NO_INPUT); expect(dz()).toBeLessThan(at0 - 10);
    s.kill('fall'); let back = 0; for (let i = 0; i < 400 && !back; i++) { s.step(NO_INPUT); if (s.player.state === 'ground') back = dz(); } expect(back).toBeGreaterThan(at0 - 4); expect(s.player.p.y).toBeCloseTo(PLAN.boat.deck, 1);
  });
  it('cannot reach the lantern without the wind', () => {
    const z = -351.5 + STOPS[2], end: RoutePoint = { p: at(-55.8, -41.6, z), mode: 'gust' }, l = (o: Partial<Level>, mode: 'gust' | 'run') => { const x = stretch([-68, PLAN.boat.mast, z], -Math.PI / 2, [{ ...end, mode }], end, o); return { ...x, triggers: x.triggers, movers: gate.movers.map(m => m.id.startsWith('sail') ? { ...m, off: false, mode: 'once' as const, path: [at(0, 0, STOPS[2]), at(0, 0, STOPS[2] - 0.01)] } : m), solids: gate.solids.map(q => q.id === YARDS.stub ? { ...q, off: false } : q.id === YARDS.lashed ? { ...q, off: true } : q) }; };
    expect(play(new Sim(l({}, 'gust')), EXPERT, 1, 30).ok).toBe(true); expect(play(new Sim(l({ winds: [] }, 'run')), EXPERT, 1, 30).ok).toBe(false);
  });
  it('does not let the first leg be waited out', () => {
    const s = new Sim(aboard(), 1), b = new Bot(s, EXPERT, 1); while (!s.fired.has('cast2')) s.step(b.think()); for (let i = 0; i < 60 * 40; i++) { s.step(NO_INPUT); if (s.player.state === 'dead') break; s.player.hp = 100; } expect(s.fired.has('fouled')).toBe(false);
  });
  it('has no way up the after mast from the deck', () => {
    for (const [x, z] of [[-53.5, -352], [-50, -348], [-50, -356], [-47.8, -352]]) { const end: RoutePoint = { p: at(-50, -34, -352), mode: 'climb' }; expect(play(new Sim(stretch([x, PLAN.boat.deck, z], 0, [end], end)), EXPERT, 1, 30).ok, `${x} ${z}`).toBe(false); }
  });
  it('lets the ferryman be answered only in mid-river, once his deckhand is down', () => {
    const t = gate.triggers.find(q => q.id === 'answer')!, up = gate.triggers.find(q => q.id === t.after)!; expect(up).toMatchObject({ cleared: 'crew3', after: 'midriver' }); expect(gate.triggers.filter(q => q.actions.some(a => a.do === 'next' && a.level === 'arena-charon'))).toEqual([t]);
  });
});
