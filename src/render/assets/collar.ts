import { DoubleSide, LatheGeometry, Mesh, MeshStandardNodeMaterial, Vector2, type Object3D } from 'three/webgpu';
import { float, mix, positionLocal, smoothstep, vec3 } from 'three/tsl';
import { mx_noise_float } from '../noise.ts';

/** A standing collar of wool, wound twice about his neck under the short hood: it covers the place where his skin stops and the armour begins. [half width, height] in metres on him as he was made. */
const CUT: readonly [number, number][] = [[0.108, 1.385], [0.113, 1.415], [0.109, 1.437], [0.099, 1.449], [0.103, 1.462], [0.1, 1.48], [0.09, 1.495], [0.083, 1.503], [0.077, 1.502], [0.073, 1.488], [0.074, 1.45]];
export function collar(root: Object3D, dye: readonly [number, number, number]): Mesh {
  const g = new LatheGeometry(CUT.map(([r, y]) => new Vector2(r, y)), 56), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), up = (y - 1.385) / 0.12, high = up > 0.4 ? 0.013 : 0, front = 0.5 - 0.5 * Math.cos(a), fold = Math.sin(a * 5 + y * 60) * 0.0022 + Math.sin(a * 11 - y * 90 + 1) * 0.0014; /* Lower before the throat than behind the neck, and leaning forward as a neck does. */ p.setXYZ(i, x * (1.05 + 0.13 * Math.max(0, 1 - Math.abs(y - 1.452) / 0.035) + fold / 0.09), y + high + Math.sin(a * 3 + 0.7) * 0.003 - front * 0.014 * up, z * 0.96 * (1 + fold / 0.09) + 0.046 - up * 0.016); }
  g.computeVertexNormals(); const m = new MeshStandardNodeMaterial(), q = positionLocal, thread = mx_noise_float(vec3(q.x.mul(900), q.y.mul(1400), q.z.mul(900))).mul(0.5).add(0.5), worn = mx_noise_float(q.mul(38)).mul(0.5).add(0.5);
  m.colorNode = vec3(...dye).mul(mix(float(0.55), float(1.25), thread)).mul(mix(float(0.6), float(1.1), worn)).mul(mix(float(0.55), float(1), smoothstep(1.39, 1.45, q.y))); m.roughness = 0.94; m.metalness = 0; m.side = DoubleSide; const o = new Mesh(g, m); o.name = 'collar'; o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
  root.updateMatrixWorld(true); root.add(o); o.updateMatrixWorld(true); root.getObjectByName('Neck1')!.attach(o); return o;
}
