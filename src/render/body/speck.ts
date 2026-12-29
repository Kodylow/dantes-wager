/** Noise for the surface of bodies, worked out once and kept in a small block that repeats. One look-up gives four unrelated values, each much as `mx_noise_float` would give it, at a fraction of the cost: that one hashes and blends eight corners for every value at every pixel. */
import { Data3DTexture, LinearFilter, RGBAFormat, RepeatWrapping, type Node } from 'three/webgpu';
import { float, Fn, If, texture3D } from 'three/tsl';

/** Cells to a side before it repeats, and points to a cell. */
const CELLS = 16, FINE = 4, N = CELLS * FINE;
/** One value for each point, -1 to 1, gradient noise that meets itself at the edges. */
export function speckled(): Float32Array {
  let s = 0x2545f491; const rand = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }, G = new Float32Array(CELLS ** 3 * 3); for (let i = 0; i < G.length; i += 3) { const h = rand() * 2 - 1, a = rand() * 6.2832, w = Math.sqrt(1 - h * h) * 1.42; G[i] = Math.cos(a) * w; G[i + 1] = Math.sin(a) * w; G[i + 2] = h * 1.42; }
  // No point lies on a corner, where such noise is always 0.
  const at = Array.from({ length: N }, (_, i) => { const x = (i + 0.5) / FINE, c = Math.floor(x), f = x - c; return { c, d: (c + 1) % CELLS, f, u: f * f * f * (f * (f * 6 - 15) + 10) }; }), out = new Float32Array(N ** 3), dot = (x: number, y: number, z: number, a: number, b: number, c: number) => { const i = ((z * CELLS + y) * CELLS + x) * 3; return G[i]! * a + G[i + 1]! * b + G[i + 2]! * c; }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
  let n = 0; for (const z of at) for (const y of at) for (const x of at) { const f = x.f, g = y.f, h = z.f, row = (Y: number, Z: number, b: number, c: number) => mix(dot(x.c, Y, Z, f, b, c), dot(x.d, Y, Z, f - 1, b, c), x.u); out[n++] = Math.max(-1, Math.min(1, mix(mix(row(y.c, z.c, g, h), row(y.d, z.c, g - 1, h), y.u), mix(row(y.c, z.d, g, h - 1), row(y.d, z.d, g - 1, h - 1), y.u), z.u))); }
  return out;
}
let block: Data3DTexture | null = null;
function baked() {
  if (block) return block; const v = speckled(), d = new Uint8Array(v.length * 4), wrap = (x: number) => x % N; let i = 0;
  // The other three are the same field from far away in it.
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [a, b, c] of [[0, 0, 0], [21, 38, 11], [42, 13, 35], [9, 51, 54]] as const) d[i++] = Math.round((v[(wrap(z + c) * N + wrap(y + b)) * N + wrap(x + a)]! * 0.5 + 0.5) * 255);
  block = new Data3DTexture(d, N, N, N); block.format = RGBAFormat; block.wrapS = block.wrapT = block.wrapR = RepeatWrapping; block.magFilter = block.minFilter = LinearFilter; block.unpackAlignment = 1; block.needsUpdate = true; return block;
}
/** Four values, -1 to 1, where `p` counts cells as it would for `mx_noise_float`. It may be asked for inside a branch. */
export const speck = (p: Node<'vec3'>) => texture3D(baked(), p.div(CELLS)).level(float(0)).mul(2).sub(1) as unknown as Node<'vec4'>;
/** What `f` makes where `on` holds, and `none` elsewhere without working it out. Everything `f` needs must be built inside it. */
export const onlyIf = <T extends Node<'float'> | Node<'vec3'> | Node<'vec4'> | Node<'bool'>>(on: Node<'bool'>, none: T, f: () => T): T => Fn(() => { const o = (none as unknown as { toVar(): T & { assign(x: T): void } }).toVar(); If(on, () => { o.assign(f()); }); return o; })() as unknown as T;
