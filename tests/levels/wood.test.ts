import { describe, expect, it } from 'vitest';
import wood, { WOOD } from '../../src/levels/wood.ts';
import scenes from '../../src/story/wood.ts';
import { Sim } from '../../src/sim/sim.ts';
import { EXPERT, play } from '../../src/bot/bot.ts';
import { at } from '../../src/levels/kit.ts';
import { NO_INPUT, type Level, type RoutePoint } from '../../src/sim/types.ts';

const go = (l: Partial<Level>, route: RoutePoint[], limit = 60) => play(new Sim({ ...wood, enemies: [], route, ...l }), EXPERT, 1, limit);
const end = (x: number, y: number, z: number) => ({ id: 'end', zone: { c: at(x, y + 1, z), h: at(3, 2, 3) }, actions: [{ do: 'next' as const, level: 'end' }] });

describe('the dark wood', () => {
  it('the star tree can be climbed from the canopy', () => {
    const r = go({ spawn: at(88, 15, -264.6), yaw: 0, triggers: [end(99.5, 40, -266)] }, [{ p: at(99.5, 40, -266), mode: 'climb' }]);
    expect(r.ok, JSON.stringify(r)).toBe(true);
  });
  const HIGH: RoutePoint[] = [{ p: at(79.3, 23.8, -342.6), mode: 'climb' }, { p: at(75, 24, -345), mode: 'run' }, { p: at(75, 24, -356.5), mode: 'run' }, { p: at(75, 24, -364), mode: 'run' }, { p: at(75.6, 24, -376.4), mode: 'run', r: 0.9 }, { p: at(96, 24.3, -382.7), mode: 'run', r: 0.9 }];
  it('the last of the black pool takes a dash in the air, and a leap that falls short costs a climb, not a life', () => {
    const over = (dash: boolean) => {
      const s = new Sim({ ...wood, enemies: [], spawn: at(2.5, 1.2, -46.9), yaw: 0, triggers: wood.triggers.filter(t => t.id === 'h-short') }, 1); let gone = false, low = 9, i = 0; for (; i < 20; i++) s.step(NO_INPUT);
      for (; i < 60 * 12 && !(s.player.state === 'ground' && s.player.p.z < -57); i++) { const P = s.player, air = P.state === 'air', edge = !gone && P.p.z < -48.4; if (edge) gone = true; s.step({ ...NO_INPUT, mz: -1, sprint: true, jump: gone && (air || i % 20 === 0) || edge, dodge: dash && air && P.vel.y < 0.5 }); low = Math.min(low, P.p.y); }
      return { over: s.player.p.z < -57, low, deaths: s.deaths, hp: s.player.hp, told: s.fired.has('h-short') };
    };
    const a = over(true), b = over(false); expect(a.over).toBe(true); expect(a.low).toBeGreaterThan(-1.4); expect(a.told).toBe(false);
    expect(b.over).toBe(true); expect(b.low).toBeLessThan(-2); expect(b.told).toBe(true); expect(b.deaths).toBe(0); expect(b.hp).toBe(a.hp);
  });
  it('the ravine has two roads, and the high one is quicker', () => {
    const from = { spawn: at(86, 10, -332), yaw: 0, triggers: [end(88, 20, -407)] }, low = go(from, wood.route.slice(wood.route.findIndex(p => p.p.z === -336), wood.route.findIndex(p => p.p.z === -406) + 1)), high = go(from, [...HIGH, { p: at(97, 24, -401), mode: 'run' }, { p: at(90, 20, -408), mode: 'run' }]);
    expect(low.ok, JSON.stringify(low)).toBe(true); expect(high.ok, JSON.stringify(high)).toBe(true); expect(high.time, `${high.time} ${low.time}`).toBeLessThan(low.time);
  });
  it('the greyhound can be reached from the high road, and left by the court, and not found from there', () => {
    const swing = wood.movers.find(m => m.solid === 'swing')!, r = go({ spawn: at(97, 24, -386), triggers: [end(100, 20, -407)] }, [{ p: at(97, 24, -368), mode: 'run' }, { p: at(103, 24.2, -370), mode: 'run', r: 0.8 }, { p: at(107.5, 24.6, -376), mode: 'run', r: 0.8 }, { p: at(109.5, 24.8, -388.4), mode: 'ride', on: swing.solid }, { p: at(109, 25, -397), mode: 'run' }, { p: at(105, 25, -403.6), mode: 'run' }, { p: at(100.5, 20, -407), mode: 'run' }]);
    expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBe(0);
    expect(go({ spawn: at(98, 20, -412), triggers: [end(109, 25, -397)] }, [{ p: at(109, 25, -397), mode: 'climb' }], 20).ok).toBe(false);
  });
  it('nobody can climb back up the way the flight came down', () => {
    const r = go({ spawn: at(-24, 0, 12), yaw: 1.57, triggers: [end(-40, 5, 12)] }, [{ p: at(-40, 5, 12), mode: 'climb' }], 30);
    expect(r.ok).toBe(false);
  });
  it('nobody reaches the leopard, the lion or the wolf', () => {
    for (const [a, b] of [[at(0, 13, -204), at(0, 17.5, -211)], [at(86, 20, -430), at(86, 27, -440)], [at(4, 72, -566), at(4, 76, -580)]]) expect(go({ spawn: a, triggers: [end(b.x, b.y, b.z)] }, [{ p: b, mode: 'climb' }], 30).ok).toBe(false);
  });
  it('a missed leap out of the court costs a climb, not a life', () => {
    const r = go({ solids: wood.solids.filter(s => !/^wall-[23]$/.test(s.id)), movers: [], spawn: at(50.5, 13, -418), yaw: -1.57, triggers: [end(26, 18, -421)] }, [{ p: at(56, 20, -418), mode: 'climb' }, { p: at(41.5, 18.8, -419), mode: 'gust' }, { p: at(26, 18, -421), mode: 'gust' }], 120);
    expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBe(0);
  });
  it('the lion hits whoever stands his ground, and the wolf in front has whoever waits', () => {
    const at0 = (key: string, secs: number) => { const s = new Sim(wood), step = s.step.bind(s); let t = -1, low = 100, cause = ''; s.step = i => { if (t < 0 && !s.fired.has(key)) return step(i); t++; if (t > secs * 60 || cause) return []; const e = step(NO_INPUT); low = Math.min(low, s.player.hp); if (s.player.state === 'dead') cause = s.cause; return e; }; play(s, EXPERT, 1, 500); for (let i = 0; i < secs * 60; i++) s.step(NO_INPUT); return { low, cause }; };
    for (const n of [1, 2, 3]) { const r = at0(`bait-${n}`, 5); expect(r.low, `bait ${n}`).toBeLessThan(80); expect(r.cause).toBe(''); }
    const r = at0('ahead-after', 40); expect(r.cause).toBe('caught');
  });
  it('the way out opens only after Virgil has answered', () => {
    const s = new Sim(wood); while (s.cutscene) s.endCutscene(); s.player.p = at(0, -9, 109);
    expect(s.prompt()).toBeNull();
  });
  it('the way down is shut until Virgil has come, and the short ascent until the shoulder is held', () => {
    const past = (spawn: ReturnType<typeof at>, to: ReturnType<typeof at>) => go({ spawn, triggers: [end(to.x, to.y, to.z)] }, [{ p: to, mode: 'run' }], 20).ok;
    expect(past(at(0, 0, 33), at(0, -1, 50))).toBe(false); expect(past(at(4, 64, -526), at(4, 69, -550))).toBe(false);
  });
  it('the three crowns of the glade can be climbed in any order, and it takes all three', () => {
    // Each climb is the stretch of the route from the glade floor to its dead bough and back down.
    const at0 = wood.route.map((p, i) => p.mode === 'interact' && p.p.z < -230 && p.p.z > -280 ? i : -1).filter(i => i >= 0), down = at0.map(i => wood.route.findIndex((p, j) => j > i && p.mode === 'leap'));
    expect(at0.length).toBe(3); const from = wood.route.findIndex(p => p.mode === 'fight' && p.p.z === -231) + 1, legs = at0.map((_, i) => wood.route.slice(i ? down[i - 1]! + 1 : from, down[i]! + 1));
    const centre: RoutePoint = { p: at(86, -8, -240), mode: 'run', r: 2.5 }, door: RoutePoint = { p: at(86.5, -8, -298), mode: 'run' }, hub = (l: number[]) => l.flatMap(i => [centre, ...legs[i]!, { p: at(82, -8, -260), mode: 'run' as const, r: 2 }, centre]);
    const run = (order: number[]) => go({ spawn: at(86, -8, -234), triggers: [...wood.triggers.filter(t => t.id.startsWith('break-')), end(86.5, -8, -298)] }, [...hub(order), { p: at(87, -8, -272), mode: 'run', r: 2 }, door], 200);
    for (const o of [[0, 1, 2], [2, 1, 0], [1, 2, 0], [0, 2, 1]]) { const r = run(o); expect(r.ok, JSON.stringify([o, r])).toBe(true); }
    for (const o of [[0, 1], [1, 2], [2, 0]]) expect(run(o).ok).toBe(false);
  });
  it('nobody walks round the glade on its walls, and the star tree has a way down', () => {
    const past = end(74.8, 13, -321.8);
    expect(go({ spawn: at(62.2, -0.6, -275.8), triggers: [past] }, [{ p: at(56, -1, -276), mode: 'leap' }, { p: at(53.4, -1, -292), mode: 'run' }, { p: at(72, -8, -300), mode: 'run' }, { p: at(74.8, 13, -321.8), mode: 'climb' }], 40).ok).toBe(false);
    expect(go({ spawn: at(112.4, 6.4, -222.6), triggers: [past] }, [{ p: at(117.5, 7, -224), mode: 'leap' }, { p: at(118, 7, -294.5), mode: 'run' }, { p: at(100, -8, -300), mode: 'run' }, { p: at(74.8, 13, -321.8), mode: 'climb' }], 40).ok).toBe(false);
    const down = go({ spawn: at(99.5, 40, -266), triggers: [end(90, -8, -278)] }, [{ p: at(92, -8, -277), mode: 'leap', r: 2 }, { p: at(90, -8, -278), mode: 'run' }], 30); expect(down.ok, JSON.stringify(down)).toBe(true); expect(down.deaths).toBe(0);
  });
  it('the wolf has whoever stands still, and nobody who runs', () => {
    const s = new Sim({ ...wood, enemies: [], strikes: [] }); while (s.cutscene) s.endCutscene(); s.player.p = at(4, 72, -566);
    for (let i = 0; i < 60 * 12 && s.player.state !== 'dead'; i++) { s.step(NO_INPUT); if (s.cutscene) s.endCutscene(); }
    expect(s.cause).toBe('caught');
    const run = play(new Sim(wood), EXPERT, 3, 900); expect(run.ok).toBe(true); expect(run.deaths).toBe(0);
  });
  it('draws every solid itself, and names every scene for the level', () => {
    expect(WOOD.forms.length).toBe(wood.solids.length); expect(wood.solids.every(s => s.hidden)).toBe(true);
    for (const s of scenes) { expect(s.id.startsWith('wood.')).toBe(true); expect(s.shots.reduce((a, q) => a + q.dur, 0)).toBeLessThan(90); }
  });
});
