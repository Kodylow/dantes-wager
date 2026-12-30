/** The hell-hound's sculpted body, worn over the one hound.ts works out. Where it walks, runs or springs it moves by clips drawn from its feet up (tools/assets/paws.py); in everything else (struck, thrown, throttled, bowed) the pose is hound.ts's own, laid on these bones, its feet put where that hound's feet are. */
import { AnimationMixer, BufferAttribute, Color, DoubleSide, Float32BufferAttribute, Group, Matrix4, MeshStandardNodeMaterial, Quaternion, SkinnedMesh, Sphere, Vector3, type AnimationAction, type MeshStandardMaterial, type Object3D } from 'three/webgpu';
import { attribute, float, max, mix, normalView, output, positionViewDirection, smoothstep, texture, time, uniform, uv, vec3, vec4 } from 'three/tsl';
import { makeRig, marksOf, ready } from '../assets/index.ts';
import { clamp, ease } from './anim.ts';
import { standIn } from './shade.ts';
import { bloodied, FIGURE, gore } from './sever.ts';
import { veiled, type Look } from './material.ts';
import type { Skel } from './skel.ts';
import { mx_noise_float } from '../noise.ts';

/** Which of hound.ts's bones are which. */
export interface Dog { k: Skel; hip: number; mid: number; sho: number; neck: number; head: number; jaw: number; tail: number; leg: number }
export type Go = 'stand' | 'prowl' | 'run' | 'crouch' | 'pounce';
/** `clip`: how much of the clips to show. `speed`: lengths a second. `at`: seconds into the spring. */
export interface Step { clip: number; go: Go; speed: number; at: number }
export const peltReady = () => ready('hound');
/** No cut on a hound goes all the way through. */
const WHOLE = { neck: 9, waist: 9, leg: -9, arm: 9, axis: 9, along: [1, 0] as [number, number] };
let hide: MeshStandardNodeMaterial | null = null;
/** Wet black hide, drawn so tight that the ribs stand out of it, and the fire that keeps it running seen between them when it means to strike. */
function skin(src: MeshStandardMaterial): MeshStandardNodeMaterial {
  if (hide) return hide; const m = hide = new MeshStandardNodeMaterial({ side: DoubleSide }), of = (o: Object3D | null | undefined) => o?.userData.look as Look | undefined, g = attribute<'vec3'>('grain', 'vec3'), num = (f: (l: Look) => number) => uniform(0).onObjectUpdate(({ object }) => { const l = of(object); return l ? f(l) : 0; });
  const glow = uniform(new Color()).onObjectUpdate(({ object }, self) => { const l = of(object); if (l) self.value.copy(l.glow); }), dis = num(l => l.dissolve), edge = num(l => l.edge), rise = num(l => l.rise ?? 0), cut = bloodied(g);
  const smoke = mx_noise_float(g.mul(vec3(9, 5, 9)).add(vec3(0, time.mul(-0.5), 0))).mul(0.62).add(mx_noise_float(g.mul(27)).mul(0.3)).add(0.5).clamp(0.02, 0.98), left = smoke.sub(dis.mul(1.05).mul(rise.oneMinus()).add(dis.mul(2.6).sub(g.y.mul(0.85)).clamp(0, 1.05).mul(rise)));
  // Ribs: nine to a side, raked back, over the barrel of the chest and nowhere else.
  const warp = mx_noise_float(g.mul(vec3(7, 9, 7))).mul(0.5), flank = smoothstep(0.045, 0.09, g.x.abs()).mul(smoothstep(-0.36, -0.24, g.z)).mul(smoothstep(0.22, 0.08, g.z)).mul(smoothstep(0.60, 0.68, g.y)).mul(smoothstep(0.95, 0.87, g.y)), wave = g.z.mul(118).add(g.y.mul(46)).add(warp.mul(2.2)), rib = wave.sin().mul(0.5).add(0.5), gap = rib.oneMinus().pow(4).mul(flank).mul(mx_noise_float(g.mul(vec3(15, 21, 15))).mul(0.9).add(0.55).clamp(0, 1)).toVar();
  // Laid open from the breast to the loins: a ragged lip, wet flesh in it, and what has run down from it on either side.
  const along = num(l => l.rip ?? 0), back = g.z.add(0.27).div(0.68), wide = mx_noise_float(g.mul(vec3(26, 12, 26))).mul(0.014).add(0.046).mul(smoothstep(0, 0.12, back)).mul(smoothstep(1.06, 0.9, back)), under = smoothstep(0.80, 0.70, g.y), open = smoothstep(wide, wide.sub(0.012), g.x.abs()).mul(under).mul(smoothstep(0, 0.03, along.sub(back))).mul(back.greaterThan(0).select(float(1), float(0))).toVar(), ran = smoothstep(0.30, 0.05, g.x.abs().add(mx_noise_float(g.mul(vec3(9, 30, 40))).mul(0.10))).mul(smoothstep(0.86, 0.66, g.y)).mul(smoothstep(-0.05, 0.10, along.mul(1.1).sub(back))).mul(back.greaterThan(-0.15).select(float(1), float(0))).mul(0.85);
  m.normalMap = src.normalMap; m.normalScale.copy(src.normalScale); m.roughness = 0.5; m.metalness = 0;
  const flesh = smoothstep(0.968, 0.970, uv().y), base = texture(src.map!, uv()).rgb.mul(attribute<'vec3'>('color', 'vec3')), scab = smoothstep(0.05, 0.45, mx_noise_float(g.mul(vec3(16, 11, 16)))).mul(flesh.oneMinus()), tone = base.mul(gap.mul(0.75).oneMinus()).mul(flank.mul(rib).mul(0.35).add(1));
  m.colorNode = vec4(cut.colour(mix(mix(tone.add(vec3(0.035, 0.004, 0.003).mul(scab)), vec3(0.05, 0.0018, 0.0016), ran), mix(vec3(0.16, 0.010, 0.008), vec3(0.03, 0.001, 0.001), mx_noise_float(g.mul(vec3(34, 34, 20))).mul(0.5).add(0.5)), open)), 1); m.roughnessNode = cut.rough(mix(float(0.70).sub(scab.mul(0.26)).sub(flesh.mul(0.38)).add(warp.mul(0.12)), float(0.24), max(open, ran.mul(0.8))));
  const here = left.greaterThan(0); m.maskShadowNode = here; m.maskNode = here.and(veiled());
  const burn = smoothstep(0.12, 0, left).mul(smoothstep(0, 0.05, dis)), rim = float(1).sub(normalView.dot(positionViewDirection).abs()), eye = vec3(g.x.abs().sub(0.068), g.y.sub(0.806), g.z.add(0.961)).length(), beat = mx_noise_float(g.mul(vec3(12, 9, 12)).add(vec3(0, time.mul(2.2), 0))).mul(0.5).add(0.7), throat = smoothstep(0.10, 0.0, vec3(g.x, g.y.sub(0.735), g.z.add(0.86)).length());
  m.emissiveNode = glow.mul(burn.mul(1.6).add(rim.pow(4).mul(edge).mul(0.025)).add(smoothstep(0.019, 0.007, eye).mul(3)).add(smoothstep(0.055, 0, eye).mul(0.3)).add(throat.mul(edge).mul(0.35))).add(glow.mul(vec3(1, 0.42, 0.2) as never).mul(gap.mul(edge.mul(0.34).add(0.03)).mul(beat))).add(vec3(0.05, 0.055, 0.075).mul(0.4).mul(rim.pow(3))).add(cut.flash);
  m.outputNode = vec4(output.rgb, FIGURE); m.envMapIntensity = src.envMapIntensity; return m;
}
const LEGS = ['ForeL', 'ForeR', 'HindL', 'HindR'], X = new Vector3(1, 0, 0), a = new Vector3(), b = new Vector3(), c = new Vector3(), d = new Vector3(), pole = new Vector3(), side = new Vector3(), q = new Quaternion(), r = new Quaternion();
/** The turn that lays `rest` along `now`, both taken about the line across the body. */
const e1 = new Vector3(), e2 = new Vector3(), e3 = new Vector3(), M = new Matrix4(), frame = (dir: Vector3, x: Vector3, out: Quaternion) => { e1.copy(dir).normalize(); e2.copy(x).addScaledVector(e1, -x.dot(e1)).normalize(); return out.setFromRotationMatrix(M.makeBasis(e2, e1, e3.crossVectors(e2, e1))); };
const rq = new Quaternion(), aim = (rest: Vector3, now: Vector3, x: Vector3, out: Quaternion) => { frame(rest, X, rq); return frame(now, x, out).multiply(rq.invert()); };
export class Pelt {
  readonly root: Group; readonly mesh: SkinnedMesh; private mix: AnimationMixer; private acts = new Map<Go, { a: AnimationAction; pace: number; w: number }>(); private bones = new Map<string, Object3D>(); private par = new Map<string, string>(); private J = new Map<string, Vector3>(); private off = new Map<string, Vector3>(); private R = new Map<string, Quaternion>(); private P = new Map<string, Vector3>(); private order: string[] = []; private from: Vector3[]; /** How much of the clips shows. */ w = 0;
  constructor(look: Look, dog: Dog) {
    const rig = this.rig = makeRig('hound'); this.root = rig.root; let mesh!: SkinnedMesh; rig.root.traverse(o => { if (o instanceof SkinnedMesh) mesh = o; }); this.mesh = mesh; rig.root.updateMatrixWorld(true);
    const walk = (o: Object3D, p: string) => { this.bones.set(o.name, o); this.par.set(o.name, p); this.J.set(o.name, o.getWorldPosition(new Vector3())); this.off.set(o.name, o.position.clone()); this.R.set(o.name, new Quaternion()); this.P.set(o.name, new Vector3()); this.order.push(o.name); for (const c of o.children) walk(c, o.name); }; walk(rig.bone('Hips'), '');
    const geo = mesh.geometry; if (!geo.getAttribute('grain')) { const p = geo.getAttribute('position') as BufferAttribute, out = new Float32Array(p.count * 3), v = new Vector3(); mesh.skeleton.update(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); mesh.applyBoneTransform(i, v); v.applyMatrix4(mesh.matrixWorld).toArray(out, i * 3); } geo.setAttribute('grain', new Float32BufferAttribute(out, 3)); }
    mesh.material = skin(mesh.material as MeshStandardMaterial); mesh.userData.look = look; mesh.userData.gore = gore(WHOLE); mesh.castShadow = mesh.receiveShadow = true; mesh.boundingSphere = new Sphere(new Vector3(0, 0.7, 0), 2.2); mesh.frustumCulled = true; standIn(mesh, 0.045);
    this.mix = new AnimationMixer(rig.root); for (const g of ['stand', 'prowl', 'run', 'crouch', 'pounce'] as const) { const id = `hound/${g}`, clip = rig.clip(id).clone(), m = marksOf(id)!; clip.tracks = clip.tracks.filter(t => t.name !== 'Root.position'); const act = this.mix.clipAction(clip); act.play(); act.setEffectiveWeight(0); act.time = Math.random() * m.dur; this.acts.set(g, { a: act, pace: Math.abs(m.travel[2]) / m.dur, w: g === 'stand' ? 1 : 0 }); }
    const k = dog.k; this.from = [0, 1, 2, 3].map(i => { const n = LEGS[i], T = this.J.get(n + (i < 2 ? 5 : 4))!, s = i & 1 ? 1 : -1; return new Vector3(T.x - s * 0.125, T.y - 0.035, T.z - (i < 2 ? -0.33 : 0.44)); }); this.hipOff = this.J.get('Hips')!.clone().sub(k.bindP[dog.hip]);
  }
  private hipOff: Vector3; private rig: ReturnType<typeof makeRig>; private told: AnimationAction | null = null; private last = '';
  /** A death that was recorded, at second `t` of it; null when there is none. */
  dies(clip: string | null, t: number) {
    this.mesh.frustumCulled = !clip; if (!clip) { if (this.told) { this.told.stop(); this.told = null; this.last = ''; } return; }
    if (clip !== this.last) { this.told?.stop(); this.told = this.mix.clipAction(this.rig.clip(clip)); this.told.play(); this.last = clip; } this.told!.time = Math.min(t, this.told!.getClip().duration - 1e-3);
  }
  /** After hound.ts has set its bones. */
  wear(dog: Dog, s: Step, dt: number, fresh: boolean) {
    const k = dog.k, B = k.bones, R = this.R, P = this.P, set = (n: string) => R.get(n)!; this.w = fresh ? s.clip : this.w + (s.clip - this.w) * (1 - Math.exp(-dt * (s.clip > this.w ? 9 : 26))); const w = this.w < 0.01 ? 0 : this.w > 0.99 ? 1 : this.w;
    if (this.told) { for (const x of this.acts.values()) x.a.enabled = false; this.told.enabled = true; this.told.setEffectiveWeight(1); this.told.setEffectiveTimeScale(0); this.mix.update(dt); }
    else if (w > 0) { let sum = 0; const f = 1 - Math.exp(-dt * (s.go === 'pounce' ? 26 : 9)); for (const [n, x] of this.acts) { x.w += ((n === s.go ? 1 : 0) - x.w) * f; if (x.w < 0.004 && n !== s.go) x.w = 0; sum += x.w; } for (const [n, x] of this.acts) { x.a.enabled = true; x.a.setEffectiveWeight(x.w / sum); x.a.setEffectiveTimeScale(n === 'pounce' ? 0 : x.pace ? clamp(s.speed / x.pace, 0.5, 2.2) : 1); if (n === 'pounce' && s.go === 'pounce') x.a.time = Math.min(1.49, s.at); } this.mix.update(dt); }
    if (w === 1) return;
    const hq = B[dog.hip].quaternion, mq = B[dog.mid].quaternion, sq = B[dog.sho].quaternion, nq = B[dog.neck].quaternion, dq = B[dog.head].quaternion; q.setFromAxisAngle(X, 0.16);
    set('Hips').copy(hq); set('Spine1').slerpQuaternions(hq, mq, 0.6); set('Spine2').slerpQuaternions(mq, sq, 0.4); set('Chest').copy(sq); set('Neck1').slerpQuaternions(sq, nq, 0.55).multiply(q); set('Neck2').copy(nq).multiply(q); set('Head').copy(dq); set('Jaw').copy(B[dog.jaw].quaternion); for (const n of ['EarL', 'EarR']) set(n).copy(dq);
    for (let i = 0; i < 6; i++) set(`Tail${i + 1}`).copy(B[dog.tail + Math.min(3, i >> 1)].quaternion).multiply(q.setFromAxisAngle(X, -0.12 * i));
    // Bowed or lying, its head stops at the ground.
    P.get('Hips')!.copy(this.hipOff).applyQuaternion(hq).add(B[dog.hip].position); const put = (n: string) => { const p = this.par.get(n)!; return P.get(n)!.copy(this.off.get(n)!).applyQuaternion(R.get(p)!).add(P.get(p)!); }; for (const n of ['Spine1', 'Spine2', 'Chest', 'Neck1', 'Neck2', 'Head']) put(n); for (let i = 0; i < 6; i++) { a.set(0, -0.10, -0.22).applyQuaternion(set('Head')).add(P.get('Head')!); const low = 0.05 - Math.min(a.y, P.get('Head')!.y - 0.08); if (low < 0.004) break; side.set(1, 0, 0).applyQuaternion(sq); q.setFromAxisAngle(side, Math.min(0.3, low * 1.6)); for (const n of ['Neck1', 'Neck2', 'Head', 'Jaw', 'EarL', 'EarR']) set(n).premultiply(q); for (const n of ['Neck2', 'Head']) put(n); }
    LEGS.forEach((L, i) => {
      const fore = i < 2, foot = B[dog.leg + i * 3 + 2], end = fore ? 5 : 4, trunk = fore ? sq : hq, f = set(`${L}${end - 1}`).copy(foot.quaternion); set(`${L}${end}`).copy(f); const T = a.copy(foot.position).add(this.from[i]), ankle = b.copy(this.off.get(`${L}${end}`)!).applyQuaternion(f).negate().add(T), first = put(`${L}1`); let i0 = 1;
      if (fore) { c.copy(ankle).sub(first).applyQuaternion(r.copy(sq).invert()); set(`${L}1`).copy(sq).multiply(q.setFromAxisAngle(X, clamp(Math.atan2(-c.z - 0.06, -c.y) * 0.42, -0.45, 0.45))); put(`${L}2`); i0 = 2; }
      const top = P.get(`${L}${i0}`)!, b1 = this.off.get(`${L}${i0 + 1}`)!, b2 = this.off.get(`${L}${i0 + 2}`)!, l1 = b1.length(), l2 = b2.length(), v = c.copy(ankle).sub(top), m = clamp(v.length(), Math.abs(l1 - l2) * 1.05, (l1 + l2) * 0.995), u = v.normalize(); pole.set(0, 0, fore ? 1 : -1).applyQuaternion(trunk); pole.addScaledVector(u, -pole.dot(u)).normalize(); const o = (l1 * l1 + m * m - l2 * l2) / (2 * l1 * m); side.set(1, 0, 0).applyQuaternion(trunk);
      d.copy(u).multiplyScalar(l1 * o).addScaledVector(pole, l1 * Math.sqrt(Math.max(0, 1 - o * o))); aim(b1, d, side, set(`${L}${i0}`)); aim(b2, u.multiplyScalar(m).sub(d), side, set(`${L}${i0 + 1}`));
    });
    for (const n of this.order) { const o = this.bones.get(n)!, p = this.par.get(n)!; q.copy(set(n)); if (p) q.premultiply(r.copy(R.get(p)!).invert()); if (w) o.quaternion.slerp(q, 1 - w); else o.quaternion.copy(q); } const h = this.bones.get('Hips')!; h.position.lerp(P.get('Hips')!, 1 - w);
  }
}
/** Where in the clip of the spring a hound is, `t` seconds into its own leap: off the ground at 0.42, down at 0.84. Past the end, null. */
export const springAt = (t: number): number | null => t < 0.42 ? t : t < 0.84 ? 0.42 + (t - 0.42) / 0.42 * 0.62 : t < 1.4 ? 1.04 + ease((t - 0.84) / 0.56) * 0.45 : null;
