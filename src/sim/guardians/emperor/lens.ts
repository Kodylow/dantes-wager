import type { Solid, V3 } from '../../types.ts';
import { angDiff, clamp, DT, hdist, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import type { Emperor } from '../emperor.ts';
import { K, RIDES } from '../emperor.ts';
import { E, FLOES, ROAD } from './plan.ts';
import { add, back, dot, R as RISE, type Ball, G as GROUND, turned as spun } from './sphere.ts';

/** The camera of this fight is one operator with one heavy camera. Every tick the beat gives him a mark to go to, and he goes there by springs: he never cuts from one mark to the next, he swings, falls in and pulls out round Dante.
 *  On the lake and on the raised arm the play camera has the picture; it is taken over from where that stands, and led back to there before it is given up. */
const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)), off = (a: V3, x: number, y: number, z: number) => v(a.x + x, a.y + y, a.z + z), rad = (d: number) => d * Math.PI / 180;
const elbow = ROAD.reduce((a, s) => s.p.y < a.p.y ? s : a).i, /** Height of the middle of Dante, about which everything turns. */ HUB = 1.1;
/** How far round he has gone about the hair, 0 to 1. His strength brings him a third of the way; the rest is the weight of what turns, and slow. */
export const turned = (g: Emperor) => { const R = g.ride; return R?.id !== 'turn' || !R.step ? 0 : R.step === 1 ? R.go ? 0.32 + 0.68 * S((R.t - 0.1) / (RIDES.turn[1].dur - 0.5)) : 0.32 * R.n / (RIDES.turn[1].n ?? 8) : 1; };

/** A mark: where the lens should be, as an angle about Dante (`az`: 0 stands before Lucifer looking at him, 90 on his left hand; `el`: above), metres from him, what it looks at (from his middle), and how long it takes to get there. */
interface Mark { az: number; el: number; far: number; look: V3; fov: number; roll?: number; /** Seconds of lag: the weight of the swing, and of the look. */ time: number; turn?: number; /** Which way round, when it is more than half: 1 through growing angles. */ way?: 1 | -1 }
interface Spring { x: number; v: number }
/** Where the operator is. */
interface Rig { live: boolean; /** The way he looked in the last tick, on the ball, and of which take. */ faced: { d: V3; take: number } | null; at: V3; take: number; /** Metres he was moved in the last tick, when that was more than anyone can go. */ moved: number; az: Spring; el: Spring; far: Spring; lx: Spring; ly: Spring; lz: Spring; ax: Spring; ay: Spring; az2: Spring; fov: Spring; roll: Spring; /** Seconds since the last ride let go of him. */ rest: number; /** Seconds it still keeps the picture on the court. */ hold: number; /** Where Dante was a tick ago, and how far the wings were open; seconds left of their opening. */ was: V3; spread: number; wings: number; /** The look aside at one of the fallen as it gets up: how far round from the face it has turned, degrees; which one, to which side, how long yet; seconds until there may be another. */ turn: number; see: string; side: 1 | -1; left: number; calm: number; seen: Set<string>; /** Whether it has to know early where the hand will fall, and the side by which it got out from under it. */ early: boolean; out: number | null; /** How far it has stepped aside from one of the fallen that comes up at his back, degrees. */ shy: number; high: number; /** Which of the ways round what stands in its way it has taken. */ way: number; /** How far it has given way. */ give: Spring; /** On the little sphere: how far it stands aside so that the hand does not hide him, degrees. */ veer: { az: number; el: number }; /** And how far something has pushed it. */ push: V3 }
const SLAB = GROUND.slab;
const spring = (x = 0): Spring => ({ x, v: 0 }), go = (s: Spring, goal: number, time: number) => { const w = 2 / Math.max(0.02, time), e = Math.exp(-w * DT), d = s.x - goal, k = (s.v + w * d) * DT; s.v = (s.v - w * k) * e; s.x = goal + (d + k) * e; return s.x; };
const rigs = new WeakMap<Emperor, Rig>(), fresh = (): Rig => ({ live: false, faced: null, at: v(), take: 0, moved: 0, az: spring(), el: spring(), far: spring(), lx: spring(), ly: spring(), lz: spring(), ax: spring(), ay: spring(), az2: spring(), fov: spring(60), roll: spring(), rest: 9, hold: 0, was: v(), spread: 0, wings: 0, turn: 0, see: '', side: 1, left: 0, calm: 0, seen: new Set(), early: false, out: null, shy: 0, high: 0, way: 0, give: spring(), veer: { az: 0, el: 0 }, push: v() });
/** From a place and what is looked at to a mark. */
const about = (d: V3, eye: V3, look: V3, fov: number, time: number): Mark => { const x = eye.x - d.x, y = eye.y - d.y - HUB, z = eye.z - d.z, h = Math.hypot(x, z); return { az: Math.atan2(x, z) * 180 / Math.PI, el: Math.atan2(y, h) * 180 / Math.PI, far: Math.hypot(h, y), look: v(look.x - d.x, look.y - d.y - HUB, look.z - d.z), fov, time }; };
/** Where the play camera stands when it has settled on what a hint asks. */
const play = (d: V3, h: { look: V3; dist: number; height?: number; fov?: number }, time: number): Mark => {
  const x = h.look.x - d.x, z = h.look.z - d.z, l = Math.hypot(x, z) || 1, up = clamp(Math.atan2(h.look.y - d.y - 1.5, l + h.dist) * 0.7, -0.5, 0.45), c = Math.cos(up), s = Math.sin(up), n = v(x / l * c, s, z / l * c), p = v(d.x - z / l * 0.46, d.y + 1.45 + (h.height ?? 0), d.z + x / l * 0.46), eye = v(p.x - n.x * h.dist, Math.max(d.y + 0.35, p.y - n.y * h.dist), p.z - n.z * h.dist);
  return about(d, eye, v(eye.x + n.x * h.dist, eye.y + n.y * h.dist, eye.z + n.z * h.dist), h.fov ?? 62, time);
};
/** How far behind it may trail, bent so that it never comes to a stop against its limit. */
const slack = (x: number, most: number) => x * most / (most + Math.abs(x));

