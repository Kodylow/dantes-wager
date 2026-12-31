import { Moving, movingIds } from './moving.ts';
import { BufferAttribute, BufferGeometry, Color, DataTexture, DirectionalLight, EquirectangularReflectionMapping, FogExp2, Group, HemisphereLight, LinearFilter, Mesh, PointLight, Scene, Vector3, type Object3D, type WebGPURenderer } from 'three/webgpu';
import type { Sim } from '../sim/sim.ts';
import type { Level, Mood, Solid } from '../sim/types.ts';
import type { OnScreen, Tick } from './props/types.ts';
import { clamp, rng } from '../sim/math.ts';
import { settled, settledColor, SKINS, solidSkin, wetness } from './materials.ts';
import { PROPS } from './props/index.ts';
import { boundStatic, lighten } from './split.ts';
import { SUN } from './body/shade.ts';
import { positionWorld } from 'three/tsl';
import { Place, UNSEEN } from './arena/place.ts';
import { ground } from './ground/index.ts';
import { aimGobo, driftGobo, throughGobo } from './stage/gobo.ts';
import { shineFrom } from './stage/key.ts';
import { softSun } from './shadow.ts';

// ---- noise for shaping ----
const h3 = (x: number, y: number, z: number) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const sm = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Value noise, 0..1. */
function noise(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = x - X, b = y - Y, c = z - Z; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
  const q = (j: number, k: number) => h3(X, Y + j, Z + k) * (1 - a) + h3(X + 1, Y + j, Z + k) * a;
  return (q(0, 0) * (1 - b) + q(1, 0) * b) * (1 - c) + (q(0, 1) * (1 - b) + q(1, 1) * b) * c;
}

// ---- how each skin is built ----
interface Build {
  /** Dressed stone: straight sides, laid courses. Otherwise broken rock. */ laid: boolean;
  /** Depth of side erosion below the lip, metres. */ erode: number; facet: number;
  /** Blocks on climbable faces: course height, width, corner jitter. */ course: number; width: number; jitter: number;
  /** Handholds: width, height, spacing along and up the face. */ hold: [number, number, number, number];
}
const ROUGH: Build = { laid: false, erode: 0.8, facet: 0.85, course: 0.62, width: 1.5, jitter: 0.07, hold: [0.66, 0.27, 1.3, 0.66] };
const BUILD: Record<string, Build> = {
  rock: ROUGH, earth: { ...ROUGH, facet: 0.35, jitter: 0.09 }, sand: { ...ROUGH, facet: 0.1, erode: 0.3 }, ice: { ...ROUGH, facet: 1, course: 0.9, width: 1.7, hold: [0.6, 0.24, 1.25, 0.66] },
  masonry: { laid: true, erode: 0.05, facet: 0, course: 0.5, width: 0.95, jitter: 0.014, hold: [0.5, 0.25, 1.25, 0.5] },
  marble: { laid: true, erode: 0.03, facet: 0, course: 0.75, width: 1.5, jitter: 0.008, hold: [0.62, 0.25, 1.4, 0.75] },
  iron: { laid: true, erode: 0.01, facet: 0, course: 1.2, width: 1.7, jitter: 0.004, hold: [1.05, 0.13, 1.45, 0.6] },
  bark: { ...ROUGH, facet: 0.1, erode: 0.2, course: 1.9, width: 0.5, jitter: 0.07, hold: [0.46, 0.3, 1.05, 0.66] },
  flesh: { ...ROUGH, facet: 0, erode: 0.2, course: 1.3, width: 0.8, jitter: 0.09, hold: [0.6, 0.27, 1.15, 0.66] },
};
/** Nothing on a walkable top or climbable face may leave the collision box by more than this. */
const MAX = 0.08, SINK = 0.074;

