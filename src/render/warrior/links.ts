import { BufferAttribute, BufferGeometry, Group, InstancedMesh, Matrix4, MeshStandardNodeMaterial, Quaternion, TorusGeometry, Vector3 } from 'three/webgpu';
import { mix, positionLocal, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { mx_noise_float } from '../noise.ts';

/** Metres from one link to the next. */
export const LINK = 0.094;
let iron: MeshStandardNodeMaterial | null = null, one: BufferGeometry | null = null, ring: BufferGeometry | null = null;
/** Wrought iron that has hung in the wet for thirteen hundred years: worn bright where link rubs on link, rust in between. */
export function IRON() {
  if (iron) return iron; const m = new MeshStandardNodeMaterial(), p = positionLocal, n = mx_noise_float(p.mul(130)).mul(0.5).add(0.5), rust = smoothstep(0.42, 0.8, mx_noise_float(p.mul(46).add(positionWorld.y.mul(0))).mul(0.5).add(0.5)), worn = smoothstep(0.036, 0.056, p.z.abs());
  m.colorNode = mix(mix(vec3(0.16, 0.155, 0.15), vec3(0.19, 0.07, 0.03), rust.mul(0.7)), vec3(0.52, 0.5, 0.47), worn.mul(0.75)).mul(n.mul(0.5).add(0.7)); m.metalnessNode = mix(rust.mul(-0.65).add(0.95), rust.mul(0).add(1), worn); m.roughnessNode = mix(n.mul(0.25).add(0.45).add(rust.mul(0.25)), n.mul(0.1).add(0.24), worn); return iron = m;
}
/** One link, long along Z: a long ring of round bar, a little uneven. */
export function link() {
  if (one) return one; const g = new TorusGeometry(0.029, 0.0098, 7, 18), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); a.setXYZ(i, x * 0.92, z, y + Math.sign(y) * 0.026 * Math.min(1, Math.abs(y) / 0.02)); } g.computeVertexNormals(); return one = g;
}
/** What is left of the collar that peeled his throat: half a ring of flat iron with its teeth turned inward, broken at both ends. The point goes first, along Z. */
export function collar() {
  if (ring) return ring; const v: number[] = [], N = 22, R = 0.125, W = 0.021, H = 0.007, at = (i: number) => (i / N - 0.5) * 3.9, pt = (a: number, r: number, y: number) => [Math.sin(a) * r, y, 0.05 + Math.cos(a) * r] as const;
  const quad = (a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < N; i++) { const a = at(i), b = at(i + 1), o = R + H, n = R - H, w = W * (1 + 0.12 * Math.sin(i * 1.7)), w2 = W * (1 + 0.12 * Math.sin((i + 1) * 1.7)); quad(pt(a, o, -w), pt(b, o, -w2), pt(b, o, w2), pt(a, o, w)); quad(pt(a, n, w), pt(b, n, w2), pt(b, n, -w2), pt(a, n, -w)); quad(pt(a, o, w), pt(b, o, w2), pt(b, n, w2), pt(a, n, w)); quad(pt(a, n, -w), pt(b, n, -w2), pt(b, o, -w2), pt(a, o, -w)); }
  const spike = (a: number, r: number, l: number, out: number) => { const s = 0.013, c = pt(a, r, 0), t = pt(a, r + l * out, 0), x = Math.cos(a) * s, z = -Math.sin(a) * s, p = [[c[0] + x, -s, c[2] + z], [c[0] - x, -s, c[2] - z], [c[0] - x, s, c[2] - z], [c[0] + x, s, c[2] + z]]; for (let k = 0; k < 4; k++) out > 0 ? v.push(...p[k], ...t, ...p[(k + 1) % 4]) : v.push(...p[(k + 1) % 4], ...t, ...p[k]); };
  for (let i = -3; i <= 3; i++) { spike(i * 0.56, R - H, 0.06, -1); if (i % 3 === 0) spike(i * 0.56, R + H, 0.11, 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); return ring = g;
}
/** The rest of it, wound three times round his left forearm, from below the elbow towards `hand`, which is where the wrist is as the forearm sees it. */
export function bracer(hand: Vector3) {
  const g = new Group(), turns = 3, n = 34, m = new InstancedMesh(link(), IRON(), n), A = new Matrix4(), T = new Vector3(), U = new Vector3(), W = new Vector3(), q = new Quaternion(), s = new Vector3(0.82, 0.82, 0.82), p = new Vector3(), B = new Matrix4();
  for (let i = 0; i < n; i++) { const a = i / n * turns * 2 * Math.PI, r = 0.062 - i / n * 0.012; p.set(Math.cos(a) * r, Math.sin(a) * r, 0); T.set(-Math.sin(a), Math.cos(a), 0.18).normalize(); U.set(Math.cos(a), Math.sin(a), 0); W.crossVectors(T, U).normalize(); if (i % 2) B.makeBasis(U, W, T); else B.makeBasis(W, U.clone().negate(), T); q.setFromRotationMatrix(B); p.z = i / n * 0.15; A.compose(p, q, s); m.setMatrixAt(i, A); }
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); g.name = 'bracer'; const l = hand.length(); g.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), hand.clone().divideScalar(l || 1)); g.position.copy(hand).multiplyScalar(Math.max(0, (l - 0.15) * 0.55) / (l || 1)); return g;
}
