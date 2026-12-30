import { Quaternion, Vector3, type BufferAttribute, type BufferGeometry, type Object3D } from 'three/webgpu';

/** How Plutus falls (7.13-15): the motion of a coarse skin and of the sail, run as cloth in Blender by tools/places/avarice_fall.py.
 *  The detailed hide hangs on the coarse one: each of its points follows the three nearest corners, turning as they turn. */
type Head = { step: number; keys: number; hide: number; sail: [number, number]; islands: number[]; faces: number[]; rigid: Record<'head' | 'yard' | 'mast', number[][]> };
type Bound = { geometry: BufferGeometry; at: Vector3; rest: Float32Array; lay: Float32Array; bone: Uint16Array; share: Float32Array };

export class Fall {
  readonly length: number; private readonly head: Head; private readonly raw: Int16Array; private readonly points: number; private readonly now: Float32Array; private readonly first: Float32Array;
  private readonly turn: Float32Array; private readonly frame0: Float32Array; private readonly frame: Float32Array; private readonly next: Uint16Array; private readonly bound: Bound[] = []; private last = -1;
  private readonly a = new Vector3(); private readonly q = new Quaternion();

  constructor(file: ArrayBuffer) {
    const size = new DataView(file).getUint32(0, true); this.head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size))) as Head; this.raw = new Int16Array(file, 4 + size);
    const { hide, sail, keys, step, faces } = this.head; this.points = hide + sail[0] * sail[1]; this.length = (keys - 1) * step;
    this.now = new Float32Array(this.points * 3); this.first = new Float32Array(this.points * 3); this.turn = new Float32Array(hide * 9); this.frame0 = new Float32Array(hide * 9); this.frame = new Float32Array(hide * 9); this.next = new Uint16Array(hide);
    for (let i = 0; i < faces.length; i += 3) for (let j = 0; j < 3; j++) this.next[faces[i + j]] = faces[i + (j + 1) % 3];
    this.read(0); this.first.set(this.now); this.frames(this.frame0);
  }

  /** Hangs a shape on one island of the coarse skin: 0 the bulk, 1 and 2 the arms. `at` is where its own origin sits. */
  hang(geometry: BufferGeometry, island: number, at: Vector3) {
    const { islands, faces } = this.head, from = islands.slice(0, island).reduce((s, n) => s + n, 0), to = from + islands[island], P = this.first, cell = 0.7, cells = new Map<number, number[]>(), key = (x: number, y: number, z: number) => (x + 64) * 16384 + (y + 64) * 128 + z + 64;
    for (let f = 0; f < faces.length; f += 3) { if (faces[f] < from || faces[f] >= to) continue; const k = [0, 1, 2].map(c => Math.floor((P[faces[f] * 3 + c] + P[faces[f + 1] * 3 + c] + P[faces[f + 2] * 3 + c]) / 3 / cell)), id = key(k[0], k[1], k[2]), l = cells.get(id); if (l) l.push(f); else cells.set(id, [f]); }
    const pos = geometry.getAttribute('position'), n = pos.count, bone = new Uint16Array(n * 3), share = new Float32Array(n * 3), p = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), w = new Vector3(), best = new Vector3();
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(pos, i).add(at); const x = Math.floor(p.x / cell), y = Math.floor(p.y / cell), z = Math.floor(p.z / cell); let near = 1e9, face = -1;
      for (let r = 1; r < 6 && face < 0; r++) for (let u = -r; u <= r; u++) for (let v = -r; v <= r; v++) for (let q = -r; q <= r; q++) for (const f of cells.get(key(x + u, y + v, z + q)) ?? []) {
        a.fromArray(P, faces[f] * 3); b.fromArray(P, faces[f + 1] * 3); c.fromArray(P, faces[f + 2] * 3); weigh(p, a, b, c, w); const d = (a.x * w.x + b.x * w.y + c.x * w.z - p.x) ** 2 + (a.y * w.x + b.y * w.y + c.y * w.z - p.y) ** 2 + (a.z * w.x + b.z * w.y + c.z * w.z - p.z) ** 2;
        if (d < near) { near = d; face = f; best.copy(w); }
      }
      if (face < 0) { face = faces.findIndex((v, k) => k % 3 === 0 && v >= from && v < to); best.set(1, 0, 0); }
      for (let j = 0; j < 3; j++) { bone[i * 3 + j] = faces[face + j]; share[i * 3 + j] = best.getComponent(j); }
    }
    this.bound.push({ geometry, at: at.clone(), rest: Float32Array.from(pos.array), lay: Float32Array.from(geometry.getAttribute('normal').array), bone, share });
  }

  /** Puts everything where it is `t` seconds into the fall. `sail` is a plane of the same grid, its origin at `berth`. */
  pose(t: number, sail: BufferGeometry, berth: Vector3, rigid: Record<'head' | 'yard' | 'mast', Object3D>) {
    t = Math.max(0, Math.min(this.length, t)); if (t === this.last) return; this.last = t; this.read(t); this.frames(this.frame);
    const { hide } = this.head, N = this.now, P = this.first, F = this.frame, G = this.frame0, R = this.turn;
    for (let k = 0; k < hide * 9; k += 9) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) R[k + r * 3 + c] = F[k + r] * G[k + c] + F[k + 3 + r] * G[k + 3 + c] + F[k + 6 + r] * G[k + 6 + c];
    for (const { geometry, at, rest, lay, bone, share } of this.bound) {
      const pos = geometry.getAttribute('position') as BufferAttribute, nor = geometry.getAttribute('normal') as BufferAttribute, O = pos.array as Float32Array, M = nor.array as Float32Array;
      for (let i = 0; i < O.length; i += 3) {
        const x = rest[i] + at.x, y = rest[i + 1] + at.y, z = rest[i + 2] + at.z, u = lay[i], v = lay[i + 1], w = lay[i + 2]; let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
        for (let j = 0; j < 3; j++) {
          const s = share[i + j]; if (!s) continue; const b = bone[i + j] * 3, r = b * 3, dx = x - P[b], dy = y - P[b + 1], dz = z - P[b + 2];
          px += s * (N[b] + R[r] * dx + R[r + 1] * dy + R[r + 2] * dz); py += s * (N[b + 1] + R[r + 3] * dx + R[r + 4] * dy + R[r + 5] * dz); pz += s * (N[b + 2] + R[r + 6] * dx + R[r + 7] * dy + R[r + 8] * dz);
          nx += s * (R[r] * u + R[r + 1] * v + R[r + 2] * w); ny += s * (R[r + 3] * u + R[r + 4] * v + R[r + 5] * w); nz += s * (R[r + 6] * u + R[r + 7] * v + R[r + 8] * w);
        }
        O[i] = px - at.x; O[i + 1] = py - at.y; O[i + 2] = pz - at.z; const l = 1 / (Math.hypot(nx, ny, nz) || 1); M[i] = nx * l; M[i + 1] = ny * l; M[i + 2] = nz * l;
      }
      pos.needsUpdate = nor.needsUpdate = true;
    }
    const s = sail.getAttribute('position'); for (let i = 0; i < s.count; i++) { const o = (hide + i) * 3; s.setXYZ(i, N[o] - berth.x, N[o + 1] - berth.y, N[o + 2] - berth.z); } s.needsUpdate = true; sail.computeVertexNormals();
    const u = t / this.head.step, k = Math.min(this.head.keys - 2, Math.floor(u)); for (const n of ['head', 'yard', 'mast'] as const) { const a = this.head.rigid[n][k], b = this.head.rigid[n][k + 1], o = rigid[n]; o.position.fromArray(a).lerp(this.a.fromArray(b), u - k); o.quaternion.fromArray(a, 3).slerp(this.q.fromArray(b, 3), u - k); }
  }
  /** Whether he has moved at all, so that nothing else may pose him. */
  get begun() { return this.last > 0; }

  /** A smooth path through the keys. */
  private read(t: number) {
    const n = this.points * 3, last = this.head.keys - 1, u = t / this.head.step, k = Math.min(last - 1, Math.floor(u)), f = u - k, A = Math.max(0, k - 1) * n, B = k * n, C = (k + 1) * n, D = Math.min(last, k + 2) * n, r = this.raw;
    const a = (-f + 2 * f * f - f * f * f) / 2000, b = (2 - 5 * f * f + 3 * f * f * f) / 2000, c = (f + 4 * f * f - 3 * f * f * f) / 2000, d = (f * f * f - f * f) / 2000; for (let i = 0; i < n; i++) this.now[i] = r[A + i] * a + r[B + i] * b + r[C + i] * c + r[D + i] * d;
  }
  /** At each corner of the coarse skin: its normal, the way to its neighbour, and the way across. */
  private frames(out: Float32Array) {
    const { faces, hide } = this.head, N = this.now; out.fill(0);
    for (let f = 0; f < faces.length; f += 3) { const a = faces[f] * 3, b = faces[f + 1] * 3, c = faces[f + 2] * 3, x = N[b] - N[a], y = N[b + 1] - N[a + 1], z = N[b + 2] - N[a + 2], u = N[c] - N[a], v = N[c + 1] - N[a + 1], w = N[c + 2] - N[a + 2], nx = y * w - z * v, ny = z * u - x * w, nz = x * v - y * u; for (const k of [a, b, c]) { out[k * 3] += nx; out[k * 3 + 1] += ny; out[k * 3 + 2] += nz; } }
    for (let i = 0; i < hide; i++) {
      const o = i * 9, p = i * 3, q = this.next[i] * 3; let l = 1 / (Math.hypot(out[o], out[o + 1], out[o + 2]) || 1); const nx = out[o] *= l, ny = out[o + 1] *= l, nz = out[o + 2] *= l;
      let x = N[q] - N[p], y = N[q + 1] - N[p + 1], z = N[q + 2] - N[p + 2]; const d = x * nx + y * ny + z * nz; x -= nx * d; y -= ny * d; z -= nz * d; l = 1 / (Math.hypot(x, y, z) || 1); x *= l; y *= l; z *= l;
      out[o + 3] = x; out[o + 4] = y; out[o + 5] = z; out[o + 6] = ny * z - nz * y; out[o + 7] = nz * x - nx * z; out[o + 8] = nx * y - ny * x;
    }
  }
}

const ab = new Vector3(), ac = new Vector3(), ap = new Vector3();
/** The shares of a triangle's corners in the place on it nearest to `p`. */
function weigh(p: Vector3, a: Vector3, b: Vector3, c: Vector3, out: Vector3) {
  ab.subVectors(b, a); ac.subVectors(c, a); ap.subVectors(p, a); const d1 = ab.dot(ap), d2 = ac.dot(ap); if (d1 <= 0 && d2 <= 0) return out.set(1, 0, 0);
  ap.subVectors(p, b); const d3 = ab.dot(ap), d4 = ac.dot(ap); if (d3 >= 0 && d4 <= d3) return out.set(0, 1, 0);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return out.set(1 - v, v, 0); }
  ap.subVectors(p, c); const d5 = ab.dot(ap), d6 = ac.dot(ap); if (d6 >= 0 && d5 <= d6) return out.set(0, 0, 1);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return out.set(1 - w, 0, w); }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); return out.set(0, 1 - w, w); }
  const s = 1 / (va + vb + vc); return out.set(1 - (vb + vc) * s, vb * s, vc * s);
}

export const fetched = (name: string) => fetch(`assets/places/avarice/${name}`).then(r => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.arrayBuffer(); });
