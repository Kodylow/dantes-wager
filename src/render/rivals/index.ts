/** The bodies of the men who come back (sim/rivals/). One figure for each place the sim keeps for them, re-made for whoever comes: what he lost is gone, and he has it with him.
 *  It reads the sim and never changes it. */
import { AdditiveBlending, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Quaternion, RingGeometry, SkinnedMesh, CatmullRomCurve3, TubeGeometry, Sprite, SpriteNodeMaterial, TorusGeometry, Vector3, Color, type MeshStandardMaterial, type Object3D, type Scene } from 'three/webgpu';
import { mx_noise_float } from '../noise.ts';
import { color, float, positionLocal, smoothstep, uniform, uv, vec3 } from 'three/tsl';
import type { Enemy, Sim } from '../../sim/sim.ts';
import { RIVAL, type Body } from '../../sim/rivals/rivals.ts';
import type { Cut, Kind } from '../../sim/rivals/record.ts';
import type { Lost } from '../../sim/types.ts';
import { clamp } from '../../sim/math.ts';
import { SHOTS } from '../../sim/rivals/forms.ts';
import { makeRig, ready, UMBRAS, type BodyId } from '../assets/index.ts';
import { Actor } from '../body/actor.ts';
import { CAST } from '../body/cast.ts';
import { BY_FIRE } from '../arena/place.ts';
import { standIn } from '../body/shade.ts';
import type { Reach } from '../body/skin.ts';
import type { Rig } from '../characters.ts';
import { Carver } from './carve.ts';
import { CH, Hound } from '../body/hound.ts';
import { hide, paint, surface, type Hide } from './surface.ts';

type Loss = Exclude<Cut, 'whole'>;
/** Taller than the many by a head, near enough. */ const SIZE = 1.22;
const UP = new Vector3(0, 1, 0), a = new Vector3(), b = new Vector3(), c = new Vector3(), q = new Quaternion(), q2 = new Quaternion(), m = new Matrix4(), s = new Vector3(), smooth = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const LOSS: Record<Lost, Loss> = { head: 'head', armL: 'armL', armR: 'armR', legL: 'leg', legR: 'leg', half: 'half' };

/** Cords from one thing to another: a head's hair, or what still joins a man cut in two. */
class Cords {
  readonly mesh: InstancedMesh; private seeds: number[];
  constructor(n: number, r: number, tint: number, glow: number) { const g = new CylinderGeometry(r, r * 0.6, 1, 5, 1, true); g.translate(0, 0.5, 0); const k = new MeshStandardNodeMaterial({ color: tint, roughness: 0.5 }); k.emissiveNode = color(glow); this.mesh = new InstancedMesh(g, k, n); this.mesh.frustumCulled = false; this.seeds = Array.from({ length: n }, (_, i) => i * 2.399); }
  /** `wa`, `wb`: how widely they are spread at each end. */
  lay(from: Vector3, to: Vector3, wa: number, wb: number, t: number) {
    const len = from.distanceTo(to); this.seeds.forEach((k, i) => { const r = Math.sqrt((i + 0.5) / this.seeds.length); a.set(Math.cos(k) * r * wa, 0, Math.sin(k) * r * wa).add(from); b.set(Math.cos(k + 0.5) * r * wb + Math.sin(t * 7 + k) * 0.012 * len, 0, Math.sin(k + 0.5) * r * wb).add(to).sub(a); const l = b.length(); this.mesh.setMatrixAt(i, m.compose(a, q.setFromUnitVectors(UP, b.divideScalar(l || 1)), s.set(1, l, 1))); }); this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardNodeMaterial).dispose(); this.mesh.dispose(); }
}
/** A soft light in the air, for a thing that shines: round it, and not over its face. No lamp: how many of those there are is part of every shader. */
const halo = (tint: number) => { const k = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }), on = uniform(1), d = uv().sub(0.5).length().mul(2); k.colorNode = vec3(new Color(tint).r, new Color(tint).g, new Color(tint).b).mul(smoothstep(1, 0.1, d).pow(2.4)).mul(smoothstep(0.02, 0.36, d)).mul(on); k.opacityNode = float(1); const o = new Sprite(k); return { o, on }; };