/** How the hand lies, in the ball's frame. */ interface Held { p: V3; back: V3; fore: V3; curl: number }
/** Metres from a place to a limb that runs from `a` to `b` and is so thick at either end. */
const limb = (e: V3, a: V3, b: V3, ra: number, rb: number) => { const d = add(b, a, -1), u = clamp(dot(add(e, a, -1), d) / (dot(d, d) || 1), 0, 1), q = add(e, add(a, d, u), -1); return Math.hypot(q.x, q.y, q.z) - lerp(ra, rb, u); };
/** His arm as it is drawn: from the wrist to the elbow, which hangs under, and on to where it goes behind the horizon. In the ball's frame. */
interface Bones { w: V3; e: V3; s: V3 }
function bones(B: Ball, H: Held): Bones {
  const s = B.side, w = add(H.p, H.fore, -11), S = back(B.q, v(s.x * 72 + s.z * 34, 4, s.z * 72 - s.x * 34)), d = add(w, S, -1), L = Math.sqrt(dot(d, d)) || 1, l = Math.max(58, L * 0.54), pole = back(B.q, v(0.8, -0.9, 0.25)), p = add(pole, d, -dot(pole, d) / (L * L)), n = Math.sqrt(dot(p, p)) || 1;
  return { w, s: S, e: add(add(S, d, 0.5), p, Math.sqrt(Math.max(0, l * l - L * L / 4)) / n) };
}
/** Metres from a place to his hand, and to the arm behind it when that is asked for. */
function grip(H: Held, e: V3, arm: Bones | null = null): number {
  const q = add(e, H.p, -1), y = dot(q, H.back), z = dot(q, H.fore), x = Math.sqrt(Math.max(0, dot(q, q) - y * y - z * z)), a = Math.abs(x) - 7.4, b = /* shut, it is as high as it is broad */ H.curl > 0.6 ? Math.abs(y - 0.6) - 4.8 : Math.abs(y + 1) - 3.2, c = Math.max(z - (H.curl > 0.6 ? 10 : 16), -12 - z), m = Math.max(a, b, c), d = m > 0 ? Math.hypot(Math.max(0, a), Math.max(0, b), Math.max(0, c)) : m;
  return arm ? Math.min(d, limb(e, arm.w, arm.e, 4.5, 9.5), limb(e, arm.e, arm.s, 9.5, 14)) : d;
}
/** Metres of air on the little sphere between the lens and the hand or the nearest slab that is on its way, or what lies there; under 0 inside of it. */
export function room(B: Ball, eye: V3): number {
  const e = back(B.q, add(eye, B.c, -1)); let m = grip(B.hand, e, bones(B, B.hand)); for (const l of B.bulk()) m = Math.min(m, limb(e, l.a, l.b, l.r, l.r)); for (const s of B.slabs) if (s.t < s.due) { const p = add({ x: s.n.x * B.r, y: s.n.y * B.r, z: s.n.z * B.r }, s.from, (s.due - s.t) * SLAB.v), d = add(e, p, -1); m = Math.min(m, Math.hypot(d.x, d.y, d.z) - SLAB.r * s.size); } return m;
}
/** Metres his hand keeps clear of the line from the lens to Dante's breast, now or where it is about to lie; under 0 when it stands before him. */
export function sight(B: Ball, eye: V3, d: V3, H: Held = B.hand): number {
  const a = back(B.q, add(eye, B.c, -1)), b = back(B.q, add(v(d.x, d.y + 1, d.z), B.c, -1)), arm = bones(B, H); let m = 99; for (let i = 0; i <= 10; i++) { const u = i / 10 * 0.93, at = add(a, add(b, a, -1), u); let l = grip(H, at, arm); for (const q of B.bulk()) l = Math.min(l, limb(at, q.a, q.b, q.r, q.r) + 0.6); m = Math.min(m, l + /* near him it may be close, or no blow could be seen fall */ 2.2 * u * u); } return m;
}
/** The nearest way of standing from which Dante is not hidden by the hand: so many degrees aside, and so high. */
function roundHand(B: Ball, d: V3, m: Mark, was: { az: number; el: number }): { az: number; el: number } {
  const k = B.act, H = B.hand, fist: Held | null = k?.kind === 'slam' && k.locked ? { p: add(add({ x: k.n.x * B.r, y: k.n.y * B.r, z: k.n.z * B.r }, k.n, 2.4), k.f, -2.2), back: k.n, fore: k.f, curl: 0.9 } : null; let best = 1e9, out = was;
  // He will not be under it when it lands: it is looked at as from where he will have run to, just outside it.
  if (fist && !k!.hit) { const h = back(B.q, add(v(d.x, d.y, d.z), B.c, -1)), o = add(h, fist.p, -1), l = add(o, fist.back, -dot(o, fist.back)), n = Math.hypot(l.x, l.y, l.z), t = back(B.q, B.going), w = add(t, fist.back, -dot(t, fist.back)), m = Math.hypot(w.x, w.y, w.z), q = m > 1 ? add({ x: 0, y: 0, z: 0 }, w, 1 / m) : add({ x: 0, y: 0, z: 0 }, l, 1 / (n || 1)); if (n < 10) fist.p = add(fist.p, q, -(10 - Math.max(0, dot(l, q)))); }
  for (const da of [0, -25, 25, -50, 50, -80, 80, -115, 115]) for (const up of [0, 16, 32, 46]) {
    const az = rad(m.az + da), el = rad(Math.min(72, m.el + up)), eye = v(d.x + Math.sin(az) * Math.cos(el) * m.far, d.y + HUB + Math.sin(el) * m.far, d.z + Math.cos(az) * Math.cos(el) * m.far), free = fist ? Math.min(sight(B, eye, d, fist), k!.hit ? 9 : sight(B, eye, d, H) + 2) : sight(B, eye, d, H), e = back(B.q, add(eye, B.c, -1)), air = Math.min(grip(H, e), fist ? grip(fist, e) : 9), cost = Math.max(0, 2.6 - free) * 3 + Math.max(0, 4 - air) * 1.5 + Math.abs(da) * 0.012 + up * 0.012 + Math.abs(da - was.az) * 0.014 + Math.abs(up - was.el) * 0.01; if (cost < best) { best = cost; out = { az: da, el: up }; }
  } return out;
}
/** One tick of the operator's work. */
function carry(g: Emperor, r: Rig, d: V3, m: Mark, from: Mark | null): CameraHint {
  const put = (q: Mark) => { r.az = spring(q.az); r.el = spring(q.el); r.far = spring(q.far); r.lx = spring(q.look.x); r.ly = spring(q.look.y); r.lz = spring(q.look.z); r.fov = spring(q.fov); r.roll = spring(q.roll ?? 0); r.ax = spring(d.x); r.ay = spring(d.y); r.az2 = spring(d.z); };
  // When the mountain heaves under him, or something shoves him a pace aside in one tick, all that is in the picture goes with him, and the lens too: another take by number, for whoever plays it, and none that can be seen.
  // Only where the rules themselves set him down somewhere else is it another take to the eye. He is drawn a tick later than he is moved: so both are told again in the tick after, and only then does the picture change.
  const jump = r.live ? Math.hypot(d.x - r.at.x, d.y - r.at.y, d.z - r.at.z) : 0, was = r.moved; r.moved = jump > 2 ? jump : 0;
  if (!r.live) put(from ?? m); else if (jump > 2) { r.take++; r.ax.x += d.x - r.at.x; r.ay.x += d.y - r.at.y; r.az2.x += d.z - r.at.z; }
  else if (was) { r.take++; if (was > (g.phase === 'eyes' && !g.ride ? 12 : 5)) put(m); }
  r.live = true; r.at = { ...d }; let to = r.az.x + angDiff(rad(m.az), rad(r.az.x)) * 180 / Math.PI; if (m.way && (to - r.az.x) * m.way < -60) to += 360 * m.way;
  const T = m.time, L = m.turn ?? T * 0.8, az = rad(go(r.az, to, T)), el = rad(clamp(go(r.el, m.el, T), -80, 85)), far = Math.max(1.6, go(r.far, m.far, T)), look = v(go(r.lx, m.look.x, L), go(r.ly, m.look.y, L), go(r.lz, m.look.z, L));
  // The body of the camera has weight of its own: he who is flung gets away from it a little, and it comes after.
  const ex = go(r.ax, d.x, 0.3) - d.x, ey = go(r.ay, d.y, 0.3) - d.y, ez = go(r.az2, d.z, 0.3) - d.z, e = Math.hypot(ex, ey, ez), k = e > 1e-6 ? slack(e, 0.3 * far) / e : 0, w = e > 1e-6 ? slack(e, 0.07 * far) / e : 0;
  const c = v(d.x, d.y + HUB, d.z), eye = v(c.x + Math.sin(az) * Math.cos(el) * far + ex * k, c.y + Math.sin(el) * far + ey * k, c.z + Math.cos(az) * Math.cos(el) * far + ez * k), at = v(c.x + look.x + ex * w, c.y + look.y + ey * w, c.z + look.z + ez * w);
  if (g.phase === 'eyes') eye.y = Math.max(eye.y, 0.7);
  // His fist and what falls are as solid to the lens as to Dante: it gives way to them, backwards and up.
  const give = go(r.give, g.phase === 'sphere' ? Math.max(0, 3.4 - room(g.ball, eye)) : 0, 0.1); if (give > 1e-3) { const o = off(eye, -c.x, -c.y, -c.z), l = Math.hypot(o.x, o.y, o.z) || 1; eye.x += o.x / l * give * 0.8; eye.y += (o.y / l * 0.8 + 0.7) * give; eye.z += o.z / l * give * 0.8; }
  // And what is quicker than his giving way pushes him: by the shortest way out of it, and no further than its skin.
  const o = r.push; o.x *= 0.9; o.y *= 0.9; o.z *= 0.9; const e0 = { ...eye }; eye.x += o.x; eye.y += o.y; eye.z += o.z; // it begins from where it was pushed last, so that it stays on one side of a thing
  if (g.phase === 'sphere') for (let i = 0; i < 5; i++) { const f = room(g.ball, eye); if (f > 1) break; const e = 0.05, x = room(g.ball, off(eye, e, 0, 0)) - f, y = room(g.ball, off(eye, 0, e, 0)) - f, z = room(g.ball, off(eye, 0, 0, e)) - f, l = Math.hypot(x, y, z); if (l < 1e-6) break; const k = (1 - f) / l; eye.x += x * k; eye.y += y * k; eye.z += z * k; } { // In more than one tick, when there is still air to do it in.
    const h = off(eye, -e0.x - o.x, -e0.y - o.y, -e0.z - o.z), l = Math.hypot(h.x, h.y, h.z); if (l > 0.45) { const q = off(e0, o.x + h.x / l * 0.45, o.y + h.y / l * 0.45, o.z + h.z / l * 0.45); if (room(g.ball, q) > 0.5) { eye.x = q.x; eye.y = q.y; eye.z = q.z; } else if (l > 1.1) { /* A fist that falls is quicker than any operator: it brushes past him. */ for (let m = 1.1; m < l; m += 0.15) { const q = off(e0, o.x + h.x / l * m, o.y + h.y / l * m, o.z + h.z / l * m); if (room(g.ball, q) > 0.12) { eye.x = q.x; eye.y = q.y; eye.z = q.z; break; } } } } }
  o.x = eye.x - e0.x; o.y = eye.y - e0.y; o.z = eye.z - e0.z;
  // Pushed close to Dante he would have to spin round to keep him; he turns as fast as a man can and has him again a moment after.
  if (g.phase === 'sphere') { const w = off(at, -eye.x, -eye.y, -eye.z), l = Math.hypot(w.x, w.y, w.z) || 1, u = v(w.x / l, w.y / l, w.z / l), f = r.faced; if (f && f.take === r.take) { const c0 = clamp(f.d.x * u.x + f.d.y * u.y + f.d.z * u.z, -1, 1), a = Math.acos(c0), most = 5.5 * Math.PI / 180; if (a > most) { const s0 = Math.sin(a - most) / Math.sin(a), s1 = Math.sin(most) / Math.sin(a); u.x = f.d.x * s0 + u.x * s1; u.y = f.d.y * s0 + u.y * s1; u.z = f.d.z * s0 + u.z * s1; at.x = eye.x + u.x * l; at.y = eye.y + u.y * l; at.z = eye.z + u.z * l; } } r.faced = { d: u, take: r.take }; } else r.faced = null;
  return { shot: { eye: g.world(eye), at: g.world(at), fov: go(r.fov, m.fov, 0.35), cut: r.take + 1, rider: !!g.ride && !(g.ride.id === 'turn' && g.ride.step === 2) || g.phase === 'descent', roll: go(r.roll, m.roll ?? 0, 0.25) } };
}

