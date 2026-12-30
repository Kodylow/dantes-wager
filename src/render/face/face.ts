/** Hangs a living face (tools/assets/face.py) on a body, in place of the still one the body was built with. `Life` decides what it does; this draws it.
 *  Skin with light under it, wet eyes that turn, teeth and tongue in the dark of the mouth, lashes and brows. Hair and mouth are drawn only for a camera that is near enough to see them. */
import { Bone, DoubleSide, Float32BufferAttribute, Group, Matrix4, type Mesh, MeshStandardMaterial, MeshStandardNodeMaterial, type Object3D, PhysicalLightingModel, Quaternion, Skeleton, SkinnedMesh, Sphere, type Texture, Uint16BufferAttribute, Vector3 } from 'three/webgpu';
import { attribute, diffuseColor, float, mix, normalGeometry, normalMap, normalView, normalViewGeometry, output, positionViewDirection, reflect, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { bloodied, FIGURE } from '../body/sever.ts';
import type { Acting } from './life.ts';
import { C } from './controls.ts';
import { Life, REST } from './life.ts';

type N = ReturnType<typeof vec3>; type F = ReturnType<typeof float>;
/** Light goes a little way into skin and comes out red: the edge of a shadow is warm and soft, and what lies just beyond it is not black. */
class Living extends PhysicalLightingModel {
  direct(...given: Parameters<PhysicalLightingModel['direct']>) {
    super.direct(...given); const input = given[0] as unknown as { lightDirection: N; lightColor: N; reflectedLight: { directDiffuse: N } }; const d = (normalViewGeometry as unknown as N).dot(input.lightDirection) as unknown as F, round = d.add(0.32).div(1.32).clamp(0, 1).pow(2).sub(d.clamp(0, 1).mul(0.9)).max(0);
    (input.reflectedLight.directDiffuse as unknown as { addAssign(n: unknown): void }).addAssign(input.lightColor.mul((diffuseColor as unknown as { rgb: N }).rgb).mul(vec3(1, 0.24, 0.12)).mul(round).mul(0.3183 * 0.55)); /* Ears are thin: a lamp behind them shines through. */ const thin = smoothstep(0.074, 0.088, (attribute<'vec3'>('grain', 'vec3') as unknown as N).x.abs()) as unknown as F;
    (input.reflectedLight.directDiffuse as unknown as { addAssign(n: unknown): void }).addAssign(input.lightColor.mul((diffuseColor as unknown as { rgb: N }).rgb).mul(vec3(1, 0.13, 0.05)).mul(d.negate().clamp(0, 1)).mul(thin).mul(0.16));
  }
}
/** His picture was taken in good light: bare skin in our low sun must not outshine the steel beside it. */
const TONE = 0.74;
/** Dante's body has a little light of the lens's own (skin.ts); under his hood his face needs its share, or two bright sleeves carry a black hole. */
const LENS: N = vec3(0.85, 0.95, 1.1).mul(0.055) as unknown as N;
class Flesh extends MeshStandardNodeMaterial { setupLightingModel(): never { return new Living() as never; } }

const kept = new Map<string, { skin: MeshStandardNodeMaterial; mouth: MeshStandardNodeMaterial; eyes: MeshStandardNodeMaterial; hair: MeshStandardNodeMaterial }>();
const own = (f: (o: Object3D) => number) => uniform(0).onObjectUpdate(({ object }) => object ? f(object) : 0) as unknown as F;
function materials(id: string, src: Record<string, MeshStandardMaterial>, grain: Texture) {
  const had = kept.get(id); if (had) return had; const g = attribute<'vec3'>('grain', 'vec3') as unknown as N, blood = bloodied(g as never, true), figure = (m: MeshStandardNodeMaterial, light: N) => { m.emissiveNode = light; m.outputNode = vec4(output.rgb, FIGURE); return m; }, flash = blood.flash as unknown as N;
  const own_ = id === 'virgil' || id === 'beatrice' ? 0 : 1, S = src.skin!, skin = new Flesh(), p = uv(), wet = attribute<'vec2'>('_wet', 'vec2').x, n = texture(S.normalMap!, p), close = texture(grain, p.mul(20)).depth(float(3).toInt() as never), pores = close.xy.sub(0.5).mul(1.5), orm = texture(S.roughnessMap!, p), tension = own(o => { const w = (o as Mesh).morphTargetInfluences; return w ? Math.min(1, (w[C.browDownL]! + w[C.browDownR]!) * 0.35 + (w[C.noseL]! + w[C.noseR]!) * 0.35) : 0; });
  skin.colorNode = vec4(blood.colour(texture(S.map!, p).rgb.mul(float(TONE)).mul(vec3(1, float(1).sub(tension.mul(0.05)), float(1).sub(tension.mul(0.06)))) as never) as never, 1); skin.aoNode = orm.r.mul(mix(float(1), close.w, 0.3)); skin.normalNode = normalMap(vec3(n.xy.add(pores.mul(wet.oneMinus())), n.z), vec2(1.15)); skin.roughnessNode = blood.rough(mix(orm.g.add(close.z.sub(0.5).mul(0.7)).sub(0.04).clamp(0.34, 1), float(0.12), wet) as never) as never; skin.metalness = 0; figure(skin, flash.add(texture(S.map!, p).rgb.mul(LENS).mul((normalView as unknown as N).dot(positionViewDirection as unknown as N).max(0)).mul(orm.r).mul(own_)) as unknown as N);
  // The mouth is a cave: what little light there is comes in between the lips.
  const mouth = new MeshStandardNodeMaterial(), agape = own(o => { const w = (o as Mesh).morphTargetInfluences; return w ? Math.min(1, w[C.jaw]! * 1.6 * (1 - 0.8 * w[C.close]!) + (w[C.upperUpL]! + w[C.upperUpR]!) * 0.4 + w[C.lowerDown]! * 0.5) : 0; }), deep = smoothstep(-0.052, -0.098, g.z.sub(uniform(MOUTH))) as unknown as F, day = mix(float(0.1), float(0.4), agape).mul(mix(float(0.12), float(1), deep));
  mouth.colorNode = vec4(attribute<'vec3'>('color', 'vec3').mul(day), 1); mouth.roughness = 0.58; mouth.metalness = 0; mouth.envMapIntensity = 0.12; mouth.aoNode = day; figure(mouth, flash);
  // An iris lies behind the cornea, so that it slides against the white as the eye turns away.
  const E = src.eyes!, eyes = new MeshStandardNodeMaterial(), e = uv().sub(0.5), r = e.length().mul(180), V = positionViewDirection as unknown as N, across = (normalGeometry as unknown as N), bend = V.sub((normalView as unknown as N).mul(V.dot(normalView as unknown as N))).xy.mul(0.011).mul(smoothstep(29, 17, r)), iris = texture(E.map!, uv().add(vec2(bend.x.negate(), bend.y))), limb = smoothstep(0, 0.5, across.z.negate()), lidded = own(o => { const f = o.userData.lids as number | undefined; return f ?? 0; }), high = g.y.sub(own(o => o.userData.eyeY as number ?? 0)), shade = smoothstep(0.0062, 0.0008, high.add(lidded.mul(0.004))).mul(0.78).add(0.22).mul(smoothstep(-0.0085, -0.003, high).mul(0.4).add(0.6));
  eyes.colorNode = vec4(iris.rgb.mul(shade).mul(limb.mul(0.5).add(0.5)), 1); eyes.roughness = 0.07; eyes.metalness = 0; const back = reflect(V.negate(), normalView as unknown as N) as unknown as N, glint = back.dot(vec3(-0.42, 0.5, 0.757)).max(0).pow(900).mul(5).add(back.dot(vec3(0.5, 0.12, 0.857)).max(0).pow(500).mul(0.5)).mul(smoothstep(40, 26, r)).mul(smoothstep(0.0066, 0.003, high)); eyes.aoNode = shade; figure(eyes, vec3(1, 0.96, 0.88).mul(glint).add(iris.rgb.mul(shade).mul(LENS).mul(3).mul(own_)) as unknown as N);
  const hair = new MeshStandardNodeMaterial({ side: DoubleSide }); hair.colorNode = vec4(attribute<'vec3'>('color', 'vec3'), 1); hair.roughness = 0.55; hair.metalness = 0; hair.envMapIntensity = 0.4; figure(hair, flash);
  const all = { skin, mouth, eyes, hair }; kept.set(id, all); return all;
}
/** How far the lips stand in front of the head's joint in the body at rest; set once per face. */
let MOUTH = 0;
const inv = new Matrix4(), v = new Vector3(), q = new Quaternion(), POLE = new Vector3(0, 0, -1);

export class Face {
  readonly life: Life; /** What he is doing. Set it, then `step`. */ acting: Acting = { ...REST }; private meshes: SkinnedMesh[] = []; /** Head and neck. */ get skin(): SkinnedMesh { return this.meshes[0]!; } private near: SkinnedMesh[] = []; private eyes: [Bone, Bone]; private home: [Vector3, Vector3]; private far = 9; private head: Object3D; private influences: number[]; private ball!: SkinnedMesh;
  /** `body`: the skinned mesh he hangs on, whose `grain` and userData he shares. */
  constructor(id: string, src: Group, body: SkinnedMesh, grain: Texture, seed = 1) {
    this.life = new Life(seed); const bones = body.skeleton.bones, at = (n: string) => bones.findIndex(b => b.name === n), h = at('Head'), nk = at('Neck1'); this.head = bones[h]!;
    const rest = body.skeleton.boneInverses[h]!.clone().invert(), local = body.skeleton.boneInverses[nk]!.clone().multiply(rest), unscale = new Matrix4().copy(body.skeleton.boneInverses[h]!).multiply(rest);
    const eye = (n: string) => { const b = new Bone(), p = src.getObjectByName(n)!; b.name = n; b.position.copy(p.position); this.head.add(b); return b; }; this.eyes = [eye('EyeL'), eye('EyeR')]; this.home = [this.eyes[0].position.clone(), this.eyes[1].position.clone()];
    const sk = new Skeleton([bones[h]!, bones[nk]!, ...this.eyes], [unscale, local, ...this.eyes.map(b => new Matrix4().makeTranslation(-b.position.x, -b.position.y, -b.position.z))]);
    const made: Record<string, SkinnedMesh> = {}, own: Record<string, MeshStandardMaterial> = {}, found: Record<string, Mesh> = {}; src.traverse(o => { const m = o as Mesh; if (m.isMesh) { found[m.name] = m; own[m.name] = m.material as MeshStandardMaterial; } });
    const top = (body.userData.rest as Record<string, number[]> | undefined)?.Head ?? [0, 1.6, 0]; MOUTH = top[2]!; const mats = materials(id, own, grain); this.influences = new Array(found.skin!.morphTargetInfluences!.length).fill(0);
    for (const n of ['skin', 'mouth', 'eyes', 'hair', 'crown', 'locks'] as const) {
      const m = found[n]; if (!m) continue; const g = m.geometry; if (!g.getAttribute('skinIndex')) this.bound(m, n === 'eyes', top); const o = made[n] = new SkinnedMesh(g, mats[n === 'crown' || n === 'locks' ? 'hair' : n]); o.name = `face-${n}`; o.bind(sk, new Matrix4()); o.boundingSphere = new Sphere(new Vector3(0, 1.6, 0), 0.6); o.frustumCulled = false; o.castShadow = n === 'skin' || n === 'crown'; o.receiveShadow = true; o.userData = body.userData; if (o.morphTargetInfluences?.length) o.morphTargetInfluences = this.influences; body.add(o); this.meshes.push(o);
    }
    this.ball = made.eyes!; this.ball.userData = Object.create(body.userData) as Record<string, unknown>; this.ball.userData.eyeY = top[1]! + this.eyes[0].position.y; this.near = [made.mouth!, made.hair!, ...(made.locks ? [made.locks] : [])]; made.skin!.onBeforeRender = (_r, _s, cam) => { this.far = v.setFromMatrixPosition(this.head.matrixWorld).distanceTo(q0.setFromMatrixPosition(cam.matrixWorld)) * ((cam as { fov?: number }).fov ?? 50) / 50; }; this.life.settle(this.acting);
  }
  /** Writes into the file's points what the skeleton and the shared shaders ask for, in metres, once for all who wear this face. */
  private bound(m: Mesh, eyes: boolean, top: number[]) {
    const g = m.geometry, n = g.getAttribute('position').count, neck = g.getAttribute('_neck'), left = g.getAttribute('_left'), ix = new Uint16Array(n * 4), w = new Float32Array(n * 4), rest = new Float32Array(n * 3); m.updateWorldMatrix(true, false); const M = m.matrixWorld, flat = !M.equals(inv.identity()), P = g.getAttribute('position'), at = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i); if (flat) v.applyMatrix4(M); v.toArray(at, i * 3); rest.set([v.x + top[0]!, v.y + top[1]!, v.z + top[2]!], i * 3); if (eyes) { ix[i * 4] = left!.getX(i) > 0.5 ? 2 : 3; w[i * 4] = 1; } else { const k = neck!.getX(i); ix[i * 4 + 1] = 1; w[i * 4] = 1 - k; w[i * 4 + 1] = k; } }
    if (flat) { const k = v.setFromMatrixScale(M).x; for (const a of g.morphAttributes.position ?? []) { const d = new Float32Array(n * 3); for (let i = 0; i < n; i++) d.set([a.getX(i) * k, a.getY(i) * k, a.getZ(i) * k], i * 3); g.morphAttributes.position![g.morphAttributes.position!.indexOf(a)] = new Float32BufferAttribute(d, 3); } }
    g.setAttribute('position', new Float32BufferAttribute(at, 3)); g.setAttribute('grain', new Float32BufferAttribute(rest, 3)); g.setAttribute('skinIndex', new Uint16BufferAttribute(ix, 4)); g.setAttribute('skinWeight', new Float32BufferAttribute(w, 4)); g.deleteAttribute('_neck'); g.deleteAttribute('_left');
  }
  /** Turns his eyes to a point in the world, or lets them go. Call after the head is posed. */
  look(at: Vector3 | null) {
    if (!at) { this.acting.gaze = null; return; } this.head.updateWorldMatrix(true, false); v.copy(at).applyMatrix4(inv.copy(this.head.matrixWorld).invert()); v.sub(mid.addVectors(this.eyes[0].position, this.eyes[1].position).multiplyScalar(0.5)); const flat = Math.hypot(v.x, v.z); if (v.z > -0.05 && flat > 0.05 && Math.abs(Math.atan2(-v.x, -v.z)) > 1.7) { this.acting.gaze = null; return; } this.acting.gaze = [Math.atan2(-v.x, -v.z), Math.atan2(v.y, flat)];
  }
  /** One frame. */
  step(dt: number, now = false) {
    const near = this.far < 6; for (const m of this.near) m.visible = near; if (this.far > 25 && !now) { return; } if (now) this.life.settle(this.acting); const o = this.life.step(this.acting, dt, now); for (let i = 0; i < o.length; i++) this.influences[i] = o[i]!;
    // The ball gives way a little as the lid slides over the cornea, or it would come through.
    const shut = (x: number) => Math.sin(Math.PI * Math.min(1, x)) * 0.0011 + x * 0.0004; this.eyes.forEach((b, i) => { const z = this.home[i]!; b.position.copy(z).addScaledVector(POLE, -shut(o[i ? C.blinkR : C.blinkL]!)); b.quaternion.setFromAxisAngle(Y, this.life.yaw + (i ? 0.012 : -0.012)).multiply(q.setFromAxisAngle(X, this.life.pitch)); }); this.ball.userData.lids = (o[C.blinkL]! + o[C.blinkR]!) / 2 + (o[C.squint]! + (o[C.browDownL]! + o[C.browDownR]!) / 2) * 0.25;
  }
  dispose() { for (const m of this.meshes) m.removeFromParent(); for (const b of this.eyes) b.removeFromParent(); }
}
const mid = new Vector3(), q0 = new Vector3(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);
