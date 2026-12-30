import { InstancedMesh, LOD, Matrix4, Vector3, type Camera, type PerspectiveCamera } from 'three/webgpu';
import { dress, has, joined, stood, type Dress } from '../pieces.ts';
import type { Lying } from './dead.ts';

/** The five who were sculpted, how long, tall and wide each lies, and how far he has gone under. All on their faces, as the canto has them. */
const BODIES = [['dead-a', 0.92, 0.48, 1.6, 0.1], ['dead-b', 1.13, 0.54, 1.55, 0.12], ['dead-c', 1.35, 0.62, 1.32, 0.16], ['dead-d', 1.88, 0.47, 1.9, 0.12], ['dead-e', 1.06, 0.36, 1.79, 0.07]] as const;
const WET: Dress = { grey: 0.45, tint: [1.9, 1.95, 1.8], rough: 0.68 };
export const sculpted = () => has(...BODIES.map(b => b[0]));
const E = new Vector3(), D = new Vector3();
/** Hundreds of them for ten draws: whole close to the eye, plain further off, and nobody behind it or past where the rain has hidden him. */
export class Strewn extends LOD {
  private kinds: { near: InstancedMesh; far: InstancedMesh; at: Matrix4[]; p: Vector3[]; was: string }[]; private reach = 15; private end = 100;
  constructor(list: Lying[]) {
    super(); this.kinds = BODIES.map(([name, w, h, l, deep], k) => {
      const mine = list.filter((_, i) => i % BODIES.length === k), at = mine.map(b => stood(name, [b.x, b.y - deep * (0.6 + (b.yaw % 0.8)), b.z], [w * b.s, h * b.s, l * b.s], b.yaw)), m = dress(name, WET), one = new Matrix4();
      const make = (full: number) => { const o = new InstancedMesh(joined(name, [one], full), m, Math.max(1, at.length)); o.frustumCulled = false; o.receiveShadow = true; o.count = 0; this.add(o); return o; };
      return { near: make(1), far: make(0), at, p: mine.map(b => new Vector3(b.x, b.y, b.z)), was: '-' };
    });
  }
  override update(c: Camera) {
    const v = c as PerspectiveCamera; if (!v.isPerspectiveCamera || v.fov === 90) return; E.setFromMatrixPosition(c.matrixWorld); D.set(0, 0, -1).transformDirection(c.matrixWorld);
    // Wider than the picture's own corner, so that nobody comes in late when the view swings.
    const edge = Math.cos(Math.min(1.5, Math.atan(Math.tan(v.fov * Math.PI / 360) * Math.hypot(1, v.aspect)) + 0.12));
    for (const k of this.kinds) {
      const near: number[] = [], far: number[] = []; k.p.forEach((p, i) => { const x = p.x - E.x, y = p.y - E.y, z = p.z - E.z, d = Math.hypot(x, y, z); if (d > this.end || d > 5 && x * D.x + y * D.y + z * D.z < d * edge - 1.2) return; (d < this.reach ? near : far).push(i); });
      const key = `${near}/${far}`; if (key === k.was) continue; k.was = key;
      for (const [o, l] of [[k.near, near], [k.far, far]] as const) { l.forEach((i, j) => o.setMatrixAt(j, k.at[i]!)); o.count = l.length; o.visible = l.length > 0; o.instanceMatrix.needsUpdate = true; }
    }
  }
}
