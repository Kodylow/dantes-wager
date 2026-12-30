import { Box3, BufferAttribute, BufferGeometry, type Camera, Color, LOD, type Mesh, type PerspectiveCamera, Vector3 } from 'three/webgpu';
import type { Solid } from '../../../sim/types.ts';
import { rng } from '../../../sim/math.ts';
import { fbm, noise } from './sculpt.ts';

/*
 * Stone as it is built and as it is worn. `ashlar` lays a box in real blocks; `crag` wears a box down into rock. Collision stays the box: nothing drawn
 * stands more than a hand outside it, and near feet and hands it only ever erodes inward.
 * In `uv`: x tells one block from the next, so that no two share a face of the scan; y is how open the place is, 0 deep in a joint and 1 in the clear.
 */
type V = [number, number, number];
export class Mould {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; idx: number[] = [];
  put(p: Vector3, n: Vector3, id: number, open: number, c: V) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(id, open); this.col.push(...c); return this.pos.length / 3 - 1; }
  geometry(smooth = false): BufferGeometry {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3)); g.setIndex(this.idx);
    if (smooth) g.computeVertexNormals(); return g;
  }
}
/** A flat face of a box to lay stone against: its middle, its two directions, and out. */
export interface Face { o: Vector3; u: Vector3; v: Vector3; n: Vector3 }
const P = new Vector3(), Q = new Vector3();
/** One dressed block. Its arrises are worn round, and here and there a corner is gone. `at` bends a face (a drum of a column). */
export function block(m: Mould, f: Face, u0: number, u1: number, v0: number, v1: number, o: { back: number; deep: number; worn: number; id: number; tint: V; r: () => number; bend?: number; /** Seen from far off: its face alone. */ far?: boolean }) {
  const { r } = o, g = 0.012, w = Math.min(o.worn, (u1 - u0) * 0.3, (v1 - v0) * 0.3), sgn: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const lay = (u: number, v: number, d: number, nu: number, nv: number, nn: number, open: number) => {
    if (o.bend) { const a = u / o.bend, R = o.bend + d, c = Math.cos(a), s = Math.sin(a); P.copy(f.o).addScaledVector(f.v, v).addScaledVector(f.u, s * R).addScaledVector(f.n, c * R); Q.set(0, 0, 0).addScaledVector(f.v, nv).addScaledVector(f.u, nu * c + nn * s).addScaledVector(f.n, nn * c - nu * s); }
    else { P.copy(f.o).addScaledVector(f.u, u).addScaledVector(f.v, v).addScaledVector(f.n, d); Q.set(0, 0, 0).addScaledVector(f.u, nu).addScaledVector(f.v, nv).addScaledVector(f.n, nn); }
    return m.put(P, Q.normalize(), o.id, open, o.tint);
  };
  const chip = sgn.map(() => r() < 0.2 ? w + r() * r() * Math.min(0.36, (v1 - v0) * 0.4) : 0), at = (k: number, inset: number): [number, number] => [sgn[k][0] < 0 ? u0 + inset : u1 - inset, sgn[k][1] < 0 ? v0 + inset : v1 - inset];
  if (o.far) { const q = sgn.map((_, k) => { const [u, v] = at(k, 0.02); return lay(u, v, -o.back, 0, 0, 1, 0.92); }); for (let i = 0; i < 12; i++) r(); m.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); return; }
  const face: number[] = [], rim: number[] = [], back: number[][] = [];
  for (let k = 0; k < 4; k++) { const [u, v] = at(k, g + w * (0.7 + r() * 0.8) + chip[k] * 0.75); face.push(lay(u, v, -o.back - chip[k] * 0.12, sgn[k][0] * 0.16, sgn[k][1] * 0.16, 1, 1)); }
  for (let k = 0; k < 4; k++) { const [u, v] = at(k, g + chip[k] * 0.32); rim.push(lay(u, v, -o.back - w * (0.75 + r() * 0.5) - chip[k] * 0.55, sgn[k][0], sgn[k][1], 0.9, 0.55)); }
  m.idx.push(face[0], face[1], face[2], face[0], face[2], face[3]);
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4; m.idx.push(rim[k], rim[j], face[j], rim[k], face[j], face[k]);
    const nu = k === 1 ? 1 : k === 3 ? -1 : 0, nv = k === 0 ? -1 : k === 2 ? 1 : 0, q: number[] = []; for (const [i, d] of [[k, 0], [j, 0], [j, 1], [k, 1]] as const) { const [u, v] = at(i, g + chip[i] * 0.32 * (1 - d)); q.push(lay(u, v, d ? -o.deep : -o.back - w * 1.0 - chip[i] * 0.55, nu, nv, 0, d ? 0.1 : 0.45)); } back.push(q);
    m.idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
  }
}
const C = new Color();
/** Cuts a length into stones of uneven width. */
const cuts = (l: number, want: number, r: () => number) => { const n = Math.max(1, Math.round(l / want)), w = Array.from({ length: n }, () => 0.7 + r() * 0.6), sum = w.reduce((a, b) => a + b, 0), out = [0]; w.forEach(q => out.push(out[out.length - 1] + q / sum * l)); out[n] = l; return out; };
export interface Dressed { tint: number; /** Height of a course, metres. */ course?: number; worn?: number; /** How far blocks stand back from the true face. */ shy?: number; /** Has an underside that can be seen. */ under?: boolean; far?: boolean }
export function ashlar(s: Solid, d: Dressed): BufferGeometry {
  const m = new Mould(), r = rng(Math.abs(Math.round(s.c.x * 131 + s.c.y * 57 + s.c.z * 311 + s.h.x * 977)) + 7), { x: hx, y: hy, z: hz } = s.h, cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), X = new Vector3(cos, 0, -sin), Z = new Vector3(sin, 0, cos), Y = new Vector3(0, 1, 0), O = new Vector3(s.c.x, s.c.y, s.c.z);
  const small = Math.min(hx, hz) < 0.6, course = d.course ?? 0.86, worn = Math.min(d.worn ?? 0.055, hy * 0.2, hx * 0.2, hz * 0.2), shy = Math.min(d.shy ?? 0.09, Math.min(hx, hz) * 0.1), cap = Math.min(0.26, hy * 0.7), T = Math.min(0.42, hx * 0.8, hz * 0.8), base = C.setHex(d.tint).toArray() as V;
  const tone = (y: number): V => { const k = (0.74 + r() * 0.42) * (r() < 0.06 ? 0.68 : 1) * (0.93 + 0.14 * noise(s.c.x + y * 0.4, y * 0.3, s.c.z)), w = (r() - 0.5) * 0.05; return [base[0] * k * (1 + w), base[1] * k, base[2] * k * (1 - w)]; };
  // The walls, in courses that agree at every corner; the long stone turns the corner by turns.
  const H = 2 * hy - cap, rows = cuts(H, course, r);
  const sides: [Face, number, number][] = [[{ o: O.clone().addScaledVector(Z, hz), u: X, v: Y, n: Z }, hx, 0], [{ o: O.clone().addScaledVector(Z, -hz), u: X.clone().negate(), v: Y, n: Z.clone().negate() }, hx, 0], [{ o: O.clone().addScaledVector(X, hx), u: Z.clone().negate(), v: Y, n: X }, hz, 1], [{ o: O.clone().addScaledVector(X, -hx), u: Z, v: Y, n: X.clone().negate() }, hz, 1]];
  for (const [f, half, turn] of sides) for (let i = 0; i < rows.length - 1; i++) {
    const own = (i + turn) % 2 === 0, e = own ? half : half - T, us = cuts(2 * e, course * 1.75, r), y0 = -hy + rows[i], y1 = -hy + rows[i + 1];
    for (let j = 0; j < us.length - 1; j++) { const end = j === 0 || j === us.length - 2, gone = !end && !small && r() < 0.035; block(m, f, -e + us[j], -e + us[j + 1], y0, y1, { back: gone ? 0.24 + r() * 0.1 : r() * r() * shy, deep: end ? T : 0.36, worn: worn * (0.7 + r() * 0.9), id: r() * 60, tint: tone(s.c.y + y0), r, far: d.far }); }
  }
  // Flagstones over the top. They may sink a little, never rise.
  const flags = (n: 1 | -1) => { const f: Face = { o: O.clone().addScaledVector(Y, hy * n), u: n > 0 ? X : X.clone().negate(), v: Z.clone().negate(), n: Y.clone().multiplyScalar(n) }, along = hx >= hz, a = along ? hx : hz, b = along ? hz : hx, bands = cuts(2 * b, course * 1.35, r);
    for (let i = 0; i < bands.length - 1; i++) { const us = cuts(2 * a, course * 1.7, r); for (let j = 0; j < us.length - 1; j++) { const p0 = -a + us[j], p1 = -a + us[j + 1], q0 = -b + bands[i], q1 = -b + bands[i + 1]; const o = { back: r() * r() * 0.035, deep: cap + 0.02, worn: worn * (0.3 + r() * 0.5), id: r() * 60, tint: tone(s.c.y + hy), r, far: d.far }; if (along) block(m, f, p0, p1, q0, q1, o); else block(m, f, q0, q1, p0, p1, o); } } };
  flags(1); if (d.under) flags(-1);
  // The dark heart, seen only through the joints.
  const k = d.far ? 0.05 : 0.17, bx = Math.max(0.02, hx - k), bz = Math.max(0.02, hz - k), by = Math.max(0.02, hy - Math.min(k, hy * 0.4)), dark: V = [base[0] * 0.5, base[1] * 0.5, base[2] * 0.5];
  for (const [n, u, v, a, b, c] of [[X, Z.clone().negate(), Y, bx, bz, by], [X.clone().negate(), Z, Y, bx, bz, by], [Z, X, Y, bz, bx, by], [Z.clone().negate(), X.clone().negate(), Y, bz, bx, by], [Y, X, Z.clone().negate(), by, bx, bz], [Y.clone().negate(), X, Z, by, bx, bz]] as const) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => m.put(P.copy(O).addScaledVector(n, a).addScaledVector(u, i * b).addScaledVector(v, j * c), n, 3, 0.05, dark)); m.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  return m.geometry();
}
/** Holds: headers left standing proud of the wall in uneven courses. This is how the level says "climb here". */
export function headers(s: Solid, tint: number, seed: number): BufferGeometry {
  const m = new Mould(), r = rng(seed), cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), top = s.h.y, bot = Math.max(-s.h.y, top - 17), Y = new Vector3(0, 1, 0), base = C.setHex(tint).toArray() as V;
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const half = nx ? s.h.z : s.h.x, dep = nx ? s.h.x : s.h.z, n = new Vector3(nx * cos + nz * sin, 0, -nx * sin + nz * cos), f: Face = { o: new Vector3(s.c.x, s.c.y, s.c.z).addScaledVector(n, dep + 0.17), u: new Vector3().crossVectors(Y, n), v: Y, n };
    for (let y = bot + 0.55; y < top - 0.35; y += 0.66) for (let a = -half + 0.3 + r() * 0.5; a < half - 0.35; a += 0.95 + r() * 0.8) { const w = 0.16 + r() * r() * 0.5, h = 0.06 + r() * 0.07, k = 0.9 + r() * 0.3, up = y + r() * 0.45, less = r() < 0.4; if (less) continue; block(m, f, a - w, a + w, up - h, up + h, { back: r() * 0.11, deep: 0.3, worn: 0.06, id: r() * 60, tint: [base[0] * k, base[1] * k, base[2] * k], r }); }
  }
  return m.geometry();
}
/** A column of drums cut into blocks, broken by wind. Only the half toward `yaw` is built. */
export function column(x: number, z: number, y0: number, y1: number, rad: number, yaw: number, tint: number, seed: number): BufferGeometry {
  const m = new Mould(), r = rng(seed), n = new Vector3(Math.sin(yaw), 0, Math.cos(yaw)), Y = new Vector3(0, 1, 0), base = C.setHex(tint).toArray() as V, rows = cuts(y1 - y0, 2.3, r);
  for (let i = 0; i < rows.length - 1; i++) {
    const t = i / (rows.length - 1), foot = Math.max(0, 1 - t * 9), R = rad * (1.06 - 0.12 * t) * (1 + foot * 0.28), half = R * 1.75, f: Face = { o: new Vector3(x, y0, z), u: new Vector3().crossVectors(Y, n), v: Y, n }, us = cuts(half * 2, 3, r);
    for (let j = 0; j < us.length - 1; j++) { const gone = noise(x + j * 1.3, i * 0.45, z) > 0.42, k = 0.75 + r() * 0.45; block(m, f, -half + us[j], -half + us[j + 1], rows[i], rows[i + 1], { back: gone ? 0.7 + r() * 0.8 : r() * r() * 0.3, deep: 1.9, worn: 0.13 + r() * 0.12, id: r() * 60, tint: [base[0] * k, base[1] * k, base[2] * k], r, bend: R }); }
    // Its heart, behind whatever has fallen away.
    const c: V = [base[0] * 0.55, base[1] * 0.55, base[2] * 0.55], seg = 10; for (let j = 0; j < seg; j++) { const q = [[j, 0], [j + 1, 0], [j + 1, 1], [j, 1]].map(([a, b]) => { const w = (a / seg * 2 - 1) * 1.75, s = Math.sin(w), e = Math.cos(w), R1 = R - 1.1; P.copy(f.o).addScaledVector(Y, rows[i + b]).addScaledVector(f.u, s * R1).addScaledVector(n, e * R1); return m.put(P, Q.set(0, 0, 0).addScaledVector(f.u, s).addScaledVector(n, e), 5, 0.3, c); }); m.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  }
  return m.geometry();
}

export interface Worn { /** Metres between points. */ cell: number; /** How deep the weather has bitten. */ rough: number; /** Narrowing under the ledge; below nought it widens. */ taper: number; /** How far it runs on below its box. */ down: number; tint: number; /** How round its plan becomes, 0 square to 1. */ round?: number; /** What stands out from the mean in place of `weather`: ice breaks, it does not wear. */ cut?: (x: number, y: number, z: number, fine: boolean) => number }
const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How storm-cut rock stands out from its mean, about -1 to 1: slow bulges, beds of hard and soft stone that shelve, upright cracks. */
export function weather(x: number, y: number, z: number, fine: boolean) {
  const low = fbm(x * 0.13, y * 0.09, z * 0.13, 2), mid = noise(x * 0.42 + 7, y * 0.3, z * 0.42), bed = y * 0.42 + low * 2.6 + x * 0.05 + z * 0.03, t = bed - Math.floor(bed), hard = noise(Math.floor(bed) * 3.1, 1.7, 0) * 0.5 + 0.5, shelf = sm(0, 0.22, t) * (1 - 0.75 * sm(0.3, 1, t)) * hard;
  const crack = Math.max(0, 1 - Math.abs(noise(x * 0.36 + low, y * 0.07 + 5, z * 0.36)) * 9); let h = low * 1.1 + mid * 0.42 + (shelf - 0.35) * 0.75 - crack * 0.55;
  if (fine) h += noise(x * 1.25, y * 0.95, z * 1.25) * 0.17 + noise(x * 2.7, y * 2.1, z * 2.7) * 0.07; return h;
}
/** Rock worn out of a box: one skin, its plan rounding with depth. Ledges run down into the abyss narrow at the waist and wide at the root. */
export function crag(s: Solid, d: Worn): BufferGeometry {
  const m = new Mould(), { x: hx, y: hy, z: hz } = s.h, H = hy * 2 + d.down, cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), lo = Math.min(hx, hz), round = d.round ?? 0.75, base = C.setHex(d.tint).toArray() as V, sink = (Math.abs(Math.round(s.c.x * 13 + s.h.x * 71 + s.c.z * 29)) % 7) * 0.005, big = d.down > 6, fine = d.cell < 1.2, N = new Vector3();
  const per = Math.max(12, Math.min(150, Math.round(4 * (hx + hz) * 0.92 / d.cell))), depths = [0, Math.min(0.1, H * 0.06), Math.min(0.34, H * 0.18)]; for (let y = depths[2], g = d.cell * 0.8; y < H - g * 0.5;) { y = Math.min(H, y + g); if (big) g = Math.min(d.cell * 2.4, g * 1.07); depths.push(H - y < g * 0.5 ? H : y); } const rows = depths.length;
  // A point on a rounded rectangle: where it is and which way it looks.
  const plan = (i: number, rc: number): [number, number, number, number] => {
    const ax = hx - rc, az = hz - rc, arc = rc * Math.PI / 2, L = 4 * (ax + az) + 4 * arc; let q = (i / per * L) % L;
    const S: [number, number, number, number, number, number][] = [[-ax, hz, 1, 0, 0, 1], [hx, az, 0, -1, 1, 0], [ax, -hz, -1, 0, 0, -1], [-hx, -az, 0, 1, -1, 0]], len = [2 * ax, 2 * az, 2 * ax, 2 * az], O: [number, number][] = [[ax, az], [ax, -az], [-ax, -az], [-ax, az]];
    for (let k = 0; k < 4; k++) { if (q <= len[k]) { const [x, z, dx, dz, nx, nz] = S[k]; return [x + dx * q, z + dz * q, nx, nz]; } q -= len[k]; if (q <= arc) { const a = q / Math.max(rc, 1e-4), [, , dx, dz, nx, nz] = S[k], c = Math.cos(a), e = Math.sin(a), n0 = nx * c + dx * e, n1 = nz * c + dz * e; return [O[k][0] + n0 * rc, O[k][1] + n1 * rc, n0, n1]; } q -= arc; } return [0, 0, 0, 1];
  };
  const lay = (lx: number, y: number, lz: number, open: number, pale: number) => { const x = s.c.x + lx * cos + lz * sin, z = s.c.z - lx * sin + lz * cos, k = (1 + fbm(x * 0.33, y * 0.24, z * 0.33) * 0.5) * (1 + pale); return m.put(P.set(x, y - sink, z), N.set(0, 1, 0), 0, open, [base[0] * k, base[1] * k, base[2] * k]); };
  const edge: [number, number][] = [], foot: [number, number][] = [];
  for (let j = 0; j < rows; j++) {
    const depth = depths[j], y = s.c.y + hy - depth, near = Math.min(1, depth / 2.6), t = depth / H, waist = big ? 1 - d.taper * Math.sin(Math.min(1, depth / (H * 0.55)) * Math.PI * 0.5) + Math.max(0, t - 0.55) * 1.5 : 1 - d.taper * t, rc = lo * Math.min(0.98, 0.1 + (round - 0.1) * sm(0, 5, depth));
    for (let i = 0; i <= per; i++) {
      const [px, pz, nx, nz] = plan(i, rc); let lx = px * waist, lz = pz * waist; const wx = s.c.x + lx * cos + lz * sin, wz = s.c.z - lx * sin + lz * cos, w = (d.cut ?? weather)(wx, y, wz, fine), amp = d.rough * (0.3 + near * (big ? 2.1 : 0.75));
      let k = (w - 0.12) * amp; if (near < 1) k = Math.min(0.04, k - d.rough * 0.16 * (1 - near)); if (j === 0) k -= Math.min(0.24, 0.05 + d.rough * 0.16 + Math.abs(noise(wx * 1.4, 3, wz * 1.4)) * 0.2 * Math.min(1, d.rough * 2)); const give = Math.min(lo * 0.55, Math.max(-lo * 0.4, k)); lx += nx * give; lz += nz * give;
      const open = sm(-0.75, 0.3, w); if (j === 0) edge.push([lx, lz]); if (j === rows - 1) foot.push([lx, lz]); lay(lx, y, lz, j < 2 ? 1 : 0.25 + open * 0.75, j < 2 ? 0.25 : 0);
    }
  }
  const W = per + 1; for (let j = 0; j < rows - 1; j++) for (let i = 0; i < per; i++) { const a = j * W + i; m.idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  const lid = (ring: [number, number][], y: number, up: boolean) => {
    const n = Math.max(1, Math.min(14, Math.round(lo / d.cell))), o = m.pos.length / 3; for (let q = 0; q <= n; q++) for (let i = 0; i <= per; i++) { const k = 1 - q / n, lx = ring[i][0] * k, lz = ring[i][1] * k, x = s.c.x + lx * cos + lz * sin, z = s.c.z - lx * sin + lz * cos; lay(lx, y + (up ? Math.min(0, noise(x * 0.5, 9, z * 0.5) * 0.05 + noise(x * 1.7, 4, z * 1.7) * 0.03) * Math.min(1, q) : -Math.abs(noise(x * 0.5, 2, z * 0.5)) * lo * 0.2 * (1 - k)), lz, 1, up ? 0.22 : -0.2); }
    for (let q = 0; q < n; q++) for (let i = 0; i < per; i++) { const a = o + q * W + i; if (up) m.idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); else m.idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  };
  lid(edge, s.c.y + hy, true); if (!big) lid(foot, s.c.y + hy - H, false);
  const g = m.geometry(true); // The seam where the skin closes takes one normal from both sides.
  const nn = g.getAttribute('normal') as BufferAttribute; for (let j = 0; j < rows; j++) { const a = j * W, b = a + per; P.set(nn.getX(a) + nn.getX(b), nn.getY(a) + nn.getY(b), nn.getZ(a) + nn.getZ(b)).normalize(); nn.setXYZ(a, P.x, P.y, P.z); nn.setXYZ(b, P.x, P.y, P.z); } return g;
}
/** The box itself, a little inside its stones: all that needs to throw the shadow of a wall. */
export function core(s: Solid, inset = 0.13): BufferGeometry {
  const m = new Mould(), hx = Math.max(0.05, s.h.x - inset), hy = Math.max(0.05, s.h.y - 0.06), hz = Math.max(0.05, s.h.z - inset), cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), v = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const x = (i & 1 ? 1 : -1) * hx, y = (i & 2 ? 1 : -1) * hy - 0.04, z = (i & 4 ? 1 : -1) * hz; return m.put(P.set(s.c.x + x * cos + z * sin, s.c.y + y, s.c.z - x * sin + z * cos), Q.set(0, 1, 0), 0, 0, [0, 0, 0]); });
  for (const [a, b, c, d] of [[0, 4, 6, 2], [5, 1, 3, 7], [0, 1, 5, 4], [2, 6, 7, 3], [1, 0, 2, 3], [4, 5, 7, 6]]) m.idx.push(v[a], v[b], v[c], v[a], v[c], v[d]); return m.geometry();
}
/** Drawn in full from near by and plainly from afar, by how far the eye is from its box. */
export class Near extends LOD {
  private box: Box3; private reach: number; private beyond: boolean; private eye = new Vector3();
  /** `beyond`: past the hall's back wall, and not to be seen until he nears it. */
  constructor(near: Mesh, far: Mesh, reach: number, beyond: boolean) { super(); this.beyond = beyond; this.addLevel(near, 0); this.addLevel(far, 1); near.geometry.computeBoundingBox(); this.box = near.geometry.boundingBox!; this.reach = reach; }
  update(c: Camera) { if (!(c as PerspectiveCamera).isPerspectiveCamera || (c as PerspectiveCamera).fov === 90) return; const d = this.box.distanceToPoint(this.eye.setFromMatrixPosition(c.matrixWorld)), near = d < this.reach, shut = this.beyond && this.eye.z > -150; this.levels[0].object.visible = near && !shut; this.levels[1].object.visible = !near && !shut; }
}
