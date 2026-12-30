import type { V3 } from '../../types.ts';
import { angDiff, clamp, DT, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import { mark, type Mark, Operator, play } from '../operator.ts';
import { K, RIDES, stepOf, WALLS, type Nimrod } from '../nimrod.ts';
import { elbowOf, HANDS, N, RAMP, shoulderOf, side, wristOf, type Hand } from './plan.ts';

/** Where the camera would stand. In play it only leans on the player's own view: far back, low, wide, so that sixty metres of king and the ground he is about to strike are in one picture.
 *  Wherever the story turns, and for as long as Dante is on the body, one operator has the picture and walks with it from mark to mark (see `operator.ts`): up the arm, off the shoulder on to the first stones of Babel, down the falling tower, and to the ground with the ring. From the first hand on the rim to the last there is not one cut. */
const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)), flat = (x: number, z: number) => { const l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l }; };
/** A place on his breast or face, as the trunk carries it. */
const on = (g: Nimrod, p: V3) => { const c = g.frame.chest, C = Math.cos(c.yaw), Q = Math.sin(c.yaw); return v(p.x * C + p.z * Q + c.x, p.y + c.y, -p.x * Q + p.z * C + c.z); };
const FACE = v(0, 24, 5);
/** What stands on the margin of his court and can come between the lens and Dante: middle, half its width and depth, height, all in his own frame. */
const STONES = [[-13, 33.5, 1.5, 1, 4.2], [12, 31.5, 1.5, 1, 4.2], [-7.5, 48.5, 2, 1.2, 5], [7.5, 48.5, 2, 1.2, 5]] as const;
const hidden = (g: Nimrod, e: V3, d: V3, wide = 1.4) => {
  const arms = HANDS.map(h => { /* to the ends of the fingers */ const a = elbowOf(g.frame, h), p = g.frame[h].p, l = Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z) || 1; return [a, v(p.x + (p.x - a.x) / l * 4, p.y + (p.y - a.y) / l * 4, p.z + (p.z - a.z) / l * 4)] as const; }), to = Math.hypot(e.x - d.x, e.y - d.y - 1, e.z - d.z);
  const flesh = g.lain(), by = wide > 1 ? 0.2 : -0.35; for (let i = 1; i <= 16; i++) {
    const u = i / 16, x = lerp(d.x, e.x, u), y = lerp(d.y + 1.3, e.y, u), z = lerp(d.z, e.z, u); if (u * to > 1.3) for (const [sx, sz, w, t, h] of STONES) if (Math.abs(x - sx) < w + wide && Math.abs(z - sz) < t + wide && y < h + 0.6 + wide) return true; /* the ruin on them stands out from the block */
    if (u * to > 0.7) for (const q of flesh) { const c = Math.cos(q.yaw), k = Math.sin(q.yaw), X = x - q.c.x, Z = z - q.c.z; if (Math.abs(X * c - Z * k) < q.x + by && Math.abs(X * k + Z * c) < q.z + by && y < q.c.y + q.y + 0.3) return true; }
    if (u * to < 1.6) continue; /* a shaft thins out before him, so it is the least of them */ if (wide > 0.35) for (const s of g.shafts) if (s.down && y < 12 && Math.hypot(x - s.p.x, z - s.p.z) < (wide > 1 ? 1.9 : 1.35)) return true;
    if (u * to > 2.6) for (const [a, b] of arms) { const X = b.x - a.x, Y = b.y - a.y, Z = b.z - a.z, t = clamp(((x - a.x) * X + (y - a.y) * Y + (z - a.z) * Z) / (X * X + Y * Y + Z * Z || 1), 0, 1); if (Math.hypot(x - a.x - X * t, y - a.y - Y * t, z - a.z - Z * t) < 3) return true; }
  } return false;
};
/** Seconds of play in which the lens still comes back to Dante's shoulder from having shown the tower rise. */
const VISTA = 1.1;
interface Rig { op: Operator; roll: number; /** Which side of the arm he cuts the lens is on. */ hand: 1 | -1; /** Where round Dante, and how high, he has been found to be in plain sight beside the fist. */ clear: [number, number, number] | null; /** Seconds since that was looked for. */ sought: number; /** How long nothing has been staged. */ idle: number }
const rigs = new WeakMap<Nimrod, Rig>();

