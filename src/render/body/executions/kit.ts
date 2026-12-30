/** What the bodies of a long finisher are made with: recordings, or keys. Keyed, a body has three layers: where it stands (`at`), what the trunk and arms do from there, and where each foot is planted, on the stage, so that nobody skates.
 *  Contact is not keyed at all: `binds` says what holds what, and `bind.ts` makes it true on the bodies as they are drawn.
 *
 *  The foe is keyed from its own place, facing its own -Z: its right is +X, and the hero is ahead of it. */
import { attach, clamp, pose, settle, type Key, type T3 } from '../anim.ts';
import type { Bind } from '../bind.ts';
import type { Corded } from '../../fight/cord.ts';
import type { Shot } from '../../fight/shaft.ts';
import type { Rolled } from '../../fight/weight.ts';
import { BRU, UMB } from '../foecuts.ts';
import { GUARD } from '../herocuts.ts';
import { Motion, type Opts } from '../motion.ts';
import { P, type Pose, type Skel } from '../skel.ts';
import type { Act } from '../takes.ts';

/** `at`: metres right, metres back, degrees turned to the left. `loose`: 1 when the legs go with the hips (falling, lying, hanging) and `FL`, `FR` say how they hang from an upright pelvis. */
export interface Bar extends Key { at?: T3; loose?: number }
/** [second, metres right, metres back, degrees turned, height, how far the heel is up]. Between two places it takes a step. */
export type Step = readonly [number, number, number, number, number?, number?];
const N = P.N, AX = N, LO = N + 3, NC = N + 4, RAD = Math.PI / 180;
export class Staged extends Motion {
  private bt: number[]; private bv: Float32Array[]; private bm: Float32Array[]; private bs = new Float32Array(NC); private feet: readonly [readonly Step[], readonly Step[]]; private size: number; private ahead: number;
  constructor(bars: readonly [number, Bar][], feet: readonly [readonly Step[], readonly Step[]], o: { base: Required<Key>; size?: number; lead?: number } & Opts) {
    const n = bars.length; super([[0, {}], [bars[n - 1][0], {}]], { own: true, deep: true, rest: [bars[n - 1][0], bars[n - 1][0]] }); this.feet = feet; this.size = o.size ?? 1; this.ahead = o.lead ?? 0; this.bt = bars.map(b => b[0]); let at: T3 = [0, 0, 0]; const base = o.base;
    this.bv = bars.map(([, b]) => { const x = new Float32Array(NC), pr = b.pr ?? base.pr, ch = b.ch ?? base.ch; x.set(pose(b, base)); if (!b.hd && (b.pr || b.ch)) { x[9] = -(pr[0] + ch[0]) * 0.8; x[10] = clamp(-(pr[1] + ch[1]) * 0.88, -1.2, 1.2); x[11] = -(pr[2] + ch[2]) * 0.7; } if (b.at) at = b.at; x[AX] = at[0] / this.size; x[AX + 1] = at[1] / this.size; x[AX + 2] = at[2] * RAD; x[LO] = b.loose ?? 0; return x; });
    this.bm = this.bv.map((v, i) => v.map((x, j) => { if (!i || i === n - 1) return 0; const p = (x - this.bv[i - 1][j]) / (this.bt[i] - this.bt[i - 1]), q = (this.bv[i + 1][j] - x) / (this.bt[i + 1] - this.bt[i]); return p * q <= 0 ? 0 : Math.sign(p) * Math.min(Math.abs(p + q) / 2, 3 * Math.min(Math.abs(p), Math.abs(q))); }));
  }
  private read(t: number, a: number, b: number) {
    const T = this.bt, n = T.length; let i = 0; while (i < n - 2 && t > T[i + 1]) i++; const h = T[i + 1] - T[i] || 1, s = clamp((t - T[i]) / h), v = this.bv[i], w = this.bv[i + 1], p = this.bm[i], q = this.bm[i + 1], s2 = s * s, s3 = s2 * s, c0 = 2 * s3 - 3 * s2 + 1, c1 = (s3 - 2 * s2 + s) * h, c2 = 3 * s2 - 2 * s3, c3 = (s3 - s2) * h; for (let j = a; j < b; j++) this.bs[j] = c0 * v[j] + c1 * p[j] + c2 * w[j] + c3 * q[j];
  }
  override sample(t: number, o: Pose, k: Skel) {
    const s = this.bs, L = this.ahead; this.read(t, 0, NC); if (L) { this.read(t + L, 0, 6); this.read(t - L, 9, 15); } for (let i = 0; i < N; i++) o[i] = s[i];
    const sn = Math.sin(s[AX + 2]), cs = Math.cos(s[AX + 2]), x = o[0], z = o[2]; o[0] = s[AX] + x * cs + z * sn; o[2] = s[AX + 1] - x * sn + z * cs; o[4] += s[AX + 2];
    const lo = clamp(s[LO]), pitch = [s[24] - s[3], s[25] - s[3]]; attach(k, o, 3, true); const free = [18, 19, 20, 21, 22, 23].map(i => o[i]);
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i], a = P.foot[i]; let j = 0; while (j < f.length - 2 && t > f[j + 1][0]) j++; const A = f[j], B = f[Math.min(f.length - 1, j + 1)], h = B[0] - A[0] || 1, u = clamp((t - A[0]) / h), e = u * u * (3 - 2 * u), ya = A[4] ?? 0.08, yb = B[4] ?? 0.08, d = Math.hypot(B[1] - A[1], B[2] - A[2]), up = d > 0.05 && ya < 0.12 && yb < 0.12 ? Math.min(0.2, 0.05 + d * 0.16) * Math.sin(Math.PI * u) : 0, m = (p: number, q: number) => p + (q - p) * e, S = this.size;
      const px = m(A[1], B[1]) / S, py = m(ya, yb) / S + up, pz = m(A[2], B[2]) / S, yaw = m(A[3], B[3]) * RAD, pt = m(A[5] ?? 0, B[5] ?? 0) + (up ? 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.4)) : 0); const g = (p: number, q: number) => p + (q - p) * lo;
      o[a] = g(px, free[i * 3]); o[a + 1] = g(py, free[i * 3 + 1]); o[a + 2] = g(pz, free[i * 3 + 2]); o[P.fpitch[i]] = g(pt, pitch[i]); o[P.fyaw[i]] = g(yaw, o[4]);
    }
    if (lo < 0.5) settle(k, o); return o;
  }
  override free() { return true; }
}
/** The channels of `hound.ts`; what is left out is 0. */
export type Beast = Partial<Record<'pitch' | 'roll' | 'bend' | 'neck' | 'head' | 'jaw' | 'crouchF' | 'crouchH' | 'air' | 'lie' | 'tail' | 'thrust' | 'paw', number>>;
/** A wing that comes off: of which pair (0 the upper), which side, when, when it is let go (at once, if cut), how fast, and how it is turned on the stage till then (degrees up, across, ahead). In between it hangs from the hand of that side. */
export interface Lopped { pair: 0 | 1; off: 'L' | 'R'; at: number; drop: number; fling: readonly [number, number, number]; turn: readonly (readonly [number, number, number, number])[] }
/** What a winged foe does with its wings. `low`: how far the lower pair is open. */
export interface Plucked { lost: readonly Lopped[]; keys: readonly (readonly [number, { open?: number; low?: number; lift?: number; sweep?: number; beat?: number }])[] }
/** Two slabs out of the floor: where on the stage, and [second, how far up they are, metres from the middle to each]. */
export interface Vised { at: readonly [number, number]; keys: readonly (readonly [number, number, number])[] }
/** Water round the foe's head: when it leaves his left hand, when it has shut, when blood gets into it, when it falls. */
export interface Drowned { from: number; shut: number; red: number; burst: number }
/** One long finisher's bodies. With a recording, `takes`; otherwise keys. */
/** A coin from his left hand at `from`; it strikes the stones at `lands`, at this place on the stage (right, along -Z is below 0), having gone so much higher than a straight line. */
export interface Tossed { from: number; lands: number; at: readonly [number, number]; high: number }
export interface Cut { coin?: Tossed; hero?: Motion; foe?: Motion; /** The other foe, keyed from its own place and yaw. */ foe2?: Motion; takes?: { hero: Act; foe: Act; foe2?: Act }; /** How far ice has crept over the foe: [second, 0 to 1]. */ frost?: readonly (readonly [number, number])[]; /** A foe that is no man and has no keys: [second, how much of each of its channels]. Where it is comes from a `ride`. */ beast?: readonly (readonly [number, Beast])[]; /** It has a recording of its own, `hound/<this>`, made by `tools/assets/prey.py`, and with it goes where it goes: no `ride`. */ prey?: string; /** Where a blade has laid its belly open: [second, how far along from breast to loins]. */ rip?: readonly (readonly [number, number])[]; /** Jaws pulled apart: from when they strain, when they give, and until when they pour. */ maw?: readonly [number, number, number]; wings?: Plucked; /** What becomes of its own lash. */ cord?: Corded; /** A stone that is rolled, and over whom. */ weight?: Rolled; /** An archer's arrows, and what becomes of them. */ shaft?: Shot; vise?: Vised; globe?: Drowned; /** His blade burns from the hilt out, from one second to the next, until it goes `out`. */ brand?: { from: number; all: number; out: number }; /** The ground keeps the body: when it is over there is none. */ taken?: true; /** What holds what, in the order it is made true. With recordings, only the swords. */ binds: readonly Bind[] }
/** The two recordings called `finish/<id>/hero` and `/foe`, played on the one clock and left exactly as they were made. `map`: [second of the finisher, second of the clip], so that a slow stretch can be run faster; both bodies go by it. A number is how long it runs, at its own speed. `fallen`: from this second of the finisher the foe is kept touching the ground. */
export const takes = (id: string, map: number | readonly (readonly [number, number])[], fallen?: number): NonNullable<Cut['takes']> => { const of = (who: string, fallen?: number): Act => ({ takes: [{ at: 0, clip: `finish/${id}/${who}`, map: typeof map === 'number' ? [[0, 0], [map, map]] : map, whole: true, fallen }] }); return { hero: of('hero'), foe: of('foe', fallen) }; };
/** Several recordings one after the other, and keyed poses (`clip: null`) between them. */
export const act = (takes: Act['takes'], go?: Act['go']): Act => ({ takes, go });
/** Keys, left foot, right foot. */
export const H = (b: readonly [number, Bar][], l: readonly Step[], r: readonly Step[]) => new Staged(b, [l, r], { base: GUARD, size: 1.02, lead: 0.02 }), F = (b: readonly [number, Bar][], l: readonly Step[], r: readonly Step[], big: boolean | number = false) => new Staged(b, [l, r], { base: big === true ? BRU : UMB, size: big === true ? 1.37 : big || 1, lead: 0 });
/** Flat on its face; the feet are set down on their toes behind. */
export const PRONE: Bar = { y: 0.14, pr: [-1.5, 0, 0.05], ch: [0.02, 0.1, 0.05], hd: [0.15, 0.85, 0], L: [-0.4, 1.66, -0.06], R: [0.44, 1.32, -0.06], b: [0.8, 0.4, 0], curl: [0.3, 0.3], splay: [0.3, 0.3] };
/** On its back, its head away from him. */
export const SUPINE: Bar = { y: 0.13, pr: [1.45, 0, 0], ch: [0.02, 0, 0], hd: [0.1, 0, 0], L: [-0.46, 1.2, 0.02], R: [0.4, 1.3, 0.02], b: [0.8, 0.2, 0.4], curl: [0.2, 0.2], splay: [0.4, 0.4] };
/** What a body does under a recording, and while there is none: it stands. */
export const STAND = { hero: new Motion([[0, GUARD], [9, GUARD]], { base: GUARD }), foe: new Motion([[0, UMB], [9, UMB]], { base: UMB }) };