class Buf {
  p: number[] = []; n: number[] = []; fx: number[] = []; loc: number[] = []; ix: number[] = [];
  get count() { return this.p.length / 3; }
  geometry() {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('aFx', new BufferAttribute(new Float32Array(this.fx), 4)); g.setAttribute('aLoc', new BufferAttribute(new Float32Array(this.loc), 4)); g.setIndex(new BufferAttribute(new Uint32Array(this.ix), 1)); g.computeBoundingSphere(); return g;
  }
}
interface Box { s: Solid; cos: number; sin: number; r: number; seed: number }
/** Signed distance from a world point to a box; negative inside. */
function sdf(b: Box, x: number, y: number, z: number) {
  const X = x - b.s.c.x, Z = z - b.s.c.z, dx = Math.abs(X * b.cos - Z * b.sin) - b.s.h.x, dz = Math.abs(X * b.sin + Z * b.cos) - b.s.h.z, dy = Math.abs(y - b.s.c.y) - b.s.h.y;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(0, Math.max(dx, dy, dz));
}
const inside = (near: Box[], x: number, y: number, z: number, d: number) => { for (const b of near) if (sdf(b, x, y, z) < -d) return true; return false; };
/** Occlusion by neighbouring solids, sampled along the normal. */
function occlusion(near: Box[], x: number, y: number, z: number, nx: number, ny: number, nz: number) {
  let o = 1; for (const d of [0.35, 1.3]) { let m = d; for (const b of near) m = Math.min(m, sdf(b, x + nx * d, y + ny * d, z + nz * d)); o *= 0.45 + 0.55 * clamp(m / d, 0, 1); } return o;
}

/** Room for broken rock to hang below a solid without entering anywhere a player can be. */
function hang(b: Box, all: Box[], l: Level) {
  const { c, h } = b.s, w = Math.min(h.x, h.z) * 2, bot = c.y - h.y; if (w < 1.6) return 0;
  let u = Math.min(w * 0.42, 13);
  for (const o of all) if (o !== b && Math.hypot(o.s.c.x - c.x, o.s.c.z - c.z) < o.r + b.r) {
    const X = c.x - o.s.c.x, Z = c.z - o.s.c.z, co = Math.abs(Math.cos(b.s.yaw - o.s.yaw)), si = Math.abs(Math.sin(b.s.yaw - o.s.yaw));
    if (Math.abs(X * o.cos - Z * o.sin) > o.s.h.x + h.x * co + h.z * si || Math.abs(X * o.sin + Z * o.cos) > o.s.h.z + h.z * co + h.x * si) continue;
    const top = o.s.c.y + o.s.h.y; if (top <= bot + 0.06) { const gap = bot - top; u = Math.min(u, gap < 0.6 ? 0 : gap > 4 ? gap - 3.2 : gap * 0.2); } else if (o.s.climb && o.s.c.y - o.s.h.y < bot - 0.3) u = Math.min(u, 0.4);
  }
  for (const q of l.route) if (q.p.y < bot && Math.hypot(q.p.x - c.x, q.p.z - c.z) < b.r + 2) u = Math.min(u, Math.max(0, bot - q.p.y - 5));
  return u < 0.25 ? 0 : u;
}

