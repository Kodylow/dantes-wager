import { BufferGeometry, Float32BufferAttribute, LinearSRGBColorSpace, Matrix4, Quaternion, RepeatWrapping, TextureLoader, Uint16BufferAttribute, Vector3, type BufferAttribute, type SkinnedMesh, type Texture } from 'three/webgpu';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** Nimrod's sculpture as tools/assets/nimrod-king.py leaves it, turned into plain numbers in his own frame: metres, waist at the origin, facing +Z, T pose, no bone turned. */
export interface King { names: string[]; rest: Vector3[]; parent: number[]; mesh: Map<string, BufferGeometry>; marks: Texture; relief: Texture }
const at = (p: string) => new URL(`assets/body/${p}`, new URL(import.meta.env.BASE_URL, document.baseURI)).href;
let asked: Promise<King> | null = null;
/** Fetched once. The level's loading screen may wait for it; if it does not, he is not there until it has come. */
export const fetchKing = (): Promise<King> => asked ??= (async () => {
  const l = new TextureLoader(), tex = async (f: string) => { const t = await l.loadAsync(at(f)); t.colorSpace = LinearSRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t; };
  const [g, marks, relief] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(at('nimrod-king.glb')), tex('nimrod-clay-m.webp'), tex('nimrod-clay-n.webp')]);
  g.scene.updateMatrixWorld(true); const names: string[] = [], rest: Vector3[] = [], parent: number[] = [], mesh = new Map<string, BufferGeometry>(), skins: SkinnedMesh[] = []; g.scene.traverse(o => { if ((o as SkinnedMesh).isSkinnedMesh) skins.push(o as SkinnedMesh); });
  const bones = skins[0].skeleton.bones, ix = new Map(bones.map((b, i) => [b.name, i])); for (const b of bones) { names.push(b.name); rest.push(new Vector3().setFromMatrixPosition(b.matrixWorld)); parent.push(ix.get(b.parent?.name ?? '') ?? -1); }
  for (const s of skins) mesh.set(s.name, plain(s, ix)); for (const n of ['skin', 'hand']) { const g = mesh.get(n); if (g) webbed(g, names); } return { names, rest, parent, mesh, marks, relief };
})();
/** Between his thumb and his palm the sculpture passes from one bone to another within a hand's breadth, and in a fist that skin is drawn out into spikes. Here the pull of each bone is spread over the clay next to it. */
function webbed(g: BufferGeometry, names: string[]) {
  const P = g.getAttribute('position'), J = g.getAttribute('kJoint') as BufferAttribute, W = g.getAttribute('kWeight') as BufferAttribute, ix = g.index!, of = new Map<string, number>(), id = new Int32Array(P.count).fill(-1), mine: number[] = [], hand = names.map(n => /(Left|Right)(Hand|ForeArm|Thumb|Index|Middle|Ring|Pinky)/.test(n)), slot: number[] = names.map((_, i) => hand[i] ? 0 : -1); let B = 0; for (let i = 0; i < slot.length; i++) if (slot[i] === 0) slot[i] = B++; const back = slot.flatMap((s, i) => s >= 0 ? [i] : []);
  for (let i = 0; i < P.count; i++) { if (Math.abs(P.getX(i)) < 38.2) continue; const k = `${Math.round(P.getX(i) * 200)},${Math.round(P.getY(i) * 200)},${Math.round(P.getZ(i) * 200)}`; let q = of.get(k); if (q === undefined) { of.set(k, q = mine.length); mine.push(i); } id[i] = q; }
  const n = mine.length, near: Set<number>[] = Array.from({ length: n }, () => new Set()); for (let t = 0; t < ix.count; t += 3) for (let a = 0; a < 3; a++) { const u = id[ix.getX(t + a)], v = id[ix.getX(t + (a + 1) % 3)]; if (u >= 0 && v >= 0 && u !== v) { near[u].add(v); near[v].add(u); } }
  let A = new Float32Array(n * B); mine.forEach((i, q) => { for (let c = 0; c < 4; c++) { const s = slot[J.getComponent(i, c)]; if (s >= 0) A[q * B + s] += W.getComponent(i, c); } }); const thumb = names.flatMap((m, i) => /Thumb/.test(m) ? [slot[i]] : []);
  // Only about the thumb: the joints of the fingers stay as sharp as they were modelled.
  const soft = new Float32Array(n); for (let q = 0; q < n; q++) { let w = 0; for (const s of thumb) w += A[q * B + s]; for (const v of near[q]) { let o = 0; for (const s of thumb) o += A[v * B + s]; if (Math.abs(o - w) > 0.15) soft[q] = 1; } } for (let r = 0; r < 7; r++) { const was = soft.slice(); for (let q = 0; q < n; q++) for (const v of near[q]) soft[q] = Math.max(soft[q], was[v] - 0.12); }
  for (let r = 0; r < 14; r++) { const C = A.slice(); for (let q = 0; q < n; q++) { if (!soft[q] || !near[q].size) continue; for (let s = 0; s < B; s++) { let o = 0; for (const v of near[q]) o += A[v * B + s]; C[q * B + s] += (o / near[q].size - A[q * B + s]) * 0.6 * soft[q]; } } A = C; }
  for (let i = 0; i < P.count; i++) { const q = id[i]; if (q < 0 || !soft[q]) continue; const top = Array.from({ length: B }, (_, s) => [A[q * B + s], s]).sort((a, b) => b[0] - a[0]).slice(0, 4), t = top.reduce((s, x) => s + x[0], 0) || 1; top.forEach(([w, s], c) => { J.setComponent(i, c, back[s]); W.setComponent(i, c, w / t); }); }
}
/** Undoes the packing: positions in metres, and the bones of every mesh counted alike. */
function plain(s: SkinnedMesh, ix: Map<string, number>): BufferGeometry {
  const G = s.geometry, a = (n: string) => G.getAttribute(n) as BufferAttribute | undefined, p = a('position')!, n = a('normal')!, j = a('skinIndex')!, w = a('skinWeight')!, x = a('_a'), c = a('_c'), N = p.count, k = s.skeleton.bones.map(b => ix.get(b.name)!);
  const Q = new Matrix4().multiplyMatrices(s.skeleton.bones[0].matrixWorld, s.skeleton.boneInverses[0]).multiply(s.bindMatrix), v = new Vector3(), P = new Float32Array(N * 3), O = new Float32Array(N * 3), J = new Uint16Array(N * 4), W = new Float32Array(N * 4), X = new Float32Array(N * 4), C = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(Q).toArray(P, i * 3); v.fromBufferAttribute(n, i).normalize().toArray(O, i * 3); let t = 0; for (let q = 0; q < 4; q++) { J[i * 4 + q] = k[j.getComponent(i, q)] ?? 0; t += W[i * 4 + q] = w.getComponent(i, q); if (x) X[i * 4 + q] = x.getComponent(i, q); if (c) C[i * 4 + q] = c.getComponent(i, q); } for (let q = 0; q < 4; q++) W[i * 4 + q] /= t || 1;
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('normal', new Float32BufferAttribute(O, 3)); g.setAttribute('kJoint', new Uint16BufferAttribute(J, 4)); g.setAttribute('kWeight', new Float32BufferAttribute(W, 4)); g.setAttribute('kInfo', new Float32BufferAttribute(X, 4)); if (c) g.setAttribute('kPiece', new Float32BufferAttribute(C, 4)); g.setIndex(G.index); g.computeBoundingSphere(); return g;
}

