import { BoxGeometry, BufferAttribute, BufferGeometry, Float32BufferAttribute, Group, Mesh } from 'three/webgpu';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import level, { MATTER as OF } from '../../../levels/violence.ts';
import type { Solid } from '../../../sim/types.ts';
import { MATTER } from './mats.ts';

const h3 = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Value noise, -1..1. */
export const noise = (x: number, y: number, z: number) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t: number) => t * t * (3 - 2 * t), a = s(x - i), b = s(y - j), c = s(z - k), L = (p: number, q: number, t: number) => p + (q - p) * t; return 2 * L(L(L(h3(i, j, k), h3(i + 1, j, k), a), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), a), b), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), a), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), a), b), c) - 1; };
const DRESSED = new Set(['masonry', 'margin', 'marble']);

/** Stone cut from a collision box. The top stays where the feet are; the sides break up, and lean out as they go down. */
export function hew(s: Solid, matter: string): BufferGeometry {
  const { x: hx, y: hy, z: hz } = s.h, neat = DRESSED.has(matter), soft = matter === 'sand' || matter === 'loam' || matter === 'earth';
  const seg = (l: number, m: number) => Math.max(1, Math.min(soft ? 40 : 26, Math.round(l / m))), g = new BoxGeometry(hx * 2, hy * 2, hz * 2, seg(hx * 2, neat ? 1.6 : soft ? 3 : 1), seg(hy * 2, neat ? 1.6 : 1.3), seg(hz * 2, neat ? 1.6 : soft ? 3 : 1)); g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const p = g.attributes.position as BufferAttribute, cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), amp = neat ? 0.07 : soft ? 0.1 : Math.min(0.55, 0.16 + Math.min(hx, hz) * 0.08), col: number[] = [], shade = 0.86 + h3(s.c.x, s.c.y, s.c.z) * 0.28;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const wx = s.c.x + x * cos + z * sin, wy = s.c.y + y, wz = s.c.z - x * sin + z * cos, ex = Math.abs(x) / hx, ez = Math.abs(z) / hz, onX = ex > 0.999, onZ = ez > 0.999, side = onX || onZ, down = hy - y;
    if (side) { // Lip: rounded back a little on top, never far from the box so that hands and feet meet stone.
      const lip = down < 0.05 ? -(neat ? 0.05 : 0.1) - Math.max(0, noise(wx * 0.9, wy, wz * 0.9)) * (neat ? 0.12 : 0.22) : 0, d = down < 0.05 ? lip : noise(wx * 0.55, wy * 0.6, wz * 0.55) * amp + noise(wx * 1.7, wy * 1.9, wz * 1.7) * amp * 0.45 + (neat || s.climb ? 0 : Math.min(2.4, Math.max(0, down - 1.2) * 0.16));
      if (onX) x += Math.sign(x) * d; if (onZ) z += Math.sign(z) * d; if (!neat && down > 0.05) y += noise(wx, wy * 0.8 + 9, wz) * 0.25;
    } else if (down < 0.01) y -= Math.abs(noise(wx * 0.6, 3, wz * 0.6)) * (neat ? 0.02 : 0.05);
    p.setXYZ(i, x, y, z);
    // Edges a hand can use are worn pale; hollows and feet of walls go dark.
    const worn = side && down < 0.05 ? 1.5 : 1, deep = Math.max(0.4, 1 - Math.max(0, down - 2) * 0.03), hold = s.climb && side && down > 0.05 ? 1.12 : 1, q = shade * worn * deep * hold; col.push(q, q, q);
  }
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  const o = toCreasedNormals(mergeVertices(g, 0.001), neat ? 0.5 : 0.85); o.rotateY(s.yaw); o.translate(s.c.x, s.c.y, s.c.z); return o;
}
/** Every solid of the level, merged by land and by stone so that a view costs a few dozen calls. */
export function land(): Group {
  const bins = new Map<string, BufferGeometry[]>(), out = new Group();
  for (const s of level.solids) { const m = OF.get(s.id)!; if (!MATTER[m] || m === 'king') continue; const key = `${m}|${Math.floor(-s.c.z / 46)}`; (bins.get(key) ?? bins.set(key, []).get(key)!).push(hew(s, m)); }
  for (const [k, gs] of bins) { const g = mergeGeometries(gs), m = new Mesh(g, MATTER[k.split('|')[0]]()); m.castShadow = m.receiveShadow = true; out.add(m); }
  return out;
}
/** A long curtain of rock through points on the ground, for the walls of the circle and the pit. */
export function curtain(path: [number, number][], y0: number, y1: (u: number) => number, jag: number, step = 5, rows = 16, flip = false): BufferGeometry {
  const pts: [number, number, number, number][] = []; for (let i = 1; i < path.length; i++) { const [ax, az] = path[i - 1], [bx, bz] = path[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / step)); for (let k = i === 1 ? 0 : 1; k <= n; k++) pts.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n, (bz - az) / l, -(bx - ax) / l]); }
  const pos: number[] = [], col: number[] = [], idx: number[] = [], N = pts.length;
  pts.forEach(([x, z, nx, nz], i) => { const top = y1(i / (N - 1)) + noise(x * 0.05, 1, z * 0.05) * jag * 2 + noise(x * 0.21, 5, z * 0.21) * jag; for (let r = 0; r <= rows; r++) { const v = r / rows, y = y0 + (top - y0) * v, d = noise(x * 0.06, y * 0.09, z * 0.06) * jag * 1.3 + noise(x * 0.2, y * 0.35, z * 0.2) * jag * 0.45 + Math.floor(v * 5) * jag * 0.35; pos.push(x + nx * d, y, z + nz * d); const c = 0.55 + v * 0.5; col.push(c, c, c); } });
  for (let i = 0; i < N - 1; i++) for (let r = 0; r < rows; r++) { const a = i * (rows + 1) + r, b = a + rows + 1; flip ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
