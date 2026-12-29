/** The bodies of the men who come back (sim/rivals/). One figure for each place the sim keeps for them, re-made for whoever comes: what he lost is gone, and he has it with him.
 *  It reads the sim and never changes it. */
import { AdditiveBlending, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Quaternion, RingGeometry, Sprite, SpriteNodeMaterial, TorusGeometry, Vector3, Color, type MeshStandardMaterial, type Object3D, type Scene } from 'three/webgpu';
import { color, float, smoothstep, uniform, uv, vec3 } from 'three/tsl';
import type { Enemy, Sim } from '../../sim/sim.ts';
import type { Body } from '../../sim/rivals/rivals.ts';
import type { Cut } from '../../sim/rivals/record.ts';
import type { Lost } from '../../sim/types.ts';
import { clamp } from '../../sim/math.ts';
import { ready, UMBRAS, type BodyId } from '../assets/index.ts';
import { Actor } from '../body/actor.ts';
import { CAST } from '../body/cast.ts';
import { BY_FIRE } from '../arena/place.ts';
import type { Reach } from '../body/skin.ts';
import type { Rig } from '../characters.ts';
import { Carver } from './carve.ts';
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

/** One place for a man to stand. */
class Man implements Rig {
  root: Object3D; private actor: Actor; private carver: Carver; private skin: Hide = hide(); private upper: Mesh; private upperHide: Hide = hide(); private extra = new Group(); private body: Body | null = null; private cuts = ''; private t = 0; private steel: Object3D[];
  /** His head in its own frame, the crown at the origin. */ private head = new Group(); private headHide = hide(); private crown = new Vector3(); private hair = new Cords(11, 0.011, 0x120c0a, 0); private gut = new Cords(16, 0.016, 0x3a0604, 0x2a0400); private lamp = halo(0xff7a2a); private ring: Mesh; private ringOn = uniform(0);
  /** The arm he carries, along the blade it takes the place of. */ private arm = new Group(); private armHide = hide(); private armLen = 0.6; private bear: Reach = { w: 0, want: 0, rate: 9, x: -0.4, y: 1.3, z: -0.4, palm: 'down', curl: 1, twist: 0, lean: 0, id: 'none', t: 0 };
  private at = new Vector3(); private v = new Vector3(); private hand: Object3D; private grip: Object3D; private pieces = new Map<Loss, Mesh>(); private flying: { o: Mesh; v: Vector3; spin: Vector3; floor: number }[] = []; private mat: MeshStandardNodeMaterial; private scarf: Mesh; private chest: Object3D;
  constructor(id: BodyId, nth: number) {
    const A = this.actor = new Actor({ ...CAST.umbra(), skin: id, scale: SIZE }, nth), body = A.body; this.root = A.root; this.carver = new Carver(body); this.mat = surface(body.material as unknown as MeshStandardMaterial); this.steel = [...A.skin!.blade.children];
    // The skin the actor wears has already been made its own; what the sculptor gave it is still on it.
    body.material = this.mat; body.userData.hide = this.skin; this.upper = body.clone() as unknown as Mesh; this.upper.userData = { look: A.look, hide: this.upperHide }; this.upper.visible = false; body.parent!.add(this.upper); this.hand = A.root.getObjectByName('LeftHand')!; this.grip = A.skin!.blade; this.chest = A.root.getObjectByName('Chest')!;
    const h = this.carver.loose('head'), top = new Vector3(0, 0, 0); { const P = h.geometry.getAttribute('position'); for (let i = 0; i < P.count; i++) if (P.getY(i) > top.y) top.fromBufferAttribute(P, i); } this.crown.copy(top); this.head.add(this.piece('head', h.geometry, this.headHide)); this.head.children[0]!.position.copy(top).negate(); this.head.scale.setScalar(1.3); /* Larger than it was on him, so that it reads from where the player stands. */ this.head.add(this.lamp.o); this.lamp.o.position.y = -0.14; this.lamp.o.scale.setScalar(1.5);
    const l = this.carver.loose('armL'), arm = this.piece('armL', l.geometry, this.armHide); this.armLen = l.far.length(); /* Held by the wrist, the shoulder is the club. */ arm.quaternion.setFromUnitVectors(a.copy(l.far).normalize(), b.set(0, 0, 1)); arm.position.set(0, 0, -this.armLen + 0.12); this.arm.add(arm);
    this.ring = new Mesh(new RingGeometry(0.72, 1, 64), Object.assign(new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2 }), {})); (this.ring.material as MeshBasicNodeMaterial).colorNode = vec3(1.4, 0.42, 0.12).mul(this.ringOn); this.ring.rotation.x = -Math.PI / 2;
    this.scarf = new Mesh(new TorusGeometry(0.115, 0.042, 8, 20), new MeshStandardNodeMaterial({ color: 0x7c0d0b, roughness: 0.9 })); this.scarf.castShadow = true; for (const o of [this.head, this.hair.mesh, this.gut.mesh, this.ring]) { o.visible = false; this.extra.add(o); } this.extra.name = 'rival';
  }
  private piece(k: Loss, g: import('three/webgpu').BufferGeometry, h: Hide) { const o = new Mesh(g, this.mat); o.castShadow = true; o.userData = { hide: h, look: this.actor.look }; this.pieces.set(k, o); return o; }
  join(scene: Scene) { scene.add(this.root, this.extra); this.extra.traverse(o => o.layers.enable(BY_FIRE)); this.arm.traverse(o => o.layers.enable(BY_FIRE)); }

  /** Made again for whoever this is, and as he is now. */
  private dress(e: Enemy, B: Body) {
    const lost: Loss[] = []; if (B.cut !== 'whole') lost.push(B.cut === 'armR' ? 'armL' : B.cut); const right = B.cut === 'armR'; if (e.state === 'dead') for (const l of e.lost) { let k = LOSS[l]; if (right && k === 'armR') k = 'armL'; if (!lost.includes(k)) lost.push(k); } const key = B.r.id + B.r.met + B.out + right + lost.join(); if (this.cuts === key) return; const before = this.cuts.startsWith(B.r.id + B.r.met); this.cuts = key; this.body = B; const split = B.cut === 'half', g = this.actor.body;
    g.geometry = split ? this.carver.cut(['half']) : this.carver.cut(lost); this.upper.visible = split; if (split) this.upper.geometry = lost.length > 1 ? this.carver.cut(['half'], true) : this.carver.cut(['half'], true);
    for (const o of this.steel) o.visible = B.cut !== 'armL' && !right; if (B.cut === 'armL' || right) this.grip.add(this.arm); else this.arm.removeFromParent(); this.root.children[0]!.scale.x = right ? -1 : 1;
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
    if (B.cut === 'head') this.lantern(e, B, act, t, dt, fx, fz); else this.head.visible = this.hair.mesh.visible = this.ring.visible = false; if (B.cut === 'half') this.sunder(act, t, dead); else this.gut.mesh.visible = false; if (B.cut === 'armL' || B.cut === 'armR') this.fling(act, t, fx, fz);
    for (const f of this.flying) { f.v.y -= 17 * dt; f.o.position.addScaledVector(f.v, dt); if (f.o.position.y < f.floor) { f.o.position.y = f.floor; if (f.v.y < -1) { f.v.y *= -0.35; f.v.x *= 0.55; f.v.z *= 0.55; f.spin.multiplyScalar(0.5); } else { f.v.set(0, 0, 0); f.spin.set(0, 0, 0); } } f.o.rotation.x += f.spin.x * dt; f.o.rotation.y += f.spin.y * dt; f.o.rotation.z += f.spin.z * dt; } void X;
  }
  /** Pieces that flew are put back where they belong when he has gone. */
  private home() { const h = this.pieces.get('head')!, l = this.pieces.get('armL')!; if (h.parent !== this.head) { this.head.add(h); h.position.copy(this.crown).negate(); h.quaternion.identity(); } if (l.parent !== this.arm) { this.arm.add(l); const g = l.geometry.getAttribute('position'); let d = 0; for (let i = 0; i < g.count; i++) { a.fromBufferAttribute(g, i); if (a.lengthSq() > d) { d = a.lengthSq(); c.copy(a); } } l.quaternion.setFromUnitVectors(c.normalize(), b.set(0, 0, 1)); l.position.set(0, 0, -this.armLen + 0.12); } this.cuts = ''; this.body = null; }

  /** Where he holds the thing in his left hand. */
  private carry(B: Body, act: string, t: number, dead: boolean, dt: number) {
    const R = this.bear, has = B.cut === 'head' && !B.head && !dead; let x = -0.5, y = 1.32, z = -0.42, w = 0.92; if (act === 'cry') { const u = smooth(t / 0.7) * (1 - smooth((t - 1.6) / 0.5)); /* Out to the side: in front of his neck it would only look like a head. */ x = -0.5 - 0.22 * u; y = 1.32 + 0.68 * u; z = -0.42 + 0.06 * u; w = 1; } else if (act === 'lantern') { const [, th] = this.orbit(t); const u = smooth(t / 0.3) * (1 - smooth((t - 1.75) / 0.5)); x = -0.5 * (1 - u) + Math.sin(th) * 0.55 * u - 0.12 * u; z = -0.42 * (1 - u) - Math.cos(th) * 0.5 * u; y = 1.32 + (t < 0.8 ? 0.75 : 0.2) * u; w = 1; } else if (act) w = 0.75;
    if (!has) w = 0; const k = 1 - Math.exp(-dt * 14); R.w += (w - R.w) * k; R.x += (x - R.x) * k * 1.6; R.y += (y - R.y) * k * 1.6; R.z += (z - R.z) * k * 1.6;
  }
  /** The head on its hair, swung: how long the hair is, and which way it lies, 0 ahead and growing to his right. Through the front as each of the two blows lands. */
  private orbit(t: number): [number, number] { const w = Math.PI * 2 / 0.49, th = t < 0.8 ? -(0.98 - 0.8) * w - (0.8 - t) * (6 + 5 * t) : (t - 0.98) * w; return [0.3 + 2.25 * smooth((t - 0.62) / 0.3) * (1 - smooth((t - 1.62) / 0.35)), th]; }
  private lantern(e: Enemy, B: Body, act: string, t: number, dt: number, fx: number, fz: number) {
    const H = this.head, dead = e.state === 'dead'; H.visible = true; this.hand.getWorldPosition(c); let k = 1 - Math.exp(-dt * 16), hair = 0.1; const want = b; let glow = 0.55 + 0.12 * Math.sin(this.t * 9) * Math.sin(this.t * 3.1); this.ring.visible = false; let spin = 0;
    if (B.head) { want.set(B.head.p.x, B.head.p.y + 0.14, B.head.p.z); k = 1; spin = Math.hypot(B.head.v.x, B.head.v.z); glow = 0.35; }
    else if (dead) { this.v.y -= 15 * dt; want.copy(this.at).addScaledVector(this.v, dt); if (want.y < e.p.y + 0.3) { want.y = e.p.y + 0.3; this.v.set(this.v.x * 0.9, 0, this.v.z * 0.9); } k = 1; glow = Math.max(0, 0.5 - e.t); }
    else if (act === 'lantern' && t < 2) { const [r, th] = this.orbit(t), rx = -fz, rz = fx; hair = r; want.set(c.x + (fx * Math.cos(th) + rx * Math.sin(th)) * r, c.y + (t < 0.8 ? 0.12 : -0.12), c.z + (fz * Math.cos(th) + rz * Math.sin(th)) * r); k = 1; glow = 1.3; }
    else { want.copy(c); want.y -= hair; this.v.set(0, 0, 0); if (act === 'cry') { const u = smooth((t - 0.5) / 0.65); glow = 0.6 + 2.4 * u * (1 - smooth((t - 1.4) / 0.5)); want.x += Math.sin(t * 71) * 0.02 * u; want.z += Math.cos(t * 63) * 0.02 * u; const o = (t - 1.13) / 0.35; if (o > 0 && o < 1) { this.ring.visible = true; this.ring.position.set(e.p.x, e.p.y + 0.12, e.p.z); this.ring.scale.setScalar(0.5 + 5.2 * o); this.ringOn.value = (1 - o) ** 1.5; } } }
    if (this.at.y < -50) k = 1; const px = this.at.x, py = this.at.y, pz = this.at.z; this.at.lerp(want, k); if (!B.head && !dead && dt > 0 && py > -50) this.v.set((this.at.x - px) / dt * 0.4, 1.5, (this.at.z - pz) / dt * 0.4);
    const up = B.head ? null : a.copy(c).sub(this.at), yaw = this.root.rotation.y; H.position.copy(this.at); q.setFromAxisAngle(UP, yaw); if (up && up.lengthSq() > 1e-4 && !dead) { q2.setFromUnitVectors(UP, up.normalize()); q.premultiply(q2); } else if (B.head) { this.roll += spin * dt * 7; q.multiply(q2.setFromAxisAngle(a.set(1, 0, 0), this.roll)); if (spin < 0.05) this.roll *= 0.9; } H.quaternion.copy(q);
    this.lamp.on.value = Math.min(1.05, glow) * (B.brand === 'ice' ? 0.7 : 1); this.headHide.eyes = 1 + glow * 2.2; this.hair.mesh.visible = !B.head && !dead; if (this.hair.mesh.visible) this.hair.lay(c, this.at, 0.012, 0.055, this.t);
  }
  private roll = 0;
  /** His upper half stands a hand above his lower. When he strikes, it goes. */
  private sunder(act: string, t: number, dead: boolean) {
    const o = this.upperHide.off, u = act === 'sunder' ? smooth((t - 0.62) / 0.24) * (1 - smooth((t - 1.05) / 0.55)) : 0, back = act === 'sunder' ? smooth(t / 0.5) * (1 - smooth((t - 0.6) / 0.15)) : 0, S = SIZE; o.set(Math.sin(this.t * 1.7) * 0.03, dead ? 0 : 0.17 + 0.03 * Math.sin(this.t * 2.6) + 0.12 * u, (-2.7 * u + 0.45 * back) / S); this.grip.position.add(o); this.grip.updateMatrixWorld(true);
    const sp = this.root.getObjectByName('Spine1')!; sp.getWorldPosition(c); this.gut.mesh.visible = true; const yaw = this.root.rotation.y; a.copy(o).multiplyScalar(S).applyAxisAngle(UP, yaw); this.at.copy(c).add(a); this.at.y += 0.05; c.y -= 0.02; this.gut.lay(c.clone(), this.at.clone(), 0.13, 0.12, this.t);
  }
  /** The arm thrown out before him, end over end, and back to the hand that threw it. */
  private fling(act: string, t: number, _fx: number, _fz: number) { const g = this.arm; if (act !== 'hurl' || t < 0.72 || t > 1.62) { g.position.set(0, 0, 0); g.quaternion.identity(); return; } const u = t < 1 ? smooth((t - 0.72) / 0.28) : 1 - smooth((t - 1.02) / 0.6), far = 7.6 * u / SIZE; this.grip.updateMatrixWorld(true); q.copy(this.grip.quaternion).invert(); g.position.set(0, 0.0, -far).applyQuaternion(q); g.quaternion.copy(q).multiply(q2.setFromAxisAngle(UP, t * 26)).multiply(new Quaternion().setFromAxisAngle(a.set(0, 0, 1), 0)); }
  pose() {}
  dispose() { this.root.removeFromParent(); this.extra.removeFromParent(); this.carver.dispose(); this.hair.dispose(); this.gut.dispose(); this.mat.dispose(); }
}
/** All of them there is room for. */
export class RivalRigs {
  private men = new Map<string, Man>(); private scene: Scene;
  constructor(scene: Scene, sim: Sim) { this.scene = scene; let n = 0; const id = (ready('fiend' as BodyId) ? 'fiend' : UMBRAS.find(ready)) as BodyId | undefined; if (id) for (const p of sim.rivals.spawns()) { const man = new Man(id, n++); man.join(this.scene); this.men.set(p.id, man); } }
  rig(e: Enemy): Rig | null { return this.men.get(e.id) ?? null; }
  dispose() { for (const o of this.men.values()) o.dispose(); this.men.clear(); }
}
