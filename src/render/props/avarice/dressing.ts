import { BoxGeometry, CircleGeometry, CylinderGeometry, Group, LatheGeometry, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PointLight, Quaternion, Euler, SphereGeometry, ConeGeometry, TorusGeometry, Vector2, Vector3, Object3D, type BufferGeometry } from 'three/webgpu';
import { Many } from '../../assets/crowd.ts';
import { throng, type Mourner } from '../../assets/throng.ts';
import { positionLocal, sin, time, vec3 } from 'three/tsl';
import { DEEP, STONE } from '../../../levels/avarice.ts';
import type { Tick } from '../types.ts';
import { GILT, scanned, shapes, wrapped } from './place.ts';
import { stirred, boulder, box, coin, facet, fbm, GOLD, join, mat, noise, put, scatter, strip, warp, type Rand } from './geo.ts';

const solid = (g: BufferGeometry, m: Mesh['material']) => { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
/** The gate in the notch: two cyclopean jambs and a lintel with a purse-mouth of iron teeth. Origin at the sill. */
export function gate(rand: Rand): Object3D {
  const g: BufferGeometry[] = [], teeth: BufferGeometry[] = [], course = (x: number, y: number, w: number, h: number, d: number) => { g.push(put(facet(warp(box(w - 0.12, h - 0.1, d), p => { p.x += noise(p.x + x, p.y + y, p.z) * 0.16; p.z += noise(p.x + y, p.y + x, p.z * 2) * 0.22; })), x, y + h / 2, (rand() - 0.5) * 0.5)); g.push(put(box(w + 0.1, h + 0.1, d - 0.8), x, y + h / 2, 0)); }; // and a core, so that no daylight shows between them
  for (const s of [-1, 1]) for (let y = 0, i = 0; y < 20; y += 2.5, i++) { const inner = 12.8 - Math.max(0, y - 13) * 0.42; course(s * (inner + 2.4), y, 4.8, 2.5, 6); course(s * (inner + 8.2), y, 6.6, 2.5, 5.2); }
  for (let y = 20, i = 0; y < 38; y += 3, i++) for (let x = -20 + (i % 2) * 2.5; x < 21; x += 5) course(x, y, 5, 3, 5.4 - i * 0.25);
  for (let i = 0; i < 15; i++) teeth.push(put(new ConeGeometry(0.42, 3.4 + Math.abs(i - 7) * 0.22, 5), (i - 7) * 1.3, 18.4, 1.2, 0, Math.PI));
  // Iron either side of the hoard: the only way on is over his head.
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) teeth.push(put(box(0.28, 9, 0.28), s * (7.4 + i * 1.05), 4.5, 5.6)); for (const y of [1.2, 4.6, 8.2]) teeth.push(put(box(6.6, 0.3, 0.34), s * 10, y, 5.6)); }
  const o = new Group(); o.add(solid(join(g), scanned('block')), solid(join(teeth), scanned('iron'))); return o;
}
/** A fire whose bed grows with the size the level gives the prop. */
const burn = (root: Object3D, y: number, size: number, power: number, x = 0, z = 0) => { const o = new Object3D(); o.position.set(x, y, z); o.userData.fire = { get size() { return size * root.scale.x; }, power }; root.add(o); };
/** A fire on an iron stem, seen from right across the bowl: this way. */
export function beacon(): Object3D {
  const root = new Group(), rib = (i: number) => { const a = i / 9 * 6.283; return put(box(0.05, 0.62, 0.09), Math.cos(a) * 0.5, 2.72, Math.sin(a) * 0.5, -a, 0, -0.35); };
  const iron = [put(new CylinderGeometry(0.06, 0.1, 2.6, 10), 0, 1.3, 0), put(new CylinderGeometry(0.42, 0.16, 0.3, 14), 0, 2.55, 0), put(new TorusGeometry(0.6, 0.035, 6, 24), 0, 2.98, 0, 0, Math.PI / 2), ...Array.from({ length: 9 }, (_, i) => rib(i)), ...[0, 1, 2].map(i => put(box(0.8, 0.09, 0.12), Math.cos(i * 2.1) * 0.34, 0.05, Math.sin(i * 2.1) * 0.34, -i * 2.1))];
  root.add(solid(join(iron), scanned('iron'))); burn(root, 2.72, 1, 1); return root;
}
/** What the wasters burned: carts, chests and beams thrown together, never burning down. */
export function pyre(rand: Rand): Object3D {
  const root = new Group(), beams: BufferGeometry[] = []; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 * 2 + rand() * 0.5, r = i < 14 ? 1.05 : 0.5, L = 1.5 + rand() * 1.5; beams.push(put(warp(new BoxGeometry(0.16 + rand() * 0.14, L, 0.14 + rand() * 0.1, 1, 4, 1), p => { p.x += noise(p.y * 2, i, 0) * 0.07; }), Math.cos(a) * r, L * 0.3 - 0.1, Math.sin(a) * r, -a, 0, 0.45 + rand() * 0.55)); }
  root.add(solid(join(beams), scanned('timber', 1, [0.22, 0.18, 0.16]))); burn(root, 0.5, 1.15, 1); for (let i = 0; i < 5; i++) burn(root, 0.05 + rand() * 0.3, 0.6 + rand() * 0.35, 0.95, Math.cos(i * 1.257) * 0.95, Math.sin(i * 1.257) * 0.95); return root;
}
/** Where the dive ends: a crater of coin, thrown up at the lip. */
export function heap(rand: Rand): Object3D {
  const rise = (r: number, x: number, z: number) => Math.max(0, (0.12 + 0.5 * Math.sin(Math.min(1, r * r) * Math.PI) ** 1.3) * (1 + 0.9 * fbm(x * 0.55, 0, z * 0.55)) * Math.min(1, (1 - Math.min(1, r)) * 5)) + noise(x * 4, 0, z * 4) * 0.03;
  const g = warp(new SphereGeometry(8, 84, 18, 0, Math.PI * 2, 0, Math.PI / 2), p => { const r = Math.hypot(p.x, p.z) / 8, out = 0.88 + 0.34 * noise(p.x / (r + 0.01) * 0.6 + 5, 2, p.z / (r + 0.01) * 0.6); p.y = rise(r, p.x, p.z) - (r > 0.97 ? 0.05 : 0); p.x *= out; p.z *= out; }), root = new Group();
  root.add(solid(g, scanned('gold')));
  const n = 2600, heaped: Matrix4[] = [], m = new Matrix4(), q = new Quaternion(), e = new Euler();
  for (let i = 0; i < n; i++) { const a = rand() * 6.283, r = 8.4 * rand() ** 0.6, x = Math.cos(a) * r, z = Math.sin(a) * r; q.setFromEuler(e.set((rand() - 0.5) * 1.3, rand() * 6, (rand() - 0.5) * 1.3)); heaped.push(m.compose(new Vector3(x, rise(r / 8, x, z) + 0.03, z), q, new Vector3().setScalar(0.8 + rand() * 0.7)).clone()); }
  const lie = stirred(scatter(coin(), GOLD(), heaped, 60), (x, z) => rise(Math.hypot(x, z) / 8, x, z)); lie.name = 'loose coin'; root.add(lie); root.userData.tick = lie.userData.tick; return root;
}
/** The gold that drags at the knees in the deep vault: it lies exactly where the level slows you. */
export function drift(rand: Rand): Object3D {
  const root = new Group(), D = Math.PI / 180, bank: BufferGeometry[] = [], n = 3600, m = new Matrix4(), q = new Quaternion(), e = new Euler();
  const high = (u: number, r: number) => 0.62 * Math.sin(Math.min(1, Math.max(0, (r - DEEP.r + 2.5) / 2)) * Math.PI / 2) * Math.min(1, Math.min(u, 1 - u) * 9) * (0.75 + 0.5 * noise(r * 0.8, u * 17, 3));
  const rows: Vector3[][] = []; for (let i = 0; i <= 40; i++) { const u = i / 40, a = (DEEP.a0 + (DEEP.a1 - DEEP.a0) * u) * D; rows.push(Array.from({ length: 11 }, (_, j) => { const r = DEEP.r - 2.5 + j * 0.52; return new Vector3(r * Math.sin(a), DEEP.y + 0.01 + Math.max(0, high(u, r)), r * Math.cos(a)); })); } bank.push(strip(rows.reverse()));
  root.add(solid(join(bank), scanned('gold')));
  const heaped: Matrix4[] = [];
  for (let i = 0; i < n; i++) { const u = rand(), r = DEEP.r - 2.9 + rand() * 5.4, a = (DEEP.a0 + (DEEP.a1 - DEEP.a0) * u) * D; q.setFromEuler(e.set((rand() - 0.5) * 1.4, rand() * 6, (rand() - 0.5) * 1.4)); heaped.push(m.compose(new Vector3(r * Math.sin(a), DEEP.y + Math.max(0, high(u, r)) + 0.03, r * Math.cos(a)), q, new Vector3().setScalar(0.8 + rand() * 0.7)).clone()); }
  const lie = stirred(scatter(coin(), GOLD(), heaped, 60)); lie.name = 'loose coin'; root.add(lie); root.userData.tick = lie.userData.tick; return root;
}
/** Coin and wreckage over every ledge. The squanderers fling theirs; the hoarders stack and lock it. */
export function litter(rand: Rand): Object3D {
  const root = new Group(), m = new Matrix4(), q = new Quaternion(), e = new Euler(), coins: Matrix4[] = [], wreck: BufferGeometry[] = [], things: Record<string, Matrix4[]> = { chest: [], goblet: [], vase: [] };
  const at = (name: string, x: number, y: number, z: number, yaw: number, lean: number, k: number) => { things[name].push(m.compose(new Vector3(x, y, z), q.setFromEuler(e.set(lean, yaw, 0, 'YXZ')), new Vector3().setScalar(k)).clone()); e.order = 'XYZ'; };
  for (const s of STONE) {
    const top = s.c.y + s.h.y, c = Math.cos(s.yaw), n = Math.sin(s.yaw), P = (lx: number, lz: number) => [s.c.x + lx * c + lz * n, s.c.z - lx * n + lz * c] as const, area = s.h.x * s.h.z * 4, r = Math.hypot(s.c.x, s.c.z);
    if (area < 5 || s.c.z < -84 || r < 12) continue; const west = s.c.x < 0 && r < 66, floor = r < 34;
    // Coin lies where it was spilled: in drifts, thick in the middle and thinning out.
    for (let d = 0, drifts = Math.ceil(area * (floor ? 0.012 : 0.05)); d < drifts; d++) { const cx = (rand() * 2 - 1) * (s.h.x - 0.6), cz = (rand() * 2 - 1) * (s.h.z - 0.6), n = 26 + rand() * 40; for (let i = 0; i < n; i++) {
      const a = rand() * 6.28, l = rand() ** 1.9 * 1.3, lx = cx + Math.cos(a) * l, lz = cz + Math.sin(a) * l; if (Math.abs(lx) > s.h.x - 0.12 || Math.abs(lz) > s.h.z - 0.12) continue; const [x, z] = P(lx, lz); if (floor && Math.hypot(x, z) > 33) continue;
      const pile = Math.max(0, 0.55 - l) * rand() * 0.34; q.setFromEuler(e.set((rand() - 0.5) * (0.25 + pile * 5), rand() * 6, (rand() - 0.5) * (0.25 + pile * 5))); coins.push(m.compose(new Vector3(x, top + 0.02 + pile, z), q, new Vector3().setScalar(0.75 + rand() * 0.6)).clone()); } }
    if (s.h.z < 1.9 || s.h.x < 1.2 || floor || r > 125) continue;
    // Keep the middle clear: dressing only hugs the inner or outer edge, and is low enough to read as clutter.
    for (const side of [-1, 1]) if (rand() < 0.8) {
      const [x, z] = P((rand() - 0.5) * s.h.x, side * (s.h.z - 0.42)), a = s.yaw + (side > 0 ? Math.PI : 0) + (rand() - 0.5) * (west ? 0.1 : 1.6), k = 1.15 + rand() * 0.4, turn = west || rand() < 0.4 ? 0 : 1.2 + rand() * 0.5;
      at('chest', x, top + (turn ? 0.26 * k : 0), z, a, turn, k);
      for (let j = 0, n = 2 + rand() * 4; j < n; j++) { const [gx, gz] = P((rand() - 0.5) * s.h.x * 1.5, side * (s.h.z - 0.25 - rand() * 0.5)), over = rand() < (west ? 0.1 : 0.7); if (rand() < 0.4) at('vase', gx, top + (over ? 0.13 : 0), gz, rand() * 6, over ? 1.5 : 0, 1.3); else at('goblet', gx, top + (over ? 0.08 : 0), gz, rand() * 6, over ? 1.6 : 0, 1.35); }
      if (!west) for (let j = 0; j < 3; j++) wreck.push(put(box(0.09, 0.05, 0.8 + rand()), x + (rand() - 0.5) * 1.4, top + 0.06, z + (rand() - 0.5) * 1.4, rand() * 6, (rand() - 0.5) * 0.3));
    }
  }
  const parts = [stirred(scatter(coin(), GOLD(), coins, 46))]; root.add(parts[0]); root.add(solid(join(wreck), scanned('timber', 1, [0.6, 0.5, 0.42])));
  const metal: Record<string, number> = { chest: 0.3, goblet: 0.75, vase: 0.7 };
  root.userData.ready = shapes('things').then(all => { for (const [name, list] of Object.entries(things)) for (const { geometry } of all.get(name) ?? []) { const o = scatter(geometry.clone(), wrapped(name, { metal: metal[name] }), list, name === 'chest' ? 95 : 42, name === 'chest' ? 32 : 0); o.name = name; parts.push(o); root.add(o); } });
  const tick: Tick = (...a) => { for (const q of parts) (q.userData.tick as Tick)(...a); }; root.userData.tick = tick;
  // The hub, and the rim of the wheel nobody on the floor can see they are standing in.
  const wheel = [put(new TorusGeometry(31.4, 0.34, 6, 96), 0, 0.02, 0, 0, Math.PI / 2, 0, 1, 1, 0.25), put(new TorusGeometry(9.4, 0.26, 6, 60), 0, 0.02, 0, 0, Math.PI / 2, 0, 1, 1, 0.25), put(facet(new CylinderGeometry(1.5, 1.9, 0.1, 16)), 0, 5, 0)]; root.add(solid(join(wheel), GILT()));
  // Weights that have already fallen, wedged where they stopped.
  const rocks: BufferGeometry[] = []; for (const [x, y, z, r] of [[-13, 41, 126, 6], [15, 40, 140, 5], [-15, 55, 170, 6], [17, 60, 178, 4], [-22, -9, 22, 5], [21, 71, -132, 6], [-17, 57, -146, 6], [17, 12, -178, 6], [-15, 11, -186, 5]] as const) rocks.push(put(boulder(r, 4, x + z), x, y, z)); root.add(solid(join(rocks), scanned('cliff')));
  return root;
}
/** "A fount that boils, and pours itself along a gully" (7.101-102). The water is darker than perse. */
export function spring(rand: Rand): Object3D {
  const root = new Group(), w = mat('perse', () => { const m = new MeshStandardNodeMaterial({ color: 0x120e1c, roughness: 0.12, metalness: 0.2 }); m.positionNode = positionLocal.add(vec3(0, sin(positionLocal.x.mul(3).add(time.mul(5))).mul(sin(positionLocal.z.mul(2.6).add(time.mul(4)))).mul(0.06), 0)); return m; });
  const pool = put(new CircleGeometry(3, 40), -3.2, 0.32, 3.2, 0, -Math.PI / 2), fall: BufferGeometry[] = []; let y = 0.2, z = 0.4; for (let i = 0; i < 9; i++) { const h = 3 + rand() * 4, l = 5 + rand() * 3; fall.push(put(box(2.6, h, 0.5), -8 + noise(i, 0, 0), y - h / 2, z), put(box(2.8, 0.4, l), -8 + noise(i, 0, 0), y - h, z - l / 2)); y -= h; z -= l; }
  const kerb: BufferGeometry[] = []; for (let i = 0; i < 17; i++) { const a = i / 17 * 6.28; kerb.push(put(boulder(0.55 + rand() * 0.3, 1, i), -3.2 + Math.cos(a) * 3.2, 0.12, 3.2 + Math.sin(a) * 3.2)); }
  root.add(solid(join([pool, ...fall]), w), solid(join(kerb), scanned('cliff')));
  const sea = solid(put(new CircleGeometry(220, 64), 0, -53.15, -238, 0, -Math.PI / 2), w); root.add(sea);
  const cold = new PointLight(0x9a8cc8, 170, 90, 1.5); cold.position.set(2, 9, -14); root.add(cold);
  // Steam, as soft shells that swell and thin.
  const puffs = Array.from({ length: 9 }, (_, i) => { const m = new MeshBasicNodeMaterial({ color: 0x4a4048, transparent: true, opacity: 0.1, depthWrite: false }), o = new Mesh(new SphereGeometry(1, 12, 8), m); root.add(o); return { o, m, k: i / 9 }; });
  root.userData.tick = (t: number) => { for (const p of puffs) { const u = (t * 0.16 + p.k) % 1; p.o.position.set(-3.2 + Math.sin(p.k * 40 + t * 0.3) * 1.3, 0.3 + u * 7, 3.2 + Math.cos(p.k * 31) * 1.3); p.o.scale.setScalar(0.6 + u * 2.6); p.m.opacity = 0.13 * Math.sin(u * Math.PI); } }; return root;
}
/** The soul on the mast: a man worn down and blackened until there is nothing left to know him by (7.53-54). He weeps, and never looks up. */
export function shade(): Object3D {
  const g = new Group(), one = new Many([{ x: 0, y: 0, z: 0, clip: 'shade/weep', yaw: Math.PI, size: 1.04, at: 0, rate: 0.7 }], { light: 1.5, coat: [0x2a221c, 0.6], rough: 0.95, shadow: true }); g.add(one.root);
  g.userData.tick = (t: number) => one.live(t); return g;
}
const WORN = 0xb8ab98;
/** Popes and cardinals (7.46-48): three worn mourners, each under what is left of a tall or a broad hat. */
export function clerks(): Object3D {
  const g = new Group(), who: Mourner[] = [], hats: BufferGeometry[] = []; ([[-0.1, -1.5, 0.25, 'bowed'], [0.25, 0, -0.1, 'stand'], [-0.05, 1.45, -0.3, 'bowed']] as const).forEach(([x, z, turn, pose], i) => {
    who.push({ x, y: 0, z, yaw: Math.PI / 2 + turn, pose, size: 1.06 }); const [y, fwd, tip] = CROWN[pose];
    const hat = i === 1
      ? [put(new LatheGeometry([...[0, 0.05, 0.1, 0.16, 0.22, 0.28, 0.34, 0.39, 0.42, 0.44].map(h => new Vector2(0.176 + 0.05 * Math.sin(h / 0.44 * 2.2) - 0.19 * (h / 0.44) ** 3.2, h)), new Vector2(0.001, 0.452)], 32), 0, 0, 0, 0, 0, 0, 1, 1, 0.86), ...[0.02, 0.14, 0.26].map(h => put(new TorusGeometry(0.178 + 0.05 * Math.sin(h / 0.44 * 2.2) - 0.19 * (h / 0.44) ** 3.2, 0.013, 6, 32), 0, h, 0, 0, Math.PI / 2, 0, 1, 1, 0.86)), put(new SphereGeometry(0.026, 10, 8), 0, 0.47, 0)]
      : [put(warp(new CylinderGeometry(0.44, 0.45, 0.03, 40, 2), p => { const r = Math.hypot(p.x, p.z); p.y -= r * r * (0.35 + 0.3 * noise(p.x * 3, i, p.z * 3)); }), 0, 0.02, 0), put(warp(new CylinderGeometry(0.15, 0.185, 0.13, 28, 3), p => { p.y -= 0.03 * Math.max(0, p.y) * 10 * Math.max(0, 0.1 - Math.hypot(p.x, p.z)); }), 0, 0.08, 0), put(new TorusGeometry(0.187, 0.012, 6, 28), 0, 0.025, 0, 0, Math.PI / 2)];
    for (const o of hat) { if (!o.index) o.setIndex([...Array(o.attributes.position.count).keys()]); hats.push(put(put(o, 0, y * 1.06, -fwd * 1.06, 0, -tip), x, 0, z, 0)); hats[hats.length - 1].translate(-x, 0, -z).rotateY(Math.PI / 2 + turn).translate(x, 0, z); }
  });
  const crowd = throng(who, { cloth: WORN, dark: WORN, shadow: true }), felt = new Mesh(join(hats), mat('felt', () => new MeshStandardNodeMaterial({ color: 0x381612, roughness: 0.95, side: 2 }))); felt.castShadow = true; g.add(crowd, felt); g.userData.tick = crowd.userData.tick; return g;
}
/** Where the top of the hood is for each pose, how far forward, and how far it is bent down. */
const CROWN = { bowed: [1.6, 0.25, 0.5], stand: [1.64, 0.03, 0.1] } as const;