/** Continuous shell on a lattice: chipped lips, eroded sides and, for floating slabs, a broken underside. */
function shell(B: Buf, b: Box, near: Box[], under: number, cell: number) {
  const { s } = b, { c, h } = s, K = BUILD[s.skin ?? 'rock'] ?? ROUGH, climb = !!s.climb, small = Math.min(h.x, h.y, h.z);
  const axis = (r: number, inner: number) => { const e = Math.min(0.13, r * 0.25), a = [-r, -r + e]; const n = Math.max(1, Math.round((2 * r - 2 * e) / inner)); for (let i = 1; i < n; i++) a.push(-r + e + (2 * r - 2 * e) * i / n); a.push(r - e, r); return a; };
  // Laid or climbable sides hide behind blocks and courses, so only an underside needs a fine grid.
  const plain = !under && (climb || K.laid), step = plain ? Math.max(cell * 2.5, 1.4) : cell, X = axis(h.x, step), Z = axis(h.z, step), Y = axis(h.y, climb || K.laid ? Math.max(cell * 2, 1.4) : Math.min(cell, 0.6));
  const ids = new Map<number, number>(), base = B.count, nx = X.length, ny = Y.length, nz = Z.length, erode = Math.min(K.erode, h.y * 0.6, Math.min(h.x, h.z) * 0.22), lift = (b.seed - 0.5) * 0.014, info: number[] = [];
  const put = (i: number, j: number, k: number) => {
    const key = (i * ny + j) * nz + k; let v = ids.get(key); if (v !== undefined) return v;
    let x = X[i], y = Y[j], z = Z[k]; const ox = i === 0 ? -1 : i === nx - 1 ? 1 : 0, oy = j === 0 ? -1 : j === ny - 1 ? 1 : 0, oz = k === 0 ? -1 : k === nz - 1 ? 1 : 0, d = h.y - y;
    const wx = c.x + x * b.cos + z * b.sin, wy = c.y + y, wz = c.z - x * b.sin + z * b.cos;
    const chip = Math.max(0, noise(wx * 1.9, wy * 1.9, wz * 1.9 + b.seed * 9) - (K.laid ? 0.62 : 0.42)) * (K.laid ? 0.16 : 0.13);
    let a = Math.min(SINK, 0.008 + chip);
    if (climb) a = Math.min(SINK, small * 0.3);
    else if (ox || oz) { const band = Math.floor((wy + noise(wx * 0.3, 7, wz * 0.3) * 1.2) / 0.72); a += sm(0.12, 1.3, d) * erode * (0.45 * noise(wx * 0.4, wy * 0.3, wz * 0.4) + 0.35 * Math.max(0, 1 - Math.abs(noise(wx * 0.7, wy * 0.22, wz * 0.7) - 0.5) * 6) + 0.25 * h3(band, 3, Math.floor(b.seed * 99)) + 0.15 * noise(wx * 1.7, wy * 1.7, wz * 1.7)); }
    if (oy < 0) { const t = climb ? a : a + (under ? erode * 0.6 : 0); x *= (h.x - Math.min(t, h.x * 0.5)) / h.x; z *= (h.z - Math.min(t, h.z * 0.5)) / h.z; } else { x -= ox * a; z -= oz * a; }
    if (oy > 0) { const edge = ox || oz; y += lift + (noise(wx * 0.8, 1, wz * 0.8) - 0.6) * (K.laid ? 0.02 : 0.05); if (edge) y -= 0.018 + chip * 0.35; }
    if (oy < 0 && under) {
      const e = Math.min(h.x - Math.abs(x), h.z - Math.abs(z)), lobe = noise(wx * 0.16 + b.seed * 31, 2, wz * 0.16), mid = noise(wx * 0.45, b.seed * 17, wz * 0.45), fine = noise(wx * 0.8, 5, wz * 0.8);
      let f = (1 - Math.exp(-e / (Math.min(h.x, h.z) * 0.42))) * (0.35 + 0.95 * lobe) * (0.6 + 0.7 * mid) + (e > 0.05 ? 0.12 * fine + 0.22 * Math.max(0, 1 - Math.abs(mid - 0.5) * 7) * fine : 0); const st = 0.9 / under; f = f * 0.45 + 0.55 * (Math.floor(f / st) + sm(0.55, 1, f / st % 1)) * st; // beds break off in shelves
      y -= clamp(f, 0, 1) * under;
    }
    v = B.count; ids.set(key, v); B.p.push(c.x + x * b.cos + z * b.sin, c.y + y, c.z - x * b.sin + z * b.cos); B.n.push(0, 0, 0); info.push(ox, oy, oz);
    const sides = (ox ? 1 : 0) + (oy ? 1 : 0) + (oz ? 1 : 0), rim = climb && oy <= 0 ? 0 : sides > 1 && (oy >= 0) ? 1 : 0, face = oy > 0 ? (K.laid ? -1 : 0) : oy < 0 ? (under ? Math.max(0.6, K.facet) : 0) : K.laid ? (climb ? 0 : -1) : climb ? 0 : K.facet;
    B.fx.push(0, 1, rim, face); B.loc.push(X[i], b.seed, Z[k], s.yaw); return v;
  };
  const p = B.p, n = B.n;
  const quad = (q: number, r: number, t: number, u: number) => {
    if (near.length && [q, r, t, u].every(v => inside(near, p[v * 3], p[v * 3 + 1], p[v * 3 + 2], 0.12))) return;
    for (const [e, f, g] of [[q, r, t], [q, t, u]]) {
      const ax = p[f * 3] - p[e * 3], ay = p[f * 3 + 1] - p[e * 3 + 1], az = p[f * 3 + 2] - p[e * 3 + 2], bx = p[g * 3] - p[e * 3], by = p[g * 3 + 1] - p[e * 3 + 1], bz = p[g * 3 + 2] - p[e * 3 + 2], N = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      for (const v of [e, f, g]) for (let i = 0; i < 3; i++) n[v * 3 + i] += N[i]; B.ix.push(e, f, g);
    }
  };
  for (let i = 0; i < nx - 1; i++) for (let k = 0; k < nz - 1; k++) { const T = ny - 1; quad(put(i, T, k), put(i, T, k + 1), put(i + 1, T, k + 1), put(i + 1, T, k)); if (under || !near.some(o => sdf(o, c.x, c.y - h.y - 0.05, c.z) < 0)) quad(put(i, 0, k), put(i + 1, 0, k), put(i + 1, 0, k + 1), put(i, 0, k + 1)); }
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) { const T = nz - 1; quad(put(i, j, T), put(i + 1, j, T), put(i + 1, j + 1, T), put(i, j + 1, T)); quad(put(i + 1, j, 0), put(i, j, 0), put(i, j + 1, 0), put(i + 1, j + 1, 0)); }
    for (let k = 0; k < nz - 1; k++) { const T = nx - 1; quad(put(T, j, k + 1), put(T, j, k), put(T, j + 1, k), put(T, j + 1, k + 1)); quad(put(0, j, k), put(0, j, k + 1), put(0, j + 1, k + 1), put(0, j + 1, k)); }
  }
  for (let v = base; v < B.count; v++) {
    const m = Math.hypot(n[v * 3], n[v * 3 + 1], n[v * 3 + 2]) || 1; for (let i = 0; i < 3; i++) n[v * 3 + i] /= m;
    let o = near.length ? occlusion(near, p[v * 3], p[v * 3 + 1], p[v * 3 + 2], n[v * 3], n[v * 3 + 1], n[v * 3 + 2]) : 1; if (climb && info[(v - base) * 3 + 1] === 0) o *= 0.42; B.fx[v * 4 + 1] = o;
  }
}

