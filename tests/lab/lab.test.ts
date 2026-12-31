import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/levels/index.ts';
import { at, ASHEN, Kit, level, zone } from '../../src/levels/kit.ts';
import type { Level } from '../../src/sim/types.ts';
import { KINDS, PLAYERS } from '../../tools/lab/players.ts';
import { Sim } from '../../src/sim/sim.ts';
import { NO_INPUT } from '../../src/sim/types.ts';
import { Bot } from '../../src/bot/bot.ts';
import { checkpointHasGround, observe, type Run } from '../../tools/lab/observe.ts';
import { problems, spots, standIn, type Pictures } from '../../tools/lab/problems.ts';
import { facts, pace, quiet } from '../../tools/lab/pace.ts';
import { wiring } from '../../tools/lab/wiring.ts';
import { arena as ring, FIGHTS } from '../../tools/combat.ts';
import { affected } from '../../tools/lab/affected.ts';

const exit = (z: number, more = {}) => ({ id: 'x', zone: zone(0, 1, z, 4, 4, 4), actions: [{ do: 'next' as const, level: 'end' }], ...more });
const build = (k: Kit, l: Partial<Level>) => level(k, { id: 'bad', title: 'Bad', canto: '', mood: ASHEN, spawn: at(0, 0, 3), yaw: 0, killY: -10, ...l });
const gap = () => { const k = new Kit(); k.slab(0, 0, 0, 4, 10, 1); k.slab(0, 0, -21, 4, 10, 1); k.go('run', 0, 0, -22); return build(k, { triggers: [exit(-22)] }); };
const arena = (n: number) => { const k = new Kit(); k.slab(0, 0, 0, 30, 60, 1); k.go('fight', 0, 0, -8); k.go('interact', 0, 0, -20); return build(k, { enemies: Array.from({ length: n }, (_, i) => ({ id: `b${i}`, kind: 'brute' as const, p: at(i * 2 - n, 0, -9), yaw: Math.PI, group: 'g' })), triggers: [exit(-20, { cleared: 'g', interact: 'Go' }), { id: 'never', zone: zone(0, 90, 0, 1, 1, 1), actions: [] }] }); };
const all = (l: Level, seeds = 3) => KINDS.flatMap(k => Array.from({ length: seeds }, (_, i) => observe(l, k, i + 1, 240)));
const says = (l: Level, runs: Run[], pics?: Pictures) => problems(l, runs, pics).map(p => `${p.severity}: ${p.text}`).join('\n');

