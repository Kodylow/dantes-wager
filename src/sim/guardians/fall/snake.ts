import type { V3 } from '../../types.ts';
import { clamp, DT, v } from '../../math.ts';
import { across, add, cross, dist, dot, F, mix, S, unit } from './plan.ts';

const N = F.long + 1;
/** No joint of him bends more than this, radians to the metre. */ const BEND = 0.17;
/** A serpent in the air. The head goes where it will, and every joint after it goes where the one before it was: so he always hangs on a true curve. `p` and `up` are his joints as they are to be drawn, a metre apart, brow first. */
export class Snake {
  private q: V3[] = []; private o: V3[] = []; p: V3[] = []; up: V3[] = [];
  vel = v(); private path: { k: [number, V3][]; t: number; v0: V3 } | null = null; private clock = 0;
  /** Where his back is to look, for the head; the rest of him comes round after it. */ face = v(0, 1, 0);
  /** What the fork goes for, and how surely, 0 to 1. */ sting = v(); reach = 0;
  /** How strongly he swims, metres of the wave at the tail. */ swim = 1; /** He goes limp: joints are let go of, 0 to 1. */ limp = 0;
  constructor(head: V3, back: V3) { this.lay(head, back); }
  /** Laid out straight, all at once. */
  lay(head: V3, back: V3) { const d = unit(back); this.q = Array.from({ length: N }, (_, i) => add(head, d, i)); this.o = this.q.map(() => across(this.face, d)); this.vel = v(); this.path = null; this.show(); }
  get head() { return this.q[0]; }
  get flying() { return !!this.path; }
  get done() { return !this.path || this.path.t >= this.path.k.at(-1)![0]; }
  /** Through these places at these times, from where he is and as fast as he is going. */
  fly(keys: [number, V3][]) { this.path = { k: [[0, { ...this.q[0] }], ...keys], t: 0, v0: { ...this.vel } }; }
  /** Settles, a little at a time, onto a straight line from a place. */
  settle(head: V3, back: V3, k: number) { const d = unit(back); for (let i = 0; i < N; i++) this.q[i] = mix(this.q[i], add(head, d, i), k); for (let i = 1; i < N; i++) this.q[i] = add(this.q[i - 1], unit(add(this.q[i], this.q[i - 1], -1))); }
  stop() { this.path = null; }
  /** Moves the rest of a flight along with whoever it is meant for. */
  lead(d: V3, from: number) { const P = this.path; if (P) for (const k of P.k) if (k[0] >= from && k[0] > P.t) k[1] = add(k[1], d); }
  private on(P: NonNullable<Snake['path']>): V3 {
    const K = P.k, n = K.length; let i = 0; while (i < n - 2 && P.t > K[i + 1][0]) i++; const [ta, a] = K[i], [tb, b] = K[i + 1], h = tb - ta, u = clamp((P.t - ta) / h, 0, 1);
    const tan = (j: number): V3 => j === 0 ? P.v0 : j === n - 1 ? mix(v(), add(K[j][1], K[j - 1][1], -1), 1 / (K[j][0] - K[j - 1][0])) : mix(v(), add(K[j + 1][1], K[j - 1][1], -1), 1 / (K[j + 1][0] - K[j - 1][0]));
    const m0 = tan(i), m1 = tan(i + 1), u2 = u * u, u3 = u2 * u, c = [2 * u3 - 3 * u2 + 1, (u3 - 2 * u2 + u) * h, 3 * u2 - 2 * u3, (u3 - u2) * h], f = (k: 'x' | 'y' | 'z') => c[0] * a[k] + c[1] * m0[k] + c[2] * b[k] + c[3] * m1[k]; return v(f('x'), f('y'), f('z'));
  }
  /** One tick. `rate`: his own time, slower while steel drags in him. Without a flight he bears towards `goal`. */
  tick(goal: V3 | null, speed: number, rate = 1) {
    this.clock += DT * rate; const was = { ...this.q[0] }, P = this.path;
    if (P) { P.t += DT * rate; this.q[0] = this.on(P); this.vel = mix(v(), add(this.q[0], was, -1), 1 / Math.max(1e-6, DT * rate)); if (P.t >= P.k.at(-1)![0]) this.path = null; }
    else if (goal) { const d = add(goal, was, -1), l = Math.hypot(d.x, d.y, d.z), want = mix(v(), unit(d), Math.min(speed, l * 1.8)), k = 1 - Math.exp(-DT * rate * 2.6); this.vel = mix(this.vel, want, k); this.q[0] = add(was, this.vel, DT * rate); }
    const T = (i: number) => unit(add(this.q[i], this.q[i - 1], -1));
    for (let i = 1; i < N; i++) {
      let d = T(i); if (i > 1) { const e = T(i - 1), c = clamp(dot(d, e), -1, 1), a = Math.acos(c), most = BEND * (1 + this.limp * 0.6 + (i > 24 ? 0.6 : 0)); if (a > most) { const s = across(d, e, this.o[i]); d = add(mix(v(), e, Math.cos(most)), s, Math.sin(most)); } }
      this.q[i] = add(this.q[i - 1], unit(d));
    }
    const k = 1 - Math.exp(-DT * rate * 7); let t = T(1); this.o[0] = across(mix(this.o[0], across(this.face, t, this.o[0]), k * 0.7), t, this.o[0]);
    for (let i = 1; i < N; i++) { t = T(i); this.o[i] = across(mix(this.o[i], this.o[i - 1], 1 - Math.exp(-DT * rate * 16)), t, this.o[i]); }
    this.show();
  }
  private show() {
    const p = this.q.map(a => ({ ...a })); for (let i = 1; i < N; i++) { const t = unit(add(this.q[i], this.q[i - 1], -1)), s = cross(this.o[i], t), w = (0.12 + 0.88 * S(i / 30)) * this.swim * S((i - 2) / 7), a = this.clock * 3.1 - i * 0.27; p[i] = add(add(p[i], s, Math.sin(a) * w), this.o[i], Math.cos(a * 0.8 + 1) * w * 0.45); }
    for (let i = 1; i < N; i++) p[i] = add(p[i - 1], unit(add(p[i], p[i - 1], -1)));
    // The tail has a will of its own: from its root it bends to bring the fork where it is wanted.
    if (this.reach > 0.001) { const r = 19, q = p.slice(r).map(a => ({ ...a })), n = q.length - 1, root = { ...q[0] }, to = mix(q[n], this.sting, this.reach); for (let it = 0; it < 7; it++) { q[n] = { ...to }; for (let i = n - 1; i >= 0; i--) q[i] = add(q[i + 1], unit(add(q[i], q[i + 1], -1))); q[0] = { ...root }; const lead = unit(add(root, p[r - 1], -1)); for (let i = 1; i <= n; i++) { let d = unit(add(q[i], q[i - 1], -1)); const e = i === 1 ? lead : unit(add(q[i - 1], q[i - 2], -1)), c = clamp(dot(d, e), -1, 1); if (Math.acos(c) > 0.34) d = add(mix(v(), e, Math.cos(0.34)), across(d, e, this.o[r + i]), Math.sin(0.34)); q[i] = add(q[i - 1], unit(d)); } } for (let i = 0; i <= n; i++) p[r + i] = q[i]; }
    this.p = p; this.up = p.map((_, i) => across(this.o[i], this.way(i), this.o[i]));
  }
  /** From brow to fork, the way he runs at a joint. */
  way(i: number): V3 { const a = Math.max(0, Math.min(N - 2, Math.round(i))); return unit(add(this.p[a + 1], this.p[a], -1)); }
  /** A place on him: joint, metres to his right, metres up from the middle of him. */
  at(i: number, x = 0, h = 0): V3 { i = clamp(i, 0, N - 1.001); const k = Math.floor(i), f = i - k, t = this.way(i), u = unit(mix(this.up[k], this.up[k + 1], f)), r = cross(u, t); return add(add(mix(this.p[k], this.p[k + 1], f), r, x), u, h); }
  /** His back at a joint, which way it looks. */
  upAt(i: number): V3 { i = clamp(i, 0, N - 1.001); const k = Math.floor(i); return unit(mix(this.up[k], this.up[k + 1], i - k)); }
  get fork() { return this.p[N - 1]; }
  near(q: V3): { i: number; d: number } { let b = 0, d = 1e9; for (let i = 0; i < N; i++) { const l = dist(q, this.p[i]); if (l < d) { d = l; b = i; } } return { i: b, d }; }
  hash() { return [this.q[0].x, this.q[0].y, this.q[0].z, this.p[N - 1].x, this.p[N - 1].y]; }
}
