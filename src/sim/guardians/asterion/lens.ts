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
const VISTA = 1.3, GLANCE = 0.45;
/** Slabs where nothing is in the way for a while. */ const LOOKS = [10.4, 23.4, 46.2, 58];

/** `at`: where Dante is, in the world. */
export function lens(g: Asterion, at: V3): CameraHint | null {
  const c = look(g, at); if (c && !c.shot && g.cow.burst >= 1) c.keep = { p: [g.world(off(g.p, g.yaw, 1.8, 0, 0)), g.world(off(g.p, g.yaw, -1.6, 0, 0))], r: 2.3, h: 5 }; return c;
}
function look(g: Asterion, at: V3): CameraHint | null {
  if (g.won || g.phase === 'sleep' || g.phase === 'won') return null;
  // While he is shut in the court, so is the lens.
  const k = A.court.half - 1, inside = g.phase !== 'slide' && !g.gate, d = g.mine(at), a = g.act, head = g.head, shot = (eye: V3, look: V3, fov: number, cut?: number): CameraHint => ({ shot: { eye: g.world(inside ? v(clamp(eye.x, -k, k), eye.y, clamp(eye.z, -k, k)) : eye), at: g.world(look), fov, cut } }), breast = v(d.x, d.y + 1.2, d.z);
  if (g.ride) return ride(g, d, shot);
  // Behind the horn he hangs on and above the walls, so that the next one is seen coming, over him.
  if (a?.mark === 'horned') { const t = S(a.t / K.horned.hold), h = (d.x - g.p.x) * Math.cos(g.yaw) - (d.z - g.p.z) * Math.sin(g.yaw) < 0 ? -1 : 1; return beside(g, d, shot)(lerp(-2.7, -2.2, t), 2.4 * h, lerp(2.1, 1.6, t), 0.9, lerp(60, 68, t)); }
  if (g.carry?.id === 'flung') return shot(off(g.p, g.yaw, 2.6, 5, 7), mix(breast, v(g.p.x, 3, g.p.z), 0.12), 60);
  // From the side of the horn he has left: the eye, the horn and the fist in one line, and Dante hanging out of it.
  if (a?.mark === 'held') { const t = a.t / K.grab.hold; return beside(g, d, shot)(lerp(2.4, 2, t), lerp(-3, -2.6, t), 0.2, 1.2, lerp(60, 50, t)); }
  if (g.phase === 'slide') {
    const u = alongOf(d), up = v(g.p.x, g.p.y + 3.2, g.p.z); if (g.pt < VISTA) { const k = S((g.pt - 0.35) / (VISTA - 0.35)), q = wayAt(u + lerp(1.1, 2.9, k)), c = shot(v(d.x + lerp(1.7, 2.6, k), d.y + lerp(0.7, 2, k), q.z), mix(breast, up, lerp(0.12, 0.3, k)), lerp(58, 68, k), 7); c.shot!.glance = true; return c; }
    // He is behind the lens. So a look over the shoulder, short, and the feet never lose the way: each time he gathers himself, and on four clear stretches of it whatever he does.
    const hot = a?.kind === 'lunge', back = hot ? a.t < GLANCE : LOOKS.some(l => u > l && u < l + 1.15);
    if (back) { const k = hot ? a.t / GLANCE : 0.5, e = wayAt(u + 1.7), s = d.x > g.p.x + 0.2 ? 1 : -1, c = shot(v(e.x + 2.3 * s, e.y + lerp(1, 1.5, k), e.z), mix(breast, up, hot ? 0.62 : 0.5), lerp(62, 54, k), 7); c.shot!.glance = true; return c; }
    const q = wayAt(Math.min(STEPS.length, u + 5)); return { dist: hot ? 10.5 : 8.8, height: hot ? 3.8 : 3, fov: hot ? 84 : 79, look: g.world(v(q.x, q.y + 1, q.z)) };
  }
  if (g.phase === 'cow' && g.cow.burst < 1) { const u = a?.kind === 'birth' ? a.t / 3 : 0; return { dist: lerp(6.4, 7.6, u), height: lerp(-0.4, 0, u), fov: lerp(58, 72, S(u)), look: g.world(v(g.p.x, lerp(2.5, 4, u), g.p.z)) }; }
  if (g.phase === 'fists') { const big = g.stage * 2; return { dist: 8.8 - big * 0.2, height: 0.6, fov: 75 - big, look: g.world(v(g.p.x, 5, g.p.z)) }; }
  if (a?.kind === 'fury') return { dist: 6.8, height: -0.3, fov: 58, look: g.world(head) };
  // Wedged between him and the stone no lens can follow Dante about, so it stands off on the open side of the court, behind the arm, and looks in under his chest.
  if (a?.kind === 'stuck' || a?.kind === 'unhorn') {
    const end = a.kind === 'unhorn', k = S(a.t / (end ? 0.6 : 4)); return beside(g, d, shot)(end ? lerp(-0.4, -1.2, k) : lerp(-1.3, -1, k), (end ? lerp(3.6, 4.4, k) : lerp(3.9, 3.4, k)) * open(g), 0.2, end ? 1.6 : 1.3, end ? 64 : 58, 1 + open(g));
  }
  if (a?.kind === 'tear') return { dist: 9, height: 1, fov: 80, look: g.world(v(g.p.x, 4, g.p.z)) };
  if (g.heard.hidden && hdist(d, g.p) > 7) return { dist: 6.4, height: 0.5, fov: 72 };
  const run = g.speed > 8; return { dist: run ? 8.6 : 7.4, height: run ? 0.2 : 0.4, fov: run ? 80 : 73, look: g.world(v(g.p.x, 2.8, g.p.z)) };
}

