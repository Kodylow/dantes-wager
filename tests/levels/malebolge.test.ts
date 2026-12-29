import poem from '../../content/poem/longfellow.json';
import { describe, expect, it } from 'vitest';
import malebolge from '../../src/levels/malebolge.ts';
import { dikeTop, dikeZ, DITCHES, lieId, LIES, SHIP, STOLEN } from '../../src/levels/malebolge/layout.ts';
import { ALESSIO, FONT_BROKEN, FONTS, REEKS, VENEDICO } from '../../src/levels/malebolge/east.ts';
import { ASHES, CLEFT, CLOSED, DROWNED, LOGICIAN, WHIRL } from '../../src/levels/malebolge/west.ts';
import { GRAPPLED, MALEBRANCHE } from '../../src/levels/malebolge/chase.ts';
import { Sim } from '../../src/sim/sim.ts';
import { World } from '../../src/sim/world.ts';
import { EXPERT, NOVICE, play } from '../../src/bot/bot.ts';
import type { Level, RoutePoint, V3 } from '../../src/sim/types.ts';
import { at, SAFE, zone } from '../../src/levels/kit.ts';

const world = new World(malebolge.solids);
/** The same place, entered at `spawn` and left at the end of `route`, with nobody in it. */
const detour = (route: RoutePoint[]): Level => { const e = route[route.length - 1].p, a = route[0].p; return { ...malebolge, spawn: a, route: route.slice(1), enemies: [], strikes: [], triggers: [{ id: 'there', zone: zone(e.x, e.y + 1, e.z, 3, 3, 3), actions: [{ do: 'next', level: 'end' }] }] }; };
const go = (...p: [number, number, number, RoutePoint['mode']?][]): RoutePoint[] => p.map(([x, y, z, mode = 'run']) => ({ p: at(x, y, z), mode }));
const walk = (r: RoutePoint[]) => play(new Sim(detour(r), 1), EXPERT, 1, 90);

