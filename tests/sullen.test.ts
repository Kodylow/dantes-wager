import { describe, expect, it } from 'vitest';
import lust from '../src/levels/lust.ts';
import { Bot, EXPERT, NOVICE } from '../src/bot/bot.ts';
import { Sim } from '../src/sim/sim.ts';
import { BREED } from '../src/sim/breeds/moves.ts';
import { HERO } from '../src/sim/combat/moves.ts';
import { NO_INPUT, type Input, type SimEvent, type Surface } from '../src/sim/types.ts';

const at = (x: number, y: number, z: number) => ({ x, y, z }), mire: Surface = { id: 'floor', kind: 'mire', zone: { c: at(0, 0, 0), h: at(24, 2, 24) } } as Surface;
const pit = (n = 1, seed = 3, wet = true, sink?: number) => new Sim({ ...lust, id: 'mire', spawn: at(0, 0, 6), solids: [{ id: 'floor', c: at(0, -1, 0), h: at(24, 1, 24), yaw: 0 }], surfaces: wet ? [{ ...mire, sink }] : [], movers: [], winds: [], streams: [], guardians: [], strikes: [], triggers: [], hazards: [], springs: [], checkpoints: [], route: [], enemies: Array.from({ length: n }, (_, i) => ({ id: `s${i + 1}`, kind: 'umbra' as const, breed: 'sullen' as const, p: at(i * 2, 0, 3), yaw: 0, group: 'g' })) } as never, seed);
const run = (s: Sim, secs: number, act: (s: Sim, t: number) => Partial<Input> = () => ({})) => { const log: SimEvent[] = []; for (let i = 0; i < secs * 60; i++) log.push(...s.step({ ...NO_INPUT, look: 0, ...act(s, i / 60) })); return log; };
const had = (log: SimEvent[], as: string) => log.filter(e => e.t === 'sullen' && e.as === as).length;
/** Until one of them has him. */ const caught = () => { const s = pit(); for (let i = 0; i < 900 && !s.breeds.sullens.holds; i++) s.step({ ...NO_INPUT, look: 0 }); expect(s.breeds.sullens.holds).toBe('s1'); return s; };

describe('the Sullen', () => {
  it('comes under the mire to where Dante stands, and takes his ankle; the mire tells of him first', () => { const s = pit(), log = run(s, 7); expect(had(log, 'stir')).toBeGreaterThan(1); expect(log.findIndex(e => e.t === 'sullen' && e.as === 'stir')).toBeLessThan(log.findIndex(e => e.t === 'sullen' && e.as === 'reach')); expect(had(log, 'seize')).toBe(1); });
  it('cannot be touched while he is under it', () => { const s = pit(); run(s, 0.1); const e = s.enemies[0], hp = e.hp; expect(s.breeds.sullens.hidden(e)).toBe(true); s.fight.smite(e, { dmg: 40, poise: 5, react: 'stagger', push: 2 }, { x: 0, z: -1 }); s.fight.strike(e, { ...HERO.heavy.hits[0]! }, 'heavy', { x: 0, z: -1 }); expect(e.hp).toBe(hp); });
  it('shuts on nothing when Dante walks on', () => { const s = pit(); let went = false; const log = run(s, 6, q => { went ||= q.breeds.sullens.of(q.enemies[0]).mode === 'reach'; return went ? { mz: -1, sprint: true } : {}; }); expect(had(log, 'miss')).toBe(1); expect(had(log, 'seize')).toBe(0); });
  it('holds his feet and not his hands; a roll tears him loose and hauls its man out', () => { const s = caught(), p = { ...s.player.p }; run(s, 0.6, () => ({ mx: 1 })); expect(Math.hypot(s.player.p.x - p.x, s.player.p.z - p.z)).toBeLessThan(0.1); const log = run(s, 1, (_, t) => ({ dodge: t < 0.05 })); expect(had(log, 'haul')).toBe(1); expect(s.breeds.sullens.of(s.enemies[0]).mode).toBe('open'); expect(s.enemies[0].p.y).toBeCloseTo(-BREED.sullen.out); });
  it('so does a blow at the hand, and in the air he can be hurt and killed', () => { const s = caught(), log = run(s, 1.4, (_, t) => ({ attack: t < 0.05 })); expect(had(log, 'haul')).toBe(1); const e = s.enemies[0], hp = e.hp; s.fight.smite(e, { dmg: 20, poise: 5, react: 'stagger', push: 2 }, { x: 0, z: -1 }); expect(e.hp).toBe(hp - 20); s.fight.smite(e, { dmg: 200, poise: 5, react: 'stagger', push: 2 }, { x: 0, z: -1 }); expect(e.state).toBe('dead'); run(s, 1.5); expect(e.p.y).toBeGreaterThan(-0.2); });
  it('left alone it pulls once and lets go, and does not kill', () => { const s = caught(), hp = s.player.hp, log = run(s, 2.4); expect(had(log, 'pull')).toBe(1); expect(s.breeds.sullens.holds).toBe(null); expect(hp - s.player.hp).toBeLessThan(12); });
  it('does not drown him while it has him: the mire waits', () => { const s = caught(), deep = s.player.sink; run(s, 1.5); expect(s.breeds.sullens.holds).toBe('s1'); expect(s.player.sink).toBeCloseTo(deep, 5); });
  it('one hand at a time, however many are down there', () => { const s = pit(5); let most = 0; run(s, 25, q => { q.player.hp = 100; most = Math.max(most, q.enemies.filter(e => ['reach', 'grip'].includes(q.breeds.sullens.of(e).mode)).length); return {}; }); expect(most).toBe(1); });
  it('is no trouble to one who stands on dry stone', () => { const s = pit(2, 3, false), log = run(s, 8); expect(had(log, 'reach')).toBe(0); });
  it('keeps under the floor and never falls out of the world', () => { const s = pit(3); run(s, 30, q => { q.player.hp = 100; for (const e of q.enemies) if (e.state !== 'dead') expect(e.p.y).toBeGreaterThan(-BREED.sullen.deep - 0.1); return {}; }); });
  it('costs a beginner little', () => { for (const [who, seed] of [[EXPERT, 1], [NOVICE, 2], [NOVICE, 3]] as const) { const s = pit(3, seed, true, 0), bot = new Bot(s, who, seed); let died = 0; for (let i = 0; i < 60 * 40; i++) s.step(bot.think()); died = s.deaths; expect(died).toBe(0); } });
});
