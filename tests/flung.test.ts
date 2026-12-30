import { describe, expect, it } from 'vitest';
import lust from '../src/levels/lust.ts';
import { FLUNG, STREAMS } from '../src/levels/lust/gale.ts';
import { Bot, EXPERT, NOVICE } from '../src/bot/bot.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type Input } from '../src/sim/types.ts';

/** In the ascent, some way along it, as after the last keeper falls. */
const riding = (seed = 2, id = 'ascent') => { const s = new Sim(lust, seed); for (let i = 0; i < 30; i++) { s.step({ ...NO_INPUT, look: 0 }); if (s.cutscene) s.endCutscene(); } (s as unknown as { flip(id: string, on: boolean): void }).flip(id, true); const p = STREAMS.find(x => x.id === id)!.path[id === 'ascent' ? 6 : 1]!; s.player.p = { ...p, y: p.y - 0.9 }; s.player.state = 'air'; s.player.vel = { x: 0, y: -1, z: 0 }; return s; };
const step = (s: Sim, o: Partial<Input> = {}) => { s.step({ ...NO_INPUT, look: 0, ...o }); if (s.cutscene) s.endCutscene(); };
const upon = (s: Sim) => s.player.state !== 'air' && Math.abs(s.player.p.y - FLUNG.y) < 0.2 && Math.hypot(s.player.p.x - FLUNG.x, s.player.p.z - FLUNG.z) < 7;

describe('the stone past the end of the ascent', () => {
  it('catches whoever stays in the wind until it dies, and is not empty', () => { for (const hold of [{}, { mx: -0.87, mz: 0.49 }, { mx: -0.87, mz: 0.49, sprint: true }]) { const s = riding(); let i = 0; for (; i < 900 && !upon(s); i++) step(s, i > 60 && s.player.state === 'air' ? hold : {}); expect(upon(s), JSON.stringify({ hold, p: s.player.p, hp: s.player.hp })).toBe(true); for (let k = 0; k < 40; k++) step(s); expect(s.enemies.filter(e => e.spawn.group === 'flung' && e.state !== 'dormant').length).toBe(3); expect(s.player.hp).toBeGreaterThan(60); } });
  it('can be won, and the wind then goes up to the keep', () => { for (const [who, seed] of [[EXPERT, 1], [NOVICE, 2]] as const) { const s = riding(seed); for (let i = 0; i < 900 && !upon(s); i++) step(s); const bot = new Bot(s, who, seed); let fell = 0; for (let i = 0; i < 60 * 90 && !s.groupCleared('flung'); i++) { s.step(bot.think()); if (s.cutscene) s.endCutscene(); if (s.player.hp <= 0) fell++; s.player.hp = Math.max(s.player.hp, 40); } expect(s.groupCleared('flung')).toBe(true); } });
  it('has its own wind, which ends where the other does', () => { const s = riding(2, 'after'); for (let i = 0; i < 900 && !(i > 60 && s.player.state === 'ground'); i++) step(s); const l = STREAMS.find(x => x.id === 'after')!.land!; expect(Math.hypot(s.player.p.x - l.x, s.player.p.z - l.z)).toBeLessThan(4); expect(s.player.p.y).toBeCloseTo(l.y, 0); });
});
