import { ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, PointLight, SphereGeometry, type BufferGeometry, type Object3D } from 'three/webgpu';
import type { Tick } from '../types.ts';
import { box, CLOTH, facet, fbm, GOLD, join, mat, noise, put, warp, type Rand } from './geo.ts';

const HIDE = () => mat('hide', () => new MeshStandardNodeMaterial({ color: 0x3a2a1e, roughness: 0.8, metalness: 0.1 }));
const lump = (r: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, seed: number, rough = 0.16) => put(facet(warp(new IcosahedronGeometry(r, 5), p => { const n = p.clone().normalize(); p.multiplyScalar(1 + rough * fbm(n.x * 2.2 + seed, n.y * 2.2, n.z * 2.2) + 0.03 * noise(n.x * 11, n.y * 26 + seed, n.z * 11)); })), x, y, z, 0, 0, 0, sx, sy, sz);
const horn = (x: number, y: number, z: number, r: number, l: number, ry: number, rx: number, rz: number) => put(warp(new ConeGeometry(r, l, 9, 10), p => { const u = p.y / l + 0.5; p.z -= u * u * l * 0.35; }), x, y, z, ry, rx, rz);

/** Plutus, "the great enemy": a wolf's head on a miser's bulk, wearing his hoard as a sail wears wind. Origin at the gate sill, facing +z.
 *  When Virgil speaks the mast goes and everything that filled him falls (7.13-15). */
