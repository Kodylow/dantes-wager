import { Data3DTexture, LinearFilter, RepeatWrapping, RGBAFormat } from 'three/webgpu';
import * as TSL from 'three/tsl';
/**
 * The noise that three.js offers (`mx_noise_float` and its kin), worked out once into a volume and read from there: one look-up in place of eight hashes and gradients.
 * Same names, same hash, same scale, so a material changes over by changing its import, and its pattern stays where it was within 8 units of the origin of the noise. Past that it repeats, every 16 units.
 * Far off it fades to its mean, nought. So where a threshold on it cuts holes, nought must fall on the side that stays.
 * For something read by few pixels, that must never repeat, or whose holes must show far off, take three's own.
 */
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const { dot, float, Fn, fract, max, smoothstep, step, texture3D, vec3 } = TSL as unknown as Record<keyof typeof TSL, N>;
const rot = (x: number, k: number) => (x << k) | (x >>> (32 - k)), fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Three's hash of a corner of the lattice. */
export function hash(x: number, y: number, z: number): number {
  const s = (0xdeadbeef + 12 + 13) | 0; let a = (s + x) | 0, b = (s + y) | 0, c = (s + z) | 0;
  c ^= b; c = (c - rot(b, 14)) | 0; a ^= c; a = (a - rot(c, 11)) | 0; b ^= a; b = (b - rot(a, 25)) | 0; c ^= b; c = (c - rot(b, 16)) | 0;
  a ^= c; a = (a - rot(c, 4)) | 0; b ^= a; b = (b - rot(a, 14)) | 0; c ^= b; c = (c - rot(b, 24)) | 0; return c >>> 0;
}
/** One repeat of the noise, `wide` units each way about the origin, for the byte of the hash at `shift`. Values run x fastest, and the first stands at half a reading, where a texture has the middle of its first texel. */
export function bake(wide: number, FINE: number, shift = 0): Float32Array {
  const n = wide * FINE, out = new Float32Array(n * n * n), H = new Uint8Array(wide ** 3), half = wide / 2, at = (x: number, y: number, z: number) => H[((z % wide) * wide + (y % wide)) * wide + (x % wide)]!;
  // Texture nought lies at noise nought, so corner i stands for i, or for i less one repeat in the upper half: the pattern about the origin is three's own.
  const real = (i: number) => i < half ? i : i - wide; for (let z = 0, i = 0; z < wide; z++) for (let y = 0; y < wide; y++) for (let x = 0; x < wide; x++) H[i++] = (hash(real(x), real(y), real(z)) >>> shift) & 15;
  const grad = (h: number, x: number, y: number, z: number) => { const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); }, F = Array.from({ length: FINE }, (_, k) => (k + 0.5) / FINE), W = F.map(fade);
  for (let k = 0, i = 0; k < n; k++) for (let j = 0; j < n; j++) {
    const Z = Math.floor(k / FINE), Y = Math.floor(j / FINE), z = F[k % FINE]!, y = F[j % FINE]!, w = W[k % FINE]!, v = W[j % FINE]!;
    for (let X = 0; X < wide; X++) {
      const a = at(X, Y, Z), b = at(X + 1, Y, Z), c = at(X, Y + 1, Z), d = at(X + 1, Y + 1, Z), e = at(X, Y, Z + 1), f = at(X + 1, Y, Z + 1), g = at(X, Y + 1, Z + 1), h = at(X + 1, Y + 1, Z + 1);
      for (let q = 0; q < FINE; q++) {
        const x = F[q]!, u = W[q]!, m = (p: number, r: number, t: number) => p + (r - p) * t;
        out[i++] = 0.982 * m(m(m(grad(a, x, y, z), grad(b, x - 1, y, z), u), m(grad(c, x, y - 1, z), grad(d, x - 1, y - 1, z), u), v), m(m(grad(e, x, y, z - 1), grad(f, x - 1, y, z - 1), u), m(grad(g, x, y - 1, z - 1), grad(h, x - 1, y - 1, z - 1), u), v), w);
      }
    }
  }
  return out;
}
/** Second differences of a repeating volume along `step`: how it bends from one reading to the next. */
const bend = (v: Float32Array, n: number, step: number): Float32Array => { const out = new Float32Array(v.length), whole = step * n; for (let i = 0; i < v.length; i++) { const k = Math.floor(i / step) % n; out[i] = v[k ? i - step : i - step + whole]! + v[k < n - 1 ? i + step : i + step - whole]! - 2 * v[i]!; } return out; };
/** A volume repeats every WIDE units, with FINE readings to the unit. A quarter of a million small numbers: a card keeps that much close at hand, and more is slower. */
const WIDE = 16, FINE = 4;
/** What the volume holds. Reading in a straight line from value to value cuts the peaks and leaves an edge at every reading, which a relief taken from the slope shows as blocks. So each reading carries its bend along x, y and z as well, and `mx_noise_float` rounds the line by it: still one look-up. */
export const curved = (wide = WIDE, fine = FINE): Float32Array[] => { const v = bake(wide, fine), n = wide * fine; return [v, bend(v, n, 1), bend(v, n, n), bend(v, n, n * n)]; };
/** Made when a material first asks. Without a page there is nothing to draw, and the tests need not wait for it. */
const volume = (make: () => Float32Array[]) => {
  let n = WIDE * FINE; if (typeof document === 'undefined') { n = 1; make = () => [new Float32Array(1)]; }
  const data = new Uint8Array(n * n * n * 4); make().forEach((b, k) => { for (let i = 0; i < b.length; i++) data[i * 4 + k] = Math.max(0, Math.min(255, Math.round((b[i]! + 1) * 127.5))); });
  const t = new Data3DTexture(data, n, n, n); t.format = RGBAFormat; t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = t.wrapR = RepeatWrapping; t.needsUpdate = true; return texture3D(t);
};
let one: N, three: N;
/**
 * three.js keeps no smaller copies of a volume, so far ground read it at random and waited on memory for every pixel: on an Apple chip that took seven times as long as three's own noise.
 * But where a pixel spans half a unit the noise cannot be drawn, only shimmer. From there it goes to its mean, and every reading falls on one spot. So it costs the same near and far, a fifth of three's (tools/gpu/noise.mjs).
 */
