import { Bone, BufferAttribute, BufferGeometry, Float32BufferAttribute, MeshStandardNodeMaterial, Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3 } from 'three/webgpu';
import { attribute, float, normalView, positionGeometry } from 'three/tsl';
import { mx_noise_float, mx_noise_vec3 } from '../noise.ts';

/** Bodies modelled like clay: rounded limbs melt into one another, are meshed once, and are then moved by bones.
 *  Rest pose is authored in the creature's own space: metres, Y up, facing -Z. */
type P3 = [number, number, number];
export interface BoneDef { name: string; at: P3; parent?: string }
/** A limb from `a` to `b` with radii `ra`, `rb`. `k` is how far it melts into its neighbours; `cut` carves instead of adding (mouths, sockets). `flat` squashes it, per axis. */
export interface Blob { bone: string; a: P3; b?: P3; ra: number; rb?: number; k?: number; cut?: boolean; flat?: P3; tint?: number }
export interface Tufts { bones?: string[]; /** How many hairs. About 12 triangles each. */ count: number; len: number; width: number; /** Lay of the coat, in body space. */ flow: P3; /** 0 lies flat, 1 stands on end. */ lift?: number; tint?: number; where?: (x: number, y: number, z: number) => number }
export interface Clay {
  bones: BoneDef[]; blobs: Blob[];
  /** Mesh cell in metres. Halving it costs four times the triangles. */
  cell: number;
  /** Added to the surface, in metres: folds, ribs, veins. Called near the surface only. */
  relief?: (x: number, y: number, z: number) => number;
  tufts?: Tufts[]; colour: number; roughness?: number; /** Fine grain: strength of the broken-up normal and its scale. */ grain?: number; grainScale?: number;
  /** Seed for tufts. */ rand: () => number;
}
export interface Sculpt { mesh: SkinnedMesh; bone: Record<string, Bone>; tris: number }

const smin = (a: number, b: number, k: number) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
/** Signed distance to a blob, with everything that does not depend on the point worked out once. */
function capsule(o: Blob) {
  const [fx, fy, fz] = o.flat ?? [1, 1, 1], [ax, ay, az] = o.a, b = o.b ?? o.a, ra = o.ra, dr = (o.rb ?? o.ra) - ra, m = Math.min(fx, fy, fz);
  const bx = (b[0] - ax) / fx, by = (b[1] - ay) / fy, bz = (b[2] - az) / fz, l = bx * bx + by * by + bz * bz;
  return (x: number, y: number, z: number) => {
    const px = (x - ax) / fx, py = (y - ay) / fy, pz = (z - az) / fz; let t = l > 0 ? (px * bx + py * by + pz * bz) / l : 0; if (t < 0) t = 0; else if (t > 1) t = 1;
    const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t; return (Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + dr * t)) * m;
  };
}
/** Box outside which a blob is further than `cut` away. */
function reach(o: Blob, cut: number) {
  const f = o.flat ?? [1, 1, 1], b = o.b ?? o.a, r = Math.max(o.ra, o.rb ?? o.ra), m = Math.min(...f);
  return [0, 1, 2].flatMap(i => { const q = (r + cut / m) * f[i]; return [Math.min(o.a[i], b[i]) - q, Math.max(o.a[i], b[i]) + q]; });
}
const hex = (c: number): P3 => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255].map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) as P3;

/** Smooth value noise for `relief`. Deterministic. About -1 to 1. */
export function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = x - xi, v = y - yi, w = z - zi, s = (t: number) => t * t * (3 - 2 * t);
  const h = (i: number, j: number, k: number) => { let n = Math.imul(xi + i, 374761393) ^ Math.imul(yi + j, 668265263) ^ Math.imul(zi + k, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1; };
  const L = (a: number, b: number, t: number) => a + (b - a) * t, a = s(u), b = s(v), c = s(w);
  return L(L(L(h(0, 0, 0), h(1, 0, 0), a), L(h(0, 1, 0), h(1, 1, 0), a), b), L(L(h(0, 0, 1), h(1, 0, 1), a), L(h(0, 1, 1), h(1, 1, 1), a), b), c);
}

