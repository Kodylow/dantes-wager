import { type BufferGeometry, type MeshStandardMaterial, Vector3 } from 'three/webgpu';
import { mourner } from '../../assets/throng.ts';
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
  for (let i = 0; i < 26; i++) { const a = i * 2.4, up = 0.25 + (i % 7) / 7, p = [head.clone().add(V(Math.cos(a) * 0.09, 0.08, Math.sin(a) * 0.09 + 0.03))]; for (let j = 1; j <= 5; j++) { const t = j / 5; p.push(head.clone().add(V(Math.cos(a + t * 1.1) * (0.1 + t * 0.4), 0.1 + t * 0.5 * up + Math.sin(t * 7 + i) * 0.05, Math.sin(a + t * 1.1) * (0.1 + t * 0.32) + 0.04))); } for (let j = 0; j < 5; j++) b.bar(p[j], p[j + 1], 0.024 - j * 0.003, 0.022 - j * 0.003, 0x4a7d40, 0.75 + (j % 2) * 0.35, 5); blob(b, p[5], 0.028, 0.02, 0.032, 0x5f9a4e, 1, 6); }
  for (let g = 0; g < 2; g++) for (let i = 0; i < 22; i++) { const q = (u: number) => { const a = u / 22 * Math.PI * 2; return V(Math.cos(a) * 0.27, 0.94 + g * 0.09 + Math.sin(a * 3 + g * 2) * 0.05, Math.sin(a) * 0.23); }; b.bar(q(i), q(i + 1), 0.035, 0.035, 0x4a7d40, 0.65 + (i % 2) * 0.4, 5); }
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.13, a = V(x, 0.95 - fbm(i, 2, 1) * 0.3, 0.2), c = V(x * 1.7, 0.05 + noise(i, 3, 3) * 0.3, 0.55 + noise(i, 1, 9) * 0.4), d = V(x * 1.7 + 0.12, 0.3, 0.5); b.tri(a, c, d, 0x3a1a18, 0.9); b.tri(d, c, a, 0x3a1a18, 0.9); }
  return b.geometry(true);
}

/** The same three where the sculpted mourners have loaded: a torn, soaked robe and a hood with no face in it, only the serpents that come out. `cloth` and `snakes` are two shapes for two materials. */
export function erinys(seed: number): { cloth: BufferGeometry; paint: MeshStandardMaterial; snakes: BufferGeometry } | null {
  const m = mourner((['lifted', 'grieving', 'lifted'] as const)[seed]); if (!m) return null; const a = m.geometry.getAttribute('position'), dark = m.geometry.getAttribute('color'), b = new Soup(), p = V(0, 0, 0);
  // The hollow of the hood is painted black. Its middle is where they come from, and the way it opens is where they go.
  const mouth = V(0, 0, 0); let n = 0; for (let i = 0; i < a.count; i++) if (dark.getX(i) < 0.3 && a.getY(i) > 1.3) { mouth.add(p.fromBufferAttribute(a, i)); n++; } mouth.divideScalar(Math.max(1, n));
  const girth = (y: number, w: number) => { let r = 0.12; for (let i = 0; i < a.count; i += 2) { p.fromBufferAttribute(a, i); if (Math.abs(p.y - y) > 0.05) continue; const q = Math.atan2(p.z, p.x); if (Math.cos(q - w) > 0.93) r = Math.max(r, Math.hypot(p.x, p.z)); } return r; };
  const coil = (path: (u: number) => Vector3, thick: (u: number) => number, steps: number, tone: number) => { let was = path(0); for (let j = 1; j <= steps; j++) { const now = path(j / steps); b.bar(was, now, thick((j - 1) / steps), thick(j / steps), j % 3 ? 0x3f8a35 : 0x16331a, tone * (0.8 + (j % 2) * 0.3), 7); was = now; } };
  for (let i = 0; i < 24; i++) {
    const w = i * 2.39996, wide = 0.3 + 0.7 * Math.sqrt((i + 0.5) / 24), out = V(Math.cos(w) * wide * 1.15, Math.sin(w) * wide * 0.8 + 0.12, -0.8 + 0.6 * wide).normalize(), side = V(-out.y, out.x, 0.3).normalize(), up = out.clone().cross(side), long = 0.42 + noise(i, seed, 3) * 0.5, k = noise(i, 7, seed) * 6;
    const path = (u: number) => mouth.clone().addScaledVector(out, long * u).addScaledVector(side, Math.sin(u * 9 + k) * 0.1 * u ** 0.7).addScaledVector(up, Math.cos(u * 8 + k * 1.7) * 0.1 * u ** 0.7).add(V(0, (noise(i, 5, 5) - 0.62) * 0.7 * u * u, 0));
    coil(path, u => 0.036 * (0.75 + Math.sin(u * 2.6) * 0.35) * (1 - u * 0.62), 20, 0.9); const e = path(1), d = e.clone().sub(path(0.95)).normalize(); b.bar(e.clone().addScaledVector(d, -0.015), e.clone().addScaledVector(d, 0.03), 0.017, 0.036, 0x3d5c30, 1, 7); b.bar(e.clone().addScaledVector(d, 0.03), e.clone().addScaledVector(d, 0.1), 0.036, 0.012, 0x3d5c30, 1, 7);
  }
  // "Girt with the greenest hydras" (9.40).
  const waist = Array.from({ length: 48 }, (_, i) => girth(1.02, i / 48 * Math.PI * 2)); for (let g = 0; g < 3; g++) coil(u => { const w = u * Math.PI * 2 + g * 2.1, r = waist[Math.round((w / (Math.PI * 2)) * 48) % 48] + 0.012; return V(Math.cos(w) * r, 1.02 + (g - 1) * 0.055 + Math.sin(w * 3 + g * 2) * 0.04, Math.sin(w) * r); }, () => 0.031, 64, 1);
  return { cloth: m.geometry, paint: m.paint, snakes: b.geometry(true) };
}
