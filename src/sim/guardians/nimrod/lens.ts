import type { V3 } from '../../types.ts';
import { clamp, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import { K, RIDES, stepOf, WALLS, type Nimrod } from '../nimrod.ts';
import { elbowOf, N, RAMP, shoulderOf, side, wristOf } from './plan.ts';

/** Where the camera would stand. In play it only leans on the player's own view: far back, low, wide, so that sixty metres of king and the ground he is about to strike are in one picture.
 *  While Dante is on the body the lens is staged. One moving shot for each ride, and a cut only where the story turns: through the hand and on to the arm, on to the belt, into the mouth, and out to see him fall. */
const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)), flat = (x: number, z: number) => { const l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l }; };
/** The middle of his face, and the lips, as the trunk carries them. */
const on = (g: Nimrod, p: V3) => { const c = g.frame.chest, C = Math.cos(c.yaw), Q = Math.sin(c.yaw); return v(p.x * C + p.z * Q + c.x, p.y + c.y, -p.x * Q + p.z * C + c.z); };
const FACE = v(0, 24, 5);
/** Seconds of the tower's rising that are given to looking at it. The ramp holds still for longer than this. */
const VISTA = 2;

/** `at`: where Dante is, in the world. */
export function lens(g: Nimrod, at: V3): CameraHint | null {
  if (g.won || g.phase === 'sleep' || g.phase === 'won') return null;
  const d = g.mine(at), F = g.frame, face = on(g, FACE), a = g.act, shot = (eye: V3, look: V3, fov: number, cut?: number): CameraHint => ({ shot: { eye: g.world(eye), at: g.world(look), fov, cut } });
  if (g.ride) return ride(g, d, face, shot);
  if (a?.mark === 'held') {
    // Shut in the fist, lifted to be looked at.
    const o = flat(d.x - face.x, d.z - face.z), t = a.t / K.grab.hold, r = lerp(9.6, 7.6, t); return shot(v(d.x + o.x * r + o.z * 2.6, d.y + 0.5 + t, d.z + o.z * r - o.x * 2.6), mix(v(d.x, d.y + 1.2, d.z), face, 0.4), 44);
  }
  if (a && (a.mark === 'stuck' || a.mark === 'pinned')) {
    // Beside a fist as tall as he is there is no room for a boom at his back. The lens stands off from the arm on Dante's side of it, and above it when he is in line with it.
    const p = F[a.hand].p, e = elbowOf(F, a.hand), f = flat(p.x - e.x, p.z - e.z), n = { x: f.z, z: -f.x }, x = d.x - p.x, z = d.z - p.z; if (Math.hypot(x, z) < 11) {
      const open = n.x * p.x > 0 ? -1 : 1, l = clamp((x * n.x + z * n.z + open * 1.2) / 0.7, -1, 1), up = 1 - l * l, q = 6.4 * l, r = 1.6 + up * 4; return shot(v(clamp(d.x + n.x * q + f.x * r, -28, 28), d.y + 3 + up * 4.5, Math.max(13, d.z + n.z * q + f.z * r)), mix(v(d.x, d.y + 1.4, d.z), face, 0.07), 66);
    }
  }
  switch (g.phase) {
    case 'rise': {
      // From the ground, at his back, and up and up. It gives ground as the king takes it.
      const t = g.pt, u = S(t / 4.4), o = flat(d.x, Math.max(6, d.z)), r = lerp(5.2, 9.5, u);
      return shot(v(d.x + o.x * r + o.z * 1.9, d.y + lerp(1.3, 0.75, u), d.z + o.z * r - o.x * 1.9), v(lerp(d.x * 0.5, 0, u), lerp(5, 17.5, u), 8), lerp(52, 74, S((t - 0.4) / 4)));
    }
    case 'hunt': case 'heaven': {
      let x = F.chest.x * 0.5, y = 21, dist = 7.6, height = -0.35, fov = 74;
      if (a) {
        const h = F[a.hand].p;
        if (a.kind === 'slam') { x = lerp(a.at.x, h.x, 0.5) * 0.55; y = 19; if (a.mark === 'stuck' || a.mark === 'pinned') { x = h.x * 0.6; y = 13; dist = 7.4; height = 0.6; } }
        else if (a.kind === 'sweep') { x = clamp(h.x * 0.35, -9, 9); y = 14; dist = 9.4; height = 0.5; fov = 80; }
        else if (a.kind === 'gale') { const b = S((a.t - K.gale.breathe) / 0.35); x = 0; y = 22; dist = lerp(6.6, 8.4, b); height = -0.5; fov = lerp(68, 84, b); }
        else if (a.kind === 'grab') { x = h.x * 0.6; y = 15; dist = 8.4; }
        else if (a.kind === 'cast') { x = 4; y = lerp(18, 33, S(a.t / K.cast.wind)); dist = 8.6; height = 0.3; fov = 76; }
        else if (a.kind === 'spout') { x = -6; y = 13; dist = 8.6; height = 0.9; fov = 76; }
      }
      // What is falling from heaven is first looked for there, and then on the ground.
      let up = 9; for (const s of g.shafts) if (!s.down) up = Math.min(up, s.land - s.t); if (up < 9 && !a) { y = up > 1.25 ? 38 : 12; dist = 9.6; height = up > 1.25 ? 0 : 1.6; fov = 78; }
      return { dist, height, fov, look: g.world(v(x, y, 4)) };
    }
    case 'babel': {
      if (a?.mark === 'wall' && stepOf(d) > a.tugs - 6) {
// Three walls, three pictures, and in each the fist, the man at it, and what is coming up behind him.
        // The fist fills the road from the wall to the drop, so the lens is on the lower side of it, and the stones go out from under the near edge of the frame.
        const w = a.tugs < 45 ? 0 : a.tugs < 72 ? 1 : 2, s = RAMP[a.tugs], k = g.fist, [back, out, up, low, fov] = w === 0 ? [4.4, 5, 2.4, 0.1, 42] : w === 1 ? [4, 1.4, 6, 0.2, 46] : [4.4, 4.6, 0.7, 0, 42];
        const b = RAMP[Math.round(a.tugs - back)], l = (N.tower.r + out) / N.tower.r, i = clamp(stepOf(d) - 3, 0, RAMP.length - 1), ruin = RAMP[i].p; return shot(v(b.p.x * l, s.p.y + up - 0.4 * k, b.p.z * l), mix(mix(v(d.x, d.y + 1.1, d.z), v(s.p.x, s.p.y + 2.2, s.p.z), 0.36), ruin, low), fov - 6 * k);
      }
      if (g.pt < VISTA) {
        // It comes up out of the well with him on it. Seen whole, once, from over the drop, and down again to his shoulder.
        // The banks either side stand sixteen metres high, thirty out: over them first, then between them.
        const u = S(g.pt / VISTA); return shot(v(lerp(-9, clamp(d.x * 1.15, -26, 26), u), lerp(21, d.y + 4.5, u), lerp(71, Math.max(d.z + 15, 22), u)), mix(v(0, lerp(9, 19, u), 0), v(d.x, d.y + 1.5, d.z), lerp(0.12, 0.8, u * u)), lerp(66, 62, u));
      }
      // Along the chord of the climb: the lens hangs out over the drop, and he is in the crook of the ramp.
      const i = Math.max(0, stepOf(d)), hit = a?.kind === 'punch';
      // The nearer the ruin is behind him, the more the view comes round to the side of the ramp, until both are in it.
const near = hit ? 0 : S((13 - (i - g.fallen)) / 5) * S((g.pt - K.fall.from) / 0.8), m = RAMP[Math.min(RAMP.length - 1, i + 3)], in1 = 0.62, leg = i < WALLS[0] ? 0 : i < WALLS[1] ? 1 : 2;
      // At his heels up to the first wall. To the second from outside him, with the king going by in the arches. The last of it from below, against the sky.
      const [dist, height, fov, ahead, inner, up] = leg === 0 ? [3.7, 0.25, 66, 10, 0.82, 1.6] : leg === 1 ? [4.3, 0.45, 70, 6, 0.56, 0.6] : [3.9, -0.45, 72, 9, 0.8, 5], n = RAMP[Math.min(RAMP.length - 1, i + ahead)];
      return { dist: lerp(dist + (hit ? 1.6 : 0), 5.4, near), height: lerp(height + (hit ? 0.5 : 0), 1.3, near), fov: lerp(fov + (hit ? 6 : 0), 78, near), look: g.world(mix(v(n.p.x * inner, n.p.y + up, n.p.z * inner), v(m.p.x * in1, m.p.y + 0.5, m.p.z * in1), near)) };
    }
    case 'horn': { const b = g.hornState === 'blow' ? 1 : 0, s = g.hornState === 'slap' ? 1 : 0, c = b || g.hornState === 'breathe' ? 2.6 : 0; /* Eye to eye, from low behind Dante; over the stone while he shelters. */ return { dist: 6.4 + b * 0.6 + s * 1.6, height: 0.5 + s * 1.2 + c, fov: 70 + b * 10 + s * 6, look: g.world(v(face.x, face.y + 1 + s * 5, face.z)) }; }
  }
  return null;
}