/** `at`: where Dante is, in the world. Called once in every tick. */
export function lens(g: Nimrod, at: V3): CameraHint | null {
  let r = rigs.get(g); if (!r) rigs.set(g, r = { op: new Operator(), roll: 0, hand: 1, clear: null, sought: 9, idle: 9 }); if (g.won || g.phase === 'sleep' || g.phase === 'won') { r.op.drop(); return null; }
  const d = g.mine(at), O = r.op, m = staged(g, d, r), h = m && g.ride ? null : hint(g, d); O.rest += DT; if (m) O.rest = 0; r.idle = m ? 0 : r.idle + DT; if (r.idle > 0.5) r.clear = null; if (!m) r.roll *= 0.94;
  const now = h?.look ? play(d, { look: g.mine(h.look), dist: h.dist ?? 6.4, height: h.height, fov: h.fov }, 0.42) : null, R = g.ride, high = g.phase === 'babel' || g.phase === 'horn' || R?.id === 'pierce' && R.step >= 5, end = R?.id === 'ruin' && R.step > 2, low = end ? 0.45 : high && !(R?.id === 'pierce') ? -40 : 0.6;
  // What it has led somewhere it gives back only when it has come to where play begins.
  if (m || now && O.live && O.rest < 0.8) { const c = O.carry(d, m ?? now!, now, low); keepOut(g, c.eye, d); return { shot: { eye: g.world(c.eye), at: g.world(c.at), fov: c.fov, cut: 0, roll: r.roll, rider: !!g.ride } }; }
  O.drop(); return h;
}
/** Neither his breast, his beard nor his arms may lie between the lens and its own front glass: it is borne off them, the more the deeper it would be in them. */
function keepOut(g: Nimrod, e: V3, d: V3) {
  const F = g.frame, c = F.chest, off = (p: V3, r: number, flatly = false) => { const x = e.x - p.x, y = flatly ? 0 : e.y - p.y, z = e.z - p.z, l = Math.hypot(x, y, z); if (l >= r * 1.35 || l < 0.01) return; const to = r + 0.35 * r * (l / (r * 1.35)) ** 3, k = (to - l) / l; if (k <= 0) return; e.x += x * k; e.y += y * k; e.z += z * k; };
  if (e.y < 24 + c.y) off(v(c.x * 0.7, e.y, c.z * 0.7), 9.4, true); off(on(g, v(0, 23, 2)), 9.6);
  for (const h of HANDS) { const l = F[h], a = shoulderOf(F, h), b = elbowOf(F, h), w = wristOf(l), own = g.ride?.hand === h || g.act?.hand === h; for (const [p, q, r] of [[a, b, 4], [b, w, 3.3], [w, l.p, 3.4]] as const) { const x = q.x - p.x, y = q.y - p.y, z = q.z - p.z, t = clamp(((e.x - p.x) * x + (e.y - p.y) * y + (e.z - p.z) * z) / (x * x + y * y + z * z || 1), 0, 1), s = v(p.x + x * t, p.y + y * t, p.z + z * t); off(s, own ? Math.min(r, Math.max(2.4, Math.hypot(s.x - d.x, s.y - d.y, s.z - d.z) - 0.4)) : r); } }
}
/** Given in the measures of his breast: from Dante to Dante's right as he faces him, up, and out from him. */
const about = (g: Nimrod, d: V3) => { const c = g.frame.chest, f = { x: Math.sin(c.yaw), z: Math.cos(c.yaw) }, r = { x: f.z, z: -f.x }; return (p: V3, x: number, y: number, out: number) => v(p.x + r.x * x + f.x * out, p.y + y, p.z + r.z * x + f.z * out); };

