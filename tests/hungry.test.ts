import { describe, expect, it } from 'vitest';
import lust from '../src/levels/lust.ts';
import { Bot, EXPERT, NOVICE } from '../src/bot/bot.ts';
import { Sim } from '../src/sim/sim.ts';
import type { BreedId } from '../src/sim/breeds/moves.ts';
import { BREED } from '../src/sim/breeds/moves.ts';
import { NO_INPUT, type EnemySpawn, type Input, type SimEvent, type Solid, type Surface } from '../src/sim/types.ts';

const at = (x: number, y: number, z: number) => ({ x, y, z }), floor: Solid = { id: 'floor', c: at(0, -1, 0), h: at(24, 1, 24), yaw: 0 };
const foe = (id: string, breed: BreedId | undefined, x: number, z: number): EnemySpawn => ({ id, kind: breed === 'gorged' ? 'brute' : 'umbra', breed, p: at(x, 0, z), yaw: Math.PI, group: 'g', dormant: true });
const pit = (enemies: EnemySpawn[], seed = 3, surfaces: Surface[] = [], stones: Solid[] = []) => { const s = new Sim({ ...lust, id: 'hungry', spawn: at(0, 0, 6), solids: [floor, ...stones], movers: [], winds: [], streams: [], guardians: [], enemies, strikes: [], triggers: [], hazards: [], springs: [], route: [], surfaces } as typeof lust, seed); s.summon('g'); return s; };
const run = (s: Sim, secs: number, act: (s: Sim, i: number) => Partial<Input> = () => ({}), each?: (s: Sim, ev: SimEvent[]) => void) => { const log: SimEvent[] = []; for (let i = 0; i < secs * 60; i++) { const ev = s.step({ ...NO_INPUT, look: 0, ...act(s, i) }); log.push(...ev); each?.(s, ev); } return log; };
const well = (s: Sim) => { s.player.hp = 100; }, away = (s: Sim) => { s.player.hp = 100; s.player.p = at(0, 0, 14); }, had = (log: SimEvent[], t: string, as: string) => log.filter(e => e.t === t && 'as' in e && e.as === as).length;
const beaten = (foes: () => EnemySpawn[], surfaces: Surface[] = []) => { for (const [who, seed] of [[EXPERT, 1], [EXPERT, 2], [NOVICE, 2], [NOVICE, 3]] as const) { const s = pit(foes(), seed, surfaces), bot = new Bot(s, who, seed); let hurts = 0; for (let i = 0; i < 60 * 150 && !s.groupCleared('g'); i++) { if (s.player.state === 'ground' && s.enemies.every(e => e.state === 'dormant')) s.summon('g'); for (const e of s.step(bot.think())) if (e.t === 'hurt') hurts++; } const say = `${who === EXPERT ? 'expert' : 'novice'} ${seed}: ${s.time.toFixed(0)} s, ${s.deaths} deaths, ${hurts} hurts`; console.log(say); expect(s.groupCleared('g'), say).toBe(true); } };

