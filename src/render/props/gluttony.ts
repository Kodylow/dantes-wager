import { BufferAttribute, BufferGeometry, Group, LOD, Mesh, Object3D, PlaneGeometry, PointLight, SphereGeometry, type Material } from 'three/webgpu';
import level from '../../levels/gluttony.ts';
import { G } from '../../levels/gluttony/plan.ts';
import { rng } from '../../sim/math.ts';
import type { PropSet, Tick } from './types.ts';
import { hail } from './gluttony/hail.ts';
import { hall } from './gluttony/hall.ts';
import { carcass, heap, hook, jar, leavings, root, rubble } from './gluttony/clutter.ts';
import { dead, type Lying } from './gluttony/dead.ts';
import { build, crag, floorAt, table, timber } from './gluttony/masonry.ts';
import * as M from './gluttony/matter.ts';
import { noise, Soup, type P3 } from './gluttony/mesh.ts';

const CHUNK = 50, SEEN = 118;
/** Past SEEN metres the rain has hidden everything, so nothing there is drawn. */
const near = (g: Group, z: number, seen: number, ...what: Object3D[]) => { const l = new LOD(), inner = new Group(); l.position.set(0, 0, z); inner.position.z = -z; inner.add(...what); l.addLevel(inner, 0); l.addLevel(new Object3D(), seen); g.add(l); };
const COURSED: (() => Material)[] = [M.masonry, M.pale];
/** One merged mesh per material per 60 m of level, so the whole circle is a few dozen draw calls. */
class Yard {
  private soups = new Map<string, { m: () => Material; s: Soup; cast: boolean }>(); private kinds: (() => Material)[] = [];
  in(m: () => Material, z: number): Soup { if (!this.kinds.includes(m)) this.kinds.push(m); const k = `${this.kinds.indexOf(m)}/${Math.floor(z / CHUNK)}`; let e = this.soups.get(k); if (!e) { this.soups.set(k, e = { m, s: new Soup(), cast: !COURSED.includes(m) }); if (!e.cast) { const core = new Soup(); this.soups.set(`${k}/core`, { m, s: core, cast: true }); e.s.core = core; } } return e.s; }
  into(g: Group) { for (const [k, { m, s, cast }] of this.soups) if (!s.empty) { const o = new Mesh(s.geometry(), m()); o.castShadow = cast; o.receiveShadow = true; near(g, (+k.split('/')[1] + 0.5) * CHUNK, SEEN, o); } }
}
const sheet = (g: Group, m: Material, x: number, y: number, z: number, w: number, d: number, lump: number, cell = 1.1) => {
  const p = new PlaneGeometry(w, d, Math.ceil(w / cell), Math.ceil(d / cell)); p.rotateX(-Math.PI / 2); p.translate(x, y, z); const a = p.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, y + (noise(a.getX(i) * 0.5, 0, a.getZ(i) * 0.5) - 0.4) * lump); p.computeVertexNormals(); const o = new Mesh(p, m); o.receiveShadow = true; g.add(o);
};
const weather = (kind: 'rain' | 'hail' | 'snow', n: number, r: () => number) => {
  const g = new BufferGeometry(), seed = new Float32Array(n * 12), side = new Float32Array(n * 8), idx: number[] = [];
  for (let i = 0; i < n; i++) { const s = [r(), r(), r()]; for (let k = 0; k < 4; k++) { seed.set(s, (i * 4 + k) * 3); side.set([k & 1 ? 1 : -1, k & 2 ? 1 : -1], (i * 4 + k) * 2); } idx.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2); }
  g.setAttribute('position', new BufferAttribute(new Float32Array(n * 12), 3)); g.setAttribute('seed', new BufferAttribute(seed, 3)); g.setAttribute('side', new BufferAttribute(side, 2)); g.setIndex(idx); const o = new Mesh(g, M.drops(kind)); o.frustumCulled = false; o.renderOrder = 9; return o;
};

