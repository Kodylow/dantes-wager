import { InstancedMesh, Matrix4, type Mesh, type MeshStandardMaterial, type Object3D, type SkinnedMesh } from 'three/webgpu';
import type { V3 } from '../../sim/types.ts';

/** The rules' floor and the drawn one are not quite the same height, and a man who lies down shows it: he hovers. This finds the drawn ground under everyone in a level's scenes, once, while it loads. */
const UNDER = 0.4, OVER = 0.2, key = (p: V3) => `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`;
export class Ground {
  private at = new Map<string, number>();
  /** How far to move a body put down at `p` so that it touches what is drawn. Nothing near: nothing. */
  under(p: V3) { return this.at.get(key(p)) ?? 0; }
  constructor(root: Object3D, places: V3[]) {
    const P = [...new Map(places.map(p => [key(p), p])).values()]; if (!P.length) return; const best = P.map(() => -Infinity), m = new Matrix4(), one = new Matrix4(); root.updateMatrixWorld(true);
    root.traverse(o => {
      const q = o as Mesh; if (!q.isMesh || (q as unknown as SkinnedMesh).isSkinnedMesh || !solid(q)) return; const g = q.geometry, pos = g.getAttribute('position'); if (!pos || pos.itemSize < 3) return; const many = (q as InstancedMesh).isInstancedMesh ? q as InstancedMesh : null; g.computeBoundingBox(); const b = g.boundingBox!, ix = g.index, n = ix ? ix.count : pos.count;
      for (let k = 0, all = many ? many.count : 1; k < all; k++) {
        if (many) { many.getMatrixAt(k, one); m.multiplyMatrices(q.matrixWorld, one); } else m.copy(q.matrixWorld); const box = b.clone().applyMatrix4(m), near: number[] = []; for (let i = 0; i < P.length; i++) { const p = P[i]; if (p.x >= box.min.x && p.x <= box.max.x && p.z >= box.min.z && p.z <= box.max.z && box.max.y > p.y - UNDER && box.min.y < p.y + OVER) near.push(i); } if (!near.length) continue;
        const e = m.elements, X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0];
        for (let t = 0; t + 2 < n; t += 3) {
          for (let c = 0; c < 3; c++) { const v = ix ? ix.getX(t + c) : t + c, x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v); X[c] = e[0] * x + e[4] * y + e[8] * z + e[12]; Y[c] = e[1] * x + e[5] * y + e[9] * z + e[13]; Z[c] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
          const d = (Z[1] - Z[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Z[0] - Z[2]); if (Math.abs(d) < 1e-9) continue;
          for (const i of near) {
            const p = P[i], u = ((Z[1] - Z[2]) * (p.x - X[2]) + (X[2] - X[1]) * (p.z - Z[2])) / d; if (u < 0 || u > 1) continue; const w = ((Z[2] - Z[0]) * (p.x - X[2]) + (X[0] - X[2]) * (p.z - Z[2])) / d; if (w < 0 || u + w > 1) continue;
            const y = u * Y[0] + w * Y[1] + (1 - u - w) * Y[2]; if (y < p.y - UNDER || y > p.y + OVER || y <= best[i]) continue;
            // Only what lies flat enough to stand on.
            const ax = X[1] - X[0], ay = Y[1] - Y[0], az = Z[1] - Z[0], bx = X[2] - X[0], by = Y[2] - Y[0], bz = Z[2] - Z[0], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; if (Math.abs(ny) > 0.6 * Math.hypot(nx, ny, nz)) best[i] = y;
          }
        }
      }
    });
    P.forEach((p, i) => { if (best[i] > -Infinity) this.at.set(key(p), best[i] - p.y); });
  }
}
/** Leaves, water, mist and light are not ground. */
const solid = (m: Mesh) => [m.material].flat().every(q => { const s = q as MeshStandardMaterial & { alphaTestNode?: unknown }; return !s.transparent && !s.alphaTest && !s.alphaTestNode && !s.alphaHash; });
