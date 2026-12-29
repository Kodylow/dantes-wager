import { describe, expect, it } from 'vitest';
import { Bot } from '../src/bot/bot.ts';
import { LEVELS } from '../src/levels/index.ts';
import { Sim } from '../src/sim/sim.ts';
import type { SimEvent } from '../src/sim/types.ts';

/** Everything the game would hear in one visit: it hears only what a tick tells it. */
const heard = (id: string) => { const s = new Sim(LEVELS[id]!, 1), b = new Bot(s), out: SimEvent[] = []; while (s.time < 1500) { if (s.cutscene) s.endCutscene(); const over = s.done; out.push(...s.step(b.think())); if (over) break; } return out; };
describe('what happens as a scene ends', () => {
  it('is heard, and once: the armour, and the way out of the last canto', () => { const all = heard('dis'); expect(all.filter(e => e.t === 'set').map(e => e.id)).toEqual(['stars']); expect(all.filter(e => e.t === 'next').map(e => e.level)).toEqual(['end']); }, 60_000);
  it('is heard, and once: what the poets give him', () => { const all = heard('limbo'); expect(all.filter(e => e.t === 'won').length).toBe(1); expect(all.filter(e => e.t === 'next').length).toBe(1); }, 60_000);
});
