/** A sculpted body worn over the procedural one. The Actor goes on working out its own pose; this shows it on the rig from `assets/`, or, wherever a clip called what the cue is called exists, shows that clip instead.
 *  So no move is ever missing, and a new clip takes over the moment it is in the file: nothing here or in actor.ts needs to know.
 *
 *  Names looked for: every `Cue.id` in cue.ts, and for moving about `<who>/idle`, `<who>/walk/<way>`, `<who>/run/<way>`, `hero/sprint`, `hero/dodge/<way>`, where way is f fr r br b bl l fl.
 *  Everything is worked out in the body's own space, so the world is only asked for where feet are planted. */
import { BoxGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Matrix4, Mesh, MeshStandardNodeMaterial, Quaternion, SkinnedMesh, Sphere, Uint32BufferAttribute, Vector3, type AnimationClip, type BufferGeometry, type MeshStandardMaterial, type Object3D } from 'three/webgpu';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import { attribute, float, mx_noise_float, normalView, positionViewDirection, smoothstep, time, uniform, vec3 } from 'three/tsl';
import { clipIds, makeRig, marksOf, type BodyId, type Marks, type Rig } from '../assets/index.ts';
import type { Cue } from './cue.ts';
import type { Frame } from './cloth.ts';
import type { Look } from './material.ts';
import { B, limbQuat, P, side, type Pose, type Skel } from './skel.ts';

const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const SIDES = ['Left', 'Right'] as const, FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
const DEAD = { id: 'corpse-sword', base: 0.14, tip: 0.885 } as const, SWORD: Record<BodyId, { id: 'sword' | 'corpse-sword' | 'axe'; base: number; tip: number }> = { 'umbra-skull': DEAD, 'umbra-hood': DEAD, brute: { id: 'axe', base: 0.6, tip: 1.3 }, hero: { id: 'sword', base: 0.12, tip: 0.83 }, umbra: { id: 'corpse-sword', base: 0.14, tip: 0.885 } };
/** Between the eyes, and half the distance between them, in the body at rest. */
const EYES: Record<BodyId, [number, number, number, number] | null> = { hero: null, umbra: [0, 1.735, -0.13, 0.034], 'umbra-skull': null, 'umbra-hood': null, brute: null };
const X = new Vector3(1, 0, 0), UP = new Vector3(0, 1, 0), ID = new Quaternion();
const a1 = new Vector3(), a2 = new Vector3(), a3 = new Vector3(), mid = new Vector3(), end = new Vector3(), pole = new Vector3(), q1 = new Quaternion(), q2 = new Quaternion(), m4 = new Matrix4();

/** Clips that go somewhere they should not after this moment are held here instead. */
const LAST: Record<string, number> = { 'hero/plunge': 0.78 };
// --- when -----------------------------------------------------------------------
/** The moment of a captured blow to show. A man winds up for longer than the game lets him, so the start of the clip is left out and not squeezed: the body is thrown into the wound pose while it blends in, then
 *  gathers slowly, whips through contact at the exact tick, and has the rest of the time to carry through at close to its own pace. */
export function when(c: Cue, m: Marks): number {
  const n = Math.min(c.hits.length, m.hit.length); if (!n) return m.loop ? c.t % m.dur : Math.min(m.dur, c.t * clamp(m.dur / Math.max(0.05, c.dur), 1, 1.7));
  const h0 = c.hits[0], first = m.hit[0], start = Math.max(0, first - h0 * 1.75);
  if (c.t < h0) { const u = c.t / h0, rate = (first - start) / h0, k = clamp(rate * 1.55, 0, 2.9) * h0 / (first - start || 1); /* leaves at 0.6 of the mean pace, arrives at 1.5 */ const s0 = 0.6; return start + (first - start) * ((u ** 3 - 2 * u * u + u) * s0 + (3 * u * u - 2 * u ** 3) + (u ** 3 - u * u) * k); }
  let i = 0; while (i < n - 1 && c.t >= c.hits[i + 1]) i++;
  if (i < n - 1) { const u = (c.t - c.hits[i]) / (c.hits[i + 1] - c.hits[i]); return m.hit[i] + (m.hit[i + 1] - m.hit[i]) * (u + 0.16 * Math.sin(2 * Math.PI * u) / Math.PI); }
  // Off the blade at twice his pace, easing to his own.
  const t = c.t - c.hits[i]; return Math.min(LAST[c.id] ?? m.dur, m.hit[i] + t + 0.09 * (1 - Math.exp(-t / 0.09)));
}

