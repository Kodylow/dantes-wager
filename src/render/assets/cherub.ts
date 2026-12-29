import { Float32BufferAttribute, MeshStandardNodeMaterial, Vector3, type Mesh, type Object3D, type MeshStandardMaterial, type SkinnedMesh } from 'three/webgpu';
import { attribute, color, float, mix, normalView, output, positionViewDirection, smoothstep, time, uniform, vec3, vec4 } from 'three/tsl';
import { FIGURE } from '../body/sever.ts';
import { part, ready } from './index.ts';
import { Wings } from './wings.ts';
import { mx_noise_float } from '../noise.ts';

let burnt: { m: MeshStandardNodeMaterial; heat: { value: number } } | null = null;
/** Skin gone to charcoal: the ridges ash, the creases black, fire in the cracks, and the eyes alight. */
function charcoal() {
  if (burnt) return burnt; const m = new MeshStandardNodeMaterial(), k = attribute<'vec3'>('color', 'vec3'), p = attribute<'vec3'>('grain', 'vec3'), heat = uniform(0.35), rim = float(1).sub(normalView.dot(positionViewDirection).abs());
  const big = mx_noise_float(p.mul(38)), net = mx_noise_float(p.mul(vec3(52, 44, 52)).add(big.mul(0.7))).abs(), crack = smoothstep(0.045, 0.0, net).mul(smoothstep(-0.1, 0.35, mx_noise_float(p.mul(11)))), eye = smoothstep(0.4, 0.9, k.y);
  m.colorNode = mix(mix(color(0x040304), color(0x1c1816), k.x.mul(k.x)), color(0x3a2a12), k.z.mul(k.x)).mul(crack.oneMinus()); m.roughnessNode = mix(float(0.78), float(0.38), k.z); m.metalness = 0;
  const live = mx_noise_float(vec3(p.x.mul(9), p.y.mul(9), time.mul(0.6))).mul(0.5).add(0.6); m.emissiveNode = color(0xff4a0c).mul(crack.mul(live).mul(heat).mul(9)).add(color(0xffb45a).mul(eye).mul(heat.mul(16).add(5))).add(color(0x0c1226).mul(rim.pow(3)).mul(0.5));
  m.outputNode = vec4(output.rgb.mul(0.5), FIGURE); return burnt = { m, heat };
}
/** Where each point is in metres: the file packs positions into its own units. */
function grain(m: SkinnedMesh) {
  if (m.geometry.getAttribute('grain')) return; const p = m.geometry.getAttribute('position'), out = new Float32Array(p.count * 3), v = new Vector3(); m.updateWorldMatrix(true, true); m.skeleton.update();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld).toArray(out, i * 3); } m.geometry.setAttribute('grain', new Float32BufferAttribute(out, 3));
}
/** What makes the Black Cherub of a hooded body: the faces of a lion, an ox and an eagle about his own, and four wings (Ezekiel 1:6-11). Two are stretched up and two hang to cover him.
 *  Needs 'wings' and 'cherub-faces' loaded. `wings[0]` is the upper pair. Call `update` after the pose is set. */
export function cherub(rig: { bone(name: string): Object3D }) {
  if (!ready('wings') || !ready('cherub-faces')) return null; const g = part('cherub-faces'), c = charcoal(), hi = new Wings(rig.bone('Chest'), 'black', 2.3), lo = new Wings(rig.bone('Chest'), 'black', 1.75, [0, -0.06, 0.12]); lo.low = 42; let quill!: MeshStandardMaterial; hi.root.traverse(o => { if ((o as SkinnedMesh).isSkinnedMesh) quill = (o as Mesh).material as MeshStandardMaterial; });
  g.traverse(o => { const m = o as Mesh; if (!m.isMesh) return; grain(m as SkinnedMesh); m.material = m.name.startsWith('ruff') ? quill : c.m; m.castShadow = true; m.frustumCulled = false; }); rig.bone('Head').add(g);
  return { faces: g, wings: [hi, lo], /** 0 cold to 1 and over, when he is about to strike. */ heat(k: number) { c.heat.value = 0.15 + k; hi.glow(0.1 + k * 0.6); }, update(dt: number) { hi.update(dt); lo.update(dt); }, dispose() { g.removeFromParent(); hi.dispose(); lo.dispose(); } };
}
