import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, Object3D, PlaneGeometry, type BufferGeometry, type Material } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lots } from '../../split.ts';
import type { Solid } from '../../../sim/types.ts';
import { rng } from '../../../sim/math.ts';
import { FIRE_Y, LOOK, MOVING, PLAN, SIGHT } from '../../../levels/heresy/plan.ts';
import type { Tick } from '../types.ts';
import { Bag, block, boulder, cliff } from './geo.ts';
import { EMBER, MATTER, RIM, SEEN, TRAVEL, U, VOID } from './matter.ts';

type Box = { x: number; z: number; w: number; d: number; top: number; h: number };
const boxOf = (s: Solid): Box => ({ x: s.c.x, z: s.c.z, w: s.h.x * 2, d: s.h.z * 2, top: s.c.y + s.h.y, h: s.h.y * 2 });
const span = (len: number, step: number) => { const n = Math.max(1, Math.round(len / step)), s = len / n; return Array.from({ length: n + 1 }, (_, i) => -len / 2 + i * s); };
/** Runs `f` along the four sides: offset along the side, outward normal, and the point on the face. */
const sides = (b: Box, step: number, inset: number, f: (x: number, z: number, onX: boolean, i: number) => void) => { for (const s of [-1, 1]) { span(b.w - inset * 2, step).forEach((o, i) => f(b.x + o, b.z + s * b.d / 2, false, i)); span(b.d - inset * 2, step).forEach((o, i) => f(b.x + s * b.w / 2, b.z + o, true, i)); } };

/** The thin line of fire inlaid round a walkable edge. */
function rim(bag: Bag, b: Box, inset = 0.28) { const y = b.top + 0.012; for (const s of [-1, 1]) { bag.add(RIM, block(b.w - inset * 2, 0.024, 0.035, 0.004), b.x, y, b.z + s * (b.d / 2 - inset), 0, false); bag.add(RIM, block(0.035, 0.024, b.d - inset * 2, 0.004), b.x + s * (b.w / 2 - inset), y, b.z, 0, false); } }