/** A ring that runs out over the ground from a cry or a stamp. */
class Ring {
  readonly mesh: Mesh; private on = uniform(0);
  constructor() { const k = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2 }); const r = positionLocal.xy.length(), w = mx_noise_float(positionLocal.mul(9)).mul(0.5).add(0.5); k.colorNode = vec3(1.4, 0.42, 0.12).mul(smoothstep(0.72, 0.97, r).pow(2)).mul(smoothstep(1, 0.985, r)).mul(smoothstep(0.25, 0.7, w).mul(0.8).add(0.2)).mul(this.on); this.mesh = new Mesh(new RingGeometry(0.72, 1, 64), k); this.mesh.rotation.x = -Math.PI / 2; this.mesh.visible = false; }
  /** `u`: 0 to 1 as it runs out to `far` metres. */
  run(e: Enemy, u: number, far: number) { const on = this.mesh.visible = u > 0 && u < 1; if (!on) return; this.mesh.position.set(e.p.x, e.p.y + 0.12, e.p.z); this.mesh.scale.setScalar(0.5 + far * u); this.on.value = (1 - u) ** 1.5; }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshBasicNodeMaterial).dispose(); }
}
/** The bow of an archer who has come back, along the blade it takes the place of, and its string: to his jaws when he draws. */
class Bow {
  readonly wood: Mesh; readonly loose = new Group(); private strings: Mesh[]; private arrow: Mesh; private tips = [new Vector3(), new Vector3()];
  constructor() {
    const pts = Array.from({ length: 15 }, (_, i) => { const t = i / 7 - 1, u = Math.abs(t); return new Vector3(0, -0.23 * (1 - t * t) + 0.23 - (u > 0.85 ? (u - 0.85) * 0.5 : 0), t * 0.8); }), k = new MeshStandardNodeMaterial({ color: 0x3a2a1c, roughness: 0.55 }), c = new MeshStandardNodeMaterial({ color: 0xb9ae98, roughness: 0.6 }); this.tips[0]!.copy(pts[0]!); this.tips[1]!.copy(pts[14]!);
    this.wood = new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 24, 0.021, 7), k); this.wood.castShadow = true; const g = new CylinderGeometry(0.004, 0.004, 1, 4); g.translate(0, 0.5, 0); this.strings = [new Mesh(g, c), new Mesh(g, c)]; const s = new CylinderGeometry(0.009, 0.009, 1, 5); s.translate(0, 0.5, 0); this.arrow = new Mesh(s, c); this.loose.add(...this.strings, this.arrow);
  }
  /** `jaw`: where the string is drawn to, by `draw` of the way. */
  string(jaw: Vector3, draw: number) {
    this.wood.updateWorldMatrix(true, false); const [p, r] = this.tips.map((t, i) => (i ? b : a).copy(t).applyMatrix4(this.wood.matrixWorld)); const nock = c.copy(p!).add(r!).multiplyScalar(0.5).lerp(jaw, draw), lay = (o: Mesh, from: Vector3, to: Vector3, l = 0) => { this.v.copy(to).sub(from); const n = this.v.length() || 1; o.position.copy(from); o.quaternion.setFromUnitVectors(UP, this.v.divideScalar(n)); o.scale.set(1, l || n, 1); };
    lay(this.strings[0]!, nock, p!); lay(this.strings[1]!, nock, r!); this.arrow.visible = draw > 0.05; if (this.arrow.visible) lay(this.arrow, nock, this.grip.set(0, 0, 0).applyMatrix4(this.wood.matrixWorld), 0.95);
  }
  private v = new Vector3(); private grip = new Vector3();
  dispose() { for (const o of [this.wood, ...this.strings, this.arrow]) { o.geometry.dispose(); (o.material as MeshStandardNodeMaterial).dispose(); } }
}
/** How large each stands, and how large his head is once it is off him. */
/** Triangles in one of them, whatever his size: what a fiend has. A giant is made with twice that, and the arena has none to spare. */
const MOST = 14000;
const MAKE: Record<Exclude<Kind, 'hound'>, { size: number; head: number; /** See Hide. Iron keeps more of its colour than skin. */ pale: number }> = { umbra: { size: SIZE, head: 1.3, pale: 0.8 }, brute: { size: 1.56, head: 1.75, pale: 0.36 }, archer: { size: 1.24, head: 1.3, pale: 0.5 } };

