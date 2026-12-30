import type { V3 } from '../../types.ts';
import { clamp, DT, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import { mark, type Mark, Operator, play } from '../operator.ts';
import { RIDES, type Minos } from '../minos.ts';
import { COIL, HANDS, headOf, M, PILLARS, shoulderOf, side, stepOf } from './plan.ts';

/** Where the camera would stand. In play it leans on the player's own view, low and wide, with the judge over him. On the tail, in the coil and at his teeth one operator has it (see `operator.ts`), and there is not one cut. */
const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
const ops = new WeakMap<Minos, Operator>();
export function lens(g: Minos, at: V3): CameraHint | null {
  let O = ops.get(g); if (!O) ops.set(g, O = new Operator()); if (g.won || g.phase === 'sleep' || g.phase === 'won') { O.drop(); return null; }
  const d = g.mine(at), m = g.ride ? ride(g, d) : g.phase === 'coils' ? climb(g, d) : g.phase === 'court' ? close(d, g) : null, h = m ? null : hint(g, d); O.rest += DT; if (m) O.rest = 0; const now = h?.look ? play(d, { look: g.mine(h.look), dist: h.dist ?? 6.4, height: h.height, fov: h.fov }, 0.34) : null;
  if (m || now && O.live && O.rest < 0.7) { const c = O.carry(d, m ?? now!, now, g.phase === 'court' || g.phase === 'judge' ? 0.5 : -Infinity); return { shot: { eye: g.world(c.eye), at: g.world(c.at), fov: c.fov, cut: 0, rider: !!g.ride } }; }
  O.drop(); return h;
}
function hint(g: Minos, d: V3): CameraHint | null {
  const face = headOf(g.frame), a = g.act, look = (q: V3) => g.world(q);
  switch (g.phase) {
    case 'wake': { const u = S(g.pt / 3.4); return { dist: lerp(5, 8.4, u), height: lerp(0.4, -0.3, u), fov: lerp(58, 74, u), look: look(v(0, lerp(5, 19, u), 4)) }; }
    case 'court': {
      if (a?.kind === 'topple') return { keep: a.hit ? { p: Array.from({ length: 11 }, (_, k) => look(v(PILLARS[a.n].x + a.dir * (2 + k * 2.7), 0, PILLARS[a.n].z))), r: 2.8, h: 4.2 } : undefined, dist: 9, height: 0.9, fov: 76, look: look(v(lerp(d.x, a.at.x, 0.6), a.hit ? 5 : 14, lerp(d.z, a.at.z, 0.6) - 6)) };
      if (a?.kind === 'noose') return a.stuck ? { keep: { p: [look(a.at)], r: 3.4, h: 6 }, dist: 6.4, height: 0.9, fov: 68, look: look(v(a.at.x, 3, a.at.z)) } : { dist: 8.6, height: 3.2, fov: 78, look: look(mix(a.at, face, 0.2)) };
      // His arm lies across the hall behind the hand: the lens keeps on this side of it.
      const low = HANDS.filter(h => g.frame[h].p.y < 8 && g.frame[h].p.z > 16), arm = low.length ? { p: low.flatMap(h => [-2, -1, 0, 1, 2, 3, 4].map(k => { const l = g.frame[h].p, s = shoulderOf(g.frame, h), u = k * 0.13; return look(v(lerp(l.x, s.x, u), 0, lerp(l.z, s.z, u))); })), r: 3.6, h: 14 } : undefined;
      return { keep: arm, dist: 8, height: a?.kind === 'lash' ? 1 : 0, fov: 74, look: look(v(face.x * 0.6, 15, face.z)) };
    }
    case 'judge': return { dist: 9, height: g.sin ? 1.4 : -0.2, fov: g.sin ? 78 : 72, look: look(v(0, g.sin ? 13 : 19, 0)) };
    case 'coils': { const i = Math.max(0, stepOf(d)), q = COIL[Math.min(COIL.length - 1, i + 7)].p, k = 0.86; return { dist: 6.6, height: 0.7, fov: 74, look: look(v(M.coil.c.x + (q.x - M.coil.c.x) * k, q.y + 1.5, M.coil.c.z + (q.z - M.coil.c.z) * k)) }; }
    case 'duel': return { dist: 7.6, height: a?.kind === 'clap' ? 1.4 : 0.3, fov: 72, look: look(v(face.x * 0.7, lerp(face.y, M.knot.c.y + 3, 0.35), face.z)) };
  }
  return null;
}
/** On the climb the lens goes round outside the coils, behind him and over his shoulder, with the king in the middle of it: nothing of the tail ever comes between. */
function climb(g: Minos, d: V3): Mark {
  const C = M.coil.c, x = d.x - C.x, z = d.z - C.z, r = Math.max(6, Math.hypot(x, z)), n = v(x / r, 0, z / r), f = v(n.z, 0, -n.x), i = Math.max(0, stepOf(d)), q = COIL[Math.min(COIL.length - 1, i + 7)].p, top = S((i - M.coil.n + 18) / 12);
  const body = v(d.x, d.y + 1.2, d.z), stand = ([out, back, up]: readonly number[]) => v(d.x + n.x * lerp(out, out * 0.6, top) - f.x * back, d.y + up, d.z + n.z * lerp(out, out * 0.6, top) - f.z * back), was = stood.get(g) ?? 0;
  let best = 0, most = -9; STANDS.forEach((s, k) => { const clear = Math.min(1, room(g, stand(s), body)) - k * 0.06 + (k === was ? 0.25 : 0); if (clear > most) { most = clear; best = k; } }); stood.set(g, best);
  return mark(d, stand(STANDS[best]), v(lerp(d.x, q.x, 0.28) - n.x * 0.5, lerp(d.y, q.y, 0.42) + 1.4, lerp(d.z, q.z, 0.28) - n.z * 0.5), 60, 0.42);
}
/** Outside him, behind him, above him, metres, in the order they are liked; and which of them it has. */
const STANDS = [[5.8, 3.4, 2.1], [4, 5.4, 1.6], [6, 0.8, 1.8], [4.8, 4, 0.6], [4.8, 3.6, 4.4], [3, 3.8, 1.6]] as const, stood = new WeakMap<Minos, number>();
/** Metres between the king's arms and breast and the line from the lens to Dante. */
function room(g: Minos, a: V3, b: V3): number {
  let m = 9; const at = (q: V3, r: number) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, u = clamp(((q.x - a.x) * x + (q.y - a.y) * y + (q.z - a.z) * z) / (x * x + y * y + z * z), 0, 0.9); m = Math.min(m, Math.hypot(a.x + x * u - q.x, a.y + y * u - q.y, a.z + z * u - q.z) - r); };
  for (const h of HANDS) { const s = shoulderOf(g.frame, h), l = g.frame[h].p; for (let k = 0; k <= 6; k++) { const u = k / 6; at(v(lerp(s.x, l.x, u) + side(h) * Math.sin(u * Math.PI) * 3, lerp(s.y, l.y, u) - Math.sin(u * Math.PI) * 1.5, lerp(s.z, l.z, u)), k === 6 ? 4.4 : 2.8); } }
  // And the end of his tail, which hangs outside the coils as the lens does.
  { const t = g.tip, n = Math.hypot(t.d.x, t.d.y, t.d.z) || 1, x = a.x, y = a.y, z = a.z; for (let k = 0; k < 7; k++) { const q = v(t.p.x - t.d.x / n * k * 2.4, t.p.y - t.d.y / n * k * 2.4, t.p.z - t.d.z / n * k * 2.4); at(q, 2); m = Math.min(m, Math.hypot(q.x - x, q.y - y, q.z - z) - 3); } }
  at(headOf(g.frame), 5); return m;
}
/** Over a knot he is cutting, or under a hand that has come down: from behind him and to one side, so that neither he nor what he strikes hides the other. */
function close(d: V3, g: Minos): Mark | null {
  const a0 = g.act; if (a0?.kind === 'noose' && !a0.stuck) { // The loop comes down round him, and may not come down round the lens as well: it waits outside, above the rim.
    const x = d.x - a0.at.x, l = Math.hypot(x, 9) || 1, r = a0.r + 1.45 + 4; return mark(d, v(a0.at.x + x / l * r, d.y + 6.4, a0.at.z + 9 / l * r), v(lerp(d.x, a0.at.x, 0.35), d.y + 1.6, lerp(d.z, a0.at.z, 0.35)), 62, 0.4); }
  const a = g.act; if (!a || !(a.kind === 'noose' && a.stuck || a.kind === 'gavel' && a.t > 0.7)) return null; let x = d.x - a.at.x, z = d.z - a.at.z + (a.kind === 'gavel' ? 5 : 2.5); if (Math.hypot(x, z) > 9) return null; const l = Math.hypot(x, z) || 1, big = a.kind === 'gavel' ? 1.4 : 1; x /= l; z /= l;
  // Whichever side has no pillar standing in it.
  const eye = (s: number) => v(d.x + (x * 4 + z * 3 * s) * big, 0, d.z + (z * 4 - x * 3 * s) * big), clear = (s: number) => { const e = eye(s); let m = 4; for (const q of PILLARS) { const ex = e.x - d.x, ez = e.z - d.z, u = clamp(((q.x - d.x) * ex + (q.z - d.z) * ez) / (ex * ex + ez * ez), 0, 1.2); m = Math.min(m, Math.hypot(d.x + ex * u - q.x, d.z + ez * u - q.z)); } return m; }, home = d.x > 0 ? -1 : 1, s = clear(home) >= Math.min(3, clear(-home)) ? home : -home;
  return mark(d, v(d.x + (x * 4 + z * 3 * s) * big, d.y + 2.3 * big, d.z + (z * 4 - x * 3 * s) * big), v(lerp(d.x, a.at.x, 0.5), d.y + 1.2 * big, lerp(d.z, a.at.z, 0.5)), 62, 0.45);
}
/** For each step: where the lens stands from Dante (aside, up, towards the door), how far the look leans to the king's face, the field of view, and the seconds it takes to get there. */
type Place = [number, number, number, number, number, number];
const PATHS: Record<string, Place[]> = {
  seam: [[4.4, 1.4, 3, 0, 56, 0.35], [3.4, 1.2, 2.6, 0, 52, 0.35], [4.2, -2.2, 3.4, 0, 64, 0.4], [3.4, -2.6, 2.6, 0, 66, 0.4], [6.4, 2.2, 6, 0, 62, 0.6], [4.4, 1.6, -2.6, 0, 56, 0.6], [2.2, -0.9, -1.7, 0, 72, 0.35], [-3.6, 1.2, -5, 0, 62, 0.5]],
  weigh: [[3.4, 0.6, 3.6, 0, 58, 0.4], [4.2, -1.6, 5, 0.2, 64, 0.7], [3.6, 0.5, 3.4, 0.3, 58, 0.6], [2.6, 0.7, 2.6, 0.12, 54, 0.5], [4, 3, 8, 0, 66, 0.4]],
  gorge: [[4.4, 1, 4.6, 0.25, 58, 0.4], [4.6, 0.8, 4.4, 0.3, 56, 0.6], [5.4, 0.6, 6.4, 0.3, 62, 0.4], [5.6, 1.8, 6.6, 0.2, 60, 0.35], [4.6, 1, 5.6, 0.22, 54, 0.5], [5, 1.6, 7.4, 0.3, 58, 0.5], [6, 2.4, 11, 0.35, 60, 0.8], [8, 3, 16, 0.6, 62, 0.5], [6, 4, 13, 0.6, 72, 0.8], [2.4, 1.2, 6.4, 0.3, 58, 0.8]],
};
function ride(g: Minos, d: V3): Mark { const R = g.ride!, [x, y, z, k, fov, time] = PATHS[R.id][Math.min(R.step, RIDES[R.id].length - 1)], s = R.id === 'seam' && g.seat0.x > 0 ? -1 : 1, body = v(d.x, d.y + 1.1, d.z); return mark(d, v(d.x + x * s, d.y + 1 + y, d.z + z), mix(body, headOf(g.frame), k), fov, time); }
