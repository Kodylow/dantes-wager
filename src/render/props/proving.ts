import { Group, IcosahedronGeometry, InstancedMesh, Matrix4, Object3D, Quaternion, Vector3 } from 'three/webgpu';
import { ICE, MORE_STONES, PITCH, POOL, STONES } from '../../levels/proving/plan.ts';
import { pool, scorch } from '../elements/index.ts';
import { skin } from '../materials.ts';
import type { PropSet } from './types.ts';
/** A heap: big pieces below, small ones on top and strewn about. */
function heap(kind: 'rock' | 'ice', x: number, z: number, n: number, wide: number, tall: number, r: () => number): Object3D {
  const g = new IcosahedronGeometry(0.5, kind === 'ice' ? 0 : 1), P = g.attributes.position; if (kind === 'rock') for (let i = 0; i < P.count; i++) { const k = 0.86 + 0.26 * Math.abs(Math.sin(P.getX(i) * 37 + P.getY(i) * 61 + P.getZ(i) * 23)); P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k); } g.computeVertexNormals();
  const m = new InstancedMesh(g, skin(kind), n), q = new Quaternion(); for (let i = 0; i < n; i++) { const u = i / n, a = i * 2.4 + r(), d = wide * Math.sqrt(1 - u * 0.75) * (0.35 + r() * 0.65), s = (kind === 'ice' ? 0.95 : 0.7) * (1.15 - u * 0.75) * (0.7 + r() * 0.6); q.setFromAxisAngle(new Vector3(r() - 0.5, r(), r() - 0.5).normalize(), r() * 6.28); m.setMatrixAt(i, new Matrix4().compose(new Vector3(x + Math.cos(a) * d, tall * u * (1 - d / wide * 0.6) + s * 0.2, z + Math.sin(a) * d), q, new Vector3(s, s * (kind === 'ice' ? 1.7 : 0.8), s))); }
  m.castShadow = m.receiveShadow = true; return m;
}
export default {
  'proving-court': r => { const g = new Group(); g.add(pool(POOL), scorch(PITCH, 0x0b0908), heap('rock', STONES.x, STONES.z, 34, 1.5, 0.9, r), heap('rock', MORE_STONES.x, MORE_STONES.z, 30, 1.3, 0.8, r), heap('ice', ICE.x - 0.5, ICE.z, 26, 1.4, 1.5, r)); return g; },
} satisfies PropSet;