/** Real blocks on a climbable face: set stones, a worn coping and rows of projecting holds. Everything stays within MAX of the box. */
function blocks(B: Buf, b: Box, near: Box[], grow: number, spread: number) {
  const { s } = b, { c, h } = s, K = BUILD[s.skin ?? 'rock'] ?? ROUGH, r = rng(Math.floor(b.seed * 1e9)), sink = Math.min(SINK, Math.min(h.x, h.y, h.z) * 0.3);
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const half = ax ? h.x : h.z, W = ax ? h.z : h.x, tx = az, tz = -ax, H = h.y, cap = Math.min(0.24, H * 0.5);
    const emit = (u0: number, u1: number, v0: number, v1: number, out: number, bev: number, worn: number, jit: number, facet: number) => {
      const um = (u0 + u1) / 2, vm = (v0 + v1) / 2; { const lx = ax * (half + 0.1) + tx * um, lz = az * (half + 0.1) + tz * um; if (near.length && inside(near, c.x + lx * b.cos + lz * b.sin, c.y + vm, c.z - lx * b.sin + lz * b.cos, 0.02)) return; }
      const base = B.count, rnd = r(), organic = worn === 1 && !K.laid, slant = organic ? (r() - 0.5) * 0.35 : 0, nip = [organic ? r() * 0.16 : 0, organic ? r() * 0.16 : 0], J = () => (r() - 0.5) * 2 * jit;
      for (let ring = 0; ring < 2; ring++) for (let q = 0; q < 4; q++) {
        const su = q === 0 || q === 3 ? -1 : 1, sv = q < 2 ? -1 : 1; let u = su < 0 ? u0 : u1, v = sv < 0 ? v0 : v1, d = -sink; if (organic) { if (sv < 0) u -= su * nip[su < 0 ? 0 : 1]; v += (u - um) * slant; } if (!K.laid && !worn) { const e = Math.min(1, (v + H) * 2, (H - cap - v) * 2); v += (noise(u * 0.55 + b.seed * 40, v * 0.7, ax * 3 + az) - 0.5) * 0.85 * e * K.course; }
        if (ring) { u -= su * Math.min(bev + Math.abs(J()), (u1 - u0) * 0.4); v -= sv * Math.min(bev * (worn && sv > 0 ? 0.6 : 1) + Math.abs(J()) * 0.7, (v1 - v0) * 0.4); d = clamp(out + J() * 0.45, -sink, MAX - 0.002); }
        const lx = ax * (half + d) + tx * u, lz = az * (half + d) + tz * u, k = ring ? 0.28 : 0.95; let nx = ax + tx * su * k, ny = sv * k, nz = az + tz * su * k; const m = Math.hypot(nx, ny, nz); nx /= m; ny /= m; nz /= m;
        const px = c.x + lx * b.cos + lz * b.sin, py = c.y + v, pz = c.z - lx * b.sin + lz * b.cos, Nx = nx * b.cos + nz * b.sin, Nz = -nx * b.sin + nz * b.cos;
        B.p.push(px, py, pz); B.n.push(Nx, ny, Nz); B.loc.push(lx, rnd, lz, s.yaw);
        // Fingers and boots polish the top of a hold; dirt and shadow collect beneath it.
        const o = near.length ? occlusion(near, px, py, pz, Nx, ny, Nz) : 1; B.fx.push(worn ? (sv > 0 ? worn : worn * 0.72) : 0, o * (ring ? (worn && sv < 0 ? 0.6 : 1) : worn && sv > 0 ? 0.8 : 0.22), ring ? 0.12 : 0, facet);
      }
      const o = base; B.ix.push(o + 4, o + 5, o + 6, o + 4, o + 6, o + 7); for (let q = 0; q < 4; q++) { const t = (q + 1) % 4; B.ix.push(o + q, o + t, o + 4 + t, o + q, o + 4 + t, o + 4 + q); }
    };
    /** Contact shadow under a hold: a skin just proud of the wall that fades out to the wall's own shading. */
    const shade = (u0: number, u1: number, v0: number, v1: number) => {
      const base = B.count, d = K.laid ? 0.014 : 0.034; for (let ring = 0; ring < 2; ring++) for (let q = 0; q < 4; q++) {
        const su = q === 0 || q === 3 ? -1 : 1, sv = q < 2 ? -1 : 1, u = clamp((su < 0 ? u0 : u1) + (ring ? 0 : su * 0.1), -W, W), v = (sv < 0 ? v0 : v1) + (ring ? 0 : sv < 0 ? -0.24 : 0.05), lx = ax * (half + d) + tx * u, lz = az * (half + d) + tz * u, nx = ax, nz = az;
        const px = c.x + lx * b.cos + lz * b.sin, pz = c.z - lx * b.sin + lz * b.cos; B.p.push(px, c.y + v, pz); B.n.push(nx * b.cos + nz * b.sin, 0, -nx * b.sin + nz * b.cos); B.loc.push(lx, 0.5, lz, s.yaw); B.fx.push(0, ring ? 0 : near.length ? occlusion(near, px, c.y + v, pz, nx * b.cos + nz * b.sin, 0, -nx * b.sin + nz * b.cos) : 1, 0, 0);
      }
      for (let q = 0; q < 4; q++) { const t = (q + 1) % 4; B.ix.push(base + q, base + t, base + 4 + t, base + q, base + 4 + t, base + 4 + q); }
    };
    // Coping: one bold worn lip, the thing you reach for.
    const top = H - 0.012, split = (w: number, fn: (a: number, z: number) => void) => { const e: number[] = [-W]; let x = -W; while (W - x > w * 1.6) { x += w * (0.7 + r() * 0.6); e.push(x); } e.push(W); for (let i = 0; i < e.length - 1; i++) fn(e[i], e[i + 1]); };
    split(Math.max(1.1, K.width), (a, z) => emit(a + 0.012, z - 0.012, H - cap, top, MAX - 0.012 - r() * 0.02, 0.035, 0.85, K.jitter * 0.35, 0));
    // Courses.
    const Ch = K.course * grow, Cw = K.width * grow; let y = -H; const end = H - cap;
    while (y < end - 0.05) { let y1 = y + Ch * (K.laid ? 1 : 0.7 + r() * 0.7); if (end - y1 < Ch * 0.4) y1 = end; const v0 = y, v1 = y1; split(Cw, (a, z) => { if (r() < (K.laid ? 0.05 : 0.02)) return; const gap = K.laid ? 0.008 : 0.004; emit(a + gap, z - gap, v0 + gap, v1 - gap, K.laid ? -0.018 + r() * 0.02 : -0.04 + r() * 0.045, K.laid ? 0.028 : 0.07, 0, K.jitter, K.facet * 0.5); }); y = y1; }
    // Holds in staggered rows, about an arm's reach apart, so the ladder of them reads from across a chasm.
    const [hw, hh, du, dv] = K.hold, rows = Math.floor((2 * H - cap - 0.5) / dv);
    for (let j = 0; j < rows; j++) { const cols = Math.max(1, Math.round(2 * W / (du * spread))), v = -H + 0.5 + j * dv + (K.laid ? 0 : (r() - 0.5) * 0.16); for (let i = 0; i < cols; i++) { if (cols > 1 && r() < 0.24) continue; const w = Math.min(hw * (0.75 + r() * 0.55), 2 * W * 0.7), at = clamp(-W + (i + 0.5 + (j % 2 ? 0.24 : -0.24) + (r() - 0.5) * 0.25) * 2 * W / cols, -W + w / 2 + 0.03, W - w / 2 - 0.03), t = hh * (0.85 + r() * 0.35); if (v + t < end - 0.12) { shade(at - w / 2 + 0.03, at + w / 2 - 0.03, v + 0.03, v + t - 0.02); emit(at - w / 2, at + w / 2, v, v + t, MAX - 0.006 - r() * 0.012, K.laid ? 0.02 : 0.045, 1, K.jitter * 0.4, 0); } } }
  }
}

