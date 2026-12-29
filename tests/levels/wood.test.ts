import { describe, expect, it } from 'vitest';
import wood, { WOOD } from '../../src/levels/wood.ts';
import scenes from '../../src/story/wood.ts';
import { Sim } from '../../src/sim/sim.ts';
import { EXPERT, play } from '../../src/bot/bot.ts';
import { at } from '../../src/levels/kit.ts';
import type { Level, RoutePoint } from '../../src/sim/types.ts';

const go = (l: Partial<Level>, route: RoutePoint[], limit = 60) => play(new Sim({ ...wood, enemies: [], route, ...l }), EXPERT, 1, limit);
const end = (x: number, y: number, z: number) => ({ id: 'end', zone: { c: at(x, y + 1, z), h: at(3, 2, 3) }, actions: [{ do: 'next' as const, level: 'end' }] });

describe('the dark wood', () => {
  it('the star tree can be climbed from the canopy', () => {
    const r = go({ spawn: at(88, 15, -264.6), yaw: 0, triggers: [end(99.5, 40, -266)] }, [{ p: at(99.5, 40, -266), mode: 'climb' }]);
    expect(r.ok, JSON.stringify(r)).toBe(true);
  });
  it('nobody can climb back up the way the flight came down', () => {
    const r = go({ spawn: at(-24, 0, 12), yaw: 1.57, triggers: [end(-40, 5, 12)] }, [{ p: at(-40, 5, 12), mode: 'climb' }], 30);
    expect(r.ok).toBe(false);
  });
  it('nobody reaches the leopard, the lion or the wolf', () => {
    for (const [a, b] of [[at(0, 13, -204), at(0, 17.5, -211)], [at(86, 20, -430), at(86, 27, -440)], [at(4, 72, -566), at(4, 76, -580)]]) expect(go({ spawn: a, triggers: [end(b.x, b.y, b.z)] }, [{ p: b, mode: 'climb' }], 30).ok).toBe(false);
  });
  it('a missed leap out of the court costs a climb, not a life', () => {
    const r = go({ spawn: at(66, 13, -418), yaw: 1.57, triggers: [end(26, 18, -421)] }, [{ p: at(57.5, 19.4, -418), mode: 'climb' }, { p: at(41.5, 18.8, -419), mode: 'gust' }, { p: at(26, 18, -421), mode: 'gust' }], 120);
    expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBe(0);
  });
  it('the way out opens only after Virgil has answered', () => {
    const s = new Sim(wood); while (s.cutscene) s.endCutscene(); s.player.p = at(0, -9, 109);
    expect(s.prompt()).toBeNull();
  });
  it('draws every solid itself, and names every scene for the level', () => {
    expect(WOOD.forms.length).toBe(wood.solids.length); expect(wood.solids.every(s => s.hidden)).toBe(true);
    for (const s of scenes) { expect(s.id.startsWith('wood.')).toBe(true); expect(s.shots.reduce((a, q) => a + q.dur, 0)).toBeLessThan(90); }
  });
});
