/** Offline sound sculpting on plain arrays: no WebAudio, no DOM. Recipes draw into a `Clip`; the bank turns clips into AudioBuffers. */
export type Buf = Float32Array<ArrayBuffer>;
export type Rnd = () => number;
export const seeded = (seed: number): Rnd => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const db = (x: number) => 10 ** (x / 20);

export type FilterKind = 'lp' | 'hp' | 'bp' | 'shelf';
/** RBJ biquad. `bp` has unity peak gain. */
export class Biquad {
  private b0 = 1; private b1 = 0; private b2 = 0; private a1 = 0; private a2 = 0; private x1 = 0; private x2 = 0; private y1 = 0; private y2 = 0;
  private kind: FilterKind; private sr: number;
  constructor(kind: FilterKind, sr: number, f = 1000, q = 0.707) { this.kind = kind; this.sr = sr; this.set(f, q); }
  set(f: number, q: number, gain = 4) {
    const w = 2 * Math.PI * Math.min(f, this.sr * 0.47) / this.sr, c = Math.cos(w), al = Math.sin(w) / (2 * q); let a0 = 1 + al, b0: number, b1: number, b2: number, a1 = -2 * c, a2 = 1 - al;
    if (this.kind === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (this.kind === 'hp') { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; } else if (this.kind === 'bp') { b0 = al; b1 = 0; b2 = -al; }
    else { const A = 10 ** (gain / 40), r = 2 * Math.sqrt(A) * al; b0 = A * (A + 1 + (A - 1) * c + r); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - r); a0 = A + 1 - (A - 1) * c + r; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - r; }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
  }
  run(x: number) { const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}

/** Peak loudness: loudest 100 ms after ITU K-weighting, in dB. How loud a hit seems, which peak level does not tell you. */
export function loudness(x: Buf, sr: number, win = 0.1): number {
  const hp = new Biquad('hp', sr, 38, 0.5), sh = new Biquad('shelf', sr, 1500, 0.7), w = Math.round(win * sr), hop = w >> 2; let best = 0, acc = 0, n = 0; const ring = [0, 0, 0, 0];
  for (let i = 0; i < x.length; i++) { const y = sh.run(hp.run(x[i])); acc += y * y; if ((i + 1) % hop === 0) { ring[n++ & 3] = acc; acc = 0; best = Math.max(best, ring[0] + ring[1] + ring[2] + ring[3]); } }
  return 10 * Math.log10(Math.max(best, acc) / w + 1e-12);
}

type Sweep = number | [number, number];
const sweep = (s: Sweep, u: number) => typeof s === 'number' ? s : s[0] * (s[1] / s[0]) ** u;
/** `tau` decays exponentially after `att`; `env` (over 0..1) replaces both. */
export interface Shape { at?: number; dur: number; amp?: number; att?: number; tau?: number; env?: (u: number) => number }
export interface Noise extends Shape { kind?: FilterKind; f: Sweep; q?: number; poles?: 1 | 2; /** Random amplitude flutter per second, for cloth and tearing. */ rough?: number }
export interface Tone extends Shape { f: Sweep; /** Harmonic brightness 0..1. */ rich?: number; am?: [number, number]; curve?: number }
export interface Grains { at?: number; dur: number; n: number; f: [number, number]; tau: [number, number]; amp?: number; env?: (u: number) => number; noisy?: number }
/** [frequency, amplitude, seconds to fall 60 dB] */
export type Mode = [number, number, number];

/** Gain that makes a band of white noise as strong as a sine of the same `amp`, however narrow the band. */
const band = (kind: FilterKind, f: number, q: number, sr: number) => { const ny = sr / 2, bw = kind === 'bp' ? 1.57 * f / q : kind === 'lp' ? 1.1 * f : ny - f; return 1.22 * Math.sqrt(ny / Math.max(20, Math.min(bw, ny))); };
export const bell = (u: number) => Math.sin(Math.PI * u) ** 2;
export const swell = (peak: number, sharp = 2) => (u: number) => u < peak ? (u / peak) ** sharp : ((1 - u) / (1 - peak)) ** sharp;

export class Clip {
  out: Buf; sr: number; rnd: Rnd;
  constructor(sr: number, dur: number, rnd: Rnd) { this.sr = sr; this.out = new Float32Array(Math.ceil(dur * sr)); this.rnd = rnd; }
  r(a: number, b: number) { return a + (b - a) * this.rnd(); }
  private shape(o: Shape, i: number, n: number) { const t = i / this.sr; if (o.env) return o.env(i / n); const a = o.att ?? 0.002; return (t < a ? t / a : Math.exp(-(t - a) / (o.tau ?? o.dur / 5))) * Math.min(1, (n - i) / (0.004 * this.sr)); }
  noise(o: Noise) {
    const s0 = Math.round((o.at ?? 0) * this.sr), n = Math.min(Math.round(o.dur * this.sr), this.out.length - s0), q = o.q ?? 0.8, amp = o.amp ?? 1, kind = o.kind ?? 'bp', f1 = new Biquad(kind, this.sr, sweep(o.f, 0), q), f2 = o.poles === 2 ? new Biquad(kind, this.sr, sweep(o.f, 0), q) : null;
    let fl = 1, ft = 1, eq = band(kind, sweep(o.f, 0), q, this.sr); const moving = typeof o.f !== 'number', rate = (o.rough ?? 0) / this.sr;
    for (let i = 0; i < n; i++) {
      if (moving && !(i & 31)) { const f = sweep(o.f, i / n); f1.set(f, q); f2?.set(f, q); eq = band(kind, f, q, this.sr); }
      if (rate) { if (this.rnd() < rate) ft = this.rnd() ** 2 * 1.6; fl += (ft - fl) * 0.004; }
      let x = f1.run(this.rnd() * 2 - 1); if (f2) x = f2.run(x); this.out[s0 + i] += x * amp * eq * fl * this.shape(o, i, n);
    }
    return this;
  }
  tone(o: Tone) {
    const s0 = Math.round((o.at ?? 0) * this.sr), n = Math.min(Math.round(o.dur * this.sr), this.out.length - s0), amp = o.amp ?? 1, rich = o.rich ?? 0, curve = o.curve ?? 1; let ph = 0, dp = 0; const fixed = typeof o.f === 'number';
    for (let i = 0; i < n; i++) {
      if (!i || !fixed && !(i & 15)) dp = 2 * Math.PI * sweep(o.f, (i / n) ** curve) / this.sr; ph += dp; let x = Math.sin(ph); if (rich) x += rich * (Math.sin(2 * ph) * 0.6 + Math.sin(3 * ph) * 0.45 * rich + Math.sin(5 * ph) * 0.3 * rich);
      if (o.am) x *= 1 - o.am[1] * (0.5 + 0.5 * Math.cos(2 * Math.PI * o.am[0] * i / this.sr)); this.out[s0 + i] += x * amp * this.shape(o, i, n);
    }
    return this;
  }
  /** Struck object: a sum of ringing modes. Two multiplies per sample each, so long bells stay cheap. */
  modes(at: number, amp: number, list: Mode[], att = 0) {
    const s0 = Math.round(at * this.sr), a = att * this.sr;
    for (const [f, g, t60] of list) {
      if (f > this.sr * 0.45) continue; const n = Math.min(this.out.length - s0, Math.round(t60 * 1.2 * this.sr)), r = Math.exp(-6.91 / (t60 * this.sr)), w = 2 * Math.PI * f / this.sr, k = 2 * r * Math.cos(w), r2 = r * r; let y1 = 0, y2 = -Math.sin(w) / r;
      for (let i = 0; i < n; i++) { const y = i ? k * y1 - r2 * y2 : 0; y2 = i ? y1 : y2; y1 = y; this.out[s0 + i] += y * amp * g * (i < a ? i / a : 1); }
    }
    return this;
  }
  /** Many tiny impacts: grit, embers, ice, rain. */
  grains(o: Grains) {
    for (let k = 0; k < o.n; k++) {
      const u = this.rnd(), s0 = Math.round(((o.at ?? 0) + u * o.dur) * this.sr), f = o.f[0] * (o.f[1] / o.f[0]) ** this.rnd(), tau = this.r(o.tau[0], o.tau[1]), g = (o.amp ?? 1) * this.rnd() ** 2 * (o.env ? o.env(u) : 1), n = Math.min(Math.round(tau * 6 * this.sr), this.out.length - s0), bp = o.noisy ? new Biquad('bp', this.sr, f, 1.5) : null, w = 2 * Math.PI * f / this.sr, dec = Math.exp(-1 / (tau * this.sr)); let e = 1; const eq = band('bp', f, 1.5, this.sr) * 0.7;
      for (let i = 0; i < n; i++) { this.out[s0 + i] += g * e * (bp ? bp.run(this.rnd() * 2 - 1) * eq : Math.sin(w * i)); e *= dec; }
    }
    return this;
  }
  /** Voiced throat: pulse harmonics through three vowel resonances. Wordless by design. */
  throat(o: { at?: number; dur: number; amp?: number; f0: (u: number) => number; v0: V; v1: V; breath?: number; env: (u: number) => number; rough?: number }) {
    const s0 = Math.round((o.at ?? 0) * this.sr), n = Math.min(Math.round(o.dur * this.sr), this.out.length - s0), F = [0, 1, 2].map(() => new Biquad('bp', this.sr)), G = [1, 0.5, 0.18], tilt = new Biquad('lp', this.sr, 1400, 0.6); let ph = this.rnd(), jit = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n; if (!(i & 63)) F.forEach((f, k) => f.set(o.v0[k] + (o.v1[k] - o.v0[k]) * u, 7 + k * 2));
      jit += ((this.rnd() * 2 - 1) - jit) * 0.002; const f = o.f0(u) * (1 + jit * 0.25 * (1 + (o.rough ?? 0) * 4)); ph += f / this.sr; if (ph >= 1) ph -= 1;
      const x = tilt.run((1 - 2 * ph) * (1 - (o.breath ?? 0.3)) + (this.rnd() * 2 - 1) * (o.breath ?? 0.3) * 1.5); let y = 0; for (let k = 0; k < 3; k++) y += F[k].run(x) * G[k]; this.out[s0 + i] += y * (o.amp ?? 1) * o.env(u);
    }
    return this;
  }
  filter(kind: FilterKind, f: number, q = 0.707) { const b = new Biquad(kind, this.sr, f, q); for (let i = 0; i < this.out.length; i++) this.out[i] = b.run(this.out[i]); return this; }
  drive(k: number) { let p = 0; for (const x of this.out) p = Math.max(p, Math.abs(x)); if (p) for (let i = 0; i < this.out.length; i++) this.out[i] = Math.tanh(this.out[i] / p * k); return this; }
  reverse() { this.out.reverse(); return this; }
}
export type V = [number, number, number];
export const VOWEL: Record<'a' | 'o' | 'u' | 'e' | 'm', V> = { a: [700, 1150, 2500], o: [430, 820, 2400], u: [310, 700, 2250], e: [450, 1750, 2500], m: [250, 1000, 2100] };

/** Set perceived level, remove DC, round off anything that would clip, and guarantee silent edges. */
export function finish(x: Buf, sr: number, target: number, looped = false): Buf {
  const dc = new Biquad('hp', sr, 24, 0.7); for (let i = 0; i < x.length; i++) x[i] = dc.run(x[i]);
  const g = db(target - loudness(x, sr)), f = Math.min(Math.round(0.006 * sr), x.length >> 1);
  for (let i = 0; i < x.length; i++) { let y = x[i] * g; const a = Math.abs(y); if (a > 0.6) y = Math.sign(y) * (0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35)); x[i] = y; }
  if (!looped) for (let i = 0; i < f; i++) { x[x.length - 1 - i] *= i / f; if (i < 24) x[i] *= i / 24; }
  return x;
}
/** Fold the tail into the head so a buffer repeats without a seam. */
export function seamless(x: Buf, fade: number): Buf {
  const n = x.length - fade, y = new Float32Array(n); y.set(x.subarray(0, n)); for (let i = 0; i < fade; i++) { const u = i / fade; y[i] = x[i] * Math.sqrt(u) + x[n + i] * Math.sqrt(1 - u); } return y;
}
