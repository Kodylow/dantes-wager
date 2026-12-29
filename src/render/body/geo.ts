import { BufferGeometry, Color, Float32BufferAttribute, Quaternion, Uint16BufferAttribute, Vector3 } from 'three/webgpu';
import { type Skel } from './skel.ts';

export type V = [number, number, number];
/** Bone weights as flat pairs: [bone, weight, bone, weight]. */
export type W = number[];
export interface Node { p: V; r: number | [number, number]; w?: W; b?: number; c?: number }
export interface TubeOpt { seg?: number; sub?: number; ref?: V; cap?: 0 | 1 | 2 | 3; mod?: (a: number, t: number) => number; flat?: boolean; sq?: number; paint?: (a: number, t: number, c: Color) => void; fray?: (t: number) => number }

const cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Cheap repeatable value noise for sculpting. */
export const n3 = (x: number, y: number, z: number) => { const h = (a: number, b: number, c: number) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); }, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), l = (a: number, b: number, t: number) => a + (b - a) * t; return l(l(l(h(X, Y, Z), h(X + 1, Y, Z), u), l(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), u), v), l(l(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), u), l(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), u), v), w); };

/** Sculpts one skinned mesh out of lofted parts. Paint state (colour, rough, metal, glow, fray) applies to whatever is added next. */
export class Geo {
  pos: number[] = []; tint: number[] = []; surf: number[] = []; si: number[] = []; sw: number[] = []; idx: number[] = [];
  rough = 0.85; metal = 0; glow = 0; fray = 0; /** Detail multiplier for crowds. */ lod = 1; k: Skel; private col = new Color(); private tmp = new Vector3(); private c2 = new Color();
  constructor(k: Skel) { this.k = k; }
  paint(hex: number, rough = 0.85, metal = 0, glow = 0, fray = 0) { this.col.set(hex); this.rough = rough; this.metal = metal; this.glow = glow; this.fray = fray; return this; }
  /** Bone-local point to bind space. */
  at(b: number, p: V, out = new Vector3()) { return out.set(...p).applyQuaternion(this.k.bindQ[b]).add(this.k.bindP[b]); }
  vert(x: number, y: number, z: number, w: W, c: Color = this.col, fray = this.fray) {
    this.pos.push(x, y, z); this.tint.push(c.r, c.g, c.b); this.surf.push(this.rough, this.metal, this.glow, fray);
    let s = 0; const top = [0, 0, 0, 0], ws = [0, 0, 0, 0]; for (let i = 0, n = Math.min(4, w.length / 2); i < n; i++) { top[i] = w[i * 2]; ws[i] = w[i * 2 + 1]; s += ws[i]; } for (let i = 0; i < 4; i++) ws[i] /= s || 1;
    this.si.push(...top); this.sw.push(...ws); return this.pos.length / 3 - 1;
  }
  /** Loft through nodes. Node points are bind space, or bone space when `b` is set (then weights default to that bone). */
  tube(nodes: Node[], o: TubeOpt = {}) {
    const seg = Math.max(4, Math.round((o.seg ?? 12) * this.lod)), sub = Math.max(1, Math.round((o.sub ?? 1) * this.lod)), cap = o.cap ?? 3, start = this.pos.length / 3, i0 = this.idx.length;
    const N = nodes.map(n => { const p = n.b === undefined ? new Vector3(...n.p) : this.at(n.b, n.p), r = typeof n.r === 'number' ? [n.r, n.r] : n.r; return { p, r, w: n.w ?? [n.b ?? 0, 1], c: n.c === undefined ? this.col.clone() : new Color(n.c) }; });
    const rows: typeof N = [], m = (N.length - 1) * sub;
    for (let i = 0; i <= m; i++) {
      const k = Math.min(N.length - 2, Math.floor(i / sub)), t = i / sub - k, a = N[Math.max(0, k - 1)], b = N[k], c = N[k + 1], d = N[Math.min(N.length - 1, k + 2)];
      const map = new Map<number, number>(); for (const [n, f] of [[b, 1 - t], [c, t]] as const) for (let j = 0; j < n.w.length; j += 2) map.set(n.w[j], (map.get(n.w[j]) ?? 0) + n.w[j + 1] * f);
      rows.push({ p: new Vector3(cr(a.p.x, b.p.x, c.p.x, d.p.x, t), cr(a.p.y, b.p.y, c.p.y, d.p.y, t), cr(a.p.z, b.p.z, c.p.z, d.p.z, t)), r: [0, 1].map(q => Math.max(0.0008, cr(a.r[q], b.r[q], c.r[q], d.r[q], t))), w: [...map].filter(e => e[1] > 0.01).sort((x, y) => y[1] - x[1]).flat(), c: b.c.clone().lerp(c.c, t) });
    }
    const ref = new Vector3(...(o.ref ?? [1, 0, 0])); if (nodes[0].b !== undefined) ref.applyQuaternion(this.k.bindQ[nodes[0].b]);
    const T = new Vector3(), X = new Vector3(), Z = new Vector3(), old = this.fray;
    rows.forEach((n, i) => {
      T.copy(rows[Math.min(m, i + 1)].p).sub(rows[Math.max(0, i - 1)].p).normalize(); X.copy(ref).addScaledVector(T, -ref.dot(T)); if (X.lengthSq() < 1e-6) X.set(0, 0, 1).addScaledVector(T, -T.z); X.normalize(); Z.crossVectors(X, T).normalize(); ref.copy(X);
      for (let j = 0; j < seg; j++) {
        const a = j / seg * Math.PI * 2; let cx = Math.cos(a), cz = Math.sin(a); if (o.sq) { const e = 1 - o.sq; cx = Math.sign(cx) * Math.abs(cx) ** e; cz = Math.sign(cz) * Math.abs(cz) ** e; }
        const q = o.mod?.(a, i / m) ?? 1; this.tmp.copy(n.p).addScaledVector(X, cx * n.r[0] * q).addScaledVector(Z, cz * n.r[1] * q); this.c2.copy(n.c); o.paint?.(a, i / m, this.c2);
        this.vert(this.tmp.x, this.tmp.y, this.tmp.z, n.w, this.c2, o.fray ? o.fray(i / m) : old);
      }
    });
    for (let i = 0; i < m; i++) for (let j = 0; j < seg; j++) { const a = start + i * seg + j, b = start + i * seg + (j + 1) % seg; this.idx.push(a, b, a + seg, b, b + seg, a + seg); }
    const lid = (row: number, flip: boolean) => { const n = rows[row], q = rows[row ? row - 1 : 1], d = T.copy(n.p).sub(q.p).normalize(), e = Math.min(n.r[0], n.r[1]) * 0.45, c = this.vert(n.p.x + d.x * e, n.p.y + d.y * e, n.p.z + d.z * e, n.w, n.c, o.fray ? o.fray(row / m) : old), s = start + row * seg; for (let j = 0; j < seg; j++) { const a = s + j, b = s + (j + 1) % seg; flip ? this.idx.push(c, b, a) : this.idx.push(c, a, b); } };
    if (cap & 1) lid(0, true); if (cap & 2) lid(m, false); if (o.flat) this.harden(start, i0); return this;
  }
  /** Give one part hard edges by splitting its faces. */
  private harden(start: number, i0: number) {
    const tri = this.idx.splice(i0), g = (a: number[], n: number) => a.splice(start * n), p = g(this.pos, 3), t = g(this.tint, 3), s = g(this.surf, 4), si = g(this.si, 4), sw = g(this.sw, 4);
    for (const v of tri) { const k = v - start; this.pos.push(...p.slice(k * 3, k * 3 + 3)); this.tint.push(...t.slice(k * 3, k * 3 + 3)); this.surf.push(...s.slice(k * 4, k * 4 + 4)); this.si.push(...si.slice(k * 4, k * 4 + 4)); this.sw.push(...sw.slice(k * 4, k * 4 + 4)); this.idx.push(this.pos.length / 3 - 1); }
  }
  /** Parametric sheet: f(u, v) gives a bind-space point (or bone-space when `b` is set). Return a colour to repaint a vertex. */
  sheet(nu: number, nv: number, f: (u: number, v: number, out: Vector3, c: Color) => number | void, w: W | ((p: Vector3) => W), o: { b?: number; wrap?: boolean; flip?: boolean } = {}) {
    nu = Math.max(4, Math.round(nu * this.lod)); nv = Math.max(1, Math.round(nv * this.lod)); const start = this.pos.length / 3, cols = o.wrap ? nu : nu + 1, p = new Vector3(), c = new Color();
    for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) { c.copy(this.col); const fr = f(i / nu, j / nv, p, c); if (o.b !== undefined) p.applyQuaternion(this.k.bindQ[o.b]).add(this.k.bindP[o.b]); this.vert(p.x, p.y, p.z, typeof w === 'function' ? w(p) : w, c, typeof fr === 'number' ? fr : this.fray); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = start + j * cols + i, b = start + j * cols + (i + 1) % cols; o.flip ? this.idx.push(a, a + cols, b, b, a + cols, b + cols) : this.idx.push(a, b, a + cols, b, b + cols, a + cols); }
    return this;
  }
  /** Ellipsoid blob rigid to a bone. */
  ball(b: number, p: V, r: V, seg = 12) { return this.sheet(seg, Math.max(4, seg >> 1), (u, v, o) => { const a = u * Math.PI * 2, t = v * Math.PI; o.set(p[0] + Math.sin(t) * Math.sin(a) * r[0], p[1] + Math.cos(t) * r[1], p[2] - Math.sin(t) * Math.cos(a) * r[2]); }, [b, 1], { b, wrap: true, flip: true }); }
  get tris() { return this.idx.length / 3; }
  build() {
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(this.pos, 3)); g.setAttribute('tint', new Float32BufferAttribute(this.tint, 3)); g.setAttribute('surf', new Float32BufferAttribute(this.surf, 4)); g.setAttribute('grain', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('skinIndex', new Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new Float32BufferAttribute(this.sw, 4)); g.setIndex(this.idx); g.computeVertexNormals(); return g;
  }
}
export const quat = () => new Quaternion();
