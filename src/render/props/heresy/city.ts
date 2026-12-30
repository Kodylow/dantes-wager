import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, Object3D, type BufferGeometry, type Material } from 'three/webgpu';
import type { Solid } from '../../../sim/types.ts';
import { rng } from '../../../sim/math.ts';
import { FIRE_Y, LOOK, MOVING, PLAN, SIGHT } from '../../../levels/heresy/plan.ts';
import type { Tick } from '../types.ts';
import { Bag, block, boulder, laid, ledger, noise, type Laid } from './geo.ts';
import { broken, rock, type Fallen } from './rock.ts';
import { EMBER, FUSED, GHOST, GLOW, MATTER, RIM, SEEN, TRAVEL, U, VOID } from './matter.ts';

type Box = { x: number; z: number; w: number; d: number; top: number; h: number };
const boxOf = (s: Solid): Box => ({ x: s.c.x, z: s.c.z, w: s.h.x * 2, d: s.h.z * 2, top: s.c.y + s.h.y, h: s.h.y * 2 });
const span = (len: number, step: number) => { const n = Math.max(1, Math.round(len / step)), s = len / n; return Array.from({ length: n + 1 }, (_, i) => -len / 2 + i * s); };
/** Runs `f` along the four sides: offset along the side, outward normal, and the point on the face. */
const sides = (b: Box, step: number, inset: number, f: (x: number, z: number, onX: boolean, i: number) => void) => { for (const s of [-1, 1]) { span(b.w - inset * 2, step).forEach((o, i) => f(b.x + o, b.z + s * b.d / 2, false, i)); span(b.d - inset * 2, step).forEach((o, i) => f(b.x + s * b.w / 2, b.z + o, true, i)); } };

/** The thin line of fire inlaid round a walkable edge. */
function rim(bag: Bag, b: Box, inset = 0.28) { const y = b.top + 0.012; for (const s of [-1, 1]) { bag.add(RIM, block(b.w - inset * 2, 0.024, 0.035, 0.004), b.x, y, b.z + s * (b.d / 2 - inset), 0, false); bag.add(RIM, block(0.035, 0.024, b.d - inset * 2, 0.004), b.x + s * (b.w / 2 - inset), y, b.z, 0, false); } }

const plain = (w: number, h: number, d: number) => new BoxGeometry(w, h, d).deleteAttribute('uv');
/** Climbable faces are stumps of the old walls of Dis: every stone laid by itself, course on course and none quite true, worn back where the weather got in, some fallen out and the dark core showing,
 *  others left standing proud. Every one of those is a handhold. Bands of dressed stone bind it, and a walk on corbels runs round the top. */
