import type { Input, Level } from '../types.ts';
import { Bot, EXPERT, type Profile } from '../../bot/bot.ts';
import { GuardedSim, type GuardianEvent } from './index.ts';

/** Every Bot takes a guardian's advice now; the old name still works. */
export { Bot as GuardianBot };
export interface Trial { ok: boolean; why: string; time: number; deaths: number; beats: [string, number][]; at: { x: number; y: number; z: number }; hash: string; hurts: number }
/** Play a level that has guardians. `ok` means the level ended with every guardian won. `player` replaces the bot, to test how it can be lost. */
export function trial(level: Level, seed = 1, profile: Profile = EXPERT, limit = 600, player?: (s: GuardedSim) => Input, onTick?: (s: GuardedSim, i: Input) => void): Trial {
  const s = new GuardedSim(level, seed), bot = new Bot(s, profile, seed), beats: [string, number][] = [], seen = new Set<string>(); let why = 'time limit', hurts = 0;
  const log = (e: GuardianEvent) => { if (!seen.has(e.what)) { seen.add(e.what); beats.push([e.what, Math.round(s.time * 10) / 10]); } };
  while (s.time < limit && s.tick < limit * 90) {
    if (s.cutscene) { s.endCutscene(); continue; }
    if (s.done) { why = 'finished'; break; } if (!player && bot.stuck > 14) { why = 'stuck'; break; } if (s.deaths > 25) { why = 'too many deaths'; break; }
    const i = player ? player(s) : bot.think(); for (const e of s.step(i)) if (e.t === 'hurt') hurts++; s.guardians.events.forEach(log); onTick?.(s, i);
  }
  return { ok: s.done && s.guardians.all.every(g => g.won), why, time: Math.round(s.time * 10) / 10, deaths: s.deaths, beats, at: { ...s.player.p }, hash: s.hash(), hurts };
}
