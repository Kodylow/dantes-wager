import { InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three/webgpu';
import { limb, melt, skinOf, type P3 } from './mesh.ts';
import { flesh } from './matter.ts';
type J = Record<'hip' | 'chest' | 'head' | 'eL' | 'hL' | 'eR' | 'hR' | 'kL' | 'fL' | 'kR' | 'fR', P3>;
/** Bodies face down or turned away: no faces, only backs, arms and hair. Head towards -z. */
const body = (j: J) => (p: P3) => {
  const side = (a: P3, k: number): P3 => [a[0] + k, a[1], a[2]]; let d = limb(p, j.hip, j.chest, 0.115, 0.15);
  const on = (q: number, k = 0.06) => { d = melt(d, q, k); }; const sL = side(j.chest, -0.17), sR = side(j.chest, 0.17), hL = side(j.hip, -0.09), hR = side(j.hip, 0.09);
  on(limb(p, sL, sR, 0.075, 0.075)); on(limb(p, hL, hR, 0.11, 0.11)); on(limb(p, j.chest, j.head, 0.07, 0.06), 0.05); on(limb(p, j.head, [j.head[0], j.head[1] - 0.02, j.head[2] - 0.08], 0.105, 0.088), 0.02);
  on(limb(p, sL, j.eL, 0.065, 0.045), 0.06); on(limb(p, j.eL, j.hL, 0.045, 0.035), 0.03); on(limb(p, sR, j.eR, 0.065, 0.045), 0.06); on(limb(p, j.eR, j.hR, 0.045, 0.035), 0.03);
  on(limb(p, hL, j.kL, 0.095, 0.06), 0.06); on(limb(p, j.kL, j.fL, 0.06, 0.04), 0.03); on(limb(p, hR, j.kR, 0.095, 0.06), 0.06); on(limb(p, j.kR, j.fR, 0.06, 0.04), 0.03);
  const z = (p[2] - j.chest[2]) * 26; return d + 0.006 * Math.sin(z) * Math.exp(-6 * Math.abs(p[2] - j.chest[2] - 0.12)); // ribs
};
const POSES: J[] = [
  { hip: [0, 0.1, 0.3], chest: [0, 0.13, -0.2], head: [0.05, 0.12, -0.5], eL: [-0.42, 0.06, -0.38], hL: [-0.3, 0.06, -0.66], eR: [0.44, 0.06, -0.3], hR: [0.3, 0.08, -0.6], kL: [-0.16, 0.07, 0.75], fL: [-0.2, 0.05, 1.18], kR: [0.3, 0.1, 0.62], fR: [0.22, 0.05, 1.05] },
  { hip: [0.1, 0.17, 0.25], chest: [0, 0.2, -0.15], head: [-0.12, 0.13, -0.4], eL: [-0.36, 0.09, -0.1], hL: [-0.2, 0.14, -0.42], eR: [0.1, 0.2, -0.42], hR: [-0.14, 0.27, -0.46], kL: [-0.3, 0.1, 0.12], fL: [-0.1, 0.07, 0.45], kR: [-0.25, 0.22, 0.2], fR: [0.0, 0.16, 0.6] },
  { hip: [0, 0.27, 0.22], chest: [0, 0.16, -0.22], head: [0, 0.06, -0.5], eL: [-0.38, 0.07, -0.3], hL: [-0.13, 0.09, -0.6], eR: [0.38, 0.07, -0.3], hR: [0.12, 0.1, -0.62], kL: [-0.17, 0.07, 0.06], fL: [-0.14, 0.06, 0.5], kR: [0.17, 0.07, 0.1], fR: [0.16, 0.06, 0.54] },
  { hip: [0, 0.03, 0.3], chest: [0.02, 0.1, -0.2], head: [0.08, 0.17, -0.48], eL: [-0.36, 0.08, -0.46], hL: [-0.28, 0.42, -0.62], eR: [0.42, 0.03, -0.2], hR: [0.5, 0.05, -0.5], kL: [-0.13, -0.02, 0.7], fL: [-0.12, -0.06, 1.1], kR: [0.14, -0.02, 0.7], fR: [0.12, -0.06, 1.1] },
];
let forms: BufferGeometry[] | null = null;
export interface Lying { x: number; y: number; z: number; yaw: number; s: number; roll: number; pose: number }
/** The prone dead, as instances of four bodies. */
export function dead(list: Lying[]): InstancedMesh[] {
  forms ??= POSES.map(j => skinOf(body(j), [-0.62, -0.18, -0.82], [0.66, 0.55, 1.32], 0.07));
  const m = new Matrix4(), q = new Quaternion(), r = new Quaternion(), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
  return forms.map((g, k) => { const own = list.filter(b => b.pose === k), mesh = new InstancedMesh(g, flesh(), Math.max(1, own.length)); own.forEach((b, i) => mesh.setMatrixAt(i, m.compose(new Vector3(b.x, b.y, b.z), q.setFromAxisAngle(Y, b.yaw).multiply(r.setFromAxisAngle(Z, b.roll)), new Vector3(b.s, b.s, b.s)))); mesh.count = own.length; mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); return mesh; }).filter(x => x.count > 0);
}
