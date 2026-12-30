import { describe, expect, it } from 'vitest';
import styx, { COURSE, MID, PLACE, SEA } from '../../src/levels/styx.ts';
import scenes from '../../src/story/styx.ts';
import { at } from '../../src/levels/kit.ts';
import { Bot, EXPERT, play } from '../../src/bot/bot.ts';
import { Sim } from '../../src/sim/sim.ts';
import type { Level, RouteMode, RoutePoint } from '../../src/sim/types.ts';

const go = (mode: RouteMode, x: number, y: number, z: number): RoutePoint => ({ mode, p: at(x, y, z) });

describe('styx', () => {
  it('plays every scene on the road, in the order of the poem', () => {
    const s = new Sim(styx, 1), b = new Bot(s), seen: string[] = [];
    while (!s.done && s.time < 900) { if (s.cutscene) { seen.push(s.cutscene); s.endCutscene(); } else s.step(b.think()); }
    expect(seen).toEqual(scenes.map(x => x.id).filter(x => !['styx.kings', 'styx.hymn'].includes(x)));
  });

  it('lets a climber reach the drowned king and get back', () => {
    const { x, y, z } = PLACE.throne, back = at(27, 0.8, -87);
    const secret: Level = { ...styx, spawn: at(24, 0.8, -88), yaw: Math.PI / 2, enemies: [], triggers: [styx.triggers.find(t => t.id === 'king')!, { id: 'x', after: 'styx.kings', zone: { c: back, h: at(3, 2, 3) }, actions: [{ do: 'next', level: 'end' }] }],
      route: [go('run', 17, 1.6, -88), go('run', 11, 2.4, -89), go('climb', 3, 12, -88), go('run', -4.5, 13, -90), go('climb', -5, y, z + 2), go('leap', back.x, back.y, back.z)] };
    expect(Math.abs(x + 5)).toBeLessThan(1);
    const r = play(new Sim(secret, 1), EXPERT, 1, 120); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBe(0);
  });

  it('lets a leaper reach the one who sings on the bow, and come back by the same stumps', () => {
    const { x, y, z } = PLACE.bow, out: Level = { ...styx, spawn: at(98, 8, -179), yaw: -Math.PI / 2, enemies: [], triggers: [styx.triggers.find(t => t.id === 'hymn')!, { id: 'x', after: 'styx.hymn', zone: { c: at(98, 9, -179), h: at(3, 2, 3) }, actions: [{ do: 'next', level: 'end' }] }],
      route: [go('run', 103, 8, -178.6), go('run', 109, 6.8, -177), go('run', 114.6, 6.2, -171.5), go('run', 118.6, 6.8, -165), go('run', x, y, z), go('run', 118.6, 6.8, -165), go('run', 114.6, 6.2, -171.5), go('run', 109, 6.8, -177), go('climb', 103, 8, -178.6), go('run', 98, 8, -179)] };
    const r = play(new Sim(out, 1), EXPERT, 1, 120); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBe(0);
  });

  it('opens the road to the tower only when all three chains are cut', () => {
    const s = new Sim(styx, 1), b = new Bot(s), up = () => s.movers.filter(m => m.solid.startsWith('rise:')).filter(m => m.c.y > -9 && m.on).length; let most = 0;
    while (!s.fired.has('tower') && s.time < 400) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); const cut = ['chain1', 'chain2', 'chain3'].filter(c => s.fired.has(c)).length; expect(up()).toBeLessThanOrEqual(cut); most = Math.max(most, cut); }
    expect(most).toBe(3); expect(s.deaths).toBe(0);
  });

  it('settles the listing ship in one plane, and leaves her stern above the mire', () => {
    const s = new Sim(styx, 1), b = new Bot(s); while (!s.fired.has('chain2') && s.time < 400) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); if (!s.fired.has('list')) continue;
      const tops = s.movers.filter(m => m.solid.startsWith('hulk:')).slice(0, 9).map(m => m.c.y + s.world.solid(m.solid)!.h.y), step = tops[1] - tops[0]; for (let i = 1; i < 9; i++) { expect(tops[i] - tops[i - 1]).toBeCloseTo(step, 6); expect(step).toBeLessThan(0.45); } }
    for (let i = 0; i < 60 * 30; i++) s.step({ mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false });
    const top = (i: number) => { const m = s.movers.filter(m => m.solid.startsWith('hulk:'))[i]; return m.c.y + s.world.solid(m.solid)!.h.y; };
    expect(top(0)).toBeLessThan(-1); expect(top(8)).toBeGreaterThan(0.5);
  });

  it('carries the player and those who board her, and stops where Argenti rises and at the far shore', () => {
    const s = new Sim(styx, 1), b = new Bot(s), hull = s.movers.filter(m => m.id.startsWith('run:')), moved = () => Math.round(-236 - hull[0].c.z), stops = new Map<string, number>(); let woken = 0;
    while (!s.done && s.time < 900 && !s.fired.has('quay')) {
      if (s.cutscene) { stops.set(s.cutscene, moved()); s.endCutscene(); continue; } s.step(b.think());
      for (const m of hull) expect(m.c.z - m.prev.z).toBeCloseTo(hull[0].c.z - hull[0].prev.z, 9);
      // Whoever is thrown over the side is no longer carried. Phlegyas's stand ends 13.05 m behind her middle.
      for (const e of s.enemies) if (['e', 'e2'].includes(e.spawn.group) && !['dormant', 'dead', 'fall', 'launch'].includes(e.state)) { woken++; expect(Math.abs(e.p.z - hull[0].c.z), e.id).toBeLessThan(13); expect(Math.abs(e.p.x - hull[0].c.x)).toBeLessThan(6); }
    }
    expect(stops.get('styx.argenti')).toBe(MID); /* She lies 3.5 m nearer than the shore was moved, so that a plain jump reaches it and no leap of faith is asked for. */ expect(moved()).toBe(Math.round(-COURSE.at(-1)!.z)); expect(moved()).toBeGreaterThan(SEA); expect(woken).toBeGreaterThan(60);
  });

  it('marks every leap of faith: each falls a long way, and there is one for each place where he must let go', () => {
    expect(styx.leaps).toHaveLength(3); for (const l of styx.leaps) expect(l.zone.c.y - l.zone.h.y, JSON.stringify(l.to)).toBeGreaterThan(l.to.y + 20);
  });

  it('runs on without him once the chain is let go, lies off for him, and never leaves him stranded', () => {
    const s = new Sim(styx, 1), b = new Bot(s), hull = s.movers.find(m => m.id.startsWith('run:'))!, idle = { mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false };
    while (!s.fired.has('letgo') && s.time < 900) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); }
    expect(s.player.on?.id.startsWith('boat')).toBeFalsy(); for (const e of s.enemies) if (e.spawn.group === 'e4') e.state = 'dead'; const from = hull.c.z; for (let i = 0; i < 60 * 12; i++) { s.player.hp = 100; s.step(idle); if (s.player.state === 'dead') break; }
    expect(from - hull.c.z).toBeGreaterThan(30); const lies = hull.c.z; for (let i = 0; i < 60 * 10; i++) { s.player.hp = 100; s.step(idle); } expect(hull.c.z).toBe(lies);
    while (!s.fired.has('aboard2') && s.time < 900) s.step(b.think());
    while (s.player.state !== 'ground') s.step(idle); s.step(idle);
    s.player.p = at(9, 2.9, -355); s.player.state = 'ground'; for (let i = 0, before = s.deaths; i < 60 * 8 && s.deaths === before; i++) { s.player.hp = 100; s.step(idle); }
    expect(s.player.state).toBe('dead'); for (let i = 0; i < 200; i++) s.step(idle);
    expect(s.fired.has('aboard2')).toBe(false); expect(hull.on || !s.fired.has('lieoff')).toBe(true);   // back at the windlass, with the boat still to catch
    const again = new Bot(s); again.i = b.i - 2; while (!s.fired.has('quay') && s.time < 900) { if (s.cutscene) s.endCutscene(); else s.step(again.think()); } expect(s.fired.has('away')).toBe(true);
  });

  it('drowns whoever stands still in the hull', () => {
    const s = new Sim(styx, 1); s.player.p = at(30, -5.2, -112); s.player.state = 'ground'; for (let i = 0; i < 60 * 8 && !s.deaths; i++) { if (s.cutscene) s.endCutscene(); s.step({ mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false }); }
    expect(s.deaths).toBe(1); expect(s.cause).toBe('mire');
  });

  it('never runs out of enemies after the Furies, and lets them go when Dante shuts his eyes', () => {
    const s = new Sim(styx, 1), b = new Bot(s); while (!s.fired.has('flood') && s.time < 900) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); if (s.fired.has('siege1') && !s.fired.has('flee')) expect(s.world.present('bars:way')).toBe(true); }
    expect(s.world.present('bars:way')).toBe(false);
    const horde = s.enemies.filter(e => e.spawn.group === 'w4'); for (let i = 0; i < 60 * 40; i++) { for (const e of horde) if (e.state !== 'dormant') { e.hp = 0; e.state = 'dead'; } s.player.hp = 100; s.step({ mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false }); }
    expect(s.sieges.find(x => x.id === 'unending')!.on).toBe(true); expect(s.sieges.find(x => x.id === 'unending')!.wave).toBeGreaterThan(8);
    while (!s.done && s.time < 1200) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); }
    expect(s.done).toBe(true); /* looked up afresh: a death puts new foes in place of the old */ expect(s.enemies.filter(e => e.spawn.group === 'w4').every(e => e.state === 'dormant' || e.state === 'dead')).toBe(true);
  });

  it('cannot be ended by fighting: the gate opens only after Dante shuts his eyes', () => {
    const s = new Sim(styx, 1); for (const e of s.enemies) e.state = 'dead';
    s.player.p = at(PLACE.gate.x, 3, PLACE.gate.z); s.player.state = 'ground'; for (let i = 0; i < 30; i++) { if (s.cutscene) s.endCutscene(); s.step({ mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: i % 10 < 3, sense: false }); }
    expect(s.prompt()?.id).not.toBe('exit'); expect(s.done).toBe(false);
  });

  it('gives no way round the chains: with none cut, the road is out of reach under the water', () => {
    const s = new Sim(styx, 1), rise = s.movers.filter(m => m.solid.startsWith('rise:')); expect(rise.length).toBe(3);
    for (const m of rise) expect(m.c.y + s.world.solid(m.solid)!.h.y).toBeLessThan(styx.killY);
    const i = (x: number, z: number) => styx.route.findIndex(r => r.p.x === x && r.p.z === z), go = (mode: 'run' | 'climb', x: number, y: number, z: number) => ({ mode, p: { x, y, z } });
    const route = [...styx.route.slice(0, i(51, -152) + 1), go('run', 60.5, 0.5, -160.5), go('run', 69, -0.8, -166), go('climb', 69.5, 3.4, -174), go('climb', 66, 6.6, -181), go('run', 59.2, 6.6, -183.5), go('run', 53, -1.6, -183), go('run', 45, -1.6, -181), go('run', 37, -1.6, -182), ...styx.route.slice(i(12, -181))];
    const q = new Sim({ ...styx, route }, 1), b = new Bot(q); while (q.time < 260) { if (q.cutscene) q.endCutscene(); else q.step(b.think()); } expect(q.fired.has('tower')).toBe(false);
  });

  it('brings the last of her crew over the stern, where a death elsewhere cannot leave them hanging', () => {
    for (const e of styx.enemies.filter(e => e.group === 'g3')) { const under = styx.solids.filter(s => Math.abs(s.c.x - e.p.x) < s.h.x && Math.abs(s.c.z - e.p.z) < s.h.z && Math.abs(s.c.y + s.h.y - e.p.y) < 0.01); expect(under.length).toBe(1); expect(styx.movers.some(m => m.solid === under[0].id)).toBe(false); }
  });

  it('catches whoever stays under the wall when it opens, and lets go of whoever runs', () => {
    const s = new Sim(styx, 1), b = new Bot(s), idle = { mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false };
    while (!s.fired.has('kindle') && s.time < 900) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); }
    const before = s.deaths; for (let i = 0; i < 60 * 8 && s.deaths === before; i++) s.step(idle); expect(s.cause).toBe('caught'); for (let i = 0; i < 200; i++) s.step(idle); expect(s.fired.has('kindle')).toBe(false);
    while (!s.fired.has('burn') && s.time < 900) s.step(b.think()); expect(s.deaths).toBe(before + 1);
  });

  it('keeps the fire road and the court before the gate apart, and holds the causeway shut until the yard is won', () => {
    const top = (s: typeof styx.solids[number]) => s.c.y + s.h.y, court = styx.solids.find(s => s.id.startsWith('iron') && s.h.x === 18 && s.h.z === 17)!, burn = styx.chases.find(c => c.id === 'burn')!;
    const gap = (s: typeof court) => Math.hypot(Math.max(0, Math.abs(s.c.x - court.c.x) - s.h.x - court.h.x), Math.max(0, Math.abs(s.c.z - court.c.z) - s.h.z - court.h.z));
    const pads = styx.solids.filter(s => s.id.startsWith('iron') && top(s) < 2.9 && top(s) > 0.8 && s.c.x < burn.path[0].x && s.c.x > court.c.x - 8); expect(pads.length).toBeGreaterThan(9); for (const p of pads) expect(gap(p), p.id).toBeGreaterThan(8);
    const s = new Sim(styx, 1), b = new Bot(s); expect(s.isOn('bars:way')).toBe(true); while (!s.fired.has('gate') && s.time < 900) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); if (!s.fired.has('yard2')) expect(s.isOn('bars:way')).toBe(true); } expect(s.fired.has('yard2')).toBe(true);
  });
});
