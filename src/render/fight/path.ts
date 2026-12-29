import type { Hit, Way } from '../../sim/combat/moves.ts';
import type { V3 } from '../../sim/types.ts';

/** Where an edge is at one moment, in the world: the point near the hand, then the tip. */
export type Edge = [number, number, number, number, number, number];
/** Seconds of swing drawn before a hit begins to bite and after it stops. */
export const LEAD = 0.08, TAIL = 0.08;
/** Share of the travel done when the hit begins to bite. The sim holds both bodies at that very tick, so the edge must already be on the target, not above it. */
const BITE = 0.54;
/** 0 to 1 through the visible swing of a hit, `t` seconds into its move: gathering speed to the bite, then spent. Outside it runs past both ends. */
export const through = (h: Hit, t: number) => { const a = (t - h.from + LEAD) / LEAD, b = (t - h.from) / (h.to - h.from + TAIL); return a <= 0 ? a : a < 1 ? BITE * Math.pow(a, 1.7) : b < 1 ? BITE + (1 - BITE) * (1 - (1 - b) ** 2.2) : 1 + (b - 1) + 1e-6; };
/** An angle that is `a` at the start of a swing, `b` at the bite and `c` at its end. */
const turning = (a: number, b: number, c: number, k: number) => k < BITE ? a + (b - a) * k / BITE : b + (c - b) * (k - BITE) / (1 - BITE);
/** How far a blade in this hand can be seen to reach, for a hit that counts from centre to centre. `s`: the size of the body. */
const span = (h: Hit, s: number) => Math.min(h.reach * 0.92, 2.15 * s);
/** The blade the data asks for, when no drawn one can be followed. `lean` rolls a level cut out of level, so that no two of a chain lie in one plane. */
export function bladeAt(h: Hit, u: number, lean: number, s: number, p: V3, yaw: number, out: Edge): Edge {
  const R = span(h, s), r = R * 0.42, k = Math.min(1, Math.max(0, u)), put = (i: number, x: number, y: number, f: number) => { const c = Math.cos(yaw), n = Math.sin(yaw); out[i] = p.x + x * c - f * n; out[i + 1] = p.y + Math.max(0.04, y); out[i + 2] = p.z - x * n - f * c; };
  if (h.way === 'thrust') { const f = 0.75 * s + (R - 0.75 * s) * k; put(0, 0.1 * s, 1.2 * s, f - 0.9 * s); put(3, 0.05 * s, 1.22 * s, f); return out; }
  if (h.way === 'down' || h.way === 'up') {
    const a = h.way === 'down' ? turning(2.2, 0.12, -0.62, k) : turning(-1.1, 0.05, 1.7, k), x = lean * 0.5 * s, y = 1.3 * s;
    put(0, x * 0.4 * Math.sin(a), y + Math.sin(a) * r, Math.cos(a) * r); put(3, x * Math.sin(a), y + Math.sin(a) * R, Math.cos(a) * R); return out;
  }
  const full = h.arc > 3, low = h.way === 'round' && !full, A = full ? Math.PI : Math.min(h.arc + 0.45, low ? 2.4 : 1.75), a = (h.way === 'right' ? -1 : 1) * A * (1 - 2 * k) + (full ? 0.5 : 0), y = (low ? 0.62 : 1.18) * s, l = full ? 0.12 : low ? 0 : lean;
  put(0, Math.sin(a) * r, y + (low ? 0.35 * s : 0) + l * Math.sin(a) * r, Math.cos(a) * r); put(3, Math.sin(a) * R, y + l * Math.sin(a) * R, Math.cos(a) * R); return out;
}
/** Which way a blow drives what it meets, in the world: along the travel of the edge, and always a little away from the one who struck. */
export function along(way: Way, yaw: number): V3 {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), side = way === 'left' || way === 'round' ? -0.85 : way === 'right' ? 0.85 : 0, up = way === 'up' ? 0.88 : way === 'down' ? -0.8 : 0.1, f = way === 'thrust' ? 1 : 0.5;
  const x = fx * f + rx * side, z = fz * f + rz * side, l = Math.hypot(x, up, z); return { x: x / l, y: up / l, z: z / l };
}
/** 0 to 1: how much a blow should be felt. Read from the same two numbers the bodies are moved and held by. */
export const weight = (stop: number, push: number) => Math.min(1, Math.max(0.08, (stop - 3) / 10 * 0.75 + Math.min(1, push / 4) * 0.35));
/** Seconds before a hit bites at which its glint is brightest. A press made then is inside the parry window and inside the fine part of a dodge. */
export const PEAK = 0.15;
const RISE = { white: 0.3, red: 0.42 };
/** Brightness of the tell with `left` seconds until the hit: nothing through the wind-up, up quickly, brightest at PEAK, gone as the blow lands. */
export function glint(left: number, tell: 'white' | 'red'): number {
  if (left <= 0) return 0; if (left < PEAK) return Math.pow(left / PEAK, 0.7); const u = 1 - (left - PEAK) / RISE[tell]; return u <= 0 ? 0 : u * u;
}
