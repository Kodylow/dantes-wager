import { describe, expect, it } from 'vitest';
import poem from '../content/poem/longfellow.json';
import { ASHEN, at, Kit, level, zone } from '../src/levels/kit.ts';
import { EXPERT, play } from '../src/bot/bot.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT } from '../src/sim/types.ts';
import { asVerse } from '../src/story/verse.ts';

const chasm = (phase = 0) => { const k = new Kit(); k.slab(0, 0, 0, 8, 20, 2); k.slab(0, 0, -25, 8, 10, 2); k.go('run', 0, 0, -7); k.go('gust', 0, 0, -23); k.go('run', 0, 0, -26); // 10 m of air
  return level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 5), yaw: 0, killY: -20, winds: [{ zone: zone(0, 5, -10, 20, 20, 40), dir: at(0, 0, -1), strength: 12, period: 4, on: 2, phase }], triggers: [{ id: 'x', zone: zone(0, 1, -26, 6, 4, 4), actions: [{ do: 'next', level: 'end' }] }] }); };
const north = { ...NO_INPUT, mz: -1, sprint: true };
describe('leaping on the wind', () => {
  it('never happens by itself', () => { for (let p = 0; p < 4; p += 0.5) { const s = new Sim(chasm(p)); for (let i = 0; i < 600; i++) s.step(north); expect(s.player.p.z).toBeGreaterThan(-11); expect(s.deaths).toBe(0); } });
  it('is made by a press, and the bot can make it', () => { for (let seed = 1; seed <= 10; seed++) expect(play(new Sim(chasm(seed * 0.37), seed), EXPERT, seed, 60).ok).toBe(true); });
  it('forgives a press just before the gust', () => {
    const s = new Sim(chasm(0)); while (s.time < 3.7 || s.blowing(s.level.winds[0])) s.step(north); expect(s.player.state).toBe('ground');
    s.step({ ...north, jump: true }); for (let i = 0; i < 120; i++) s.step(north); expect(s.player.p.z).toBeLessThan(-19); expect(s.deaths).toBe(0);
  });
});
it('a trigger can take the player down in a long fall', () => {
  const l = chasm(); l.triggers = []; l.winds = []; l.triggers.unshift({ id: 'fall', zone: zone(0, 1, 0, 8, 4, 2), actions: [{ do: 'dive', to: at(0, 0, -25) }] }); const s = new Sim(l); while (s.player.state !== 'dive' && s.time < 5) s.step(north); expect(s.player.state).toBe('dive');
  for (let i = 0; i < 180; i++) s.step(NO_INPUT); expect(s.player.p.z).toBeCloseTo(-25);
});
it('quotations break where the poem does', () => {
  const p = poem as Record<string, string[]>, [a, b] = p['1'];
  expect(asVerse({ who: '', text: `${a} ${b}`, ref: [1, 1, 2] }, p)).toBe(`${a}\n${b}`);
  expect(asVerse({ who: '', text: `our life ${b}`, ref: [1, 1, 2] }, p)).toBe(`our life\n${b}`);
  expect(asVerse({ who: '', text: 'our own words', ours: true }, p)).toBe('our own words');
});
