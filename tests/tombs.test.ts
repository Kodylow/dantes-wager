import { describe, expect, it } from 'vitest';
import lust from '../src/levels/lust.ts';
import { Bot, EXPERT, NOVICE } from '../src/bot/bot.ts';
import { bedOf, type Tomb } from '../src/sim/breeds/tomb.ts';
import { BREED } from '../src/sim/breeds/moves.ts';
import { T } from '../src/sim/tuning.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type EnemySpawn, type Input, type SimEvent, type Solid } from '../src/sim/types.ts';

/** A floor with open tombs on it, Dante in the middle, and whoever lies in them already out. */
const at = (x: number, y: number, z: number) => ({ x, y, z }), floor: Solid = { id: 'floor', c: at(0, -1, 0), h: at(20, 1, 20), yaw: 0 };
const tomb = (id: string, x: number, z: number, o: Partial<Tomb> = {}): Tomb => ({ id, c: at(x, 0, z), yaw: 0, ...o });
const man = (id: string, x: number, z: number, o: Partial<EnemySpawn> = {}): EnemySpawn => ({ id, kind: 'umbra', p: at(x, 0, z), yaw: 0, group: 'g', dormant: true, ...o });
const yard = (tombs: Tomb[], enemies: EnemySpawn[], spawn = at(0, 0, 0)) => { const s = new Sim({ ...lust, id: 'tombs', spawn, solids: [floor, ...tombs.map(bedOf)], movers: [], winds: [], streams: [], guardians: [], enemies, strikes: [], triggers: [], hazards: [], springs: [], water: [], leaps: [], tombs, killY: -40, route: [] }, 3); s.summon('g'); return s; };
const run = (s: Sim, secs: number, act: (s: Sim, i: number) => Partial<Input> = () => ({}), each?: (s: Sim, ev: SimEvent[]) => void) => { const log: SimEvent[] = []; for (let i = 0; i < secs * 60; i++) { const ev = s.step({ ...NO_INPUT, look: 0, ...act(s, i) }); log.push(...ev); each?.(s, ev); } return log; };
const had = (log: SimEvent[], as: string) => log.filter(e => e.t === 'tomb' && e.as === as).length, one = (o: Partial<EnemySpawn> = {}) => man('e0', 6, 6, { breed: 'entombed', tomb: 't0', ...o });
const fell = (s: Sim, id = 'e0') => { const e = s.enemies.find(e => e.id === id)!; s.fight.slay(e, 'light1', e.hp); return e; };
/** Beside the long side of the first tomb, which stands at 0, -6, facing it. */
const beside = (s: Sim) => { s.player.p = at(-2, 0, -6); s.player.yaw = -Math.PI / 2; s.player.state = 'ground'; };

