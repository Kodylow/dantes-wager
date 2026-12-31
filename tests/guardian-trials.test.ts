import { expect, it } from 'vitest';
import { LEVELS, ORDER } from '../src/levels/index.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT } from '../src/sim/types.ts';
import { attemptFor, startPoint } from '../src/sim/trials.ts';
import { available, rematches, Records, TrialRun } from '../src/ui/trials.ts';
import { PLAYERS } from '../tools/lab/players.ts';

it.each(['field', 'throat', 'chain'] as const)('a clean %s win and an idle loss from the same checkpoint', id => {
  const start = startPoint(id);
  for (const active of [true, false]) {
    const s = new Sim(LEVELS[start.level], 1), score = attemptFor(id);
    expect(s.resume(start)).toBe(true);
    const bot = new PLAYERS.expert(s, 1);
    for (let i = 0; i < 5400 && !score.result; i++) {
      s.step(active ? bot.think() : { ...NO_INPUT });
      score.observe(s);
    }
    expect(score.result).toBe(active ? 'won' : 'wound');
    expect(score.ticks).toBe(active ? s.tick : 0);
  }
});

it('requires all four clean legs in order and sums only play time', () => {
  const run = new TrialRun('crossing');
  for (const id of ['keel', 'field', 'throat']) {
    expect(run.id).toBe(id);
    expect(run.complete(90)).toBeNull();
  }
  expect(run.id).toBe('chain');
  expect(run.complete(150)).toBe(420);
  expect(new TrialRun('crossing').id).toBe('keel');
  expect(new TrialRun('chain').complete(115)).toBe(115);
});

it('keeps the fastest time for each trial even when storage is blocked', () => {
  const records = new Records();
  expect(records.bank('chain', 630)).toBe(true);
  expect(records.bank('chain', 680)).toBe(false);
  expect(records.get('chain')).toBe(630);
  expect(records.get('crossing')).toBe(0);
});

it('opens encounters only after the relevant chapter', () => {
  expect(available(0, false)).toHaveLength(0);
  expect(available(ORDER.indexOf('limbo'), false).map(a => a[0])).toEqual(['arena-charon']);
  expect(available(11, false)).toHaveLength(rematches.length - 1);
  expect(available(11, true)).toEqual(rematches);
  for (const [id] of rematches) expect(LEVELS[id].guardians).toHaveLength(1);
});
