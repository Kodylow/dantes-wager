import type { Tick } from '../types.ts';
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, type Material } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Solid } from '../../../sim/types.ts';
import level from '../../../levels/lust.ts';
import { rng } from '../../../sim/math.ts';
import { fbm, noise, sculpt, tint } from './sculpt.ts';
import { masonry, rock, slick } from './matter.ts';
const FLOOR = -84, C = new Color();
interface Dress { cell: number; rough: number; taper: number; down: number; tint: number; bevel: number }
/** How each stone is worn. Collision is a box; what is seen only ever erodes inward near the feet and hands, so nothing floats. */
function dressOf(s: Solid): Dress {
  const skin = s.skin ?? 'rock', bot = s.c.y - s.h.y, thin = s.h.y < 1.3, col = skin === 'masonry';
  if (s.id === 'cliff' || s.id.startsWith('portal') || s.id === 'lintel') return { cell: 2.4, rough: 1.2, taper: 0, down: 0, tint: 0xb8b0c0, bevel: 0.2 };
  // Torn out of the tower and held up by nothing but wind: broad above, a hanging root below. The teeth widen to the abyss.
  if (s.id.startsWith('isle-')) return { cell: 1, rough: 0.9, taper: 0.72, down: 0, tint: 0xd2cade, bevel: 0.22 };
  if (s.id.startsWith('tooth')) return { cell: 1.1, rough: 0.5, taper: -1.6, down: 0, tint: 0xb4acc2, bevel: 0.3 };
  if (s.id.startsWith('menhir')) return { cell: 0.35, rough: 0.16, taper: -0.12, down: 0, tint: 0xe6dfee, bevel: 0.16 };
  if (s.climb) return { cell: 0.9, rough: 0.05, taper: 0, down: thin ? 0 : 0, tint: 0xf3e4d2, bevel: 0.08 };
  if (skin === 'ice') return { cell: 0.8, rough: 0.12, taper: 0, down: s.id === 'keep' ? 0 : bot - FLOOR, tint: 0xffffff, bevel: 0.1 };
  if (col) return { cell: 1.1, rough: 0.09, taper: thin ? 0.1 : 0, down: 0, tint: 0xcfc8d6, bevel: 0.12 };
  return { cell: 0.95, rough: thin ? 0.2 : 0.55, taper: 0.34, down: thin ? 0 : bot - FLOOR, tint: 0xd2cade, bevel: 0.22 };
}
/** One stone: a gridded box, weathered. Rock ledges run down into the abyss as crags, narrow at the waist and wide at the root. */
function carve(s: Solid, d: Dress): BufferGeometry {
  const { x: hx, y: hy, z: hz } = s.h, H = hy * 2 + d.down, pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), sink = (Math.abs(Math.round(s.c.x * 13 + s.h.x * 71 + s.c.z * 29)) % 7) * 0.005; C.setHex(d.tint);
  const put = (lx: number, t: number, lz: number, u: number, w: number, nx: number, nz: number) => {
    const depth = t * H, y0 = s.c.y + hy - depth, e = Math.max(Math.abs(lx) / hx, Math.abs(lz) / hz), wx = s.c.x + lx * cos + lz * sin, wz = s.c.z - lx * sin + lz * cos;
    // Waist below the ledge, root at the bottom.
    const waist = d.down > 6 ? 1 - d.taper * Math.sin(Math.min(1, depth / (H * 0.55)) * Math.PI * 0.5) + Math.max(0, depth / H - 0.55) * 1.5 : 1 - d.taper * t;
    let x = lx * waist, z = lz * waist, y = y0; const bite = (q: number) => d.rough > 0.15 ? Math.min(0.2, Math.max(0, 0.09 + noise(wx * 0.9 + q, 3, wz * 0.9) * 0.2)) : d.bevel * 0.4, near = Math.min(1, depth / 2.5), n = fbm(wx * 0.33, y0 * 0.24, wz * 0.33), f = fbm(wx * 1.1, y0 * 0.8, wz * 1.1, 2);
    if (nx || nz) { const amp = d.rough * (0.35 + near * (d.down > 6 ? 2.2 : 0.65)), k = (n * 1.3 + f * 0.6) * amp - d.rough * 0.25 * (1 - near) - (depth < 0.05 ? bite(0) : 0); x += nx * (near < 1 ? Math.min(0.03, k) : k); z += nz * (near < 1 ? Math.min(0.03, k) : k); }
    else if (t < 0.5) { if (e > 0.985) { x -= Math.sign(lx) * bite(0) * +(Math.abs(lx) / hx > 0.985); z -= Math.sign(lz) * bite(0) * +(Math.abs(lz) / hz > 0.985); } y += Math.min(0, f * 0.07); }
    pos.push(s.c.x + x * cos + z * sin, y - sink, s.c.z - x * sin + z * cos); uv.push(u, w); const g = 1 + n * 0.35, k = +!(nx || nz) * 0.75; for (const q of [C.r, C.g, C.b]) col.push((q + (0.62 - q) * k) * g);
  };
  const face = (U: number, W: number, fn: (a: number, b: number) => void) => { const nu = Math.max(1, Math.min(48, Math.ceil(U / d.cell))), nw = Math.max(1, Math.min(48, Math.ceil(W / (d.down > 6 ? d.cell * 2.6 : d.cell)))), o = pos.length / 3; for (let j = 0; j <= nw; j++) for (let i = 0; i <= nu; i++) fn(i / nu, j / nw); for (let j = 0; j < nw; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i; idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } };
  for (const q of [1, -1]) {
    face(2 * hx, H, (a, b) => put(q * (a * 2 - 1) * hx, b, q * hz, a * 2 * hx, s.c.y + hy - b * H, 0, q));
    face(2 * hz, H, (a, b) => put(q * hx, b, -q * (a * 2 - 1) * hz, a * 2 * hz, s.c.y + hy - b * H, q, 0));
  }
  face(2 * hx, 2 * hz, (a, b) => put((a * 2 - 1) * hx, 0, (b * 2 - 1) * hz, a * 2 * hx, b * 2 * hz, 0, 0));
  if (d.down < 6) face(2 * hx, 2 * hz, (a, b) => put((a * 2 - 1) * hx, 1, (1 - b * 2) * hz, a * 2 * hx, b * 2 * hz, 0, 0));
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const small = (id: string, c: [number, number, number], h: [number, number, number], yaw: number): Solid => ({ id, c: { x: c[0], y: c[1], z: c[2] }, h: { x: h[0], y: h[1], z: h[2] }, yaw });
/** Holds: stones standing proud of a face in uneven courses. This is how the level says "climb here". */
function holds(s: Solid, r: () => number): BufferGeometry[] {
  const out: BufferGeometry[] = [], cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), top = s.c.y + s.h.y, bot = Math.max(s.c.y - s.h.y, top - 17);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const half = nx ? s.h.z : s.h.x, dep = nx ? s.h.x : s.h.z;
    for (let y = bot + 0.6; y < top - 0.25; y += 0.66) for (let a = -half + 0.35 + r() * 0.5; a < half - 0.3; a += 0.95 + r() * 0.8) {
      const lx = nx * (dep + 0.02) - nz * a, lz = nz * (dep + 0.02) + nx * a, w = 0.18 + r() * 0.17;
      out.push(carve(small('h', [s.c.x + lx * cos + lz * sin, y + r() * 0.2, s.c.z - lx * sin + lz * cos], nx ? [0.13, 0.08 + r() * 0.05, w] : [w, 0.08 + r() * 0.05, 0.13], s.yaw), { cell: 1, rough: 0.02, taper: 0.2, down: 0, tint: 0xfff4e4, bevel: 0.05 }));
    }
  }
  return out;
}
/** A standing stone: one rough, rounded, leaning block inside its collision box. */
function menhir(s: Solid): BufferGeometry {
  const { x: hx, y: hy, z: hz } = s.h, k = s.c.x * 3.7;
  const g = sculpt((x, y, z) => { const t = (y + hy) / (2 * hy), w = 1 - 0.34 * t * t, qx = Math.abs(x + 0.1 * t) - hx * w + 0.2, qy = Math.abs(y) - hy + 0.2, qz = Math.abs(z) - hz * w + 0.2; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - 0.2 + fbm(x * 1.7 + k, y * 0.9, z * 1.7) * 0.22 + 0.03; }, [-hx - 0.2, -hy - 0.4, -hz - 0.2], [hx + 0.2, hy + 0.2, hz + 0.2], 0.12);
  return tint(g.rotateY(s.yaw).translate(s.c.x, s.c.y, s.c.z), 0xf0e8f4, 0.2);
}
/** Broken pieces along the outer edges of the ledges, low enough to be stepped over. */
function rubble(s: Solid, r: () => number): BufferGeometry[] {
  const out: BufferGeometry[] = [], cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), n = Math.min(14, Math.round((s.h.x + s.h.z) * 0.9));
  for (let i = 0; i < n; i++) { const side = r() < 0.5 ? -1 : 1, lx = side * (s.h.x - 0.15 - r() * r() * s.h.x * 0.45), lz = (r() * 2 - 1) * (s.h.z - 0.2), k = 0.05 + r() * r() * 0.17; out.push(carve(small('r', [s.c.x + lx * cos + lz * sin, s.c.y + s.h.y + k * 0.3, s.c.z - lx * sin + lz * cos], [k * (0.8 + r()), k * 0.8, k * (0.8 + r())], r() * 6), { cell: k, rough: k * 0.9, taper: -0.5, down: 0, tint: 0xd8d0e2, bevel: 0.12 })); }
  return out;
}
/** What hangs under a stone in the storm: broken masses torn off with it, and pieces still leaving. */
function roots(s: Solid, r: () => number): BufferGeometry[] {
  const out: BufferGeometry[] = [], bot = s.c.y - s.h.y, C = Math.cos(s.yaw), S = Math.sin(s.yaw);
  for (let i = 0; i < 12; i++) { const a = r() * 6.28, far = i > 7, k = far ? 0.25 + r() * 0.6 : 0.9 + r() * 1.3, q = far ? 0.8 + r() * 0.55 : r() * 0.35, lx = Math.sin(a) * s.h.x * q, lz = Math.cos(a) * s.h.z * q, h = far ? k : k * (1 + r() * 1.6); out.push(carve(small('root', [s.c.x + lx * C + lz * S, far ? bot + r() * 5 - 3 : bot - h * 0.4 + 1, s.c.z - lx * S + lz * C], [k, h, k], r() * 6), { cell: far ? 0.5 : 0.9, rough: k * 0.35, taper: 0.8, down: 0, tint: 0xa49cb2, bevel: 0.2 })); }
  return out;
}
/** Every walkable stone in the level, merged by stretch and by matter so each view draws few of them. */
export function stone(r: () => number): Group {
  const g = new Group(), bins = new Map<string, { m: Material; g: BufferGeometry[] }>();
  const add = (s: Solid, key: string, m: Material, geo: BufferGeometry[]) => { const at = `${s.c.z > -78 ? 0 : s.c.z > -200 ? 1 : s.c.x < -60 ? 5 : Math.hypot(s.c.x + 4, s.c.z + 272) < 24 ? 2 : s.c.x > -4 ? 3 : 4}${key}`; let b = bins.get(at); if (!b) bins.set(at, b = { m, g: [] }); b.g.push(...geo); };
  for (const s of level.solids) {
    const skin = s.skin ?? 'rock'; if (skin === 'flesh' || s.id === 'rungs4' || s.id.startsWith('ruin') || s.id.startsWith('tooth')) continue; const kind = s.climb || skin === 'masonry' && !s.id.startsWith('portal') ? 'm' : skin === 'ice' ? 'i' : 'r', m = kind === 'm' ? masonry() : kind === 'i' ? slick() : rock();
    add(s, kind, m, [s.id.startsWith('menhir') ? menhir(s) : carve(s, dressOf(s))]); if (s.climb) add(s, 'mx', masonry(), holds(s, rng(s.id.length * 77 + Math.round(s.c.z * 9))));
    if (s.id.startsWith('isle-')) add(s, 'rx', rock(), roots(s, r));
    if (kind === 'r' && s.h.x < 12 && s.h.y > 1.3 && !s.id.startsWith('menhir')) add(s, 'rx', rock(), rubble(s, r));
  }
  // Holds and rubble are too small to be worth drawing again into the shadow map.
  for (const [key, b] of bins) { const o = new Mesh(mergeGeometries(b.g), b.m); o.receiveShadow = true; o.castShadow = !key.endsWith('x'); g.add(o); b.g.forEach(q => q.dispose()); }
  return g;
}
/** The stair that comes up out of the crown when the brute falls. */
export function stair(): Group {
  const g = new Group(), s = level.solids.find(q => q.id === 'rungs4')!, down = -2 * s.h.y - 0.4; g.position.y = down;
  const o = new Mesh(mergeGeometries([carve(s, dressOf(s)), ...holds(s, rng(77))]), masonry()); o.castShadow = o.receiveShadow = true; g.add(o);
  const tick: Tick = (_t, dt, sim) => { g.position.y = sim.hidden.has('rungs4') ? down : Math.min(0, g.position.y + dt * 6); g.visible = g.position.y > down; }; g.userData.tick = tick; return g;
}
/** The teeth: each gives way under whoever stands on it, sinks, and is thrust up again. */
export function teeth(): Group {
  const root = new Group(), all = level.solids.filter(q => q.id.startsWith('tooth')).map(s => {
    const cap = carve(small('cap', [s.c.x, s.c.y + s.h.y + 1.8, s.c.z], [0.2, 1.95, 0.2], s.yaw), { cell: 0.6, rough: 0.14, taper: -3.2, down: 0, tint: 0xb4acc2, bevel: 0.05 }), o = new Mesh(mergeGeometries([carve(s, dressOf(s)), cap]), rock()); o.castShadow = o.receiveShadow = true; root.add(o); return { id: s.id, o };
  });
  const tick: Tick = (t, dt, sim) => { for (const { id, o } of all) { const c = sim.crumbling.get(id) ?? 0, y = o.position.y; o.position.y = sim.hidden.has(id) ? Math.max(-90, y - dt * 34) : Math.min(0, y + dt * 26); o.position.x = Math.sin(t * 71) * 0.05 * c; o.visible = o.position.y > -89; } }; root.userData.tick = tick; return root;
}
/** The floor that the wind carries, with what hangs from it, drawn where the simulation has it now. */
export function ruin(r: () => number): Group {
  const g = new Group(), parts = level.solids.filter(q => q.id.startsWith('ruin')), floor = parts.find(q => q.id === 'ruin')!, home = { ...floor.c };
  const add = (geo: BufferGeometry[], m: Material, shade: boolean) => { const o = new Mesh(mergeGeometries(geo), m); o.castShadow = shade; o.receiveShadow = true; g.add(o); };
  add(parts.map(s => carve(s, dressOf(s))), masonry(), true); // Its floor is thin: whatever hangs from it is let down until none of it stands through.
  const under = home.y + floor.h.y - 0.5, hung = roots(floor, r); for (const q of hung) { q.computeBoundingBox(); q.translate(0, Math.min(0, under - q.boundingBox!.max.y), 0); }
  add([...hung, ...rubble(floor, r)], rock(), false);
  // The same blend between ticks as the man who stands on it, or he would tremble against the stone.
  const DT = 1 / 60; let last = 0, acc = 0;
  const tick: Tick = (_t, dt, sim) => { const m = sim.movers.find(q => q.solid === 'ruin'); if (!m) return; acc = Math.min(DT, Math.max(0, acc + dt - (sim.tick - last) * DT)); last = sim.tick; const k = acc / DT; g.position.set(m.prev.x + (m.c.x - m.prev.x) * k - home.x, m.prev.y + (m.c.y - m.prev.y) * k - home.y, m.prev.z + (m.c.z - m.prev.z) * k - home.z); };
  g.userData.tick = tick; return g;
}
export { carve, small };