const OFF = 8.6;
type Shot = (eye: V3, look: V3, fov: number, cut?: number) => CameraHint;
function ride(g: Nimrod, d: V3, face: V3, plain: Shot): CameraHint {
  // On him the clay in front of a near lens would have to be thinned to see past it. So the lens stands well off and is long: the same man in the frame, and more king behind him.
  const shot: Shot = (eye, look, fov, cut) => { const r = Math.hypot(eye.x - d.x, eye.y - d.y - 1, eye.z - d.z), k = r < 3 ? 1 : Math.max(1, OFF / r); return plain(v(d.x + (eye.x - d.x) * k, d.y + 1 + (eye.y - d.y - 1) * k, d.z + (eye.z - d.z) * k), look, 2 * Math.atan(Math.tan(fov * Math.PI / 360) / k) * 180 / Math.PI, cut); };
  const R = g.ride!, B = RIDES[R.id][R.step], u = clamp(R.t / B.dur, 0, 1), F = g.frame, l = F[R.hand], breast = v(d.x, d.y + 1.1, d.z);
  // The blow is seen through to its end, for a breath after it has passed or missed.
  const swat = R.swat !== null || !!B.swat && !R.go && R.n === 0 && R.wait < 0.45, near = 1 - (R.swat ?? 0) / K.swat.t;
  if (R.id === 'flay') {
    const w = wristOf(l), e = elbowOf(F, R.hand), f = flat(e.x - w.x, e.z - w.z), s = side(R.hand); let n = { x: -f.z, z: f.x }; if (n.x * s < 0) n = { x: -n.x, z: -n.z };
    if (swat) {
      // From out over the drop, past his bowed back: the other hand comes the whole breadth of the king at the pair of them, and stops where he was.
      const k = near, o = F[R.hand === 'L' ? 'R' : 'L'].p, r = lerp(5.4, 4.6, k); return shot(v(d.x + n.x * r + f.x * 4.4, d.y + lerp(1.8, 1.2, k), d.z + n.z * r + f.z * 4.4), mix(v(d.x, d.y + 1.2, d.z), o, lerp(0.22, 0.1, k)), lerp(50, 58, k), 5);
    }
    // One move round him. `q` is the angle: 0 at his back with the king ahead, a quarter turn is side on, with the drop under the arm.
    const go = R.go ? u : 0, [q, r, y, k, fov] = R.step === 0 ? [0.25, lerp(6, 5, u), 2.6, 0.12, 62] : R.step === 1 ? [lerp(1.15, 1.3, go), lerp(5.4, 5, go), 3.6, 0.02, 42] : R.step === 2 ? [lerp(1.05, 1.5, go), lerp(5, 5.4, go), 3.6, 0.02, 41] : R.step === 3 ? [lerp(1.5, 1.9, go), lerp(5.2, 9.4, S(go * 2.4 - 1.4)), lerp(3.6, 2.6, go), lerp(0.02, 0.24, S(go * 2.4 - 1.4)), lerp(41, 62, S(go * 2.4 - 1.4))] : [0, 0, 0, 0, 66];
    if (R.step === 4) { const land = v(clamp(l.p.x, -14, 14), 0, 31), o = flat(land.x, land.z), k = S(u * 1.25), side3 = v(d.x + n.x * 8, d.y + 0.5, d.z + n.z * 8 + 3); return shot(mix(side3, v(land.x + o.x * 8.5, 1.7, land.z + o.z * 8.5), k), mix(breast, v(face.x * 0.6, 13, face.z), 0.35 * k), 68); }
    const c = Math.cos(q), z = Math.sin(q); return shot(v(d.x + (-f.x * c + n.x * z) * r, d.y + y, d.z + (-f.z * c + n.z * z) * r), mix(breast, face, k), fov);
  }
  if (R.id === 'pierce') {
    const w = wristOf(l), sh = shoulderOf(F, 'L'), f = flat(sh.x - w.x, sh.z - w.z), n = { x: -f.z, z: f.x };
    if (R.step === 0) { const o = flat(R.from.x - l.p.x, R.from.z - l.p.z); return shot(v(R.from.x + o.x * 5 + o.z * 3.5, lerp(2.4, 6.5, S(u * 1.6)), R.from.z + o.z * 5 - o.x * 3.5), mix(breast, face, 0.12), 68); }
    if (R.step === 1) { const go = R.go ? u : 0; return shot(v(d.x - f.x * lerp(3.4, 4.6, go) + n.x * 2.4, d.y + lerp(3.6, 2.4, go), d.z - f.z * lerp(3.4, 4.6, go) + n.z * 2.4), mix(breast, face, lerp(0.02, 0.18, go)), 66); }
    // Up the arm at his heels, and the head comes round to see what is on it.
    if (R.step === 2) { const k = S(u); return shot(v(d.x - f.x * lerp(4.4, 6, k) - n.x * lerp(1.2, 3, k), d.y + lerp(1.1, 1.9, k), d.z - f.z * lerp(4.4, 6, k) - n.z * lerp(1.2, 3, k)), mix(v(d.x + f.x * 3, d.y + 1.6, d.z + f.z * 3), face, lerp(0.1, 0.27, k)), lerp(70, 78, k), 1); }
    // It goes in, and the shoulder opens: round to the head's side of him, so that the fire stands beside him and not before.
    if (R.step === 4) return shot(v(d.x - 2.8, d.y + 4.6, d.z + lerp(7.4, 9, S(u))), mix(breast, face, lerp(0.02, 0.2, S(u))), lerp(40, 54, S(u)), 1);
    const r = 6.6; /* On the side of the head: the fire of the wound is behind him there, not before. */ return shot(v(d.x + 1.2, d.y + 3, d.z + r), mix(breast, face, 0.04), 40, 1);
  }
  const c = F.chest, front = { x: Math.sin(c.yaw), z: Math.cos(c.yaw) }, right = { x: front.z, z: -front.x }, off = (p: V3, r: number, y: number, f: number) => v(p.x + right.x * r + front.x * f, p.y + y, p.z + right.z * r + front.z * f);
  if (R.id === 'strap') {
    // Down after him: the crown behind the lens, the breast and the drop below.
    if (R.step === 0) { const o = flat(R.from.x - d.x, R.from.z - d.z), k = S(u); return shot(v(d.x + o.x * lerp(4.5, 3, k) + front.x * 5 * k, d.y + lerp(2.2, 1.4, k), d.z + o.z * lerp(4.5, 3, k) + front.z * 5 * k), v(d.x, d.y + lerp(-0.6, 1.4, k), d.z), lerp(64, 74, k)); }
    if (swat) { const k = near, o = F[R.hand === 'L' ? 'R' : 'L'].p; return shot(off(d, lerp(2.2, 3, k), lerp(-3.4, -4.2, k), 4.6), mix(breast, o, lerp(0.2, 0.08, k)), lerp(50, 56, k), 5); }
    const go = R.go ? S(u) : 0, last = R.step === 3 ? 1 : 0; return shot(off(d, last ? -1.2 : -lerp(4.6, 5.8, go) + R.step * 0.4, lerp(0.6, -0.4, go) - last * 3.6, lerp(8, 8.8, go) + last * (1 + go * 2.6)), mix(breast, face, last ? 0.12 + 0.1 * go : lerp(0.04, 0.1, go)), last ? 46 : lerp(30, 36, go), 1);
  }
  const mouth = on(g, N.mouth);
  if (R.step === 0) return shot(off(d, lerp(-4.5, -3, S(u)), lerp(-3.6, -3, u), lerp(9, 7.4, u)), mix(breast, mouth, lerp(0.3, 0.06, S(u))), lerp(58, 36, S(u)), 1);
  if (R.step === 1) { const go = R.go ? S(u) : 0; return shot(off(d, lerp(-3, 0, S(go * 2)), lerp(-3, 3, S(go * 2)), lerp(7.4, 7.8, go)), mix(breast, mouth, lerp(0, 0.3, go)), lerp(32, 42, go), 1); }
  // Over his shoulder: the throat, as it opens to him.
  if (R.step === 2) { const m = flat(mouth.x - d.x, mouth.z - d.z), k = u * u; return shot(v(d.x - m.x * lerp(7.4, 6.2, k) + m.z * 1.1, d.y + lerp(2.4, 1.9, k), d.z - m.z * lerp(7.4, 6.2, k) - m.x * 1.1), mix(v(mouth.x, mouth.y - 0.3, mouth.z), breast, 0.35), lerp(56, 44, S(u)), 2); }
  // And from as far as there is.
  const t = R.step === 3 ? R.t : R.step === 4 ? 2 + R.t : 5 + R.t, k = S((t - 0.9) / 4.6), dirge = S((t - 4.6) / 2.2);
  // Over the bank behind the court (sixteen metres high, out to z 81), and down on its near side.
  const back = lerp(90, 57, k), high = lerp(4.2, 25, S((back - 57) / 16));
  return shot(v(lerp(lerp(22, 13, k), d.x + 2.2, dirge), lerp(high, 1.75, dirge), lerp(back, d.z + 7.6, dirge)), v(lerp(1, 0, k), lerp(lerp(20, 13, k), 10.5, dirge), lerp(6, 4, k)), lerp(lerp(50, 56, k), 62, dirge), 3);
}
