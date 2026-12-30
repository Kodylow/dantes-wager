import { describe, expect, it } from 'vitest';
import lust from '../src/levels/lust.ts';
import { Bot, EXPERT, NOVICE } from '../src/bot/bot.ts';
import { Sim } from '../src/sim/sim.ts';
import { fwd } from '../src/sim/math.ts';
import { BREED, type BreedId } from '../src/sim/breeds/moves.ts';
import { HERO } from '../src/sim/combat/moves.ts';
import { NO_INPUT, type EnemySpawn, type Input, type SimEvent, type Solid } from '../src/sim/types.ts';

const at = (x: number, y: number, z: number) => ({ x, y, z }), floor: Solid = { id: 'floor', c: at(0, -1, 0), h: at(24, 1, 24), yaw: 0 };
const foe = (id: string, breed: BreedId | undefined, x: number, z: number): EnemySpawn => ({ id, kind: 'umbra', breed, p: at(x, 0, z), yaw: Math.PI, group: 'g', dormant: true });
const pit = (enemies: EnemySpawn[], seed = 3) => { const s = new Sim({ ...lust, id: 'ditch', spawn: at(0, 0, 6), solids: [floor], movers: [], winds: [], streams: [], guardians: [], enemies, strikes: [], triggers: [], hazards: [], springs: [], route: [], surfaces: [] } as typeof lust, seed); s.summon('g'); return s; };
const run = (s: Sim, secs: number, each?: (s: Sim, ev: SimEvent[]) => void, act: Partial<Input> = {}) => { const log: SimEvent[] = []; for (let i = 0; i < secs * 60; i++) { const ev = s.step({ ...NO_INPUT, look: 0, ...act }); log.push(...ev); each?.(s, ev); } return log; };
const away = (s: Sim) => { s.player.hp = 100; s.player.p = at(0, 0, 14); }, had = (log: SimEvent[], t: string, as: string) => log.filter(e => e.t === t && 'as' in e && e.as === as).length;
const light = { ...HERO.light1.hits[0]! }, strong = { ...HERO.heavy.hits[0]! };
const beaten = (foes: () => EnemySpawn[]) => { const out: string[] = []; for (const [who, seed] of [[EXPERT, 1], [EXPERT, 2], [NOVICE, 2], [NOVICE, 3]] as const) { const s = pit(foes(), seed), bot = new Bot(s, who, seed); let hurts = 0, i = 0; for (; i < 60 * 120 && !s.groupCleared('g'); i++) { if (s.player.state === 'ground' && s.enemies.every(e => e.state === 'dormant')) s.summon('g'); hurts += s.step(bot.think()).filter(e => e.t === 'hurt').length; } out.push(`${(i / 60).toFixed(0)}s hurt ${hurts} deaths ${s.deaths}`); expect(s.groupCleared('g'), out.join(' | ')).toBe(true); } if (process.env.SAY) console.log(out.join(' | ')); };

