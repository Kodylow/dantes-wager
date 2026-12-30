import { DoubleSide, Group, Mesh, MeshStandardNodeMaterial, type MeshStandardMaterial, type Object3D } from 'three/webgpu';
import { materialColor, positionLocal, positionWorld, sin, smoothstep, time, uv, vec3 } from 'three/tsl';
import { mx_noise_float } from '../noise.ts';
import { part, ready } from '../assets/index.ts';
import type { Pose } from '../../story/types.ts';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
let burnt: MeshStandardNodeMaterial | null = null;

/** Cavalcante, risen on his knees beside Farinata, one hand out for his son (10.52-60); when he believes him dead, "supine he fell again" (10.72). Made by tools/assets/cavalcante.py as one still figure; the heat lifts his cloak, and he falls back whenever he is lowered.
 *  Null where he has not loaded: then the figure drawn in code stands in. */
export function cavalcante(): { root: Object3D; pose(p: Pose, time: number): void } | null {
  if (!ready('cavalcante')) return null;
  const root = new Group(), hung = new Group(), body = part('cavalcante'); body.rotation.y = Math.PI; hung.add(body); root.add(hung);
  body.traverse(o => { const m = o as Mesh; if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (!burnt) {
    const src = m.material as MeshStandardMaterial, c = burnt = new MeshStandardNodeMaterial({ side: DoubleSide }); c.map = src.map; c.normalMap = src.normalMap; c.normalScale.copy(src.normalScale); c.roughnessMap = src.roughnessMap; c.metalness = 0; c.roughness = src.roughness;
    const far = (uv(1) as N).x, p = positionLocal as N, t = time as N, wave = sin(p.x.mul(9).add(p.y.mul(7)).sub(t.mul(3.4))).add(sin(p.z.mul(17).add(p.y.mul(13)).sub(t.mul(6.1))).mul(0.4)); c.positionNode = p.add(vec3(0.3, 0.35, 0.8).mul(wave.mul(far).mul(0.022)));
    // What the script painted pure orange is fire, and breathes.
    const k = materialColor as N, hot = smoothstep(0.12, 0.6, k.r.sub(k.b.mul(1.6)).sub(k.g.mul(0.8))), draught = (mx_noise_float((positionWorld as N).mul(4).add(vec3(0, t.mul(-0.9), 0))) as N).mul(0.8).add(0.75).clamp(0.1, 1.6); c.emissiveNode = vec3(1, 0.2, 0.025).mul(hot).mul(draught).mul(4);
    }
    m.material = burnt; });
  let y = NaN, last = 0, fell = 0;
  return { root, pose(p, t) {
    const dt = t - last, v = dt > 0 && dt < 0.2 ? (root.position.y - y) / dt : 0; if (!(dt > 0 && dt < 0.2)) fell = 0; else fell += ((v < -0.12 ? 1 : 0) - fell) * Math.min(1, dt * 1.6); y = root.position.y; last = t;
    const k = p === 'frozen' ? 0 : 1 - fell, seek = Math.sin(t * 0.55) * 0.6 + Math.sin(t * 1.31 + 1) * 0.4;
    hung.position.set(0, Math.sin(t * 1.7) * 0.006 * k, 0); hung.rotation.set(fell * 1.15 - 0.05 * k + Math.sin(t * 0.9) * 0.02 * k, seek * 0.16 * k, Math.sin(t * 0.7 + 2) * 0.025 * k);
  } };
}