describe('the Entombed', () => {
  it('climb out again as long as their lid is open, and keep the fight going until then', () => {
    const s = yard([tomb('t0', 0, -6)], [one()]); const e = fell(s), log = run(s, 1); expect(s.groupCleared('g')).toBe(false); expect(s.inCombat).toBe(true); expect(had(log, 'ash')).toBe(1);
    const more = run(s, BREED.entombed.ash + BREED.entombed.stir + BREED.entombed.climb); expect(had(more, 'climb')).toBe(1); expect(e.state).not.toBe('dead'); expect(e.p.y).toBeCloseTo(0, 1); expect(e.p.z).toBeLessThan(-8); /* over the foot */ expect(e.hp).toBeLessThan(T.enemy.umbra.hp);
  });
  it('stay in it once Dante has shut it, with the key or with a strong blow', () => {
    for (const how of ['interact', 'heavy'] as const) { const s = yard([tomb('t0', 0, -6)], [one()]); run(s, 0.2); fell(s); beside(s); if (how === 'interact') expect(s.prompt()?.interact).toBeTruthy(); const log = run(s, 1.5, (_, i) => ({ [how]: i % 30 === 5 })); expect(had(log, 'shut')).toBe(1); run(s, 8); expect(s.groupCleared('g')).toBe(true); expect(s.inCombat).toBe(false); expect(s.prompt()).toBe(null); }
  });
  it('are cut in two by a lid that catches them on the way out', () => {
    const s = yard([tomb('t0', 0, -6)], [one()]); run(s, 0.2); const e = fell(s); while (s.breeds.tombs.all[0].mode !== 'climb') s.step(NO_INPUT); beside(s); const log = run(s, 1.5, (_, i) => ({ interact: i < 3 })); expect(had(log, 'crush')).toBe(1); expect(e.state).toBe('dead'); expect(e.lost).toContain('half'); expect(s.groupCleared('g')).toBe(true);
  });
  it('are mortal like anyone once the lid is shut while they are out', () => {
    const s = yard([tomb('t0', 0, -6)], [one()]); run(s, 0.2); beside(s); run(s, 1.5, (_, i) => ({ interact: i < 3 })); expect(s.breeds.tombs.all[0].mode).toBe('shut'); fell(s); run(s, 8); expect(s.enemies[0].state).toBe('dead'); expect(s.groupCleared('g')).toBe(true);
  });
  it('are beaten back into the fire by a blow on the edge', () => {
    const s = yard([tomb('t0', 0, -6)], [one()]); run(s, 0.2); const e = fell(s); while (s.breeds.tombs.all[0].t < 0.8 || s.breeds.tombs.all[0].mode !== 'climb') s.step(NO_INPUT); e.state = 'stagger'; e.t = 1; const log = run(s, 0.5); expect(had(log, 'beaten')).toBe(1); expect(e.state).toBe('dormant');
  });
  it('have fire enough to throw Dante up out of the mouth, and he comes down unhurt', () => {
    const s = yard([tomb('t0', 0, -6)], [one()]); s.player.p = at(0, 1.15, -6); let top = 0; const log = run(s, 1.4, (q, i) => ({ mx: i > 30 ? 1 : 0 }), q => { top = Math.max(top, q.player.p.y); }); expect(had(log, 'blast')).toBeGreaterThan(0); expect(top).toBeGreaterThan(5); expect(top).toBeLessThan(6.5); expect(s.player.hp).toBe(100);
  });
  it('burn whoever else is thrown in', () => { const s = yard([tomb('t0', 0, -6)], [one(), man('x', 0, -6)]); const x = s.enemies[1]; x.p = at(0, 3, -6); x.state = 'launch'; x.t = 9; x.vy = 0; const log = run(s, 1); expect(had(log, 'fed')).toBe(1); expect(x.state).toBe('dead'); });
  it('lie under open lids again when he wakes, unless they were done with', () => {
    const s = yard([tomb('t0', 0, -6), tomb('t1', 8, -6)], [one(), one({ id: 'e1', tomb: 't1', group: 'h' })]); run(s, 4.5, () => ({}), q => { q.player.hp = 100; }); /* he is out of it by now */ beside(s); run(s, 1.5, (_, i) => ({ interact: i < 3 })); s.kill('fall'); run(s, 6); expect(s.breeds.tombs.all.map(g => g.lid)).toEqual([1, 1]);
  });
  it('stay at rest when the page is closed and opened again', () => {
    const s = yard([tomb('t0', 0, -6), tomb('t1', 8, -6)], [one(), one({ id: 'e1', tomb: 't1', group: 'h' })]); s.level.triggers.push({ id: 'cp', cleared: 'g', actions: [{ do: 'checkpoint' }] }); run(s, 0.2); fell(s); beside(s); run(s, 1.5, (_, i) => ({ interact: i < 3 })); run(s, 4); expect(s.groupCleared('g')).toBe(true); const kept = JSON.parse(JSON.stringify(s.keep()));
    const n = new Sim(s.level, 3); expect(n.resume(kept)).toBe(true); expect(n.groupCleared('g')).toBe(true); expect(n.breeds.tombs.all.map(g => g.lid)).toEqual([0, 1]); expect(n.enemies.filter(e => e.state !== 'dead' && e.spawn.group === 'g').length).toBe(0);
  });
  it('do not have their lids shut on them before they are called', () => { const s = yard([tomb('t0', 0, -6)], [one({ group: 'later' })]); run(s, 0.2); beside(s); expect(s.prompt()).toBe(null); s.summon('later'); run(s, 0.3); beside(s); expect(s.prompt()?.interact).toBeTruthy(); });
  it('go up a wall after him that stops any other man', () => {
    for (const breed of ['entombed', undefined] as const) { const s = yard([tomb('t0', 12, -14)], [one({ breed, tomb: breed && 't0', p: at(0, 0, 4) })], at(0, 0, 0)); const w = new Sim({ ...s.level, solids: [...s.level.solids, { id: 'rim', c: at(0, 2, -8), h: at(8, 2, 5), yaw: 0 }] }, 3); w.summon('g'); run(w, 5, () => ({}), q => { q.player.hp = 100; }); w.player.p = at(0, 4, -5); w.player.state = 'ground'; let up = false; run(w, 10, () => ({}), q => { q.player.hp = 100; q.player.p = at(0, 4, -5); up ||= q.enemies[0].p.y > 3.5; }); expect(up).toBe(breed === 'entombed'); }
  });
  it('burn whoever comes down on the open mouth a second time, and throw him clear', () => {
    const s = yard([tomb('t0', 0, -6)], []); s.player.p = at(0, 1.1, -6); s.player.state = 'ground'; run(s, 5); expect(s.player.hp).toBeLessThan(100); expect(s.player.p.y).toBeCloseTo(0, 1); expect(Math.abs(s.player.p.x)).toBeGreaterThan(1.3);
  });
  it('are put to rest by a good player and by a beginner', () => {
    for (const [who, seed] of [[EXPERT, 1], [NOVICE, 2], [NOVICE, 3]] as const) { const s = yard([tomb('t0', -4, -7), tomb('t1', 4, -7)], [one({ p: at(-3, 0, -2) }), one({ id: 'e1', tomb: 't1', p: at(3, 0, -2) })], at(0, 0, 6)), bot = new Bot(s, who, seed); for (let i = 0; i < 60 * 90 && !s.groupCleared('g'); i++) { if (s.player.state === 'ground' && s.enemies.every(e => e.state === 'dormant')) s.summon('g'); s.step(bot.think()); } expect(s.groupCleared('g')).toBe(true); expect(s.time).toBeGreaterThan(5); }
  });
});

