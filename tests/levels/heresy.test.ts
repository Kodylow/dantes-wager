import { describe, expect, it } from 'vitest';
import heresy from '../../src/levels/heresy.ts';
import { EXPERT, play } from '../../src/bot/bot.ts';
import { Sim } from '../../src/sim/sim.ts';
import type { Level, RoutePoint } from '../../src/sim/types.ts';
import { at } from '../../src/levels/kit.ts';

const run = (l: Level, seed: number, limit = 420) => play(new Sim(l, seed), EXPERT, seed, limit);
const outward = heresy.winds.filter(w => !(w.dir.x > 0)), inward = heresy.winds.filter(w => w.dir.x > 0);

describe('the burning tombs', () => {
  it('is finished by the bot on 20 seeds', () => { for (let s = 1; s <= 20; s++) { const r = run(heresy, s); expect(r.ok, JSON.stringify(r)).toBe(true); } }, 60000);
  it('needs the outward breath: over the fire, take one away and its gap cannot be crossed', () => {
    const [first, ...rest] = outward, taught = run({ ...heresy, winds: heresy.winds.filter(x => x !== first) }, 1);
    expect(taught.ok).toBe(true); expect(taught.states.climb).toBeGreaterThan(run(heresy, 1).states.climb + 0.8); // the first is taught over a pit you climb out of
    for (const w of rest) { const r = run({ ...heresy, winds: heresy.winds.filter(x => x !== w) }, 1); expect(r.ok, JSON.stringify(w)).toBe(false); }
  }, 60000);
  it('turns the rule on its head: a leap against the inward breath falls short', () => {
    for (const w of inward) { const r = run({ ...heresy, winds: heresy.winds.map(x => x === w ? { ...x, on: x.period } : x) }, 1); expect(r.ok, JSON.stringify(w)).toBe(false); }
  }, 60000);
  it('lets the climb to the great lid be made, and the message be given', () => {
    const i = heresy.route.findLastIndex(w => w.mode === 'interact' && w.p.z === -291), up: RoutePoint[] = [{ p: at(-26.5, 15.5, -304.5), mode: 'climb' }, { p: at(-17, 21, -304.5), mode: 'climb' }, { p: at(-10, 21, -304.5), mode: 'interact' }, { p: at(-10, 2, -262), mode: 'leap' }];
    const route = [...heresy.route.slice(0, i + 1), ...up, ...heresy.route.slice(i + 1)], sim = new Sim({ ...heresy, route }, 1), r = play(sim, EXPERT, 1, 420);
    expect(r.ok, JSON.stringify(r)).toBe(true); expect(sim.seenScenes.has('heresy.guido')).toBe(true);
  }, 30000);
});