/** One place for a man to stand. */
class Man implements Rig {
  root: Object3D; private actor: Actor; private carver: Carver; private skin: Hide = hide(); private upper: Mesh; private upperHide: Hide = hide(); private extra = new Group(); private body: Body | null = null; private cuts = ''; private t = 0; private steel: Object3D[];
  /** His head in its own frame, the crown at the origin. */ private head = new Group(); private headHide = hide(); private crown = new Vector3(); private hair = new Cords(11, 0.011, 0x120c0a, 0); private gut = new Cords(16, 0.016, 0x3a0604, 0x2a0400); private lamp = halo(0xff7a2a); private ring = new Ring(); private bow: Bow | null = null; private kind: Exclude<Kind, 'hound'>;
  /** The arm he carries, along the blade it takes the place of. */ private arm = new Group(); private armHide = hide(); private armLen = 0.6; private bear: Reach = { w: 0, want: 0, rate: 9, x: -0.4, y: 1.3, z: -0.4, palm: 'down', curl: 1, twist: 0, lean: 0, id: 'none', t: 0 };
  private at = new Vector3(); private v = new Vector3(); private hand: Object3D; private grip: Object3D; private pieces = new Map<Loss, Mesh>(); private flying: { o: Mesh; v: Vector3; spin: Vector3; floor: number }[] = []; private mat: MeshStandardNodeMaterial; private scarf: Mesh; private chest: Object3D;
  constructor(id: BodyId, nth: number, kind: Exclude<Kind, 'hound'> = 'umbra') {
    this.kind = kind; for (const h of [this.skin, this.upperHide, this.headHide, this.armHide]) h.pale = MAKE[kind].pale; const A = this.actor = new Actor({ ...CAST[kind]!(), skin: id, scale: MAKE[kind].size }, nth), body = A.body; this.root = A.root; this.carver = new Carver(body, false, MOST); this.mat = surface(body.material as unknown as MeshStandardMaterial); this.steel = [...A.skin!.blade.children];
    // The skin the actor wears has already been made its own; what the sculptor gave it is still on it.
    body.material = this.mat; body.userData.hide = this.skin; this.upper = body.clone(false) as unknown as Mesh; this.upper.userData = { look: A.look, hide: this.upperHide }; standIn(this.upper, 0.06); this.upper.visible = false; body.parent!.add(this.upper); this.hand = A.root.getObjectByName('LeftHand')!; this.grip = A.skin!.blade; this.chest = A.root.getObjectByName('Chest')!;
    const h = this.carver.loose('head'), top = new Vector3(0, 0, 0); { const P = h.geometry.getAttribute('position'); for (let i = 0; i < P.count; i++) if (P.getY(i) > top.y) top.fromBufferAttribute(P, i); } this.crown.copy(top); this.head.add(this.piece('head', h.geometry, this.headHide)); this.head.children[0]!.position.copy(top).negate(); this.head.scale.setScalar(MAKE[kind].head); /* Larger than it was on him, so that it reads from where the player stands. */ this.head.add(this.lamp.o); this.lamp.o.position.y = -0.14; this.lamp.o.scale.setScalar(1.5);
    const l = this.carver.loose('armL'), arm = this.piece('armL', l.geometry, this.armHide); this.armLen = l.far.length(); /* Held by the wrist, the shoulder is the club. */ arm.quaternion.setFromUnitVectors(a.copy(l.far).normalize(), b.set(0, 0, 1)); arm.position.set(0, 0, -this.armLen + 0.12); this.arm.add(arm);
    if (kind === 'archer') { this.bow = new Bow(); this.grip.add(this.bow.wood); this.extra.add(this.bow.loose); }
    this.scarf = new Mesh(new TorusGeometry(0.115, 0.042, 8, 20), new MeshStandardNodeMaterial({ color: 0x7c0d0b, roughness: 0.9 })); this.scarf.castShadow = true; for (const o of [this.head, this.hair.mesh, this.gut.mesh, this.ring.mesh]) { o.visible = false; this.extra.add(o); } this.extra.name = 'rival';
  }
  private piece(k: Loss, g: import('three/webgpu').BufferGeometry, h: Hide) { const o = new Mesh(g, this.mat); o.castShadow = true; o.userData = { hide: h, look: this.actor.look }; this.pieces.set(k, o); return o; }
  join(scene: Scene) { scene.add(this.root, this.extra); this.extra.traverse(o => o.layers.enable(BY_FIRE)); this.arm.traverse(o => o.layers.enable(BY_FIRE)); }

