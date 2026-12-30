/** What fell in the courts, in the same scanned stone as their walls, and the litter along the foot of each inner wall. One piece of stone, one of bronze and one of wood for each court. */
import { BufferAttribute, Euler, Group, Matrix4, Mesh, type Material, Quaternion, Vector3 } from 'three/webgpu';
import { DOWN, GLYPH, H, pol, R, SPURS } from '../../../levels/limbo/castle.ts';
import { bulk, FOOT, RUINS } from '../../../levels/limbo/ruins.ts';
import type { Tick } from '../types.ts';
import { Mass, type Rand, type RGB, rgb, shade, wander } from './mass.ts';
import { barkMat, bronzeMat } from './stone.ts';
import { gaze } from './view.ts';
import { dress } from './walls.ts';

/** Of stone the first number is how open it stands to the air, the second which stone it is: what the walls' material reads (walls.ts). */
const stone = (open: number, id: number): RGB => [open, id % 1, 1];
const BRONZE = rgb(0x6d5436), BARK = rgb(0x4a3b30), rad = (d: number) => d * Math.PI / 180;
const turn = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(s, s, s));
/** A fluted shaft from `y0` to `y1`; `broken` leaves its top a slope of torn stone. */
function shaft(m: Mass, r: number, y0: number, y1: number, id: number, broken: boolean, taper = 0.012) {
  const N = 80, M = Math.max(2, Math.round((y1 - y0) / 0.45)), P = Array.from({ length: M + 1 }, (_, i) => Array.from({ length: N }, (_, j) => {
    const q = j / N * Math.PI * 2, u = i / M, flute = Math.abs(Math.cos(q * 10)) ** 0.7, tear = broken ? (wander(Math.cos(q) * 1.6 + id * 9, id * 31, Math.sin(q) * 1.6) * 0.55 + Math.cos(q + id * 7) * 0.45) * u ** 3 : 0, y = y0 + (y1 - y0) * u + tear, chip = Math.max(0, wander(Math.cos(q) * 3 + id * 5, y * 1.4, Math.sin(q) * 3) - 0.35) * 0.22, d = r * (1 - taper * (y - y0)) * (1 - 0.055 * flute) - chip;
    return [Math.sin(q) * d, y, Math.cos(q) * d, flute];
  })), k = (a: number[]) => stone(0.95 - a[3] * 0.45, id);
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const e = (j + 1) % N, [a, b, c, d] = [P[i][j], P[i][e], P[i + 1][e], P[i + 1][j]]; m.tri(a, b, c, k(a)); m.tri(a, c, d, k(d)); }
  for (const [row, up] of [[P[M], 1], [P[0], -1]] as const) { const mid = [0, row.reduce((n, p) => n + p[1], 0) / N - (broken && up > 0 ? 0.12 : 0), 0]; for (let j = 0; j < N; j++) { const a = row[j], b = row[(j + 1) % N]; if (up > 0) m.tri(mid, a, b, stone(0.9, id)); else m.tri(mid, b, a, stone(0.4, id)); } }
}
/** Six-sided stones with every corner knocked about, in a heap that thins outward. */
function heap(m: Mass, rand: Rand, n: number, w: number, d: number, big: number) {
  for (let i = 0; i < n; i++) {
    const x = (rand() + rand() - 1) * w, z = -FOOT + 0.35 + rand() ** 1.7 * d, near = 1 - (z + FOOT) / (d + 0.5), s = big * (0.22 + rand() ** 3 * 0.78) * (0.55 + near * 0.6), h = [s * (0.6 + rand() * 0.6), s * (0.4 + rand() * 0.4), s * (0.5 + rand() * 0.5)], M = turn(x, h[1] * 0.45 + near * rand() * big * 0.4, z, (rand() - 0.5) * 0.9, rand() * 6.28, (rand() - 0.5) * 0.9);
    const id = rand(), v = Array.from({ length: 8 }, (_, k) => [0, 1, 2].map(a => (k >> a & 1 ? 1 : -1) * h[a] * (0.62 + rand() * 0.38))), q = new Mass(); for (const f of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]) q.quad(v[f[0]], v[f[1]], v[f[2]], v[f[3]], stone(f[0] === 0 && f[1] === 1 ? 0.35 : 0.85, id)); m.lay(q, M);
  }
}

