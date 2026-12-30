import type { V3 } from '../../types.ts';
import { clamp, DT, hdist, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import { HUB, mark, type Mark, Operator, play } from '../operator.ts';
import { K, RIDES, type Asterion } from '../asterion.ts';
import { A, alongOf, PASSAGE, PIERS, STEPS, wayAt, wayYaw } from './plan.ts';

/** Where the camera would stand. In play it only leans on the player's own view, low and wide, and in the Labyrinth it does not say where he is: that is for the ear.
 *  While Dante is on his horns, in his fist or on his neck, and wherever the story turns, one operator has the picture and walks with it from mark to mark (see `operator.ts`). From the first creak of the cow to the horn in his hand there is not one cut. */
const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
/** `f` metres before him, `x` to his right, `y` up. */
const off = (p: V3, yaw: number, f: number, x: number, y: number) => { const c = Math.cos(yaw), s = Math.sin(yaw); return v(p.x + x * c - f * s, p.y + y, p.z - x * s - f * c); };
/** Seconds given to him as he comes out on to the mountain after Dante. Nothing falls until after. */
const VISTA = 1.5;
/** Slabs where nothing is in the way for a while. */ const LOOKS = [33, 41];

/** How much broken wall lies about Dante, 0 to 1. Over it the lens looks down, or a heap of it hides him. */
function heaps(g: Asterion, d: V3) { let k = 0; for (const s of g.walls.values()) if (s.broken) k += clamp(1.7 - hdist(s.broken.at, d) / 6, 0, 1) * 0.7; return S(k); }
interface Rig { op: Operator; /** Which way round to stand where stone is in the way, degrees. */ round: number; /** On which side of Dante the lens goes back past the beast. */ hand: 1 | -1 }
const rigs = new WeakMap<Asterion, Rig>(), deg = (a: number) => a * 180 / Math.PI;
/** `at`: where Dante is, in the world. Called once in every tick. */
export function lens(g: Asterion, at: V3): CameraHint | null {
  let r = rigs.get(g); if (!r) rigs.set(g, r = { op: new Operator(), round: 0, hand: 1 }); if (g.won || g.phase === 'sleep' || g.phase === 'won') { r.op.drop(); return null; }
  const d = g.mine(at), O = r.op, m = staged(g, d, r), h = m && g.ride ? null : hint(g, d); O.rest += DT; if (m) O.rest = 0;
  const ground = g.phase === 'slide' && !g.ride ? Math.max(g.floorAt(d), wayAt(alongOf(d)).y) + 0.6 : g.ride?.id === 'taken' ? PASSAGE.p.y + 0.35 : g.ride?.id === 'bout' && g.gate ? -9 : 0.5, now = h?.look ? play(d, { look: g.mine(h.look), dist: h.dist ?? 6.4, height: h.height, fov: h.fov }, 0.34) : null;
  // What it has led somewhere it gives back only when it has come to where play begins.
  if (m || now && O.live && O.rest < 0.7) { const c = O.carry(d, m ? stone(g, d, m, r) : now!, now, ground); if (g.gate) gateway(c.eye); return { shot: { eye: g.world(c.eye), at: g.world(c.at), fov: c.fov, cut: 0, rider: !!g.ride } }; }
  O.drop(); r.round = 0; if (h && g.cow.burst >= 1) h.keep = { p: [g.world(off(g.p, g.yaw, 1.8, 0, 0)), g.world(off(g.p, g.yaw, -1.6, 0, 0)), ...(g.phase === 'slide' ? [g.world(off(g.p, g.yaw, 4.2, 0, 0))] : [])], r: g.phase === 'slide' ? 2.8 : 2.3, h: 5, high: g.phase === 'slide' ? over(g, d) : g.phase === 'maze' && g.risen >= 1 && hdist(d, g.p) < 9 && g.act?.kind !== 'skid' ? heaps(g, d) : 0 }; return h;
}
/** At Dante's back, or running at him, he goes where the lens is: it goes up, and looks down past his horns. */
const over = (g: Asterion, d: V3) => { const near = S((10.5 - hdist(d, g.p)) / 3); return g.act?.kind === 'rush' ? near : g.duel || g.waits !== null || g.act?.kind === 'spring' ? 0 : near * 0.5; };
/** The gate is as wide as the two pillars in it leave free. */
const gateway = (e: V3) => { const C = -A.court.half, k = S((e.z - C + 6.5) / 2) * S((C + 1.5 - e.z) / 2); if (k > 0) { e.x = lerp(e.x, clamp(e.x, -1.2, 1.2), k); e.y = lerp(e.y, clamp(e.y, 1.2, 3.2), k); } };
/** No nearer the wall of the court than a metre, and never with a pier between: round to the side that is open, or closer. */
function stone(g: Asterion, d: V3, m: Mark, r: Rig): Mark {
  if (g.phase === 'slide' || g.gate || g.act?.kind === 'wake') return m; const out = m.far * Math.cos(m.el * Math.PI / 180), room = (o: number) => { const a = (m.az + o) * Math.PI / 180; return clear(d, Math.sin(a), Math.cos(a), A.court.half - 0.6); }, need = Math.min(out, 3);
  if (room(r.round) < need || r.round && room(0) > out + 0.5) { let best = 0, top = -1e9; for (const o of [0, 20, -20, 40, -40, 60, -60, 85, -85]) { const k = Math.min(room(o), out) * 2 - Math.abs(o) * 0.035 - Math.abs(o - r.round) * 0.03; if (k > top) { top = k; best = o; } } r.round = best; }
  const k = Math.min(1, Math.max(2.2, room(r.round)) / out); return { ...m, az: m.az + r.round, far: m.far * k, look: v(m.look.x * k, m.look.y, m.look.z * k) };
}

/** Given from Dante in the beast's heading: ahead of him, to his right, up; and how high on Dante it looks. Within 4.6 m at 60 degrees he has a third of the picture. */
const beside = (g: Asterion, d: V3) => (f: number, x: number, y: number, ly: number, fov: number, time: number, o: Partial<Mark> = {}): Mark => { const e = off(v(d.x, d.y + y, d.z), g.yaw, f, x, 0); return mark(d, e, v(d.x, d.y + ly, d.z), fov, time, o); };
/** What has to be staged, if anything. */
function staged(g: Asterion, d: V3, r: Rig): Mark | null {
  const a = g.act, by = beside(g, d), breast = v(d.x, d.y + 1.2, d.z); if (g.ride) return ride(g, d);
  // Over Dante's shoulder, close, for behind him the gorge is falling shut; along the ground to what lies on the edge of the chasm; and in, with a long glass, until the arm and the teeth fill the picture past his hood.
  if (a?.kind === 'wake') { const x = d.x - g.p.x, z = d.z - g.p.z, near = S((a.t - 0.6) / 1.2) * (1 - S((a.t - K.wake.go + 0.1) / 0.6)); return { az: deg(Math.atan2(x, z)) + lerp(-26, -14, near), el: lerp(6, 8, near), far: 1.95, look: mix(v(0, 0.3, 0), v(-x, lerp(1.6, 3, near) - HUB, -z), lerp(0.8, 0.97, near)), fov: lerp(56, 19.5, near), time: 0.32, turn: 0.4 }; }
  // He has his death blow. Dante on his feet before the lens, and beyond him all of that, going from side to side.
  if (a?.kind === 'mortal') { const x = d.x - g.p.x, z = d.z - g.p.z, l = Math.hypot(x, z); return { az: deg(Math.atan2(x, z)) + 14 * r.hand, el: 6, far: 5.4, look: mix(v(0, 0.2, 0), v(-x, 2.9 - HUB - d.y, -z), clamp(0.75 - l * 0.012, 0.4, 0.7)), fov: clamp(66 - l * 1.3, 40, 60), time: 0.5 }; }
  // Something moves inside it. From behind Dante, near the ground, with the whole of it before him.
  if (a?.kind === 'roll') { const x = d.x - g.p.x, z = d.z - g.p.z; return { az: deg(Math.atan2(x, z)) + 16, el: 6, far: 5.4, look: mix(v(0, 0.3, 0), v(-x, 2.2, -z), 0.16), fov: 58, time: 0.5 }; }
  // It splits. From behind Dante and a little to one side, near the ground, in towards it; and back again, as what was in it stands up.
  if (a?.kind === 'birth' && a.t < 2.55) { const near = S(a.t / 0.62) * (1 - S((a.t - 0.62) / 0.35)), up = S((a.t - 0.6) / 1.3), z = d.z - g.p.z, x = d.x - g.p.x; return { az: deg(Math.atan2(x, z)) + lerp(16, 24, up), el: lerp(5, 2, up), far: lerp(5.2 - 1.3 * near, 7, up), look: mix(v(0, 0.2, 0), v(-x, lerp(2, 4, up), -z), 0.2), fov: lerp(56 - 6 * near, 68, up), time: 0.4 }; }
  if (g.carry?.id === 'flung' && !a?.mark) { const w = off(g.p, g.yaw, 2.6, 5, 0), m = mark(d, v(w.x, 5.5, w.z), mix(breast, v(g.p.x, 3, g.p.z), 0.12), 60, 0.4); return { ...m, far: clamp(m.far, 4.5, 8) }; }
  // Behind the horn he hangs on and above the walls, so that the next one is seen coming, over him.
  if (a?.mark === 'horned') { const t = S(a.t / K.horned.hold), h = (d.x - g.p.x) * Math.cos(g.yaw) - (d.z - g.p.z) * Math.sin(g.yaw) < 0 ? -1 : 1; return by(lerp(-0.9, -0.4, t), 3.9 * h, lerp(2.3, 1.7, t), 0.9, lerp(56, 62, t), 0.3); }
  // From the side of the horn he has left: the eye, the horn and the fist in one line, and Dante hanging out of it.
  if (a?.mark === 'held') { const t = a.t / K.grab.hold; return by(lerp(2.4, 2, t), lerp(-3, -2.6, t), 0.2, 1.2, lerp(60, 50, t), 0.35); }
  // Wedged between him and the stone no lens can follow Dante about, so it stands off on the side away from the head, which hangs over him, open-mouthed, and the horn goes past him into the stone.
  if (a?.kind === 'stuck' || a?.kind === 'unhorn') { const end = a.kind === 'unhorn', k = S(a.t / (end ? 0.6 : 4)), H = g.head, side = (H.x - g.p.x) * Math.cos(g.yaw) - (H.z - g.p.z) * Math.sin(g.yaw) < 0 ? 1 : -1, m = by(end ? lerp(-0.4, -1.4, k) : lerp(-0.9, -0.4, k), (end ? lerp(7.6, 8.6, k) : lerp(8.8, 8.7, k)) * side, 1.7, 1.4, 52, 0.45); m.look = mix(v(0, 1.3 - HUB, 0), v(H.x - d.x, 3.4 - d.y - HUB, H.z - d.z), end ? 0.5 : 0.55); return m; }
  // It comes up out of the ground: from the edge of the court and above it, all of it, with the two of them in the middle.
  if (g.phase === 'maze' && g.risen > 0.52 && g.risen < 0.98) { const u = (g.risen - 0.5) * 2, l = Math.hypot(d.x, d.z), x = l > 3 ? d.x / l : 0, z = l > 3 ? d.z / l : 1, R = Math.min(A.court.half - 1, Math.max(l + 7, 14)); return mark(d, v(x * R - z * lerp(5, 2, u), lerp(8.6, 10, u), z * R + x * lerp(5, 2, u)), mix(v(d.x, 1, d.z), v(0, 0.5, 0), clamp(0.5 + (l - 10) / 20, 0.5, 1)), 72, 0.55); }
  if (g.phase === 'slide') return down(g, d, r);
  return null;
}
/** The way down is always ahead of the lens, or the feet would lose it. What comes after Dante is let into the picture from behind: the lens goes back past his shoulder, on the other side of Dante, until his horns are between them. */
function down(g: Asterion, d: V3, r: Rig): Mark | null {
  const a = g.act, u = alongOf(d), back = deg(wayYaw(Math.max(0, u))), lean = clamp((d.x - wayAt(u).x) - g.lane, -3, 3);
  if (a?.kind === 'bound' && a.t > K.bound.crouch - 0.1) {
    // Over Dante's head. The lens stays low at his back, takes the belly as it goes by above, and has the whole of him come down in the way ahead.
    const s = g.lane > 0 ? -1 : 1, ug = alongOf(g.p), n = wayAt(u + 2.5), w = S((ug - u + 1.6) / 2.6); return { az: back + 12 * s, el: 8, far: 4.2, look: mix(v(n.x - d.x, 0.2, n.z - d.z), v(g.p.x - d.x, Math.min(g.p.y - d.y, 3.4) + 2.7, g.p.z - d.z), 0.6 * w), fov: 70, time: 0.3 };
  }
  // He springs from this island to the next, over Dante and away. The lens goes round with him, but with Dante in the middle of it.
  if (a?.kind === 'spring') { const q = wayAt(u + 5), k = S(a.t / 1.2); return { az: back + 10 * r.hand, el: 13, far: 6.8, look: v((q.x - d.x) * 0.3 * k, 0.7, (q.z - d.z) * 0.3 * k), fov: 70, time: 0.42 }; }
  const near = a?.kind === 'lunge' || a?.kind === 'bound', out = g.pt < VISTA, show = out || near || LOOKS.some(l => u > l && u < l + 2); if (!show) return null;
  if (r.op.rest > 0.2) r.hand = lean >= 0 ? 1 : -1; const q = wayAt(u + 2.4); return { az: back + lerp(6, 27, S((u - 2) / 3)) * r.hand, el: lerp(22, 17, S((u - 3.4) / 4)), far: lerp(4, 9, S((u - 3.2) / 4)), look: v((q.x - d.x) * 0.45, near ? 0.5 : 0.9, (q.z - d.z) * 0.45), fov: 52, time: out ? 0.5 : 0.36 };
}
function hint(g: Asterion, d: V3): CameraHint | null {
  const a = g.act, head = g.head;
  // On an island with him: both of them, the edges, and the fire past the edges.
  if (g.phase === 'slide' && a?.kind === 'rush') { const s = a.roll > 0.5 ? 0.62 : -0.62, c = Math.cos(s), n = Math.sin(s), x = g.p.x - d.x, z = g.p.z - d.z; return { dist: 8.4, height: 2.6, fov: 78, look: g.world(v(d.x + x * c - z * n, g.p.y + 1.6, d.z + x * n + z * c)) }; } // He runs at Dante; the lens has stepped out of his road.
  if (g.phase === 'slide' && (g.duel || g.waits !== null || a?.kind === 'spring')) return { dist: g.waits !== null || a?.kind === 'spring' ? 7 : 8.2, height: 1.9, fov: 74, look: g.world(v(g.p.x, g.p.y + 2, g.p.z)) };
  if (g.phase === 'slide') { const u = alongOf(d), hot = a?.kind === 'lunge' || a?.kind === 'bound', q = wayAt(Math.min(STEPS.length, u + 5)); return { dist: hot ? 7.4 : 5.6, height: hot ? 2.6 : 1.7, fov: hot ? 80 : 74, look: g.world(v(q.x, q.y + 1, q.z)) }; }
  if (g.phase === 'cow' && g.cow.burst < 1) { const u = a?.kind === 'birth' ? a.t / 3 : 0; return { dist: lerp(6.4, 7.6, u), height: lerp(-0.4, 0, u), fov: lerp(58, 72, S(u)), look: g.world(v(g.p.x, lerp(2.5, 4, u), g.p.z)) }; }
  if (g.phase === 'fists') {
    // Not straight behind Dante but a third of a quarter turn round from it, towards the open court, so that the two of them stand side by side; and high enough to see him over a slab.
    const big = g.stage, x = g.p.x - d.x, z = g.p.z - d.z, l = Math.hypot(x, z) || 1, t = g.swing = swing(d, x / l, z / l, g.swing), c = Math.cos(t), n = Math.sin(t);
    return { dist: 10.6 - big * 0.3, height: 2, fov: 72 - big, look: g.world(v(d.x + x * c - z * n, 1.5, d.z + x * n + z * c)) };
  }
  if (a?.kind === 'fury') return { dist: 6.8, height: -0.3, fov: 58, look: g.world(head) };
  const heap = heaps(g, d);
  if (a?.kind === 'tear') return { dist: 9, height: 2.4, fov: 78, look: g.world(v(g.p.x, 3.4, g.p.z)) };
  if (g.heard.hidden && hdist(d, g.p) > 7) return { dist: 6.4, height: lerp(0.5, 2.6, heap), fov: 72 };
  // Seen at last, across a cell, among the condemned: the lens leans in to him.
  if (a?.kind === 'roam' || a?.kind === 'feed') return { dist: 7, height: lerp(0.6, 2.8, heap), fov: 62, look: g.world(v(g.p.x, 2.4, g.p.z)) };
  const run = g.speed > 8; return { dist: lerp(run ? 8.6 : 7.4, 6, heap), height: lerp(run ? 0.4 : 0.6, 2.5, heap), fov: lerp(run ? 80 : 73, 64, heap), look: g.world(v(g.p.x, lerp(2.8, 2, heap), g.p.z)) };
}

/** Metres the lens can go back from Dante along a way before it comes to a pier or the edge of the court. */
const clear = (d: V3, x: number, z: number, k = A.court.half - 2) => { let s = 11; for (const [p, q] of [[d.x, x], [d.z, z]]) if (Math.abs(q) > 0.01) s = Math.min(s, (Math.sign(q) * k - p) / q); for (const { p } of PIERS) { const a = p.x - d.x, b = p.z - d.z, t = a * x + b * z; if (t > 0 && Math.abs(a * z - b * x) < A.pier.half * 1.42 + 0.7) s = Math.min(s, t - A.pier.half - 0.7); } return Math.max(0, s); };
/** Which way round to stand: where there is most room, and there it stays until another way is much better. */
function swing(d: V3, x: number, z: number, now: number) { const worth = (t: number) => { const c = Math.cos(t), n = Math.sin(t); return clear(d, -(x * c - z * n), -(x * n + z * c)) - Math.abs(t) * 2.4; }; let best = now, b = worth(now) + 2; for (const t of [0.4, -0.4, 0.75, -0.75, 1.1, -1.1]) if (worth(t) > b) { b = worth(t); best = t; } return best; }
/** How far out from under him Dante is drawn while they fight it out: ahead of the beast, and to the beast's right, metres. For each step of `bout`. */
export const STAND: [number, number][] = [[0.6, -0.6], [0.6, -0.6], [1, -0.4], [0.7, -2.3], [0.7, -2.3]];

function ride(g: Asterion, d: V3): Mark {
  const R = g.ride!, B = RIDES[R.id][R.step], u = clamp(R.t / B.dur, 0, 1), go = R.go ? S(u) : 0, q = R.side, w = 0.5 + 0.5 * Math.min(1, R.t * 4), by = beside(g, d);
  if (R.id === 'neck') {
    // Low and square to them both as he goes over the horns. From there once round behind his back, nearer for every blow and off again with every buck: the red of him, the horn over it, and the court swinging by beyond. It comes out on the other side, before the head, where he will be thrown.
    switch (R.step) {
      case 0: return by(lerp(0.4, -0.8, u), 3.8 * q, 0.3, 0.9, 56, 0.4);
      case 1: return by(-1.9, 2.9 * q, 1.3, 1.1, 58, 0.45);
      case 2: return by(lerp(-2.6, -2.1, w * go), 2.1 * q, lerp(1.8, 1.5, go), 0.8, lerp(58, 49, go), 0.45);
      case 3: return by(-3.5, 0.3 * q, 1.8, 1, 60, 0.5, { way: q as 1 | -1 });
      case 4: return by(lerp(-2.2, -1.5, w * go), -2.6 * q, lerp(1.7, 1.3, go), 0.8, lerp(58, 45, go), 0.45, { way: q as 1 | -1 });
      case 5: return by(-2, -2.6 * q, 2.3, 0.7, lerp(58, 48, go), 0.45);
      default: { const m = by(lerp(0.6, 3.6, S(u)), -4.4 * q, 0.9, 1, 60, 0.4); m.look = mix(m.look, v(g.p.x - d.x, 2.6 - d.y, g.p.z - d.z), 0.3 * S(u * 1.6)); return m; }
    }
  }
  if (R.id === 'bout') {
    // Outside his left arm, low, along the one horn and up into the jaw. Dante stands a step out from under him (see STAND), and the lens goes with his body wherever it is pulled.
    switch (R.step) {
      case 0: return by(lerp(2.6, 2.2, u), -2.6, 1.2, 1.35, 64, 0.45);
      case 1: return by(lerp(2.3, 2, w * go), lerp(-2.4, -2.1, w * go), 0.95, lerp(1.15, 1.3, go), lerp(63, 55, go), 0.4);
      case 2: return by(1.2, lerp(-3.1, -2.8, w * go), 0.85, lerp(1.3, 1.5, go), lerp(62, 54, go), 0.45);
      // His face, the place, the point and both of Dante's hands: from the seizing of the horn, up with them as he rears, until it has gone in. Then it gives ground.
      case 3: case 4: { const k = R.step === 4 ? S((R.t - 0.75) / 0.7) : 0, m = by(lerp(2.1, 3.6, k), lerp(-3, -3.8, k), lerp(0.9, 1.2, k), 1.2, lerp(50, 58, k), 0.45), o = off(v(0, 0, 0), g.yaw, -0.3, lerp(0.35, 0.2, k), 0); m.look = v(o.x, lerp(1.4, 1.1, k) - HUB, o.z); return m; }
    }
    // He is thrown past the lens, which has all of it, the beast and the arm that threw him; and then goes round after him, and out through the gate at his heels.
    const s = d.x > 0 ? -1 : 1, past = d.z < 5.5 - A.court.half || R.t > 0.5, out = S((-A.court.half - 7 - d.z) / 4); return past ? { az: 5 * s, el: lerp(10, 20, out), far: lerp(3, 4, out), look: v(0, 0.2, -0.8), fov: 66, time: 0.2 } : { az: 180 - 34 * s, el: 6, far: 5.2, look: v((g.p.x - d.x) * 0.22, 0.8, (g.p.z - d.z) * 0.22), fov: 62, time: 0.36 };
  }
  // On the lip. Off the way with him and round to the side of the horn he will have; in, while they pull; and as it breaks, up over the edge after what goes down. Then in again, low, to him who gets up with it.
  if (R.step === 0) { const k = S((R.t - 0.05) / 0.6); return { az: lerp(0, -112, k), el: lerp(16, 9, k), far: lerp(6, 4.9, k), look: mix(v(0, 0.2, 0), v(g.p.x - d.x, 1.2, PASSAGE.p.z + 5 - d.z), 0.3 * k), fov: 62, time: 0.34, way: -1 }; }
  if (R.step === 1) return { az: -118 - 10 * go, el: lerp(8, 4, go), far: lerp(4.4, 3.7, go), look: v(0.55, 0.35, 0.35), fov: lerp(58, 50, go), time: 0.4 };
  const over = S(R.t / 0.3) * (1 - S((R.t - 0.75) / 0.4)), up = S((R.t - 0.7) / 0.7), m = PASSAGE.p; return { az: lerp(-134, -34, up), el: lerp(lerp(8, 27, over), 9, up), far: lerp(lerp(4, 5.4, over), 4.6, up), look: mix(v(0, 0, 0), v(m.x - d.x, -1.4, m.z + 7 - d.z), 0.42 * over), fov: lerp(52, 60, over), time: 0.36, way: up > 0.05 ? 1 : -1 };
}
