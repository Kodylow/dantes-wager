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

/** Metres to one repeat of the bark. */
const TILE = 1.9;
type UV = (u: number, v: number, p: P3) => [number, number];
/** Collects surfaces with vertex colours, and the way their grain runs, into one geometry. */
export class Mesher {
  pos: number[] = []; col: number[] = []; idx: number[] = []; uv: number[] = [];
  private c = new Color(); private seams: number[] = [];
  get tris() { return this.idx.length / 3; }
  vert(p: P3, hex: number, shade = 1, uv: [number, number] = [(p[0] + p[2]) / TILE, p[1] / TILE]) { this.c.setHex(hex); this.pos.push(...p); this.uv.push(...uv); this.col.push(this.c.r * shade, this.c.g * shade, this.c.b * shade); return this.pos.length / 3 - 1; }
  /** Grid surface over u, v in 0..1; `loop` welds the u seam. Faces out when u runs counter-clockwise seen from outside and v runs up. */
  surf(nu: number, nv: number, f: (u: number, v: number) => P3, tint: (u: number, v: number, p: P3) => [number, number], loop = false, uv?: UV) {
    const o = this.pos.length / 3, w = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) { const u = i / nu, v = j / nv, q = loop && i === nu ? 0 : u, p = f(q, v), t = tint(q, v, p); this.vert(p, t[0], t[1], uv?.(u, v, p)); if (loop && i === nu) this.seams.push(o + j * w, o + j * w + nu); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * w + i, b = a + 1, c = a + w, d = b + w; this.idx.push(a, b, d, a, d, c); }
  }
  /** Tapered tube through points. The grain runs along it. */
  tube(pts: P3[], r: (t: number) => number, sides: number, hex: number, shade = 1) {
    const n = pts.length, o = this.pos.length / 3, w = sides + 1, round = Math.max(1, Math.round(6.2832 * r(0.3) / TILE)); let ax: P3 = [1, 0, 0], long = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); if (i) long += Math.hypot(pts[i][0] - a[0], pts[i][1] - a[1], pts[i][2] - a[2]);
      if (Math.abs(dot(ax, d)) > 0.95) ax = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const s = unit(cross(d, ax)), t = cross(s, d), R = r(i / (n - 1)); ax = t;
      for (let k = 0; k < w; k++) { const g = (k % sides) / sides * 6.2832, c = Math.cos(g) * R, e = Math.sin(g) * R, q = pts[i]; this.vert([q[0] + s[0] * c + t[0] * e, q[1] + s[1] * c + t[1] * e, q[2] + s[2] * c + t[2] * e], hex, shade * (0.8 + 0.2 * Math.sin(g * 3 + i)), [k / sides * round, long / TILE]); }
      this.seams.push(o + i * w, o + i * w + sides);
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) { const a = o + i * w + k, b = a + 1; this.idx.push(a, a + w, b, b, a + w, b + w); }
  }
  build(): BufferGeometry {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2)); g.setIndex(this.idx); g.computeVertexNormals();
    const n = g.getAttribute('normal'); for (let i = 0; i < this.seams.length; i += 2) { const a = this.seams[i], b = this.seams[i + 1], q = unit([n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)]); n.setXYZ(a, ...q); n.setXYZ(b, ...q); }
    g.computeBoundingSphere(); return g;
  }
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
export interface Look { base: number; high: number; soft: number; rough: number; cell: number; top: number; topHigh: number; topRough?: number; ledges?: number; dark?: number; /** How far a top nobody stands on rises and falls. */ heave?: number }
/** The roll of ground nobody stands on, 0 to about 1.6. */
export const heave = (x: number, top: number, z: number) => Math.max(0, noise(x * 0.13, top, z * 0.13) * 0.9 + 0.35 + noise(x * 0.47, top, z * 0.47) * 0.45);
/** A solid as weathered matter: ragged sides, a top that stays true to the collision surface. */
export function hewn(m: Mesher, s: Solid, k: Look, depth = Infinity, /** Drawn this much inside itself, because something else is its skin. */ inset = 0) {
  const at = place(s), top = s.c.y + s.h.y, h = Math.min(2 * s.h.y, depth), per = 4 * (s.h.x + s.h.z), o = outline(s.h.x, s.h.z, k.soft);
  const nu = Math.max(12, Math.min(160, Math.round(per / k.cell))), nv = Math.max(2, Math.min(40, Math.round(h / k.cell)));
  const lift = (w: P3) => k.heave ? heave(w[0], top, w[2]) * k.heave : 0;
  m.surf(nu, nv, (u, v) => {
    const [x, z, nx, nz] = o(u), y0 = top - h * (1 - v), y = y0 + lift(at(x, 0, z)) * v ** 3, w = at(x, y, z), low = 1 - v;
    let e = fbm(w[0] * 0.35, y * 0.35, w[2] * 0.35) * k.rough - k.rough * 0.45 + low * low * k.rough * 0.8; if (k.ledges) { const f = (y * 0.62 + noise(w[0] * 0.2, 0, w[2] * 0.2)) % 1; e += ((f + 1) % 1 - 0.6) * k.ledges; } if (v > 0.98) e -= 0.1;
    e = Math.min(e, 0.16) - (inset ? Math.min(inset, s.h.x * 0.6, s.h.z * 0.6) : 0); return at(x + nx * e, y - (v > 0.98 ? 0.07 : 0), z + nz * e);
  }, (_u, v, p) => { const n = fbm(p[0] * 0.5, p[1] * 0.9, p[2] * 0.5); return [n > 0.12 ? k.high : k.base, (0.72 + 0.5 * n) * (0.45 + 0.55 * Math.min(1, v * 1.6)) * (k.dark ?? 1)]; }, true);
  if (inset && !k.heave) return; // land.ts lays earth on it
  const wide = k.cell * 1.35, a = Math.max(2, Math.min(36, Math.round(2 * s.h.x / wide))), b = Math.max(2, Math.min(44, Math.round(2 * s.h.z / wide)));
  m.surf(a, b, (u, v) => {
    let x = (u * 2 - 1) * s.h.x, z = (1 - v * 2) * s.h.z; const r = Math.min(k.soft, s.h.x, s.h.z), cx = Math.max(-s.h.x + r, Math.min(s.h.x - r, x)), cz = Math.max(-s.h.z + r, Math.min(s.h.z - r, z)), l = Math.hypot(x - cx, z - cz); if (l > r) { x = cx + (x - cx) / l * r; z = cz + (z - cz) / l * r; }
    if (inset) { x *= 1 - 0.28 / s.h.x; z *= 1 - 0.28 / s.h.z; }
    const edge = u === 0 || v === 0 || u === 1 || v === 1, w = at(x, top, z); return at(x, top + lift(w) + (edge ? -0.06 : fbm(w[0] * 0.7, 3, w[2] * 0.7) * (k.topRough ?? 0.05)), z);
  }, (_u, _v, p) => { const n = fbm(p[0] * 0.4, 7, p[2] * 0.4); return [n > 0.05 ? k.topHigh : k.top, 0.85 + 0.5 * n]; });
}
/** Height of a drawn incline: `s` metres to one side of its middle, `d` metres up it. */
export const inclined = (r: { a: P3; b: P3; w: number }, s: number, d: number, x: number, z: number) => { const L = Math.hypot(r.b[0] - r.a[0], r.b[2] - r.a[2]), e = Math.abs(s) / r.w * 2; return r.a[1] + (r.b[1] - r.a[1]) * Math.max(0, Math.min(1, (d / L - 0.02) / 0.96)) + fbm(x * 0.55, 3, z * 0.55) * 0.13 + Math.max(0, e - 0.72) * fbm(x * 0.8, 8, z * 0.8) * 0.5; };
/** The drawn incline of a slope: its line runs through the middle of the steps. */
export function incline(m: Mesher, r: { a: P3; b: P3; w: number; h: number }, k: Look) {
  const dx = r.b[0] - r.a[0], dz = r.b[2] - r.a[2], L = Math.hypot(dx, dz), fx = dx / L, fz = dz / L, nu = Math.max(4, Math.round(r.w / 1.1)), nv = Math.max(3, Math.round(L / 1.1)), at = (s: number, y: number, d: number): P3 => [r.a[0] + fx * d + fz * s, y, r.a[2] + fz * d - fx * s], line = (d: number) => r.a[1] + (r.b[1] - r.a[1]) * Math.max(0, Math.min(1, (d / L - 0.02) / 0.96));
  m.surf(nu, nv, (u, v) => { const s = (0.5 - u) * r.w, d = v * L, p = at(s, 0, d), e = Math.abs(u - 0.5) * 2; return at(s, line(d) + fbm(p[0] * 0.55, 3, p[2] * 0.55) * 0.13 - (e > 0.99 || v === 0 || v === 1 ? 0.1 : 0) + Math.max(0, e - 0.72) * fbm(p[0] * 0.8, 8, p[2] * 0.8) * 0.5, d); }, (_u, _v, p) => { const n = fbm(p[0] * 0.4, 7, p[2] * 0.4); return [n > 0.05 ? k.topHigh : k.top, 0.85 + 0.6 * n]; });
  for (const e of [0, 1]) m.surf(nu, 6, (u, v) => { const s = (0.5 - u) * r.w, d = e * L, y = line(d) - 0.1 - v * r.h, p = at(s, y, d); return at(s, y, d + (e ? 1 : -1) * (fbm(p[0] * 0.7, y, p[2] * 0.7) * k.rough - k.rough * 0.4 - (r.w >= 9 ? 1.3 : 0))); }, (_u, v, p) => { const n = fbm(p[0] * 0.5, p[1], p[2] * 0.5); return [n > 0.1 ? k.high : k.base, (0.7 + 0.5 * n) * (1 - v * 0.5)]; });
  for (const e of [-1, 1]) m.surf(nv, 5, (u, v) => { const d = u * L, y = line(d) - 0.1 - v * r.h, p = at(e * r.w / 2, y, d); return at(e * (r.w / 2 + fbm(p[0] * 0.6, y, p[2] * 0.6) * k.rough * 0.6), y, d); }, (_u, v, p) => { const n = fbm(p[0] * 0.5, p[1], p[2] * 0.5); return [n > 0.1 ? k.high : k.base, (0.7 + 0.5 * n) * (1 - v * 0.5)]; });
}
/** The same way up as a root of the great tree: broad enough to walk, round at the flanks, folded along its length, and gone into the earth at either end. */
export function buttress(m: Mesher, r: { a: P3; b: P3; w: number; h: number }) {
  const dx = r.b[0] - r.a[0], dy = r.b[1] - r.a[1], dz = r.b[2] - r.a[2], L = Math.hypot(dx, dz), fx = dx / L, fz = dz / L, nv = Math.max(8, Math.round(L / 0.5)), wrap = Math.max(1, Math.round((r.w + r.h) * 2 / TILE)), out = 1.1, ph = r.a[0] + r.a[2];
  m.surf(26, nv, (u, v) => {
    const g = u * 6.2832 + 1.5708, c = Math.cos(g), n = Math.sin(g), d = v * (L + out * 2) - out, k = Math.max(0, Math.min(1, d / L)), past = Math.max(0, -d, d - L) / out, near = 1 - 0.55 * past * past, x = Math.sign(c) * Math.abs(c) ** 0.8 * (r.w / 2 + 0.25) * near + noise(d * 0.45, ph, 3) * 0.3, fold = Math.abs(noise(c * 2.4 + ph, d * 0.16, n * 2.4)) * 0.7 - 0.2;
    const y = r.a[1] + dy * k + 0.02 - past * past * 0.7 + (n > 0 ? -(1 - n ** 0.4) * 0.6 + noise(x * 1.5, d * 0.5, ph) * 0.05 : n * r.h * 1.3 * near - 0.35), e = n > 0.55 ? 0 : fold;
    return [r.a[0] + fx * d + fz * (x + c * e), y, r.a[2] + fz * d - fx * (x + c * e)];
  }, (u, _v, p) => [0x55483b, (Math.sin(u * 6.2832 + 1.5708) > -0.2 ? 1 : 0.6) * (0.85 + 0.3 * fbm(p[0], p[1], p[2]))], true, (u, v) => [u * wrap, L * v / TILE]);
}
const ease3 = (t: number) => t * t * (3 - 2 * t);
/** Standing crag: a spur of broken strata, narrowing and leaning. */
export function crag(m: Mesher, x: number, y: number, z: number, w: number, h: number, k: Look) {
  const lx = noise(x, 0, z) * 0.35 * h, lz = noise(x, 9, z) * 0.3 * h;
  m.surf(11, 9, (u, v) => { const a = -u * 6.2832, c = Math.cos(a), s = Math.sin(a), sq = 1 / Math.max(Math.abs(c), Math.abs(s)) ** 0.6, t = v ** 1.3, r = w * sq * (1 - t * 0.55 - (v === 1 ? 0.45 : 0)) * (0.8 + 0.42 * noise(c * 1.7 + x, v * 5, s * 1.7 + z)) * (1 + 0.12 * Math.sin(v * 17)); return [x + c * r + lx * t, y - 0.8 + (h + 0.8) * Math.min(1, v * 1.05) + noise(c * 2 + x, 4, s * 2) * 0.25 * v, z + s * r * 0.8 + lz * t]; }, (_u, v, p) => { const n = fbm(p[0], p[1] * 2, p[2]); return [n > 0.1 ? k.high : k.base, (0.75 + 0.5 * n) * (0.7 + 0.4 * v)]; }, true);
}
/** Broken bole on the solid's own faces: uneven flutes, a heavy foot with roots running out of it, and a crown torn off flat enough to stand on, where soil and moss have gathered (`turf`). */
export function bole(m: Mesher, turf: Mesher, s: Solid, rand: () => number, climb: boolean, roots = true) {
  const at = place(s), top = s.c.y + s.h.y, h = 2 * s.h.y, bot = top - h, o = outline(s.h.x, s.h.z, Math.min(s.h.x, s.h.z) * 0.86), per = 4 * (s.h.x + s.h.z), nu = Math.max(32, Math.round(per / 0.33)), nv = Math.max(6, Math.min(26, Math.round(h / 0.6))), wrap = Math.max(1, Math.round(per / TILE)), ph = rand() * 90, big = Math.min(1, Math.min(s.h.x, s.h.z) / 1.7);
  const legs = Array.from({ length: 5 + Math.floor(rand() * 3) }, (_, i, ) => [i + rand() * 0.7, 0.5 + rand() * 0.8]), n0 = legs.length, tone = climb ? 0x5f5145 : 0x3a322b;
  /** How far the skin stands off the box: folds that wander as they climb, burls, and fins above each root. */
  const skin = (u: number, y: number, nx: number, nz: number) => {
    const c = nx + noise(y * 0.13, ph, 2) * 0.5, d = nz + noise(y * 0.13, ph, 7) * 0.5, fold = Math.abs(noise(c * 2.3 + ph, y * 0.1, d * 2.3)) * 0.34 + Math.abs(noise(c * 5.1, y * 0.17 + ph, d * 5.1)) * 0.17, burl = Math.max(0, noise(c * 1.6, y * 0.55, d * 1.6 + ph) - 0.45) * 0.4;
    let leg = 0; if (roots) for (const [a, k] of legs) { const q = Math.abs(((u * n0 - a) % n0 + n0 * 1.5) % n0 - n0 / 2); leg = Math.max(leg, Math.exp(-q * q * 9) * k * Math.max(0, 1 - (y - bot) / (2.2 * k + 0.6)) ** 2.2); }
    return [Math.min(0.1, fold - 0.24 + burl) * big + leg * 0.95, fold] as const;
  };
  m.surf(nu, nv, (u, v) => { const [x, z, nx, nz] = o(u), y = bot + h * v, e = skin(u, y, nx, nz)[0] - (v === 1 ? 0.06 : 0); return at(x + nx * e, y - (v === 1 ? 0.05 : 0), z + nz * e); },
    (u, v, p) => { const [, , nx, nz] = o(u), y = bot + h * v; return [tone, (0.45 + 1.9 * skin(u, y, nx, nz)[1]) * (0.9 + 0.35 * fbm(p[0], p[1] * 0.3, p[2])) * (0.6 + 0.4 * Math.min(1, (y - bot) / 1.5))]; }, true, (u, v) => [u * wrap, h * v / TILE]);
  if (roots && s.h.x > 0.9) for (const [a, k] of legs) { const [x, z, nx, nz] = o(a / n0), R = 0.17 * k + 0.07, pts: P3[] = [at(x + nx * 0.1, bot + 0.5 * k, z + nz * 0.1)]; let g = Math.atan2(nz, nx), px = x + nx * 0.7 * k, pz = z + nz * 0.7 * k; for (let i = 0; i < 6; i++) { pts.push(at(px, bot + 2 * 0 + (i === 5 ? -0.3 : 0.03 + noise(i, ph, a) * 0.07), pz)); g += (rand() - 0.5) * 1.1; px += Math.cos(g) * 0.55 * k; pz += Math.sin(g) * 0.55 * k; } m.tube(pts, t => R * (1.25 - t), 8, tone, 0.8); }
  const o0 = turf.pos.length / 3, R = 7, S = 26; for (let j = 0; j <= R; j++) for (let i = 0; i < S; i++) { const [x, z, nx, nz] = o(i / S), k = j / R, e = 1 - k, q = at(x * e - nx * 0.05 * e, 0, z * e - nz * 0.05 * e); turf.pos.push(q[0], top + (k < 0.01 ? -0.07 : 0.02 + fbm(q[0] * 1.3, top, q[2] * 1.3) * 0.07), q[2]); turf.col.push(0.6 + 0.35 * k, 0.12, 0.75 + 0.4 * noise(q[0], 3, q[2])); turf.uv.push(0, 0); }
  for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const a = o0 + j * S + i, b = o0 + j * S + (i + 1) % S; turf.idx.push(a, b, b + S, a, b + S, a + S); }
  if (climb) { // Torn off, not sawn: a worn lip where feet land, and one side still standing, ripped upward into splinters. Never front or back, for those are the ways on and off.
    const n = Math.round(per / 0.12), side = noise(s.c.x * 0.37 + 5, 1, s.c.z * 0.31) > 0 ? 1 : -1, H = (u: number, i: number) => { const [x, z] = o(u), c = ease3(Math.max(0, (x * side / s.h.x - 0.3) / 0.7)) * (1 - 0.55 * Math.abs(z / s.h.z)), low = ease3(Math.max(0, (-x * side / s.h.x - 0.7) / 0.3)), jag = noise(i * 0.31, 3 + ph, 1) * 0.5 + 0.5, fine = noise(i * 0.9, 8 + ph, 2) * 0.5 + 0.5; return 0.02 + 0.07 * fine + (c * (0.45 + 0.8 * jag + 0.55 * fine) * (h > 6 ? 2.6 : 1) + low * 0.12 * jag) * big; };
    m.surf(n, 3, (u, v) => { const [x, z, nx, nz] = o(u), up = v > 0.3 && v < 0.7, e = v < 0.3 ? 0.0 : v < 0.5 ? -0.05 : v < 0.7 ? -0.1 : -0.22; return at(x + nx * e, top + (up ? H(u, Math.round(u * n)) : -0.15), z + nz * e); }, (_u, v) => [v < 0.5 ? tone : 0x7d6a55, 0.75], true, (u, v) => [u * wrap, (top + v * 0.8) / TILE]);
  }
}
/** Fallen giant, lying along its own z. */
export function fallen(m: Mesher, s: Solid, rand: () => number, local = false) {
  const cross = s.h.x > s.h.z, on = place(s), at = local ? ((x: number, y: number, z: number): P3 => [x, y - s.c.y, z]) : cross ? ((x: number, y: number, z: number): P3 => on(z, y, -x)) : on, W = cross ? s.h.z : s.h.x, H = s.h.y, L = cross ? s.h.x : s.h.z, nu = 32, nv = Math.max(8, Math.round(2 * L / 0.4)), wrap = Math.max(1, Math.round(3.2 * (W + H) / TILE)), ph = rand() * 9;
  m.surf(nu, nv, (u, v) => {
    const g = u * 6.2832 + 1.5708, c = Math.cos(g), n = Math.sin(g), q = 0.72, x = Math.sign(c) * Math.abs(c) ** q * W, y = Math.sign(n) * Math.abs(n) ** q * H, z = (v * 2 - 1) * L, e = n > 0.8 ? 0 : (Math.abs(Math.sin(u * 19 + z * 0.15 + ph)) - 0.7) * 0.18;
    return at(x + c * e, s.c.y + Math.min(H, y + n * e) + (n > 0.8 ? noise(x * 2, 2, z) * 0.03 : 0), z);
  }, (u, v, p) => { const n = fbm(p[0] * 1.2, p[1], p[2] * 1.2), g = Math.abs(Math.sin(u * 19 + (v * 2 - 1) * L * 0.15 + ph)); return [Math.sin(u * 6.2832 + 1.5708) > 0.55 && n > -0.1 ? 0x3e3a2c : 0x54453a, (0.55 + 0.6 * g) * (0.85 + 0.4 * n)]; }, true, (u, v) => [u * wrap, 2 * L * v / TILE]);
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
/** A brake of thorn: long canes that rise, arch over and root again, with barbs on them. About 4 m wide, 2.6 deep and 5 high, its foot at the origin. */
export function brake(m: Mesher, rand: () => number, canes: number, sides: number, steps: number, barbs: boolean, on: (x: number, y: number, z: number) => P3 = (x, y, z) => [x, y, z]) {
  const w = (n: number) => (rand() - 0.5) * n; for (let i = 0; i < canes; i++) {
    let x = w(4.4), z = w(2), y = -0.3; const g = rand() * 6.283, H = 1.4 + rand() ** 1.6 * 2.9, over = 0.8 + rand() * 2.4, R = 0.035 + rand() ** 3 * 0.12, pts: P3[] = [], q: P3[] = []; let bx = 0, bz = 0;
    for (let j = 0; j <= steps; j++) { const t = j / steps; q.push([x + Math.cos(g) * over * t * t * 1.3 + bx, y + H * Math.sin(t * (1.75 + (i % 3) * 0.35)), Math.max(-1.5, Math.min(1.5, z + Math.sin(g) * over * t * t * 0.7 + bz))]); bx += w(0.42); bz += w(0.32); }
    for (const p of q) pts.push(on(...p)); m.tube(pts, t => R * (1 - t * 0.82), sides, i % 4 ? 0x2a231e : 0x3a3028, 0.6 + rand() * 0.6);
    if (barbs) for (let j = 1; j < steps; j++) for (let k = 0; k < 3; k++) { const a = q[j], b = q[j + 1], t = rand(), c: P3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], h = rand() * 6.283, r = R * 0.6 + 0.012, o = m.vert(on(c[0], c[1] + r * 1.6, c[2]), 0x2c241d), e = m.vert(on(c[0], c[1] - r * 1.6, c[2]), 0x2c241d), f = m.vert(on(c[0] + Math.cos(h) * r * 4, c[1] + 0.02, c[2] + Math.sin(h) * r * 4), 0x3e3328); m.idx.push(o, e, f); }
  }
}
