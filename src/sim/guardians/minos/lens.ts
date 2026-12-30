import type { V3 } from '../../types.ts';
import { clamp, DT, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import { mark, type Mark, Operator, play } from '../operator.ts';
import { RIDES, type Minos } from '../minos.ts';
import { COIL, headOf, M, shoulderOf, stepOf } from './plan.ts';

/** Where the camera would stand. In play it leans on the player's own view, low and wide, with the judge over him. On the tail, in the coil and at his teeth one operator has it (see `operator.ts`), and there is not one cut. */
const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
const ops = new WeakMap<Minos, Operator>();
export function lens(g: Minos, at: V3): CameraHint | null {
  let O = ops.get(g); if (!O) ops.set(g, O = new Operator()); if (g.won || g.phase === 'sleep' || g.phase === 'won') { O.drop(); return null; }
  const d = g.mine(at), m = g.ride ? ride(g, d) : null, h = m ? null : hint(g, d); O.rest += DT; if (m) O.rest = 0; const now = h?.look ? play(d, { look: g.mine(h.look), dist: h.dist ?? 6.4, height: h.height, fov: h.fov }, 0.34) : null;
  if (m || now && O.live && O.rest < 0.7) { const c = O.carry(d, m ?? now!, now, g.phase === 'court' || g.phase === 'judge' ? 0.5 : -Infinity); return { shot: { eye: g.world(c.eye), at: g.world(c.at), fov: c.fov, cut: 0, rider: !!g.ride } }; }
  O.drop(); return h;
}
function hint(g: Minos, d: V3): CameraHint | null {
  const face = headOf(g.frame), a = g.act, look = (q: V3) => g.world(q);
  switch (g.phase) {
    case 'wake': { const u = S(g.pt / 3.4); return { dist: lerp(5, 8.4, u), height: lerp(0.4, -0.3, u), fov: lerp(58, 74, u), look: look(v(0, lerp(5, 19, u), 4)) }; }
    case 'court': {
      if (a?.kind === 'topple') return { dist: 9, height: 0.9, fov: 76, look: look(v(lerp(d.x, a.at.x, 0.6), a.hit ? 5 : 14, lerp(d.z, a.at.z, 0.6) - 6)) };
      if (a?.kind === 'noose') return a.stuck ? { dist: 6.4, height: 0.9, fov: 68, look: look(v(a.at.x, 4, a.at.z)) } : { dist: 8.6, height: 3.2, fov: 78, look: look(mix(a.at, face, 0.2)) };
      // His arm lies across the hall behind the hand: the lens keeps on this side of it.
      const arm = a?.kind === 'gavel' && a.t > 0.7 ? { p: [-1, 0, 1, 2, 3, 4].map(k => { const l = g.frame[a.hand].p, s = shoulderOf(g.frame, a.hand), u = k * 0.13; return look(v(lerp(l.x, s.x, u), 0, lerp(l.z, s.z, u))); }), r: 3.4, h: 14 } : undefined;
      return { keep: arm, dist: 8, height: a?.kind === 'lash' ? 1 : 0, fov: 74, look: look(v(face.x * 0.6, 15, face.z)) };
    }
    case 'judge': return { dist: 9, height: g.sin ? 1.4 : -0.2, fov: g.sin ? 78 : 72, look: look(v(0, g.sin ? 13 : 19, 0)) };
    case 'coils': { const i = Math.max(0, stepOf(d)), q = COIL[Math.min(COIL.length - 1, i + 7)].p, k = 0.86; return { dist: 6.6, height: 0.7, fov: 74, look: look(v(M.coil.c.x + (q.x - M.coil.c.x) * k, q.y + 1.5, M.coil.c.z + (q.z - M.coil.c.z) * k)) }; }
    case 'duel': return { dist: 7.6, height: a?.kind === 'clap' ? 1.4 : 0.3, fov: 72, look: look(v(face.x * 0.7, lerp(face.y, M.knot.c.y + 3, 0.35), face.z)) };
  }
  return null;
}
/** For each step: where the lens stands from Dante (aside, up, towards the door), how far the look leans to the king's face, the field of view, and the seconds it takes to get there. */
type Place = [number, number, number, number, number, number];
const PATHS: Record<string, Place[]> = {
  seam: [[4.4, 1.4, 3, 0, 56, 0.35], [3.4, 1.2, 2.6, 0, 52, 0.35], [4.2, -2.2, 3.4, 0, 64, 0.4], [3.4, -2.6, 2.6, 0, 66, 0.4], [6.4, 2.2, 6, 0, 62, 0.6], [4.4, 1.6, -2.6, 0, 56, 0.6], [2.2, -0.9, -1.7, 0, 72, 0.35], [-3.6, 1.2, -5, 0, 62, 0.5]],
  weigh: [[3.4, 0.6, 3.6, 0, 58, 0.4], [4.2, -1.6, 5, 0.2, 64, 0.7], [3.6, 0.5, 3.4, 0.3, 58, 0.6], [2.6, 0.7, 2.6, 0.12, 54, 0.5], [4, 3, 8, 0, 66, 0.4]],
  gorge: [[4.4, 1, 4.6, 0.25, 58, 0.4], [4.6, 0.8, 4.4, 0.3, 56, 0.6], [5.4, 0.6, 6.4, 0.3, 62, 0.4], [6, 1.2, 6.4, 0.3, 62, 0.35], [4.6, 1, 5.6, 0.3, 54, 0.5], [7, 2, 12, 0.6, 56, 0.5], [9, 3, 19, 0.7, 60, 0.8], [8, 3, 16, 0.6, 62, 0.5], [6, 4, 13, 0.6, 72, 0.8], [2.4, 1.2, 6.4, 0.3, 58, 0.8]],
};
function ride(g: Minos, d: V3): Mark { const R = g.ride!, [x, y, z, k, fov, time] = PATHS[R.id][Math.min(R.step, RIDES[R.id].length - 1)], s = R.id === 'seam' && g.seat0.x > 0 ? -1 : 1, body = v(d.x, d.y + 1.1, d.z); return mark(d, v(d.x + x * s, d.y + 1 + y, d.z + z), mix(body, headOf(g.frame), k), fov, time); }