/** The granary's walls are seen from inside, all at once: larger stones keep that view within budget. */
const barn = (z: number) => z < -252 && z > -279;
function world(): Group {
  const g = new Group(), y = new Yard(), r = rng(6), N = G.nave, solids = level.solids, F0 = N.z + 30;
  for (const s of solids) {
    const look = s.id.split(':')[0], z = s.c.z, top = s.c.y + s.h.y, big = s.h.x > 12 || s.h.z > 12 || s.h.y > 9;
    if (look === 'rock') crag(y.in(M.rock, z), s);
    else if (look === 'wall') build(y.in(M.masonry, z), s, r, big ? { course: barn(z) ? 1.15 : 0.75, long: barn(z) ? 2.5 : 1.7, skip: z < F0 ? n => n[0] * (s.c.x - N.x) > 1 : undefined } : barn(z) ? { course: 0.7, long: 1.5 } : { course: 0.42, long: 0.95 });
    else if (look === 'stone') build(y.in(M.masonry, z), s, r, big ? { course: 0.8, long: 1.8 } : { course: 0.6, long: 1.1 });
    else if (look === 'pier') { build(y.in(M.pale, z), s, r, { course: 0.36, long: 0.62, holds: true, ruin: 0.04 }); }
    else if (look === 'table') { table(y.in(M.marble, z), y.in(M.cloth, z), s, r); leavings(s, r, y.in(M.iron, z), y.in(M.bone, z)); }
    else if (look === 'timber') timber(y.in(M.wood, z), s, r);
    if (look === 'wall' && !big && top - floorAt(z) < 14 && z > G.shades.near) rubble(y.in(M.masonry, z), s.c.x, floorAt(z), z, Math.max(s.h.x, s.h.z) * 2 + 2, 5, r);
    if (z < G.torrent - 4 && look === 'table') { const p: P3[] = Array.from({ length: 9 }, (_, i) => [s.c.x + (noise(i, z, 0) - 0.5) * 1.4, s.c.y - s.h.y - i * 4.5, z + (noise(i, z, 9) - 0.5) * 1.4]); y.in(M.rock, z).tube(p, t => 1.2 + t * 2.6, 9); }
  }
  // The hall: ribs of what was eaten, jars, roots down the cliffs.
  for (const [x, z, yaw, s] of [[9, -99.5, 0.5, 2.6], [15, -55, 2.4, 2.6], [-30, -58, 1.2, 4.4], [24, -160, 0.3, 6.5], [-26, -206, 2.8, 7], [18, -222, 0.9, 5]]) carcass(y.in(M.bone, z), x, -0.5, z, yaw, s, r);
  for (const [x, z, t, a, s] of [[-17, -52, 0.5, 1, 1], [9, -56, 1.25, 4, 0.8], [15, -98, 0.7, 2.2, 1.5], [-33, -90, 0.35, 5, 1.5], [-22, -112, 1.1, 0.4, 1.2], [15, -112, 0.2, 3, 1.1], [-24, -136, 0.45, 2, 1.5], [28, -146, 0.9, 5.4, 1.8], [17, -204, 0.6, 1.5, 2], [-15, -226, 1.2, 3.6, 1.6]]) jar(y.in(M.marble, z), x, -0.7 * s, z, t, a, s);
  for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, z = -46 - i * 6.8 - r() * 3, x = s * (31 + r() * 2), h = 9 + r() * 13; if (z < -54 && z > -112) continue; root(y.in(M.wood, z), [x + s * 3, h, z], [x - s * (4 + r() * 5), -0.6, z + (r() - 0.5) * 9], 0.3 + r() * 0.45, r); }
  // The larder: hooks from beams nobody can reach.
  for (const z of [-150, -160, -172, -184, -194]) { const b = y.in(M.wood, z); b.box([-5, 21, z], 15, 0.35, 0.4, 0, 0.8); for (let i = 0; i < 6; i++) hook(y.in(M.iron, z), -17 + i * 4.8 + r() * 2, 20.7, z, 3 + r() * 5.5, r); }
  // Tallow lamps in iron cages, each hung where a climb begins.
  for (const [x, h, z] of [[-3.4, 3.2, -138.6], [-6.2, 10.6, -179.2], [-4.3, 10.9, -254.7], [-0.4, 2.4, N.z - 26.9]] as const) {
    const i = y.in(M.iron, z); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; i.tube([[x + Math.cos(a) * 0.2, h - 0.3, z + Math.sin(a) * 0.2], [x + Math.cos(a) * 0.24, h, z + Math.sin(a) * 0.24], [x, h + 0.42, z]], () => 0.018, 4); } i.lathe([x, h - 0.34, z], [0, 1, 0], [[0, 0], [0.24, 0], [0.24, 0.05], [0, 0.05]], 10); i.tube([[x, h + 0.4, z], [x, h + 1.5, z]], () => 0.02, 4); i.box([x, h + 1.52, z], 0.5, 0.04, 0.04);
    const f = new Mesh(new SphereGeometry(0.1, 8, 6).scale(0.8, 1.7, 0.8), M.tallow()); f.position.set(x, h - 0.08, z); g.add(f); const l = new PointLight(0xffa54f, 8, 13, 1.9); l.position.copy(f.position); g.add(l);
  }
  // The basilica above the height the player can reach: broken walls, lancets, the stubs of ribs.
  { const w = y.in(M.masonry, N.z), c = y.in(M.marble, N.z), wall = (x: number, z: number, onX: boolean, i: number, skip = false) => { if (skip) return; const lo = onX ? 6 : 9.5, h = lo - 3 + 9 * Math.pow(noise(i * 0.55, x > 0 ? 3 : 8, onX ? 2 : 6), 1.2); for (const [o, k, a, b] of [[-1.55, 0.95, lo, 6 + h], [1.55, 0.95, lo, Math.max(lo + 0.4, 6 + h * (0.6 + r() * 0.4))], [0, 0.6, lo, lo + 0.9]]) build(w, { id: 'w', c: { x: x + (onX ? o : 0), y: (a + b) / 2, z: z + (onX ? 0 : o) }, h: { x: onX ? k : 0.8, y: (b - a) / 2, z: onX ? 0.8 : k }, yaw: 0 }, r, { course: 0.7, long: 1.4, ruin: 0.08 }); };
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) wall(s * 27.5, N.z - 27.5 + i * 5, false, i);
    for (let i = 0; i < 11; i++) wall(-25 + i * 5, N.z - 29, true, i, i > 2 && i < 7);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const z = N.z - 25 + i * 10, x = s * 25.6, h = 13 + 6 * r(); c.tube([[x, N.y, z], [x, N.y + 0.5, z], [x, N.y + 0.51, z], [x, N.y + h, z]], t => t < 0.4 ? 0.95 : 0.7, 12); const reach = 0.35 + r() * 0.4; c.tube(Array.from({ length: 12 }, (_, k) => { const a = k / 11 * reach * 1.57; return [x - s * (1 - Math.cos(a)) * 20, N.y + h + Math.sin(a) * 11, z] as P3; }), () => 0.42, 7); }
    for (const [x, z] of G.stubs) { c.lathe([N.x + x, -2.02, N.z + z], [0, 1, 0], [[1.15, 0], [1.05, 0.5], [0.75, 0.9]], 14, 0.9); c.tube([[N.x + x, -1.2, N.z + z], [N.x + x + 0.1, 0.6 + 2.5 * noise(x, 1, z), N.z + z]], () => 0.72, 14); }
    rubble(w, -14, N.y, N.z - 20, 14, 40, r); rubble(w, 15, N.y, N.z + 22, 12, 36, r); }
  // The grate, drawn where the sim has it.
  const gate = level.solids.find(q => q.id === 'grate')!, bars = new Soup(), lift = new Group();
  { const x0 = gate.c.x - gate.h.x, y0 = gate.c.y - gate.h.y, y1 = gate.c.y + gate.h.y, z = gate.c.z; for (let i = 0; i < 9; i++) { const x = x0 + 0.3 + i * 0.6; bars.tube([[x, y0 - 0.05, z], [x, y0 + 0.4, z], [x + (r() - 0.5) * 0.05, (y0 + y1) / 2, z], [x, y1, z]], t => t < 0.05 ? 0.01 : 0.055, 6); }
    for (let j = 0; j < 6; j++) bars.box([gate.c.x, y0 + 0.6 + j * 0.85, z + 0.05], gate.h.x, 0.05, 0.035); const o = new Mesh(bars.geometry(), M.iron()); o.castShadow = true; lift.add(o); g.add(lift); }
  // The dead. Thin in the hall, where the tables stand on them; then nothing else.
  const lie: Lying[][] = []; const put = (x: number, h: number, z: number, s = 1) => { const k = Math.floor(z / 40); (lie[-k] ??= []).push({ x, y: h + 0.05 - r() * 0.05, z, yaw: r() * 6.283, s: s * (0.92 + r() * 0.2), roll: (r() - 0.5) * 0.5, pose: Math.floor(r() * 4) }); };
  for (let i = 0; i < 210; i++) { const z = -52 - r() * 225, x = (r() * 2 - 1) * 30; if (!solids.some(s => !s.id.startsWith('mire') && Math.abs(s.c.x - x) < s.h.x + 0.9 && Math.abs(s.c.z - z) < s.h.z + 0.9 && s.c.y - s.h.y < 0.5)) put(x, 0, z); }
  for (let i = 0; i < 300; i++) { const z = G.shades.near - 3 - r() * (G.shades.near - G.shades.far - 6), x = (r() + r() - 1) * 30; if (Math.hypot(x - G.ciacco.x, z - G.ciacco.z) > 2.2) put(x, G.shades.y, z); }
  lie.forEach((l, i) => near(g, -i * 40 + 20, 105, ...dead(l)));
  // Filth, standing and falling.
  const F = G.field, S = G.shades; sheet(g, M.mire(-0.9), 0, 0.02, (F.near + F.far) / 2 - 3, F.half * 2, F.near - F.far - 6, 0.09); sheet(g, M.mire(0.25), 0, S.y + 0.02, (S.near + S.far) / 2, S.half * 2, S.near - S.far, 0.1); sheet(g, M.mire(5), 0, -30, G.torrent - 64, 44, 130, 2.5, 2);
  { const f = new Soup(); const drop = (x: number, z: number, w: number, top: number, h: number, onX: boolean) => { for (let i = 0; i < 10; i++) { const a = i / 10, b = (i + 1) / 10, o = (t: number) => 2.2 * Math.sqrt(t), s = x > 0 ? -1 : 1; const at = (u: number, t: number): P3 => onX ? [x + u * w, top - h * t, z - o(t)] : [x + s * o(t), top - h * t, z + u * w]; f.quad(at(-0.5, b), at(0.5, b), at(0.5, a), at(-0.5, a)); } };
    drop(-10, S.far, 16, 1, 31, true); drop(12, S.far, 18, 1, 31, true); for (const [x, z, w, t] of [[-16.8, -432, 5, 7], [16.8, -448, 7, 10], [-16.8, -484, 6, 4], [16.8, -500, 4, 9], [-16.8, -520, 8, 6], [16.8, -545, 6, 7], [-16.8, -582, 7, 9]]) drop(x, z, w, t, 34 + t, false); drop(0, G.lip.z - 3.6, 22, -10, 33, true);
    const o = new Mesh(f.geometry(), M.fall()); o.renderOrder = 3; g.add(o); }
  // The way down, and the first gold.
  { const e = G.descent, h = y.in(M.gold, e.z - 40); for (let i = 0; i < 12; i++) heap(h, (r() - 0.5) * 40, e.y - 16, e.z - 38 - r() * 34, 4 + r() * 7, 2 + r() * 6); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) crag(y.in(M.rock, e.z), { id: 'c', c: { x: s * (20 + i * 1.5), y: e.y + 6 - i * 5, z: e.z - 8 - i * 14 }, h: { x: 5, y: 24, z: 9 }, yaw: 0 }); sheet(g, M.gold(), 0, e.y - 16, e.z - 58, 90, 74, 3, 1.6); const l = new PointLight(0xffb043, 380, 70, 1.8); l.position.set(0, e.y - 9, e.z - 40); g.add(l); }
  // One of them will sit up. Before and after, he is one of the prone.
  { const [him] = dead([{ x: G.ciacco.x, y: G.ciacco.y + 0.04, z: G.ciacco.z, yaw: 0.9, s: 1.04, roll: 0.06, pose: 0 }]); g.add(him); const feast = hall(r); g.add(feast.o); g.userData.tick = ((t, dt, sim, on) => { feast.tick(t, dt, sim, on); lift.position.y = (sim?.movers.find(m => m.solid === 'grate')?.c.y ?? gate.c.y) - gate.c.y; him.visible = on?.id !== 'gluttony-ciacco' && on?.id !== 'gluttony-wakes-no-more'; }) as Tick; }
  g.add(hail()); y.into(g); g.add(weather('rain', 5200, r), weather('hail', 650, r), weather('snow', 1300, r)); return g;
}
/** Set dressing for this level. Keys are Prop.kind values, prefixed with the level id. */
const props: PropSet = { 'gluttony:world': world };
export default props;
