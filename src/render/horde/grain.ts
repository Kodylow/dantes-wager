import { Data3DTexture, LinearFilter, RedFormat, RepeatWrapping, UnsignedByteType } from 'three/webgpu';
import { texture3D } from 'three/tsl';
import type { Node } from 'three/webgpu';
import { rng } from '../../sim/math.ts';

/** A block of soft noise worked out once and looked up ever after. Working it out for every pixel of every demon cost ten milliseconds a frame on an Apple chip. */
const N = 64, CELLS = 16; let made: Data3DTexture | null = null;
function block(): Data3DTexture {
  if (made) return made; const r = rng(77), G = new Float32Array(CELLS ** 3 * 3), D = new Uint8Array(N ** 3), S = N / CELLS, f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let i = 0; i < G.length; i += 3) { const z = r() * 2 - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z); G[i] = Math.cos(a) * q; G[i + 1] = Math.sin(a) * q; G[i + 2] = z; }
  const dot = (x: number, y: number, z: number, u: number, v: number, w: number) => { const i = ((x % CELLS) * CELLS + y % CELLS) * CELLS * 3 + (z % CELLS) * 3; return G[i]! * u + G[i + 1]! * v + G[i + 2]! * w; }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
  for (let k = 0, o = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, o++) {
    const x = i / S, y = j / S, z = k / S, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = x - X, v = y - Y, w = z - Z, a = f(u), b = f(v), c = f(w);
    const n = mix(mix(mix(dot(X, Y, Z, u, v, w), dot(X + 1, Y, Z, u - 1, v, w), a), mix(dot(X, Y + 1, Z, u, v - 1, w), dot(X + 1, Y + 1, Z, u - 1, v - 1, w), a), b), mix(mix(dot(X, Y, Z + 1, u, v, w - 1), dot(X + 1, Y, Z + 1, u - 1, v, w - 1), a), mix(dot(X, Y + 1, Z + 1, u, v - 1, w - 1), dot(X + 1, Y + 1, Z + 1, u - 1, v - 1, w - 1), a), b), c);
    D[o] = Math.max(0, Math.min(255, Math.round((n * 1.39 * 0.5 + 0.5) * 255)));
  }
  const t = new Data3DTexture(D, N, N, N); t.format = RedFormat; t.type = UnsignedByteType; t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = t.wrapR = RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return made = t;
}
/** 0 to 1, about 0.5. One unit of `p` is one lump, and it comes round again after sixteen. */
export const grain = (p: Node<'vec3'>) => texture3D(block(), p.div(CELLS)).r;
