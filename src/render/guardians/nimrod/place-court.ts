import { BufferAttribute, Group, Vector3, Vector4, type Mesh } from 'three/webgpu';
import type { Nimrod } from '../../../sim/guardians/nimrod.ts';
import type { GuardianEvent } from '../../../sim/guardians/types.ts';
import { rng } from '../../../sim/math.ts';
import { FLAGS, KEPT, N } from '../../../sim/guardians/nimrod/plan.ts';
import { BRICK, burnt, CORE, FLAG, Mason, now, put, STONE, T, turn, wob, type Q } from './place-stuff.ts';
import type { Spray } from './place-spray.ts';
const { attribute, cos, float, max, mix, normalize, select, sin, smoothstep, uniformArray, vec3 } = T, C = N.court;

/** Things that never move: `iA` is place and turn, `iB` size, a number of its own, how it leans. */
export function still(name: string, deep?: number, dim?: number) {
  return burnt(() => { const A = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'), pos = attribute('position', 'vec3').mul(vec3(B.x, B.y, B.x)), a = A.w, up = vec3(0, 1, 0), lean = vec3(cos(B.z.mul(40)), 0, sin(B.z.mul(40))), f = (v: Q) => turn(turn(v, up, a), lean, B.w); return { pos: f(pos).add(A.xyz), X: f(vec3(1, 0, 0)), Y: f(up), P: pos, seed: B.z }; }, { name, deep, dim, thin: true });
}
/** Cuts a rectangle into the cells of scattered points. */
function cells(w: number, d: number, pts: number[][]) {
  return pts.map((p, i) => { let o = [[-w, -d], [w, -d], [w, d], [-w, d]]; pts.forEach((q, j) => { if (i === j) return; const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, nx = q[0] - p[0], nz = q[1] - p[1], s = (a: number[]) => (a[0] - mx) * nx + (a[1] - mz) * nz, r: number[][] = []; o.forEach((a, k) => { const b = o[(k + 1) % o.length], sa = s(a), sb = s(b); if (sa <= 0) r.push(a); if (sa * sb < 0) { const t = sa / (sa - sb); r.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); o = r; }); return o; }).filter(o => o.length > 2);
}
/** The floor he breaks: every flag already cut into the pieces it will come apart in, fitted so that nothing shows until he strikes. */
function flags() {
  const M = new Mason(31), rim: number[] = [], own: number[] = [], V = (x: number, y: number, z: number) => new Vector3(x, y, z);
  FLAGS.forEach((f, n) => {
    const r = rng(700 + n * 37), W = C.w / 2, D = C.d / 2, pts: number[][] = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) pts.push([(i + 0.5 + (r() - 0.5) * 0.85) * C.w / 4 - W, (j + 0.5 + (r() - 0.5) * 0.85) * C.d / 3 - D]);
    for (const cell of cells(W, D, pts)) {
      const o: number[][] = []; cell.forEach((a, k) => { const b = cell[(k + 1) % cell.length], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.85)); for (let j = 0; j < m; j++) o.push([a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m]); });
      const w = o.map(([x, z]) => { const e = Math.min(1, (W - Math.abs(x)) * 1.5, (D - Math.abs(z)) * 1.5), k = Math.max(0, e); return [x + (wob(x * 0.9 + n * 7, 1, z * 0.9) * 0.42 + wob(x * 3 + n, 2, z * 3) * 0.1) * k, z + (wob(x * 0.9, 5 + n, z * 0.9) * 0.42 + wob(x * 3, 9 + n, z * 3) * 0.1) * k]; });
      let cx = 0, cz = 0; for (const q of w) { cx += q[0]; cz += q[1]; } cx /= w.length; cz /= w.length; const split = 1.9 + r() * 1, k = w.length;
      const at = ([x, z]: number[], y: number, s = 1) => { const g = Math.min(W - Math.abs(x), D - Math.abs(z)), lap = Math.max(0, 0.05 - Math.max(0, g)) ; return V(f.p.x + cx + (x - cx) * s - Math.sign(x) * (W - Math.abs(x) < 0.02 ? 0.045 : 0), y - (y === 0 ? lap * 0.9 + Math.abs(wob(x * 1.3, n, z * 1.3)) * 0.018 : 0), f.p.z + cz + (z - cz) * s - Math.sign(z) * (D - Math.abs(z) < 0.02 ? 0.045 : 0)); };
      const face = (a: Vector3, b: Vector3, c: Vector3, e: number[], mat: number, ao: number[]) => { M.tri(a, b, c, mat, ao, [0, 0, 0], mat === FLAG ? V(0, 1, 0) : undefined); rim.push(...e); own.push(f.p.x, f.p.z, n, f.p.x, f.p.z, n, f.p.x, f.p.z, n); }, one = [1, 1, 1], s1 = r();
      for (let i = 0; i < k; i++) { const a = w[i], b = w[(i + 1) % k]; face(at([cx, cz], 0), at(b, 0, 0.86), at(a, 0, 0.86), [0, 0, 0], FLAG, one); face(at(a, 0, 0.86), at(b, 0, 0.86), at(b, 0), [0, 0, 1], FLAG, one); face(at(a, 0, 0.86), at(b, 0), at(a, 0), [0, 1, 1], FLAG, one); const lo = -split - wob(a[0], 3, a[1]) * 0.3, lb = -split - wob(b[0], 3, b[1]) * 0.3; face(at(a, 0), at(b, 0), at(b, lb), [0.6, 0.6, 0], CORE, [0.9, 0.9, 0.5]); face(at(a, 0), at(b, lb), at(a, lo), [0.6, 0, 0], CORE, [0.9, 0.5, 0.5]); face(at([cx, cz], -split - 0.5), at(a, lo), at(b, lb), [0, 0, 0], CORE, [0.4, 0.5, 0.5]); }
      M.end(s1); const s2 = r(), half = w.filter((_, i) => i % 3 === 0), hk = half.length;
      for (let i = 0; i < hk; i++) { const a = half[i], b = half[(i + 1) % hk], la = -split - wob(a[0], 3, a[1]) * 0.3 - 0.01, lb = -split - wob(b[0], 3, b[1]) * 0.3 - 0.01, da = -C.thick - Math.abs(wob(a[0] * 0.5, n, a[1] * 0.5)) * 1.6, db = -C.thick - Math.abs(wob(b[0] * 0.5, n, b[1] * 0.5)) * 1.6; face(at(a, la), at(b, lb), at(b, db, 0.93), [0, 0, 0], BRICK, [0.7, 0.7, 0.3]); face(at(a, la), at(b, db, 0.93), at(a, da, 0.93), [0, 0, 0], BRICK, [0.7, 0.3, 0.3]); face(at([cx, cz], -split), at(b, lb), at(a, la), [0, 0, 0], CORE, [0.5, 0.5, 0.5]); face(at([cx, cz], -C.thick - 1.9), at(a, da, 0.93), at(b, db, 0.93), [0, 0, 0], CORE, [0.2, 0.3, 0.3]); }
      M.end(s2);
    }
    // Brick by brick into the next flag's bed: hidden while that one lies there, and the broken edge once it has gone.
    const tag = (from: number) => { for (let i = from; i < M.p.length / 3; i++) { rim.push(0); own.push(f.p.x, f.p.z, n); } };
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = f.c + dx, q = f.r + dz, open = c >= 0 && c < C.cols && q < C.rows && !KEPT.has(`flag${c}${q}`); if (!open) continue; const L = dx ? C.d : C.w, H = dx ? W : D, from = M.p.length / 3; let u = -L / 2 + 0.1;
      const box = (a: number, b: number, y0: number, y1: number, o: number, mat: number) => { const i = H - 0.35, x0 = dx > 0 ? i : dx < 0 ? -H - o : a, x1 = dx > 0 ? H + o : dx < 0 ? -i : b, z0 = dz > 0 ? i : dz < 0 ? -H - o : a, z1 = dz > 0 ? H + o : dz < 0 ? -i : b; M.tread(f.p.x + x0, f.p.x + x1, f.p.z + z0, f.p.z + z1, y0, y1, { mat, bevel: 0, worn: 0.06, step: 9, back: false }); };
      // Deep in the corners and in one or two tongues along the side, so that no hole keeps the shape of its flag; every course lower than the last, so that none is taken for floor.
      const seat = r() * 40, amp = r() < 0.3 ? 0.3 : 1.7 + r() * 1.7; while (u < L / 2 - 0.3) { const b = Math.min(L / 2 - 0.05, u + 0.55 + r() * 0.9), m = (u + b) / L, corner = Math.max(0, Math.abs(m) * 1.55 - 0.55) ** 1.4, O = Math.min(3.9, 0.12 + corner * (1.8 + r() * 0.9) + amp * Math.max(0, wob(u * 0.42 + seat, 3, 7) + 0.1) + r() * 0.35);
        let y = -0.2 - r() * 0.14; for (let j = 0; j < 4; j++) { const h = [0.32, 0.36, 0.55, 1.2 + r() * 1.8][j], k = O * [0.36, 0.7, 1, 0.45][j] + r() * 0.12; box(u + (r() - 0.5) * 0.14, b + (r() - 0.5) * 0.14, y - h, y, k, j === 0 && r() < 0.6 ? STONE : BRICK); y -= h; } u = b; }
      // A torn slab still hanging by its edge.
      for (let q = 0; q < 2; q++) if (r() < 0.6) { const at = M.p.length, a = (r() - 0.5) * L * 0.72, wd = 0.7 + r() * 0.8, l = 1.2 + r() * 1.4, th = 0.5 + r() * 0.75, c1 = Math.cos(th), s1 = Math.sin(th); M.plate([[-wd, l], [wd * 0.7, l * 0.8], [wd, l * 0.3], [wd, 0], [-wd, 0]], -0.6, 0, { mat: r() < 0.5 ? STONE : BRICK, bevel: 0.07, worn: 0.12, step: 0.8 });
        for (let i = at; i < M.p.length; i += 3) for (const [v, o] of [[M.p, 1], [M.n, 0]] as const) { const x = v[i], y = v[i + 1] * c1 - v[i + 2] * s1, z = v[i + 2] * c1 + v[i + 1] * s1, X = dz ? dz * x : dx * z, Z = dz ? dz * z : -dx * x; v[i] = X + o * (f.p.x + (dx ? dx * (H - 0.1) : a)); v[i + 1] = y - o * 0.14; v[i + 2] = Z + o * (f.p.z + (dz ? dz * (D - 0.1) : a)); } M.end(0.4 + r() * 0.2); }
      tag(from); M.end(0.35 + r() * 0.3); if (r() < 0.7) { const at = M.p.length / 3, a = (r() - 0.5) * L * 0.7, y = -C.thick - 0.4; const X = f.p.x + (dx ? dx * (H - 0.3) : a), Z = f.p.z + (dz ? dz * (D - 0.3) : a); M.lump(X - 0.9, X + 0.9, y - 1.6 - r() * 2, y + 1.4, Z - 0.8, Z + 0.8, CORE, 0.5, 1); tag(at); M.end(0.6); }
    }
  });
  if (rim.length !== M.p.length / 3 || own.length !== M.p.length) throw new Error('nimrod: a flag lost count of its points'); const g = M.geometry(); g.setAttribute('aRim', new BufferAttribute(new Float32Array(rim), 1)); g.setAttribute('aOwn', new BufferAttribute(new Float32Array(own), 3)); return g;
}
/** A broken pier of the drowned vaults: courses, the stubs of two arches, a ragged head. */
function pier(arms = true) {
  const M = new Mason(5); let y = -3; for (let i = 0; i < 9; i++) { const h = 3.5 + (i % 3), w = 1.15 + i * 0.14 + (i % 4 === 1 ? 0.3 : 0); M.box(-w, w, y - h, y, -w, w, { mat: i % 4 === 1 ? STONE : BRICK, bevel: 0.14, worn: 0.16, ao: 0.9, step: 3 }); y -= h; }
  if (arms) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i * 0.3, b = a + 0.3, p = (q: number, r: number) => [s * (4.6 - Math.cos(q) * r), -5.4 + Math.sin(q) * r], o = [p(a, 3.4), p(b, 3.4), p(b, 4.3), p(a, 4.3)]; if (i < 3 || s > 0) M.cut(s > 0 ? o.reverse() : o, -0.8, 0.8, { bevel: 0.1, worn: 0.12, step: 9 }); }
  if (!arms) { M.box(-1.1, 0.3, -3.2, 0.6, -1, 0.9, { bevel: 0.16, worn: 0.3 }); M.box(-1, -0.4, 0.5, 2.1, -0.8, 0.3, { bevel: 0.2, worn: 0.25 }); M.box(-3.4, -1, -38, -7.5, -0.9, 0.9, { bevel: 0.2, worn: 0.4 }); M.box(-5.2, -3.2, -38, -10.4, -0.8, 0.8, { bevel: 0.2, worn: 0.4 }); }
  M.lump(-1.5, 1.3, -3.4, -1.2, -1.3, 1.4, CORE, 0.6, 2); M.end(0.4); return M;
}
/** Another of them (Ephialtes himself is in brother.ts), far off in the mist, bound and waist-deep: a tower until one looks twice. */
function other() {
  const M = new Mason(8), rows: [number, number, number, number][] = [[-16, 7.5, 6.5, 0], [-6, 7.6, 6, 0], [0, 8.4, 6, 0], [6, 9.6, 6.4, 0], [11, 11.2, 6.6, 0.4], [14.4, 12.2, 6, 0.6], [16.4, 11, 5, 0.8], [17.6, 7, 4.2, 1.2], [18.4, 3.9, 3.7, 2], [20, 3.7, 4.1, 2.6], [22, 4.2, 4.7, 2.8], [25, 4.5, 4.7, 2.5], [25.6, 5.3, 5.4, 2.5], [27.4, 5.2, 5.3, 2.3], [27.6, 4.3, 4.3, 2.3], [31, 3.4, 3.4, 2.2], [31.2, 2.4, 2.4, 2.2], [34, 1.6, 1.6, 2.2]], K = 10;
  const P = (j: number, i: number) => { const [y, a, b, z] = rows[j], t = i / K * Math.PI * 2, x = Math.sin(t), c = Math.cos(t), k = 1 + wob(x * 2 + y, y * 0.4, c * 2) * 0.1; return new Vector3(x * a * k, y + wob(x * 3, y, c * 3) * 0.3, c * b * k + z); };
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < K; i++) { const a = P(j, i), b = P(j, i + 1), c = P(j + 1, i + 1), d = P(j + 1, i); M.tri(a, b, c, j > 10 ? STONE : BRICK); M.tri(a, c, d, j > 10 ? STONE : BRICK); }
  for (const s of [-1, 1]) { M.lump(s * 9.5 - 3.4, s * 9.5 + 3.4, 3, 16, -1, 5, BRICK, 0.2, 2); M.lump(s * 5.4 - 2.2, s * 5.4 + 2.2, 24.6, 27.4, 0.8, 3.6, STONE, 0.3, 2); M.lump(s * 7.2 - 0.9, s * 7.2 + 0.9, 25.4, 31, 1.2, 3.2, STONE, 0.3, 2); } for (const y of [2, 7, 12]) M.plate(Array.from({ length: 14 }, (_, i) => { const t = -i / 14 * Math.PI * 2; return [Math.cos(t) * 13, Math.sin(t) * 7.4]; }), y, y + 0.9, { mat: STONE }); // the chain, five turns of it
  M.lump(-2.2, 2.2, 15.5, 21.5, 5, 8, BRICK, 0.35, 3); M.end(0.3); return M;
}
/** The lip of the well where it runs back into the dark. It is left open on his left, where the camera stands to see the tower rise. */
function lip() {
  const M = new Mason(12), A = 46, B = 9; const P = (i: number, j: number) => { const a = 1.95 + i / A * (Math.PI * 2 - 2.97), n = wob(a * 6, j * 0.7, 3), y = j === 0 ? 1.5 + n * 3 : j === 1 ? 2 + wob(a * 13, 1, 1) * 2.4 : 2 - (j - 1) ** 1.6 * 2.2 + n, r = j === 0 ? 74 : 45 + (j - 1) * 0.3 + n * 3.4 + wob(a * 21, j, 8) * 1.3; return new Vector3(Math.sin(a) * r, y, Math.cos(a) * r); };
  for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1), m = j > 2 && (i * 7 + j * 3) % 5 < 3 ? BRICK : CORE; M.tri(a, c, b, m); M.tri(a, d, c, m); } M.end(0.7); return M;
}
export class Court {
  root = new Group(); /** Under the floor, and hidden while the tower stands over them. */ private piers: Mesh; private rim: Mesh; private st = FLAGS.map(() => new Vector4(0, 0, -1, 0)); private was = FLAGS.map(() => 0);
  constructor() {
    const U = uniformArray(this.st, 'vec4');
    const mat = burnt(() => {
      const pos = attribute('position', 'vec3'), pc = attribute('aPc', 'vec4'), rim = attribute('aRim', 'float'), own = attribute('aOwn', 'vec3'), S = U.element(own.z.toInt()).toVar(), s = pc.w, k = S.x, give = S.y, age = max(0, S.z.sub(s.mul(0.3))).toVar(), F = vec3(own.x, -2.5, own.y), th = s.mul(6.283), ax = normalize(vec3(cos(th), sin(th.mul(3)).mul(0.5), sin(th))), tilt = normalize(vec3(cos(own.z.mul(2.4)), 0, sin(own.z.mul(2.4))));
      const shake = sin(now.mul(61).add(own.z)).mul(give).mul(0.012), a1 = k.mul(s.sub(0.5)).mul(0.03).add(give.mul(s.sub(0.4)).mul(0.07)).add(age.mul(s.mul(2.6).add(0.7))), a2 = give.mul(0.055).add(shake);
      const d = pos.sub(pc.xyz).mul(float(1).sub(rim.mul(k.mul(0.025).add(give.mul(0.03))))).toVar(), c = pc.xyz.sub(vec3(0, k.mul(s).mul(0.05).add(give.mul(0.25)).add(age.mul(age).mul(6.6)), 0)).add(vec3(cos(th), 0, sin(th)).mul(age.mul(1.5))).toVar(), R = (v: Q) => turn(turn(v, ax, a1), tilt, a2);
      const q = turn(c.sub(F), tilt, a2).add(R(d)).add(F), gone = smoothstep(-75, -70, q.y); return { pos: mix(c, q, gone), X: R(vec3(1, 0, 0)), Y: R(vec3(0, 1, 0)), P: vec3(pos.x.sub(own.x), pos.y, pos.z.sub(own.y)), seed: own.z.add(1), heat: max(S.w.mul(0.75), select(S.z.greaterThan(0), smoothstep(2.6, 0.2, S.z), float(0))), edge: rim.mul(k).mul(0.8) };
    }, { name: 'flags' });
    this.root.add(put(flags(), mat, false));
    const r = rng(4), iA: number[] = [], iB: number[] = []; for (let c = 0; c <= C.cols; c++) for (let q = 0; q <= C.rows; q++) { iA.push(C.x0 + c * C.w + (r() - 0.5), -2.4 - r() * 1.6, C.z0 + q * C.d + (q === 0 ? 0.9 : 0), Math.floor(r() * 4) * Math.PI / 2 + (r() - 0.5) * 0.2); iB.push(0.9 + r() * 0.3, 1, r(), (r() - 0.5) * 0.05); }
    const grey = still('piers', -26, 0.7); this.root.add(this.piers = put(pier().geometry({ iA: { size: 4, data: iA.slice() }, iB: { size: 4, data: iB.slice() } }), grey, false)); iA.length = iB.length = 0;
    for (let i = 0; i < 11; i++) { const a = 2 + (i + r() * 0.9) / 11 * (Math.PI * 2 - 3.2), R = 50 + r() * 6; iA.push(Math.sin(a) * R, 4 + r() ** 3 * 22, Math.cos(a) * R, a); iB.push(1.3 + r() * 1.5, 0.9, r(), (r() - 0.5) * 0.24); }
    this.root.add(this.rim = put(pier(false).geometry({ iA: { size: 4, data: iA }, iB: { size: 4, data: iB } }), grey, false));
    const oA: number[] = [], oB: number[] = []; for (const [a, R, y, z, t] of [[2.02, 82, -3, 1.05, 0.5], [2.62, 104, 2, 1.25, -0.4], [3.3, 92, -6, 1.1, 0.2], [3.95, 116, 4, 1.4, 0.4], [1.55, 112, 2, 1.3, 0.1], [4.85, 118, 3, 1.35, 0.3]]) { oA.push(Math.sin(a) * R, y, Math.cos(a) * R, a + Math.PI + t); oB.push(z, z, h(a), 0.03); }
    this.root.add(put(other().geometry({ iA: { size: 4, data: oA }, iB: { size: 4, data: oB } }), still('others', -30, 0.22), false, false), put(lip().geometry({ iA: { size: 4, data: [0, 0, 0, 0] }, iB: { size: 4, data: [1, 1, 0.3, 0] } }), grey, false));
  }
  event(e: GuardianEvent, g: Nimrod, sp: Spray) {
    if (!(e.what === 'crack' || e.what === 'give' || e.what === 'flag-falls' || e.what === 'slam')) return; const p = g.mine(e.p);
    if (e.what === 'slam') { sp.burst(p.x, 0.3, p.z, { n: 46, up: 8, out: 9, size: 0.34, hot: 0.2, r: 2.4 }); sp.puff(p.x, 0.6, p.z, 7, 3, 4.5); }
    else if (e.what === 'flag-falls') { sp.burst(p.x, -1, p.z, { n: 60, up: 3, out: 3, size: 0.6, hot: 0.8, r: 4.6 }); sp.puff(p.x, 0, p.z, 9, 4.5, 6); } else sp.burst(p.x, 0.1, p.z, { n: 22, up: 3.5, out: 2, size: 0.2, hot: 0.5, r: 4 });
  }
  update(g: Nimrod, dt: number) {
    this.rim.visible = g.tower < 0.3 || g.ruin > 0.6; this.piers.visible = g.tower < 0.3;
    for (let i = 0; i < FLAGS.length; i++) {
      const f = g.flags.get(FLAGS[i].id)!, s = this.st[i], k = 1 - Math.exp(-dt * 26); if (f.k === 1 && this.was[i] === 0) s.w = 1; if (f.k >= 2 && this.was[i] < 2) s.w = 1.3; this.was[i] = f.k;
      s.x += ((f.k ? 1 : 0) - s.x) * k; s.y += ((f.k === 2 ? 1 - f.t / 0.9 * 0.75 : f.k === 3 ? 1 : 0) - s.y) * k; /* What fell comes up again the way it went, and the joints glow where it has grown fast. */ s.z = f.k === 3 ? Math.max(0, s.z) + dt : s.z > 0 ? (n => n > 0 ? n : -1)(Math.min(s.z, 1.7) - dt * 1.1) : -1; if (f.k === 0 && s.z > 0) s.w = 1.6; s.w = f.k === 2 ? 1 : Math.max(f.k === 1 ? 0.1 : 0, s.w - dt * 0.45);
    }
  }
}
const h = (x: number) => { const s = Math.sin(x * 91.7) * 4358.5; return s - Math.floor(s); };
