import { AnimationMixer, BoxGeometry, Color, DataTexture, FloatType, Frustum, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, NearestFilter, RGBAFormat, Sphere, type MeshStandardMaterial, type Node, type PerspectiveCamera, type SkinnedMesh } from 'three/webgpu';
import { Fn, attribute, color, cos, dot, floor, fract, int, ivec2, mix, normalLocal, positionGeometry, normalGeometry, sin, smoothstep, texture, textureLoad, uniform, uv, varying, vec3, vec4, float } from 'three/tsl';
import { mx_noise_float } from '../noise.ts';
import { makeRig, marksOf, ready, type BodyId, type CreatureId } from './index.ts';

/** One of many. `at`: seconds into the clip to begin; left out, everyone gets their own moment. `rate`: 1 is as recorded. `dark`: 0 to 1, how much of their light is gone. `burn`: in a crowd made with `ash`, 0 whole to 1 gone. */
export interface Soul { x: number; y: number; z: number; clip: string; yaw?: number; size?: number; at?: number; rate?: number; dark?: number; burn?: number }
const FPS = 15;
/** The middle colour of the shade's skin, for the body too far off to carry a texture. */
export const BARE = [0.071, 0.051, 0.036] as const;
/** What lies over the skin. `tint` multiplies its colour, `light` too, and may be over 1; `coat` is a colour and how much of the skin it hides, 0 to 1; `rough` low is wet. */
export interface Skin { tint?: number; light?: number; coat?: [number, number]; rough?: number; /** They can come apart: light opens them from the inside, and what is left goes to ash (`Soul.burn`). */ ash?: boolean }
/** `a+b` is the legs of `a` under the arms and head of `b`: a man who sprints while he beats at the wasps. As many strides as fit one turn of the arms. A `~` at the end turns the head to look down the back (20.13). */
const two = (c: string): [string, string | undefined] => c.replace('~', '').split('+') as [string, string | undefined], ARMS = /Shoulder|Arm|Hand|Neck|Head|Index|Middle|Pinky|Ring|Thumb/;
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
      for (const { clip, act, times } of parts) act.time = Math.min((f / n * times) % 1 || (f && f === n ? 1 : 0), 1 - 1e-4) * clip.duration; mixer.update(0); if (c.endsWith('~')) for (const b of ['Neck1', 'Neck2', 'Head']) rig.bone(b).rotateY(1.02); rig.root.updateMatrixWorld(true);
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
  constructor(souls: Soul[], o: { body?: BodyId | CreatureId; clips?: string[] } & Skin = {}) {
    this.souls = souls; const body = o.body ?? 'shade-far', n = souls.length; this.film = film(body, [...new Set([...souls.map(s => s.clip), ...o.clips ?? []])].sort());
    let src!: SkinnedMesh; makeRig(body).root.traverse(x => { if ((x as SkinnedMesh).isSkinnedMesh) src = x as SkinnedMesh; });
    const g = new InstancedBufferGeometry(); g.instanceCount = n; g.setIndex(src.geometry.index); for (const [k, v] of Object.entries(src.geometry.attributes)) g.setAttribute(k, v as never);
    const add = (k: string) => { const a = new InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute(k, a); return a; }; this.place = add('soulPlace'); this.act = add('soulAct'); this.look = add('soulLook');
    const old = src.material as MeshStandardMaterial, m = new MeshStandardNodeMaterial({ map: old.map, normalMap: old.normalMap, roughnessMap: old.roughnessMap, metalnessMap: old.metalnessMap, alphaTest: old.alphaTest, side: old.side });
    const { tex } = this.film, time = this.time, place = attribute<'vec4'>('soulPlace', 'vec4'), act = attribute<'vec4'>('soulAct', 'vec4'), look = attribute<'vec4'>('soulLook', 'vec4');
    // Where on him the light has got to: 0 not yet, 1 this piece is gone. It begins in the breast and goes out to the hands, the feet and the horns.
    const spot = positionGeometry, crumb = o.ash ? mx_noise_float(spot.mul(9).add(look.w.mul(40))).mul(0.5).add(mx_noise_float(spot.mul(31)).mul(0.22)).add(0.5) : float(0), open = look.z.mul(2.45).sub(crumb.mul(0.62)).sub(spot.sub(vec3(0, 1.25, 0)).length().mul(0.42)).toVarying();
    if (o.ash) {
      const vein = mx_noise_float(spot.mul(vec3(13, 8, 13)).add(look.w.mul(9))).abs().oneMinus(), crack = smoothstep(0.86, 0.985, vein).mul(smoothstep(0.02, 0.4, look.z)), edge = smoothstep(0.5, 0.98, open), lit = crack.mul(1.3).add(edge.mul(edge).mul(2.6)).add(smoothstep(0, 0.6, look.z).mul(0.12));
      m.emissiveNode = mix(color(0xff9a3c), color(0xfff0cc), edge.max(crack.mul(0.6))).mul(lit); m.maskNode = open.lessThan(1);
    }
    m.positionNode = Fn(() => {
      const f = fract(time.mul(act.w).add(act.z)).mul(act.y), a = floor(f), part = f.sub(a), row = int(act.x.add(a).add(.5)), ji = attribute<'uvec4'>('skinIndex', 'uvec4'), jw = attribute<'vec4'>('skinWeight', 'vec4');
      const line = (k: number) => { const sum = vec4(0).toVar(); for (const c of ['x', 'y', 'z', 'w'] as const) { const x = int(ji[c]).mul(3).add(k); sum.addAssign(mix(textureLoad(tex, ivec2(x, row)), textureLoad(tex, ivec2(x, row.add(1))), part).mul(jw[c])); } return sum; }, r = [line(0), line(1), line(2)] as const;
      const turn = (v: ReturnType<typeof vec3>) => { const c = cos(look.x), s = sin(look.x); return vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))); };
      const p = vec4(positionGeometry, 1), q = vec4(normalGeometry, 0); normalLocal.assign(turn(vec3(dot(r[0], q), dot(r[1], q), dot(r[2], q))).normalize());
      const at = turn(vec3(dot(r[0], p), dot(r[1], p), dot(r[2], p))); if (o.ash) { const loose = open.sub(0.72).max(0).mul(3.4); at.addAssign(normalLocal.mul(loose.mul(0.16)).add(vec3(0, loose.mul(loose).mul(0.3), 0))); }
      return at.mul(place.w).add(place.xyz);
    })();
    const own: Node<'vec3'> = old.map ? texture(old.map, uv()).rgb : vec3(BARE[0], BARE[1], BARE[2]), tint = new Color(o.tint ?? 0xffffff).multiplyScalar(o.light ?? 1), coat = new Color(o.coat?.[0] ?? 0); if (o.tint !== undefined || o.light || o.coat || !old.map) m.colorNode = mix(own.mul(uniform(tint)), uniform(coat), o.coat?.[1] ?? 0); if (o.rough !== undefined) { m.roughnessMap = null; m.roughness = o.rough; m.metalnessMap = null; }
    m.aoNode = varying(float(1).sub(look.y)); this.mesh = new Mesh(g, m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.name = 'crowd'; souls.forEach((_, i) => this.move(i, {}));
  }
  /** Changes one of them. Cheap: call it every frame for the ones that walk. */
  move(i: number, to: Partial<Soul>): void {
    const s = Object.assign(this.souls[i]!, to), [row, n] = this.film.row.get(s.clip) ?? (() => { throw new Error(`crowd: name the clip ${s.clip} when you build it`); })(), sec = n / FPS;
    this.place.setXYZW(i, s.x, s.y, s.z, s.size ?? 1); this.act.setXYZW(i, row, n, s.at === undefined ? (i * .61803) % 1 : s.at / sec % 1, (s.rate ?? 1) / sec); this.look.setXYZW(i, s.yaw ?? 0, s.dark ?? 0, s.burn ?? 0, i * .377 % 1); this.place.needsUpdate = this.act.needsUpdate = this.look.needsUpdate = true;
  }
  update(seconds: number): void { this.time.value = seconds; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); }
}
/** Metres a second at which the feet of a walking clip do not slide. */
export const paceOf = (clip: string): number => { const m = marksOf(two(clip)[0]); return m ? Math.hypot(m.travel[0], m.travel[2]) / m.dur : 0; };
/** Seconds in a clip, joined ones too. */
export const secondsOf = (clip: string): number => { const sec = (c: string) => marksOf(c)?.dur ?? 1; return sec(two(clip)[0]) * strides(clip, sec); };

