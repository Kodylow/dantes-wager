import { describe, expect, it } from 'vitest';
import lust from '../src/levels/lust.ts';
import { Bot, EXPERT, NOVICE } from '../src/bot/bot.ts';
import { BREED } from '../src/sim/breeds/moves.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type EnemySpawn, type Input, type SimEvent, type Solid } from '../src/sim/types.ts';

const at = (x: number, y: number, z: number) => ({ x, y, z }), box = (id: string, x: number, y: number, z: number, w: number, h: number, d: number): Solid => ({ id, c: at(x, y, z), h: at(w / 2, h / 2, d / 2), yaw: 0 }), floor = box('floor', 0, -1, 0, 44, 2, 44), C = BREED.squanderer;
const he = (id = 'q', x = 0, z = -8): EnemySpawn => ({ id, kind: 'umbra', breed: 'squanderer', p: at(x, 0, z), yaw: Math.PI, group: 'g', dormant: true }), hoarder = (x = 0, z = -8): EnemySpawn => ({ id: 'r', kind: 'brute', breed: 'roller', p: at(x, 0, z), yaw: Math.PI, group: 'g', dormant: true });
const pit = (enemies: EnemySpawn[], more: Solid[] = [], seed = 3) => { const s = new Sim({ ...lust, id: 'purse', spawn: at(0, 0, 0), solids: [floor, ...more], movers: [], winds: [], streams: [], guardians: [], enemies, strikes: [], triggers: [], hazards: [], springs: [], route: [] } as typeof lust, seed); s.summon('g'); return s; };
const run = (s: Sim, secs: number, act: (s: Sim, i: number) => Partial<Input> = () => ({}), each?: (s: Sim, ev: SimEvent[]) => void) => { const log: SimEvent[] = []; for (let i = 0; i < secs * 60; i++) { const ev = s.step({ ...NO_INPUT, look: 0, ...act(s, i) }); log.push(...ev); each?.(s, ev); } return log; };
const had = (log: SimEvent[], as: string) => log.filter(e => e.t === 'purse' && e.as === as).length, well = (s: Sim) => { s.player.hp = 100; };
const until = (s: Sim) => Math.min(9, ...s.breeds.purses.air.filter(a => !a.back).map(a => (Math.hypot(a.p.x - s.player.p.x, a.p.z - s.player.p.z) - 0.65) / Math.hypot(a.v.x, a.v.z)));

describe('the squanderers and their purses', () => {
  it('throws every one he has, and is the quicker for each', () => {
    const s = pit([he()]), e = s.enemies[0]; run(s, 0.3); const slow = s.breeds.purses.pace(e); const log = run(s, 24, () => ({}), well); expect(had(log, 'throw')).toBe(C.purses); expect(s.breeds.purses.left(e)).toBe(0); expect(s.breeds.purses.pace(e)).toBeGreaterThan(slow * 1.8); expect(log.some(ev => ev.t === 'hurt' && 'by' in ev && ev.by === 'q')).toBe(true);
  });
  it('comes with his hands when he has nothing left', () => { const s = pit([he()]); s.breeds.purses['of'](s.enemies[0]).left = 0; const log = run(s, 12, () => ({}), well); expect(log.some(e => e.t === 'windup' && e.move === 'snatch')).toBe(true); expect(had(log, 'throw')).toBe(0); expect(log.some(e => e.t === 'hurt' && 'by' in e)).toBe(true); });
  it('a parry sends it home', () => { const s = pit([he()]), hp = (run(s, 0.1), s.enemies[0].hp), log = run(s, 10, q => ({ parry: until(q) < 0.1 }), well); expect(had(log, 'back')).toBeGreaterThan(0); expect(had(log, 'home')).toBeGreaterThan(0); expect(s.enemies[0].hp).toBeLessThan(hp); });
  it('one that strikes nobody leaves its gold on the floor, for a while', () => { const s = pit([he()]); let gold = 0; run(s, 10, q => ({ dodge: until(q) < 0.12, mx: until(q) < 0.12 ? (q.player.p.x > 0 ? -1 : 1) : 0 }), q => { well(q); gold = Math.max(gold, q.breeds.purses.gold.length); }); expect(gold).toBeGreaterThan(0); s.enemies[0].state = 'dead'; run(s, C.lies + 2); expect(s.breeds.purses.gold.length).toBe(0); });
  it.each([false, true])('a thin wall resolves before contact in the same tick (return %s)', back => {
    const z = back ? -8 : 0, dir = back ? -1 : 1;
    const s = pit([he()], [box('foil', 0, 1, z - dir * 0.34, 2, 2, 0.02)]);
    const victim = back ? s.enemies[0]! : s.player, hp = victim.hp;
    s.breeds.purses.air.push({ id: 90, who: 'q', p: at(0, 1.1, z - dir * 0.4), v: at(0, 0, dir * C.speed), t: 0, back });
    s.breeds.purses.step();
    expect(victim.hp).toBe(hp); expect(s.breeds.purses.air).toHaveLength(0);
    expect(s.breeds.purses.gold[0]?.p.z).toBeCloseTo(z - dir * 0.35);
  });
  it('a wall stops it', () => { const s = pit([he()], [box('w', 0, 1, -4, 12, 0.2, 0.4), box('w2', 0, 1.5, -3, 12, 3, 0.4)]); run(s, 0.1); s.breeds.purses.air.push({ id: 90, who: 'q', p: at(0, 1.4, -6), v: { x: 0, y: 2, z: 13 }, t: 0, back: false }); const hp = s.player.hp; run(s, 1); expect(s.player.hp).toBe(hp); });
  it('a hoarder lets go of his weight for gold, and lies open while he gathers it', () => {
    const s = pit([hoarder()]); run(s, 0.2); expect(s.breeds.rolls.holds(s.enemies[0])).toBe(true); s.breeds.purses.gold.push({ id: 91, p: at(3, 0, -7), t: 0, eats: 0 }); const log = run(s, 2.4, () => ({}), well), e = s.enemies[0]; expect(had(log, 'greed')).toBe(1); expect(s.breeds.rolls.holds(e)).toBe(false); expect(s.breeds.purses.grubs(e)).toBe(true); expect(s.breeds.rolls.shields(e)).toBe(false);
    run(s, 2.6, () => ({}), well); expect(s.breeds.purses.gold.length).toBe(0); expect(s.breeds.purses.grubs(e)).toBe(false); const more = run(s, 14, () => ({}), well); expect(more.some(q => q.t === 'roll' && q.as === 'grab')).toBe(true);
  });
  it('has them all again when Dante wakes', () => { const s = pit([he()]); run(s, 9, () => ({}), well); s.kill('fall'); run(s, 6); s.summon('g'); run(s, 0.2); expect(s.breeds.purses.left(s.enemies[0])).toBe(C.purses); expect(s.breeds.purses.gold.length).toBe(0); });
  it('he and a hoarder can be beaten by a good player and by a beginner', () => {
    for (const [who, seed] of [[EXPERT, 1], [EXPERT, 2], [NOVICE, 2], [NOVICE, 3]] as const) { const s = pit([hoarder(-4), he('q', 5)], [], seed), bot = new Bot(s, who, seed); for (let i = 0; i < 60 * 150 && !s.groupCleared('g'); i++) { if (s.player.state === 'ground' && s.enemies.every(e => e.state === 'dormant')) s.summon('g'); s.step(bot.think()); } expect(s.groupCleared('g'), `${who === EXPERT ? 'expert' : 'novice'} ${seed}: ${s.time.toFixed(0)} s, ${s.deaths} deaths`).toBe(true); }
  });
});
