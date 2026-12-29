import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from 'three/webgpu';
export type Rand = () => number;
export type RGB = readonly [number, number, number];
export const rgb = (hex: number): RGB => { const c = new Color(hex); return [c.r, c.g, c.b]; };
export const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** Grows one merged, vertex-coloured, flat-shaded mesh. Everything in this level that does not move is a handful of these. */
export class Mass {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private frame = new Matrix4(); private a = new Vector3(); private b = new Vector3();
  /** Following shapes are given in the local space of `m`. */
  at(x: number, y: number, z: number, yaw = 0) { this.frame.makeRotationY(yaw).setPosition(x, y, z); return this; }
  tri(p: number[], q: number[], r: number[], c: RGB) {
    const P = this.a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]), Q = this.b.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]); P.cross(Q); if (P.lengthSq() < 1e-12) return;
    P.normalize().transformDirection(this.frame); const n = [P.x, P.y, P.z];
    for (const v of [p, q, r]) { this.a.set(v[0], v[1], v[2]).applyMatrix4(this.frame); this.pos.push(this.a.x, this.a.y, this.a.z); this.nor.push(...n); this.col.push(c[0], c[1], c[2]); }
  }
  quad(a: number[], b: number[], c: number[], d: number[], k: RGB) { this.tri(a, b, c, k); this.tri(a, c, d, k); }
  /** Box by centre and half extents. `skip` leaves out faces that can never be seen: any of "x X y Y z Z" (lower case = negative side). */
  box(x: number, y: number, z: number, hx: number, hy: number, hz: number, c: RGB, skip = '') {
    const X = x + hx, Y = y + hy, Z = z + hz; x -= hx; y -= hy; z -= hz;
    if (!skip.includes('Z')) this.quad([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], c);
    if (!skip.includes('z')) this.quad([X, y, z], [x, y, z], [x, Y, z], [X, Y, z], c);
    if (!skip.includes('X')) this.quad([X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z], c);
    if (!skip.includes('x')) this.quad([x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], c);
    if (!skip.includes('Y')) this.quad([x, Y, Z], [X, Y, Z], [X, Y, z], [x, Y, z], c);
    if (!skip.includes('y')) this.quad([x, y, z], [X, y, z], [X, y, Z], [x, y, Z], c);
  }
  /** Surface of revolution about local Y through [radius, height] pairs. */
  lathe(x: number, z: number, prof: [number, number][], sides: number, c: RGB | ((i: number) => RGB), from = 0, arc = Math.PI * 2) {
    for (let i = 0; i + 1 < prof.length; i++) for (let j = 0; j < sides; j++) {
      const p = (k: number, [r, y]: [number, number]) => { const q = from + arc * k / sides; return [x + Math.sin(q) * r, y, z + Math.cos(q) * r]; };
      this.quad(p(j, prof[i]), p(j + 1, prof[i]), p(j + 1, prof[i + 1]), p(j, prof[i + 1]), typeof c === 'function' ? c(i) : c);
    }
  }
  /** Tube through points, radius from `r0` to `r1`. */
  tube(pts: number[][], r0: number, r1: number, sides: number, c: RGB) {
    const rings = pts.map((p, i) => {
      const n = pts[Math.min(i + 1, pts.length - 1)], m = pts[Math.max(i - 1, 0)], t = new Vector3(n[0] - m[0], n[1] - m[1], n[2] - m[2]).normalize(), u = Math.abs(t.y) > 0.95 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0), s = new Vector3().crossVectors(t, u).normalize(), w = new Vector3().crossVectors(s, t), r = r0 + (r1 - r0) * i / (pts.length - 1);
      return Array.from({ length: sides }, (_, j) => { const q = j / sides * Math.PI * 2, a = Math.cos(q) * r, b = Math.sin(q) * r; return [p[0] + s.x * a + w.x * b, p[1] + s.y * a + w.y * b, p[2] + s.z * a + w.z * b]; });
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; this.quad(rings[i][j], rings[i + 1][j], rings[i + 1][k], rings[i][k], c); }
  }
  /**
   * A dressed stone face in the plane z = `z` looking along +z (local), covering x0..x1, y0..y1 with staggered blocks.
   * `fn` may move, tint or drop each block. Real relief, so the light does the drawing.
   */
  ashlar(x0: number, x1: number, y0: number, y1: number, z: number, w: number, h: number, rand: Rand, c: RGB, fn?: (x: number, y: number) => { d?: number; k?: number; skip?: boolean } | null) {
    const rows = Math.max(1, Math.round((y1 - y0) / h)), rh = (y1 - y0) / rows, cols = Math.max(1, Math.round((x1 - x0) / w)), cw = (x1 - x0) / cols, gap = 0.022;
    for (let i = 0; i < rows; i++) { const s = i % 2 ? 0.5 : 0; for (let j = 0; j < cols + (s ? 1 : 0); j++) {
      const a = Math.max(x0, x0 + (j - s) * cw), b = Math.min(x1, x0 + (j + 1 - s) * cw), y = y0 + i * rh, e = fn?.((a + b) / 2, y + rh / 2); if (e?.skip) continue;
      const d = 0.03 + rand() * 0.07 + (e?.d ?? 0), k = (0.72 + rand() * 0.42) * (e?.k ?? 1), q = z + d, m = 0.045;
      const A = [a + gap, y + gap, z], B = [b - gap, y + gap, z], C = [b - gap, y + rh - gap, z], D = [a + gap, y + rh - gap, z], P = [a + gap + m, y + gap + m, q], Q = [b - gap - m, y + gap + m, q], R = [b - gap - m, y + rh - gap - m, q], S = [a + gap + m, y + rh - gap - m, q], t = shade(c, k);
      this.quad(P, Q, R, S, t); this.quad(A, B, Q, P, t); this.quad(B, C, R, Q, t); this.quad(C, D, S, R, t); this.quad(D, A, P, S, t);
    } }
  }
  get triangles() { return this.pos.length / 9; }
  /** `smooth` averages normals across welded points that differ by less than about 50 degrees: for cloth, bronze and anything turned. */
  build(smooth = false) {
    if (smooth) {
      const at = new Map<string, number[]>(), n = this.nor, out = n.slice(); for (let i = 0; i < n.length; i += 3) { const k = `${Math.round(this.pos[i] * 500)},${Math.round(this.pos[i + 1] * 500)},${Math.round(this.pos[i + 2] * 500)}`; const l = at.get(k); if (l) l.push(i); else at.set(k, [i]); }
      for (const l of at.values()) for (const i of l) { let x = 0, y = 0, z = 0; for (const j of l) if (n[i] * n[j] + n[i + 1] * n[j + 1] + n[i + 2] * n[j + 2] > 0.64) { x += n[j]; y += n[j + 1]; z += n[j + 2]; } const d = Math.hypot(x, y, z) || 1; out[i] = x / d; out[i + 1] = y / d; out[i + 2] = z / d; }
      this.nor = out;
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    this.pos = []; this.nor = []; this.col = []; return g;
  }
}
