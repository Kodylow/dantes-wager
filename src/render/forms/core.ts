import { BufferAttribute, BufferGeometry, Color, Euler, Group, InstancedMesh, Material, Matrix4, Mesh, Object3D, Quaternion, Sphere, Vector3 } from 'three/webgpu';
import { mat } from './mats.ts';

export type Rand = () => number;
/** [x, y, z] in metres. */
export type P3 = [number, number, number];
export const range = (r: Rand, a: number, b: number) => a + (b - a) * r();
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x;
export const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// --- noise ---------------------------------------------------------------
const PERM = new Uint8Array(512);
{ let a = 0x1f3a5; const p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { a = Math.imul(a ^ (a >>> 13), 0x5bd1e995) + i >>> 0; const j = a % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; }
const grad = (h: number, x: number, y: number, z: number) => { h &= 15; const u = h < 8 ? x : y, w = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -w : w); };
/** Perlin noise, about -1..1. */
export function noise(x: number, y: number, z: number) {
  const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z), X = fx & 255, Y = fy & 255, Z = fz & 255; x -= fx; y -= fy; z -= fz;
  const f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), u = f(x), v = f(y), w = f(z), P = PERM;
  const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
  return mix(mix(mix(grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z), u), mix(grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z), u), v),
    mix(mix(grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1), u), mix(grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1), u), v), w);
}
export function fbm(x: number, y: number, z: number, oct = 4) { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { s += a * noise(x, y, z); x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; z = z * 2.03 + 3.1; a *= 0.5; } return s; }
/** Sharp crests, 0..1. The Doré noise: use it for anything broken. */
export function ridged(x: number, y: number, z: number, oct = 4) { let s = 0, a = 0.5, w = 1; for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(noise(x, y, z)) * 1.6; n = n < 0 ? 0 : n * n; s += a * n * w; w = clamp01(n * 1.6); x = x * 2.1 + 7.7; y = y * 2.1 + 1.9; z = z * 2.1 + 4.3; a *= 0.5; } return s; }

// --- meshes --------------------------------------------------------------
/** Shared-vertex triangles before finishing. */
export interface Soup { pos: number[]; idx: number[] }

/**
 * Turns shared-vertex triangles into the library's one geometry layout, so any two results merge:
 * non-indexed `position`, `normal`, and `form` = (cavity shade, sway metres, tone 0..1).
 * Normals split where faces meet at more than `crease` radians. Cavities go dark and edges catch light, which is what reads as carved.
 */