const plain = (w: number, h: number, d: number) => new BoxGeometry(w, h, d).deleteAttribute('uv');
/** Climbable faces are columbaria: shelves and posts over burial niches, some sealed, some broken open. Every ledge is a handhold. */
function niches(bag: Bag, b: Box, r: () => number, lit = 0.07) {
  // What stands in ash is not carved below it.
  const foot = PLAN.solids.reduce((y, q) => { const o = boxOf(q); return o.top < b.top - 1 && Math.abs(o.x - b.x) + b.w / 2 <= o.w / 2 && Math.abs(o.z - b.z) + b.d / 2 <= o.d / 2 ? Math.max(y, o.top - 1) : y; }, b.top - b.h);
  const m = MATTER.climb; bag.add(MATTER.tomb, block(b.w - 0.5, b.h, b.d - 0.5), b.x, b.top - b.h / 2, b.z);
  for (let y = b.top - 0.2; y > foot;) {
    const row = 0.78 + r() * 0.3, thick = 0.16 + r() * 0.1; bag.add(m, block(b.w - r() * 0.05, thick, b.d - r() * 0.05, 0.05), b.x, y, b.z);
    for (const s of [-1, 1]) for (const onX of [false, true]) {
      const len = onX ? b.d : b.w, half = (onX ? b.w : b.d) / 2;
      const put = (mat: Material, along: number, wide: number, high: number, deep: number, out: number, dy = 0) => bag.add(mat, plain(onX ? deep : wide, high, onX ? wide : deep), b.x + (onX ? s * (half - out) : along), y - row / 2 + dy, b.z + (onX ? along : s * (half - out)), 0, mat === m);
      // Only the front of a dark or burning niche is ever seen.
      const pane = (mat: Material, along: number, wide: number, high: number, out: number, dy = 0) => bag.add(mat, new PlaneGeometry(wide, high).deleteAttribute('uv'), b.x + (onX ? s * (half - out) : along), y - row / 2 + dy, b.z + (onX ? along : s * (half - out)), onX ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI, false);
      for (let o = -len / 2 + 0.12; o < len / 2;) {
        put(m, Math.min(o, len / 2 - 0.12), 0.16 + r() * 0.1, row, 0.24, 0.12); const cell = 0.8 + r() * 0.75, mid = o + cell / 2, wide = Math.min(cell - 0.2, (len / 2 - 0.15 - mid) * 2), k = r(); o += cell; if (wide < 0.25) continue;
        if (k < lit) pane(EMBER, mid, wide * 0.8, row * 0.6, 0.215, -0.06); else if (k < 0.42) pane(VOID, mid, wide, row * 0.86, 0.22); else if (k < 0.8) { put(MATTER.slab, mid, wide * 0.94, row * 0.74, 0.08, 0.2, -0.03); if (k < 0.55) put(m, mid, 0.2, 0.07, 0.1, 0.13); }
      }
    }
    y -= row;
  }
  bag.add(m, block(b.w + 0.24, 0.3, b.d + 0.24, 0.07), b.x, b.top - 0.15, b.z);
}
/** Five ways of marking a lid, none higher than a boot sole. */
function relief(bag: Bag, { x, z, w, d, top }: Box, r: () => number) {
  const M = MATTER.slab, L = Math.min(w, d), kind = Math.floor(r() * 5), put = (a: number, b: number, dx: number, dz: number, ry = 0) => bag.add(M, block(a, 0.06, b, 0.02), x + dx, top + 0.02, z + dz, ry);
  if (kind === 0) { put(0.42, L * 0.62, 0, 0); put(L * 0.4, 0.42, 0, -L * 0.12); }
  else if (kind === 1) for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; put(0.3, L * 0.13, Math.cos(a) * L * 0.3, Math.sin(a) * L * 0.3, -a); }
  else if (kind === 2) for (let i = 0; i < 6; i++) put(w * (0.34 + r() * 0.3), 0.16, (r() - 0.5) * 0.4, (i - 2.5) * d * 0.115);
  else if (kind === 3) { put(L * 0.26, L * 0.44, 0, L * 0.06); put(L * 0.17, L * 0.17, 0, -L * 0.27, 0.78); put(L * 0.34, L * 0.1, 0, -L * 0.13); } // a hooded figure worn almost flat
  else { put(0.16, L * 0.66, 0, 0); put(L * 0.24, 0.16, 0, L * 0.2); put(0.34, 0.34, 0, L * 0.36, 0.78); } // a sword
}
/** A sarcophagus on a tall pier, its lid propped open on stubs, burning inside. */
function tomb(bag: Bag, b: Box, r: () => number) {
  const T = MATTER.tomb, { x, z, w, d, top } = b;
  bag.add(MATTER.slab, block(w + 0.3, 0.4, d + 0.3, 0.08), x, top - 0.2, z); bag.add(T, block(w, 0.16, d, 0.05), x, top - 0.48, z); rim(bag, b);
  relief(bag, b, r);
  bag.add(EMBER, block(w - 0.7, 0.66, d - 0.7), x, top - 0.86, z, 0, false);
  sides(b, 1.9, 0.4, (px, pz) => bag.add(T, block(0.34, 0.62, 0.34, 0.04), x + (px - x) * 0.93, top - 0.86, z + (pz - z) * 0.93));
  bag.add(T, block(w, 0.24, d, 0.08), x, top - 1.28, z); bag.add(T, block(w - 0.4, 2, d - 0.4), x, top - 2.4, z);
  sides(b, 1.25, 0.25, (px, pz, onX, i) => { bag.add(T, block(0.26, 2, 0.26, 0.05), x + (px - x) * 0.97, top - 2.4, z + (pz - z) * 0.97); if (r() < 0.45 && i) { const s = onX ? Math.sign(px - x) : Math.sign(pz - z); bag.add(EMBER, block(onX ? 0.05 : 0.3, 1.05, onX ? 0.3 : 0.05, 0.01), onX ? x + s * (w / 2 - 0.19) : px - 0.62, top - 2.35, onX ? pz - 0.62 : z + s * (d / 2 - 0.19), 0, false); } });
  bag.add(T, block(w + 0.4, 0.4, d + 0.4, 0.12), x, top - 3.5, z);
  const deep = top - 3.7 - FIRE_Y + 1; bag.add(T, block(w - 0.9, deep, d - 0.9, 0.15), x, top - 3.7 - deep / 2, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bag.add(T, block(1, deep, 1, 0.12), x + sx * (w / 2 - 0.5), top - 3.7 - deep / 2, z + sz * (d / 2 - 0.5));
  for (let y = top - 7; y > FIRE_Y + 1; y -= 4 + r() * 2) bag.add(T, block(w - 0.3, 0.45, d - 0.3, 0.1), x, y, z);
}
/** A closed chest at ground level: something to vault or hop. */
function chest(bag: Bag, b: Box) { const T = MATTER.slab, lid = Math.min(0.3, b.h * 0.3); bag.add(T, block(b.w, lid, b.d, 0.07), b.x, b.top - lid / 2, b.z); bag.add(EMBER, block(b.w - 0.24, 0.06, b.d - 0.24, 0.01), b.x, b.top - lid - 0.03, b.z, 0, false); bag.add(T, block(b.w - 0.2, b.h - lid - 0.06, b.d - 0.2, 0.05), b.x, b.top - lid - 0.06 - (b.h - lid - 0.06) / 2, b.z); if (b.h > 1.4) sides(b, 1.4, 0.2, (px, pz) => bag.add(T, block(0.3, b.h - lid - 0.1, 0.3, 0.05), b.x + (px - b.x) * 0.97, b.top - lid - 0.05 - (b.h - lid - 0.1) / 2, b.z + (pz - b.z) * 0.97)); }

function iron(bag: Bag, b: Box, r: () => number) {
  const M = MATTER.iron; bag.add(M, block(b.w, b.h, b.d, 0.15), b.x, b.top - b.h / 2, b.z);
  for (let y = b.top - 3; y > Math.max(b.top - b.h, FIRE_Y); y -= 6) bag.add(M, block(b.w + 0.3, 0.5, b.d + 0.3, 0.1), b.x, y, b.z);
  if (b.d < 60) return;
  // The long wall of Dis: buttress towers, battlements, and slits that show the furnace behind.
  const face = b.x - b.w / 2; for (const o of span(b.d, 17)) { bag.add(M, block(2.2, b.h + 9, 5.5, 0.3), face + 0.3, b.top + 4.5 - b.h / 2, b.z + o); for (const q of [-1.9, 0, 1.9]) bag.add(M, block(2.6, 1.8, 1.1, 0.1), face + 0.3, b.top + 9.8, b.z + o + q); for (let y = 7; y < b.top + 5; y += 6.5) bag.add(EMBER, block(0.06, 2.4, 0.34, 0.01), face - 0.83, y, b.z + o, 0, false); }
  for (const o of span(b.d, 3.4)) { bag.add(M, block(1.6, 1.9, 1.9, 0.1), face + 0.8, b.top + 0.95, b.z + o); if (r() < 0.5) bag.add(EMBER, block(0.06, 1.1, 0.22, 0.01), face - 0.02, 13 + r() * 10, b.z + o + 1.5, 0, false); }
}
function house(bag: Bag, b: Box, r: () => number) {
  const T = MATTER.tomb; if (b.top < 5) { bag.add(MATTER.road, block(b.w, b.h, b.d, 0.1), b.x, b.top - b.h / 2, b.z); return; }
  bag.add(T, block(b.w, b.h, b.d, 0.12), b.x, b.top - b.h / 2, b.z);
  for (const [y, k, t] of [[b.top - 0.4, 0.7, 0.8], [b.top - 1.3, 0.35, 0.5], [b.top - 7.6, 0.4, 0.45], [2.9, 0.35, 0.8]]) if (y > b.top - b.h) bag.add(T, block(b.w + k, t, b.d + k, 0.1), b.x, y, b.z);
  sides(b, 3.8, 0.6, (px, pz, onX, i) => { const foot = b.top - b.h; bag.add(T, block(onX ? 0.5 : 0.9, b.h - 1.5, onX ? 0.9 : 0.5, 0.1), px, foot + (b.h - 1.5) / 2, pz); if (!i || b.d < 1) return; const ox = onX ? 0 : -1.9, oz = onX ? -1.9 : 0; for (const y of [foot + 4.6, b.top - 4.6]) if (y > foot + 2 && r() < 0.7) bag.add(r() < 0.28 ? EMBER : VOID, block(onX ? 0.06 : 1.1, 2.3, onX ? 1.1 : 0.06, 0.01), px + ox, y, pz + oz, 0, false); });
}
/** The lids that travel, each its own tomb. Built where it stands highest, so its pier always reaches the fire. */
export function lids(): Object3D {
  const g = new Group(), parts = PLAN.movers.map((m, i) => {
    const s = PLAN.solids.find(q => q.id === m.solid)!, up = Math.max(...m.path.map(p => p.y)), b = boxOf(s), o = new Group(), bag = new Bag();
    if (b.h < 3) { // a lid adrift: it hangs in the air on its own fire
      const t = b.top + up; bag.add(MATTER.slab, block(b.w, 0.5, b.d, 0.1), b.x, t - 0.25, b.z); bag.add(EMBER, block(b.w - 0.8, 0.3, b.d - 0.8, 0.02), b.x, t - 0.6, b.z, 0, false); bag.add(MATTER.tomb, block(b.w - 0.5, 0.5, b.d - 0.5, 0.15), b.x, t - 0.95, b.z); rim(bag, { ...b, top: t });
    } else tomb(bag, { ...b, top: b.top + up }, rng(i * 97 + 3));
    bag.into(o);
    o.traverse(q => { if (q instanceof Mesh) { q.material = TRAVEL.get(q.material) ?? q.material; } }); g.add(o); return { id: m.id, o, c: { ...s.c }, up };
  });
  g.userData.tick = ((_time, _dt, sim) => { for (const { id, o, c, up } of parts) { const m = sim.movers.find(q => q.id === id); if (m) { o.position.set(m.c.x - c.x, m.c.y - c.y - up, m.c.z - c.z); o.visible = m.c.y - c.y > 0.2 || up < 5; } } }) satisfies Tick;
  return g;
}
/** The blind field: twenty lids cut from one pattern, so that nothing but the far fire tells the true from the false. */
export function sight(): Object3D {
  const g = new Group(), pick = (sound: boolean) => {
    const spots = SIGHT.filter(q => q.sound === sound), bag = new Bag(), w = 4.4; tomb(bag, { x: 0, z: 0, w, d: w, top: 0, h: 17 }, rng(5));
    bag.add(EMBER, block(1.5, 0.03, 1.5, 0.01), 0, 0.07, 0, Math.PI / 4, false); // a lozenge of light on top, to be read from the seer's stone
    const part = bag.into(new Group()); return part.children.map(c => {
      const m = c as Mesh, mat = m.material === EMBER || m.material === RIM ? sound ? SEEN : VOID : m.material, q = new InstancedMesh(m.geometry, mat as Material, spots.length);
      q.castShadow = m.castShadow; q.receiveShadow = true;
      spots.forEach((s, i) => q.setMatrixAt(i, new Matrix4().setPosition(s.x, s.top, s.z))); q.computeBoundingSphere(); g.add(q); return { q, spots }; // they only sink a little from here, so these bounds hold
    });
  };
  const sets = [...pick(true), ...pick(false)], M = new Matrix4(); let was = '';
  g.userData.tick = ((time, dt, sim) => {
    const see = sim.fired.has('sight') || sim.fired.has('nameless') ? 1 : 0, wake = sim.fired.has('nameless') ? 1 : 0;
    const P = sim.player.p; U.me.value.set(P.x, P.y, P.z); U.seer.value += (see - U.seer.value) * (1 - Math.exp(-dt * 1.5)); U.awake.value += (wake - U.awake.value) * (1 - Math.exp(-dt * 1.5));
    const now = SIGHT.map(q => sim.hidden.has(q.id) ? 'x' : sim.crumbling.has(q.id) ? 'c' : '.').join(''); if (now === was && !now.includes('c')) return; was = now;
    for (const { q, spots } of sets) { spots.forEach((s, i) => { const c = sim.crumbling.get(s.id) ?? 0, k = sim.hidden.has(s.id) ? 0 : 1; q.setMatrixAt(i, M.makeScale(k, k, k).setPosition(s.x + Math.sin(time * 71) * 0.05 * c, s.top - c * 0.12, s.z + Math.sin(time * 61) * 0.05 * c)); }); q.instanceMatrix.needsUpdate = true; }
  }) satisfies Tick;
  return g;
}
/** Every solid of the level, drawn once, as the city it stands for. */
export function city(): Object3D {
  const g = new Group(), bag = new Bag();
  PLAN.solids.forEach((s, i) => {
    if (MOVING.has(s.id)) return;
    const b = boxOf(s), r = rng(i * 131 + 7), look = LOOK.get(s.id);
    switch (look) {
      case 'lid': if (b.h < 3) { bag.add(MATTER.slab, block(b.w, b.h, b.d, 0.1), b.x, b.top - b.h / 2, b.z); rim(bag, b, 0.2); for (const e of [-1, 1]) if (b.d > 10) bag.add(MATTER.tomb, block(b.w + 0.5, 0.5, 0.6, 0.08), b.x, b.top - b.h - 0.2, b.z + e * b.d * 0.3); } else tomb(bag, b, r); break;
      case 'stack': niches(bag, b, r, b.w > 15 ? 0 : 0.07); break;
      case 'unseen': break;
      case 'plinth': bag.add(MATTER.slab, block(b.w, b.h, b.d, 0.15), b.x, b.top - b.h / 2, b.z); bag.add(MATTER.slab, block(b.w + 0.4, 0.4, b.d + 0.4, 0.1), b.x, b.top - b.h + 0.3, b.z); break;
      case 'tomb': if (s.climb) { niches(bag, { ...b, top: b.top - 0.4, h: b.h - 0.4 }, r); bag.add(MATTER.road, block(b.w + 0.3, 0.4, b.d + 0.3, 0.08), b.x, b.top - 0.2, b.z); rim(bag, b); } else chest(bag, b); break;
      case 'grave': chest(bag, b); break;
      case 'great': great(bag, b); break;
      case 'iron': iron(bag, b, r); break;
      case 'house': house(bag, b, r); break;
      case 'crag': bag.add(MATTER.crag, cliff(b.w, b.h, b.d, i), b.x, b.top, b.z); break;
      default: bag.add(look === 'ash' ? MATTER.crag : MATTER.road, look === 'ash' ? cliff(b.w, b.h, b.d, i) : block(b.w, b.h, b.d, 0.12), b.x, look === 'ash' ? b.top : b.top - b.h / 2, b.z);
    }
  });
  // "Great rocks broken in a circle" (11.2), and fallen stone along the foot of the wall. All of it off the playable footprint.
  const r = rng(11); for (let i = 0; i < 26; i++) { const a = (i % 2 ? 1 : -1) * (0.95 + Math.floor(i / 2) / 12 * 1.35), q = 22 + r() * 7; // north and south only: the way in and the way down stay open
    bag.add(MATTER.crag, boulder(3 + r() * 4.5, i, 3), -238 + Math.cos(a) * q * 0.95, -9 + r() * 5, -279 + Math.sin(a) * q); }
  // Lamp-stones down the crag: each stands on the next step and shows over the edge of the one before.
  for (const [x, y, z] of [[-255.5, -3, -286.5], [-263.5, -6.5, -272.5], [-272, -9.5, -284.8]]) { bag.add(MATTER.slab, block(0.9, 6.4, 0.9, 0.14), x, y + 3.2, z); bag.add(EMBER, block(0.94, 1.3, 0.4, 0.03), x, y + 5.4, z, 0, false); bag.add(EMBER, block(0.4, 1.3, 0.94, 0.03), x, y + 5.4, z, 0, false); bag.add(MATTER.slab, block(1.3, 0.3, 1.3, 0.08), x, y + 6.5, z); }
  bag.into(g); return g;
}
function great(bag: Bag, b: Box) {
  const T = MATTER.slab, y0 = b.top - b.h; bag.add(T, block(b.w + 1.6, 0.4, b.d + 1.2, 0.1), b.x, y0 + 0.2, b.z);
  for (const s of [-1, 1]) { bag.add(T, block(b.w, b.h, 1.1, 0.12), b.x, y0 + b.h / 2, b.z + s * (b.d / 2 - 0.55)); bag.add(T, block(1.1, b.h, b.d, 0.12), b.x + s * (b.w / 2 - 0.55), y0 + b.h / 2, b.z); }
  bag.add(T, block(b.w + 0.5, 0.5, 0.9, 0.1), b.x, b.top - 0.25, b.z + b.d / 2 - 0.3); bag.add(EMBER, block(b.w - 2, 0.3, b.d - 2, 0.02), b.x, b.top - 1.1, b.z, 0, false);
  // A blind arcade along the front, each arch holding a sliver of the fire within.
  for (const o of span(b.w - 1.4, 1.95)) { bag.add(T, block(0.42, b.h - 1, 0.4, 0.08), b.x + o, y0 + b.h / 2, b.z + b.d / 2 + 0.1); if (o < b.w / 2 - 1) { bag.add(VOID, block(1.2, 2.5, 0.05, 0.01), b.x + o + 0.97, y0 + 2, b.z + b.d / 2 + 0.01, 0, false); bag.add(EMBER, block(0.16, 1.7, 0.05, 0.01), b.x + o + 0.97, y0 + 1.8, b.z + b.d / 2 + 0.03, 0, false); } }
  // The raised lid behind him, carved with a ring like a dead sun.
  for (const s of [-1, 1]) bag.add(MATTER.iron, block(0.7, 19, 0.7, 0.1), b.x + s * (b.w / 2 - 0.6), y0 + 9.5, -303.35);
}
/** The necropolis beyond the road: "the sepulchres make all the place uneven" (9.115). */
export function field(): Object3D {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, rz = 0, rx = 0) => new BoxGeometry(w, h, d).deleteAttribute('uv').applyMatrix4(new Matrix4().makeRotationZ(rz).multiply(new Matrix4().makeRotationX(rx)).setPosition(x, y, z));
  // Four ways a lid can stand open: heaved up on one side, slid half off, thrown down against the wall, or upright like a headstone.
  const LIDS = [box(2.3, 0.3, 4.3, -0.5, 2.35, 0, 0.42), box(2.3, 0.3, 4.3, 0.9, 1.9, 0.5, -0.1), box(0.3, 2.3, 4.3, 1.45, 0.95, 0, 0.35), box(2.3, 4.2, 0.32, 0, 2.6, -2, 0, -0.12)];
  const body = [box(2, 1.7, 0.3, 0, 0.85, 1.85), box(2, 1.7, 0.3, 0, 0.85, -1.85), box(0.3, 1.7, 4, 0.85, 0.85, 0), box(0.3, 1.7, 4, -0.85, 0.85, 0), box(2.4, 0.3, 4.4, 0, 0.15, 0), box(1.5, 14, 3, 0, -7, 0)];
  const fire: BufferGeometry[] = [box(1.5, 0.1, 3.5, 0, 1.25, 0), box(2.03, 0.8, 0.14, 0, 0.9, 0.9), box(2.03, 0.8, 0.14, 0, 0.9, -0.9)];
  const r = rng(77), spots: Matrix4[] = [], o = new Object3D();
  for (let i = 0; i < 5200 && spots.length < 1300; i++) {
    const x = -330 + r() * 420, z = -430 + r() * 460; if (x > 3 && z > -140) continue; if (x < -222 && z < -225 && z > -330) continue;
    let near = 1e9; for (const s of PLAN.solids) near = Math.min(near, Math.hypot(Math.max(0, Math.abs(x - s.c.x) - s.h.x), Math.max(0, Math.abs(z - s.c.z) - s.h.z)));
    if (near < 4) continue; const k = 1 + r() * 1.7 + Math.min(1, near / 80) * 1.6;
    o.position.set(x, near < 15 ? FIRE_Y + 0.5 + r() * 2.5 : FIRE_Y + 1 + r() * Math.min(9, near * 0.16), z); o.rotation.set((r() - 0.5) * 0.12, Math.round(r() * 3) * Math.PI / 2 + (r() - 0.5) * 0.35, (r() - 0.5) * 0.12); o.scale.setScalar(k); o.updateMatrix(); spots.push(o.matrix.clone());
  }
  const g = new Group(); const lay = (geo: BufferGeometry, m: Material, at: Matrix4[], cuts: number) => { for (const lot of lots(at, cuts)) { const q = new InstancedMesh(geo, m, lot.length); lot.forEach((s, i) => q.setMatrixAt(i, s)); q.computeBoundingSphere(); g.add(q); } };
  LIDS.forEach((l, i) => lay(mergeGeometries([...body, l]), MATTER.dead, spots.filter((_, j) => j % 4 === i), 2)); lay(mergeGeometries(fire), EMBER, spots, 1); return g;
}
