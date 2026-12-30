import type { Solid, V3 } from '../../types.ts';
import { rng, v } from '../../math.ts';

/** Every measure of Nimrod's fight, in metres and seconds, shared by the sim and the picture. All of it is in his own frame: his spine stands at x 0, z 0,
 *  the floor of the court is y 0, he faces +Z, and his right hand is towards -X. `world` in nimrod.ts turns a point of this frame into the level's. */
export const N = {
  /** He stands in the well, so the rim cuts him at the waist. */
  size: { shoulder: 17, half: 10.5, chin: 21, brow: 26, crown: 34, upper: 13.5, fore: 14, hand: 6.4 },
  /** The court: 6 by 4 flags of 10 by 9. Row 0 lies along the rim. */
  court: { x0: -30, z0: 11, w: 10, d: 9, cols: 6, rows: 4, thick: 5 },
  /** Babel: a ramp wound round him, turning to the player's left as it climbs, wall and arches on the inside. */
  tower: { r: 31, wide: 7.5, y0: 1, y1: 36, a0: 0.5, turns: 1.2, n: 92, inner: 26.8 },
  strap: { from: v(-7, 17.5, 6.5), over: v(0, 13, 9.4), to: v(7.5, 7.5, 7) },
  mouth: v(0, 21.6, 7.8),
  /** Where Ephialtes stands in the same well, "far more fierce and large", bound fast (31.84-90): his waist, and which way he faces. */ brother: { p: v(-66, -6, -44), yaw: 0.72 },
};
export type Hand = 'L' | 'R';
export const HANDS: readonly Hand[] = ['L', 'R'];
/** +1 for the hand at +X, his left. */
export const side = (h: Hand) => h === 'L' ? 1 : -1;

/** Flags of the court. The kept ones never fall: there is always ground to land on. */
export const flagAt = (c: number, r: number) => ({ id: `flag${c}${r}`, c, r, p: v(N.court.x0 + (c + 0.5) * N.court.w, 0, N.court.z0 + (r + 0.5) * N.court.d) });
export const FLAGS = Array.from({ length: N.court.cols * N.court.rows }, (_, i) => flagAt(i % N.court.cols, Math.floor(i / N.court.cols)));
export const KEPT = new Set(['flag21', 'flag31', 'flag22', 'flag32', 'flag12', 'flag42', 'flag23', 'flag33']);

export interface Step { i: number; a: number; p: V3; yaw: number; /** Missing from the start: leap it. */ gap: boolean; /** What stands on it. */ bar: null | 'cart' | 'kiln' }
/** The ramp, stone by stone. `a` is the angle round him, 0 at +Z and growing towards +X. */
export const RAMP: Step[] = (() => {
  const T = N.tower, r = rng(1101), out: Step[] = [], gaps = [[17, 2], [34, 2], [47, 2], [63, 2], [78, 2]], bars: Record<number, 'cart' | 'kiln'> = { 9: 'cart', 26: 'kiln', 41: 'cart', 56: 'kiln', 71: 'cart' };
  for (let i = 0; i < T.n; i++) { const u = i / (T.n - 1), a = T.a0 + u * T.turns * Math.PI * 2; void r; out.push({ i, a, p: v(Math.sin(a) * T.r, T.y0 + (T.y1 - T.y0) * u, Math.cos(a) * T.r), yaw: a, gap: gaps.some(([g, n]) => i >= g && i < g + n), bar: bars[i] ?? null }); }
  return out;
})();
/** Metres along the ramp for each stone. */
export const STRIDE = N.tower.turns * Math.PI * 2 * N.tower.r / (N.tower.n - 1);
/** Where his fist comes through the wall as Dante climbs. */
export const PUNCHES = [13, 22, 30, 38, 52, 60, 68, 75, 85];

/** What is done to him, by the ids his body is made with. 0 whole to 1 torn open. */
export type Wound = 'palmL' | 'wristL' | 'foreL1' | 'foreL2' | 'wristR' | 'shoulderL' | 'breast' | 'throat' | 'jaw';
export const WOUNDS: readonly Wound[] = ['palmL', 'wristL', 'foreL1', 'foreL2', 'wristR', 'shoulderL', 'breast', 'throat', 'jaw'];

