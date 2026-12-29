import { CircleGeometry, CylinderGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PointLight, Quaternion, Euler, SphereGeometry, ConeGeometry, TorusGeometry, Vector2, Vector3, type BufferGeometry, type Object3D } from 'three/webgpu';
import { throng, type Mourner } from '../../assets/throng.ts';
import { positionLocal, sin, time, vec3 } from 'three/tsl';
import { DEEP, STONE } from '../../../levels/avarice.ts';
import { lots } from '../../split.ts';
import type { Tick } from '../types.ts';
import { skin } from '../../materials.ts';
import { boulder, box, facet, fbm, GOLD, join, mat, noise, put, strip, warp, type Rand } from './geo.ts';

const solid = (g: BufferGeometry, m: Mesh['material']) => { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
/** The gate in the notch: two cyclopean jambs and a lintel with a purse-mouth of iron teeth. Origin at the sill. */
export function gate(rand: Rand): Object3D {
  const g: BufferGeometry[] = [], teeth: BufferGeometry[] = [], course = (x: number, y: number, w: number, h: number, d: number) => { g.push(put(facet(warp(box(w - 0.12, h - 0.1, d), p => { p.x += noise(p.x + x, p.y + y, p.z) * 0.16; p.z += noise(p.x + y, p.y + x, p.z * 2) * 0.22; })), x, y + h / 2, (rand() - 0.5) * 0.5)); };
  for (const s of [-1, 1]) for (let y = 0, i = 0; y < 20; y += 2.5, i++) { const inner = 12.8 - Math.max(0, y - 13) * 0.42; course(s * (inner + 2.4), y, 4.8, 2.5, 6); course(s * (inner + 8.2), y, 6.6, 2.5, 5.2); }
  for (let y = 20, i = 0; y < 38; y += 3, i++) for (let x = -20 + (i % 2) * 2.5; x < 21; x += 5) course(x, y, 5, 3, 5.4 - i * 0.25);
  for (let i = 0; i < 15; i++) teeth.push(put(new ConeGeometry(0.42, 3.4 + Math.abs(i - 7) * 0.22, 5), (i - 7) * 1.3, 18.4, 1.2, 0, Math.PI));
  // Iron either side of the hoard: the only way on is over his head.
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) teeth.push(put(box(0.28, 9, 0.28), s * (7.4 + i * 1.05), 4.5, 5.6)); for (const y of [1.2, 4.6, 8.2]) teeth.push(put(box(6.6, 0.3, 0.34), s * 10, y, 5.6)); }
  const o = new Group(); o.add(solid(join(g), skin('masonry')), solid(join(teeth), skin('iron'))); return o;
}
/** A fire on an iron stem, seen from right across the bowl: this way. */
export function beacon(): Object3D {
  const root = new Group(), iron = [put(new CylinderGeometry(0.06, 0.1, 2.6, 6), 0, 1.3, 0), put(new CylinderGeometry(0.5, 0.22, 0.45, 9, 1, true), 0, 2.7, 0), ...[0, 1, 2].map(i => put(box(0.7, 0.08, 0.1), Math.cos(i * 2.1) * 0.3, 0.05, Math.sin(i * 2.1) * 0.3, -i * 2.1))];
  root.add(solid(join(iron), skin('iron'))); const m = mat('flame', () => new MeshBasicNodeMaterial({ color: 0xffc061 }) as unknown as MeshStandardNodeMaterial), fire = new Mesh(join([put(new ConeGeometry(0.34, 1.3, 7), 0, 3.3, 0), put(new ConeGeometry(0.2, 0.9, 6), 0.2, 3.1, 0.1, 0, 0, -0.2)]), m); root.add(fire);
  const lamp = new PointLight(0xffb060, 160, 42, 1.5); lamp.position.y = 3.6; root.add(lamp); root.position.set(0, 0, 0);
  const tick: Tick = t => { const k = 1 + 0.12 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 15.7); fire.scale.set(1, k, 1); fire.position.y = 3.3 * (1 - k); lamp.intensity = 160 * k; }; root.userData.tick = tick; return root;
}
/** Where the dive ends: a crater of coin, thrown up at the lip. */
export function heap(rand: Rand): Object3D {
  const rise = (r: number, x: number, z: number) => Math.max(0, Math.sin(Math.min(1, r) * Math.PI) ** 1.4 * 0.38 * (1 + 0.6 * fbm(x * 0.5, 0, z * 0.5))) + noise(x * 4, 0, z * 4) * 0.03;
  const g = facet(warp(new SphereGeometry(8, 40, 10, 0, Math.PI * 2, 0, Math.PI / 2), p => { p.y = rise(Math.hypot(p.x, p.z) / 8, p.x, p.z); })), root = new Group();
  root.add(solid(g, mat('drift', () => new MeshStandardNodeMaterial({ color: 0x4a3116, roughness: 0.9, metalness: 0.1 }))));
  const n = 900, im = new InstancedMesh(join([put(new CylinderGeometry(0.11, 0.11, 0.03, 6, 1, true), 0, 0, 0), put(new CircleGeometry(0.11, 6), 0, 0.015, 0, 0, -Math.PI / 2)]), GOLD(), n), m = new Matrix4(), q = new Quaternion(), e = new Euler();
  for (let i = 0; i < n; i++) { const a = rand() * 6.283, r = 8.4 * rand() ** 0.6, x = Math.cos(a) * r, z = Math.sin(a) * r; q.setFromEuler(e.set((rand() - 0.5) * 1.3, rand() * 6, (rand() - 0.5) * 1.3)); im.setMatrixAt(i, m.compose(new Vector3(x, rise(r / 8, x, z) + 0.03, z), q, new Vector3().setScalar(0.8 + rand() * 0.7))); }
  im.receiveShadow = true; root.add(im); return root;
}
/** The gold that drags at the knees in the deep vault: it lies exactly where the level slows you. */
export function drift(rand: Rand): Object3D {
  const root = new Group(), D = Math.PI / 180, bank: BufferGeometry[] = [], n = 1500, m = new Matrix4(), q = new Quaternion(), e = new Euler();
  const high = (u: number, r: number) => 0.62 * Math.sin(Math.min(1, Math.max(0, (r - DEEP.r + 2.5) / 2)) * Math.PI / 2) * Math.min(1, Math.min(u, 1 - u) * 9) * (0.75 + 0.5 * noise(r * 0.8, u * 17, 3));
  const rows: Vector3[][] = []; for (let i = 0; i <= 40; i++) { const u = i / 40, a = (DEEP.a0 + (DEEP.a1 - DEEP.a0) * u) * D; rows.push(Array.from({ length: 11 }, (_, j) => { const r = DEEP.r - 2.5 + j * 0.52; return new Vector3(r * Math.sin(a), DEEP.y + 0.01 + Math.max(0, high(u, r)), r * Math.cos(a)); })); } bank.push(strip(rows.reverse()));
  root.add(solid(join(bank), mat('drift', () => new MeshStandardNodeMaterial({ color: 0x4a3116, roughness: 0.9, metalness: 0.1 }))));
  const im = new InstancedMesh(join([put(new CylinderGeometry(0.1, 0.1, 0.028, 6, 1, true), 0, 0, 0), put(new CircleGeometry(0.1, 6), 0, 0.014, 0, 0, -Math.PI / 2)]), GOLD(), n);
  for (let i = 0; i < n; i++) { const u = rand(), r = DEEP.r - 2.9 + rand() * 5.4, a = (DEEP.a0 + (DEEP.a1 - DEEP.a0) * u) * D; q.setFromEuler(e.set((rand() - 0.5) * 1.4, rand() * 6, (rand() - 0.5) * 1.4)); im.setMatrixAt(i, m.compose(new Vector3(r * Math.sin(a), DEEP.y + Math.max(0, high(u, r)) + 0.03, r * Math.cos(a)), q, new Vector3().setScalar(0.8 + rand() * 0.7))); }
  im.receiveShadow = true; root.add(im); return root;
}
/** Coin and wreckage over every ledge. The squanderers fling theirs; the hoarders stack and lock it. */
export function litter(rand: Rand): Object3D {
  const root = new Group(), m = new Matrix4(), q = new Quaternion(), e = new Euler(), coins: Matrix4[] = [], wreck: BufferGeometry[] = [], chests: BufferGeometry[] = [], bands: BufferGeometry[] = [], stacks: BufferGeometry[] = [];
  for (const s of STONE) {
    const top = s.c.y + s.h.y, c = Math.cos(s.yaw), n = Math.sin(s.yaw), P = (lx: number, lz: number) => [s.c.x + lx * c + lz * n, s.c.z - lx * n + lz * c] as const, area = s.h.x * s.h.z * 4, r = Math.hypot(s.c.x, s.c.z);
    if (area < 5 || s.c.z < -84 || r < 12) continue; const west = s.c.x < 0 && r < 66, floor = r < 34;
    // Coin lies where it was spilled: in drifts, thick in the middle and thinning out.
    for (let d = 0, drifts = Math.ceil(area * (floor ? 0.012 : 0.05)); d < drifts; d++) { const cx = (rand() * 2 - 1) * (s.h.x - 0.6), cz = (rand() * 2 - 1) * (s.h.z - 0.6), n = 9 + rand() * 15; for (let i = 0; i < n; i++) {
      const a = rand() * 6.28, l = rand() ** 1.7 * 1.5, lx = cx + Math.cos(a) * l, lz = cz + Math.sin(a) * l; if (Math.abs(lx) > s.h.x - 0.12 || Math.abs(lz) > s.h.z - 0.12) continue; const [x, z] = P(lx, lz); if (floor && Math.hypot(x, z) > 33) continue;
      const pile = Math.max(0, 0.5 - l) * rand() * 0.3; q.setFromEuler(e.set((rand() - 0.5) * (0.25 + pile * 5), rand() * 6, (rand() - 0.5) * (0.25 + pile * 5))); coins.push(m.compose(new Vector3(x, top + 0.02 + pile, z), q, new Vector3().setScalar(0.75 + rand() * 0.6)).clone()); } }
    if (s.h.z < 1.9 || s.h.x < 1.2 || floor || r > 125) continue;
    // Keep the middle clear: dressing only hugs the inner or outer edge, and is low enough to read as clutter.
    for (const side of [-1, 1]) if (rand() < 0.8) {
      const [x, z] = P((rand() - 0.5) * s.h.x, side * (s.h.z - 0.42)), y = top, a = s.yaw + (rand() - 0.5) * (west ? 0.1 : 1.6), t = west ? 0 : (rand() - 0.5) * 0.9;
      chests.push(put(box(1.05, 0.62, 0.66), x, y + 0.3, z, a, t)); if (west || rand() < 0.5) chests.push(put(new CylinderGeometry(0.33, 0.33, 1.05, 10, 1, false, 0, Math.PI), x, y + 0.62, z, a, west ? 0 : -1.1, Math.PI / 2));
      for (const b of [-0.36, 0.36]) bands.push(put(box(0.07, 0.7, 0.72), x + Math.cos(a) * b, y + 0.32, z - Math.sin(a) * b, a, t));
      if (west) for (let j = 0; j < 5; j++) { const [sx, sz] = P((rand() - 0.5) * s.h.x * 1.6, side * (s.h.z - 0.3)); stacks.push(put(new CylinderGeometry(0.17, 0.17, 0.3 + rand() * 0.9, 9), sx, y + 0.25, sz, 0)); }
      else for (let j = 0; j < 3; j++) wreck.push(put(box(0.09, 0.05, 0.8 + rand()), x + (rand() - 0.5) * 1.4, y + 0.06, z + (rand() - 0.5) * 1.4, rand() * 6, (rand() - 0.5) * 0.3));
    }
  }
  const coin = join([put(new CylinderGeometry(0.075, 0.075, 0.016, 6, 1, true), 0, 0, 0), put(new CircleGeometry(0.075, 6), 0, 0.008, 0, 0, -Math.PI / 2)]);
  for (const lot of lots(coins, 3)) { const im = new InstancedMesh(coin, GOLD(), lot.length); lot.forEach((c, i) => im.setMatrixAt(i, c)); im.receiveShadow = true; root.add(im); }
  const wood = mat('chest', () => new MeshStandardNodeMaterial({ color: 0x3a2616, roughness: 0.9 })); root.add(solid(join([...chests, ...wreck]), wood), solid(join(bands), skin('iron')), solid(join(stacks), GOLD()));
  // The hub, and the rim of the wheel nobody on the floor can see they are standing in.
  const wheel = [put(new TorusGeometry(31.4, 0.34, 6, 96), 0, 0.02, 0, 0, Math.PI / 2, 0, 1, 1, 0.25), put(new TorusGeometry(9.4, 0.26, 6, 60), 0, 0.02, 0, 0, Math.PI / 2, 0, 1, 1, 0.25), put(facet(new CylinderGeometry(1.5, 1.9, 0.1, 16)), 0, 5, 0)]; root.add(solid(join(wheel), GOLD()));
  // Weights that have already fallen, wedged where they stopped.
  const rocks: BufferGeometry[] = []; for (const [x, y, z, r] of [[-13, 41, 126, 6], [15, 40, 140, 5], [-15, 55, 170, 6], [17, 60, 178, 4], [-22, -9, 22, 5], [21, 71, -132, 6], [-17, 57, -146, 6], [17, 12, -178, 6], [-15, 11, -186, 5]] as const) rocks.push(put(boulder(r, 4, x + z), x, y, z)); root.add(solid(join(rocks), skin('rock')));
  return root;
}
/** "A fount that boils, and pours itself along a gully" (7.101-102). The water is darker than perse. */
export function spring(rand: Rand): Object3D {
  const root = new Group(), w = mat('perse', () => { const m = new MeshStandardNodeMaterial({ color: 0x120e1c, roughness: 0.12, metalness: 0.2 }); m.positionNode = positionLocal.add(vec3(0, sin(positionLocal.x.mul(3).add(time.mul(5))).mul(sin(positionLocal.z.mul(2.6).add(time.mul(4)))).mul(0.06), 0)); return m; });
  const pool = put(new CircleGeometry(3, 40), -3.2, 0.32, 3.2, 0, -Math.PI / 2), fall: BufferGeometry[] = []; let y = 0.2, z = 0.4; for (let i = 0; i < 9; i++) { const h = 3 + rand() * 4, l = 5 + rand() * 3; fall.push(put(box(2.6, h, 0.5), -8 + noise(i, 0, 0), y - h / 2, z), put(box(2.8, 0.4, l), -8 + noise(i, 0, 0), y - h, z - l / 2)); y -= h; z -= l; }
  const kerb: BufferGeometry[] = []; for (let i = 0; i < 17; i++) { const a = i / 17 * 6.28; kerb.push(put(boulder(0.55 + rand() * 0.3, 1, i), -3.2 + Math.cos(a) * 3.2, 0.12, 3.2 + Math.sin(a) * 3.2)); }
  root.add(solid(join([pool, ...fall]), w), solid(join(kerb), skin('rock')));
  const sea = solid(put(new CircleGeometry(220, 64), 0, -53.15, -238, 0, -Math.PI / 2), w); root.add(sea);
  const cold = new PointLight(0x9a8cc8, 170, 90, 1.5); cold.position.set(2, 9, -14); root.add(cold);
  // Steam, as soft shells that swell and thin.
  const puffs = Array.from({ length: 9 }, (_, i) => { const m = new MeshBasicNodeMaterial({ color: 0x4a4048, transparent: true, opacity: 0.1, depthWrite: false }), o = new Mesh(new SphereGeometry(1, 12, 8), m); root.add(o); return { o, m, k: i / 9 }; });
  root.userData.tick = (t: number) => { for (const p of puffs) { const u = (t * 0.16 + p.k) % 1; p.o.position.set(-3.2 + Math.sin(p.k * 40 + t * 0.3) * 1.3, 0.3 + u * 7, 3.2 + Math.cos(p.k * 31) * 1.3); p.o.scale.setScalar(0.6 + u * 2.6); p.m.opacity = 0.13 * Math.sin(u * Math.PI); } }; return root;
}
/** The soul on the mast. A hood with nobody to be seen in it: there is nothing left to know them by (7.53-54). */
export const shade = (): Object3D => throng([{ x: 0, y: 0, z: 0, yaw: Math.PI, pose: 'bowed' }], { cloth: WORN, dark: WORN, shadow: true });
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