describe('the Far-seer', () => {
  const seer = (z: number) => yard([], [man('e0', 0, z, { kind: 'archer', breed: 'seer', yaw: Math.PI })]);
  it('sends three, one behind the other, and is not where his own come back to', () => {
    const s = seer(-12), log = run(s, 12, q => ({ parry: q.arrows.some(a => !a.returned && Math.hypot(a.p.x - q.player.p.x, a.p.z - q.player.p.z) < 2.2) }), q => { q.player.hp = 100; }); expect(log.filter(e => e.t === 'shoot').length).toBeGreaterThan(3); expect(log.some(e => e.t === 'parry')).toBe(true); expect(had(log, 'foreseen')).toBeGreaterThan(0); expect(log.some(e => e.t === 'hit' && e.target === 'e0' || e.t === 'kill')).toBe(false);
  });
  it('sees nobody at arm\u2019s length: he looses nothing there and strikes about him, slowly, in red', () => {
    const s = seer(-2.4), log = run(s, 10, () => ({}), q => { q.player.hp = 100; q.player.p = at(0, 0, q.enemies[0].p.z + 2.2); q.player.p.x = q.enemies[0].p.x; }); expect(log.some(e => e.t === 'shoot')).toBe(false); expect(log.some(e => e.t === 'windup' && e.move === 'grope' && e.tell === 'red')).toBe(true);
  });
  it('can be reached and cut down', () => { for (const [who, seed] of [[EXPERT, 1], [NOVICE, 2]] as const) { const s = seer(-12), bot = new Bot(s, who, seed); for (let i = 0; i < 60 * 60 && !s.groupCleared('g'); i++) s.step(bot.think()); expect(s.groupCleared('g')).toBe(true); expect(s.deaths).toBe(0); } });
});
