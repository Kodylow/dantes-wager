import { BoxGeometry, BufferAttribute, BufferGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, type Material } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TSL from 'three/tsl';
import type { Solid } from '../../../sim/types.ts';
import { UNSEEN } from '../../arena/place.ts';
import { overlay } from '../../skins/scans.ts';
import { mx_fractal_noise_float, mx_noise_float } from '../../noise.ts';
import { noise } from './shape.ts';

/*
 * Laid stone. A box of masonry is drawn as what it is made of: courses of single blocks, each with its own face, chipped corners and worn edge, set a finger
 * proud of or behind its neighbours, with dark joints between; its top is paved. Nothing stands more than a hand's breadth out of the box that is climbed.
 * What the far-off sun and sky do to it is worked out once here, against the level's own boxes, since the live shadow ends at 36 metres.
 */
/** The way to the light. Low from the left and a little behind, so that it rakes over the face of the Gate and every carved thing throws a shadow. */
export const SUNWARD = (() => { const v = [-0.74, 0.6, 0.3], l = Math.hypot(...v); return v.map(q => q / l) as [number, number, number]; })();
export interface Lay { /** Course height and block length, metres. */ course: number; long: number; /** How far below its top blocks are still cut one by one; under that they are left larger. */ fine?: number; /** Carried down so far beyond the box, where fog takes it. */ drop?: number; /** Share of blocks that have fallen out. */ gone?: number; /** Leave a face out: 0 +z, 1 -z, 2 +x, 3 -x, 4 top. */ skip?: number[]; /** Leave out what lies here, in the world. */ bare?: (x: number, y: number, z: number) => boolean; /** Heights of the courses from the top down, where something has to sit in them. */ rows?: number[]; /** How far a face is from flat, 1 as quarried. */ rough?: number; /** A ruin: more of its blocks have slipped or stand proud. */ ruined?: boolean }
const h1 = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

type Hit = { x: number; y: number; z: number; hx: number; hy: number; hz: number; c: number; s: number };
/** What the boxes of the level do to light. */
export class Shade {
  private b: Hit[]; constructor(solids: readonly Solid[]) { this.b = solids.map(s => ({ x: s.c.x, y: s.c.y, z: s.c.z, hx: s.h.x - 0.12, hy: s.h.y - 0.05, hz: s.h.z - 0.12, c: Math.cos(s.yaw), s: Math.sin(s.yaw) })); }
  private near: Hit[] = [];
  about(x: number, y: number, z: number, r: number) { this.near = this.b.filter(q => Math.hypot(q.x - x, q.z - z) < r + Math.hypot(q.hx, q.hz) && q.y + q.hy > y - 60); }
  clear(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number): boolean {
    for (const q of this.near) {
      const px = x - q.x, pz = z - q.z, ox = px * q.c - pz * q.s, oz = px * q.s + pz * q.c, oy = y - q.y, ex = dx * q.c - dz * q.s, ez = dx * q.s + dz * q.c; let a = 0, b = far;
      for (const [o, d, h] of [[ox, ex, q.hx], [oy, dy, q.hy], [oz, ez, q.hz]] as const) { if (Math.abs(d) < 1e-6) { if (Math.abs(o) > h) { b = -1; break; } continue; } const t0 = (-h - o) / d, t1 = (h - o) / d; a = Math.max(a, Math.min(t0, t1)); b = Math.min(b, Math.max(t0, t1)); if (a > b) break; }
      if (a <= b && b > 0) return false;
    }
    return true;
  }
  /** Share of the sun that arrives, softened over a few ways. */
  sun(x: number, y: number, z: number): number { let k = 0; for (const [a, b] of [[0, 0], [0.05, 0.03], [-0.05, 0.03], [0, -0.06]]) if (this.clear(x, y, z, SUNWARD[0] + a!, SUNWARD[1] + b!, SUNWARD[2] - a!, 140)) k++; return k / 4; }
  /** Share of the open air seen from a face that looks along n. */
  sky(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
    let k = 0, n = 0; for (let i = 0; i < 24; i++) { const u = (i + 0.5) / 24, t = i * 2.39996, r = Math.sqrt(1 - (1 - 2 * u) ** 2), dx = Math.cos(t) * r, dy = 1 - 2 * u, dz = Math.sin(t) * r, d = dx * nx + dy * ny + dz * nz; if (d < 0.08) continue; n += d; if (this.clear(x, y, z, dx, dy, dz, 26)) k += d * (dy < -0.1 ? 0.45 : 1); } return n ? k / n : 1;
  }
}

