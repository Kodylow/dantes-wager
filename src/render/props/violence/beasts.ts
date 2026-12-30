import { BufferGeometry, Color, Group, InstancedMesh, Matrix4 } from 'three/webgpu';
import { chain, egg, limb, mirror, sculpt, type Lump } from './sculpt.ts';
import { hide } from './mats.ts';
import { Hound } from '../../body/hound.ts';
const C = (h: number) => new Color(h), mixc = (a: Color, b: Color, t: number) => a.clone().lerp(b, Math.min(1, Math.max(0, t)));

/** What runs after them (13.124-126): trunk and two-jointed legs, instanced. Seen only in their passing. */
export class Dogs {
  root = new Group(); private body; private thigh; private shin; private n: number;
  constructor(n: number) {
    this.n = n; const mat = hide('hound', { rough: 0.55 }), ink = (l: Lump[], c: number) => sculpt(l, c, (_x, _y, _z, ny) => mixc(C(0x050505), C(0x24201f), ny * 0.7 + 0.2)), inst = (g: BufferGeometry, k: number) => { const m = new InstancedMesh(g, mat, k); m.frustumCulled = false; m.castShadow = false; this.root.add(m); return m; };
    this.body = inst(ink([limb([0, 0, 0.42], [0, 0.03, -0.28], 0.13, 0.19, 0.12), limb([0, 0.05, -0.35], [0, 0.24, -0.66], 0.13, 0.09, 0.1), egg([0, 0.28, -0.74], [0.09, 0.09, 0.13], 0.05), limb([0, 0.27, -0.82], [0, 0.2, -1.02], 0.065, 0.04, 0.03), ...mirror([limb([0.06, 0.34, -0.68], [0.09, 0.44, -0.6], 0.035, 0.01, 0.02)]), ...chain([[0, 0.05, 0.5], [0, 0.1, 0.75], [0, 0.24, 0.95]], [0.045, 0.025, 0.012])], 0.04), n);
    this.thigh = inst(ink([limb([0, 0, 0], [0, -0.27, 0], 0.09, 0.055, 0.03)], 0.045), n * 4); this.shin = inst(ink([limb([0, 0, 0], [0, -0.3, 0], 0.052, 0.034, 0.03), egg([0, -0.31, -0.05], [0.04, 0.03, 0.1], 0.03)], 0.036), n * 4);
  }
  /** Place one. `ph` is how far it has run, in strides; `run` 0..1 is how hard. */
  set(i: number, x: number, y: number, z: number, yaw: number, ph: number, run: number) {
    if (i >= this.n) return; const a = ph * Math.PI * 2, base = new Matrix4().makeRotationX(Math.sin(a) * 0.16 * run).setPosition(0, 0.58 + Math.abs(Math.sin(a)) * 0.07 * run, 0).premultiply(new Matrix4().makeRotationY(yaw).setPosition(x, y, z)); this.body.setMatrixAt(i, base);
    [[-0.1, 0.36, 0], [0.1, 0.36, 0.12], [-0.11, -0.3, 0.5], [0.11, -0.3, 0.62]].forEach(([lx, lz, off], k) => { const w = a + off * Math.PI * 2, t = new Matrix4().makeRotationX(Math.sin(w) * (0.28 + run * 0.65)).setPosition(lx, 0, lz).premultiply(base); this.thigh.setMatrixAt(i * 4 + k, t); this.shin.setMatrixAt(i * 4 + k, new Matrix4().makeRotationX(-Math.max(0, Math.cos(w)) * (0.5 + run * 1.2) - 0.08).setPosition(0, -0.27, 0).premultiply(t)); });
  }
  flush() { for (const m of [this.body, this.thigh, this.shin]) m.instanceMatrix.needsUpdate = true; }
}
/** The same pack in the sculpted hound's own body, each running on its own feet. */
export class Pack {
  root = new Group(); private dogs: Hound[];
  constructor(n: number) { this.dogs = Array.from({ length: n }, (_, i) => { const h = new Hound(); h.root.scale.multiplyScalar(0.94 + (i * 0.37 % 1) * 0.16); this.root.add(h.root); return h; }); }
  set(i: number, x: number, y: number, z: number, yaw: number, t: number) { const h = this.dogs[i]; h.root.position.set(x, y, z); h.root.rotation.y = yaw; h.pose('stand', t, undefined, 8); }
}
/** Harpies, high up, with their backs to you (13.10-15). */
export const harpyGeo = () => sculpt([egg([0, 0.45, 0.05], [0.27, 0.42, 0.26], 0.12), limb([0, 0.75, 0], [0, 1.02, -0.08], 0.12, 0.08, 0.1), egg([0, 1.13, -0.13], [0.1, 0.13, 0.12], 0.05), limb([0, 1.18, -0.06], [0, 0.8, 0.12], 0.1, 0.05, 0.06), ...mirror([...chain([[0.18, 0.8, 0.1], [0.62, 1.12, 0.22], [0.78, 0.55, 0.32], [0.55, -0.25, 0.42]], [0.1, 0.09, 0.13, 0.03], 0.08), ...[0, 1, 2, 3, 4].map(i => limb([0.72 - i * 0.12, 0.85 - i * 0.02, 0.27 + i * 0.02], [0.72 - i * 0.14, -0.35 + i * 0.12, 0.46], 0.075, 0.025, 0.03)), limb([0.1, 0.1, 0], [0.12, -0.12, -0.08], 0.05, 0.035, 0.03)]), limb([0, 0.2, 0.2], [0, -0.35, 0.5], 0.14, 0.05, 0.1)], 0.065, (_x, y, _z, ny) => mixc(C(0x0c0b0b), C(0x3b3634), ny * 0.4 + y * 0.35));
/** A broken stub and a dark run of sap. */
export const woundGeo = () => sculpt([limb([0, 0, 0.3], [0.05, 0.08, 0.6], 0.05, 0.032, 0.03), limb([0.05, 0.08, 0.6], [0.04, 0.17, 0.7], 0.024, 0.003, 0.01), limb([0.05, 0.08, 0.6], [0.09, 0.09, 0.69], 0.02, 0.003, 0.01), limb([0.05, 0.08, 0.6], [0.02, 0.05, 0.68], 0.018, 0.003, 0.01), ...chain([[0.05, 0.05, 0.6], [0.045, -0.03, 0.575], [0.03, -0.2, 0.52]], [0.014, 0.01, 0.005], 0.015)], 0.0095, (_x, y, z) => mixc(C(0x3d372f), C(0x3c0705), Math.max((z - 0.57) * 9, y < 0.02 ? 1 : 0)));
