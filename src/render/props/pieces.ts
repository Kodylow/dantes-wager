import { BufferAttribute, BufferGeometry, Group, InstancedMesh, LOD, Matrix4, Mesh, MeshStandardNodeMaterial, SRGBColorSpace, TextureLoader, Vector3, type Camera, type PerspectiveCamera, type Texture } from 'three/webgpu';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TSL from 'three/tsl';
import { mx_noise_float } from '../noise.ts';
import { readScan } from '../skins/scans.ts';

/** Stones, trees and ironwork grown as whole figures from pictures of our own (tools/places/figure.py), one glb and two pictures each, in public/assets/places/<circle>/pieces.
 *  Each comes twice, near and far. A level names what it uses here, and its loading screen waits for them. */
const SETS: Record<string, string[]> = { lust: ['float-a', 'float-b', 'menhir-a', 'menhir-b', 'menhir-c', 'menhir-d', 'brazier', 'arch', 'buttress', 'corner', 'wall', 'tooth-a', 'tooth-b'], violence: ['cliff-a', 'cliff-b', 'foot', 'nest'], avarice: ['weight'], heresy: ['tomb', 'lid', 'lid-cracked', 'violence/pieces/cliff-a', 'violence/pieces/cliff-b', 'wood/boulder0', 'wood/boulder1', 'wood/boulder2'],
  /* A name with a stroke in it is another circle's stone, fetched from where that circle keeps it. */ styx: ['boat', 'mooring', 'mud', 'block', 'spikes', 'bow', 'stern', 'hull1', 'hull2', 'ribs1', 'ribs2', 'sail', 'merlon', 'violence/pieces/cliff-a', 'violence/pieces/cliff-b', 'malebolge/pier1', 'malebolge/pier2', 'malebolge/masonry1', 'malebolge/masonry2', 'malebolge/galley'],
  gate: ['relief-a', 'relief-b', 'relief-c', 'frieze-a', 'frieze-b', 'atlas-a', 'atlas-b', 'shade-a', 'shade-b', 'mourner-a', 'mourner-b', 'lust/pieces/tooth-a', 'lust/pieces/tooth-b'],
  /* The ferryman's ship in mid-river is the one that lay at the Gate. */ 'arena-charon': ['gate/pieces/frieze-a', 'gate/pieces/frieze-b', 'gate/pieces/atlas-a', 'gate/pieces/atlas-b'],
  gluttony: ['kennel', 'heap-a', 'heap-b', 'bones', 'dead-a', 'dead-b', 'dead-c', 'dead-d', 'dead-e'],
  'arena-asterion': ['violence/pieces/cliff-a', 'violence/pieces/cliff-b', 'wood/boulder0', 'wood/boulder1', 'wood/boulder2'],
  /* His field begins at the other mouth of his kennel. */ 'arena-worm': ['kennel', 'bones', 'dead-a', 'dead-b', 'dead-c', 'dead-d', 'dead-e'].map(n => `gluttony/pieces/${n}`), 'arena-geryon': ['violence/pieces/cliff-a', 'violence/pieces/cliff-b', 'wood/boulder0', 'wood/boulder1', 'wood/boulder2'] };
let thinner = false; const thin = MeshoptSimplifier.ready.then(() => { thinner = true; });
interface Piece { near: BufferGeometry; far: BufferGeometry; colour: Texture; relief: Texture }
const got = new Map<string, Piece>(), asked = new Map<string, Promise<void>>();
type A = any; const T = TSL as unknown as Record<keyof typeof TSL, A>;