  /** Made again for whoever this is, and as he is now. */
  private dress(e: Enemy, B: Body) {
    const lost: Loss[] = []; if (B.cut !== 'whole') lost.push(B.cut === 'armR' ? 'armL' : B.cut); const right = B.cut === 'armR'; if (e.state === 'dead') for (const l of e.lost) { let k = LOSS[l]; if (right && k === 'armR') k = 'armL'; if (!lost.includes(k)) lost.push(k); } const key = B.r.id + B.r.met + B.out + right + lost.join(); if (this.cuts === key) return; const before = this.cuts.startsWith(B.r.id + B.r.met); this.cuts = key; this.body = B; const split = B.cut === 'half', g = this.actor.body;
    g.geometry = split ? this.carver.cut(['half']) : this.carver.cut(lost); this.upper.visible = split; if (split) this.upper.geometry = lost.length > 1 ? this.carver.cut(['half'], true) : this.carver.cut(['half'], true);
    for (const o of this.steel) o.visible = !this.bow && B.cut !== 'armL' && !right; if (!this.bow && (B.cut === 'armL' || right)) this.grip.add(this.arm); else this.arm.removeFromParent(); this.root.children[0]!.scale.x = right ? -1 : 1;
    const fire = B.out ? null : B.brand; for (const h of [this.skin, this.upperHide, this.headHide, this.armHide]) { paint(h, fire); h.scars.set(0, 0, 0, 0); h.half = 0; h.eyes = 1; } const S = this.skin.scars; for (const d of B.r.deeds) { if (!d.cut || d.cut === B.cut || d.what === 'spared') continue; if (d.cut === 'head') S.x = 1; else if (d.cut === 'armL') S.y = 1; else if (d.cut === 'armR') S.z = 1; else if (d.cut === 'leg') S.w = 1; else if (d.cut === 'half') this.skin.half = 1; } for (const h of [this.upperHide, this.headHide, this.armHide]) { h.scars.copy(S); h.half = this.skin.half; }
    // What he wears round his neck is a strip of Dante's own cloak.
    if (B.r.wins && B.cut !== 'head' && B.cut !== 'half') { this.chest.add(this.scarf); this.scarf.position.set(0, 0.27, -0.005); this.scarf.rotation.set(Math.PI / 2 - 0.12, 0, 0); } else this.scarf.removeFromParent();
    if (before && e.state === 'dead') for (const k of lost) if (k !== (right ? 'armL' : B.cut)) this.shed(e, k);
  }
  /** Something comes off him and is gone from him. */
  private shed(e: Enemy, k: Loss) {
    if (k === 'half') return; let o = this.pieces.get(k); if (!o) { const l = this.carver.loose(k); o = this.piece(k, l.geometry, this.armHide); } o.removeFromParent(); const j = this.root.getObjectByName({ head: 'Head', armL: 'LeftArm', armR: 'RightArm', leg: 'LeftLeg' }[k])!; j.getWorldPosition(o.position); o.quaternion.identity(); o.rotation.y = this.root.rotation.y; this.extra.add(o); const f = e.blow ?? { x: 0, z: 0 }; this.flying.push({ o, v: new Vector3(f.x * 3.4 + Math.sin(this.t * 91) * 1.2, 4.6, f.z * 3.4 + Math.cos(this.t * 57) * 1.2), spin: new Vector3(7, 3, 5), floor: e.p.y + 0.1 });
  }
  enemy(e: Enemy, dt: number) {
    const B = e.rival ?? this.body, on = this.root.visible && !!B; this.extra.visible = on; if (!on || !B) { if (this.flying.length) { for (const f of this.flying) f.o.removeFromParent(); this.flying.length = 0; this.home(); } return; }
    if (this.body !== B) { this.cuts = ''; this.v.set(0, 0, 0); this.at.set(0, -99, 0); } this.t += dt; this.dress(e, B); const A = this.actor, act = e.act?.id ?? '', t = e.act?.t ?? 0, dead = e.state === 'dead'; this.carry(B, act, t, dead, dt); A.bear = this.bear.w > 0.01 ? this.bear : null; A.enemy(e, dt); this.root.updateMatrixWorld(true);
    const X = e.p, yaw = this.root.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (B.cut === 'head') this.lantern(e, B, act, t, dt, fx, fz); else this.head.visible = this.hair.mesh.visible = false; if (this.bow) { const L = act ? SHOTS[act] : undefined, n = L ? L[e.act!.n] : undefined, from = L && e.act!.n ? L[e.act!.n - 1]!.at + 0.1 : 0.2; this.root.getObjectByName('Head')!.getWorldPosition(this.jaw); this.jaw.y -= 0.02; this.jaw.x += fx * 0.12; this.jaw.z += fz * 0.12; this.bow.string(this.jaw, n ? smooth((t - from) / Math.max(0.2, (n.at - from) * 0.7)) : 0); } this.ring.run(e, act === 'cry' ? (t - 1.13) / 0.35 : act === 'quake' ? (t - 1.08) / 0.4 : 0, 5.2); if (B.cut === 'half') this.sunder(act, t, dead); else this.gut.mesh.visible = false; if (B.cut === 'armL' || B.cut === 'armR') this.fling(act, t, fx, fz);
    for (const f of this.flying) { f.v.y -= 17 * dt; f.o.position.addScaledVector(f.v, dt); if (f.o.position.y < f.floor) { f.o.position.y = f.floor; if (f.v.y < -1) { f.v.y *= -0.35; f.v.x *= 0.55; f.v.z *= 0.55; f.spin.multiplyScalar(0.5); } else { f.v.set(0, 0, 0); f.spin.set(0, 0, 0); } } f.o.rotation.x += f.spin.x * dt; f.o.rotation.y += f.spin.y * dt; f.o.rotation.z += f.spin.z * dt; } void X;
  }
  /** Pieces that flew are put back where they belong when he has gone. */
  private home() { const h = this.pieces.get('head')!, l = this.pieces.get('armL')!; if (h.parent !== this.head) { this.head.add(h); h.position.copy(this.crown).negate(); h.quaternion.identity(); } if (l.parent !== this.arm) { this.arm.add(l); const g = l.geometry.getAttribute('position'); let d = 0; for (let i = 0; i < g.count; i++) { a.fromBufferAttribute(g, i); if (a.lengthSq() > d) { d = a.lengthSq(); c.copy(a); } } l.quaternion.setFromUnitVectors(c.normalize(), b.set(0, 0, 1)); l.position.set(0, 0, -this.armLen + 0.12); } this.cuts = ''; this.body = null; }

