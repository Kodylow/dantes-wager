import { describe, expect, it } from 'vitest';
import styx from '../../src/levels/styx.ts';
import { EXPERT, play } from '../../src/bot/bot.ts';
import { Sim } from '../../src/sim/sim.ts';

/** Twenty seeds, two to a test: since the thousand stand before the gate each run is long, and a slow machine must not run out of time. */
describe('styx, played to the end', () => {
  for (let from = 1; from < 20; from += 2) it(`is finished by a good player on seeds ${from} and ${from + 1}`, () => {
    for (let s = from; s < from + 2; s++) { const r = play(new Sim(styx, s), EXPERT, s); expect(r.ok, JSON.stringify(r)).toBe(true); }
  }, 60000);
});