/** What the camera sees. Set by the crowds themselves as they are drawn, so it is one frame old. Until then everyone is drawn. */
const view = { on: false, eye: [0, 0, 0] as [number, number, number], cone: new Frustum() }, m4 = new Matrix4(), ball = new Sphere();
export function look(cam: PerspectiveCamera): void { const e = cam.matrixWorld.elements; view.on = true; view.eye = [e[12]!, e[13]!, e[14]!]; view.cone.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth); }
/** The thicknesses of a body and how many metres off each will do, for a man of common size. Those that are not loaded are passed over. */
const THIN: Partial<Record<BodyId | CreatureId, [BodyId | CreatureId, number][]>> = { shade: [['shade', 24], ['shade-far', 40], ['shade-mid', 75], ['shade-dot', 1e9]], 'shade-far': [['shade-far', 16], ['shade-mid', 45], ['shade-dot', 1e9]] };
/** A crowd that draws only those the camera sees, the near ones finely and the far ones plainly. Without its files there is nobody, and the console has said why. */
export class Many {
  readonly root = new Group(); readonly souls: Soul[]; private tiers: { crowd: Crowd; to: number; n: number }[] = []; private reach: number; private end: number;
  /** `end`: nobody is drawn further off than this. `fine`: a share of the usual distances, less than 1 where the view is already heavy. */
  constructor(souls: Soul[], o: { body?: BodyId | CreatureId; clips?: string[]; shadow?: boolean; end?: number; fine?: number } & Skin = {}) {
    const body = o.body ?? 'shade-far', clips = [...new Set([...souls.map(s => s.clip), ...o.clips ?? []])]; this.reach = o.shadow ? 7 : 1; this.end = o.end ?? 1e9;
    // Each keeps his own moment of the clip, whichever place in the buffers he is given.
    this.souls = souls.map((s, i) => ({ ...s, at: s.at ?? (i * .61803) % 1 * secondsOf(s.clip) })); if (!ready(body) || !souls.length) return;
    const all = (THIN[body] ?? [[body, 1e9]]).filter(([b]) => ready(b));
    all.forEach(([b, to], i) => { const crowd = new Crowd(this.souls.map(s => ({ ...s })), { ...o, body: b, clips }); crowd.mesh.castShadow = !!o.shadow && i === 0; this.tiers.push({ crowd, to: i === all.length - 1 ? 1e9 : to * (o.fine ?? 1), n: 0 }); this.root.add(crowd.mesh); });
    const spy = new Mesh(new BoxGeometry(1e-4, 1e-4, 1e-4), new MeshBasicNodeMaterial()); spy.frustumCulled = false; spy.onBeforeRender = (_r, _s, cam) => { if ((cam as PerspectiveCamera).isPerspectiveCamera) look(cam as PerspectiveCamera); }; this.root.add(spy);
  }
  move(i: number, to: Partial<Soul>): void { Object.assign(this.souls[i]!, to); }
  /** Call it every frame. */
  live(t: number): void {
    for (const k of this.tiers) k.n = 0; this.root.updateWorldMatrix(true, false);
    for (const s of this.souls) {
      const size = s.size ?? 1; ball.center.set(s.x, s.y + size, s.z).applyMatrix4(this.root.matrixWorld); ball.radius = 2.2 * size + this.reach; const c = ball.center, e = view.eye, far = view.on ? Math.hypot(c.x - e[0], c.y - e[1], c.z - e[2]) : 0;
      if (far > this.end || view.on && !view.cone.intersectsSphere(ball)) continue; const k = this.tiers.find(k => far <= k.to * size) ?? this.tiers[this.tiers.length - 1]; if (k) k.crowd.move(k.n++, s);
    }
    for (const k of this.tiers) { (k.crowd.mesh.geometry as InstancedBufferGeometry).instanceCount = Math.max(1, k.n); k.crowd.mesh.visible = k.n > 0; k.crowd.update(t); }
  }
}
