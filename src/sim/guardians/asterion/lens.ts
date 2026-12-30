import type { V3 } from '../../types.ts';
import { angDiff, clamp, DT, hdist, lerp, v } from '../../math.ts';
import type { CameraHint } from '../types.ts';
import { HUB, mark, type Mark, Operator } from '../operator.ts';
import { K, RIDES, type Asterion } from '../asterion.ts';
import { A, alongOf, PASSAGE, PIERS, WALLS, wayAt, wayYaw } from './plan.ts';

/** Where the camera stands. One operator has the picture for the whole of the fight and walks with it from mark to mark (see `operator.ts`): in play it holds the two of them, and the stick leans it round Dante; in the Labyrinth it does not say where the bull is, which is for the ear. From the first creak of the cow to the horn in his hand there is not one cut. */
const S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
/** `f` metres before him, `x` to his right, `y` up. */
const off = (p: V3, yaw: number, f: number, x: number, y: number) => { const c = Math.cos(yaw), s = Math.sin(yaw); return v(p.x + x * c - f * s, p.y + y, p.z - x * s - f * c); };
/** Seconds given to him as he comes out on to the mountain after Dante. Nothing falls until after. */
const VISTA = 1.5;
/** Slabs where nothing is in the way for a while. */ const LOOKS = [33, 41];

/** How much broken wall lies about Dante, 0 to 1. Over it the lens looks down, or a heap of it hides him. */
function heaps(g: Asterion, d: V3) { let k = 0; for (const s of g.walls.values()) if (s.broken) k += clamp(1.7 - hdist(s.broken.at, d) / 6, 0, 1) * 0.7; return S(k); }
interface Rig { op: Operator; /** Which way round to stand where the court ends, degrees. */ round: number; /** On which side of Dante the lens goes back past the beast. */ hand: 1 | -1;
  /** In play: the way from the bull to Dante, as far as the lens has taken it in, and how far round from it the lens stands, degrees; how much of him there is to show, 0 to 1; and where Dante was. */ line: number; aside: number; sees: number; was: V3;
  /** With fists: which way round it is going, 1 or -1; how far it leans in, and how far it has drawn off, 0 to 1. While the walls come up: how high it is, 0 to 1. */ way: number; push: number; wide: number; high: number; /** Chase: how much more room the bull asks for, 0 to 1: the lens stands further off. */ need: number }
const rigs = new WeakMap<Asterion, Rig>(), deg = (a: number) => a * 180 / Math.PI, rad = (a: number) => a * Math.PI / 180, turnBy = (to: number, from: number) => deg(angDiff(rad(to), rad(from)));
/** `at`: where Dante is, in the world. Called once in every tick. */
export function lens(g: Asterion, at: V3): CameraHint | null {
  let r = rigs.get(g); if (!r) rigs.set(g, r = { op: new Operator(), round: 0, hand: 1, line: 0, aside: 0, sees: 0, was: g.mine(at), way: 1, push: 0, wide: 0, high: 0, need: 0 }); const shore = g.phase === 'won' && g.taken > 0 && g.pt < 14; if (!shore && (g.won || g.phase === 'sleep' || g.phase === 'won')) { r.op.drop(); return null; }
  const d = g.mine(at), O = r.op, m = shore ? ledge(g) : staged(g, d, r); O.rest += DT; if (m) { O.rest = 0; r.line = O.live ? O.side : m.az; r.aside = 0; }
  const ground = g.phase === 'slide' && !g.ride ? Math.max(g.floorAt(d), wayAt(alongOf(d)).y) + 0.6 : shore || g.ride?.id === 'taken' ? PASSAGE.p.y + 0.35 : g.ride?.id === 'bout' && g.gate ? -9 : 0.5, q = m ? stone(g, d, m, r) : both(g, d, r); r.was = d;
  const c = O.carry(d, q, null, ground); if (g.gate || g.ride?.id === 'bout' && g.ride.step > 4) gateway(c.eye, d.x); return { shot: { eye: g.world(c.eye), at: g.world(c.at), fov: c.fov, cut: 0, rider: !!g.ride, play: m ? undefined : { free: r.sees < 0.5 } } };
}

