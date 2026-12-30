import { describe, expect, it } from 'vitest';
import lust from '../src/levels/lust.ts';
import { Bot, EXPERT, NOVICE } from '../src/bot/bot.ts';
import { BREED, BREED_MOVES } from '../src/sim/breeds/moves.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type EnemySpawn, type Input, type SimEvent, type Solid } from '../src/sim/types.ts';

const at = (x: number, y: number, z: number) => ({ x, y, z }), box = (id: string, x: number, y: number, z: number, w: number, h: number, d: number): Solid => ({ id, c: at(x, y, z), h: at(w / 2, h / 2, d / 2), yaw: 0 }), floor = box('floor', 0, -1, 0, 44, 2, 44);
const she = (n = 3): EnemySpawn[] => Array.from({ length: n }, (_, i) => ({ id: `m${i}`, kind: 'umbra', breed: 'myrrha', pair: 'myrrha', p: at(i * 3 - 3, 0, -9), yaw: Math.PI, group: 'g', dormant: true })), he: EnemySpawn = { id: 's', kind: 'umbra', breed: 'schicchi', p: at(0, 0, -12), yaw: Math.PI, group: 'g', dormant: true };
const pit = (enemies: EnemySpawn[], more: Solid[] = [], seed = 3) => { const s = new Sim({ ...lust, id: 'mad', spawn: at(0, 0, 0), solids: [floor, ...more], movers: [], winds: [], streams: [], guardians: [], enemies, strikes: [], triggers: [], hazards: [], springs: [], water: [], leaps: [], killY: -40, route: [] }, seed); s.summon('g'); return s; };
const run = (s: Sim, secs: number, act: (s: Sim, i: number) => Partial<Input> = () => ({}), each?: (s: Sim, ev: SimEvent[]) => void) => { const log: SimEvent[] = []; for (let i = 0; i < secs * 60; i++) { const ev = s.step({ ...NO_INPUT, look: 0, ...act(s, i) }); log.push(...ev); each?.(s, ev); } return log; };
const had = (log: SimEvent[], as: string) => log.filter(e => e.t === 'mad' && e.as === as).length, well = (s: Sim) => { s.player.hp = 100; }, untilHit = (s: Sim) => { const e = s.enemies.find(q => q.act?.id === 'maul' && !s.breeds.mad.false(q)); return e ? BREED_MOVES[e.spawn.breed!].maul!.hits[0]!.from - e.act!.t : 9; };
/** Aside as the teeth come, by turns to either hand. */
const aside = (s: Sim) => { const t = untilHit(s), now = t < 0.12 && t > 0; return { dodge: now, mx: now ? s.player.p.x > 0 ? -1 : 1 : 0 }; };

describe('the mad of the tenth ditch', () => {
  it('never stand before him: they run at him and past, and come about', () => {
    const s = pit([he]); let near = 0, far = 0, still = 0; run(s, 12, () => ({}), q => { well(q); const e = q.enemies[0], d = Math.hypot(e.p.x - q.player.p.x, e.p.z - q.player.p.z); if (d < 2) near++; if (d > 6) far++; if (e.state === 'chase' && e.speed < 3) still++; }); expect(near).toBeGreaterThan(8); expect(far).toBeGreaterThan(120); expect(still).toBeLessThan(40);
  });
  it('Schicchi has him by the neck and drags him over the ground', () => { const s = pit([he]); let from = 0, most = 0; const log = run(s, 12, () => ({}), (q, ev) => { well(q); if (ev.some(e => e.t === 'mad' && e.as === 'seized')) from = q.time; if (from && q.time - from < 0.7) most = Math.max(most, Math.hypot(q.player.p.x, q.player.p.z)); }); expect(had(log, 'seized')).toBeGreaterThan(0); expect(most).toBeGreaterThan(2.2); });
  it('are thrown out of their run by a parry, and miss whoever steps aside', () => {
    const p = run(pit([he]), 14, s => ({ parry: untilHit(s) < 0.1 && untilHit(s) > 0 }), well); expect(p.filter(e => e.t === 'parry').length).toBeGreaterThan(1); expect(had(p, 'seized')).toBe(0);
    const d = run(pit([he]), 14, s => aside(s), well); expect(d.some(e => e.t === 'windup')).toBe(true); expect(had(d, 'seized')).toBe(0);
  });
  it('run their heads against a wall if he stands before one', () => { const s = pit([he], [box('wall', 0, 2, 3.2, 20, 6, 2)]); s.player.p = at(0, 0, 1); const log = run(s, 14, q => aside(q), well); expect(log.some(e => e.t === 'slam' && e.on === 'wall')).toBe(true); });
  it('Myrrha is three, and only one of them is there', () => {
    const s = pit(she()); run(s, 0.1); expect(s.enemies.filter(e => s.breeds.mad.false(e)).length).toBe(2); const f = s.enemies.find(e => s.breeds.mad.false(e))!, hp = s.enemies.map(e => e.hp);
    s.fight.smite(f, { dmg: 20, poise: 50, react: 'down', push: 3 }, { x: 0, z: 1 }); expect(f.state).toBe('dormant'); expect(s.enemies.map(e => e.hp)).toEqual(hp); expect(s.groupCleared('g')).toBe(false);
  });
  it('she is another of the three once she has bled, and keeps what she has lost', () => {
    const s = pit(she()); run(s, 0.1); const one = s.enemies.find(e => !s.breeds.mad.false(e))!; s.fight.smite(one, { dmg: BREED.mad.sheds + 5, poise: 5, react: 'flinch', push: 0 }, { x: 0, z: 1 }); const left = one.hp, log = run(s, 3, () => ({}), well); expect(had(log, 'change')).toBe(1); expect(had(log, 'stand')).toBe(3); expect(s.enemies.find(e => !s.breeds.mad.false(e))!.hp).toBe(left);
  });
  it('the false hurt nobody', () => { const s = pit(she()); let by = 0; const log = run(s, 25, () => ({}), (q, ev) => { well(q); by += ev.filter(e => e.t === 'hurt' && 'by' in e && q.breeds.mad.false(q.enemies.find(o => o.id === e.by)!)).length; }); expect(had(log, 'through')).toBeGreaterThan(0); expect(by).toBe(0); });
  it('when she falls the others are gone too, and the place is quiet', () => { const s = pit(she()); run(s, 0.1); const one = s.enemies.find(e => !s.breeds.mad.false(e))!; s.fight.slay(one, 'light1', one.hp); run(s, 0.2); expect(s.groupCleared('g')).toBe(true); expect(s.inCombat).toBe(false); });
  it('the three stand there again when he wakes', () => { const s = pit(she()); run(s, 2); s.kill('fall'); run(s, 6); s.summon('g'); run(s, 0.2); expect(s.enemies.filter(e => e.state !== 'dormant').length).toBe(3); expect(s.enemies.filter(e => s.breeds.mad.false(e)).length).toBe(2); });
  it('both can be beaten by a good player and by a beginner', () => {
    for (const [who, seed] of [[EXPERT, 1], [NOVICE, 2], [NOVICE, 3]] as const) { const s = pit([he, ...she()], [], seed), bot = new Bot(s, who, seed); for (let i = 0; i < 60 * 150 && !s.groupCleared('g'); i++) { if (s.player.state === 'ground' && s.enemies.every(e => e.state === 'dormant')) s.summon('g'); s.step(bot.think()); } expect(s.groupCleared('g')).toBe(true); expect(s.deaths).toBeLessThan(4); }
  });
});
