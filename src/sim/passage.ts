import { circle, PART } from '../levels/order.ts';
import type { Bears } from './keep.ts';
import { Sim } from './sim.ts';
import type { Level } from './types.ts';

/** From a circle into the ground of its guardian, and out again: into the same circle at one of its doors, or on into the next.
 *  The circle is kept as he left it and lies there until he comes back, so that he finds behind the door what he left before it. */
export interface Way { /** The door he comes in by; none is the beginning. */ at?: string; /** The circle as he left it. */ held?: unknown; bears?: Bears }

/** What goes with him as he leaves `s`, and null where a new circle begins and nothing does but what `carried` gives him there. `came`: how he came in here. */
export function leave(s: Sim, came: Way | null = null): Way | null {
  const to = s.going; if (!to || circle(to.level) !== circle(s.level.id)) return null;
  const held = s.level.id in PART ? came?.held : s.leave(), bears = s.bears();
  return { ...to.at ? { at: to.at } : {}, ...held ? { held } : {}, bears };
}
/** The next place, with him in it. What was kept may no longer fit a level that has been rebuilt: he then comes in by the same door, and only what lay behind him is as new. */
export function arrive(level: Level, way: Way | null, make: (l: Level) => Sim = l => new Sim(l)): Sim {
  if (way) for (const w of [way, { ...way, held: undefined }]) { const s = make(level); if (s.enter(w)) return s; }
  return make(level);
}
/** A save tells of the way in as well, while he is within, or has not yet come to a checkpoint. Only what has the right shape is believed. */
export function readWay(x: unknown): Way | null {
  if (!x || typeof x !== 'object') return null; const w = x as Record<string, unknown>, b = w.bears as Record<string, unknown> | undefined;
  return { ...typeof w.at === 'string' ? { at: w.at } : {}, ...w.held && typeof w.held === 'object' ? { held: w.held } : {}, ...b && typeof b === 'object' ? { bears: { grace: Number(b.grace) || 0, weapon: String(b.weapon), forms: (b.forms && typeof b.forms === 'object' ? b.forms : {}) as Record<string, number>, prayers: Array.isArray(b.prayers) ? b.prayers.filter((p): p is string => typeof p === 'string') : [], ...Array.isArray(b.ways) ? { ways: b.ways.filter((q): q is string => typeof q === 'string') } : {} } } : {} };
}
