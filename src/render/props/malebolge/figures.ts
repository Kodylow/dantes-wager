import { AnimationMixer, BufferAttribute, BufferGeometry, CatmullRomCurve3, DataTexture, FloatType, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, MeshStandardNodeMaterial, NearestFilter, Quaternion, RGBAFormat, type MeshStandardMaterial, type Object3D, type SkinnedMesh, TubeGeometry, Vector3 } from 'three/webgpu';
import { attribute, cos, dot, floor, fract, int, ivec2, mix, normalGeometry, positionGeometry, sin, smoothstep, texture, textureLoad, time as clock, transformNormalToView, uv, varying, vec3, vec4 } from 'three/tsl';
import { makeRig, type CreatureId, type Rig } from '../../assets/index.ts';
import { paceOf } from '../../assets/crowd.ts';
import type { N } from './west-kit.ts';

/** One of the dead, whose joints are set by hand. All directions and places are in the frame the rig stands in: y up, metres. */
export class Posed {
  readonly rig: Rig; private a = new Quaternion(); private b = new Quaternion(); private turn = new Quaternion();
  constructor(body: CreatureId = 'shade') { this.rig = makeRig(body); this.rig.root.updateMatrixWorld(true); }
  at = (bone: string) => this.rig.bone(bone).getWorldPosition(new Vector3());
  /** Swings a bone so that its `child` lies in this direction from it, and rolls it about its own length. */
  aim(bone: string, child: string, x: number, y: number, z: number, roll = 0): this {
    const { a, b, turn } = this, o = this.rig.bone(bone), way = new Vector3(x, y, z).normalize(); o.updateWorldMatrix(true, true);
    turn.setFromUnitVectors(this.at(child).sub(this.at(bone)).normalize(), way).premultiply(new Quaternion().setFromAxisAngle(way, roll)); o.getWorldQuaternion(a); o.parent!.getWorldQuaternion(b); o.quaternion.copy(b.invert().multiply(turn).multiply(a)); o.updateWorldMatrix(false, true); return this;
  }
  /** Turns a bone, and all that hangs on it, about an axis of the frame. */
  spin(bone: string, x: number, y: number, z: number, angle: number): this {
    const { a, b } = this, o = this.rig.bone(bone); o.updateWorldMatrix(true, true); o.getWorldQuaternion(a); o.parent!.getWorldQuaternion(b); o.quaternion.copy(b.invert().multiply(new Quaternion().setFromAxisAngle(new Vector3(x, y, z).normalize(), angle)).multiply(a)); o.updateWorldMatrix(false, true); return this;
  }
  /** Two bones reach for a place, and the joint between them bends towards `pole`. */
  reach(up: string, low: string, end: string, goal: Vector3, pole: Vector3): this {
    const o = this.at(up), l1 = o.distanceTo(this.at(low)), l2 = this.at(low).distanceTo(this.at(end)), d = goal.clone().sub(o), L = Math.min(d.length(), (l1 + l2) * 0.995), along = (l1 * l1 - l2 * l2 + L * L) / (2 * L), out = Math.sqrt(Math.max(0, l1 * l1 - along * along)); d.normalize();
    const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), k = d.clone().multiplyScalar(along).addScaledVector(p, out); this.aim(up, low, k.x, k.y, k.z); const e = goal.clone().sub(this.at(low)); return this.aim(low, end, e.x, e.y, e.z);
  }
  /** Sets him down so that this bone is here. */
  put(bone: string, x: number, y: number, z: number): this { const p = this.at(bone); this.rig.root.position.add(new Vector3(x, y, z).sub(p)); this.rig.root.updateMatrixWorld(true); return this; }
  get skin(): SkinnedMesh { let s!: SkinnedMesh; this.rig.root.traverse(o => { if ((o as SkinnedMesh).isSkinnedMesh) s = o as SkinnedMesh; }); return s; }
  /** The body as he now lies, for a mesh that never moves again. `swell` may push a point about. */
  bake(swell: (p: Vector3) => void = () => {}): BufferGeometry {
    this.rig.root.updateMatrixWorld(true); const skin = this.skin, src = skin.geometry; skin.skeleton.update(); const P = src.getAttribute('position'), Q = src.getAttribute('normal'), n = P.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), v = new Vector3(), q = new Vector3(), t = new Vector3(), s = new Vector3(), e = 0.004;
    const to = (i: number, w: Vector3) => { skin.applyBoneTransform(i, w); w.applyMatrix4(skin.matrixWorld); swell(w); return w; };
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i); q.fromBufferAttribute(Q, i).normalize(); t.set(Math.abs(q.y) < 0.9 ? 0 : 1, Math.abs(q.y) < 0.9 ? 1 : 0, 0).cross(q).normalize(); s.copy(q).cross(t);
      const a = t.multiplyScalar(e).add(v), b = s.multiplyScalar(e).add(v); to(i, a); to(i, b); to(i, v); a.sub(v); b.sub(v); a.cross(b).normalize(); v.toArray(pos, i * 3); a.toArray(nor, i * 3);
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('uv', src.getAttribute('uv')); g.setIndex(src.index); return g;
  }
  /** His own skin. `glow` is how much of its colour he keeps in the dark, where no lamp reaches him. */
  look(glow: N, tint: N = vec3(1), rough?: number): MeshStandardNodeMaterial {
    const old = this.skin.material as MeshStandardMaterial, k = new MeshStandardNodeMaterial({ map: old.map, normalMap: old.normalMap, roughnessMap: rough === undefined ? old.roughnessMap : null, roughness: rough ?? old.roughness, metalness: 0 }), own: N = old.map ? texture(old.map, uv()).rgb : vec3(0.3); k.colorNode = own.mul(tint); k.emissiveNode = own.mul(tint).mul(glow); return k;
  }
}

