import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Mesh, Sphere, Vector3 } from 'three/webgpu';
import { bodyMaterial, type Look } from './material.ts';
import type { Skel } from './skel.ts';
import type { V } from './geo.ts';

/** A verlet sheet pinned along its top row. All points are written in bind space (upright 1.8 m human). */
export interface ClothSpec {
  cols: number; rows: number; closed?: boolean;
  /** Bone and bind-space point holding column u of the top row. `hold` rows stay pinned. */
  pin: (u: number) => [number, V];
  /** Rest position of (u, v) in bind space; v = 0 must equal the pin. */
  rest: (u: number, v: number) => V;
  paint: (u: number, v: number, c: Color) => { rough?: number; metal?: number; fray?: number; glow?: number } | void;
  drag?: number; stiff?: number; pad?: number; weight?: number;
  /** Hangs behind the line between its two front corners and never winds round past it. */
  behind?: boolean;
}
export interface Cap { a: number; pa: V; b: number; pb: V; r: number }
/** Maps body space to world: uniform scale, yaw, translation. */
export interface Frame { x: number; y: number; z: number; sin: number; cos: number; s: number }
export const toWorld = (f: Frame, x: number, y: number, z: number, o: Float32Array, i: number) => { x *= f.s; z *= f.s; o[i] = f.x + x * f.cos + z * f.sin; o[i + 1] = f.y + y * f.s; o[i + 2] = f.z - x * f.sin + z * f.cos; };

const V0 = new Vector3(), UP = 2;
/** World-space capsules for the whole body, computed once a frame and shared by every sheet on that body. */
export class Caps {
  d: Float32Array; list: Cap[]; r: Float32Array;
  constructor(list: Cap[]) { this.list = list; this.d = new Float32Array(list.length * 6); this.r = new Float32Array(list.length); }
  update(k: Skel, f: Frame) {
    this.list.forEach((c, i) => {
      for (const [b, p, o] of [[c.a, c.pa, 0], [c.b, c.pb, 3]] as const) { V0.set(...p).applyQuaternion(k.bones[b].quaternion).add(k.bones[b].position); toWorld(f, V0.x, V0.y, V0.z, this.d, i * 6 + o); }
      this.r[i] = c.r * f.s;
    });
  }
}

