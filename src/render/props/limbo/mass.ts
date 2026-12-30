import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Matrix4, Vector3 } from 'three/webgpu';
export type Rand = () => number;
export type RGB = readonly [number, number, number];
export const rgb = (hex: number): RGB => { const c = new Color(hex); return [c.r, c.g, c.b]; };
export const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

const cell = (x: number, y: number, z: number) => { const q = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return q - Math.floor(q); };
/** Soft noise, -1 to 1. */
export const wander = (x: number, y: number, z: number): number => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), e = (t: number) => t * t * (3 - 2 * t), u = e(x - X), v = e(y - Y), w = e(z - Z), L = (a: number, b: number, t: number) => a + (b - a) * t, r = (k: number) => L(L(cell(X, Y, Z + k), cell(X + 1, Y, Z + k), u), L(cell(X, Y + 1, Z + k), cell(X + 1, Y + 1, Z + k), u), v); return L(r(0), r(1), w) * 2 - 1; };

/** Grows one merged, vertex-coloured, flat-shaded mesh. Everything in this level that does not move is a handful of these. */
export class Mass {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private grain: number[] = []; private frame = new Matrix4(); private a = new Vector3(); private b = new Vector3();
  private wooden: boolean;
  constructor(wooden = false) { this.wooden = wooden; }
  /** Following shapes are given in the local space of `m`. */
  at(x: number, y: number, z: number, yaw = 0) { this.frame.makeRotationY(yaw).setPosition(x, y, z); return this; }
  /** `g`: where the grain of the wood runs at each corner, in metres round and along. Asked of a whole mass or of none of it. */
  tri(p: number[], q: number[], r: number[], c: RGB, g?: number[][]) {
    const P = this.a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]), Q = this.b.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]); P.cross(Q); if (P.lengthSq() < 1e-12) return;
    P.normalize().transformDirection(this.frame); const n = [P.x, P.y, P.z];
    for (const v of [p, q, r]) { this.a.set(v[0], v[1], v[2]).applyMatrix4(this.frame); this.pos.push(this.a.x, this.a.y, this.a.z); this.nor.push(...n); this.col.push(c[0], c[1], c[2]); }
    if (g) for (const v of g) this.grain.push(v[0], v[1]); else if (this.wooden) for (const v of [p, q, r]) this.grain.push(v[0] + v[2] * 0.7, v[1]);
  }
  quad(a: number[], b: number[], c: number[], d: number[], k: RGB, g?: number[][]) { this.tri(a, b, c, k, g && [g[0], g[1], g[2]]); this.tri(a, c, d, k, g && [g[0], g[2], g[3]]); }
  /**
   * Box by centre and half extents, its edges worn off. `skip` leaves out faces that can never be seen: any of "x X y Y z Z" (lower case = negative side).
   * How much is gone from a corner depends on where it is, so that no two stones are broken alike.
   */
  box(x: number, y: number, z: number, hx: number, hy: number, hz: number, c: RGB, skip = '', wear = 0.03) {
    const o = [x, y, z], h = [hx, hy, hz], names = ['xX', 'yY', 'zZ'], has = (a: number, s: number) => !skip.includes(names[a][s > 0 ? 1 : 0]), small = Math.min(hx, hy, hz), e = small < 0.045 ? 0 : Math.min(wear, small * 0.3);
    const gone = (s: number[]) => { const q = Math.sin((x + s[0] * hx) * 12.9898 + (y + s[1] * hy) * 78.233 + (z + s[2] * hz) * 37.719) * 43758.5453, f = q - Math.floor(q); return e * (0.45 + 1.7 * f * f); };
    // The corner `s` as the face across axis `a` has it.
    const at = (a: number, s: number[]) => { const w = gone(s); return [0, 1, 2].map(b => o[b] + s[b] * (b === a || !has(b, s[b]) ? h[b] : h[b] - w)); };
    const put = (v: number[][], n: number[], k: RGB) => { const [p, q, r] = v, u = [0, 1, 2].map(i => q[i] - p[i]), t = [0, 1, 2].map(i => r[i] - p[i]), d = (u[1] * t[2] - u[2] * t[1]) * n[0] + (u[2] * t[0] - u[0] * t[2]) * n[1] + (u[0] * t[1] - u[1] * t[0]) * n[2]; if (d < 0) v = [...v].reverse(); this.tri(v[0], v[1], v[2], k); if (v[3]) this.tri(v[0], v[2], v[3], k); };
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) if (has(a, s)) { const b = (a + 1) % 3, d = (a + 2) % 3, n = [0, 0, 0]; n[a] = s; const v = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const q = [0, 0, 0]; q[a] = s; q[b] = i; q[d] = j; return at(a, q); }); put(v, n, c); }
    if (!e) return; const pale = shade(c, 0.94);
    for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, d = (a + 2) % 3; for (const i of [-1, 1]) for (const j of [-1, 1]) if (has(a, i) && has(b, j)) { const n = [0, 0, 0]; n[a] = i; n[b] = j; const k = (f: number, u: number) => { const q = [0, 0, 0]; q[a] = i; q[b] = j; q[d] = u; return at(f, q); }; put([k(a, -1), k(a, 1), k(b, 1), k(b, -1)], n, pale); } }
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) if (has(0, i) && has(1, j) && has(2, k)) put([0, 1, 2].map(a => at(a, [i, j, k])), [i, j, k], pale);
  }
  /** Surface of revolution about local Y through [radius, height] pairs. */
  lathe(x: number, z: number, prof: [number, number][], sides: number, c: RGB | ((i: number) => RGB), from = 0, arc = Math.PI * 2) {
    for (let i = 0; i + 1 < prof.length; i++) for (let j = 0; j < sides; j++) {
      const p = (k: number, [r, y]: [number, number]) => { const q = from + arc * k / sides; return [x + Math.sin(q) * r, y, z + Math.cos(q) * r]; };
      this.quad(p(j, prof[i]), p(j + 1, prof[i]), p(j + 1, prof[i + 1]), p(j, prof[i + 1]), typeof c === 'function' ? c(i) : c);
    }
  }
  /**
   * A living trunk as square as the block it stands for: bark in ridges that twist as they rise, spreading at the foot by `flare`. `hx` and `hz` are what the player stands on and climbs, so it never leaves them by more than a hand.
   */
  /* `pinch`: how much of its width a trunk that hangs from its limb has lost at the lower end. */
  trunk(y0: number, y1: number, hx: number, hz: number, flare: number, c: RGB, seed = 0, pinch = 0) {
    const N = 64, M = Math.max(4, Math.round((y1 - y0) / 0.34)), P = Array.from({ length: M + 1 }, (_, i) => { const y = y0 + (y1 - y0) * i / M, up = y - y0; return Array.from({ length: N }, (_, j) => {
      const a = j / N * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a), n = 5, r = 1 / (Math.abs(cs) ** n + Math.abs(sn) ** n) ** (1 / n), tw = a + up * 0.06 + wander(up * 0.35, seed, 1) * 0.12, cx = Math.cos(tw), sx = Math.sin(tw);
      const ridge = Math.abs(wander(cx * 6 + seed, up * 0.3, sx * 6)) * 0.24 + wander(cx * 14, up * 0.9 + seed, sx * 14) * 0.045, big = wander(cx * 1.7, up * 0.4, sx * 1.7 + seed) * 0.05, d = 0.06 + big - ridge * 0.8 + flare * Math.exp(-up * 1.1) * (0.5 + 0.8 * Math.max(0, wander(cx * 2.4 + 9, seed, sx * 2.4))); const f = 1 - pinch * Math.max(0, 1 - up / 2.2) ** 2; return { p: [(cs * r * hx + cs * d) * f, y, (sn * r * hz + sn * d) * f], k: 1.12 - ridge * 3.2 };
    }); });
    for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const k = (j + 1) % N, a = P[i][j], b = P[i][k], d = P[i + 1][j], e = P[i + 1][k]; this.quad(a.p, d.p, e.p, b.p, shade(c, Math.max(0.25, (a.k + b.k + d.k + e.k) / 4)), [[j, i], [j, i + 1], [j + 1, i + 1], [j + 1, i]].map(([u, v]) => [u / N * 8, y0 + (y1 - y0) * v / M + seed])); }
  }
  /**
   * A great limb through `pts`: it swells where it leaves one trunk and enters the next, turns slowly on itself, and its furrows run the whole length of it.
   * Broken snags stand on it where smaller branches were.
   */
  limb(pts: number[][], r0: number, r1: number, c: RGB, seed: number, snags = 0) {
    const V = pts.map(p => new Vector3(...p)), curve = new CatmullRomCurve3(V, false, 'centripetal'), L = curve.getLength(), M = Math.max(6, Math.round(L / (r0 > 0.25 ? 0.22 : 0.3))), N = r0 > 0.65 ? 52 : r0 > 0.5 ? 30 : r0 > 0.25 ? 16 : 9, up = new Vector3(0, 1, 0), P: { p: number[]; k: number }[][] = [];
    let s = new Vector3().crossVectors(curve.getTangentAt(0), Math.abs(curve.getTangentAt(0).y) > 0.95 ? new Vector3(1, 0, 0) : up).normalize();
    const reach = (u: number) => (r0 + (r1 - r0) * u) * (1 + 0.5 * Math.exp(-u * L / 0.55) + 0.35 * Math.exp(-(1 - u) * L / 0.5) * Number(r1 > 0.3) + wander(u * L * 0.55, seed, 4) * 0.13);
    for (let i = 0; i <= M; i++) {
      const u = i / M, o = curve.getPointAt(u), t = curve.getTangentAt(u); s = s.clone().addScaledVector(t, -s.dot(t)).normalize(); const w = new Vector3().crossVectors(t, s), r = reach(u), along = u * L;
      P.push(Array.from({ length: N }, (_, j) => {
        const q = j / N * Math.PI * 2, tw = q + along * 0.13 + wander(along * 0.3, seed, 2) * 0.35, a = Math.cos(tw), b = Math.sin(tw), f = Math.min(1, r / 0.5);
        const furrow = Math.abs(wander(a * 4.4 + seed, along * 0.11, b * 4.4)) * 0.24 + Math.abs(wander(a * 9, along * 0.2 + seed, b * 9)) * 0.1, cord = wander(a * 1.3, along * 0.22 + seed, b * 1.3) * 0.2, d = r * (1 + cord * f + 0.1 - furrow * (0.55 + 0.45 * f)), x = Math.cos(q) * d, y = Math.sin(q) * d;
        return { p: [o.x + s.x * x + w.x * y, o.y + s.y * x + w.y * y, o.z + s.z * x + w.z * y], k: Math.max(0.3, 1.2 - furrow * 3) };
      }));
    }
    const round = Math.max(1, Math.round(6.2832 * r0 / 1.5)) * 1.5; for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const k = (j + 1) % N, a = P[i][j], b = P[i][k], d = P[i + 1][j], e = P[i + 1][k]; this.quad(a.p, d.p, e.p, b.p, shade(c, (a.k + b.k + d.k + e.k) / 4), [[j, i], [j, i + 1], [j + 1, i + 1], [j + 1, i]].map(([x, y]) => [x / N * round + seed, y / M * L])); }
    const end = P[M], tip = curve.getPointAt(1); for (let j = 0; j < N; j++) this.tri([tip.x, tip.y, tip.z], end[(j + 1) % N].p, end[j].p, shade(c, 0.7));
    for (let i = 0; i < snags; i++) {
      const u = 0.2 + 0.6 * (i + 0.5 + wander(i * 3.1, seed, 0) * 0.4) / snags, o = curve.getPointAt(u), t = curve.getTangentAt(u), q = (wander(i * 5.7, seed, 7) * 0.5 + 0.5) * 2.4 + 0.35, side = new Vector3().crossVectors(t, up).normalize(), d = side.multiplyScalar(Math.cos(q)).addScaledVector(up, Math.sin(q)).addScaledVector(t, 0.45).normalize(), l = 0.9 + 1.5 * Math.abs(wander(i * 9.3, seed, 3)), r = reach(u), at = (k: number, bend = 0) => [o.x + d.x * k + t.x * bend, o.y + d.y * k + bend * 0.4, o.z + d.z * k + t.z * bend];
      this.limb([at(r * 0.6), at(r + l * 0.4), at(r + l, l * 0.35)], 0.2, 0.05, c, seed + i * 7.7 + 1);
    }
  }
  /** Sets down everything `q` holds, moved by `m`. */
  lay(q: Mass, m: Matrix4) {
    const w = this.frame.clone().multiply(m); for (let i = 0; i < q.pos.length; i += 3) { this.a.set(q.pos[i], q.pos[i + 1], q.pos[i + 2]).applyMatrix4(w); this.pos.push(this.a.x, this.a.y, this.a.z); this.a.set(q.nor[i], q.nor[i + 1], q.nor[i + 2]).transformDirection(w); this.nor.push(this.a.x, this.a.y, this.a.z); this.col.push(q.col[i], q.col[i + 1], q.col[i + 2]); }
    if (this.wooden) this.grain.push(...q.grain); return this;
  }
  /** Tube through points, radius from `r0` to `r1`. */
  tube(pts: number[][], r0: number, r1: number, sides: number, c: RGB, knot = 0) {
    if (knot) { const fine: number[][] = [], K = 10, V = pts.map(p => new Vector3(...p)); for (let i = 0; i < (V.length - 1) * K; i++) { const s = Math.floor(i / K), t = i % K / K, a = V[Math.max(0, s - 1)], b = V[s], d = V[s + 1], e = V[Math.min(V.length - 1, s + 2)], q = [a, b, d, e].map(v => [v.x, v.y, v.z]); fine.push([0, 1, 2].map(k => 0.5 * (2 * q[1][k] + (q[2][k] - q[0][k]) * t + (2 * q[0][k] - 5 * q[1][k] + 4 * q[2][k] - q[3][k]) * t * t + (3 * q[1][k] - q[0][k] - 3 * q[2][k] + q[3][k]) * t ** 3) + wander(i * 0.13, k * 9, pts[0][0]) * knot * (r0 + (r1 - r0) * i / ((V.length - 1) * K)))); } fine.push(pts.at(-1)!); pts = fine; }
    const rings = pts.map((p, i) => {
      const n = pts[Math.min(i + 1, pts.length - 1)], m = pts[Math.max(i - 1, 0)], t = new Vector3(n[0] - m[0], n[1] - m[1], n[2] - m[2]).normalize(), u = Math.abs(t.y) > 0.95 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0), s = new Vector3().crossVectors(t, u).normalize(), w = new Vector3().crossVectors(s, t), r = r0 + (r1 - r0) * i / (pts.length - 1);
      return Array.from({ length: sides }, (_, j) => { const q = j / sides * Math.PI * 2, f = knot ? r * (1 + knot * (wander(Math.cos(q) * 2.6, i * 0.18, Math.sin(q) * 2.6 + pts[0][2]) * 0.55 - Math.abs(wander(Math.cos(q) * 6, i * 0.07, Math.sin(q) * 6)) * 0.4)) : r, a = Math.cos(q) * f, b = Math.sin(q) * f; return [p[0] + s.x * a + w.x * b, p[1] + s.y * a + w.y * b, p[2] + s.z * a + w.z * b]; });
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; this.quad(rings[i][j], rings[i + 1][j], rings[i + 1][k], rings[i][k], c); }
    if (knot) for (const [R, p, way] of [[rings[0], pts[0], 1], [rings.at(-1)!, pts.at(-1)!, -1]] as const) for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; if (way > 0) this.tri(p, R[j], R[k], shade(c, 0.6)); else this.tri(p, R[k], R[j], shade(c, 0.6)); }
  }
  /**
   * A dressed stone face in the plane z = `z` looking along +z (local), covering x0..x1, y0..y1 with staggered blocks.
   * `fn` may move, tint or drop each block. Real relief, so the light does the drawing.
   */
  ashlar(x0: number, x1: number, y0: number, y1: number, z: number, w: number, h: number, rand: Rand, c: RGB, fn?: (x: number, y: number) => { d?: number; k?: number; skip?: boolean } | null) {
    const rows = Math.max(1, Math.round((y1 - y0) / h)), rh = (y1 - y0) / rows, cols = Math.max(1, Math.round((x1 - x0) / w)), cw = (x1 - x0) / cols, gap = 0.022;
    for (let i = 0; i < rows; i++) { const s = i % 2 ? 0.5 : 0; for (let j = 0; j < cols + (s ? 1 : 0); j++) {
      const a = Math.max(x0, x0 + (j - s) * cw), b = Math.min(x1, x0 + (j + 1 - s) * cw), y = y0 + i * rh, e = fn?.((a + b) / 2, y + rh / 2); if (e?.skip) continue;
      const d = 0.03 + rand() * 0.07 + (e?.d ?? 0), k = (0.88 + rand() * 0.2) * (e?.k ?? 1), q = z + d, M = Array.from({ length: 4 }, () => 0.022 + 0.06 * rand() ** 4);
      const A = [a + gap, y + gap, z], B = [b - gap, y + gap, z], C = [b - gap, y + rh - gap, z], D = [a + gap, y + rh - gap, z], P = [a + gap + M[0], y + gap + M[0], q], Q = [b - gap - M[1], y + gap + M[1], q], R = [b - gap - M[2], y + rh - gap - M[2], q], S = [a + gap + M[3], y + rh - gap - M[3], q], t = shade(c, k);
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
    if (this.wooden) g.setAttribute('uv', new BufferAttribute(new Float32Array(this.grain), 2));
    this.pos = []; this.nor = []; this.col = []; this.grain = []; return g;
  }
}

/** One loose geometry parted by bearing from the middle of the castle into at most `n`. */
export function sectors(g: BufferGeometry, n: number): BufferGeometry[] {
  const p = g.getAttribute('position'), bins: number[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < p.count; i += 3) bins[Math.floor((Math.atan2(p.getX(i), p.getZ(i)) / (2 * Math.PI) + 1) * n) % n].push(i);
  return bins.filter(b => b.length).map(b => { const q = new BufferGeometry(); for (const [name, a] of Object.entries(g.attributes) as [string, BufferAttribute][]) { const w = a.itemSize * 3, to = new Float32Array(b.length * w); b.forEach((i, k) => to.set((a.array as Float32Array).subarray(i * a.itemSize, i * a.itemSize + w), k * w)); q.setAttribute(name, new BufferAttribute(to, a.itemSize)); } return q; });
}
