import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three/webgpu';
import { rng } from '../../sim/math.ts';

const SIZE = 256;
const fade = (t: number) => t * t * (3 - 2 * t);
/** Value noise that repeats every `period` cells, so the baked texture tiles. */
function lattice(period: number, rand: () => number) {
  const g = Float32Array.from({ length: period * period }, rand);
  return (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = fade(x - ix), fy = fade(y - iy);
    const x0 = ix % period, x1 = (x0 + 1) % period, y0 = (iy % period) * period, y1 = ((iy + 1) % period) * period;
    const a = g[y0 + x0] + (g[y0 + x1] - g[y0 + x0]) * fx, b = g[y1 + x0] + (g[y1 + x1] - g[y1 + x0]) * fx;
    return a + (b - a) * fy;
  };
}
let baked: DataTexture | null = null;
/** Tiling noise shared by every effect: R billowing fbm, G second fbm, B ridged veins, A fine grain. Baked once, so shaders pay one fetch instead of octaves. */
export function noiseTexture(): DataTexture {
  if (baked) return baked;
  const rand = rng(1321), d = new Uint8Array(SIZE * SIZE * 4), P = [4, 8, 16, 32, 64];
  const layers = [0, 1, 2].map(() => P.map(p => lattice(p, rand)));
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const out = [0, 0, 0]; let amp = 0.5;
    for (let o = 0; o < P.length; o++, amp *= 0.52) for (let c = 0; c < 3; c++) {
      const n = layers[c][o](x / SIZE * P[o], y / SIZE * P[o]); out[c] += (c === 2 ? 1 - Math.abs(n * 2 - 1) : n) * amp;
    }
    const i = (y * SIZE + x) * 4;
    // Stretch the narrow middle of the fbm histogram over the full byte.
    for (let c = 0; c < 2; c++) d[i + c] = Math.max(0, Math.min(255, (out[c] / 0.965 - 0.5) * 420 + 128));
    d[i + 2] = Math.max(0, Math.min(255, (out[2] / 0.965) ** 2 * 300)); d[i + 3] = rand() * 255;
  }
  baked = new DataTexture(d, SIZE, SIZE, RGBAFormat); baked.wrapS = baked.wrapT = RepeatWrapping;
  baked.magFilter = LinearFilter; baked.minFilter = LinearMipmapLinearFilter; baked.generateMipmaps = true; baked.anisotropy = 4; baked.needsUpdate = true;
  return baked;
}
