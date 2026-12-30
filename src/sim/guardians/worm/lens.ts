import type { V3 } from '../../types.ts';
import { clamp, DT, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import { mark, type Mark, Operator, play } from '../operator.ts';
import { RIDES, type Worm } from '../worm.ts';
import { HEADS, LINKS, linkOf, M } from './plan.ts';

/** Where the camera would stand. On the field it is low, with two of the heads in it; in the gullet close behind him; on the chain beside him, with all of the dog over the end of it. In the rides one operator has it, and there is no cut. */
const mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
const ops = new WeakMap<Worm, Operator>();
export function lens(g: Worm, at: V3): CameraHint | null {
  let O = ops.get(g); if (!O) ops.set(g, O = new Operator()); if (g.phase === 'sleep') { O.drop(); return null; }
  const d = g.mine(at), m = g.ride || g.won ? ride(g, d) : stage(g, d), h = m ? null : hint(g, d); O.rest += DT; if (m) O.rest = 0; const now = h?.look ? play(d, { look: g.mine(h.look), dist: h.dist ?? 6.4, height: h.height, fov: h.fov }, 0.34) : null;
  if (m || now && O.live && O.rest < 0.7) { const c = O.carry(d, m ?? now!, now); return { shot: { eye: g.world(c.eye), at: g.world(c.at), fov: c.fov, cut: 0, rider: !!m } }; }
  O.drop(); return h;
}
function hint(g: Worm, d: V3): CameraHint | null {
  const look = (q: V3) => g.world(q), H = g.frame.heads, live = HEADS.filter(i => H[i].life > 0.5);
  switch (g.phase) {
    case 'wake': return { dist: 8.4, height: -0.2, fov: 74, look: look(v(0, 9, 0)) };
    case 'field': { const up = g.acts.find(a => a.kind === 'dive' && a.hit); if (up) return { dist: 15, height: 2.6, fov: 78, look: look(v(lerp(d.x, up.at.x, 0.8), 7, lerp(d.z, up.at.z, 0.8))) }; const a = g.acts.at(-1), q = a && a.kind !== 'dive' ? H[a.head].p : null; return { dist: 9, height: 0.6, fov: 76, look: look(q ? v(lerp(0, q.x, 0.45), lerp(7, q.y, 0.35), lerp(2, q.z, 0.3)) : v(d.x * 0.2, 7, 0)) }; }
    case 'back': { const a = g.acts.at(-1), q = a && H[a.head].life > 0.5 ? H[a.head].p : H[live[0] ?? 0].p; return { dist: 7.8, height: 1.3, fov: 76, look: look(v(q.x * 0.4, M.back.y + 4.5, M.back.c.z + 11)) }; }
    case 'throat': return { dist: 5.2, height: 0.5, fov: 70, look: look(v(0, M.throat.y + 2, Math.min(4, d.z + 14))) };
  }
  return null;
}
/** Up the chain: outside it and a little below, so that what it is made fast to stands over him, and the drop under. */
function stage(g: Worm, d: V3): Mark | null {
  if (g.phase !== 'chain') return null; const i = linkOf(d), q = LINKS[Math.min(LINKS.length - 1, Math.max(0, i < 0 ? g.best : i) + 2)];
  return mark(d, v(d.x + 6.2, d.y + 2.3, d.z - 7.4), v(lerp(d.x, q.x, 0.6), lerp(d.y + 1.4, q.y + 4, 0.55), lerp(d.z, q.z, 0.8)), 72, 0.5);
}
/** From Dante, metres: aside, up, towards +Z; how far the look leans to the head he has to do with; field of view; seconds to get there. */
type Place = [number, number, number, number, number, number];
const PATHS: Record<string, Place[]> = {
  gulp: [[7, 3.4, 8, 0, 70, 0.5], [9, 2, 11, 0.4, 70, 0.7], [0.6, 1.4, 5, 0, 74, 0.5]],
  burst: [[-3.4, 0.9, -3, 0, 62, 0.5], [7, 1, 10, 0.2, 74, 0.5], [9, 2.4, -12, 0, 78, 1.2]],
  earth: [[3.4, 1, -4.2, 0.15, 60, 0.6], [4.4, 1.2, -6, 0.4, 64, 0.8], [5, 0, -8, 0.3, 70, 0.6], [6, 2, -9, 0.45, 74, 0.8], [5, 2.6, -7, 0.5, 70, 0.5], [6, 4, -6, 0.3, 66, 0.5], [3.4, 2, -3.6, 0.1, 54, 0.5], [8, 5, 11, 0.1, 74, 1.2], [5, 2.6, 8, 0, 58, 1.6]],
};
function ride(g: Worm, d: V3): Mark { const R = g.ride ?? { id: 'earth' as const, step: 8 }, [x, y, z, k, fov, time] = PATHS[R.id][Math.min(R.step, RIDES[R.id].length - 1)], s = d.x > 0 && R.id === 'gulp' ? -1 : 1, i = R.id === 'earth' ? (R.step === 1 ? Math.max(0, g.fed) : HEADS.find(i => i !== g.fed && g.frame.heads[i].life > 0.5) ?? 1) : 1, up = R.id === 'burst' && R.step === 2 ? v(0, 16 * g.frame.up, 0) : v(); return mark(d, v(d.x + x * s, d.y + 1 + y, d.z + z), mix(v(d.x, d.y + 1.1 + up.y * 0.3, d.z), g.frame.heads[i].p, clamp(k, 0, 1)), fov, time); }