/** What has to be staged, if anything. */
function staged(g: Nimrod, d: V3, r: Rig): Mark | null {
  const a = g.act, F = g.frame, face = on(g, FACE), breast = v(d.x, d.y + 1.2, d.z); if (g.ride) return ride(g, d, face, r);
  // Let fall or thrown: off to the side of him, with the hand that did it over him.
  if (g.tumble) { const f = g.tumble, o = flat(d.x, Math.max(8, d.z)), s = f.from.x > 0 ? -1 : 1; return mark(d, v(d.x + o.x * 6.5 + o.z * 3 * s, Math.max(1.4, d.y + 1), d.z + o.z * 6.5 - o.x * 3 * s), mix(breast, face, 0.18), 66, 0.42); }
  if (a?.mark === 'held') {
    // Shut in the fist, lifted to be looked at: the fist, the man, the face behind them.
    const o = flat(d.x - face.x, d.z - face.z), t = a.t / K.grab.hold, q = lerp(9.4, 7.6, t); return mark(d, v(d.x + o.x * q + o.z * 2.6, d.y + 0.5 + t, d.z + o.z * q - o.x * 2.6), mix(breast, face, 0.4), 50, 0.6);
  }
  if (a && (a.mark === 'stuck' || a.mark === 'pinned')) {
    // Beside a fist as tall as he is there is no room for a boom at his back. The lens stands off from the arm on Dante's side of it, and above it when he is in line with it.
    const p = F[a.hand].p, e = elbowOf(F, a.hand), f = flat(p.x - e.x, p.z - e.z), n = { x: f.z, z: -f.x }, x = d.x - p.x, z = d.z - p.z, w = Math.hypot(x, z); if (w < (r.idle < 0.1 ? 11.5 : 9.5)) {
      const k = x * n.x + z * n.z; if (r.idle > 0.1) r.hand = n.x * p.x > 0 ? k > 1 ? 1 : -1 : k < -1 ? -1 : 1; else if (k * r.hand < -1.6) r.hand = r.hand > 0 ? -1 : 1; const q = 6 * r.hand; const eye = v(clamp(d.x + n.x * q + f.x * 3, -28, 28), d.y + 3.4, Math.max(13, d.z + n.z * q + f.z * 3)); /* A stone, a shaft or an arm between them: round to the nearest place from which he is seen, and it stays with that while it serves. */
      const from = (az: number, up: number) => v(d.x + Math.sin(az) * 6.4, d.y + up, d.z + Math.cos(az) * 6.4); const O = r.op, here = O.live ? O.side * Math.PI / 180 : Math.atan2(d.x, Math.max(6, d.z)), way = Math.atan2(eye.x - d.x, eye.z - d.z), turn = angDiff(way, here), barred = r.idle > 0.1 && [0.35, 0.7].some(u => hidden(g, from(here + turn * u, 3.4), d));
      // Looked for when it is wanted, and again no sooner than half a second after: the hand heaves, and the lens may not heave with it.
      if (r.idle > 0.1) r.sought = 9; r.sought += DT; const want = r.clear ? r.clear[2] < 1 || hidden(g, from(r.clear[0], r.clear[1]), d, r.clear[2] - 0.2) : barred || hidden(g, eye, d);
      if (want && r.sought > 0.5) {
        r.sought = 0; let found: [number, number, number] | null = null; for (const wide of [1.4, 0.4, 0.3]) for (const up of [3.4, 5.6, 8]) for (let i = 1, step = wide > 1 ? 0.36 : 0.13; i * step < 6.4 && !found; i++) { const c = [here + (i % 2 ? 1 : -1) * Math.floor(i / 2) * step, up] as const; if (!hidden(g, from(...c), d, wide)) found = [...c, wide]; }
        if (found) r.clear = found; else if (!r.clear) eye.y += 5;
      } if (r.clear) Object.assign(eye, from(r.clear[0], r.clear[1]));
      return mark(d, eye, mix(v(d.x, d.y + 1.4, d.z), mix(face, p, 0.5), 0.1), 66, a.t < 0.9 && r.clear ? 0.34 : 0.5);
    }
  }
  if (g.phase === 'rise') {
    // From the ground, at his back, and up and up. It gives ground as the king takes it.
    const t = g.pt, u = S(t / 4.4), o = flat(d.x, Math.max(6, d.z)), q = lerp(5, 9.5, u); return mark(d, v(d.x + o.x * q + o.z * 1.9, d.y + lerp(1.3, 0.8, u), d.z + o.z * q - o.x * 1.9), v(lerp(d.x * 0.5, 0, u), lerp(5, 17.5, u), 8), lerp(54, 74, S((t - 0.4) / 4)), 0.5);
  }
  if (g.phase === 'horn') {
    // Face to face on the crown. Dante has a stone between him and the king, so the lens stands to the open side of it, over his shoulder: the man, the stone, and the great face past them both.
    const c = g.crown(), o = flat(c.x, c.z), t = { x: o.z, z: -o.x }, k = (d.x - c.x) * t.x + (d.z - c.z) * t.z, s = -clamp(k / 1.6, -1, 1) || 1, st = g.hornState, hit = st === 'slap' ? S(g.hornT / 0.4) : st === 'rest' ? 1 - S(g.hornT / 0.8) : 0, blow = st === 'blow' ? S(g.hornT / 0.3) : 0, e = v(d.x + o.x * (5.6 + 1.6 * hit) + t.x * s * 3.4, d.y + 2.5 + 3.6 * hit - 0.5 * blow, d.z + o.z * (5.6 + 1.6 * hit) + t.z * s * 3.4), r = Math.hypot(e.x, e.z), far = N.tower.r + 7.5; if (r > far) { e.x *= far / r; e.z *= far / r; }
    return mark(d, e, mix(breast, v(face.x, face.y + 1, face.z), 0.3 + 0.08 * blow), 68 + 6 * hit + 6 * blow, 0.5);
  }
  if (g.phase === 'babel') {
    if (a?.mark === 'wall' && stepOf(d) > a.tugs - 6) {
      // Three walls, three pictures, and in each the fist, the man at it, and what is coming up behind him. The fist fills the road from the wall to the drop, so the lens is on the lower side of it.
      const w = a.tugs < 45 ? 0 : a.tugs < 72 ? 1 : 2, s = RAMP[a.tugs], k = g.fist, [back, out, up, low, fov] = w === 0 ? [4.4, 5, 2.4, 0.1, 48] : w === 1 ? [4, 2.4, 5, 0.2, 50] : [4.4, 4.6, 0.9, 0, 48];
      const b = RAMP[Math.round(a.tugs - back)], l = (N.tower.r + out) / N.tower.r, i = clamp(stepOf(d) - 3, 0, RAMP.length - 1); return mark(d, v(b.p.x * l, s.p.y + up - 0.4 * k, b.p.z * l), mix(mix(breast, v(s.p.x, s.p.y + 2.2, s.p.z), 0.36), RAMP[i].p, low), fov - 5 * k, 0.6);
    }
    // Down again to his shoulder from where it saw the tower stand up.
    if (g.pt < VISTA) { const h = hint(g, d); return h?.look ? play(d, { look: g.mine(h.look), dist: lerp(6, h.dist ?? 4, S(g.pt / VISTA)), height: 0.9, fov: h.fov }, 0.62) : null; }
  }
  return null;
}
/** In play. */
function hint(g: Nimrod, d: V3): CameraHint | null {
  const a = g.act, F = g.frame, face = on(g, FACE); switch (g.phase) {
    case 'hunt': case 'heaven': {
      let x = F.chest.x * 0.5, y = 21, dist = 7.6, height = -0.35, fov = 74;
      if (a) {
        const h = F[a.hand].p;
        if (a.kind === 'slam') { x = lerp(a.at.x, h.x, 0.5) * 0.55; y = 19; if (a.mark === 'stuck' || a.mark === 'pinned') { x = h.x * 0.6; y = 13; dist = 7.4; height = 0.6; } }
        else if (a.kind === 'sweep') { x = clamp(h.x * 0.35, -9, 9); y = 14; dist = 9.4; height = 0.5; fov = 80; }
        else if (a.kind === 'gale') { const b = S((a.t - K.gale.breathe) / 0.35); x = 0; y = 22; dist = lerp(6.6, 8.4, b); height = -0.5; fov = lerp(68, 84, b); }
        else if (a.kind === 'grab') { x = h.x * 0.6; y = 15; dist = 8.4; }
        else if (a.kind === 'cast') { x = 4; y = lerp(18, 33, S(a.t / K.cast.wind)); dist = 8.6; height = 0.3; fov = 76; }
        else if (a.kind === 'spout') { x = -6; y = 13; dist = 8.6; height = 0.3; fov = 76; }
      }
      // The lens gives ground before a fist that is coming down where it stands.
      if (a?.kind === 'slam' && !a.mark) { const u = S((a.t - 0.35) / 0.6); dist = lerp(7.6, 11.5, u); height = lerp(-0.35, 1.7, u); }
      // Ephialtes in the corner of the eye, and then the stones.
      if (g.shake && !a && g.shake.t < 2.6) { const u = S(g.shake.t / 0.5) * (1 - S((g.shake.t - 1.3) / 0.8)); x = lerp(x, -30, u); y = lerp(y, 15, u); dist = 9; height = 0.5; fov = 80; }
      // What is falling from heaven is first looked for there, and then on the ground.
      let up = 9; for (const s of g.shafts) if (!s.down) up = Math.min(up, s.land - s.t); if (up < 9 && !a) { y = up > 1.25 ? 38 : 12; dist = 9.6; height = up > 1.25 ? 0 : 0.3; /* no higher: between the shafts the lens is often close, and from above it would see only the floor */ fov = 78; }
      /* With his back against a pier or a shaft the lens goes up and round to an open side, but never beyond the king. */ return { dist, height, fov, look: g.world(v(x, y, 4)), keep: { p: [g.world(v(0, 0, 0))], r: 6, h: 40 } };
    }
    case 'babel': {
      // Along the chord of the climb: the lens hangs out over the drop, and he is in the crook of the ramp. The nearer the ruin is behind him, the more the view comes round to the side of the ramp, until both are in it.
      const i = Math.max(0, stepOf(d)), hit = a?.kind === 'punch', near = hit ? 0 : S((13 - (i - g.fallen)) / 5) * S((g.pt - K.fall.from) / 0.8), m = RAMP[Math.min(RAMP.length - 1, i + 3)], in1 = 0.62, leg = i < WALLS[0] ? 0 : i < WALLS[1] ? 1 : 2;
      // At his heels up to the first wall. To the second from outside him, with the king going by in the arches. The last of it from below, against the sky.
      const [dist, height, fov, ahead, inner, up] = leg === 0 ? [3.7, 0.25, 66, 10, 0.82, 1.6] : leg === 1 ? [4.3, 0.45, 70, 6, 0.56, 0.6] : [3.9, -0.45, 72, 9, 0.8, 5], n = RAMP[Math.min(RAMP.length - 1, i + ahead)];
      return { dist: lerp(dist + (hit ? 1 : 0), 4.3, near), height: lerp(height + (hit ? 0.5 : 0), 1.1, near), fov: lerp(fov + (hit ? 4 : 0), 70, near), look: g.world(mix(v(n.p.x * inner, n.p.y + up, n.p.z * inner), v(m.p.x * in1, m.p.y + 0.5, m.p.z * in1), near)) };
    }
    case 'horn': { const b = g.hornState === 'blow' ? 1 : 0, s = g.hornState === 'slap' ? 1 : 0, c = b || g.hornState === 'breathe' ? 2.6 : 0; /* Eye to eye, from low behind Dante; over the stone while he shelters. */ return { dist: 6.4 + b * 0.6 + s * 1.6, height: 0.5 + s * 1.2 + c, fov: 70 + b * 10 + s * 6, look: g.world(v(face.x, face.y + 1 + s * 5, face.z)) }; }
  }
  return null;
}

