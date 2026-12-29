import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, Object3D, Quaternion, Shape, ShapeGeometry, Vector3 } from 'three/webgpu';
import { KERB, PITCH, POOL } from '../../levels/proving/plan.ts';
import { pool } from '../elements/index.ts';
import { skin } from '../materials.ts';
import type { PropSet } from './types.ts';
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
  'proving-court': r => { const g = new Group(); g.add(pool(POOL), kerb(r), pitch()); return g; },
} satisfies PropSet;
