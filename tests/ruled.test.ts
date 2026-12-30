import { describe, expect, it } from 'vitest';
import lust from '../src/levels/lust.ts';
import { Bot, EXPERT, NOVICE } from '../src/bot/bot.ts';
import { Sim } from '../src/sim/sim.ts';
import { BREED } from '../src/sim/breeds/moves.ts';
import { HERO } from '../src/sim/combat/moves.ts';
import { NO_INPUT, type EnemySpawn, type Input, type SimEvent, type Solid } from '../src/sim/types.ts';

const at = (x: number, y: number, z: number) => ({ x, y, z }), slab = (id: string, x: number, y: number, z: number, hx: number, hy: number, hz: number): Solid => ({ id, c: at(x, y, z), h: at(hx, hy, hz), yaw: 0 });
const pillars = [slab('p1', -5, 4, 0, 1, 4, 1), slab('p2', 5, 4, 0, 1, 4, 1), slab('p3', 0, 4, -6, 1, 4, 1)];
const pit = (n = 1, seed = 3, stones: Solid[] = pillars) => { const enemies: EnemySpawn[] = Array.from({ length: n }, (_, i) => ({ id: `r${i + 1}`, kind: 'umbra', breed: 'ruled', p: at(i * 3 - 2, 0, -3), yaw: Math.PI, group: 'g', dormant: true })); const s = new Sim({ ...lust, id: 'hall', spawn: at(0, 0, 2), solids: [slab('floor', 0, -1, 0, 24, 1, 24), ...stones], movers: [], winds: [], streams: [], guardians: [], enemies, strikes: [], triggers: [], hazards: [], springs: [], route: [], surfaces: [] } as typeof lust, seed); s.summon('g'); return s; };
const run = (s: Sim, secs: number, act: (s: Sim, t: number) => Partial<Input> = () => ({})) => { const log: SimEvent[] = []; for (let i = 0; i < secs * 60; i++) log.push(...s.step({ ...NO_INPUT, look: 0, ...act(s, i / 60) })); return log; };
const had = (log: SimEvent[], as: string) => log.filter(e => e.t === 'ruled' && e.as === as).length, well = (s: Sim) => { s.player.hp = 100; return {}; };
/** Until he hangs there. */ const hung = () => { const s = pit(), e = s.enemies[0]; for (let i = 0; i < 1200 && s.breeds.ruleds.of(e).mode !== 'cling'; i++) { s.player.hp = 100; s.step({ ...NO_INPUT, look: 0 }); } expect(s.breeds.ruleds.of(e).mode).toBe('cling'); return { s, e }; };
const light = { ...HERO.light1.hits[0]! }, dead = { dmg: 999, poise: 1, react: 'stagger' as const, push: 1 };

describe('the Ruled', () => {
  it('goes up what stands near, hangs there, and falls on him', () => { const { s, e } = hung(); expect(e.p.y).toBeCloseTo(BREED.ruled.up[0], 1); const log = run(s, 4, well); expect(had(log, 'loose')).toBe(1); expect(had(log, 'land')).toBe(1); expect(log.some(x => x.t === 'hurt')).toBe(true); expect(e.p.y).toBeLessThan(0.1); });
  it('falls beside him if he moves, and is open then', () => { const { s, e } = hung(); let went = 0; const log = run(s, 3, q => { q.player.hp = 100; if (e.act?.id === 'drop' && e.act.t > 0.62) went++; return went ? { mz: 1, sprint: true } : {}; }); expect(had(log, 'land')).toBe(1); expect(log.some(x => x.t === 'hurt')).toBe(false); });
  it('is brought down by whatever reaches it up there', () => { const { s, e } = hung(), hp = e.hp; s.fight.smite(e, { dmg: 10, poise: 1, react: 'stagger', push: 1 }, { x: 0, z: 1 }); expect(e.hp).toBeCloseTo(hp - 10 - BREED.ruled.shaken); expect(s.breeds.ruleds.high(e)).toBe(false); run(s, 1.5, well); expect(e.p.y).toBeLessThan(0.1); });
  it('killed, it drops, and is pulled up again', () => { const s = pit(); run(s, 0.3, well); const e = s.enemies[0]; s.fight.smite(e, dead, { x: 0, z: -1 }); expect(e.state).not.toBe('dead'); expect(s.breeds.ruleds.limp(e)).toBe(true); const log = run(s, BREED.ruled.lies + 1.4, well); expect(had(log, 'jerk')).toBe(1); expect(e.hp).toBeCloseTo(BREED.ruled.hp * BREED.ruled.again); s.fight.smite(e, dead, { x: 0, z: -1 }); expect(e.state).toBe('dead'); });
  it('and struck while it lies there it is done with', () => { const s = pit(); run(s, 0.3, well); const e = s.enemies[0]; s.fight.smite(e, dead, { x: 0, z: -1 }); run(s, 0.6, well); s.fight.strike(e, light, 'light1', { x: 0, z: -1 }); expect(e.state).toBe('dead'); });
  it('killed up there it comes down and lies like any other', () => { const { s, e } = hung(); s.fight.smite(e, dead, { x: 0, z: 1 }); expect(e.state).not.toBe('dead'); run(s, 3, well); expect(e.p.y).toBeLessThan(0.1); });
  it('with nothing to climb it fights on the floor', () => { const s = pit(1, 3, []), log = run(s, 12, well); expect(had(log, 'climb')).toBe(0); expect(log.filter(x => x.t === 'windup').length).toBeGreaterThan(1); });
  it('stays in the hall, and off the pillars\' insides', () => { const s = pit(3); run(s, 40, q => { q.player.hp = 100; for (const e of q.enemies) { expect(e.p.y).toBeGreaterThan(-0.2); expect(e.p.y).toBeLessThan(6); expect(Math.hypot(e.p.x, e.p.z)).toBeLessThan(24); for (const p of pillars) expect(Math.max(Math.abs(e.p.x - p.c.x), Math.abs(e.p.z - p.c.z))).toBeGreaterThan(1); } return {}; }); });
  it('can be beaten', () => { const out: string[] = []; for (const [who, seed, n] of [[EXPERT, 1, 1], [EXPERT, 2, 2], [NOVICE, 2, 1], [NOVICE, 3, 2]] as const) { const s = pit(n, seed), bot = new Bot(s, who, seed); let i = 0, hurts = 0; for (; i < 60 * 120 && !s.groupCleared('g'); i++) { if (s.player.state === 'ground' && s.enemies.every(e => e.state === 'dormant')) s.summon('g'); hurts += s.step(bot.think()).filter(e => e.t === 'hurt').length; } out.push(`${n}: ${(i / 60).toFixed(0)}s hurt ${hurts} deaths ${s.deaths}`); expect(s.groupCleared('g'), out.join(' | ')).toBe(true); } if (process.env.SAY) console.log(out.join(' | ')); });
});
