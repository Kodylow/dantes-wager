import { BufferAttribute, BufferGeometry, CircleGeometry, DoubleSide, Group, type Material, Mesh, MeshBasicNodeMaterial, Vector3 } from 'three/webgpu';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import level from '../../../levels/cocytus.ts';
import { LAKE, matter, type Matter } from '../../../levels/cocytus/plan.ts';
import type { Solid } from '../../../sim/types.ts';
import { rng } from '../../../sim/math.ts';
import { UNSEEN } from '../../arena/place.ts';
import { fetchScans } from '../../skins/scans.ts';
import { ashlar, core, crag, headers, Near } from '../lust/mason.ts';
import { noise } from './sculpt.ts';
import { set, wears } from './crags.ts';
import { abyss, berg, drift, lake, masonry, rock } from './matter.ts';

const MAT: Record<Matter, Material | null> = { rock, masonry, ice: berg, drift, unseen: null };
const hash = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** How ice stands out from its mean, -1 to 1: it is broken in tall plates, each a flat face with a lean of its own, and the plates are chipped the same way at a smaller size. */
const plates = (x: number, y: number, z: number, wide: number, tall: number) => {
  const X = x / wide, Y = y / tall, Z = z / wide, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z); let best = 9, at = [0, 0, 0], who = [0, 0, 0];
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const p = i + a, q = j + b, r = k + c, cx = p + hash(p, q, r), cy = q + hash(q, r, p + 3), cz = r + hash(r, p, q + 7), d = (cx - X) ** 2 + (cy - Y) ** 2 + (cz - Z) ** 2; if (d < best) { best = d; at = [X - cx, Y - cy, Z - cz]; who = [p, q, r]; } }
  const h = (n: number) => hash(who[0] + n, who[1] - n, who[2] + n * 2) * 2 - 1; return h(1) * 0.55 + at[0] * h(2) * 0.8 + at[1] * h(3) * 0.7 + at[2] * h(4) * 0.8;
};
const broken = (x: number, y: number, z: number, fine: boolean) => { const lean = y * 0.22, w = plates(x + lean, y, z - lean * 0.6, 2.7, 7.5) * 0.95; return 0.1 + w + (fine ? plates(x, y, z, 0.95, 1.7) * 0.3 + noise(x * 2.3, y * 1.7, z * 2.3) * 0.06 : 0); };
const grey = (g: BufferGeometry, k = 1) => { const uv = g.getAttribute('uv'), c = new Float32Array(uv.count * 3); for (let i = 0; i < uv.count; i++) c.fill(uv.getY(i) * k, i * 3, i * 3 + 3); g.setAttribute('color', new BufferAttribute(c, 3)); return g; };
/** A blade of ice: a leaning prism, cut off aslant. All its faces are flat. */
function blade(at: Vector3, wide: number, tall: number, lean: [number, number], r: () => number): BufferGeometry {
  const n = 4 + Math.floor(r() * 3), a0 = r() * 6.28, slant = r() * 6.28, cut = 0.25 + r() * 0.4, pts: Vector3[] = [];
  for (let i = 0; i < n; i++) { const a = a0 + (i + (r() - 0.5) * 0.7) / n * Math.PI * 2, w = wide * (0.7 + r() * 0.5), c = Math.cos(a), s = Math.sin(a), h = tall * (1 - cut * (0.5 + 0.5 * Math.cos(a - slant))); pts.push(new Vector3(c * w, 0, s * w), new Vector3(c * w * 0.52 + lean[0] * h, h, s * w * 0.52 + lean[1] * h)); }
  const g = new ConvexGeometry(pts), P = g.getAttribute('position'), c = new Float32Array(P.count * 3), uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { const k = 0.72 + 0.28 * Math.min(1, P.getY(i) / tall * 1.4); c.fill(k, i * 3, i * 3 + 3); uv[i * 2 + 1] = 1; }
  g.setAttribute('color', new BufferAttribute(c, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); return g.translate(at.x, at.y, at.z);
}
const high = (s: Solid) => !s.climb && s.h.y * 2 >= 7.9 && Math.min(s.h.x, s.h.z) < 2;
/** A wall too low for the great blades, whose top nobody's way goes over: left as it is, it ends in a ruled line. */
const walked = (s: Solid) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), top = s.c.y + s.h.y; return [...level.route.map(r => r.p), ...(level.leaps ?? []).map(l => l.to)].some(p => { const dx = p.x - s.c.x, dz = p.z - s.c.z; return Math.abs(p.y - top) < 1.5 && Math.abs(dx * c - dz * n) < s.h.x + 2 && Math.abs(dx * n + dz * c) < s.h.z + 2; }); };
const low = (s: Solid) => !s.climb && !high(s) && s.h.y * 2 >= 3.9 && Math.min(s.h.x, s.h.z) < 2 && !walked(s);
/** Blades thrust up along the crown of a wall nobody can climb, and leaning against the foot of every block. */
function blades(s: Solid): BufferGeometry[] {
  const out: BufferGeometry[] = [], r = rng(Math.abs(Math.round(s.c.x * 31 + s.c.z * 97 + s.h.y * 13)) + 5), cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), { x: hx, y: hy, z: hz } = s.h, put = (lx: number, lz: number) => new Vector3(s.c.x + lx * cos + lz * sin, 0, s.c.z - lx * sin + lz * cos);
  const tall = high(s); if (tall || low(s)) { const long = Math.max(hx, hz), thin = Math.min(hx, hz), n = Math.round(long * 2 / (tall ? 1.25 : 0.45)); for (let i = 0; i < n; i++) { const u = (i + 0.2 + r() * 0.6) / n * 2 * long - long, v = (r() * 2 - 1) * thin * (tall ? 0.45 : 0.95), p = hx > hz ? put(u, v) : put(v, u), big = r() ** 2; p.y = s.c.y + hy - (tall ? 2.4 : 1.6); out.push(blade(p, tall ? 0.6 + r() * 0.75 : 0.3 + thin * 0.25 * r() + r() * 0.3, tall ? 3.2 + big * 5.5 : 1.9 + big * 2.4, [(r() - 0.5) * 0.35, (r() - 0.5) * 0.35], r)); } }
  const foot = Math.max(s.c.y - hy, LAKE) - 0.5, H = s.c.y + hy - foot; if (H < 1.2) return out;
  const n = Math.min(12, Math.round((hx + hz) * 0.9)); for (let i = 0; i < n; i++) {
    const side = Math.floor(r() * 4), u = r() * 2 - 1, nx = side === 0 ? 1 : side === 1 ? -1 : 0, nz = side === 2 ? 1 : side === 3 ? -1 : 0, p = put(nx ? nx * (hx - 0.1) : u * hx * 0.92, nz ? nz * (hz - 0.1) : u * hz * 0.92), k = r(); p.y = foot;
    out.push(blade(p, 0.28 + k * 0.45, Math.min(H * 0.8, 1 + k * k * 5.5), [(nx * cos + nz * sin) * -0.1 + (r() - 0.5) * 0.2, (-nx * sin + nz * cos) * -0.1 + (r() - 0.5) * 0.2], r));
  }
  return out;
}
/** One solid as broken stone or ice. Tops stay level where feet go. */
function hew(s: Solid, m: Matter, far: boolean): BufferGeometry {
  const { x: hx, y: hy, z: hz } = s.h, top = s.c.y + hy, k = far ? 2.4 : 1, down = 0;
  if (m === 'masonry') return ashlar(s, { tint: s.climb ? 0xd8dade : 0xb9bec8, course: Math.min(hx, hz) < 0.6 ? 0.5 : hy > 4 ? 0.95 : 0.7, worn: 0.07, far });
  if (m === 'ice') { const g = crag(s, { cell: (s.climb ? 0.5 : 0.62) * k, rough: s.climb ? 0.4 : hy < 1 ? 0.35 : 1.05, taper: hy < 1 || s.climb ? 0 : -0.06, down, tint: 0xffffff, round: 0.3, cut: broken }), q = far ? g : toCreasedNormals(g, 0.42); return grey(q); }
  if (m === 'drift') return grey(crag(s, { cell: 0.5 * k, rough: 0.5, taper: -1.1, down, tint: 0xffffff, round: 1, cut: (x, y, z) => noise(x * 0.5, y * 0.3, z * 0.5) * 0.5 }));
  const cliff = top >= 9 || wears(s) === 'sheer'; return crag(s, { cell: (cliff ? 1.5 : Math.max(hx, hz) > 9 ? 1.05 : 0.72) * k, rough: cliff ? 1.9 : hy < 1.3 ? 0.24 : 0.75, taper: s.climb || cliff ? 0 : 0.12, down, tint: cliff ? 0xaeb6c2 : 0xc2c8d2, round: 0.3 });
}
const ghost = (() => { const m = new MeshBasicNodeMaterial({ side: DoubleSide }); m.colorWrite = m.depthWrite = m.depthTest = false; m.shadowSide = DoubleSide; return m; })();
const strip = (g: BufferGeometry) => { const o = (g.index ? g.toNonIndexed() : g.clone()); for (const n of Object.keys(o.attributes)) if (n !== 'position') o.deleteAttribute(n); return o; };
const plain = (g: BufferGeometry) => g.index ? g.toNonIndexed() : g;
/** All stone and ice, merged by matter and by sector, so the camera can cull what is behind it and draw plainly what is far. */
export function terrain(): Group {
  const G = new Group(), bins = new Map<string, { m: Material; near: BufferGeometry[]; far: BufferGeometry[]; shade: BufferGeometry[]; cast: boolean }>(); G.userData.ready = fetchScans(['ice', 'snow']);
  for (const as of level.solids) {
    const s = set(as), m = matter.get(s.id); if (!m || m === 'unseen') continue; const out = Math.hypot(s.c.x, s.c.z), a = Math.floor(((Math.atan2(-s.c.x, s.c.z) * 180 / Math.PI + 360) % 360) / (out < 45 ? 60 : 24)), k = `${m}:${a}:${s.c.y + s.h.y < -12 ? 0 : 1}:${out > 136 ? 2 : out > 70 ? 1 : 0}`;
    let b = bins.get(k); if (!b) bins.set(k, b = { m: MAT[m]!, near: [], far: [], shade: [], cast: out <= 136 }); const wall = wears(s) === 'sheer', f = hew(wall ? { ...s, h: { x: s.h.x - 0.9, y: s.h.y - 0.5, z: s.h.z - 0.9 }, c: { ...s.c, y: s.c.y - 0.5 } } : s, m, true); /* What wears scanned panels is only the dark behind them, and what is seen of it from across the well. */ b.near.push(plain(wall ? f.clone() : hew(s, m, false))); b.far.push(plain(f)); b.shade.push(m === 'masonry' ? core(s) : f);
    if (s.climb && m === 'masonry') b.near.push(plain(headers(s, 0xe6e8ea, s.id.length * 77 + Math.round(s.c.z * 9)))); if (m === 'ice') { const q = blades(s); b.near.push(...q); b.far.push(...q); if (high(s) || low(s)) b.shade.push(...q); }
  }
  for (const b of bins.values()) {
    const mesh = (q: BufferGeometry[]) => { const o = new Mesh(mergeGeometries(q), b.m); o.receiveShadow = true; return o; }; G.add(new Near(mesh(b.near), mesh(b.far), 30, false));
    if (b.cast) { const c = new Mesh(mergeGeometries(b.shade.map(strip)), ghost); c.castShadow = true; c.layers.set(UNSEEN); G.add(c); }
  }
  const sheet = new Mesh(new CircleGeometry(113, 96), lake); sheet.rotation.x = -Math.PI / 2; sheet.position.y = LAKE; sheet.receiveShadow = true; sheet.renderOrder = 2; G.add(sheet);
  const floor = new Mesh(new CircleGeometry(114, 48), abyss); floor.rotation.x = -Math.PI / 2; floor.position.y = LAKE - 5; G.add(floor);
  return G;
}