export function plutus(rand: Rand): Object3D {
  const root = new Group(), body = new Group(), head = new Group(), jaw = new Group(), sail = new Group(), arms = [new Group(), new Group()];
  const add = (g: Group, geo: BufferGeometry, m = HIDE()) => { const o = new Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  add(body, join([lump(5, 1.15, 0.95, 0.85, 0, 4.2, 0, 1), lump(3.8, 1.25, 0.8, 0.8, 0, 8.6, -0.7, 4), lump(2.4, 1, 1.05, 1.5, -4.6, 2, 2.8, 7), lump(2.4, 1, 1.05, 1.5, 4.6, 2, 2.8, 9), lump(1.9, 1, 1, 1, -4.5, 9.4, -0.6, 3), lump(1.9, 1, 1, 1, 4.5, 9.4, -0.6, 5)]));
  // Neck and head: skull, long muzzle, brow, ears laid back, mane of spines.
  head.position.set(0, 10.6, 0.6); jaw.position.set(0, 0.7, 1);
  const spines = Array.from({ length: 34 }, (_, i) => { const a = (i % 9 - 4) * 0.3, row = Math.floor(i / 9); return horn(Math.sin(a) * (1.7 + row * 0.5), 2.4 + Math.cos(a) * 0.6 - row * 0.9, -0.9 - row * 0.7, 0.26, 2 + rand(), a * 0.5, -1.1 - row * 0.12, -a); });
  add(head, join([lump(1.9, 1, 1, 1.15, 0, 1.6, 0, 11, 0.1), lump(1.5, 1.05, 1.1, 1, 0, 0, -0.6, 12), put(facet(new CylinderGeometry(0.62, 1.35, 3.4, 9, 6)), 0, 1.55, 2.7, 0, Math.PI / 2, 0, 1, 1, 0.85), put(facet(new IcosahedronGeometry(0.5, 1)), 0, 1.9, 4.4), put(box(2.6, 0.5, 1), 0, 2.45, 1.3, 0, 0.35), horn(-1.3, 3.5, -0.3, 0.55, 2.2, 0.3, -0.7, 0.5), horn(1.3, 3.5, -0.3, 0.55, 2.2, -0.3, -0.7, -0.5), ...spines]));
  add(head, join(Array.from({ length: 12 }, (_, i) => { const s = i % 2 ? 1 : -1, u = Math.floor(i / 2); return put(new ConeGeometry(0.13, u === 5 ? 0.9 : 0.5, 5), s * (1 - u * 0.09), 0.75, 1.9 + u * 0.45, 0, Math.PI); })), mat('tooth', () => new MeshStandardNodeMaterial({ color: 0xa8925e, roughness: 0.5 })));
  add(jaw, join([put(facet(new CylinderGeometry(0.42, 1, 3.1, 8, 3)), 0, -0.25, 1.5, 0, Math.PI / 2, 0, 1, 1, 0.45), ...Array.from({ length: 8 }, (_, i) => put(new ConeGeometry(0.12, 0.5, 5), (i % 2 ? 1 : -1) * 0.62, 0.2, 1 + Math.floor(i / 2) * 0.5))])); head.add(jaw);
  const glow = new MeshBasicNodeMaterial({ color: 0xffb43c }), eyes = new Mesh(join([-1, 1].map(s => put(new SphereGeometry(0.2, 8, 6), s * 0.85, 2.05, 1.75, 0, 0, 0, 1.3, 0.6, 1))), glow); head.add(eyes);
  // Arms gather the hoard inward.
  arms.forEach((a, i) => { const s = i ? 1 : -1; a.position.set(s * 5, 9, 0); add(a, join([lump(1.35, 1, 2.3, 1, s * 0.9, -2.6, 0.9, 20 + i), lump(1.15, 1, 1, 2.2, s * 0.3, -5.6, 3, 24 + i), ...Array.from({ length: 4 }, (_, f) => horn(s * (0.9 - f * 0.55), -6, 5.6, 0.3, 1.8, 0, Math.PI / 2 + 0.3, 0))])); });
  // Mast, yard and the great torn cloth behind him.
  const mast = new Group(); mast.position.set(0, 0, -3.4); add(mast, join([put(new CylinderGeometry(0.28, 0.5, 21, 9), 0, 10.5, 0), put(new CylinderGeometry(0.2, 0.2, 21, 7), 0, 19, 0, 0, 0, Math.PI / 2)]), mat('spar', () => new MeshStandardNodeMaterial({ color: 0x241a12, roughness: 0.9 })));
  const cloth = new PlaneGeometry(20, 16, 40, 30), rest = Float32Array.from(cloth.getAttribute('position').array); const sheet = add(sail, cloth, CLOTH()); sail.position.set(0, 11, -3.4); void sheet;
  // The hoard he sits in stays when he goes.
  const hoard = add(new Group(), join([put(facet(warp(new SphereGeometry(8, 46, 18, 0, Math.PI * 2, 0, Math.PI / 2), p => { p.multiplyScalar(1 + 0.16 * fbm(p.x * 0.3, p.y * 0.3, p.z * 0.3) + 0.03 * noise(p.x * 3, p.y * 3, p.z * 3)); })), 0, -0.2, 0.6, 0, 0, 0, 1.05, 0.33, 0.95), ...Array.from({ length: 130 }, () => { const a = rand() * 6.28, r = 3 + rand() * 6; return put(new CylinderGeometry(0.28, 0.28, 0.07, 9), Math.cos(a) * r, 0.3 + Math.max(0, 2.4 * (1 - r / 9)), Math.sin(a) * r * 0.9 + 0.6, 0, rand() * 3, rand() * 3); })]), GOLD());
  body.add(head, ...arms); root.add(body, mast, sail, hoard);
  const lamp = new PointLight(0xffa23c, 300, 40, 1.6); lamp.position.set(0, 6, 13); root.add(lamp);
  const pose = (time: number, u: number, talk: number) => {
    const breath = Math.sin(time * 0.9) * 0.025, sag = u * u * (3 - 2 * u);
    body.scale.set(1 + breath + sag * 0.28, (1 + breath) * (1 - sag * 0.66), 1 + breath + sag * 0.35); body.position.set(0, sag * 0.9, sag * 3.2); body.rotation.z = Math.sin(Math.min(1, u * 1.4) * Math.PI) * 0.13;
    head.rotation.set(0.12 + sag * 1.1 + Math.sin(time * 0.6) * 0.04, Math.sin(time * 0.37) * 0.22 * (1 - u), sag * 0.5); jaw.rotation.x = 0.16 + talk * (0.28 + 0.24 * Math.sin(time * 11) * Math.sin(time * 4.3)) + sag * 0.4;
    arms.forEach((a, i) => { a.rotation.x = Math.sin(time * 0.8 + i * 2.6) * 0.12 * (1 - u); a.rotation.z = (i ? 1 : -1) * sag * 0.7; });
    // The mast snaps first; the cloth follows it down.
    const snap = Math.min(1, u * 1.8); mast.rotation.set(snap * snap * -0.2, 0, snap * snap * 1.46); glow.color.setHex(0xffb43c).multiplyScalar(Math.max(0, 1.6 - u * 2.4));
    const p = cloth.getAttribute('position'); for (let i = 0; i < p.count; i++) { const x = rest[i * 3], y = rest[i * 3 + 1], v = (y + 8) / 16, torn = v < 0.3 ? noise(x * 0.9, 3, 0) * 3 : 0, fill = Math.sin(v * Math.PI) * Math.cos(x / 20 * Math.PI) * 4.2 * (1 - sag), fl = Math.sin(time * 1.7 + x * 0.35 + y * 0.5) * 0.25 * (1 - sag * 0.8); p.setXYZ(i, x * (1 - sag * 0.2) - sag * 4 * v, (y + torn) * (1 - sag) + sag * (-6.6 + 3.6 * Math.exp(-((x * x + (y - 1) ** 2) / 42)) + 0.9 * noise(x * 0.45, y * 0.45, 2) - Math.max(0, y - 2) * 0.35), -fill + fl + sag * (y * 0.95 + 5)); } p.needsUpdate = true; cloth.computeVertexNormals();
  };
  const tick: Tick = (time, _dt, sim, scene) => {
    const falling = scene?.id === 'avarice-plutus-falls', f = falling ? (scene.shot === 2 ? scene.u * 0.12 : scene.shot === 3 ? Math.min(1, 0.12 + scene.u * 1.5) : 0) : sim.seenScenes.has('avarice-plutus-falls') ? 1 : 0;
    pose(time, f, scene?.id === 'avarice-plutus' && scene.shot === 0 ? 1 : falling && scene.shot === 0 ? 0.35 : !scene && f === 0 && sim.inCombat ? 0.5 : 0);
  };
  root.userData.tick = tick;
  pose(0, 0, 0); return root;
}