/** The mark of the beat: on his body every one of them, in play only where the play camera has no room. */
function mark(g: Emperor, d: V3): Mark | null {
  const R = g.ride, a = g.act, t = g.pt, face = v(0, E.heads.y + g.heave, 14);
  /** What is looked at: `k` of the way from Dante to his face, and so much higher. */
  const to = (k: number, y = 0): V3 => v((face.x - d.x) * k, (face.y - d.y - HUB) * k + y, (face.z - d.z) * k), M = (az: number, el: number, far: number, look: V3, fov: number, time: number, o: Partial<Mark> = {}): Mark => ({ az, el, far, look, fov, time, ...o });
  if (R) {
    const s = R.step, u = R.go ? R.t : 0, w = Math.max(0, R.wait), n = R.n;
    if (R.id === 'bone') {
      // On to the hand: him, and over him the one whose hand it is.
      if (s === 0) return M(28, 3, 6, to(0.03, 0.1), 60, 0.4);
      // Down to the hilt with the blade.
      if (s === 1) return R.go && u > 0.08 ? M(34, 13, 3.3, to(0.012, -0.45), 52, 0.3) : M(32, 5, 4.4, to(0.04, 0.1), 58, 0.4);
      // Three tears, and each hauls the lens a third of the way round him; then back, as the hand opens under both of them.
      if (s === 2) return R.go ? M(-30, 15 - 5 * S(u), lerp(3.4, 5.8, S(u / 0.7)), to(0.03, -0.2), 58, 0.42) : M(34 - 21 * n, 9, 3.5 - 0.15 * n, to(0.022, -0.25), 54, 0.4);
      if (s === 3) return R.go ? M(-58, 20, lerp(3.4, 6, S(u / 0.8)), to(0.01 * S(u), lerp(-0.4, -0.1, S(u))), 58, 0.45) : M(-34 - 5 * n, 14 + 2 * n, 4.2 - 0.22 * n, to(0.004, -0.4), 54, 0.4);
      // He holds the hand up before his face to see what is on it. The lens sinks to Dante's boots, and what was behind them comes up over him.
      if (s === 4) return M(lerp(-52, -14, S(u / 1.4)), lerp(30, 16, S(u / 1.3)), lerp(6.4, 5, S(u / 1.4)), to(0.02, 0.9), 64, 0.42);
      if (s === 5) return R.go ? M(18, 15, lerp(3.2, 4.8, S((u - 0.5) / 0.8)), to(0.012, lerp(-0.2, 0.6, S((u - 0.5) / 0.8))), 60, 0.35) : M(-6, 14, 4.3, to(0.02, 0.9), 64, 0.42);
      // It heals. First the ice that comes up round the blade; then out, until it is only a hand, and he is looking.
      if (s === 6) { const out = S((u - 0.75) / 0.8); return M(lerp(26, 6, out), lerp(17, 12, out), lerp(3, 9, out), to(lerp(0.01, 0.06, out), lerp(-0.6, 0.6, out)), lerp(52, 60, out), lerp(0.35, 0.5, out)); }
      // Down after him on to the ice, on the side the fingers are not.
      return M(16, 12, 7, to(0, -0.2), 64, 0.3, { turn: 0.24 });
    }
    if (R.id === 'lift') {
      if (s === 0) return M(-22, 16, 7, to(0.035), 60, 0.4);
      // One breath: from his feet on the palm, out until he is a red mark on a mountain, and in again over the heel of the hand, high enough to be let by. Then close behind him while it all goes up.
      if (s === 1) { const out = S((u - 0.1) / 0.55) * (1 - S((u - 0.75) / 0.6)), low = S((u - 0.7) / 0.4) * (1 - S((u - 1.7) / 0.3)), x = clamp(u / RIDES.lift[1].dur, 0, 1), /** So fast does it go up that he is drawn a pace below where he is: the look goes down after him. */ lag = 7 * x * (1 - x); return M(-16, lerp(lerp(16, 34, low), 12, out), lerp(lerp(5.3, 4.7, low), 48, out ** 1.6), mix(v(0, -0.35 - lag, 0), to(0.42), out ** 2), lerp(60, 52, out), 0.26, { turn: 0.18 }); }
      // Low behind him, the fingers over him and the eyes over those. Every pull brings it a little nearer; when they give, it is thrown back.
      if (s === 2) return R.go ? M(lerp(-26, 34, S((u - 0.1) / 1.2)), 16, lerp(5.2, 7, S(u / 0.5)), to(0.12), 60, 0.4) : M(-24 - n, 9, 6 - 0.2 * n, to(0.2, 0.2), 58, 0.45);
      if (!R.go) return M(44, 20, 6.8, to(0.1), 60, 0.4);
      return M(lerp(48, 150, S(u / 1.15)), lerp(24, 34, S(u / 1.1)), 6.8, to(0, -0.3 * u), 64, 0.32);
    }
    if (R.id === 'jaws') {
      if (s === 0) return M(-46, lerp(-6, -12, S(u / 0.6)) + 16 * S((u - 1.2) / 0.3), lerp(6, 4.3, S((u - 0.4) / 0.4)), mix(v(), v(-11 - d.x, 80 - d.y, 9 - d.z), 0.12), 58, 0.4);
      // Cassius. From outside and under the lip; a little nearer with every breath he waits.
      if (s === 1) return M(-46 + 18 * S(u / 1.2), 5, 5 - 0.4 * S(w / 1.2), to(0, 0.1), 52, 0.4);
      // Round to the row of teeth, from the side, where the sword stands between two of them.
      if (s === 2) return M(-8 + n, 9 + n, 4.6 - 0.15 * n, to(0, 0.15), 50, 0.45);
      if (s === 3) return M(-10, 12, 5, to(0), 54, 0.4);
      if (s === 4 && !R.go) return M(-34, 12, 5.8, to(0), 56, 0.4);
      // Outside of him along the hair, and in behind him over the wing.
      if (s === 4) return M(lerp(-80, -128, S((u - 0.5) / 0.9)), 16, lerp(5.8, 4.8, S(u)), to(0, 0.1), 60, 0.32, { way: -1 });
      if (s === 5) return M(R.go ? lerp(-148, -172, S(u / 1.2)) : -142, 20, R.go ? lerp(4.7, 6, S(u / 1.2)) : 4.7, to(0.06, 0.4), 62, 0.45);
      if (s === 6) return R.go ? M(lerp(-186, -298, S(u / 1.1)), 20, 6.2, to(0), 62, 0.32, { way: -1 }) : M(-178, 20, 5.6, to(0.05, 0.2), 60, 0.4, { way: -1 });
      // Brutus.
      if (s < 9) return M(62, s === 7 ? 7 : 12, 5.4, to(0, 0.1), 52, 0.4);
      if (s === 9) return M(R.go ? lerp(56, 40, S((u - 0.4) / 0.7)) : 60 - 2 * n, 17, 5 - 0.2 * n, to(0), 54, 0.4);
      // Judas.
      if (s === 10) return M(48, 11, 4.9, to(0, 0.1), 54, 0.45);
      if (s === 11) return R.go ? M(lerp(38, 58, S((u - 0.8) / 0.4)), lerp(0, 6, S((u - 0.8) / 0.4)), 4.6, to(0, 0.3), 54, 0.35) : M(50, 9, 4.6, to(0, 0.2), 52, 0.45);
      if (s === 12) return M(62, 5, 4.6, to(0, 0.2), 54, 0.4);
      // The eye: slowly round him until it fills what is left of the picture.
      if (s === 13) return M(lerp(56, 40, S(u / 2.6)), lerp(6, -2, S(u / 2.4)), lerp(5, 6.4, S(u / 2.4)), v(0.4, 0.5, 0), 56, 0.6);
      return M(lerp(30, 2, S(u / 1)), lerp(4, 12, S(u)), 6.6, to(0, 0.2), 62, 0.36);
    }
    // The centre gives way. All of it comes from every side; he goes over once with the world, and is upright when there is ground again. Out until the whole ball is in the picture under him, and in again to his shoulder.
    if (R.id === 'turn' && s === 2) { const out = S(u / 1.2) * (1 - S((u - 1.75) / 1.1)); return M(lerp(50, -58, S((u - 0.1) / 3.1)), lerp(14, 26, out), lerp(4.6, 23, out), v(0, lerp(-0.6, -9, out), 0), lerp(58, 74, out), 0.45, { roll: lerp(Math.PI, 2 * Math.PI, S(u / 2.6)) }); }
    if (s === 3) {
      // He is out, under the stars. First only him, as he turns round to it. Then up and back, until what he sees is over him: "and I beheld him upward hold his legs" (34.90). There it stands still; and then away from that, up, to the four stars.
      const up = S((u - 0.8) / 1.1), see = S((u - 1.6) / 1.2), sky = S((u - (RIDES.turn[3]?.dur ?? 5) + 1.05) / 1.5);
      return M(lerp(168, 22, S((u - 0.3) / 2.2)), lerp(7, 4, up), lerp(3.4, 6.9, up), mix(mix(v(0, 0.2, 0), v(-7.8, 8.4, -6.4), see), v(6, 14, -9.6), sky), lerp(50, 80, up), 0.45, { roll: 2 * Math.PI, way: -1 });
    }
    // Where the thigh turns on the haunch (34.76-81): from his hands in the hair back until the hip and the ground and the sky are all in it, and then all of it goes over, once, about him. He comes out of it upright, and what was under him is overhead.
    const k = turned(g), wide = Math.sin(Math.PI * k) ** 0.7, out = s === 2 ? S(u / 2.4) : 0;
    return M(lerp(58, 50, wide), lerp(lerp(-4, -13, wide), 14, out), lerp(lerp(3.7, 7.6, wide), 4.2, out), v(0, lerp(lerp(-0.2, -0.6, k), -1.55, out), 0), lerp(lerp(56, 70, wide), 56, out), 0.4, { roll: Math.PI * k });
  }
  if (g.phase === 'sphere') {
    // Always on the far side of Dante from the hand, so that both are in it, with the edge of the world between them. His own up is the picture's, whichever way the stars go.
    const B = g.ball, k = B.act, side = B.side, az = B.az * 180 / Math.PI + 180, roll = 2 * Math.PI, ahead = (n: number, y: number) => v(side.x * n, y, side.z * n);
    const plain = (): Mark => { if (k?.kind === 'slam') {
      // It hangs over him: down to the ice and up at it. Once it is seen where it falls, back out from under it.
      const n = spun(B.q, k.n), l = dot(add(n, v(0, 1, 0), -1), side) * B.r, near = S((4.5 - l) / 9) * (k.locked ? 1 : 0.7); return M(az, lerp(k.locked ? 17 : 9, 30, near), lerp(8.8, 12.5, near), ahead(lerp(3.6, 2.4, near), k.hit ? 0.8 : lerp(3.4, 1.6, near)), lerp(66, 66, near), k.hit ? 0.5 : 0.36, { roll });
    }
    if (k?.kind === 'rake') return M(az, 23, 8, ahead(4, 0.7), 64, 0.42, { roll }); if (k?.kind === 'sweep') return M(az - k.side * 14, 26, 9.2, ahead(3, 0.9), 64, 0.42, { roll });
    return M(az, 15, 6.8, ahead(3.6, 1.7), 62, 0.55, { roll });
    }, m = plain(), r = rigs.get(g);
    // First all of it, from outside and to one side: the little world, him on the top of it, and who comes round it. Nothing falls until the lens is back at his shoulder.
    const whole = 1 - S((B.t - 0.75) / 1.25); if (whole > 0) { m.az = lerp(m.az, az - 62, whole); m.el = lerp(m.el, 17, whole); m.far = lerp(m.far, 36, whole); m.look = mix(m.look, ahead(9, -4), whole); m.fov = lerp(m.fov, 64, whole); m.time = lerp(m.time, 0.42, whole); return m; }
    if (r) { r.veer = roundHand(B, d, m, r.veer); m.az += r.veer.az; m.el = Math.min(72, m.el + r.veer.el); } return m;
  }
  if (g.phase === 'rise' && g.shaft) {
    // First down past him at the hand and what is left of the ball; then round below him, and there is the one round hole; and out through that beside him.
    const H = g.shaft, f = H.face, az = Math.atan2(-f.x, -f.z) * 180 / Math.PI, down = S((H.t - 0.1) / 0.8), under = H.under, out = S((H.t - RISE.over + 1) / 1.2), grab = H.grab >= 0 ? S(H.grab / 0.6) * (1 - S((H.grab - 1.3) / 0.5)) : 0;
    return M(out > 0 ? lerp(az, az + angDiff(rad(168), rad(az)) * 180 / Math.PI, out) : az, lerp(lerp(lerp(18, lerp(44, 56, grab), down), -52, under), 7, out), lerp(lerp(lerp(7, lerp(8, 9.4, grab), down), 7.2, under), 3.6, out), v(0, lerp(lerp(lerp(0, lerp(-2, -4.4, grab), down), 3, under), 0.2, out), 0), lerp(lerp(70, 74, under), 50, out), 0.42, { roll: 2 * Math.PI });
  }
  if (g.phase === 'gales') {
    const over = shelter(g, d); // While the slab before him goes up it would push the boom in on to his neck: for that moment the lens stands by itself, as far off as it was.
    if (g.beat === 'opening' && FLOES.some(f => { const w = d.z - f.p.z - 6; return g.floes.get(f.id)!.up > 0.01 && w > -3 && w < 3.5 && Math.abs(f.p.x - d.x) < 8.5; })) return about(d, off(d, 0.4, lerp(1.9, 5.6, over), 8.6), v(d.x * 0.7, 1.5 + (d.z - 180) * 0.035, 180), 62, 0.35);
    return null;
  }
  // In the tick in which he lets go he is still standing up there.
  if (g.phase === 'wound' || g.phase === 'descent' && Math.abs(d.y - g.drop.y) > 5) {
    // Beside him, close: the scar, the blade, the hand on it and the ice that comes up that arm, all in one picture. Only as he lets go does it draw back, until there is a man on a mountain, waiting.
    const c = E.brow.c, l = hdist(d, c), let_ = S((g.peace - 1.2) / 2.2), hand = a ? 1 : 0; if (l > 6.4) return null;
    return M(lerp(-66, -20, let_), lerp(lerp(12, 17, hand), 13, let_), lerp(lerp(3.1, 4.8, hand), 7.6, let_), mix(v((c.x - d.x) * 0.3, lerp(0, 0.7, hand), (c.z - d.z) * 0.3), v(0, 0.8, -1), let_), lerp(lerp(52, 62, hand), 60, let_), 0.5);
  }
  if (g.phase === 'descent') {
    // It looks down first, at what is under him; then it falls with him, close, the wider the faster, and keeps to the side of him that is open: away from the hair he slides along. Never so far round that left and right would change their meaning.
    const D = g.drop, first = 1 - S((t - 1.4) / 1.4), fast = clamp(-D.vy / 22, 0, 1), n = D.snatch, up = n >= 0 && n < 9 ? S(n / 0.35) * (1 - S((n - 1.7) / 0.35)) : 0;
    // How far down he is. The lens goes round him as he goes, and once, under the hand and the shelves, it sinks below him and looks up: there is the lid, and it is coming.
    const q = clamp((E.flank.top - D.y) / (E.flank.top - E.hip), 0, 1), lid = S((q - 0.45) / 0.08) * (1 - S((q - 0.64) / 0.06)) * (1 - up), round = lerp(54, 116, 0.5 - 0.5 * Math.cos(q * 4.1));
    // His hand comes down past the lens and shuts: it is let by, on the side its fingers leave open.
    return M(lerp(clamp(round + (d.z - 6) * 9, 46, 122), 144, up), lerp(lerp(lerp(10, 26, first), -34, lid), -12, up), lerp(4.4, 5.2, up), mix(mix(v(0, -0.1 - 0.1 * first, 0), v(0, 0.7, 0), lid), v(0, 0.9, 0), up), lerp(60, 72, Math.max(fast, up * 0.5, lid)), 0.42);
  }
  return null;
}
/** What on the court would stand between the lens and Dante; and his hand, from the moment it is seen where it will come down. */
const walls = (g: Emperor, early: boolean): Solid[] => {
  const W = g.solids.filter(s => s.c.y + s.h.y - g.spec.p.y > 0.6), a = g.act, H = g.hand;
  const sure = a && a.t > K.slam.aim - 0.35, to = sure ? a.at : H.p;
  if (a?.kind === 'slam' && !a.stuck && (sure || early && !a.hit && a.t > 0.2)) W.push({ id: 'lens', c: g.world(v(to.x + Math.sin(H.yaw) * 5.5, 2, to.z + Math.cos(H.yaw) * 5.5)), h: v(7.8, 4, 12), yaw: g.spec.yaw + H.yaw, skin: 'none' });
  // Nor is a hand that only hangs there to fill the picture while something has hold of him.
  if (g.clasp && !a?.stuck && H.p.y < 14) W.push({ id: 'free', c: g.world(v(H.p.x + Math.sin(H.yaw) * 5.5, H.p.y, H.p.z + Math.cos(H.yaw) * 5.5)), h: v(7.8, 4.5, 12), yaw: g.spec.yaw + H.yaw, skin: 'none' });
  return W;
};
const within = (s: Solid, x: number, y: number, z: number, pad: number) => { const dx = x - s.c.x, dz = z - s.c.z, c = Math.cos(s.yaw), k = Math.sin(s.yaw); return Math.abs(dx * c - dz * k) < s.h.x + pad && Math.abs(y - s.c.y) < s.h.y + pad && Math.abs(dx * k + dz * c) < s.h.z + pad; };
/** How much of the way from Dante's breast to a place is free, 0 to 1. He may stand hard against a thing: only further off does it need room. What he is inside of does not count. */
function free(W: Solid[], g: Emperor, d: V3, e: V3, pad: number) {
  const p = g.world(off(d, 0, HUB + 0.3, 0)), q = g.world(e), H = W.filter(s => !within(s, p.x, p.y, p.z, 0));
  for (let i = 1; i <= 16; i++) { const u = i / 16; if (H.some(s => within(s, lerp(p.x, q.x, u), lerp(p.y, q.y, u), lerp(p.z, q.z, u), pad * Math.min(1, u * 2.5) - 0.05))) return (i - 1) / 16; } return 1;
}
/** The ways round: first over, then to either side, then both. */
const WAYS = [[0, 0], [0, 16], [0, 30], [-28, 6], [28, 6], [-28, 24], [28, 24], [-55, 14], [55, 14], [-55, 34], [55, 34], [-88, 10], [88, 10], [-120, 14], [120, 14], [0, 56]] as const;
/** What the court asks for: over his shoulder to the face, and closer when something has hold of him or of the hand. */
function wish(g: Emperor, r: Rig, d: V3) {
  const a = g.act, az = Math.atan2(d.x, d.z - 14) * 180 / Math.PI, face = v(-d.x, 78 - d.y, 14 - d.z), e = g.clasp && g.embers.find(e => e.id === g.clasp!.id);
  // One of the fallen has him: from the side, outside its wings, both of them whole.
  if (e) { const line = Math.atan2(e.p.x - d.x, e.p.z - d.z) * 180 / Math.PI, near = Math.cos(rad(line + 90 - az)) > 0 ? 90 : -90; return { az: line + near, el: 10, far: 5, look: mix(v(0, -0.15, 0), v(e.p.x - d.x, -0.15, e.p.z - d.z), 0.5), fov: 56, time: 0.55 }; }
  if (a?.kind === 'slam' && a.hit) {
    const H = g.hand, side = angDiff(Math.atan2(d.x - H.p.x, d.z - H.p.z), rad(az)) * 180 / Math.PI, round = az + clamp(side, -40, 40) * 0.6;
    // He beats his wings to get it loose: low behind Dante, the hand beside him, and over it the wings as they open. Then in again, for the steel.
    if (!g.healed && g.fast < 1 && (g.fast > 0 || r.wings > 0)) return { az: lerp(round, az, 0.6), el: 4, far: 5.7, look: mix(v(0, 0.5, 0), face, 0.06), fov: 72, time: 0.5 };
    return { az: round, el: g.fast >= 1 ? 9 : 12, far: g.fast >= 1 ? 4.1 : 5.6, look: mix(mix(v(0, 0.1, 0), v(H.p.x - d.x, 0.6, H.p.z - d.z), 0.12), face, 0.03), fov: 66, time: g.fast >= 1 ? 0.9 : 0.45 };
  }
  return { az: az + r.turn + r.shy, el: 13 + 19 * r.high, far: 6.4, look: mix(v(0, 0.35, 0), face, 0.034 * Math.max(0, 1 - Math.abs(r.turn) / 40 - Math.abs(r.shy) / 75 - 0.6 * r.high)), fov: 63, time: 0.4 };
}
/** What is wished for, by the first way round that is free, and not another one until that is shut. */
function court(g: Emperor, r: Rig, d: V3, W: Solid[]): Mark {
  const m = wish(g, r, d), at = (k: number): V3 => { const a = rad(m.az + WAYS[k][0]), e = rad(m.el + WAYS[k][1]); return off(d, Math.sin(a) * Math.cos(e) * m.far, HUB + Math.sin(e) * m.far, Math.cos(a) * Math.cos(e) * m.far); };
  const f = WAYS.map((_, k) => free(W, g, d, at(k), 0.5)); if (f[r.way] < 1 || r.way && f[0] === 1 && r.hold < 0.1) { let b = f.findIndex(x => x === 1); if (b < 0) b = f.indexOf(Math.max(...f)); r.way = b; }
  // It comes down on one who is held fast, or while the lens is still away from the face: out from under it by the shortest way, near the ground, to where the two of them are seen with it over them.
  if (r.early && under(g, W, d)) {
    const eye = (q: number, l: number) => off(d, Math.sin(rad(q)) * Math.cos(0.16) * l, HUB + Math.sin(0.16) * l, Math.cos(rad(q)) * Math.cos(0.16) * l), far = (q: number) => { for (let l = 5; l < 15; l += 0.5) { const p = g.world(eye(q, l)); if (!W.some(s => within(s, p.x, p.y, p.z, 1.2))) return l; } return 15; };
    if (r.out === null) { let top = 1e9; for (let i = -11; i <= 12; i++) { const q = m.az + i * 15, k = far(q) + Math.abs(i) * 0.4; if (k < top) { top = k; r.out = q; } } }
    return { ...m, az: r.out!, el: 9, far: far(r.out!), look: v(0, 0.5, 0), /** The further off, the longer the lens. */ fov: clamp(2 * Math.atan(5.2 / far(r.out!)) * 180 / Math.PI, 40, 60), time: 0.36 };
  }
  r.out = null;
  // The hand that sweeps the court goes by where the lens is: it is above that before it comes.
  const [da, dh] = WAYS[r.way], over = sweeping(g) ? S((g.act!.t - 0.15) / 0.5) : under(g, W, d) ? 1 : 0, de = lerp(dh, Math.max(dh, 51 - m.el), over);
  return { ...m, az: m.az + da, el: m.el + de, far: Math.max(Math.min(4.2, m.far), m.far * f[r.way], 7.7 * over), look: mix(m.look, v(0, 0.2, 0), Math.min(1, (sweeping(g) ? 1 : 0.8) * Math.max(de, m.el + de - 13) / 56)) };
}
/** Whether his hand is coming down on Dante himself: then there is only one place that it leaves. */
const under = (g: Emperor, W: Solid[], d: V3) => { const p = g.world(off(d, 0, HUB, 0)); return W.some(s => s.id === 'lens' && within(s, p.x, p.y, p.z, 0)); };
const sweeping = (g: Emperor) => g.act?.kind === 'sweep' && g.act.t < K.sweep.set + K.sweep.go;
/** A floe that has risen at his back would hide him from it: how much the lens has to look over that. */
const shelter = (g: Emperor, d: V3) => { let over = 0; for (const f of FLOES) { const z = f.p.z - d.z; if (z > 0 && z < 18 && Math.abs(f.p.x - d.x) < 11) over = Math.max(over, S(g.floes.get(f.id)!.up * 2.2) * S((18 - z) / 3)); } return over; };

