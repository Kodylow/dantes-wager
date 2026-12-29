import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three/webgpu';
/** Seeded value noise, smooth and cheap. Everything here runs once, at load. */
const hash = (x: number, y: number, z: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = (t: number) => t * t * (3 - 2 * t), mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function noise(x: number, y: number, z: number) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = sm(x - i), v = sm(y - j), w = sm(z - k);
  const e = (a: number, b: number) => mix(mix(hash(i, j + a, k + b), hash(i + 1, j + a, k + b), u), 0, 0);
  return mix(mix(e(0, 0), e(1, 0), v), mix(e(0, 1), e(1, 1), v), w) * 2 - 1;
}
export const fbm = (x: number, y: number, z: number, o = 3) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x = x * 2.03 + 11.3; y = y * 2.03 + 5.1; z = z * 2.03 + 7.7; a *= 0.5; } return s; };

export type Sdf = (x: number, y: number, z: number) => number;
export const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
type P = [number, number, number];
/** Distance to a capsule whose radius changes along its length. */
export function limb(x: number, y: number, z: number, a: P, b: P, ra: number, rb = ra) {
  const px = x - a[0], py = y - a[1], pz = z - a[2], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - mix(ra, rb, t);
}
/** Surface nets: turns a distance field into one smooth skin. */
export function sculpt(f: Sdf, lo: P, hi: P, cell: number): BufferGeometry {
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / cell) + 1), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[id(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const at = new Int32Array(V.length).fill(-1), pos: number[] = [], nor: number[] = [], idx: number[] = [], g = new Vector3(), e = cell * 0.5;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0;
    for (let a = 0; a < 3; a++) for (let q = 0; q < 4; q++) {
      const s = [0, 0, 0]; s[(a + 1) % 3] = q & 1; s[(a + 2) % 3] = q >> 1; const t = [...s]; t[a] = 1;
      const d0 = V[id(i + s[0], j + s[1], k + s[2])], d1 = V[id(i + t[0], j + t[1], k + t[2])]; if (d0 < 0 === d1 < 0) continue;
      const u = d0 / (d0 - d1); c++; x += i + s[0] + (a === 0 ? u : 0); y += j + s[1] + (a === 1 ? u : 0); z += k + s[2] + (a === 2 ? u : 0);
    }
    if (!c) continue;
    x = lo[0] + x / c * cell; y = lo[1] + y / c * cell; z = lo[2] + z / c * cell; at[id(i, j, k)] = pos.length / 3; pos.push(x, y, z);
    g.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize(); nor.push(g.x, g.y, g.z);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = V[id(i, j, k)] < 0;
    if (s !== V[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], !s);
    if (s !== V[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], !s);
    if (s !== V[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], !s);
  }
  const G = new BufferGeometry(); G.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); G.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); G.setIndex(idx); return G;
}
/** Give a geometry a flat tint, and a uv that says it stands in the open, so it can merge with the stone. */
export function tint(g: BufferGeometry, hex: number, vary = 0): BufferGeometry {
  const c = new Color(hex), p = g.getAttribute('position'), a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = 1 + vary * fbm(p.getX(i) * 0.4, p.getY(i) * 0.4, p.getZ(i) * 0.4) * 2; a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; }
  g.setAttribute('color', new BufferAttribute(a, 3)); if (!g.getAttribute('uv')) g.setAttribute('uv', new BufferAttribute(new Float32Array(p.count * 2).fill(1), 2)); return g;
}
/** The same body with far fewer faces: every point in one cell of a grid becomes one point, let in by `inset` along its normal. */
export function coarse(g: BufferGeometry, cell: number, inset = 0): BufferGeometry {
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), K = g.getAttribute('aSkin'), ix = g.index!, ids = new Map<string, number>(), to: number[] = [], sum: number[][] = [], out: number[] = [], f = (v: number) => Math.floor(v / cell);
  for (let i = 0; i < P.count; i++) { const k = `${f(P.getX(i))},${f(P.getY(i))},${f(P.getZ(i))}`; let n = ids.get(k); if (n === undefined) { ids.set(k, n = sum.length); sum.push([0, 0, 0, 0, 0, 0, 0, K ? K.getX(i) : 1, K ? K.getY(i) : 0]); } to.push(n); const s = sum[n]; s[0] += P.getX(i); s[1] += P.getY(i); s[2] += P.getZ(i); s[3] += N.getX(i); s[4] += N.getY(i); s[5] += N.getZ(i); s[6]++; }
  for (let i = 0; i < ix.count; i += 3) { const a = to[ix.getX(i)], b = to[ix.getX(i + 1)], c = to[ix.getX(i + 2)]; if (a !== b && b !== c && c !== a) out.push(a, b, c); }
  const pos: number[] = [], skin: number[] = []; for (const s of sum) { const l = Math.hypot(s[3], s[4], s[5]) || 1; for (let a = 0; a < 3; a++) pos.push(s[a] / s[6] - s[3 + a] / l * inset); skin.push(s[7], s[8]); }
  const o = new BufferGeometry(); o.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); o.setAttribute('aSkin', new BufferAttribute(new Float32Array(skin), 2)); o.setIndex(out); o.computeVertexNormals(); return o;
}