  /** Where he holds the thing in his left hand. */
  private carry(B: Body, act: string, t: number, dead: boolean, dt: number) {
    const R = this.bear, has = B.cut === 'head' && !B.head && !dead; let x = -0.5, y = 1.32, z = -0.42, w = 0.92; if (act === 'cry') { const u = smooth(t / 0.7) * (1 - smooth((t - 1.6) / 0.5)); /* Out to the side: in front of his neck it would only look like a head. */ x = -0.5 - 0.22 * u; y = 1.32 + 0.68 * u; z = -0.42 + 0.06 * u; w = 1; } else if (act === 'bowl' || B.firm > RIVAL.blind.firm - 0.5) w = 0; /* The clip has the hand. */ else if (act === 'lantern') { const [, th] = this.orbit(t); const u = smooth(t / 0.3) * (1 - smooth((t - 1.75) / 0.5)); x = -0.5 * (1 - u) + Math.sin(th) * 0.55 * u - 0.12 * u; z = -0.42 * (1 - u) - Math.cos(th) * 0.5 * u; y = 1.32 + (t < 0.8 ? 0.75 : 0.2) * u; w = 1; } else if (act) w = 0.75;
    if (!has) w = 0; const k = 1 - Math.exp(-dt * 14); R.w += (w - R.w) * k; R.x += (x - R.x) * k * 1.6; R.y += (y - R.y) * k * 1.6; R.z += (z - R.z) * k * 1.6;
  }
  /** The head on its hair, swung: how long the hair is, and which way it lies, 0 ahead and growing to his right. Through the front as each of the two blows lands. */
  private orbit(t: number): [number, number] { const w = Math.PI * 2 / 0.49, th = t < 0.8 ? -(0.98 - 0.8) * w - (0.8 - t) * (6 + 5 * t) : (t - 0.98) * w; return [0.3 + 2.25 * smooth((t - 0.62) / 0.3) * (1 - smooth((t - 1.62) / 0.35)), th]; }
  private lantern(e: Enemy, B: Body, act: string, t: number, dt: number, fx: number, fz: number) {
    const H = this.head, dead = e.state === 'dead'; H.visible = true; const low = this.kind === 'brute' ? 0.24 : 0.14; this.hand.getWorldPosition(c); let k = 1 - Math.exp(-dt * 16), hair = 0.1; const want = b; let glow = 0.55 + 0.12 * Math.sin(this.t * 9) * Math.sin(this.t * 3.1); let spin = 0;
    if (B.head) { want.set(B.head.p.x, B.head.p.y + low, B.head.p.z); k = 1; spin = Math.hypot(B.head.v.x, B.head.v.z); glow = 0.35; }
    else if (dead) { this.v.y -= 15 * dt; want.copy(this.at).addScaledVector(this.v, dt); if (want.y < e.p.y + 0.3) { want.y = e.p.y + 0.3; this.v.set(this.v.x * 0.9, 0, this.v.z * 0.9); } k = 1; glow = Math.max(0, 0.5 - e.t); }
    else if (act === 'lantern' && t < 2) { const [r, th] = this.orbit(t), rx = -fz, rz = fx; hair = r; want.set(c.x + (fx * Math.cos(th) + rx * Math.sin(th)) * r, c.y + (t < 0.8 ? 0.12 : -0.12), c.z + (fz * Math.cos(th) + rz * Math.sin(th)) * r); k = 1; glow = 1.3; }
    else { want.copy(c); want.y -= hair; this.v.set(0, 0, 0); if (act === 'cry') { const u = smooth((t - 0.5) / 0.65); glow = 0.6 + 2.4 * u * (1 - smooth((t - 1.4) / 0.5)); want.x += Math.sin(t * 71) * 0.02 * u; want.z += Math.cos(t * 63) * 0.02 * u; } }
    if (this.at.y < -50) k = 1; const px = this.at.x, py = this.at.y, pz = this.at.z; this.at.lerp(want, k); if (!B.head && !dead && dt > 0 && py > -50) this.v.set((this.at.x - px) / dt * 0.4, 1.5, (this.at.z - pz) / dt * 0.4);
    const up = B.head ? null : a.copy(c).sub(this.at), yaw = this.root.rotation.y; H.position.copy(this.at); q.setFromAxisAngle(UP, yaw); if (up && up.lengthSq() > 1e-4 && !dead) { q2.setFromUnitVectors(UP, up.normalize()); q.premultiply(q2); } else if (B.head) { this.roll += spin * dt * 7; q.multiply(q2.setFromAxisAngle(a.set(1, 0, 0), this.roll)); if (spin < 0.05) this.roll *= 0.9; } H.quaternion.copy(q);
    this.lamp.on.value = Math.min(1.05, glow) * (B.brand === 'ice' ? 0.7 : 1); this.headHide.eyes = 1 + glow * 2.2; this.hair.mesh.visible = !B.head && !dead; if (this.hair.mesh.visible) this.hair.lay(c, this.at, 0.012, 0.055, this.t);
  }
  private roll = 0; private jaw = new Vector3();
  /** His upper half stands a hand above his lower. When he strikes, it goes. */
  private sunder(act: string, t: number, dead: boolean) {
    const o = this.upperHide.off, u = act === 'sunder' ? smooth((t - 0.62) / 0.24) * (1 - smooth((t - 1.05) / 0.55)) : 0, back = act === 'sunder' ? smooth(t / 0.5) * (1 - smooth((t - 0.6) / 0.15)) : 0, S = SIZE; o.set(Math.sin(this.t * 1.7) * 0.03, dead ? 0 : 0.17 + 0.03 * Math.sin(this.t * 2.6) + 0.12 * u, (-2.7 * u + 0.45 * back) / S); this.grip.position.add(o); this.grip.updateMatrixWorld(true);
    const sp = this.root.getObjectByName('Spine1')!; sp.getWorldPosition(c); this.gut.mesh.visible = true; const yaw = this.root.rotation.y; a.copy(o).multiplyScalar(S).applyAxisAngle(UP, yaw); this.at.copy(c).add(a); this.at.y += 0.05; c.y -= 0.02; this.gut.lay(c.clone(), this.at.clone(), 0.13, 0.12, this.t);
  }
  /** The arm thrown out before him, end over end, and back to the hand that threw it. */
  private fling(act: string, t: number, _fx: number, _fz: number) { const g = this.arm; if (act !== 'hurl' || t < 0.72 || t > 1.62) { g.position.set(0, 0, 0); g.quaternion.identity(); return; } const u = t < 1 ? smooth((t - 0.72) / 0.28) : 1 - smooth((t - 1.02) / 0.6), far = 7.6 * u / SIZE; this.grip.updateMatrixWorld(true); q.copy(this.grip.quaternion).invert(); g.position.set(0, 0.0, -far).applyQuaternion(q); g.quaternion.copy(q).multiply(q2.setFromAxisAngle(UP, t * 26)).multiply(new Quaternion().setFromAxisAngle(a.set(0, 0, 1), 0)); }
  pose() {}
  dispose() { this.root.removeFromParent(); this.extra.removeFromParent(); this.carver.dispose(); this.hair.dispose(); this.gut.dispose(); this.ring.dispose(); this.bow?.dispose(); this.mat.dispose(); }
}

