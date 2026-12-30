import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Mesh, MeshPhysicalNodeMaterial, Vector3, type Object3D } from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, exp, interleavedGradientNoise, mix, modelWorldMatrix, normalize, output, positionWorld, screenCoordinate, uniform, varying, vec3, vec4 } from 'three/tsl';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { V3 } from '../../sim/types.ts';
import { FIGURE } from '../body/sever.ts';
import { noise, ramp } from '../fx/env.ts';

/** What was solved: tools/solve/blood.py. */
export type Cut = 'slash' | 'heavy' | 'light' | 'back' | 'thrust' | 'neck';
interface Shape { at: number; go: number; t: number[]; from: number[]; n: number; v: [number, number]; i: [number, number] }
interface Clip { shape: Shape; p: BufferAttribute; n: BufferAttribute; u: BufferAttribute; index: BufferAttribute }
interface Slot { mesh: Mesh; clip: Clip | null; t: number; wait: number; /** Metres a second the whole of it goes on at: what it left was moving. */ v: V3; from: V3 }
/** Nearer the lens than this no blood is drawn: a string that crosses it fills the picture. */
const LENS = 0.8;
const STILL: V3 = { x: 0, y: 0, z: 0 };
const SLOTS = 14, X = new Vector3(), Y = new Vector3(), Z = new Vector3(), M = new Matrix4();

/** Blood as a liquid. Each kind of cut was solved once, drop for drop with its surface tension, on a large card; here its skins are only shown one after the other,
 *  and between two of them every point goes on at the speed it had, so that slowed time stays smooth. A splash is one draw of about six thousand triangles. */
