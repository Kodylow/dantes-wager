/** Those who betrayed the ones that did them good, shut in the lake for ever: "some prone are lying, others stand erect, this with the head, and that one with the soles; another, bow-like, face to feet inverts" (34.13-15). Hooded, for the poem gives none of them a name. Sculpted once (tools/places/judecca_ice.py) and set many times. */
import { Group, InstancedMesh, Matrix4, MeshStandardNodeMaterial, Quaternion, Vector3, type BufferGeometry } from 'three/webgpu';
import { fog, pic, ramp, relief, sides, tri, tsl, type N } from '../../guardians/emperor/body-kit.ts';
import { calm } from './carved.ts';
import { shape } from './ice.ts';

const { cameraPosition, dot, float, mix, normalize, normalWorld, positionGeometry, positionWorld, normalGeometry, varying, vec3, vec4 } = tsl;
/** Wool and skin that the cold has leached grey, rimed wherever they face up. `lit`: how much of the light in the ice reaches them. */
function shade(lit: number): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), C = varying(tsl.attribute('color', 'vec4')) as N, P = varying(positionGeometry) as N, w = sides(normalize(varying(normalGeometry)), 6), n0 = normalize(normalWorld) as N, S = pic('snow-n'), eye = normalize(cameraPosition.sub(positionWorld)) as N;
  const grey = dot(C.rgb, vec3(0.3, 0.55, 0.15)), weave = fog(P.xy.mul(3.7).add(P.zz)).r.mul(0.5).add(0.75), body = mix(vec3(grey, grey, grey), C.rgb, 0.6).pow(1.25).mul(vec3(0.62, 0.74, 0.82)).mul(weave), rime = ramp(0.55, 1.15, n0.y.mul(0.7).add(tri(pic('ice'), P.mul(2.1), w).g.mul(0.5)).add(fog(P.xy.mul(1.9)).g.mul(0.35))).mul(0.7);
  m.colorNode = vec4(mix(body, vec3(0.55, 0.63, 0.7), rime), 1); m.roughnessNode = mix(float(0.75), float(0.9), rime); m.metalnessNode = float(0); m.aoNode = C.a.mul(0.75).add(0.25); m.emissiveNode = mix(body, vec3(0.5, 0.6, 0.66), rime).mul(vec3(0.6, 0.95, 1.1)).mul(C.a.mul(0.8).add(0.2)).mul(dot(eye, n0).abs().oneMinus().pow(2).mul(0.6).add(0.5)).mul(lit);
  m.normalNode = normalize(tsl.cameraViewMatrix.transformDirection(normalize(n0.add(relief(S, P.mul(2.7), w).mul(0.45))))); return calm(m);
}
export const DEAD = ['stand', 'bow', 'plead', 'prone'] as const; export type Pose = typeof DEAD[number] | 'reach';
export interface Laid { pose: Pose; at: [number, number, number]; turn: Quaternion; s: number }
const M = new Matrix4(), P = new Vector3(), S = new Vector3();
function set(g: BufferGeometry, m: MeshStandardNodeMaterial, list: Laid[]): InstancedMesh { const o = new InstancedMesh(g, m, list.length); list.forEach((q, i) => o.setMatrixAt(i, M.compose(P.set(...q.at), q.turn, S.setScalar(q.s)))); o.computeBoundingSphere(); o.receiveShadow = true; return o; }
/** `far`: under the lake, by stretches of it. `near`: to be looked at. Each is set by the middle of his height, but the hand by its foot. */
export function shades(far: { z: number; laid: Laid[] }[], near: Laid[]): { root: Group; stretches: { o: Group; z: number }[]; ready: Promise<void> } {
  const root = new Group(), stretches = far.map(({ z }) => { const o = new Group(); root.add(o); return { o, z }; });
  const ready = Promise.all([...DEAD.map(n => shape(`${n}-far`, 2)), ...[...DEAD, 'reach' as const].map(n => shape(n, 1.5))]).then(all => {
    all.forEach((g, i) => { if (i < 8) { g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new Vector3()); g.translate(-c.x, -c.y, -c.z); } }); const under = shade(0.4), clear = shade(0.13);
    far.forEach((f, i) => DEAD.forEach((n, k) => { const l = f.laid.filter(q => q.pose === n); if (l.length) stretches[i].o.add(set(all[k], under, l)); })); [...DEAD, 'reach' as const].forEach((n, k) => { const l = near.filter(q => q.pose === n); if (l.length) root.add(set(all[4 + k], clear, l)); });
  });
  return { root, stretches, ready };
}
