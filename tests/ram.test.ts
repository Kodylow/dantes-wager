import { describe, expect, it } from 'vitest';
import lust from '../src/levels/lust.ts';
import { Bot, EXPERT, NOVICE } from '../src/bot/bot.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type EnemySpawn, type Input, type SimEvent, type Solid } from '../src/sim/types.ts';

const at = (x: number, y: number, z: number) => ({ x, y, z }), box = (id: string, x: number, y: number, z: number, w: number, h: number, d: number): Solid => ({ id, c: at(x, y, z), h: at(w / 2, h / 2, d / 2), yaw: 0 }), floor = box('floor', 0, -1, 0, 44, 2, 44);
/** Two of them, the seam at x, z; `yaw`: from the first to the second. */
const two = (x = 0, z = -6, yaw = 0): EnemySpawn[] => [1, 2].map(i => ({ id: `ram${i}`, kind: 'umbra', breed: 'ram', pair: 'p', p: at(x, 0, z), yaw, group: 'g', dormant: true }));
const pit = (enemies: EnemySpawn[], more: Solid[] = [], seed = 3) => { const s = new Sim({ ...lust, id: 'rams', spawn: at(0, 0, 0), solids: [floor, ...more], movers: [], winds: [], streams: [], guardians: [], enemies, strikes: [], triggers: [], hazards: [], springs: [], route: [] } as typeof lust, seed); s.summon('g'); return s; };
const run = (s: Sim, secs: number, act: (s: Sim, i: number) => Partial<Input> = () => ({}), each?: (s: Sim, ev: SimEvent[]) => void) => { const log: SimEvent[] = []; for (let i = 0; i < secs * 60; i++) { const ev = s.step({ ...NO_INPUT, look: 0, ...act(s, i) }); log.push(...ev); each?.(s, ev); } return log; };
const had = (log: SimEvent[], as: string) => log.filter(e => e.t === 'ram' && e.as === as).length, well = (s: Sim) => { s.player.hp = 100; }, pair = (s: Sim) => s.breeds.rams.all[0];
const facing = (s: Sim, yaw: number, d = 1.6) => { const p = pair(s); s.player.p = at(p.c.x + Math.sin(yaw) * -d, 0, p.c.z - Math.cos(yaw) * d); s.player.yaw = yaw + Math.PI; };

