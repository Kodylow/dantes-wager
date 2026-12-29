import { attach, clamp, pose, REST, type Key, type Stance, type T3 } from './anim.ts';
import { P, type Pose, type Skel } from './skel.ts';
import type { Timed } from './cue.ts';

/** A key that may also say where the blade is on its arc. A cut is a circle about the breastbone, not a line between two hands, so it is written as angles:
 *  0 is straight ahead, minus is wound up, plus is past the target, and `u` is the way the blade goes as it passes the front. */
export interface Beat extends Key {
  /** Degrees of the hand, degrees of the blade, metres from the breastbone to the hand. */ a?: T3;
  /** Direction of travel at the front, as seen by the one who swings: x right, y up. */ u?: [number, number];
  /** How far hand and blade follow the arc: 0 as the key says, 1 as the arc says. */ arc?: number | [number, number];
  /** Degrees the whole body has turned to the left on the spot. */ spin?: number;
  /** Middle of the arc from the breastbone. */ c?: T3;
}
export interface Opts {
  base?: Required<Key>; marks?: readonly number[]; rest?: readonly [number, number];
  /** Where the feet should be from each moment on. They get there by stepping. */ steps?: readonly [number, Stance][];
  /** Between these moments the keys say where the feet are: in the air, kicking, or lying. */ own?: true | readonly [number, number][];
  /** Feet are written as if the hips were upright, and go with them. For bodies that fall and roll. */ hips?: boolean;
  /** Hands are written in body space, not on the chest. */ raw?: boolean;
  /** The blade goes into the ground here. */ deep?: boolean;
  /** Seconds by which the hips run ahead of the chest, and the free hand behind it. */ lead?: number;
}
const N = P.N, TH = N, PS = N + 1, R = N + 2, UX = N + 3, UY = N + 4, WH = N + 5, WB = N + 6, SPIN = N + 7, CX = N + 8, NC = N + 11, RAD = Math.PI / 180;
export class Motion implements Timed {
  readonly dur: number; readonly marks?: readonly number[]; readonly rest?: readonly [number, number]; readonly deep: boolean; private t: number[]; private v: Float32Array[]; private m: Float32Array[]; private o: Opts; private s = new Float32Array(NC); private st: Stance = { l: [0, 0, 0], r: [0, 0, 0] };
  constructor(beats: readonly [number, Beat][], o: Opts = {}) {
    this.o = o; this.marks = o.marks; this.rest = o.rest; this.deep = !!o.deep; const base = o.base ?? REST, n = beats.length; this.t = beats.map(b => b[0]); this.dur = this.t[n - 1]; let a: T3 = beats.find(b => b[1].a)?.[1].a ?? [0, 0, 0.5], u = beats.find(b => b[1].u)?.[1].u ?? [-1, 0];
    this.v = beats.map(([, b], i) => {
      const x = new Float32Array(NC), pr = b.pr ?? base.pr, ch = b.ch ?? base.ch; x.set(pose(b, base));
      // Eyes stay on the target unless a key says otherwise.
      if (!b.hd && (b.pr || b.ch)) { x[9] = -(pr[0] + ch[0]) * 0.8; x[10] = clamp(-(pr[1] + ch[1]) * 0.88, -1.35, 1.35); x[11] = -(pr[2] + ch[2]) * 0.7; }
      if (b.a) a = b.a; else { const next = beats.slice(i).find(q => q[1].a)?.[1].a; if (next && !(b.arc)) a = next; } if (b.u) u = b.u; const l = Math.hypot(u[0], u[1]) || 1, w = b.arc === undefined ? b.a ? 1 : 0 : b.arc, c = b.c ?? [0.1 - 0.08 * (b.two ?? base.two), 0.13, -0.04];
      x.set([a[0] * RAD, a[1] * RAD, a[2], u[0] / l, u[1] / l, typeof w === 'number' ? w : w[0], typeof w === 'number' ? w : w[1], (b.spin ?? 0) * RAD, c[0], c[1], c[2]], TH); return x;
    });
    this.m = this.v.map((v, i) => v.map((x, j) => { if (!i || i === n - 1) return 0; const p = (x - this.v[i - 1][j]) / (this.t[i] - this.t[i - 1]), q = (this.v[i + 1][j] - x) / (this.t[i + 1] - this.t[i]); return p * q <= 0 ? 0 : Math.sign(p) * Math.min(Math.abs(p + q) / 2, 3 * Math.min(Math.abs(p), Math.abs(q))); }));
  }
  private chan(t: number, from: number, to: number) {
    const T = this.t, n = T.length; let i = 0; while (i < n - 2 && t > T[i + 1]) i++; const h = T[i + 1] - T[i] || 1, s = clamp((t - T[i]) / h), a = this.v[i], b = this.v[i + 1], p = this.m[i], q = this.m[i + 1], s2 = s * s, s3 = s2 * s, c0 = 2 * s3 - 3 * s2 + 1, c1 = (s3 - 2 * s2 + s) * h, c2 = 3 * s2 - 2 * s3, c3 = (s3 - s2) * h;
    for (let j = from; j < to; j++) this.s[j] = c0 * a[j] + c1 * p[j] + c2 * b[j] + c3 * q[j];
  }
  /** Writes the whole body in body space. Feet are only final when `free(t)`. */
  sample(t: number, o: Pose, k: Skel) {
    const s = this.s, L = this.o.lead ?? 0; this.chan(t, 0, NC); if (L) { this.chan(t + L, 0, 6); this.chan(t - L * 0.6, 9, 15); } for (let i = 0; i < N; i++) o[i] = s[i];
    attach(k, o, this.o.raw ? 0 : 3, !!this.o.hips); if (this.o.hips) { o[24] -= o[3]; o[25] -= o[3]; }
    const wh = s[WH], wb = s[WB]; if (wh > 0.001 || wb > 0.001) {
      const l = Math.hypot(s[UX], s[UY]) || 1, ux = s[UX] / l, uy = s[UY] / l, st = Math.sin(s[TH]) * s[R], c = k.chestP, sb = Math.sin(s[PS]), cb = -Math.cos(s[PS]); const g = (i: number, x: number, w: number) => { o[i] += (x - o[i]) * w; };
      g(15, c.x + s[CX] + ux * st, wh); g(16, c.y + s[CX + 1] + uy * st, wh); g(17, c.z + s[CX + 2] - Math.cos(s[TH]) * s[R], wh); g(30, ux * sb, wb); g(31, uy * sb, wb); g(32, cb, wb);
    }
    const a = s[SPIN]; if (Math.abs(a) > 1e-4) { const sn = Math.sin(a), cs = Math.cos(a); for (const i of [0, 12, 15, 18, 21, 30]) { const x = o[i], z = o[i + 2]; o[i] = x * cs + z * sn; o[i + 2] = -x * sn + z * cs; } o[4] += a; o[26] += a; o[27] += a; }
    this.turn = a; return o;
  }
  private turn = 0;
  free(t: number) { const w = this.o.own; return w === true || !!w && w.some(q => t >= q[0] && t < q[1]); }
  /** Where the feet should be stepping to. Call after `sample`. */
  stance(t: number, or: Stance): Stance {
    let s = or; for (const q of this.o.steps ?? []) if (t >= q[0]) s = q[1]; if (Math.abs(this.turn) < 1e-3) return s; const sn = Math.sin(this.turn), cs = Math.cos(this.turn), r = (q: readonly [number, number, number], out: [number, number, number]) => { out[0] = q[0] * cs + q[1] * sn; out[1] = -q[0] * sn + q[1] * cs; out[2] = q[2] + this.turn; };
    r(s.l, this.st.l); r(s.r, this.st.r); this.st.quick = s.quick; return this.st;
  }
}
