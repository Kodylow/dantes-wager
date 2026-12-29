import { AnimationMixer, DataTexture, FloatType, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, MeshStandardNodeMaterial, NearestFilter, RGBAFormat, type MeshStandardMaterial, type Node, type SkinnedMesh } from 'three/webgpu';
import { Fn, attribute, cos, dot, floor, fract, int, ivec2, mix, normalLocal, positionGeometry, normalGeometry, sin, textureLoad, uniform, varying, vec3, vec4, float } from 'three/tsl';
import { makeRig, marksOf, type BodyId, type CreatureId } from './index.ts';

/** One of many. `at`: seconds into the clip to begin; left out, everyone gets their own moment. `rate`: 1 is as recorded. `dark`: 0 to 1, how much of their light is gone. */
export interface Soul { x: number; y: number; z: number; clip: string; yaw?: number; size?: number; at?: number; rate?: number; dark?: number }
const FPS = 15;
/** `a+b` is the legs of `a` under the arms and head of `b`: a man who sprints while he beats at the wasps. As many strides as fit one turn of the arms. */
const two = (c: string): [string, string | undefined] => c.split('+') as [string, string | undefined], ARMS = /Shoulder|Arm|Hand|Neck|Head|Index|Middle|Pinky|Ring|Thumb/;
const strides = (c: string, sec: (c: string) => number) => { const [a, b] = two(c); return b ? Math.max(1, Math.round(sec(b) / sec(a))) : 1; };
interface Film { tex: DataTexture; row: Map<string, [number, number]> }
const films = new Map<string, Film>();
/** Every joint of every moment of the clips, in one picture the vertex shader reads. */
function film(body: BodyId | CreatureId, clips: string[]): Film {
  const key = `${body}|${clips.join()}`, had = films.get(key); if (had) return had;
  const rig = makeRig(body); let skin!: SkinnedMesh; rig.root.traverse(o => { if ((o as SkinnedMesh).isSkinnedMesh) skin = o as SkinnedMesh; });
  const sk = skin.skeleton, w = sk.bones.length * 3, row = new Map<string, [number, number]>(), sec = (c: string) => marksOf(c)?.dur ?? rig.clip(c).duration, long = (c: string) => sec(two(c)[0]) * strides(c, sec); let h = 0;
  for (const c of clips) { const n = Math.max(2, Math.round(long(c) * FPS)); row.set(c, [h, n]); h += n + 1; }
  const a = new Float32Array(w * h * 4), m = new Matrix4(), mixer = new AnimationMixer(rig.root);
  for (const c of clips) {
    const [r, n] = row.get(c)!, [legs, arms] = two(c), times = strides(c, sec), parts = [legs, ...arms ? [arms] : []].map((id, k) => { const clip = rig.clip(id).clone(); clip.tracks = clip.tracks.filter(t => t.name !== 'Root.position' && (!arms || ARMS.test(t.name) === (k === 1))); const act = mixer.clipAction(clip); act.play(); return { clip, act, times: k ? 1 : times }; });
    for (let f = 0; f <= n; f++) {
      for (const { clip, act, times } of parts) act.time = Math.min((f / n * times) % 1 || (f && f === n ? 1 : 0), 1 - 1e-4) * clip.duration; mixer.update(0); rig.root.updateMatrixWorld(true);
      sk.bones.forEach((b, i) => { const e = m.multiplyMatrices(b.matrixWorld, sk.boneInverses[i]!).elements; for (let k = 0; k < 3; k++) a.set([e[k]!, e[k + 4]!, e[k + 8]!, e[k + 12]!], ((r + f) * w + i * 3 + k) * 4); });
    }
    for (const { clip, act } of parts) { act.stop(); mixer.uncacheClip(clip); }
  }
  const tex = new DataTexture(a, w, h, RGBAFormat, FloatType); tex.minFilter = tex.magFilter = NearestFilter; tex.needsUpdate = true; const out = { tex, row }; films.set(key, out); return out;
}
type F = Node<'float'>; type V3 = Node<'vec3'>;
/** A body and its clips for a crowd whose places are worked out on the graphics card. `geometry`: share its attributes, do not change it. `stand(row, count, phase)` is where a point of him is and which way it faces, 1 being once through the clip; `rows` gives row and count. `plain`: no in-between moments and two joints a point, for those far off. */
export function filmed(body: BodyId | CreatureId, clips: string[], plain = false) {
  const { tex, row } = film(body, clips); let src!: SkinnedMesh; makeRig(body).root.traverse(x => { if ((x as SkinnedMesh).isSkinnedMesh) src = x as SkinnedMesh; });
  return { geometry: src.geometry, look: src.material as MeshStandardMaterial, rows: clips.map(c => row.get(c)!), seconds: clips.map(c => (row.get(c)![1]) / FPS), stand(at: F, count: F, phase: F): { p: V3; n: V3 } {
    const f = fract(phase).mul(count), a = floor(plain ? f.add(.5) : f), part = f.sub(a), y = int(at.add(a).add(.5)), ji = attribute<'uvec4'>('skinIndex', 'uvec4'), jw = attribute<'vec4'>('skinWeight', 'vec4'), who = plain ? ['x', 'y'] as const : ['x', 'y', 'z', 'w'] as const, all = plain ? jw.x.add(jw.y).max(.01) : float(1);
    const line = (k: number) => { let sum: Node<'vec4'> = vec4(0); for (const c of who) { const x = int(ji[c]).mul(3).add(k), now = textureLoad(tex, ivec2(x, y)); sum = sum.add((plain ? now : mix(now, textureLoad(tex, ivec2(x, y.add(1))), part)).mul(jw[c].div(all))); } return sum.toVar(); }, r = [line(0), line(1), line(2)] as const, p = vec4(positionGeometry, 1), q = vec4(normalGeometry, 0);
    return { p: vec3(dot(r[0], p), dot(r[1], p), dot(r[2], p)), n: vec3(dot(r[0], q), dot(r[1], q), dot(r[2], q)).normalize() };
  } };
}
/** Many bodies that move, in one draw call. The body must be loaded (`prepare`). Close to the camera use `makeRig`: this one has no cloth springs and few triangles. */
export class Crowd {
  readonly souls: Soul[]; readonly mesh: Mesh; private time = uniform(0); private place: InstancedBufferAttribute; private act: InstancedBufferAttribute; private look: InstancedBufferAttribute; private film: Film;
  /** `clips`: name every clip you will ever ask of `move`. */
  constructor(souls: Soul[], o: { body?: BodyId | CreatureId; clips?: string[] } = {}) {
    this.souls = souls; const body = o.body ?? 'shade-far', n = souls.length; this.film = film(body, [...new Set([...souls.map(s => s.clip), ...o.clips ?? []])].sort());
    let src!: SkinnedMesh; makeRig(body).root.traverse(x => { if ((x as SkinnedMesh).isSkinnedMesh) src = x as SkinnedMesh; });
    const g = new InstancedBufferGeometry(); g.instanceCount = n; g.setIndex(src.geometry.index); for (const [k, v] of Object.entries(src.geometry.attributes)) g.setAttribute(k, v as never);
    const add = (k: string) => { const a = new InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute(k, a); return a; }; this.place = add('soulPlace'); this.act = add('soulAct'); this.look = add('soulLook');
    const old = src.material as MeshStandardMaterial, m = new MeshStandardNodeMaterial({ map: old.map, normalMap: old.normalMap, roughnessMap: old.roughnessMap, metalnessMap: old.metalnessMap, alphaTest: old.alphaTest, side: old.side });
    const { tex } = this.film, time = this.time, place = attribute<'vec4'>('soulPlace', 'vec4'), act = attribute<'vec4'>('soulAct', 'vec4'), look = attribute<'vec4'>('soulLook', 'vec4');
    m.positionNode = Fn(() => {
      const f = fract(time.mul(act.w).add(act.z)).mul(act.y), a = floor(f), part = f.sub(a), row = int(act.x.add(a).add(.5)), ji = attribute<'uvec4'>('skinIndex', 'uvec4'), jw = attribute<'vec4'>('skinWeight', 'vec4');
      const line = (k: number) => { const sum = vec4(0).toVar(); for (const c of ['x', 'y', 'z', 'w'] as const) { const x = int(ji[c]).mul(3).add(k); sum.addAssign(mix(textureLoad(tex, ivec2(x, row)), textureLoad(tex, ivec2(x, row.add(1))), part).mul(jw[c])); } return sum; }, r = [line(0), line(1), line(2)] as const;
      const turn = (v: ReturnType<typeof vec3>) => { const c = cos(look.x), s = sin(look.x); return vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))); };
      const p = vec4(positionGeometry, 1), q = vec4(normalGeometry, 0); normalLocal.assign(turn(vec3(dot(r[0], q), dot(r[1], q), dot(r[2], q))).normalize());
      return turn(vec3(dot(r[0], p), dot(r[1], p), dot(r[2], p))).mul(place.w).add(place.xyz);
    })();
    m.aoNode = varying(float(1).sub(look.y)); this.mesh = new Mesh(g, m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.name = 'crowd'; souls.forEach((_, i) => this.move(i, {}));
  }
  /** Changes one of them. Cheap: call it every frame for the ones that walk. */
  move(i: number, to: Partial<Soul>): void {
    const s = Object.assign(this.souls[i]!, to), [row, n] = this.film.row.get(s.clip) ?? (() => { throw new Error(`crowd: name the clip ${s.clip} when you build it`); })(), sec = n / FPS;
    this.place.setXYZW(i, s.x, s.y, s.z, s.size ?? 1); this.act.setXYZW(i, row, n, s.at === undefined ? (i * .61803) % 1 : s.at / sec % 1, (s.rate ?? 1) / sec); this.look.setXYZW(i, s.yaw ?? 0, s.dark ?? 0, 0, 0); this.place.needsUpdate = this.act.needsUpdate = this.look.needsUpdate = true;
  }
  update(seconds: number): void { this.time.value = seconds; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); }
}
/** Metres a second at which the feet of a walking clip do not slide. */
export const paceOf = (clip: string): number => { const m = marksOf(clip); return m ? Math.hypot(m.travel[0], m.travel[2]) / m.dur : 0; };