/** Merge every visible solid into a handful of meshes: one per skin, split in space while the draw budget allows so each can be culled. */
export function buildSolids(l: Level, budget = 10): Group {
  const g = new Group(), all: Box[] = l.solids.map((s, i) => ({ s, cos: Math.cos(s.yaw), sin: Math.sin(s.yaw), r: Math.hypot(s.h.x, s.h.z), seed: h3(i, 77, 13) })), seen = all.filter(b => b.s.skin !== 'none' && !b.s.hidden);
  let area = 0, wall = 0; for (const { s: { h, climb } } of seen) { const side = 8 * h.y * (h.x + h.z); area += 8 * h.x * h.z + side; if (climb) wall += side; }
  const cell = Math.max(0.5, Math.sqrt(2 * area / 100000)), grow = clamp(Math.sqrt(wall * 34 / 100000), 1, 2.2), spread = clamp(wall * 32 / 160000, 1, 2);
  const groups: { skin: string; list: Box[] }[] = []; for (const b of seen) { const k = b.s.skin && SKINS.includes(b.s.skin) ? b.s.skin : 'rock'; let q = groups.find(x => x.skin === k); if (!q) groups.push(q = { skin: k, list: [] }); q.list.push(b); }
  const span = (q: Box[]) => { const e = (f: (b: Box) => number) => { const a = q.map(f); return Math.max(...a) - Math.min(...a); }; const x = e(b => b.s.c.x), z = e(b => b.s.c.z); return { d: Math.max(x, z), x: x > z }; };
  while (groups.length < budget) {
    let best = -1, d = 45; groups.forEach((q, i) => { if (q.list.length > 3) { const e = span(q.list).d; if (e > d) { d = e; best = i; } } }); if (best < 0) break;
    const q = groups[best], x = span(q.list).x, a = q.list.sort((m, n) => x ? m.s.c.x - n.s.c.x : m.s.c.z - n.s.c.z), k = a.length >> 1; groups.splice(best, 1, { skin: q.skin, list: a.slice(0, k) }, { skin: q.skin, list: a.slice(k) });
  }
  for (const q of groups) {
    const B = new Buf();
    for (const b of q.list) {
      const near = all.filter(o => o !== b && o.s.skin !== 'none' && Math.hypot(o.s.c.x - b.s.c.x, o.s.c.z - b.s.c.z) < o.r + b.r + 1.5 && Math.abs(o.s.c.y - b.s.c.y) < o.s.h.y + b.s.h.y + 1.5);
      shell(B, b, near, hang(b, all, l), cell); if (b.s.climb) blocks(B, b, near, grow, spread);
    }
    const m = new Mesh(B.geometry(), solidSkin(q.skin)); boundStatic(m); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = `solids:${q.skin}`; g.add(m);
  }
  return g;
}