/** Gathers blocks. */
export class Mason {
  private p: number[] = []; private n: number[] = []; private w: number[] = []; private lit: number[] = []; private ix: number[] = [];
  /** The same stone for a far eye: every block one flat face. */
  private o = { p: [] as number[], n: [] as number[], w: [] as number[], lit: [] as number[], ix: [] as number[] };
  private shade: Shade; constructor(shade: Shade) { this.shade = shade; }
  get triangles() { return this.ix.length / 3; }
  /** One block's face: `o` its middle, `r` the way along it, `u` up it, `f` out of it. The rim falls back into the joint. */
  private block(o: number[], r: number[], u: number[], f: number[], W: number, H: number, seed: number, rough: number, tint: number, cells: number) {
    const nu = Math.max(2, Math.min(9, Math.round(W / cells))), nv = Math.max(2, Math.min(7, Math.round(H / cells))), base = this.p.length / 3, cham = Math.min(f[1]! > 0.9 ? 0.05 : 0.05 + rough * 0.05, W * 0.12, H * 0.12), chip = [0, 1, 2, 3].map(i => h1(seed + i * 3.1) < 0.4 ? (0.08 + h1(seed + i) * 0.3) * Math.min(1.6, H) * (0.5 + rough) : 0);
    // Rows and columns: joint, rim, then the face, then rim and joint again.
    const us = [-W / 2 + 0.004, ...Array.from({ length: nu + 1 }, (_, i) => -W / 2 + cham + (W - 2 * cham) * i / nu), W / 2 - 0.004], vs = [-H / 2 + 0.004, ...Array.from({ length: nv + 1 }, (_, i) => -H / 2 + cham + (H - 2 * cham) * i / nv), H / 2 - 0.004], U = us.length, V = vs.length, P: number[][] = [];
    const sky = this.shade.sky(o[0]! + f[0]! * 0.4, o[1]! + f[1]! * 0.4, o[2]! + f[2]! * 0.4, f[0]!, f[1]!, f[2]!), shut: number[] = [], edge: number[] = [];
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
      let a = us[i]!, b = vs[j]!; const ring = Math.min(i, j, U - 1 - i, V - 1 - j), x = o[0]! + r[0]! * a + u[0]! * b, y = o[1]! + r[1]! * a + u[1]! * b, z = o[2]! + r[2]! * a + u[2]! * b, q = noise(x * 1.3 + seed, y * 1.3, z * 1.3), q2 = noise(x * 3.7, y * 3.7 + seed, z * 3.7);
      let d = ring === 0 ? (f[1]! > 0.9 ? -0.05 : rough < 0.32 ? -0.06 : -0.16) : (q * 0.05 + q2 * 0.018) * rough * (ring === 1 ? 0.45 : 1); const k = (a > 0 ? 1 : 0) + (b > 0 ? 2 : 0), c = chip[k]!, off = c - (W / 2 - Math.abs(a)) - (H / 2 - Math.abs(b)); if (off > 0 && ring) d -= Math.min(0.2, off * 0.75 + q2 * 0.03);
      if (!ring) { a += q2 * 0.006; b += q * 0.006; } P.push([o[0]! + r[0]! * a + u[0]! * b + f[0]! * d, o[1]! + r[1]! * a + u[1]! * b + f[1]! * d, o[2]! + r[2]! * a + u[2]! * b + f[2]! * d]); shut.push(ring === 0 ? 1 : 0); edge.push(ring === 1 || off > 0 && off < 0.12 ? 0.9 : 0);
    }
    const N = P.map(() => [0, 0, 0]), add = (a: number, b: number, c: number) => { const A = P[a]!, B = P[b]!, C = P[c]!, e = [0, 1, 2].map(k => B[k]! - A[k]!), g = [0, 1, 2].map(k => C[k]! - A[k]!), m = [e[1]! * g[2]! - e[2]! * g[1]!, e[2]! * g[0]! - e[0]! * g[2]!, e[0]! * g[1]! - e[1]! * g[0]!]; for (const v of [a, b, c]) for (let k = 0; k < 3; k++) N[v]![k]! += m[k]!; this.ix.push(base + a, base + b, base + c); };
    for (let j = 0; j < V - 1; j++) for (let i = 0; i < U - 1; i++) { const a = j * U + i, b = a + 1, c = a + U, d = c + 1; if (j === 0 || j === V - 2 || i === 0 || i === U - 2 ? (i < U / 2) === (j < V / 2) : (i + j) % 2) { add(a, b, d); add(a, d, c); } else { add(a, b, c); add(b, d, c); } }
    const each = W * H > 5; let one = each ? 0 : this.shade.sun(o[0]! + f[0]! * 0.2, o[1]! + f[1]! * 0.2, o[2]! + f[2]! * 0.2);
    P.forEach((q, i) => { const m = N[i]!, l = Math.hypot(m[0]!, m[1]!, m[2]!) || 1; if (each) one = this.shade.sun(q[0]! + f[0]! * 0.3, q[1]! + f[1]! * 0.3, q[2]! + f[2]! * 0.3); this.p.push(q[0]!, q[1]!, q[2]!); this.n.push(m[0]! / l, m[1]! / l, m[2]! / l); this.w.push(edge[i]! * 255, shut[i]! * 255, (1 - shut[i]! * 0.85) * sky * 255, tint * 255); this.lit.push(one * 255); });
    const e = this.o, b0 = e.p.length / 3; for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) { const i = (c ? V - 1 : 0) * U + (a ? U - 1 : 0), q = P[i]!; e.p.push(...[0, 1, 2].map(k => o[k]! + r[k]! * (a - 0.5) * W + u[k]! * (c - 0.5) * H)); e.n.push(f[0]!, f[1]!, f[2]!); e.w.push(0, 30, sky * 0.86 * 255, tint * 255); e.lit.push((each ? this.shade.sun(q[0]! + f[0]! * 0.3, q[1]! + f[1]! * 0.3, q[2]! + f[2]! * 0.3) : one) * 255); } e.ix.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
  }
  /** The dark behind the joints. */
  private back(o: number[], r: number[], u: number[], f: number[], W: number, H: number) { const b = this.p.length / 3; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.p.push(...[0, 1, 2].map(k => o[k]! + r[k]! * a! * W / 2 + u[k]! * c! * H / 2 - f[k]! * 0.24)); this.n.push(f[0]!, f[1]!, f[2]!); this.w.push(0, 255, 20, 90); this.lit.push(0); } this.ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  lay(s: Solid, o: Lay) {
    const seed0 = Math.round(s.c.x * 7.3 + s.c.z * 3.1 + s.h.y * 5), cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), top = s.c.y + s.h.y, deep = s.h.y * 2 + (o.drop ?? 0), fine = o.fine ?? 26, turn = (x: number, z: number) => [x * cy + z * sy, -x * sy + z * cy]; this.shade.about(s.c.x, top - Math.min(deep, 40), s.c.z, Math.hypot(s.h.x, s.h.z) + 40);
    const rows: [number, number][] = []; for (let y = 0.02, i = 0; y < deep; i++) { const k = y > fine ? 2.4 : 1, h = Math.min(deep - y + 0.01, o.rows?.[i] ?? o.course * k * (0.78 + h1(seed0 + i * 1.7) * 0.44)); rows.push([y, h]); y += h; }
    const faces: [number, number, number, number, number][] = [[0, 0, 1, s.h.x, s.h.z], [1, 0, -1, s.h.x, s.h.z], [2, 1, 0, s.h.z, s.h.x], [3, -1, 0, s.h.z, s.h.x]], skip = o.skip ?? [];
    for (const [id, fx, fz, half, dep] of faces) {
      if (skip.includes(id)) continue; const [nx, nz] = turn(fx, fz) as [number, number], r = [nz, 0, -nx], f = [nx, 0, nz], u = [0, 1, 0];
      rows.forEach(([y, h], j) => {
        const big = y > fine ? 2.2 : 1; let a = -half, i = 0, back = -half; const Y = top - y - h / 2; const wall = (from: number, to: number) => { if (to - from > 0.01) this.back([s.c.x + nx * dep + r[0]! * (from + to) / 2, Y, s.c.z + nz * dep + r[2]! * (from + to) / 2], r, u, f, to - from, h + 0.02); };
        while (a < half - 0.01) {
          const seed = seed0 + id * 91 + j * 17.3 + i * 5.9; let w = o.long * big * (0.6 + h1(seed) * 0.9) * (i ? 1 : 0.6 + 0.4 * (j % 2)); if (half - a - w < o.long * 0.4 * big) w = half - a; const m = a + w / 2, x = s.c.x + nx * dep + r[0]! * m, z = s.c.z + nz * dep + r[2]! * m;
          if (o.bare?.(x, Y, z)) { wall(back, a); back = a + w; } else if (!(h1(seed + 2.2) < (o.gone ?? 0.02) && y > 0.5)) { const out = (h1(seed + 4.4) - 0.62) * 0.09 * Math.min(2, big) + (o.ruined && h1(seed + 6.6) < 0.13 ? 0.1 + h1(seed + 8.8) * 0.2 : 0), H = Math.min(h, 3) - 0.012; this.block([x + nx * out, Y, z + nz * out], r, u, f, w - 0.012, h > 3 ? h - 0.012 : H, seed, o.rough ?? 1, 0.25 + h1(seed + 7.7) * 0.5, /* Cut finely only where the way leads past it. */ y > fine || nz < -0.5 && s.c.z > -20 ? 9 : o.course > 1.6 ? 0.8 : y > 9 ? 1.1 : 0.62); }
          a += w; i++;
        }
        wall(back, half);
      });
    }
    if (skip.includes(4)) return;
    // The top: flags, a finger up or down, those at the brink broken.
    const L = Math.max(1.5, Math.min(2.6, o.long)), along = s.h.x > s.h.z; const lu = along ? s.h.x : s.h.z, lv = along ? s.h.z : s.h.x, [ax, az] = turn(along ? 1 : 0, along ? 0 : 1) as [number, number], ra = [ax, 0, az], up = [0, 1, 0], ua = [az, 0, -ax];
    for (let v = -lv, j = 0; v < lv - 0.01; j++) { let h = L * (0.62 + h1(seed0 + j * 3.3) * 0.5); if (lv - v - h < 0.5) h = lv - v; let a = -lu, i = 0; while (a < lu - 0.01) { const seed = seed0 + 777 + j * 13.7 + i * 4.1; let w = L * (0.7 + h1(seed) * 0.9); if (lu - a - w < 0.7) w = lu - a; const m = a + w / 2, n = v + h / 2, x = s.c.x + ra[0]! * m + ua[0]! * n, z = s.c.z + ra[2]! * m + ua[2]! * n, sink = -0.004 - h1(seed + 1.2) ** 3 * 0.055; this.block([x, top + sink, z], ra, ua, up, w - 0.012, h - 0.012, seed, 0.62, 0.2 + h1(seed + 5) * 0.55, 0.72); a += w; i++; } v += h; }
    this.back([s.c.x, top + 0.186, s.c.z], ra, ua, up, lu * 2, lv * 2);
  }
  /** Something else of the same stone, already in its place. */
  take(g: BufferGeometry, tint = 0.6) { const f = g, P = f.getAttribute('position'), M = f.getAttribute('normal'), b = this.p.length / 3; let l = 0; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = [M.getX(i), M.getY(i), M.getZ(i)]; if (i % 6 === 0) { if (i % 60 === 0) this.shade.about(x, y, z, 45); l = this.shade.sun(x + n[0]! * 0.4, y + n[1]! * 0.4, z + n[2]! * 0.4); } this.p.push(x, y, z); this.n.push(...n); this.w.push(110, 0, 215, tint * 255); this.lit.push(l * 255); } if (f.index) for (let i = 0; i < f.index.count; i++) this.ix.push(b + f.index.getX(i)); else for (let i = 0; i < P.count; i++) this.ix.push(b + i); }
  build(plain = false): BufferGeometry {
    const { p, n, w, lit, ix } = plain ? this.o : { p: this.p, n: this.n, w: this.w, lit: this.lit, ix: this.ix }, g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setAttribute('wear', new BufferAttribute(Uint8Array.from(w, v => Math.max(0, Math.min(255, Math.round(v)))), 4, true)); g.setAttribute('lit', new BufferAttribute(Float32Array.from(lit, v => v / 255), 1)) /* A real card has no format for one lone byte. */; g.setIndex(ix); g.computeBoundingSphere(); return g;
  }
}

