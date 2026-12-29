/** Small sculptor's kit for Dis: noise, lofts, chiselled blocks and a surface-nets mesher for bodies. */
import { BoxGeometry, BufferAttribute, BufferGeometry, Vector3 } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const hash = (x: number, y: number, z: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth value noise, -1 to 1. */
export function noise(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (t: number) => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z), m = (a: number, b: number, t: number) => a + (b - a) * t;
  return 2 * m(m(m(hash(X, Y, Z), hash(X + 1, Y, Z), u), m(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v), m(m(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), m(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w) - 1;
}
export const fbm = (x: number, y: number, z: number, o = 3) => { let a = 1, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); n += a; a *= 0.5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; } return s / n; };
/** Sharp crests, for ice and torn rock. */
export const ridge = (x: number, y: number, z: number) => 1 - 2 * Math.abs(noise(x, y, z));

/** Every part ends as plain position + normal so parts of one matter merge into one mesh. */
export const plain = (g: BufferGeometry) => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; };
export const facet = (g: BufferGeometry) => { const n = plain(g.index ? g.toNonIndexed() : g); n.computeVertexNormals(); return n; };
export const join = (gs: BufferGeometry[]) => { const a = gs.map(g => plain(g.index ? g.toNonIndexed() : g)); return a.length ? mergeGeometries(a)! : new BufferGeometry(); };

export type Point = (u: number, v: number) => [number, number, number];
/** Grid surface; `closed` joins the u seam. `keep` can cut holes by triangle centre. */
export function sheet(nu: number, nv: number, f: Point, o: { closed?: boolean; flip?: boolean; flat?: boolean; keep?: (x: number, y: number, z: number) => boolean } = {}) {
  const p: number[] = [], ix: number[] = [], w = o.closed ? nu : nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) p.push(...f(i / nu, j / nv));
  const tri = (a: number, b: number, c: number) => { if (o.keep) { const m = (k: number) => (p[a * 3 + k] + p[b * 3 + k] + p[c * 3 + k]) / 3; if (!o.keep(m(0), m(1), m(2))) return; } if (o.flip) ix.push(a, c, b); else ix.push(a, b, c); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = j * w + (i + 1) % w, c = a + w, d = b + w; tri(a, b, c); tri(b, d, c); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals(); return o.flat ? facet(g) : g;
}

export interface Block { x: number; top: number; z: number; w: number; h: number; d: number; yaw: number }
/** A collision box made to look broken by hand. The top stays true to within a few centimetres and the sides within a hand's width, so feet and fingers meet it. */
export function chisel(b: Block, rough: number, seg = 1.1, belly = 0) {
  const n = (l: number) => Math.max(1, Math.min(26, Math.round(l / seg))), g = new BoxGeometry(b.w, b.h, b.d, n(b.w), n(b.h), n(b.d)), p = g.attributes.position, c = Math.cos(b.yaw), s = Math.sin(b.yaw), q = new Vector3();
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p as BufferAttribute, i); const top = q.y > b.h / 2 - 0.01, ex = Math.abs(q.x) > b.w / 2 - 0.01, ez = Math.abs(q.z) > b.d / 2 - 0.01, k = 0.5 - q.y / b.h;
    const wx = b.x + q.x * c + q.z * s, wz = b.z - q.x * s + q.z * c, wy = b.top - b.h / 2 + q.y, r = ridge(wx * 0.55, wy * 0.35, wz * 0.55), f = fbm(wx * 0.9 + 9, wy * 0.9, wz * 0.9);
    const big = fbm(wx * 0.3 + 4, wy * 0.12, wz * 0.3 + 2, 2), out = top ? rough * (0.16 * f + 0.34 * big) : rough * (0.1 + 0.26 * r + 0.22 * f + 0.34 * big) + belly * Math.sin(Math.min(1, k * 1.2) * Math.PI) - k * k * rough * 0.5;
    if (ex) q.x += Math.sign(q.x) * out; if (ez) q.z += Math.sign(q.z) * out;
    if (top) q.y += ex || ez ? -0.05 - 0.09 * rough * Math.abs(f) : 0.02 * f; else if (q.y < -b.h / 2 + 0.01) q.y += rough * (r - 0.4) * Math.min(1.2, b.h * 0.3);
    p.setXYZ(i, b.x + q.x * c + q.z * s, b.top - b.h / 2 + q.y, b.z - q.x * s + q.z * c);
  }
  return g;
}