/** The ruins of the first court, as the lens has to go round them: three posts in each. */ const RUINS = WALLS.filter(w => w.of === 'ruin').flatMap(w => [-0.36, 0, 0.36].map(k => ({ id: w.id, p: v(w.p.x + Math.cos(w.yaw) * w.w * k, 0, w.p.z - Math.sin(w.yaw) * w.w * k) })));
/** How high in the picture Dante stands, 0 to 1, when there is room: more where he fights with his hands, and on the mountain. */ const TALL = { court: 0.22, fists: 0.3, slide: 0.29 };
/** Fists: the first half of a blow, till it lands, and what is left of it after. */ const JAB = new Set(['straight', 'hook', 'headbutt', 'backhandL', 'backhandR']);
/** Play. Dante at the foot of the picture, a fifth of it tall, and the whole of the bull beyond him with air over his horns: always the two of them, whichever way they turn. The lens stands behind Dante and well to one side, so that neither is in front of the other, and what is between it and them thins out (`gap` in the picture's own stuff). When he goes past Dante it is the side that changes and not the lens: it is already half round. */
function both(g: Asterion, d: V3, r: Rig): Mark {
  const a = g.act, O = r.op, slide = g.phase === 'slide', cow = g.phase === 'cow' && g.cow.burst < 1, H = cow ? v(g.p.x, 4, g.p.z) : g.head, c = mix(g.p, H, 0.4), x = d.x - c.x, z = d.z - c.z, l = Math.hypot(x, z), first = !O.live, was = first ? deg(Math.atan2(x, z)) : O.side;
  const hid = g.heard.hidden && hdist(d, g.p) > 7 && !cow; r.sees = first ? +!hid : clamp(r.sees + (hid ? -DT / 0.7 : DT / 0.35), 0, 1); const sees = S(r.sees);
  // The line of the fight. Under his belly it has none, and the lens keeps the one it had. When he is behind stone it goes round after the sound of him, slower: the wall is in the picture that he will come through.
  if (first) r.line = was; else if (hid) r.line += clamp(turnBy(deg(Math.atan2(x, z)), r.line) * 0.05, -0.8, 0.8); else r.line += turnBy(deg(Math.atan2(x, z)), r.line) * lerp(0.015, 0.3, S((l - 0.7) / 2.4));
  const fists = g.phase === 'fists', blow = fists && a && a.dur === 0 ? a : null; r.high += ((g.phase === 'maze' && g.risen < 1 ? 1 : 0) - r.high) * DT * (g.risen < 1 ? 2.6 : 2.2); const rise = S(r.high * 1.15);
  r.push += ((blow && JAB.has(blow.kind) && !(blow.hit && g.clip.t > 1) ? 1 : fists && a?.kind === 'open' ? 0.7 : 0) - r.push) * DT * 6; r.wide += ((blow?.kind === 'slam' && !(blow.hit && g.clip.t > 1.5) ? 1 : 0) - r.wide) * DT * 5;
  const chase = slide && !g.duel && g.waits === null && a?.kind !== 'rush' && a?.kind !== 'spring', u = alongOf(d), back = deg(wayYaw(Math.max(0, u))), after = chase ? S((22 - l) / 4) * sees : 0; let el = chase ? 13 : slide ? 14 : fists ? 3 + 9 * r.wide - 2 * r.push : lerp(6.5 + (g.phase === 'maze' ? 3 : 0) + 4 * heaps(g, d), /* over the walls as they come up, and the maze is a maze */ 50, rise); const want = chase ? lerp(6.4, 5.6 + 1.2 * r.need, after) : slide ? 6.8 : fists ? 5.5 - 1.1 * r.push + 2.3 * r.wide : lerp(7.3, 11, rise);
  const H0 = A.court.half - 0.7, room = (az: number) => { if (slide) return 99; const s = Math.sin(rad(az)), q = Math.cos(rad(az)); return Math.max(0, Math.min(Math.abs(s) > 0.01 ? (Math.sign(s) * H0 - d.x) / s : 99, Math.abs(q) > 0.01 ? (Math.sign(q) * H0 - d.z) / q : 99)); };
  const line = chase ? back : r.line, pref = chase ? lerp(16, 78, after) : a?.kind === 'charge' || /* the head hangs over Dante and the horn goes past him into the stone: from the side */ a?.kind === 'stuck' || a?.kind === 'unhorn' || a?.kind === 'rush' || a?.kind === 'roam' ? 55 : l < 4 ? 44 : 32;
  // A pier too thick to see through whole, or a ruin of the first court, stands before neither of them, if it can be helped.
  const piers: { p: V3 }[] = slide ? [] : g.phase === 'cow' ? RUINS.filter(w => !g.walls.get(w.id)!.broken) : PIERS.filter(p => g.piers.get(p.id)!.up > 0.2), barred = (az: number) => { const R = Math.min(room(az), want), ex = d.x + Math.sin(rad(az)) * R, ez = d.z + Math.cos(rad(az)) * R; let k = 0; for (const { p } of piers) for (const [q, w] of [[d, 1], [c, 0.7]] as const) { const sx = ex - q.x, sz = ez - q.z, u = clamp(((p.x - q.x) * sx + (p.z - q.z) * sz) / (sx * sx + sz * sz), 0, 1); k += w * S((2.3 - Math.hypot(q.x + sx * u - p.x, q.z + sz * u - p.z)) / 0.9); } return k; };
  /* nor does one stand up the middle of the picture behind them, if it can be put at the side */ const mast = (az: number) => { const R = Math.min(room(az), want), ex = d.x + Math.sin(rad(az)) * R, ez = d.z + Math.cos(rad(az)) * R, m = Math.atan2(lerp(d.x, c.x, 0.4) - ex, lerp(d.z, c.z, 0.4) - ez); let k = 0; if (g.phase === 'maze' || g.phase === 'horns') for (const { p } of piers) { const l = Math.hypot(p.x - ex, p.z - ez); k += S((0.5 - Math.abs(angDiff(Math.atan2(p.x - ex, p.z - ez), m))) / 0.35) * clamp(12 / l - 0.45, 0, 1); } return k; };
  const worth = (o: number) => Math.min(room(line + o), want) * (g.phase === 'maze' && g.risen < 1 ? 0.25 : 1.7) - barred(line + o) * 5 - mast(line + o) * 4.5 - Math.abs(Math.abs(o) - pref) * 0.05 - Math.max(0, Math.abs(o) - 58) * (g.phase === 'maze' && g.risen < 1 ? 0.3 : 0.055) - Math.abs(turnBy(line + o, was)) * 0.016 + (o === r.aside ? 1 : 0);
  if (fists) { // It goes round with the exchange, always moving, quickest where Dante would stand before his shins; and the other way when there is stone.
    const o = r.aside, on = o + r.way * 14; if (Math.abs(o) > 66 && o * r.way > 0 || barred(line + on) > barred(line + o) + 0.25 || room(line + on) < 4 && room(line + on) < room(line + o)) r.way = -r.way; r.aside = clamp(o + r.way * DT * ((blow && !blow.hit ? 21 : a?.kind === 'open' ? 15 : 9) + 30 * S(1 - Math.abs(o) / 30)), -80, 80);
  }
  let top = worth(r.aside); for (const o of fists ? [] : chase ? [16, -16, 78, -78] : [32, -32, 55, -55, 80, -80, 110, -110, /* Dante in a corner */ 135, -135, 160, -160]) if (worth(o) > top) { top = worth(o); r.aside = o; }
  let az = line + r.aside, out = Math.max(2.4, Math.min(want, room(az)));
  /* As the maze comes up and Dante has the cliff at his back, it goes up over the edge of it, square to the rock, and looks out over him: along the rock, or from the corner, half the picture would be cliff. */ const nx = Math.sign(d.x) * S((Math.abs(d.x) - H0 + 7) / 5), nz = Math.sign(d.z) * S((Math.abs(d.z) - H0 + 7) / 5), edge = Math.min(1, Math.hypot(nx, nz)), over = edge * rise, /* Down again, and he is still in the corner: it comes down close behind him, near the ground, and looks up past his shoulder: from above it would have to choose between Dante's feet and the horns. */ rock = (g.phase === 'maze' || g.phase === 'horns') ? edge * (1 - rise) * S((4 - room(az)) / 2) : 0, by = Math.max(over, rock); if (by > 0) { az += turnBy(deg(Math.atan2(nx, nz)), az) * by; out = lerp(out, 3, by); }
  /* With the cliff at Dante's back it goes up it, and looks out over him. */ { const up = Math.max(rise, g.phase === 'maze' || g.phase === 'horns' ? S((4 - room(az)) / 2) * (1 - rock) : 0); el = lerp(el, 5, rock); el = lerp(el, Math.max(el, Math.min(76 + 8 * over, deg(Math.atan2(lerp(5.2, 12.5 + 1.5 * over, rise), out)))), up); } const far = out / Math.cos(rad(el)); let fov = clamp(2 * deg(Math.atan(0.9 / TALL[fists ? 'fists' : slide ? 'slide' : 'court'] / far)), 50 + 8 * over, 72);
  // What it looks at is found from where it stands now, not from where it is going: in the middle of a turn, too, they are both in the picture.
  /* Going up and coming down again it is also found from how high it stands now. */ const up = S(r.high * 5) * (first ? 0 : 1), eh = rad(lerp(el, O.height, up)), ef = lerp(far, O.reach, up), eo = lerp(out, Math.cos(eh) * ef, up);
  const e = v(d.x + Math.sin(rad(was)) * eo, d.y + HUB + Math.sin(eh) * ef, d.z + Math.cos(rad(was)) * eo), D = Math.hypot(d.x - e.x, d.z - e.z), ux = (d.x - e.x) / D, uz = (d.z - e.z) / D, near = cow ? 1 : g.phase === 'maze' ? S((30 - l) / 6) : S(((chase ? 24 : 17) - l) / 4) * sees, bx = c.x - e.x, bz = c.z - e.z, side = Math.atan2(ux * bz - uz * bx, bx * ux + bz * uz), feet = Math.atan2(d.y - e.y, D);
  const horn = Math.atan2(H.y + (g.stance === 'four' ? 1.7 : fists ? 2.1 : 1.6) - e.y, Math.max(2.5, Math.hypot(H.x - e.x, H.z - e.z))); let hv = rad(fov / 2); const whole = (horn - feet) / 1.72; if (whole > hv) { fov = lerp(fov, Math.min(76, deg(whole) * 2), near); hv = rad(fov / 2); }
  /* Coming after Dante he is whole in the picture, from the horns to the croup: Dante stands at one edge, the far end of the bull at the other, and the glass is as wide as that. */ let mid = 0, ask = 0; if (chase) { const L = Math.hypot(g.p.x - e.x, g.p.z - e.z), s0 = Math.atan2(ux * (g.p.z - e.z) - uz * (g.p.x - e.x), (g.p.x - e.x) * ux + (g.p.z - e.z) * uz), f = angDiff(Math.atan2(g.p.x - e.x, g.p.z - e.z), g.yaw), end = Math.abs(s0) + Math.atan2(4.2 * Math.abs(Math.sin(f)) + 1.7, Math.max(3, L)), man = 0.16, hw = Math.min(1.02, (end + man) / 2 * 1.06); mid = Math.sign(s0) * Math.max(0, end - man) / 2; ask = S(((end + man) / 2 - 0.72) / 0.22) * after; if (hw > Math.atan(Math.tan(hv) * 16 / 9)) { fov = lerp(fov, Math.min(80, 2 * deg(Math.atan(Math.tan(hw) * 9 / 16))), after); hv = rad(fov / 2); } }
  r.need += (ask - r.need) * DT * 3; const hh = Math.atan(Math.tan(hv) * 16 / 9), b = Math.abs(side), low = Math.min(feet + 0.78 * hv, 0.1), tilt = Math.min(Math.max(low, lerp(low, horn - 0.88 * hv, near)), Math.max(feet + lerp(0.9, 0.8, up) * hv, /* his horns before anything but Dante's feet */ Math.min(feet + lerp(0.9, 0.85, up) * hv, horn - 0.8 * hv))), yaw = chase ? clamp(mid, -0.8 * hh, 0.8 * hh) * near : Math.sign(side) * clamp(Math.max(0.5 * b, b - 0.66 * hh), 0, 0.56 * hh) * near, w = wayAt(u + 4), lead = chase ? (1 - after) * clamp(Math.atan2(ux * (w.z - e.z) - uz * (w.x - e.x), (w.x - e.x) * ux + (w.z - e.z) * uz), -0.35, 0.35) * 0.6 : 0;
  const q = yaw + lead, cs = Math.cos(q), sn = Math.sin(q); return { az, el, far, look: v(e.x + (ux * cs - uz * sn) * D - d.x, e.y + Math.tan(tilt) * D - d.y - HUB, e.z + (uz * cs + ux * sn) * D - d.z), fov, /* out of a staged shot it is in no hurry */ time: (rise > 0.05 ? 0.75 : hid ? 0.7 : fists ? 0.36 : 0.47) + 0.5 * S(1 - O.rest / 1.4), turn: 0.22 };
}
/** It is over. Close at his back through the throat of the rock, and out; past his shoulder, and up, and on, without coming to rest: he gets smaller against the river and the river gets wider. */
function ledge(g: Asterion): Mark { const t = g.pt, a = S((t - 1.6) / 9.5), b = S((t - 0.3) / 3), c = S((t - 2.4) / 10); return { az: lerp(0, 22, a), el: lerp(lerp(6, 9, b), 19, c), far: lerp(lerp(4.6, 4, b), 6, c), look: v(-1.6 * a, lerp(0.35, -0.2, c), lerp(-1.2, -9, b)), fov: lerp(52, 62, a), time: 0.8 }; }
/** The gate is as wide as the two pillars in it leave free. The lens goes through on the side where he does not. */
const gateway = (e: V3, x: number) => { const C = -A.court.half, k = S((e.z - C + 6.5) / 3) * S((C + 6.5 - e.z) / 6), s = x > 0 ? -1 : 1; if (k > 0) { e.x = lerp(e.x, clamp(e.x, Math.min(0, s * 1.2), Math.max(0, s * 1.2)), k); e.y = lerp(e.y, clamp(e.y, 1.2, 3.2), k); } };
/** No nearer the wall of the court than a metre: round to the side that is open, or closer. What stands in the court thins out before the lens. */
function stone(g: Asterion, d: V3, m: Mark, r: Rig): Mark {
  if (g.phase === 'slide' || g.gate || g.act?.kind === 'wake') return m; const out = m.far * Math.cos(m.el * Math.PI / 180), room = (o: number) => { const a = (m.az + o) * Math.PI / 180; return clear(d, Math.sin(a), Math.cos(a), A.court.half - 0.6); }, need = Math.min(out, 3);
  if (room(r.round) < need || r.round && room(0) > out + 0.5) { let best = 0, top = -1e9; for (const o of [0, 20, -20, 40, -40, 60, -60, 85, -85]) { const k = Math.min(room(o), out) * 2 - Math.abs(o) * 0.035 - Math.abs(o - r.round) * 0.03; if (k > top) { top = k; best = o; } } r.round = best; }
  const k = Math.min(1, Math.max(2.2, room(r.round)) / out); return { ...m, az: m.az + r.round, far: m.far * k, look: v(m.look.x * k, m.look.y, m.look.z * k) };
}

