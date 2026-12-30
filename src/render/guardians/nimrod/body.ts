import { BufferAttribute, BufferGeometry, Group, Matrix4, Mesh, MeshStandardNodeMaterial, Quaternion, SphereGeometry, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Sim } from '../../../sim/sim.ts';
import { RIDES, K, type Nimrod } from '../../../sim/guardians/nimrod.ts';
import { HANDS, N, RAMP, side, WOUNDS, type Hand, type Limb } from '../../../sim/guardians/nimrod/plan.ts';
import type { GuardianEvent } from '../../../sim/guardians/types.ts';
import type { NimrodPart } from '../nimrod.ts';
import { basis, Bones, fetchKing, Spring, Spring3, type King } from './body-rig.ts';
import { dress, LINKS, told, type Part, type Told } from './body-skin.ts';
import { kilnFire } from './body-fire.ts';
import { behead, fetchHead, Head, Horn, HORN } from './body-head.ts';
import { Belt } from './belt.ts';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), sm = (u: number) => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }, cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a: number, b: number, k: number) => a + (b - a) * k, UP = V(0, 1, 0), WRIST = N.size.hand * 0.62;
/** Bends of each finger, middle joints most, and how it lags the others: a fist closes from the little finger in. */
const FINGERS = [['Thumb', 0.9], ['Index', 0.72], ['Middle', 0.85], ['Ring', 1], ['Pinky', 1.15]] as const;
/** Along the torn strips at rest: x of the first link, their length, and how far round the forearm each lies. */
const STRIP = { x: 33.6, len: 9, r: 2.25, turn: [0.65, -0.65] };

interface Pose { p: Vector3; yaw: number; pitch: number; roll: number; curl: number }
interface Arm { h: Hand; s: number; pose: Pose; /** What he does with a hand the rules leave idle. */ idle: Pose; own: number; /** Fingers spread. */ wide: number; /** Seconds since the hand was last snatched away, how hard, and how it came by it. */ snap: number; force: number; raise: number; /** Where the hand was when it began to rise, and for how long it has. */ from: Vector3; up: number; at: Vector3; shrug: Spring3; curl: number[]; a: Vector3; e: Vector3; w: Vector3; q: Quaternion; ids: { sh: number; up: number; fo: number; ha: number; f: number[][] } }
const pose = (): Pose => ({ p: V(), yaw: 0, pitch: 0, roll: 0, curl: 0.3 });