describe('malebolge', () => {
  it.each([1, 5, 9, 13, 17])('is finished on 20 of 20 seeds, four from %i', a => { for (let s = a; s < a + 4; s++) { const r = play(new Sim(malebolge, s), EXPERT, s); expect(r.ok, JSON.stringify(r)).toBe(true); } }, 90_000);
  it('is finished by a poor fighter', () => { for (let s = 1; s <= 5; s++) { const r = play(new Sim(malebolge, s), NOVICE, s); expect(r.ok, JSON.stringify(r)).toBe(true); } }, 60_000);
  it('lies only where a true way stands within a leap', () => {
    expect(LIES.length).toBeGreaterThan(8);
    for (const [x, y, z] of LIES) { const own = malebolge.solids.find(s => s.id === lieId(x, z))!; expect(own.lie, own.id).toBeDefined();
      expect(malebolge.solids.some(s => !s.lie && s.h.y < 40 && Math.abs(s.c.y + s.h.y - y) < 8 && Math.hypot(Math.max(0, Math.abs(s.c.x - x) - s.h.x), Math.max(0, Math.abs(s.c.z - z) - s.h.z)) < 7), own.id).toBe(true); }
  });
  it('lets the player who sees through the false exit go on without a fight', () => { const r = play(new Sim(malebolge, 3), EXPERT, 3); expect(r.ok).toBe(true); const e = malebolge.triggers.find(t => t.id === 'exit')!; expect(e.cleared).toBeUndefined(); expect(malebolge.triggers.find(t => t.id === 'false-exit')!.lie).toBe(true); });
  // Out of a bed goes back to the bank you came from. A rib on the far bank would be a way under the set piece.
  it('lets whoever survives a fall climb out of every bed', () => {
    for (const d of DITCHES) for (const [zs, top] of [[d.za, d.outer]]) {
      if (!world.ground((d.x0 + d.x1) / 2, (d.za + d.zb) / 2, d.floor + 0.5)) { expect([2, 5]).toContain(d.n); continue; }
      if (d.n === 6) continue;                                                                    // left by the ruin
      const ribs = malebolge.solids.filter(s => s.climb && Math.abs(s.c.z - zs) < 2.5 && Math.abs(s.c.y + s.h.y - top) < 0.1); expect(ribs.length, `ditch ${d.n} at ${zs}`).toBeGreaterThan(0);
    }
  });
  it('can be left through the ribs after a fall', () => {
    for (const n of [1, 3, 4, 7, 8, 9, 10]) { const d = DITCHES[n - 1], rib = malebolge.solids.find(s => s.climb && s.h.x === 2 && Math.abs(s.c.z - (d.za - 0.5)) < 0.01)!, x = rib.c.x;
      const r = walk(go([x, d.floor, d.za - 6], [x, d.outer, d.za + 0.5, 'climb'], [x, d.outer, d.za + 4])); expect(r.ok, `ditch ${n} ${JSON.stringify(r)}`).toBe(true); }
  });
  it('has a way on from the places where the playtest lab gave up', () => {
    for (const r of [go([-274, -44, -281], [-262, -44, -286], [-245, -44, -287], [-242, -37.5, -294, 'climb']), go([-290, -40, -229], [-300, -40, -243], [-321, -39, -243])]) { const o = walk(r); expect(o.ok, JSON.stringify(o)).toBe(true); }
  });
  it('has a second road over the first ditch', () => expect(walk(go([0, 1.6, -14], [4.5, -1, -21], [8, -2.4, -26.5], [5, -2.6, -32], [6, -4, -40]))).toMatchObject({ ok: true }));
  it('hides Guido behind an honest climb', () => { const r = dikeTop(7); expect(walk(go([-309, r + 8.4, -323.5], [-313, r + 7, -329], [-318.6, r + 13, -334, 'climb'], [-324, r + 14, -330], [-329.4, r + 24, -329, 'climb']))).toMatchObject({ ok: true }); });
  it('gives the Malebranche the ground they ask for', () => {
    const { path, betray, ledge, foot } = MALEBRANCHE, len = (a: number, b: number) => path.slice(a, b).reduce((n, p, i) => n + Math.hypot(path[a + i + 1].x - p.x, path[a + i + 1].z - p.z), 0);
    for (let i = 1; i < path.length; i++) { const d = Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z); expect(d, `leg ${i}`).toBeGreaterThan(5.5); expect(d, `leg ${i}`).toBeLessThan(14.6); expect(path[i].y - path[i - 1].y).toBeLessThan(1.1); }
    for (const p of path) expect(world.ground(p.x, p.z, p.y + 0.4)!.y, JSON.stringify(p)).toBeCloseTo(p.y, 1);
    expect(len(0, betray)).toBeGreaterThan(40); expect(len(0, betray)).toBeLessThan(60); expect(len(betray, path.length - 1)).toBeGreaterThan(150); expect(len(betray, path.length - 1)).toBeLessThan(260);
    expect(ledge.c.y - foot.y).toBeGreaterThan(15); expect(dikeZ(5) - foot.z).toBeGreaterThan(10);
  });
  it('quotes the poem when two of the Ten go into the pitch', () => {
    const lines = (poem as unknown as Record<string, string[]>)['22'].slice(139, 141).join(' ');
    expect(lines.replace(/[^\w ]/g, '').toLowerCase()).toContain(GRAPPLED.replace(/[^\w ]/g, '').toLowerCase());
  });
  it('quotes Venedico', () => { const words = (t: string) => t.replace(/[^\w ]/g, '').toLowerCase(); expect(words((poem as unknown as Record<string, string[]>)['18'][51])).toContain(words(VENEDICO)); });
  it('carries whoever goes with the files, both ways, faster than they can run', () => {
    const lane = (from: V3, to: V3) => { const e = { ...malebolge, spawn: from, route: [{ p: to, mode: 'run' as const }], enemies: [], strikes: [], guardians: [], triggers: [{ id: 'there', zone: zone(to.x, to.y + 1, to.z, 3, 3, 9), actions: [{ do: 'next' as const, level: 'end' }] }] }; return play(new Sim(e, 1), EXPERT, 1, 90).time; };
    const y = DITCHES[0].floor; for (const [a, b, z] of [[-10, 24, -14.5], [28, -30, -28]]) expect(lane(at(a, y, z), at(b, y, z))).toBeLessThan(lane(at(b, y, z), at(a, y, z)) * 0.55);
  });
  it('parts the ninth floor by less than a leap, over a footing that catches', () => {
    expect(CLEFT * 2).toBeLessThan(SAFE.gap); const s = new Sim(malebolge, 1), halves = ['floor-1', 'floor1'].map(id => malebolge.solids.find(q => q.id === id)!), seam = (halves[0].c.x + halves[1].c.x) / 2, top = halves[0].c.y + halves[0].h.y;
    const low = world.ground(seam, halves[0].c.z, top - halves[0].h.y * 2 - 0.05); expect(top - low!.y).toBeLessThan(SAFE.drop); expect(halves.every(q => q.climb)).toBe(true); expect(s.movers.filter(m => m.solid.startsWith('floor')).every(m => !m.on)).toBe(true);
  });
  it('wakes the Malebranche at the truce and leaves them behind at the rim', () => {
    const s = new Sim(malebolge, 1), r = play(s, EXPERT, 1); expect(r.ok).toBe(true);
    for (const f of ['awake', 'betrayed', 'bank', 'won']) expect(s.guardians.has(`malebranche.${f}`), f).toBe(true);
    expect(s.seenScenes.has('malebolge-rim')).toBe(true);
  });
  it('moves the stolen stones so that each pair always has exactly one true stone', () => {
    const s = new Sim(malebolge, 1), pairs = STOLEN.map(([id, x, , z]) => [id, lieId(x, z)]), sound = () => pairs.filter(([t, l]) => s.isOn(t) !== s.isOn(l)).length;
    expect(sound()).toBe(pairs.length); const rows = new Map<number, number>(), count = () => { rows.clear(); for (const [id, x] of STOLEN) rows.set(x, (rows.get(x) ?? 0) + (s.isOn(id) ? 1 : 0)); return [...rows.values()]; };
    expect(count().every(n => n === 1)).toBe(true); const before = STOLEN.map(([id]) => s.isOn(id)); for (const t of malebolge.triggers.filter(t => t.id.startsWith('theft'))) for (const a of t.actions) if (a.do === 'switch') { if (a.on) (s as any).off.delete(a.id); else (s as any).off.add(a.id); }
    expect(sound()).toBe(pairs.length); expect(count().every(n => n === 1)).toBe(true); expect(STOLEN.filter(([id], i) => s.isOn(id) !== before[i]).length).toBeGreaterThanOrEqual(4);
  });
  it('lets the three fonts be broken in any order, and lets nobody out before the last', () => {
    const route = malebolge.route, use = route.flatMap((r, i) => r.mode === 'interact' && r.p.z < -94 && r.p.z > -124 ? [i] : []), start = route.findIndex(r => r.p.z === -107) + 1, legs = use.map((e, i) => route.slice(i ? use[i - 1] + 1 : start, e + 1)); expect(legs).toHaveLength(3);
    // Back to the middle of the field between one font and the next.
    const mid: RoutePoint = { p: at(-10, -28, -101), mode: 'run' }, down: Record<number, RoutePoint[]> = { 0: go([0, -28, -104]), 1: go([33, -28, -103]), 2: go([-39.2, -15, -115.4], [-33.5, -28, -110, 'leap']) }, out = route.slice(route.findIndex(r => r.p.x === -34 && r.p.z === -118)).slice(0, 6), end = out[5].p;
    const run = (order: number[], secs: number) => { const s = new Sim({ ...malebolge, spawn: at(-10, -28, -107), enemies: malebolge.enemies.filter(e => e.group.startsWith('simony')), route: [...order.flatMap(i => [...(i === 1 ? go([25, -28, -102]) : []), ...legs[i], ...down[i], mid]), ...out], triggers: [...malebolge.triggers.filter(t => /^(font|simony)/.test(t.id)), { id: 'there', zone: zone(end.x, end.y + 1, end.z, 3, 3, 3), actions: [{ do: 'next', level: 'x' }] }] }, 1); return play(s, EXPERT, 1, secs); };
    for (const o of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) expect(run(o, 240), o.join()).toMatchObject({ ok: true });
    for (const o of [[], [0, 1], [0, 2], [1, 2]]) expect(run(o, 150).ok, `only ${o.join()}`).toBe(false);
  }, 60_000);
  it('quotes the poem at the fonts', () => { const words = (t: string) => t.replace(/[^\w ]/g, '').toLowerCase(), l = (poem as unknown as Record<string, string[]>)['19']; for (const [n, i] of [[1, 53], [2, 69], [3, 80]]) expect(words(l[i - 1])).toContain(words(FONTS[n])); expect(words(l.slice(18, 20).join(' '))).toContain(words(FONT_BROKEN)); });
  it('brings the thief back from his ashes three times, in the words of the poem', () => {
    const words = (t: string) => t.replace(/[^\w ]/g, '').toLowerCase(), l = (poem as unknown as Record<string, string[]>)['24']; expect(words(l.slice(102, 105).join(' '))).toContain(words(ASHES));
    for (const [a, b] of [['ash1', 'fucci2'], ['ash2', 'fucci3']]) expect(malebolge.triggers.find(t => t.id === a)!.actions).toContainEqual({ do: 'spawn', group: b });
  });
  it('shows no road over the eighth ditch until the honest flame is asked, and sense tells which it is', () => {
    const near = malebolge.triggers.filter(t => t.interact === 'Ask the flame the way'); expect(near.map(t => [t.id, !!t.lie]).sort()).toEqual([['counsel', true], ['liars', true], ['told', false]]);
    expect(malebolge.movers.find(m => m.id === 'told-up')).toMatchObject({ off: true, solid: 'told-step' });
  });
  it('takes the player over the eighth ditch on the ship of Ulysses, and to the bottom if he stays aboard', () => {
    const words = (t: string) => t.replace(/[^\w ]/g, '').toLowerCase(), l = (poem as unknown as Record<string, string[]>)['26']; expect(words(l[138])).toContain(words(WHIRL)); expect(words(l[141])).toContain(words(DROWNED));
    const s = new Sim({ ...malebolge, enemies: [], guardians: [], triggers: malebolge.triggers.map(t => t.id === 'mad' ? { ...t, after: undefined } : t.id.startsWith('won') ? { ...t, cleared: undefined } : t) }, 1), m = s.movers.find(q => q.solid === SHIP.id)!, idle = { mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false };
    const until = (id: string, secs: number) => { for (let n = 0; n < secs * 60 && !s.fired.has(id); n++) { while (s.cutscene) s.endCutscene(); s.step(idle); } return s.fired.has(id); };
    expect(until('moored', 12)).toBe(true); s.step(idle); expect(m.vel.x).toBe(0); s.player.p = at(m.c.x, m.c.y + 0.5, m.c.z);
    expect(until('berth3', 60)).toBe(true); s.step(idle); expect(s.player.on?.id).toBe(SHIP.id); // carried the whole way without a hand on anything
    const deck = m.c.y + 0.5, bank = dikeTop(8); expect(deck - bank).toBeGreaterThan(0); expect(m.c.z - SHIP.wide / 2 - (dikeZ(8) + 7)).toBeLessThan(SAFE.gap); expect(s.deaths).toBe(0);
    for (let n = 0; n < 14 * 60 && !s.deaths; n++) s.step(idle); expect(s.deaths).toBe(1);
  });
  // A critic found both of these.
  it('strands nobody on the bank he came from, and lets a man who does nothing live through a death aboard', () => {
    const quiet = { ...malebolge, enemies: [], guardians: [], triggers: malebolge.triggers.map(t => t.id === 'mad' ? { ...t, after: undefined } : t.id.startsWith('won') ? { ...t, cleared: undefined } : t) }, none = { mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false };
    const tick = (s: Sim, i: typeof none) => { while (s.cutscene) s.endCutscene(); s.step(i); };
    const aboard = (dx: number, dz: number) => { const s = new Sim(quiet, 1), m = s.movers.find(q => q.solid === SHIP.id)!; for (let n = 0; n < 900 && !s.fired.has('moored'); n++) tick(s, none); s.player.p = at(m.c.x + dx, m.c.y + 0.5, m.c.z + dz); return s; }, until = (s: Sim, id: string) => { for (let n = 0; n < 3600 && !s.fired.has(id); n++) tick(s, none); expect(s.fired.has(id), id).toBe(true); };
    for (const from of ['cast1', 'cast2']) for (let wait = 0; wait <= 14; wait += 1) { const s = aboard(0, 0); until(s, from); for (let n = 0; n < wait * 60; n++) tick(s, none); if (s.fired.has('berth3')) continue; for (let n = 0; n < 240 && !s.deaths; n++) tick(s, { ...none, mz: 1, sprint: true, jump: n % 20 < 2 }); expect(s.deaths || s.player.p.z < -318, `${from} ${wait}`).toBeTruthy(); }
    for (const [x, z] of [[-5, -2], [5, 2], [-5, 2], [0, 0]]) for (const push of [1, -1]) { const s = aboard(x, z); until(s, 'aboard'); for (let n = 0; n < 300 && !s.deaths; n++) tick(s, { ...none, mz: push, sprint: true, jump: n % 20 < 2 }); expect(s.deaths).toBe(1); for (let n = 0; n < 600; n++) tick(s, none); expect(s.deaths, `${x},${z}`).toBe(1); }
  });
  it('takes no checkpoint for a won fight in the middle of a fall', () => { for (const t of malebolge.triggers) if (t.actions.some(a => a.do === 'checkpoint') && t.zone && /^cp-ash|^held|^on-deck|^won-/.test(t.id)) expect(t.delay, t.id).toBeUndefined(); for (const id of ['cp-ash2', 'cp-ash3', 'on-deck', 'held1', 'held2', 'won-cherub']) expect(malebolge.triggers.find(t => t.id === id)?.zone, id).toBeDefined(); });
  it('quotes the divided when they rise again', () => { const words = (t: string) => t.replace(/[^\w ]/g, '').toLowerCase(); expect(words((poem as unknown as Record<string, string[]>)['28'][40])).toContain(words(CLOSED)); });
  it('quotes the poem on the arch, and the cherub', () => { const words = (t: string) => t.replace(/[^\w ]/g, '').toLowerCase(), p = poem as unknown as Record<string, string[]>; expect(words(p['18'][107])).toContain(words(REEKS)); expect(words(p['18'][124])).toContain(words(ALESSIO)); expect(words(p['27'].slice(121, 123).join(' '))).toContain(words(LOGICIAN)); });
  it('kills whoever stands and waits in the breath of the second ditch, and spares whoever climbs', () => {
    const y = 1.4, still = new Sim({ ...malebolge, spawn: at(12.3, y, -65), guardians: [] }, 1); for (let n = 0; n < 40 * 60 && still.player.state !== 'dead'; n++) { if (still.cutscene) { still.endCutscene(); continue; } still.step({ mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false }); }
    expect(still.player.state).toBe('dead');
    for (const seed of [1, 2, 3]) { const i = malebolge.route.findIndex(r => r.p.x === 12.3), s = new Sim({ ...malebolge, spawn: at(12.3, y, -65), route: malebolge.route.slice(i, malebolge.route.findIndex(r => r.p.z === -86.5) + 1), enemies: malebolge.enemies.filter(e => e.group === 'fawn'), triggers: [...malebolge.triggers.filter(t => /reek|fawn/.test(t.id)), { id: 'there', zone: zone(6, -6, -86.5, 6, 6, 6), actions: [{ do: 'next', level: 'end' }] }], guardians: [] }, seed); expect(play(s, EXPERT, seed, 120)).toMatchObject({ ok: true, deaths: 0 }); }
  });
  it('opens the way over the diviners only behind whoever has reached the dead end', () => {
    const s = new Sim(malebolge, 1), up = (id: string) => malebolge.triggers.find(t => t.id === id)!.actions.filter(a => a.do === 'switch').length; for (const id of ['back1', 'back2', 'back3']) expect(up(id)).toBeGreaterThanOrEqual(3);
    expect(s.movers.filter(m => m.mover.id.startsWith('sleep')).every(m => !m.on)).toBe(true);
    // Without the stones that rise, no dead end is within a leap of the next.
    const ends = [[2.6, -153], [31, -146], [1.4, -161]]; for (let i = 1; i < 3; i++) expect(Math.hypot(ends[i][0] - ends[i - 1][0], ends[i][1] - ends[i - 1][1])).toBeGreaterThan(20);
  });
  it('hides Capocchio under a false coin, with a way back up', () => {
    const w = DITCHES[9].floor; expect(LIES.some(([x, y, z]) => x === -280 && y === w + 6 && z === -417)).toBe(true);
    expect(walk(go([-280, w, -417], [-285.5, w - 5, -414.5], [-279, w - 9.5, -406.5], [-276, w - 9.5, -409.6], [-276, w - 9.5, -413], [-272.6, w - 9.5, -413.6], [-272.6, w, -411.3, 'climb'], [-283, w, -410.2], [-288.5, w, -408]))).toMatchObject({ ok: true });
  });
  // A critic found these: hold sprint, tap jump, and see nothing of the set piece.
  it('cannot be rushed past its set pieces', () => {
    const rush = (from: V3, gone: (p: V3) => boolean, secs = 14) => {
      for (let a = -60; a <= 60; a += 7.5) for (const tap of [18, 31]) { const s = new Sim({ ...malebolge, spawn: from, guardians: [] }, 1), mx = Math.sin(a * Math.PI / 180), mz = -Math.cos(a * Math.PI / 180);
        for (let n = 0; n < secs * 60; n++) { if (s.cutscene) { s.endCutscene(); continue; } s.step({ mx, mz, sprint: true, jump: n % tap < 2, attack: false, parry: false, dodge: false, interact: false, sense: false }); if (s.player.state === 'dead') break; if (s.player.state === 'ground' && gone(s.player.p)) return `${a} ${tap} ${JSON.stringify(s.player.p)}`; } }
      return '';
    };
    expect(rush(at(12.3, 1.4, -65), p => p.z < -80 && p.y > -9), 'the arch').toBe(''); expect(rush(at(36, 3.6, -62.5), p => p.z < -80 && p.y > -9), 'round the arch').toBe('');
    expect(rush(at(31, -12, -131), p => p.z < -168.5 && p.y > -17), 'diviners').toBe('');
    expect(rush(at(-328, -32, -353), p => p.z < -388.5 && p.y > -37), 'the ninth floor').toBe('');
    expect(rush(at(-277.6, -41, -404.4), p => p.x < -286 && p.y > -51 && p.z < -420), 'the coins').toBe('');
    expect(rush(at(0, 0, -2), p => p.z < -38 && p.y > -5), 'the high road of the first ditch, which is meant to be quick').not.toBe('');
  }, 60_000);
  it('gives no mover the name of its solid, or a death would hide what it moves', () => { for (const m of malebolge.movers) expect(m.id).not.toBe(m.solid); });
});
