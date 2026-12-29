import { Group, Mesh, type MeshStandardMaterial, MeshStandardNodeMaterial, type Object3D, DoubleSide } from 'three/webgpu';
import { positionLocal, sin, time, uv, vec3 } from 'three/tsl';
import { part, ready } from '../assets/index.ts';
import type { Pose } from '../../story/types.ts';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
let cloth: MeshStandardNodeMaterial | null = null;

/** Paolo and Francesca are one body: "who go together, and seem upon the wind to be so light" (5.74-75). Made by tools/assets/lovers.py as one still group; the gale moves the skirt, the veil and the mantle by how far each point hangs from where it is held.
 *  They face +Z, not -Z like the rest of the cast: their scenes turn them so that she looks at whoever listens.
 *  Null where they have not loaded: then two figures drawn in code stand in. */
export function lovers(): { root: Object3D; pose(p: Pose, time: number): void } | null {
  if (!ready('lovers')) return null;
  const root = new Group(), hung = new Group(), body = part('lovers'); hung.add(body); root.add(hung);
  body.traverse(o => { const m = o as Mesh; if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (!cloth) {
    const src = m.material as MeshStandardMaterial, c = cloth = new MeshStandardNodeMaterial({ side: DoubleSide }); c.map = src.map; c.normalMap = src.normalMap; c.normalScale.copy(src.normalScale); c.roughnessMap = src.roughnessMap; c.metalness = 0; c.roughness = src.roughness;
    const s = uv(1) as N, far = s.x, which = s.y.mul(40), p = positionLocal as N, t = time as N, run = p.x.mul(-2.6).add(p.z.mul(2.1)).sub(p.y.mul(1.4)).add(which);
    // Waves run down the cloth from where it is held, the way the wind goes, and grow as they go.
    const wave = sin(run.mul(1.7).sub(t.mul(5.2))).add(sin(run.mul(3.9).sub(t.mul(9.1)).add(p.y.mul(2))).mul(0.4)), slow = sin(t.mul(1.3).add(which)).mul(0.5) as N; c.positionNode = p.add(vec3(0.35, 0.75, 0.55).mul(wave.mul(far).mul(0.045))).add(vec3(-0.6, 0.5, 0.4).mul(slow.mul(far).mul(0.07)));
    }
    m.material = cloth; });
  return { root, pose(p, t) { const k = p === 'frozen' ? 0 : 1; hung.position.set(Math.sin(t * 0.7) * 0.05 * k, -0.14 + Math.sin(t * 1.05) * 0.06 * k, 0); hung.rotation.set(0.10 + Math.sin(t * 0.83) * 0.03 * k, Math.sin(t * 0.41) * 0.05 * k, 0.07 + Math.sin(t * 0.6 + 1) * 0.03 * k); } };
}
