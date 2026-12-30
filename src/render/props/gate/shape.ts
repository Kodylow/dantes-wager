import { BufferAttribute, BufferGeometry, Vector3 } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Solid } from '../../../sim/types.ts';

/** Cheap value noise, the same on every machine. */
const h3 = (x: number, y: number, z: number) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483629); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export function noise(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (t: number) => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z), l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h3(X, Y, Z), h3(X + 1, Y, Z), u), l(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), l(l(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), l(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
}
export const fbm = (x: number, y: number, z: number, o = 4) => { let a = 0.5, r = 0; for (let i = 0; i < o; i++) { r += noise(x, y, z) * a; x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return r; };

/** Finished pieces always carry position, normal and ao, and no index, so any of them merge. */
export function finish(g: BufferGeometry, ao: number | ((p: Vector3, n: Vector3) => number) = 1): BufferGeometry {
  const f = g.index ? g.toNonIndexed() : g; if (!f.getAttribute('normal')) f.computeVertexNormals();
  for (const k of Object.keys(f.attributes)) if (!['position', 'normal', 'ao'].includes(k)) f.deleteAttribute(k);
  if (!f.getAttribute('ao')) { const p = f.getAttribute('position'), n = f.getAttribute('normal'), a = new Float32Array(p.count), v = new Vector3(), w = new Vector3(); for (let i = 0; i < p.count; i++) a[i] = typeof ao === 'number' ? ao : ao(v.fromBufferAttribute(p, i), w.fromBufferAttribute(n, i)); f.setAttribute('ao', new BufferAttribute(a, 1)); }
  return f;
}
export const merge = (gs: BufferGeometry[]) => mergeGeometries(gs.map(g => finish(g)))!;

/** Parametric sheet, (u, v) in 0..1. */
export function sheet(nu: number, nv: number, f: (u: number, v: number) => [number, number, number], flip = false): BufferGeometry {
  const p: number[] = [], ix: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (flip) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Tapered tube through points with a radius at each. */
export function tube(pts: [number, number, number, number][], sides = 6): BufferGeometry {
  const P = pts.map(q => new Vector3(q[0], q[1], q[2])), out: number[] = [], ix: number[] = [], up = new Vector3();
  P.forEach((c, i) => {
    const t = new Vector3().subVectors(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]).normalize(); up.set(Math.abs(t.y) > 0.9 ? 1 : 0, Math.abs(t.y) > 0.9 ? 0 : 1, 0);
    const a = new Vector3().crossVectors(t, up).normalize(), b = new Vector3().crossVectors(t, a);
    for (let k = 0; k < sides; k++) { const q = k / sides * Math.PI * 2; out.push(c.x + (a.x * Math.cos(q) + b.x * Math.sin(q)) * pts[i][3], c.y + (a.y * Math.cos(q) + b.y * Math.sin(q)) * pts[i][3], c.z + (a.z * Math.cos(q) + b.z * Math.sin(q)) * pts[i][3]); }
  });
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < sides; k++) { const a = i * sides + k, b = i * sides + (k + 1) % sides; ix.push(a, b, a + sides, b, b + sides, a + sides); }
  for (const [e, f] of [[0, 1], [P.length - 1, 0]]) for (let k = 1; k < sides - 1; k++) ix.push(e * sides, e * sides + (f ? k + 1 : k), e * sides + (f ? k : k + 1));
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(out), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

/** A solid as worked or broken stone. The top stays where the feet are; faces stay close to where the hands are. */
export function stone(s: Solid, look: string, o: { drop?: number; inward?: number; /** How far the sides stand back under the brink, behind what is laid over them. */ inset?: number } = {}): BufferGeometry {
  const [hx, hy, hz] = [s.h.x, s.h.y, s.h.z], top = s.c.y + hy, bot = s.c.y - hy - (o.drop ?? 0), H = top - bot, cy = Math.cos(s.yaw), sy = Math.sin(s.yaw);
  const soft = look === 'rock' ? (s.climb ? 0.28 : 0.5) : look === 'road' ? 0.2 : look === 'masonry' ? 0.07 : 0.03, inw = o.inward ?? 0;
  const rows: number[] = [0]; { let y = 0, st = look === 'hull' || look === 'iron' ? 1.4 : 0.7; while (y < H) { y += st; st = Math.min(5, st * 1.12); rows.push(Math.min(y, H)); } }
  const place = (x: number, y: number, z: number): [number, number, number] => {
    const wx = s.c.x + x * cy + z * sy, wz = s.c.z - x * sy + z * cy, d = top - y;
    // Broken rims: pull the lip in where noise says a piece has gone.
    const rim = d < 1.2 ? (1 - d / 1.2) * Math.max(0, noise(wx * 0.8, y, wz * 0.8) - 0.1) * soft * 1.6 : 0, k = 1 - rim / Math.max(1, Math.min(hx, hz));
    const deep = Math.min(1, d / 5), a = soft * (0.5 + deep * 1.6), bt = look === 'masonry' && d > 9 ? Math.min(1.6, (d - 9) * 0.05) : 0, fl = bt + (o.drop ? Math.min(1, d / 60) * Math.min(hx, hz) * (0.5 * noise(wx * 0.06, y * 0.05, wz * 0.06) - 0.15) : 0);
    const nx = noise(wx * 0.55 + 9, y * 0.5, wz * 0.55) * a, nz = noise(wx * 0.55, y * 0.5, wz * 0.55 + 31) * a, ny = d < 0.01 && look !== 'hull' ? Math.min(0.03, noise(wx * 0.5, 7, wz * 0.5) * soft * 0.22) : 0;
    let lx = x * k + Math.sign(x) * (Math.abs(x) > hx - 0.01 ? fl : 0), lz = z * k + Math.sign(z) * (Math.abs(z) > hz - 0.01 ? fl : 0);
    if (o.inset) { const q = Math.min(1, d / 1.2) * o.inset; lx -= Math.sign(x) * (Math.abs(x) > hx - 0.01 ? q : 0); lz -= Math.sign(z) * (Math.abs(z) > hz - 0.01 ? q : 0); }
    if (inw && Math.abs(z) > hz - 0.01) { const r = Math.abs(noise(wx * 0.07, y * 0.035, 3)) * 0.7 + Math.abs(noise(wx * 0.19, y * 0.08, 9)) * 0.3; lz -= Math.sign(z) * inw * Math.min(1, r * 1.5) * Math.min(1, d / 3 + 0.3); }
    return [s.c.x + lx * cy + lz * sy + nx, y + ny, s.c.z - lx * sy + lz * cy + nz];
  };
  const seg = (w: number) => Math.max(1, Math.min(48, Math.ceil(w / (look === 'gate' || look === 'hull' ? 2 : w > 40 ? 2.4 : 0.9)))), gs: BufferGeometry[] = [], nr = rows.length - 1, nx = seg(hx * 2), nz = seg(hz * 2), Y = (v: number) => top - rows[Math.round(v * nr)];
  gs.push(sheet(nx, nz, (u, v) => place((u * 2 - 1) * hx, top, (v * 2 - 1) * hz), true));
  gs.push(sheet(nx, nr, (u, v) => place((u * 2 - 1) * hx, Y(v), hz), true), sheet(nx, nr, (u, v) => place((1 - u * 2) * hx, Y(v), -hz), true));
  gs.push(sheet(nz, nr, (u, v) => place(hx, Y(v), (1 - u * 2) * hz), true), sheet(nz, nr, (u, v) => place(-hx, Y(v), (u * 2 - 1) * hz), true));
  if (!o.drop) gs.push(sheet(1, 1, (u, v) => [s.c.x + (u * 2 - 1) * hx, bot, s.c.z + (v * 2 - 1) * hz]));
  return merge(gs.map(g => finish(g, p => Math.max(0.3, 1 - Math.max(0, top - p.y) / 60))));
}
/** What makes a tower a ruin and not a box: bands, corner piers, blind slits, all below the lip and shallower than a hand's reach. */
export function ruin(s: Solid, rand: () => number): BufferGeometry[] {
  const out: BufferGeometry[] = [], top = s.c.y + s.h.y, H = s.h.y * 2, bar = (x: number, y: number, z: number, w: number, h: number, d: number, ao: number) => { const g = sheet(12, 3, (u, v) => { const a = u * 4, i = Math.min(3, Math.floor(a)), f = a - i, c = [[-1, 1], [1, 1], [1, -1], [-1, -1], [-1, 1]], px = c[i][0] + (c[i + 1][0] - c[i][0]) * f, pz = c[i][1] + (c[i + 1][1] - c[i][1]) * f, j = noise(x + px * w, y + v * h, z + pz * d) * 0.05, cap = v === 0 || v === 1 ? 0.0 : 1; return [x + (px * w / 2 + j) * (cap || 0.9), y + h / 2 - v * h, z + (pz * d / 2 + j) * (cap || 0.9)]; }, true); out.push(finish(g, ao)); };
  for (let y = top - 1.5, i = 0; y > top - Math.min(H, 60); y -= 5 + rand() * 4, i++) { const e = 0.3 + rand() * 0.16; bar(s.c.x, y, s.c.z, s.h.x * 2 + e, 0.35 + rand() * 0.3, s.h.z * 2 + e, 1.1); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) if (rand() < 0.75) { const d = 0.4 + rand() * 1.5, h = Math.min(H - d, 60) * (0.5 + rand() * 0.5); bar(s.c.x + a * (s.h.x - 0.35), top - d - h / 2, s.c.z + b * (s.h.z - 0.35), 1.1, h, 1.1, 0.95); }
  for (const [ax, half, dep] of [[0, s.h.x, s.h.z], [1, s.h.z, s.h.x]] as const) for (const sg of [-1, 1]) for (let i = 0; i < Math.min(9, half * H / 26); i++) { const w = 0.28 + rand() * 0.2, h = 1.3 + rand(), u = (rand() * 2 - 1) * (half - 1.4), y = top - 3 - rand() * Math.min(H - 5, 40), g = sheet(1, 1, (a, b) => [(a * 2 - 1) * w, h * (0.5 - b), 0], true); if (half < 2) continue; g.translate(0, y, dep + 0.06); if (ax) g.rotateY(Math.PI / 2); if (sg < 0) g.rotateY(Math.PI); g.translate(s.c.x + (ax ? 0 : u), 0, s.c.z + (ax ? u : 0)); out.push(finish(g, 0.02)); }
  // Broken teeth at two corners, clear of where anyone lands.
  for (const a of [-1, 1]) { const b = rand() < 0.5 ? -1 : 1; for (let i = 0; i < 3; i++) { const h = 0.25 + rand() * 0.75; bar(s.c.x + a * (s.h.x - 0.3 - i * 0.12), top + h / 2 - 0.1, s.c.z + b * (s.h.z - 0.3 - i * 0.5), 0.5 + rand() * 0.25, h, 0.45 + rand() * 0.3, 1); } }
  return out;
}
/** Proud stones on climbable faces. They say "hands here" at a glance, and nothing else in the level wears them. */
export function holds(s: Solid, rand: () => number, budget = 90): BufferGeometry[] {
  const out: BufferGeometry[] = [], H = Math.min(s.h.y * 2, 34), top = s.c.y + s.h.y;
  for (const [ax, half, dep] of [[0, s.h.x, s.h.z], [1, s.h.z, s.h.x]] as const) for (const sg of [-1, 1]) {
    const n = Math.min(budget, Math.floor(half * 2 * H / 2.4));
    for (let i = 0; i < n; i++) {
      const u = (rand() * 2 - 1) * (half - 0.35), y = top - 0.5 - Math.floor(rand() * (H - 1) / 0.8) * 0.8, w = 0.2 + rand() * 0.28, t = 0.05 + rand() * 0.05, d = 0.1 + rand() * 0.12;
      const g = sheet(4, 1, (a, b) => { const q = [[-w, t, 0], [-w * 0.9, t * 0.8, d], [w * 0.9, t * 0.9, d], [w, t, 0], [w, t, 0]][Math.round(a * 4)]; return [q[0], b ? -t * 1.6 : q[1], b ? q[2] * 0.4 : q[2]]; }, true), top2 = sheet(1, 1, (a, b) => [(a * 2 - 1) * w * (b ? 0.9 : 1), t * (b ? 0.85 : 1), b * d], true);
      for (const p of [g, top2]) { p.rotateZ((rand() - 0.5) * 0.12); p.translate(0, y, dep); if (ax) p.rotateY(Math.PI / 2); if (sg < 0) p.rotateY(Math.PI); const c = ax ? 0 : u, e = ax ? u : 0; p.translate(s.c.x + c, 0, s.c.z + e); out.push(finish(p, 1.35)); }
    }
  }
  return out;
}
