import type { V3 } from '../../types.ts';
import { angDiff, clamp, DT, hdist, lerp, turn, v, yawOf, fwd } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import { HUB, mark, type Mark, Operator, play } from '../operator.ts';
import type { Cacus } from '../cacus.ts';
import { A, PILLARS } from './plan.ts';

/** Where the camera would stand. In play it only leans on the player's own view: low and wide, so that seven metres of him stand up over Dante, and it comes round after him when he has gone by.
 *  Where Dante is on him or in his hands, and wherever the story turns, one operator has the picture and walks with it from mark to mark (see `operator.ts`). From the leap for the tail to the scoffer's question going off into the dark there is not one cut. */
const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)), deg = (a: number) => a * 180 / Math.PI;
/** `f` metres before him, `x` to his right, `y` up. */
const off = (p: V3, yaw: number, f: number, x: number, y: number) => { const c = Math.cos(yaw), s = Math.sin(yaw); return v(p.x + x * c - f * s, p.y + y, p.z - x * s - f * c); };
interface Rig { op: Operator; /** Which way play looks from Dante, radians: it comes round after him no faster than an eye can. */ bear: number; seen: boolean; /** Heading of the horse, without its jolts. */ yaw: number; spin: number; /** Seconds the operator still keeps the picture in play. */ hold: number; /** Degrees it has gone round a pillar that was in its way. */ round: number }
const rigs = new WeakMap<Cacus, Rig>();
/** `at`: where Dante is, in the world. Called once in every tick. */
export function lens(g: Cacus, at: V3): CameraHint | null {
  let r = rigs.get(g); if (!r) rigs.set(g, r = { op: new Operator(), bear: 0, seen: false, yaw: 0, spin: 0, hold: 0, round: 0 }); if (g.won || g.phase === 'sleep' || g.phase === 'won') { r.op.drop(); r.seen = false; return null; }
  const d = g.mine(at), O = r.op; r.yaw = g.ride?.t === 0 && g.ride.age < 0.05 ? g.yaw : turn(r.yaw, g.yaw, (1 + (g.ride?.id === 'end' ? 14 : 5) * Math.abs(angDiff(g.yaw, r.yaw))) * DT); const m = staged(g, d, r), h = m ? null : hint(g, d, r); O.rest += DT; if (m) O.rest = 0; else if (!h) return null;
  const now = h?.look ? play(d, { look: g.mine(h.look), dist: h.dist ?? 6.4, height: h.height, fov: h.fov }, 0.16) : null, low = Math.min(g.floor(d.z), g.floor(d.z - 4)) + /* Well over the blood in the hall: a lens half in it is a window with a line across. */ (g.phase === 'cave' ? 1.05 : 0.45);
  if (!m && r.hold <= 0 && O.rest > 0.5) { O.drop(); return h; }
  if (m || now) { const c = O.carry(d, m ?? clear(g, d, both(g, d, tight(g, d, both(g, d, now!, true)), false), r), from(g, d, r), low); narrow(g, c.eye); if (m) { const b = d.x - c.eye.x, z = d.z - c.eye.z; r.bear = yawOf(b, z); r.spin = 0; } return { shot: { eye: g.world(c.eye), at: g.world(c.at), fov: c.fov, cut: 0, rider: !!g.ride && (g.ride.id === 'theft' || g.ride.id === 'back' || g.ride.id === 'end' && g.ride.step < 4), ...(m ? {} : { /* Still the player's own view: the stick leans it, and where he is not to be seen it stays where it was put. */ play: { free: g.phase === 'cave' && g.act?.kind === 'lurk' } }) } }; }
  return h;
}
/** What play was looking at, for a staged move to begin from. */
const from = (g: Cacus, d: V3, r: Rig) => { const b = fwd(r.bear); return play(d, { look: v(d.x + b.x * 9, d.y + 2.4, d.z + b.z * 9), dist: 6.6, fov: 66 }, 0.34); };
/** In play he may stand anywhere, and so may the lens: nearer, where the rock is behind it. */
function tight(g: Cacus, d: V3, m: Mark): Mark { if (g.tip < 0.5) return m; const C = A.cave, a = m.az * Math.PI / 180, e = m.el * Math.PI / 180, x = Math.sin(a) * Math.cos(e), z = Math.cos(a) * Math.cos(e), k = Math.min(x > 0 ? (C.half - 0.8 - d.x) / x : x < 0 ? (d.x + C.half - 0.8) / -x : 99, z > 0 ? (C.to - 0.8 - d.z) / z : 99); if (k >= m.far) return m; const far = Math.max(2.6, k), u = far / m.far; return { ...m, far, el: m.el + (1 - u) * 24, look: v(m.look.x * u, m.look.y * u, m.look.z * u) }; }
/** Dante's boots and the crown of the beast's head, both in the picture: it looks up as far as it must, and goes back if that is not enough. */
function both(g: Cacus, d: V3, m: Mark, back: boolean): Mark {
  const H = g.head, l = hdist(H, d); if (l > 11 || g.phase === 'cave' && g.act?.kind === 'lurk') return m; let far = m.far, fov = m.fov, up = 0; const a = m.az * Math.PI / 180, e = m.el * Math.PI / 180, x = -Math.sin(a), z = -Math.cos(a), high = H.y + 0.75, run = Math.hypot(m.look.x + Math.sin(a) * Math.cos(e) * m.far, m.look.z + Math.cos(a) * Math.cos(e) * m.far);
  for (let i = 0; ; i++) { const f = Math.cos(e) * far, y = Math.max(d.y + HUB + Math.sin(e) * far, g.floor(d.z) + 0.45), ahead = Math.max(1.5, f + (H.x - d.x) * x + (H.z - d.z) * z), hi = Math.atan2(high - y, ahead), lo = Math.atan2(d.y + 0.2 - y, f), half = fov * Math.PI / 360 * 0.93, was = Math.atan2(d.y + HUB + m.look.y - y, run); up = y + Math.tan(clamp(clamp(was, hi - half, 1.2), -0.6, lo + half)) * (run + (far - m.far) * Math.cos(e)) - d.y - HUB; if (hi - lo <= half * 2 || !back || i > 12) break; if (far < 8.4) far += 0.35; else if (fov < 80) fov += 1.5; else break; }
  return { ...m, far, fov, look: v(m.look.x, up, m.look.z) };
}
/** Round a pillar that stands before Dante, or where the lens would be: the shorter way, and once begun that way. */
function clear(g: Cacus, d: V3, m: Mark, r: Rig): Mark {
  if (g.tip < 0.5) { r.round = 0; return m; } const bad = (o: number) => { const a = (m.az + o) * Math.PI / 180, f = m.far * Math.cos(m.el * Math.PI / 180), ex = d.x + Math.sin(a) * f, ez = d.z + Math.cos(a) * f; let c = Math.max(0, Math.abs(ex) - A.cave.half + 0.6) + Math.max(0, ez - A.cave.to + 0.6); PILLARS.forEach((p, i) => { if (g.pillars[i] >= 0) return; const u = clamp(((p.p.x - d.x) * (ex - d.x) + (p.p.z - d.z) * (ez - d.z)) / (f * f), 0, 1.15), n = Math.hypot(d.x + (ex - d.x) * u - p.p.x, d.z + (ez - d.z) * u - p.p.z), near = ((p.p.x - d.x) * (ex - d.x) + (p.p.z - d.z) * (ez - d.z)) / f; /* with his back to it, it may stand at his side but not on the lens's */ c += Math.max(0, A.pillar.r + 1.3 - n) * S((near + 0.7) / 1.2); }); return c; };
  let best = 0, cost = 1e9; for (let o = -150; o <= 150; o += 6) { const c = bad(o) * 90 + Math.abs(o) + Math.abs(o - r.round) * 0.7; if (c < cost) { cost = c; best = o; } } r.round = best; if (!best) return m; const a = best * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { ...m, az: m.az + best, look: v(m.look.x * c + m.look.z * s, m.look.y, m.look.z * c - m.look.x * s) };
}
/** Between the cheeks of the broken road, and within the walls of the hall. */
function narrow(g: Cacus, e: V3) {
  /* What the level has standing at the edge. */ for (const b of g.spec.beside ?? []) if (e.y < b.top + 1) { const k = S((e.z - b.z0 + 5) / 4) * S((b.z1 + 5 - e.z) / 4), over = e.x * b.side - (A.road.half - 0.8); if (over > 0) e.x -= over * k * b.side; }
  if (g.tip < 0.5) return; const C = A.cave, k = S((e.z + 1) / 2) * S((C.from + 1.5 - e.z) / 2); if (k > 0 && e.y < 3) e.x = lerp(e.x, clamp(e.x, -6.3, 6.3), k); if (e.z > C.from) { e.x = clamp(e.x, 0.7 - C.half, C.half - 0.7); e.z = Math.min(e.z, C.to - 0.7); } /* Under the lintel, and under the roof. */ const roof = S((e.z - C.from + 3) / 3); if (roof > 0) e.y = Math.min(e.y, lerp(e.y, C.sky - C.deep - 2.2, roof)); e.y = Math.max(e.y, g.floor(e.z) + (g.phase === 'cave' ? 0.95 : 0.4)); }

