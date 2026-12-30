import { beforeAll, describe, expect, it } from 'vitest';
import gluttony, { FEAST } from '../../src/levels/gluttony.ts';
import gym from '../../src/levels/gym.ts';
import { Bot, NOVICE } from '../../src/bot/bot.ts';
import { LIVE } from '../../src/sim/combat/fight.ts';
import { inZone } from '../../src/sim/math.ts';
import { Sim } from '../../src/sim/sim.ts';
import { NO_INPUT, type Hazard, type Level, type Surface } from '../../src/sim/types.ts';

/** The starved in the kitchens' yard: what lets them loose, what holds them, and what ends it. */
describe('the starved in the kitchens', () => {
  const s = new Sim(gluttony, 1), b = new Bot(s, NOVICE, 1), many = () => s.enemies.filter(e => e.spawn.group === 'starved' && LIVE(e)).length, log = { early: 0, most: 0, dead: 0, wide: false, carvers: false, after: 99, began: 0, over: 0, hooks: false };
  beforeAll(() => {
    while (!s.fired.has('larder') && s.time < 700) {
      if (s.cutscene) { s.endCutscene(); continue; } s.step(b.think()); const has = (id: string) => s.fired.has(id);
      if (!has('feast')) log.early = Math.max(log.early, many()); else if (!has('feast-over')) { log.began ||= s.time; log.most = Math.max(log.most, many()); log.dead = s.horde.dead; if (!has('damper-wide') && s.isOn('rail-0')) log.hooks = true; }
      if (has('feast-hot') && !log.carvers) log.carvers = s.groupCleared('carvers') && s.groupCleared('carvers2'); if (has('damper-wide')) log.wide = true; if (has('feast-done')) { log.over ||= s.time; log.after = many(); }
    }
  }, 120000);
  it('leaves the kitchens quiet until the first damper has been opened', () => { expect(log.early).toBe(0); expect(log.most).toBeGreaterThanOrEqual(FEAST.most - 2); });
  it('ends when the second damper is thrown wide, not before both carvers are down, and only then do the hooks turn', () => { expect(log.wide).toBe(true); expect(log.carvers).toBe(true); expect(log.hooks).toBe(false); expect(log.after).toBe(0); expect(log.dead).toBeGreaterThan(200); expect(s.fired.has('larder')).toBe(true); });
  it('lasts minutes and not a quarter of an hour', () => { expect(log.over - log.began).toBeGreaterThan(60); expect(log.over - log.began).toBeLessThan(300); });
  it('gives every one of them ground to land on inside the yard', () => { const at = new Sim(gluttony, 1), h = gluttony.horde!, W = h.within!; for (const m of h.mouths) for (const w of [-1, 0, 1]) { const x = m.to.x + m.along.x * m.wide * w, z = m.to.z + m.along.z * m.wide * w; expect(at.world.ground(x, z, 1.4, 0.3)?.y, `${x}, ${z}`).toBeCloseTo(0.5); expect(at.world.blocked(x, 0.55, z, 0.35, 1.6), `${x}, ${z}`).toBeFalsy(); expect(Math.abs(x - W.c!.x)).toBeLessThan(W.x); expect(Math.abs(z - W.c!.z)).toBeLessThan(W.z); } });
  it('puts whoever stands at the second damper above the fire', () => { const wide = gluttony.hazards.find(h => h.id === 'oven-wide')!, lever = gluttony.triggers.find(t => t.id === 'damper-wide')!.zone!; expect(inZone({ x: lever.c.x, y: 4.6, z: lever.c.z }, wide.zone)).toBe(false); expect(inZone({ x: -6, y: 0.5, z: -125 }, wide.zone)).toBe(true); });
});

/** The rule under it, which any level may ask for. */
describe('fire and mire that count for foes too', () => {
  const P = gym.spawn, zone = { c: { x: P.x, y: P.y, z: P.z - 6 }, h: { x: 3, y: 3, z: 3 } };
  const stand = (jet: Partial<Hazard>, mud?: Partial<Surface>) => {
    const l: Level = { ...gym, enemies: [{ id: 'a', kind: 'umbra', p: { x: P.x, y: P.y, z: P.z - 6 }, yaw: 0, group: 'a' }], triggers: [], sieges: [], strikes: [], hazards: [{ id: 'j', kind: 'jet', zone, rest: 0, warn: 0, on: 1, phase: 0, dps: 100, ...jet }], surfaces: mud ? [{ id: 'm', kind: 'mire', zone, ...mud }] : [] };
    const s = new Sim(l, 1), e = s.enemies[0]!, full = e.hp; for (let i = 0; i < 40; i++) s.step(NO_INPUT); return { s, e, lost: full - e.hp };
  };
  it('burns a foe only where a level asks for it', () => { expect(stand({}).lost).toBe(0); expect(stand({ foes: true }).lost).toBeGreaterThan(10); });
  it('slows a foe in the mire only where a level asks for it', () => { const a = stand({ off: true }, {}), b = stand({ off: true }, { foes: 0.45 }); expect(a.s.rites.pace(a.e)).toBe(1); expect(b.s.rites.pace(b.e)).toBeCloseTo(0.45); });
  it('holds by the feet whoever is burned where he stands in mud', () => { const { s, e } = stand({ foes: true }, { foes: 0.45 }); expect(s.rites.arsenal.slow(e.id)).toBe(0); expect(stand({ foes: true }).s.rites.arsenal.slow('a')).toBeGreaterThan(0); });
});