/** Packed numbers opened out, and stood where the file says they stand. */
function plain(m: Mesh): BufferGeometry {
  const g = new BufferGeometry(); g.setIndex(m.geometry.index!.clone());
  for (const n of ['position', 'normal', 'uv', 'color']) { const a = m.geometry.getAttribute(n); if (!a) continue; const w = n === 'uv' ? 2 : 3, f = new Float32Array(a.count * w); for (let i = 0; i < a.count; i++) for (let k = 0; k < w; k++) f[i * w + k] = a.getComponent(i, k); g.setAttribute(n, new BufferAttribute(f, w)); }
  m.updateWorldMatrix(true, false); g.applyMatrix4(m.matrixWorld); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
/** `malebolge/pier1`, `lust/pieces/tooth-a`: a piece that another circle keeps. Out of its pieces it goes by its short name. */
async function fetchOne(circle: string, name: string) {
  const at = new URL(name.includes('/') ? `assets/places/${name}` : `assets/places/${circle}/pieces/${name}`, new URL(import.meta.env.BASE_URL, document.baseURI)).href, tl = new TextureLoader();
  const [g, colour, relief] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${at}.glb`), tl.loadAsync(`${at}-c.webp`), tl.loadAsync(`${at}-n.webp`)]);
  let near: BufferGeometry | null = null, far: BufferGeometry | null = null; g.scene.traverse(o => { if ((o as Mesh).isMesh) { const own = `${o.name} ${o.parent?.name ?? ''}`; if (/-far/.test(own)) far = plain(o as Mesh); else near = plain(o as Mesh); } });
  if (!near) throw new Error(`${name} has no mesh in it`); for (const t of [colour, relief]) { t.flipY = false; t.anisotropy = 8; } colour.colorSpace = SRGBColorSpace; got.set(name.includes('/pieces/') ? name.slice(name.lastIndexOf('/') + 1) : name, { near, far: far ?? near, colour, relief });
}
/** Behind the loading screen. One that cannot be had is told of, and `has` then says no: draw what stood there before. */
export function fetchPieces(circle: string | undefined, progress: (share: number) => void = () => {}): Promise<void> {
  const names = SETS[circle ?? ''] ?? []; let n = 0; if (!names.length) progress(1);
  return Promise.all(names.map(k => { let p = asked.get(k); if (!p) asked.set(k, p = fetchOne(circle!, k).catch(e => { asked.delete(k); console.warn('piece', k, e); })); return p.then(() => progress(++n / names.length)); })).then(() => thin);
}
export const has = (...names: string[]) => names.every(n => got.has(n));
/** A piece's bare shape, to be cut in another material: about so many triangles of it. */
export function shapeOf(name: string, triangles: number): BufferGeometry {
  const g = got.get(name)!.near.clone(), p = new Float32Array(g.getAttribute('position').array), i = new Uint32Array(g.index!.array); if (!thinner) return got.get(name)!.far.clone();
  const [k] = MeshoptSimplifier.simplify(i, p, 3, triangles * 3, 0.05); g.setIndex(new BufferAttribute(k, 1)); return g;
}
/** How large the piece was made, in metres. */
export const sizeOf = (name: string) => got.get(name)!.near.boundingBox!.getSize(new Vector3());

const looks = new Map<string, MeshStandardNodeMaterial>();
/** `tint` is the level's own light on the stone: a multiplier. `grey`: how much of the picture's own hue is taken out. `foot`: metres of damp and dirt above where it stands. */
export interface Dress { tint?: [number, number, number]; grey?: number; foot?: number; rough?: number; /** Metres to one repeat of a scanned rock's own grain, for a piece that the eye comes close to. It must stand still. */ grain?: number; /** A figure left open somewhere, a hood or a hollow robe: its inside is drawn too, all but black. */ open?: boolean }
export function dress(name: string, d: Dress = {}): MeshStandardNodeMaterial {
  const key = name + JSON.stringify(d), had = looks.get(key); if (had) return had;
  const P = got.get(name)!, m = new MeshStandardNodeMaterial() as A, c = T.texture(P.colour).rgb, r = T.texture(P.relief), lean = r.xy.mul(2).sub(1), up = T.sqrt(T.float(1).sub(lean.dot(lean)).max(0.05)), open = T.attribute('color', 'vec3').x;
  const own = T.mix(c, T.vec3(T.luminance(c)), d.grey ?? 0.3).mul(T.vec3(...(d.tint ?? [1, 1, 1]))), wet = d.foot ? T.smoothstep(d.foot, 0, T.positionGeometry.y) : T.float(0);
  m.colorNode = own.mul(open.mul(0.7).add(0.3)).mul(wet.mul(-0.5).add(1)); m.aoNode = open; m.roughnessNode = T.clamp(r.z.mul(d.rough ?? 1).sub(wet.mul(0.25)), 0.42, 1); m.normalNode = T.normalMap(T.vec3(lean.mul(0.5).add(0.5), up.mul(0.5).add(0.5)), /* these pictures run downward */ T.vec2(1, -1));
  if (d.grain) { // No figure carries what is seen at arm's length. The scan gives that, and is let go again some way off.
    const p = T.positionWorld, w0 = T.normalWorldGeometry.abs().pow(4), w = w0.div(w0.x.add(w0.y).add(w0.z).max(1e-4)), near = T.smoothstep(16, 5, T.positionView.z.negate()), slow = mx_noise_float(p.mul(0.4)).mul(0.5).add(0.5), q = readScan('rock', p, w, slow, d.grain), n = T.cameraWorldMatrix.mul(T.vec4(m.normalNode, 0)).xyz.normalize().toVar(), W = n.add(q.g.sub(n.mul(q.g.dot(n))).mul(near)).normalize();
    m.normalNode = T.cameraViewMatrix.mul(T.vec4(W, 0)).xyz.normalize(); m.colorNode = m.colorNode.mul(T.mix(1, T.luminance(q.c).mul(0.8).add(0.2), near)); m.roughnessNode = T.clamp(m.roughnessNode.mul(T.mix(1, q.r.mul(0.5).add(0.5), near)), 0.42, 1);
  }
  if (d.open) { m.side = 2; m.colorNode = m.colorNode.mul(T.select(T.frontFacing, 1, 0.12)); }
  m.name = `piece:${name}`; looks.set(key, m); return m;
}
const V = new Vector3(), E = new Vector3(), M = new Matrix4();
/** The same piece in many places: two draws however many there are. Each copy is drawn fully only within `reach` metres of its skin. */
export class Copies extends LOD {
  private near: InstancedMesh; private far: InstancedMesh; private at: Matrix4[]; private r: number[]; private reach: number; private was = '';
  constructor(name: string, at: Matrix4[], look: Dress = {}, reach = 20, shadow = true) {
    super(); const P = got.get(name)!, m = dress(name, look); this.at = at; this.reach = reach; this.r = at.map(q => P.near.boundingSphere!.radius * q.getMaxScaleOnAxis());
    const make = (g: BufferGeometry) => { const o = new InstancedMesh(g, m, at.length); at.forEach((q, i) => o.setMatrixAt(i, q)); o.computeBoundingSphere(); o.castShadow = false; o.receiveShadow = true; this.add(o); return o; };
    this.near = make(P.near); this.far = make(P.far); this.near.castShadow = this.far.castShadow = shadow; this.near.count = 0;
  }
  /** three.js calls this for whatever is a LOD, once for each picture that is taken. */
  override update(c: Camera) {
    if (!(c as PerspectiveCamera).isPerspectiveCamera || (c as PerspectiveCamera).fov === 90) return; E.setFromMatrixPosition(c.matrixWorld); let key = ''; const close: number[] = [], off: number[] = [];
    this.at.forEach((q, i) => { const d = V.setFromMatrixPosition(q).distanceTo(E) - this.r[i]!; (d < this.reach ? close : off).push(i); }); key = close.join(); if (key === this.was) return; this.was = key;
    for (const [o, l] of [[this.near, close], [this.far, off]] as const) { l.forEach((i, k) => o.setMatrixAt(k, this.at[i]!)); o.count = l.length; o.visible = l.length > 0; o.instanceMatrix.needsUpdate = true; }
  }
}
/** Stood on a point (its foot, or its top with `hang`), turned, and stretched to a size in metres. */
export function stood(name: string, p: [number, number, number], size: [number, number, number], yaw = 0, hang = false, lean: [number, number] = [0, 0]): Matrix4 {
  const B = got.get(name)!.near.boundingBox!, s = B.getSize(new Vector3()), k = new Vector3(size[0] / s.x, size[1] / s.y, size[2] / s.z), m = new Matrix4().makeTranslation(p[0], p[1], p[2]);
  return m.multiply(M.makeRotationY(yaw)).multiply(new Matrix4().makeRotationX(lean[0])).multiply(new Matrix4().makeRotationZ(lean[1])).multiply(new Matrix4().makeScale(k.x, k.y, k.z)).multiply(new Matrix4().makeTranslation(-(B.min.x + B.max.x) / 2, hang ? -B.max.y : -B.min.y, -(B.min.z + B.max.z) / 2));
}
/** One of a piece that moves about: a plain mesh. */
export const single = (name: string, look: Dress = {}, far = false): Group => { const g = new Group(), P = got.get(name)!, o = new Mesh(far ? P.far : P.near, dress(name, look)); o.receiveShadow = true; o.castShadow = !far; g.add(o); return g; };
/** One form made of several copies set together: the first `full` of them near enough to be looked at, the rest plain. Wears the piece's own `dress`. */
export function joined(name: string, at: Matrix4[], full = at.length): BufferGeometry {
  const P = got.get(name)!; return mergeGeometries(at.map((q, i) => (i < full ? P.near : P.far).clone().applyMatrix4(q)))!;
}