const look = (all: N, at: N): N => all.sample(at.div(WIDE)).level(0).context(STILL).mul(2).sub(1);
// `bumpMap` moves every look-up under it by a pixel to find a slope. It never could move three's noise, so it must not move this: many a level bumps by noise and was painted with that lying flat.
const STILL = { forceUVContext: false, getUV: null };
/** Reads `all` at `p` and hands the reading and its place to `make`. Vertices have no neighbours to measure a span by, and are few. */
const calm = (all: N, p: N, make: (s: N, at: N) => N): N => Fn((builder: N) => {
  const q = vec3(p).toVar(); if (builder.shaderStage !== 'fragment') return make(look(all, q).toVar(), q);
  const span = max(q.dFdx().length(), q.dFdy().length()).toVar(), at = q.mul(step(span, 0.6)).toVar(); return make(look(all, at).toVar(), at).mul(smoothstep(0.6, 0.3, span));
})();
const scaled = (v: N, amplitude: N, pivot: N): N => amplitude === 1 && pivot === 0 ? v : v.mul(amplitude).add(pivot);
export const mx_noise_float = ((p: N, amplitude: N = 1, pivot: N = 0): N => scaled(calm(one ??= volume(curved), p, (s, at) => { const t = fract(at.mul(FINE).sub(0.5)).toVar(); return s.x.sub(dot(t.mul(t.oneMinus()), s.yzw).mul(0.5)); }), amplitude, pivot)) as unknown as typeof TSL.mx_noise_float;
/** No room for the bend with three in one, so the peaks are raised by what the straight reading cuts on the average. */
const triple = () => [0, 8, 16].map(k => { const v = bake(WIDE, FINE, k), n = WIDE * FINE, b = [bend(v, n, 1), bend(v, n, n), bend(v, n, n * n)]; return v.map((x, i) => x - (b[0]![i]! + b[1]![i]! + b[2]![i]!) / 12); });
export const mx_noise_vec3 = ((p: N, amplitude: N = 1, pivot: N = 0): N => scaled(calm(three ??= volume(triple), p, s => s.xyz), amplitude, pivot)) as unknown as typeof TSL.mx_noise_vec3;
/** `octaves` is a plain number here: the readings are written out one after another. */
export const mx_fractal_noise_float = ((p: N, octaves = 3, lacunarity = 2, diminish = 0.5, amplitude: N = 1): N => { let sum: N = null; for (let i = 0; i < octaves; i++) { const v: N = mx_noise_float(i ? vec3(p).mul(lacunarity ** i) : p).mul(diminish ** i); sum = sum ? sum.add(v) : v; } return (sum ?? float(0)).mul(amplitude); }) as unknown as typeof TSL.mx_fractal_noise_float;
