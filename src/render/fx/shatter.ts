import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three/webgpu';
import { rng } from '../../sim/math.ts';

const SIZE = 512, warp = (x: number, y: number) => 0.022 * Math.sin(6.283 * (3 * x + 2 * y)) + 0.012 * Math.sin(6.283 * (7 * y - 5 * x) + 1.3) + 0.006 * Math.sin(6.283 * (17 * x + 13 * y) + 4);
let made: DataTexture | null = null;
/**
 * Broken stone, one tile that repeats: red is how far a point lies from the edge of its slab, green the same for the splinters within, both 0 at the crack;
 * blue and alpha are how that slab leans, 0.5 being level. Whoever reads it decides how wide the cracks stand open.
 */
export function shatterTexture(): DataTexture {
  if (made) return made; const d = new Uint8Array(SIZE * SIZE * 4), R = rng(4177);
  const cells = (n: number) => { const P = Float32Array.from({ length: n * n * 2 }, () => 0.1 + R() * 0.8), lean = Float32Array.from({ length: n * n * 2 }, () => R()); return [(x: number, y: number): [number, number] => {
    const i = Math.floor(x * n), j = Math.floor(y * n); let a = 9, b = 9, id = 0, ax = 0, ay = 0, bx = 0, by = 0; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const u = ((i + p) % n + n) % n, v = ((j + q) % n + n) % n, o = (v * n + u) * 2, X = i + p + P[o]! - x * n, Y = j + q + P[o + 1]! - y * n, l = X * X + Y * Y; if (l < a) { b = a; bx = ax; by = ay; a = l; ax = X; ay = Y; id = o; } else if (l < b) { b = l; bx = X; by = Y; } }
    // True distance to the line between the two nearest, so that every crack is as wide as every other.
    const l = Math.hypot(bx - ax, by - ay) || 1; return [((ax + bx) / 2 * (bx - ax) + (ay + by) / 2 * (by - ay)) / l, id]; }, lean] as const; };
  const [big, lean] = cells(6), [small] = cells(19);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const u = x / SIZE, v = y / SIZE, a = u + warp(u, v), b = v + warp(v + 0.37, u), [e, id] = big(a, b), [f] = small(a, b), o = (y * SIZE + x) * 4; d[o] = Math.min(255, e * 510); d[o + 1] = Math.min(255, f * 510); d[o + 2] = lean[id]! * 255; d[o + 3] = lean[id + 1]! * 255; }
  made = new DataTexture(d, SIZE, SIZE, RGBAFormat); made.wrapS = made.wrapT = RepeatWrapping; made.magFilter = LinearFilter; made.minFilter = LinearMipmapLinearFilter; made.generateMipmaps = true; made.anisotropy = 8; made.needsUpdate = true; return made;
}