/** The side of him on which the court is open. */
const open = (g: Asterion) => -g.p.x * Math.cos(g.yaw) + g.p.z * Math.sin(g.yaw) < 0 ? -1 : 1;
/** How far out from under him Dante is drawn while they fight it out: ahead of the beast, and to the beast's right, metres. For each step of `bout`. */
export const STAND: [number, number][] = [[0.6, -0.6], [0.6, -0.6], [1, -0.4], [0, 0], [0, 0]];
/** A lens given from Dante, in the beast's heading: ahead of him, to his right, above Dante's feet; and how high on Dante it looks. Within 4.6 m at 60 degrees he has a third of the picture. */
const beside = (g: Asterion, d: V3, shot: Shot) => (f: number, x: number, y: number, ly: number, fov: number, cut?: number): CameraHint => { const c = shot(off(v(d.x, 0, d.z), g.yaw, f, x, Math.max(d.y + y, g.phase === 'slide' ? -99 : 0.3)), v(d.x, d.y + ly, d.z), fov, cut); c.shot!.rider = true; return c; };

type Shot = (eye: V3, look: V3, fov: number, cut?: number) => CameraHint;
function ride(g: Asterion, d: V3, shot: Shot): CameraHint {
  const R = g.ride!, B = RIDES[R.id][R.step], u = clamp(R.t / B.dur, 0, 1), go = R.go ? S(u) : 0, breast = v(d.x, d.y + 1.1, d.z);
  const q = R.side, w = 0.5 + 0.5 * Math.min(1, R.t * 4), by = beside(g, d, shot);
  if (R.id === 'neck') {
    // Low and square to them both as he goes over the horns. Then behind his shoulder, near, on the one side and the other: the red of his back, the horn over it, and the court swinging by beyond.
    if (R.step === 0) return by(lerp(0.4, -0.6, u), 3.8 * open(g), 0.1, 0.9, 56);
    switch (R.step) {
      case 1: return by(-1.7, lerp(2.9, 2.6, go) * q, 1.3, 1.1, 58, 1);
      case 2: return by(lerp(-1.9, -1.5, w * go), -2.5 * q, lerp(1.7, 1.4, go), 0.8, lerp(58, 48, go), 2);
      case 3: return by(-2.3, lerp(2.9, 2.5, go) * q, 0.9, 1, 62, 3);
      case 4: return by(lerp(-1.6, -1.1, w * go), -2.9 * q, lerp(1.7, 1.3, go), 0.8, lerp(58, 44, go), 4);
      case 5: return by(-1.3, 2.9, 1.7, 0.8, lerp(58, 47, go), 5);
      // Near, while the hump lets go of him; and as he goes, all of it.
      default: { const k = S((R.t - 0.2) / 0.8), e = off(v(d.x, 0, d.z), g.yaw, -1.4, 2.9 * q, d.y + 1), f = off(g.p, g.yaw, 9.5, 5 * q, lerp(3, 1.4, u)), c = shot(mix(e, f, k), mix(v(d.x, d.y + 1, d.z), mix(breast, v(g.p.x, 3.4, g.p.z), 0.35), k), 60, 6); return c; }
    }
  }
  if (R.id === 'bout') {
    // Outside his left arm, low, along the one horn and up into the jaw. Dante stands a step out from under him (see STAND), and the lens goes with his body wherever it is pulled.
    if (R.step === 0) return by(lerp(2.5, 2.1, u), -2.4, 1.2, 1.35, 64);
    if (R.step === 1) return by(lerp(2.5, 2.2, w * go), lerp(-2.4, -2.1, w * go), 0.75, lerp(1.15, 1.3, go), lerp(64, 55, go), 1);
    if (R.step === 2) return by(1, lerp(-3.3, -3, w * go), 0.35, lerp(1.3, 1.5, go), lerp(63, 54, go), 2);
    if (R.step === 3) return by(lerp(2, 1.7, go), -2.8, 0.2, 1.1, 60, 3);
    // The blow close, until it has gone in; and then the lens goes up with him on the horn, and the whole height of the beast is under them.
    if (R.step === 4) return !R.go || R.t < 0.1 ? by(1.7, -2.6, 0.8, 1.1, 54, 3) : by(1.9, -2.7, lerp(1.7, 1.2, u), 0.8, 64, 4);
    if (d.z > -A.court.half + 2.5) return by(1.6, -3.2, 0.9, 0.9, 62, 5);
    return shot(v(3.4, 0.5, STEPS[3].p.z), mix(breast, v(0, 3, -A.court.half), 0.3), 66, 6);
  }
  // In the mouth of the passage; at the lip, from behind Dante where he lies, up into the face; and rising with him, to see the place where it was.
  const m = PASSAGE.p;
  if (R.step === 0) return shot(v(m.x + 1.8, m.y + 1.5, m.z - 4.6), mix(breast, v(g.p.x, g.p.y + 3, g.p.z), 0.6), 64);
  if (R.step === 1) return shot(v(m.x + 1.15, m.y + 1.15, m.z - lerp(4.7, 4.1, go)), v(lerp(d.x, g.p.x, 0.7), m.y + lerp(1.1, 1.3, go), m.z + 3), lerp(56, 48, go), 1);
  return shot(v(m.x + lerp(1.15, 2.2, go), m.y + lerp(1.15, 3.4, go), m.z - lerp(4.1, 4.9, go)), v(lerp(d.x, g.p.x, 0.6), m.y + lerp(1.3, -0.6, go), m.z + lerp(3, 7, go)), lerp(48, 64, go), 1);
}