const FRAMES = 20;
/** Those who run with their hands bound behind them (24.94-96): a run as it was recorded, its arms drawn back and tied. `souls` = [start, lane, direction, moment]. `reach` is the length of the bed they run round. */
export function boundRun(souls: number[][], reach: number, metres: number): Object3D {
  const him = new Posed('shade-far'), { rig } = him, clip = rig.clip('shade/run').clone(); clip.tracks = clip.tracks.filter(t => t.name !== 'Root.position'); const mixer = new AnimationMixer(rig.root), act = mixer.clipAction(clip); act.play();
  const skin = him.skin, sk = skin.skeleton, w = sk.bones.length * 3, a = new Float32Array(w * (FRAMES + 1) * 4), m = new Matrix4();
  for (let f = 0; f <= FRAMES; f++) {
    act.time = (f % FRAMES) / FRAMES * clip.duration; mixer.update(0); rig.root.updateMatrixWorld(true);
    // The frame of his own back: hips to chest, and shoulder to shoulder.
    const l = him.at('LeftArm'), r = him.at('RightArm'), hip = him.at('Hips'), side = l.clone().sub(r).normalize(), up = l.clone().add(r).multiplyScalar(0.5).sub(hip).normalize(), back = side.clone().cross(up).normalize(); if (back.z < 0) back.negate(); // He runs towards -z.
    const tie = hip.clone().addScaledVector(up, 0.1).addScaledVector(back, 0.19);
    for (const S of ['Left', 'Right'] as const) { const s = S === 'Left' ? 1 : -1; him.reach(`${S}Arm`, `${S}ForeArm`, `${S}Hand`, tie.clone().addScaledVector(side, s * 0.035), back.clone().addScaledVector(side, s * 0.9)); }
    rig.root.updateMatrixWorld(true); sk.bones.forEach((b, i) => { const e = m.multiplyMatrices(b.matrixWorld, sk.boneInverses[i]!).elements; for (let k = 0; k < 3; k++) a.set([e[k]!, e[k + 4]!, e[k + 8]!, e[k + 12]!], (f * w + i * 3 + k) * 4); });
  }
  const tex = new DataTexture(a, w, FRAMES + 1, RGBAFormat, FloatType); tex.minFilter = tex.magFilter = NearestFilter; tex.needsUpdate = true;
  // "They had their hands bound with serpents": two turns of one about the loins and the wrists, carried by the hips.
  const hips = sk.bones.indexOf(rig.bone('Hips') as never), rest = new Vector3().setFromMatrixPosition(m.copy(sk.boneInverses[hips]!).invert()), turns: Vector3[] = []; for (let i = 0; i <= 40; i++) { const u = i / 40, t = u * 4.6 * Math.PI + 1; turns.push(new Vector3(Math.cos(t) * (0.185 + 0.012 * Math.sin(t * 2.3)), 0.03 + u * 0.15 + Math.sin(t * 1.5) * 0.015, Math.sin(t) * 0.155 + (Math.sin(t) > 0 ? 0.05 : 0)).add(rest)); }
  const snake = new TubeGeometry(new CatmullRomCurve3(turns), 70, 0.021, 6), src = skin.geometry, n = src.getAttribute('position').count, e = snake.getAttribute('position').count, g = new InstancedBufferGeometry(); g.instanceCount = souls.length; g.setIndex([...src.index!.array, ...[...snake.index!.array].map(i => i + n)]);
  for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2], ['skinIndex', 4], ['skinWeight', 4]] as const) { const from = src.getAttribute(k), to = k === 'skinIndex' ? new Uint16Array((n + e) * size) : new Float32Array((n + e) * size); for (let i = 0; i < n; i++) for (let c = 0; c < size; c++) to[i * size + c] = from.getComponent(i, c); for (let i = 0; i < e; i++) for (let c = 0; c < size; c++) to[(n + i) * size + c] = k === 'skinIndex' ? c ? 0 : hips : k === 'skinWeight' ? c ? 0 : 1 : snake.getAttribute(k).getComponent(i, c); g.setAttribute(k, new BufferAttribute(to, size)); }
  g.setAttribute('scaled', new BufferAttribute(new Float32Array(n + e).fill(1, n), 1)); g.setAttribute('soul', new InstancedBufferAttribute(new Float32Array(souls.flat()), 4));
  const k = him.look(0.06), scaled: N = varying(attribute('scaled', 'float')), soul: N = attribute('soul', 'vec4'), go: N = clock.mul(metres).add(soul.x), f: N = fract(clock.mul(metres / paceOf('shade/run') / clip.duration).add(soul.w)).mul(FRAMES), at = floor(f), part = f.sub(at), ji: N = attribute('skinIndex', 'uvec4'), jw: N = attribute('skinWeight', 'vec4');
  const line = (r: number) => { let sum: N = vec4(0); for (const c of ['x', 'y', 'z', 'w']) { const x = int(ji[c]).mul(3).add(r), y = int(at); sum = sum.add(mix(textureLoad(tex, ivec2(x, y)), textureLoad(tex, ivec2(x, y.add(1))), part).mul(jw[c])); } return sum.toVar(); }, rows = [line(0), line(1), line(2)], p = vec4(positionGeometry, 1), q = vec4(normalGeometry, 0), by = (v: N): N => vec3(dot(rows[0], v), dot(rows[1], v), dot(rows[2], v));
  const yaw = soul.z.mul(-Math.PI / 2), c = cos(yaw), s = sin(yaw), spin = (v: N): N => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
  k.positionNode = spin(by(p)).add(vec3(go.mod(reach).sub(reach / 2).mul(soul.z), 0, soul.y)); k.normalMap = null; k.normalNode = varying(transformNormalToView(spin(by(q)).normalize())).normalize();
  const band = sin(uv().x.mul(260)).mul(sin(uv().y.mul(19))), hide = mix(vec3(0.05, 0.07, 0.04), vec3(0.2, 0.24, 0.11), smoothstep(-0.2, 0.6, band)); k.colorNode = mix(k.colorNode as N, hide, scaled); k.emissiveNode = (k.colorNode as N).mul(0.06); k.roughnessMap = null; k.roughness = 0.75;
  const o = new Mesh(g, k); o.castShadow = true; o.frustumCulled = true; g.computeBoundingSphere(); g.boundingSphere!.center.set(0, 1, 0); g.boundingSphere!.radius = reach / 2 + 14; return o;
}