/** The parts of him that move. Everything the picture needs to pose sixty metres of king; the sim's boxes hang on the same numbers. */
export interface Limb { /** Middle of the palm. */ p: V3; /** Turn about Y: 0 has the fingers pointing at +Z. */ yaw: number; /** 0 palm down, 1.57 fingers up, palm to +Z. */ pitch: number; /** 0 palm down, 1.57 thumb up. */ roll: number; /** 0 spread flat, 1 a fist. */ curl: number }
/** A stone shaken from the rim: where it comes down, when (seconds into the shaking), and whether it has. */
export interface Shaken { p: V3; land: number; down: boolean }
export interface Frame { /** Lean of the trunk: metres its shoulders move from rest, and its turn. */ chest: { x: number; y: number; z: number; yaw: number }; /** Where the face looks. */ gaze: V3; /** 0 shut to 1 wide. */ jaw: number; L: Limb; R: Limb; /** 0 hanging at the strap, 1 at the lips. */ horn: number }
/** Where an arm starts and bends. */
export function shoulderOf(f: Frame, h: Hand): V3 { const s = side(h) * N.size.half, c = Math.cos(f.chest.yaw), q = Math.sin(f.chest.yaw); return v(s * c + f.chest.x, N.size.shoulder + f.chest.y, -s * q + f.chest.z); }
export function wristOf(l: Limb): V3 { const k = N.size.hand * 0.62, c = Math.cos(l.pitch); return v(l.p.x - Math.sin(l.yaw) * k * c, l.p.y - Math.sin(l.pitch) * k, l.p.z - Math.cos(l.yaw) * k * c); }
export function elbowOf(f: Frame, h: Hand): V3 {
  const s = shoulderOf(f, h), w = wristOf(f[h]), dx = w.x - s.x, dy = w.y - s.y, dz = w.z - s.z, d = Math.max(0.01, Math.hypot(dx, dy, dz)), a = N.size.upper, b = N.size.fore, k = Math.max(1, d / (a + b) * 1.002), A = a * k, B = b * k, x = (A * A - B * B + d * d) / (2 * d), out = Math.sqrt(Math.max(0, A * A - x * x)), u = { x: dx / d, y: dy / d, z: dz / d };
  // The elbow falls outward and down.
  let px = side(h) * 0.9, py = -0.45, pz = -0.3; const m = px * u.x + py * u.y + pz * u.z; px -= m * u.x; py -= m * u.y; pz -= m * u.z; const l = Math.hypot(px, py, pz) || 1;
  return v(s.x + u.x * x + px / l * out, s.y + u.y * x + py / l * out, s.z + u.z * x + pz / l * out);
}
/** A box for collision along a limb: yaw only, so it is a stair of boxes when steep. */
export const box = (id: string, c: V3, hx: number, hy: number, hz: number, yaw = 0, climb = false): Solid => ({ id, c: { ...c }, h: v(hx, hy, hz), yaw, climb, skin: 'none', hidden: true });

/** One of his shafts, fallen back "filled with blood". */
export interface Shaft { /** Its own number, for as long as it stands. */ n: number; p: V3; /** Seconds since he let go. */ t: number; /** When it lands. */ land: number; lean: number; yaw: number; down: boolean; blood: number }
/** A run of steps in which Dante is on the giant's body and the player answers each with a button. The picture plays `id` at `t`. */
export type RideId = 'flay' | 'pierce' | 'pendent' | 'strap' | 'ruin';

/** The end of the tower. Its upper half breaks from the lower and goes over as one, about a line on its rim: `dir` is the way it goes, an angle round him like the ramp's, `from` the height it breaks at, `keep` the lowest stone of the ramp still standing by then. Rules and picture both ask `toppled` where a place on it is. */
export const TOPPLE = { dir: 0.95, r: 26, from: 14, keep: 74, still: 0.3, rate: 0.15, holds: 3.2 };
export const leanOf = (t: number) => t <= 0 ? 0 : Math.min(2.4, 0.5 * TOPPLE.rate * Math.max(0, t - TOPPLE.still) ** 2);
export const sinkOf = (t: number) => 5 * Math.max(0, t - TOPPLE.holds) ** 2;
export function toppled(q: V3, t: number): V3 {
  const dx = Math.sin(TOPPLE.dir), dz = Math.cos(TOPPLE.dir), a = leanOf(t), c = Math.cos(a), s = Math.sin(a), along = q.x * dx + q.z * dz - TOPPLE.r, up = q.y - TOPPLE.from, go = along * c + up * s - along;
  return v(q.x + dx * go, TOPPLE.from + up * c - along * s - sinkOf(t), q.z + dz * go);
}
/** How high the ramp is at an angle round him, and the crown past its end. */
export const rampAt = (a: number) => { const T = N.tower, u = (a - T.a0) / (T.turns * Math.PI * 2); return T.y0 + (T.y1 - T.y0) * Math.min(1, Math.max(0, u)); };
/** In the measures of his breast: where Dante hauls at the belt, feet on his jaw; where he drops under it; and how he swings from the one to the other. */
export const CHEEK = v(4.7, 20.3, 8.9), HANG = v(2.8, 15.4, 12.4), SWING = [v(0, 13, 10), v(-9, 8.5, 15), v(-1, 8, 23), CHEEK];
/** The last stone of the ramp, on which he comes down. `t`: seconds since he came on to it; before that it is on its way. */
export const RAFT = { from: v(5.4, 8.6, 25), to: v(3.6, 0.42, 31.4), dur: 1.35 };
export function raftAt(t: number): { p: V3; tip: number } { const u = Math.min(1, Math.max(0, t / RAFT.dur)), F = RAFT.from, G = RAFT.to, w = Math.max(0, -t), e = 1 - (1 - u) ** 1.5; return { p: v(F.x + (G.x - F.x) * e - w * 10, F.y + (G.y - F.y) * u * u + w * 13 - w * w * 2, F.z + (G.z - F.z) * e - w * 3), tip: (u < 1 ? 0.34 - 0.24 * u : 0.05) + w * 0.9 }; }