/** Sixty metres of king. The rules say where his wrists, breast, gaze and jaw are (`g.frame`); everything here is what it costs him to get there. */
class Body {
  readonly group = new Group(); private g: Nimrod; private b: Bones; private T = told(); private fire = kilnFire(); private mesh = new Map<string, Mesh>(); private eyes: Mesh; private lost: Matrix4[]; private time = 100; private last = -1; private fresh = true;
  private lean = new Spring3(0.8, 0.5); private twist = new Spring(0.75, 0.5); private bow = new Spring(0.8, 0.5); private look = { yaw: new Spring(0.75, 0.62), pitch: new Spring(0.8, 0.55), roll: new Spring(0.6, 0.4) }; private jaw = new Spring(2.2, 0.55); private beard = [new Spring3(0.75, 0.32), new Spring3(0.62, 0.28), new Spring3(0.52, 0.25)]; private sway = new Spring3(0.42, 0.22);
  private roar = 0; private pain = 0; private exact = 0; private horn = 0; private turned = 0; /** Seconds since the blast threw the horn from his mouth. */ private thrown = -1; private cutAt = -1; private brokenAt = -1; private wasHead = V(); private headV = V(); private arms: Record<Hand, Arm>; private age = new Array<number>(10).fill(0); private stump = 0;
  private links = Array.from({ length: LINKS * 2 }, () => ({ p: V(), q: V(), n: V() })); private front = [0, 0]; private torn = [-1, -1]; private ripped = [-1, -1]; private jolt = 0; private shards: Mesh; private old: Told; private grave: Matrix4[]; private bursting = 99; private warm = 4; private swung = 9; private hand = { on: false, t: 0, p: V(), v: V(), q: new Quaternion(), spin: V(), rest: false, curl: 0.5 };
  private grown: Head | null = null; private bell: Horn | null = null; private belt = new Belt();
  constructor(g: Nimrod, k: King, grown: Awaited<ReturnType<typeof fetchHead>>) { const stone = grown?.head ?? null;
    this.g = g; const b = this.b = new Bones(k); if (stone) { const off = new Set(['Head', 'Jaw', 'Beard_0', 'Beard_1', 'Beard_2'].map(n => b.id(n))); for (const n of ['skin', 'plates', 'brick', 'bricks', 'crown']) { const q = k.mesh.get(n); if (q) behead(q, off); } this.grown = new Head(stone, k, b.skin, this.T, n => b.id(n)); this.bell = new Horn(grown!.horn, this.T); this.group.add(this.grown.mesh, this.bell.mesh); this.grown.mesh.userData.bones = b; } this.group.add(this.belt.group); this.lost = b.skin.map(m => m.clone());
    for (const [n, geo] of k.mesh) { if (n === 'horn' && stone) continue; if (n === 'shade') { const c = dress('shade', b.skin, this.T, k.marks, k.relief), m = new Mesh(geo, c); c.colorWrite = c.depthWrite = false; m.castShadow = true; m.frustumCulled = false; m.name = 'nimrod-shade'; this.mesh.set(n, m); this.group.add(m); continue; } const m = new Mesh(geo, dress(n as Part, n === 'hand' ? this.lost : b.skin, this.T, k.marks, k.relief)); m.name = `nimrod-${n}`; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = n === 'crown' || n === 'horn'; this.mesh.set(n, m); this.group.add(m); }
    // When the fist bursts, what is left of it falls from where it was while the arm goes off and grows another.
    this.grave = b.skin.map(m => m.clone()); const own = told(); this.old = { ...this.T, bite: own.bite, fist: own.fist, wall: own.wall, ground: own.ground }; this.old.fist.value = 1; this.old.wall.value = 1; this.shards = new Mesh(k.mesh.get('fist')!, dress('fist', this.grave, this.old, k.marks, k.relief)); this.shards.name = 'nimrod-shards'; this.shards.frustumCulled = false; this.shards.receiveShadow = true; this.group.add(this.shards);
    const ball = new SphereGeometry(0.2, 10, 8), two = new BufferGeometry(), P: number[] = [], I: number[] = []; for (const s of [-1, 1]) { const n = P.length / 3, p = ball.attributes.position; for (let i = 0; i < p.count; i++) P.push(p.getX(i) + s * 1.4, p.getY(i) * 0.55 + 24.86, p.getZ(i) * 0.7 + 6.2); for (const i of ball.index!.array) I.push(i + n); } two.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); two.setAttribute('normal', new BufferAttribute(new Float32Array(P.length).fill(0.577), 3)); two.setIndex(I);
    const em = new MeshStandardNodeMaterial({ color: 0 }); em.emissiveNode = (TSL.vec3(1, 0.2, 0.02) as never as { mul(n: unknown): never }).mul((this.T.mouth as never as { mul(n: number): { add(n: number): never } }).mul(3).add(2.2)); this.eyes = new Mesh(two, em); this.eyes.matrixAutoUpdate = false; this.eyes.frustumCulled = false; this.eyes.visible = !stone; this.group.add(this.eyes, this.fire.mesh);
    const arm = (h: Hand): Arm => { const S = h === 'L' ? 'Left' : 'Right'; return { h, s: side(h), pose: pose(), idle: pose(), own: 0, wide: 0, snap: 9, force: 0, raise: 0, from: V(), up: -1, at: V(), shrug: new Spring3(1.1, 0.6), curl: [0.3, 0.3, 0.3, 0.3, 0.3], a: V(), e: V(), w: V(), q: new Quaternion(), ids: { sh: b.id(`${S}Shoulder`), up: b.id(`${S}Arm`), fo: b.id(`${S}ForeArm`), ha: b.id(`${S}Hand`), f: FINGERS.map(([n]) => [1, 2, 3].map(i => b.id(`${S}${n}${i}`))) } }; };
    this.arms = { L: arm('L'), R: arm('R') };
  }
  dispose() { this.belt.dispose(); for (const q of [this.grown, this.bell]) (q?.mesh.material as MeshStandardNodeMaterial | undefined)?.dispose(); for (const m of [...this.mesh.values(), this.shards, this.eyes, this.fire.mesh]) { m.geometry.dispose(); (m.material as MeshStandardNodeMaterial).dispose(); } }

  // --- what has just happened ----
  event(e: GuardianEvent) {
    const w = e.what, L = this.lean.v, hit = (x: number, y: number, z: number) => L.set(L.x + x, L.y + y, L.z + z);
    if (w === 'slam') { const a = this.g.act, s = a ? side(a.hand) : 1; hit(s * 2, -7, 5); this.look.pitch.v -= 2.2; this.look.roll.v += s * 0.9; this.twist.v -= s * 0.5; }
    else if (w === 'cut' && this.g.act?.mark === 'wall') { this.T.shake.value = 1; this.pain = 1; this.roar = Math.max(this.roar, 0.5); }
    else if (w === 'fist-bursts') { this.burst(); this.pain = 1; this.roar = 1.4; hit(8, 3, -12); this.twist.v -= 1; }
    else if (w === 'ripped') { this.snatch(this.arms.L, 1); this.pain = 1; this.roar = 1.6; hit(-9, 8, -15); this.twist.v -= 0.9; this.look.pitch.v += 4; this.look.roll.v += 2; }
    else if (w === 'recoil') { const a = this.g.act, s = a ? side(a.hand) : 1; if (a) this.snatch(this.arms[a.hand], 0.55); this.pain = 1; this.roar = 0.8; hit(-s * 5, 5, -9); this.look.roll.v -= s * 1.8; this.look.pitch.v += 2.5; }
    else if (w.endsWith('-heave')) { this.jolt = 1; this.pain = 1; this.roar = Math.max(this.roar, 0.55); this.look.pitch.v += 1.6; this.look.roll.v += Math.sin(this.time * 7) * 1.6; for (let j = 0; j < 2; j++) if (this.front[j] > 0 && this.front[j] < 9) this.links[j * LINKS].q.y -= 0.12; }
    else if (w === 'swat' || w === 'swat-miss') { this.swung = 0; }
    else if (w === 'cut') { const a = this.g.act, s = a ? side(a.hand) : 1; this.pain = Math.min(1, this.pain + 0.35); this.look.roll.v -= s * 0.8; this.look.pitch.v += 0.8; hit(-s * 1.5, 0.8, -2); }
    else if (w === 'flay-stab' || w === 'flay-tear' || w === 'pierce-stab' || w === 'opened') { this.pain = 1; this.roar = w === 'opened' ? 0.6 : 1; this.look.pitch.v += 4; this.look.roll.v += Math.sin(this.time * 7) * 2.4; }
    else if (w === 'pierced') { this.pain = 1; this.roar = 1; hit(-6, 5, -9); this.look.pitch.v += 5; }
    else if (w === 'severed') { this.pain = 1; this.roar = 1.6; hit(9, 7, -14); this.twist.v += 1.1; this.look.pitch.v += 6; }
    else if (w === 'pendent-break') { this.pain = 1; this.roar = 1.6; hit(-9, -6, -6); this.twist.v += 1; this.look.pitch.v += 5; this.look.roll.v += 2; }
    else if (w === 'pierce-fling') { this.roar = 1.3; hit(6, 6, -8); this.look.roll.v -= 2; }
    else if (w === 'strap-cut' || w === 'strap-part') { this.pain = 1; this.roar = w === 'strap-part' ? 1.3 : 0.7; this.look.pitch.v += 3; this.look.roll.v += 1.6; }
    else if (w === 'roar' || w === 'phase-heaven' || w === 'phase-babel') this.roar = 1.5;
    else if (w === 'horn') hit(0, 1.5, 8); else if (w === 'thrown') { hit(4, 3, -6); this.roar = 0.7; } else if (w === 'loose') { hit(0, 6, -5); this.look.pitch.v += 3; } else if (w === 'punch') { hit(-3, 0, 7); this.twist.v += 0.8; }
  }

  /** The hand flies back out of what hurt it. */
  private snatch(A: Arm, force: number) { A.snap = 0; A.force = force; }
  private burst() { const T = this.T, o = this.old; for (let i = 0; i < this.grave.length; i++) this.grave[i].copy(this.b.skin[i]); for (let i = 0; i < 7; i++) o.bite[i].copy(T.bite[i]); o.bite[6].x = 0.001; o.wall.value = T.wall.value; o.ground.value = T.ground.value; o.fist.value = T.fist.value; this.bursting = 0; for (const v of T.bite) v.x = 0; T.fist.value = 0; T.wall.value = 0; }

  // --- a frame ----
  update(sim: Sim) {
    const now = sim.time, gone = this.last < 0 ? 0 : Math.max(0, now - this.last); this.last = now;
    // After a gap, as when a checkpoint is loaded or a tool skips ahead, let everything come to where it would be.
    if (this.fresh || gone > 0.25) { const n = 50; for (let i = 0; i < n; i++) this.step(sim, i > 0 ? 0 : this.fresh ? 20 : Math.max(0, gone - n / 40), 1 / 40, i === n - 1); this.fresh = false; } else this.step(sim, 0, gone, true);
  }
  private step(sim: Sim, skip: number, dt: number, show: boolean) {
    const g = this.g; this.time += dt; this.roar *= Math.exp(-dt * 0.9); this.pain *= Math.exp(-dt * 0.8); this.swung += dt; this.tally(skip + dt); this.trunk(dt); this.reach(this.arms.L, dt); this.reach(this.arms.R, dt); this.face(dt); this.carryHorn(dt); this.peel(sim, dt); if (!show) return;
    this.b.bake(); this.grown?.update(this.jaw.x / 0.42, this.beard[2].x.z * -4, this.beard[2].x.x * -4, this.T.broken.value, dt); this.belt.update(sim, g, this.p.set(-6.2, 17.5, 6.9).applyMatrix4(this.b.skin[this.b.id('Chest')]), this.mouthAt(this.p2).addScaledVector(this.d.set(0, 0, 1).applyQuaternion(this.qc), 1.6), dt); this.cutHand(dt, skip); this.burn(); const T = this.T; T.time.value = this.time; T.ruin.value = g.ruin; T.mouth.value = cl(g.frame.jaw + this.roar * 0.5 + (g.ruin > 0 ? 1.4 * (1 - g.ruin * 0.6) : 0), 0, 2);
    const see = (n: string, on: boolean) => { const m = this.mesh.get(n); if (m) m.visible = on; }; see('bricks', g.ruin > 0.01); see('shade', g.ruin < 0.5); see('fist', this.T.fist.value > 0.01); this.shards.visible = this.bursting < 6; see('hand', !g.severed || this.hand.on); if (this.warm > 0) { this.warm--; for (const m of this.mesh.values()) m.visible = true; this.shards.visible = true; } this.eyes.matrix.copy(this.b.skin[this.b.id('Head')]); this.eyes.matrixWorldNeedsUpdate = true;
  }
  /** How open he is, how hot, and for how long. */
  private tally(dt: number) {
    const g = this.g, T = this.T; for (let i = 0; i < 9; i++) {
      const o = T.open[i + 1], to = g.wounds[WOUNDS[i]]; if (to <= 0) { this.age[i] = 0; o.x = 0; } else { if (to > 0.5) this.age[i] += dt; else this.age[i] = 0; o.x += (to - o.x) * (1 - Math.exp(-dt * 7)); } const beat = 0.5 + 0.5 * Math.sin(this.time * 2.1 + i * 1.7), cut = i === 1 ? g.cuts.L / K.open : i === 4 ? g.cuts.R / K.open : 0;
      o.y = this.age[i]; o.z = Math.max(cl(cut) * (0.55 + 0.25 * beat), o.x * ((i === 2 || i === 3 ? 0.8 : 0.42) + 0.16 * beat + 0.9 * Math.exp(-this.age[i] * 0.5)) + (to > 0 && to < 0.5 ? this.jolt * 0.5 : 0), g.ruin > 0 ? T.burst.value : 0);
    }
    this.jolt *= Math.exp(-dt * 3.2); T.shake.value *= Math.exp(-dt * 3.6); this.bursting += dt; this.old.bite[6].x += dt; const at = g.act?.mark === 'wall'; if (at) { const s = RAMP[g.act!.tugs]; T.ground.value = s.p.y; for (let i = 0; i < 6; i++) { const v = T.bite[i]; v.x = g.fist * K.fist.cuts > i + 0.5 ? v.x + dt : 0; } } else { T.ground.value = -999; for (const v of T.bite) v.x = 0; } for (let i = 0; i < 6; i++) if (this.old.bite[i].x > 0) this.old.bite[i].x += dt; T.wall.value += cl((at ? 1 : 0) - T.wall.value, -dt * 6, dt * 12);
    const fist = g.severed && (g.phase === 'babel' && g.tower > 0.25 || g.phase === 'horn') ? 1 - cl(g.ruin * 4) : 0; T.fist.value += cl(fist - T.fist.value, -dt * 1.4, dt * 0.55);
    const cut = g.wounds.throat >= 1; if (!cut) this.cutAt = -1; else if (this.cutAt < 0) this.cutAt = this.time; T.cut.value = this.cutAt < 0 ? (g.wounds.breast > 0 ? 0.12 : 0) : sm((this.time - this.cutAt) * 1.4); if (g.ruin < 0.8) this.brokenAt = -1; else if (this.brokenAt < 0) this.brokenAt = this.time - (g.won ? 5 : 0); T.broken.value = this.brokenAt < 0 ? 0 : this.time - this.brokenAt; const flare = g.ruin <= 0 ? 0 : g.won ? 0.16 + 0.05 * Math.sin(this.time * 1.7) : 0.85 * sm(g.ruin * 5) * (1 - 0.72 * sm(g.ruin * 1.25 - 0.25)); T.fall.value = g.ruin <= 0 ? 0 : g.won ? 5 + Math.min(20, g.pt) : g.ruin * 5; T.burst.value += (flare - T.burst.value) * (1 - Math.exp(-dt * (g.won ? 0.7 : 14)));
    const a = g.act, blow = a?.kind === 'gale' && a.t > K.gale.breathe && a.t < K.gale.breathe + K.gale.blow || g.phase === 'horn' && g.hornState === 'blow'; T.blast.value += ((blow ? 1 : 0) - T.blast.value) * (1 - Math.exp(-dt * (blow ? 9 : 2)));
  }

  // --- the trunk ----
  private to = V(); private s = V(); private up = V(); private right = V(); private fwd = V(); private qc = new Quaternion(); private qh = new Quaternion(); private q = new Quaternion(); private q2 = new Quaternion(); private p = V(); private p2 = V(); private yaw = 0;
  private trunk(dt: number) {
    const g = this.g, F = g.frame, a = g.act, to = this.to.set(0, 0, 0); let yaw = 0, bow = 0, f = 0.8, z = 0.5; const ride = g.ride;
    if (a) {
      const s = side(a.hand);
      if (a.kind === 'slam' && !a.mark) { if (a.t < K.slam.aim) { const u = sm(a.t / K.slam.aim); to.set(-s * 0.9 * u, 1.5 * u, -2.9 * u); yaw = s * 0.24 * u; bow = -0.12 * u; f = 0.95; } else { to.set(s * 0.8, -2.4, 3); yaw = -s * 0.2; bow = 0.16; f = 3; } }
      else if (a.mark === 'stuck') { const tug = Math.pow(Math.max(0, Math.sin(a.t * 3.6 - 1.4)), 3); to.set(s * (0.3 - 1.1 * tug), -0.7 + 1.3 * tug, 0.5 - 2 * tug); bow = 0.06 - 0.1 * tug; yaw = s * 0.14 * tug; f = 1.1; z = 0.42; } else if (a.mark === 'pinned') { to.set(-s * 1.5 + Math.sin(this.time * 5) * 0.7, 0.6 + Math.sin(this.time * 7.3) * 0.4, -1.6); yaw = s * 0.12; f = 1.6; }
      else if (a.kind === 'sweep') { const u = a.t / K.sweep.set, go = cl((a.t - K.sweep.set) / K.sweep.go), d = a.dir ?? 1; if (u < 1) { to.set(s * d, -0.6, -1.2); yaw = s * d * 0.3 * sm(u); f = 1; } else { to.set(-s * d * 2 * go, -1.6, 1.6); yaw = s * d * (0.3 - 0.62 * sm(go)); bow = 0.1; f = 2; } }
      else if (a.kind === 'gale') { if (a.t < K.gale.breathe) { const u = sm(a.t / K.gale.breathe); to.set(0, 1.9 * u, -1.6 * u); bow = -0.2 * u; } else if (a.t < K.gale.breathe + K.gale.blow) { to.set(Math.sin(this.time * 41) * 0.12, -0.8 + Math.sin(this.time * 37) * 0.1, 1.5); bow = 0.16; f = 2.4; } }
      else if (a.kind === 'grab') { if (a.mark === 'held') { to.set(0, 0.8, -1); f = 1; } else { to.set(s * 0.6, -1.2, 1.4); bow = 0.12; } } else if (a.kind === 'cast') { if (a.t < 0.45) { to.set(-1, -2.2, 1.4); yaw = 0.3; bow = 0.2; f = 1.2; } else { to.set(0.6, 2.2, -1.8); yaw = -0.2; bow = -0.3; f = 2.6; } }
      else if (a.kind === 'spout') { const u = sm(a.t / K.spout.aim); to.set(-1.2 * u, -0.6, a.t < K.spout.aim ? -1.8 * u : 1.6 + Math.sin(this.time * 33) * 0.12); yaw = a.t < K.spout.aim ? -0.24 * u : 0.16; f = a.t < K.spout.aim ? 0.9 : 2.2; } else if (a.kind === 'punch') { yaw = a.t < K.punch.tell ? -0.34 * sm(a.t / K.punch.tell) : 0.3; to.z = a.t < K.punch.tell ? -1.6 : 2.2; f = a.t < K.punch.tell ? 1 : 3; }
    } else if (g.phase === 'horn' && g.hornState === 'slap') { const up = g.hornT < K.horn.slap - 0.16; to.set(up ? -1 : 0.8, up ? 1.8 : -2, up ? -2 : 2.6); yaw = up ? 0.22 : -0.2; f = up ? 0.9 : 3; } else if (g.phase === 'horn' && g.hornState === 'breathe') { to.set(0, 1.6, -1.4); bow = -0.16; }
    if (g.phase === 'rise') { const u = g.pt / 4.2; to.y = u < 1 ? -1.4 * Math.abs(Math.sin(u * 9.4)) : 0; bow = u < 1 ? 0.28 * (1 - u) : -0.24 * sm((g.pt - 4) * 2) * sm((6.4 - g.pt)); }
    // While Dante is on him the bones must be exactly where the rules put them: his feet are on that arm.
    const hold = ride || g.won ? 1 : 0; this.exact += (hold - this.exact) * (1 - Math.exp(-dt * 7)); const k = 1 - this.exact, e = this.lean.step(to, dt, f, z); this.twist.step(yaw, dt, f, z); this.bow.step(bow + (ride && ride.id !== 'ruin' && ride.id !== 'pendent' ? 0.05 * Math.sin(this.time * 9) : 0), dt, f, z);
    this.yaw = F.chest.yaw + this.twist.x * k; const S = this.s.set(F.chest.x + e.x * k, N.size.shoulder + F.chest.y + e.y * k, F.chest.z + e.z * k), sink = Math.min(0, F.chest.y + 3.5) + Math.max(0, F.chest.y - 1) * 0.85, foot = 1.5 + sink;
    this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); const lean = this.up.set(S.x, S.y - foot, S.z).normalize(); this.fwd.crossVectors(this.right, lean).normalize(); lean.crossVectors(this.fwd, this.right); basis(this.right, lean, this.fwd, this.qc); this.q.setFromAxisAngle(this.p.set(1, 0, 0), this.bow.x + cl(F.chest.z * 0.012, -0.1, 0.14)); this.qc.multiply(this.q);
    this.qh.setFromAxisAngle(UP, this.yaw * 0.3); this.q.identity(); const b = this.b, R = b.k.rest, C = b.id('Chest'), H = b.id('Hips'), cp = this.p2.set(R[C].x, R[C].y - N.size.shoulder, R[C].z).applyQuaternion(this.qc).add(S), hx = S.x * 0.12, hy = R[H].y + sink, hz = R[H].z + S.z * 0.1; b.m[C].makeRotationFromQuaternion(this.qc).setPosition(cp); b.m[H].makeRotationFromQuaternion(this.qh).setPosition(hx, hy, hz);
    // The spine between: a curve that leaves the hips upright and comes into the breast along its lean.
    const m1 = this.fwd.set(0, 13.5, 0).applyQuaternion(this.qc), at = (n: string, t: number) => { const i = b.id(n), t2 = t * t, t3 = t2 * t, h1 = 2 * t3 - 3 * t2 + 1, h2 = t3 - 2 * t2 + t, h3 = 1 - h1, h4 = t3 - t2; this.q.slerpQuaternions(this.qh, this.qc, sm(t)); b.m[i].makeRotationFromQuaternion(this.q).setPosition(hx * h1 + cp.x * h3 + m1.x * h4, hy * h1 + 13.5 * h2 + cp.y * h3 + m1.y * h4, hz * h1 + cp.z * h3 + m1.z * h4); }; at('Spine1', 1 / 3); at('Spine2', 2 / 3);
  }

  // --- the arms ----
  private d = V(); private o = V(); private x = V(); private y = V(); private zz = V(); private tm = new Matrix4(); private tm2 = new Matrix4();
  /** Hands the rules leave idle still have something to do when he is being cut to pieces. */
  private idle(A: Arm, dt: number) {
    const g = this.g, r = g.ride, I = A.idle, swat = !!r && r.swat !== null && r.hand !== A.h; let want = 0;
    if (swat || r && r.hand !== A.h && this.swung < 0.45) { A.own *= Math.exp(-dt * 16); return; }
    if (r && r.hand !== A.h && (r.id === 'flay' || r.id === 'pierce')) { want = 1; const t = this.time; I.p.set(A.s * (13 + 2.5 * Math.sin(t * 1.9)), 20 + 5 * Math.sin(t * 1.3), 12 + 3 * Math.sin(t * 2.3)); I.pitch = 1.1 + 0.3 * Math.sin(t * 2.7); I.yaw = -A.s * 0.5; I.roll = 0.5; I.curl = 0.42 + 0.22 * Math.sin(t * 5.1); }
    else if (r?.id === 'strap' || r?.id === 'pendent') { want = 1; const t = this.time; /* his left, flung wide of the way Dante and the picture come */ I.p.set(A.s * (A.h === 'L' ? 28 : 15) + 1.5 * Math.sin(t * 2.2), (A.h === 'L' ? 25 : 21) + Math.max(0, g.frame.chest.y) + (A.h === 'L' ? 2.5 : 4) * Math.sin(t * 1.6 + A.s), A.h === 'L' ? -4 : 10); const brick = A.h === 'R' && g.severed; I.pitch = brick ? 0.4 : 1.25; I.yaw = brick ? -0.75 + this.yaw : -A.s * 0.7; /* a wrist of brick does not bend far */ I.roll = 0; I.curl = 0.4 + 0.25 * Math.sin(t * 4.4 + A.s); }
    else if (g.severed && A.h === 'L' && !g.act && !r && this.stump > 0 && this.stump < 3.2 && g.phase !== 'babel') { want = 1; const w = this.arms.R.w, e = this.arms.R.e; I.p.set(mix(w.x, e.x, 0.25), mix(w.y, e.y, 0.25) + 1.6, mix(w.z, e.z, 0.25) + 1.2); I.yaw = -1.2; I.pitch = 0; I.roll = 0; I.curl = 0.78; }
    else if (A.h === 'R' && this.horn > 0.02 && !g.won && r?.id !== 'ruin' && (g.act?.kind === 'gale' || g.phase === 'horn')) { want = 1; (this.bell ? I.p.set(-3.6, -4.5, 3.3) : I.p.set(-2.9, -4.6, 4.4)).applyMatrix4(this.b.m[this.b.id('Horn_0')]); I.yaw = 0.75 + this.yaw; I.pitch = 0.35; I.roll = -1.1; I.curl = 0.62; }
    A.own += (want - A.own) * (1 - Math.exp(-dt * (r?.id === 'pendent' && A.h === 'L' ? /* snatched off the crown as it goes */ 8 : want ? 3.2 : 5)));
  }
  private reach(A: Arm, dt: number) {
    const g = this.g, F = g.frame, l: Limb = F[A.h], P = A.pose, a = g.act, s = A.s, b = this.b, R = b.k.rest, mine = a && a.hand === A.h; this.idle(A, dt);
    P.p.set(l.p.x, l.p.y, l.p.z); P.yaw = l.yaw; P.pitch = l.pitch; P.roll = l.roll; P.curl = l.curl;
    // He winds up further than the rules need, and spends it all in the fall.
    const slap = A.h === 'L' && g.phase === 'horn' && g.hornState === 'slap', lift = mine && a.kind === 'slam' && !a.mark && a.t < K.slam.aim || slap && g.hornT < K.horn.slap - 0.16; if (lift) { A.raise += (1 - A.raise) * (1 - Math.exp(-dt * 4.2)); if (A.up < 0) { A.up = 0; A.from.copy(A.at); } A.up += dt; } else if (mine && a.kind === 'slam' && !a.mark && !a.hit || slap) A.raise *= Math.max(0, 1 - dt / 0.1); else A.raise *= Math.exp(-dt * 12);
    if (!lift) A.up = -1; P.p.y += A.raise * 7; P.p.z -= A.raise * 7.5; P.p.x += s * A.raise * 1.5; P.pitch += A.raise * 0.5; if (mine && a.kind === 'slam' && g.phase !== 'heaven' && !a.mark) P.roll += A.raise * 0.35;
    // A fist of that weight does not leap up: it is dragged off the ground, and then it comes.
    if (lift) P.p.lerpVectors(A.from, P.p, Math.pow(sm(A.up / 0.72), 0.85)); if (A.own < 0.01) A.at.copy(P.p);
    /* The blow is a fist's; then the hand lies there. */ if (mine && a.mark === 'stuck') P.curl = mix(P.curl, Math.min(P.curl, 0.34), sm((a.t - 0.25) / 0.7));
    if (mine && a.kind === 'grab' && !a.mark) P.curl = Math.min(P.curl, 0.12 + 0.1 * Math.sin(this.time * 9)); if (A.own > 0.01) { const I = A.idle, k = A.own; P.p.lerp(I.p, k); P.yaw = mix(P.yaw, I.yaw, k); P.pitch = mix(P.pitch, I.pitch, k); P.roll = mix(P.roll, I.roll, k); P.curl = mix(P.curl, I.curl, k); }
    // The other hand, coming for the man on him: back and up, open as wide as it goes, and then all at once.
    const r = g.ride; if (r && r.hand !== A.h && r.id !== 'ruin' && (r.swat !== null || this.swung < 0.45)) { const u = r.swat !== null ? 1 - r.swat / K.swat.t : 1, back = sm(u * 2.6) * (1 - Math.pow(u, 5)), past = r.swat === null ? sm(this.swung / 0.2) * (1 - sm((this.swung - 0.2) / 0.25)) : 0; P.p.x += s * (6 * back - 11 * past); P.p.y += 5.5 * back + 1.5 * past; P.p.z += -3 * back + 2 * past; P.roll = mix(P.roll, 1.3, sm(u * 3)); P.pitch = mix(P.pitch, 0.5 + 0.35 * back, sm(u * 3)); P.curl = -0.12 + 0.1 * past; A.wide += (1 - A.wide) * (1 - Math.exp(-dt * 9)); } else A.wide *= Math.exp(-dt * 5);
    // Snatched out of the wound: up before he knows it, held where he can see what was done to it, shut on the pain.
    A.snap += dt; if (A.snap < 3 && !r) { const t = A.snap, up = t < 0.14 ? Math.pow(t / 0.14, 0.7) : t < 0.95 ? 1 + 0.12 * Math.sin((t - 0.14) * 9) * Math.exp(-(t - 0.14) * 4) : 1 - sm((t - 0.95) / 1.1), k = up * A.force, q = Math.sin(this.time * 43) * 0.18 * Math.exp(-t * 1.6) * A.force; P.p.x += s * 1.5 * k + q; P.p.y += 12 * k + q; P.p.z -= 5 * k; P.pitch += 1.45 * k; P.yaw *= 1 - 0.7 * k; P.curl = mix(P.curl, t < 0.5 ? 0.02 : 0.02 + 0.3 * sm((t - 0.5) * 2.2), Math.min(1, k * 1.8)); A.wide = Math.max(A.wide, t < 0.7 ? k : 0); }
    if (g.act?.mark === 'wall' && A.h === 'R') { const q = 0.035 + 0.1 * this.T.shake.value; P.p.x += Math.sin(this.time * 31) * q; P.p.y += Math.sin(this.time * 37) * q; P.p.z += Math.sin(this.time * 29) * q; }
    if (this.pain > 0.05) P.curl = cl(P.curl + Math.sin(this.time * 31 + s) * 0.05 * this.pain);
    // Shoulder: carried by the yoke, which rises with the arm and drives forward behind it.
    const S = this.s, c = Math.cos(this.yaw), q = Math.sin(this.yaw), w = 1 - this.exact; A.a.set(S.x + s * N.size.half * c, S.y, S.z - s * N.size.half * q); this.d.set(s * -0.35 * cl((P.p.y - A.a.y) * 0.08, 0, 1.4), cl((P.p.y - A.a.y) * 0.1, -0.7, 1.9) + (g.phase === 'rise' && g.pt < 4.2 ? 2 : 0) + 0.18 * Math.sin(this.time * 0.9), cl((P.p.z - A.a.z - 13) * 0.09, -0.9, 1.7)); A.a.addScaledVector(A.shrug.step(this.d, dt, A.raise > 0.3 ? 1.2 : mine && a.kind === 'slam' ? 2.6 : 1.1), w);
    // Hand.
    const cp = Math.cos(P.pitch), sp = Math.sin(P.pitch), cy = Math.cos(P.yaw), sy = Math.sin(P.yaw), f = this.x.set(sy * cp, sp, cy * cp), back = this.y.set(-sy * sp, cp, -cy * sp), th = this.zz.crossVectors(f, back).multiplyScalar(s), cr = Math.cos(P.roll), sr = Math.sin(P.roll); A.w.copy(P.p).addScaledVector(f, -WRIST);
    this.p.copy(back); back.multiplyScalar(cr).addScaledVector(th, -sr); th.multiplyScalar(cr).addScaledVector(this.p, sr); f.multiplyScalar(s); basis(f, back, th, A.q);
    // Elbow: outward and down, as in plan.ts.
    const D = this.d.subVectors(A.w, A.a), len = Math.max(0.01, D.length()), kk = Math.max(1, len / (N.size.upper + N.size.fore) * 1.002), U = N.size.upper * kk, L = N.size.fore * kk, x = (U * U - L * L + len * len) / (2 * len), out = Math.sqrt(Math.max(0, U * U - x * x)); D.divideScalar(len); const aim = A.h === 'R' && a?.kind === 'spout' ? sm(a.t * 1.6) : 0, o = this.o.set(s * mix(0.9, 0.35, aim), mix(-0.45, 0.25, aim), mix(-0.3, -1, aim)); // behind him when he levels the stump, so that the whole forearm points the fire
    o.addScaledVector(D, -o.dot(D)).normalize(); A.e.copy(A.a).addScaledVector(D, x).addScaledVector(o, out);
    const thumb = this.p2.copy(th), bone = (i: number, from: Vector3, to: Vector3, rest: number, zx: Vector3) => { const X = this.x.subVectors(to, from), n = X.length(); X.multiplyScalar(s / n); const Z = this.zz.copy(zx).addScaledVector(X, -zx.dot(X)).normalize(), Y = this.y.crossVectors(Z, X); b.m[i].makeBasis(X.multiplyScalar(n / rest), Y, Z).setPosition(from); };
    this.p.copy(o).negate(); bone(A.ids.up, A.a, A.e, N.size.upper, this.p); this.p.copy(o).negate(); const X = this.fwd.subVectors(A.w, A.e).normalize(); this.p.addScaledVector(X, -this.p.dot(X)).normalize(); thumb.addScaledVector(X, -thumb.dot(X)); if (thumb.lengthSq() > 0.05) this.p.multiplyScalar(0.5).addScaledVector(thumb.normalize(), 0.5); bone(A.ids.fo, A.e, A.w, N.size.fore, this.p);
    // Collar bone: turns about its root in the breast to meet the arm.
    const cI = b.id('Chest'), i = A.ids.sh, root = this.p.subVectors(R[i], R[cI]).applyMatrix4(b.m[cI]), v0 = this.p2.subVectors(R[A.ids.up], R[i]).applyQuaternion(this.qc).normalize(), v1 = this.fwd.subVectors(A.a, root).normalize(); this.q.setFromUnitVectors(v0, v1).multiply(this.qc); b.m[i].makeRotationFromQuaternion(this.q).setPosition(root);
    b.m[A.ids.ha].makeRotationFromQuaternion(A.q).setPosition(A.w); for (let k = 0; k < 5; k++) { const rate = 9 + k * 2.2; A.curl[k] += (P.curl - A.curl[k]) * (1 - Math.exp(-dt * rate)); } this.fingers(b.m, A, A.curl);
  }
  private e3 = V(); private a3 = V(); private qf = new Quaternion(); private qg = new Quaternion();
  private fingers(m: Matrix4[], A: Arm, curl: number[]) {
    const R = this.b.k.rest, s = A.s, e = this.e3; for (let k = 0; k < 5; k++) {
      let pa = A.ids.ha; const c = curl[k], w = FINGERS[k][1], ids = A.ids.f[k]; for (let j = 0; j < 3; j++) {
        const i = ids[j], q = this.qf; if (k === 0) { if (j === 0) { q.setFromAxisAngle(e.set(1, 0, 0), c * 1.15); q.multiply(this.qg.setFromAxisAngle(e.set(0, 1, 0), s * (c * 0.35 - 0.1 - 0.45 * A.wide))); } else q.setFromAxisAngle(e.set(0, 1, 0), s * c * (j === 1 ? 0.95 : 0.8)); }
        else { const spread = (1 - c) * (2.6 - k) * (0.09 + 0.17 * A.wide); q.setFromAxisAngle(e.set(0, 0, 1), -s * (c * [1.42, 1.72, 1.05][j] * (0.9 + 0.1 * w) + (j === 0 ? -0.06 : 0.12))); if (j === 0) q.premultiply(this.qg.setFromAxisAngle(e.set(0, 1, 0), -s * spread)); }
        this.tm.makeRotationFromQuaternion(q).setPosition(e.subVectors(R[i], R[pa])); m[i].multiplyMatrices(m[pa], this.tm); pa = i;
      }
    }
  }

  // --- the head ----
  private face(dt: number) {
    const g = this.g, F = g.frame, b = this.b, R = b.k.rest, C = b.id('Chest'), n1 = b.id('Neck1'), n2 = b.id('Neck2'), H = b.id('Head'), J = b.id('Jaw'), S = this.s, gx = F.gaze.x - S.x, gy = F.gaze.y - S.y - 7, gz = Math.max(4, F.gaze.z - S.z - 3), blind = g.won ? 1 : 0;
    const horn = this.horn, sway = 0.5 * Math.sin(this.time * 0.37) * 0.12, yaw = cl(Math.atan2(gx, gz), this.yaw - 1, this.yaw + 1) * (1 - blind) + sway + (g.ride ? 0.32 * Math.sin(this.time * 3.1) * (1 - horn) : 0), pitch = cl(Math.atan2(gy, Math.hypot(gx, gz)) * 0.8, -0.85, 0.75) + this.roar * 0.34 + (g.act?.kind === 'cast' && g.act.t > 0.4 ? 0.8 : 0) + blind * (0.3 + 0.1 * Math.sin(this.time * 1.3));
    const k = this.look, sh = this.roar * 0.025 + (g.ruin > 0 && !g.won ? 0.05 : 0); k.yaw.step(yaw, dt); k.pitch.step(pitch, dt); k.roll.step(blind * 0.1 + (g.ride ? 0.16 * Math.sin(this.time * 2.3) : 0), dt); k.roll.x = cl(k.roll.x, -0.3, 0.3); k.pitch.x = cl(k.pitch.x, -0.9, 1); const e = this.e3, q = this.q; q.setFromAxisAngle(UP, k.yaw.x + Math.sin(this.time * 47) * sh); q.multiply(this.qg.setFromAxisAngle(e.set(1, 0, 0), -k.pitch.x + Math.sin(this.time * 39) * sh)); q.multiply(this.qg.setFromAxisAngle(e.set(0, 0, 1), k.roll.x));
    this.q2.setFromAxisAngle(UP, this.yaw); if (g.ruin > 0 && !g.won) this.q2.multiply(this.qg.setFromAxisAngle(e.set(1, 0, 0), -0.45 * sm(g.ruin * 5) * (1 - g.ruin * 0.6))); q.slerp(this.q2, horn * 0.92);
    const put = (i: number, pa: number, qq: Quaternion) => { e.subVectors(R[i], R[pa]).applyMatrix4(b.m[pa]); b.m[i].makeRotationFromQuaternion(qq).setPosition(e); }; put(n1, C, this.qf.slerpQuaternions(this.qc, q, 0.3)); put(n2, n1, this.qf.slerpQuaternions(this.qc, q, 0.66)); put(H, n2, q);
    // With the horn at his lips his mouth is where the rules have it.
    if (horn > 0.01) { const m = this.p.set(N.mouth.x, N.mouth.y, N.mouth.z - 0.6).sub(R[H]).applyMatrix4(b.m[H]), w = this.mouthAt(this.p2); w.sub(m).multiplyScalar(horn); for (const [i, f] of [[n1, 0.3], [n2, 0.65], [H, 1]] as const) { e.setFromMatrixPosition(b.m[i]).addScaledVector(w, f); b.m[i].setPosition(e); } }
    // Babbling, at the last: the jaw goes on without him.
    this.jaw.step(cl(F.jaw * 0.3 + this.roar * 0.34, 0, 0.52) + (this.roar > 0.2 ? Math.sin(this.time * 53) * 0.02 : 0) + (g.won ? 0.16 + 0.2 * Math.sin(this.time * 7.7) * (0.55 + 0.45 * Math.sin(this.time * 2.9)) : 0), dt); this.qf.copy(q).multiply(this.qg.setFromAxisAngle(e.set(1, 0, 0), Math.max(-0.02, this.jaw.x))); put(J, H, this.qf); e.setFromMatrixPosition(b.m[J]).addScaledVector(this.d.set(0, -0.95, 2.5).applyQuaternion(q), cl(this.jaw.x / 0.5, 0, 1.15)); b.m[J].setPosition(e);
    // The beard is stone and hangs like it: late, and past the mark. It rests on his breast and never goes through it.
    const hp = this.p.setFromMatrixPosition(b.m[H]); if (dt > 0) { this.d.subVectors(hp, this.wasHead).divideScalar(dt); if (this.d.lengthSq() > 3600) this.d.set(0, 0, 0); this.o.subVectors(this.d, this.headV).multiplyScalar(-0.016); this.headV.lerp(this.d, 1 - Math.exp(-dt * 12)); } this.wasHead.copy(hp); const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), ax = this.o.x * cy - this.o.z * sy, az = this.o.x * sy + this.o.z * cy, lean = Math.asin(cl(this.up.z * cy + this.up.x * sy, -0.9, 0.9)); let pa = J;
    for (let i = 0; i < 3; i++) { const sp = this.beard[i]; sp.v.x -= cl(az, -1, 1) * 0.55 * (i + 1); sp.v.z += cl(ax, -1, 1) * 0.55 * (i + 1); const w = 0.45 + 0.27 * i, x = sp.step(this.e3.set(0, 0, 0), dt); x.x = cl(x.x, -0.5, 0.12); x.z = cl(x.z, -0.45, 0.45); this.qg.setFromAxisAngle(UP, mix(k.yaw.x, this.yaw, w)); this.qf.copy(this.qg).multiply(this.qg.setFromAxisAngle(this.d.set(1, 0, 0), Math.min(lean, 0.5) * 0.85 - 0.06 - 0.3 * cl(this.jaw.x / 0.5) + x.x)); this.qf.multiply(this.qg.setFromAxisAngle(this.d.set(0, 0, 1), x.z)); this.q2.copy(q).slerp(this.qf, w); const id = b.id(`Beard_${i}`); put(id, pa, this.q2); pa = id;
      // Whatever the head does, no tier goes into the breast or the strap: it is borne forward until it lies on them.
      let deep = 0; for (let j = -1; j < 3; j++) { const y = j < 0 ? R[id].y : 18 - 2 * i, p = this.d.set(j < 0 ? 0 : (j - 1) * 3.3, y, j < 0 ? 8.6 : 9.1 - 0.7 * Math.abs(j - 1)).sub(R[id]).applyMatrix4(b.m[id]).sub(this.a3.setFromMatrixPosition(b.m[C])).applyQuaternion(this.qg.copy(this.qc).invert()).add(R[C]); const front = p.y > 16.6 ? mix(8.7, 5.8, cl((p.y - 16.6) / 1.6)) : p.y > 11 ? 8.7 : 7; deep = Math.max(deep, front + 0.55 - p.z); }
      if (deep > 0) b.m[id].setPosition(this.a3.setFromMatrixPosition(b.m[id]).addScaledVector(this.d.set(0, 0, 1).applyQuaternion(this.qc), Math.min(deep, 5))); }
  }
  /** The mouth as the rules reckon it: with the breast, turned but not tilted. */
  private mouthAt(o: Vector3) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), m = N.mouth, S = this.s; return o.set(m.x * c + m.z * s + S.x, m.y + S.y - N.size.shoulder, -m.x * s + m.z * c + S.z); }

  // --- the horn ----
  private hq = [0, 1, 2].map(() => new Quaternion()); private hp = [0, 1, 2].map(() => V());
  private carryHorn(dt: number) {
    const g = this.g, b = this.b, r = g.ride?.id === 'ruin' ? g.ride : null; if (g.ruin < 0.24) this.thrown = -1; else this.thrown = this.thrown < 0 ? (g.won ? 9 : 0) : this.thrown + dt; this.horn += ((this.thrown >= 0 ? 0 : sm(g.frame.horn)) - this.horn) * (1 - Math.exp(-dt * 14)); const turnTo = g.won || r && r.step > 1 ? 1 : r?.step === 1 ? cl(0.86 * r.pull + (r.go ? 0.14 * sm(r.t / RIDES.ruin[1].dur) : 0)) : 0; this.turned += (turnTo - this.turned) * (1 - Math.exp(-dt * 16));
    // Hung across his breast from the strap, swinging with him.
    const [q0, q1, q2] = this.hq, [p0, p1, p2] = this.hp, sw = this.sway; sw.v.x -= cl(this.headV.z * 0.004, -0.05, 0.05); sw.v.z += cl(this.headV.x * 0.004, -0.05, 0.05); const x = sw.step(this.d.set(0, 0, 0), dt); const Z = this.p.set(0.8, -0.56, 0.1).normalize(), X = this.p2.set(-0.1, 0.05, -1); X.addScaledVector(Z, -X.dot(Z)).normalize(); if (this.bell) { const bow = X.set(0.55, 0.8, 0.05); bow.addScaledVector(Z, -bow.dot(Z)).normalize(); q0.setFromRotationMatrix(this.tm.makeBasis(Z, bow, this.o.crossVectors(Z, bow)).multiply(this.tm2.makeBasis(HORN.x, HORN.y, HORN.z).transpose())); } else basis(X, this.o.crossVectors(Z, X), Z, q0); q0.premultiply(this.qg.setFromAxisAngle(this.d.set(0, 0, 1), cl(x.z, -0.3, 0.3))).premultiply(this.qg.setFromAxisAngle(this.d.set(1, 0, 0), cl(x.x, -0.1, 0.2))).premultiply(this.qc); (this.bell ? p0.set(-7.6, -5.4, 8.4) : p0.set(-5.2, -3.6, 8.9)).applyQuaternion(this.qc).add(this.s);
    q1.setFromAxisAngle(UP, this.yaw); this.mouthAt(p1);
    // Turned on him: the bell to his mouth and the mouthpiece out in the dark.
    if (this.bell) { X.set(0.05, -0.9, 0.45); this.o.copy(HORN.out); } else { X.set(0.5, 0, 0.87); this.o.set(0.52, 0.42, 0.74).normalize(); } const from = this.o; X.addScaledVector(from, -X.dot(from)).normalize(); this.tm.makeBasis(X, this.d.crossVectors(from, X), from).transpose(); const want = this.fwd.set(-0.12, 0.1, -1).normalize(), wx = this.x.set(-1, 0, 0); wx.addScaledVector(want, -wx.dot(want)).normalize(); this.tm2.makeBasis(wx, this.y.crossVectors(want, wx), want).multiply(this.tm); q2.setFromRotationMatrix(this.tm2).premultiply(q1); (this.bell ? p2.copy(HORN.bell).negate() : p2.set(-4.6, 0.5, -10.6)).applyQuaternion(q2).add(p1); p2.addScaledVector(this.d.set(0, 0, 1).applyQuaternion(q1), 0.5);
    const k = this.horn, t = this.turned, arc = Math.sin(k * Math.PI), i = b.id('Horn_0'); this.q.slerpQuaternions(q0, q1, k).slerp(q2, t); this.p.lerpVectors(p0, p1, k).lerp(p2, t); this.p.addScaledVector(this.d.set(0, 0, 1).applyQuaternion(q1), arc * 3.5 + Math.sin(t * Math.PI) * 1.5); this.p.addScaledVector(this.d.set(1, 0, 0).applyQuaternion(q1), Math.sin(t * Math.PI) * -6); this.p.y -= arc * 1.2; if (this.T.blast.value > 0.3) { this.p.x += Math.sin(this.time * 61) * 0.06; this.p.y += Math.sin(this.time * 71) * 0.06; } if (this.thrown >= 0) { const u = cl(this.thrown / 2.1), a = u * u; this.p.set(mix(3.5, 13.5, u), mix(15, 3.2, a) + 9 * u * (1 - u), mix(14, 11.5, u)); if (u >= 1) this.p.y += 0.25 * Math.exp(-(this.thrown - 2.1) * 3) * Math.sin((this.thrown - 2.1) * 14); this.q.slerp(this.qf.setFromAxisAngle(this.d.set(-0.55, 0.75, -0.38).normalize(), 1.35), sm(this.thrown / 1.9)); }
    b.m[i].makeRotationFromQuaternion(this.q).setPosition(this.p); this.bell?.mesh.matrix.copy(b.m[i]);
  }

  // --- the skin of his arm ----
  private peel(sim: Sim, dt: number) {
    const g = this.g, r = g.ride, on = r?.id === 'flay' && r.hand === 'L', b = this.b, fo = b.id('LeftForeArm'), seg = STRIP.len / (LINKS - 1), long = seg * 1.2, n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; this.tm.copy(b.m[fo]).multiply(this.tm2.makeTranslation(-b.k.rest[fo].x, -b.k.rest[fo].y, -b.k.rest[fo].z)); const M = this.tm, me = g.mine(sim.player.p), E = this.arms.L.e, W = this.arms.L.w;
    for (let j = 0; j < 2; j++) {
      const w = g.wounds[j ? 'foreL2' : 'foreL1'], L0 = j * LINKS; if (w <= 0) { this.torn[j] = -1; this.ripped[j] = -1; this.front[j] = 0; } else { if (this.torn[j] < 0) this.torn[j] = this.time; if (w > 0.5 && this.ripped[j] < 0) this.ripped[j] = this.time; const pull = on && r.step === 2 + j; if (g.ruin > 0.02) this.front[j] = 99; else if (w < 0.5) { const to = 0.6 + w / 0.45 * 6; this.front[j] += (to - this.front[j]) * (1 - Math.exp(-dt * 13)); } else this.front[j] = pull ? Math.max(this.front[j], cl(r.t / 1.15) * (LINKS - 1.6)) : Math.min(this.time - this.ripped[j] > (j ? 9 : 4.2) || g.ruin > 0.02 ? 99 : LINKS - 1.6, this.front[j] + dt * 14); }
      const part = w > 0 && w < 0.5, t = part ? 0 : this.time - this.ripped[j], f = this.front[j], cx = Math.cos(STRIP.turn[j]), sx = Math.sin(STRIP.turn[j]), off = f > 50, held = on && r.step >= 2 + j && r.step < 4 && t < 2.2 + j;
      for (let i = 0; i < LINKS; i++) { const l = this.links[L0 + i], free = i < f; if (!free) { l.p.set(STRIP.x - i * seg, 17 + cx * STRIP.r, sx * STRIP.r).applyMatrix4(M); l.q.copy(l.p); } l.n.set(0, cx, sx).transformDirection(M); }
      if (w > 0) for (let q = 0; q < n; q++) {
        for (let i = 0; i < LINKS && i < f; i++) { const l = this.links[L0 + i], x = l.p.x, y = l.p.y, z = l.p.z, d = Math.exp(-h * (off ? 0.3 : 0.9)); l.p.x += (l.p.x - l.q.x) * d; l.p.y += (l.p.y - l.q.y) * d - 15 * h * h; l.p.z += (l.p.z - l.q.z) * d; l.q.set(x, y, z); if (f - i < 1.5 && !off) l.p.addScaledVector(l.n, 5 * h * h * 60 * 0.04); }
        if (held) { const l = this.links[L0]; const up = part ? 0.6 + w * 4.5 + this.jolt * 1.6 : 1.5 + 8.5 * sm(t / 1.1); this.d.set(me.x, me.y + 1, me.z).addScaledVector(this.o.set(0, cx * 0.8, sx * 1.6).transformDirection(M), up).sub(l.p).multiplyScalar(0.12); l.p.add(this.d); }
        for (let it = 0; it < 5; it++) for (let i = 0; i < LINKS - 1; i++) { const a = this.links[L0 + i], c = this.links[L0 + i + 1], D = this.d.subVectors(c.p, a.p), len = D.length() || 1, k = (len - (f > i + 1 ? long : seg)) / len, fa = i < f ? 1 : 0, fc = i + 1 < f ? 1 : 0; if (!fa && !fc) continue; a.p.addScaledVector(D, k * fa / (fa + fc)); c.p.addScaledVector(D, -k * fc / (fa + fc)); }
        for (let i = 0; i < LINKS && i < f; i++) { const p = this.links[L0 + i].p, A = this.o.subVectors(W, E), u = cl(this.d.subVectors(p, E).dot(A) / A.lengthSq()), c = this.fwd.copy(E).addScaledVector(A, u), D = this.d.subVectors(p, c), len = D.length(); if (len < 2.45 && len > 0.01) p.copy(c).addScaledVector(D, 2.45 / len); }
      }
      // Its outer face: carried along the chain from the end that still holds.
      for (let i = LINKS - 2; i >= 0 && w > 0; i--) if (i < f) { const l = this.links[L0 + i], c = this.links[L0 + i + 1], T = this.d.subVectors(c.p, l.p).normalize(); l.n.copy(c.n).addScaledVector(T, -c.n.dot(T)).normalize(); }
      for (let i = 0; i < LINKS; i++) { const l = this.links[L0 + i]; this.T.link[L0 + i].set(l.p.x, l.p.y, l.p.z, i === 0 ? f : 0); this.T.side[L0 + i].set(l.n.x, l.n.y, l.n.z, i === 0 && w > 0 && t > (j ? 13 : 8) ? 1 : 0); }
    }
  }

  // --- the hand that comes off ----
  private cutHand(dt: number, skip: number) {
    const g = this.g, H = this.hand, A = this.arms.R, ids = A.ids, b = this.b; if (!g.severed) { H.on = false; H.t = 0; this.stump = 0; for (let i = 0; i < b.skin.length; i++) this.lost[i].copy(b.skin[i]); return; }
    this.stump += dt + skip; if (H.t === 0) { H.on = true; H.rest = false; H.p.copy(A.w); H.q.copy(A.q); H.v.set(-3.5, 7, 3); H.spin.set(1.4, 0.7, -2.1); H.curl = A.curl[2]; if (g.phase !== 'hunt' && g.phase !== 'heaven') H.p.y = -50; } const step = dt + Math.min(skip, 3); H.t += step + 1e-6; const n = Math.ceil(step / 0.02);
    for (let i = 0; i < n && !H.rest; i++) { const h = step / n; H.v.y -= 16 * h; H.p.addScaledVector(H.v, h); const w = H.spin.length(); this.q.setFromAxisAngle(this.d.copy(H.spin).divideScalar(w || 1), w * h); H.q.premultiply(this.q); if (H.p.y < 1.35 && H.v.y < 0) { H.p.y = 1.35; if (H.v.y > -5) H.rest = true; H.v.set(H.v.x * 0.5, -H.v.y * 0.24, H.v.z * 0.5); H.spin.multiplyScalar(0.35); } }
    // It comes to lie on its back, and the fingers go on closing on nothing for a while.
    if (H.p.y < 4) { this.q.setFromAxisAngle(UP, 0.9); this.qg.setFromAxisAngle(this.d.set(1, 0, 0), Math.PI - 0.25); H.q.slerp(this.q.multiply(this.qg), 1 - Math.exp(-dt * 5)); } if (g.phase === 'babel' || g.phase === 'horn' || g.won) { H.p.y -= dt * 9; if (H.p.y < -40 || skip > 0) H.on = false; } H.curl = 0.5 + 0.28 * Math.sin(H.t * 2.3) * Math.exp(-H.t * 0.12) + 0.06 * Math.sin(H.t * 13) * Math.exp(-H.t * 0.3);
    const m = this.scratch ??= b.m.map(x => x.clone()); m[ids.ha].makeRotationFromQuaternion(H.q).setPosition(H.p); for (let k = 0; k < 5; k++) this.own[k] = cl(H.curl + (k - 2) * 0.06 * Math.sin(H.t * 1.7 + k)); this.fingers(m, A, this.own); const R = b.k.rest, set = (i: number) => this.lost[i].copy(m[i]).multiply(this.tm.makeTranslation(-R[i].x, -R[i].y, -R[i].z)); set(ids.ha); for (const f of ids.f) for (const i of f) set(i); this.lost[ids.fo].copy(this.lost[ids.ha]);
  }
  private scratch: Matrix4[] | null = null; private own = [0, 0, 0, 0, 0];

  // --- fire ----
  private burn() {
    const g = this.g, b = this.b, F = this.fire, T = this.T, R = b.k.rest, ruin = g.ruin, wild = ruin > 0 ? sm(ruin * 7) * Math.pow(1 - ruin, 0.8) * 2 : 0; F.time.value = this.time; void R;
    const jet = (i: number, bone: string, x: number, y: number, z: number, dx: number, dy: number, dz: number, wide: number, power: number, burst = 1) => { const m = b.id(bone), p = this.p.set(x, y, z).applyMatrix4(b.skin[m]), d = this.d.set(dx, dy, dz).transformDirection(b.skin[m]), l = Math.hypot(dx, dy, dz) * (1 + wild * burst * 0.9), s = Math.max(power, wild * burst * 0.5); F.at[i].set(p.x, p.y, p.z, s < 0.02 ? 0 : s); F.way[i].set(d.x * l, d.y * l, d.z * l, wide * (1 + wild * 0.1)); };
    const o = (i: number, keep = 0.22) => { const w = T.open[i]; return w.x < 0.05 ? 0 : w.x * (keep * (g.won ? 0.5 : 1) + 0.9 * Math.exp(-w.y * 0.35)); }, arms = ruin > 0.62 ? 0 : 1, spout = g.act?.kind === 'spout' ? (g.act.t > K.spout.aim ? 1.6 : 1) : 0;
    jet(0, 'RightForeArm', -37.6, 17, 0, spout > 1 ? -6 : -2.8, 0, 0, 0.95, (g.severed && T.fist.value < 0.6 ? Math.max(0.75, spout, 1.5 * Math.exp(-this.stump * 0.6)) : 0) * arms, arms);
    if (spout) { const t = g.act!.tugs, w = this.arms.R.w; F.at[0].x = w.x; F.at[0].y = w.y; F.at[0].z = w.z; F.way[0].set(Math.sin(t) * (spout > 1 ? 7 : 3), 0.3, Math.cos(t) * (spout > 1 ? 7 : 3), 0.8); }
    jet(1, 'LeftHand', 41.3, 18.2, 0, 0, 2, 0, 0.7, o(1, 0.05) * arms, arms * 0.7); jet(2, 'LeftForeArm', 35.2, 18.4, 0.4, 0, 0.7, 0, 0.4, o(2, 0.1) * 0.6 * arms, arms * 0.6); jet(3, 'LeftForeArm', 29, 18.6, 0, 0.8, 0.8, 0, 0.6, Math.max(o(3, 0.1), o(4, 0.14)) * 0.6 * arms, arms); jet(4, 'LeftArm', 9.4, 20.6, 1.2, -0.3, 2.4, 0.5, 1.1, o(6)); jet(5, 'Chest', 3.6, 9.9, 8, 0.3, 0.5, 2.2, 1.1, o(7, 0.12)); jet(6, 'Chest', -2.6, 14.6, 8, 0, 0.6, 2.2, 1.1, o(7, 0.1)); jet(7, 'Neck1', 0, 19, 5, 0, 0.4, 2.6, 1.3, o(8, 0.1));
    jet(8, 'Head', 0, 21.4, 4.6, 0, -0.4, 3.4, 0.9, g.won ? 0.16 : this.horn > 0.5 && !ruin ? 0 : cl(this.jaw.x * 2.6 - 0.5) * 0.7, 1.5); jet(9, 'RightArm', -23.5, 17.4, 1.6, -1, 0.6, 2, 1, 0, arms * 1.2); jet(10, 'LeftArm', 23.5, 17.4, 1.6, 1, 0.6, 2, 1, 0, arms * 1.2); jet(11, 'RightArm', -10.8, 20.4, -0.5, 0, 2.4, 0.4, 1, 0.22, 1.1); jet(12, 'Spine2', -7.4, 6.2, 4.4, -1.2, 0.6, 1.4, 0.7, 0.12, 1.2); jet(13, 'RightHand', -42, 17.4, 0, -0.5, 1.4, 0.4, 2.2, T.fist.value * (g.act?.mark === 'wall' ? 0.16 + 0.3 * g.fist : 0.5) * arms, arms);
    // While Dante stands on the shoulder it burns beyond him and low, so that he is dark against it.
    if (g.ride?.id === 'pierce') { const A = this.arms.L, d = this.d.subVectors(A.a, A.w).setY(0).normalize(); F.at[4].set(A.a.x - 1.5 + d.x * 3.4, A.a.y + 3.1, A.a.z + 0.6 + d.z * 3.4, o(6) * 0.5); F.way[4].set(d.x * 1.5, 0.7, d.z * 1.5, 0.8); }
    if (g.ride?.id === 'strap') for (let i = 5; i < 8; i++) F.at[i].w *= 0.35;
    // Through the hole in his palm: it never closes, and the fire in it goes up, whichever way he holds the hand.
    if (g.wounds.palmL >= 1 && arms && ruin <= 0) { const m = b.skin[b.id('LeftHand')], p = this.p.set(41.3, 16.9, 0).applyMatrix4(m), n = this.d.set(0, -1, 0).transformDirection(m), k = n.y > 0.2 ? 1 : n.y < -0.2 ? -1 : 1; F.at[1].set(p.x, p.y, p.z, Math.max(0.5, o(1))); F.way[1].set(n.x * k * 1.3, n.y * k * 1.3 + 0.9, n.z * k * 1.3, 0.85); }
  }
}

export function nimrodBody(g: Nimrod, _sim: Sim): NimrodPart {
  const root = new Group(); let body: Body | null = null, over = false; root.name = 'nimrod-body'; void HANDS;
  Promise.all([fetchKing(), fetchHead()]).then(([k, h]) => { if (over) return; body = new Body(g, k, h); root.add(body.group); }, e => console.error('Nimrod’s body could not be fetched', e));
  return { root, update(sim) { body?.update(sim); }, event(e) { body?.event(e); }, dispose() { over = true; body?.dispose(); } };
}
