import { beforeAll, describe, expect, it } from 'vitest';
import styx, { SEA, THRONG, WEST } from '../src/levels/styx.ts';
import { Bot, NOVICE } from '../src/bot/bot.ts';
import { LIVE } from '../src/sim/combat/fight.ts';
import { Sim } from '../src/sim/sim.ts';

/** The massed fight before the gate of Dis, in the story: it is let loose, it does not run dry, and it ends as the poem does. */
describe('the thousand before the gate of Dis', () => {
  const many = (s: Sim) => s.enemies.filter(e => e.spawn.group === 'throng'), up = (s: Sim) => many(s).filter(LIVE).length;
  const s = new Sim(styx, 2), b = new Bot(s, NOVICE, 2), log = { early: 0, most: 0, dead: 0, after: 0, host: 0, blows: 0, dived: 0, came: '', furies: false };
  beforeAll(() => {
    while (!s.done && s.time < 1500) {
      if (s.cutscene) { if (s.cutscene === 'styx.furies') log.furies = s.groupCleared('drivers') && s.groupCleared('great1') && s.groupCleared('great2'); s.endCutscene(); continue; }
      const ev = s.step(b.think()), has = (id: string) => s.fired.has(id);
      // The Furies wait for the last of the 520 or the last of the great ones, whichever falls later, so the dead are counted on the very tick they rise.
      if (!log.dead && has('furies')) log.dead = s.horde.dead;
      if (!has('siege1')) log.early = Math.max(log.early, up(s)); else if (!has('furies')) log.most = Math.max(log.most, up(s));
      else if (!has('eyes')) log.after = Math.max(log.after, has('flee') ? up(s) : 0);
      else { log.host = Math.max(log.host, up(s)); log.blows += ev.filter(e => e.t === 'hurt').length; log.dived += ev.filter(e => e.t === 'plunge').length; for (const e of ev) if (e.t === 'sent') log.came += e.cue + ' '; }
    }
  }, 120000);
  it('leaves the rest of the level as it was: nobody of the many wakes before Virgil is refused', () => { expect(log.early).toBe(0); });
  it('swells to a crowd, and there are always more than there are names on the list', () => { expect(log.most).toBeGreaterThanOrEqual(THRONG.most - 4); expect(log.dead).toBeGreaterThanOrEqual(THRONG.dead); expect(log.dead).toBeGreaterThan(THRONG.many); });
  it('lets the Furies rise only once the great ones and the scourgers are down, and then the many are gone', () => { expect(log.furies).toBe(true); expect(log.after).toBe(0); });
  it('ends when the one from Heaven walks through them: nobody strikes, they go into the water, and the gate opens', () => {
    expect(log.host).toBeGreaterThan(40); expect(log.blows).toBe(0); expect(log.came).toContain('seen'); expect(s.fired.has('opened')).toBe(true); expect(s.seenScenes.has('styx.opened')).toBe(true); expect(s.done).toBe(true); expect(up(s)).toBe(0);
  });
  it('sends more than 35 of them into the water, taken over three days of play', () => {
    let n = log.dived; for (const seed of [3, 4]) { const s = new Sim(styx, seed), b = new Bot(s, NOVICE, seed); while (!s.done && s.time < 1500) { if (s.cutscene) { s.endCutscene(); continue; } const ev = s.step(b.think()); if (s.fired.has('eyes')) n += ev.filter(e => e.t === 'plunge').length; } } expect(n / 3).toBeGreaterThan(35); // where each one stands when he comes is chance: 37 to 46 go
  }, 120000);
  it('gives every one of them ground to land on', () => {
    const at = new Sim(styx, 1), h = styx.horde!; for (const m of h.mouths) for (const w of [-1, 0, 1]) { const x = m.to.x + m.along.x * m.wide * w, z = m.to.z + m.along.z * m.wide * w; expect(at.world.ground(x, z, 4, 0.3)?.y, `${x}, ${z}`).toBeCloseTo(3); expect(at.world.blocked(x, 3.05, z, 0.35, 1.6), `${x}, ${z}`).toBeFalsy(); expect(Math.abs(x + 84 + WEST)).toBeLessThan(h.within!.x); expect(Math.abs(z + 305 + SEA)).toBeLessThan(h.within!.z); }
  });
});
