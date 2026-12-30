import type { Sim } from './sim.ts';
import type { RoutePoint } from './types.ts';

/** The authored destination may still be a river crossing away. Aim for
 * the real ladder on this deck, even when the boat is under way. */
export function ladder(s: Sim, point?: RoutePoint): RoutePoint | null {
  const id = point?.ladder;
  if (!id || s.hidden.has(id)) return null;
  const m = s.movers.find(x => x.solid === id);
  if (!m) return null;
  const solid = s.level.solids.find(x => x.id === id);
  if (!solid?.climb) return null;
  const y = m.c.y + solid.h.y;
  if (s.player.p.y >= y - 0.8) return null;
  return { mode: 'climb', p: {x:m.c.x, y, z:m.c.z}, r:0.01 };
}
