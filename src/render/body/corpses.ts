import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, Vector3, Vector4, type Camera, type Material, type Object3D, type Scene, type SkinnedMesh } from 'three/webgpu';
import { attribute, float, int, materialMetalness, materialRoughness, output, positionGeometry, texture, uniform, uniformArray, uv, varying, vec3, vec4 } from 'three/tsl';
import type { V3 } from '../../sim/types.ts';
import { SUN } from './shade.ts';
import { bloodied, FIGURE, TEE, type Gore } from './sever.ts';

/** How many of the dead may lie about at once, of any make, and how many of one make. */
export const LYING = 24; /** Nobody is taken before he has lain this long, unless there are this many. */ const REST = 12, MOST = 34, SLOTS = 20, CELL = 0.017, SINK = 2.2, DEEP = 0.55;
/** One recorded make of body, thinned, with room for `SLOTS` of its dead in one mesh. */
interface Field { mesh: Mesh; geo: BufferGeometry; n: number; /** Which vertex of the living body gives the place of each, and which its normal and picture. */ place: Uint32Array; own: Uint32Array; rows: Vector4[]; free: number[]; /** The thinned body's own index, and whose is each block of the mesh's. */ tris: Uint32Array; blocks: number[]; /** Place, turn, joints and shares of each vertex, read out of the file's own packing once. */ from: { p: Float32Array; n: Float32Array; pj: Uint16Array; pw: Float32Array; nj: Uint16Array; nw: Float32Array }; pose: Float32Array }
interface Laid { field: Field; slot: number; p: V3; t: number; /** Seconds it has been going into the ground, or -1. */ sink: number; swords: [InstancedMesh, number, Matrix4][]; ends: Matrix4[] }
const m1 = new Matrix4(), m2 = new Matrix4(), v = new Vector3();