export class Cloth {
  mesh: Mesh; private s: ClothSpec; private n: number; private x: Float32Array; private o: Float32Array; private pin: { b: number; l: Vector3 }[] = []; private pp: Float32Array; private pq: Float32Array; private off: Float32Array;
  private lu: Float32Array; private lv: Float32Array; private ld: Float32Array; private reach: Float32Array; private fu: number; private fv: number; private pos: BufferAttribute; private nor: BufferAttribute; private acc = 0; private fresh = true; private loc: Float32Array; private phase = Math.random() * 9;
  constructor(s: ClothSpec, k: Skel, look: Look) {
    this.s = s; const { cols, rows } = s, n = this.n = cols * rows, u = (i: number) => s.closed ? i / cols : i / (cols - 1);
    this.x = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.loc = new Float32Array(n * 3); this.pp = new Float32Array(cols * 3); this.pq = new Float32Array(cols * 3); this.off = new Float32Array(n * 3); this.lu = new Float32Array(n); this.lv = new Float32Array(n); this.ld = new Float32Array(n); this.reach = new Float32Array(n);
    const R: V[] = []; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) R.push(s.rest(u(i), j / (rows - 1)));
    const D = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    for (let i = 0; i < cols; i++) { const [b, p] = s.pin(u(i)); this.pin.push({ b, l: new Vector3(...p).sub(k.bindP[b]).applyQuaternion(k.bindQ[b].clone().invert()) }); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = j * cols + i, r = R[a], ri = s.closed ? (i + 1) % cols : i + 1; for (let q = 0; q < 3; q++) this.off[a * 3 + q] = r[q] - R[i][q];
      if (ri < cols) this.lu[a] = D(r, R[j * cols + ri]); if (j) { this.lv[a] = D(r, R[a - cols]); this.reach[a] = this.reach[a - cols] + this.lv[a]; if (ri < cols) this.ld[a] = D(r, R[(j - 1) * cols + ri]); }
    }
    const fu = this.fu = s.closed ? cols * UP + 1 : (cols - 1) * UP + 1, fv = this.fv = (rows - 1) * UP + 1, m = fu * fv, g = new BufferGeometry(), tint = new Float32Array(m * 3), surf = new Float32Array(m * 4), grain = new Float32Array(m * 3), idx: number[] = [], c = new Color();
    for (let j = 0; j < fv; j++) for (let i = 0; i < fu; i++) {
      const a = j * fu + i, uu = i / (fu - 1), vv = j / (fv - 1); c.set(0xffffff); const p = s.paint(uu, vv, c) ?? {}; tint.set([c.r, c.g, c.b], a * 3); surf.set([p.rough ?? 0.9, p.metal ?? 0, p.glow ?? 0, p.fray ?? 0], a * 4); grain.set(s.rest(s.closed ? uu % 1 : uu, vv), a * 3);
      if (i < fu - 1 && j < fv - 1) idx.push(a, a + fu, a + 1, a + 1, a + fu, a + fu + 1);
    }
    this.pos = new BufferAttribute(new Float32Array(m * 3), 3); this.nor = new BufferAttribute(new Float32Array(m * 3), 3); this.pos.setUsage(DynamicDrawUsage); this.nor.setUsage(DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('tint', new BufferAttribute(tint, 3)); g.setAttribute('surf', new BufferAttribute(surf, 4)); g.setAttribute('grain', new BufferAttribute(grain, 3)); g.setIndex(idx); g.boundingSphere = new Sphere(new Vector3(0, 1, 0), 2.6);
    this.mesh = new Mesh(g, bodyMaterial()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.userData.look = look;
  }
  reset() { this.fresh = true; }
  /** Shakes out the folds a roll leaves: draws every thread `k` of the way to where it would hang. */
  unfurl(f: Frame, k: number) {
    const { cols } = this.s, x = this.x, o = this.o, l = this.off; if (this.fresh) return;
    for (let a = cols; a < this.n; a++) { const p = (a % cols) * 3, e = a * 3, X = l[e] * f.s, Z = l[e + 2] * f.s, d = [x[p] + X * f.cos + Z * f.sin - x[e], x[p + 1] + l[e + 1] * f.s - x[e + 1], x[p + 2] - X * f.sin + Z * f.cos - x[e + 2]]; for (let q = 0; q < 3; q++) { x[e + q] += d[q] * k; o[e + q] += d[q] * k; } }
  }
  private pins(k: Skel, f: Frame, out: Float32Array) { this.pin.forEach((p, i) => { const b = k.bones[p.b]; V0.copy(p.l).applyQuaternion(b.quaternion).add(b.position); toWorld(f, V0.x, V0.y, V0.z, out, i * 3); }); }
  /** `floor` is world height the cloth may not pass; wind is world m/s. */
  step(k: Skel, f: Frame, caps: Caps, dt: number, wind: Vector3, floor: number, time: number) {
    const { cols } = this.s, n = this.n, x = this.x, o = this.o; let steps = 0, h = 1 / 60;
    this.pins(k, f, this.pq);
    if (this.fresh) {
      this.fresh = false; this.pp.set(this.pq);
      for (let a = 0; a < n; a++) { const i = a % cols, l = this.off, e = a * 3, w = [l[e] * f.s, l[e + 1] * f.s, l[e + 2] * f.s]; x[e] = o[e] = this.pq[i * 3] + w[0] * f.cos + w[2] * f.sin; x[e + 1] = o[e + 1] = this.pq[i * 3 + 1] + w[1]; x[e + 2] = o[e + 2] = this.pq[i * 3 + 2] - w[0] * f.sin + w[2] * f.cos;
        // Cloth longer than the drop starts pooled outwards on the ground, not folded through the legs.
        const under = floor + 0.02 * f.s - x[e + 1]; if (under > 0) { const dx = x[e] - f.x, dz = x[e + 2] - f.z, m = under / (Math.hypot(dx, dz) || 1); x[e] = o[e] = x[e] + dx * m; x[e + 2] = o[e + 2] = x[e + 2] + dz * m; x[e + 1] = o[e + 1] = floor + 0.02 * f.s; } }
      for (let q = 0; q < 45; q++) this.sub(1 / 60, caps, wind, floor, time + q / 60, f.s, 1);
    } else { this.acc = Math.min(this.acc + dt, 4 / 60); steps = Math.floor(this.acc / h + 1e-6); this.acc -= steps * h; for (let q = 1; q <= steps; q++) this.sub(h, caps, wind, floor, time, f.s, q / steps); if (steps) this.pp.set(this.pq); }
    this.draw(f, floor);
  }
  private sub(h: number, caps: Caps, wind: Vector3, floor: number, time: number, sc: number, u: number) {
    const { cols, rows, closed, stiff = 0.35, pad = 0.012 } = this.s, x = this.x, o = this.o, n = this.n, dr = Math.min(0.9, (this.s.drag ?? 2) * h), g = 9.8 * (this.s.weight ?? 1) * h * h, ph = this.phase;
    for (let i = 0; i < cols * 3; i++) { o[i] = x[i]; x[i] = this.pp[i] + (this.pq[i] - this.pp[i]) * u; }
    for (let a = cols; a < n; a++) {
      const e = a * 3, i = a % cols, gust = 0.55 + 0.45 * Math.sin(time * 5.3 + i * 0.9 + a * 0.13 + ph) + 0.25 * Math.sin(time * 11.7 + a * 0.71);
      // A rolling shoulder cracks a cape like a whip; thread that has weight never leaves the body faster than this.
      const c = i * 3, fly = Math.hypot(x[e] - o[e] - x[c] + o[c], x[e + 1] - o[e + 1] - x[c + 1] + o[c + 1], x[e + 2] - o[e + 2] - x[c + 2] + o[c + 2]), most = 5.5 * sc * h; if (fly > most) for (let q = 0; q < 3; q++) { const r = x[c + q] - o[c + q]; o[e + q] = x[e + q] - r - (x[e + q] - o[e + q] - r) * most / fly; }
      for (let q = 0; q < 3; q++) { const v = x[e + q] - o[e + q], w = (q === 0 ? wind.x : q === 1 ? wind.y : wind.z) * gust * h; o[e + q] = x[e + q]; x[e + q] += v * 0.992 + (w - v) * dr; }
      x[e + 1] -= g;
    }
    const link = (a: number, b: number, rest: number, k: number, slack: boolean) => {
      const p = a * 3, q = b * 3, dx = x[q] - x[p], dy = x[q + 1] - x[p + 1], dz = x[q + 2] - x[p + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; if (slack && d < rest) return;
      const wa = a < cols ? 0 : 1, wb = b < cols ? 0 : 1, w = wa + wb; if (!w) return; const m = (d - rest) / d * k / w; x[p] += dx * m * wa; x[p + 1] += dy * m * wa; x[p + 2] += dz * m * wa; x[q] -= dx * m * wb; x[q + 1] -= dy * m * wb; x[q + 2] -= dz * m * wb;
    };
    for (let it = 0; it < 3; it++) {
      for (let j = 1; j < rows; j++) for (let i = 0; i < cols; i++) {
        const a = j * cols + i, r = i + 1 < cols ? a + 1 : closed ? a + 1 - cols : -1; link(a - cols, a, this.lv[a] * sc, 1, false);
        if (r >= 0) { link(a, r, this.lu[a] * sc, 0.8, false); link(a - cols, r, this.ld[a] * sc, stiff, false); }
        if (j > 1) link(a - 2 * cols, a, (this.lv[a] + this.lv[a - cols]) * sc * 0.9, 0.12, false);
      }
      if (it) this.collide(caps, floor, pad * sc);
    }
    // A turn of the shoulders may throw a cape out but not up over the head; only a fall lifts it that far.
    const drop = (this.pp[1] - this.pq[1]) * 60, rise = Math.min(1, 0.06 + Math.max(0, drop) * 0.25) * sc;
    for (let a = cols; a < n; a++) { const top = x[(a % cols) * 3 + 1] + this.reach[a] * rise, e = a * 3 + 1; if (x[e] > top) x[e] += (top - x[e]) * 0.5; }
    if (this.s.behind) {
      const l = (cols - 1) * 3, m = (cols >> 1) * 3, ox = (x[0] + x[l]) / 2, oz = (x[2] + x[l + 2]) / 2; let nx = x[m] - ox, nz = x[m + 2] - oz; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
      for (let a = cols; a < n; a++) { const e = a * 3, d = (x[e] - ox) * nx + (x[e + 2] - oz) * nz + (0.03 + 0.1 * this.reach[a]) * sc; if (d < 0) { x[e] -= nx * d * 0.4; x[e + 2] -= nz * d * 0.4; } }
    }
    // Tethers: however hard the body moves, no thread is longer than itself.
    for (let a = cols; a < n; a++) { const p = (a % cols) * 3, e = a * 3, dx = x[e] - x[p], dy = x[e + 1] - x[p + 1], dz = x[e + 2] - x[p + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), m = this.reach[a] * 1.03 * sc; if (d > m) { const k = m / d; x[e] = x[p] + dx * k; x[e + 1] = x[p + 1] + dy * k; x[e + 2] = x[p + 2] + dz * k; } }
    for (let a = cols; a < n; a++) { const e = a * 3 + 1, low = floor + pad * sc; if (x[e] < low) x[e] = low; }
  }
  private collide(caps: Caps, floor: number, pad: number) {
    const x = this.x, o = this.o, d = caps.d, { cols } = this.s;
    for (let a = cols; a < this.n; a++) {
      const e = a * 3;
      for (let c = 0; c < caps.r.length; c++) {
        const i = c * 6, ax = d[i], ay = d[i + 1], az = d[i + 2], bx = d[i + 3] - ax, by = d[i + 4] - ay, bz = d[i + 5] - az, px = x[e] - ax, py = x[e + 1] - ay, pz = x[e + 2] - az, bb = bx * bx + by * by + bz * bz; let t = bb > 1e-9 ? (px * bx + py * by + pz * bz) / bb : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = px - bx * t, qy = py - by * t, qz = pz - bz * t, r = caps.r[c] + pad, l = qx * qx + qy * qy + qz * qz; if (l >= r * r || l < 1e-10) continue; const m = r / Math.sqrt(l) - 1; x[e] += qx * m; x[e + 1] += qy * m; x[e + 2] += qz * m;
        o[e] += (x[e] - o[e]) * 0.15; o[e + 1] += (x[e + 1] - o[e + 1]) * 0.15; o[e + 2] += (x[e + 2] - o[e + 2]) * 0.15;
      }
      if (x[e + 1] < floor + pad) { x[e + 1] = floor + pad; o[e] += (x[e] - o[e]) * 0.5; o[e + 2] += (x[e + 2] - o[e + 2]) * 0.5; }
    }
  }
  /** Smooth the coarse simulation into the fine mesh, in body space. */
  private draw(f: Frame, floor: number) {
    const { cols, rows, closed } = this.s, L = this.loc, x = this.x, { fu, fv } = this, P = this.pos.array as Float32Array, N = this.nor.array as Float32Array, inv = 1 / f.s;
    for (let a = 0; a < this.n * 3; a += 3) { const dx = (x[a] - f.x) * inv, dz = (x[a + 2] - f.z) * inv; L[a] = dx * f.cos - dz * f.sin; L[a + 1] = (x[a + 1] - f.y) * inv; L[a + 2] = dx * f.sin + dz * f.cos; }
    const ci = (i: number) => closed ? (i + cols) % cols : i < 0 ? 0 : i >= cols ? cols - 1 : i, cj = (j: number) => j < 0 ? 0 : j >= rows ? rows - 1 : j;
    // Even fine vertices copy a particle, odd ones sit on the Catmull-Rom midpoint.
    for (let j = 0; j < fv; j += UP) for (let i = 0; i < fu; i++) { const J = (j >> 1) * cols, I = i >> 1, e = (j * fu + i) * 3; if (i & 1) { const a = (J + ci(I - 1)) * 3, b = (J + ci(I)) * 3, c = (J + ci(I + 1)) * 3, d = (J + ci(I + 2)) * 3; for (let q = 0; q < 3; q++) P[e + q] = (9 * (L[b + q] + L[c + q]) - L[a + q] - L[d + q]) / 16; } else { const b = (J + ci(I)) * 3; P[e] = L[b]; P[e + 1] = L[b + 1]; P[e + 2] = L[b + 2]; } }
    for (let j = 1; j < fv; j += UP) for (let i = 0; i < fu; i++) { const J = j >> 1, a = (cj(J - 1) * 2 * fu + i) * 3, b = (J * 2 * fu + i) * 3, c = (cj(J + 1) * 2 * fu + i) * 3, d = (cj(J + 2) * 2 * fu + i) * 3, e = (j * fu + i) * 3; for (let q = 0; q < 3; q++) P[e + q] = (9 * (P[b + q] + P[c + q]) - P[a + q] - P[d + q]) / 16; }
    if (floor > -1e5) { const low = (floor - f.y) * inv + 0.006; for (let a = 1; a < P.length; a += 3) if (P[a] < low) P[a] = low; }
    for (let j = 0; j < fv; j++) for (let i = 0; i < fu; i++) {
      const l = i ? i - 1 : closed ? fu - 2 : 0, r = i < fu - 1 ? i + 1 : closed ? 1 : i, a = (j * fu + l) * 3, b = (j * fu + r) * 3, c = (Math.max(0, j - 1) * fu + i) * 3, d = (Math.min(fv - 1, j + 1) * fu + i) * 3, e = (j * fu + i) * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2]; let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux; const m = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); N[e] = nx * m; N[e + 1] = ny * m; N[e + 2] = nz * m;
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}
