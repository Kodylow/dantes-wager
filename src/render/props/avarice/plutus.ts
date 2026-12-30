import { CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, PointLight, Quaternion, SphereGeometry, Vector3, type BufferGeometry, type Object3D } from 'three/webgpu';
import type { Tick } from '../types.ts';
import { Fall, fetched } from './fall.ts';
import { facet, GOLD, fbm, join, mat, noise, put, warp, type Rand } from './geo.ts';
import { scanned, shapes, wrapped } from './place.ts';

/** Seconds into the fall when his head strikes the hoard. */
const LANDS = 2.35;

/** Plutus, "the great enemy": a wolf's head on a miser's bulk, wearing his hoard as a sail wears wind. Origin at the gate sill, facing +z.
 *  When Virgil speaks the mast goes and everything that filled him falls (7.13-15). */
export function plutus(rand: Rand): Object3D {
  const root = new Group(), body = new Group(), head = new Group(), jaw = new Group(), sail = new Group(), arms = [new Group(), new Group()];
  const add = (g: Group, geo: BufferGeometry, m: Mesh['material']) => { const o = new Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  head.position.set(0, 10.5, 0.7); head.scale.setScalar(1.22); jaw.position.set(0, 0.7, 1); head.add(jaw); arms.forEach((a, i) => a.position.set(i ? 5 : -5, 9, 0));
  // Modelled by tools/places/avarice_plutus.py, in parts about these same joints.
  const looks: Record<string, () => MeshStandardNodeMaterial> = { hide: () => scanned('hide', 1, [1, 1, 1], true), hair: () => mat('hair', () => new MeshStandardNodeMaterial({ color: 0x1a130e, roughness: 0.62, side: 2 })), bone: () => mat('tooth', () => new MeshStandardNodeMaterial({ color: 0xa8925e, roughness: 0.4 })) };
  let fall: Fall | undefined;
  root.userData.ready = Promise.all([shapes('plutus'), fetched('fall.bin')]).then(([all, file]) => { fall = new Fall(file); for (const [name, to] of Object.entries({ body, head, jaw, arm0: arms[0], arm1: arms[1] })) for (const { look, geometry } of all.get(name) ?? []) { const own = geometry.clone(), island = ['body', 'arm0', 'arm1'].indexOf(name); add(to, own, looks[look]()).castShadow = look !== 'hair'; if (island >= 0) fall.hang(own, island, to.position); } });
  const glow = new MeshBasicNodeMaterial({ color: 0xffb43c }), eyes = new Mesh(join([-1, 1].map(s => put(new SphereGeometry(0.17, 12, 8), s * 0.68, 2.0, 1.82, 0, 0, 0, 1.2, 0.7, 1))), glow); head.add(eyes);
  // Mast, yard and the great torn cloth behind him.
  const timber = scanned('timber', 1, [0.5, 0.42, 0.36]), stump = new Group(), mast = new Group(), yard = new Group(); stump.position.set(0, 0, -3.4); mast.position.set(0, 7, -3.4); yard.position.set(0, 19, -3.4);
  // It breaks at seven metres, in long splinters.
  const splinters = (up: number) => Array.from({ length: 9 }, (_, i) => put(new CylinderGeometry(up > 0 ? 0.01 : 0.09, up > 0 ? 0.09 : 0.01, 0.5 + rand() * 1.1, 5), Math.cos(i * 0.7) * 0.27, up * 0.3, Math.sin(i * 0.7) * 0.27));
  add(stump, join([put(new CylinderGeometry(0.42, 0.5, 7, 9), 0, 3.5, 0), ...splinters(1).map(g => put(g, 0, 7, 0))]), timber); add(mast, join([put(new CylinderGeometry(0.28, 0.42, 14, 9), 0, 7, 0), ...splinters(-1)]), timber); add(yard, put(new CylinderGeometry(0.2, 0.2, 21, 7), 0, 0, 0, 0, 0, Math.PI / 2), timber);
  const cloth = new PlaneGeometry(20, 16, 28, 22), rest = Float32Array.from(cloth.getAttribute('position').array); add(sail, cloth, wrapped('cloth', { repeat: 12, tint: [0.55, 0.3, 0.12], torn: true })); sail.position.set(0, 11, -3.4); 
  // The hoard he sits in stays when he goes.
  const hoard = add(new Group(), join([put(facet(warp(new SphereGeometry(8, 46, 18, 0, Math.PI * 2, 0, Math.PI / 2), p => { p.multiplyScalar(1 + 0.16 * fbm(p.x * 0.3, p.y * 0.3, p.z * 0.3) + 0.03 * noise(p.x * 3, p.y * 3, p.z * 3)); })), 0, -0.2, 0.6, 0, 0, 0, 1.05, 0.33, 0.95), ...Array.from({ length: 420 }, () => { const a = rand() * 6.28, r = 3 + rand() * 6; return put(new CylinderGeometry(0.07, 0.07, 0.014, 9), Math.cos(a) * r, 0.3 + Math.max(0, 2.4 * (1 - r / 9)), Math.sin(a) * r * 0.9 + 0.6, 0, rand() * 3, rand() * 3); })]), scanned('gold'));
  body.add(head, ...arms); root.add(body, stump, mast, yard, sail, hoard);
  const lamp = new PointLight(0xffa23c, 300, 40, 1.6); lamp.position.set(0, 6, 13); lamp.userData.stone = true; root.add(lamp);
  let settled = false, poured = -1;
  // What he had swallowed comes out: a ring of it thrown up where he lands, the rest running from his jaws. Each coin's whole flight is worked out from the time alone.
  const spilt = new InstancedMesh(new CylinderGeometry(0.11, 0.11, 0.025, 9), GOLD(), 340), m4 = new Matrix4(), place = new Vector3(), turn = new Quaternion(), one = new Vector3(1, 1, 1), axis = new Vector3(); spilt.frustumCulled = false; spilt.receiveShadow = true; root.add(spilt);
  const coins = Array.from({ length: spilt.count }, (_, i) => { const a = rand() * Math.PI * 2, r = 5 + rand() * 3, jaws = i > 190, up = jaws ? 0.4 + rand() * 1.2 : 2.5 + rand() * 5; return { at: jaws ? 2.35 + rand() * 1.9 : LANDS + rand() * 0.06, from: jaws ? new Vector3(-3.6 + rand() * 0.9, 2.3 + rand() * 0.5, 9 + rand() * 0.8) : new Vector3(Math.cos(a) * r, 0.5 + rand() * 1.2, 1.5 + Math.abs(Math.sin(a)) * r), v: jaws ? new Vector3(-1.4 + rand() * 1.6, up, 0.8 + rand() * 1.8) : new Vector3(Math.cos(a) * (1 + rand() * 2.6), up, 0.4 + rand() * 3), spin: 6 + rand() * 18, axis: new Vector3(rand() - 0.5, rand() * 0.3, rand() - 0.5).normalize(), size: 0.8 + rand() * 0.5, yaw: rand() * 6 }; });
  const spill = (t: number) => {
    coins.forEach((c, i) => {
      let s = t - c.at; if (s <= 0) { m4.makeScale(0, 0, 0); spilt.setMatrixAt(i, m4); return; }
      // Up, down to the floor, a third of the height back, and flat.
      place.copy(c.from); let v = c.v.y, y = c.from.y, turned = 0, run = 1; for (let hop = 0; hop < 4; hop++) { const land = (v + Math.sqrt(v * v + 2 * 12 * (y - 0.02))) / 12; if (s < land) { place.x += c.v.x * run * s; place.z += c.v.z * run * s; y += v * s - 6 * s * s; turned += c.spin * run * s; s = -1; break; } s -= land; place.x += c.v.x * run * land; place.z += c.v.z * run * land; turned += c.spin * run * land; y = 0.021; v = (12 * land - v) * 0.36; run *= 0.5; }
      place.y = Math.max(0.02, y); if (s >= 0) turn.setFromAxisAngle(axis.set(0, 1, 0), c.yaw); else turn.setFromAxisAngle(c.axis, turned); m4.compose(place, turn, one.setScalar(c.size)); spilt.setMatrixAt(i, m4);
    }); spilt.instanceMatrix.needsUpdate = true;
  };
  spill(-1); const rigid = { head, yard, mast };
  /** Sitting there, breathing. `still` runs to 1 as he stops, in the pose his fall begins from. */
  const sit = (time: number, still: number, talk: number) => {
    const live = 1 - still, breath = Math.sin(time * 0.9) * 0.025 * live; body.scale.set(1 + breath, 1 + breath, 1 + breath);
    head.rotation.set(0.12 + Math.sin(time * 0.6) * 0.04 * live, Math.sin(time * 0.37) * 0.22 * live, 0); jaw.rotation.x = 0.16 + talk * (0.28 + 0.24 * Math.sin(time * 11) * Math.sin(time * 4.3));
    arms.forEach((a, i) => { a.rotation.x = Math.sin(time * 0.8 + i * 2.6) * 0.12 * live; });
    const p = cloth.getAttribute('position'); for (let i = 0; i < p.count; i++) { const x = rest[i * 3], y = rest[i * 3 + 1], v = (y + 8) / 16; p.setXYZ(i, x, y, -Math.sin(v * Math.PI) * Math.cos(x / 20 * Math.PI) * 4.2 + Math.sin(time * 1.7 + x * 0.35 + y * 0.5) * 0.25 * live); } p.needsUpdate = true; cloth.computeVertexNormals();
  };
  const drop = (t: number) => { if (!fall) return; if (!fall.begun) sit(0, 1, 0); fall.pose(t, cloth, sail.position, rigid); if (t !== poured) spill(poured = t); jaw.rotation.x = 0.16 + 0.5 * Math.min(1, t / 0.7) - 0.34 * Math.min(1, Math.max(0, t - 2.3) * 3); glow.color.setHex(0xffb43c).multiplyScalar(Math.max(0, 1.6 - Math.max(0, t - 1) * 1.1)); };
  const tick: Tick = (time, _dt, sim, scene) => {
    // Past the rim he is out of sight; from the bowl he is too far off for his breathing to show.
    const z = sim.player.p.z; root.visible = !!scene || z > -80; if (!scene && z < 30 && settled) return; settled = z < 30 && !!fall;
    // He strains through the third shot; the mast goes as the fourth begins. The beats in src/story/avarice.ts keep to LANDS.
    const falling = scene?.id === 'avarice-plutus-falls', t = falling ? (scene.shot === 3 ? Math.max(1e-3, scene.u * 7.5) : -9) : sim.seenScenes.has('avarice-plutus-falls') ? 9 : -9;
    if (t > 0) drop(t); else { if (fall?.begun) drop(0); sit(time, falling && scene.shot === 2 ? Math.min(1, scene.u * 1.3) : 0, scene?.id === 'avarice-plutus' && scene.shot === 0 ? 1 : falling && scene.shot === 0 ? 0.35 : !scene && sim.inCombat ? 0.5 : 0); }
  };
  root.userData.tick = tick;
  sit(0, 0, 0); return root;
}
