import { describe, expect, it } from 'vitest';
import lust from '../src/levels/lust.ts';
import { Bot, EXPERT, NOVICE } from '../src/bot/bot.ts';
import { Sim } from '../src/sim/sim.ts';
import { BREED } from '../src/sim/breeds/moves.ts';
import { HERO } from '../src/sim/combat/moves.ts';
import { NO_INPUT, type EnemySpawn, type Input, type SimEvent } from '../src/sim/types.ts';

const at = (x: number, y: number, z: number) => ({ x, y, z }), C = BREED.locked;
const lake = (heads: [number, number][], others: EnemySpawn[] = [], seed = 3) => { const enemies: EnemySpawn[] = [...heads.map(([x, z], i) => ({ id: `l${i + 1}`, kind: 'umbra' as const, breed: 'locked' as const, p: at(x, 0, z), yaw: 0, group: 'heads' })), ...others]; return new Sim({ ...lust, id: 'ice', spawn: at(0, 0, 0), solids: [{ id: 'floor', c: at(0, -3, 0), h: at(20, 3, 20), yaw: 0 }], movers: [], winds: [], streams: [], guardians: [], enemies, strikes: [], triggers: [], hazards: [], springs: [], route: [], surfaces: [] } as typeof lust, seed); };
const run = (s: Sim, secs: number, act: (s: Sim, t: number) => Partial<Input> = () => ({})) => { const log: SimEvent[] = []; for (let i = 0; i < secs * 60; i++) log.push(...s.step({ ...NO_INPUT, look: 0, ...act(s, i / 60) })); return log; };
const had = (log: SimEvent[], as: string) => log.filter(e => e.t === 'locked' && e.as === as).length, north = { x: 0, z: -1 };
const man = (x: number, z: number): EnemySpawn => ({ id: 'm1', kind: 'umbra', p: at(x, 0, z), yaw: 0, group: 'men' });

describe('the Locked', () => {
  it('is heard first, and then bites whoever has not gone', () => { const s = lake([[0, -0.9]]), log = run(s, 2.4); const a = log.findIndex(e => e.t === 'locked' && e.as === 'chatter'), b = log.findIndex(e => e.t === 'hurt'); expect(a).toBeGreaterThan(-1); expect(b).toBeGreaterThan(a); });
  it('bites on nothing when he steps off', () => { const s = lake([[0, -0.9]]); const log = run(s, 1.8, q => q.enemies[0]!.act ? { mz: 1 } : {}); expect(had(log, 'chatter')).toBe(1); expect(log.some(e => e.t === 'hurt')).toBe(false); });
  it('stays where it is whatever strikes it, and only its head is out', () => { const s = lake([[0, -1.4]]), e = s.enemies[0]!; run(s, 0.2); s.fight.smite(e, { dmg: 9, poise: 80, react: 'launch', push: 9 }, north); run(s, 1); expect(e.state).not.toBe('launch'); expect(e.p.x).toBe(0); expect(e.p.z).toBe(-1.4); expect(e.p.y).toBeCloseTo(-C.deep); expect(e.hp).toBe(C.hp - 9); });
  it('a strong blow leaves it dazed, and then it bites nobody', () => { const s = lake([[0, -0.9]]), e = s.enemies[0]!; run(s, 0.1); s.fight.strike(e, { ...HERO.heavy.hits[0]!, dmg: 5 }, 'heavy', north); expect(s.breeds.lockeds.of(e).mode).toBe('numb'); const log = run(s, C.numb - 0.3); expect(had(log, 'chatter')).toBe(0); });
  it('killed, he is out of the ice at last', () => { const s = lake([[0, -1.2]]), e = s.enemies[0]!; run(s, 0.1); s.fight.strike(e, { ...HERO.heavy.hits[0]!, dmg: 200 }, 'heavy', north); expect(e.state).toBe('dead'); expect(e.p.y).toBeGreaterThan(0); run(s, 2); expect(e.p.y).toBeGreaterThan(-0.2); });
  it('a foot come down hard on it hurts it and dazes it', () => { const s = lake([[0, -1.9]]), e = s.enemies[0]!; const log = run(s, 1.4, (_, t) => ({ mz: t < 0.75 ? -1 : 0, jump: t > 0.02 && t < 0.1 })); if (!had(log, 'trod')) { s.player.p = at(0, 1.2, -1.9); s.player.state = 'air'; log.push(...run(s, 1)); } expect(had(log, 'trod')).toBeGreaterThan(0); expect(e.hp).toBeLessThanOrEqual(C.hp - C.foot); });
  it('takes one of its own side who falls beside it, and holds him for Dante', () => { const s = lake([[0, -6]], [man(0.7, -6)]), m = s.enemies[1]!; run(s, 0.1); const hp = m.hp; s.fight.smite(m, { dmg: 5, poise: 5, react: 'down', push: 0 }, north); const log = run(s, 1.5); expect(had(log, 'gnaw')).toBe(1); expect(m.state).toBe('stagger'); expect(m.hp).toBeLessThan(hp - 5 - C.bites + 1); run(s, C.gnaws + 1); expect(m.state).not.toBe('stagger'); });
  it('does not take one who stands', () => { const s = lake([[0, -6]], [man(0.7, -6)]); const log = run(s, 0.6); expect(had(log, 'gnaw')).toBe(0); });
  it('one bite at a time, however many he stands among', () => { const s = lake([[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]]); run(s, 20, q => { q.player.hp = 100; q.player.p.x = q.player.p.z = 0; expect(q.enemies.filter(e => e.act).length).toBeLessThan(2); return {}; }); });
  it('does not keep a fight going when nobody else is left near', () => { const s = lake([[0, -12]]); run(s, 1); expect(s.inCombat).toBe(false); });
  it('a fight among them can be won', () => { const out: string[] = []; for (const [who, seed] of [[EXPERT, 1], [NOVICE, 2], [NOVICE, 3]] as const) { const s = lake([[2, -3], [-2, -3], [0, -5.5], [3, 1], [-3, 1]], [{ ...man(0, -7), group: 'men' }, { ...man(2, -8), id: 'm2' }], seed), bot = new Bot(s, who, seed); let i = 0; for (; i < 60 * 90 && !s.groupCleared('men'); i++) s.step(bot.think()); out.push(`${(i / 60).toFixed(0)}s deaths ${s.deaths}`); expect(s.groupCleared('men'), out.join(' | ')).toBe(true); expect(s.deaths, out.join(' | ')).toBe(0); } });
});
