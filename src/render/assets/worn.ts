import { BufferAttribute, BufferGeometry, DataTexture, FloatType, Matrix3, Matrix4, Mesh, MeshStandardNodeMaterial, NearestFilter, NoColorSpace, RepeatWrapping, RGBAFormat, Sphere, SRGBColorSpace, TextureLoader, Vector3, type Object3D, type Texture } from 'three/webgpu';
import { mix, float, attribute, cross, Fn, faceDirection, int, ivec2, normalLocal, smoothstep, texture, textureLoad, transformNormalToView, uv, varyingProperty, vec2, vec3, vec4 } from 'three/tsl';
import { Drape, type Cut, type Rod } from './drape.ts';

/** Clothes that are pieces of their own: Dante's hood and cloak. tools/cloth cuts, hangs and paints them; drape.ts moves a coarse grid of each; here a fine skin is laid over the grids on the card, with its creases, its rolled hems and its weave. All of it is one mesh. */
interface Piece { name: string; rows: number; cols: number; bones: string[]; inv: number[][]; flip: number; at: number; weights: number; hold: number; leash: number; along: number; down: number; cross: number; back: number; sewn: boolean; behind: number; stiff: number; air: number; patch?: number[][]; /** What the whole width and height of its picture measure on it, in metres. */ sheet: [number, number] }
interface Plan { garments: Piece[]; rods: { a: string; pa: number[]; b: string; pb: number[]; r: number }[]; verts: number; count: number; tris: number; floats: number; tuck?: { lo: number[]; h: number; n: number[]; unit: number }; /** How wide one repeat of the close detail is, in metres, and whether its down catches the light, as wool's does. */ fine: number; wool: number }
export interface Cloth { plan: Plan; tuck: Int8Array; data: Float32Array; geometry: BufferGeometry; maps: { colour: Texture; normal: Texture; feel: Texture; wool: Texture }; /** Another colour than the one it was painted in. */ dye?: readonly [number, number, number] }
const WIDE = 14;
/** `kin`: the cloth whose close weave this one shares. */
export async function fetchCloth(url: string, kin = url): Promise<Cloth> {
  const L = new TextureLoader(), pic = async (n: string, s = false, from = url) => { const t = await L.loadAsync(`${from}-${n}.webp`); t.flipY = false; t.colorSpace = s ? SRGBColorSpace : NoColorSpace; t.anisotropy = 8; return t; };
  const [plan, bin, colour, normal, feel, wool] = await Promise.all([fetch(url + '.json').then(r => r.json() as Promise<Plan>), fetch(url + '.bin').then(r => r.arrayBuffer()), pic('colour', true), pic('normal'), pic('feel'), pic('wool', false, kin)]);
  wool.wrapS = wool.wrapT = RepeatWrapping; const data = new Float32Array(bin, 0, plan.floats), v = data.subarray(plan.verts, plan.verts + plan.count * WIDE), g = new BufferGeometry(), pick = (from: number, n: number) => { const o = new Float32Array(plan.count * n); for (let i = 0; i < plan.count; i++) for (let k = 0; k < n; k++) o[i * n + k] = v[i * WIDE + from + k]!; return new BufferAttribute(o, n); };
  { const lot = new Float32Array(plan.count * 4); let row = 0; const from = plan.garments.map(p => { const o = row; row += p.rows + 2; return [o, p.cols - 2, p.rows - 2, p.flip]; }); for (let i = 0; i < plan.count; i++) lot.set(from[v[i * WIDE + 2]!]!, i * 4); g.setAttribute('lot', new BufferAttribute(lot, 4)); /* Which garment, and so which part of the picture of points, each corner belongs to: its first row, its last whole square both ways, which side is out. */ }
  g.setAttribute('at', pick(0, 3)); g.setAttribute('off', pick(3, 3)); g.setAttribute('normal', pick(6, 3)); g.setAttribute('uv', pick(9, 2)); g.setAttribute('position', pick(11, 3)); g.setAttribute('grain', pick(11, 3)); g.setIndex(new BufferAttribute(new Uint16Array(bin, plan.floats * 4, plan.tris * 3), 1)); g.boundingSphere = new Sphere(new Vector3(0, 1, 0), 2.6);
  { const mm = new Float32Array(plan.count * 2); for (let i = 0; i < plan.count; i++) { const s = plan.garments[v[i * WIDE + 2]!]!.sheet; mm[i * 2] = v[i * WIDE + 9]! * s[0]; mm[i * 2 + 1] = v[i * WIDE + 10]! * s[1]; } g.setAttribute('metres', new BufferAttribute(mm, 2)); }
  return { plan, tuck: new Int8Array(bin, plan.floats * 4 + plan.tris * 6), data, geometry: g, maps: { colour, normal, feel, wool } };
}
/** Draws his armour in a little wherever these clothes lie on it, so that no steel comes through them when he bends. `rest`: each point of the body at rest, in metres; `bind`: from the file's units to that. */
export function tuckIn(g: BufferGeometry, rest: BufferAttribute, bind: Matrix4, { plan, tuck }: Cloth) {
  if (g.userData.tucked || !plan.tuck) return; const { lo, h, n, unit } = plan.tuck; g.userData.tucked = true; const p = g.getAttribute('position'), back = new Matrix3().setFromMatrix4(bind).invert(), d = new Vector3(), a = new Vector3(), [X, Y, Z] = n as [number, number, number];
  for (let i = 0; i < p.count; i++) {
    const x = (rest.getX(i) - lo[0]!) / h, y = (rest.getY(i) - lo[1]!) / h, z = (rest.getZ(i) - lo[2]!) / h, u = Math.floor(x), v = Math.floor(y), w = Math.floor(z); if (u < 0 || v < 0 || w < 0 || u > X - 2 || v > Y - 2 || w > Z - 2) continue; d.set(0, 0, 0);
    for (let c = 0; c < 8; c++) { const e = c & 1, f = c >> 1 & 1, k = c >> 2, s = (e ? x - u : 1 - x + u) * (f ? y - v : 1 - y + v) * (k ? z - w : 1 - z + w) * unit, q = (((u + e) * Y + v + f) * Z + w + k) * 3; d.x += tuck[q]! * s; d.y += tuck[q + 1]! * s; d.z += tuck[q + 2]! * s; }
    if (d.lengthSq() < 1e-8) continue; a.copy(d).applyMatrix3(back); p.setXYZ(i, p.getX(i) + a.x, p.getY(i) + a.y, p.getZ(i) + a.z);
  } p.needsUpdate = true;
}
/** The back of his neck is always under the hood, and would come through it when he looks up: it is left out. */
export function nape(g: BufferGeometry) {
  if (g.userData.nape || !g.index) return; g.userData.nape = true; const at = g.getAttribute('grain'), ix = g.index, keep: number[] = [], back = (i: number) => at.getZ(i) > 0.05 && at.getY(i) < 1.6;
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (!(back(a) && back(b) && back(c))) keep.push(a, b, c); } g.setIndex(keep);
}
const M = new Matrix4(), I = new Matrix4(), S = new Matrix4(), V = new Vector3();
interface Hung { p: Piece; bones: Object3D[]; inv: Matrix4[]; now: Matrix4[]; w: Float32Array; at: Float32Array; drape: Drape; row: number; /** How many of its rows are kept near where his bones have them. */ bound: number }
export class Worn {
  readonly mesh: Mesh; private root: Object3D; private hung: Hung[] = []; private rods: { a: Object3D; pa: Vector3; b: Object3D; pb: Vector3; rod: Rod }[] = []; private map: Float32Array; private wide: number; private tex: DataTexture; private from = new Vector3(); private wind = new Vector3();
  constructor(c: Cloth, root: Object3D) {
    this.root = root; const { plan, data } = c, bone = (n: string) => { const o = root.getObjectByName(n); if (!o) throw new Error(`cloth: no bone ${n}`); return o; }, cut = (at: number, n: number) => data.subarray(at, at + n); this.wide = Math.max(...plan.garments.map(g => g.cols)) + 2; let row = 0;
    for (const p of plan.garments) {
      const n = p.rows * p.cols, spec: Cut = { rows: p.rows, cols: p.cols, sewn: p.sewn, behind: p.behind, stiff: p.stiff, air: p.air, calm: p.behind < 0.1, patch: p.patch, at: cut(p.at, n * 3), hold: cut(p.hold, n), leash: cut(p.leash, n), along: cut(p.along, p.rows * (p.cols - 1)), down: cut(p.down, (p.rows - 1) * p.cols), cross: cut(p.cross, (p.rows - 1) * (p.cols - 1)), back: cut(p.back, (p.rows - 1) * (p.cols - 1)) };
      this.hung.push({ p, bones: p.bones.map(bone), inv: p.inv.map(e => new Matrix4().fromArray(e)), now: p.bones.map(() => new Matrix4()), w: cut(p.weights, n * p.bones.length), at: spec.at, drape: new Drape(spec), row, bound: spec.leash.reduce((m, l, i) => l < 9 ? Math.floor(i / p.cols) + 1 : m, 0) }); row += p.rows + 2;
    }
    for (const r of plan.rods) this.rods.push({ a: bone(r.a), pa: new Vector3(...r.pa), b: bone(r.b), pb: new Vector3(...r.pb), rod: { ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, r: r.r } });
    this.map = new Float32Array(this.wide * row * 4); this.tex = new DataTexture(this.map, this.wide, row, RGBAFormat, FloatType); this.tex.minFilter = this.tex.magFilter = NearestFilter; this.tex.generateMipmaps = false;
    this.mesh = new Mesh(c.geometry); this.mesh.name = 'worn'; this.mesh.userData.cloth = { tex: this.tex }; this.mesh.castShadow = this.mesh.receiveShadow = true; root.add(this.mesh);
  }
  reset() { for (const h of this.hung) h.drape.reset(); }
  /** The bones must stand where they are to be seen. */
  update(dt: number, wind: Vector3, floor = -1e9) {
    const R = this.root; R.getWorldPosition(V); if (V.distanceTo(this.from) > 3) this.reset(); this.from.copy(V); const s = 1 / R.matrixWorld.getMaxScaleOnAxis(); S.makeScale(s, s, s);
    for (const r of this.rods) { const c = r.rod; V.copy(r.pa).applyMatrix4(r.a.matrixWorld).multiplyScalar(s); c.ax = V.x; c.ay = V.y; c.az = V.z; V.copy(r.pb).applyMatrix4(r.b.matrixWorld).multiplyScalar(s); c.bx = V.x; c.by = V.y; c.bz = V.z; }
    I.multiplyMatrices(S, R.matrixWorld).invert(); this.wind.copy(wind).multiplyScalar(s);
    for (const h of this.hung) {
      const B = h.bones.length, { goal, out, p } = h.drape, X = h.p.cols, A = h.at; h.bones.forEach((b, i) => h.now[i]!.multiplyMatrices(M.multiplyMatrices(S, b.matrixWorld), h.inv[i]!)); const E = h.now.map(m => m.elements);
      for (let i = 0; i < h.drape.n; i++) { const q = i * 3, ax = A[q]!, ay = A[q + 1]!, az = A[q + 2]!; let x = 0, y = 0, z = 0; for (let b = 0; b < B; b++) { const w = h.w[i * B + b]!; if (w < 1e-4) continue; const e = E[b]!; x += w * (e[0]! * ax + e[4]! * ay + e[8]! * az + e[12]!); y += w * (e[1]! * ax + e[5]! * ay + e[9]! * az + e[13]!); z += w * (e[2]! * ax + e[6]! * ay + e[10]! * az + e[14]!); } goal[q] = x; goal[q + 1] = y; goal[q + 2] = z; }
      const free = /* not sewn to him all over, as the hood is */ h.p.behind >= 0.1; this.outward(goal, out, h.bound, X, h.p.flip, free ? 4 : 1); h.drape.update(dt, this.wind, free ? this.rods.map(r => r.rod) : [], floor * s, free ? 2 : 1); this.lay(h, p, I.elements);
    }
    this.tex.needsUpdate = true;
  }
  private outward(p: Float64Array, o: Float64Array, Y: number, X: number, f: number, wide: number) { for (let r = 0; r < Y; r++) for (let c = 0; c < X; c++) { const l = (r * X + Math.max(0, c - wide)) * 3, e = (r * X + Math.min(X - 1, c + wide)) * 3, u = (Math.max(0, r - 1) * X + c) * 3, d = (Math.min(Y - 1, r + 1) * X + c) * 3, ax = p[e]! - p[l]!, ay = p[e + 1]! - p[l + 1]!, az = p[e + 2]! - p[l + 2]!, bx = p[d]! - p[u]!, by = p[d + 1]! - p[u + 1]!, bz = p[d + 2]! - p[u + 2]!, x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, m = f / (Math.hypot(x, y, z) || 1), q = (r * X + c) * 3; o[q] = x * m; o[q + 1] = y * m; o[q + 2] = z * m; } }
  /** Into the picture that the card reads, in his own frame, with a rim of points past each edge, and how deep in a fold each lies. */
  private lay(h: Hung, p: Float64Array, e: number[]) {
    const { rows: Y, cols: X, flip } = h.p, W = this.wide, T = this.map, o = h.row + 1;
    for (let r = 0; r < Y; r++) for (let c = 0; c < X; c++) { const q = (r * X + c) * 3, k = ((o + r) * W + c + 1) * 4, x = p[q]!, y = p[q + 1]!, z = p[q + 2]!; T[k] = e[0]! * x + e[4]! * y + e[8]! * z + e[12]!; T[k + 1] = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!; T[k + 2] = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!; }
    for (let r = 0; r < Y; r++) for (let c = 0; c < X; c++) {
      const k = ((o + r) * W + c + 1) * 4, l = c > 1 ? k - 8 : k, g = c < X - 2 ? k + 8 : k, u = r ? k - W * 4 : k, d = r < Y - 1 ? k + W * 4 : k, ax = T[g]! - T[l]!, ay = T[g + 1]! - T[l + 1]!, az = T[g + 2]! - T[l + 2]!, bx = T[d]! - T[u]!, by = T[d + 1]! - T[u + 1]!, bz = T[d + 2]! - T[u + 2]!, nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, m = flip / (Math.hypot(nx, ny, nz) || 1);
      T[k + 3] = l === k || g === k ? 0 : ((T[l]! + T[g]!) / 2 - T[k]!) * nx * m + ((T[l + 1]! + T[g + 1]!) / 2 - T[k + 1]!) * ny * m + ((T[l + 2]! + T[g + 2]!) / 2 - T[k + 2]!) * nz * m;
    }
    const past = (to: number, a: number, b: number) => { for (let i = 0; i < 3; i++) T[to + i] = 2 * T[a + i]! - T[b + i]!; T[to + 3] = T[a + 3]!; }, at = (r: number, c: number) => ((o + r) * W + c + 1) * 4;
    for (let r = 0; r < Y; r++) { past(at(r, -1), at(r, 0), at(r, 1)); past(at(r, X), at(r, X - 1), at(r, X - 2)); } for (let c = -1; c <= X; c++) { past(at(-1, c), at(0, c), at(1, c)); past(at(Y, c), at(Y - 1, c), at(Y - 2, c)); }
  }
}
/** What the skin's own shader needs of the cloth: where each corner is, and how each spot of it leans, shines and is shaded. `m` gets its place in the world from the grids. */
export function weave(m: MeshStandardNodeMaterial, mesh: Mesh, { maps, plan }: Cloth) {
  m.metalness = 0.45; const { tex } = mesh.userData.cloth as { tex: DataTexture }, /* WebGPU hands on sixteen things from a corner to its pixels and no more: with a seventeenth the whole picture is thrown away. So the depth rides with one of the ways, and the third way is worked out from the other two. */ way = varyingProperty('vec4', 'clothT'), N = varyingProperty('vec3', 'clothN');
  m.positionNode = Fn(() => {
    const at = attribute<'vec3'>('at', 'vec3'), off = attribute<'vec3'>('off', 'vec3'), nor = attribute<'vec3'>('normal', 'vec3'), lot = attribute<'vec4'>('lot', 'vec4'), base = int(lot.x.add(0.5)).toVar(), f = lot.w, max = lot.yz, i = at.xy.floor().clamp(vec2(0), max).toVar(), t = at.xy.sub(i).toVar(), t2 = t.mul(t), t3 = t2.mul(t);
    const w = [t.mul(-0.5).add(t2).sub(t3.mul(0.5)), t2.mul(-2.5).add(t3.mul(1.5)).add(1), t.mul(0.5).add(t2.mul(2)).sub(t3.mul(1.5)), t2.mul(-0.5).add(t3.mul(0.5))].map(q => q.toVar()), d = [t.mul(2).sub(t2.mul(1.5)).sub(0.5), t.mul(-5).add(t2.mul(4.5)), t.mul(4).sub(t2.mul(4.5)).add(0.5), t.negate().add(t2.mul(1.5))].map(q => q.toVar()), P = vec4(0).toVar(), U = vec3(0).toVar(), D = vec3(0).toVar(), c = ivec2(i).toVar();
    for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) { const s = textureLoad(tex, ivec2(c.x.add(q), c.y.add(r).add(base))).toVar(); P.addAssign(s.mul(w[q]!.x).mul(w[r]!.y)); U.addAssign(s.xyz.mul(d[q]!.x).mul(w[r]!.y)); D.addAssign(s.xyz.mul(w[q]!.x).mul(d[r]!.y)); }
    const u = U.normalize().toVar(), n = cross(u, D).normalize().mul(f).toVar(), b = cross(n, u).toVar(), lie = u.mul(nor.x).add(b.mul(nor.y)).add(n.mul(nor.z)).normalize().toVar(), along = u.sub(lie.mul(u.dot(lie))).normalize().toVar(); normalLocal.assign(lie); way.assign(vec4(transformNormalToView(along), P.w)); N.assign(transformNormalToView(lie));
    return P.xyz.add(u.mul(off.x)).add(b.mul(off.y)).add(n.mul(off.z));
  })();
  const T = way.xyz, deep = way.w, B = cross(N, T), p = uv(), n = texture(maps.normal, p).xyz.mul(2).sub(1), k = texture(maps.wool, attribute<'vec2'>('metres', 'vec2').div(plan.fine)), gold = texture(maps.feel, p).b, lean = k.xy.mul(2).sub(1).mul(0.85).mul(gold.oneMinus()), q = vec3(n.xy.add(lean), n.z).normalize(), side = faceDirection;
  const face = T.mul(q.x).add(B.mul(q.y)).add(N.mul(q.z)).normalize().mul(side);
  return { normal: face, /** Fibres swallow nearly all of what a smooth skin would throw back: with more, a low sun draws a bright line down every fold. */ dull: mix(float(plan.wool ? 0.08 : 0.4), float(0.5), gold), rough: texture(maps.feel, p).g.add(gold.mul(0.32)).add(k.z.sub(0.5).mul(0.3)).clamp(0.3, 1), wool: gold.oneMinus().mul(plan.wool), deep: smoothstep(0.034, -0.004, deep.mul(side)).mul(0.62).add(0.38).mul(k.w.mul(0.5).add(0.5)).mul(/* Old gold thread, rubbed dull. */ gold.mul(-0.55).add(1)) };
}
