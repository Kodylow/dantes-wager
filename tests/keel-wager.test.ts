import { expect, it } from 'vitest';
import { Charon } from '../src/sim/guardians/charon.ts';
import arena from '../src/sim/guardians/arenas/charon.ts';
import { keelStart, KeelWager } from '../src/sim/keel.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT } from '../src/sim/types.ts';
import { PLAYERS } from '../tools/lab/players.ts';

function attempt(move: 'jump' | 'early' | 'dodge' | 'none' | 'unguarded', short = true) {
  const s = new Sim(arena, 1), score = new KeelWager();
  expect(s.resume(keelStart())).toBe(true);
  const boss = s.guardians.all[0] as Charon;
  expect(boss.phase).toBe('keel');
  expect(s.objective).toBe('Hold the keel');
  boss.shortEnding = short;
  const bot = new PLAYERS.expert(s, 1);
  let jumps = 0;
  const cues: string[] = [];
  for (let i = 0; i < 3000 && !score.result; i++) {
    const a = boss.act, input = bot.think();
    if (move === 'unguarded') input.parry = false;
    if (a?.kind === 'rake') {
      input.jump = move === 'jump' && a.t > 1.06 || move === 'early' && a.t > 0.5;
      input.dodge = move === 'dodge' && a.t > 1.26;
    }
    s.step(input);
    jumps += s.events.filter(e => e.t === 'jump' || e.t === 'leap').length;
    for (const e of s.guardians.events) cues.push(e.what);
    score.observe(s);
    score.observe(s); // repeated frame cannot award a second turn
  }
  return { score, jumps, cues, ticks: s.tick };
}

it('wins with one jump and two real fist turns, without the long ending', () => {
  const { score, jumps, cues } = attempt('jump');
  expect(jumps).toBe(1);
  expect(score.result).toBe('won');
  expect(score.turns).toBe(2);
  expect(cues).toContain('vex-lower');
  expect(cues).toContain('won');
  expect(cues).not.toContain('vex-word');
});

it('also accepts a dodge and keeps the story ending intact', () => {
  const short = attempt('dodge'), long = attempt('dodge', false);
  expect(short.score.result).toBe('won');
  expect(long.score.result).toBe('won');
  expect(long.cues).toContain('vex-word');
  expect(long.score.sheathed).toBe(short.score.sheathed);
  expect(long.ticks - short.ticks).toBeGreaterThan(1200);
});

it.each(['none', 'early', 'unguarded'] as const)('loses on a wound with %s defense', move => {
  const { score } = attempt(move);
  expect(score.result).toBe('wound');
  expect(score.turns).toBe(move === 'unguarded' ? 0 : 1);
});

it.each(['deck', 'hull'] as const)('allows a single timed jump but punishes standing still on the %s', phase => {
  const run = (start: number) => {
    const s = new Sim(arena, 1), saved = keelStart();
    saved.guardians.charon = { phase };
    s.resume(saved);
    const boss = s.guardians.all[0] as Charon, bot = new PLAYERS.expert(s, 1);
    let time = 0;
    for (let i = 0; i < 1200; i++) {
      if (boss.act?.kind !== (phase === 'deck' ? 'sweep' : 'swat')) {
        if (time) return true;
        s.step(bot.think());
        continue;
      }
      s.step({ ...NO_INPUT, jump: ++time >= start });
      if (s.events.some(e => e.t === 'hurt')) return false;
    }
    throw Error('Sweep never finished');
  };
  expect(run(Infinity)).toBe(false);
  expect(run(1)).toBe(false);
  expect(Array.from({ length: 40 }, (_, j) => 4 * (j + 1)).some(run)).toBe(true);
});
