import { UNSEEN } from '../../arena/place.ts';
import type { Tick } from '../types.ts';
import { BufferGeometry, DoubleSide, Group, Mesh, MeshBasicNodeMaterial, type Material } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Solid } from '../../../sim/types.ts';
import level from '../../../levels/lust.ts';
import { ashlar, core, crag, headers, Near } from './mason.ts';
import { fbm, sculpt, tint } from './sculpt.ts';
import { figures, grown, stacks, under as torn } from './pieces.ts';
import { masonry, rock, slick } from './matter.ts';
import { clad, ledges, needle, steps } from './cliffs.ts';
const FLOOR = -84, ROCK = 0xd6dae4, WALL = 0xd2d3d8, HOLD = 0xf2ebdf;
const small = (id: string, c: [number, number, number], h: [number, number, number], yaw: number): Solid => ({ id, c: { x: c[0], y: c[1], z: c[2] }, h: { x: h[0], y: h[1], z: h[2] }, yaw });

/** What each stone is, by its name in the level. `far`: as it is drawn from a long way off. */
function draw(s: Solid, far = false): BufferGeometry {
  const skin = s.skin ?? 'rock', bot = s.c.y - s.h.y, thin = s.h.y < 1.3, k = far ? 2.4 : 1;
  if (s.id === 'cliff' || s.id.startsWith('portal') || s.id === 'lintel') return crag(s, { cell: 1.5 * k, rough: 1.5, taper: 0, down: 0, tint: 0xb9bfcc, round: 0.12 });
  // Torn out of the tower and held up by nothing but wind: broad above, a hanging root below. The teeth widen to the abyss.
  if (s.id.startsWith('isle-')) return crag(s, { cell: 0.62 * k, rough: 1.1, taper: 0.72, down: 0, tint: ROCK });
  if (s.id.startsWith('float')) return crag(s, { cell: 0.5 * k, rough: 0.55, taper: 0.6, down: 0, tint: ROCK });
  if (s.id.startsWith('tooth')) return crag(s, { cell: 0.8 * k, rough: 0.5, taper: -1.6, down: 0, tint: 0xb7bdca });
  if (s.id.startsWith('menhir')) return menhir(s);
  if (skin === 'ice') return crag(s, { cell: 0.8 * k, rough: 0.35, taper: 0, down: s.id === 'keep' ? 0 : bot - FLOOR, tint: 0xffffff, round: 0.5 });
  if (skin === 'masonry' || s.climb) return ashlar(s, { tint: s.climb ? HOLD : WALL, course: Math.min(s.h.x, s.h.z) < 0.6 ? 0.55 : s.h.y > 9 ? 1.05 : 0.82, worn: 0.06, under: !far && bot > -46, far });
  return crag(s, { cell: (s.h.x > 9 ? 1.05 : 0.68) * k, rough: thin ? 0.24 : 0.7, taper: 0.34, down: thin ? 0 : bot - FLOOR, tint: ROCK });
}
/** A standing stone: one rough, rounded, leaning block inside its collision box. */
function menhir(s: Solid): BufferGeometry {
  const { x: hx, y: hy, z: hz } = s.h, k = s.c.x * 3.7;
  const g = sculpt((x, y, z) => { const t = (y + hy) / (2 * hy), w = 1 - 0.34 * t * t, qx = Math.abs(x + 0.1 * t) - hx * w + 0.2, qy = Math.abs(y) - hy + 0.2, qz = Math.abs(z) - hz * w + 0.2; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - 0.2 + fbm(x * 1.7 + k, y * 0.9, z * 1.7) * 0.22 + 0.03; }, [-hx - 0.2, -hy - 0.4, -hz - 0.2], [hx + 0.2, hy + 0.2, hz + 0.2], 0.1);
  return tint(g.rotateY(s.yaw).translate(s.c.x, s.c.y, s.c.z), 0xdfe2e8, 0.2);
}
/** Broken pieces along the outer edges of the ledges, low enough to be stepped over. */
function rubble(s: Solid, r: () => number): BufferGeometry[] {
  const out: BufferGeometry[] = [], cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), n = Math.min(16, Math.round((s.h.x + s.h.z) * 1.1));
  for (let i = 0; i < n; i++) { const side = r() < 0.5 ? -1 : 1, lx = side * (s.h.x - 0.15 - r() * r() * s.h.x * 0.45), lz = (r() * 2 - 1) * (s.h.z - 0.2), k = 0.05 + r() * r() * 0.19; out.push(crag(small('r', [s.c.x + lx * cos + lz * sin, s.c.y + s.h.y + k * 0.3, s.c.z - lx * sin + lz * cos], [k * (0.8 + r()), k * 0.8, k * (0.8 + r())], r() * 6), { cell: k * 0.8, rough: k * 0.8, taper: -0.4, down: 0, tint: ROCK })); }
  return out;
}
/** What hangs under a stone in the storm: broken masses torn off with it, and pieces still leaving. */
function roots(s: Solid, r: () => number): BufferGeometry[] {
  const out: BufferGeometry[] = [], bot = s.c.y - s.h.y, C = Math.cos(s.yaw), S = Math.sin(s.yaw);
  for (let i = 0; i < 16; i++) { const a = r() * 6.28, far = i > 8, k = far ? 0.25 + r() * r() * 0.8 : 0.9 + r() * 1.3, q = far ? 0.8 + r() * 0.55 : r() * 0.35, lx = Math.sin(a) * s.h.x * q, lz = Math.cos(a) * s.h.z * q, h = far ? k : k * (1 + r() * 1.6); out.push(crag(small('root', [s.c.x + lx * C + lz * S, /* never up through the floor he fights on */ Math.min(far ? bot + r() * 5 - 3 : bot - h * 0.4 + 1, s.c.y + s.h.y - h - k * 0.4 - 0.3), s.c.z - lx * S + lz * C], [k, h, k], r() * 6), { cell: far ? 0.42 : 0.62, rough: k * 0.4, taper: 0.8, down: 0, tint: 0xa8aebb })); }
  return out;
}
/** Draws only a shadow. */
export const ghost = (() => { const m = new MeshBasicNodeMaterial({ side: DoubleSide }); m.colorWrite = m.depthWrite = m.depthTest = false; m.shadowSide = DoubleSide; return m; })();
/** What casts a rock's shadow: a plainer rock, a little inside it. */
function shadow(s: Solid, floor: number) {
  const whole = s.h.y < 1.3 || s.id === 'cliff' || s.id.startsWith('portal') || s.id === 'lintel' || s.id === 'keep', isle = s.id.startsWith('isle-'), q = Math.min(0.22, s.h.x * 0.2, s.h.z * 0.2, s.h.y * 0.2);
  return crag({ ...s, c: { ...s.c, y: s.c.y - q }, h: { x: s.h.x - q, y: s.h.y - q * 0.5, z: s.h.z - q } }, { cell: 1.6, rough: 0.6, taper: isle ? 0.72 : whole ? 0 : 0.34, down: whole || isle ? 0 : Math.min(16, s.c.y - s.h.y - floor), tint: 0 });
}
const SIDE = 34;
/** Every walkable stone in the level, merged by place and by matter so each view draws few of them. */
export function stone(r: () => number): Group {
  const g = new Group(), bins = new Map<string, { m: Material; near: BufferGeometry[]; far: BufferGeometry[]; shade: BufferGeometry[]; z: number }>(), bits = new Map<string, { m: Material; g: BufferGeometry[] }>();
  const at = (s: Solid) => `${Math.floor(s.c.x / SIDE)},${Math.floor(s.c.z / SIDE)}`;
  const bit = (s: Solid, key: string, m: Material, geo: BufferGeometry[]) => { const k = at(s) + key; let b = bits.get(k); if (!b) bits.set(k, b = { m, g: [] }); b.g.push(...geo); };
  for (const s of level.solids) {
    const skin = s.skin ?? 'rock'; if (skin === 'flesh' || /^(cliff|portal|lintel)/.test(s.id) || s.id === 'rungs4' || s.id.startsWith('risen') || s.id.startsWith('ruin') || s.id.startsWith('tooth')) continue;
    const kind = s.climb || skin === 'masonry' ? 'm' : skin === 'ice' ? 'i' : 'r', m = kind === 'm' ? masonry() : kind === 'i' ? slick() : rock(), k = at(s) + kind; let b = bins.get(k); if (!b) bins.set(k, b = { m, near: [], far: [], shade: [], z: (Math.floor(s.c.z / SIDE) + 1) * SIDE });
    if (grown(s)) { b.shade.push(s.id.startsWith('menhir') ? menhir(s) : shadow(s, FLOOR)); continue; }
    if (needle(s)) { b.shade.push(shadow(s, FLOOR)); continue; }
    // Under scanned rock only a dark body is needed, a stride within it; its floor is the floor.
    const under = clad(s) ? { ...s, h: { ...s.h, x: s.h.x - 0.55, z: s.h.z - 0.55 } } : s, f = draw(under, true); b.near.push(draw(under)); b.far.push(f); b.shade.push(kind === 'm' ? core(s) : s.id.startsWith('menhir') ? f : shadow(s, FLOOR));
    if (s.climb) bit(s, 'm', masonry(), [headers(s, HOLD, s.id.length * 77 + Math.round(s.c.z * 9))]);
    if (s.id.startsWith('isle-') || s.id.startsWith('float')) bit(s, 'r', rock(), roots(s, r));
    if (kind === 'r' && s.h.x < 12 && s.h.y > 1.3 && !s.id.startsWith('menhir')) bit(s, 'r', rock(), rubble(s, r));
  }
  for (const b of bins.values()) { const mesh = (q: BufferGeometry[]) => { const o = new Mesh(mergeGeometries(q), b.m); o.receiveShadow = true; return o; }, cast = new Mesh(mergeGeometries(b.shade.map(q => { q = q.clone(); for (const n of ['normal', 'uv', 'color']) q.deleteAttribute(n); return q; })), ghost); cast.castShadow = true; cast.layers.set(UNSEEN); g.add(cast); if (b.near.length) g.add(new Near(mesh(b.near), mesh(b.far), 32, b.z < -235)); }
  // Holds and rubble are too small to be worth drawing into the shadow map, or from afar.
  for (const b of bits.values()) { const o = new Mesh(mergeGeometries(b.g), b.m); o.receiveShadow = true; g.add(o); b.g.forEach(q => q.dispose()); }
  g.add(figures(), steps()); const rocks = ledges(); g.add(rocks); g.userData.tick = rocks.userData.tick; g.userData.ready = rocks.userData.ready; return g;
}
/** The stairs that come up out of the tower: one on the crown when the brute falls, and three on the setback for whoever is thrown there. */
export function stair(): Group {
  const root = new Group(), all = level.solids.filter(q => q.id === 'rungs4' || q.id.startsWith('risen')).map(s => {
    const down = -2 * s.h.y - 0.4, o = new Mesh(mergeGeometries([draw(s), headers(s, HOLD, 77)]), masonry(true)); o.castShadow = o.receiveShadow = true; o.position.y = down; root.add(o); return { id: s.id, down, o };
  });
  const tick: Tick = (_t, dt, sim) => { for (const { id, down, o } of all) { o.position.y = sim.hidden.has(id) ? down : Math.min(0, o.position.y + dt * 6); o.visible = o.position.y > down; } }; root.userData.tick = tick; return root;
}
/** The teeth: each gives way under whoever stands on it, sinks, and is thrust up again. */
export function teeth(): Group {
  const names = level.solids.filter(q => q.id.startsWith('tooth')), T = stacks(names);
  if (T) { // Where each is: sunk, or how far it shakes.
    const y = names.map(() => 0); names.forEach((_, i) => T.put(i, 0, 0)); let still = false;
    const tick: Tick = (t, dt, sim) => { let moved = false; names.forEach((s, i) => { const c = sim.crumbling.get(s.id) ?? 0, to = sim.hidden.has(s.id) ? Math.max(-90, y[i]! - dt * 34) : Math.min(0, y[i]! + dt * 26); if (to !== y[i] || c || !still) { y[i] = to; T.put(i, Math.sin(t * 71) * 0.05 * c, to); moved ||= c > 0 || to !== 0; } }); if (moved || !still) T.done(); still = !moved; };
    T.root.userData.tick = tick; return T.root;
  }
  const root = new Group(), all = level.solids.filter(q => q.id.startsWith('tooth')).map(s => {
    const cap = crag(small('cap', [s.c.x, s.c.y + s.h.y + 1.8, s.c.z], [0.2, 1.95, 0.2], s.yaw), { cell: 0.3, rough: 0.14, taper: -3.2, down: 0, tint: 0xb7bdca }), o = new Mesh(mergeGeometries([draw(s), cap]), rock(true)); o.castShadow = o.receiveShadow = true; root.add(o); return { id: s.id, o };
  });
  const tick: Tick = (t, dt, sim) => { for (const { id, o } of all) { const c = sim.crumbling.get(id) ?? 0, y = o.position.y; o.position.y = sim.hidden.has(id) ? Math.max(-90, y - dt * 34) : Math.min(0, y + dt * 26); o.position.x = Math.sin(t * 71) * 0.05 * c; o.visible = o.position.y > -89; } }; root.userData.tick = tick; return root;
}
/** The floor that the wind carries, with what hangs from it, drawn where the simulation has it now. */
export function ruin(r: () => number): Group {
  const g = new Group(), parts = level.solids.filter(q => q.id.startsWith('ruin')), floor = parts.find(q => q.id === 'ruin')!, home = { ...floor.c };
  const add = (geo: BufferGeometry[], m: Material, shade: boolean) => { const o = new Mesh(mergeGeometries(geo), m); o.castShadow = shade; o.receiveShadow = true; g.add(o); };
  add(parts.map(s => draw(s)), masonry(true), true); // Its floor is thin: whatever hangs from it is let down until none of it stands through.
  const under = home.y + floor.h.y - 0.5, deep = torn(floor), hung = deep ? [] : roots(floor, r); if (deep) g.add(deep); for (const q of hung) { q.computeBoundingBox(); q.translate(0, Math.min(0, under - q.boundingBox!.max.y), 0); }
  add([...hung, ...rubble(floor, r)], rock(true), false);
  // The same blend between ticks as the man who stands on it, or he would tremble against the stone.
  const DT = 1 / 60; let last = 0, acc = 0;
  const tick: Tick = (_t, dt, sim) => { const m = sim.movers.find(q => q.solid === 'ruin'); if (!m) return; acc = Math.min(DT, Math.max(0, acc + dt - (sim.tick - last) * DT)); last = sim.tick; const k = acc / DT; g.position.set(m.prev.x + (m.c.x - m.prev.x) * k - home.x, m.prev.y + (m.c.y - m.prev.y) * k - home.y, m.prev.z + (m.c.z - m.prev.z) * k - home.z); };
  g.userData.tick = tick; return g;
}
export { small };