/** Given from Dante in the beast's heading: ahead of him, to his right, up; and how high on Dante it looks. Within 4.6 m at 60 degrees he has a third of the picture. */
const beside = (g: Asterion, d: V3) => (f: number, x: number, y: number, ly: number, fov: number, time: number, o: Partial<Mark> = {}): Mark => { const e = off(v(d.x, d.y + y, d.z), g.yaw, f, x, 0); return mark(d, e, v(d.x, d.y + ly, d.z), fov, time, o); };
/** Before the cow. Dante has the court's own wall at his back, so the lens goes with him along the foot of it, on the side he runs to: far enough round to have three metres, and turned so that he is in one half of the picture and she in the other. */
const along = (g: Asterion, d: V3, aside: number, far: number, y: number) => { const h = d.x < -1 ? -1 : 1, wall = A.court.half - 0.65 - d.z, turn = Math.max(h * deg(Math.atan2(d.x - g.p.x, d.z - g.p.z)) + aside, wall < 3.1 ? deg(Math.acos(clamp(wall / 3.1, 0, 1))) : -180), az = h * turn, sx = Math.sin(rad(az)), sz = Math.cos(rad(az)), R = Math.min(far, sz > 0.01 ? wall / sz : 99), a = Math.atan2(-sx, -sz), b = a + 0.5 * angDiff(Math.atan2(g.p.x - d.x - sx * R, g.p.z - d.z - sz * R), a); return { az, far: R, look: v(sx * R + Math.sin(b) * R, y, sz * R + Math.cos(b) * R) }; };
/** What has to be staged, if anything. */
function staged(g: Asterion, d: V3, r: Rig): Mark | null {
  const a = g.act, by = beside(g, d), breast = v(d.x, d.y + 1.2, d.z); if (g.ride) return ride(g, d);
  // Over Dante's shoulder, close, for behind him the gorge is falling shut; along the ground to what lies on the edge of the chasm; and in, with a long glass, until the arm and the teeth fill the picture past his hood.
  if (a?.kind === 'wake') { const x = d.x - g.p.x, z = d.z - g.p.z, near = S((a.t - 0.6) / 1.2) * (1 - S((a.t - K.wake.go + 0.1) / 0.6)); return { az: deg(Math.atan2(x, z)) + lerp(-26, -14, near), el: lerp(6, 8, near), far: 1.95, look: mix(v(0, 0.3, 0), v(-x, lerp(1.6, 3, near) - HUB, -z), lerp(0.8, 0.97, near)), fov: lerp(56, 19.5, near), time: 0.32, turn: 0.4 }; }
  // He has his death blow. Dante on his feet before the lens, and beyond him all of that, going from side to side.
  if (a?.kind === 'mortal') { const x = d.x - g.p.x, z = d.z - g.p.z, l = Math.hypot(x, z); return { az: deg(Math.atan2(x, z)) + 14 * r.hand, el: 6, far: 5.4, look: mix(v(0, 0.2, 0), v(-x, 2.9 - HUB - d.y, -z), clamp(0.75 - l * 0.012, 0.4, 0.7)), fov: clamp(66 - l * 1.3, 40, 60), time: 0.5 }; }
  // Something moves inside it. From behind Dante, near the ground, with the whole of it before him.
  if (a?.kind === 'roll') return { ...along(g, d, 16, 5.4, 0.6), el: 6, fov: 60, time: 0.5 };
  // It splits. From behind Dante and a little to one side, near the ground, in towards it; and back again, as what was in it stands up.
  if (a?.kind === 'birth' && a.t < 2.55) { const near = S(a.t / 0.62) * (1 - S((a.t - 0.62) / 0.35)), up = S((a.t - 0.6) / 1.3); return { ...along(g, d, lerp(16, 24, up), lerp(5.2 - 1.3 * near, 7, up), lerp(0.5, 1, up)), el: lerp(5, 2, up), fov: lerp(58 - 4 * near, 68, up), time: 0.4 }; }
  if (g.carry?.id === 'flung' && !a?.mark) { const w = off(g.p, g.yaw, 2.6, 5, 0), m = mark(d, v(w.x, 5.5, w.z), mix(breast, v(g.p.x, 3, g.p.z), 0.12), 60, 0.4); return { ...m, far: clamp(m.far, 4.5, 8) }; }
  // Behind the horn he hangs on and above the walls, so that the next one is seen coming, over him.
  if (a?.mark === 'horned') { const t = S(a.t / K.horned.hold), h = (d.x - g.p.x) * Math.cos(g.yaw) - (d.z - g.p.z) * Math.sin(g.yaw) < 0 ? -1 : 1; return by(lerp(-0.9, -0.4, t), 3.9 * h, lerp(2.3, 1.7, t), 0.9, lerp(56, 62, t), 0.3); }
  // From the side of the horn he has left: the eye, the horn and the fist in one line, and Dante hanging out of it.
  if (a?.mark === 'held') { const t = a.t / K.grab.hold; return by(lerp(2.4, 2, t), lerp(-3, -2.6, t), 0.2, 1.2, lerp(60, 50, t), 0.35); }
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
/** Metres the lens can go back from Dante along a way before it comes to the edge of the court. */
const clear = (d: V3, x: number, z: number, k: number) => { let s = 11; for (const [p, q] of [[d.x, x], [d.z, z]]) if (Math.abs(q) > 0.01) s = Math.min(s, (Math.sign(q) * k - p) / q); return Math.max(0, s); };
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
      case 0: return by(lerp(4.4, 3, u), lerp(-1.2, -2.2, u), lerp(1.5, 1.1, u), 1.35, 62, 0.4); // from before him, between the horns, while he goes in under them
      case 1: return by(lerp(2.3, 2, w * go), lerp(-2.4, -2.1, w * go), 0.95, lerp(1.15, 1.3, go), lerp(63, 55, go), 0.4);
      case 2: return by(1.2, lerp(-3.1, -2.8, w * go), 0.85, lerp(1.3, 1.5, go), lerp(62, 54, go), 0.45);
      // His face, the place, the point and both of Dante's hands: from the seizing of the horn, up with them as he rears, until it has gone in. Then it gives ground.
      case 3: case 4: { const k = R.step === 4 ? S((R.t - 0.75) / 0.7) : 0, m = by(lerp(2.1, 3.6, k), lerp(-3, -3.8, k), lerp(0.9, 1.2, k), 1.2, lerp(50, 58, k), 0.45), o = off(v(0, 0, 0), g.yaw, -0.3, lerp(0.35, 0.2, k), 0); m.look = v(o.x, lerp(1.4, 1.1, k) - HUB, o.z); return m; }
    }
    // He is thrown, away from the lens, which is left behind for a moment with the beast's breath on it; and then goes after him, and out through the gate at his heels.
    const s = d.x > 0 ? -1 : 1, out = S((-A.court.half - 7 - d.z) / 4), gone = S(R.t / 0.5); return { az: 9 * s, el: lerp(9, 20, out), far: lerp(lerp(4.6, 3.6, gone), 4, out), look: v(0, 0.2, -0.8), fov: 66, time: lerp(0.5, 0.2, gone) };
  }
  // On the lip. Off the way with him and round to the side of the horn he will have; in, while they pull; and as it breaks, up over the edge after what goes down. Then in again, low, to him who gets up with it.
  if (R.step === 0) { const k = S((R.t - 0.05) / 0.6); return { az: lerp(0, -112, k), el: lerp(16, 9, k), far: lerp(6, 4.9, k), look: mix(v(0, 0.2, 0), v(g.p.x - d.x, 1.2, PASSAGE.p.z + 5 - d.z), 0.3 * k), fov: 62, time: 0.34, way: -1 }; }
  if (R.step === 1) return { az: -118 - 10 * go, el: lerp(8, 4, go), far: lerp(4.4, 3.7, go), look: v(0.55, 0.35, 0.35), fov: lerp(58, 50, go), time: 0.4 };
  const over = S(R.t / 0.3) * (1 - S((R.t - 0.75) / 0.4)), up = S((R.t - 0.7) / 0.7), m = PASSAGE.p; return { az: lerp(-134, -34, up), el: lerp(lerp(8, 27, over), 9, up), far: lerp(lerp(4, 5.4, over), 4.6, up), look: mix(v(0, 0, 0), v(m.x - d.x, -1.4, m.z + 7 - d.z), 0.42 * over), fov: lerp(52, 60, over), time: 0.36, way: up > 0.05 ? 1 : -1 };
}