describe('the five players', () => {
  it.each(KINDS)('%s finishes the training ground, the same way each time', kind => {
    const a = observe(LEVELS.gym, kind, 4), b = observe(LEVELS.gym, kind, 4);
    expect(a.ok, a.why).toBe(true); expect(a.faults).toEqual([]); expect(b).toEqual(a);
  });
  it('the novice is slow, not blind: it wins most duels the plain novice bot wins', () => {
    let won = 0; for (let s = 1; s <= 30; s++) { const r = observe(ring(FIGHTS.umbra), 'novice', s, 120); if (r.ok && !r.deaths.length) won++; } expect(won).toBeGreaterThan(22);
  });
  it('they really play differently', () => expect(new Set(KINDS.map(k => observe(LEVELS.gym, k, 2).hash)).size).toBe(KINDS.length));
});
describe('the lab catches a bad level', () => {
  it('a gap nobody can cross is broken, and the place is named', () => { const l = gap(), s = says(l, all(l)); expect(s).toMatch(/broken: expert fails 3 of 3 runs near \(/); expect(s).toMatch(/fell out of the world/); });
  it('a slaughter is reported as a death spot with its killer', () => { const l = arena(5), runs = all(l); expect(runs.flatMap(r => r.deaths).length).toBeGreaterThan(0); expect(says(l, runs)).toMatch(/death spot near .*killed by brute/); });
  it('a trigger nobody can reach is named', () => { const l = arena(1); expect(says(l, all(l, 1))).toContain('nobody set off, which is fine for secrets and other answers: never'); });
  it('a crash in the sim is broken, not a crash of the lab', () => { const l = gap(); Object.defineProperty(l, 'winds', { get() { throw new Error('boom'); } }); const r = observe(l, 'expert', 1); expect(r.why).toBe('crash'); expect(says(l, [r])).toContain('broken: crash: boom'); });
  it('an impossible number is broken', () => { const l = gap(); l.winds.push({ zone: zone(0, 0, 0, 99, 99, 99), dir: at(NaN, 0, 0), strength: 1, period: 1, on: 1, phase: 0 }); expect(says(l, [observe(l, 'expert', 1)])).toContain('broken: player state is not a number'); });
});
describe('what bots walk past', () => {
  const field = (l: Partial<Level>) => { const k = new Kit(); k.slab(0, 0, -20, 10, 60, 1); for (const z of [-5, -12, -20, -28, -36]) k.go('run', 0, 0, z); return build(k, l); }, scene = (id: string, shots: object[] = [{}]) => ({ id, shots }) as never;
  it('a checkpoint reached in mid-air is saved on the far side, and can be played on from', () => {
    const k = new Kit(); k.slab(0, 0, 0, 4, 10, 1); k.slab(0, 0, -16, 4, 10, 1); k.go('run', 0, 0, -14);
    const l = build(k, { triggers: [{ id: 'cp', zone: zone(0, 1, -8, 4, 6, 1), actions: [{ do: 'checkpoint' }] }, exit(-20)] }); k.go('run', 0, 0, -20);
    const plain = observe(l, 'expert', 1), drill = observe(l, 'expert', 1, 240, undefined, true); expect(plain.ok).toBe(true); expect(says(l, [plain])).not.toContain('a checkpoint was saved over a drop');
    expect(drill.ok, drill.why).toBe(true); expect(drill.faults).toEqual([]);
  });
  it('checks a moving platform where the checkpoint puts it back, including the missing-platform case', () => {
    const s = new Sim(LEVELS['arena-geryon'], 2), player = new PLAYERS.expert(s, 2);
    for (let tick = 0; tick < 60 * 40; tick++) {
      if (s.cutscene) s.endCutscene();
      if (!s.step(player.think()).some(e => e.t === 'checkpoint')) continue;
      const p = s.checkpoint;
      if (s.world.ground(p.x, p.z, p.y + 0.5)) continue;
      const saved = s.keep()!;
      expect(checkpointHasGround(s, 2)).toBe(true);
      s.keep = () => ({ ...saved, guardians: {} });
      expect(checkpointHasGround(s, 2)).toBe(false);
      s.keep = () => null;
      expect(checkpointHasGround(s, 2)).toBe(false);
      return;
    }
    throw new Error('Never saw Geryon move the platform during a checkpoint tick');
  });
  it('a checkpoint nobody can live at is broken', () => {
    const l = field({ strikes: [{ id: 's', zone: zone(0, 1, -16, 10, 6, 14), every: 0.2, warn: 0.2, radius: 9, damage: 999 }], triggers: [{ id: 'cp', zone: zone(0, 1, -16, 4, 4, 2), actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 's', on: true }] }, exit(-36)] });
    expect(observe(l, 'expert', 1, 240, undefined, true).faults.map(f => f.why)).toContain('dying again and again on return to a checkpoint');
  });
  it('a sound checkpoint survives the drill', () => { const l = field({ triggers: [{ id: 'cp', zone: zone(0, 1, -12, 4, 4, 2), actions: [{ do: 'checkpoint' }] }, exit(-36)] }), d = observe(l, 'expert', 1, 240, undefined, true); expect(d.ok, d.why).toBe(true); expect(problems(l, [observe(l, 'expert', 1)], undefined, d).filter(p => p.severity === 'broken')).toEqual([]); });
  it('an exit that fires at the start is broken', () => { const l = field({ triggers: [{ id: 'x', actions: [{ do: 'next', level: 'end' }] }] }); expect(says(l, [observe(l, 'expert', 1)])).toContain('long before the route does'); });
  it('an exit to nowhere, and missing, empty or doubled scenes, are named', () => {
    const l = field({ triggers: [{ id: 'x', actions: [{ do: 'cutscene', id: 'a' }, { do: 'cutscene', id: 'b' }, { do: 'cutscene', id: 'c' }, { do: 'next', level: 'glutony' }] }] }), w = wiring(l, { lust: [scene('a'), scene('b', [])], dis: [scene('a')] }).join('\n');
    expect(w).toContain('"glutony", which is not a level'); expect(w).toContain('"a" is written 2 times (lust, dis)'); expect(w).toContain('"b" has no shots'); expect(w).toContain('"c" does not exist');
  });
  it('a route that stops before the exit, and wind that never blows, are named without running out the clock', () => {
    expect(observe(field({}), 'expert', 1).why).toBe('the route ends before the exit');
    const k = new Kit(); k.slab(0, 0, 0, 4, 10, 1); k.slab(0, 0, -20, 4, 10, 1); k.go('gust', 0, 0, -20); expect(observe(build(k, { triggers: [exit(-20)] }), 'expert', 1).why).toBe('waited for wind that never came');
  });
  it('a wall stops the wanderer, not the clock', () => { const l = field({ triggers: [exit(-36)] }); l.solids.push({ id: 'w', c: at(0, 5, -16), h: at(9, 6, 1), yaw: 0 }); expect(observe(l, 'wanderer', 1).why).toMatch(/^stuck, but could get back to point/); });
  it('a pit with no way out is a trap', () => { const k = new Kit(); k.slab(0, 0, 0, 8, 10, 7); k.slab(0, -6, -16, 8, 24, 1); for (const x of [-5, 5]) k.slab(x, 4, -14, 2, 50, 11); k.slab(0, 0, -33, 8, 10, 7); for (const z of [-2, -30, -31, -32, -33]) k.go('run', 0, 0, z); expect(observe(build(k, { triggers: [exit(-33)] }), 'novice', 1).why).toMatch(/^trapped, no way back found/); });
  it('a run that ends in a fall is placed where the player last stood', () => { const l = gap(); expect(observe(l, 'expert', 1, 240).end.y).toBeGreaterThan(-1); });
  it('a place that kills only one kind of player is still a death spot', () => {
    const l = field({ triggers: [exit(-36)] }), base = observe(l, 'expert', 1), runs = KINDS.flatMap(kind => Array.from({ length: kind === 'expert' ? 20 : 10 }, (_, i): Run => ({ ...base, kind, seed: i, deaths: kind === 'novice' ? [{ p: at(0, 0, -9), time: 1, point: 1, why: 'w' }] : [] })));
    expect(says(l, runs)).toContain('death spot near (0, 0, -9)');
  });
  it('the sprinter returns for the fight that locks the road, not for the first one it skipped', () => {
    const foe = (id: string, z: number) => ({ id, kind: 'umbra' as const, p: at(4, 0, z), yaw: 0, group: id });
    const l = field({ enemies: [foe('spare', -8), foe('key', -24)], triggers: [{ id: 'bonus', cleared: 'spare', zone: zone(0, 1, -5, 4, 4, 4), actions: [] }, exit(-36, { cleared: 'key' })] }), r = observe(l, 'sprinter', 1);
    expect(r.ok, r.why).toBe(true); expect(r.fired).not.toContain('bonus');
  });
  it('the wanderer remembers a checkpoint it crossed while straying', () => {
    const l = field({ triggers: [exit(-36)] }), sim = new Sim(l, 1), old = new Bot(sim); old.think(); old.i = 3; Object.defineProperty(sim, 'checkpoint', { value: at(3, 0, -20) }); // crossed while the bot was not looking
    const b = new Bot(sim).resume(old, 2); b.think(); sim.player.state = 'dead'; b.i = 4; b.think(); expect(b.i).toBe(2);
  });
  it('a bot that takes over does not count an old victory as new and skip ahead', () => {
    const l = field({ triggers: [exit(-36)] }), sim = new Sim(l, 1), old = new Bot(sim); Object.defineProperty(sim.guardians, 'all', { value: [{ won: true }] }); Object.defineProperty(sim.guardians, 'advise', { value: () => null });
    sim.player.p = at(0, 0, -30); old.think(); const b = new Bot(sim).resume(old, 1); b.think(); expect(b.i).toBe(1);
  });
  it('the wanderer does not hang for good on a wall it strays onto', () => {
    const l = field({ triggers: [exit(-36)] }); l.solids.push({ id: 'cliff', c: at(0, 10, -45), h: at(9, 10, 1), yaw: 0, climb: true });
    const sim = new Sim(l, 1), w = new PLAYERS.wanderer(sim, 1), inside = w as unknown as { mode: string; t: number; until: number }; sim.player.p = at(0, 0, -43.6);
    for (let i = 0; i < 90 && sim.player.state !== 'climb'; i++) sim.step({ ...NO_INPUT, mz: -1, sprint: true, jump: i % 20 < 2 }); expect(sim.player.state).toBe('climb');
    for (let i = 0; i < 90; i++) sim.step({ ...NO_INPUT, mz: -1, sprint: true }); expect(sim.player.p.y).toBeGreaterThan(3);
    w.bot.i = 4; inside.mode = 'stray'; inside.t = 0; inside.until = 1; for (let i = 0; i < 600 && !sim.done; i++) sim.step(w.think()); expect(sim.done).toBe(true);
  });
  it('the sprinter sees a prompt that waits for a fight it has won', () => {
    const l = field({ enemies: [{ id: 'e', kind: 'umbra', p: at(0, 0, -14), yaw: 0, group: 'g' }], triggers: [{ id: 'lever', zone: zone(0, 1, -36, 4, 4, 4), cleared: 'g', interact: 'Pull', actions: [] }, exit(-44, { after: 'lever' })] }); l.route.at(-1)!.mode = 'interact'; l.route.push({ p: at(0, 0, -44), mode: 'run' });
    const r = observe(l, 'sprinter', 1, 240), pl = new PLAYERS.sprinter(new Sim(l, 1), 1), s = (pl as unknown as { sim: Sim; view: Sim }); expect(r.ok, r.why).toBe(true); expect(r.kills).toBe(1);
    for (const e of s.sim.enemies) e.state = 'dead'; expect(s.view.enemies).toEqual([]); s.sim.player.p = at(0, 0, -36); expect(s.view.prompt()?.id).toBe('lever');
  });
  it('the sprinter goes for the fight that calls up the one it needs', () => {
    const foe = (id: string, z: number, dormant = false) => ({ id, kind: 'umbra' as const, p: at(4, 0, z), yaw: 0, group: id, dormant });
    const l = field({ enemies: [{ ...foe('first', 5), yaw: Math.PI }, foe('second', 3, true), { ...foe('high', -34), p: at(7, 12, -34) }], triggers: [{ id: 'call', cleared: 'first', actions: [{ do: 'spawn', group: 'second' }] }, { id: 'side', cleared: 'high', zone: zone(0, 1, 5, 2, 2, 2), actions: [] }, exit(-36, { cleared: 'second' })] }); l.solids.push({ id: 'roost', c: at(7, 11, -34), h: at(2, 1, 2), yaw: 0 }); const r = observe(l, 'sprinter', 1, 240); // someone out of reach overhead is no use
    expect(r.ok, r.why).toBe(true); expect(r.fired).toContain('call'); expect(r.kills).toBe(2);
  });
  it('the sprinter leaves an optional fight alone and returns for a gate', () => {
    const foes = (z: number) => [{ id: 'e', kind: 'umbra' as const, p: at(4, 0, z), yaw: 0, group: 'g' }], free = observe(field({ enemies: foes(-14), triggers: [exit(-36)] }), 'sprinter', 1), held = observe(field({ enemies: foes(-14), triggers: [exit(-36, { cleared: 'g' })] }), 'sprinter', 1);
    expect(free.ok && free.kills === 0).toBe(true); expect(held.ok, held.why).toBe(true); expect(held.kills).toBe(1);
  });
});
describe('where there is nowhere to run', () => {
  const boat = () => { const k = new Kit(); k.slab(0, 0, 0, 6, 10, 1); k.slab(0, 0, -60, 6, 10, 1); k.slab(0, 0, -11, 6, 10, 1); return k; };
  it('the sprinter fights aboard a boat that waits for the fight', () => {
    const k = boat(), id = k.solids.at(-1)!.id; k.mover(k.solids.at(-1)!, [at(0, 0, 0), at(0, 0, -38)], { id: 'm', mode: 'once', speed: 5, off: true }); k.go('run', 0, 0, -3); k.route.push({ p: at(0, 0, -49), mode: 'ride', on: id }); k.go('run', 0, 0, -60);
    const r = observe(build(k, { enemies: [{ id: 'e', kind: 'umbra', p: at(0, 0, -13), yaw: Math.PI, group: 'g' }], triggers: [{ id: 'go', cleared: 'g', actions: [{ do: 'switch', id: 'm', on: true }] }, exit(-61)] }), 'sprinter', 1, 240);
    expect(r.ok, r.why).toBe(true); expect(r.kills).toBe(1);
  });
  it('and where it is told to hold a place', () => {
    const k = new Kit(); k.slab(0, 0, 0, 20, 40, 1); k.route.push({ p: at(0, 0, -5), mode: 'wait', until: 'won' }); k.go('run', 0, 0, -16);
    const r = observe(build(k, { enemies: [{ id: 'e', kind: 'umbra', p: at(0, 0, -9), yaw: Math.PI, group: 'g' }], triggers: [{ id: 'won', cleared: 'g', actions: [] }, exit(-17, { after: 'won' })] }), 'sprinter', 1, 240);
    expect(r.ok, r.why).toBe(true); expect(r.kills).toBe(1);
  });
  it('and where the place to hold is a whole deck, however far off its middle is', () => {
    const k = new Kit(); k.slab(0, 0, -20, 20, 90, 1); k.route.push({ p: at(0, 0, -45), mode: 'wait', until: 'won', r: 100 }); k.go('run', 0, 0, -50);
    const l = build(k, { enemies: [-1, 1].map(x => ({ id: `e${x}`, kind: 'umbra', p: at(x * 3, 0, -4), yaw: Math.PI, group: 'g' })), triggers: [{ id: 'won', cleared: 'g', actions: [] }, exit(-50, { after: 'won' })] }), sim = new Sim(l, 1), p = new PLAYERS.sprinter(sim, 1);
    expect((p as unknown as { view: Sim }).view.enemies).toHaveLength(2);
  });
});
describe('pacing', () => {
  it('adds up to the whole run, and names the longest stretch with nothing new', () => {
    const k = new Kit(); k.slab(0, 0, -50, 10, 120, 1); for (const z of [-20, -50, -80, -100]) k.go('run', 0, 0, z);
    const l = build(k, { triggers: [{ id: 'a', zone: zone(0, 1, -20, 9, 4, 2), actions: [{ do: 'objective', text: 'Walk on' }] }, { id: 'b', zone: zone(0, 1, -30, 9, 4, 2), actions: [{ do: 'hint', text: 'Far to go' }] }, { id: 'shrine', zone: zone(40, 1, -30, 1, 1, 1), actions: [{ do: 'cutscene', id: 'nowhere' }] }, exit(-100)] });
    const runs = [observe(l, 'expert', 1), observe(l, 'novice', 1)], p = pace(l, runs), q = quiet(runs[0]);
    expect(p.beats.map(b => b.name)).toEqual(['before any objective', 'Walk on']); expect(p.beats.reduce((n, b) => n + b.secs.expert, 0)).toBeCloseTo(p.time.expert, 0);
    expect(q.from).toBe('hint "Far to go"'); expect(q.to).toBe('the end'); expect(p.secrets).toEqual(['shrine']); expect(facts(p).join(' ')).toContain('No expert or novice died');
  });
  it('a guardian that yields is something new, and is getting further', () => {
    const l = Object.values(LEVELS).find(x => x.guardians?.length)!, r = observe(l, 'expert', 1), id = l.guardians![0].id; expect(r.news.some(n => n.what === `${id}.won`)).toBe(true); expect(new Set(r.news.map(n => n.what)).size).toBe(r.news.length);
  });
});
describe('pictures', () => {
  const ok = observe(LEVELS.gym, 'expert', 1), view = { name: 'point-1', calls: 10, tris: 10, reached: true, spread: 30 };
  const both = [ok, observe(LEVELS.gym, 'novice', 1)]; /* as the lab does it: one player alone may end a fight before the last man has seen him */
  const report = (v: object, errors: string[] = []) => says(LEVELS.gym, both, { level: 'gym', views: [{ ...view, ...v }], errors });
  it('a view on the budget passes and one over it is named', () => { expect(report({ calls: 450 })).toBe(''); expect(report({ calls: 451 })).toContain('point-1 with 451'); expect(report({ tris: 4_100_000 })).toContain('4.10M'); });
  it('shots skipped for time are admitted', () => expect(says(LEVELS.gym, [ok], { level: 'gym', views: [view], errors: [], skipped: ['a 1'] })).toContain('no time to photograph 1 cutscene shots: a 1'));
  it('blank pictures, missed points and page errors are reported', () => { expect(report({ spread: 0.5 })).toContain('almost blank'); expect(report({ reached: false })).toContain('no picture'); expect(report({}, ['TypeError'])).toContain('broken: the page reported: TypeError'); });
});
it('a placeholder is not counted as a proven level', () => { expect(standIn(gap())).toBe(true); expect(standIn(LEVELS.gym)).toBe(false); });
it('nearby marks form one spot and distant ones do not', () => {
  const r = { ...observe(LEVELS.gym, 'expert', 1), deaths: [at(0, 0, 0), at(1, 0, 1), at(50, 0, 0)].map(p => ({ p, time: 0, point: 0, why: 'w' })) };
  expect(spots([r], x => x.deaths).map(s => s.n)).toEqual([2, 1]);
});
it('a change is matched to the levels it can affect', () => {
  expect(affected(['src/levels/lust.ts', 'src/render/props/lust/rocks.ts', 'tests/levels/dis.test.ts', 'docs/PLAN.md'])).toEqual(['lust', 'dis']);
  expect(affected(['docs/PLAN.md', 'CLAUDE.md'])).toEqual([]);
  for (const f of ['src/sim/sim.ts', 'src/levels/kit.ts', 'src/levels/index.ts', 'package.json', 'tools/lab/run.ts']) expect(affected(['docs/a.md', f])).toHaveLength(Object.keys(LEVELS).length);
});
