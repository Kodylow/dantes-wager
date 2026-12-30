import { describe, expect, it } from 'vitest';
import lust from '../src/levels/lust.ts';
import { Bot, EXPERT, NOVICE } from '../src/bot/bot.ts';
import { BREED_MOVES } from '../src/sim/breeds/moves.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type EnemySpawn, type Input, type SimEvent, type Solid } from '../src/sim/types.ts';

const at = (x: number, y: number, z: number) => ({ x, y, z }), box = (id: string, x: number, y: number, z: number, w: number, h: number, d: number): Solid => ({ id, c: at(x, y, z), h: at(w / 2, h / 2, d / 2), yaw: 0 }), floor = box('floor', 0, -1, 0, 44, 2, 44);
const he = (id = 'r', x = 0, z = -8, yaw = Math.PI): EnemySpawn => ({ id, kind: 'brute', breed: 'roller', p: at(x, 0, z), yaw, group: 'g', dormant: true });
const pit = (enemies: EnemySpawn[], more: Solid[] = [], seed = 3, ground: Solid = floor) => { const s = new Sim({ ...lust, id: 'roll', spawn: at(0, 0, 0), solids: [ground, ...more], movers: [], winds: [], streams: [], guardians: [], enemies, strikes: [], triggers: [], hazards: [], springs: [], route: [] } as typeof lust, seed); s.summon('g'); return s; };
const run = (s: Sim, secs: number, act: (s: Sim, i: number) => Partial<Input> = () => ({}), each?: (s: Sim, ev: SimEvent[]) => void) => { const log: SimEvent[] = []; for (let i = 0; i < secs * 60; i++) { const ev = s.step({ ...NO_INPUT, look: 0, ...act(s, i) }); log.push(...ev); each?.(s, ev); } return log; };
const had = (log: SimEvent[], as: string) => log.filter(e => e.t === 'roll' && e.as === as).length, well = (s: Sim) => { s.player.hp = 100; };
/** Seconds until a weight that rolls at him is upon him. */
const until = (s: Sim) => { let t = 9; for (const w of s.breeds.rolls.all) if (w.mode === 'loose' && w.by === 'foe') { const v = Math.hypot(w.v.x, w.v.z), d = Math.hypot(w.p.x - s.player.p.x, w.p.z - s.player.p.z) - w.r - 0.35; if (v > 3) t = Math.min(t, d / v); } return t; };