// --- look -----------------------------------------------------------------------
export interface SkinLook extends Look { flash?: number }
const mats = new Map<BodyId, MeshStandardNodeMaterial>();
/** The sculptor's own surface, with what the game needs of it: it burns away, its eyes and edges light, and it flares when struck. */
function skinMaterial(id: BodyId, src: MeshStandardMaterial): MeshStandardNodeMaterial {
  const had = mats.get(id); if (had) return had; const m = new MeshStandardNodeMaterial({ side: DoubleSide }); m.map = src.map; m.normalMap = src.normalMap; m.normalScale.copy(src.normalScale); m.roughnessMap = src.roughnessMap; m.metalnessMap = src.metalnessMap; m.roughness = src.roughness; m.metalness = src.metalness; m.color.copy(src.color); m.alphaTest = src.alphaTest;
  const of = (o: Object3D | null | undefined) => o?.userData.look as SkinLook | undefined, grain = attribute<'vec3'>('grain', 'vec3'), glow = uniform(new Color()).onObjectUpdate(({ object }, self) => { const l = of(object); if (l) self.value.copy(l.glow); });
  const dis = uniform(0).onObjectUpdate(({ object }) => of(object)?.dissolve ?? 0), heat = uniform(0).onObjectUpdate(({ object }) => of(object)?.heat ?? 0), edge = uniform(0).onObjectUpdate(({ object }) => of(object)?.edge ?? 0), flash = uniform(0).onObjectUpdate(({ object }) => of(object)?.flash ?? 0);
  const smoke = mx_noise_float(grain.mul(vec3(9, 5, 9)).add(vec3(0, time.mul(-0.5), 0))).mul(0.62).add(mx_noise_float(grain.mul(27)).mul(0.3)).add(0.5).clamp(0.02, 0.98), rise = uniform(0).onObjectUpdate(({ object }) => of(object)?.rise ?? 0), gone = dis.mul(1.05).mul(float(1).sub(rise)).add(dis.mul(2.6).sub(grain.y.mul(0.85)).clamp(0, 1.05).mul(rise)), left = smoke.sub(gone); m.maskNode = left.greaterThan(0);
  const burn = smoothstep(0.12, 0.0, left).mul(smoothstep(0.0, 0.05, dis)), rim = float(1).sub(normalView.dot(positionViewDirection).abs()), thin = rim.pow(4), wide = rim.pow(2);
  let light = glow.mul(burn.mul(1.6).add(thin.mul(edge).mul(0.14)).add(wide.mul(heat).mul(0.2))).add(vec3(0.05, 0.055, 0.075).mul(id === 'hero' ? 1.7 : 1).mul(rim.pow(3))).add(vec3(1.0, 0.82, 0.62).mul(flash).mul(wide.mul(0.3).add(0.02)));
  const e = EYES[id]; if (e) { const p = vec3(grain.x.abs().sub(e[3]), grain.y.sub(e[1]), grain.z.sub(e[2])), d = p.mul(vec3(1, 1.5, 0.55)).length(); light = light.add(glow.mul(smoothstep(0.022, 0.004, d).mul(3.2).add(smoothstep(0.05, 0.0, d).mul(0.35)))); }
  m.emissiveNode = light; m.envMapIntensity = src.envMapIntensity; mats.set(id, m); return m;
}
/** More triangles than anyone can see from behind a hero cost the same again in every shadow map. */
const ENOUGH = 26000; let trim = false; void MeshoptSimplifier.ready.then(() => { trim = true; }, () => {});
function thin(g: BufferGeometry, at: Float32Array) {
  const ix = g.index, n = g.getAttribute('normal'), uv = g.getAttribute('uv'); if (!trim || !ix || ix.count / 3 < ENOUGH * 1.3 || !n || !uv) return; const more = new Float32Array(n.count * 5); for (let i = 0; i < n.count; i++) more.set([n.getX(i), n.getY(i), n.getZ(i), uv.getX(i), uv.getY(i)], i * 5);
  const [out] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(ix.array), at, 3, more, 5, [0.25, 0.25, 0.25, 0.6, 0.6], null, ENOUGH * 3, 0.01, []); if (out.length > 3000) g.setIndex(new Uint32BufferAttribute(out, 1));
}
/** Where each point is on the body at rest, in metres: the file packs positions into its own units. */
function grain(m: SkinnedMesh) {
  if (m.geometry.getAttribute('grain')) return; const p = m.geometry.getAttribute('position'), out = new Float32Array(p.count * 3), v = new Vector3(); m.skeleton.update();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld).toArray(out, i * 3); } thin(m.geometry, out); m.geometry.setAttribute('grain', new Float32BufferAttribute(out, 3));
}
let leather: MeshStandardNodeMaterial | null = null;

