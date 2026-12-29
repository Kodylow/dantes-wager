import type { V3 } from '../../types.ts';
import { clamp, hdist, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import { K, RIDES, type Asterion } from '../asterion.ts';
import { A, alongOf, PASSAGE, STEPS, wayAt } from './plan.ts';

/** Where the camera would stand. In play it only leans on the player's own view, low and wide, and in the Labyrinth it does not say where he is: that is for the ear.
 *  While Dante is on his horns, in his fist or on his neck the lens is staged: one moving shot for each, and a cut only where the story turns. */
const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
/** `f` metres before him, `x` to his right, `y` up. */
const off = (p: V3, yaw: number, f: number, x: number, y: number) => { const c = Math.cos(yaw), s = Math.sin(yaw); return v(p.x + x * c - f * s, p.y + y, p.z - x * s - f * c); };
/** Seconds given to looking back up at him as the mountain goes. Nothing falls until after. */
const VISTA = 1.3;

/** `at`: where Dante is, in the world. */
export function lens(g: Asterion, at: V3): CameraHint | null {
  if (g.won || g.phase === 'sleep' || g.phase === 'won') return null;
  // While he is shut in the court, so is the lens.
  const k = A.court.half - 1, inside = g.phase !== 'slide' && !g.gate, d = g.mine(at), a = g.act, head = g.head, shot = (eye: V3, look: V3, fov: number, cut?: number): CameraHint => ({ shot: { eye: g.world(inside ? v(clamp(eye.x, -k, k), eye.y, clamp(eye.z, -k, k)) : eye), at: g.world(look), fov, cut } }), breast = v(d.x, d.y + 1.2, d.z);
  if (g.ride) return ride(g, d, shot);
  if (a?.mark === 'horned') { const t = S(a.t / K.horned.hold); return shot(off(g.p, g.yaw, lerp(-4, -5.5, t), 1.6, 7.8), off(g.p, g.yaw, 8, 0, 2.6), lerp(68, 82, t)); }
  if (a?.mark === 'held') { const t = a.t / K.grab.hold; return shot(off(g.p, g.yaw, 3.4, 4.6, lerp(3.6, 4.6, t)), mix(breast, head, 0.35), lerp(62, 52, t)); }
  if (g.phase === 'slide') {
    const u = alongOf(d); if (g.pt < VISTA) { const k = S(g.pt / VISTA), q = wayAt(u + lerp(3.2, 2, k)); return shot(v(q.x + 2.6, d.y + lerp(0.9, 2.4, k), q.z), mix(breast, v(g.p.x, g.p.y + 3, g.p.z), lerp(0.5, 0.2, k)), 70); }
    const q = wayAt(Math.min(STEPS.length, u + 5)), hot = a?.kind === 'lunge'; return { dist: hot ? 10 : 8.4, height: hot ? 3.6 : 2.8, fov: hot ? 84 : 79, look: g.world(v(q.x, q.y + 1, q.z)) };
  }
  if (g.phase === 'cow' && g.cow.burst < 1) { const u = a?.kind === 'birth' ? a.t / 3 : 0; return { dist: lerp(6.4, 7.6, u), height: lerp(-0.4, 0, u), fov: lerp(58, 72, S(u)), look: g.world(v(g.p.x, lerp(2.5, 4, u), g.p.z)) }; }
  if (g.phase === 'fists') { const big = g.stage * 2; return { dist: 6 - big * 0.2, height: -0.15, fov: 66 - big, look: g.world(v(g.p.x, 4.6, g.p.z)) }; }
  if (a?.kind === 'fury') return { dist: 6.8, height: -0.3, fov: 58, look: g.world(head) };
  if (a?.kind === 'stuck' || a?.kind === 'unhorn') return { dist: 6, height: 0.5, fov: a.kind === 'unhorn' ? 58 : 64, look: g.world(head) };
  if (a?.kind === 'tear') return { dist: 9, height: 1, fov: 80, look: g.world(v(g.p.x, 4, g.p.z)) };
  if (g.heard.hidden && hdist(d, g.p) > 7) return { dist: 6.4, height: 0.5, fov: 72 };
  const run = g.speed > 8; return { dist: run ? 8.6 : 7.4, height: run ? 0.2 : 0.4, fov: run ? 80 : 73, look: g.world(v(g.p.x, 2.8, g.p.z)) };
}

type Shot = (eye: V3, look: V3, fov: number, cut?: number) => CameraHint;
function ride(g: Asterion, d: V3, shot: Shot): CameraHint {
  const R = g.ride!, B = RIDES[R.id][R.step], u = clamp(R.t / B.dur, 0, 1), go = R.go ? S(u) : 0, breast = v(d.x, d.y + 1.1, d.z), head = g.head;
  if (R.id === 'neck') {
    // From the ground as he goes over the horns; then beside him, swinging round to the front of the head as each blow goes in; then wide.
    if (R.step === 0) return shot(off(g.p, g.yaw, lerp(4, 2, go), 6.5 * R.side, lerp(1.5, 3.6, go)), mix(breast, head, 0.35), 66);
    if (R.step === 6) return shot(off(g.p, g.yaw, 10, 5 * R.side, lerp(3.6, 1.7, go)), mix(breast, v(g.p.x, 3.4, g.p.z), 0.45), 68, 3);
    const q = 0.5 + (R.step - 1 + go) * 0.34, r = R.step >= 4 ? 5 : 5.8, c = R.step === 5 ? 2 : 1; return shot(off(v(d.x, 0, d.z), g.yaw, Math.sin(q) * r - 1, Math.cos(q) * r * R.side, d.y * 0.6 + 4), mix(breast, head, 0.18), B.ask === 'attack' ? lerp(56, 46, go) : 60, c);
  }
  if (R.id === 'bout') {
    if (R.step < 3) return shot(off(d, g.yaw, lerp(1.6, 1, go), (4 - R.step * 0.4) * R.side, 1.4 + R.step * 0.1), mix(breast, head, 0.42), lerp(66, 60, go), 1);
    if (R.step < 5) return shot(off(d, g.yaw, 1, lerp(3.6, 4.2, go) * R.side, lerp(1.2, -0.4, go)), mix(breast, head, 0.4), R.step === 4 ? lerp(60, 52, go) : 64, 2);
    // Behind them both as he is thrown; and then outside, where he comes through the stones.
    if (d.z > -A.court.half + 2.5) return shot(off(g.p, g.yaw, -1, 6.5 * R.side, 3.4), mix(breast, head, 0.2), 70, 2);
    return shot(v(3.2, 0.4, STEPS[3].p.z), mix(breast, v(0, 3, -A.court.half), 0.3), 66, 3);
  }
  // From the mouth of the passage, over his shoulder; at the lip, face to face; and from the side, to see the mountain have him.
  const m = PASSAGE.p;
  if (R.step === 0) return shot(v(m.x + 1.8, m.y + 2.1, m.z - 4.4), mix(breast, v(g.p.x, g.p.y + 3, g.p.z), 0.6), 66);
  if (R.step === 1) return shot(v(m.x - lerp(2.6, 1.6, go), m.y + 1.3, m.z + 0.2), v(g.p.x, g.p.y + 5.2, g.p.z), lerp(62, 50, go), 1);
  return shot(v(m.x + lerp(4.6, 5.2, go), m.y + lerp(4.5, 6, go), m.z - lerp(1, 3, go)), v(lerp(g.p.x, m.x, 0.3), lerp(m.y + 1, m.y - 9, go), m.z + lerp(8, 14, go)), 68, 2);
}