describe('the hoarders and their weights', () => {
  it('comes behind his weight, and no light blow reaches him through it', () => {
    const s = pit([he('r', 0, -3.2)]); run(s, 0.2); const e = s.enemies[0], log = run(s, 1, (_, i) => ({ attack: i % 20 < 3 }), well); expect(had(log, 'stone')).toBeGreaterThan(0); expect(e.hp).toBe(300);
  });
  it('sends it at whoever stands and waits', () => { const log = run(pit([he()]), 6, () => ({}), well); expect(had(log, 'shove')).toBeGreaterThan(0); expect(log.some(e => e.t === 'hurt' && 'by' in e && e.by === 'r')).toBe(true); });
  it('meets him when its blow says it will', () => { const s = pit([he()]); let sent = -1; const hits: number[] = []; run(s, 40, () => ({}), (q, ev) => { well(q); if (ev.some(e => e.t === 'roll' && e.as === 'shove')) sent = q.time; if (ev.some(e => e.t === 'hurt' && 'by' in e) && sent > 0) { hits.push(q.time - sent); sent = -1; } }); const h = BREED_MOVES.roller.shove!.hits[0]; expect(hits.length).toBeGreaterThan(1); for (const t of hits) { expect(t).toBeGreaterThan(h.from - 1.05 - 0.15); expect(t).toBeLessThan(h.to - 1.05 + 0.25); } });
  it('a parry sends it back over him', () => { const s = pit([he()]), log = run(s, 9, q => ({ parry: until(q) < 0.1 }), well); expect(had(log, 'back')).toBeGreaterThan(0); expect(had(log, 'crush')).toBeGreaterThan(0); expect(s.enemies[0].hp).toBeLessThan(300); });
  it('a heavy blow only shakes him while he stands to it, and he shoves Dante off', () => { const s = pit([he('r', 0, -3.2)]); run(s, 0.2); let far = 0; const log = run(s, 1.6, (_, i) => ({ heavy: i < 3 }), q => { well(q); far = Math.max(far, Math.hypot(q.enemies[0].p.x - q.player.p.x, q.enemies[0].p.z - q.player.p.z)); }); expect(had(log, 'jolt')).toBe(1); expect(had(log, 'back')).toBe(0); expect(s.enemies[0].hp).toBe(300); expect(far).toBeGreaterThan(2.9); });
  it('a heavy blow as he draws back sends it over him', () => { const s = pit([he()]), log = run(s, 14, q => { const e = q.enemies[0]; return { heavy: e.act?.id === 'shove' && e.act.t > 0.2 && e.act.t < 0.3, mz: e.act ? -1 : 0 }; }, well); expect(had(log, 'back')).toBeGreaterThan(0); expect(had(log, 'crush')).toBeGreaterThan(0); });
  it('whoever jumps goes over the top, and comes down behind him', () => {
    const s = pit([he()]); let over = 0, hurt = 0; run(s, 16, q => { const t = until(q); return { jump: t < 0.34, mz: q.player.state === 'air' ? -1 : 0 }; }, (q, ev) => { well(q); over += had(ev, 'over'); hurt += ev.filter(e => e.t === 'hurt' && !('move' in e && e.move)).length; }); expect(over).toBeGreaterThan(0); expect(hurt).toBeLessThan(3);
  });
  it('two of them, from two sides, have each other when he is gone from between', () => {
    const s = pit([he('a', 0, -8), he('b', 0, 8, 0)]); const log = run(s, 30, q => ({ dodge: until(q) < 0.16, mx: until(q) < 0.16 ? q.player.p.x > 0 ? -1 : 1 : 0 }), well); expect(had(log, 'clash')).toBeGreaterThan(0);
  });
  it('goes after his weight, and is an ordinary man when it is gone over the edge', () => {
    const s = pit([he()], [], 3, box('floor', 0, -1, -4, 22, 2, 24)); run(s, 0.2); const w = s.breeds.rolls.all[0]; w.mode = 'loose'; w.v = { x: 14, z: 0 }; w.by = 'hero'; run(s, 9, () => ({}), well); expect(w.mode).toBe('lost'); const log = run(s, 9, () => ({}), well); expect(had(log, 'shove')).toBe(0); expect(log.some(e => e.t === 'windup')).toBe(true);
    const q = pit([he()]); run(q, 0.2); const o = q.breeds.rolls.all[0]; o.mode = 'loose'; o.v = { x: 7, z: 0 }; o.by = 'hero'; expect(had(run(q, 12, () => ({}), well), 'grab')).toBeGreaterThan(0);
  });
  it('bowls down whoever else is in its way', () => {
    const s = pit([he(), { id: 'u', kind: 'umbra', p: at(0, 0, -5), yaw: Math.PI, group: 'g', dormant: true }]); run(s, 0.1); const w = s.breeds.rolls.all[0]; w.p = at(0, 0, -2); w.mode = 'loose'; w.v = { x: 0, z: -13 }; w.by = 'hero'; run(s, 0.6); expect(s.enemies[1].hp).toBeLessThan(194);
  });
  it('rolls down a slope and over its end, and comes back from one it was sent up', () => {
    const steps = Array.from({ length: 10 }, (_, i) => box(`s${i}`, 0, -1 - 0.28 * i, 8 - 2.8 * i, 13, 2, 2.8)), go = (z: number, y: number, v: number) => { const q = new Sim({ ...lust, id: 'slope', spawn: at(-5, 0, 8), solids: steps, movers: [], winds: [], streams: [], guardians: [], enemies: [he('r', 5, 8)], strikes: [], triggers: [], hazards: [], springs: [], route: [] } as typeof lust, 3); q.summon('g'); run(q, 0.1); const w = q.breeds.rolls.all[0]; w.p = at(0, y, z); w.mode = 'loose'; w.v = { x: 0, z: v }; w.by = 'hero'; w.t = 0; let top = z; for (let i = 0; i < 60 * 12 && (w.mode as string) !== 'lost'; i++) { q.step(NO_INPUT); q.player.hp = 100; top = Math.max(top, w.p.z); } return { w, top }; };
    expect(go(5, -0.28, -4).w.mode).toBe('lost'); const up = go(-12, -2.24 + 0.28, 7); expect(up.top).toBeGreaterThan(-9); expect(up.w.mode).toBe('lost');
  });
  it('keeps his weight while Dante is still behind a ledge', () => {
    // Dante stands four metres up, behind the brink: no weight could be rolled at him from there.
    const s = pit([he('r', 0, -8)], [box('ledge', 0, 2, 2, 20, 4, 8)]); s.player.p = at(0, 4, 3); run(s, 0.2); expect(s.breeds.rolls.all[0].mode).toBe('held'); run(s, 6, () => ({}), well); expect(s.breeds.rolls.all[0].mode).toBe('held');
  });
  it('goes back for a weight that lies lower down a slope', () => {
    const steps = Array.from({ length: 16 }, (_, i) => box(`s${i}`, 0, -1 - 0.14 * i, 8 - 1.4 * i, 13, 2, 1.4)), q = pit([he('r', 3, 4)], steps, 3, box('end', 0, -3.24, -20, 13, 2, 12)); q.player.p = at(-4, 0, 8); run(q, 0.2);
    const w = q.breeds.rolls.all[0], e = q.enemies[0]; w.p = at(3, -0.14 * 8, -3.2); w.mode = 'loose'; w.v = { x: 0, z: 0 }; w.by = null; expect(e.p.y - w.p.y).toBeGreaterThan(0.6); expect(had(run(q, 14, () => ({}), well), 'grab')).toBeGreaterThan(0);
  });
  it('has it again when Dante wakes', () => { const s = pit([he()]); run(s, 4); s.kill('fall'); run(s, 6); s.summon('g'); run(s, 0.3); expect(s.breeds.rolls.all.length).toBe(1); expect(s.breeds.rolls.all[0].mode).toBe('held'); });
  it('two can be beaten by a good player and by a beginner', () => {
    for (const [who, seed] of [[EXPERT, 1], [EXPERT, 2], [NOVICE, 2], [NOVICE, 3]] as const) { const s = pit([he('a', -4), he('b', 5)], [], seed), bot = new Bot(s, who, seed); for (let i = 0; i < 60 * 150 && !s.groupCleared('g'); i++) { if (s.player.state === 'ground' && s.enemies.every(e => e.state === 'dormant')) s.summon('g'); s.step(bot.think()); } expect(s.groupCleared('g'), `${who === EXPERT ? 'expert' : 'novice'} ${seed}: ${s.time.toFixed(0)} s, ${s.deaths} deaths`).toBe(true); }
  });
});
