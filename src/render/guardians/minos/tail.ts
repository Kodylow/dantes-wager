import { BufferAttribute, BufferGeometry, Color, DataTexture, FloatType, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardNodeMaterial, NearestFilter, RGBAFormat, Sphere, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Sim } from '../../../sim/sim.ts';
import type { GuardianEvent } from '../../../sim/guardians/types.ts';
import { K, type Minos } from '../../../sim/guardians/minos.ts';
import { COIL, headOf, M, PILLARS, WALLS, seamWay } from '../../../sim/guardians/minos/plan.ts';
import { loadScans, readScan } from '../../skins/scans.ts';
import { mx_noise_float } from '../../noise.ts';
import type { MinosPart } from '../minos.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { abs, attribute, cos, cross, dot, float, floor, Fn, fract, ivec2, max, mix, normalize, sin, smoothstep, textureLoad, transformNormalToView, uniform, varying, vec2, vec3, vec4 } = T;

/** His tail. Every length of it in the hall is one tube bent along a line of points; the points are written here each frame, and the graphics card does the rest in one draw. */
const S = 128, AROUND = 28, TAU = Math.PI * 2;
const ROW = { post: 0, noose: 8, lash: 9, road: 10, bind: 12, wall: 15, trunk: 18, tip: 19, knot: 20, prop: 21, seam: 22, ninth: 23 } as const, ROWS = 24;
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (u: number) => { u = cl(u); return u * u * (3 - 2 * u); }, mix1 = (a: number, b: number, k: number) => a + (b - a) * k;

class Tail implements MinosPart {
  readonly root: Mesh; private g: Minos; private data = new Float32Array(S * ROWS * 2 * 4); private tex: DataTexture; private look = new Float32Array(ROWS * 4); private looks: InstancedBufferAttribute; private rows: InstancedBufferAttribute;
  private time = 0; private crust = PILLARS.map(() => 1); private slide = new Float32Array(ROWS); private bound = 0; private road = 0; private lashed = 0; private seen = new Float32Array(ROWS); private clock = uniform(0) as N; /** Thickness of the snare: where it is a whip his scales are small. */ private off = { x: 0, z: 0 }; private whip = uniform(1) as N; private seamAt = V(); private gone = 0; private noosed = { x: 0, z: 40, r: 5, y: 40 }; private wag = 0; /** The length he rides: which way it lies, and what it lay like before. */ private laid = { k: -1, t: 9, from: Array.from({ length: 7 }, () => new Vector3()), now: Array.from({ length: 7 }, () => new Vector3()) };
  private c = V(); private t = V(); private u = V(); private w = V(); private o = V(); private q = V();
  constructor(g: Minos) {
    this.g = g; this.tex = new DataTexture(this.data, S, ROWS * 2, RGBAFormat, FloatType); this.tex.minFilter = this.tex.magFilter = NearestFilter; this.tex.needsUpdate = true;
    const geo = new InstancedBufferGeometry(), P: number[] = [], I: number[] = []; for (let i = 0; i < S; i++) for (let j = 0; j <= AROUND; j++) P.push(i, j / AROUND * TAU, 0); for (let i = 0; i < S - 1; i++) for (let j = 0; j < AROUND; j++) { const a = i * (AROUND + 1) + j, b = a + AROUND + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    geo.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); geo.setAttribute('normal', new BufferAttribute(new Float32Array(P.length).fill(0.577), 3)); geo.setIndex(I); this.rows = new InstancedBufferAttribute(Float32Array.from({ length: ROWS }, (_, i) => i), 1); geo.setAttribute('tRow', this.rows); this.looks = new InstancedBufferAttribute(new Float32Array(ROWS * 4), 4); geo.setAttribute('tLook', this.looks); geo.instanceCount = ROWS; geo.boundingSphere = new Sphere(V(), 400);
    this.root = new Mesh(geo as BufferGeometry, this.hide()); this.root.name = 'minos-tail'; this.root.frustumCulled = false; this.root.castShadow = this.root.receiveShadow = true;
  }
  dispose() { this.root.geometry.dispose(); (this.root.material as MeshStandardNodeMaterial).dispose(); this.tex.dispose(); }
  event(e: GuardianEvent) { if (e.what === 'stir') this.crust[4] = Math.min(this.crust[4], 0.62); if (e.what === 'phase-court') for (let i = 0; i < 8; i++) this.crust[i] = Math.min(this.crust[i], 0.8); if (e.what === 'topple') { const a = this.g.act; if (a?.kind === 'topple') this.crust[a.n] = Math.min(this.crust[a.n], 0.35); } if (e.what === 'cut') this.wag = 1; }

