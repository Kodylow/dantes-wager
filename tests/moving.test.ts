import { expect, it } from 'vitest';
import gym from '../src/levels/gym.ts';
import { Moving, movingIds } from '../src/render/moving.ts';
import { Sim } from '../src/sim/sim.ts';
import { play } from '../src/bot/bot.ts';
it('draws every moving or vanishing solid where the simulation has it', () => {
  const sim = new Sim(gym), m = new Moving(gym); play(sim, undefined, 1, 40); m.update(sim, 1, 0);
  const ids = [...movingIds(gym)].filter(id => gym.solids.some(s => s.id === id && s.skin !== 'none')); expect(m.root.children.length).toBe(ids.length); expect(sim.movers.length).toBeGreaterThan(0);
  for (const v of sim.movers) { const i = gym.solids.filter(s => ids.includes(s.id)).findIndex(s => s.id === v.solid), g = m.root.children[i], s = gym.solids.find(q => q.id === v.solid)!; expect(g.position.x + s.c.x).toBeCloseTo(v.c.x, 4); expect(g.position.y + s.c.y).toBeCloseTo(v.c.y, 4); expect(g.position.z + s.c.z).toBeCloseTo(v.c.z, 4); }
});
