import { expect, it } from 'vitest';
import { LEVELS } from '../src/levels/index.ts';
import { Sim } from '../src/sim/sim.ts';
import { parseSave } from '../src/save.ts';
import { PLAYERS } from '../tools/lab/players.ts';

it('adds clearance once even across repeated cold returns', () => {
  const level = LEVELS.limbo, first = new Sim(level, 1).keep()!;
  let kept = first;
  for (let j = 0; j < 12; j++) {
    const sim = new Sim(level, 1);
    const save = parseSave(JSON.stringify({ level: level.id, kept }));
    expect(save && sim.resume(save.kept)).toBe(true);
    kept = sim.keep()!;
    expect(kept.p).toEqual(first.p);
    expect(kept.objective).toBe(first.objective);
  }
});

it.each([
  ['arena-charon', 'deck', 'Break his oar'],
  ['arena-charon', 'rise', 'Break his oar'],
  ['arena-worm', 'field', 'Make them bite each other'],
])('restores the instruction for the actual restart of %s in %s', (id, phase, cue) => {
  const level = LEVELS[id], sim = new Sim(level, 1), bot = new PLAYERS.expert(sim, 1);
  const guardian = sim.guardians.all[0];
  if (!('phase' in guardian)) throw new Error('The encounter has no phases');
  for (let tick = 0; tick < 3000 && guardian.phase !== phase; tick++) {
    if (sim.cutscene) sim.endCutscene();
    sim.step(bot.think());
  }
  expect(guardian.phase).toBe(phase);
  const kept = sim.keep()!;
  expect(kept.objective).toContain(cue);
  if (phase === 'rise') expect(kept.objective).not.toBe(sim.objective);
  const copy = parseSave(JSON.stringify({ level: id, kept: { ...kept, objective: 'previous instruction' } }));
  const fresh = new Sim(level, 1);
  expect(copy && fresh.resume(copy.kept)).toBe(true);
  expect(fresh.objective).toBe(kept.objective);
  expect(fresh.keep()?.objective).toBe(kept.objective);
});