/** Given from Dante in the horse's heading: ahead of him, to his right, up; `to`: what it looks at, in the fight's frame. */
const by = (d: V3, yaw: number, f: number, x: number, y: number, to: V3, fov: number, time: number, o: Partial<Mark> = {}): Mark => mark(d, off(v(d.x, d.y + y, d.z), yaw, f, x, 0), to, fov, time, o);
function staged(g: Cacus, d: V3, r: Rig): Mark | null {
  const R = g.ride, a = g.act, breast = v(d.x, d.y + 1.15, d.z);
  if (!R) {
    // From the height of a knee, close behind Dante, who stands to one side of the picture: what runs before him goes by the glass; he grows; and he goes over Dante and over the lens. Then round, and there he stands, up on his haunches.
    if (a?.kind === 'come') { const x = d.x - g.p.x, z = d.z - g.p.z, l = Math.hypot(x, z); if (a.side < 2) { const n = S((34 - l) / 26), over = S((15 - l) / 7); return { az: lerp(-20, -12, n), el: lerp(-7, -9, n), far: lerp(3.9, 4.4, n), look: v(lerp(-0.5, -0.2, over), lerp(lerp(0.2, 1.3, n), 3.4, over), lerp(-5, -2, over)), fov: lerp(lerp(50, 62, n), 84, over), time: 0.45, turn: lerp(0.4, 0.2, over) }; } const up = a.far > 0 ? S((a.t - a.far) / 0.6) : 0; return { az: deg(Math.atan2(x, z)) + lerp(24, 16, up), el: lerp(2, -5, up), far: lerp(5.6, 4.9, up), look: mix(v(0, 0.35, 0), v(-x, lerp(3.4, 5.2, up) - HUB, -z), 0.5), fov: lerp(66, 62, up), time: 0.5 }; }
    // He holds the arm that struck him. From the horse's quarter, with the snakes on the arm between them.
    if (a?.kind === 'coil') return by(d, g.yaw, -2.6, 2.9 * a.side, 1.7, mix(breast, g.on(0.6, 0, 5.4), 0.3), 64, 0.4);
    if (a?.kind === 'doom') { const x = d.x - g.p.x, z = d.z - g.p.z; return { az: deg(Math.atan2(x, z)) + 18, el: 3, far: 5.4, look: mix(v(0, 0.3, 0), v(-x, 5 - HUB, -z), 0.55), fov: 70, time: 0.45 }; }
    return null;
  }
  const t = R.t, y = r.yaw, s = R.side, H = g.head, k = g.carry!.id;
  switch (k) {
    // The blade has gone in and does not come out. Along his flank from behind Dante's shoulder: the hand, the snakes, and up there the head that turns round to see.
    case 'theft-bitten': return by(d, y, -2.8, 2.5 * s, 1.6, mix(breast, H, 0.24), 62, 0.4);
    case 'theft-pull': case 'theft-drag': return by(d, y, -2.5, 2.7 * s, 1.3, mix(breast, H, 0.22), 60, 0.45);
    case 'theft-let': return by(d, y, -3.4, 3.6 * s, 1.3, mix(breast, H, 0.24), 66, 0.4);
    case 'theft-look': { const x = d.x - g.p.x, z = d.z - g.p.z, near = S((t - 0.4) / 1.4); return { az: deg(Math.atan2(x, z)) + 24 * s, el: 2, far: lerp(6.2, 5.6, near), look: mix(v(0, 0.3, 0), v(-x, 5 - HUB, -z), 0.55), fov: lerp(68, 62, near), time: 0.55 }; }
    // He is taken by what hangs down behind, and dragged off backwards; then over the horse's shoulder at what is thrown down before it, and what goes up over that.
    case 'haul-caught': case 'haul-drags': return by(d, y, -2.7, 3.3, 0.9, mix(breast, H, 0.25), 72, 0.45);
    case 'haul-thrown': { const u = S(t / 0.7), w = R.side; return mark(d, v(d.x + 2.5, d.y + lerp(1.6, 1.3, u), d.z + lerp(3.4, 4.4, u) * w), mix(breast, H, 0.35), 72, 0.55); }
    case 'haul-stamp': return mark(d, v(d.x + 2.4, d.y + 0.9, d.z + 4.4 * R.side), mix(breast, H, 0.5), lerp(72, 78, S(t / 0.5)), 0.5);
    // The road goes like a plank. From up the slope behind Dante, down past him, into the dark that opens.
    case 'tip-breaks': return mark(d, v(d.x + 1.6, d.y + 2.7 + 3.4 * g.tip, d.z - 4.6), v(d.x * 0.7 + g.p.x * 0.3, d.y - 0.4 - 4.6 * g.tip, d.z + 7), 76, 0.5);
    case 'tip-slides': return mark(d, v(d.x + 1.7, d.y + 1.7 + 2.7 * g.tip, d.z - 3.7), v(d.x * 0.7, d.y - 0.2 - 5 * g.tip, d.z + 7.5), 74, 0.4);
    // And round before him, looking up: Dante, and over him what comes after, and the day it came from.
    case 'tip-slab': return mark(d, v(d.x - 2.4 * g.side0, d.y - 2.3, d.z + 4.6), v(d.x + 0.4 * g.side0, d.y + 2.1, d.z - 3), 74, 0.5);
    // Then past him again, at the door.
    case 'tip-chute': return mark(d, v(d.x + 3.2 * g.side0, d.y + 3.9, d.z - 2.9), v(d.x * 0.5, d.y - 3.4, d.z + 6.5), 74, 0.7);
    case 'tip-leaps': return mark(d, v(d.x + 1.9, d.y + 2.6, d.z - 4.8), v(d.x * 0.8, d.y + 0.9, d.z + 5), 68, 0.5);
    // Dante is thrown against the wall; then up, where the hill was; then down again to him, who cannot bear it.
    case 'sky-dive': { const w = d.x > 0 ? 1 : -1; return mark(d, v(d.x + 3.6 * w, d.y + 1.5, d.z - 4.2), v(d.x - 4 * w, d.y + 2.2, d.z + 4), 70, 0.45); }
    case 'sky-light': { const w = d.x > 0 ? 1 : -1, up = S(t / 1.1) * (1 - S((t - 2.3) / 1)); return mark(d, v(d.x + 3.9 * w, d.y + lerp(1.4, 0.75, up), d.z - 3.4), mix(mix(breast, H, 0.5), v(d.x - 5 * w, d.y + 5.6, d.z + 4), up), lerp(64, 78, up), 0.7); }
  }
  /** On his back. */ const side = R.id === 'back' ? s : 1, rise = Math.tan(g.trunk.slope) * 0.3, on = (f: number, x: number, up: number, to: V3, fov: number, time = 0.5, o: Partial<Mark> = {}) => by(d, y, f, x * side, up + /* On the slope the lens goes up with him. */ f * rise, to, fov, time, o), to = (n: number) => mix(breast, H, n);
  switch (k) {
    case 'back-catch': return on(-3.6, 3, 1.6, to(0.35), 70, 0.5);
    case 'back-haul': return on(-3.3, 2.3, 1.5, to(0.3), 64, 0.5);
    case 'back-tear': return on(-2.5, 2.4, 2.2, to(0.3), 60, 0.55);
    case 'back-climb': return on(-3.1, 1.6, 2.1, to(0.4), 62, 0.55);
    // Flat on his back, and it goes over him: from beside, level with it.
    case 'back-duck': return on(-2.3, 2.3, 1.7, v(lerp(d.x, H.x, 0.3), d.y + 1.5, lerp(d.z, H.z, 0.3)), 66, 0.42);
    case 'back-horns': return on(-2.4, 2.9, 1.9, to(0.42), 62, 0.45);
    case 'back-snakes': return on(-0.4, 3, 2.7, mix(breast, off(v(d.x, d.y + 0.4, d.z), y, -2.4, 0, 0), 0.4), 68, 0.55);
    // Past Dante and the thing he holds by its horns to the road, and the fire on it.
    case 'back-ahead': return on(-2.8, 1.9, 2.3, off(v(d.x, d.y + 0.9, d.z), y, 6, 0, 0), 72, 0.75);
    case 'back-him': return on(-1.9, 2.1, 2.2, to(0.4), 66, 0.55);
    // The hand with the sword comes back over the shoulder, and Dante's is on it.
    case 'end-reach': return on(0.9, 2.9, 2.7, to(0.34), 62, 0.7);
    case 'end-sword': return on(1.6, 2.8, 2.6, to(0.3), 58, 0.55);
    // Three things to be seen, and each from where the blade and what it does stand side by side, with nothing of him before them. It goes in: from before his right shoulder, back along the steel at Dante; in with the thrust, and then still.
    case 'end-drive': { const n = S(t / 0.42); return on(lerp(2.3, 1.75, n), lerp(2.6, 2.05, n), lerp(2.6, 2.35, n), off(v(d.x, d.y + 1.5, d.z), y, 0.45, 0.1, 0), lerp(58, 50, n), 0.4); }
    // It is hauled through the shoulder, towards the lens, twice; and then back, till the beast is in it that will not fall.
    case 'end-falter': { const n = S((t - 1.95) / 0.7); return on(lerp(1.7, 2.7, n), lerp(2.1, 3, n), lerp(2.85, 2.8, n), mix(off(v(d.x, d.y + 1.55, d.z), y, 0.6, 0.4, 0), to(0.4), n), lerp(47, 60, n), Math.abs(g.bend) > 0.7 ? 0.3 : 0.45); }
    // Before him, near the ground, going back as he comes: thirty metres of him.
    case 'end-fall': { const u = S(t / 0.9), e = off(v(g.p.x, 0, g.p.z), y, lerp(5.6, 6.6, u), lerp(4.4, -1.2, u), lerp(3.6, 2.2, u)); return mark(d, e, mix(breast, g.on(1.4, 0, 5.4), 0.36), 60, 0.45); }
  }
  const L = R.id === 'after' || R.id === 'end' ? g.stood ?? g.p : g.p, q = L === g.p ? g.yaw : g.heading < 0 ? 0 : Math.PI, near = (f: number, x: number, h: number) => off(v(L.x, 0, L.z), q, f, x, h);
  switch (k) {
    case 'end-rolls': return mark(d, near(7.6, -2.2, 1.5), mix(breast, near(2.5, -2, 1), 0.3), 58, 0.7);
    // The rock with a shaft of old wood in it, and his two hands.
    case 'end-club': return mark(d, near(lerp(7.4, 6.9, S(t / 1.2)), lerp(-4.2, -2.6, S(t / 1.4)), 1), mix(breast, near(4.2, -5.6, 1.1), 0.4), lerp(52, 54, S(t)), 0.6);
    // Ten. From low beside the head, round him a little at every one, and closer.
    case 'end-blow': { const n = (g.count + 0.4) / 10; return mark(d, near(lerp(7, 6.5, n), lerp(-3.2, -3.9, n), lerp(1.25, 0.8, n)), mix(breast, near(2.1, -3, 0.8), lerp(0.42, 0.36, n)), lerp(57, 49, n), 0.6); }
    // And now to Dante's back, and in, until there is only that; and it goes on.
    case 'end-on': { const u = S(t / 2.6), b = off(d, g.heading < 0 ? 0.94 : 0.94 + Math.PI, 0, 0, 0); void b; const f = fwd(q - 2.2); return mark(d, v(d.x - f.x * lerp(4.2, 3.3, u) - f.z * 1.1, 1.9, d.z - f.z * lerp(4.2, 3.3, u) + f.x * 1.1), v(d.x + f.x * 0.6, 1.3, d.z + f.z * 0.6), lerp(52, 40, u), 0.85); }
    case 'after-bite': { const f = fwd(q - 2.2), u = S(t / 0.5); return mark(d, v(d.x - f.x * 3.7 - f.z * lerp(1.1, 2.4, u), 2.2, d.z - f.z * 3.7 + f.x * lerp(1.1, 2.4, u)), mix(breast, near(1.7, -2.4, 1), 0.55), lerp(40, 54, u), 0.5); }
    case 'after-burns': return mark(d, near(9.6, -4.4, 1.7), mix(breast, near(0.6, -1, 1.4), 0.5), 58, 0.95);
    case 'after-ash': return mark(d, near(9.4, -5.2, 1.2), mix(breast, near(0.5, -0.8, 0.8), 0.5), 54, 1.1);
    case 'after-again': return mark(d, near(8.9, -6.4, 0.9), mix(breast, near(0.4, 0, 3.6), 0.55), 66, 1.1);
    // Along the dike after him, over Dante, who has not moved.
    case 'after-gone': { const x = d.x - g.p.x, z = d.z - g.p.z, l = Math.hypot(x, z), u = S(t / 2.2); return { az: deg(Math.atan2(x, z)) + lerp(24, 12, u), el: lerp(3, 7, u), far: lerp(4.6, 5.6, u), look: mix(v(0, 0.3, 0), v(-x, 3.4 - HUB, -z), clamp(0.6 - l * 0.004, 0.4, 0.6)), fov: clamp(66 - l * 0.4, 40, 66), time: 0.8 }; }
  }
  return null;
}