export class Solved {
  readonly slots: Slot[] = []; private clips = new Map<string, Clip>(); private i = 0; private late = uniform(0).onObjectUpdate(({ object }) => ((object as Object3D).userData.late as number | undefined) ?? 0); private size = uniform(1).onObjectUpdate(({ object }) => ((object as Object3D).userData.size as number | undefined) ?? 1); private go = uniform(1).onObjectUpdate(({ object }) => ((object as Object3D).userData.go as number | undefined) ?? 1);
  /** `add`: puts a mesh into the scene. */
  constructor(add: (o: Object3D) => void) {
    const m = this.matter(); for (let i = 0; i < SLOTS; i++) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(9), 3)); g.setAttribute('go', new BufferAttribute(new Float32Array(9), 3)); const mesh = new Mesh(g, m); mesh.name = 'solved blood'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; mesh.visible = false; add(mesh); this.slots.push({ mesh, clip: null, t: 0, wait: 0, v: { x: 0, y: 0, z: 0 }, from: { x: 0, y: 0, z: 0 } }); }
  }
  get ready() { return this.clips.size > 0; }
  /** One file for all of them. Until it is here the older blood does the work. */
  async fetch(url: string) {
    const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); this.open(await r.arrayBuffer()); }
  async open(b: ArrayBuffer) {
    await MeshoptDecoder.ready; const n = new Uint32Array(b, 0, 1)[0], table = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as Record<string, Shape>, base = 4 + n;
    for (const [name, s] of Object.entries(table)) { const v = new Uint8Array(s.n * 16), all = s.from[s.from.length - 1] * 3, f = new Uint8Array(all * 4); MeshoptDecoder.decodeGltfBuffer(v, s.n, 16, new Uint8Array(b, base + s.v[0], s.v[1]), 'ATTRIBUTES'); MeshoptDecoder.decodeGltfBuffer(f, all, 4, new Uint8Array(b, base + s.i[0], s.i[1]), 'TRIANGLES'); const w = new Int16Array(v.buffer), c = new Int8Array(v.buffer), P = new Int16Array(s.n * 4), N = new Int8Array(s.n * 4), U = new Int8Array(s.n * 4); for (let i = 0; i < s.n; i++) for (let k = 0; k < 3; k++) { P[i * 4 + k] = w[i * 8 + k]; N[i * 4 + k] = c[i * 16 + 8 + k]; U[i * 4 + k] = c[i * 16 + 12 + k]; }
      this.clips.set(name, { shape: s, p: new BufferAttribute(P, 4, true), n: new BufferAttribute(N, 4, true), u: new BufferAttribute(U, 4, true), index: new BufferAttribute(new Uint32Array(f.buffer), 1) }); }
    this.meet();
  }
  /** Shown once at no size, as soon as they are here. */
  private meet() { const [name] = this.clips.keys(); this.splash(name as Cut, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, 1); this.i = 0; const s = this.slots[0]; s.t = -1; s.mesh.matrix.makeScale(1e-5, 1e-5, 1e-5); s.mesh.matrixWorldNeedsUpdate = true; s.mesh.geometry.setDrawRange(0, 3); this.warm = 5; }
  /** `p`: where the steel leaves him. `d`: the way it goes. `out`: away from the one who strikes. `size`: 1 as solved. `roll`: how far its fan is turned about the way it flies. `v`: how fast what it leaves is itself going. False when there is nothing to show it with. */
  splash(cut: Cut, p: V3, d: V3, out: V3, size = 1, wait = 0, roll = 0, v: V3 = STILL): boolean {
    const clip = this.clips.get(cut); if (!clip) return false; const s = this.slots[this.i]; this.i = (this.i + 1) % SLOTS;
    // Down stays down: the blood was solved falling, so it may be turned about the upright, and leaned a little, but never stood on its head.
    X.set(d.x, 0, d.z); if (X.lengthSq() < 0.04) X.set(out.x, 0, out.z).multiplyScalar(0.7).addScaledVector(Z.set(-out.z, 0, out.x), 0.7); X.normalize(); Z.set(out.x, 0, out.z); Z.addScaledVector(X, -Z.dot(X)); const hand = Z.x * -X.z + Z.z * X.x < 0 ? -1 : 1; Z.set(-X.z * hand, 0, X.x * hand); const lean = Math.max(-0.6, Math.min(0.7, Math.asin(Math.max(-1, Math.min(1, d.y))) * 0.6)); X.multiplyScalar(Math.cos(lean)); X.y = Math.sin(lean); Y.crossVectors(Z, X).multiplyScalar(hand); /* Turned about its own flight, so that two of them are not one flat fan. Not far, or it would fall sideways. */ if (roll) { const c = Math.cos(roll), q = Math.sin(roll), y = Y.clone(); Y.multiplyScalar(c).addScaledVector(Z, q); Z.multiplyScalar(c).addScaledVector(y, -q); }
    M.makeBasis(X, Y, Z).setPosition(p.x, p.y, p.z); const g = s.mesh.geometry; if (s.clip !== clip) { g.setAttribute('position', clip.p); g.setAttribute('normal', clip.n); g.setAttribute('go', clip.u); g.setIndex(clip.index); s.clip = clip; } s.mesh.matrix.copy(M); s.mesh.matrixWorldNeedsUpdate = true; s.t = 0; s.wait = wait; s.v = { ...v }; s.from = { x: p.x, y: p.y, z: p.z }; const o = s.mesh.userData; o.size = clip.shape.at * size; o.go = clip.shape.go * size; o.late = 0; s.mesh.visible = false; return true;
  }
  /** Frames left in which one of them is drawn, too small to be seen, so that the card has met it before the first blow. */ private warm = 0;
  update(dt: number) {
    if (this.warm > 0 && --this.warm >= 0) { const s = this.slots[0]; if (s.t < 0 || !s.clip) { s.mesh.visible = this.warm > 0; } }
    for (const s of this.slots) { if (!s.clip || s.t < 0) continue; if ((s.wait -= dt) > 0) continue; const T = s.clip.shape.t, last = T[T.length - 1] + (T[1] - T[0]), t = s.t; if (t >= last) { s.mesh.visible = false; s.t = -1; continue; }
      let k = Math.max(0, Math.min(T.length - 1, Math.floor((t - T[0]) / (T[1] - T[0])))); while (k > 0 && T[k] > t) k--; const a = s.clip.shape.from; s.mesh.geometry.setDrawRange(a[k] * 3, (a[k + 1] - a[k]) * 3); s.mesh.userData.late = t - T[k]; s.mesh.visible = true; if (s.v.x || s.v.y || s.v.z) { /* The air stops it soon. */ const g = (1 - Math.exp(-1.6 * t)) / 1.6; s.mesh.matrix.setPosition(s.from.x + s.v.x * g, s.from.y + s.v.y * g, s.from.z + s.v.z * g); s.mesh.matrixWorldNeedsUpdate = true; } s.t += dt; }
  }
  private matter() {
    const m = new MeshPhysicalNodeMaterial({ side: DoubleSide, metalness: 0 }), at = attribute<'vec4'>('position', 'vec4').xyz, go = attribute<'vec4'>('go', 'vec4').xyz, nrm = attribute<'vec4'>('normal', 'vec4').xyz; m.name = 'solved blood';
    m.positionNode = at.mul(this.size).add(go.mul(this.go).mul(this.late));
    const N = varying(nrm).normalize(), n = noise().sample(positionWorld.xz.add(positionWorld.y).mul(2.3)), world = normalize(modelWorldMatrix.mul(vec4(N.add(vec3(n.r.sub(0.5), n.g.sub(0.5), n.b.sub(0.5)).mul(0.25)), 0)).xyz), eye = normalize(cameraPosition.sub(positionWorld)), face = world.dot(eye).abs();
    m.normalNode = normalize(cameraViewMatrix.mul(vec4(world, 0)).xyz);
    // Where the eye looks along the skin it looks through a rim that light comes through; straight on, blood is all but black, with a wet gleam.
    const body = ramp(0.12, 0.75, face), far = positionWorld.distance(cameraPosition), off = ramp(2.5, 6, far).mul(0.55).add(0.45); m.colorNode = mix(vec3(0.5, 0.011, 0.007), vec3(0.19, 0.003, 0.003), body).mul(off) /* across a clearing it has to be redder than it is in the hand to be seen at all */; m.maskNode = far.greaterThan(interleavedGradientNoise(screenCoordinate.xy).mul(0.3).add(LENS)); m.roughnessNode = mix(vec3(0.16), vec3(0.24), n.r).x; m.specularIntensityNode = mix(vec3(0.5), vec3(0.85), body).x; m.emissiveNode = vec3(0.022, 0.0004, 0.0003).mul(exp(body.mul(-1.5))); m.outputNode = vec4(output.rgb, FIGURE); return m;
  }
}
