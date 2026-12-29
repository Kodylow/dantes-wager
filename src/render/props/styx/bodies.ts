import { type BufferGeometry, Vector3 } from 'three/webgpu';
import { fbm, noise, Soup, V } from './build.ts';

/** Figures built from cloth and shadow. Nobody here has a face. All look along -Z. */
export function blob(b: Soup, c: Vector3, rx: number, ry: number, rz: number, col: number | ((n: Vector3) => [number, number]), k = 1, seg = 9, rough = 0.12) {
  const P = (i: number, j: number) => { const a = i / seg * Math.PI * 2, e = j / (seg - 2) * Math.PI, n = V(Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)), s = 1 + (noise(n.x * 2.2 + c.x * 7, n.y * 2.2 + c.y * 5, n.z * 2.2) - 0.5) * 2 * rough; return { n, p: V(c.x + n.x * rx * s, c.y + n.y * ry * s, c.z + n.z * rz * s) }; };
  for (let i = 0; i < seg; i++) for (let j = 0; j < seg - 2; j++) { const q = P(i, j), r = P(i + 1, j), s = P(i + 1, j + 1), t = P(i, j + 1), [cc, kk] = typeof col === 'number' ? [col, k] : col(q.n.clone().add(s.n).multiplyScalar(0.5)); if (j) b.tri(q.p, r.p, s.p, cc, kk); if (j < seg - 3) b.tri(q.p, s.p, t.p, cc, kk); }
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** A hooded, draped figure `h` tall. `hands` are where each hand is, in its own space. */
export function draped(b: Soup, h: number, col: number, hands: [Vector3, Vector3], o: { folds?: number; flare?: number; hood?: boolean; seed?: number; stoop?: number; sleeve?: number } = {}) {
  const s = h / 1.8, { folds = 11, flare = 1, hood = true, seed = 0, stoop = 0, sleeve = 0.105 } = o, N = 44, M = 20, prof = [[0, 0.37 * flare], [0.12, 0.33 * flare], [0.45, 0.25], [0.95, 0.2], [1.18, 0.23], [1.36, 0.25], [1.46, 0.17], [1.52, 0.085]];
  const rad = (y: number) => { let i = 0; while (i < prof.length - 2 && prof[i + 1][0] < y) i++; const [a, r] = prof[i], [c, q] = prof[i + 1]; return lerp(r, q, (y - a) / (c - a)); };
  const lean = (y: number) => -stoop * Math.max(0, y - 0.9) ** 2;
  const at = (i: number, j: number) => { const y = j / M * 1.52, a = i / N * Math.PI * 2, d = Math.max(0, 1 - y / 1.5), w = Math.sin(a * folds + Math.sin(y * 2.4 + seed) * 1.3 + seed) * 0.5 + Math.sin(a * 5 + y * 3 + seed * 2) * 0.5, r = rad(y) * (1 + w * (0.05 + d * 0.13)); return { p: V(Math.cos(a) * r * 1.12 * s, (y + (j === 0 ? w * 0.02 : 0)) * s, (Math.sin(a) * r * 0.86 + lean(y)) * s), w }; };
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = at(i, j), c = at(i + 1, j), d = at(i + 1, j + 1), e = at(i, j + 1), k = 0.72 + (a.w + d.w) * 0.17; b.tri(d.p, c.p, a.p, col, k); b.tri(e.p, d.p, a.p, col, k); }
  const head = V(0, 1.62 * s, (lean(1.62) - 0.03) * s);
  if (hood) { blob(b, head, 0.155 * s, 0.2 * s, 0.18 * s, n => n.z < -0.55 && n.y < 0.5 && n.y > -0.75 ? [0x050406, 1] : [col, 0.62 + n.y * 0.28], 1, 14, 0.1); blob(b, V(0, 1.45 * s, head.z + 0.03 * s), 0.22 * s, 0.1 * s, 0.19 * s, col, 0.66, 12, 0.22); }
  else blob(b, head, 0.115 * s, 0.155 * s, 0.13 * s, col, 0.6, 10);
  hands.forEach((hand, i) => { const sd = i ? 1 : -1, sh = V(sd * 0.21 * s, 1.38 * s, lean(1.38) * s), H = hand.clone().multiplyScalar(s), el = sh.clone().lerp(H, 0.5).add(V(sd * 0.07 * s, -0.07 * s, 0.03 * s)); b.bar(sh, el, 0.085 * s, 0.075 * s, col, 0.74, 8); b.bar(el, H, 0.078 * s, sleeve * s, col, 0.7, 8); blob(b, H.clone().add(H.clone().sub(el).normalize().multiplyScalar(0.05 * s)), 0.04 * s, 0.045 * s, 0.05 * s, 0x8f8275, 0.8, 7); });
  return head;
}
/** One of the people mud-besprent (7.110), cut off at the waist by the water. */
export function shade(kind: number): BufferGeometry {
  const b = new Soup(), c = 0x8a7a6c, limb = (a: Vector3, m: Vector3, z: Vector3, r = 0.078) => { b.bar(a, m, r * 1.15, r * 0.85, c, 0.8, 6); b.bar(m, z, r * 0.85, r * 0.6, c, 0.72, 6); for (const q of [-1, 0, 1]) b.bar(z, z.clone().add(z.clone().sub(m).normalize().multiplyScalar(0.13)).add(V(q * 0.045, 0, 0)), 0.02, 0.008, c, 0.6, 3); };
  const bend = [-0.42, -0.2, -0.12, -0.5][kind], ch = V(0, 0.86, bend);
  blob(b, V(0, 0.02, 0), 0.185, 0.3, 0.14, c, 0.6, 10, 0.1); blob(b, V(0, 0.34, bend * 0.28), 0.155, 0.24, 0.115, c, 0.7, 10, 0.1); blob(b, V(0, 0.7, bend * 0.8), 0.205, 0.24, 0.145, c, 0.82, 11, 0.12); for (const q of [-1, 1]) { blob(b, V(q * 0.21, 0.85, bend), 0.085, 0.085, 0.085, c, 0.85, 7); b.bar(V(q * 0.19, 0.87, bend), V(0, 0.95, bend - 0.04), 0.06, 0.07, c, 0.75, 6); }
  for (let i = 0; i < 5; i++) { const y = lerp(0.36, 0.8, i / 4), z = lerp(0.25, 1, i / 4) * bend; b.bar(V(-0.155, y, z + 0.03), V(0, y + 0.03, z + 0.165), 0.017, 0.017, c, 1, 3); b.bar(V(0.155, y, z + 0.03), V(0, y + 0.03, z + 0.165), 0.017, 0.017, c, 1, 3); }
  const hd = [V(0.03, 1.06, bend - 0.17), V(-0.05, 1.12, bend + 0.03), V(0, 0.99, bend - 0.17), V(0, 1.03, bend - 0.2)][kind];
  b.bar(ch, hd, 0.07, 0.06, c, 0.6, 7); blob(b, hd, 0.095, 0.125, 0.115, n => n.z > -0.3 || n.y > 0.35 ? [0x1c1716, 0.9 + n.y * 0.4] : [c, 0.42], 1, 9, 0.16);
  const L = V(-0.23, 0.86, bend), R = V(0.23, 0.86, bend);
  if (kind === 0) { limb(L, V(-0.36, 0.95, bend - 0.32), V(-0.16, 1.12, bend - 0.62)); limb(R, V(0.4, 1.22, bend - 0.12), V(0.22, 1.42, bend - 0.42)); }
  else if (kind === 1) { limb(L, V(-0.42, 1.18, bend - 0.05), V(-0.25, 1.55, bend - 0.12)); limb(R, V(0.45, 0.72, bend - 0.2), V(0.28, 0.75, bend - 0.55)); }
  else if (kind === 2) { limb(L, V(-0.28, 0.52, bend + 0.02), V(-0.1, 0.3, bend - 0.13)); limb(R, V(0.28, 0.52, bend + 0.02), V(0.1, 0.33, bend - 0.15)); }
  else { limb(L, V(-0.3, 0.7, bend - 0.35), V(-0.1, 0.95, bend - 0.7)); limb(R, V(0.33, 0.74, bend - 0.34), V(0.14, 0.88, bend - 0.72)); }
  return b.geometry(true);
}
/** One of the thousand: a broken outline and two coals. */
export function fallen(): BufferGeometry {
  const b = new Soup(), d = 0x0b0708, e = 0x4a150c;
  b.bar(V(0, 0, 0), V(0, 1.35, -0.1), 0.34, 0.24, d, 1, 6); b.bar(V(0, 1.3, -0.1), V(0, 1.9, -0.3), 0.17, 0.12, d, 1, 6);
  for (const s of [-1, 1]) {
    b.bar(V(s * 0.2, 1.4, -0.05), V(s * 0.75, 1.9, 0.1), 0.07, 0.04, e, 1, 4); const w = [V(s * 0.2, 1.35, 0), V(s * 0.75, 1.95, 0.1), V(s * 1.35, 1.5, 0.15), V(s * 0.95, 1.2, 0.1), V(s * 1.05, 0.7, 0.12), V(s * 0.6, 0.85, 0.06), V(s * 0.45, 0.2, 0.05)];
    for (let i = 1; i < w.length - 1; i++) { b.tri(w[0], w[i], w[i + 1], d); b.tri(w[i + 1], w[i], w[0], d); }
    b.bar(V(s * 0.08, 1.92, -0.25), V(s * 0.2, 2.25, -0.12), 0.045, 0.01, e, 1, 4); b.box(b0, s * 0.055, 1.83, -0.45, 0.028, 0.02, 0.02, 0xff7a2a, 2.6); b.bar(V(s * 0.24, 1.35, -0.1), V(s * 0.4, 0.75, -0.42), 0.075, 0.04, d, 1, 4);
  }
  return b.geometry();
}
import { ID as b0 } from './build.ts';
/** An Erinys (9.37–42): rent robe, arms at her own breast or flung up, hydras for a girdle and snakes for hair. */
export function fury(seed: number): BufferGeometry {
  const b = new Soup(), hands: [Vector3, Vector3] = seed === 0 ? [V(-0.75, 2.02, -0.25), V(0.12, 1.22, -0.3)] : seed === 1 ? [V(-0.7, 2.1, -0.2), V(0.72, 2.15, -0.2)] : [V(-0.1, 1.24, -0.3), V(0.16, 1.62, -0.24)];
  const head = draped(b, 1.8, 0x2e1412, hands, { hood: false, sleeve: 0.055, folds: 9, flare: 1.35, seed: seed * 3 + 1, stoop: 0.14 });
  blob(b, head, 0.12, 0.16, 0.14, n => n.z < -0.4 ? [0x060304, 1] : [0x2a1c18, 0.8], 1, 10);
  for (let i = 0; i < 26; i++) { const a = i * 2.4, up = 0.25 + (i % 7) / 7, p = [head.clone().add(V(Math.cos(a) * 0.09, 0.08, Math.sin(a) * 0.09 + 0.03))]; for (let j = 1; j <= 5; j++) { const t = j / 5; p.push(head.clone().add(V(Math.cos(a + t * 1.1) * (0.1 + t * 0.4), 0.1 + t * 0.5 * up + Math.sin(t * 7 + i) * 0.05, Math.sin(a + t * 1.1) * (0.1 + t * 0.32) + 0.04))); } for (let j = 0; j < 5; j++) b.bar(p[j], p[j + 1], 0.024 - j * 0.003, 0.022 - j * 0.003, 0x86c46a, 0.75 + (j % 2) * 0.35, 5); blob(b, p[5], 0.028, 0.02, 0.032, 0xa5e07c, 1, 6); }
  for (let g = 0; g < 2; g++) for (let i = 0; i < 22; i++) { const q = (u: number) => { const a = u / 22 * Math.PI * 2; return V(Math.cos(a) * 0.27, 0.94 + g * 0.09 + Math.sin(a * 3 + g * 2) * 0.05, Math.sin(a) * 0.23); }; b.bar(q(i), q(i + 1), 0.035, 0.035, 0x86c46a, 0.65 + (i % 2) * 0.4, 5); }
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.13, a = V(x, 0.95 - fbm(i, 2, 1) * 0.3, 0.2), c = V(x * 1.7, 0.05 + noise(i, 3, 3) * 0.3, 0.55 + noise(i, 1, 9) * 0.4), d = V(x * 1.7 + 0.12, 0.3, 0.5); b.tri(a, c, d, 0x3a1a18, 0.9); b.tri(d, c, a, 0x3a1a18, 0.9); }
  return b.geometry(true);
}
