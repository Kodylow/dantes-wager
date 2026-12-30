import { LEVELS } from '../levels/index.ts';
import { WITHIN } from '../levels/order.ts';
import { leave } from '../sim/passage.ts';
import type { Sim } from '../sim/sim.ts';

/** Where a circle is broken by a guardian's ground, whoever plays one level by itself (the bot, the lab, a tool that takes pictures) goes on behind it: he comes in by the door that the ground leads to, with what he had. The ground is a level of its own and is played by itself.
 *  Gives the point of the route he goes on from, or null if this is the end. The game goes the real way, and so does tools/resume.ts. */
export function through(s: Sim): number | null {
  const to = s.going?.level; if (!to || !(to in WITHIN) || s.level.id in WITHIN) return null;
  const at = LEVELS[to]!.triggers.flatMap(t => t.actions).flatMap(a => a.do === 'next' && a.level === s.level.id && a.at ? [a.at] : [])[0], door = at && s.level.doors?.[at]; if (!door) return null;
  const way = leave(s)!; return s.enter({ ...way, at }) ? door.i : null;
}
/** The same for a bot, which goes on from there. False at the end. */
export function goesOn(s: Sim, b: { at(i: number): void }): boolean { const i = through(s); if (i === null) return false; b.at(i); return true; }
