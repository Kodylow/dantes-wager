import { AdditiveBlending, BufferGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, MeshBasicNodeMaterial, Object3D, PlaneGeometry, SphereGeometry, TubeGeometry, Vector3, type Node } from 'three/webgpu';
import { abs, cameraPosition, dot, exp, length, normalize, positionGeometry, positionLocal, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { voices } from '../../../story/malebolge/voices.ts';
import { cloaked, dome, ease, engraved, flatNormal, hash, mesh, noise, num, stage, uv3, warp } from './sets-kit.ts';
void (0 as unknown as Node);
const scene = voices.find(s => s.id === 'malebolge-bertran')!;
const strip = (g: BufferGeometry) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal') o.deleteAttribute(k); return o; };
const join = (...g: BufferGeometry[]) => mergeGeometries(g.map(strip))!;

export function bertranSet() {
  const sun = uv3(-0.5, 0.7, -0.5), lamp = uv3(0, 0, 0), lampK = num(1.2), { root, g } = stage(scene, run);
  const rock = engraved({ sun, sunK: 0.3, base: 0.01, lamp, lampK, lampR: 3.4, warm: 0xffc98a, paper: 0x8f9aa8, fadeFrom: 5, fadeTo: 32 });
  const floor = warp(new PlaneGeometry(80, 80, 180, 180).rotateX(-Math.PI / 2), v => { const c = Math.abs(v.x + Math.sin(v.z * 0.12) * 2); v.y = noise(v.x * 0.8, 1, v.z * 0.8) * 0.12 + noise(v.x * 3, 2, v.z * 3) * 0.04 + Math.max(0, c - 8.5) ** 1.35 * 0.9 * (0.8 + noise(v.x * 0.3, 5, v.z * 0.3) * 0.5); });
  // The bridge's foot, and its broken arch overhead.
  const foot = warp(new CylinderGeometry(3.1, 4, 1.9, 44, 8), v => { if (v.y < 0.9) { const k = 1 + noise(v.x * 0.8, v.y, v.z * 0.8) * 0.16; v.x *= k; v.z *= k; } }); foot.translate(-0.3, 0.25, 8.6);
  const arch = new CatmullRomCurve3([new Vector3(-5, 0.2, 12.5), new Vector3(-6.4, 5.4, 6), new Vector3(-7, 7.8, -2), new Vector3(-7.5, 8.4, -8)]), span = warp(new TubeGeometry(arch, 60, 1.3, 9), v => { const n = noise(v.x * 0.8, v.y * 0.8, v.z * 0.8) * 0.35; v.x += n; v.y += n * 0.6; });
  mesh(join(floor, foot, span), rock, 0, 0, 0, g); g.add(dome(70, uv3(0, 1, 0), num(0.02), 0.1, 0.012));

  // The herd: each walks cleft from his neighbour.
  const herd = new InstancedMesh(cloaked(1.72, { hunch: 0.17, seed: 3, stride: 0.6 }), engraved({ sun, sunK: 0.42, base: 0.04, lamp, lampK, lampR: 2.2, warm: 0xffc98a, paper: 0xa7abb0, fadeFrom: 8, fadeTo: 34 }), 34); herd.frustumCulled = false; g.add(herd);

  // Bertran: a cloak with an empty collar, and an arm that carries the light.
  const cloth = engraved({ sun, sunK: 0.5, base: 0.05, lamp, lampK, lampR: 1.5, warm: 0xffc98a, paper: 0xb3b0a8 }), him = new Group(), arm = new Group(), head = new Group(); g.add(him); him.add(arm);
  mesh(cloaked(2.15, { hunch: 0.1, head: false, seed: 7, flare: 1.15, stride: 0.5 }), cloth, 0, 0, 0, him); const hang = new CatmullRomCurve3([new Vector3(-0.32, 1.66, 0), new Vector3(-0.42, 1.3, 0.05), new Vector3(-0.36, 0.98, -0.06)]); mesh(new TubeGeometry(hang, 14, 0.095, 10), cloth, 0, 0, 0, him);
  arm.position.set(0.32, 1.68, 0); const reach = new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0.06, -0.12, -0.4), new Vector3(0, 0.02, -0.82)]), sleeve = warp(new TubeGeometry(reach, 24, 0.1, 14), v => { if (v.z > -0.6) v.y -= Math.max(0, -v.y - 0.06) * 1.4; }); mesh(sleeve, cloth, 0, 0, 0, arm); mesh(new SphereGeometry(0.075, 12, 8), cloth, 0, 0.02, -0.86, arm);
  // The lantern: a cowl hung by its hair. The light is where a face would be, and we never see one.
  head.position.set(0, 0, -0.86); arm.add(head);
  const cowl = warp(new SphereGeometry(0.2, 36, 28, 0, Math.PI * 2, 0, Math.PI), v => { v.y *= 1.22; if (v.z < -0.06) { const k = (-0.06 - v.z) / 0.14; v.z = -0.06 - k * 0.05; v.x *= 1 + k * 0.1; } v.x += Math.sin(v.y * 30) * 0.004; if (v.y < -0.12) { v.x *= 0.8; v.z *= 0.8; } });
  // open the front of the cowl: drop the triangles that would cover the light
  { const p = cowl.attributes.position, src = cowl.index!.array, keep: number[] = []; for (let i = 0; i < src.length; i += 3) { const z = (p.getZ(src[i]) + p.getZ(src[i + 1]) + p.getZ(src[i + 2])) / 3; const x = p.getX(src[i]), y = p.getY(src[i]); if (z > -0.062 || Math.hypot(x / 0.13, y / 0.17) > 1) keep.push(src[i], src[i + 1], src[i + 2]); } cowl.setIndex(keep); }
  const dark = new MeshBasicNodeMaterial({ fog: false, side: DoubleSide }); { const v = normalize(cameraPosition.sub(positionWorld)), rim = abs(dot(flatNormal(), v)).oneMinus().pow(2); dark.colorNode = vec3(0.012, 0.011, 0.012).add(vec3(1, 0.72, 0.4).mul(rim).mul(0.45)); } mesh(cowl, dark, 0, -0.42, 0, head);
  mesh(join(...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.28, c = new CatmullRomCurve3([new Vector3(Math.cos(a) * 0.09, -0.25, Math.sin(a) * 0.09), new Vector3(Math.cos(a) * 0.045, -0.1, Math.sin(a) * 0.045), new Vector3(Math.cos(a + 1) * 0.015, 0.02, Math.sin(a + 1) * 0.015)]); return new TubeGeometry(c, 8, 0.011, 5); })), dark, 0, 0, 0, head);
  const blaze = new MeshBasicNodeMaterial({ fog: false }); blaze.colorNode = vec3(1, 0.8, 0.5).mul(1.7); mesh(new SphereGeometry(0.105, 16, 12).scale(1, 1.25, 0.4), blaze, 0, -0.42, -0.035, head);
  const beamMat = new MeshBasicNodeMaterial({ fog: false, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }); { const v = normalize(cameraPosition.sub(positionWorld)), f = abs(dot(flatNormal(), v)); beamMat.colorNode = vec3(1, 0.72, 0.4).mul(f.mul(f)).mul(smoothstep(-3.4, 3.4, positionLocal.y).pow(2.4)).mul(0.26); }
  const beam = mesh(new ConeGeometry(1.9, 6.8, 40, 1, true), beamMat, 0, -0.42, -3.5, head); beam.rotation.x = Math.PI / 2; beam.renderOrder = 4;

  // Lamplight caught in the mist behind the two living listeners, so they stand dark against it.
  const mistMat = new MeshBasicNodeMaterial({ fog: false, transparent: true, blending: AdditiveBlending, depthWrite: false }); { const r = length(positionGeometry.xy); mistMat.colorNode = vec3(1, 0.7, 0.38).mul(exp(r.mul(r).mul(-3.2)).sub(0.04).max(0)).mul(0.55); } const mist = mesh(new PlaneGeometry(2, 2), mistMat, -0.4, 2.2, 10.6, g); mist.scale.set(6.5, 3.6, 1); mist.rotation.y = Math.PI;
  const o = new Object3D(), at = new Vector3();
  function run(n: { i: number; u: number }, time: number) {
    const i = n.i, u = n.u, w = Math.sin(time * 2.1), step = time * 2.1;
    // he walks up the valley (+Z) to the bridge, stops, lifts the light, and goes on round
    const z = i === 0 ? -10 + 2.6 * u : i === 1 ? -7.4 + 2 * u : i === 2 ? -3.6 + 2 * u : i < 6 ? 0 : -1 - 5 * u, moving = i < 3 || i === 6, lift = i < 3 ? 0 : i === 3 ? ease(0.05, 0.7, u) : i < 6 ? 1 : 0;
    him.position.set(0, moving ? Math.abs(Math.sin(step)) * 0.045 : 0, z); him.rotation.set(0, i === 6 ? 0 : Math.PI, moving ? w * 0.035 : 0); arm.rotation.x = 0.05 + lift * 0.75 + (moving ? w * 0.05 : Math.sin(time * 0.9) * 0.015);
    head.rotation.set(-arm.rotation.x + (moving ? Math.sin(step + 0.6) * 0.09 : 0) - (1 - lift) * 0.22 + lift * 0.04, Math.sin(time * 0.6) * (lift ? 0.05 : 0.22), 0); mist.visible = i === 3;
    root.updateWorldMatrix(true, true); head.localToWorld(lamp.value.set(0, -0.42, -0.45)); lampK.value = 1.25 + Math.sin(time * 8) * 0.05;
    for (let k = 0; k < 34; k++) { const lane = (k % 2 ? 1 : -1) * (2.3 + hash(k) * 4.6), len = 44, p = ((hash(k + 0.5) * len + time * 0.55) % len) - 30, back = lane > 0 ? -1 : 1; at.set(lane + (back > 0 ? 0 : 0.6), Math.abs(Math.sin(step + k)) * 0.04, back * (p + 8) - 8); o.position.copy(at); const nearFoot = at.z > 3.5 && Math.abs(at.x) < 5; o.rotation.set(0, back > 0 ? Math.PI : 0, Math.sin(step + k * 1.7) * 0.05); o.scale.setScalar(nearFoot ? 0.0001 : 0.92 + hash(k + 2) * 0.16); o.updateMatrix(); herd.setMatrixAt(k, o.matrix); } herd.instanceMatrix.needsUpdate = true;
  }
  return root;
}
