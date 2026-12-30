import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Vector3 } from 'three/webgpu';

/** Seeded value noise in [0, 1], for shaping stone on the CPU. */
const h3 = (x: number, y: number, z: number) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise(x: number, y: number, z: number): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h3(X, Y, Z), h3(X + 1, Y, Z), u), l(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), l(l(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), l(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w);
}
export const fbm = (x: number, y: number, z: number) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.15;

const C = new Color(), P = new Vector3(), Q = new Vector3(), R = new Vector3();
/** Collects flat-shaded triangles with a colour, to be drawn in one call. */
export class Soup {
  pos: number[] = []; col: number[] = [];
  tri(a: Vector3, b: Vector3, c: Vector3, col: number, k = 1) { C.setHex(col); for (const p of [a, b, c]) { this.pos.push(p.x, p.y, p.z); this.col.push(C.r * k, C.g * k, C.b * k); } }
  /** Box by centre and half size in the frame `m`. */
  box(m: Matrix4, x: number, y: number, z: number, hx: number, hy: number, hz: number, col: number, k = 1, twist = 0) {
    const cs = Math.cos(twist), sn = Math.sin(twist), v = (a: number, b: number, c: number) => new Vector3(x + a * hx * cs - b * hy * sn, y + a * hx * sn + b * hy * cs, z + c * hz).applyMatrix4(m);
    const q = [v(-1, -1, -1), v(1, -1, -1), v(1, 1, -1), v(-1, 1, -1), v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1)];
    for (const [a, b, c, d] of [[1, 0, 3, 2], [4, 5, 6, 7], [0, 4, 7, 3], [5, 1, 2, 6], [3, 7, 6, 2], [0, 1, 5, 4]]) { this.tri(q[a], q[b], q[c], col, k); this.tri(q[a], q[c], q[d], col, k); }
  }
  /** The cut head of a nail, standing out of a face towards +Z: a third of a box, and at a pace away nobody can tell. */
  stud(m: Matrix4, x: number, y: number, z: number, hx: number, hy: number, hz: number, col: number, k = 1) {
    const top = new Vector3(x, y, z + hz * 1.3).applyMatrix4(m), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new Vector3(x + a! * hx * 1.15, y + b! * hy * 1.15, z - hz).applyMatrix4(m)); for (let i = 0; i < 4; i++) this.tri(q[i]!, q[(i + 1) % 4]!, top, col, k);
  }
  /** Tapered bar between two points. */
  bar(a: Vector3, b: Vector3, ra: number, rb: number, col: number, k = 1, sides = 5) {
    const d = Q.copy(b).sub(a).normalize(), s = (Math.abs(d.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).cross(d).normalize(), t = new Vector3().crossVectors(d, s), ring = (c: Vector3, r: number, i: number) => { const w = i / sides * Math.PI * 2; return new Vector3().copy(c).addScaledVector(s, Math.cos(w) * r).addScaledVector(t, Math.sin(w) * r); };
    for (let i = 0; i < sides; i++) { const p = ring(a, ra, i), q = ring(a, ra, i + 1), r = ring(b, rb, i + 1), u = ring(b, rb, i); this.tri(p, q, r, col, k); this.tri(p, r, u, col, k); this.tri(u, r, b, col, k); }
  }
  /** Box surface cut into a grid and pushed about by `shape`, which must depend on position only so that edges meet. */
  lump(lo: Vector3, hi: Vector3, cell: number, shape: (p: Vector3, out: Vector3) => void, tint: (p: Vector3) => [number, number], bottom = false) {
    const cx = (lo.x + hi.x) / 2, cz = (lo.z + hi.z) / 2, hx = (hi.x - lo.x) / 2, hz = (hi.z - lo.z) / 2, S = hi.clone().sub(lo);
    const at = (x: number, y: number, z: number) => { const p = new Vector3(x, y, z), a = (x - cx) / hx, b = (z - cz) / hz; R.set(a * a * a * Math.abs(a) ** 5, 0, b * b * b * Math.abs(b) ** 5); if (R.lengthSq() > 1e-9) R.normalize().multiplyScalar(Math.min(1, Math.max(Math.abs(a), Math.abs(b)) ** 12)); shape(p, R); return p; };
    const sheet = (f: (u: number, v: number) => Vector3, nu: number, nv: number) => {
      const g: Vector3[][] = []; for (let i = 0; i <= nu; i++) { g.push([]); for (let j = 0; j <= nv; j++) g[i].push(f(i / nu, j / nv)); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = g[i][j], b = g[i + 1][j], c = g[i + 1][j + 1], d = g[i][j + 1]; P.copy(a).add(c).multiplyScalar(0.5); const [col, k] = tint(P), e = (i + j) & 1; if (e) { this.tri(a, b, c, col, k); this.tri(a, c, d, col, k); } else { this.tri(a, b, d, col, k); this.tri(b, c, d, col, k); } }
    };
    const nx = Math.max(1, Math.round(S.x / cell)), ny = Math.max(1, Math.round(S.y / cell)), nz = Math.max(1, Math.round(S.z / cell));
    sheet((u, v) => at(lo.x + u * S.x, lo.y + v * S.y, hi.z), nx, ny); sheet((u, v) => at(hi.x - u * S.x, lo.y + v * S.y, lo.z), nx, ny);
    sheet((u, v) => at(hi.x, lo.y + v * S.y, hi.z - u * S.z), nz, ny); sheet((u, v) => at(lo.x, lo.y + v * S.y, lo.z + u * S.z), nz, ny);
    sheet((u, v) => at(lo.x + u * S.x, hi.y, hi.z - v * S.z), nx, nz); if (bottom) sheet((u, v) => at(lo.x + u * S.x, lo.y, lo.z + v * S.z), nx, nz);
  }
  get empty() { return !this.pos.length; }
  /** `smooth` rounds the shading across shared corners: cloth and flesh, not stone. */
  geometry(smooth = false): BufferGeometry { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new Float32BufferAttribute(this.col, 3)); g.computeVertexNormals();
    if (smooth) { const n = g.getAttribute('normal'), P = this.pos, m = new Map<string, Vector3>(), key = (i: number) => `${Math.round(P[i * 3] * 2e3)},${Math.round(P[i * 3 + 1] * 2e3)},${Math.round(P[i * 3 + 2] * 2e3)}`; for (let i = 0; i < n.count; i++) { const k = key(i), v = m.get(k) ?? new Vector3(); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); m.set(k, v); } for (const v of m.values()) v.normalize(); for (let i = 0; i < n.count; i++) { const v = m.get(key(i))!; if (v.lengthSq() > 0.5) n.setXYZ(i, v.x, v.y, v.z); } }
    return g; }
}
export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const ID = new Matrix4();