/** What a frame of bones needs to know of a figure. `bind`: how each bone lay when the figure was sculpted, where that is not the T pose. */
export type Frame = Pick<King, 'names' | 'rest' | 'parent'> & { bind?: Matrix4[] };
/** Where every bone is, in his own frame, and the matrices the shaders read. */
export class Bones<K extends Frame = King> {
  /** Bone to frame. */ m: Matrix4[]; /** Rest pose to posed: what a vertex is multiplied with. */ skin: Matrix4[]; readonly k: K; private ix: Map<string, number>; private inv: Matrix4[];
  constructor(k: K) { this.k = k; this.ix = new Map(k.names.map((n, i) => [n, i])); this.m = k.rest.map(r => new Matrix4().makeTranslation(r)); this.skin = k.rest.map(() => new Matrix4()); this.inv = k.bind ? k.bind.map(b => b.clone().invert()) : k.rest.map(r => new Matrix4().makeTranslation(-r.x, -r.y, -r.z)); }
  id(n: string) { const i = this.ix.get(n); if (i === undefined) throw new Error(`there is no bone ${n}`); return i; }
  bake() { for (let i = 0; i < this.m.length; i++) this.skin[i].multiplyMatrices(this.m[i], this.inv[i]); }
  /** Moves a point of the sculpture, given at rest, with one bone. */
  carry(bone: number, p: Vector3, out: Vector3) { return out.copy(p).applyMatrix4(this.skin[bone]); }
}

/** A number, or three, on a damped spring: `f` swings a second, `z` 1 settles at once, less overshoots. */
export class Spring3 {
  x = new Vector3(); v = new Vector3(); private a = new Vector3(); f: number; z: number;
  constructor(f: number, z: number) { this.f = f; this.z = z; }
  step(to: Vector3, dt: number, f = this.f, z = this.z) { const w = f * 6.283, n = Math.max(1, Math.ceil(dt * w / 0.5)), h = dt / n; for (let i = 0; i < n; i++) { this.a.copy(to).sub(this.x).multiplyScalar(w * w).addScaledVector(this.v, -2 * z * w); this.v.addScaledVector(this.a, h); this.x.addScaledVector(this.v, h); } return this.x; }
}
export class Spring { x: number; v = 0; f: number; z: number; constructor(f: number, z: number, x = 0) { this.f = f; this.z = z; this.x = x; } step(to: number, dt: number, f = this.f, z = this.z) { const w = f * 6.283, n = Math.max(1, Math.ceil(dt * w / 0.5)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((to - this.x) * w * w - 2 * z * w * this.v) * h; this.x += this.v * h; } return this.x; } }
export const basis = (() => { const m = new Matrix4(); return (x: Vector3, y: Vector3, z: Vector3, q: Quaternion) => q.setFromRotationMatrix(m.makeBasis(x, y, z)); })();