/** What is asked of the play camera. On the lake it is low behind Dante, with a long lens, so that he fills the sky. */
function hint(g: Emperor, d: V3, turn: number): { look: V3; dist: number; height: number; fov: number } | null {
  const a = g.act; /** Towards a place, no higher than the boom can go down behind him before it meets the ground: a wide lens finds the rest of the sky. */
  // Turned aside to one of the fallen, whatever it looked at comes round with it, and goes back with it: from behind him there is no other way back to the face.
  const c = Math.cos(rad(turn)), n = Math.sin(rad(turn)), low = 0.065 * Math.min(1, Math.abs(turn) / 40);
  const level = (x: number, z: number, rise: number) => { const X = x - d.x, Z = z - d.z; return v(d.x + X * c + Z * n, d.y + 1.5 + Math.hypot(X, Z) * (rise - low), d.z + Z * c - X * n); };
  switch (g.phase) {
    case 'mill': return { look: level(0, 0, 0.03), dist: 9, height: 0.2, fov: lerp(62, 50, S(g.pt / K.mill)) };
    case 'gales': {
      const over = shelter(g, d);
      // Between the two gusts he runs, and what he stood behind goes to pieces at his back: low, with a wide lens, so that the ice rushes and there is far to go.
      if (g.beat === 'blow' && g.wind < 0.3 && !over) return { look: level(0, 0, 0.045), dist: 7.4, height: 0.05, fov: 72 };
      return { look: level(0, 0, 0.035), dist: lerp(lerp(9.2, 7.2, g.wind), 7.8, over), height: lerp(0.3, 4.2, over), fov: g.beat === 'opening' ? 56 : lerp(50, 64, g.wind) };
    }
    case 'eyes': {
      // A star that lies burning behind him would drive the lens on to his back: it goes over it.
      const behind = g.embers.some(e => e.p.z > d.z - 1 && e.p.z < d.z + 12 && Math.abs(e.p.x - d.x) < 4);
      // Under the hand as it comes: the lens goes to the ice and looks up at it.
      if (a?.kind === 'slam') { const k = S(a.t / 0.4); return { look: level(g.hand.p.x * lerp(0.25, 0.4, k), 30, lerp(0.05, 0.08, k)), dist: lerp(6.1, 5.4, k), height: behind ? 1.7 : lerp(0.3, 0.1, k), fov: lerp(66, 74, k) }; }
      if (a?.kind === 'sweep') return { look: level(g.hand.p.x * 0.3, 40, 0.06), dist: 6.4, height: behind ? 1.7 : 0.4, fov: 67 };
      return { look: level(0, 20, 0.055), dist: a?.kind === 'stars' ? 6.4 : 6.1, height: behind ? 1.7 : 0.3, fov: a?.kind === 'stars' ? 69 : 66 };
    }
    case 'beast': {
      // Down to the elbow the lake lies open under him; from there the head hangs over the end of the road.
      const i = ROAD.reduce((b, s) => { const l = hdist(s.p, d); return l < b.l ? { l, i: s.i } : b; }, { l: 1e9, i: 0 }).i, on = S((i - elbow + 4) / 8), ahead = ROAD[Math.min(ROAD.length - 1, i + 9)].p, claw = a?.kind === 'claw' && !a.hit ? 0.5 : 0;
      const down = mix(off(ahead, 9, -13, 6), off(a?.at ?? ahead, 0, -8, 0), claw), up = level(lerp(-16, a?.at.x ?? 0, claw), lerp(-6, a?.at.z ?? 0, claw), 0.23); return { dist: lerp(6.8, 6.5, on), height: lerp(1.8, 0.5, on), fov: lerp(60, 66, on), look: mix(down, up, on) };
    }
    // From before the scar and never from beyond it, a little to the side his hand does not come from.
    case 'wound': return { dist: a ? 5.6 : 6.4, height: 0.5, fov: 66, look: v(E.brow.c.x + 5, E.brow.c.y + g.heave + 4, E.brow.c.z - 12) };
  }
  return null;
}
/** The fallen get up where nobody is looking. When one does, and nothing worse is on its way, the play camera turns until Dante and it are both in the picture, stays for a breath, and comes back. It is only asked, never taken: a hand on the stick has the view at once. */
function aside(g: Emperor, r: Rig, d: V3) {
  const a = g.act, busy = g.phase !== 'eyes' || !!g.ride || !!g.clasp || !!a && (a.kind === 'slam' || a.kind === 'sweep' || a.kind === 'wings'), front = Math.atan2(-d.x, 20 - d.z), to = (p: V3) => angDiff(Math.atan2(p.x - d.x, p.z - d.z), front) * 180 / Math.PI;
  r.calm = Math.max(0, r.calm - DT); r.left = Math.max(0, r.left - DT);
  if (!busy && !r.see && r.calm <= 0) {
    let best: Emperor['embers'][number] | null = null; for (const e of g.embers) if (e.up > 0 && e.age < K.fallen.lie + K.fallen.rise + 3 && !r.seen.has(e.id) && hdist(e.p, d) < 25 && (!best || hdist(e.p, d) < hdist(best.p, d))) best = e;
    if (best) { r.seen.add(best.id); const k = to(best.p); if (Math.abs(k) > 32) { r.see = best.id; r.side = k > 0 ? 1 : -1; r.left = Math.min(1.6, Math.abs(k) / 110 + 0.35) + 1.2; r.calm = 8; } }
  }
  const e = r.see ? g.embers.find(e => e.id === r.see) : null; if (busy || r.left <= 0 || !e) r.see = '';
  // So far round that it stands well inside the far edge; and past his back by the same shoulder.
  let goal = 0; if (r.see && e) { goal = to(e.p); if (goal * r.side < -90) goal += 360 * r.side; goal = r.side * clamp(goal * r.side - 24, 0, 170); }
  // One that comes up between the lens and his back would fill the picture with its wings: a step to the side, and it goes by.
  const back = front + Math.PI + rad(r.turn), by = g.phase === 'eyes' && !g.ride && !g.clasp ? g.embers.filter(e => e.up > 0.5 && hdist(e.p, d) < 8 && hdist(e.p, d) > 0.3).map(e => ({ l: hdist(e.p, d), k: angDiff(Math.atan2(e.p.x - d.x, e.p.z - d.z), back) * 180 / Math.PI })) : [];
  let shy = 0, top = 1e9; if (by.some(e => Math.abs(e.k) < 48)) for (let o = -90; o <= 90; o += 15) { const k = by.reduce((n, e) => n + Math.max(0, 1 - Math.abs(e.k - o) / 55) * (e.l < 4 ? 2 : 1), 0) + Math.abs(o) * 0.004 + Math.abs(o - r.shy) * 0.004; if (k < top) { top = k; shy = o; } }
  // And when they are already at him, from higher up: over their wings.
  r.high += clamp((by.some(e => e.l < 3.5) ? 1 : 0) - r.high, -2 * DT, 2 * DT);
  r.shy += clamp(shy - r.shy, -90 * DT, 90 * DT);
  r.turn += clamp(goal - r.turn, -110 * DT, 110 * DT);
}
/** `at`: where Dante is, in the world. Called once in every tick. */
export function lens(g: Emperor, at: V3): CameraHint | null {
  let r = rigs.get(g); if (!r) rigs.set(g, r = fresh()); if (g.phase === 'sleep' || g.won) { r.live = false; return null; }
  const d = g.mine(at); aside(g, r, d); const h = hint(g, d, r.turn); let m = mark(g, d); r.rest += DT; r.hold = Math.max(0, r.hold - DT);
  if (g.phase === 'eyes' && !g.ride && h) {
    // The play camera has the court for as long as it has room there. When something is in its way, or about to be, it would be pushed on to his neck: then the operator takes it round that.
    if (g.act?.kind !== 'slam') r.early = false; r.early ||= !!g.clasp || Math.abs(r.turn) > 25; const W = walls(g, r.early), p = play(d, h, 0), a = rad(p.az), e = rad(p.el), eye = off(d, Math.sin(a) * Math.cos(e) * p.far, HUB + Math.sin(e) * p.far, Math.cos(a) * Math.cos(e) * p.far);
    const go = v((d.x - r.was.x) / DT, 0, (d.z - r.was.z) / DT), l = Math.hypot(go.x, go.z) || 1, k = Math.min(1, 9 / l), soon = (t: number) => free(W, g, off(d, go.x * k * t, 0, go.z * k * t), off(eye, go.x * k * t, 0, go.z * k * t), 0.9) < 1;
    if (soon(0) || soon(0.25) || soon(0.5) || sweeping(g) || under(g, W, d) || Math.abs(r.shy) > 12 || r.high > 0.1) r.hold = 0.9; if (r.hold > 0 || g.clasp || g.act?.kind === 'slam' && g.act.hit) m = court(g, r, d, W); else r.way = 0;
  }
  r.was = d; r.wings = g.spread > r.spread + 0.003 ? 0.4 : r.wings - DT; r.spread = g.spread;
  if (m) r.rest = 0; if (m) return carry(g, r, d, m, h && play(d, h, 0));
  // What a ride leaves behind it is where play begins: the lens is led there, and only then let go.
  if (h && r.live && r.rest < 0.75 && Math.hypot(d.x - r.at.x, d.y - r.at.y, d.z - r.at.z) < 5) return carry(g, r, d, play(d, h, 0.3), null);
  r.live = false; return h && { ...h, look: g.world(h.look) };
}
