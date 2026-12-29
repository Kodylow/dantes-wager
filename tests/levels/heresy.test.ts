import { describe, expect, it } from 'vitest';
import heresy from '../../src/levels/heresy.ts';
import { Bot, EXPERT, play } from '../../src/bot/bot.ts';
import { Sim } from '../../src/sim/sim.ts';
import { NO_INPUT, type Level, type RoutePoint } from '../../src/sim/types.ts';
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
    const [first, ...rest] = inward, held = (w: typeof first) => ({ ...heresy, winds: heresy.winds.map(x => x === w ? { ...x, on: x.period } : x) });
    expect(run(held(first), 1).states.climb).toBeGreaterThan(run(heresy, 1).states.climb + 0.8); // taught over a pit you climb out of
    for (const w of rest) { const r = run(held(w), 1); expect(r.ok, JSON.stringify(w)).toBe(false); }
  }, 60000);
  it('lets the climb to the great lid be made, and the message be given', () => {
    const i = heresy.route.findLastIndex(w => w.mode === 'interact' && w.p.z === -291), up: RoutePoint[] = [{ p: at(-26.5, 15.5, -304.5), mode: 'climb' }, { p: at(-17, 21, -304.5), mode: 'climb' }, { p: at(-10, 21, -304.5), mode: 'interact' }, { p: at(-10, 2, -262), mode: 'leap' }];
    const route = [...heresy.route.slice(0, i + 1), ...up, ...heresy.route.slice(i + 1)], sim = new Sim({ ...heresy, route }, 1), r = play(sim, EXPERT, 1, 420);
    expect(r.ok, JSON.stringify(r)).toBe(true); expect(sim.seenScenes.has('heresy.guido')).toBe(true);
  }, 30000);
  const until = (scene: string) => { const s = new Sim(heresy, 1), b = new Bot(s, EXPERT, 1); while (!s.seenScenes.has(scene) && s.time < 400) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); } return s; };
  const walk = (s: Sim, mx: number, mz: number, secs: number, stop: () => boolean) => { for (let i = 0; i < secs * 60 && !stop(); i++) { if (s.cutscene) s.endCutscene(); s.step({ ...NO_INPUT, mx, mz, sprint: true }); } };
  it('does not let anyone walk out on Farinata', () => { const s = until('heresy.farinata'), was = s.deaths; s.player.p = at(-30, 2, -282); walk(s, -1, 0, 8, () => s.deaths > was); expect(s.deaths).toBe(was + 1); expect(s.player.p.x).toBeGreaterThan(-66); });
  it('opens the way left once he has finished', () => { const s = until('heresy.cavalcante'), was = s.deaths; s.player.p = at(-30, 2, -282); walk(s, -1, 0, 2.2, () => s.player.p.x < -41); expect(s.deaths).toBe(was); });
  it('lets you climb back from the crag', () => { for (const [x, y, z] of [[-252.5, -3, -281], [-261, -6.5, -277], [-269, -9.5, -280]]) { const s = new Sim(heresy, 1); s.endCutscene(); s.player.p = at(x, y, z); walk(s, 1, 0, 20, () => s.player.p.y >= 1 && s.player.state === 'ground'); expect(s.player.p.y).toBeGreaterThanOrEqual(1); } });
  it('answers each answer', () => { for (const [option, trigger] of [['proud', 'proud'], ['all', 'all']]) { const s = until('heresy.farinata'); s.choices['heresy.farinata'] = option; s.step(NO_INPUT); s.step(NO_INPUT); expect(s.fired.has(trigger), trigger).toBe(true); } });
});
