import { type Material, Mesh, MeshStandardNodeMaterial, type Object3D, PointLight, SkinnedMesh, Vector3 } from 'three/webgpu';
import { materialColor, positionWorld, smoothstep, time, vec3 } from 'three/tsl';
import { mx_noise_float } from '../../noise.ts';
import { ready } from '../../assets/index.ts';
import { Actor } from '../../body/actor.ts';
import { CAST } from '../../body/cast.ts';
import type { Key } from '../../body/anim.ts';
import { Soup, V } from './build.ts';
import { bodyMat } from './mats.ts';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** Phlegyas, who burnt Apollo's temple in his rage, and burns. He stands at the stern of `ship` at `at` and drives it with a pole that both his hands stay on (tools/assets/phlegyas.py). Null where his body has not loaded. */
export function phlegyas(ship: Object3D, at: Vector3): { root: Object3D; tick: (t: number, dt: number, rowing: number, wrath: number) => void } | null {
  if (!ready('phlegyas')) return null;
  const key: Key = { y: 0.86, pr: [-0.1, 0, 0], ch: [-0.15, 0, 0], hd: [0.1, 0, 0], FL: [-0.17, 0.09, -0.2], FR: [0.19, 0.09, 0.24], fy: [0.1, -0.35], L: [-0.2, 1.1, -0.4], R: [0.02, 1.5, -0.4], curl: [1, 1], sw: [0.35, 0.5] }, him = new Actor({ ...CAST.phlegyas(), poses: { sit: key } }), root = him.root; root.name = 'phlegyas';
  // What the script painted pure orange is fire, and breathes.
  root.traverse(o => { if (!(o instanceof SkinnedMesh)) return; const m = o.material as MeshStandardNodeMaterial; if (m.userData.embers) return; m.userData.embers = true; const c = materialColor as N, hot = smoothstep(0.12, 0.6, c.r.sub(c.b.mul(1.6))), draught = (mx_noise_float((positionWorld as N).mul(2.2).add(vec3(0, time.mul(-0.9), 0))) as N).mul(0.8).add(0.75).clamp(0.1, 1.6); const fire = vec3(1, 0.2, 0.025).mul(hot).mul(draught).mul(5); m.emissiveNode = m.emissiveNode ? (m.emissiveNode as N).add(fire) : fire; });
  const wood = new Soup(); wood.bar(V(0, -3.6, 0), V(0, 2.5, 0), 0.05, 0.032, 0x5b4a3b, 1, 8); wood.bar(V(0, -3.9, 0), V(0, -3.4, 0), 0.02, 0.07, 0x55504f, 1, 6); const pole = new Mesh(wood.geometry(true), bodyMat as Material); pole.castShadow = true; ship.add(pole);
  const glow = new PointLight(0xff5a1e, 0, 7, 1.6); glow.position.set(0, 1.5, -0.55); root.add(glow);
  const hands = ['LeftMiddle1', 'RightMiddle1'].map(n => root.getObjectByName(n)!), l = V(0, 0, 0), r = V(0, 0, 0), up = V(0, 1, 0); let beat = 0, pull = 0;
  return { root, tick: (t, dt, rowing, wrath) => {
    // He leans on the pole, walks his weight down it, and swings it forward again.
    beat += dt * (1.1 + rowing * 2.3); pull += (rowing - pull) * Math.min(1, dt * 3); const s = Math.sin(beat), c = Math.cos(beat), k = 0.12 + 0.88 * pull, sway = Math.sin(t * 0.9) * 0.02;
    key.y = 0.86 - k * 0.07 * (0.5 - s * 0.5); key.pr = [-0.1 - k * 0.14 * (0.5 - s * 0.5), k * 0.12 * c, sway]; key.ch = [-0.15 - k * 0.3 * (0.5 - s * 0.5), k * 0.16 * c, sway]; key.hd = [0.12 + k * 0.3 * (0.5 - s * 0.5), -wrath * 0.5, 0];
    key.L = [-0.2, 1.06 + k * s * 0.15, -0.38 - k * c * 0.12]; key.R = [0.03, 1.5 + k * s * 0.17, -0.4 + k * c * 0.05];
    ship.updateMatrixWorld(true); root.position.copy(ship.localToWorld(l.copy(at))); root.rotation.y = ship.rotation.y; him.pose('sit', t); root.updateMatrixWorld(true);
    ship.worldToLocal(hands[0].getWorldPosition(l)); ship.worldToLocal(hands[1].getWorldPosition(r)); pole.position.copy(l); pole.quaternion.setFromUnitVectors(up, r.sub(l).normalize());
    glow.intensity = (3 + 4.5 * wrath) * (0.85 + 0.15 * Math.sin(t * 8.1) * Math.sin(t * 3.7));
  } };
}
