import { describe, expect, it } from 'vitest';
import { Bot, EXPERT, NOVICE, type Profile } from '../src/bot/bot.ts';
import { LEVELS } from '../src/levels/index.ts';
import { HORDE } from '../src/sim/horde/horde.ts';
import { Sim } from '../src/sim/sim.ts';
import { hdist } from '../src/sim/math.ts';
import { NO_INPUT, type SimEvent } from '../src/sim/types.ts';

const awake = (s: Sim) => s.enemies.filter(e => e.state !== 'dead' && e.state !== 'dormant'), start = (seed = 1) => { const s = new Sim(LEVELS.slaughter, seed); while (s.cutscene) s.endCutscene(); return s; };
const wade = (who: Profile, seed: number, secs: number, each?: (s: Sim) => void) => { const s = start(seed), b = new Bot(s, who, seed), log: (SimEvent & { at: number })[] = []; while (s.time < secs && !s.groupCleared('horde')) { for (const e of s.step(b.think())) log.push({ ...e, at: s.time }); each?.(s); } return { s, log }; };
/** He stands and guards, and cannot die: what do they do? */
const stand = (secs: number, each?: (s: Sim) => void) => { const s = start(), log: SimEvent[] = []; for (let i = 0; i < secs * 60; i++) { s.player.hp = 100; log.push(...s.step({ ...NO_INPUT, look: 0 })); each?.(s); } return { s, log }; };

describe('the horde', () => {
  it('faces him with thirty the moment it opens, and grows to sixty as they die', () => { const s = start(); for (let i = 0; i < 20; i++) s.step(NO_INPUT); expect(awake(s).length).toBeGreaterThanOrEqual(30); let most = 0; for (const seed of [1, 2]) wade(EXPERT, seed, 60, q => { most = Math.max(most, awake(q).length); }); expect(most).toBeGreaterThan(45); expect(most).toBeLessThanOrEqual(70); });
  it('closes round him, shoulder to shoulder but not inside one another, and leaves the view behind him open', () => {
    const { s } = stand(7), near = awake(s).filter(e => hdist(e.p, s.player.p) < 6); expect(near.length).toBeGreaterThan(18); let deep = 0; for (const a of near) for (const b of near) if (a.id < b.id && hdist(a.p, b.p) < 0.42) deep++; expect(deep).toBeLessThan(near.length * 0.25);
    const behind = near.filter(e => e.p.z - s.player.p.z > 1.5 && Math.abs(e.p.x - s.player.p.x) < 1.2); expect(behind.length).toBeLessThanOrEqual(3);
  });
  it('surges and leaps', () => { const { log } = stand(14); expect(log.filter(e => e.t === 'surge').length).toBeGreaterThanOrEqual(2); expect(log.filter(e => e.t === 'pounce').length).toBeGreaterThanOrEqual(4); });
  it('loses heart where the killing is, and never all at once', () => { let worst = 0; const { log } = wade(EXPERT, 1, 45, s => { if (s.horde.awake > 12 && !s.rites.sent?.here) worst = Math.max(worst, s.horde.routed / s.horde.awake); }); expect(log.filter(e => e.t === 'rout').length).toBeGreaterThan(3); expect(worst).toBeLessThan(HORDE.fear.share + 0.2); });
  it('can be killed to the last one, by a good player and a new one, within three minutes', () => { for (const who of [EXPERT, NOVICE]) { const { s } = wade(who, 1, 180); expect(s.groupCleared('horde')).toBe(true); } });
  it('is the same each time', () => { const run = () => { const { s } = wade(EXPERT, 3, 12); return s.enemies.map(e => `${e.state}${e.p.x.toFixed(4)},${e.p.z.toFixed(4)}`).join(); }; expect(run()).toBe(run()); });
  it('costs little', () => { const s = start(), b = new Bot(s, EXPERT, 1); for (let i = 0; i < 300; i++) s.step(b.think()); const t = performance.now(); for (let i = 0; i < 900; i++) s.step(b.think()); expect((performance.now() - t) / 900).toBeLessThan(3); });
  it('goes round what stands about, and what is thrown at it breaks it and dies', () => {
    const { s } = stand(8), T = s.level.horde!.things!; expect(s.horde.smashed.length).toBeLessThan(3); const rack = T.findIndex(t => t.kind === 'rack' && !s.horde.smashed.some(b => b.i === T.indexOf(t))), t = T[rack]!, e = awake(s).find(q => q.common && !q.act && (q.state === 'circle' || q.state === 'chase'))!;
    e.p = { x: t.x + Math.sin(t.yaw) * 1.3, y: 0, z: t.z + Math.cos(t.yaw) * 1.3 }; e.state = 'launch'; e.vy = 2; e.t = 2; e.push = { ...e.push, x: -Math.sin(t.yaw) * 14, z: -Math.cos(t.yaw) * 14 }; for (let i = 0; i < 30; i++) { s.player.hp = 100; s.step({ ...NO_INPUT, look: 0 }); } expect(s.horde.smashed.some(b => b.i === rack)).toBe(true); expect(e.state).toBe('dead');
  });
  it('leaves a wreck behind: most of what stood there is broken by the end, and not all at once', () => { const { s } = wade(EXPERT, 1, 15), early = s.horde.smashed.length, /* over six fights: one alone runs from 10 to 20 of the 20, about 16 on the whole, and three can all be low ones */ end = [1, 2, 3, 4, 5, 6].reduce((n, seed) => n + wade(EXPERT, seed, 90).s.horde.smashed.length, 0) / 6, all = s.level.horde!.things!.length; expect(early).toBeGreaterThan(1); expect(early).toBeLessThan(all * 0.7); expect(end).toBeGreaterThan(all * 0.6); });
});
