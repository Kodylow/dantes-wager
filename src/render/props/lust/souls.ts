import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardNodeMaterial, Vector3, type Camera, type Node } from 'three/webgpu';
import { attribute, color, cos, cross, faceDirection, float, mix, normalLocal, positionLocal, sin, smoothstep, step, transformNormalToView, uniform, varying, vec3 } from 'three/tsl';
import { AXIS } from '../../../levels/lust/plan.ts';
import { rim } from './matter.ts';
import { coarse } from './sculpt.ts';
type F = Node<'float'>;
/** The six carried bodies, made by tools/places/lust.py: head towards +Z, back towards +Y, the hips at the origin. `near` has fingers and folds, `mid` has a shape, `far` is a few folds. */
export interface Bodies { near: BufferGeometry[]; mid: BufferGeometry[]; far: BufferGeometry[] }
let got: Promise<Bodies> | undefined;
export const url = (p: string) => new URL(`assets/places/lust/${p}`, new URL(import.meta.env.BASE_URL, document.baseURI)).href;
export const load = () => got ??= (async () => {
  const [{ span, souls }, bin] = await Promise.all([fetch(url('souls.json')).then(r => r.json() as Promise<{ span: number; souls: Record<'near' | 'mid' | 'far', { at: number; verts: number; tris: number }>[] }>), fetch(url('souls.bin')).then(r => r.arrayBuffer())]);
  const one = (p: Part) => unpack(bin, p, span);
  return { near: souls.map(s => one(s.near)), mid: souls.map(s => one(s.mid)), far: souls.map(s => one(s.far)) };
})();
export interface Part { at: number; verts: number; tris: number }
/** One mesh out of a packed file: place, way, and `aSkin`, which is how open a spot is and what it is made of. */
export function unpack(bin: ArrayBuffer, { at, verts: n, tris }: Part, span: number): BufferGeometry {
    const q = new Int16Array(bin, at, n * 4), m = new Int8Array(bin, at + n * 8, n * 4), c = new Uint8Array(bin, at + n * 12, n * 4), i = new Uint16Array(bin, at + n * 16, tris * 3), P = new Float32Array(n * 3), N = new Float32Array(n * 3), K = new Float32Array(n * 2);
    for (let v = 0; v < n; v++) { for (let k = 0; k < 3; k++) { P[v * 3 + k] = q[v * 4 + k] / 32767 * span; N[v * 3 + k] = m[v * 4 + k] / 127; } K[v * 2] = c[v * 4] / 255; K[v * 2 + 1] = c[v * 4 + 1] / 100; }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('aSkin', new BufferAttribute(K, 2)); g.setIndex(new BufferAttribute(i, 1)); return g;
}
/** How much of the light in the storm reaches them. */
export const lit = uniform(1);
/** Ashen skin, a shroud the colour of old linen, dark hair. What is folded under is dark, and the edge towards the storm burns cold. */
export function flesh(glow: number, beat: F): { m: MeshStandardNodeMaterial; stir: Node<'vec3'> } {
  const k = attribute<'vec2'>('aSkin', 'vec2'), ao = k.x.mul(k.x), cloth = step(0.5, k.y).mul(step(k.y, 1.5)), hair = step(1.5, k.y), m = new MeshStandardNodeMaterial({ roughness: 0.82, side: DoubleSide });
  m.colorNode = mix(mix(color(0x9c928c), color(0x5f5c62), cloth), color(0x161418), hair).mul(mix(float(0.12), float(1), ao)); m.emissiveNode = rim(0x9aa6c4, glow * 0.45, 2.4).mul(mix(float(0.15), float(1), ao)).mul(float(1).sub(hair.mul(0.5))).mul(lit);
  // The wind goes on working at whatever hangs loose: more the further it is from the body.
  const L = positionLocal, loose = smoothstep(-0.35, -1.7, L.z.toVar()).mul(cloth).add(hair.mul(smoothstep(0.62, 0.05, L.z)).mul(0.45)), w = beat.sub(L.z.mul(-3.6));
  return { m, stir: vec3(sin(w).mul(0.13), sin(w.mul(1.37).add(1.7)).mul(0.16), 0).mul(loose) };
}
/** One soul of the river: where it is on its band, and how it lies in the wind. */
export interface Soul { a: number; r: number; y: number; sp: number; seed: number; size: number; tilt: number; wave: number }
/** Within this many metres of the eye a soul is drawn whole; within the second, as a shape. Beyond that it is a few folds, and at last a scrap. */
const NEAR = 16, MID = 40, AFAR = 80, MOST = [5, 28] as const;
/** The river, drawn finer the nearer it passes. Every soul keeps its place when it changes from one body to another. */
export function carried(all: Soul[], b: Bodies, flow: { value: number }, time: Node<'float'>): Group {
  const root = new Group(), eye = new Vector3(0, 1e6, 0), was = new Vector3(), look = new Vector3(), faced = new Vector3(), flowN = flow as unknown as F;
  const flock = (base: BufferGeometry, most: number, fine: boolean, glow: number) => {
    const g = new InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    const A = new InstancedBufferAttribute(new Float32Array(most * 4), 4), B = new InstancedBufferAttribute(new Float32Array(most * 4), 4); A.setUsage(DynamicDrawUsage); B.setUsage(DynamicDrawUsage); g.setAttribute('aA', A); g.setAttribute('aB', B); g.instanceCount = 0;
    const a = attribute<'vec4'>('aA', 'vec4'), q = attribute<'vec4'>('aB', 'vec4'), beat = time.mul(9).add(q.x.mul(11)), f = flesh(glow, beat), m = f.m;
    const ang = a.x.sub(flowN.mul(a.w).mul(0.16)), R = a.y.add(sin(flowN.mul(0.6).add(q.x.mul(3))).mul(1.1)), y = a.z.add(sin(ang.mul(2).add(q.w)).mul(q.z)).add(cos(time.mul(0.7).add(q.x)).mul(0.18)), dy = cos(ang.mul(2).add(q.w)).mul(q.z).mul(2).div(R);
    const p = vec3(sin(ang).mul(R).add(AXIS.x), y, cos(ang).mul(R).add(AXIS.z)), H = vec3(cos(ang).negate(), dy.negate().add(sin(q.x.mul(7)).mul(0.35)), sin(ang)).add(vec3(sin(q.x.mul(3)), 0, cos(q.x.mul(5))).mul(0.35)).normalize(), roll = q.x.add(flowN.mul(0.35).mul(sin(q.x.mul(9))));
    const s0 = cross(H, vec3(0.031, 1, 0.017)).normalize(), u0 = cross(s0, H), c = cos(roll), s = sin(roll), X = s0.mul(c).add(u0.mul(s)), U = u0.mul(c).sub(s0.mul(s)), L = fine ? positionLocal.add(f.stir) : positionLocal;
    m.positionNode = p.add(X.mul(L.x).add(U.mul(L.y)).add(H.mul(L.z)).mul(q.y)); const n = transformNormalToView(varying(X.mul(normalLocal.x).add(U.mul(normalLocal.y)).add(H.mul(normalLocal.z)))).normalize(); m.normalNode = n.mul(faceDirection);
    const o = new Mesh(g, m); o.frustumCulled = false; root.add(o); return { o, g, A, B, n: 0, most };
  };
  const kinds = b.near.length, near = b.near.map(g => flock(g, MOST[0], true, 0.16)), mid = b.mid.map(g => flock(g, MOST[1], true, 0.19)), rest = b.far.map(g => flock(g, Math.ceil(all.length / kinds), false, 0.2)), last = b.far.map(g => flock(coarse(g, 0.36), Math.ceil(all.length / kinds), false, 0.2)), tiers = [...near, ...mid, ...rest, ...last];
  // Only a drawn object is told which camera it is drawn for.
  rest[0].o.onBeforeRender = (_r, _s, cam: Camera) => { eye.setFromMatrixPosition(cam.matrixWorld); look.setFromMatrixColumn(cam.matrixWorld, 2).negate(); };
  const order: [number, number][] = all.map((_, i) => [i, 0]); let n = 0;
  root.userData.sort = () => {
    if (n++ % 4 && eye.distanceToSquared(was) < 4 && look.dot(faced) > 0.995) return; was.copy(eye); faced.copy(look); const t = flow.value;
    for (const o of order) { const s = all[o[0]], ang = s.a - t * s.sp * 0.16, x = Math.sin(ang) * s.r + AXIS.x - eye.x, y = s.y + Math.sin(ang * 2 + s.wave) * s.tilt - eye.y, z = Math.cos(ang) * s.r + AXIS.z - eye.z, d = Math.hypot(x, y, z);
      // Whoever is behind the eye is not drawn. The margin is wide enough for a quick turn of the head.
      o[1] = d > 8 && x * look.x + y * look.y + z * look.z < d * 0.3 ? Infinity : d; }
    order.sort((p, q) => p[1] - q[1]); for (const f of tiers) f.n = 0;
    for (const [i, d] of order) { if (d === Infinity) break; const s = all[i], k = i % kinds, f = d < NEAR && near[k].n < near[k].most ? near[k] : d < MID && mid[k].n < mid[k].most ? mid[k] : d < AFAR ? rest[k] : last[k], at = f.n++ * 4; f.A.array.set([s.a, s.r, s.y, s.sp], at); f.B.array.set([s.seed, s.size, s.tilt, s.wave], at); }
    for (const f of tiers) { f.g.instanceCount = f.n; f.o.visible = f.n > 0 || f === rest[0]; f.A.needsUpdate = f.B.needsUpdate = true; }
  };
  return root;
}
