import { BoxGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, Object3D, Quaternion, Shape, ShapeGeometry, Vector3 } from 'three/webgpu';
import { ICE, KERB, MORE_STONES, PITCH, POOL, STONES } from '../../levels/proving/plan.ts';
import { pool } from '../elements/index.ts';
import { skin } from '../materials.ts';
import type { PropSet } from './types.ts';
/** A heap: big pieces below, small ones on top and strewn about. */
function heap(kind: 'rock' | 'ice', x: number, z: number, n: number, wide: number, tall: number, r: () => number): Object3D {
  const g = new IcosahedronGeometry(0.5, kind === 'ice' ? 0 : 1), P = g.attributes.position; if (kind === 'rock') for (let i = 0; i < P.count; i++) { const k = 0.86 + 0.26 * Math.abs(Math.sin(P.getX(i) * 37 + P.getY(i) * 61 + P.getZ(i) * 23)); P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k); } g.computeVertexNormals();
  const m = new InstancedMesh(g, skin(kind), n), q = new Quaternion(); for (let i = 0; i < n; i++) { const u = i / n, a = i * 2.4 + r(), d = wide * Math.sqrt(1 - u * 0.75) * (0.35 + r() * 0.65), s = (kind === 'ice' ? 0.95 : 0.7) * (1.15 - u * 0.75) * (0.7 + r() * 0.6); q.setFromAxisAngle(new Vector3(r() - 0.5, r(), r() - 0.5).normalize(), r() * 6.28); m.setMatrixAt(i, new Matrix4().compose(new Vector3(x + Math.cos(a) * d, tall * u * (1 - d / wide * 0.6) + s * 0.2, z + Math.sin(a) * d), q, new Vector3(s, s * (kind === 'ice' ? 1.7 : 0.8), s))); }
  m.castShadow = m.receiveShadow = true; return m;
}
/** Pitch that has run out over the floor and stopped where it cooled. */
function pitch(): Object3D {
  const s = new Shape(), n = 46; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, k = 1 + 0.1 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5 + 2.4) + 0.04 * Math.sin(a * 11), c = Math.cos(a), q = Math.sin(a), x = Math.sign(c) * Math.abs(c) ** 0.75 * PITCH.w / 2 * k * 0.95, y = Math.sign(q) * Math.abs(q) ** 0.75 * PITCH.d / 2 * k * 0.95; if (i) s.lineTo(x, y); else s.moveTo(x, y); }
  const g = new ShapeGeometry(s); g.rotateX(-Math.PI / 2); const m = new MeshStandardNodeMaterial({ color: 0x060505, roughness: 0.16, metalness: 0 }), q = new Mesh(g, m); q.position.set(PITCH.x, 0.025, PITCH.z); q.receiveShadow = true; return q;
}
/** Worn blocks round the water. */
function kerb(r: () => number): Object3D {
  const at: [number, number, number][] = [], hw = POOL.w / 2 + 0.2, hd = POOL.d / 2 + 0.2, n = 5; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1; at.push([u * (hw + 0.2), s * hd, 0], [s * hw, u * (hd - 0.2), Math.PI / 2]); }
  const m = new InstancedMesh(new BoxGeometry(1, KERB, 0.46, 3, 1, 2), skin('masonry'), at.length), q = new Quaternion(), up = new Vector3(0, 1, 0); at.forEach(([x, z, a], i) => { q.setFromAxisAngle(up, a + (r() - 0.5) * 0.07); m.setMatrixAt(i, new Matrix4().compose(new Vector3(POOL.x + x, KERB / 2 - r() * 0.05, POOL.z + z), q, new Vector3((POOL.w + 0.8) / n * (0.93 + r() * 0.05), 1, 0.92 + r() * 0.16))); });
  m.castShadow = m.receiveShadow = true; return m;
}
export default {
  'proving-court': r => { const g = new Group(); g.add(pool(POOL), kerb(r), pitch(), heap('rock', STONES.x, STONES.z, 34, 1.5, 0.9, r), heap('rock', MORE_STONES.x, MORE_STONES.z, 30, 1.3, 0.8, r), heap('ice', ICE.x - 0.5, ICE.z, 26, 1.4, 1.5, r)); return g; },
} satisfies PropSet;