/** Small painted sky for reflections: dark vault, a band of accent at the horizon, a hot patch where the key light stands. */
// All the inputs used to build the reflection map below.
function reflectionKey(m: Mood) {
  const { x, y, z } = m.keyDir;
  return [m.sky, m.accent, m.key, m.ambient, x, y, z].join('/');
}
function surround(m: Mood) {
  const w = 64, h = 32, d = new Uint8Array(w * h * 4), sky = new Color(m.sky), acc = new Color(m.accent), key = new Color(m.key), amb = new Color(m.ambient), k = new Vector3(m.keyDir.x, m.keyDir.y, m.keyDir.z).normalize(), v = new Vector3(), c = new Color(), add = (q: Color, f: number) => { c.r += q.r * f; c.g += q.g * f; c.b += q.b * f; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = (y + 0.5) / h * Math.PI, f = ((x + 0.5) / w - 0.5) * 2 * Math.PI; v.set(Math.cos(f) * Math.sin(t), -Math.cos(t), Math.sin(f) * Math.sin(t));
    c.copy(sky).multiplyScalar(0.8); add(amb, 0.35 + 0.35 * Math.max(0, v.y)); add(acc, 0.22 * Math.exp(-v.y * v.y * 18)); add(key, 1.1 * Math.max(0, v.dot(k)) ** 14);
    const i = (y * w + x) * 4; d[i] = Math.min(1, c.r) * 255; d[i + 1] = Math.min(1, c.g) * 255; d[i + 2] = Math.min(1, c.b) * 255; d[i + 3] = 255;
  }
  const q = new DataTexture(d, w, h); q.mapping = EquirectangularReflectionMapping; q.magFilter = q.minFilter = LinearFilter; q.needsUpdate = true; return q;
}

