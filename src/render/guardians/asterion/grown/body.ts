// The body he wears: grown from a figure (tools/assets/asterion.py). It keeps the left horn until the last ride tears it off.
import { standIn } from '../../../body/shade.ts';
import { BufferAttribute, BufferGeometry, Group, Matrix4, Mesh, MeshStandardNodeMaterial, Quaternion, SkinnedMesh, Vector3, type MeshStandardMaterial, type Object3D } from 'three/webgpu';
import type { Sim } from '../../../../sim/sim.ts';
import type { Asterion } from '../../../../sim/guardians/asterion.ts';
import { A, CLIPS, PASSAGE, WOUND_ID, WOUNDS, type ClipId } from '../../../../sim/guardians/asterion/plan.ts';
import type { GuardianEvent } from '../../../../sim/guardians/types.ts';
import { bring, makeRig, prepare, ready } from '../../../assets/index.ts';
import type { AsterionPart } from '../../asterion.ts';
import { blend, cl, Foot, hash, mix, Pose, Puppet, reach, sm, Spring3, swing, UP, V } from './body-rig.ts';
import { CANNON, FIG, SOLE } from './body-bull.ts';
import { COAT, coat, dress, told, WOUND, type Part } from './body-skin.ts';
import { carried, carriedPiece, hornShape } from './body-horn.ts';
import { Cow } from './body-cow.ts';
import { Souls } from '../body-souls.ts';
import { Drops, Reek, Tail } from '../body-loose.ts';
import { Ribbons } from '../body-gore.ts';

/** The hand that keeps the horn, and how long the horn is, in metres. */ const PALM = 'LeftGrip', TROPHY = 1.5;
/** When his arms come over the lip, in seconds of the last ride. */ const OVER = 0.66;
const S = A.size.scale, STILL = { hand: 0.24 * S, foot: 0.04 * S }, PI = Math.PI;
/** Loops whose feet are driven by the ground he covers: metres to a round. */
const ROUND: Partial<Record<ClipId, number>> = { charge: 1.92 * S, walk: 0.93 * S, 'stagger-run': 1.647 * S };
/** How much of a clip's own way over the ground he is allowed. The rules hold him where he is, so he gives it back afterwards, a step at a time. */
const LEAD: Partial<Record<ClipId, number>> = { gore: 0.9, rear: 1, backhandL: 1, backhandR: 1, slam: 1, grab: 1, hook: 1, straight: 1, headbutt: 1, stagger1: 1, stagger2: 0.8, stagger3: 0.5, unhorn: 0.8, birth: 0.45, 'charge-in': 0.5 };
/** How far he may look away from what he is doing, to Dante. */
const LOOK: Partial<Record<ClipId, number>> = { 'quad-idle': 1, idle: 1, walk: 1, charge: 0.85, 'charge-in': 0.85, gore: 0.45, stuck: 0.9, unhorn: 0.6, rear: 0.35, backhandL: 0.5, backhandR: 0.5, slam: 0.35, grab: 0.7, hook: 0.6, straight: 0.7, headbutt: 0.3, 'stagger-run': 0.6, kneel: 0.5, stagger1: 0.2, birth: 0.4 };
const q = new Quaternion(), q2 = new Quaternion(), q3 = new Quaternion(), M = new Matrix4(), a = V(), b = V(), c = V(), d = V(), e = V();

class Body {
  readonly group = new Group(); private holder = new Group(); private g: Asterion; private P = new Puppet(); private T = told(); private cow: Cow; private souls: Souls; private tail = new Tail(); private drops = new Drops(); private sheets = new Ribbons(); private reek = new Reek(); private horn: Mesh; /** The left one, in Dante's hand. */ private prize: Mesh; private palm: Object3D | null = null; private sword: Object3D | null = null; private seats = new Map<string, Matrix4>(); private toHip: Matrix4;
  private want: Pose; private from: Pose; private shown: Pose; private id: ClipId = 'quad-idle'; private at = 0; private fade = 1; private long = 0.12; private stance = 'four'; private phase = 0; private spin = 1;
  private lead = V(); private owed = V(); private was = V(); private speed = V(); private last = -1; private time = 40; private fresh = true; private warm = 5;
  private feet = { LH: new Foot(0.55), RH: new Foot(0.55), LF: new Foot(0.45), RF: new Foot(0.45) }; private look = V(); private jolt = new Spring3(2.1, 0.3); private lag = new Spring3(2.4, 0.22); private tip = V(); private tipV = V(); private wet = 1; private gore = 0.1; private pant = 0; private breath = 0; private tired = 0.2; private rage = 0; private flick = [0, 0]; private wayL = V(); private blood = 0; private drool = 0; private whip = 0; private stubs = 0; private hung = 0; private root = new Matrix4(); private spun = 0; /** Time was skipped since the last picture. */ private leapt = true; private bossV = V();
  constructor(g: Asterion) {
    this.g = g; const P = this.P, n = P.bones.length; this.want = new Pose(n); this.from = new Pose(n); this.shown = new Pose(n); const skin = P.meshes.get('skin')!;
    // From the sculpture as modelled into each bone's own frame, for what is stuck in him.
    const back = skin.bindMatrix.clone().multiply(P.still.get('skin')!.clone().invert()); for (const b of ['Chest', 'Head', 'Jaw', 'Hips', 'LeftForeArm', 'RightShoulder', 'RightArm', 'Spine2']) this.seats.set(b, skin.skeleton.boneInverses[P.ix.get(b)!].clone().multiply(back)); this.toHip = this.seats.get('Hips')!;
    for (const [name, m] of P.meshes) this.shave(m, P.still.get(name)!); this.comb(skin, skin.material as MeshStandardMaterial, P.still.get('skin')!);
    for (const [name, m] of P.meshes) if (/^(horn|stub)/.test(name)) this.regrow(name, m, P.still.get(name)!);
    for (const [name, m] of P.meshes) { const part: Part = /^(horn|stub)/.test(name) ? 'horn' : name as Part, old = m.material as MeshStandardMaterial; m.material = dress(part, old, P.still.get(name)!, this.T, name.startsWith('stub')); m.castShadow = part === 'skin' || part === 'horn'; m.receiveShadow = true; m.frustumCulled = false; }
    for (const [, m] of P.meshes) if (m.castShadow) standIn(m).frustumCulled = false;
    this.gauge(); P.rig.root.scale.setScalar(S); this.holder.add(P.rig.root); this.group.add(this.holder); this.group.name = 'asterion-body';
    this.horn = this.loose(); this.cow = this.shell(); this.cow.caul = this.sheets; this.souls = new Souls(g); this.prize = new Mesh(carriedPiece(), dress('horn', null, new Matrix4(), this.T)); this.prize.name = 'asterion-trophy'; this.prize.matrixAutoUpdate = false; this.prize.frustumCulled = false; this.prize.castShadow = this.prize.receiveShadow = true; this.group.add(this.prize, this.horn, this.cow.mesh, this.souls.mesh, this.tail.mesh, this.drops.mesh, this.sheets.mesh, this.reek.mesh);
    try { const w = makeRig('hero').hold('Right', 'sword'); if (w) { w.removeFromParent(); this.sword = this.stab(w); } } catch { /* a test page without the hero */ }
  }
  dispose() { for (const m of [...this.P.meshes.values(), ...this.hair, this.horn, this.prize]) { m.geometry.dispose(); (m.material as MeshStandardNodeMaterial).dispose(); } this.cow.dispose(); this.souls.dispose(); this.tail.dispose(); this.drops.dispose(); this.sheets.dispose(); this.reek.dispose(); }

