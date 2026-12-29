/** Lucifer in pieces that move, for the fight (docs/LUCIFER.md). Carved by limbs() in tools/places/judecca.py. Whoever drives him turns the joints; nothing here moves by itself.
 *  The heads, with their jaws and the light in his brow, are in carved.ts (`headStuff`). */
import { BufferAttribute, BufferGeometry, Euler, Group, Matrix4, Mesh, Quaternion, Vector3, type Material, type Object3D } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { FACES, hideStuff, mien, type Mien } from './carved.ts';

type P = [number, number, number];
/** Every joint: which it hangs from, and where. `at` is in the axes of the parent's joint; for a root, in the level's. `rest` is how it is turned when nothing drives it. */
interface Joint { from?: string; at: P; rest?: P; /** Where the piece was carved round, if not round its joint. */ carved?: P }
const W: P = [-34, 9, 146], E: P = [-62, 17, 66], S: P = [-50, 40, 8], less = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** Joint of each finger on the palm, thumb first, and the length of its first bone. */
const KNUCKLES: [P, number][] = [[[-7.2, 6.8, 1.6], 7.4], [[-4.9, 14.2, -0.3], 8.4], [[-1.6, 15.2, -0.6], 9.4], [[1.8, 14.6, -0.4], 8.8], [[4.9, 13, 0.2], 6.8]];
/** Which way the two bones of the thumb lie in a fist, in the axes of the palm. */
const THUMB: [P, P] = [[-0.12, 0.2, 0.97], [0.94, 0.22, 0.24]];
export const JOINTS: Record<string, Joint> = {
  torso: { at: [0, 0, 0] },
  'laid-upper': { at: S, carved: S }, 'laid-forearm': { from: 'laid-upper', at: less(E, S), carved: E }, 'laid-hand': { from: 'laid-forearm', at: less(W, E), carved: W },
  'free-forearm': { at: [64, -6, 84] }, 'free-palm': { from: 'free-forearm', at: [0, 74, 0] },
  ...Object.fromEntries(KNUCKLES.flatMap(([at, l], i) => [[`free-${i}a`, { from: 'free-palm', at, rest: i ? [0, 0, (2.5 - i) * 0.05] : [0, 0.9, 0.62] }], [`free-${i}b`, { from: `free-${i}a`, at: [0, l, 0] }]] as [string, Joint][])),
};
export interface Limbs {
  root: Group; /** By the names in JOINTS. Turn these. */ joints: Record<string, Group>;
  /** Shuts the free hand: 0 open, 1 a fist. The palm looks along +Z of its own joint, the thumb is at -X, the fingers point along +Y. */ curl(k: number): void;
  ready: Promise<void>;
}
export function limbs(stuff: Material = hideStuff({ moving: true })): Limbs {
  const root = new Group(), joints: Record<string, Group> = {};
  for (const [name, j] of Object.entries(JOINTS)) { const g = new Group(); g.name = name; g.position.set(...j.at); if (j.rest) g.rotation.set(...j.rest); (j.from ? joints[j.from] : root).add(g); joints[name] = g; }
  // The thumb does not turn on one axis: from standing off the palm it swings round, and lies across the fingers.
  const rest = new Quaternion().setFromEuler(new Euler(0.08, ...(JOINTS['free-0a'].rest!.slice(1) as [number, number]))), shut = new Quaternion(), along = new Vector3(...THUMB[0]).normalize(), over = new Vector3(...THUMB[1]).normalize(), bend = along.angleTo(over);
  const z = over.clone().addScaledVector(along, -over.dot(along)).normalize(); shut.setFromRotationMatrix(new Matrix4().makeBasis(along.clone().cross(z), along, z));
  const curl = (k: number) => { joints['free-0a'].quaternion.slerpQuaternions(rest, shut, k); joints['free-0b'].rotation.x = 0.12 + k * (bend - 0.12); for (let i = 1; i < 5; i++) { joints[`free-${i}a`].rotation.x = 0.08 + k * 1.35; joints[`free-${i}b`].rotation.x = 0.12 + k * 1.6; } }; curl(0.15);
  const ready = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('assets/places/dis/limbs.glb').then(g => {
    g.scene.updateMatrixWorld(true); const all: Mesh[] = []; g.scene.traverse((o: Object3D) => { if ((o as Mesh).isMesh) all.push(o as Mesh); });
    for (const o of all) { const j = JOINTS[o.name]; if (!j) { console.error('limbs: a piece without a joint', o.name); continue; } const k = new Mesh(loose(o), stuff); k.name = o.name; k.receiveShadow = true; if (j.carved) k.position.set(-j.carved[0], -j.carved[1], -j.carved[2]); joints[o.name].add(k); }
  });
  return { root, joints, curl, ready };
}
/** Out of the packed numbers of the file into plain ones, in the file's own axes. */
export function loose(o: Mesh): BufferGeometry {
  const q = o.geometry; for (const k of ['position', 'normal']) { const a = q.getAttribute(k), f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } q.setAttribute(k, new BufferAttribute(f, 3)); } q.applyMatrix4(o.matrixWorld);
  if (!q.getAttribute('color')) q.setAttribute('color', new BufferAttribute(new Float32Array(q.attributes.position.count * 4).fill(1), 4)); return q;
}
/** His three heads as one piece. `neck` is the joint at (0, 70, 0) that turns them; `mien` opens the jaws and lights the wound. A man can stand in the wound: its floor is 12 m wide at y 98, from z 7 to z 17. */
export function heads(k: Mien = mien()): { neck: Group; mien: Mien; /** Between the teeth of the red, pale and black face, for whoever is in them. */ mouths: Group[]; ready: Promise<void> } {
  const neck = new Group(), at = new Group(), mouths = FACES.map(f => { const h = new Group(), m = new Group(); h.position.set(...f.at); h.rotation.y = f.yaw; h.scale.setScalar(f.s); m.position.set(0, -9.4, 11.6); h.add(m); at.add(h); return m; }); neck.position.y = 70; at.position.set(0, 14, 5); neck.add(at);
  const ready = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('assets/places/dis/head.glb').then(g => { g.scene.updateMatrixWorld(true); const all: Mesh[] = []; g.scene.traverse((o: Object3D) => { if ((o as Mesh).isMesh && o.name === 'head') all.push(o as Mesh); }); for (const o of all) { const q = new Mesh(loose(o), hideStuff({ face: k })); q.name = 'head'; q.receiveShadow = true; at.add(q); } });
  return { neck, mien: k, mouths, ready };
}
