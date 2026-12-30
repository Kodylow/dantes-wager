import { InstancedMesh, Matrix4, MeshStandardNodeMaterial, Quaternion, Vector3, type Object3D } from 'three/webgpu';
import { GAFFS } from '../../../levels/malebolge/layout.ts';
import type { Tick } from '../types.ts';
import { overlay } from '../../skins/scans.ts';
import { join, limb, once, tint, type V } from './west-kit.ts';
import { hash } from './stone-geo.ts';
/** With their hooks the Malebranche bar the bridge: long grapples thrust up from under its edge and leaned across each other. They stand while the Claws are about and drop back over the side. Origin: the middle of the bridge's edge. */
export function gaffs(): Object3D {
  const N = 13, len = 6.4, hook: V[] = Array.from({ length: 8 }, (_, i) => { const a = -0.3 + i / 7 * 3.9; return [0.24 - Math.cos(a) * 0.24, len + Math.sin(a) * 0.3, 0]; });
  const pole = join([...limb([0, -1.6, 0], [0, len - 0.5, 0], 0.045, 0.038, 7).map(g => tint(g, 0x2c2119)), ...limb([0, len - 0.75, 0], [0, len, 0], 0.06, 0.05, 7).map(g => tint(g, 0x4a4642)),
    ...hook.slice(1).flatMap((q, i) => limb(hook[i]!, q, 0.05 - i * 0.006, 0.044 - i * 0.006, 6).map(g => tint(g, 0x4a4642)))]);
  const m = new InstancedMesh(pole, once('gaff-iron', () => overlay(new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.5 }), 'iron', { size: 0.9, travels: true })), N), M = new Matrix4(), Q = new Quaternion(), P = new Vector3(), S = new Vector3(1, 1, 1), Z = new Vector3(0, 0, 1), Y = new Vector3(0, 1, 0), T = new Quaternion();
  m.castShadow = true; m.frustumCulled = false; let up = 0, was = 0;
  const tick: Tick = (_t, _dt, sim) => {
    const dt = Math.min(0.1, Math.max(0, sim.time - was)), on = sim.isOn(GAFFS); was = sim.time; up = Math.min(1, Math.max(0, up + (on ? dt / 0.35 : -dt / 0.8))); m.visible = up > 0; if (!m.visible) return;
    for (let i = 0; i < N; i++) {
      const a = hash(i, 3, 1), b = hash(i, 5, 2), k = Math.min(1, Math.max(0, up * 1.5 - a * 0.5)), rise = 1 - (1 - k) ** 3, lean = (i % 2 ? 1 : -1) * (0.16 + a * 0.22);
      Q.setFromAxisAngle(Z, lean).multiply(T.setFromAxisAngle(Y, b * 6.28)); m.setMatrixAt(i, M.compose(P.set((i + 0.5) / N * 8 - 4 + Math.sin(lean) * 2.4, (rise - 1) * 9.5 - 0.6 - b * 0.7, (a - 0.5) * 0.35), Q, S));
    } m.instanceMatrix.needsUpdate = true;
  };
  m.userData.tick = tick; return m;
}