export function sculpt(c: Clay): Sculpt {
  // Field, splatted blob by blob so cost follows surface and not volume.
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], cell = c.cell;
  for (const o of c.blobs) if (!o.cut) for (const q of [[o.a, o.ra], [o.b ?? o.a, o.rb ?? o.ra]] as [P3, number][]) for (let i = 0; i < 3; i++) { const m = q[1] * (o.flat?.[i] ?? 1) + (o.k ?? 0.2) + cell * 3; lo[i] = Math.min(lo[i], q[0][i] - m); hi[i] = Math.max(hi[i], q[0][i] + m); }
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / cell) + 1), sx = 1, sy = n[0], sz = n[0] * n[1], F = new Float32Array(sz * n[2]).fill(1e3);
  for (const o of [...c.blobs.filter(b => !b.cut), ...c.blobs.filter(b => b.cut)]) {
    const k = o.k ?? 0.2, b = o.b ?? o.a, rb = o.rb ?? o.ra, r: number[][] = [0, 1, 2].map(i => { const m = Math.max(o.ra, rb) * (o.flat?.[i] ?? 1) + k + cell * 3; return [Math.max(0, Math.floor((Math.min(o.a[i], b[i]) - m - lo[i]) / cell)), Math.min(n[i] - 1, Math.ceil((Math.max(o.a[i], b[i]) + m - lo[i]) / cell))]; });
    const dist = capsule(o);
    for (let z = r[2][0]; z <= r[2][1]; z++) for (let y = r[1][0]; y <= r[1][1]; y++) for (let x = r[0][0]; x <= r[0][1]; x++) {
      const i = x + y * sy + z * sz, d = dist(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
      F[i] = o.cut ? smax(F[i], -d, k) : smin(F[i], d, k);
    }
  }
  if (c.relief) for (let z = 0, i = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++, i++) if (Math.abs(F[i]) < cell * 5) F[i] -= c.relief(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
  // Surface nets.
  const pos: number[] = [], idx: number[] = [], id = new Int32Array(F.length).fill(-1), corner = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    const i = x + y * sy + z * sz; let m = 0; for (let q = 0; q < 8; q++) if (F[i + corner[q]] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
    let ax = 0, ay = 0, az = 0, cnt = 0;
    for (let e = 0; e < 3; e++) for (let q = 0; q < 8; q++) { if (q & (1 << e)) continue; const w = q | (1 << e), f0 = F[i + corner[q]], f1 = F[i + corner[w]]; if (f0 < 0 === f1 < 0) continue; const t = f0 / (f0 - f1); ax += (q & 1) + (e === 0 ? t : 0); ay += ((q >> 1) & 1) + (e === 1 ? t : 0); az += ((q >> 2) & 1) + (e === 2 ? t : 0); cnt++; }
    id[i] = pos.length / 3; pos.push(lo[0] + (x + ax / cnt) * cell, lo[1] + (y + ay / cnt) * cell, lo[2] + (z + az / cnt) * cell);
  }
  const quad = (a: number, b: number, d: number, e: number, flip: boolean) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (flip) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d); };
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
    const i = x + y * sy + z * sz, a = F[i] < 0;
    if (a !== F[i + sx] < 0) quad(id[i - sy - sz], id[i - sz], id[i - sy], id[i], !a);
    if (a !== F[i + sy] < 0) quad(id[i - sx - sz], id[i - sx], id[i - sz], id[i], !a);
    if (a !== F[i + sz] < 0) quad(id[i - sx - sy], id[i - sy], id[i - sx], id[i], !a);
  }
  const at = (x: number, y: number, z: number) => { const gx = Math.max(0, Math.min(n[0] - 1.001, (x - lo[0]) / cell)), gy = Math.max(0, Math.min(n[1] - 1.001, (y - lo[1]) / cell)), gz = Math.max(0, Math.min(n[2] - 1.001, (z - lo[2]) / cell)), xi = gx | 0, yi = gy | 0, zi = gz | 0, u = gx - xi, v = gy - yi, w = gz - zi, i = xi + yi * sy + zi * sz, L = (p: number, q: number, t: number) => p + (q - p) * t; return L(L(L(F[i], F[i + sx], u), L(F[i + sy], F[i + sx + sy], u), v), L(L(F[i + sz], F[i + sx + sz], u), L(F[i + sy + sz], F[i + sx + sy + sz], u), v), w); };
  // Normals from the field, shade from how closed-in a point is, weights from the nearest limbs.
  const boneId = new Map(c.bones.map((b, i) => [b.name, i])), nv = pos.length / 3, nor: number[] = [], col: number[] = [], si: number[] = [], sw: number[] = [], base = hex(c.colour);
  const solids = c.blobs.filter(b => !b.cut).map(o => { const soft = (o.k ?? 0.2) * 0.5 + cell, bi = boneId.get(o.bone); if (bi === undefined) throw new Error(`no bone ${o.bone}`); return { bi, soft, d: capsule(o), box: reach(o, soft * 3.04), t: o.tint === undefined ? base : hex(o.tint) }; });
  for (let v = 0; v < nv; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], e = cell; let nx = at(x + e, y, z) - at(x - e, y, z), ny = at(x, y + e, z) - at(x, y - e, z), nz = at(x, y, z + e) - at(x, y, z - e); const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; nor.push(nx, ny, nz);
    let ao = 1; for (const q of [cell * 2, cell * 5, cell * 10]) { const f = at(x + nx * q, y + ny * q, z + nz * q); ao -= Math.max(0, Math.min(1, 1 - f / q)) * 0.3; }
    const w = new Map<number, number>(); let tr = 0, tg = 0, tb = 0, tw = 0;
    for (const o of solids) {
      const B = o.box; if (x < B[0] || x > B[1] || y < B[2] || y > B[3] || z < B[4] || z > B[5]) continue;
      const q = Math.max(0, o.d(x, y, z)) / o.soft, g = Math.exp(-(q * q)); if (g < 1e-4) continue;
      w.set(o.bi, Math.max(w.get(o.bi) ?? 0, g)); const t = o.t; tr += t[0] * g; tg += t[1] * g; tb += t[2] * g; tw += g;
    }
    if (!w.size) { w.set(0, 1); tr = base[0]; tg = base[1]; tb = base[2]; tw = 1; }
    const s = 0.25 + 0.75 * Math.max(0, ao); col.push(tr / tw * s, tg / tw * s, tb / tw * s);
    const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, b) => a + b[1], 0); for (let q = 0; q < 4; q++) { si.push(top[q]?.[0] ?? 0); sw.push((top[q]?.[1] ?? 0) / sum); }
  }
  // Hair grows out of the finished surface and shares its weights.
  for (const t of c.tufts ?? []) {
    const allow = t.bones && new Set(t.bones.map(b => boneId.get(b))), tint = t.tint === undefined ? null : hex(t.tint); let made = 0;
    for (let tries = 0; made < t.count && tries < t.count * 12; tries++) {
      const v = Math.floor(c.rand() * nv), x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; if (allow && !allow.has(si[v * 4])) continue; if (t.where && c.rand() > t.where(x, y, z)) continue; made++;
      const N = new Vector3(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]), f = new Vector3(t.flow[0] + (c.rand() - 0.5) * 0.5, t.flow[1] + (c.rand() - 0.5) * 0.5, t.flow[2] + (c.rand() - 0.5) * 0.5); f.addScaledVector(N, -f.dot(N)).normalize();
      const L = t.len * (0.6 + c.rand() * 0.8), side = new Vector3().crossVectors(N, f).normalize(), lift = t.lift ?? 0.35, first = pos.length / 3, sh = 0.55 + c.rand() * 0.6;
      for (const [s, wd] of [[0, 1], [0.5, 0.75], [1, 0]] as const) for (const q of wd ? [-1, 0, 1] : [0]) {
        const p = new Vector3(x, y, z).addScaledVector(f, L * s).addScaledVector(N, L * lift * (s - s * s * 0.45) - (s ? 0 : t.width * 0.4)).addScaledVector(side, q * t.width * wd * 0.5).addScaledVector(N, q ? 0 : t.width * 0.35 * wd); pos.push(p.x, p.y, p.z);
        const m = N.clone().addScaledVector(side, q * 0.8).addScaledVector(f, s * 0.4).normalize(); nor.push(m.x, m.y, m.z); const b = sh * (0.55 + s * 0.6); for (let j = 0; j < 3; j++) col.push((tint ? tint[j] : col[v * 3 + j]) * b); for (let j = 0; j < 4; j++) { si.push(si[v * 4 + j]); sw.push(sw[v * 4 + j]); }
      }
      const q = (a: number, b: number, d: number) => idx.push(first + a, first + b, first + d); q(0, 1, 3); q(1, 4, 3); q(1, 2, 4); q(2, 5, 4); q(3, 4, 6); q(4, 5, 6);
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('tone', new Float32BufferAttribute(col, 3)); g.setAttribute('skinIndex', new Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new Float32BufferAttribute(sw, 4)); g.setIndex(new BufferAttribute(new Uint32Array(idx), 1));
  const mesh = new SkinnedMesh(g, hide(c)), bone: Record<string, Bone> = {}, list: Bone[] = [];
  for (const b of c.bones) { const q = new Bone(), p = b.parent ? c.bones.find(o => o.name === b.parent)! : null; q.name = b.name; q.position.set(b.at[0] - (p?.at[0] ?? 0), b.at[1] - (p?.at[1] ?? 0), b.at[2] - (p?.at[2] ?? 0)); bone[b.name] = q; list.push(q); (p ? bone[p.name] : mesh).add(q); }
  mesh.updateMatrixWorld(true); mesh.bind(new Skeleton(list)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  return { mesh, bone, tris: idx.length / 3 };
}
/** Skin: per-vertex tone, broken up by grain that sticks to the body as it moves. */
function hide(c: Clay) {
  const s = c.grainScale ?? 9, a = c.grain ?? 0.35, p = positionGeometry.mul(s), m = new MeshStandardNodeMaterial({ roughness: c.roughness ?? 0.85 });
  // Dry on the ridges, wet in the folds.
  const mottle = mx_noise_float(p.mul(0.35)).mul(0.35).add(mx_noise_float(p.mul(1.7)).mul(0.25)).add(1);
  m.colorNode = attribute<'vec3'>('tone', 'vec3').mul(mottle); m.normalNode = normalView.add(mx_noise_vec3(p).mul(a)).normalize(); m.roughnessNode = float(c.roughness ?? 0.85).sub(mottle.sub(1).mul(0.35)).clamp(0.15, 1);
  return m;
}
