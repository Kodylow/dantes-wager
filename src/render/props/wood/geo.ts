import { BufferAttribute, BufferGeometry, Color } from 'three/webgpu';
import type { Solid } from '../../../sim/types.ts';
export type P3 = [number, number, number];

const hash = (x: number, y: number, z: number) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647 - 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth value noise, -1..1. */
export function noise(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t: number) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), L = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (a: number, b: number, d: number) => hash(i + a, j + b, k + d);
  return 2 * L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w) - 1;
}
export const fbm = (x: number, y: number, z: number) => noise(x, y, z) * 0.6 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.28 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.12;

/** Collects surfaces with vertex colours into one geometry. */
export class Mesher {
  pos: number[] = []; col: number[] = []; idx: number[] = [];
  private c = new Color();
  get tris() { return this.idx.length / 3; }
  vert(p: P3, hex: number, shade = 1) { this.c.setHex(hex); this.pos.push(...p); this.col.push(this.c.r * shade, this.c.g * shade, this.c.b * shade); return this.pos.length / 3 - 1; }
  /** Grid surface over u, v in 0..1; `loop` welds the u seam. Faces out when u runs counter-clockwise seen from outside and v runs up. */
  surf(nu: number, nv: number, f: (u: number, v: number) => P3, tint: (u: number, v: number, p: P3) => [number, number], loop = false) {
    const o = this.pos.length / 3, w = loop ? nu : nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) { const u = i / nu, v = j / nv, p = f(u, v), t = tint(u, v, p); this.vert(p, t[0], t[1]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * w + i, b = o + j * w + (i + 1) % w, c = a + w, d = b + w; this.idx.push(a, b, d, a, d, c); }
  }
  /** Tapered tube through points. */
  tube(pts: P3[], r: (t: number) => number, sides: number, hex: number, shade = 1) {
    const n = pts.length, o = this.pos.length / 3; let ax: P3 = [1, 0, 0];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      if (Math.abs(dot(ax, d)) > 0.95) ax = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const s = unit(cross(d, ax)), t = cross(s, d), R = r(i / (n - 1)); ax = t;
      for (let k = 0; k < sides; k++) { const g = k / sides * 6.2832, c = Math.cos(g) * R, e = Math.sin(g) * R, q = pts[i]; this.vert([q[0] + s[0] * c + t[0] * e, q[1] + s[1] * c + t[1] * e, q[2] + s[2] * c + t[2] * e], hex, shade * (0.8 + 0.2 * Math.sin(g * 3 + i))); }
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) { const a = o + i * sides + k, b = o + i * sides + (k + 1) % sides; this.idx.push(a, a + sides, b, b, a + sides, b + sides); }
  }
  build(): BufferGeometry { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3)); g.setIndex(this.idx); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
}
export const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Local to world for a solid: (x, z) in its own frame, y absolute. */
const place = (s: Solid) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return (x: number, y: number, z: number): P3 => [s.c.x + x * c + z * n, y, s.c.z - x * n + z * c]; };
/** Point on a box outline, u running counter-clockwise from above, with its outward normal. `soft` rounds the corners. */
function outline(hx: number, hz: number, soft: number) {
  const L = 4 * (hx + hz);
  return (u: number): [number, number, number, number] => {
    let d = ((u % 1) + 1) % 1 * L, x: number, z: number, nx = 0, nz = 0;
    if (d < 2 * hx) { x = -hx + d; z = hz; nz = 1; } else if ((d -= 2 * hx) < 2 * hz) { x = hx; z = hz - d; nx = 1; } else if ((d -= 2 * hz) < 2 * hx) { x = hx - d; z = -hz; nz = -1; } else { d -= 2 * hx; x = -hx; z = -hz + d; nx = -1; }
    const r = Math.min(soft, hx, hz), cx = Math.max(-hx + r, Math.min(hx - r, x)), cz = Math.max(-hz + r, Math.min(hz - r, z)), ex = x - cx, ez = z - cz, l = Math.hypot(ex, ez);
    if (l > 1e-5) { nx = ex / l; nz = ez / l; x = cx + nx * r; z = cz + nz * r; }
    return [x, z, nx, nz];
  };
}
export interface Look { base: number; high: number; soft: number; rough: number; cell: number; top: number; topHigh: number; topRough?: number; ledges?: number; dark?: number }
/** A solid as weathered matter: ragged sides, a top that stays true to the collision surface. */
export function hewn(m: Mesher, s: Solid, k: Look, depth = Infinity) {
  const at = place(s), top = s.c.y + s.h.y, h = Math.min(2 * s.h.y, depth), per = 4 * (s.h.x + s.h.z), o = outline(s.h.x, s.h.z, k.soft);
  const nu = Math.max(12, Math.min(160, Math.round(per / k.cell))), nv = Math.max(2, Math.min(40, Math.round(h / k.cell)));
  m.surf(nu, nv, (u, v) => {
    const [x, z, nx, nz] = o(u), y = top - h * (1 - v), w = at(x, y, z), low = 1 - v;
    let e = fbm(w[0] * 0.35, y * 0.35, w[2] * 0.35) * k.rough - k.rough * 0.45 + low * low * k.rough * 0.8; if (k.ledges) { const f = (y * 0.62 + noise(w[0] * 0.2, 0, w[2] * 0.2)) % 1; e += ((f + 1) % 1 - 0.6) * k.ledges; } if (v > 0.98) e -= 0.1;
    e = Math.min(e, 0.16); return at(x + nx * e, y - (v > 0.98 ? 0.07 : 0), z + nz * e);
  }, (_u, v, p) => { const n = fbm(p[0] * 0.5, p[1] * 0.9, p[2] * 0.5); return [n > 0.12 ? k.high : k.base, (0.72 + 0.5 * n) * (0.45 + 0.55 * Math.min(1, v * 1.6)) * (k.dark ?? 1)]; }, true);
  const a = Math.max(2, Math.min(44, Math.round(2 * s.h.x / k.cell))), b = Math.max(2, Math.min(60, Math.round(2 * s.h.z / k.cell)));
  m.surf(a, b, (u, v) => {
    let x = (u * 2 - 1) * s.h.x, z = (1 - v * 2) * s.h.z; const r = Math.min(k.soft, s.h.x, s.h.z), cx = Math.max(-s.h.x + r, Math.min(s.h.x - r, x)), cz = Math.max(-s.h.z + r, Math.min(s.h.z - r, z)), l = Math.hypot(x - cx, z - cz); if (l > r) { x = cx + (x - cx) / l * r; z = cz + (z - cz) / l * r; }
    const edge = u === 0 || v === 0 || u === 1 || v === 1, w = at(x, top, z); return at(x, top + (edge ? -0.06 : fbm(w[0] * 0.7, 3, w[2] * 0.7) * (k.topRough ?? 0.05)), z);
  }, (_u, _v, p) => { const n = fbm(p[0] * 0.4, 7, p[2] * 0.4); return [n > 0.05 ? k.topHigh : k.top, 0.85 + 0.5 * n]; });
}
/** The drawn incline of a slope: its line runs through the middle of the steps. */
export function incline(m: Mesher, r: { a: P3; b: P3; w: number; h: number }, k: Look) {
  const dx = r.b[0] - r.a[0], dz = r.b[2] - r.a[2], L = Math.hypot(dx, dz), fx = dx / L, fz = dz / L, nu = Math.max(4, Math.round(r.w / 1.1)), nv = Math.max(3, Math.round(L / 1.1)), at = (s: number, y: number, d: number): P3 => [r.a[0] + fx * d + fz * s, y, r.a[2] + fz * d - fx * s], line = (d: number) => r.a[1] + (r.b[1] - r.a[1]) * Math.max(0, Math.min(1, (d / L - 0.02) / 0.96));
  m.surf(nu, nv, (u, v) => { const s = (0.5 - u) * r.w, d = v * L, p = at(s, 0, d), e = Math.abs(u - 0.5) * 2; return at(s, line(d) + fbm(p[0] * 0.55, 3, p[2] * 0.55) * 0.13 - (e > 0.99 || v === 0 || v === 1 ? 0.1 : 0) + Math.max(0, e - 0.72) * fbm(p[0] * 0.8, 8, p[2] * 0.8) * 0.5, d); }, (_u, _v, p) => { const n = fbm(p[0] * 0.4, 7, p[2] * 0.4); return [n > 0.05 ? k.topHigh : k.top, 0.85 + 0.6 * n]; });
  for (const e of [0, 1]) m.surf(nu, 6, (u, v) => { const s = (0.5 - u) * r.w, d = e * L, y = line(d) - 0.1 - v * r.h, p = at(s, y, d); return at(s, y, d + (e ? 1 : -1) * (fbm(p[0] * 0.7, y, p[2] * 0.7) * k.rough - k.rough * 0.4)); }, (_u, v, p) => { const n = fbm(p[0] * 0.5, p[1], p[2] * 0.5); return [n > 0.1 ? k.high : k.base, (0.7 + 0.5 * n) * (1 - v * 0.5)]; });
  for (const e of [-1, 1]) m.surf(nv, 5, (u, v) => { const d = u * L, y = line(d) - 0.1 - v * r.h, p = at(e * r.w / 2, y, d); return at(e * (r.w / 2 + fbm(p[0] * 0.6, y, p[2] * 0.6) * k.rough * 0.6), y, d); }, (_u, v, p) => { const n = fbm(p[0] * 0.5, p[1], p[2] * 0.5); return [n > 0.1 ? k.high : k.base, (0.7 + 0.5 * n) * (1 - v * 0.5)]; });
}
/** Standing crag: a spur of broken strata, narrowing and leaning. */
export function crag(m: Mesher, x: number, y: number, z: number, w: number, h: number, k: Look) {
  const lx = noise(x, 0, z) * 0.35 * h, lz = noise(x, 9, z) * 0.3 * h;
  m.surf(11, 9, (u, v) => { const a = -u * 6.2832, c = Math.cos(a), s = Math.sin(a), sq = 1 / Math.max(Math.abs(c), Math.abs(s)) ** 0.6, t = v ** 1.3, r = w * sq * (1 - t * 0.55 - (v === 1 ? 0.45 : 0)) * (0.8 + 0.42 * noise(c * 1.7 + x, v * 5, s * 1.7 + z)) * (1 + 0.12 * Math.sin(v * 17)); return [x + c * r + lx * t, y - 0.8 + (h + 0.8) * Math.min(1, v * 1.05) + noise(c * 2 + x, 4, s * 2) * 0.25 * v, z + s * r * 0.8 + lz * t]; }, (_u, v, p) => { const n = fbm(p[0], p[1] * 2, p[2]); return [n > 0.1 ? k.high : k.base, (0.75 + 0.5 * n) * (0.7 + 0.4 * v)]; }, true);
}
/** Standing giant: fluted bark on the solid's own faces, roots flaring at the foot, a splintered flat crown. */
export function bole(m: Mesher, s: Solid, rand: () => number, climb: boolean, roots = true) {
  const at = place(s), top = s.c.y + s.h.y, h = 2 * s.h.y, bot = top - h, o = outline(s.h.x, s.h.z, Math.min(s.h.x, s.h.z) * 0.62), per = 4 * (s.h.x + s.h.z), nu = Math.max(20, Math.round(per / 0.42)), nv = Math.max(4, Math.round(h / 0.9)), ph = rand() * 9, base = climb ? 0x66574a : 0x2c2723, high = climb ? 0x8d7b66 : 0x463d35;
  m.surf(nu, nv, (u, v) => {
    const [x, z, nx, nz] = o(u), y = bot + h * v, tw = u * per / 2 + y * 0.12 + ph, fl = Math.abs(Math.sin(tw * 1.7)) * 0.22 - 0.2 + fbm(x * 0.8 + ph, y * 0.22, z * 0.8) * 0.16, foot = roots ? Math.max(0, 1 - (y - bot) / 2.6) ** 2 * (0.5 + 1.1 * Math.max(0, Math.sin(u * 6.283 * 6 + ph))) : 0;
    const e = Math.min(fl, 0.12) + foot; return at(x + nx * e, y, z + nz * e);
  }, (u, v, p) => { const y = bot + h * v, g = Math.abs(Math.sin((u * per / 2 + y * 0.12 + ph) * 1.7)), n = fbm(p[0], p[1] * 0.3, p[2]); return [n > 0.15 ? high : base, (0.4 + 0.75 * g) * (0.85 + 0.4 * n)]; }, true);
  m.surf(6, 6, (u, v) => { const a = u * 2 - 1, b = 1 - 2 * v, x = a * Math.sqrt(1 - b * b * 0.36) * s.h.x, z = b * Math.sqrt(1 - a * a * 0.36) * s.h.z; return at(x, top + (Math.max(Math.abs(a), Math.abs(b)) > 0.98 ? -0.08 : noise(x * 2, 1, z * 2) * 0.04), z); }, (_u, _v, p) => [0x8a7356, 0.75 + 0.35 * noise(p[0] * 5, 0, p[2] * 0.7)]);
  if (climb) for (let i = 0, n = Math.round(per / 1.5); i < n; i++) { const [x, z, nx, nz] = o((i + rand()) / n), q = 0.25 + rand() * 0.5, a = at(x * 0.94, top - 0.5, z * 0.94), b = at(x + nx * 0.08, top + q, z + nz * 0.08); if (rand() < 0.55) m.tube([a, [(a[0] + b[0]) / 2, top, (a[2] + b[2]) / 2], b], t => 0.16 * (1 - t) + 0.01, 4, 0x4a3b2d); }
}
/** Fallen giant, lying along its own z. */
export function fallen(m: Mesher, s: Solid, rand: () => number, local = false) {
  const at = local ? ((x: number, y: number, z: number): P3 => [x, y - s.c.y, z]) : place(s), W = s.h.x, H = s.h.y, L = s.h.z, nu = 18, nv = Math.max(6, Math.round(2 * L / 0.8)), ph = rand() * 9;
  m.surf(nu, nv, (u, v) => {
    const g = u * 6.2832 + 1.5708, c = Math.cos(g), n = Math.sin(g), q = 0.72, x = Math.sign(c) * Math.abs(c) ** q * W, y = Math.sign(n) * Math.abs(n) ** q * H, z = (v * 2 - 1) * L, e = n > 0.8 ? 0 : (Math.abs(Math.sin(u * 19 + z * 0.15 + ph)) - 0.7) * 0.18;
    return at(x + c * e, s.c.y + Math.min(H, y + n * e) + (n > 0.8 ? noise(x * 2, 2, z) * 0.03 : 0), z);
  }, (u, v, p) => { const n = fbm(p[0] * 1.2, p[1], p[2] * 1.2), g = Math.abs(Math.sin(u * 19 + (v * 2 - 1) * L * 0.15 + ph)); return [Math.sin(u * 6.2832 + 1.5708) > 0.55 && n > -0.1 ? 0x3e3a2c : 0x54453a, (0.55 + 0.6 * g) * (0.85 + 0.4 * n)]; }, true);
  for (const e of [-1, 1]) { const o = m.vert(at(0, s.c.y, e * L), 0x8a7356, 0.9), ring: number[] = []; for (let i = 0; i < 12; i++) { const g = i / 12 * 6.2832; ring.push(m.vert(at(Math.cos(g) * W * 0.95, s.c.y + Math.sin(g) * H * 0.95, e * (L - 0.05 + 0.12 * (i % 2))), 0x3a2e24)); } for (let i = 0; i < 12; i++) { const a = ring[i], b = ring[(i + 1) % 12]; e > 0 ? m.idx.push(o, a, b) : m.idx.push(o, b, a); } }
  for (let i = 0; i < L / 1.6; i++) { const z = (rand() * 2 - 1) * L * 0.9, sd = rand() < 0.5 ? -1 : 1, l = 0.8 + rand() * 2.2, y = s.c.y + H * (rand() * 0.8 - 0.6); m.tube([at(sd * W * 0.8, y, z), at(sd * (W + l * 0.5), y - 0.1 + rand() * 0.3, z + l * 0.3), at(sd * (W + l), y - rand() * 0.8, z + l * 0.9)], t => 0.2 * (1 - t) + 0.02, 5, 0x3a2f26); }
}
/** Gnarled limb that forks. Returns nothing: everything goes into `m`. */
export function limb(m: Mesher, p: P3, d: P3, len: number, r: number, rand: () => number, depth: number, hex = 0x2a231e, sides = 5) {
  const n = 4, pts: P3[] = [p]; let q = p, e = d;
  for (let i = 0; i < n; i++) { e = unit([e[0] + (rand() - 0.5) * 0.9, e[1] + (rand() - 0.42) * 0.6, e[2] + (rand() - 0.5) * 0.9]); q = [q[0] + e[0] * len / n, q[1] + e[1] * len / n, q[2] + e[2] * len / n]; pts.push(q); }
  m.tube(pts, t => r * (1 - t * 0.6), sides, hex);
  if (depth > 0) for (let i = 0; i < 3; i++) { const b = pts[1 + Math.floor(rand() * n)]; limb(m, b, unit([e[0] + (rand() - 0.5) * 2.2, e[1] + (rand() - 0.35) * 1.3, e[2] + (rand() - 0.5) * 2.2]), len * (0.5 + rand() * 0.25), r * 0.45, rand, depth - 1, hex, Math.max(3, sides - 1)); }
}