function ride(g: Nimrod, d: V3, face: V3, rig: Rig): Mark {
  const R = g.ride!, B = RIDES[R.id][R.step], u = clamp(R.t / B.dur, 0, 1), F = g.frame, l = F[R.hand], breast = v(d.x, d.y + 1.1, d.z), go = R.go ? u : 0, roll = (to: number) => { rig.roll += (to - rig.roll) * (1 - Math.exp(-DT * 3)); }; if (R.id !== 'pendent') roll(0);
  // The blow of the other hand is seen through to its end, for a breath after it has passed or missed.
  const swat = R.swat !== null || !!B.swat && !R.go && R.n === 0 && R.wait < 0.45, near = 1 - (R.swat ?? 0) / K.swat.t, other: Hand = R.hand === 'L' ? 'R' : 'L';
  if (R.id === 'flay') {
    const w = wristOf(l), e = elbowOf(F, R.hand), f = flat(e.x - w.x, e.z - w.z), s = side(R.hand); let n = { x: -f.z, z: f.x }; if (n.x * s < 0) n = { x: -n.x, z: -n.z };
    // Past his bowed back: the other hand comes the whole breadth of the king at the pair of them, and stops where he was.
    if (swat) { const q = lerp(7.4, 6.6, near), o = F[other].p; return mark(d, v(d.x + n.x * q + f.x * 4.2, d.y + lerp(2.6, 2, near), d.z + n.z * q + f.z * 4.2), mix(breast, o, lerp(0.22, 0.1, near)), lerp(48, 56, near), 0.4); }
    if (R.step === 4) { const o = flat(clamp(l.p.x, -14, 14), 31), k = S(u * 1.2); return mark(d, v(d.x + lerp(n.x * 7, o.x * 7.5, k), Math.max(1.5, d.y + 0.8), d.z + lerp(n.z * 7, o.z * 7.5, k)), mix(breast, v(face.x * 0.6, 13, face.z), 0.3 * k), 66, 0.45); }
    // One move round him. `q` is the angle: 0 at his back with the king ahead, a quarter turn is side on, with the drop under the arm.
    const [q, far, y, k, fov] = R.step === 0 ? [lerp(0.4, 0.9, u), 7, 3, 0.1, 60] : R.step === 1 ? [lerp(1.1, 1.3, go), lerp(6.6, 5.8, go), 3.4, 0.03, 50] : R.step === 2 ? [lerp(1.1, 1.5, go), lerp(6.2, 6.8, go), 3.4, 0.03, 50] : [lerp(1.5, 1.8, go), lerp(6.4, 9.2, S(go * 2 - 1)), lerp(3.4, 2.8, go), lerp(0.03, 0.2, S(go * 2 - 1)), lerp(50, 60, S(go * 2 - 1))];
    const c = Math.cos(q), z = Math.sin(q); return mark(d, v(d.x + (-f.x * c + n.x * z) * far, d.y + y, d.z + (-f.z * c + n.z * z) * far), mix(breast, face, k), fov, 0.42);
  }
  if (R.id === 'pierce') {
    const w = wristOf(l), sh = shoulderOf(F, 'L'), f = flat(sh.x - w.x, sh.z - w.z), n = { x: -f.z, z: f.x };
    if (R.step === 0) { const o = flat(R.from.x - l.p.x, R.from.z - l.p.z); return mark(d, v(d.x + o.x * 6 + o.z * 3.5, d.y + lerp(1.6, 2.4, u), d.z + o.z * 6 - o.x * 3.5), mix(breast, face, 0.12), 66, 0.45); }
    if (R.step === 1) return mark(d, v(d.x - f.x * lerp(5.4, 6, go) - n.x * 2.6, d.y + lerp(3, 2.2, go), d.z - f.z * lerp(5.4, 6, go) - n.z * 2.6), mix(breast, face, lerp(0.06, 0.18, go)), 64, 0.6);
    // Up the arm at his heels, and the head comes round to see what is on it.
    if (R.step === 2) { const k = S(u); return mark(d, v(d.x - f.x * lerp(5.6, 6.4, k) - n.x * lerp(2, 3.4, k), d.y + lerp(1.7, 2.4, k), d.z - f.z * lerp(5.6, 6.4, k) - n.z * lerp(2, 3.4, k)), mix(v(d.x + f.x * 3, d.y + 1.6, d.z + f.z * 3), face, lerp(0.1, 0.27, k)), lerp(66, 74, k), 0.42); }
    // It goes in, and the shoulder opens: round before him, so that the head is over him and the fire beside him.
    if (R.step === 3) return mark(d, v(d.x + 2.6, d.y + 2.9, d.z + lerp(8, 7, go)), mix(breast, face, 0.1), lerp(56, 50, go), 0.5);
    if (R.step === 4) return mark(d, v(d.x + 1, d.y + 3.4, d.z + lerp(8, 11, S(u))), mix(breast, face, lerp(0.1, 0.3, S(u))), lerp(50, 64, S(u)), 0.5);
    // Off with him, out over the court and wide, and Babel comes up out of the well round them both.
    const o = flat(d.x, Math.max(6, d.z)), k = R.step === 5 ? S(u * 1.3) : 1, up = R.step === 6 ? u : 0, q = lerp(8.5, 12.5, k) - 6 * S(up); return mark(d, v(d.x + o.x * q - o.z * 4 * k, Math.max(2.2, d.y + 2.6), d.z + o.z * q + o.x * 4 * k), mix(breast, v(0, 20, 0), lerp(0.24, 0.34, k) - 0.16 * up), lerp(66, 76, k), 0.55);
  }
  const by = about(g, d), swayed = v(face.x, face.y - 3, face.z);
  if (R.id === 'pendent') {
    // At his back, above him and out over the drop: the road going over under him, the giant beyond it, and between them all that comes loose.
    const a = Math.atan2(d.x, d.z), t = { x: Math.cos(a), z: -Math.sin(a) }, o = { x: Math.sin(a), z: Math.cos(a) };
    if (R.step < 2 || !R.go) { roll(-0.2 * S((g.topple - 0.5) / 2)); const k = S(R.age / 1.4), up = S((R.age - 0.9) / 0.6), out = S((R.age - 1.1) / 1), q = lerp(4, 4.8, k) - 2.6 * out; const w = lerp(1.6, 7.4, out); /* the wall comes over with them, so the lens goes out from under it */ return mark(d, v(d.x + t.x * q + o.x * w, d.y + lerp(5.6, 2.9, up), d.z + t.z * q + o.z * w), mix(v(d.x - t.x * 3, d.y + 0.8, d.z - t.z * 3), face, lerp(0.12, 0.2, k)), lerp(64, 72, k), 0.36); }
    // And off it with him, out behind his heels, till the breast fills the picture.
    roll(0); const n = flat(R.from.x - face.x, R.from.z - face.z), k = S(u); return mark(d, v(d.x + n.x * lerp(4.8, 6.4, k) + n.z * 3 * k, d.y + lerp(2.4, 0.2, k), d.z + n.z * lerp(4.8, 6.4, k) - n.x * 3 * k), mix(breast, face, lerp(0.24, 0.12, k)), lerp(72, 58, k), 0.36);
  }
  if (R.id === 'strap') {
    // From below and outside him, along the belt: his blade, the leather, the beard hanging over them and the mouth over that.
    if (swat) { const o = F[other].p, k = S((near - 0.45) / 0.5); /* From the far side of him, so that the hand is seen hanging in the air, and then coming the breadth of the king at them both. */ return mark(d, by(d, lerp(-1.6, 0.6, k), lerp(2.6, 1.6, k), lerp(9.4, 8.2, k)), mix(breast, o, lerp(0.36, 0.08, k)), lerp(62, 56, k), 0.32); }
    const last = R.step === 3 ? 1 : 0, k = S(go); return mark(d, by(d, lerp(3.2, 2.6, R.step / 3), lerp(0.7, -0.7, last), lerp(5, 4.5, k) + last * 0.7), mix(breast, swayed, lerp(0.05, 0.16, last)), last ? lerp(50, 56, k) : lerp(50, 45, k), 0.55);
  }
  const mouth = on(g, N.mouth);
  // Out before the face, where the whole of the swing is seen, under the beard and up to the jaw.
  if (R.step === 0) return mark(d, by(d, lerp(2.7, 4.8, S(u)), lerp(-0.6, 0.8, S(u)), lerp(5.4, 4.6, S(u))), mix(breast, mouth, lerp(0.12, 0.3, S(u))), lerp(58, 54, S(u)), 0.42);
  // His mouth, the horn going into it, and the man beside it with his soles on the jaw: from the side the horn does not come by. Nearer with each heave.
  if (R.step === 1) return mark(d, by(d, lerp(4.9, 4.2, R.pull), lerp(0.9, 0.4, R.pull), lerp(4.3, 3.9, R.pull)), mix(breast, mouth, 0.26), lerp(56, 50, R.pull), 0.45);
  if (R.step === 2) return mark(d, by(d, lerp(4.2, 3.6, S(u)), lerp(0, -1, S(u)), lerp(4.2, 5.3, S(u))), mix(breast, mouth, 0.28), lerp(52, 58, S(u)), 0.42);
  // Struck off him towards the lens, which gives ground before him, low, with the end of a king behind.
  if (R.step === 3) { const k = S((R.t - K.gone) / 0.9), e = by(d, 4.4, -0.8, 6.8); return mark(d, mix(e, v(d.x + 2.8, Math.max(2, d.y + 0.7), d.z + 7.4), k), mix(breast, mix(mouth, v(0, 16, 4), k), lerp(0.55, 0.22, k)), lerp(56, 72, k), 0.42); }
  if (R.step === 4) { const k = S((R.t - 1) / 1); return mark(d, v(d.x + lerp(3.2, 2.6, k), Math.max(1.1, d.y + lerp(1.2, 1, k)), d.z + lerp(7.2, 5.4, k)), mix(breast, v(0, 13, 4), lerp(0.18, 0.13, k)), lerp(70, 62, k), 0.45); }
  const k = S(u); return mark(d, v(d.x + lerp(2.6, 1.2, k), d.y + lerp(1, 1.4, k), d.z + lerp(5.4, 4.4, k)), mix(breast, v(0, 11, 4), 0.12), lerp(62, 58, k), 0.5);
}