/** Where the left hand is to go, in body space, and how much of that to show. `twist` turns the shoulders to the left, `lean` tips them back. */
export interface Reach { w: number; want: number; rate: number; x: number; y: number; z: number; palm: 'up' | 'down' | 'ahead'; curl: number; twist: number; lean: number; /** A clip of this name takes the arm over. */ id: string; t: number }
const LEFT = ['Chest', 'Neck1', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', ...FINGERS.flatMap(f => [1, 2].map(j => `Left${f}${j}`))];
// --- body -----------------------------------------------------------------------
interface Part { o: Object3D; up: number; rest: Vector3 }
interface Track { bone: number; at: { evaluate(t: number): ArrayLike<number> }; hips: boolean }
interface Shoe { on: boolean; x: number; z: number; dx: number; dz: number }
export class Skin {
  readonly model = new Group(); readonly mesh: SkinnedMesh; /** The sword. Its own -Z runs to the point. */ readonly blade = new Group();
  /** Name of the clip on show, or '' when the body follows the procedural pose. */ playing = '';
  private id: BodyId; private rig: Rig; private parts: Part[] = []; private n = new Map<string, number>(); private q: Quaternion[] = []; private shown: Quaternion[] = []; private off: Quaternion[] = []; private gp: Vector3[] = []; private gq: Quaternion[] = [];
  private hips = new Vector3(); private hipsShown = new Vector3(); private hipsOff = new Vector3(); private age = 1; private span = 0.1; private first = true; private clips = new Map<string, Track[]>(); private fist: Quaternion[] = []; private open: Quaternion[] = [];
  private shoe: Shoe[] = [0, 1].map(() => ({ on: false, x: 0, z: 0, dx: 0, dz: 0 })); private grip: { p: Vector3; q: Quaternion }[]; private len: { up: number; low: number; leg: number; ankle: number; thigh: number; shin: number }; private bindArm: Quaternion[]; private sheathQ = new Quaternion(); private under = LEFT.map(() => new Quaternion()); private look: SkinLook; private skip = 0; private wx = 0; private wz = 0; private cx = 0; private cz = 0;
  constructor(id: BodyId, k: Skel, look: SkinLook) {
    this.id = id; this.look = look; const rig = this.rig = makeRig(id); this.model.add(rig.root); rig.root.updateMatrixWorld(true); let mesh!: SkinnedMesh; rig.root.traverse(o => { if (o instanceof SkinnedMesh) mesh = o; }); this.mesh = mesh;
    grain(mesh); mesh.material = skinMaterial(id, mesh.material as MeshStandardMaterial); mesh.userData.look = look; mesh.boundingSphere = new Sphere(new Vector3(0, 1, 0), 2.6); mesh.frustumCulled = true;
    const walk = (o: Object3D, up: number) => { if (/^(Cape|Skirt|Body)/.test(o.name) || /Grip$/.test(o.name)) return; const i = this.parts.length; this.parts.push({ o, up, rest: o.position.clone() }); this.n.set(o.name, i); for (const c of o.children) walk(c, i); }; walk(rig.bone('Root'), -1);
    for (const _ of this.parts) { this.q.push(new Quaternion()); this.shown.push(new Quaternion()); this.off.push(new Quaternion()); this.gp.push(new Vector3()); this.gq.push(new Quaternion()); this.fist.push(new Quaternion()); this.open.push(new Quaternion()); }
    this.grip = SIDES.map(s => { const g = rig.bone(`${s}Grip`); return { p: g.position.clone(), q: g.quaternion.clone() }; }); const L = (n: string) => this.parts[this.n.get(n)!].rest, shin = L('LeftShin').length(), low = L('LeftFoot').length(), ankle = rig.bone('LeftFoot').getWorldPosition(new Vector3()).y;
    this.len = { up: L('LeftForeArm').length(), low: L('LeftHand').length(), thigh: shin, shin: low, leg: (shin + low) / (k.thigh + k.shin), ankle };
    // Their arms rest straight out, ours half way down.
    this.bindArm = [0, 1].map(i => new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), side(i) * Math.PI / 4).multiply(k.bindQ[B.arm[i]]).invert());
    const w = rig.hold('Right', SWORD[id].id); if (w) { w.removeFromParent(); this.blade.add(w); } this.model.add(this.blade);
    // How a hand closes is taken from one that is holding a sword.
    const any = clipIds().find(c => c === (id === 'hero' ? 'hero/light1' : 'umbra/cut')); if (any) { this.sample(any, marksOf(any)!.hit[0] ?? 0); FINGERS.forEach(f => SIDES.forEach(s => [1, 2].forEach(j => { const i = this.n.get(`${s}${f}${j}`); if (i !== undefined) this.fist[i].copy(this.q[i]); }))); SIDES.forEach((s, h) => FINGERS.forEach(f => [1, 2].forEach(j => { const i = this.n.get(`${s}${f}${j}`), o = this.n.get(`Right${f}${j}`); if (i !== undefined && o !== undefined && !h) { const q = this.fist[o]; this.fist[i].set(q.x, -q.y, -q.z, q.w); } }))); }
    const sh = k.b.sheath; if (sh) {
      a1.set(...sh.d).normalize(); a2.copy(a1).negate(); a3.copy(UP).cross(a2).normalize(); this.sheathQ.setFromRotationMatrix(m4.makeBasis(a3, new Vector3().crossVectors(a2, a3), a2));
      leather ??= new MeshStandardNodeMaterial({ color: 0x1a0f0a, roughness: 0.55 }); const g = new BoxGeometry(0.058, 0.02, 0.74, 1, 1, 6), pos = g.getAttribute('position'); for (let i = 0; i < pos.count; i++) { const t = clamp(0.5 - pos.getZ(i) / 0.74), f = 1 - 0.45 * t * t; pos.setX(i, pos.getX(i) * f); pos.setY(i, pos.getY(i) * f); } g.computeVertexNormals();
      const s = new Mesh(g, leather), h = rig.bone('Hips'); s.castShadow = true; s.quaternion.copy(this.sheathQ); s.position.set(...sh.p).sub(k.bindP[B.pelvis]).addScaledVector(a1, 0.42); h.add(s);
    }
  }
  get swing() { return { bone: this.blade as Object3D, base: SWORD[this.id].base, tip: SWORD[this.id].tip }; }
  has(id: string) { return marksOf(id) !== undefined && clipIds().includes(id); }
  /** How fast a walking clip must run for its feet to keep up with the body. */
  pace(id: string, speed: number) { const m = marksOf(id)!, v = Math.hypot(m.travel[0], m.travel[2]) / m.dur; return v > 0.2 ? clamp(speed / v, 0.6, 1.6) : 1; }
  /** After a teleport, or when it comes back into sight. */
  reset() { this.first = true; this.rig.reset(); for (const s of this.shoe) { s.on = false; s.dx = s.dz = 0; } }

  // --- a captured moment ---
  private tracks(id: string) {
    let t = this.clips.get(id); if (t) return t; const c: AnimationClip = this.rig.clip(id); t = []; for (const k of c.tracks) { const [name, what] = k.name.split('.'), bone = this.n.get(name); if (bone === undefined || name === 'Root' || what === 'scale' || what === 'position' && name !== 'Hips') continue; t.push({ bone, hips: what === 'position', at: (k as unknown as { createInterpolant(): Track['at'] }).createInterpolant() }); }
    this.clips.set(id, t); return t;
  }
  private sample(id: string, t: number) { for (const q of this.q) q.identity(); for (const k of this.tracks(id)) { const v = k.at.evaluate(t); if (k.hips) this.hips.set(v[0], v[1], v[2]); else this.q[k.bone].set(v[0], v[1], v[2], v[3]).normalize(); } }
  /** Where every joint is, from `rot` and the hips. */
  private fk(rot: Quaternion[], hips: Vector3) { for (let i = 0; i < this.parts.length; i++) { const p = this.parts[i], u = p.up; if (u < 0) { this.gp[i].copy(p.rest); this.gq[i].copy(rot[i]); continue; } this.gq[i].copy(this.gq[u]).multiply(rot[i]); if (p.o.name === 'Hips') this.gp[i].copy(hips); else this.gp[i].copy(p.rest).applyQuaternion(this.gq[u]).add(this.gp[u]); } }
  private set(i: number, g: Quaternion, rot: Quaternion[]) { this.gq[i].copy(g); const u = this.parts[i].up; rot[i].copy(this.gq[u]).invert().multiply(g); }
  /** Bends one leg so that its ankle comes to `at`, the knee keeping its side. */
  private leg(i: number, at: Vector3, rot: Quaternion[], k: Skel, knee: Vector3, hinge: Vector3, foot: Quaternion) {
    const s = SIDES[i], a = this.n.get(`${s}Leg`)!, b = this.n.get(`${s}Shin`)!, c = this.n.get(`${s}Foot`)!, root = this.gp[a].copy(this.parts[a].rest).applyQuaternion(this.gq[this.parts[a].up]).add(this.gp[this.parts[a].up]); pole.copy(knee);
    k.ik(root, at, this.len.thigh, this.len.shin, pole, mid, end); limbQuat(a1.copy(mid).sub(root), hinge, q1); this.set(a, q1, rot); limbQuat(a1.copy(end).sub(mid), hinge, q1); this.gp[b].copy(mid); this.set(b, q1, rot); this.gp[c].copy(end); this.set(c, foot, rot);
  }
  /** Feet that the clip says are down stay where they came down, however far the sim carries the body over them. */
  private plant(id: string, t: number, w: Frame, dt: number, k: Skel) {
    const M = marksOf(id)!; this.fk(this.q, this.hips); for (let i = 0; i < 2; i++) {
      const s = this.shoe[i], c = this.n.get(`${SIDES[i]}Foot`)!, p = this.gp[c], down = M.plant[i ? 'right' : 'left'].some(r => t >= r[0] - 0.02 && t <= r[1]), wx = w.x + (p.x * w.cos + p.z * w.sin) * w.s, wz = w.z + (-p.x * w.sin + p.z * w.cos) * w.s;
      if (down) { if (!s.on) { s.on = true; s.x = wx + s.dx; s.z = wz + s.dz; } s.dx = s.x - wx; s.dz = s.z - wz; const l = Math.hypot(s.dx, s.dz), max = 0.34; if (l > max) { s.dx *= max / l; s.dz *= max / l; s.x = wx + s.dx; s.z = wz + s.dz; } } else { s.on = false; const e = Math.exp(-dt * 13); s.dx *= e; s.dz *= e; }
    }
    // Hips go half way with the feet, so that a long step is taken by the whole body and not by one knee.
    const [l, r] = this.shoe, bx = (l.dx + r.dx) * 0.25, bz = (l.dz + r.dz) * 0.25, body = (x: number, z: number, o: Vector3) => o.set((x * w.cos - z * w.sin) / w.s, 0, (x * w.sin + z * w.cos) / w.s); body(bx, bz, a1); this.hips.add(a1); this.fk(this.q, this.hips);
    for (let i = 0; i < 2; i++) {
      const s = this.shoe[i], n = SIDES[i], h = this.n.get(`${n}Leg`)!, c = this.n.get(`${n}Foot`)!, at = body(s.dx - bx, s.dz - bz, new Vector3()).add(this.gp[c]), low = this.len.ankle * 0.9; if (at.y < low) at.y = low; else if (at.distanceToSquared(this.gp[c]) < 1e-6) continue;
      const kn = this.gp[this.n.get(`${n}Shin`)!].clone().sub(this.gp[h]), hinge = new Vector3(1, 0, 0).applyQuaternion(this.gq[h]), toe = this.n.get(`${n}ToeBase`)!, tq = this.q[toe].clone(); this.leg(i, at, this.q, k, kn, hinge, this.gq[c].clone()); this.q[toe].copy(tq);
    }
  }

  // --- the procedural pose, on this body ---
  private follow(k: Skel, o: Pose) {
    const b = k.bones, r = this.q, put = (n: string, q: Quaternion) => { const i = this.n.get(n)!, u = this.parts[i].up; this.gp[i].copy(this.parts[i].rest).applyQuaternion(this.gq[u]).add(this.gp[u]); this.set(i, q, r); return i; }, pel = b[B.pelvis].quaternion, spi = b[B.spine].quaternion, che = b[B.chest].quaternion, hd = b[B.head].quaternion, sc = this.len.leg;
    for (const q of r) q.identity(); this.gq[0].identity(); this.gp[0].set(0, 0, 0);
    // The hip joints stand as high over the ankles, for the length of these legs, as ours do.
    const hi = this.n.get('Hips')!, lk = this.parts[this.n.get('LeftLeg')!].rest, rk = this.parts[this.n.get('RightLeg')!].rest; a1.copy(b[B.thigh[0]].position).add(b[B.thigh[1]].position).multiplyScalar(0.5); a1.y = this.len.ankle + (a1.y - k.ankle) * sc; if (a1.y < 0.17) a1.y = 0.17;
    a2.copy(lk).add(rk).multiplyScalar(0.5).applyQuaternion(pel); this.hips.copy(a1).sub(a2); this.gp[hi].copy(this.hips); this.set(hi, pel, r);
    put('Spine1', q1.copy(pel).slerp(spi, 0.65)); put('Spine2', q1.copy(spi).slerp(che, 0.5)); put('Chest', che); put('Neck1', q1.copy(che).slerp(hd, 0.3)); put('Neck2', q1.copy(che).slerp(hd, 0.65)); put('Head', hd);
    const drawn = o[P.drawn], two = o[P.two] * drawn, bl = a3.set(o[30], o[31], o[32]).normalize().clone();
    for (const i of [1, 0]) {
      const s = SIDES[i], g = this.grip[i]; put(`${s}Shoulder`, b[B.clav[i]].quaternion); const arm = put(`${s}Arm`, q1.copy(b[B.arm[i]].quaternion).multiply(this.bindArm[i])), fq = new Quaternion().copy(b[B.fore[i]].quaternion).multiply(this.bindArm[i]), hq = new Quaternion().copy(b[B.hand[i]].quaternion).multiply(this.bindArm[i]);
      const fore = put(`${s}ForeArm`, fq), out = (q: Quaternion, v: Vector3) => v.set(side(i), 0, 0).applyQuaternion(q), hold = i ? drawn : two;
      if (hold > 0.001) {
        // The grip lies across the palm: the point ahead, an edge where the knuckles are.
        const held = (q: Quaternion, f: Vector3) => { a1.copy(bl).negate(); a2.copy(f).multiplyScalar(side(i)); a2.addScaledVector(a1, -a2.dot(a1)); if (a2.lengthSq() < 1e-4) a2.set(1, 0, 0).applyQuaternion(fq).addScaledVector(a1, -a1.x); a2.normalize(); q.setFromRotationMatrix(m4.makeBasis(a2, new Vector3().crossVectors(a1, a2), a1)); return q.multiply(q2.copy(g.q).invert()); };
        const grip = held(new Quaternion(), out(fq, new Vector3()));
        if (!i) {
          // Second hand: brought to the hilt whatever the length of the arm.
          const R = this.grip[1], rh = this.n.get('RightHand')!, hilt = R.p.clone().applyQuaternion(this.gq[rh]).add(this.gp[rh]).addScaledVector(bl, -0.115), wrist = hilt.sub(g.p.clone().applyQuaternion(grip)), root = this.gp[arm], el = this.gp[fore].clone(), was = el.clone().add(out(fq, new Vector3()).multiplyScalar(this.len.low)); wrist.lerp(was, 1 - two);
          k.ik(root, wrist, this.len.up, this.len.low, pole.copy(el).sub(root), mid, end); const turn = (j: number, from: Vector3, to: Vector3) => { q1.setFromUnitVectors(from.normalize(), to.normalize()).multiply(this.gq[j]); this.set(j, q1, r); }; const e2 = mid.clone(), h2 = end.clone(); turn(arm, out(this.gq[arm], new Vector3()), e2.clone().sub(root)); this.gp[fore].copy(e2); this.gq[fore].copy(fq); turn(fore, out(fq, new Vector3()), h2.sub(e2)); fq.copy(this.gq[fore]);
        }
        hq.slerp(grip, hold);
      }
      // Half of any turn of the wrist is taken by the forearm, as it is in an arm.
      q1.copy(fq).invert().multiply(hq); const tw = 2 * Math.atan2(q1.x, q1.w), t = Math.atan2(Math.sin(tw), Math.cos(tw)); q2.setFromAxisAngle(X, clamp(t, -1.8, 1.8) * 0.5); fq.multiply(q2); this.set(fore, fq, r); put(`${s}Hand`, hq);
      const curl = Math.max(o[P.curl[i]], hold > 0.5 ? 1 : 0); for (const f of FINGERS) for (const j of [1, 2]) { const n = this.n.get(`${s}${f}${j}`); if (n !== undefined) r[n].slerpQuaternions(this.open[n], this.fist[n], clamp(curl)); }
    }
    for (let i = 0; i < 2; i++) {
      const foot = b[B.foot[i]], th = b[B.thigh[i]], at = new Vector3(0, this.len.ankle - k.ankle, 0).applyQuaternion(foot.quaternion).add(foot.position), knee = b[B.shin[i]].position.clone().sub(th.position), hinge = new Vector3(1, 0, 0).applyQuaternion(th.quaternion); this.leg(i, at, r, k, knee, hinge, foot.quaternion);
      r[this.n.get(`${SIDES[i]}ToeBase`)!].copy(foot.quaternion).invert().multiply(b[B.toe[i]].quaternion);
    }
  }

  /** The left arm brought to a point in body space, the shoulders going with it, over whatever pose is on show. */
  private reach(a: Reach, k: Skel) {
    const r = this.shown, i = (n: string) => this.n.get(n)!, ch = i('Chest'), nk = i('Neck1'), arm = i('LeftArm'), fo = i('LeftForeArm'), ha = i('LeftHand'), keep = LEFT.map(n => { const j = this.n.get(n); return j === undefined ? null : [j, r[j].clone()] as [number, Quaternion]; }), done = () => { for (const q of keep) if (q) { q1.copy(r[q[0]]); r[q[0]].slerpQuaternions(q[1], q1, a.w); } };
    if (this.has(a.id)) { for (const t of this.tracks(a.id)) if (!t.hips && LEFT.includes(this.parts[t.bone].o.name)) { const v = t.at.evaluate(Math.min(a.t, marksOf(a.id)!.dur)); r[t.bone].set(v[0], v[1], v[2], v[3]); } done(); return; }
    r[ch].multiply(q1.setFromAxisAngle(UP, a.twist)).multiply(q1.setFromAxisAngle(X, a.lean)); r[nk].premultiply(q1.setFromAxisAngle(UP, -a.twist * 0.9)).premultiply(q1.setFromAxisAngle(X, -a.lean * 0.8)); this.fk(r, this.hipsShown);
    const root = this.gp[arm].clone(), at = new Vector3(a.x, a.y, a.z); pole.set(-0.55, -0.75, 0.25).applyQuaternion(this.gq[ch]); k.ik(root, at, this.len.up, this.len.low, pole, mid, end); const el = mid.clone(), wr = end.clone(), aim = (j: number, d: Vector3) => { const from = new Vector3(-1, 0, 0).applyQuaternion(this.gq[j]); this.set(j, q1.setFromUnitVectors(from, d.normalize()).multiply(this.gq[j]).clone(), r); };
    aim(arm, el.clone().sub(root)); this.gp[fo].copy(el); this.gq[fo].copy(this.gq[arm]); aim(fo, wr.sub(el)); const f = new Vector3(-1, 0, 0).applyQuaternion(this.gq[fo]), palm = a.palm === 'up' ? new Vector3(0, 1, 0) : a.palm === 'down' ? new Vector3(0, -1, 0) : new Vector3(0, 0.1, -1).normalize(), fing = a.palm === 'ahead' ? new Vector3(0, 1, 0).addScaledVector(f, 0.35) : f;
    // Fingers run on from the arm, the palm faces what it works on; the forearm takes half the turn.
    a1.copy(fing).addScaledVector(palm, -fing.dot(palm)); if (a1.lengthSq() < 1e-3) a1.set(0, 0, -1); a1.normalize().negate(); a2.copy(palm).negate(); const h = new Quaternion().setFromRotationMatrix(m4.makeBasis(a1, a2, new Vector3().crossVectors(a1, a2))), bent = this.gq[fo].clone().invert().multiply(h), tw = 2 * Math.atan2(bent.x, bent.w); this.set(fo, this.gq[fo].clone().multiply(q2.setFromAxisAngle(X, clamp(Math.atan2(Math.sin(tw), Math.cos(tw)), -2, 2) * 0.6)), r); this.set(ha, h, r);
    for (const g of FINGERS) for (const j of [1, 2]) { const n = this.n.get(`Left${g}${j}`); if (n !== undefined) r[n].slerpQuaternions(this.open[n], this.fist[n], a.curl); } done();
  }

  /** One frame. `cue`: what is asked for, or null. `dt`: seconds of the game for cloth and feet. `live`: seconds that go on in a hold, for blending. */
  show(k: Skel, o: Pose, w: Frame, cue: Cue | null, dt: number, live: number, wind: Vector3, floor: number, shiver: number, far = false, left: Reach | null = null) {
    const was = this.playing, on = cue && this.has(cue.id) ? cue.id : ''; let t = 0; if (on) { t = when(cue!, marksOf(on)!); this.sample(on, t); if (on !== was || cue!.fresh) for (const s of this.shoe) s.on = false; this.plant(on, t, w, dt, k); } else this.follow(k, o);
    this.playing = on; const cut = on !== was || !!on && cue!.fresh;
    const cold = this.first; if (this.first) { this.first = false; this.age = 1; } else if (cut) { this.age = 0; this.span = on ? /flinch|stagger|down|launch/.test(on) ? 0.05 : /^hero\/(light|turn|dash|riposte)/.test(on) ? 0.075 : 0.1 : cue && /flinch|stagger|down|launch|Hit|finish/.test(cue.id) ? 0.06 : 0.24; this.hipsOff.copy(this.hipsShown).sub(this.hips); this.off.forEach((q, i) => { q.copy(this.shown[i]).multiply(q1.copy(this.q[i]).invert()); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); }); }
    this.age = Math.min(1, this.age + live / this.span); const u = this.age, e = 1 - u * u * (3 - 2 * u); this.parts.forEach((p, i) => { const s = this.shown[i].copy(this.q[i]); if (e > 0) s.premultiply(q1.slerpQuaternions(ID, this.off[i], e)); p.o.quaternion.copy(s); }); this.hipsShown.copy(this.hips); if (e > 0) this.hipsShown.addScaledVector(this.hipsOff, e);
    const hip = this.parts[this.n.get('Hips')!].o; hip.position.copy(this.hipsShown); if (shiver) hip.position.x += shiver; if (left) { const keep = this.under; LEFT.forEach((n, i) => { const j = this.n.get(n); if (j !== undefined) keep[i].copy(this.shown[j]); }); this.reach(left, k); LEFT.forEach(n => { const j = this.n.get(n); if (j !== undefined) this.parts[j].o.quaternion.copy(this.shown[j]); }); }
    // The sword is in the hand, or on its way to the hip.
    this.fk(this.shown, hip.position); const rh = this.n.get('RightHand')!, g = this.grip[1]; this.blade.position.copy(g.p).applyQuaternion(this.gq[rh]).add(this.gp[rh]); this.blade.quaternion.copy(this.gq[rh]).multiply(g.q);
    const sh = k.b.sheath, d = on ? 1 : o[P.drawn]; if (sh && d < 0.999) { const h = this.n.get('Hips')!; a1.set(...sh.p).sub(k.bindP[B.pelvis]).applyQuaternion(this.gq[h]).add(this.gp[h]); this.blade.position.lerp(a1, 1 - d); this.blade.quaternion.slerp(q1.copy(this.gq[h]).multiply(this.sheathQ), 1 - d); }
    // Cloth lives in a world that goes part of the way with the body, or a cloak would be left behind by a sprint and then crack like a whip.
    const top = this.model.parent?.parent, at = top?.position; if (cold || Math.hypot(w.x - this.wx, w.z - this.wz) > 2) this.cx = this.cz = 0; else { this.cx += (w.x - this.wx) * 0.78; this.cz += (w.z - this.wz) * 0.78; } this.wx = w.x; this.wz = w.z;
    // The pose under the arm is what the next blend starts from.
    if (left) LEFT.forEach((n, i) => { const j = this.n.get(n); if (j !== undefined) this.shown[j].copy(this.under[i]); });
    this.skip ^= 1; if (far && !this.skip) return; if (at) { at.x -= this.cx; at.z -= this.cz; } this.rig.update(far ? dt * 2 : dt, wind, floor); if (at) { at.x += this.cx; at.z += this.cz; }
  }
  /** Tells the procedural pose where this body has its feet, so that it can take them over without a slip. */
  feet(o: Pose) { for (let i = 0; i < 2; i++) { const p = this.gp[this.n.get(`${SIDES[i]}Foot`)!], f = P.foot[i]; o[f] = p.x; o[f + 1] = 0.08; o[f + 2] = p.z; } }
  set cast(on: boolean) { this.model.traverse(o => { if ((o as Mesh).isMesh) o.castShadow = on; }); }
  get flash() { return this.look.flash ?? 0; } set flash(v: number) { this.look.flash = v; }
}
