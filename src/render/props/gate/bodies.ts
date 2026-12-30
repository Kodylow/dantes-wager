import { BufferAttribute, BufferGeometry, SphereGeometry, Vector3 } from 'three/webgpu';
import { finish, merge, noise, sheet, tube } from './shape.ts';

/** A starved figure, 1.7 m, facing -Z, with a `limb` attribute (0 trunk, 1-2 legs, 3-4 arms) for the running shader. */
export function wretch(far = false, speck = false): BufferGeometry {
  const parts: BufferGeometry[] = [], tag = (g: BufferGeometry, k: number) => { const f = finish(g, (p, n) => (0.55 + 0.45 * Math.min(1, p.y / 1.1)) * (0.8 + 0.2 * n.y)); f.setAttribute('limb', new BufferAttribute(new Float32Array(f.getAttribute('position').count).fill(k), 1)); parts.push(f); };
  tag(tube([[0, 0.8, 0.02, 0.1], [0, 0.9, 0.02, 0.135], [0, 1.06, 0.01, 0.085], [0, 1.24, -0.03, 0.142], [0, 1.365, -0.035, 0.16], [0, 1.43, -0.05, 0.06], [0, 1.52, -0.08, 0.05]].filter((_, i) => speck ? i === 0 || i === 4 || i === 6 : !far || i % 2 === 0 || i === 3) as [number, number, number, number][], speck ? 3 : far ? 4 : 7), 0);
  const head = new SphereGeometry(0.105, speck ? 3 : far ? 4 : 8, speck ? 2 : far ? 3 : 6); { const q = head.getAttribute('position'); for (let i = 0; i < q.count; i++) { const y = q.getY(i) / 0.105, j = y < 0 ? 1 + y * 0.42 : 1; q.setXYZ(i, q.getX(i) * 0.78 * j, q.getY(i) * 1.2, q.getZ(i) * (y < 0 ? 1 + y * 0.12 : 1.02) - (y < 0 ? 0.012 : 0)); } head.computeVertexNormals(); }
  head.rotateX(-0.35); head.translate(0, 1.585, -0.125); tag(head, 0);
  if (!far) { // Wet hair hanging off the skull, and hands: the two things that stop a body reading as a mannequin.
    for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.5, x = Math.sin(a) * 0.08, z = Math.cos(a) * 0.09; tag(tube([[x * 0.5, 1.69, -0.13 + z * 0.3, 0.035], [x * 1.12, 1.6, -0.1 + z, 0.03], [x * 1.3, 1.44 - (i % 3) * 0.06, -0.06 + z * 1.15, 0.006]], 3), 0); }
    for (const s of [-1, 1]) for (let f = 0; f < 3; f++) tag(tube([[s * 0.19, 0.78, -0.235, 0.016], [s * (0.16 + f * 0.025), 0.71, -0.28 - f * 0.012, 0.011], [s * (0.165 + f * 0.022), 0.655, -0.27 - f * 0.01, 0.004]], 3), s < 0 ? 3 : 4);
  }
  for (const s of [-1, 1]) {
    tag(tube([[s * 0.09, 0.9, 0, 0.085], [s * 0.1, 0.5, -0.05, 0.05], [s * 0.1, 0.44, -0.05, 0.055], [s * 0.1, 0.07, 0.03, 0.032], [s * 0.1, 0.02, -0.13, 0.03]].filter((_, i) => speck ? i === 0 || i === 3 : !far || i !== 2 && i !== 4) as [number, number, number, number][], far ? 3 : 6), s < 0 ? 1 : 2);
    tag(tube([[s * 0.17, 1.38, -0.04, 0.05], [s * 0.23, 1.1, 0.0, 0.036], [s * 0.2, 0.86, -0.16, 0.026], [s * 0.19, 0.77, -0.23, 0.03]].filter((_, i) => speck ? i === 0 || i === 3 : !far || i !== 1) as [number, number, number, number][], far ? 3 : 5), s < 0 ? 3 : 4);
  }
  const g = parts[0], out = new BufferGeometry();
  for (const k of Object.keys(g.attributes)) { const size = g.getAttribute(k).itemSize, a = new Float32Array(parts.reduce((n, p) => n + p.getAttribute(k).count * size, 0)); let o = 0; for (const p of parts) { a.set(p.getAttribute(k).array as Float32Array, o); o += p.getAttribute(k).array.length; } out.setAttribute(k, new BufferAttribute(a, size)); }
  return out;
}
/** Pose a copy of the wretch in stone, for the bodies the Gate is built of. */
export function posed(src: BufferGeometry, r: () => number): BufferGeometry {
  const g = src.clone(), p = g.getAttribute('position'), l = g.getAttribute('limb'), a = [0, r() * 1.8 - 0.6, r() * 1.8 - 0.6, 1 + r() * 2.2, 1 + r() * 2.2], b = [0, -r() * 0.4, r() * 0.4, -r() * 0.7, r() * 0.7], v = new Vector3(), ax = new Vector3(1, 0, 0), az = new Vector3(0, 0, 1), bend = (r() - 0.5) * 0.9;
  for (let i = 0; i < p.count; i++) { const k = l.getX(i), y = k === 0 ? 0 : k < 3 ? 0.9 : 1.38; v.fromBufferAttribute(p, i); v.y -= y; if (k) v.applyAxisAngle(ax, a[k]).applyAxisAngle(az, b[k]); v.y += y; if (v.y > 0.9) { v.y -= 0.9; v.applyAxisAngle(az, bend); v.y += 0.9; } p.setXYZ(i, v.x, v.y, v.z); }
  g.deleteAttribute('normal'); g.deleteAttribute('limb'); g.computeVertexNormals(); return g;
}
/** A colossal hooded figure, 1 unit tall, facing -Z, standing on y = 0. No face: the hood is a hole. */
export function hooded(o: { bow?: number; seed?: number; arms?: boolean; detail?: number } = {}): BufferGeometry {
  const bow = o.bow ?? 0.1, sd = o.seed ?? 0, dt = o.detail ?? 1, R: [number, number][] = [[0, 0.25], [0.12, 0.215], [0.35, 0.165], [0.55, 0.15], [0.68, 0.16], [0.76, 0.15], [0.81, 0.088], [0.84, 0.075]];
  const rad = (y: number) => { for (let i = 1; i < R.length; i++) if (y <= R[i][0]) { const t = (y - R[i - 1][0]) / (R[i][0] - R[i - 1][0]); return R[i - 1][1] + (R[i][1] - R[i - 1][1]) * t * t * (3 - 2 * t); } return R[R.length - 1][1]; };
  const lean = (y: number) => -bow * Math.max(0, y - 0.45) ** 1.6;
  const cloak = sheet(Math.round(72 * dt), Math.round(36 * dt), (u, v) => { const a = u * Math.PI * 2, y = v * 0.84, k = (1 - v) ** 0.6, f = Math.sin(a * 9 + noise(a * 1.2 + sd, y * 3, 1) * 5) * 0.016 + Math.sin(a * 17 + y * 6 + sd) * 0.006, r = rad(y) + f * (0.35 + k) + noise(Math.cos(a) * 2 + sd, y * 5, Math.sin(a) * 2) * 0.018, w = 1 + 0.18 * Math.min(1, y * 1.6); return [Math.cos(a) * r * w, y - (v < 0.02 ? 0.01 : 0), Math.sin(a) * r * 0.82 + lean(y)]; }, true);
  // Hood: a shell open to the front, its rim folded over.
  const hy = 0.885, hz = lean(0.9) - 0.012, hood = sheet(Math.round(34 * dt), Math.round(20 * dt), (u, v) => { const a = (u - 0.5) * Math.PI * 2 * 0.80 + Math.PI / 2, e = (v - 0.42) * Math.PI * 0.98, r = 0.088 * (1 + 0.05 * Math.sin(a * 7 + sd)) , pk = Math.max(0, v - 0.6) * 0.09; return [Math.cos(a) * Math.cos(e) * r * 0.92, hy + Math.sin(e) * 0.1 + pk * 0.3, hz + Math.sin(a) * Math.cos(e) * r * 1.22 + pk * 0.5]; }, true);
  const inner = sheet(18, 12, (u, v) => { const a = u * Math.PI * 2, e = (v - 0.5) * Math.PI; return [Math.cos(a) * Math.cos(e) * 0.071, hy + Math.sin(e) * 0.084, hz + 0.012 + Math.sin(a) * Math.cos(e) * 0.078]; }, true);
  const gs = [finish(cloak, p => 0.45 + 0.55 * Math.min(1, p.y * 1.4 + 0.2)), finish(hood, 1), finish(inner, 0.0)];
  if (o.arms !== false) for (const s of [-1, 1]) { const y = 0.7, z0 = lean(0.7); gs.push(finish(tube([[s * 0.135, y, z0, 0.055], [s * 0.185, y - 0.12, z0 - 0.03, 0.055], [s * 0.15, y - 0.25, z0 - 0.12, 0.06], [s * 0.07, y - 0.27, z0 - 0.21, 0.07], [s * 0.06, y - 0.272, z0 - 0.212, 0.03]], 12), 0.85)); }
  return merge(gs);
}