describe('the brothers in one ice', () => {
  it('stand breast to breast, and turn a back to him', () => {
    const s = pit(two(0, -6, Math.PI / 2)); run(s, 0.2); const [a, b] = s.enemies; expect(Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z)).toBeCloseTo(0.54, 1); run(s, 1); const p = pair(s), f = Math.abs(Math.sin(p.yaw - Math.atan2(-(s.player.p.x - p.c.x), -(s.player.p.z - p.c.z)))); expect(f).toBeLessThan(0.35);
  });
  it('ice takes a blow on the back', () => { const s = pit(two()); run(s, 0.1); facing(s, pair(s).yaw); const hp = s.enemies.map(e => e.hp), log = run(s, 0.7, (_, i) => ({ heavy: i < 3 }), well); expect(had(log, 'ice')).toBeGreaterThan(0); expect(pair(s).bound).toBe(true); expect(hp.reduce((x, y) => x + y) - s.enemies.reduce((x, e) => x + e.hp, 0)).toBeLessThan(15); });
  it('strong blows between them part them', () => {
    const s = pit(two()); run(s, 0.1); let parted = false; const log = run(s, 5, (q, i) => { if (pair(q).bound) facing(q, pair(q).yaw + Math.PI / 2, 1.4); return { heavy: i % 50 < 3 }; }, q => { well(q); parted ||= !pair(q).bound; }); expect(had(log, 'crack')).toBeGreaterThan(0); expect(parted).toBe(true); expect(had(log, 'part')).toBe(1);
  });
  it('go at him, and through whoever stands', () => { const log = run(pit(two()), 8, () => ({}), well); expect(had(log, 'ram')).toBeGreaterThan(0); expect(log.some(e => e.t === 'hurt' && 'by' in e && String(e.by).startsWith('ram'))).toBe(true); });
  it('miss, and are at each other', () => { const log = run(pit(two()), 12, q => { const p = pair(q); return p.mode === 'ram' && p.t > 0.75 && p.t < 0.8 ? { dodge: true, mx: 1 } : {}; }, well); expect(had(log, 'butt')).toBeGreaterThan(0); });
  it('go round with both backs when he is at the side of them, and are open after it', () => {
    const s = pit(two()); run(s, 0.1); let seen = false, after = false; const log = run(s, 8, q => { const p = pair(q); if (p.mode === 'turn') facing(q, p.yaw + Math.PI / 2, 1.4); return {}; }, q => { well(q); const m = pair(q).mode; seen ||= m === 'whirl'; }); expect(seen).toBe(true); expect(log.some(e => e.t === 'hurt' && 'by' in e)).toBe(true);
    const q = pit(two()); run(q, 0.1); run(q, 8, z => { const p = pair(z); if (p.mode === 'turn' && !after) facing(z, p.yaw + Math.PI / 2, 1.4); else if (p.mode === 'whirl') z.player.p = at(p.c.x + 5, 0, p.c.z); return {}; }, z => { well(z); after ||= pair(z).mode === 'butt'; }); expect(after).toBe(true);
  });
  it('a wall parts them', () => { const s = pit(two(0, -6), [box('w', 0, 1.5, 2.2, 12, 3, 1)]); const log = run(s, 12, q => { const p = pair(q); return p.mode === 'ram' && p.t > 0.7 && p.t < 0.75 ? { dodge: true, mx: 1 } : {}; }, q => { well(q); if (pair(q).mode === 'turn') { q.player.p = at(0, 0, 1); } }); expect(had(log, 'part')).toBe(1); });
  it('fire parts them', () => { const s = pit(two()); run(s, 0.2); for (let i = 0; i < 4; i++) s.fight.wear(s.enemies[0], 8, 0); expect(pair(s).bound).toBe(false); });
  it('parted, they go for each other, and for whoever is between', () => {
    const s = pit(two(0, -10)); run(s, 0.1); s.breeds.rams.part(pair(s)); const hp = s.enemies.map(e => e.hp), log = run(s, 14, () => ({}), well); expect(had(log, 'butt')).toBeGreaterThan(0); for (const [i, e] of s.enemies.entries()) expect(e.hp).toBeLessThan(hp[i]);
    const q = pit(two(0, 0)); run(q, 0.1); q.breeds.rams.part(pair(q)); run(q, 1.6, () => ({}), well); const [a, b] = q.enemies; a.p = at(0, 0, -4); b.p = at(0, 0, 4); q.player.p = at(0, 0, 0); a.state = b.state = 'chase'; a.act = b.act = null; pair(q).spite = 0; expect(run(q, 0.9, () => ({}), well).some(e => e.t === 'hurt' && 'by' in e)).toBe(true);
  });
  it('are one again when Dante wakes', () => { const s = pit(two()); run(s, 0.2); s.breeds.rams.part(pair(s)); run(s, 1); s.kill('fall'); run(s, 6); s.summon('g'); run(s, 0.2); expect(pair(s).bound).toBe(true); });
  it('can be beaten by a good player and by a beginner', () => {
    for (const [who, seed] of [[EXPERT, 1], [EXPERT, 2], [NOVICE, 2], [NOVICE, 3]] as const) { const s = pit(two(), [], seed), bot = new Bot(s, who, seed); for (let i = 0; i < 60 * 150 && !s.groupCleared('g'); i++) { if (s.player.state === 'ground' && s.enemies.every(e => e.state === 'dormant')) s.summon('g'); s.step(bot.think()); } console.log(who === EXPERT ? 'expert' : 'novice', seed, s.time.toFixed(0), s.deaths, s.player.hp.toFixed(0)); expect(s.groupCleared('g'), `${who === EXPERT ? 'expert' : 'novice'} ${seed}: ${s.time.toFixed(0)} s, ${s.deaths} deaths`).toBe(true); }
  });
});
