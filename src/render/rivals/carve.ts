/** Takes a sculpted body apart where a blade did, and closes the ends. The parts and their bones are those of the crowd (horde/host.ts), so that a man comes back without just what he lost. */
import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Vector3, type SkinnedMesh } from 'three/webgpu';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import type { Cut } from '../../sim/rivals/record.ts';

const PART = (n: string) => /Neck2|Head/.test(n) ? 1 : /^Left(Arm|Fore|Hand|Thumb|Index|Middle|Ring|Pinky)/.test(n) ? 2 : /^Right(Arm|Fore|Hand|Thumb|Index|Middle|Ring|Pinky)/.test(n) ? 3 : /^Left(Leg|Shin|Foot|Toe)/.test(n) ? 4 : /^Right(Leg|Shin|Foot|Toe)/.test(n) ? 5 : /Spine2|Chest|Neck1|Shoulder/.test(n) ? 6 : 0;
/** The same for a dog. Only its neck and the left foreleg, from the elbow down, are ever cut. */
const DOG = (n: string) => /Neck2|Head|Jaw|Ear/.test(n) ? 1 : /^ForeL[345]/.test(n) ? 4 : 0;
/** The parts that go with each cut. */
const GOES: Record<Exclude<Cut, 'whole'>, number[]> = { head: [1], armL: [2], armR: [3], leg: [4], half: [1, 2, 3, 6] };
export const CUTS = ['head', 'armL', 'armR', 'leg', 'half'] as const;
/** The bone a loose piece turns about. */
export const JOINT: Record<Exclude<Cut, 'whole'>, string> = { head: 'Neck2', armL: 'LeftArm', armR: 'RightArm', leg: 'LeftLeg', half: 'Spine2' };

let ready = false; void MeshoptSimplifier.ready.then(() => { ready = true; });
/** The same surface in about `most` triangles. Its points stay as they are, so bones, colours and wounds are not touched. It may cross the seams of the picture he wears, which run along nearly every edge of him. */
const fewer = (tri: ArrayLike<number>, at: Float32Array, most: number): ArrayLike<number> => tri.length <= most * 3 || !ready ? tri : MeshoptSimplifier.simplify(Uint32Array.from(tri), at, 3, most * 3, 0.02, ['Permissive'])[0];

