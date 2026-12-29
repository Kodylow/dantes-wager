import { describe, expect, it } from 'vitest';
import { Bot } from '../src/bot/bot.ts';
import { LEVELS } from '../src/levels/index.ts';
import { Sim } from '../src/sim/sim.ts';

describe('going back to the last checkpoint by choice', () => {
  it.each(['wood', 'styx'])('wakes him there in %s, counts no death, and he can go on to the end', id => {
    const s = new Sim(LEVELS[id]!, 1), b = new Bot(s); let next = 40, times = 0;
    while (!s.done && s.time < 1800) {
      if (s.cutscene) s.endCutscene();
      if (s.time > next && s.player.state !== 'dead') {
        const deaths = s.deaths, at = { ...s.checkpoint }; s.giveUp(); next = Infinity; const e = s.step(b.think()); times++;
        expect(e.some(x => x.t === 'respawn')).toBe(true); expect(e.some(x => x.t === 'death')).toBe(false); expect(s.deaths).toBe(deaths);
        expect(Math.hypot(s.player.p.x - at.x, s.player.p.y - at.y, s.player.p.z - at.z)).toBeLessThan(0.5);
      } else s.step(b.think());
      if (next === Infinity && times < 4 && s.player.state === 'ground') next = s.time + 50;
    }
    expect(times).toBeGreaterThan(2); expect(s.done).toBe(true);
  }, 120_000);
});
