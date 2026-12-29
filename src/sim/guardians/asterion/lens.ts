import type { V3 } from '../../types.ts';
import { clamp, hdist, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import { K, RIDES, type Asterion } from '../asterion.ts';
import { A, alongOf, PASSAGE, PIERS, STEPS, wayAt } from './plan.ts';

/** Where the camera would stand. In play it only leans on the player's own view, low and wide, and in the Labyrinth it does not say where he is: that is for the ear.
 *  While Dante is on his horns, in his fist or on his neck the lens is staged: one moving shot for each, and a cut only where the story turns. */
const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
/** `f` metres before him, `x` to his right, `y` up. */
const off = (p: V3, yaw: number, f: number, x: number, y: number) => { const c = Math.cos(yaw), s = Math.sin(yaw); return v(p.x + x * c - f * s, p.y + y, p.z - x * s - f * c); };
/** Seconds given to looking back up at him as the mountain goes. Nothing falls until after. */
const VISTA = 1.3, GLANCE = 0.45;
/** Slabs where nothing is in the way for a while. */ const LOOKS = [10.4, 58];

/** How much broken wall lies about Dante, 0 to 1. Over it the lens looks down, or a heap of it hides him. */
function heaps(g: Asterion, d: V3) { let k = 0; for (const s of g.walls.values()) if (s.broken) k += clamp(1.7 - hdist(s.broken.at, d) / 6, 0, 1) * 0.7; return S(k); }
/** `at`: where Dante is, in the world. */
export function lens(g: Asterion, at: V3): CameraHint | null {
  const c = look(g, at); if (c && !c.shot && g.cow.burst >= 1) c.keep = { p: [g.world(off(g.p, g.yaw, 1.8, 0, 0)), g.world(off(g.p, g.yaw, -1.6, 0, 0))], r: 2.3, h: 5, high: g.phase === 'maze' && g.risen >= 1 && hdist(g.mine(at), g.p) < 9 && g.act?.kind !== 'skid' ? heaps(g, g.mine(at)) : 0 }; return c;
}
function look(g: Asterion, at: V3): CameraHint | null {
  if (g.won || g.phase === 'sleep' || g.phase === 'won') return null;
  // While he is shut in the court, so is the lens.
  const k = A.court.half - 1, inside = g.phase !== 'slide' && !g.gate, d = g.mine(at), a = g.act, head = g.head, shot = (eye: V3, look: V3, fov: number, cut?: number): CameraHint => ({ shot: { eye: g.world(inside ? v(clamp(eye.x, -k, k), eye.y, clamp(eye.z, -k, k)) : eye), at: g.world(look), fov, cut } }), breast = v(d.x, d.y + 1.2, d.z);
  if (g.ride) return ride(g, d, shot);
  // Behind the horn he hangs on and above the walls, so that the next one is seen coming, over him.
  if (a?.mark === 'horned') { const t = S(a.t / K.horned.hold), h = (d.x - g.p.x) * Math.cos(g.yaw) - (d.z - g.p.z) * Math.sin(g.yaw) < 0 ? -1 : 1; return beside(g, d, shot)(lerp(-0.9, -0.4, t), 3.9 * h, lerp(2.3, 1.7, t), 0.9, lerp(56, 62, t)); }
  if (g.carry?.id === 'flung') return shot(off(g.p, g.yaw, 2.6, 5, 7), mix(breast, v(g.p.x, 3, g.p.z), 0.12), 60);
  // From the side of the horn he has left: the eye, the horn and the fist in one line, and Dante hanging out of it.
  if (a?.mark === 'held') { const t = a.t / K.grab.hold; return beside(g, d, shot)(lerp(2.4, 2, t), lerp(-3, -2.6, t), 0.2, 1.2, lerp(60, 50, t)); }
  if (g.phase === 'slide') {
    const u = alongOf(d), up = v(g.p.x, g.p.y + 3.2, g.p.z); if (g.pt < VISTA) { const k = S((g.pt - 0.5) / (VISTA - 0.5)), q = wayAt(u + lerp(0.6, 2.3, k)), c = shot(v(d.x + lerp(1.1, 2.4, k), d.y + lerp(1.5, 3.2, k), q.z), mix(breast, up, lerp(0.12, 0.3, k)), lerp(58, 68, k), 7); c.shot!.glance = true; return c; }
    // Over Dante's head. The lens stays low at his back, takes the belly as it goes by above, and has the whole of him come down in the way ahead.
    if (a?.kind === 'bound' && a.t > K.bound.crouch - 0.06) {
      const s = g.lane > 0 ? -1 : 1, ug = alongOf(g.p), q = wayAt(u - 1.7), n = wayAt(u + 2.5), w = S((ug - u + 1.6) / 2.6), over = v(g.p.x, Math.min(g.p.y, d.y + 3.4) + 3.8, g.p.z), c = shot(v(lerp(q.x, d.x, 0.6) + 1.1 * s, q.y + 1.75, q.z), mix(v(n.x, d.y + 1.3, n.z), over, 0.66 * w), 71, 8); return c;
    }
    // He is behind the lens. So a look over the shoulder, short, and the feet never lose the way: each time he gathers himself, and on four clear stretches of it whatever he does.
    const hot = a?.kind === 'lunge' || a?.kind === 'bound', back = hot ? a.t < GLANCE : LOOKS.some(l => u > l && u < l + 1.15);
    if (back) { const k = hot ? a.t / GLANCE : 0.5, e = wayAt(u + 1.7), s = d.x > g.p.x + 0.2 ? 1 : -1, c = shot(v(e.x + 2.3 * s, e.y + lerp(1, 1.5, k), e.z), mix(breast, up, hot ? 0.62 : 0.5), lerp(62, 54, k), 7); c.shot!.glance = true; return c; }
    const q = wayAt(Math.min(STEPS.length, u + 5)); return { dist: hot ? 7.4 : 5.6, height: hot ? 2.6 : 1.7, fov: hot ? 80 : 74, look: g.world(v(q.x, q.y + 1, q.z)) };
  }
  if (g.phase === 'cow' && g.cow.burst < 1) { const u = a?.kind === 'birth' ? a.t / 3 : 0; return { dist: lerp(6.4, 7.6, u), height: lerp(-0.4, 0, u), fov: lerp(58, 72, S(u)), look: g.world(v(g.p.x, lerp(2.5, 4, u), g.p.z)) }; }
  if (g.phase === 'fists') {
    // Not straight behind Dante but a third of a quarter turn round from it, towards the open court, so that the two of them stand side by side; and high enough to see him over a slab.
    const big = g.stage, x = g.p.x - d.x, z = g.p.z - d.z, l = Math.hypot(x, z) || 1, t = g.swing = swing(d, x / l, z / l, g.swing), c = Math.cos(t), n = Math.sin(t);
    return { dist: 12.5 - big * 0.4, height: 2.4, fov: 72 - big, look: g.world(v(d.x + x * c - z * n, 0.2, d.z + x * n + z * c)) };
  }
  if (a?.kind === 'fury') return { dist: 6.8, height: -0.3, fov: 58, look: g.world(head) };
  // Wedged between him and the stone no lens can follow Dante about, so it stands off on the open side of the court, close to Dante.
  if (a?.kind === 'stuck' || a?.kind === 'unhorn') {
    // On the side away from the head, so that it hangs over him, open-mouthed, and the horn goes past him into the stone.
    const end = a.kind === 'unhorn', k = S(a.t / (end ? 0.6 : 4)), side = (head.x - g.p.x) * Math.cos(g.yaw) - (head.z - g.p.z) * Math.sin(g.yaw) < 0 ? 1 : -1, c = beside(g, d, shot)(end ? lerp(-2.2, -2.9, k) : lerp(-2.6, -2.2, k), (end ? lerp(4, 4.6, k) : lerp(4.9, 4.3, k)) * side, 0.9, 1.4, end ? 64 : 65, 1 + side); c.shot!.at = g.world(mix(v(d.x, 1.3, d.z), v(head.x, 3.4, head.z), end ? 0.5 : 0.55)); return c;
  }
  // It comes up out of the ground: once, from the edge of the court and above it, all of it, with the two of them in the middle.
  if (g.phase === 'maze' && g.risen > 0.52 && g.risen < 1) { const u = (g.risen - 0.5) * 2, l = Math.hypot(d.x, d.z), x = l > 3 ? d.x / l : 0, z = l > 3 ? d.z / l : 1, r = Math.min(k, Math.max(l + 7, 14)), c = shot(v(x * r - z * lerp(5, 2, u), lerp(8.6, 10, u), z * r + x * lerp(5, 2, u)), mix(v(d.x, 1, d.z), v(0, 0.5, 0), clamp(0.5 + (l - 10) / 20, 0.5, 1)), 72, 9); /* At the end of it the lens comes down to Dante's back, turned the way it was looking: into the maze, and not at the cliff he had before him. */ c.shot!.glance = g.risen < 0.9; return c; }
  const heap = heaps(g, d);
  if (a?.kind === 'tear') return { dist: 9, height: 2.4, fov: 78, look: g.world(v(g.p.x, 3.4, g.p.z)) };
  if (g.heard.hidden && hdist(d, g.p) > 7) return { dist: 6.4, height: lerp(0.5, 2.6, heap), fov: 72 };
  // Seen at last, across a cell, among the condemned: the lens leans in to him.
  if (a?.kind === 'roam' || a?.kind === 'feed') return { dist: 7, height: lerp(0.6, 2.8, heap), fov: 62, look: g.world(v(g.p.x, 2.4, g.p.z)) };
  const run = g.speed > 8; return { dist: lerp(run ? 8.6 : 7.4, 6, heap), height: lerp(run ? 0.4 : 0.6, 2.5, heap), fov: lerp(run ? 80 : 73, 64, heap), look: g.world(v(g.p.x, lerp(2.8, 2, heap), g.p.z)) };
}

/** Metres the lens can go back from Dante along a way before it comes to a pier or the edge of the court. */
const clear = (d: V3, x: number, z: number) => { const k = A.court.half - 2; let s = 11; for (const [p, q] of [[d.x, x], [d.z, z]]) if (Math.abs(q) > 0.01) s = Math.min(s, (Math.sign(q) * k - p) / q); for (const { p } of PIERS) { const a = p.x - d.x, b = p.z - d.z, t = a * x + b * z; if (t > 0 && Math.abs(a * z - b * x) < A.pier.half * 1.42 + 0.7) s = Math.min(s, t - A.pier.half - 0.7); } return Math.max(0, s); };
/** Which way round to stand: where there is most room, and there it stays until another way is much better. */
function swing(d: V3, x: number, z: number, now: number) { const worth = (t: number) => { const c = Math.cos(t), n = Math.sin(t); return clear(d, -(x * c - z * n), -(x * n + z * c)) - Math.abs(t) * 2.4; }; let best = now, b = worth(now) + 2; for (const t of [0.4, -0.4, 0.75, -0.75, 1.1, -1.1]) if (worth(t) > b) { b = worth(t); best = t; } return best; }
/** The side of him on which the court is open. */
const open = (g: Asterion) => -g.p.x * Math.cos(g.yaw) + g.p.z * Math.sin(g.yaw) < 0 ? -1 : 1;
/** How far out from under him Dante is drawn while they fight it out: ahead of the beast, and to the beast's right, metres. For each step of `bout`. */
export const STAND: [number, number][] = [[0.6, -0.6], [0.6, -0.6], [1, -0.4], [0.7, -2.3], [0.7, -2.3]];
/** A lens given from Dante, in the beast's heading: ahead of him, to his right, above Dante's feet; and how high on Dante it looks. Within 4.6 m at 60 degrees he has a third of the picture. */
const beside = (g: Asterion, d: V3, shot: Shot) => (f: number, x: number, y: number, ly: number, fov: number, cut?: number): CameraHint => { const c = shot(off(v(d.x, 0, d.z), g.yaw, f, x, Math.max(d.y + y, g.phase === 'slide' ? -99 : 0.9)), v(d.x, d.y + ly, d.z), fov, cut); c.shot!.rider = true; return c; };

const head = (g: Asterion) => v(g.head.x, g.head.y, g.head.z);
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
    // One held shot, from before his left horn, of his face, the place, the point and both of Dante's hands: from the seizing of the horn, up with them as he rears, until it has gone in. Then it gives ground, and does not cut.
    if (R.step === 3 || R.step === 4) { const k = R.step === 4 ? S((R.t - 0.75) / 0.7) : 0, c = by(lerp(2.1, 3.6, k), lerp(-3, -3.8, k), lerp(0.9, 1.2, k), 1.2, lerp(50, 58, k), 3), m = off(v(d.x, d.y + lerp(1.4, 1.1, k), d.z), g.yaw, -0.3, lerp(0.35, 0.2, k), 0); c.shot!.at = g.world(m); return c; }
    if (d.z > -A.court.half + 2.5) { const s = d.x > 0 ? -1 : 1, c = shot(v(d.x + 3 * s, Math.max(0.9, d.y + 0.6), d.z - 3.2), mix(breast, head(g), 0.22), 60, 5); c.shot!.rider = true; return c; }
    return shot(v(3.4, 0.5, STEPS[3].p.z), mix(breast, v(0, 3, -A.court.half), 0.3), 66, 6);
  }
  // In the mouth of the passage; at the lip, from behind Dante where he lies, up into the face; and rising with him, to see the place where it was.
  const m = PASSAGE.p;
  if (R.step === 0) return shot(v(d.x + 1.7, Math.max(m.y + 0.5, d.y + 0.6), d.z - 3.2), mix(breast, v(g.p.x, g.p.y + 3, g.p.z), 0.18), 62);
  if (R.step === 1) return shot(v(m.x + 1.15, m.y + 1.15, m.z - lerp(4.7, 4.1, go)), v(lerp(d.x, g.p.x, 0.7), m.y + lerp(1.1, 1.3, go), m.z + 3), lerp(56, 48, go), 1);
  return shot(v(m.x + lerp(1.15, 2.2, go), m.y + lerp(1.15, 3.4, go), m.z - lerp(4.1, 4.9, go)), v(lerp(d.x, g.p.x, 0.6), m.y + lerp(1.3, -0.6, go), m.z + lerp(3, 7, go)), lerp(48, 64, go), 1);
}
