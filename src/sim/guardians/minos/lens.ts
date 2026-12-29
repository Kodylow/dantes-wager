import type { V3 } from '../../types.ts';
import { clamp, hdist, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import { RIDES, type Minos } from '../minos.ts';
import { COIL, headOf, M, stepOf } from './plan.ts';

/** Where the camera would stand. In play it leans on the player's own view, low and wide, with the judge over him. On the tail it is one moving shot and never cuts. */
const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
export function lens(g: Minos, at: V3): CameraHint | null {
  if (g.won || g.phase === 'sleep' || g.phase === 'won') return null;
  const d = g.mine(at), face = headOf(g.frame), a = g.act, look = (q: V3) => g.world(q);
  if (g.ride) return ride(g, d, face);
  switch (g.phase) {
    case 'wake': { const u = S(g.pt / 3.4); return { dist: lerp(5, 8.4, u), height: lerp(0.4, -0.3, u), fov: lerp(58, 74, u), look: look(v(0, lerp(5, 19, u), 4)) }; }
    case 'court': {
      if (a?.kind === 'topple') return { dist: 9, height: 0.9, fov: 76, look: look(v(lerp(d.x, a.at.x, 0.6), a.hit ? 5 : 14, lerp(d.z, a.at.z, 0.6) - 6)) };
      if (a?.kind === 'noose') return a.stuck ? { dist: 6.4, height: 0.9, fov: 68, look: look(v(a.at.x, 4, a.at.z)) } : { dist: 8.6, height: 3.2, fov: 78, look: look(mix(a.at, face, 0.2)) };
      return { dist: 8, height: a?.kind === 'lash' ? 1 : 0, fov: 74, look: look(v(face.x * 0.6, 15, face.z)) };
    }
    case 'judge': return { dist: 9, height: g.sin ? 1.4 : -0.2, fov: g.sin ? 78 : 72, look: look(v(0, g.sin ? 13 : 19, 0)) };
    case 'coils': { const i = Math.max(0, stepOf(d)), q = COIL[Math.min(COIL.length - 1, i + 7)].p, k = 0.86; return { dist: 6.6, height: 0.7, fov: 74, look: look(v(M.coil.c.x + (q.x - M.coil.c.x) * k, q.y + 1.5, M.coil.c.z + (q.z - M.coil.c.z) * k)) }; }
    case 'duel': return { dist: 7.6, height: a?.kind === 'clap' ? 1.4 : 0.3, fov: 72, look: look(v(face.x * 0.7, lerp(face.y, M.knot.c.y + 3, 0.35), face.z)) };
  }
  return null;
}
/** Points of one path for the lens, step by step: [side, up, back] from Dante, how far the look goes to the king, and the field of view. Each step glides from where the last ended. */
const PATHS: Record<string, [number, number, number, number, number][]> = {
  seam: [[4, 1.6, 5, 0, 58], [4.4, 0.8, 4.4, 0, 52], [5.4, -4.5, 5, 0, 66], [5, -4, 6, 0, 68], [9, 5, 13, 0, 66], [5, 2, 7, 0, 58], [5, 6, 7, 0.1, 72], [4, 2, 8, 0.15, 64]],
  weigh: [[5, 1.5, 7, 0, 60], [7, -3, 10, 0.25, 66], [6.5, 0.5, 7, 0.35, 56], [5, 1, 6, 0.25, 54], [4, 3, 8, 0, 66]],
  gorge: [[4.5, 1.4, 5.5, 0.2, 58], [5, 0.6, 5.5, 0.35, 56], [6, 0, 9, 0.35, 62], [7, 0.5, 9, 0.35, 60], [6.5, -0.4, 8, 0.4, 54], [10, 0, 15, 0.7, 54], [14, 5, 24, 0.75, 62], [10, 4, 20, 0.6, 64], [5, 5, -12, 0.7, 72], [2.2, 1.7, 6, 0.35, 60]],
};
function ride(g: Minos, d: V3, face: V3): CameraHint {
  const R = g.ride!, B = RIDES[R.id][R.step], P = PATHS[R.id], u = S(R.go ? R.t / Math.min(B.dur, 1.6) : 0), b = P[R.step], q = P[Math.max(0, R.step - 1)], [x, y, z, k, fov] = b.map((n, i) => lerp(q[i], n, u)), body = v(d.x, d.y + 1.1, d.z), s = R.id === 'seam' && g.seat0.x > 0 ? -1 : 1, eye = v(d.x + x * s, Math.max(0.6, d.y + 1 + y), d.z + z); void hdist;
  return { shot: { eye: g.world(eye), at: g.world(mix(body, face, k)), fov, cut: 1 } };
}