/** The sculptor's own surface of a dog: the one it wears has been made over already. */
const pelt = () => { let m!: MeshStandardMaterial; makeRig('hound').root.traverse(o => { if (o instanceof SkinnedMesh) m = o.material as MeshStandardMaterial; }); return m; };
/** The dog. Its head, once it has been cut, goes a little before its neck, and further when it is sent. */
/** The blows only a dog that has come back has. `t`: seconds into it. The times are those of forms.ts. */
function blow(id: string, t: number, w: Float32Array): boolean {
  if (id === 'fetch') {
    // It sinks onto its haunches with the neck drawn back like a sling, and all of it goes out through the stump. Then there is nothing on the end of the neck to balance it.
    const u = smooth(t / 0.34), g = smooth((t - 0.38) / 0.12), q = 1 - smooth((t - 0.62) / 0.5), s = Math.sin((t - 0.5) * 17) * smooth((t - 0.55) / 0.1) * q; w[CH.thrust] = -0.3 * u * (1 - g) + 0.46 * g * q; w[CH.crouchH] = 0.32 * u * (1 - g); w[CH.crouchF] = 0.06 * u + 0.2 * g * q; w[CH.pitch] = 0.3 * u * (1 - g) - 0.22 * g * q; w[CH.neck] = 0.95 * u * (1 - g) - 0.75 * g * q; w[CH.bend] = 0.5 * u * (1 - g) - 0.6 * g * q; w[CH.roll] = 0.24 * s; w[CH.tail] = 0.6 * u - 0.9 * g * q; return true;
  }
  if (id === 'bay') {
    // Down on its haunches, a breath, and the whole throat thrown open to the roof of Hell.
    const sit = smooth(t / 0.45) * (1 - smooth((t - 1.55) / 0.4)), breath = smooth((t - 0.3) / 0.4) * (1 - smooth((t - 0.8) / 0.12)), cry = smooth((t - 0.82) / 0.13) * (1 - smooth((t - 1.45) / 0.35)); w[CH.crouchH] = 0.42 * sit; w[CH.pitch] = 0.42 * sit; w[CH.neck] = 0.35 * sit - 0.5 * breath + 0.7 * cry; w[CH.head] = -0.2 * breath + 0.62 * cry; w[CH.jaw] = 0.12 + 1.05 * cry + 0.08 * cry * Math.sin(t * 44); w[CH.crouchF] = 0.1 * breath; w[CH.bend] = 0.25 * sit - 0.35 * cry; w[CH.tail] = -0.6 * cry; w[CH.roll] = 0.03 * cry * Math.sin(t * 38); return true;
  }
  return false;
}
class Dog implements Rig {
  root: Object3D; private dog = new Hound(); private carver: Carver; private mesh: SkinnedMesh; private skin = hide(0.45); private headHide = hide(0.45); private head = new Group(); private extra = new Group(); private cords = new Cords(9, 0.012, 0x3a0604, 0x2a0400); private ring = new Ring(); private mat: MeshStandardNodeMaterial; private at = new Vector3(); private want = new Vector3(); private roll = 0; private t = 0; private key = ''; private neck: Object3D; private lamp = halo(0xff7a2a);
  constructor() {
    this.root = this.dog.root; this.root.scale.setScalar(1.62); let mesh!: SkinnedMesh; this.root.traverse(o => { if (o instanceof SkinnedMesh && !o.name.startsWith('stand') && o.name !== 'from-afar' && o.geometry.getAttribute('grain')) mesh = o; }); this.mesh = mesh; this.carver = new Carver(mesh, true); const l = this.carver.loose('head'); this.mat = surface(pelt()); mesh.material = this.mat; mesh.userData.hide = this.skin; this.neck = this.root.getObjectByName('Neck2')!;
    const o = new Mesh(l.geometry, this.mat); o.castShadow = true; o.userData = { hide: this.headHide, look: this.dog.look }; this.head.add(o, this.lamp.o); this.lamp.o.scale.setScalar(1.1); this.head.scale.setScalar(1.75); this.extra.add(this.head, this.cords.mesh, this.ring.mesh); this.extra.name = 'rival'; this.dog.own = blow;
  }
  join(scene: Scene) { scene.add(this.root, this.extra); this.extra.traverse(o => o.layers.enable(BY_FIRE)); }
  enemy(e: Enemy, dt: number) {
    const B = e.rival, on = this.root.visible && !!B; this.extra.visible = on; if (!on || !B) { this.key = ''; return; } this.t += dt; const key = B.r.id + B.r.met + B.out; if (key !== this.key) { const c = B.cut === 'head' || B.cut === 'leg' ? B.cut : null; this.key = key; this.mesh.geometry = c ? this.carver.cut([c]) : this.carver.cut([]); for (const h of [this.skin, this.headHide]) { paint(h, B.out ? null : B.brand); h.scars.set(0, 0, 0, 0); for (const d of B.r.deeds) if (d.cut !== B.cut) { if (d.cut === 'head') h.scars.x = 1; if (d.cut === 'leg') h.scars.w = 1; } } this.at.set(0, -99, 0); }
    this.dog.lame = B.cut === 'leg'; this.dog.enemy(e, dt); this.root.updateMatrixWorld(true); const act = e.act?.id, t = e.act?.t ?? 0; this.ring.run(e, act === 'bay' ? (t - 0.95) / 0.4 : 0, 5); const has = B.cut === 'head'; this.head.visible = has; this.cords.mesh.visible = has && !B.head && e.state !== 'dead'; if (!has) return;
    const yaw = this.root.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw), H = B.head; this.neck.getWorldPosition(c); let spin = 0; if (H) { this.want.set(H.p.x, H.p.y + 0.12, H.p.z); spin = Math.hypot(H.v.x, H.v.z); } else if (e.state === 'dead') this.want.set(this.at.x, Math.max(e.p.y + 0.18, this.at.y - 4 * dt), this.at.z); else { /* Drawn back before it is sent. */ const u = act === 'fetch' ? smooth(t / 0.4) : 0, f = 0.3 - 0.45 * u; this.want.set(c.x + fx * f, c.y + 0.1 + 0.05 * Math.sin(this.t * 5) + 0.3 * u, c.z + fz * f); }
    this.at.lerp(this.want, this.at.y < -50 || H ? 1 : 1 - Math.exp(-dt * 16)); this.head.position.copy(this.at); this.roll = spin > 0.3 && !B.sent ? this.roll + spin * dt * 5 : this.roll * 0.85; const way = H && B.sent ? Math.atan2(-H.v.x, -H.v.z) : yaw; this.head.quaternion.setFromAxisAngle(UP, way).multiply(q2.setFromAxisAngle(a.set(1, 0, 0), -this.roll)); this.headHide.eyes = B.sent ? 4 : 2; this.lamp.on.value = e.state === 'dead' ? 0 : B.sent ? 1 : 0.4; if (this.cords.mesh.visible) this.cords.lay(c.clone(), this.at.clone(), 0.05, 0.05, this.t);
  }
  pose() {}
  dispose() { this.root.removeFromParent(); this.extra.removeFromParent(); this.carver.dispose(); this.cords.dispose(); this.ring.dispose(); this.mat.dispose(); }
}
/** All of them there is room for. */
export class RivalRigs {
  private men = new Map<string, Man | Dog>(); private scene: Scene;
  constructor(scene: Scene, sim: Sim) { this.scene = scene; let n = 0; const id = (ready('fiend' as BodyId) ? 'fiend' : UMBRAS.find(ready)) as BodyId | undefined; for (const p of sim.rivals.spawns()) { const kind = p.kind as Kind; const body = kind === 'umbra' ? id : kind === 'brute' ? 'brute' : 'umbra-hood'; if (kind === 'hound' ? !ready('hound') : !body || !ready(body as BodyId)) continue; const man = kind === 'hound' ? new Dog() : new Man(body as BodyId, n++, kind); man.join(this.scene); this.men.set(p.id, man); } }
  rig(e: Enemy): Rig | null { return this.men.get(e.id) ?? null; }
  dispose() { for (const o of this.men.values()) o.dispose(); this.men.clear(); }
}