export function ruins(rand: Rand): Group {
  const g = new Group(), courts: { root: Group; y: number }[] = []; g.name = 'limbo:ruins'; const jobs: Promise<unknown>[] = [], stuff = dress('stone'), bark = barkMat(), metal = bronzeMat();
  for (let ring = 1; ring <= 6; ring++) {
    const S = new Mass(), O = new Mass(), B = new Mass(), W = new Mass(true), root = new Group(), y = H[ring], foot = R[ring + 1] + FOOT; root.name = `limbo:ruins${ring}`;
    const stand = (m: Mass, a: number, t = 0) => { const p = pol(a, foot, t, y); return m.at(p.x, p.y, p.z, rad(a)); };
    for (const q of RUINS) if (q.ring === ring) {
      const [w, d, h] = bulk(q), id = (q.a * 0.377) % 1; stand(S, q.a); stand(O, q.a); stand(B, q.a); stand(W, q.a);
      if (q.kind === 'glyph') {
        const m = new Mass(), k = q.size, top = 0.5 * d; for (const [l, r, b, t] of GLYPH[q.ch]) { const n = Math.max(1, Math.round((t - b) * k / 1.3)); for (let i = 0; i < n; i++) m.box(((l + r) / 2) * k - w / 2, (b + (t - b) * (i + 0.5) / n) * k, 0, (r - l) / 2 * k - 0.012, (t - b) / n / 2 * k - 0.012, 0.55, stone(0.9, id + i * 0.31 + l * 0.17), '', 0.05); m.box(((l + r) / 2) * k - w / 2, (b + t) / 2 * k, 0, (r - l) / 2 * k - 0.05, (t - b) / 2 * k - 0.05, 0.5, stone(0.4, id)); }
        S.lay(m, turn(0, -0.55, top - 0.35, -q.tilt, (id - 0.5) * 0.25, (id - 0.4) * 0.3)); heap(S, rand, 26, w * 0.8, 2.6, 0.62);
      } else if (q.kind === 'column') {
        S.box(0, 0.2, 0, 0.95, 0.2, 0.95, stone(0.85, id), 'y', 0.07); O.lathe(0, 0, [[0.9, 0.4], [0.92, 0.5], [0.84, 0.6], [0.8, 0.68]], 28, stone(0.8, id)); shaft(O, 0.76, 0.66, q.h > 7 ? q.h - 0.9 : q.h, id, q.h < 7);
        if (q.h > 7) { O.lathe(0, 0, [[0.7, q.h - 0.92], [0.74, q.h - 0.8], [0.98, q.h - 0.5], [1, q.h - 0.42]], 28, stone(0.7, id)); S.box(0, q.h - 0.21, 0, 1.05, 0.21, 1.05, stone(0.95, id), '', 0.08); }
        for (let i = 0; i < (q.drums ?? 0); i++) { const m = new Mass(), L = 0.8 + rand() * 0.7; shaft(m, 0.72, -L / 2, L / 2, rand(), i % 2 === 0); O.lay(m, i ? turn(1.9 + i * 1.75, 0.66, 0.2 + rand() * 0.5, 0.05, rand() * 0.8 - 0.4, Math.PI / 2) : turn(-1.75, 0.3, 0.55, 0.35, rand() * 3, 0.4)); } heap(S, rand, q.h < 7 ? 22 : 8, 2.4, 1.9, 0.5);
      } else if (q.kind === 'trilithon') {
        for (const e of [-1, 1]) { const n = 4, cut = q.state === 'open' && e > 0 ? 2 : n; for (let i = 0; i < cut; i++) S.box(e * 2.2 + (rand() - 0.5) * 0.08, 0.7 + i * 1.4 - 0.02, (rand() - 0.5) * 0.08, 0.75 - i * 0.02, 0.69, 0.7, stone(i ? 0.9 : 0.7, rand()), '', 0.055); }
        const beam = new Mass(); beam.box(-1.5, 0, 0, 1.5, 0.55, 0.78, stone(0.9, id), '', 0.06); beam.box(1.52, 0.01, 0.02, 1.5, 0.54, 0.76, stone(0.9, id + 0.4), '', 0.06); beam.box(0, 0.68, 0, 3.2, 0.13, 0.95, stone(0.95, id + 0.7), '', 0.06);
        if (q.state === 'whole') S.lay(beam, turn(0, 6.15, 0, 0, 0.02, 0)); else if (q.state === 'fallen') S.lay(beam, turn(0.5, 1.75, 0.75, 0.16, 0.1, 0.52)); heap(S, rand, q.state === 'whole' ? 10 : 34, 3.2, 2.5, 0.75);
      } else if (q.kind === 'limb') {
        // The half of the tree that was cut away lies where it fell.
        const L = q.long, pts = Array.from({ length: 6 }, (_, i) => [-L / 2 + L * i / 5, 0.72 + wander(i * 0.9, 3, 1) * 0.35, wander(i * 0.8, 1, 5) * 0.5]); W.limb(pts, 0.86, 0.4, shade(BARK, 0.95), 41, 5);
        for (let i = 0; i < 9; i++) { const u = 0.3 + 0.7 * i / 8, x = -L / 2 + L * u, e = i % 2 ? 1 : -1, l = 1.4 + rand() * 1.5; W.limb([[x, 0.8, 0], [x + l * 0.5, 1.1 + rand() * 0.7, e * 0.5], [x + l, 1 + rand() * 1.8, e * (0.7 + rand() * 0.5)]], 0.26, 0.07, shade(BARK, 0.85), i * 7.1); }
        for (let i = 0; i < 9; i++) { const f = i / 9 * 6.283, r = 0.35 + 0.3 * (i % 3) / 2; W.limb([[-L / 2 + 0.5, 0.72 + Math.sin(f) * r, Math.cos(f) * r], [-L / 2 - 0.1, 0.72 + Math.sin(f) * r, Math.cos(f) * r], [-L / 2 - 0.5 - rand() * 0.8, 0.72 + Math.sin(f) * r * 1.1, Math.cos(f) * r * 1.1]], 0.27, 0.02, shade(BARK, 1.5), i * 3.7); }
      } else if (q.kind === 'number') {
        // Counters as wide as a cart's wheel, stood on edge against the wall in rows of one more and one more.
        for (let row = 0; row < q.n; row++) for (let i = 0; i < q.n - row; i++) { if (row === q.n - 1 && q.a > 240) continue; const m = new Mass(), r = 0.74; m.lathe(0, 0, [[0, -0.34], [r - 0.07, -0.34], [r, -0.27], [r, 0.27], [r - 0.07, 0.34], [r - 0.2, 0.34], [r - 0.24, 0.27], [0.2, 0.27], [0.17, 0.34], [0, 0.34]], 34, stone(0.9, rand())); O.lay(m, turn((i - (q.n - row - 1) / 2) * 1.5, 0.72 + row * 1.29, -0.55 - row * 0.12, Math.PI / 2 - 0.09, 0, 0)); }
        if (q.a > 240) for (const [x, z, f] of [[2.9, 0.7, 0.1], [-3.4, 1.3, 0.16]]) { const m = new Mass(); m.lathe(0, 0, [[0, -0.34], [0.67, -0.34], [0.74, -0.27], [0.74, 0.27], [0.67, 0.34], [0, 0.34]], 34, stone(0.9, rand())); O.lay(m, turn(x, 0.33, z, f, 0, 0.05)); } heap(S, rand, 14, q.n, 1.8, 0.4);
      } else if (q.kind === 'pipes') {
        for (let i = 0; i < q.n; i++) { const r = 0.4 - i * 0.035, L = 4.2 - i * 0.55, x = (rand() - 0.5) * 2, z = -1.1 + (i % 3) * 0.86, up = i < 3 ? r : 0.98, e = (rand() - 0.5) * 0.3, m = new Mass(); m.lathe(0, 0, [[r * 0.4, -L / 2 - 0.7], [r, -L / 2], [r, L / 2], [r * 0.86, L / 2], [r * 0.86, L / 2 - 1.2], [0, L / 2 - 1.2]], 22, j => shade(BRONZE, j > 2 ? 0.25 : 1)); m.box(0, -L / 2 + 0.55, r * 0.93, r * 0.55, 0.09, 0.1, shade(BRONZE, 0.3)); B.lay(m, turn(x, up, z, 0, e, Math.PI / 2 + (rand() - 0.5) * 0.06)); } heap(S, rand, 12, 4, 1.6, 0.4);
      } else if (q.what === 'compasses') {
        // They lean on the wall with one foot gone into the floor.
        const m = new Mass(); for (const e of [-1, 1]) { m.tube([[e * 0.12, 6.7, 0], [e * 0.85, 3.4, 0], [e * 1.45, 0.7, 0], [e * 1.6, -0.3, 0]], 0.24, 0.05, 10, BRONZE); m.tube([[e * 0.62, 4.45, 0], [e * 0.8, 3.65, 0]], 0.3, 0.29, 12, shade(BRONZE, 1.15)); } m.tube([[-0.98, 2.9, 0], [0, 2.62, 0], [0.98, 2.9, 0]], 0.07, 0.07, 8, shade(BRONZE, 0.9)); { const hub = new Mass(); hub.lathe(0, 0, [[0, -0.3], [0.42, -0.3], [0.46, 0], [0.42, 0.3], [0, 0.3]], 24, shade(BRONZE, 1.1)); m.lay(hub, turn(0, 6.75, 0, Math.PI / 2)); } m.tube([[0, 7.1, 0], [0, 7.7, 0]], 0.13, 0.1, 10, BRONZE); B.lay(m, turn(0, -0.25, 0.75, -0.3, 0.12, 0.1)); heap(S, rand, 16, 2.6, 2, 0.45);
      } else {
        const r = 1.4; S.box(0, 0.35, 0, 1.6, 0.35, 1.6, stone(0.8, id), 'y', 0.1); const ball = Array.from({ length: 23 }, (_, j) => { const f = -Math.PI / 2 + j / 22 * Math.PI; return [Math.cos(f) * r, 0.7 + r + Math.sin(f) * r] as [number, number]; });
        if (q.what === 'cone') O.lathe(0, 0, [[1.45, 0.7], [1.45, 0.8], [0, h]], 40, stone(0.9, id)); else { O.lathe(0, 0, ball, 44, stone(0.85, id)); // what is left of the cylinder that held it, two parts to its three
          for (const [from, arc, up] of [[2.3, 1.9, 2.95], [4.4, 1.1, 1.7]]) { const m = new Mass(); m.lathe(0, 0, [[r + 0.02, 0.7], [r + 0.2, 0.7], [r + 0.2, 0.7 + up], [r + 0.02, 0.7 + up], [r + 0.02, 0.7]], 26, stone(0.8, id + 0.5), from, arc); O.lay(m, new Matrix4()); } }
        heap(S, rand, 14, 2.6, 1.8, 0.45);
      }
    }
    // Litter at the wall's foot, all the way round, thicker in some places than in others.
    for (let a = 0; a < 360; a += 460 / R[ring + 1]) { if (wander(a * 0.11, ring * 7, 0) < -0.25 || SPURS.some(([i, b]) => i === ring && Math.abs(((a - b) % 360 + 540) % 360 - 180) < 3) || Math.abs(((a - DOWN) % 360 + 540) % 360 - 180) < 9) continue; stand(S, a); heap(S, rand, 5 + Math.floor(rand() * 9), 2.6, 1.1, 0.16 + rand() * 0.3); }
    const put = (geo: ReturnType<Mass['build']>, m: Material) => { const o = new Mesh(geo, m); o.castShadow = o.receiveShadow = true; root.add(o); };
    for (const [m, smooth] of [[S, false], [O, true]] as const) if (m.triangles) { const body = m.build(smooth), c = body.getAttribute('color'), four = new Float32Array(c.count * 4); for (let i = 0; i < c.count; i++) four.set([c.getX(i), c.getY(i), 1, 1], i * 4); body.setAttribute('color', new BufferAttribute(four, 4)); jobs.push(stuff.then(m => put(body, m))); }
    if (B.triangles) put(B.build(true), metal); if (W.triangles) { const t = W.build(true); jobs.push(bark.then(m => put(t, m))); }
    g.add(root); courts.push({ root, y });
  }
  const tick: Tick = (_t, _dt, sim, scene) => { const y = scene ? gaze.eye.y : sim.player.p.y; for (const c of courts) c.root.visible = y > c.y - 3 && y < c.y + 24; }; g.userData.tick = tick; g.userData.ready = Promise.all(jobs); return g;
}