export type Field = (x: number, y: number, z: number) => number;
export const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Capsule whose radius runs from r0 to r1. */
export const limb = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, r0: number, r1: number): Field => { const dx = bx - ax, dy = by - ay, dz = bz - az, l = dx * dx + dy * dy + dz * dz; return (x, y, z) => { const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l)); return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - r0 - (r1 - r0) * t; }; };
export const ball = (cx: number, cy: number, cz: number, rx: number, ry = rx, rz = rx): Field => { const m = Math.min(rx, ry, rz); return (x, y, z) => (Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz) - 1) * m; };
/** Naive surface nets: one organic skin over any field (negative inside). */
export function skinOf(f: Field, lo: [number, number, number], hi: [number, number, number], cell: number) {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1, id = (i: number, j: number, k: number) => i + nx * (j + ny * k), D = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[id(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const V = new Int32Array(nx * ny * nz).fill(-1), p: number[] = [], N: number[] = [], ix: number[] = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0; const d = (a: number, b: number, e: number) => D[id(i + a, j + b, k + e)];
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { let p0 = d(0, a, b), p1 = d(1, a, b); if (p0 < 0 !== p1 < 0) { sx += p0 / (p0 - p1); sy += a; sz += b; c++; } p0 = d(a, 0, b); p1 = d(a, 1, b); if (p0 < 0 !== p1 < 0) { sx += a; sy += p0 / (p0 - p1); sz += b; c++; } p0 = d(a, b, 0); p1 = d(a, b, 1); if (p0 < 0 !== p1 < 0) { sx += a; sy += b; sz += p0 / (p0 - p1); c++; } }
    if (!c) continue; const x = lo[0] + (i + sx / c) * cell, y = lo[1] + (j + sy / c) * cell, z = lo[2] + (k + sz / c) * cell, e = cell * 0.35;
    V[id(i, j, k)] = p.length / 3; p.push(x, y, z); const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1; N.push(gx / l, gy / l, gz / l);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) ix.push(a, c, b, a, d, c); else ix.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = D[id(i, j, k)] < 0;
    if (s !== D[id(i + 1, j, k)] < 0) quad(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], !s);
    if (s !== D[id(i, j + 1, k)] < 0) quad(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], !s);
    if (s !== D[id(i, j, k + 1)] < 0) quad(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], !s);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setIndex(ix); return g;
}

/** A broken plate of ice, tilted as the pressure left it. Heaps of these are what a frozen sea looks like. */
export function plate(x: number, y: number, z: number, w: number, h: number, t: number, r: () => number) {
  const g = new BoxGeometry(w, h, t, 3, 3, 1), p = g.attributes.position, tilt = (r() - 0.5) * 1.5, lean = (r() - 0.5) * 1.1, yaw = r() * 6.28, k = r() * 90; g.rotateY(0);
  for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), edge = Math.abs(a) > w * 0.49 || Math.abs(b) > h * 0.49 ? 1 : 0; p.setXYZ(i, a + edge * w * 0.2 * noise(a * 0.7 + k, b * 0.7, 1), b + edge * h * 0.2 * noise(a * 0.7, b * 0.7 + k, 5), c * (0.55 + 0.45 * noise(a + k, b, 2)) + 0.18 * t * noise(a * 2 + k, b * 2, c > 0 ? 9 : 3)); }
  g.rotateX(lean); g.rotateZ(tilt); g.rotateY(yaw); g.translate(x, y, z); return facet(g);
}
