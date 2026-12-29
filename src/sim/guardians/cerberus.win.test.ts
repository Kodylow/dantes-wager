import { describe, expect, it } from 'vitest';
import { EXPERT, NOVICE } from '../../bot/bot.ts';
import { NO_INPUT, type Input } from '../types.ts';
import ARENA from './arenas/cerberus.ts';
import { toward } from './base.ts';
import { GuardedSim } from './index.ts';
import { trial } from './trial.ts';
import { at, BASILICA, him } from './cerberus.testkit.ts';

describe('winning', () => {
  it.each([['proving ground', ARENA], ['basilica at y -6', BASILICA]] as const)('expert wins 20 of 20, %s', (_n, level) => { for (let s = 1; s <= 20; s++) { const r = trial(level, s, EXPERT); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBeLessThanOrEqual(2); } });
  it.each([['proving ground', ARENA], ['basilica at y -6', BASILICA]] as const)('novice wins at least 8 of 10, %s', (_n, level) => { let ok = 0; for (let s = 1; s <= 10; s++) ok += +trial(level, s, NOVICE).ok; expect(ok).toBeGreaterThanOrEqual(8); });
  it('replays exactly', () => {
    const log: Input[] = [], a = trial(ARENA, 4, NOVICE, 600, undefined, (_s, i) => log.push(i)), s = new GuardedSim(ARENA, 4); for (const i of log) s.step(i);
    expect(s.hash()).toBe(a.hash); expect(trial(ARENA, 4, NOVICE).hash).toBe(a.hash);
  });
  it('blades never win', () => { let n = 0; const r = trial(ARENA, 1, EXPERT, 120, s => ({ ...toward(s.player.p, him(s).p), attack: n++ % 20 < 2 })); expect(r.ok).toBe(false); expect(r.beats.some(b => b[0] === 'steel')).toBe(true); expect(r.beats.some(b => b[0] === 'fed')).toBe(false); });
  it('standing still never wins', () => { const r = trial(ARENA, 1, EXPERT, 120, s => him(s).state === 'sleep' ? toward(s.player.p, at(0, 0, 0)) : NO_INPUT); expect(r.ok).toBe(false); expect(r.hurts).toBeGreaterThan(0); });
  it('death keeps what was fed, and the fight can still be won', () => { let killed = 0; const r = trial(ARENA, 2, EXPERT, 600, undefined, s => { const g = him(s); if (killed < g.fed && g.fed < 3 && g.state !== 'fed') { killed++; s.guardians.kill(); } }); expect(killed).toBe(2); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBeGreaterThanOrEqual(2); });
  it.each(['ear', 'nose', 'eye'] as const)('any head may be the last: %s', sense => { for (const level of [ARENA, BASILICA]) { let set = false; const r = trial(level, 3, EXPERT, 300, undefined, s => { const g = him(s); if (!set && g.state === 'hunt') { set = true; for (const q of g.heads) if (q.sense !== sense) { q.fed = true; q.state = 'quiet'; } g.state = 'stalk'; g.t = 0; } }); expect(r.ok, JSON.stringify(r)).toBe(true); } });
});
