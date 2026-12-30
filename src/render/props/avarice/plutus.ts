import { CylinderGeometry, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, PointLight, SphereGeometry, type BufferGeometry, type Object3D } from 'three/webgpu';
import type { Tick } from '../types.ts';
import { facet, fbm, join, mat, noise, put, warp, type Rand } from './geo.ts';
import { scanned, shapes, wrapped } from './place.ts';

/** How far through his fall he strikes the ground. The beats in src/story/avarice.ts keep to it. */
const FELL = 0.62;
/** Plutus, "the great enemy": a wolf's head on a miser's bulk, wearing his hoard as a sail wears wind. Origin at the gate sill, facing +z.
 *  When Virgil speaks the mast goes and everything that filled him falls (7.13-15). */
export function plutus(rand: Rand): Object3D {
  const root = new Group(), body = new Group(), head = new Group(), jaw = new Group(), sail = new Group(), arms = [new Group(), new Group()];
  const add = (g: Group, geo: BufferGeometry, m: Mesh['material']) => { const o = new Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  head.position.set(0, 10.5, 0.7); head.scale.setScalar(1.22); jaw.position.set(0, 0.7, 1); head.add(jaw); arms.forEach((a, i) => a.position.set(i ? 5 : -5, 9, 0));
  // Modelled by tools/places/avarice_plutus.py, in parts about these same joints.
  const looks: Record<string, () => MeshStandardNodeMaterial> = { hide: () => scanned('hide', 1, [1, 1, 1], true), hair: () => mat('hair', () => new MeshStandardNodeMaterial({ color: 0x1a130e, roughness: 0.62, side: 2 })), bone: () => mat('tooth', () => new MeshStandardNodeMaterial({ color: 0xa8925e, roughness: 0.4 })) };
  root.userData.ready = shapes('plutus').then(all => { for (const [name, to] of Object.entries({ body, head, jaw, arm0: arms[0], arm1: arms[1] })) for (const { look, geometry } of all.get(name) ?? []) add(to, geometry.clone(), looks[look]()).castShadow = look !== 'hair'; });
  const glow = new MeshBasicNodeMaterial({ color: 0xffb43c }), eyes = new Mesh(join([-1, 1].map(s => put(new SphereGeometry(0.17, 12, 8), s * 0.68, 2.0, 1.82, 0, 0, 0, 1.2, 0.7, 1))), glow); head.add(eyes);
  // Mast, yard and the great torn cloth behind him.
  const mast = new Group(); mast.position.set(0, 0, -3.4); add(mast, join([put(new CylinderGeometry(0.28, 0.5, 21, 9), 0, 10.5, 0), put(new CylinderGeometry(0.2, 0.2, 21, 7), 0, 19, 0, 0, 0, Math.PI / 2)]), scanned('timber', 1, [0.5, 0.42, 0.36]));
  const cloth = new PlaneGeometry(20, 16, 40, 30), rest = Float32Array.from(cloth.getAttribute('position').array); const sheet = add(sail, cloth, wrapped('cloth', { repeat: 12, tint: [0.55, 0.3, 0.12], torn: true })); sail.position.set(0, 11, -3.4); void sheet;
  // The hoard he sits in stays when he goes.
  const hoard = add(new Group(), join([put(facet(warp(new SphereGeometry(8, 46, 18, 0, Math.PI * 2, 0, Math.PI / 2), p => { p.multiplyScalar(1 + 0.16 * fbm(p.x * 0.3, p.y * 0.3, p.z * 0.3) + 0.03 * noise(p.x * 3, p.y * 3, p.z * 3)); })), 0, -0.2, 0.6, 0, 0, 0, 1.05, 0.33, 0.95), ...Array.from({ length: 420 }, () => { const a = rand() * 6.28, r = 3 + rand() * 6; return put(new CylinderGeometry(0.07, 0.07, 0.014, 9), Math.cos(a) * r, 0.3 + Math.max(0, 2.4 * (1 - r / 9)), Math.sin(a) * r * 0.9 + 0.6, 0, rand() * 3, rand() * 3); })]), scanned('gold'));
  body.add(head, ...arms); root.add(body, mast, sail, hoard);
  const lamp = new PointLight(0xffa23c, 300, 40, 1.6); lamp.position.set(0, 6, 13); lamp.userData.stone = true; root.add(lamp);
  let settled = false;
  const pose = (time: number, u: number, talk: number) => {
    const breath = Math.sin(time * 0.9) * 0.025, at = (a: number, b: number) => Math.min(1, Math.max(0, (u - a) / (b - a))), ease = (x: number) => x * x * (3 - 2 * x), sag = ease(at(0.6, 1)) * 0.3, slack = ease(at(0.15, 0.7)), limp = ease(at(0.1, 0.5));
    // Nothing holds him. He goes over forward from the feet, slowly and then all at once, and lies where he struck (7.15).
    const tip = at(0.17, FELL) ** 2.2, rock = Math.sin(at(FELL, 0.84) * Math.PI) * 0.07 * (1 - at(FELL, 0.84)), over = 1.4 * tip - rock, howl = ease(at(0.02, 0.12)) * (1 - limp);
    body.scale.set(1 + breath + sag * 0.28, 1 + breath, 1 + breath - sag * 0.5); body.position.set(0, tip * 2.2 - sag * 2.6, tip * 1.4); body.rotation.set(over, 0, Math.sin(at(0.05, FELL) * Math.PI) * 0.09 + tip * 0.06);
    head.rotation.set(0.12 - howl * 0.75 + limp * 0.3 - tip * 0.5 + Math.sin(time * 0.6) * 0.04 * (1 - limp), Math.sin(time * 0.37) * 0.22 * (1 - limp) + tip * 0.35, tip * 0.3); jaw.rotation.x = 0.16 + talk * (0.28 + 0.24 * Math.sin(time * 11) * Math.sin(time * 4.3)) + howl * 0.5 + limp * 0.35;
    arms.forEach((a, i) => { a.rotation.x = Math.sin(time * 0.8 + i * 2.6) * 0.12 * (1 - limp) - howl * 0.5 - Math.sin(tip * Math.PI) * 0.5 - tip * 0.25; a.rotation.z = (i ? 1 : -1) * (howl * 0.3 + tip * 0.55); });
    // The mast snaps first; the cloth follows it down.
    const snap = at(0.13, 0.5); mast.rotation.set(snap * snap * -0.2, 0, snap * snap * 1.46); glow.color.setHex(0xffb43c).multiplyScalar(Math.max(0, 1.6 - u * 2.4));
    const p = cloth.getAttribute('position'); for (let i = 0; i < p.count; i++) { const x = rest[i * 3], y = rest[i * 3 + 1], v = (y + 8) / 16, torn = v < 0.3 ? noise(x * 0.9, 3, 0) * 3 : 0, fill = Math.sin(v * Math.PI) * Math.cos(x / 20 * Math.PI) * 4.2 * (1 - slack), fl = Math.sin(time * 1.7 + x * 0.35 + y * 0.5) * 0.25 * (1 - slack * 0.8); p.setXYZ(i, x * (1 - slack * 0.2) - slack * 4 * v, (y + torn) * (1 - slack) + slack * (-6.6 + 3.6 * Math.exp(-((x * x + (y - 1) ** 2) / 42)) + 0.9 * noise(x * 0.45, y * 0.45, 2) - Math.max(0, y - 2) * 0.35), -fill + fl + slack * (y * 0.95 + 5)); } p.needsUpdate = true; cloth.computeVertexNormals();
  };
  const tick: Tick = (time, _dt, sim, scene) => {
    // Past the rim he is out of sight; from the bowl he is too far off for his breathing to show.
    const z = sim.player.p.z; root.visible = !!scene || z > -80; if (!scene && z < 30 && settled) return; settled = z < 30;
    const falling = scene?.id === 'avarice-plutus-falls', f = falling ? (scene.shot === 2 ? scene.u * 0.12 : scene.shot === 3 ? Math.min(1, 0.12 + scene.u * 1.25) : 0) : sim.seenScenes.has('avarice-plutus-falls') ? 1 : 0;
    pose(time, f, scene?.id === 'avarice-plutus' && scene.shot === 0 ? 1 : falling && scene.shot === 0 ? 0.35 : !scene && f === 0 && sim.inCombat ? 0.5 : 0);
  };
  root.userData.tick = tick;
  pose(0, 0, 0); return root;
}