/** Which vertices a thinned body keeps. Those within a finger's breadth are drawn to one place, but each keeps its own part of the picture, so no seam opens. */
export function thin(grain: ArrayLike<number>, uvs: ArrayLike<number>, index: ArrayLike<number>, cell = CELL) {
  const cells = new Map<string, number>(), keys = new Map<string, number>(), to = new Uint32Array(grain.length / 3), place: number[] = [], own: number[] = [], out: number[] = [];
  for (let i = 0; i < to.length; i++) { const c = `${Math.round(grain[i * 3] / cell)},${Math.round(grain[i * 3 + 1] / cell)},${Math.round(grain[i * 3 + 2] / cell)}`; let r = cells.get(c); if (r === undefined) cells.set(c, r = i); const k = `${c}|${Math.round(uvs[i * 2] * 24)},${Math.round(uvs[i * 2 + 1] * 24)}`; let w = keys.get(k); if (w === undefined) { keys.set(k, w = place.length); place.push(r); own.push(i); } to[i] = w; }
  for (let i = 0; i < index.length; i += 3) { const a = to[index[i]], b = to[index[i + 1]], c = to[index[i + 2]]; if (place[a] !== place[b] && place[b] !== place[c] && place[a] !== place[c]) out.push(a, b, c); }
  return { place: Uint32Array.from(place), own: Uint32Array.from(own), index: out };
}
/** The dead who have come to rest. Each is set down once, as it lies, in one mesh with all the others of its make: one draw for them all, no bones, and the body it had is free for whoever comes next. */
export class Corpses {
  private scene: Scene; private fields = new Map<BufferGeometry, Field>(); private swords = new Map<BufferGeometry, { mesh: InstancedMesh; free: number[] }>(); private all: Laid[] = []; private cam: Camera | null = null; private warm = 4;
  constructor(scene: Scene) { this.scene = scene; }
  get count() { return this.all.length; } set hidden(on: boolean) { for (const f of this.fields.values()) f.mesh.visible = !on && (this.warm > 0 || f.free.length < SLOTS); for (const s of this.swords.values()) s.mesh.visible = !on && (this.warm > 0 || s.free.length < MOST); }
  can(mesh: SkinnedMesh) { return this.fields.has(mesh.geometry); }
  /** At load, once for each make. */
  ready(mesh: SkinnedMesh, blade: Object3D | null) {
    const g = mesh.geometry, gr = g.getAttribute('grain'), t = g.getAttribute('uv'); if (blade) blade.traverse(o => { const w = o as Mesh; if (!w.isMesh || w.name === 'stand-in' || this.swords.has(w.geometry)) return; const s = new InstancedMesh(w.geometry, w.material as Material, MOST); m1.makeScale(0, 0, 0); for (let i = 0; i < MOST; i++) s.setMatrixAt(i, m1); s.frustumCulled = false; s.castShadow = false; s.receiveShadow = true; this.scene.add(s); this.swords.set(w.geometry, { mesh: s, free: Array.from({ length: MOST }, (_, i) => i) }); });
    // A body of several skins stays a body of its own: one field has one skin.
    if (Array.isArray(mesh.material) || this.fields.has(g) || !gr || !t || !g.index || !mesh.skeleton.bones.some(b => b.name === 'Neck2')) return;
    const uvs = Float32Array.from({ length: t.count * 2 }, (_, i) => i % 2 ? t.getY(i >> 1) : t.getX(i >> 1)), cut = thin(gr.array, uvs, g.index.array), n = cut.own.length, geo = new BufferGeometry(), N = n * SLOTS, U = new Float32Array(N * 2), G = new Float32Array(N * 3), W = new Float32Array(N), ix = new Uint32Array(cut.index.length * SLOTS), tris = Uint32Array.from(cut.index);
    for (let s = 0; s < SLOTS; s++) { for (let i = 0; i < n; i++) { const o = cut.own[i], q = s * n + i; U[q * 2] = uvs[o * 2]; U[q * 2 + 1] = uvs[o * 2 + 1]; G[q * 3] = gr.getX(o); G[q * 3 + 1] = gr.getY(o); G[q * 3 + 2] = gr.getZ(o); W[q] = s; } }
    for (const [name, size] of [['position', 3], ['normal', 3]] as const) geo.setAttribute(name, new BufferAttribute(new Float32Array(N * size), size).setUsage(DynamicDrawUsage)); geo.setAttribute('uv', new BufferAttribute(U, 2)); geo.setAttribute('grain', new BufferAttribute(G, 3)); geo.setAttribute('slot', new BufferAttribute(W, 1)); geo.setIndex(new BufferAttribute(ix, 1).setUsage(DynamicDrawUsage)); geo.setDrawRange(0, 0);
    const rows = Array.from({ length: SLOTS * 4 }, (_, i) => new Vector4(0, 0, 0, i % 4 ? 0 : 1e3)), body = new Mesh(geo, laid(mesh.material as MeshStandardNodeMaterial, rows)); body.frustumCulled = false; body.castShadow = false; body.receiveShadow = true; body.onBeforeRender = (_r, _s, c) => { if ((c as { isPerspectiveCamera?: boolean }).isPerspectiveCamera) this.cam = c; }; this.scene.add(body);
    // The lamps would draw the whole heap six times each for their shadows. Only the sun throws one: it alone sees this twin, on a layer of its own.
    const twin = new Mesh(geo, body.material); twin.layers.set(SUN); twin.castShadow = true; twin.frustumCulled = false; body.add(twin);
    this.fields.set(g, { mesh: body, geo, n, place: cut.place, own: cut.own, rows, tris, blocks: [], from: unpack(g, cut.place, cut.own), pose: new Float32Array(mesh.skeleton.bones.length * 16), free: Array.from({ length: SLOTS }, (_, i) => i) });
  }
  /** Writes one block of the index: the body in `slot`. Only the blocks in use are drawn. */
  private block(f: Field, at: number, slot: number) { const ix = f.geo.index!, a = ix.array as Uint32Array, n = f.tris.length, o = at * n, by = slot * f.n; for (let i = 0; i < n; i++) a[o + i] = f.tris[i] + by; f.blocks[at] = slot; ix.addUpdateRange(o, n); ix.needsUpdate = true; f.geo.setDrawRange(0, f.blocks.length * n); }
  /** Sets one down just as it is drawn now. `ends`: the raw ends of what was cut, in the world. False when it is of a make that cannot be. */
  lay(mesh: SkinnedMesh, blade: Object3D | null, own: Gore, p: V3, ends: Matrix4[]): boolean {
    const f = this.fields.get(mesh.geometry); if (!f) return false; if (!f.free.length) this.drop(this.worst(q => q.field === f)!); const slot = f.free.pop()!, bones = mesh.skeleton.bones, at = f.geo.getAttribute('position') as BufferAttribute, nn = f.geo.getAttribute('normal') as BufferAttribute, A = at.array as Float32Array, B = nn.array as Float32Array, E = f.pose, { p: P, n: M, pj, pw, nj, nw } = f.from;
    mesh.updateWorldMatrix(true, false); bones[0].updateWorldMatrix(true, true); bones.forEach((b, i) => { m2.multiplyMatrices(b.matrixWorld, mesh.skeleton.boneInverses[i]).multiply(mesh.bindMatrix).toArray(E, i * 16); });
    for (let i = 0; i < f.n; i++) {
      const o = (slot * f.n + i) * 3, c = i * 3; let x = P[c], y = P[c + 1], z = P[c + 2], X = 0, Y = 0, Z = 0; for (let k = i * 4, l = k + 4; k < l; k++) { const s = pw[k]; if (s === 0) continue; const e = pj[k] * 16; X += s * (E[e] * x + E[e + 4] * y + E[e + 8] * z + E[e + 12]); Y += s * (E[e + 1] * x + E[e + 5] * y + E[e + 9] * z + E[e + 13]); Z += s * (E[e + 2] * x + E[e + 6] * y + E[e + 10] * z + E[e + 14]); } A[o] = X; A[o + 1] = Y; A[o + 2] = Z;
      x = M[c]; y = M[c + 1]; z = M[c + 2]; X = Y = Z = 0; for (let k = i * 4, l = k + 4; k < l; k++) { const s = nw[k]; if (s === 0) continue; const e = nj[k] * 16; X += s * (E[e] * x + E[e + 4] * y + E[e + 8] * z); Y += s * (E[e + 1] * x + E[e + 5] * y + E[e + 9] * z); Z += s * (E[e + 2] * x + E[e + 6] * y + E[e + 10] * z); } const l = Math.sqrt(X * X + Y * Y + Z * Z) || 1; B[o] = X / l; B[o + 1] = Y / l; B[o + 2] = Z / l;
    }
    for (const q of [at, nn]) { q.addUpdateRange(slot * f.n * 3, f.n * 3); q.needsUpdate = true; } const L = own.lost, r = slot * 4; f.rows[r].set(L[0], L[1], L[2], 0); f.rows[r + 1].set(L[3], L[4], L[5], 1); f.rows[r + 2].copy(own.wound); f.rows[r + 3].set(own.soak, own.wet, own.cuts.waist, own.cuts.tilt ?? 0.32);
    this.block(f, f.blocks.length, slot); const swords: Laid['swords'] = []; if (blade?.visible) blade.traverse(o => { const s = this.swords.get((o as Mesh).geometry); if (!s?.free.length || !o.visible) return; o.updateWorldMatrix(true, false); const i = s.free.pop()!; s.mesh.setMatrixAt(i, o.matrixWorld); s.mesh.instanceMatrix.needsUpdate = true; swords.push([s.mesh, i, o.matrixWorld.clone()]); });
    this.all.push({ field: f, slot, p: { ...p }, t: 0, sink: -1, swords, ends }); return true;
  }
  /** Whether the lens is on this place. */
  seen(p: V3) { if (!this.cam) return true; v.set(p.x, p.y + 0.3, p.z).project(this.cam); return v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.25; }
  /** How little one would be missed: old, far, and best of all behind the lens. */
  weight(p: V3, t: number) { return t + (this.cam ? Math.hypot(p.x - this.cam.position.x, p.z - this.cam.position.z) : 0) * 0.8 + (this.seen(p) ? 0 : 60) - (t < REST ? 200 : 0); }
  private worst(ok: (q: Laid) => boolean = () => true) { let w: Laid | null = null, most = -1e9; for (const q of this.all) if (q.sink < 0 && ok(q) || q.sink >= 0 && ok(q) && !w) { const k = this.weight(q.p, q.t) + (q.sink >= 0 ? 100 : 0); if (k > most) { most = k; w = q; } } return w; }
  /** `others`: how many lie about that are not kept here. */
  update(dt: number, others: number) {
    if (this.warm > 0) this.warm--; const staying = this.all.filter(q => q.sink < 0).length + others; if (staying > LYING && staying > others) { const q = this.worst(x => x.sink < 0); if (q && (q.t > REST || staying > MOST)) { if (this.seen(q.p)) q.sink = 0; else this.drop(q); } }
    for (const q of [...this.all]) {
      q.t += dt; const R = q.field.rows, r = q.slot * 4; R[r + 3].y = Math.max(0.12, R[r + 3].y - dt * 0.035); if (q.sink < 0) continue;
      // It goes into the ground slowly at first, and darkens as it goes.
      q.sink += dt; const u = Math.min(1, q.sink / SINK), y = DEEP * u * u; if (u >= 1) { this.drop(q); continue; } R[r].w = y; R[r + 1].w = 1 - u; for (const [s, i, m] of q.swords) { m1.copy(m); m1.elements[13] -= y; s.setMatrixAt(i, m1); s.instanceMatrix.needsUpdate = true; }
    }
    this.hidden = false;
  }
  /** The raw ends that still show, for whoever draws them. */
  ends(put: (m: Matrix4) => void) { for (const q of this.all) if (q.ends.length) { const y = q.field.rows[q.slot * 4].w; for (const m of q.ends) { m1.copy(m); m1.elements[13] -= y; put(m1); } } }
  private drop(q: Laid) { q.field.rows[q.slot * 4].w = 1e3; q.field.free.push(q.slot); const F = q.field, at = F.blocks.indexOf(q.slot), last = F.blocks.pop()!; if (at < F.blocks.length) this.block(F, at, last); else F.geo.setDrawRange(0, F.blocks.length * F.tris.length); for (const [s, i] of q.swords) { s.setMatrixAt(i, m1.makeScale(0, 0, 0)); s.instanceMatrix.needsUpdate = true; this.swords.get(s.geometry)!.free.push(i); } this.all.splice(this.all.indexOf(q), 1); }
  clear() { while (this.all.length) this.drop(this.all[0]); }
  dispose() { for (const f of this.fields.values()) { this.scene.remove(f.mesh); f.geo.dispose(); (f.mesh.material as Material).dispose(); } for (const s of this.swords.values()) { this.scene.remove(s.mesh); s.mesh.dispose(); } }
}
function unpack(g: BufferGeometry, place: Uint32Array, own: Uint32Array): Field['from'] {
  const n = own.length, three = (name: string, ids: Uint32Array) => { const a = g.getAttribute(name), o = new Float32Array(n * 3); ids.forEach((v, i) => { o[i * 3] = a.getX(v); o[i * 3 + 1] = a.getY(v); o[i * 3 + 2] = a.getZ(v); }); return o; }, four = <A extends Float32Array | Uint16Array>(name: string, ids: Uint32Array, o: A): A => { const a = g.getAttribute(name); ids.forEach((v, i) => { o[i * 4] = a.getX(v); o[i * 4 + 1] = a.getY(v); o[i * 4 + 2] = a.getZ(v); o[i * 4 + 3] = a.getW(v); }); return o; };
  return { p: three('position', place), n: three('normal', own), pj: four('skinIndex', place, new Uint16Array(n * 4)), pw: four('skinWeight', place, new Float32Array(n * 4)), nj: four('skinIndex', own, new Uint16Array(n * 4)), nw: four('skinWeight', own, new Float32Array(n * 4)) };
}
/** The same skin, dead: what it lost and how it bled is read from a row for each body, and nothing on it gives light. */
function laid(src: MeshStandardNodeMaterial, rows: Vector4[]) {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }); m.map = src.map; m.normalMap = src.normalMap; m.normalScale.copy(src.normalScale); m.roughnessMap = src.roughnessMap; m.metalnessMap = src.metalnessMap; m.roughness = src.roughness; m.metalness = src.metalness; m.envMapIntensity = src.envMapIntensity;
  const all = uniformArray(rows, 'vec4'), slot = int(attribute<'float'>('slot', 'float').add(0.5)).mul(4), row = (i: number) => all.element(slot.add(i)) as unknown as ReturnType<typeof vec4>, a = varying(row(0)), b = varying(row(1)), w = varying(row(2)), h = varying(row(3)), g = attribute<'vec3'>('grain', 'vec3'), cut = bloodied(g, false, { A: a.xyz, L: b.xyz, C: vec4(float(TEE.neck), h.z, float(TEE.leg), float(TEE.axis)) as never, N: vec4(float(TEE.along[0]), float(TEE.along[1]), float(TEE.arm), h.w) as never, W: w, H: vec3(0, h.x, h.y) }), skin = src.map ? texture(src.map, uv()) : vec4(1);
  m.positionNode = positionGeometry.sub(vec3(0, row(0).w, 0)); m.maskNode = cut.here; m.maskShadowNode = cut.here; m.colorNode = vec4(cut.colour(skin.rgb.mul(uniform(src.color)) as never).mul(b.w.mul(0.92).add(0.08)), 1); m.roughnessNode = cut.rough(materialRoughness as never); m.metalnessNode = cut.metal(materialMetalness as never); m.outputNode = vec4(output.rgb, float(FIGURE)); return m;
}