  // --- made once ----
  /** The end of his beard was grown fast to his breast, and his lip to his chin. They are cut free, or they would be drawn out in strings when he throws up his head and roars: a triangle goes that hangs partly on the one and partly on the other. */
  private shave(skin: SkinnedMesh, Q: Matrix4) {
    const g = skin.geometry, p = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), ix = g.index!, jaw = this.P.ix.get('Jaw')!, head = this.P.ix.get('Head')!, keep: number[] = [];
    const on = (i: number, both: boolean) => { let k = 0; for (let j = 0; j < 4; j++) { const n = si.getComponent(i, j); if (n === jaw || both && n === head) k += sw.getComponent(i, j); } return k; }, wide = (t: number[], both: boolean) => { const k = t.map(i => on(i, both)); return Math.max(...k) - Math.min(...k); }, lips = (i: number) => { a.fromBufferAttribute(p, i).applyMatrix4(Q); return Math.abs(a.x) < 0.17 && a.y > 1.1 && a.y < 1.5 && a.z < -0.24; }, beard = (i: number) => { a.fromBufferAttribute(p, i).applyMatrix4(Q); return Math.abs(a.x) < 0.13 && a.y > 0.98 && a.y < 1.3 && a.z < -0.19; };
    for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (!(t.every(beard) && wide(t, true) > 0.12 || t.every(lips) && wide(t, false) > 0.22)) keep.push(...t); } g.setIndex(keep);
  }
  /** Hair over all of him that is not face, belly, palm or hoof: the same skin again, a layer at a time, with those triangles left out. */
  private comb(skin: SkinnedMesh, src: MeshStandardMaterial, Q: Matrix4) {
    const g = skin.geometry, p = g.getAttribute('position'), ix = g.index!, keep: number[] = [], bare = (i: number) => { a.fromBufferAttribute(p, i).applyMatrix4(Q); const x = Math.abs(a.x); return a.y < 0.12 || a.z < -0.33 && a.y > 1.2 && x < 0.16 || a.z < -0.02 && x < 0.27 && a.y > 0.82 && a.y < 1.24 && !(x < 0.1 && a.y > 1.02) /* The end of his beard grew fast to his breast, and is a tuft on it when he lifts his head. */ || x > 0.5 && a.y < 0.62; }; for (let i = 0; i < ix.count; i += 3) { const [u, v, w] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (!bare(u) || !bare(v) || !bare(w)) keep.push(u, v, w); }
    const f = new BufferGeometry(); for (const n in g.attributes) f.setAttribute(n, g.attributes[n]); f.setIndex(keep); for (let i = 0; i < COAT; i++) { const m = new SkinnedMesh(f, coat((i + 1) / COAT, src, Q, this.T)); m.name = 'coat'; m.bind(skin.skeleton, skin.bindMatrix); m.position.copy(skin.position); m.quaternion.copy(skin.quaternion); m.scale.copy(skin.scale); m.receiveShadow = true; m.castShadow = m.frustumCulled = false; skin.parent!.add(m); this.hair.push(m); }
  }
  private hair: SkinnedMesh[] = [];
  /** The horns the figure was grown with are thick, ringed and blunt. Ours stand in their place, held by the same head. */
  private regrow(name: string, m: SkinnedMesh, Q: Matrix4) {
    const left = name.endsWith('L'), g = carried(hornShape(name.startsWith('horn') ? 'whole' : 'stub', left ? 5 : 1), new Matrix4().makeScale(left ? -1 : 1, 1, 1).premultiply(Q.clone().invert())), n = g.getAttribute('position').count, J = new Uint8Array(n * 4), W = new Float32Array(n * 4), h = m.skeleton.bones.findIndex(b => b.name === 'Head'); for (let i = 0; i < n; i++) { J[i * 4] = h; W[i * 4] = 1; } g.setAttribute('skinIndex', new BufferAttribute(J, 4)); g.setAttribute('skinWeight', new BufferAttribute(W, 4)); m.geometry = g;
  }
  /** The horn by itself, for when it is off his head: its point at the origin, its root along +Y. */
  private loose(): Mesh {
    const g = hornShape('piece'), p = g.getAttribute('position'), root = FIG.horn, tip = V(); let far = 0; for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); const l = a.distanceTo(root); if (l > far) { far = l; tip.copy(a); } }
    const m = new Mesh(g, dress('horn', null, new Matrix4(), this.T)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; m.name = 'asterion-horn';
    this.hornFrame.makeRotationFromQuaternion(q.setFromUnitVectors(a.subVectors(root, tip).normalize(), UP)).multiply(M.makeTranslation(-tip.x, -tip.y, -tip.z)); this.point.copy(tip); return m;
  }
  private hornFrame = new Matrix4(); /** The point of his right horn, on the sculpture. */ private point = V(); private pin = 0;
  /** His skin as he stands on all fours, so that the boards she leaves on him lie on his back. */
  private shell(): Cow {
    const P = this.P; P.put(P.read('quad-idle', 0, this.want)); this.bull('quad-idle', 0, true); this.holder.position.set(0, 0, 0); this.holder.rotation.y = 0; this.group.updateMatrixWorld(true); const s = P.meshes.get('skin')!, n = s.geometry.getAttribute('position').count, step = 3, k = Math.floor(n / step), p = new Float32Array(k * 3), bone = new Uint8Array(k), j = s.geometry.getAttribute('skinIndex'), w = s.geometry.getAttribute('skinWeight');
    for (let i = 0; i < k; i++) { const v = i * step; a.fromBufferAttribute(s.geometry.getAttribute('position'), v); s.applyBoneTransform(v, a); a.applyMatrix4(s.matrixWorld).toArray(p, i * 3); let best = 0; for (let c = 1; c < 4; c++) if (w.getComponent(v, c) > w.getComponent(v, best)) best = c; bone[i] = Math.min(j.getComponent(v, best), P.bones.length - 1); }
    return new Cow(this.g, { p, bone }, P.bones.map(b => b.matrixWorld.clone()));
  }
  /** Dante's sword, to the hilt between his shoulder and his neck. */
  private stab(w: Object3D): Object3D {
    const box = V(), far = V(); let l = 0; w.position.set(0, 0, 0); w.quaternion.identity(); w.updateMatrixWorld(true); w.traverse(o => { const m = o as Mesh; if (!m.isMesh) return; m.frustumCulled = false; m.castShadow = true; const p = m.geometry.getAttribute('position'); for (let i = 0; i < p.count; i++) { box.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (box.length() > l) { l = box.length(); far.copy(box); } } });
    const into = V(-0.42, -0.86, -0.25).normalize(), g = new Group(), R = new Matrix4().makeRotationFromQuaternion(q.setFromUnitVectors(far.normalize(), into)); g.matrixAutoUpdate = false; g.matrix.copy(this.seats.get('RightShoulder')!).multiply(M.makeTranslation(a.copy(FIG.sword).addScaledVector(into, -0.15))).multiply(R).multiply(M.makeScale(1.7 / S, 1.7 / S, 1.7 / S)); g.add(w); g.visible = false; this.P.bone('RightShoulder').add(g); return g;
  }

  // --- what has just happened ----
  event(ev: GuardianEvent) {
    const w = ev.what, J = this.jolt.v, side = hash(this.time * 3) > 0.5 ? 1 : -1, hit = (x: number, y: number, z: number) => J.set(J.x + x, J.y + y, J.z + z);
    if (w === 'cut') { hit(-1.4, side * 1.6, side * 1.8); this.spurt(3, 5); } else if (w === 'fist') { hit(-2, side * 2.6, side * 2); this.spurt(2, 4); } else if (w === 'parried') hit(3.2, side * 3, 0); else if (w === 'pier' || w === 'wrench') { hit(4.5, 0, side * 2); } else if (w === 'wall') hit(1.3, 0, side * 0.8); else if (w === 'horn-breaks') { const s = ev.k === -1 ? -1 : 1; hit(6, -3 * s, -3 * s); this.rage = 1.4; const p = this.root0(s); for (let i = 0; i < 7; i++) this.sheets.fling(p, c4.set((hash(i + this.time) - 0.5) * 4, 3 + 3 * hash(i * 3 + this.time), 2 * hash(i * 7)), 5, 0.2); for (let i = 0; i < 22; i++) this.drops.add(p, a.set(0, 3, 0), 1.1, 0.03); } else if (w === 'horn-cut') hit(-1, side, side * 1.5);
    else if (w === 'bite') { this.rage = 1.3; this.spurt(12, 7, 1); } else if (w === 'fury' || w === 'charge-tell' || w.endsWith('-tell')) this.rage = Math.max(this.rage, w === 'fury' ? 1.3 : 0.75); else if (w === 'neck-drive' || w === 'neck-home') { hit(3, 2, 3); this.rage = 1.2; this.spurt(9, 6, 2); } else if (w === 'neck-sword') { hit(2, -3, -3); this.spurt(7, 6, 3); } else if (w === 'bout-rib') { hit(-3, 2, 3); this.spurt(6, 5, 5); } else if (w === 'bout-jaw') { hit(1, 5, -3); this.spurt(8, 7, 4); } else if (w === 'creak' || w === 'roll') this.cow.knock(1); else if (w === 'slam') hit(2, 0, side);
  }
  private spot = V(); /** A wound's place, in the fight's frame. */
  private wound(i: number) { const n = ['', 'LeftForeArm', 'Chest', 'RightShoulder', 'Head', 'Spine2'][i]; return this.spot.set(...WOUND[i]!.c as [number, number, number]).applyMatrix4(this.seats.get(n)!).applyMatrix4(this.P.bone(n).matrixWorld).applyMatrix4(this.root); }
  /** Where a horn was: -1 his left. */
  private root0(s: number) { return this.spot.copy(FIG.horn).setX(FIG.horn.x * s).applyMatrix4(this.seats.get('Head')!).applyMatrix4(this.P.bone('Head').matrixWorld).applyMatrix4(this.root); }
  /** `n`: how much of it. Sheets first, and what rains out of them. */
  private spurt(n: number, v: number, i = 5) { if (this.g.cow.burst <= 0) return; this.sheets.fine = this.g.ride ? 0.2 : 1; const p = this.wound(i), o = a4.copy(p).sub(a.set(this.g.p.x, p.y, this.g.p.z)).setY(0).normalize(); for (let k = 0; k < Math.ceil(n / 2) + 1; k++) this.sheets.fling(p, c4.copy(this.bossV).multiplyScalar(0.6).addScaledVector(o, v * 0.55).add(b.set(0, v * (0.35 + 0.4 * hash(k + this.time)), 0)), v * 0.7, 0.05 + 0.022 * Math.min(n, 9)); for (let k = 0; k < n; k++) this.drops.add(p, a.copy(this.bossV).multiplyScalar(0.5).add(b.set(0, v * 0.5, 0)), v * 0.12, 0.02); }

  // --- a frame ----
  update(sim: Sim) {
    const gone = this.last < 0 ? 9 : Math.max(0, sim.time - this.last); this.last = sim.time; const gap = this.fresh || gone > 0.25; if (gap) { this.settle(); this.fresh = false; this.leapt = true; for (let i = 0; i < 12; i++) this.step(sim, 1 / 60, i === 0, i === 11); } else this.step(sim, gone, false, true);
  }
  private settle() { this.sheets.clear(); for (const f of Object.values(this.feet)) f.forget(); this.lead.set(0, 0, 0); this.owed.set(0, 0, 0); this.fade = 1; this.id = 'kneel'; this.tail.reset(); this.lag.x.set(0, 0, 0); this.lag.v.set(0, 0, 0); this.jolt.x.set(0, 0, 0); this.jolt.v.set(0, 0, 0); this.was.set(this.g.p.x, this.g.p.y, this.g.p.z); }
  /** How high the ground is under a place of the fight's frame. */
  private floor(x: number, z: number) { const g = this.g; if (g.phase !== 'slide' && g.phase !== 'won') return 0; a3.x = x; a3.z = z; return g.ride && g.ride.step > 1 ? -99 : g.floorAt(a3); }
  private step(sim: Sim, dt: number, gap: boolean, show: boolean) {
    const g = this.g, P = this.P, T = this.T, R = g.ride, C = g.clip, act = g.act; this.time += dt; this.group.updateWorldMatrix(true, false); this.root.copy(this.group.matrixWorld).invert(); const inside = g.within; this.rest = !g.lies ? 0 : act?.kind === 'wake' ? 1 - sm((act.t - 0.25) / 0.75) : 1; this.down = g.lies; const into = inside ? 1 : g.into; { const high = g.p.y - this.floor(g.p.x, g.p.z), to = g.phase === 'slide' && !R && high > 0.35 ? 1 : 0; this.air += (to - this.air) * (gap ? 1 : 1 - Math.exp(-dt * 16)); if (gap) this.climb = 0; else if (dt > 0) this.climb += (cl((g.p.y - this.was.y) / dt, -16, 16) * to - this.climb) * (1 - Math.exp(-dt * 12)); }
    this.speed.set(g.p.x - this.was.x, 0, g.p.z - this.was.z); let went = this.speed.length(); if (went > 1.5) went = 0; if (dt > 0) this.speed.multiplyScalar(went ? 1 / dt : 0); this.was.set(g.p.x, g.p.y, g.p.z); this.bossV.lerp(this.speed, 1 - Math.exp(-dt * 20));

    // Which moment of which clip.
    let id = C.id, t = C.t; if (inside) { id = 'birth'; t = act?.kind === 'birth' ? C.t : 0; } else if (id === 'walk' && went < 0.004 && dt > 0 && g.speed < 0.4) { id = 'idle'; t = this.time; } const lip = R?.id === 'taken' && R.step < 2 && R.age >= OVER; if (lip) { id = 'grab'; t = 0.6; }
    const loop = 'loop' in CLIPS[id]; if (id !== this.id || !loop && t < this.at - 0.05) {
      this.owed.copy(this.lead); this.from.copy(this.shown); const up = g.stance !== this.stance, hot = CLIPS[id] as { hit?: number }; this.long = gap ? 0 : id === 'bite' ? 0.34 : id === 'charge' ? 0.1 : id === 'skid' ? 0.09 : up ? 0.24 : this.id === 'skid' ? 0.1 : hot.hit !== undefined ? 0.13 : 0.2; this.fade = 0; if (id === 'charge' || id === 'stagger-run') this.phase = 0; this.stance = g.stance; this.id = id;
    } this.at = t; const round = ROUND[id]; if (round) { this.phase += went / round * (1 - 0.86 * this.air); /* Over a gap he hangs in one stride. */ t = this.phase * CLIPS[id].dur; }
    let flip = false, turned = 0; if (id === 'skid') { const D = CLIPS.skid.dur, u = act?.kind === 'skid' ? act.t : D; if (act?.kind === 'skid') this.spin = act.far || 1; flip = this.spin > 0; turned = (cl(u, 0.3 * D, 0.92 * D) - 0.3 * D) * PI / (0.62 * D) * this.spin; }
    P.read(id, t, this.want, flip); if (turned) { q.setFromAxisAngle(UP, -turned); const h = P.ix.get('Hips')! * 4; q2.fromArray(this.want.q, h).premultiply(q).toArray(this.want.q, h); this.want.hip.applyQuaternion(q); }
    this.fade = this.long > 0 ? Math.min(1, this.fade + dt / this.long) : 1; if (this.fade < 1) blend(this.from, this.want, sm(this.fade), this.shown); else this.shown.copy(this.want); P.put(this.shown); this.stride = round ? this.phase : 0;

    // Where he stands: the rules' place, and what the blow has carried him, given back while he does something else.
    const k = R ? 0 : LEAD[id] ?? 0; this.owed.multiplyScalar(Math.exp(-dt * (id === 'stuck' || R ? 18 : 1.9 + went / Math.max(dt, 1e-3) * 0.35))); P.travel(id, C.t, a).multiplyScalar(k * S); this.lead.copy(this.owed).add(a); this.lead.clampLength(0, 2.4);
    const H = this.holder; H.rotation.set(R?.id === 'taken' && R.step > 1 ? 1.35 * sm(R.t / 1.5) : 0, g.yaw, 0, 'YXZ'); /* Over backwards. */ a.copy(this.lead).applyAxisAngle(UP, g.yaw); H.position.set(g.p.x + a.x, g.p.y, g.p.z + a.z); this.tilt(dt, gap, R); if (inside) { H.position.set(g.cow.p.x, 0, g.cow.p.z); H.rotation.y = g.cow.yaw; } // Shut in her he is folded smaller than a body can be; nobody sees him unfold.
    let fold = 1; if (inside) { fold = 0.6; H.position.y += 3.05; } else if (into > 0) { fold = mix(1, 0.6, into); H.position.y += 3.05 * into; } else if (act?.kind === 'birth') { const f = act.t - 0.32; fold = mix(0.6, 1, sm(f / 0.28)); H.position.y += Math.max(0, 3.05 - 14 * f * f); } P.rig.root.scale.setScalar(S * fold); H.updateMatrixWorld(true); this.ends(); this.bull(id, dt, gap); H.updateMatrixWorld(true);
    this.living(sim, dt, id); this.caught(dt); this.saddle(sim, R); this.stand(sim, dt, id, inside, R); this.hang(dt, gap);

    // What the shaders hear.
    T.time.value = this.time; T.breath.value = this.breath; T.up.value += ((g.stance === 'two' ? 1 : 0) - T.up.value) * (1 - Math.exp(-dt * 1.5)); const dead = g.souls.reduce((n, s) => n + +(s.dead >= 0), 0), to = { sleep: 0.05, cow: 0.16 + g.wear * 0.008, maze: 0.42 + dead * 0.025, horns: 0.72, fists: 0.9, slide: 1.05, won: 1.05 }[g.phase]; this.gore += (to - this.gore) * (gap ? 1 : 1 - Math.exp(-dt * 0.6)); T.gore.value = this.gore;
    this.wet += ((g.phase === 'cow' || inside ? 1 : 0.5 + 0.3 * this.tired) - this.wet) * (1 - Math.exp(-dt * 0.12)); T.wet.value = this.wet; T.mire.value += ((g.phase === 'fists' ? 1 : g.phase === 'slide' ? 0.5 : 0) - T.mire.value) * (1 - Math.exp(-dt * 1.2)); T.foam.value = 0.35 + this.tired * 0.65; const burn = (0.85 + 0.12 * Math.sin(this.time * 9.7) + this.rage * 0.9) * (g.phase === 'slide' ? 1.3 : g.phase === 'maze' ? 7 : 1); T.eyeR.value = burn; T.eyeL.value += ((g.wounds.cheek >= 0.9 ? 0 : burn) - T.eyeL.value) * (1 - Math.exp(-dt * 9));
    for (const w of WOUNDS) { const o = T.open[WOUND_ID[w]], to = g.wounds[w] * 0.93; if (to <= 0) { o.set(0, 0, 0, 0); continue; } if (to > o.x + 0.08) o.y = Math.min(o.y, 2.5); if (gap) { o.x = to; o.y = Math.max(o.y, 5); } o.x += (to - o.x) * (1 - Math.exp(-dt * 12)); o.y += dt; }
    this.bleed(dt); if (!show) return;

    const vis = this.P.meshes, warm = this.warm > 0; if (warm) this.warm--; vis.get('hornR')!.visible = g.hornR || warm; vis.get('stubR')!.visible = !g.hornR || warm; vis.get('hornL')!.visible = g.hornL || warm; vis.get('stubL')!.visible = !g.hornL || warm; vis.get('flesh')!.visible = warm || WOUNDS.some(w => g.wounds[w] > 0); H.visible = g.phase !== 'won' || warm; if (this.sword) this.sword.visible = warm || g.bare || R?.id === 'neck' && R.step === 5 && R.go && R.t > 0.3; this.tail.mesh.visible = H.visible && !inside || warm;
    { const w = g.world(g.p), far = Math.hypot(w.x - sim.player.p.x, w.z - sim.player.p.z) > (g.phase === 'cow' && !g.ride ? 0 : 8.2) && !warm; this.hair.forEach((m, i) => { m.visible = i % 2 === 0 || !far; }); } /* From a little way off half his hair is as good as all of it. */ this.where(sim, warm); this.cow.jolt.copy(this.tipV).applyAxisAngle(UP, -g.yaw).multiplyScalar(0.8); this.cow.update(this.time, dt, this.leapt, (i, m) => m.multiplyMatrices(this.root, P.bones[i].matrixWorld), this.bossV); this.leapt = false; if (warm) this.cow.mesh.visible = true; this.souls.update(this.time, dt); if (warm) this.souls.mesh.visible = true; const land = (x: number, z: number) => this.floor(x, z); this.drops.update(dt, land); this.sheets.update(dt, land); this.reek.mesh.visible = this.reek.update(dt, this.breath, inside ? 0.6 + (act?.kind === 'roll' ? 0.4 : 0) : 0, (k, at, out) => this.cow.seam(k, at, out)) || warm;
  }

  // --- how the whole of him lies ----
  /** 0 to 1: stretched on the ground; off it, in a leap; and how fast he rises in that. */ private down = 0; private air = 0; private climb = 0; private slope = V();
  /** Along the edge he lies on one hip. In a leap his nose follows the arc. On an island he stands as it leans. With his death blow in him he cannot hold himself straight. */
  private tilt(dt: number, gap: boolean, R: Asterion['ride']) {
    const g = this.g, H = this.holder, f = 2, sy = Math.sin(g.yaw), cy = Math.cos(g.yaw), p = g.p; if (this.down > 0) { H.position.y -= 1.95 * this.down; H.rotation.z += 0.42 * this.down; H.rotation.x += 0.03 * this.down; }
    if (g.phase === 'slide' && !R) { const x = Math.atan2(this.floor(p.x - sy * f, p.z - cy * f) - this.floor(p.x + sy * f, p.z + cy * f), 2 * f), z = Math.atan2(this.floor(p.x + cy * f, p.z - sy * f) - this.floor(p.x - cy * f, p.z + sy * f), 2 * f), k = gap ? 1 : 1 - Math.exp(-dt * 7); this.slope.x += (cl(x, -0.35, 0.35) - this.slope.x) * k; this.slope.y += (cl(z, -0.35, 0.35) - this.slope.y) * k; H.rotation.x += this.slope.x * 0.8 * (1 - this.air) + cl(this.climb * 0.035, -0.42, 0.42) * this.air; H.rotation.z += this.slope.y * 0.6 * (1 - this.air); }
    this.kneel += (g.low - this.kneel) * (gap ? 1 : 1 - Math.exp(-dt * 14)); if (this.kneel > 0.001) { H.position.y -= 1.5 * this.kneel; H.rotation.z += 0.09 * this.kneel; H.rotation.x -= 0.1 * this.kneel; }
    const to = g.act?.kind === 'mortal' ? 1 : 0; this.reel += (to - this.reel) * (gap ? 1 : 1 - Math.exp(-dt * 5)); if (this.reel > 0.01) { const t = this.time, w = g.act?.kind === 'mortal' ? g.act.t : 0, knee = sm((w - 1.7) / 0.28) * (1 - sm((w - 2.5) / 0.35)); /* His forelegs give. */ H.position.y -= 1.15 * knee; H.rotation.x -= 0.24 * knee; H.rotation.z += this.reel * (0.17 * Math.sin(t * 2.6) + 0.06 * Math.sin(t * 5.9)); H.rotation.x += this.reel * 0.07 * Math.sin(t * 3.7 + 1); }
  }
  /** How far he is down on his left knee. */ private kneel = 0; private reel = 0; /** His chin is on the ground. */ private rest = 0;

  // --- alive ----
  private living(sim: Sim, dt: number, id: ClipId) {
    const g = this.g, P = this.P, act = g.act, t = this.time, bone = (n: string) => P.bone(n); this.rage *= Math.exp(-dt * 0.8);
    // Each movement leaves him with less wind.
    const open = act?.kind === 'open' || act?.kind === 'stuck', worn = { sleep: 0.15, cow: 0.3, maze: 0.45, horns: 0.65, fists: 0.85, slide: 1, won: 1 }[g.phase]; this.tired += ((open ? Math.min(1, worn + 0.35) : worn) - this.tired) * (1 - Math.exp(-dt * 1.5)); this.pant += dt * mix(2.6, 7.4, this.tired) * (g.speed > 6 ? 1.3 : 1); const s = Math.sin(this.pant); this.breath = (s > 0 ? Math.pow(s, 0.7) : -Math.pow(-s, 0.8)) * mix(0.5, 1.5, this.tired);
    const heave = this.breath * 0.028, J = this.jolt.step(a.set(0, 0, 0), dt), side = c.set(1, 0, 0).applyQuaternion(this.holder.getWorldQuaternion(q3)), ahead = d.set(0, 0, -1).applyQuaternion(q3); J.clampLength(0, 0.55); const lean = (n: string, x: number, y: number, z: number) => { q.setFromAxisAngle(side, x); q.premultiply(q2.setFromAxisAngle(UP, y)).premultiply(q2.setFromAxisAngle(ahead, z)); swing(bone(n), q); };
    const still = id === 'charge' ? 0.4 : 1; lean('Spine2', heave * still + J.x * 0.5, J.y * 0.4, J.z * 0.4); lean('Chest', heave * 0.8 * still + J.x * 0.3, J.y * 0.3, J.z * 0.3); lean('Neck1', -heave * 0.9 + J.x * 0.8, J.y * 0.8, J.z * 0.7);
    // Shoulder blades that ride up as he fills.
    if (id === 'quad-idle' || id === 'idle' || id === 'walk') for (const [n, x] of [['LeftShoulder', -1], ['RightShoulder', 1]] as const) bone(n).quaternion.multiply(q.setFromAxisAngle(a.set(0, 0, 1), x * this.breath * 0.045));
    // The head finds him.
    const head = bone('Head'), B = this.rest > 0 ? 1 - this.rest : (act?.kind === 'fury' || g.ride?.id === 'neck') ? 0 : (LOOK[id] ?? 0) * (act && act.hit && LOOK[id]! < 1 ? 1.2 : 1), pl = sim.player.p; head.getWorldPosition(a); b.set(pl.x, pl.y + 1.3, pl.z).sub(a).normalize(); const fast = id === 'stuck' || id === 'unhorn', horns = fast || id === 'charge' || id === 'charge-in' || id === 'gore'; if (fast) b.set(-Math.sin(g.yaw), 0.28, -Math.cos(g.yaw)).normalize(); /* When he runs it is the horns that look at Dante, and caught, they look into the stone. */ a.set(0, fast ? 0.1 : horns ? 0.4 : mix(-0.24, 0.12, this.four), -1).normalize().applyQuaternion(head.getWorldQuaternion(q)); q2.setFromUnitVectors(a, b); const ang = 2 * Math.acos(cl(q2.w, -1, 1)), sn = Math.sqrt(Math.max(1e-9, 1 - q2.w * q2.w)); e.set(q2.x, q2.y, q2.z).multiplyScalar(cl(ang, 0, fast ? 1.35 : 0.95) * Math.min(1, B) / sn); if (ang > 2.3) e.multiplyScalar(0.35);
    const slide = g.phase === 'slide' ? 1 : 0, weave = g.wounds.cheek >= 0.9 ? 0.12 : 0.03; e.y += weave * Math.sin(t * 1.7) + slide * 0.08 * Math.sin(t * 5.3); e.z += slide * 0.12 * Math.sin(t * 3.1); this.look.lerp(e, 1 - Math.exp(-dt * 6.5)); const l = this.look.length(); if (l > 1e-4) for (const [n, w] of [['Neck1', 0.3], ['Neck2', 0.35], ['Head', 0.35]] as const) swing(bone(n), q.setFromAxisAngle(a.copy(this.look).divideScalar(l), l * w));
    // Toss of the head, when he is angry; a mouth that will not shut when he is spent.
    if (id === 'quad-idle' && Math.sin(t * 0.9) > 0.86) lean('Head', 0.13 * Math.sin(t * 13), 0, 0.12 * Math.sin(t * 9)); bone('Jaw').quaternion.multiply(q.setFromAxisAngle(a.set(1, 0, 0), -(0.05 + this.tired * 0.2 * (0.6 + 0.4 * s) + this.rage * 0.09)));
    // Ears: back when he charges, twitching at flies when he does not.
    const flat = cl(g.speed / 9) + this.rage * 0.5; P.ears.forEach((o, i) => { const x = i ? 1 : -1, tw = Math.pow(Math.max(0, Math.sin(t * (1.13 + i * 0.37) + i * 2)), 24) * Math.sin(t * 38) * 0.5; this.flick[i] += (cl(flat, 0, 1.2) - this.flick[i]) * (1 - Math.exp(-dt * 9)); o.rotation.set(tw * 0.4 + this.lag.x.y * 2, -x * (this.flick[i] * 0.75 + tw), x * (-0.18 - 0.25 * this.flick[i] + 0.1 * Math.sin(t * 2.1 + i) - this.tired * 0.22 + this.lag.x.y * 4)); });
    this.holder.updateMatrixWorld(true);
  }
  /** Caught in a pier: he may drag at it, but the point of the horn stays where it went in, and the rest of him goes round it. */
  private caught(dt: number) {
    const g = this.g, k = g.act?.kind, on = g.hornR && !g.ride && (k === 'stuck' || k === 'unhorn'); this.pin += ((on ? 1 : 0) - this.pin) * (1 - Math.exp(-dt * (on ? 22 : 9))); if (this.pin < 0.01) return; const deep = A.size.front + 0.35 - A.pier.half + 0.3, tip = b.copy(this.point).applyMatrix4(this.seats.get('Head')!).applyMatrix4(this.P.bone('Head').matrixWorld).applyMatrix4(this.root); a.set(g.p.x - Math.sin(g.yaw) * deep, 0, g.p.z - Math.cos(g.yaw) * deep).sub(tip).setY(0).multiplyScalar(this.pin); if (a.length() > 3.6) a.setLength(3.6); a.y += 0.75 * this.pin; /* Up on his toes: there must be room for Dante under his jaw. */ this.holder.position.add(a); a.y = 0; for (const w of this.raw) w.addScaledVector(a, 0.8); this.holder.updateMatrixWorld(true);
  }
  /** While Dante is on his neck, the neck is where the rules have put his feet. */
  private saddle(sim: Sim, R: Asterion['ride']) {
    const on = R?.id === 'neck' && R.step > 0 && R.step < 6; this.hung += ((on ? 1 : 0) - this.hung) * 0.2; if (this.hung < 0.01 || !on) return; const p = b.copy(FIG.saddle).applyMatrix4(this.seats.get('Chest')!).applyMatrix4(this.P.bone('Chest').matrixWorld); a.set(sim.player.p.x, sim.player.p.y, sim.player.p.z).sub(p).multiplyScalar(this.hung); if (a.length() > 2.6) a.setLength(2.6); this.holder.position.add(c.copy(a).transformDirection(this.root).multiplyScalar(a.length())); this.holder.updateMatrixWorld(true);
  }

  // --- on the ground ----
  private stand(sim: Sim, dt: number, id: ClipId, inside: boolean, R: Asterion['ride']) {
    const g = this.g, bone = (n: string) => this.P.bone(n), act = g.act, held = act?.mark === 'held', lip = R?.id === 'taken' && R.step < 2 && R.age >= OVER, fall = R?.id === 'taken' && !lip, slide = id === 'skid' && (act?.kind !== 'skid' || act.t < 0.72) || id === 'birth', fly = inside || g.into > 0.35 || fall || this.air > 0.5 || act?.kind === 'birth' && act.t < 0.75, inv = this.root, limbs = [['LH', 'LeftArm', 'LeftForeArm', 'LeftHand'], ['RH', 'RightArm', 'RightForeArm', 'RightHand'], ['LF', 'LeftLeg', 'LeftShin', 'LeftFoot'], ['RF', 'RightLeg', 'RightShin', 'RightFoot']] as const; let steps = 0; for (const f of Object.values(this.feet)) if (f.step >= 0) steps++;
    if (fly) { for (const f of Object.values(this.feet)) f.forget(); return; }
    for (const [k, u, m, n] of limbs) {
      const hand = k[1] === 'H', end = bone(n), at = LIMB.indexOf(k), w = b.copy(this.raw[at]), rest = hand ? STILL.hand : STILL.foot; if (lip) { if (hand) { const s = k[0] === 'L' ? -1 : 1, on = R!.age - OVER, u0 = on * (0.62 + 0.12 * s) + 0.2 * s, k1 = u0 - Math.floor(u0), slip = on < 0.9 ? 0.15 : k1 < 0.18 ? 1 - k1 / 0.18 : ((k1 - 0.18) / 0.82) ** 1.6, lift = on < 0.9 ? 0 : Math.sin(PI * cl(k1 / 0.18)) * 0.5; /* The claws drag back to the edge, and he throws the arm in again. */ end.getWorldPosition(w).applyMatrix4(inv); w.lerp(e.set(PASSAGE.p.x + s * 1.9, PASSAGE.p.y + 0.5 + lift, PASSAGE.p.z + PASSAGE.d / 2 - 1.5 + slip * 1.15), sm(on * 5)); reach(bone(u), bone(m), end, w.applyMatrix4(this.group.matrixWorld)); } continue; }
      if (held && k === 'RH') { const p = sim.player.p; end.getWorldPosition(w).applyMatrix4(inv); e.set(p.x, p.y + 1.15, p.z).applyMatrix4(inv); bone(u).getWorldPosition(d).applyMatrix4(inv); d.sub(e).normalize(); w.lerp(e.addScaledVector(d, 0.6), sm(act!.t * 5)); reach(bone(u), bone(m), end, w.applyMatrix4(this.group.matrixWorld)); continue; }
      // Caught, he shoves at the stone with both fists, over Dante's head: on the ground they stood between Dante and every lens.
      if (hand && this.pin > 0.01) { const side = k[0] === 'L' ? -1 : 1, f = A.size.front + 0.35 - A.pier.half - 0.25, heave = Math.sin(this.time * 5 + side) * 0.06, sy = Math.sin(g.yaw), cy = Math.cos(g.yaw); end.getWorldPosition(w).applyMatrix4(inv); w.lerp(e.set(g.p.x - sy * f + cy * side * (A.pier.half - 0.25), g.p.y + (side > 0 ? 3.5 : 3.1) + heave, g.p.z - cy * f - sy * side * (A.pier.half - 0.25)), sm(this.pin)); reach(bone(u), bone(m), end, w.applyMatrix4(this.group.matrixWorld), true, this.pole.set(side * 0.8, 0.5, 0.5).applyQuaternion(this.holder.getWorldQuaternion(q)), 0.7); this.feet[k].forget(); continue; }
      // He bites himself: the arm is held to his jaws for as long as he tears at it.
      const gnaw = k === 'LH' && id === 'bite' ? sm((this.at - 0.24) / 0.2) * (1 - sm((this.at - 1.12) / 0.22)) : 0; if (gnaw > 0.01) { for (let i = 0; i < 2; i++) { const F = bone(m).matrixWorld; e.copy(FIG.mouth).applyMatrix4(this.seats.get('Head')!).applyMatrix4(bone('Head').matrixWorld); c.setFromMatrixPosition(F).lerp(d.setFromMatrixPosition(end.matrixWorld), 0.62); e.sub(c).multiplyScalar(gnaw); reach(bone(u), bone(m), end, e.add(d)); } this.feet.LH.place(w, 9, dt, true, false); continue; }
      // Where the clip has the end of the limb, moved out to the wider stand of a bull. A hand that is far from the ground follows the arm.
      const h = w.y - g.p.y - rest, four = this.four, s = k[0] === 'L' ? -1 : 1, free = hand ? Math.max(1 - four, sm((h - 0.9) / 1.4)) : 0; if (hand && free >= 1) { this.feet[k].place(w, h, dt, true, false); continue; }
      e.set(hand ? s * 0.02 * four : s * 0.03, 0, hand ? -0.05 * four : 0.09 * four).multiplyScalar(S).applyAxisAngle(UP, this.holder.rotation.y); w.add(e); w.y += this.floor(w.x, w.z) - g.p.y; if (h < 0) w.y -= h; if (k === 'LF' && this.kneel > 0.01) w.add(e.set(-0.25, 0, 1.7).multiplyScalar(this.kneel).applyAxisAngle(UP, this.holder.rotation.y)); if (this.down > 0.02) { const [x, f] = LYING[at], sy = Math.sin(g.yaw), cy = Math.cos(g.yaw); w.lerp(e.set(g.p.x + cy * x - sy * f, g.p.y + rest * 0.6, g.p.z - sy * x - cy * f), sm(this.down * 1.6)); } const to = d.copy(this.feet[k].place(e.copy(w), this.down > 0.02 ? 0 : Math.max(0, h), dt, slide, steps < 2)); if (this.feet[k].step >= 0) steps++;
      if (hand) { to.y += 0.03 * S * four; end.getWorldPosition(c).applyMatrix4(inv); to.lerp(c, free); // The fist goes down square under the arm, as a hoof does.
        q.setFromUnitVectors(c.setFromMatrixPosition(bone(k[0] === 'L' ? 'LeftMiddle1' : 'RightMiddle1').matrixWorld).sub(end.getWorldPosition(V2)).normalize(), DOWN); swing(end, q2.identity().slerp(q, four * (1 - free) * 0.85 * (1 - sm(h / 2.2) * 0.6))); }
      else { // He walks on the point of the foot. The heel is a hock.
        end.getWorldQuaternion(q).multiply(q2.setFromAxisAngle(c.set(1, 0, 0), -0.783)); end.parent!.getWorldQuaternion(q2).invert(); end.quaternion.copy(q2.multiply(q)); end.updateMatrixWorld(true); c.copy(SOLE).multiplyScalar(this.P.rig.root.scale.x).applyQuaternion(end.getWorldQuaternion(q)).applyQuaternion(q2.setFromRotationMatrix(inv)); to.sub(c); }
      const out = this.pole.set(hand ? s * 0.75 : s * 0.28, k === 'LF' ? -0.9 * this.kneel : 0, hand ? 0.8 : -1).applyQuaternion(this.holder.getWorldQuaternion(q)); reach(bone(u), bone(m), end, to.applyMatrix4(this.group.matrixWorld), true, out, hand ? 0.75 * four * (1 - free) : mix(0.35, 0.85, four));
    }
  }

  // --- the bull in him ----
  private four = 1; private pole = V(); private raw = LIMB.map(() => V()); private means = new Map<string, { up: number; hip: number; beat: number }>(); private fix = { up: 0, hip: 0 }; private stride = 0; private spine = new Map<string, Vector3>();
  /** How steeply his back stands: 0 level, a quarter turn upright. */
  private steep() { a.setFromMatrixPosition(this.P.bone('Hips').matrixWorld); b.setFromMatrixPosition(this.P.bone('Chest').matrixWorld).sub(a); return Math.atan2(b.y, Math.hypot(b.x, b.z)); }
  private quad(up: number) { return 1 - sm((up - 0.84) / 0.62); }
  /** Each clip was made by a man on his hands. How he stood in it on the average tells how far it is from a bull. */
  private gauge() {
    const P = this.P; for (const n of ['Spine1', 'Spine2', 'Chest', 'Neck1', 'Neck2', 'Head']) this.spine.set(n, P.bone(n).position.clone()); for (const id of Object.keys(CLIPS) as ClipId[]) { let up = 0, hip = 0, w = 1e-6, sx = 0, sy = 0; const D = CLIPS[id].dur; for (let i = 0; i < 10; i++) { P.put(P.read(id, (i + 0.5) / 10 * D, this.want)); P.rig.root.updateMatrixWorld(true); const s = this.steep(), k = this.quad(s) + 1e-6; w += k; up += s * k; hip += this.want.hip.y * k; const y = a.setFromMatrixPosition(P.bone('LeftHand').matrixWorld).y + b.setFromMatrixPosition(P.bone('RightHand').matrixWorld).y, g = (i + 0.5) / 10 * PI * 2; sx += y * Math.cos(g); sy += y * Math.sin(g); } this.means.set(id, { up: up / w, hip: hip / w, beat: Math.atan2(sy, sx) }); }
  }
  /** Where the clip itself puts his four ends: they are kept when the body over them is moved. */
  private ends() { LIMB.forEach((k, i) => { const s = k[0] === 'L' ? 'Left' : 'Right', o = this.P.bone(k[1] === 'H' ? `${s}Hand` : `${s}Foot`), r = this.raw[i]; if (k[1] === 'H') r.setFromMatrixPosition(o.matrixWorld); else r.copy(CANNON).applyMatrix4(o.matrixWorld); r.applyMatrix4(this.root); }); }
  /** Hips up, back falling away from the hump, neck long and low. What the clip does about its own middle is kept, and more made of it. */
  private bull(id: ClipId, dt: number, now: boolean) {
    const P = this.P, bone = (n: string) => P.bone(n); this.holder.updateMatrixWorld(true); const up = this.steep(), four = this.four = this.quad(up), m = this.means.get(id)!, F = this.fix, ease = now ? 1 : 1 - Math.exp(-dt * 11); F.up += (0.3 - m.up - F.up) * ease; F.hip += (0.76 - m.hip - F.hip) * ease;
    for (const [n, long] of [['Spine1', 1.05], ['Spine2', 1.05], ['Chest', 1.05], ['Neck1', 1], ['Neck2', 1.1], ['Head', 1.12]] as const) bone(n).position.copy(this.spine.get(n)!).multiplyScalar(mix(1, long, four));
    // In the charge the whole trunk drives: it falls on the forelegs, the croup comes up, and then the other way.
    const run = id === 'charge' ? cl(this.g.speed / 9) : id === 'stagger-run' ? 0.7 : 0, beat = this.stride * PI * 2 - m.beat, drive = Math.cos(beat) * run, late = Math.cos(beat - 0.9) * run, hips = bone('Hips'); hips.position.y += mix(0.055, F.hip, four) + four * (0.045 * Math.sin(beat) * run - 0.03 * run); hips.position.z += four * 0.03 * Math.sin(beat) * run; hips.updateMatrixWorld(true);
    const side = this.sideOf(q3), turn = (n: string, x: number) => swing(bone(n), q.setFromAxisAngle(side, x)); turn('Hips', four * (F.up + (up - m.up) * 0.25 + drive * 0.15)); turn('Spine2', four * -late * 0.07); turn('Neck1', four * (-0.42 - late * 0.16) - 0.34 * this.rest); turn('Neck2', four * (-0.05 - late * 0.12)); turn('Head', 0.22 * this.rest + four * (0.12 - Math.cos(beat - 1.5) * run * 0.2));
    // The hands are shut into fists: he goes on the knuckles.
    for (const [s, g] of [['Left', 1], ['Right', -1]] as const) for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (const [j, x] of [[1, 1.45], [2, 1.7], [3, 1.1]] as const) bone(`${s}${f}${j}`).quaternion.slerp(q.setFromAxisAngle(V2.set(0, 0, 1), g * x), four);
  }
  private sideOf(o: Quaternion) { return this.sv.set(1, 0, 0).applyQuaternion(this.holder.getWorldQuaternion(o)); } private sv = V();

  // --- what hangs on him ----
  /** The long hair of his back, and the tuft before: they fall as he turns, and are late when he is thrown about. */
  private tufts() {
    for (const [n, k] of [['SkirtB', 0.3], ['SkirtF', 0.5]] as const) for (let i = 0; i < 3; i++) { const o = this.P.bone(`${n}_${i}`); o.quaternion.identity(); o.updateMatrixWorld(true); a.set(0, -1, 0).applyQuaternion(o.getWorldQuaternion(q)); b.copy(DOWN).addScaledVector(c.copy(this.lag.x).applyQuaternion(this.holder.getWorldQuaternion(q3)), 9 + i * 5).add(d.set(Math.sin(this.time * 1.9 + i) * 0.05, 0, 0)).normalize(); swing(o, q2.identity().slerp(q.setFromUnitVectors(a, b), k)); }
  }
  private hang(dt: number, gap: boolean) {
    const P = this.P, g = this.g, hump = b.setFromMatrixPosition(P.bone('Neck1').matrixWorld).applyMatrix4(this.root); if (gap || dt <= 0) { this.tip.copy(hump); this.wayL.set(0, 0, 0); this.tipV.set(0, 0, 0); } else { a.copy(hump).sub(this.tip).divideScalar(dt); if (a.length() > 40) a.set(0, 0, 0); c.copy(a).sub(this.wayL).divideScalar(dt).clampLength(0, 160); this.tipV.lerp(c, 1 - Math.exp(-dt * 25)); this.wayL.copy(a); this.tip.copy(hump); this.lag.v.addScaledVector(c.applyAxisAngle(UP, -g.yaw), -dt / S * 0.55); }
    const L = this.lag.step(c.set(0, 0, 0), dt); L.clampLength(0, 0.075); this.T.lag.value.copy(L); this.tufts(); { const q = g.camera?.shot, want = q && !q.play ? 0.9 : 3.6; this.T.veil.value += (want - this.T.veil.value) * Math.min(1, dt * 8); }
    const tail = a.copy(FIG.tail).applyMatrix4(this.toHip).applyMatrix4(P.bone('Hips').matrixWorld).applyMatrix4(this.root), out = b.set(0, mix(0.1, -1.1, this.four), 1).normalize().transformDirection(P.bone('Hips').matrixWorld).transformDirection(this.root); this.tail.update(tail, out, this.time, dt, 0.25 + this.rage + cl(g.speed / 14) * 0.6, this.floor(tail.x, tail.z));
  }
  /** Drops from what is open, more when he is thrown about; and lather from his jaws. */
  private bleed(dt: number) {
    const g = this.g; if (g.phase === 'sleep' || g.phase === 'won' || g.cow.burst <= 0) return; const wild = cl(this.tipV.length() / 50); let open = 0; for (const w of WOUNDS) open += g.wounds[w]; this.blood += dt * open * (2.2 + wild * 26); let k = Math.floor(this.time * 7); while (this.blood > 1) { this.blood--; k++; const w = WOUNDS[Math.floor(hash(k + this.time) * 5)]; if (g.wounds[w] > 0.05) this.drops.add(this.wound(WOUND_ID[w]), a.copy(this.wayL).multiplyScalar(0.75), 0.1, 0.017); }
    for (const [on, s] of [[g.hornL, -1], [g.hornR, 1]] as const) if (!on) { this.stubs += dt * ((g.phase === 'fists' ? 34 : 9) + wild * 20); if (this.stubs > 1) { this.stubs %= 1; this.drops.add(this.root0(s), a.copy(this.wayL).multiplyScalar(0.75), 0.25, 0.022); } }
    // A wound that is whipped round throws a sheet of it.
    this.whip += dt * (wild > 0.3 ? open * wild * 16 : 0); while (this.whip > 1) { this.whip--; const w = WOUNDS[Math.floor(hash(++k + this.time * 3) * 5)]; if (g.wounds[w] > 0.05) this.sheets.fling(this.wound(WOUND_ID[w]), a4.copy(this.wayL).multiplyScalar(0.8), 2 + wild * 3.5, 0.07 + 0.1 * wild * g.wounds[w], 0.7); }
    this.drool += dt * (this.tired * 5 + this.rage * 12 + wild * 14); while (this.drool > 1) { this.drool--; const p = this.spot.copy(FIG.lip).setX((hash(++k + this.time) - 0.5) * 0.12).applyMatrix4(this.seats.get('Jaw')!).applyMatrix4(this.P.bone('Jaw').matrixWorld).applyMatrix4(this.root); this.drops.add(p, a.copy(this.wayL).multiplyScalar(0.7), 0.08 + wild * 0.3, 0.014, 0.75); }
  }
  /** The broken horn: on the ground, over Dante's head, in the hump. */
  private where(sim: Sim, warm: boolean) {
    const g = this.g, h = this.horn, F = this.hornFrame; h.visible = true; if (g.hornAt) { q.setFromAxisAngle(a.set(0, 0, 1), PI / 2 - 0.12); q.premultiply(q2.setFromAxisAngle(UP, 0.7 + g.hornAt.x)); h.matrix.compose(b.set(g.hornAt.x - 0.6, 0.16 + this.floor(g.hornAt.x, g.hornAt.z), g.hornAt.z), q, c.setScalar(S)).multiply(F); }
    else if (g.phase === 'won') h.visible = false; else if (g.wounds.hump > 0) { const o = V2.set(0.12, 0.72, 0.68).normalize(), deep = mix(0.06, 0.17, cl(this.T.open[2].x / 0.93 * 2 - 1)); q.setFromUnitVectors(UP, o); h.matrix.compose(b.copy(FIG.hump).addScaledVector(o, -deep), q, c.setScalar(1)).premultiply(this.seats.get('Chest')!).premultiply(this.P.bone('Chest').matrixWorld).premultiply(this.root).multiply(F); }
    else if (warm) h.matrix.makeTranslation(0, -60, 0); else h.visible = false; h.matrixWorldNeedsUpdate = true; void this.spun;
    // What Dante holds: his fist a third of the way out from the break, the point up.
    const z = this.prize, fist = g.trophy || warm ? this.fist(sim) : null; z.visible = warm || g.trophy && !!fist; if (fist) { fist.updateWorldMatrix(true, false); fist.matrixWorld.decompose(a, q, c); z.matrix.compose(a, q, c.setScalar(TROPHY)).premultiply(this.root); } else z.matrix.makeTranslation(0, -60, 0); z.matrixWorldNeedsUpdate = true;
  }
  /** Dante's left hand, on whichever of his bodies is being drawn. */
  private fist(sim: Sim): Object3D | null {
    if (this.palm?.parent) { let o: Object3D | null = this.palm; while (o && o.visible) { if ((o as { isScene?: boolean }).isScene) return this.palm; o = o.parent; } } this.palm = null; let top: Object3D = this.group; while (top.parent) top = top.parent; let near = 3; const P = sim.player.p;
    const look = (o: Object3D) => { if (!o.visible) return; if (o.name === 'body-hero') { const h = o.getObjectByName(PALM); if (h) { h.updateWorldMatrix(true, false); const l = a.setFromMatrixPosition(h.matrixWorld).distanceTo(V2.set(P.x, P.y + 1, P.z)); if (l < near) { near = l; this.palm = h; } } return; } for (const k of o.children) look(k); }; look(top); return this.palm;
  }
}
/** Where his hands and feet lie when he does: metres to the right, and forward. */ const LYING = [[-1.15, 4.1], [1.25, 3.5], [-2.5, -0.3], [-1.9, -2.2]] as const;
const a3 = { x: 0, y: 0, z: 0 }, V2 = new Vector3(), a4 = V(), c4 = V(), DOWN = V(0, -1, 0), LIMB = ['LH', 'RH', 'LF', 'RF'];

export function asterionBody(g: Asterion, sim: Sim): AsterionPart {
  const root = new Group(); let body: Body | null = null, over = false; root.name = 'asterion'; const make = () => { if (over) return; body = new Body(g); root.add(body.group); };
  // Behind the loading screen he is already here. A test page fetches him now.
  if (ready('minotaur-grown') && ready('minotaur-cow') && ready('shade-far')) make(); else Promise.all([prepare(), bring(['minotaur-grown', 'minotaur-cow', 'shade-far'])]).then(make).catch(e => console.error('Asterion’s body could not be made', e));
  void sim; return { root, update(s) { body?.update(s); }, event(e) { body?.event(e); }, dispose() { over = true; body?.dispose(); } };
}