describe('the Leaden', () => {
  const meet = (z = 4.2) => { const s = pit([foe('l1', 'leaden', 0, z)]); run(s, 0.1); const e = s.enemies[0]; s.player.p = at(0, 0, 6); e.yaw = Math.PI; e.state = 'chase'; return { s, e }; };
  it('no blade goes through the lead', () => { const { s, e } = meet(), hp = e.hp; for (const h of [light, strong]) s.fight.strike(e, h, 'light1', { x: 0, z: -1 }); s.fight.smite(e, { dmg: 40, poise: 5, react: 'stagger', push: 2 }, { x: 0, z: -1 }); expect(e.hp).toBe(hp); expect(s.breeds.leads.of(e).mode).toBe('up'); expect(had(s.events, 'lead', 'ring')).toBe(3); });
  it('a strong blow while he swings it takes him down, and there he can be hurt', () => {
    const { s, e } = meet(); s.fight.start(e, 'sweep'); e.act!.t = BREED.leaden.sways + 0.1; s.fight.strike(e, light, 'light1', { x: 0, z: -1 }); expect(s.breeds.leads.lies(e)).toBe(false); s.fight.strike(e, strong, 'heavy', { x: 0, z: -1 }); expect(s.breeds.leads.lies(e)).toBe(true); const hp = e.hp; s.fight.strike(e, strong, 'heavy', { x: 0, z: -1 }); expect(e.hp).toBeLessThan(hp);
    const log = run(s, 7, away); expect(had(log, 'lead', 'land')).toBe(1); expect(s.breeds.leads.of(e).mode).toBe('up');
  });
  it('a strong blow from behind does too, and he falls on whoever is before him', () => { const s = pit([foe('l1', 'leaden', 0, 0), foe('u1', undefined, 0, 1.4)]); run(s, 0.1); const [e, u] = s.enemies; e.state = 'chase'; e.yaw = Math.PI; u.p = at(0, 0, 1.4); s.player.p = at(0, 0, -1.8); s.fight.strike(e, strong, 'heavy', { x: 0, z: 1 }); expect(s.breeds.leads.lies(e)).toBe(true); const hp = u.hp; run(s, 1, q => { away(q); if (q.breeds.leads.of(e).t < 0.6) { const f = fwd(e.yaw); u.p = at(e.p.x + f.x * 1.1, 0, e.p.z + f.z * 1.1); u.act = null; } }); expect(u.hp).toBeLessThan(hp); });
  it('in the end the cloak goes to pieces, and he is only a man', () => { const { s, e } = meet(); for (let i = 0; i < 9 && !s.breeds.leads.of(e).split; i++) { s.breeds.leads.of(e).mode = 'lie'; s.breeds.leads.of(e).t = 0; e.state = 'recover'; e.act = null; s.fight.strike(e, strong, 'heavy', { x: 0, z: -1 }); } expect(s.breeds.leads.of(e).split).toBe(true); expect(['broken', 'kneel', 'dead']).toContain(e.state); });
  it('can be beaten', () => beaten(() => [foe('l1', 'leaden', -2, -3), foe('l2', 'leaden', 2, -4)]));
});
describe('the Cloven', () => {
  it('let alone, he goes his round and is whole', () => { const s = pit([foe('c1', 'cloven', 0, 0)]); run(s, 0.3, away); const e = s.enemies[0], hp = e.hp; e.hp -= 80; const log = run(s, 9, away); expect(had(log, 'cleft', 'walk')).toBe(1); expect(had(log, 'cleft', 'shut')).toBe(1); expect(e.hp).toBe(hp); });
  it('cut on his round he stays as he is, and it costs him more', () => { const s = pit([foe('c1', 'cloven', 0, 0)]); run(s, 0.3, away); const e = s.enemies[0]; e.hp -= 60; let cut = 0; const log = run(s, 7, q => { away(q); const c = q.breeds.clefts.of(e); if (c.mode === 'walk' && c.t > 0.5 && !cut) { cut = e.hp; q.fight.smite(e, { dmg: 20, poise: 10, react: 'stagger', push: 1 }, { x: 0, z: -1 }); } }); expect(cut).toBeGreaterThan(0); expect(had(log, 'cleft', 'torn')).toBe(1); expect(had(log, 'cleft', 'shut')).toBe(0); expect(e.hp).toBeCloseTo(cut - 20 * (1 + BREED.cloven.more), 0); });
  it('can be beaten', () => beaten(() => [foe('c1', 'cloven', -2, -3), foe('c2', 'cloven', 2, -4)]));
});
describe('the Stung', () => {
  it('cut, he loses his hornets, and they go for whoever is nearest', () => {
    for (const near of [true, false]) { const s = pit([foe('s1', 'stung', 0, 0), foe('u1', undefined, 6, 0)]); run(s, 0.2, away); const [e, u] = s.enemies; let hurt = 0; const hp = u.hp, log = run(s, 4, (q, ev) => { q.player.hp = 100; q.player.p = near ? at(1.5, 0, 9) : at(0, 0, 20); u.p = near ? at(12, 0, -12) : at(1, 0, 1); u.act = null; hurt += ev.filter(x => x.t === 'hurt').length; if (e.hp > 0 && q.time < 0.4) { e.p = at(0, 0, near ? 6 : 0); if (q.breeds.stings.of(e).nest) q.fight.wear(e, 999, 1); } }); expect(had(log, 'swarm', 'loose')).toBe(1); if (near) expect(hurt).toBeGreaterThan(1); else { expect(hurt).toBe(0); expect(u.hp).toBeLessThan(hp); } }
  });
  it('he comes in on a man who keeps his distance, with his hornets or without', () => {
    for (const nest of [true, false]) for (const drift of [0, 1.5, 3]) { const s = pit([foe('s1', 'stung', 3, -6)]); let last = 1, worst = 0, n = 0; run(s, 40, (q, ev) => { const e = q.enemies[0], P = q.player, x = P.p.x - e.p.x, z = P.p.z - e.p.z, l = Math.hypot(x, z) || 1, k = Math.max(-6, Math.min(6, (4 - l) * 4)), in20 = (v: number) => Math.max(-20, Math.min(20, v)); if (n++ === 30 && !nest) q.breeds.stings.of(e).nest = false; P.hp = 100; P.p.x = in20(P.p.x + (x / l * k - z / l * drift) / 60); P.p.z = in20(P.p.z + (z / l * k + x / l * drift) / 60); if (ev.some(o => o.t === 'windup')) last = n / 60; worst = Math.max(worst, n / 60 - last); }); expect(worst, `${nest} ${drift}`).toBeLessThan(12); }
  });
  it('a roll shakes them off, and they do not last', () => { const s = pit([foe('s1', 'stung', 0, 0)]); run(s, 0.2, away); s.enemies[0].p = at(0, 0, 13); s.fight.wear(s.enemies[0], 999, 1); run(s, 0.3); const w = s.breeds.stings.all[0]!; w.quiet = 0; w.sting = 0.4; w.at = 'hero'; w.p = { ...s.player.p, y: 1.3 }; run(s, 0.2, undefined, { dodge: true, mx: 1 }); expect(w.shy).toBe('hero'); run(s, 12, away); expect(s.breeds.stings.all.length).toBe(0); });
  it('can be beaten', () => beaten(() => [foe('s1', 'stung', -3, -6), foe('s2', 'stung', 0, -7), foe('s3', 'stung', 3, -6), foe('s4', 'stung', 5, -8)]));
});