/** What play is asked for. Where he goes by at a gallop, or turns, or stands over Dante, no hand could follow him with a stick: there the operator does it, and gives back a view that already looks at him. */
function hint(g: Cacus, d: V3, r: Rig): CameraHint | null {
  const to = yawOf(g.p.x - d.x, g.p.z - d.z), l = hdist(g.p, d), dark = g.phase === 'cave', k = g.act?.kind; if (!r.seen) { r.bear = to; r.seen = true; }
  /* In the smoke it does not say where he is: only when he cries out. */ const tells = !dark || !!g.act && k !== 'lurk' || l < 9; let w = angDiff(to, r.bear); /* Round the way it has begun. */ if (Math.abs(w) > 2.6 && r.spin * w < 0) w += Math.PI * 2 * Math.sign(r.spin);
  const goal = tells && l > 1.6 ? clamp(w * 7, -5.2, 5.2) : 0; r.spin += (goal - r.spin) * (1 - Math.exp(-DT * 9)); r.bear = angDiff(r.bear + r.spin * DT, 0);
  const b = fwd(r.bear), near = S((15 - l) / 9), m = Math.max(3, Math.min(l, 14)), h = lerp(3.2, 4.6, near), high = g.floor(g.p.z) - g.floor(d.z) + (tells ? dark ? lerp(2.2, h, near) : h : 1.9), look = g.world(v(d.x + b.x * m, d.y + high, d.z + b.z * m));
  /* Between pillars and walls no boom is long enough: in the dark it is always the operator's. */ r.hold = dark || tells && (k === 'pass' && l < 13 || k === 'bolt' && l < 13 || k === 'wheel' || k === 'off' && l < 12 || l < 7.5 || dark || Math.abs(w) > 0.6) ? 0.5 : Math.max(0, r.hold - DT);
  /* Never long at one height. Under him as he goes up; at the knee when he comes at a gallop; from over Dante's shoulder at the fire on the ground; close in, and low, where he stands open. Far off he is drawn near by the glass. */ const far = S((l - 14) / 14), low = dark ? 0 : k === 'rear' ? 1 : k === 'pass' ? 0.85 : k === 'cry' ? 0.7 : k === 'cleave' || k === 'swat' ? 0.55 : k === 'pant' || k === 'stumble' ? 0.6 : k === 'gout' ? -0.3 : 0, open = !dark && (k === 'pant' || k === 'stumble');
  return { dist: lerp(dark ? 5.6 : 4.9, dark ? 6.4 : open ? 5.6 : k === 'rear' ? 5.8 : 5.9, near), height: lerp(0.35, -0.2, near) - low * 0.95, fov: lerp(dark ? 62 : lerp(60, 47, far), k === 'rear' ? 78 : 74, near), look };
}
