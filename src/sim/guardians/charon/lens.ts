import type { V3 } from '../../types.ts';
import { clamp, DT, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import { mark, type Mark, Operator, play } from '../operator.ts';
import { K, RIDES, type Charon } from '../charon.ts';
import { headOf, M, RUNGS, rungOf } from './plan.ts';

/** Where the camera would stand. On deck it looks up her length at him; when he gets up it goes down to the planks and looks up. One operator has it in the rides and there is no cut. */
const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
const ops = new WeakMap<Charon, Operator>();
export function lens(g: Charon, at: V3): CameraHint | null {
  let O = ops.get(g); if (!O) ops.set(g, O = new Operator()); if (g.phase === 'sleep') { O.drop(); return null; }
  const d = g.mine(at), m = g.ride || g.asleep ? ride(g, d) : stage(g, d), h = m ? null : hint(g, d); O.rest += DT; if (m) O.rest = 0; const now = h?.look ? play(d, { look: g.mine(h.look), dist: h.dist ?? 6.4, height: h.height, fov: h.fov }, 0.34) : null;
  if (m || now && O.live && O.rest < 0.7) { const c = O.carry(d, m ?? now!, now); return { shot: { eye: g.world(c.eye), at: g.world(c.at), fov: c.fov, cut: 0, rider: !!m } }; }
  O.drop(); return h;
}
function hint(g: Charon, d: V3): CameraHint | null {
  const face = headOf(g.frame), a = g.act, look = (q: V3) => g.world(q);
  switch (g.phase) {
    case 'wake': return { dist: 6.4, height: 0.2, fov: 66, look: look(v(0, 5, -26)) };
    case 'deck': return a?.kind === 'chop' && a.hit ? { dist: 6.6, height: 1.2, fov: 70, look: look(v(a.at.x * 0.5, 1.5, d.z - 12)) } : { dist: 7, height: a?.kind === 'sweep' ? 1.6 : 0.7, fov: 64, look: look(v(0, 4.4, -27)) };
    case 'rise': { const u = S((g.pt - 0.8) / 2.6); return { dist: lerp(7.6, 8.6, u), height: lerp(0.7, -0.7, u), fov: lerp(72, 80, u), look: look(v(face.x, lerp(4, face.y, u), face.z)) }; }
    case 'hull': return { dist: a?.kind === 'pike' && a.hit ? 7.4 : 9.4, height: a?.kind === 'swat' ? 1.6 : 0.5, fov: 78, look: look(v(face.x + 3, a?.kind === 'pike' && a.hit ? 5 : 9, lerp(d.z, face.z, 0.8))) };
    case 'halves': { const i = Math.max(0, rungOf(d)), q = RUNGS[Math.min(RUNGS.length - 1, i + 1)].p; return { dist: 9, height: 0.8, fov: 76, look: look(v(lerp(q.x, face.x, 0.25), q.y + 1.5, q.z)) }; }
    case 'keel': return { dist: 7.6, height: a?.kind === 'rake' ? 1.4 : 0.2, fov: 74, look: look(v(face.x + 4, lerp(M.keel.y + 4, face.y, 0.4), lerp(d.z, face.z, 0.7))) };
  }
  return null;
}
/** Where he is so near, or she stands so close about them, that no lens of the player's could keep them both: it is put there. */
function stage(g: Charon, d: V3): Mark | null {
  const a = g.act, face = headOf(g.frame), body = v(d.x, d.y + 1.2, d.z);
  // He leans in over the rail: from the other side of the deck, with his face over Dante.
  if (g.phase === 'deck' && a?.kind === 'grab' && a.t < K.grab.tell + K.grab.lie) { const o = a.at.x > 0 ? 1 : -1; return mark(d, v(clamp(d.x - o * 4.4, -7.6, 7.6), d.y + 3.8, d.z + 5), mix(body, v(face.x, face.y - 2, face.z), 0.36), 70, 0.5); }
  // Between the halves: from the open side, he in the gap behind.
  if (g.phase === 'halves') { const q = RUNGS[clamp(rungOf(d) + 1, 0, RUNGS.length - 1)].p; return mark(d, v(d.x + 8.4, d.y + 2.6, d.z * 0.35), v(lerp(d.x, face.x, 0.16), lerp(d.y + 1.2, q.y + 1.2, 0.4), lerp(d.z, q.z, 0.3)), 66, 0.5); }
  if (g.phase === 'keel') { const o = d.z > 0 ? -1 : 1; return mark(d, v(d.x + 6.6, d.y + 2.2, d.z + 3 * o), mix(body, v(face.x, face.y - 1, face.z), a?.kind === 'fist' && a.stuck ? 0.18 : 0.34), 66, 0.5); }
  return null;
}
/** Aside along her length, up, away from him; how far the look leans to his face; field of view; seconds to get there. */
type Place = [number, number, number, number, number, number];
const PATHS: Record<string, Place[]> = {
  stave: [[5, 1.4, 5, 0.25, 64, 0.5], [3.4, 1.2, 3, 0.2, 56, 0.4], [4.4, -1.6, 6, 0.3, 66, 0.6], [4.6, 0.6, 5, 0.4, 58, 0.5], [3.2, 0.5, 4, 0.3, 52, 0.5], [5, 2, 7, 0.3, 68, 0.5], [9, 6, 10, 0.55, 74, 0.8]],
  over: [[7, 1.8, 3.4, 0.1, 66, 0.5], [7.6, 2.2, 2.8, 0.08, 66, 0.5], [6.4, 4, 5, 0.1, 72, 0.6], [3, 1.6, 6.4, 0.3, 64, 0.6]],
  vex: [[3, 0, 6.4, 0.5, 66, 0.9], [2.4, 0.2, 4.4, 0.3, 54, 0.9], [4.5, -0.6, 8, 0.7, 58, 1.6], [3, 0.4, 5, 0.75, 46, 1.6], [8, 9, 13, 0.2, 72, 1.8], [1.6, 2.6, 2.4, 0, 46, 1.6]],
};
function ride(g: Charon, d: V3): Mark { const R = g.ride ?? { id: 'vex' as const, step: 5 }, [z, y, x, k, fov, time] = PATHS[R.id][Math.min(R.step, RIDES[R.id].length - 1)], s = d.z > 0 ? -1 : 1, body = v(d.x, d.y + 1.1, d.z); return mark(d, v(d.x + x, d.y + 1 + y, d.z + z * s), mix(body, headOf(g.frame), k), fov, time); }