export class Carver {
  private mesh: SkinnedMesh; private own: Uint8Array; private tri: ArrayLike<number>; private weld: Uint32Array; private made = new Map<string, BufferGeometry>(); private rest: Float32Array;
  /** `mesh` must carry `grain`, where each of its points is on the body at rest, in metres. */
  constructor(mesh: SkinnedMesh, dog = false, most = Infinity) {
    this.mesh = mesh; const g = mesh.geometry, n = g.getAttribute('position').count, ji = g.getAttribute('skinIndex'), jw = g.getAttribute('skinWeight'), names = mesh.skeleton.bones.map(b => (dog ? DOG : PART)(b.name)), P = this.rest = g.getAttribute('grain').array as Float32Array; this.own = new Uint8Array(n); this.tri = fewer(g.index!.array, P, most); this.weld = new Uint32Array(n);
    const at = new Map<string, number>(); for (let i = 0; i < n; i++) { let b = 0, w = -1; for (let k = 0; k < 4; k++) if (jw.getComponent(i, k) > w) { w = jw.getComponent(i, k); b = ji.getComponent(i, k); } this.own[i] = names[b]!; const key = `${Math.round(P[i * 3]! * 2000)},${Math.round(P[i * 3 + 1]! * 2000)},${Math.round(P[i * 3 + 2]! * 2000)}`, had = at.get(key); if (had === undefined) at.set(key, i); this.weld[i] = had ?? i; }
    this.scars(n);
  }
  private inside(t: number, gone: ReadonlySet<number>) { let c = 0; for (let k = 0; k < 3; k++) if (gone.has(this.own[this.tri[t * 3 + k]!]!)) c++; return c >= 2; }
  /** How far each point is from where each cut would run, for the scars of cuts that have closed. `gore` holds two things, raw flesh and the fifth of these distances:
   *  WebGPU takes eight lists for each point and no more, and a body with nine is not drawn, nor anything else in that frame. */
  private scars(n: number) {
    const P = this.rest, a = new Float32Array(n * 4).fill(9), raw = new Float32Array(n * 2), v = new Vector3(), q = new Vector3(); for (let i = 0; i < n; i++) raw[i * 2 + 1] = 9; CUTS.forEach((c, j) => { const ring = [...new Set(this.edge(new Set(GOES[c]), true).flat())].filter((_, i) => i % 3 === 0); if (!ring.length) return; const mid = new Vector3(); for (const r of ring) mid.add(q.fromArray(P, r * 3)); mid.divideScalar(ring.length);
      for (let i = 0; i < n; i++) { v.fromArray(P, i * 3); if (v.distanceToSquared(mid) > 0.2) continue; let d = 9; for (const r of ring) { const x = P[r * 3]! - v.x, y = P[r * 3 + 1]! - v.y, z = P[r * 3 + 2]! - v.z, l = x * x + y * y + z * z; if (l < d) d = l; } if (j < 4) a[i * 4 + j] = Math.sqrt(d); else raw[i * 2 + 1] = Math.sqrt(d); } });
    this.mesh.geometry.setAttribute('scar', new Float32BufferAttribute(a, 4)); this.mesh.geometry.setAttribute('gore', new Float32BufferAttribute(raw, 2));
  }
  /** Edges along which what goes meets what stays. `keep`: the points as the side that stays has them. */
  private edge(gone: ReadonlySet<number>, keep: boolean): [number, number][] {
    const T = this.tri, W = this.weld, side = new Map<string, [number, number]>(), mine = new Set<string>(), key = (a: number, b: number) => { const x = W[a]!, y = W[b]!; return x < y ? `${x},${y}` : `${y},${x}`; }; for (let t = 0; t < T.length / 3; t++) { const out = this.inside(t, gone) === keep; for (let k = 0; k < 3; k++) { const a = T[t * 3 + k]!, b = T[t * 3 + (k + 1) % 3]!; if (out) mine.add(key(a, b)); else side.set(key(a, b), [a, b]); } }
    return [...side].filter(([k]) => mine.has(k)).map(([, e]) => e);
  }
  /** The body without these, or only the piece that one of them takes. The open end is closed with raw flesh. */
  cut(cuts: readonly Exclude<Cut, 'whole'>[], piece = false): BufferGeometry {
    const key = (piece ? 'p:' : '') + [...cuts].sort().join(), had = this.made.get(key); if (had) return had; const gone = new Set(cuts.flatMap(c => GOES[c])), T = this.tri, src = this.mesh.geometry, ix: number[] = []; for (let t = 0; t < T.length / 3; t++) if (this.inside(t, gone) === piece) ix.push(T[t * 3]!, T[t * 3 + 1]!, T[t * 3 + 2]!);
    // Each open end by itself, so that two stumps are not sewn to one middle.
    const n = src.getAttribute('position').count, ends: { v: number[]; at: number }[] = [], tris: [number, number, number][] = []; let next = n; for (const c of piece ? [cuts[0]!] : cuts) {
      const E = this.edge(new Set(GOES[c]), !piece).filter(([a, b]) => piece || !gone.has(this.own[a]!) || !gone.has(this.own[b]!)); if (E.length < 3) continue; const to = new Map<number, number>(), from: number[] = [], id = (a: number) => { let v = to.get(a); if (v === undefined) { to.set(a, v = next++); from.push(a); } return v; }, rim = E.map(([a, b]) => [id(a), id(b)] as const), mid = next++; ends.push({ v: from, at: mid }); for (const [a, b] of rim) tris.push([b, a, mid]);
    }
    const g = new BufferGeometry(), extra = next - n; for (const [name, a] of Object.entries(src.attributes)) {
      if (!extra) { g.setAttribute(name, a); continue; } /* The file packs them together, in small numbers. Bone numbers stay whole. */ const s = a.itemSize, whole = name === 'skinIndex', out = new (whole ? Uint16Array : Float32Array)((n + extra) * s), val = (i: number, k: number) => a.getComponent(i, k); for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) out[i * s + k] = val(i, k);
      // The middle of the end goes with whichever point is nearest it, so that no bone pulls it out of the wound.
      let j = n; for (const e of ends) { const m = new Vector3(), q = new Vector3(); for (const v of e.v) m.add(q.fromArray(this.rest, v * 3)); m.divideScalar(e.v.length); let near = e.v[0]!, d = 9; for (const v of e.v) { const l = q.fromArray(this.rest, v * 3).distanceToSquared(m); if (l < d) { d = l; near = v; } for (let k = 0; k < s; k++) out[j * s + k] = name === 'gore' && !k ? 1 : val(v, k); j++; } for (let k = 0; k < s; k++) { if (name === 'gore' && !k) out[j * s + k] = 1; else if (name === 'position' || name === 'grain') { let x = 0; for (const v of e.v) x += val(v, k); out[j * s + k] = x / e.v.length; } else out[j * s + k] = val(near, k); } j++; }
      g.setAttribute(name, new BufferAttribute(out, s));
    }
    g.setIndex([...ix, ...tris.flat()]); this.made.set(key, g); return g;
  }
  /** A piece by itself, as a thing that is not skinned: metres, about the joint it hung from. `up`: which way was down the limb. */
  loose(c: Exclude<Cut, 'whole'>): { geometry: BufferGeometry; joint: Vector3; far: Vector3 } {
    const src = this.cut([c], true), P = src.getAttribute('grain'), ix = src.index!.array, to = new Map<number, number>(), list: number[] = []; const out = Array.from(ix, i => { let v = to.get(i); if (v === undefined) { to.set(i, v = list.length); list.push(i); } return v; }), g = new BufferGeometry(), joint = new Vector3(), v = new Vector3(), far = new Vector3(); let n = 0; for (const i of list) if (src.getAttribute('gore').getX(i)) { joint.add(v.fromBufferAttribute(P, i)); n++; } joint.divideScalar(Math.max(1, n));
    const pos = new Float32Array(list.length * 3); let d = 0; list.forEach((i, k) => { v.fromBufferAttribute(P, i).sub(joint).toArray(pos, k * 3); if (v.lengthSq() > d) { d = v.lengthSq(); far.copy(v); } }); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); for (const name of ['uv', 'gore', 'grain', 'scar']) { const a = src.getAttribute(name); if (!a) continue; const o = new Float32Array(list.length * a.itemSize); list.forEach((i, k) => { for (let q = 0; q < a.itemSize; q++) o[k * a.itemSize + q] = a.getComponent(i, q); }); g.setAttribute(name, new Float32BufferAttribute(o, a.itemSize)); }
    g.setIndex(out); g.computeVertexNormals(); return { geometry: g, joint, far };
  }
  dispose() { for (const g of this.made.values()) g.dispose(); this.made.clear(); }
}