/** What throws the live shadow: the boxes themselves, a little within the stone, and never seen. */
export function shadows(solids: readonly Solid[]): Mesh {
  const gs = solids.map(s => { const g = new BoxGeometry(s.h.x * 2 - 0.16, s.h.y * 2 - 0.1, s.h.z * 2 - 0.16); g.rotateY(s.yaw); g.translate(s.c.x, s.c.y, s.c.z); return g; }), m = new MeshBasicNodeMaterial(); m.colorWrite = m.depthWrite = false; const o = new Mesh(mergeGeometries(gs)!, m); o.castShadow = true; o.layers.set(UNSEEN); o.name = 'shadows'; return o;
}
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
/** Past the reach of the live shadow, the one worked out beforehand. */
export function farShade(m: MeshStandardNodeMaterial, lit: N) { const k = T.smoothstep(20, 33, T.positionWorld.sub(T.cameraPosition).length()).toVar(); (m as unknown as { receivedShadowNode: N }).receivedShadowNode = T.Fn(([s]: N[]) => T.mix(s, s.mul(lit), k)); }
const kept = new Map<string, Material>();
/** What lies underfoot where nothing was laid: trodden clay on the road of the runners, wet rock and grit elsewhere. Rain and tears stand in its hollows (3.24-27). */
export function ground(kind: 'road' | 'rock'): Material {
  const key = `g:${kind}`, had = kept.get(key); if (had) return had; const m = new MeshStandardNodeMaterial(), p = T.positionWorld, n = T.normalWorldGeometry, ao = T.attribute('ao', 'float');
  const slow = mx_fractal_noise_float(p.mul(0.11), 3).toVar(), fine = mx_noise_float(p.mul(0.7)).toVar(), up = T.smoothstep(0.7, 0.93, n.y), pool = T.smoothstep(0.06, 0.15, slow.add(fine.mul(0.1))).mul(up).toVar(), grit = T.smoothstep(-0.12, 0.16, slow.negate().add(fine.mul(0.25))).mul(up);
  const stone = T.vec3(0.098, 0.099, 0.1), clay = kind === 'road' ? T.vec3(0.058, 0.049, 0.042) : T.vec3(0.056, 0.053, 0.05);
  m.colorNode = T.mix(stone, clay, kind === 'road' ? T.float(0.9) : grit.mul(0.8)).mul(fine.mul(0.35).add(1)).mul(slow.mul(0.6).add(1)).mul(pool.mul(-0.6).add(1)).mul(ao.clamp(0.2, 1)); m.roughnessNode = T.float(0.93); m.aoNode = ao.clamp(0.1, 1);
  overlay(m, kind === 'road' ? 'earth' : 'rock', { size: kind === 'road' ? 2.6 : 3.3, deep: 1.35, strong: 0.95 }); const dry = m.colorNode as N, N0 = m.normalNode as N, r0 = m.roughnessNode as N; m.colorNode = T.mix(dry, dry.mul(0.32), pool.sqrt()); m.roughnessNode = T.mix(r0, 0.4, pool); m.normalNode = T.mix(N0, T.normalView, pool.pow(3).mul(0.92)).normalize(); kept.set(key, m); return m;
}
/** The stone of the Gate and its road: one grey country rock, each block a little its own, soaked where water lies. */
export function ashlar(kind: 'gate' | 'masonry' | 'timber'): Material {
  const had = kept.get(kind); if (had) return had; const m = new MeshStandardNodeMaterial(), p = T.positionGeometry, w = T.attribute('wear', 'vec4'), n = T.normalGeometry;
  const slow = mx_fractal_noise_float(p.mul(0.13), 3).toVar(), run = T.smoothstep(0, 0.45, mx_noise_float(p.mul(T.vec3(0.9, 0.07, 0.9)))).mul(T.smoothstep(0.6, 0.2, n.y.abs())), flat = T.smoothstep(0.75, 0.95, n.y);
  // Water stands on the flags where they have sunk, and is dark; it runs down from every ledge.
  const wet = T.smoothstep(0.02, 0.2, slow.add(mx_noise_float(p.mul(0.9)).mul(0.12)).sub(0.06)).mul(flat).toVar(), base = kind === 'gate' ? T.vec3(0.142, 0.143, 0.146) : T.vec3(0.128, 0.126, 0.122);
  m.colorNode = base.mul(w.w.mul(0.75).add(0.62)).mul(slow.mul(0.7).add(1)).mul(run.mul(-0.45).add(1)).mul(wet.mul(-0.5).add(1)); m.roughnessNode = T.mix(T.float(0.88).sub(run.mul(0.2)), 0.2, wet); m.aoNode = w.z;
  // Where a wall stands in Acheron the wood of its water has crept up it, black and green.
  const slime = T.smoothstep(-45.5, -51, p.y.add(mx_noise_float(p.mul(T.vec3(0.5, 0.12, 0.5))).mul(3))).mul(T.smoothstep(-296, -304, p.z)); if (kind === 'masonry') { m.colorNode = (m.colorNode as N).mul(T.mix(T.vec3(1), T.vec3(0.2, 0.26, 0.2), slime)); m.roughnessNode = T.mix(m.roughnessNode, 0.45, slime); }
  if (kind === 'timber') { // Old black ship's oak, silvered at the edges. It sails, so its grain goes with it.
    m.colorNode = T.vec3(0.046, 0.037, 0.03).mul(w.w.mul(1.1).add(0.45)).mul(slow.mul(0.6).add(1)).mul(run.mul(-0.5).add(1)); overlay(m, 'wood', { shaped: true, travels: true, size: 2.2, deep: 1.2, strong: 0.85, worn: 0.8 }); kept.set(kind, m); return m;
  }
  overlay(m, 'rock', { shaped: true, size: kind === 'gate' ? 5.2 : 3.1, deep: 1.15, strong: 0.9, worn: 0.75 }); const rough = m.roughnessNode as N; m.roughnessNode = T.mix(rough, 0.16, wet.mul(0.85)); farShade(m, T.attribute('lit', 'float')); kept.set(kind, m); return m;
}
