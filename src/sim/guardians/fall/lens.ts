import type { V3 } from '../../types.ts';
import { clamp, DT, lerp, v } from '../../math.ts';
import type { GeryonFall } from '../geryon-fall.ts';
import type { CameraHint } from '../types.ts';
import { mark, play, type Mark } from '../operator.ts';
import { add, back, cross, F, mix, RIDES, S } from './plan.ts';

/** One take from the back of the beast to the foot of the rock. The lens falls with Dante, behind and above him, so that the fires below are in the picture and say how far it still is; it leaves that place only to show him what is coming. */
export function lens(g: GeryonFall, d: V3): CameraHint | null {
  if (g.phase === 'sleep' || g.phase === 'lie' && !g.ride) { g.op.drop(); return { dist: 8.5, height: 0.6, look: v(g.a.head.x, 3.5, g.a.head.z - 6), fov: 60 }; }
  const m = ask(g, d); if (!m) { g.op.drop(); return null; } const o = g.op.carry(d, m, g.op.live ? null : play(d, { look: v(g.a.head.x, 3.5, g.a.head.z - 6), dist: 8.5, height: 0.6, fov: 60 }, 1)); if (g.ride?.id !== 'end' || g.ride.step < 6) clear(g, d, o.eye);
  return { shot: { eye: g.world(o.eye), at: g.world(o.at), fov: o.fov, cut: 0, roll: tilt(g) } };
}
/** The horizon goes over with him a little when he is thrown. */
const tilt = (g: GeryonFall) => g.phase === 'won' || g.ride?.id === 'end' ? 0 : clamp(-(g.dv.x * -g.ahead.z + g.dv.z * g.ahead.x) * 0.012, -0.16, 0.16) + (g.doing === 'thrown' ? 0.3 * Math.sin(Math.min(1, g.dt / 1.5) * Math.PI) : 0);
/** Nothing of him comes between the lens and Dante, or into the lens. */
const push = { x: 0, y: 0, z: 0 };
function clear(g: GeryonFall, d: V3, eye: V3) {
  const s = g.bare < 0 ? g.a : g.b, h = v(d.x, d.y + 1.1, d.z), l = Math.hypot(eye.x - h.x, eye.y - h.y, eye.z - h.z) || 1, w = v((eye.x - h.x) / l, (eye.y - h.y) / l, (eye.z - h.z) / l); let x = 0, y = 0, z = 0; const mine = g.ride || g.hang;
  if (!mine) for (let i = g.bare >= 0 ? 0 : 1; i < 36; i += 1) { const p = s.p[i], q = v(p.x - h.x, p.y - h.y, p.z - h.z), t = clamp(q.x * w.x + q.y * w.y + q.z * w.z, 0, l + 1); if (t < 1.6) continue; const c = v(q.x - w.x * t, q.y - w.y * t, q.z - w.z * t), a = Math.hypot(c.x, c.y, c.z) || 0.01, need = back(i) + (g.bare >= 0 && i < 7 ? 4.1 : 1.3) - a; if (need > 0) { const k = need * (l / t); if (k > Math.hypot(x, y, z)) { x = -c.x / a * k; y = -c.y / a * k; z = -c.z / a * k; } } }
  const e = 1 - Math.exp(-DT * (g.phase === 'blind' ? 9 : 5)); { const l = Math.hypot(x - push.x, y - push.y, z - push.z) * e, c = l > 0.55 ? e * 0.55 / l : e; push.x += (x - push.x) * c; push.y += (y - push.y) * c; push.z += (z - push.z) * c; } eye.x += push.x; eye.y += push.y; eye.z += push.z;
}
function ask(g: GeryonFall, d: V3): Mark | null {
  const R = g.ride, t = g.pt, M = (az: number, el: number, far: number, look: V3, fov: number, time: number, o: Partial<Mark> = {}): Mark => ({ az, el, far, look, fov, time, ...o });
  const f = g.ahead, by = (s: number, u: number, a: number, k = 0): V3 => v(-f.z * s + f.x * a, u + k, f.x * s + f.z * a);
  if (R?.id === 'seat') {
    const c = RIDES.seat[R.step].cue, w = g.a.way(F.seat), u = g.a.upAt(F.seat), r = cross(u, w), at = (s: number, h: number, b: number) => add(add(add(d, r, s * 0.84), v(0, 1, 0), h * 0.84), w, b * 0.84);
    if (c === 'up') return mark(d, at(-7, 3.4, 6), at(0, 1.2, -4), 58, 1.2); if (c === 'back') return mark(d, at(-9.5, 5.5, 5), at(0, 0.2, -5), 62, 1.5);
    if (c === 'circle') { const k = S((R.t - 1) / 5); return mark(d, at(lerp(-11, 10, k), lerp(7, 5.5, k), lerp(4, -6, k)), at(0, -1, lerp(-5, 3, k)), 60, 1.4); }
    if (c === 'smile') return mark(d, at(2.6, 2.6, 3.6), at(-0.2, 1.6, -7), 50, 0.7); return mark(d, at(5.5, -0.5, 6), at(0, 0.2, -3), 66, 0.7);
  }
  if (g.phase === 'hang') { const j = g.hang?.joint ?? F.seat, w = g.a.way(j), r = cross(g.a.upAt(j), w), e = add(add(add(d, w, 3.9), r, 1.1 * Math.sin(t * 0.5)), v(0, 1.2, 0)); return mark(d, e, add(add(d, w, -3.2), v(0, 0.9, 0)), 68, 0.55); }
  if (R?.id === 'skin') { const c = RIDES.skin[R.step].cue; return c === 'off' ? M(g.op.side, lerp(35, 12, S(R.t / 1.2)), lerp(8, 3.4, S(R.t / 1.3)), v(0, 0.2, 0), 66, 0.35) : c === 'cut' ? M(g.op.side + Math.sin(t) * 0.5, 6, 3, v(0, 0.25, 0), 60, 0.4) : M(g.op.side, 38, 4.6, by(0, 0, 0.9), 72, 0.45); }
  if (R?.id === 'pale') { const c = RIDES.pale[R.step].cue, w = g.b.way(6), r = cross(g.b.upAt(6), w), s = c === 'slit' || c === 'neck' ? 1 : 0; const e = add(add(add(d, w, lerp(4.6, 3.8, s)), r, lerp(1.5, 3.2, s)), v(0, lerp(2.6, 2.4, s), 0)); return mark(d, e, add(add(d, w, lerp(-6, -0.8, s)), v(0, 0.8, 0)), c === 'arch' || c === 'wall' ? 78 : 66, 0.45); }
  if (R?.id === 'end') {
    const c = RIDES.end[R.step].cue, e = v(-f.z, 0, f.x), T = R.t; const at = (s: number, h: number, a: number): V3 => add(add(add(d, e, s), v(0, 1, 0), h), f, a);
    if (c === 'turn') return mark(d, at(-2.7, 1.5, -3.3), at(0, 1.2, 0), 62, 0.6); if (c === 'throat') return mark(d, at(-3.8, 2, -4.6), at(lerp(0, 4, S(T / 1.2)), 1.4, 0), 66, 0.5);
    if (c === 'three') return mark(d, at(lerp(1, 5, S(T / 2)), 2.6, -7.6), at(5.5, 1, 0), 66, 0.8, { turn: 0.6 }); if (c === 'groan') return mark(d, at(-1, -0.4, -6.2), at(3, 4.2, 2), 74, 1.0); if (c === 'fold') return mark(d, at(-5, 5, -8.5), at(1.5, -1, 0), 64, 1.1);
    if (c === 'bear' || c === 'set') { const w = g.a.way(F.seat), r = cross(v(0, 1, 0), w), k = c === 'set' ? 1 : S((T - 1) / 5), q = (s: number, h: number, b: number) => add(add(add(d, r, s), v(0, 1, 0), h), w, b); if (c === 'set' && T > 1.4) return mark(d, v(d.x + 5.5, d.y + 1.7, d.z + 7.5), v(2, d.y + 1.6, 0), 60, 0.8); return mark(d, q(lerp(-6, -8, k), lerp(4.6, 3.2, k), lerp(5.4, -3, k)), q(0, 0.2, -2), 58, 1.0); }
    return mark(d, v(d.x + 3.6, d.y + 1.3, d.z + 6.2), c === 'away' ? v(-2, lerp(2, 8.2, S((T - 0.5) / 0.8)), -6) : v(d.x - 1.6, d.y + 1.9, d.z - 3), c === 'away' ? 66 : 60, c === 'away' ? 0.5 : 1.4);
  }
  const wide = g.mode === 'wide' ? 1 : 0, dive = g.mode === 'dive' ? 1 : 0, sway = 14 * Math.sin(t * 0.13), A = g.act;
  if (g.phase === 'fall') {
    if (g.doing === 'thrown') return M(sway, 30, 4.6, by(0, 0.2, 0.7), 70, 0.6);
    if (A?.kind === 'rake') { const k = S((A.u - 1.2) / 0.5); return M(sway - 10, lerp(44, 14, k), lerp(4.4, 4.7, k), by(0.3, lerp(-0.7, 0.8, k), 1.4), 74, 0.38); }
    if (A?.kind === 'gale') return A.over >= 0 && !A.won ? M(sway + 24, 34, 4.8, by(0.4, -0.5, 1.4), 74, 0.4) : M(sway + 12, A.u > 3.6 ? 36 : 22, 4.6, by(0, 0.2, 2), 72, 0.55);
    if (A?.kind === 'spur') { const k = S((A.u - 2.2) / 0.4); return M(sway + 4, 30, lerp(4.6, 5, k), by(lerp(1.3, -1.5, k), -0.1, 1.4), 74, 0.45); }
    return M(sway, 57 + 7 * dive - 9 * wide, 4.1 - 0.5 * dive + 0.6 * wide, by(0, -0.7, 0.55), 72 + 10 * dive - 3 * wide, 0.5);
  }
  if (g.phase === 'blind') { const Q = g.ear, k = Q && !Q.done ? 1 : 0; return M(sway * 1.4, lerp(46, 34, k), 4.4 - 0.4 * dive, by(0, -0.4, lerp(1.3, 1.9, k)), 73 + 8 * dive, 0.5); }
  if (g.phase === 'walls') {
    if (t < 6) { const k = S(t / 2.6) * (1 - S((t - 4.4) / 1.5)); return M(sway + 26 * S(t / 5), lerp(48, 74, k), lerp(4.4, 50, k), v(0, lerp(-0.8, 4, k), 0), lerp(70, 74, k), 0.75); }
    const X = g.stab; if (X && X.t < K_STAB + 0.9) { const s = X.from.x * -f.z + X.from.z * f.x > 0 ? 1 : -1; return M(sway - s * 16, 28, 4.5, by(s * 1.3, 0.4, 1.2), 76, 0.42); }
    return M(sway, 62 + 4 * dive - 6 * wide, 4.2 - 0.5 * dive + 0.6 * wide, by(0, -0.8, 0.4), 74 + 11 * dive, 0.5);
  }
  if (g.phase === 'neck') { const k = S((t - 0.6) / 2); return M(lerp(sway, 8, k), lerp(40, -17, k), lerp(4.2, 4, k), by(lerp(0, -1.0, k), lerp(0, 1.3, k), lerp(0, 1.5, k)), 76, 0.8); }
  return mix(d, d, 0) && null;
}
const K_STAB = 1.3;