export function finish(s: Soup, crease = 0.6, tone = 0.5, cavity = 1): BufferGeometry {
  const { pos, idx } = s, nv = pos.length / 3; let nf = 0; const tri = new Uint32Array(idx.length), fn = new Float32Array(idx.length);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (!(x * x + y * y + z * z > 1e-18)) continue;
    tri[nf * 3] = idx[i]; tri[nf * 3 + 1] = idx[i + 1]; tri[nf * 3 + 2] = idx[i + 2]; fn[nf * 3] = x; fn[nf * 3 + 1] = y; fn[nf * 3 + 2] = z; nf++;
  }
  const start = new Uint32Array(nv + 1); for (let i = 0; i < nf * 3; i++) start[tri[i] + 1]++; for (let i = 0; i < nv; i++) start[i + 1] += start[i];
  const fill = start.slice(), adj = new Uint32Array(nf * 3); for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) adj[fill[tri[f * 3 + k]]++] = f;
  let cav = new Float32Array(nv);
  for (let i = 0; i < nv; i++) {
    let nx = 0, ny = 0, nz = 0, ax = 0, ay = 0, az = 0, len = 0, n = 0; const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
    for (let j = start[i]; j < start[i + 1]; j++) { const f = adj[j] * 3; nx += fn[f]; ny += fn[f + 1]; nz += fn[f + 2]; for (let k = 0; k < 3; k++) { const q = tri[f + k]; if (q === i) continue; const dx = pos[q * 3] - px, dy = pos[q * 3 + 1] - py, dz = pos[q * 3 + 2] - pz; ax += dx; ay += dy; az += dz; len += Math.hypot(dx, dy, dz); n++; } }
    if (n) cav[i] = (ax * nx + ay * ny + az * nz) / ((Math.hypot(nx, ny, nz) || 1) * (len || 1));
  }
  for (let pass = 0; pass < 2; pass++) { const o = new Float32Array(nv); for (let i = 0; i < nv; i++) { let t = 0, n = 0; for (let j = start[i]; j < start[i + 1]; j++) for (let k = 0; k < 3; k++) { t += cav[tri[adj[j] * 3 + k]]; n++; } o[i] = n ? cav[i] * 0.5 + t / n * 0.5 : 0; } cav = o; }
  const P = new Float32Array(nf * 9), N = new Float32Array(nf * 9), F = new Float32Array(nf * 9), cos = Math.cos(crease);
  for (let f = 0; f < nf; f++) {
    const ax = fn[f * 3], ay = fn[f * 3 + 1], az = fn[f * 3 + 2], al = Math.hypot(ax, ay, az);
    for (let k = 0; k < 3; k++) {
      const v = tri[f * 3 + k], o = f * 9 + k * 3; let x = 0, y = 0, z = 0;
      for (let j = start[v]; j < start[v + 1]; j++) { const g = adj[j] * 3, bx = fn[g], by = fn[g + 1], bz = fn[g + 2]; if (ax * bx + ay * by + az * bz >= cos * al * Math.hypot(bx, by, bz) - 1e-12) { x += bx; y += by; z += bz; } }
      const l = Math.hypot(x, y, z) || 1, c = cav[v] * cavity; P[o] = pos[v * 3]; P[o + 1] = pos[v * 3 + 1]; P[o + 2] = pos[v * 3 + 2]; N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l;
      F[o] = c > 0 ? Math.max(0.16, 1 - c * 4.5) : Math.min(1.45, 1 - c * 1.6); F[o + 2] = tone;
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('form', new BufferAttribute(F, 3)); return g;
}
/** Welds coincident points of any three geometry and finishes it. The way to bring your own BoxGeometry into a merge. */
export function convert(g: BufferGeometry, crease = 0.6, tone = 0.5): BufferGeometry { return finish(weld(g), crease, tone); }
export function weld(g: BufferGeometry): Soup {
  const p = g.getAttribute('position'), ix = g.index, seen = new Map<string, number>(), pos: number[] = [], idx: number[] = [], n = ix ? ix.count : p.count;
  for (let i = 0; i < n; i++) { const j = ix ? ix.getX(i) : i, x = p.getX(j), y = p.getY(j), z = p.getZ(j), k = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`; let v = seen.get(k); if (v === undefined) { v = pos.length / 3; pos.push(x, y, z); seen.set(k, v); } idx.push(v); }
  return { pos, idx };
}
/** Grid surface: f(u, v) with u, v in 0..1. `loop` joins u=1 to u=0; caps close the ends of a loop at v=0 and v=1. Loops always face outward; an open sheet with u along +X and v along +Y faces -Z. */
export function sheet(nu: number, nv: number, f: (u: number, v: number) => P3, o: { loop?: boolean; cap0?: boolean; cap1?: boolean } = {}): Soup {
  const pos: number[] = [], idx: number[] = [], w = o.loop ? nu : nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) pos.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = j * w + (i + 1) % w, c = a + w, d = b + w; if ((i + j) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
  const cap = (j: number, up: boolean) => { let x = 0, y = 0, z = 0; for (let i = 0; i < w; i++) { const k = (j * w + i) * 3; x += pos[k]; y += pos[k + 1]; z += pos[k + 2]; } const c = pos.length / 3; pos.push(x / w, y / w, z / w); for (let i = 0; i < nu; i++) { const a = j * w + i, b = j * w + (i + 1) % w; if (up) idx.push(a, c, b); else idx.push(a, b, c); } };
  if (o.cap0) cap(0, false); if (o.cap1) cap(nv, true); if (o.loop) outward(pos, idx); return { pos, idx };
}
/** Flips a closed skin whose signed volume is negative. */
function outward(pos: number[], idx: number[]) {
  const n = pos.length / 3; let cx = 0, cy = 0, cz = 0, v = 0; for (let i = 0; i < pos.length; i += 3) { cx += pos[i] / n; cy += pos[i + 1] / n; cz += pos[i + 2] / n; }
  for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ax = pos[a] - cx, ay = pos[a + 1] - cy, az = pos[a + 2] - cz, bx = pos[b] - cx, by = pos[b + 1] - cy, bz = pos[b + 2] - cz, dx = pos[c] - cx, dy = pos[c + 1] - cy, dz = pos[c + 2] - cz; v += ax * (by * dz - bz * dy) + ay * (bz * dx - bx * dz) + az * (bx * dy - by * dx); }
  if (v < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
}
/** Smooth path of `n` + 1 points through `pts` (Catmull-Rom), for tubes that should curve rather than kink. */
export function curve(pts: P3[], n = pts.length * 4): P3[] { const m = pts.length - 1, at = (i: number) => pts[Math.max(0, Math.min(m, i))]; return Array.from({ length: n + 1 }, (_, k): P3 => { const q = k / n * m, i = Math.min(m - 1, Math.floor(q)), t = q - i, a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2), f = (j: number) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t * t * t); return [f(0), f(1), f(2)]; }); }
/** Swept tube along points. `r` is radius by t 0..1; `shape` scales it by angle (radians) and t. */
export function tube(pts: P3[], r: number | ((t: number) => number), sides = 8, o: { shape?: (a: number, t: number) => number; crease?: number; tone?: number; caps?: boolean; flat?: number } = {}): BufferGeometry {
  const n = pts.length - 1, V = pts.map(p => new Vector3(...p)), T = V.map((_, i) => V[Math.min(n, i + 1)].clone().sub(V[Math.max(0, i - 1)]).normalize()), N: Vector3[] = [];
  let u = new Vector3(0, 0, 1); if (Math.abs(T[0].dot(u)) > 0.9) u.set(1, 0, 0);
  for (let i = 0; i <= n; i++) { u = u.clone().addScaledVector(T[i], -u.dot(T[i])).normalize(); N.push(u); }
  const B = T.map((t, i) => t.clone().cross(N[i])), rad = typeof r === 'number' ? () => r : r;
  return finish(sheet(sides, n, (a, v) => { const i = Math.round(v * n), an = a * Math.PI * 2, q = rad(v) * (o.shape ? o.shape(an, v) : 1), c = Math.cos(an) * q, s = Math.sin(an) * q * (o.flat ?? 1), p = V[i]; return [p.x + N[i].x * c + B[i].x * s, p.y + N[i].y * c + B[i].y * s, p.z + N[i].z * c + B[i].z * s]; }, { loop: true, cap0: o.caps !== false, cap1: o.caps !== false }), o.crease ?? 0.9, o.tone);
}
/** Turned shape: profile of [radius, height] from bottom to top. */
export function lathe(profile: [number, number][], sides = 24, o: { shape?: (a: number, y: number) => number; crease?: number; tone?: number } = {}): BufferGeometry {
  const n = profile.length - 1; return finish(sheet(sides, n, (u, v) => { const [r, y] = profile[Math.round(v * n)], a = -u * Math.PI * 2, q = r * (o.shape ? o.shape(a, y) : 1); return [Math.cos(a) * q, y, Math.sin(a) * q]; }, { loop: true, cap0: true, cap1: true }), o.crease ?? 0.7, o.tone);
}
/** Dressed stone or timber, centred: worn edges, chipped corners, uneven faces. `wear` 0..1. */
export function block(rand: Rand, w: number, h: number, d: number, wear = 0.4, seg = 3): BufferGeometry {
  const s = Math.min(w, h, d), ox = rand() * 90, oy = rand() * 90, pos: number[] = [], idx: number[] = [], ids = new Map<string, number>(), div = [w, h, d].map(x => Math.max(1, Math.min(seg * 3, Math.round(x / s * seg)))), bev = s * 0.07 * (0.4 + wear);
  const coord = (i: number, n: number, half: number) => i === 0 ? -half : i === n + 2 ? half : i === 1 ? -half + bev : i === n + 1 ? half - bev : -half + bev + (i - 1) / n * (half * 2 - bev * 2);
  const H = [w / 2, h / 2, d / 2], at = (c: number[]) => {
    const k = c.join(); let v = ids.get(k); if (v !== undefined) return v; v = pos.length / 3; ids.set(k, v);
    const p = c.map((i, a) => coord(i, div[a], H[a])), edge = c.map((i, a) => i === 0 || i === div[a] + 2), e = +edge[0] + +edge[1] + +edge[2], n = fbm(p[0] / s * 1.3 + ox, p[1] / s * 1.3 + oy, p[2] / s * 1.3, 3), chip = Math.max(0, ridged(p[0] / s * 0.9 + oy, p[1] / s * 0.9, p[2] / s * 0.9 + ox, 2) - 0.45) * wear * s * 0.7;
    for (let a = 0; a < 3; a++) if (edge[a]) p[a] -= Math.sign(p[a]) * ((e > 1 ? bev * 0.75 + chip * (e - 1) : 0) + Math.abs(n) * wear * s * 0.12); pos.push(...p); return v;
  };
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const side of [0, div[a] + 2]) for (let i = 0; i < div[b] + 2; i++) for (let j = 0; j < div[c] + 2; j++) { const q = (x: number, y: number) => { const t = [0, 0, 0]; t[a] = side; t[b] = x; t[c] = y; return at(t); }, A = q(i, j), B = q(i + 1, j), C = q(i + 1, j + 1), D = q(i, j + 1); if (side) idx.push(A, B, C, A, C, D); else idx.push(A, C, B, A, D, C); } }
  return finish({ pos, idx }, 0.5, rand());
}
/** Plain sharp box, centred: 12 triangles, for far or tiny things. */
export function slab(w: number, h: number, d: number, tone = 0.5): BufferGeometry { const x = w / 2, y = h / 2, z = d / 2; return finish({ pos: [-x, -y, -z, x, -y, -z, x, y, -z, -x, y, -z, -x, -y, z, x, -y, z, x, y, z, -x, y, z], idx: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5] }, 0.5, tone, 0); }

// --- signed distance modelling ------------------------------------------
export type Sdf = (x: number, y: number, z: number) => number;
/** Smooth union: `k` is the blend width in metres. */
export const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
/** Tapered capsule. */
export function cap(a: P3, b: P3, ra: number, rb = ra): Sdf { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz || 1e-9; return (x, y, z) => { x -= a[0]; y -= a[1]; z -= a[2]; const h = clamp01((x * bx + y * by + z * bz) / bb); return Math.hypot(x - bx * h, y - by * h, z - bz * h) - ra - (rb - ra) * h; }; }
export function ball(c: P3, r: P3): Sdf { const m = Math.min(...r); return (x, y, z) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.sqrt(a * a + b * b + d * d); return k < 1 ? (k - 1) * m : (k - 1) * k / (Math.hypot(a / r[0], b / r[1], d / r[2]) || 1); }; }
/** Meshes the zero surface of `f` inside a box by surface nets. `slack` above 1 guards fields that change faster than distance. */
export function carve(f: Sdf, lo: P3, hi: P3, cell: number, o: { crease?: number; slack?: number; tone?: number } = {}): BufferGeometry {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1, D = new Float32Array(nx * ny * nz), B = 6, reach = B * cell * 0.87 * (o.slack ?? 1.6) + cell, at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const m = f(lo[0] + (i0 + B / 2) * cell, lo[1] + (j0 + B / 2) * cell, lo[2] + (k0 + B / 2) * cell), far = Math.abs(m) > reach;
    for (let k = k0; k < Math.min(nz, k0 + B); k++) for (let j = j0; j < Math.min(ny, j0 + B); j++) for (let i = i0; i < Math.min(nx, i0 + B); i++) D[at(i, j, k)] = far ? m : f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  }
  const id = new Int32Array(D.length).fill(-1), pos: number[] = [], idx: number[] = [], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], c = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0; for (let q = 0; q < 8; q++) { c[q] = D[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (c[q] < 0) mask |= 1 << q; } if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if ((mask >> a & 1) !== (mask >> b & 1)) { const t = c[a] / (c[a] - c[b]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); n++; }
    id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / n) * cell, lo[1] + (j + y / n) * cell, lo[2] + (k + z / n) * cell);
  }
  const quad = (a: number, b: number, d: number, e: number, flip: boolean) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (flip) idx.push(a, d, b, a, e, d); else idx.push(a, b, d, a, d, e); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = D[at(i, j, k)] < 0;
    if (s !== D[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== D[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== D[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  return finish({ pos, idx }, o.crease ?? 1, o.tone);
}

// --- composing -----------------------------------------------------------
const _m = new Matrix4(), _q = new Quaternion(), _e = new Euler();
export function matrix(x = 0, y = 0, z = 0, yaw = 0, pitch = 0, roll = 0, s: number | P3 = 1): Matrix4 { return new Matrix4().compose(new Vector3(x, y, z), _q.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ')), typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s)); }
/** Moves a geometry in place and returns it: scale, then roll (z), pitch (x), yaw (y), then position. */
export function place(g: BufferGeometry, x = 0, y = 0, z = 0, yaw = 0, pitch = 0, roll = 0, s: number | P3 = 1): BufferGeometry {
  const m = matrix(x, y, z, yaw, pitch, roll, s); g.applyMatrix4(m);
  if (m.determinant() < 0) for (const n of Object.keys(g.attributes)) { const a = g.getAttribute(n) as BufferAttribute, r = a.array as Float32Array, k = a.itemSize; for (let i = 0; i < a.count; i += 3) for (let c = 0; c < k; c++) { const t = r[(i + 1) * k + c]; r[(i + 1) * k + c] = r[(i + 2) * k + c]; r[(i + 2) * k + c] = t; } }
  return g;
}
/** Moves every vertex. Normals are not rebuilt, so keep it gentle. */
export function bend(g: BufferGeometry, f: (x: number, y: number, z: number) => P3): BufferGeometry { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i), p.getY(i), p.getZ(i))); return g; }
/** Multiplies the baked shade by f(position): use it to sink a hollow into black. */
export function shade(g: BufferGeometry, f: (x: number, y: number, z: number) => number): BufferGeometry { const p = g.getAttribute('position'), a = g.getAttribute('form'); for (let i = 0; i < p.count; i++) a.setX(i, a.getX(i) * f(p.getX(i), p.getY(i), p.getZ(i))); return g; }
/** Wind sway in metres at each vertex. Works on cloth, rope, wood and iron materials. */
export function sway(g: BufferGeometry, f: (x: number, y: number, z: number) => number): BufferGeometry { const p = g.getAttribute('position'), a = g.getAttribute('form'); for (let i = 0; i < p.count; i++) a.setY(i, f(p.getX(i), p.getY(i), p.getZ(i))); return g; }
/** Per-piece brightness, 0 dark to 1 pale. */
export function tone(g: BufferGeometry, t: number): BufferGeometry { const a = g.getAttribute('form'); for (let i = 0; i < a.count; i++) a.setZ(i, t); return g; }
/** Joins library geometries. Bring in any other geometry through convert(). */
export function merge(gs: BufferGeometry[]): BufferGeometry { 
  if (gs.length === 1) return gs[0]; const n = gs.reduce((s, g) => s + g.getAttribute('position').count, 0), out = new BufferGeometry();
  for (const k of ['position', 'normal', 'form']) { const a = new Float32Array(n * 3); let o = 0; for (const g of gs) { const q = g.getAttribute(k); if (!q || g.index) throw new Error(`merge: not library geometry (${k}); pass it through convert() first`); a.set(q.array as Float32Array, o); o += q.count * 3; } out.setAttribute(k, new BufferAttribute(a, 3)); } return out;
}

/** Collects geometry by material; `done()` gives a Group with one mesh, so one draw call, per material. */
export class Build {
  private parts = new Map<Material, BufferGeometry[]>(); private extra: Object3D[] = [];
  /** `m` is a material or a name for mat(). */
  add(m: Material | string, ...g: BufferGeometry[]): this { const k = typeof m === 'string' ? mat(m) : m, l = this.parts.get(k); if (l) l.push(...g); else this.parts.set(k, [...g]); return this; }
  /** Child object kept as its own node, e.g. an animated part. */
  child(...o: Object3D[]): this { this.extra.push(...o); return this; }
  done(): Group { const g = new Group(); for (const [m, l] of this.parts) g.add(meshOf(merge(l), m)); if (this.extra.length) g.add(...this.extra); return g; }
}
export function meshOf(g: BufferGeometry, m: Material | string): Mesh {
  const k = typeof m === 'string' ? mat(m) : m, o = new Mesh(g, k); o.castShadow = o.receiveShadow = !k.transparent; const pad = k.userData.pad as number | undefined;
  if (pad) { g.computeBoundingSphere(); g.boundingSphere!.radius += pad; } return o;
}
const live = (o: Object3D) => !!(o.userData.tick || o.userData.live || (o as { isLight?: boolean }).isLight || (o as InstancedMesh).isInstancedMesh || (o as Mesh).isMesh && !(o as Mesh).geometry.getAttribute('form') || (o as Mesh).geometry?.userData.crowd);
/** Merges every still mesh under `root` by material, whatever forms it was built from. Animated parts (tick, live), lights and crowds are moved across whole, so discard `root` afterwards. */
export function bake(root: Object3D): Group {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), b = new Build(), out: [Object3D, Matrix4][] = [];
  const walk = (o: Object3D) => { if (o !== root && live(o)) { out.push([o, _m.multiplyMatrices(inv, o.matrixWorld).clone()]); return; } if ((o as Mesh).isMesh) { const g = (o as Mesh).geometry.clone(); g.applyMatrix4(_m.multiplyMatrices(inv, o.matrixWorld)); b.add((o as Mesh).material as Material, g); } for (const c of o.children) walk(c); };
  walk(root); for (const [o, m] of out) { m.decompose(o.position, o.quaternion, o.scale); b.child(o); }
  const g = b.done(); if (root.userData.tick) g.userData.tick = root.userData.tick; return g;
}
/** Repeats a still form with one draw call per material. Use for anything seen more than about four times. */
export function repeat(src: Object3D, at: Matrix4[], tint?: (i: number) => number): Group {
  const g = new Group(); src.updateMatrixWorld(true);
  src.traverse(o => { const q = o as Mesh; if (!q.isMesh) return; const m = new InstancedMesh(q.geometry, q.material as Material, at.length), c = new Color(); at.forEach((a, i) => { m.setMatrixAt(i, _m.multiplyMatrices(a, q.matrixWorld)); if (tint) m.setColorAt(i, c.setScalar(tint(i))); }); m.castShadow = q.castShadow; m.receiveShadow = q.receiveShadow; m.computeBoundingSphere(); g.add(m); });
  return g;
}
const pool = new Map<string, BufferGeometry>();
/** Reuses `n` seeded variants of an expensive geometry across a level. Returns a shared geometry: clone() before moving it. */
export function variant(key: string, n: number, rand: Rand, make: (r: Rand) => BufferGeometry): BufferGeometry {
  const i = Math.floor(rand() * n), k = `${key}#${i}`; let g = pool.get(k); if (!g) { let a = i * 7919 + 17; for (const c of key) a = Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0; pool.set(k, g = make(() => { a = a + 0x6d2b79f5 >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; })); } return g;
}
/** Animates an object. Stage calls it each frame. */
export function tick<T extends Object3D>(o: T, f: (time: number, dt: number) => void): T { o.userData.tick = f; return o; }
export const sphere = (x: number, y: number, z: number, r: number) => new Sphere(new Vector3(x, y, z), r);