function rampart(bag: Bag, b: Box, r: () => number) {
  // What stands in ash is not built below it.
  const foot = PLAN.solids.reduce((y, q) => { const o = boxOf(q); return o.top < b.top - 1 && Math.abs(o.x - b.x) + b.w / 2 <= o.w / 2 && Math.abs(o.z - b.z) + b.d / 2 <= o.d / 2 ? Math.max(y, o.top - 0.5) : y; }, Math.max(FIRE_Y + 0.5, b.top - b.h)), D = MATTER.tomb, tall = b.top - foot;
  bag.add(MATTER.iron, block(b.w - 0.66, tall, b.d - 0.66, 0.12), b.x, (b.top + foot) / 2, b.z);
  const seed = r() * 90, kinds = [MATTER.climb, MATTER.road, MATTER.iron, MATTER.slab], bands: number[] = []; for (let y = b.top - 6.5 - r() * 2; y > foot + 4; y -= 8 + r() * 3) bands.push(y);
  for (const s of [-1, 1]) for (const onX of [false, true]) {
    const len = onX ? b.d : b.w, half = (onX ? b.w : b.d) / 2, ry = onX ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI, set = kinds.map(() => [] as Laid[]);
    const lay = (m: Material, g: BufferGeometry, cast = false) => { g.translate(0, 0, half); bag.add(m, g, b.x, 0, b.z, ry, cast); };
    for (let y = foot, row = 0; y < b.top - 0.36; row++) {
      const h = Math.min(0.3 + r() * 0.26, b.top - 0.34 - y); if (h < 0.1) break;
      const band = bands.some(q => q > y && q <= y + h), end = row % 2 ? 0.55 : 1.05;
      for (let o = -len / 2; o < len / 2 - 0.02;) {
        // Long and short by turns at the corners, as masons bind them.
        const corner = o === -len / 2 || len / 2 - o <= end + 0.3; let w = corner ? (o === -len / 2 ? end : len / 2 - o) : 0.42 + r() * r() * 1.1; if (!corner && len / 2 - o - w < end + 0.3) w = Math.max(0.3, len / 2 - o - end); w = Math.min(w, len / 2 - o);
        const at = o + w / 2, X = b.x + (onX ? s * half : s * at), Z = b.z + (onX ? -s * at : s * half), worn = noise(X * 0.23 + seed, y * 0.17, Z * 0.23), hold = !corner && r() < 0.15, out = band ? 0.17 : hold ? 0.12 + r() * 0.1 : corner ? 0.02 + r() * 0.05 : -0.03 + r() * 0.06 - Math.max(0, worn - 0.08) * 0.55;
        if (band || corner && r() > 0.07 || !corner && r() > 0.035 + Math.max(0, worn - 0.2) * 0.9) set[band ? 3 : corner ? (r() < 0.5 ? 3 : 0) : Math.min(3, Math.floor(r() * 3.5))].push({ at, y: y + h / 2, w: w - 0.025, h: h - 0.022, out });
        o += w;
      }
      y += h;
    }
    set.forEach((q, i) => { if (q.length) lay(kinds[i], laid(q, r)); });
    // Arrow loops, long dark.
    if (len > 5 && tall > 7) for (let o = -len / 2 + 2.4 + r(); o < len / 2 - 2; o += 4.5 + r() * 4) { const y = foot + 4 + r() * Math.max(0, tall - 9); lay(VOID, plain(0.24, 1.7, 0.05).translate(o, y, 0.1)); for (const e of [-1, 1]) lay(D, block(0.24, 2, 0.4, 0.05).translate(o + e * 0.25, y, 0)); lay(D, block(0.95, 0.3, 0.46, 0.06).translate(o, y + 1.1, 0)); lay(D, block(0.8, 0.2, 0.44, 0.05).translate(o, y - 1.02, 0)); }
    // The corbels under the walk, a few of them gone.
    if (tall > 4) for (const o of span(len - 0.7, 0.95)) if (r() > 0.14) { lay(D, block(0.3, 0.3, 0.5, 0.06).translate(o, b.top - 0.5, 0.02), true); lay(D, block(0.26, 0.3, 0.34, 0.07).translate(o, b.top - 0.78, -0.01)); }
  }
  for (const [w, d, x, z] of [[b.w + 0.44, 0.8, 0, -1], [b.w + 0.44, 0.8, 0, 1], [0.8, b.d - 1.1, -1, 0], [0.8, b.d - 1.1, 1, 0]]) { const n = Math.max(1, Math.round((z ? w : d) / 1.3)), one = (z ? w : d) / n; for (let i = 0; i < n; i++) { const o = (i + 0.5) * one - (z ? w : d) / 2, j = r() * 0.09; bag.add(r() < 0.6 ? D : MATTER.slab, block(z ? one - 0.03 : w, 0.34, z ? d : one - 0.03, 0.07), b.x + (z ? o : x * (b.w / 2 - 0.25 + j)), b.top - 0.17 - r() * 0.015, b.z + (z ? z * (b.d / 2 - 0.25 + j) : o), (r() - 0.5) * 0.02); } }
  bag.add(MATTER.road, block(b.w - 0.9, 0.3, b.d - 0.9, 0.03), b.x, b.top - 0.16, b.z);
}
/** A sarcophagus on a tall pier, its lid propped open on stubs, burning inside. */
function tomb(bag: Bag, b: Box, r: () => number) {
  const T = MATTER.tomb, { x, z, w, d, top } = b;
  if (Math.min(w, d) > 8) { bag.add(MATTER.slab, ledger(w - 1.7, 0.4, d - 1.7, r), x, top - 0.2, z); for (const s of [-1, 1]) { const n = Math.round(w / 2.2), m = Math.round((d - 1.7) / 2.2); for (let i = 0; i < n; i++) bag.add(MATTER.slab, block((w + 0.3) / n - 0.03, 0.4, 1, 0.07), x + ((i + 0.5) / n - 0.5) * (w + 0.3), top - 0.2, z + s * (d / 2 - 0.35)); for (let i = 0; i < m; i++) bag.add(MATTER.slab, block(1, 0.4, (d - 1.7) / m - 0.03, 0.07), x + s * (w / 2 - 0.35), top - 0.2, z + ((i + 0.5) / m - 0.5) * (d - 1.7)); } }
  else bag.add(MATTER.slab, ledger(w + 0.3, 0.4, d + 0.3, r), x, top - 0.2, z);
  bag.add(T, block(w, 0.16, d, 0.05), x, top - 0.48, z); rim(bag, b);
  bag.add(EMBER, block(w - 0.7, 0.66, d - 0.7), x, top - 0.86, z, 0, false);
  sides(b, 1.9, 0.4, (px, pz) => bag.add(T, block(0.34, 0.62, 0.34, 0.04), x + (px - x) * 0.93, top - 0.86, z + (pz - z) * 0.93));
  bag.add(T, block(w, 0.24, d, 0.08), x, top - 1.28, z); bag.add(T, block(w - 0.4, 2, d - 0.4), x, top - 2.4, z);
  sides(b, 1.25, 0.25, (px, pz, onX, i) => { bag.add(T, block(0.26, 2, 0.26, 0.05), x + (px - x) * 0.97, top - 2.4, z + (pz - z) * 0.97); });
  bag.add(T, block(w + 0.4, 0.4, d + 0.4, 0.12), x, top - 3.5, z);
  const deep = top - 3.7 - FIRE_Y + 1; bag.add(T, block(w - 0.9, deep, d - 0.9, 0.15), x, top - 3.7 - deep / 2, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bag.add(T, block(1, deep, 1, 0.12), x + sx * (w / 2 - 0.5), top - 3.7 - deep / 2, z + sz * (d / 2 - 0.5));
  for (let y = top - 7; y > FIRE_Y + 1; y -= 4 + r() * 2) bag.add(T, block(w - 0.3, 0.45, d - 0.3, 0.1), x, y, z);
}
/** A closed tomb at ground level, something to vault or hop: a chest of upright slabs under a lid that has cracked across, with the fire showing only through the cracks. */
function chest(bag: Bag, b: Box, r: () => number) {
  const T = MATTER.slab, lid = Math.min(0.34, b.h * 0.3), y0 = b.top - b.h, tall = b.h - lid, wide = b.w >= b.d, len = wide ? b.w : b.d, deep = wide ? b.d : b.w, at = (m: Material, along: number, y: number, l: number, h: number, d: number, c: number, off = 0, ry = 0, cast = true) => bag.add(m, block(wide ? l : d, h, wide ? d : l, c), b.x + (wide ? along : off), y, b.z + (wide ? off : along), ry, cast);
  bag.add(EMBER, block(b.w - 0.5, 0.05, b.d - 0.5, 0.01), b.x, b.top - lid - 0.05, b.z, 0, false);
  // Uprights, each a slab of its own, on a plinth, with a moulding under the lid.
  const n = Math.max(2, Math.round(len / 1.7)), one = len / n; for (let i = 0; i < n; i++) at(T, (i + 0.5) * one - len / 2, y0 + tall / 2 - 0.01, one - 0.035, tall - 0.02, deep - 0.24 - r() * 0.06, 0.05); at(MATTER.tomb, 0, y0 + 0.1, len, 0.2, deep - 0.04, 0.05); if (tall > 1) { at(MATTER.tomb, 0, b.top - lid - 0.1, len - 0.06, 0.16, deep - 0.1, 0.05); for (let i = 0; i <= n; i++) at(MATTER.tomb, Math.max(-len / 2 + 0.17, Math.min(len / 2 - 0.17, i * one - len / 2)), y0 + tall / 2, 0.3, tall - 0.2, deep - 0.08, 0.06); }
  // The lid, broken in two to four, no piece quite true to the next.
  let o = -len / 2; const parts = Math.max(2, Math.round(len / 3)); for (let i = 0; i < parts; i++) { const l = i === parts - 1 ? len / 2 - o : len / parts * (0.75 + r() * 0.5), gapOf = 0.05 + r() * 0.09; bag.add(T, ledger(wide ? l - gapOf : deep, lid, wide ? deep : l - gapOf, r, 2.6), b.x + (wide ? o + l / 2 : 0), b.top - lid / 2 - r() * 0.012, b.z + (wide ? 0 : o + l / 2), (r() - 0.5) * 0.02); o += l; }
}

function iron(bag: Bag, b: Box, r: () => number) {
  const M = MATTER.iron; bag.add(M, block(b.w, b.h, b.d, 0.15), b.x, b.top - b.h / 2, b.z);
  for (let y = b.top - 3; y > Math.max(b.top - b.h, FIRE_Y); y -= 6) bag.add(M, block(b.w + 0.3, 0.5, b.d + 0.3, 0.1), b.x, y, b.z);
  if (b.d < 60) return;
  // The long wall of Dis, as in the court: rubble between buttress towers, a walk on corbels, battlements half fallen, and dark loops.
  const face = b.x - b.w / 2, D = MATTER.tomb;
  for (const o of span(b.d, 17)) { const up = 4 + r() * 5, w = 5.2 + r(); bag.add(M, block(2.2, b.h + up, w, 0.3), face + 0.3, b.top + up / 2 - b.h / 2, b.z + o); bag.add(M, block(2.9, 1.2, w + 0.8, 0.2), face + 0.2, b.top + up - 2, b.z + o); for (let q = -2.2; q < 2.4; q += 1.45) { bag.add(D, block(0.5, 0.7, 0.4, 0.08), face - 1.05, b.top + up - 2.9, b.z + o + q); if (r() < 0.7) bag.add(M, block(2.7, 0.8 + r() * 1.5, 0.95, 0.12), face + 0.2, b.top + up + 0.6, b.z + o + q); } for (let y = 5; y < b.top + 2; y += 7.5) { bag.add(VOID, block(0.06, 2, 0.3, 0.01), face - 0.83, y, b.z + o, 0, false); for (const e of [-1, 1]) bag.add(D, block(0.24, 2.4, 0.26, 0.05), face - 0.84, y, b.z + o + e * 0.3); bag.add(D, block(0.3, 0.32, 1.1, 0.06), face - 0.84, y + 1.3, b.z + o); } }
  for (const o of span(b.d, 2.7)) { bag.add(D, block(0.7, 0.9, 0.5, 0.1), face - 0.2, b.top - 1, b.z + o); if (r() < 0.74) bag.add(M, block(1.4, 0.7 + r() * 1.5, 1.7, 0.14), face + 0.6, b.top + 0.5, b.z + o); } bag.add(M, block(1.6, 0.5, b.d, 0.08), face + 0.1, b.top - 0.3, b.z);
}
function house(bag: Bag, b: Box, r: () => number) {
  const T = MATTER.climb; if (b.top < 5) { bag.add(MATTER.road, block(b.w, b.h, b.d, 0.1), b.x, b.top - b.h / 2, b.z); return; }
  bag.add(T, block(b.w, b.h, b.d, 0.12), b.x, b.top - b.h / 2, b.z);
  for (const [y, k, t] of [[b.top - 0.4, 0.7, 0.8], [b.top - 1.3, 0.35, 0.5], [b.top - 7.6, 0.4, 0.45], [2.9, 0.35, 0.8]]) if (y > b.top - b.h) bag.add(T, block(b.w + k, t, b.d + k, 0.1), b.x, y, b.z);
  sides(b, 3.8, 0.6, (px, pz, onX, i) => { const foot = b.top - b.h; bag.add(T, block(onX ? 0.5 : 0.9, b.h - 1.5, onX ? 0.9 : 0.5, 0.1), px, foot + (b.h - 1.5) / 2, pz); if (!i || b.d < 1) return; const ox = onX ? 0 : -1.9, oz = onX ? -1.9 : 0; for (const y of [foot + 4.6, b.top - 4.6]) if (y > foot + 2 && r() < 0.7) { bag.add(VOID, block(onX ? 0.06 : 0.9, 2.3, onX ? 0.9 : 0.06, 0.01), px + ox, y, pz + oz, 0, false); for (const e of [-1, 1]) bag.add(MATTER.slab, block(onX ? 0.4 : 0.26, 2.5, onX ? 0.26 : 0.4, 0.05), px + ox + (onX ? 0 : e * 0.56), y, pz + oz + (onX ? e * 0.56 : 0)); bag.add(MATTER.slab, block(onX ? 0.5 : 1.6, 0.34, onX ? 1.6 : 0.5, 0.06), px + ox, y + 1.35, pz + oz); } });
}
/** The lids that travel, each its own tomb. Built where it stands highest, so its pier always reaches the fire. */
export function lids(): Object3D {
  const g = new Group(), parts = PLAN.movers.map((m, i) => {
    const s = PLAN.solids.find(q => q.id === m.solid)!, up = Math.max(...m.path.map(p => p.y)), b = boxOf(s), o = new Group(), bag = new Bag();
    if (b.h < 3) { // a lid adrift: it hangs in the air on its own fire
      const t = b.top + up; bag.add(MATTER.slab, ledger(b.w, 0.5, b.d, rng(i * 97 + 3)), b.x, t - 0.25, b.z); bag.add(EMBER, block(b.w - 0.8, 0.3, b.d - 0.8, 0.02), b.x, t - 0.6, b.z, 0, false); bag.add(MATTER.tomb, block(b.w - 0.5, 0.5, b.d - 0.5, 0.15), b.x, t - 0.95, b.z); rim(bag, { ...b, top: t });
    } else tomb(bag, { ...b, top: b.top + up }, rng(i * 97 + 3));
    bag.fuse(o, TRAVEL, GHOST); g.add(o); return { id: m.id, o, c: { ...s.c }, up };
  });
  g.userData.tick = ((_time, _dt, sim) => { for (const { id, o, c, up } of parts) { const m = sim.movers.find(q => q.id === id); if (m) { o.position.set(m.c.x - c.x, m.c.y - c.y - up, m.c.z - c.z); o.visible = m.c.y - c.y > 0.2 || up < 5; } } }) satisfies Tick;
  return g;
}
/** The blind field: twenty lids cut from one pattern, so that nothing but the far fire tells the true from the false. */
export function sight(): Object3D {
  const g = new Group(), pick = (sound: boolean) => {
    const spots = SIGHT.filter(q => q.sound === sound), bag = new Bag(), w = 4.4; tomb(bag, { x: 0, z: 0, w, d: w, top: 0, h: 17 }, rng(5));
    bag.add(EMBER, block(1.5, 0.03, 1.5, 0.01), 0, 0.07, 0, Math.PI / 4, false); // a lozenge of light on top, to be read from the seer's stone
    const part = bag.fuse(new Group(), FUSED, GHOST); return part.children.map(c => {
      const m = c as Mesh, mat = m.material === GLOW ? sound ? SEEN : VOID : m.material, q = new InstancedMesh(m.geometry, mat as Material, spots.length);
      q.castShadow = m.castShadow; q.receiveShadow = m.receiveShadow; q.layers.mask = m.layers.mask;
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
/** What stands behind the scanned rock of a bank (rock.ts): its flat top, and something dark within, so that nothing shows through. */
export function bank(bag: Bag, x: number, top: number, z: number, w: number, h: number, d: number) { bag.add(MATTER.crag, block(w - 0.24, 0.3, d - 0.24, 0.1), x, top - 0.15, z); bag.add(MATTER.crag, block(w - 1.3, h, d - 1.3, 0.2), x, top - 0.2 - h / 2, z); }
/** Every solid of the level, drawn once, as the city it stands for. */
export function city(): Object3D {
  const g = new Group(), bag = new Bag();
  PLAN.solids.forEach((s, i) => {
    if (MOVING.has(s.id)) return;
    const b = boxOf(s), r = rng(i * 131 + 7), look = LOOK.get(s.id);
    switch (look) {
      case 'lid': if (b.h < 3) { bag.add(MATTER.slab, ledger(b.w, 0.4, b.d, r), b.x, b.top - 0.2, b.z); if (b.h > 0.45) bag.add(MATTER.slab, block(b.w - 0.1, b.h - 0.38, b.d - 0.1, 0.05), b.x, b.top - (b.h + 0.38) / 2, b.z); rim(bag, b, 0.2); for (const e of [-1, 1]) if (b.d > 10) bag.add(MATTER.tomb, block(b.w + 0.5, 0.5, 0.6, 0.08), b.x, b.top - b.h - 0.2, b.z + e * b.d * 0.3); } else tomb(bag, b, r); break;
      case 'stack': rampart(bag, b, r); break;
      case 'unseen': case 'court': break; // court.ts draws those
      case 'plinth': bag.add(MATTER.slab, block(b.w, b.h, b.d, 0.15), b.x, b.top - b.h / 2, b.z); bag.add(MATTER.slab, block(b.w + 0.4, 0.4, b.d + 0.4, 0.1), b.x, b.top - b.h + 0.3, b.z); break;
      case 'tomb': if (s.climb) { rampart(bag, { ...b, top: b.top - 0.4, h: b.h - 0.4 }, r); bag.add(MATTER.slab, ledger(b.w + 0.3, 0.4, b.d + 0.3, r), b.x, b.top - 0.2, b.z); rim(bag, b); } else chest(bag, b, r); break;
      case 'grave': chest(bag, b, r); break;
      case 'great': great(bag, b); break;
      case 'iron': iron(bag, b, r); break;
      case 'house': house(bag, b, r); break;
      case 'crag': case 'ash': bank(bag, b.x, b.top, b.z, b.w, b.h, b.d); break;
      default: bag.add(MATTER.road, block(b.w, b.h, b.d, 0.12), b.x, b.top - b.h / 2, b.z);
    }
  });
  // "Great rocks broken in a circle" (11.2), and fallen stone along the foot of the wall. All of it off the playable footprint.
  const r = rng(11), fallen: Fallen[] = []; for (let i = 0; i < 26; i++) { const a = (i % 2 ? 1 : -1) * (0.95 + Math.floor(i / 2) / 12 * 1.35), q = 22 + r() * 7; // north and south only: the way in and the way down stay open
    fallen.push({ r: 3 + r() * 4.5, x: -238 + Math.cos(a) * q * 0.95, y: -9 + r() * 5, z: -279 + Math.sin(a) * q }); }
  const heap = broken(fallen, 12, true); if (heap) g.add(heap); else fallen.forEach((f, i) => bag.add(MATTER.crag, boulder(f.r, i, 3), f.x, f.y, f.z));
  // Lamp-stones down the crag: each stands on the next step and shows over the edge of the one before.
  for (const [x, y, z] of [[-255.5, -3, -286.5], [-263.5, -6.5, -272.5], [-272, -9.5, -284.8]]) { bag.add(MATTER.slab, block(0.9, 6.4, 0.9, 0.14), x, y + 3.2, z); bag.add(EMBER, block(0.94, 1.3, 0.4, 0.03), x, y + 5.4, z, 0, false); bag.add(EMBER, block(0.4, 1.3, 0.94, 0.03), x, y + 5.4, z, 0, false); bag.add(MATTER.slab, block(1.3, 0.3, 1.3, 0.08), x, y + 6.5, z); }
  bag.fuse(g, FUSED, GHOST); const cliffs = rock(); g.add(cliffs); g.userData.ready = cliffs.userData.ready; g.userData.tick = cliffs.userData.tick; return g;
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