describe('the Gorged', () => {
  const dead = (s: Sim, ids: string[]) => { for (const e of s.enemies) if (ids.includes(e.id)) s.fight.slay(e, 'cast', e.hp); };
  it('goes to the dead before he goes to Dante, eats, and swells', () => {
    const s = pit([foe('g1', 'gorged', 0, 0), foe('u1', undefined, 5, -3)]); run(s, 0.2, undefined, away); dead(s, ['u1']); const e = s.enemies[0]; e.hp = 60; const log = run(s, 14, undefined, away); expect(had(log, 'gorge', 'bite')).toBeGreaterThan(0); expect(had(log, 'gorge', 'swell')).toBe(1); expect(s.breeds.gorge.of(e).had).toBe(1); expect(e.hp).toBeGreaterThan(60 + BREED.gorged.heals - 1); expect(s.enemies[1].p.y).toBeLessThan(s.level.killY);
  });
  it('goes round a low stone to his meal, and leaves what he cannot come at', () => {
    const stone = (x: number, w: number): Solid => ({ id: `stone${x}`, c: at(x, 0.4, -3), h: at(w, 0.4, 0.5), yaw: 0 }); for (const x of [-0.7, 0, 0.7]) { const s = pit([foe('g1', 'gorged', 0, 0), foe('u1', undefined, 0, -6)], 3, [], [stone(x, 0.9)]); run(s, 0.2, undefined, away); dead(s, ['u1']); expect(had(run(s, 16, undefined, away), 'gorge', 'swell'), `stone at ${x}`).toBe(1); }
    const s = pit([foe('g1', 'gorged', 0, 0), foe('u1', undefined, 0, -6)], 3, [], [stone(0, 23)]); run(s, 0.2, undefined, away); dead(s, ['u1']); run(s, 14, undefined, away); expect(s.breeds.gorge.of(s.enemies[0]).mode).toBe('hunt'); expect(s.enemies[0].p.z).toBeGreaterThan(-2);
  });
  it('loses his meal to a strong blow', () => { const s = pit([foe('g1', 'gorged', 0, 0), foe('u1', undefined, 1, 0)]); run(s, 0.2, undefined, away); dead(s, ['u1']); run(s, 6, undefined, q => { away(q); const b = q.breeds.gorge.of(q.enemies[0]); if (b.mode === 'eat' && b.t > 0.3 && b.t < 0.33) q.fight.smite(q.enemies[0], { dmg: 40, poise: 400, react: 'stagger', push: 2 }, { x: 0, z: -1 }); }); expect(s.breeds.gorge.of(s.enemies[0]).had).toBe(0); });
  it('full, he runs at Dante and bursts, and takes his own with him', () => {
    const s = pit([foe('g1', 'gorged', 0, 0), ...[1, 2, 3].map(i => foe(`u${i}`, undefined, i - 2, -2)), foe('u9', undefined, 1.2, 0)]); run(s, 0.2, undefined, away); dead(s, ['u1', 'u2', 'u3']); let burst = false; const log = run(s, 45, undefined, (q, ev) => { away(q); burst ||= ev.some(e => e.t === 'gorge' && e.as === 'burst'); const u = q.enemies.at(-1)!; if (!burst && u.state !== 'dead') { u.p = { ...q.enemies[0].p, x: q.enemies[0].p.x + 1 }; u.act = null; } });
    expect(had(log, 'gorge', 'full')).toBe(1); expect(had(log, 'gorge', 'burst')).toBe(1); expect(s.enemies[0].state).toBe('dead'); expect(s.enemies.at(-1)!.hp).toBeLessThan(200 - BREED.gorged.blast[1] + 60); expect(log.some(e => e.t === 'hurt')).toBe(true);
  });
  it('killed with somebody in him, he bursts where he lies; empty, he does not', () => { for (const n of [0, 1]) { const s = pit([foe('g1', 'gorged', 0, 0)]); run(s, 0.3, undefined, away); s.breeds.gorge.of(s.enemies[0]).had = n; dead(s, ['g1']); expect(had(run(s, 3, undefined, away), 'gorge', 'burst')).toBe(n); } });
  it('can be beaten', () => beaten(() => [foe('g1', 'gorged', 0, -4), foe('u1', undefined, 3, -3), foe('u2', undefined, -3, -3)]));
});
describe('the Tearers', () => {
  const three = () => [foe('t1', 'tearer', -2, -2), foe('t2', 'tearer', 2, -2), foe('t3', 'tearer', 0, -5)];
  it('tear each other while Dante only stands by', () => { const s = pit(three()), hp = s.enemies.map(e => e.hp), log = run(s, 14, undefined, away); expect(had(log, 'tear', 'grip')).toBeGreaterThan(0); expect(had(log, 'tear', 'bite')).toBeGreaterThan(2); expect(s.enemies.some((e, i) => e.hp < hp[i])).toBe(true); expect(s.enemies.every(e => e.hp > 0)).toBe(true); });
  it('remember him when he cuts one of the two', () => { const s = pit(three()); let cut = false; run(s, 16, undefined, q => { away(q); const w = q.breeds.tears.brawls[0]; if (w?.hold && w.t > 0.5 && !cut) { cut = true; q.fight.smite(w.a, { dmg: 10, poise: 10, react: 'stagger', push: 1 }, { x: 1, z: 0 }); } else if (cut && q.breeds.tears.brawls.length) { /* later ones may come */ } }); expect(cut).toBe(true); });
  it('a hand meant for Dante that finds another begins it', () => { const s = pit(three()); let log: SimEvent[] = []; log = run(s, 20, undefined, q => { well(q); q.player.p = at(0, 0, 6); const a = q.enemies.find(e => e.act && e.state === 'windup'), o = q.enemies.find(e => e !== a && !e.act && ['chase', 'circle'].includes(e.state)); if (a && o && !q.breeds.tears.with(o)) { const f = { x: -Math.sin(a.yaw), z: -Math.cos(a.yaw) }; o.p = at(a.p.x + f.x * 1.2, 0, a.p.z + f.z * 1.2); } }); expect(had(log, 'tear', 'clawed')).toBeGreaterThan(0); });
  it('can be beaten', () => beaten(three));
});
describe('the Curs', () => {
  const pack = (n = 4) => Array.from({ length: n }, (_, i) => foe(`c${i + 1}`, 'cur', i * 2 - n + 1, -5)), mire: Surface = { id: 'floor', kind: 'mire', zone: { c: at(0, 0, 0), h: at(24, 2, 24) } } as Surface;
  it('run round him and spring one at a time', () => { const s = pit(pack()); let most = 0; const log = run(s, 14, undefined, q => { well(q); q.player.p = at(0, 0, 4); most = Math.max(most, q.enemies.filter(e => e.act).length); }); expect(log.some(e => e.t === 'hurt')).toBe(true); expect(most).toBe(1); const a = s.enemies.map(e => Math.atan2(e.p.x, e.p.z - 4)).sort((x, y) => x - y); expect(new Set(a.map(x => Math.round(x))).size).toBeGreaterThan(1); });
  it('howl when one dies', () => { const s = pit(pack()); run(s, 2, undefined, away); s.fight.slay(s.enemies[0], 'cast', 99); expect(had(run(s, 1, undefined, away), 'cur', 'howl')).toBeGreaterThan(0); });
  it('come up out of the mire, and cannot be touched under it', () => { const s = pit(pack(2), 3, [mire]); run(s, 0.1); expect(s.breeds.curs.hidden(s.enemies[0])).toBe(true); expect(s.enemies[0].p.y).toBeLessThan(-1); const log = run(s, 8, undefined, well); expect(had(log, 'cur', 'stir')).toBeGreaterThan(0); expect(had(log, 'cur', 'rise')).toBe(2); expect(s.enemies.every(e => e.p.y > -0.3)).toBe(true); });
  it('can be beaten, on stone and in mire', () => { beaten(pack); beaten(pack, [mire]); });
});