  // ---- writing a line ----
  /** `f` gives the middle of the tube at u, 0 to 1; `r` how thick it is; `up` which way its back lies. */
  private line(row: number, f: (u: number, o: Vector3) => void, r: (u: number) => number, up: (u: number, c: Vector3, o: Vector3) => void) {
    const D = this.data, A = row * 2 * S * 4, B = A + S * 4; let len = 0; for (let i = 0; i < S; i++) { const c = this.c, k = A + i * 4; f(i / (S - 1), c); if (i) len += Math.hypot(c.x - D[k - 4], c.y - D[k - 3], c.z - D[k - 2]); D[k] = c.x; D[k + 1] = c.y; D[k + 2] = c.z; D[k + 3] = Math.max(0, r(i / (S - 1))); D[B + i * 4 + 3] = len + this.slide[row]; }
    for (let i = 0; i < S; i++) { const k = A + i * 4, a = Math.max(0, i - 1) * 4 + A, b = Math.min(S - 1, i + 1) * 4 + A; this.t.set(D[b] - D[a], D[b + 1] - D[a + 1], D[b + 2] - D[a + 2]).normalize(); this.c.set(D[k], D[k + 1], D[k + 2]); up(i / (S - 1), this.c, this.u); this.u.addScaledVector(this.t, -this.u.dot(this.t)); if (this.u.lengthSq() < 1e-5) this.u.set(this.t.y, -this.t.x, 0.01); this.u.normalize(); D[B + i * 4] = this.u.x; D[B + i * 4 + 1] = this.u.y; D[B + i * 4 + 2] = this.u.z; }
    this.seen[row] = 1;
  }
  private hideRow(row: number) { if (!this.seen[row]) return; this.seen[row] = 0; this.data.fill(0, row * 2 * S * 4, (row * 2 + 2) * S * 4); for (let i = 0; i < S; i++) this.data[(row * 2 * S + i) * 4 + 1] = -200; }
  /** `flat`: how square across, for what is walked on. `crust`: how much stone still clings. `open`: how far cut. */
  private dress(row: number, flat: number, crust: number, open = 0, tall = 1) { const L = this.look; L[row * 4] = flat; L[row * 4 + 1] = crust; L[row * 4 + 2] = open; L[row * 4 + 3] = tall; }
  /** A smooth line through a few places. */
  private through(p: Vector3[], u: number, o: Vector3) { const n = p.length - 1, x = Math.min(n - 1e-4, u * n), i = Math.floor(x), t = x - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)], t2 = t * t, t3 = t2 * t; const q = (A: number, B: number, C: number, D: number) => 0.5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t2 + (3 * B - A - 3 * C + D) * t3); o.set(q(a.x, b.x, c.x, d.x), q(a.y, b.y, c.y, d.y), q(a.z, b.z, c.z, d.z)); }
  private pts = Array.from({ length: 8 }, () => V());

  // ---- a frame ----
  update(sim: Sim, dt: number) {
    const g = this.g, t = this.time += dt, F = g.frame, a = g.act, C = M.coil, P = g.mine(sim.player.p), R = g.ride, B = g.carry?.id ?? '', ease = (r: number) => 1 - Math.exp(-dt * r); this.clock.value = t; this.wag *= Math.exp(-dt * 4);
    const Y = (_u: number, _c: Vector3, o: Vector3) => { o.set(0, 1, 0); }, breathe = (u: number, k = 1) => 1 + 0.025 * k * Math.sin(t * 1.5 - u * 9), sink = 5.5 * g.ruin * g.ruin, late = g.phase === 'coils' || g.phase === 'duel' || g.phase === 'won' || R?.id === 'gorge';

    // --- the pillars ---
    for (const q of PILLARS) {
      const row = ROW.post + q.i, s = g.posts[q.i], fall = a?.kind === 'topple' && a.n === q.i, face = (_u: number, c: Vector3, o: Vector3) => o.set(-Math.sign(q.x), 0.001, 0.2).add(this.w.set(0, 0, 0).multiplyScalar(c.x * 0)); if (s.k === 2 || late) { this.hideRow(row); this.crust[q.i] = 0; continue; }
      if (s.k === 1) { this.crust[q.i] *= Math.exp(-dt * 2.4); const k = sm((s.t - 0.25) / 1.3), lift = k * 52; this.slide[row] -= dt * 30 * k; this.line(row, (u, o) => { const y = mix1(-5, 46, u); o.set(q.x + Math.sin(u * 5 + t * 5) * 0.9 * k * (1 - u), Math.min(47, y + lift), q.z + Math.cos(u * 4 + t * 4) * 0.9 * k * (1 - u)); }, u => M.pillar.r * (u * 51 + 1 > 51 - lift && lift > 48 ? 0.02 : 1) * mix1(1, 0.55 + 0.45 * sm(u * 3), k), face); this.dress(row, 0, this.crust[q.i]); continue; }
      if (fall) {
        // It tears its foot out of the vault, and comes over like a tree; the end arrives last, and hardest.
        const T0 = K.topple, d = a.dir, u0 = a.t < T0.tell ? 0.05 * sm(a.t / T0.tell) + 0.012 * Math.sin(t * 31) * sm(a.t * 2) : a.t < T0.tell + T0.fall ? 0.05 + 0.95 * ((a.t - T0.tell) / T0.fall) ** 2.2 : a.t < T0.tell + T0.fall + T0.lie ? 1 : 1 - sm((a.t - T0.tell - T0.fall - T0.lie) / T0.back), up = a.t > T0.tell + T0.fall + T0.lie, since = a.t - T0.tell - T0.fall, jolt = since > 0 && !up ? Math.exp(-since * 5) * Math.abs(Math.sin(since * 17)) * 0.7 : 0;
        this.line(row, (u, o) => { const l = u * 30, lag = up ? 0 : 0.35 * (1 - u0) * u0 * 4 * u, th = (u0 - lag * 0.4) * Math.PI / 2, ys = Math.cos(th) * l, xs = Math.sin(th) * l, h = mix1(0, 0.55, u0); o.set(q.x + d * xs, Math.max(h, ys + (u < 0.06 ? -(0.06 - u) * 60 : 0)) + jolt * u * u * 1.5, q.z + Math.sin(u * 5 + 1) * 0.35 * u0); }, u => mix1(M.pillar.r, 1.85, u0) * (u > 0.9 ? Math.sqrt(Math.max(0.02, 1 - ((u - 0.9) / 0.1) ** 2)) * 0.9 + 0.1 : 1) * breathe(u), (_u, _c, o) => o.set(-d * (1 - u0) , 0.01 + u0, 0.05)); this.dress(row, 0.25 * u0, this.crust[q.i], g.cuts / K.open); continue;
      }
      const live = 1 - this.crust[q.i]; this.line(row, (u, o) => o.set(q.x + Math.sin(u * 7 + t * 0.9 + q.i) * 0.12 * live, mix1(-5, 46, u), q.z + Math.cos(u * 6 + t * 0.7 + q.i) * 0.12 * live), u => M.pillar.r * breathe(u, live * 2) * (1 + 0.16 * Math.max(0, 1 - Math.abs(u * 51 - 5.4) / 0.8) * this.crust[q.i] + 0.14 * Math.max(0, 1 - Math.abs(u * 51 - 40) / 2.4) * this.crust[q.i]), face); this.dress(row, 0, this.crust[q.i]);
    }

    // --- the loop that falls round him, and lies knotted ---
    const n = this.noosed; if (a?.kind === 'noose' || B.startsWith('weigh') && R!.step < 4) {
      const w = B.startsWith('weigh'), y = w ? P.y + 0.88 : a!.t < K.noose.drop && !a!.stuck ? mix1(24, K.noose.tube * 0.92, (a!.t / K.noose.drop) ** 2) : K.noose.tube * 0.92; n.x = w ? P.x : a!.at.x; n.z = w ? P.z : a!.at.z; /* Knotted, it is dragged off him as he cuts: he is never inside it. */ if (a?.stuck && !w) { const x = a.at.x - P.x, z = a.at.z - P.z, l = Math.hypot(x, z), push = Math.max(0, 3.1 - l), k = 1 - Math.exp(-dt * 9), qx = l > 0.3 ? x / l : 0, qz = l > 0.3 ? z / l : -1; this.off.x += (qx * push - this.off.x) * k; this.off.z += (qz * push - this.off.z) * k; } else this.off.x = this.off.z = 0; n.x += this.off.x; n.z += this.off.z; n.y = y; n.r = w ? 0.5 : a!.r; const knot = a?.stuck ? cl(a.t / 0.25) : 0, /* Pulled tight it is smaller than the loop was: he has to stand beside it, not in it. */ thick = w ? 0.2 : K.noose.tube * (1 - 0.3 * knot), loops = w ? 1.7 : a!.stuck ? 2.4 : 1.12, wr = a?.stuck ? 1.35 - 0.45 * knot + 0.12 * Math.sin(t * 9) + this.wag * 0.25 : 0, spin = w ? t * 0.25 : a!.t * 2.2; this.whip.value = cl(thick - 0.2); this.slide[ROW.noose] += dt * (a?.stuck ? 0.4 : 9);
      // It comes down out of the dark over him, goes round, and the end lies past where it began.
      this.line(ROW.noose, (u, o) => { const e = 0.36; if (u < e) { const k = u / e, h = Math.sin(spin), c = Math.cos(spin); o.set(n.x + h * n.r + (F.base.x * 0.4 - n.x) * (1 - k) ** 2 * 0.7, y + (44 - y) * (1 - k) ** 1.7, n.z + c * n.r + (4 - n.z) * (1 - k) ** 2 * 0.55); } else { const k = (u - e) / (1 - e), an = spin + k * loops * TAU, r = wr ? wr * (1 + (0.55 - 0.2 * knot) * Math.sin(k * 7 + 1)) : n.r * (1 - 0.06 * k); o.set(n.x + Math.sin(an) * r, y + (wr ? Math.sin(k * 11) * 0.9 + 0.5 : 0) + k * (w ? 0.36 : 0.12), n.z + Math.cos(an) * r); } }, u => thick * (u > 0.88 ? 1 - ((u - 0.88) / 0.12) ** 2 * 0.85 : 1) * breathe(u, 2), (u, c, o) => u < 0.36 ? o.set(0, 0.3, 1) : o.set((n.x - c.x) * -0.4, 1, (n.z - c.z) * -0.4)); this.dress(ROW.noose, 0, 0, w ? 0 : g.cuts / K.open);
    } else this.hideRow(ROW.noose);

    // --- the lash across the floor ---
    if (a?.kind === 'lash') {
      const L = K.lash, go = a.t > L.set, x = go ? cl(a.r, -30, 30) : -a.dir * 24, z = a.at.z, back = cl((a.t - L.set - L.go) / L.back), lift = go ? back * 14 : 7 * (1 - sm(a.t / L.set)) + 0.5; this.slide[ROW.lash] += dt * 12; const curl = go ? 1 : sm(a.t / L.set);
      this.line(ROW.lash, (u, o) => { if (u < 0.45) { const k = u / 0.45, e = k * k * (3 - 2 * k); o.set(mix1(F.base.x - a.dir * 5, x - a.dir * 3 * Math.sin(k * 3), e), mix1(17, 0.75 + lift, 1 - (1 - k) ** 1.8) + Math.sin(k * Math.PI) * 6, mix1(-4, z - 12, k)); } else { const k = (u - 0.45) / 0.55; o.set(x - a.dir * (Math.sin(k * 3.1) * -1.6 + k * k * 3 * curl) , 0.72 + lift * (1 - k * 0.6), z - 12 + k * 23); } }, u => mix1(1.5, 0.78, Math.min(1, u / 0.45)) * (u > 0.8 ? 1 - (u - 0.8) / 0.2 * 0.8 : 1), Y); this.dress(ROW.lash, 0, 0, g.cuts / K.open * 0.6);
    } else this.hideRow(ROW.lash);

    // --- what he has bound himself with ---
    this.bound += (cl(g.girds / 7) - this.bound) * ease(6); this.road += ((late ? 1 : cl((g.girds - 7) / 2)) - this.road) * ease(5); const shut = 1 - 0.3 * sm(g.ruin * 4), run = g.slid;
    for (let j = 0; j < 3; j++) { const row = ROW.bind + j, from = j / 3; if (this.bound <= from + 0.002) { this.hideRow(row); continue; } const full = cl((this.bound - from) * 3); this.slide[row] = run * (j % 2 ? -0.8 : 1) + t * 0.5 + (1 - full) * 40; const y0 = F.base.y - 12 + j * 5.2; this.line(row, (u, o) => { const k = u * full, an = -2 + (j + k) * 2.35 * TAU, r = (j === 2 ? 7.4 : 9.4 - j * 0.7) * shut * (1 + 0.05 * Math.sin(an * 3 + j)); o.set(F.base.x * (0.6 + 0.2 * j) + Math.sin(an) * r, y0 + k * 5.4 - sink * 0 + Math.sin(an * 2 + j) * 0.5, F.base.z - 1 + F.lean * 0.12 * j + Math.cos(an) * r * 0.86); }, u => 1.9 * (u < 0.03 ? u / 0.03 : 1) * (full < 1 && u > 0.9 ? 1 - (u - 0.9) / 0.1 : 1) * breathe(u, 1.6), (_u, c, o) => o.set(c.x - F.base.x, 0.4, c.z - F.base.z)); this.dress(row, 0, 0); }
    for (let j = 0; j < 2; j++) {
      const row = ROW.road + j, half = (C.n - 1) / 2; if (this.road * 2 <= j + 0.002) { this.hideRow(row); continue; } const full = cl(this.road * 2 - j); this.slide[row] = run + (1 - full) * 60;
      this.line(row, (u, o) => { const x = (j + u * full) * half, i = Math.min(C.n - 2, Math.floor(x)), f = x - i, p = COIL[i].p, q = COIL[i + 1].p, an = COIL[i].a; let gap = 0; for (const w of WALLS) { const m = (w.from + w.to - 1) / 2, h = (w.to - w.from) / 2 + 0.7; gap = Math.max(gap, 1 - sm((Math.abs(x - m) - h + 1.2) / 1.2)); } const out = (shut - 1) * 0.7; o.set(mix1(p.x, q.x, f), mix1(p.y, q.y, f) - 1.62 - gap * 7 - sink, mix1(p.z, q.z, f)); o.x += Math.sin(an) * (gap * 4.5) + (o.x - C.c.x) * out; o.z += Math.cos(an) * (gap * 4.5) + (o.z - C.c.z) * out; }, u => 1.95 * (j === 0 && u < 0.05 ? u / 0.05 : 1) * (full < 1 && u > 0.9 ? 1 - (u - 0.9) / 0.1 : 1) * breathe(u, 0.4), Y); this.dress(row, 1, 0, 0, 0.84);
    }
    WALLS.forEach((w, j) => { const row = ROW.wall + j; if (this.road < 0.6) { this.hideRow(row); return; } this.slide[row] = run * 1.4 + j * 9; const wide = w.h.x / (Math.hypot(w.p.x - C.c.x, w.p.z - C.c.z) - 1.6) + 0.5, r0 = Math.hypot(w.p.x - C.c.x, w.p.z - C.c.z) - 1.9; this.line(row, (u, o) => { const k = u * 2 - 1, an = w.a + k * wide * 1.6, e = Math.max(0, Math.abs(k) - 0.62) / 0.38, r = r0 - e * e * 7; o.set(C.c.x + Math.sin(an) * r, w.p.y + k * 1.5 - 1.2 * e + Math.sin(k * 4) * 0.2 - sink, C.c.z + Math.cos(an) * r); }, u => 3.15 * breathe(u, 0.7), (_u, c, o) => o.set(c.x - C.c.x, 0.2, c.z - C.c.z)); this.dress(row, 0.35, 0, 0, 1.1); });

    // --- where he ends and it begins ---
    { this.slide[ROW.trunk] = t * 0.6; const b = F.base, y0 = late ? -30 : 1.6; this.line(ROW.trunk, (u, o) => { const k = Math.min(1, u / 0.3), e = Math.max(0, (u - 0.3) / 0.7), an = e * 4.6 + 0.3 * Math.sin(t * 0.5); const fx = 3.4 * Math.sin(F.yaw * 0.45), fz = 3.4 * Math.cos(F.yaw * 0.45); if (late) { o.set(b.x + Math.sin(u * 5 + t * 0.4) * 1.5 * u + fx * (1 - u), mix1(b.y + 0.9, y0, u), b.z + fz * (1 - u) - u * 4); return; } const s = Math.sin(t * 0.7 + e * 5) * 0.8 * e; o.set(b.x * (1 - e * 0.6) + fx * (1 - sm(k)) + Math.sin(an) * 10 * Math.min(1, e * 2) + s, mix1(b.y + 0.9, y0, sm(k)) + (e > 0 ? 0.6 * Math.sin(e * 3) : 0), b.z + fz * (1 - sm(k)) - 5.6 * sm(k) - Math.cos(an) * 5 * Math.min(1, e * 2) + 4 * e); }, /* Broader than deep, as the waist is that comes out of it. */ u => mix1(7.3, 2.3, sm(Math.min(1, Math.max(0, u - 0.04) * 1.7))) * breathe(u), (u, _c, o) => u < 0.28 ? o.set(0, 0.1, -1) : o.set(0, 1, 0)); this.dress(ROW.trunk, 0, 0, 0, 0.72); }

    // --- the end of it: what he sees with ---
    if (g.phase === 'sleep') this.hideRow(ROW.tip); else {
      const p = g.tip.p, d = g.tip.d, b = F.base, q = this.pts, m = headOf(F), held = R?.id === 'gorge' || g.phase === 'won' && g.pt < 2.6, dl = Math.hypot(d.x, d.y, d.z) || 1, high = Math.max(p.y + 11, b.y + 22), sd = b.x - 11; this.slide[ROW.tip] = t * 0.8;
      q[0].set(sd - 2, b.y - 8, b.z - 9); q[1].set(sd - 5 + Math.sin(t * 0.8), b.y + 8, b.z - 11); q[2].set(mix1(sd, m.x, 0.3) - 3, high - 1, b.z - 6 + Math.sin(t * 0.9)); q[3].set(mix1(p.x, m.x, 0.45), high + 2 + Math.sin(t * 1.1) * 0.7, mix1(p.z, b.z, 0.45)); if (held) { q[2].set(-14, m.y - 2, b.z + 2); q[3].set(-11, mix1(m.y - 9, p.y - 5, 0.5), mix1(p.z, m.z, 0.3) + 7); } q[4].set(p.x - d.x / dl * 7, p.y - d.y / dl * 7, p.z - d.z / dl * 7); q[5].set(p.x, p.y, p.z);
      const v = q.slice(0, 6); this.line(ROW.tip, (u, o) => this.through(v, u, o), u => mix1(2, 0.95, Math.min(1, u * 1.15)) * (u > 0.86 ? Math.max(0.03, 1 - ((u - 0.86) / 0.14) ** 1.5) * (1 + 0.5 * Math.max(0, 1 - Math.abs(u - 0.93) / 0.035)) : 1) * breathe(u, 1.4), (_u, _c, o) => o.set(0.15, 0.5, -1)); this.dress(ROW.tip, 0, 0, g.wounds / K.duel.wounds * (g.phase === 'duel' || held ? 1 : 0));
    }

    // --- the last coil, on which he has to judge ---
    if (this.road < 0.75) { this.hideRow(ROW.knot); this.hideRow(ROW.prop); } else {
      const c = M.knot.c, turn = Math.sin(t * 0.35) * 0.25; this.slide[ROW.knot] = t * 0.35; this.line(ROW.knot, (u, o) => { const r = 0.9 + (M.knot.r - 1.55) * Math.sqrt(u), an = turn + u * 3.15 * TAU; o.set(c.x + Math.sin(an) * r, c.y - 1.32 + 0.07 * Math.sin(an * 3 + t) - sink, c.z + Math.cos(an) * r); }, u => 1.42 * (u < 0.03 ? 0.6 : 1), Y); this.dress(ROW.knot, 0.9, 0, 0, 0.98);
      this.slide[ROW.prop] = run * 0.6 + t * 0.4; this.line(ROW.prop, (u, o) => { const e = COIL[C.n - 1].p; if (u < 0.3) { const k = u / 0.3; o.set(mix1(e.x, c.x + 5.5, k), c.y - 3 - k * 1.4 - sink, mix1(e.z, c.z + 1, k) + Math.sin(k * 3.1) * 2); } else { const k = (u - 0.3) / 0.7, an = 1.4 + k * 9; o.set(c.x + Math.sin(an) * (5.6 - k * 1.5), c.y - 4.4 - k * 34 - sink, c.z + Math.cos(an) * (5 - k * 2) - k * 7); } }, u => mix1(1.9, 3.2, u) * breathe(u), (_u, k, o) => o.set(k.x - c.x, 0.1, k.z - c.z)); this.dress(ROW.prop, 0.2, 0);
    }

    // --- the length that runs away from the sword ---
    if (R?.id === 'seam') {
      const W = seamWay(g.seat0), q = this.pts, s = R.step, wob = Math.sin(t * 7) * 0.3, off = g.seat0.x > 0 ? 1 : -1, px = P.x, py = P.y, pz = P.z, B = F.base; this.slide[ROW.seam] += dt * [0, 2, 22, 16, 13, 5, 20, 3][Math.min(7, s)]; this.seamAt.set(px, py, pz);
      // First a loop of it under his boots, that rears up before him; then a wall that runs upward; and from the roof on it lies still, in one great arch over the vault, and it is he who goes along it.
      const lay = (k: number) => {
        if (k === 0) { /* It leans away from where the picture is taken. */ q[0].set(px + off * 3, 0.7, pz + 10); q[1].set(px + off * 1.2, 1.1, pz + 5); q[2].set(px, py - 1.62, pz + 0.3); q[3].set(px + off * 1.1 + wob * 0.5, py + 5.5, pz - 5.5); q[4].set(px + off * 0.6, M.vault - 7, W.z - 10); q[5].set(-4, M.vault - 7, 14); }
        else if (k === 1) { const out = py > M.vault - 14 ? sm((py - M.vault + 14) / 10) : 0; q[0].set(px + 2, Math.max(0.7, py - 22), pz - 1); q[1].set(px + wob, Math.max(0.7, py - 9), pz - 2.1); q[2].set(px, py + 1.2, pz - 2.15); q[3].set(mix1(px, W.x, 0.5) - wob, py + 9, pz - 2.5); q[4].set(W.x * 0.4, Math.max(py + 12 * out, M.vault - 7 + 15 * out), W.z - 12); q[5].set(-4, M.vault - 7 + 9 * out, 10); }
        else { q[0].set(W.x, M.vault - 8, W.z - 2); q[1].set((W.x + W.x2) / 2, M.vault + 9, (W.z + W.z2 + 3) / 2); q[2].set(W.x2, M.vault + 9.3, W.z2 + 3.6); q[3].set(W.x2, M.vault + 4.6, W.z2 + 0.55); q[4].set(W.x2, M.vault - 6, W.z2 + 0.45); q[5].set(W.x2 + wob * 0.2, 9, W.z2 + 0.5); }
        q[6].set(B.x + (k === 2 && W.x2 > 0 ? 7 : -7), B.y + 2, B.z - 6);
      };
      const kind = s < 2 ? 0 : s < 4 ? 1 : 2; if (kind !== this.laid.k || s === 0 && R.t < dt * 1.5) { if (s > 0 && this.laid.k >= 0) { this.laid.from = this.laid.now.map(v => v.clone()); this.laid.t = 0; } else this.laid.t = 9; this.laid.k = kind; }
      this.laid.t += dt; lay(kind); const e = sm(this.laid.t / 0.45); if (e < 1) for (let i = 0; i < 7; i++) q[i].lerpVectors(this.laid.from[i], q[i], e); for (let i = 0; i < 7; i++) this.laid.now[i].copy(q[i]); const v = q.slice(0, 7);
      this.line(ROW.seam, (u, o) => this.through(v, u, o), u => mix1(1.45, 2.1, u) * (s < 1 ? sm(R.t * 2 + 0.3) : 1) * breathe(u, 3), (_u, c, o) => { /* The outer side of the arch, all the way over. */ if (kind === 2) { o.set(0, Math.max(0, c.y - M.vault + 4), (c.z - W.z2 - 7) * 1.6); return; } o.set(px - c.x, py + 1.2 - c.y, pz + 1 - c.z).multiplyScalar(0.12).add(this.w.set(0, kind ? 0.05 : 0.5, 0.9)); }); this.dress(ROW.seam, 0.15, 0, 1 + g.seamed);
    } else this.hideRow(ROW.seam);

    // --- the ninth, on himself ---
    if (R?.id === 'gorge' && R.step >= 6 || g.phase === 'won' && g.pt < 5) { const k = R ? (R.step === 6 ? sm(R.t / 2.2) : 1) : 1 - sm((g.pt - 2.8) / 2), m = headOf(F), r = mix1(13, 4.3, k); this.slide[ROW.ninth] += dt * 9 * (1 - k * 0.8); this.line(ROW.ninth, (u, o) => { const an = u * 2.3 * TAU + t * (1 - k); o.set(m.x + Math.sin(an) * r * (1 - 0.1 * u), m.y - 7.5 + u * 3 - (1 - k) * 6, m.z - 2 + Math.cos(an) * r * 0.9); }, u => 1.7 * (u < 0.06 ? u / 0.06 : u > 0.94 ? (1 - u) / 0.06 : 1), (_u, c, o) => o.set(c.x - m.x, 0.3, c.z - m.z)); this.dress(ROW.ninth, 0, 0); } else this.hideRow(ROW.ninth);
    /* Only the lengths that are there are drawn. */ let n0 = 0; for (let r = 0; r < ROWS; r++) if (this.seen[r]) { this.rows.array[n0] = r; for (let k = 0; k < 4; k++) this.looks.array[n0 * 4 + k] = this.look[r * 4 + k]; n0++; } (this.root.geometry as InstancedBufferGeometry).instanceCount = Math.max(1, n0); this.tex.needsUpdate = this.looks.needsUpdate = this.rows.needsUpdate = true; void this.lashed; void this.gone; void this.o; void this.q;
  }

  // ---- the hide ----
  private hide(): MeshStandardNodeMaterial {
    void loadScans(); const m = new MeshStandardNodeMaterial({ roughness: 0.5 }), tex = this.tex, row = attribute('tRow', 'float'), look = attribute('tLook', 'vec4'), rgb = (h: number) => uniform(new Color(h)) as N;
    const vN = varying(vec3(0)) as N, vT = varying(vec3(0)) as N, vS = varying(vec4(0)) as N, vL = varying(look) as N, vP = varying(vec3(0)) as N;
    m.positionNode = Fn(() => {
      const g = attribute('position', 'vec3'), i = g.x.toInt(), y = row.toInt().mul(2), at = (k: N, j: number) => textureLoad(tex, ivec2(k, y.add(j))), A = at(i, 0).toVar(), B = at(i, 1).toVar(), p0 = at(max(i.sub(1), 0), 0).xyz, p1 = at(T.min(i.add(1), S - 1), 0).xyz, t = normalize(p1.sub(p0).add(vec3(0, 1e-5, 0))).toVar(), up = normalize(B.xyz.add(vec3(0, 1e-6, 0))).toVar(), sd = normalize(cross(t, up)).toVar(), a = g.y, c = cos(a), s = sin(a), sq = mix(float(1), max(abs(c), abs(s)).reciprocal().mul(0.93), look.x);
      const x = c.mul(sq).mul(mix(float(1), float(1.12), look.x)), z = s.mul(sq).mul(look.w), r = A.w; vN.assign(normalize(up.mul(c.mul(mix(float(1), look.w, 0))).mul(1).add(sd.mul(s)))); const n2 = mix(vec2(c, s), vec2(c.sign().mul(T.pow(abs(c), 0.4)), s.sign().mul(T.pow(abs(s), 0.4))), look.x);
      // Angle 0 is his back. For what is walked on, the back is the top.
      vN.assign(normalize(up.mul(n2.x).add(sd.mul(n2.y)))); vT.assign(t); vS.assign(vec4(B.w, a, r, row)); const p = A.xyz.add(up.mul(c.mul(sq).mul(look.w)).add(sd.mul(s.mul(sq).mul(mix(float(1), float(1.12), look.x)))).mul(r)).toVar(); void x; void z; vP.assign(p); return p;
    })();
    const s = vS.x, a = vS.y, r = vS.z.max(0.2), crust0 = vL.y, open = vL.z, n = normalize(vN).toVar(), t = normalize(vT).toVar(), b = normalize(cross(n, t)).toVar(), back = cos(a).toVar(), belly = smoothstep(-0.45, -0.7, back).toVar();
    // Scales in quincunx, each lying over the next; under him they are broad plates, one behind the other.
    const snare = vS.w.sub(ROW.noose).abs().lessThan(0.5), count = T.select(snare, T.floor(mix(float(12), float(26), this.whip)), float(26)), tile = T.select(snare, mix(float(0.12), float(0.62), this.whip), float(0.62)), uv0 = vec2(a.div(TAU).mul(count), s.div(tile)).toVar();
    const scale = (q: N) => { const h1 = (o: number) => { const w = q.add(vec2(o * 0.5, o * 0.5)), c = floor(w), f = fract(w).sub(0.5), y = f.y.add(0.5), d = vec2(f.x.mul(mix(float(1.05), float(1.75), y)), y.sub(0.36).mul(1.05)).length(); return vec4(smoothstep(0.62, 0.42, d).mul(y.mul(-0.75).add(1)), smoothstep(0.5, 0.62, d), abs(f.x), T.hash(c.x.add(c.y.mul(57.31)).add(vS.w.mul(11)))); }; const A = h1(0).toVar(), B = h1(1).toVar(); return T.select(A.x.greaterThan(B.x), A, B); };
    const plate = (q: N) => { const y = fract(q); return y.mul(-0.8).add(1).mul(smoothstep(0, 0.12, y)); };
    const e = 0.045, H = scale(uv0).toVar(), Hx = scale(uv0.add(vec2(e, 0))).x, Hy = scale(uv0.add(vec2(0, e))).x, bl = plate(uv0.y.mul(0.72)), bly = plate(uv0.y.mul(0.72).add(e)); const far = smoothstep(0.7, 0.18, T.fwidth(uv0.y)).toVar();
    const ridge = H.z.mul(-2).add(1).max(0).pow(3).mul(0.25), hx = mix(Hx.sub(H.x), float(0), belly).mul(far), hy = mix(Hy.sub(H.x), bly.sub(bl), belly).mul(far), h = mix(H.x, bl, belly); void ridge;
    const w3 = (() => { const q = T.pow(abs(n), vec3(4)); return q.div(q.x.add(q.y).add(q.z).max(1e-4)); })(), P = vec3(a.mul(r), s, vS.w.mul(7.3)), slow = mx_noise_float(P.mul(0.2)).mul(0.5).add(0.5).toVar(), fine = mx_noise_float(P.mul(1.9)).toVar(), rock = readScan('marble', vP.mul(vec3(1, 1, 1)).add(vec3(0, 0, 0)), w3, slow, 3.6), lum = dot(rock.c, vec3(0.3, 0.59, 0.11)).toVar();
    // Colour: old bronze and bile, with a chain of dark lozenges down his back, bone under him.
    const zig = abs(fract(s.div(5.2)).sub(0.5)).mul(2), loz = smoothstep(0.12, -0.05, abs(sin(a.mul(0.5))).sub(zig.mul(0.52).add(0.08)).add(fine.mul(0.06))).toVar(), rim = smoothstep(0.16, 0.03, abs(abs(sin(a.mul(0.5))).sub(zig.mul(0.52).add(0.08)))).mul(belly.oneMinus());
    let c = mix(mix(rgb(0x2b3327), rgb(0x5d5c3c), H.w.mul(0.7).add(slow.mul(0.4)).clamp(0, 1)), rgb(0x10130f), loz.mul(0.86)) as N; c = mix(c, rgb(0x9a8a58), rim.mul(0.55)); /* What he crawls on: horn, worn and split, black in the joints, stained by every floor he has lain on. */ const grime = smoothstep(-0.25, 0.5, fine.add(mx_noise_float(P.mul(vec3(2.6, 0.7, 1))).mul(0.8))).toVar(), crease = smoothstep(0.24, 0, fract(uv0.y.mul(0.72))).add(smoothstep(0.9, 1, fract(uv0.y.mul(0.72)))).clamp(0, 1); c = mix(c, mix(mix(rgb(0x3b3426), rgb(0x776a4c), slow), rgb(0x17130f), max(grime.mul(0.72), crease.mul(0.9))).mul(lum.mul(0.9).add(0.45)), belly); c = c.mul(h.mul(0.75).add(0.35)).mul(slow.mul(0.5).add(0.72)); const lip = smoothstep(0.5, 0.85, h).mul(far); c = mix(c, c.mul(1.7), lip.mul(belly.mul(-0.35).add(0.5)));
    // Stone that has grown on him while he held up the roof. It comes away in plates.
    const flute = cos(a.mul(18)).mul(0.5).add(0.5), stoneN = mx_noise_float(P.mul(vec3(0.55, 0.4, 1))).mul(0.6).add(mx_noise_float(P.mul(1.7)).mul(0.28)).add(0.5), k0 = crust0.mul(1.35).sub(0.18), stone = smoothstep(-0.015, 0.015, k0.sub(stoneN)).mul(T.step(0.03, crust0)).toVar(), lipS = smoothstep(0.09, 0, abs(k0.sub(stoneN))).mul(T.step(0.03, crust0)).mul(T.step(crust0, 0.985)), drum = smoothstep(0.03, 0.0, abs(fract(s.div(3.4)).sub(0.5)).mul(-1).add(0.5)).toVar();
    c = mix(c, mix(rgb(0x5d5a55), rgb(0xb3aa9a), lum.mul(0.55).add(slow.mul(0.3))).mul(flute.mul(0.5).add(0.5)).mul(drum.mul(-0.7).add(1)), stone); c = mix(c, vec3(0.012), lipS.mul(stone.oneMinus()).mul(0.9)); c = mix(c, rgb(0xcfc6b4), lipS.mul(stone).mul(0.5));
    // Where he has been cut. Lips of hide drawn back, and wet red under them.
    const many = T.step(0.02, open), slit = open.greaterThan(1), wander = mx_noise_float(vec3(s.mul(0.9), 3, vS.w)).mul(0.16), line = abs(sin(a.sub(wander).mul(0.5))).mul(r).mul(2), one = smoothstep(0.62, 0.2, line).mul(smoothstep(0, 0.4, open.sub(1))), cell = floor(s.div(1.7)), at = T.hash(cell.add(vS.w.mul(17))), hit = T.step(at, open.mul(0.75)), ang = T.hash(cell.add(91)).sub(0.5).mul(2.2), gu = fract(s.div(1.7)).sub(0.5).mul(1.7), gv = T.mod(a.sub(ang).add(Math.PI), TAU).sub(Math.PI).mul(r), gt = T.hash(cell.add(37)).sub(0.5).mul(1.6), gl = gv.add(gu.mul(gt)), gw = abs(gu.sub(gv.mul(gt)).add(wander.mul(0.45)).add(gl.mul(gl).mul(0.1))), gape = float(0.17).mul(gl.div(1.35).pow(2).oneMinus()).add(mx_noise_float(vec3(s.mul(6), a.mul(9), 1)).mul(0.035)), gash = smoothstep(gape, gape.sub(0.12), gw).mul(T.step(0.02, gape)).mul(smoothstep(0.85, 0.7, abs(gu))).mul(hit), wound = T.select(slit, one, gash).mul(many).mul(stone.oneMinus()).toVar(), flesh = smoothstep(0.35, 0.8, wound).toVar();
    c = mix(c, mix(rgb(0x2a0305), rgb(0x8f1812), fine.mul(0.5).add(0.5)), flesh); c = mix(c, rgb(0xb9a184), smoothstep(0.1, 0.3, wound).mul(flesh.oneMinus()).mul(0.7));
    const g = t.mul(hy.mul(-9)).add(b.mul(hx.mul(9))).mul(stone.oneMinus()).mul(flesh.oneMinus()), gs = rock.g.mul(0.9).add(b.mul(sin(a.mul(18)).mul(0.42))).mul(stone), bent = normalize(n.sub(g.mul(0.42)).sub(gs.sub(n.mul(dot(gs, n))).mul(0.8)).add(t.mul(lipS.mul(0.35)))); m.normalNode = transformNormalToView(bent); m.colorNode = c;
    m.roughnessNode = mix(mix(mix(float(0.62), float(0.34), lip.mul(belly.oneMinus())).add(belly.mul(0.2)), float(0.92), stone), float(0.16), flesh); m.aoNode = mix(h.mul(0.6).add(0.4), float(1), stone); m.metalnessNode = float(0);
    m.emissiveNode = rgb(0x7a0a04).mul(flesh).mul(sin(this.clock.mul(5).add(s)).mul(0.12).add(0.26)); m.maskNode = vS.z.greaterThan(0.015); m.name = 'minos:hide'; return m;
  }
}
export const minosTail = (g: Minos): MinosPart => new Tail(g);