/** Static world for one level: solids, props, lights, fog. */
export class Stage {
  scene = new Scene(); sun: DirectionalLight; private ticks: Tick[] = []; private env: DataTexture | undefined; private readonly skyKey: string; readonly moving: Moving;
  /** Fires that light the world this frame. Whoever draws a fire keeps its entry here; the nearest four become lamps. `power` in candela, about 70 for a brazier. */
  readonly fires: { p: { x: number; y: number; z: number }; colour: number; power: number; radius: number }[] = []; private lamps: PointLight[] = [];
  /** A place built from scans and baked light, in place of the boxes. */ readonly place: Place | null = null;
  private pendingProps: { g: Group; l: Level } | null = null;
  /** Move ownership to the next stage only when it will draw the same sky. */
  takeReflection(next: Mood) {
    if (this.skyKey !== reflectionKey(next)) return;
    const map = this.env;
    this.env = undefined;
    return map;
  }
  constructor(l: Level, opts?: { deferProps?: boolean; reflection?: DataTexture }) {
    this.moving = new Moving(l);
    const m = l.mood; this.scene.background = new Color(m.sky); this.scene.fog = new FogExp2(m.fog, m.fogDensity);
    this.skyKey = reflectionKey(m);
    this.scene.environment = this.env = opts?.reflection ?? surround(m); this.scene.environmentIntensity = 0.9;
    wetness.value = m.weather === 'storm' ? 0.7 : 0; settled.value = m.weather === 'snow' ? 0.8 : m.weather === 'ash' ? 0.3 : 0; settledColor.value.setHex(m.weather === 'snow' ? 0xc6d6e2 : 0x857a74);
    // Cool fill from above and a breath of accent from the pit; the key does the drawing.
    this.scene.add(new HemisphereLight(m.ambient, new Color(m.accent).multiplyScalar(0.35), 1.25));
    this.sun = new DirectionalLight(m.key, m.sun ?? 3.4); this.sun.castShadow = true; const s = this.sun.shadow, c = s.camera; c.layers.enable(SUN); c.layers.enable(UNSEEN); s.mapSize.set(3072, 3072); c.left = c.bottom = -36; c.right = c.top = 36; c.near = 1; c.far = 230; s.bias = -0.0004; s.normalBias = 0.035; s.radius = 1.6; softSun(this.sun, 72, c.far - c.near); throughGobo(this.sun, positionWorld); aimGobo(m.keyDir, l.id === 'wood' ? 0.35 : 0.6); this.scene.add(this.sun, this.sun.target);
    // Accent rim from behind the key, low, unshadowed: separates silhouettes from the dark.
    const rim = new DirectionalLight(m.accent, 0.55); rim.position.set(-m.keyDir.x, 0.12, -m.keyDir.z); this.scene.add(rim);
    const g = new Group(); const live = movingIds(l); const boxes = () => { const b = buildSolids({ ...l, solids: l.solids.filter(q => !live.has(q.id)) }); lighten(b, 'solids'); g.add(b); };
    // Every lamp there will ever be is made now: one more later would have the card build the whole level's shaders again.
    if (l.place === 'arena') { this.light(2); const at = this.place = new Place(this.scene, this.sun, this.lamps); void at.ready.then(() => { if (!at.stands) boxes(); }); } else { this.light(4); boxes(); } g.add(this.moving.root);
    const dirt = ground(l, live); if (dirt) { g.add(dirt); this.ticks.push(dirt.userData.tick); }
    this.scene.add(g);
    if (opts?.deferProps) this.pendingProps = { g, l };
    else l.props.forEach((p, i) => this.addProp(g, p, i));
  }
  private addProp(g: Group, p: Level['props'][number], i: number) {
    const f = PROPS[p.kind]; if (!f) { console.warn('unknown prop', p.kind); return; }
    const o: Object3D = f(rng(i * 7919 + 13)); o.position.set(p.p.x, p.p.y, p.p.z); o.rotation.y = p.yaw ?? 0; o.scale.setScalar(p.s ?? 1); g.add(o); lighten(o, p.kind);
    o.traverse(q => { if (q.userData.tick) this.ticks.push(q.userData.tick); if (q.userData.ready) { this.awaited++; void (q.userData.ready as Promise<unknown>).catch(e => console.error('set dressing could not be loaded', p.kind, e)).then(() => { this.awaited--; }); } });
  }
  /** Builds deferred props across frames so the homepage stays smooth while loading. */
  async buildProps(pause: () => Promise<void>) {
    const pending = this.pendingProps; if (!pending) return; this.pendingProps = null;
    let slice = performance.now();
    for (let i = 0; i < pending.l.props.length; i++) {
      this.addProp(pending.g, pending.l.props[i]!, i);
      if (performance.now() - slice > 12) { await pause(); slice = performance.now(); }
    }
  }
  update(p: { x: number; y: number; z: number }, l: Level, time: number, dt: number, sim: Sim, scene: OnScreen | null = null) {
    driftGobo(time); shineFrom(this.sun, l.mood.keyDir, p); for (const t of this.ticks) t(time, dt, sim, scene); this.place?.update(time, this.renderer);
  }
  private light(n: number) { for (let i = 0; i < n; i++) { const l = new PointLight(0xffffff, 0, 20, 2); this.lamps.push(l); this.scene.add(l); } }
  /** The lights go to the nearest fires. Called once those are known for this frame, or a cut would open on the last picture's. */
  kindle(p: { x: number; y: number; z: number }) {
    const F = this.fires;
    const d = (f: (typeof F)[number]) => Math.hypot(f.p.x - p.x, f.p.y - p.y, f.p.z - p.z) - f.radius, near = F.length > this.lamps.length ? [...F].sort((a, b) => d(a) - d(b)) : F;
    this.lamps.forEach((l, i) => { const f = near[i]; l.intensity = f ? f.power : 0; if (f) { l.position.set(f.p.x, f.p.y, f.p.z); l.color.set(f.colour); l.distance = f.radius; } });
  }
  /** True until everything stands. Nothing should move before then. */ get loading() { return this.awaited > 0 || !!this.place?.loading; }
  /** Props still fetching their files: any object in a prop may carry the promise as `userData.ready`. */ private awaited = 0;
  /** Needed only by places that photograph their own reflections. */ renderer: WebGPURenderer | undefined;
  dispose() { this.place?.dispose(); this.scene.traverse(o => { if ((o as Mesh).isMesh) (o as Mesh).geometry.dispose(); }); this.scene.environment = null; this.env?.dispose(); this.env = undefined; this.sun.dispose(); }
}
