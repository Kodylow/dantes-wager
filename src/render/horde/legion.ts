import { launch } from '../../launch.ts';
/** Draws the many. Each of them is read as any foe is (body/cue.ts says which motion, body/skin.ts which moment of it), but all are drawn together: near ones whole, far ones plain, the dead wherever they have tumbled.
 *  A body that Dante has in his hands is a full figure until it is done with. */
import { BufferAttribute, Group, Matrix4, Object3D, Quaternion, Vector3, type Light, type Mesh, type MeshStandardMaterial, type MeshStandardNodeMaterial, type Scene, type SkinnedMesh } from 'three/webgpu';
import { lights } from 'three/tsl';
import type { Way } from '../../sim/combat/moves.ts';
import type { Enemy, Sim } from '../../sim/sim.ts';
import type { Lost, V3 } from '../../sim/types.ts';
import { ICE } from '../../sim/ice.ts';
import { WATER_DOWN } from '../elements/floes.ts';
import { angDiff, clamp, hdist } from '../../sim/math.ts';
import { makeRig, marksOf, ready, type BodyId } from '../assets/index.ts';
import { paceOf } from '../assets/crowd.ts';
import { BY_FIRE, UNSEEN } from '../arena/place.ts';
import { Actor } from '../body/actor.ts';
import { CAST } from '../body/cast.ts';
import { FoeReader } from '../body/cue.ts';
import { DUEL } from '../body/scene.ts';
import { named, when } from '../body/skin.ts';
import type { Rig } from '../characters.ts';
import { SHOW } from '../fight/execution.ts';
import type { Burst, Scenery } from './scenery.ts';
import type { Knock, Tumbler } from './limp.ts';
import { film, read, rows, sheet, skinOf, type Film } from './film.ts';
import { Gore } from './gore.ts';
import { Host, PARTS, shards, type Look, type Shard } from './host.ts';

/** `fiend/leap`: seconds at which his feet leave the ground and come back to it, and how far his hips rise between. */ const LEAP = { off: 0.78, down: 1.45, rise: 0.64 };
/** Most bodies that can be in his hands at once. */ const FIGURES = 3;
const NEAR = 11, /** How many can be seen through at once; past that, whoever is in the way is left out. */ VEIL = 16, xyz = (p: V3) => ({ x: p.x, y: p.y, z: p.z }), NEAR_M = 9, LITTER = 110, WANT = /^(umbra|fiend)\//, hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
/** Procedural motions that have no recording, and the nearest that has one. */
const STAND_IN: [RegExp, string, number?][] = [[/\/(held|kneel|spared)$/, 'broken'], [/\/down\//, 'down'], [/\/land$/, 'down', 0.45], [/\/fall$/, 'launch'], [/\/getup/, 'getup'], [/\/block$/, 'flinchF'], [/death\/(thrown|air|lying|asleep)/, 'deathB']];
/** The bone at each cut, and the one behind it: that way it spurts. */
const STUMP: Record<Lost, [string, string]> = { head: ['Neck1', 'Chest'], armL: ['LeftShoulder', 'Chest'], armR: ['RightShoulder', 'Chest'], legL: ['LeftLeg', 'Spine2'], legR: ['RightLeg', 'Spine2'], half: ['Spine1', 'Hips'] };
/** Where each kind of blow opens a whole body: a bone, and metres above it. */ const HIT: Record<Way, [string, number]> = { left: ['Chest', 0.05], right: ['Chest', 0.05], up: ['Chest', -0.12], down: ['Neck1', 0], thrust: ['Spine2', 0], round: ['Spine1', 0.05] };
/** How far blood has run from the wound at the moment of death, and in the end. Metres. */ const SOAK = [0.16, 0.62] as const;
/** The middle of each part, to tell how near the lens it flies. */ const LIMB: Record<typeof PARTS[number], string> = { hips: 'Hips', head: 'Head', armL: 'LeftForeArm', armR: 'RightForeArm', legL: 'LeftLeg', legR: 'RightLeg', chest: 'Chest' };
class One { /** The shot of a finisher he is left out of. */ out = -2;
  read = new FoeReader(); clip = ''; t = 0; was = 0; now = 0; fade = 0; over = 0.1; phase = Math.random(); gait = ''; x = 0; z = 0; vx = 0; vz = 0; seen = false; wet = 0; flash = 0; hp = 0; root = new Object3D(); row = -1; wreck = -1; lying = 0; actor: Actor | null = null; size: number; seed: number; e: Enemy; dt = 0; shown = false; live = false; tilt = 0; /** Seconds it goes on bleeding, where it last left a smear, and whether it lies in its own blood. */ bleed = 0; /** Seconds he goes on burning. */ fire = 0; scare = 0; sx = 0; sz = 0; pooled = false; /** Deep in a heap. */ under = false; /** Where he was opened, at rest. */ hx = 0; hy = 0; hz = 0; run = 0; /** He died in a long finisher: it has bled him, and he lies as it left him. */ told = false; /** Metres that his recording lifts him by itself. */ dip = 0;
  constructor(e: Enemy) { this.e = e; this.seed = hash(e.id); this.size = 0.9 + 0.3 * hash(e.id + 'h') ** 1.5; this.phase = hash(e.id + 'p'); this.hp = e.hp; }
}
export class Legion {
  private scene: Scene; private sim: Sim; private F: Film; private all = new Map<string, One>(); private near: Host; private veil: Host; private shade: Host; private far: Host; private arms: Host; private dead: Host; private deadArms: Host; private swords: Host; private deadSwords: Host; /** The fallen further off, and those that still throw a shadow. */ private litter: Host; private deadShade: Host; private settled = 0; private bones: ReturnType<typeof sheet>; private down: Float32Array; private free: number[] = []; private laid: One[] = []; private wreck: Tumbler | null = null; private scenery: Scenery | null = null; private smashed = 0; private gore: Gore; /** Where the bones are in the resting pose. */ private rest: Vector3[]; private over = false; private lit: ReturnType<typeof lights> | null = null; private pushed = new Set<number>(); private actors: Actor[] = []; private box = new Group();
  static fits(sim: Sim) { return !!sim.level.horde && ready('fiend-far'); }
  private aside: boolean;
  /** `aside`: a processor core is to spare for the falling dead. In WebGL the browser keeps one busy with the drawing, and on a machine with three the worker made the slow frames slower. */
  constructor(scene: Scene, sim: Sim, aside = true) {
    this.aside = aside;
    this.scene = scene; this.sim = sim; const close = ready('fiend') ? 'fiend' : 'fiend-far', a = skinOf(close), b = skinOf('fiend-far'), F = this.F = film('fiend-far', c => WANT.test(c)), rig = makeRig('fiend-far'), w = rig.hold('Right', 'cleaver')!, find = (q: Object3D) => { let m!: Mesh; q.traverse(o => { if ((o as Mesh).isMesh) m = o as Mesh; }); return m; }, steel = find(w);
    rig.root.updateMatrixWorld(true); const inHand = (m: Mesh) => { rig.root.updateMatrixWorld(true); return new Matrix4().copy(rig.bone('RightHand').matrixWorld).invert().multiply(m.matrixWorld); }, at = inHand(steel), blade = find(rig.hold('Right', 'corpse-sword')!), held2 = { bone: 'RightHand', at: inHand(blade) }, wide = F.wide; this.down = new Float32Array(wide * LITTER * 2 * 4); this.bones = sheet(this.down, wide, LITTER * 2); for (let i = LITTER - 1; i >= 0; i--) this.free.push(i);
    const M = (o: Mesh | SkinnedMesh) => o.material as MeshStandardMaterial, held = { bone: 'RightHand', at }; this.near = new Host(a.geometry, M(a), F, F.tex, NEAR + 4, 'horde-near'); this.veil = new Host(a.geometry, M(a), F, F.tex, VEIL, 'horde-veil', null, false, true); this.shade = new Host(b.geometry, M(b), F, F.tex, 168, 'horde-shade', null, true); this.far = new Host(b.geometry, M(b), F, F.tex, 160, 'horde-far'); this.arms = new Host(steel.geometry, M(steel), F, F.tex, 160, 'horde-arms', held);
    this.dead = new Host(b.geometry, M(b), F, this.bones, LITTER * 3, 'horde-dead'); this.deadArms = new Host(steel.geometry, M(steel), F, this.bones, LITTER, 'horde-dead-arms', held); this.swords = new Host(blade.geometry, M(blade), F, F.tex, 80, 'horde-arms-2', held2); this.deadSwords = new Host(blade.geometry, M(blade), F, this.bones, LITTER, 'horde-dead-arms-2', held2); this.litter = new Host(b.geometry, M(b), F, this.bones, LITTER * 3, 'horde-litter'); this.deadShade = new Host(b.geometry, M(b), F, this.bones, LITTER * 2, 'horde-dead-shade', null, true); for (const h of [this.dead, this.litter, this.deadArms, this.deadSwords]) h.mesh.castShadow = false; this.gore = new Gore(scene, sim.world); this.rest = F.binds.map(b => new Vector3().setFromMatrixPosition(b)); this.shade.mesh.layers.set(UNSEEN); this.shade.mesh.layers.enable(BY_FIRE); this.deadShade.mesh.layers.set(UNSEEN); this.box.name = 'horde'; for (const h of this.hosts()) this.box.add(h.mesh);
    // The far, the fallen, their steel and their blood are lit by the sky and the two great fires alone. Every further lamp costs each of their pixels, and is not seen there.
    const few: Light[] = []; scene.traverse(o => { const l = o as Light; if (l.isLight && ((l as { isDirectionalLight?: boolean }).isDirectionalLight || l.castShadow)) few.push(l); }); if (few.length) { const lit = this.lit = lights(few); for (const h of this.hosts()) if (h !== this.near && h !== this.veil && h !== this.shade && h !== this.deadShade) (h.mesh.material as MeshStandardNodeMaterial).lightsNode = lit; for (const m of this.gore.meshes) (m.material as MeshStandardNodeMaterial).lightsNode = lit; }
    scene.add(this.box); if (ready('fiend')) while (this.actors.length < FIGURES) this.spare(); this.coming = this.tumble().catch(e => { console.error('the dead will not tumble', e); });
  }
  /** Well out of the picture, to the side or behind. The eye is taken to look at him. */
  private unseen(x: number, z: number, eye: V3): boolean { const P = this.sim.player.p, fx = P.x - eye.x, fz = P.z - eye.z, f = Math.hypot(fx, fz), dx = x - eye.x, dz = z - eye.z, d = Math.hypot(dx, dz); return f > 1 && d > 5 && (dx * fx + dz * fz) / (d * f) < 0.2; }
  private hosts() { return [this.near, this.veil, this.shade, this.far, this.arms, this.swords, this.dead, this.litter, this.deadShade, this.deadArms, this.deadSwords]; }
  /** Two in five carry a sword from some old field, and one in ten nothing but its claws. */
  private armed(o: One, dead: boolean): Host | null { const k = o.seed * 5.77 % 1; return k < 0.1 ? null : k < 0.5 ? dead ? this.deadSwords : this.swords : dead ? this.deadArms : this.arms; }
  /** How far a body has to be seen through because it stands between the eye and Dante. */
  /** Nobody stands before a long finisher: not in front of the two of them, nor with his back against the lens. */
  private before(p: V3, eye: V3): number {
    const P = this.sim.player.p, e = this.sim.enemies.find(q => q.id === this.sim.player.fin?.foe)?.p ?? P, mx = (P.x + e.x) / 2 - eye.x, mz = (P.z + e.z) / 2 - eye.z, l = Math.hypot(mx, mz) || 1, u = ((p.x - eye.x) * mx + (p.z - eye.z) * mz) / l, off = Math.abs((p.x - eye.x) * mz - (p.z - eye.z) * mx) / l, near = Math.hypot(p.x - eye.x, p.z - eye.z);
    return Math.max(clamp((2 - near) / 0.5, 0, 1), u < -0.4 || u > l + 1.4 ? 0 : clamp((2.3 - off) / 0.4, 0, 1));
  }
  private through(p: V3, eye: V3): number { if (this.sim.horde.awed && this.sim.player.fin) return this.before(p, eye); const P = this.sim.player.p, x = P.x - eye.x, z = P.z - eye.z, l = Math.hypot(x, z); if (l < 0.5) return 0; const u = ((p.x - eye.x) * x + (p.z - eye.z) * z) / l, off = Math.abs((p.x - eye.x) * z - (p.z - eye.z) * x) / l; /* The nearer he stands to the lens the more he hides, arms, axe and all; close before Dante only his own width counts. */ const wide = 0.72 + 0.38 * (1 - clamp(u / l, 0, 1)); return u < -0.3 || u > l - 0.25 ? 0 : 0.9 * clamp((wide + 0.25 - off) / 0.25, 0, 1) * clamp((l - 0.25 - u) / 0.4, 0, 1); }
  /** Settled once the dead can tumble. */ readonly coming: Promise<void>;
  /** Where the dead who burn are burning, in this frame, and how high. */ readonly flames: (V3 & { k: number })[] = [];
  /** How far each sliding body came since it was last told, in this frame. */ readonly drags: (V3 & { dx: number; dz: number })[] = [];
  /** Hard contacts of the dead in the last frame, for the ear. */ get knocks(): readonly Knock[] { return this.wreck?.knocks ?? []; }
  private marks = -1; private holed = '';
  /** Tells the dead where the ice is open now. */
  private thaw() { const I = this.sim.ice; if (!I || I.marks === this.marks) return; this.marks = I.marks; const open: number[] = []; if (I.openNow) for (let k = 0; k < I.age.length; k++) if (I.age[k]! >= 0 && I.shut(k) < ICE.bears) open.push(k); const now = open.join(); if (now !== this.holed) { this.holed = now; this.wreck!.holes(open); } }
  /** What lies about this place is blood. */ private get bloody() { return this.sim.level.horde?.liquid === 'blood'; }
  /** Someone has gone in. The dead who tumble make their own splash where they strike. */
  plunge(p: V3, by?: string) { const e = this.sim.enemies.find(q => q.id === by), y = this.sim.level.horde?.water; if (!this.bloody || y === undefined || e?.common && e.state === 'dead' && this.wreck) return; this.gore.crown({ x: p.x, y, z: p.z }, e && !e.common ? 2.2 : 0.8); }
  /** What stood about and burst in the last frame, for dust and noise. */ get bursts(): readonly Burst[] { return this.scenery?.bursts ?? []; }
  /** Shorter lists of triangles over the same corners (tools/horde/thin.mjs): for those close by, those further off, the fallen, and what only throws a shadow. */
  private async thin() {
    const r = await fetch(new URL('assets/horde/thin.bin', new URL(import.meta.env.BASE_URL, globalThis.document?.baseURI ?? 'http://localhost/')).href); if (!r.ok) throw new Error(String(r.status)); const d = new Uint16Array(await r.arrayBuffer()), L: Uint16Array[] = []; for (let o = 0; o < d.length;) { const n = d[o]! + d[o + 1]! * 65536; L.push(d.slice(o + 2, o + 2 + n)); o += 2 + n; } if (this.over) return;
    const [near, far, dead, shade, litter, cleaver, cleaver2, sword, sword2] = L; for (const [h, l] of [[ready('fiend') ? this.near : null, near], [ready('fiend') ? this.veil : null, near], [this.far, far], [this.dead, dead], [this.shade, shade], [this.litter, litter], [this.deadShade, shade], [this.arms, cleaver], [this.deadArms, cleaver2], [this.swords, sword], [this.deadSwords, sword2]] as const) if (h && l) h.mesh.geometry.setIndex(new BufferAttribute(l, 1));
  }
  /** What tumbles the dead is a megabyte of its own and comes a moment later. Until then they fall as statues do. */
  private async tumble() { await this.thin().catch((e: unknown) => console.warn('horde: the simpler bodies could not be fetched', e)); const F = { names: this.F.names, parents: this.F.parents, inverses: this.F.inverses }, solids = this.sim.level.solids, most = 48, water = this.sim.level.horde?.water ?? (this.sim.ice ? this.sim.ice.spec.y - WATER_DOWN : undefined);
    // Beside the game where that is allowed. `?here` keeps them in it, for tools that step many frames without drawing breath: a letter is only read between two of them.
    let w: Tumbler | null = !this.aside || launch.query.has('here') ? null : await (await import('./afar.ts')).Afar.open(solids, F, most, undefined, water); if (!w) { const m = await import('./wreck.ts'); await m.Wreck.load(); await m.Wreck.warm(F, () => this.over); const k = new m.Wreck(solids, F, { most, water }); k.patience = 3; w = k; }
    if (this.over) { w.dispose(); return; } this.wreck = w; const I = this.sim.ice; if (I) w.frozen({ ids: I.spec.sheet, y: I.spec.y, plate: ICE.plate, i0: I.i0, j0: I.j0, w: I.w, d: I.d, px: I.px, pz: I.pz });
    const things = this.sim.level.horde?.things; if (!things?.length || this.over) return; const q = await import('./scenery.ts'); await q.Scenery.load(); if (!this.over) { this.scenery = new q.Scenery(this.scene, this.wreck!, things); this.scenery.fallen = i => this.sim.horde.fallen(i); if (this.lit) for (const m of this.scenery.meshes.values()) { const k = m.material as MeshStandardNodeMaterial; k.lightsNode = this.lit; k.needsUpdate = true; } } }
  /** Null for a foe that is not one of the many. The game moves `root` and calls `enemy`, as for any figure. */
  rig(e: Enemy): Rig | null { /* who has a body of his own keeps it */ if (!e.common || e.spawn.kind !== 'umbra' || e.spawn.breed && e.spawn.breed !== 'claw') return null; let o = new One(e); this.all.set(e.id, o); return { root: o.root, enemy: (q, dt) => {
    // Another has taken the name of one who fell (Horde.raise). The fallen keeps his own body, and lies on.
    if (q !== o.e && o.e.state === 'dead' && q.state !== 'dead') { const root = o.root; o = new One(q); o.root = root; this.all.set(q.id, o); } o.e = q; o.dt = dt; o.live = true; }, pose: () => {} }; }

  private clip(id: string, seed: number): [string, number] | null { const F = this.F, has = (c: string) => F.row.has(c), n = named(id, Math.floor(seed * 9), has); if (n && has(n)) return [n, 0]; for (const [re, c, at] of STAND_IN) if (re.test(id) && has(`umbra/${c}`)) return [`umbra/${c}`, at ?? 0]; return null; }
  private first(...ids: string[]) { return ids.find(i => this.F.row.has(i)) ?? 'umbra/idle'; }
  private show(o: One, id: string, t: number, dt: number, over: number, fresh = false) {
    const r = this.F.row.get(id)!; if (id !== o.clip || fresh) { o.was = o.now; o.fade = o.clip ? over : 0; o.over = over; o.clip = id; } else if (o.fade > 0) o.fade = Math.max(0, o.fade - dt); o.now = r.at + clamp(t, 0, r.dur) / r.dur * r.n * 0.99999;
  }
  /** What it is doing now, as a moment of a recording. */
  private act(o: One) { o.dip = 0;
    const e = o.e, p = o.root.position, dt = o.dt; if (!o.seen) { o.x = p.x; o.z = p.z; o.seen = true; o.vx = o.vz = 0; } if (dt > 0) { const k = 1 - Math.exp(-dt * 14), dx = (p.x - o.x) / dt, dz = (p.z - o.z) / dt; if (Math.hypot(dx, dz) < 24) { o.vx += (dx - o.vx) * k; o.vz += (dz - o.vz) * k; } } o.x = p.x; o.z = p.z;
    if (e.hp < o.hp) { this.cut(o, 14, 1); o.flash = 1; o.wet = Math.min(0.12, o.wet + 0.06); this.wound(o); o.run = 0.13; /* The living stay the colour of ash: red is his. */ } o.hp = e.hp; o.flash = Math.max(0, o.flash - Math.max(dt, 0.008) * 9);
    if (e.state === 'vault' && e.vault) { const u = clamp(1 - e.t / (e.vault.secs ?? 0.62), 0, 1), c = this.first('fiend/leap', 'umbra/leap', 'umbra/high'), m = marksOf(c); o.read.read(e, dt, null); /* From the push of the feet to their coming down, and nothing of the crouch before it: that was a man who stood on air. The recording rises by itself, so as much is taken off the height of the leap. */ if (c === 'fiend/leap') { this.show(o, c, LEAP.off + (LEAP.down - LEAP.off) * u, dt, 0.06); o.dip = LEAP.rise * 4 * u * (1 - u) * o.size; } else this.show(o, c, (m?.hit[0] ?? this.F.row.get(c)!.dur * 0.6) * (0.35 + 0.65 * u), dt, 0.12); return; }
    // Those who saw it throw their arms over their heads.
    if (e.state === 'recover' && !e.act && this.F.row.has('umbra/fear') && (o.scare > 0 || this.sim.horde.shaken(e))) { o.read.read(e, dt, null); o.scare += dt; this.show(o, 'umbra/fear', o.scare * 1.25, dt, 0.09); return; } o.scare = 0;
    const cue = o.read.read(e, dt, DUEL.bout), got = cue && this.clip(cue.id, o.seed); if (cue && got) { const m = marksOf(got[0])!, t = got[1] ? got[1] * m.dur + cue.t : when(cue, m, got[0]); this.show(o, got[0], m.loop ? t % m.dur : t, dt, o.read.hit ? 0.045 : 0.11, cue.fresh && o.read.hit); return; }
    const v = Math.hypot(o.vx, o.vz), way = angDiff(Math.atan2(-o.vx, -o.vz), o.root.rotation.y), side = Math.abs(way), go = v > (o.gait ? 0.35 : 0.6), id = !go ? this.first('fiend/idle', 'umbra/idle') : this.sim.horde.flees(e) && v < 3 && o.seed > 0.4 ? this.first('umbra/flee', 'umbra/run0') : v > 2.6 && side < 1.2 ? o.seed > 0.7 && v > 3.5 ? this.first('fiend/scramble', 'umbra/sprint', 'umbra/run0') : this.first(v > (o.gait === 'umbra/sprint' ? 4.6 : 5.6) ? 'umbra/sprint' : 'umbra/rush', 'umbra/run0') : v > 1.9 && side < 1.2 ? 'umbra/run0' : side < 0.8 ? 'umbra/walk0' : side > 2.35 ? 'umbra/walk180' : way > 0 ? 'umbra/walk270' : 'umbra/walk90';
    // Whoever has to stand and wait does not wait quietly: now and then he brandishes what he holds, or rakes the air.
    if (!go && (e.state === 'chase' || e.state === 'circle')) { const span = 2.6 + o.seed * 2.2, at = (this.sim.time + o.seed * 37) % span, long = 1.25; if (at < long && (this.sim.horde.awed || o.seed < 0.6)) { const c = o.seed * 10 % 1 < 0.3 ? this.first('fiend/claw', 'umbra/high') : 'umbra/high', d = this.F.row.get(c)?.dur ?? 0, hit = marksOf(c)?.hit[0] ?? d * 0.5, u = at / long, up = Math.min(1, u * 3.2, (1 - u) * 3.2); if (d) { this.show(o, c, hit * (0.62 * up + 0.1 * up * Math.sin(at * 17)), dt, 0.2); return; } } }
    o.gait = go ? id : ''; const r = this.F.row.get(id) ?? this.F.row.get('umbra/walk0')!, pace = paceOf(id) || 1.2; o.phase = (o.phase + dt / r.dur * (go ? clamp(v / pace / o.size, 0.7, 2.3) : 0.8 + 0.5 * o.seed)) % 1; this.show(o, this.F.row.has(id) ? id : 'umbra/walk0', o.phase * r.dur, dt, 0.16);
  }
  private m = new Matrix4(); private w = new Matrix4(); private q = new Quaternion(); private v = new Vector3(); private s = new Vector3();
  /** Where each of its bones is in the world at this moment. */
  private stand(o: One): Float32Array {
    const F = this.F, n = F.names.length, out = new Float32Array(n * 16), a = Math.floor(o.now), f = o.now - a, tmp = new Matrix4(); this.w.compose(this.at.copy(o.root.position).setY(o.root.position.y - o.dip), this.q.setFromAxisAngle(this.v.set(0, 1, 0), o.root.rotation.y), this.s.setScalar(o.size));
    if (o.actor) { const by = new Map(o.actor.body.skeleton.bones.map(b => [b.name, b])); o.actor.root.updateMatrixWorld(true); F.names.forEach((name, i) => { const b = by.get(name); if (b) b.matrixWorld.toArray(out, i * 16); }); return out; }
    for (let i = 0; i < n; i++) { const A = read(F.data, (a * F.wide + i * 3) * 4, this.m), B = read(F.data, ((a + 1) * F.wide + i * 3) * 4, tmp); for (let k = 0; k < 16; k++) A.elements[k] += (B.elements[k]! - A.elements[k]!) * f; A.multiply(F.binds[i]!).premultiply(this.w).toArray(out, i * 16); } return out;
  }
  /** Where the blow went in: on the side it came from, as high as its kind strikes, or where something was taken off. On the body as sculpted, which faces -Z as he does in the game. */
  private wound(o: One) {
    const F = this.F, b = o.e.blow, l = o.e.lost[0], [name, up] = l ? [STUMP[l][0], 0] : HIT[b?.way ?? 'thrust'], r = this.rest[F.names.indexOf(name)]!, yaw = o.root.rotation.y, x = -(b?.x ?? 0), z = -(b?.z ?? 0), m = Math.hypot(x, z), c = Math.cos(yaw), s = Math.sin(yaw), side = b?.way === 'left' ? 0.09 : b?.way === 'right' ? -0.09 : 0;
    // Into his own frame: the turn the shader gives him, undone.
    const X = m ? (x * c - z * s) / m : 0, Z = m ? (z * c + x * s) / m : 1, deep = l ? 0 : 0.13; o.hx = r.x + X * deep + side; o.hy = r.y + up + (hash(o.e.id) - 0.5) * 0.16; o.hz = r.z + Z * deep;
  }
  /** Opened by a blow: `n` drops the way the blow went. */
  private cut(o: One, n: number, k: number) { const b = o.e.blow, x = b?.x ?? 0, z = b?.z ?? 0, m = Math.hypot(x, z) || 1, v = 2.2 + k * 2.4, p = o.root.position; this.gore.gush({ x: p.x, y: p.y + 1.28 * o.size, z: p.z }, { x: x / m * v, y: 1.2 + k, z: z / m * v }, n, 1.4 + k); }
  /** Who hangs on what. */ private hung: { i: number; wreck: number }[] = [];
  /** Nothing of him stays together: blood every way from the middle of him, on the floor and on any wall near. */
  private splatter(o: One) {
    const p = o.root.position, at = { x: p.x, y: p.y + 1.05 * o.size, z: p.z }, turn = hash(o.e.id) * 6.283; for (let k = 0; k < 6; k++) { const a = turn + k * 1.047, x = Math.cos(a), z = Math.sin(a); this.gore.gush(at, { x: x * 5, y: 2.6 + (k % 3) * 1.3, z: z * 5 }, 16, 2.6, 2.1); if (k % 2) this.gore.wall(at, x, z, 1.8); }
    this.gore.gush(at, { x: 0, y: 6.5, z: 0 }, 26, 2, 2.4); this.gore.pool(at, 2.6);
  }
  /** Who lies under three others, chest and hips both: nothing of him shows. */
  private bury() {
    const P = this.laid.map(o => { const a = this.bone(o, 'Chest', new Vector3()), b = this.bone(o, 'Hips', new Vector3()); return { o, a, b, still: o.lying > 4 && (o.wreck < 0 || this.wreck!.asleep(o.wreck)) }; }), over = (p: Vector3, q: Vector3) => q.y > p.y + 0.12 && Math.hypot(p.x - q.x, p.z - q.z) < 0.4;
    for (const p of P) { p.o.under = false; if (!p.still) continue; let a = 0, b = 0; for (const q of P) if (q !== p && q.still) { if (over(p.a, q.a) || over(p.a, q.b)) a++; if (over(p.b, q.a) || over(p.b, q.b)) b++; } p.o.under = a >= 3 && b >= 3; }
  }
  /** Where a bone of a fallen body is now. */
  private bone(o: One, name: string, out: Vector3) { const F = this.F, i = F.names.indexOf(name), at = (o.row * F.wide + i * 3) * 4, d = this.down, r = this.rest[i]!; return out.set(d[at]! * r.x + d[at + 1]! * r.y + d[at + 2]! * r.z + d[at + 3]!, d[at + 4]! * r.x + d[at + 5]! * r.y + d[at + 6]! * r.z + d[at + 7]!, d[at + 8]! * r.x + d[at + 9]! * r.y + d[at + 10]! * r.z + d[at + 11]!); }
  private at = new Vector3(); private hip = new Vector3();
  /** What a fallen body leaves behind it: what spurts from the stump, a smear where it slides, a pool where it stops. */
  private leak(o: One, dt: number) {
    if (o.bleed > 0) { o.bleed -= dt; const beat = Math.max(0, Math.sin(o.lying * 15 + o.seed * 6)), n = Math.round(beat * 9 * Math.min(1, dt * 60) * Math.min(1, o.bleed + 0.3)); if (n) for (const l of o.e.lost) { const [a, b] = STUMP[l]!; this.bone(o, a, this.at); this.bone(o, b, this.hip); const u = this.at.clone().sub(this.hip).normalize(); this.gore.gush(this.at, { x: u.x * 3.6, y: u.y * 3.6 + 0.8, z: u.z * 3.6 }, n, 0.7, 0.9); } }
    this.bone(o, 'Hips', this.hip); const x = this.hip.x - o.sx, z = this.hip.z - o.sz, far = Math.hypot(x, z), still = o.wreck < 0 || this.wreck!.asleep(o.wreck); if (o.lying > 0.15 && far > 0.55) { if (far < 1.4) { this.gore.smear(this.hip, x, z, far * 1.5); this.drags.push({ x: this.hip.x, y: this.hip.y, z: this.hip.z, dx: x, dz: z }); } o.sx = this.hip.x; o.sz = this.hip.z; }
    if (!o.pooled && (still || o.lying > 2.2)) { o.pooled = true; this.bone(o, 'Chest', this.at); this.gore.pool(this.at, o.e.lost.length ? 1.9 : 1.2); }
  }
  /** He burns where he lies, from the chest outward, and goes out by himself. */
  private burn(o: One, dt: number) { o.fire -= dt; o.tilt = Math.min(1, o.tilt + dt * 0.6); const k = Math.min(1, o.fire * 0.7); if (this.flames.length < 18) for (const b of ['Chest', 'Hips', 'Head']) if (b !== 'Head' || !o.e.lost.includes('head')) { const p = this.bone(o, b, this.at); this.flames.push({ x: p.x, y: p.y - 0.08, z: p.z, k: k * (b === 'Chest' ? 1 : 0.75) }); } }
  /** Down it goes: from here on it is a thing. */
  private drop(o: One) {
    const e = o.e; if (!this.free.length) { let k = this.laid.findIndex(l => l.wreck < 0 || this.wreck!.asleep(l.wreck)); if (k < 0) k = 0; this.lift(this.laid.splice(k, 1)[0]!); } o.row = this.free.pop()!; this.laid.push(o); const bones = this.stand(o);
    const hard = clamp((e.blow?.force ?? 1) / 4, 0.3, 1.6), torn = e.lost.length; if (!o.told) this.cut(o, torn ? 60 : 26, hard + (torn ? 0.6 : 0)); if (e.blow && !o.told) this.gore.wall({ x: o.root.position.x, y: o.root.position.y + 1.2, z: o.root.position.z }, e.blow.x, e.blow.z, torn ? 1.5 : 0.9); o.bleed = torn ? 1.7 : 0; o.fire = e.alight ? 3 + 2 * o.seed : 0; o.flash = 0; /* It is let die on the living only. */ o.pooled = false; o.sx = o.root.position.x; o.sz = o.root.position.z;
    const up = clamp(e.vy, -20, 20); if (this.wreck) { o.wreck = this.wreck.fall({ bones, vel: { x: e.push.x * 0.75 + o.vx * 0.3, y: up, z: e.push.z * 0.75 + o.vz * 0.3 }, /* One who keeps his limbs is thrown the harder: every blow must show. */ blow: o.told ? null : e.blow && { ...e.blow, force: torn ? clamp(2 + e.blow.force * 2, 3, 13) : clamp(4 + e.blow.force * 2.5, 6, 15) }, lost: e.lost, size: o.size, pin: e.spit === undefined || o.told ? null : this.scenery?.peg(e.spit, e.p) ?? null }); if (e.spit !== undefined) this.hung.push({ i: e.spit, wreck: o.wreck }); }
    if (torn > 3 && !o.told) this.splatter(o);
    const F = this.F, inv = new Matrix4(), b = new Matrix4(); if (o.wreck < 0) for (let i = 0; i < F.names.length; i++) { b.fromArray(bones, i * 16); inv.fromArray(F.inverses, i * 16); rows(b.multiply(inv), this.down, (o.row * F.wide + i * 3) * 4); }
  }
  private lift(o: One) { if (o.wreck >= 0) this.wreck?.drop(o.wreck); this.free.push(o.row); o.row = o.wreck = -1; if (this.all.get(o.e.id) === o) this.all.delete(o.e.id); }
  /** Made while the level loads, and hidden: one made when he first takes hold of somebody has its shaders built in the middle of the blow. */
  private spare() { const a = new Actor({ ...CAST.umbra(), skin: 'fiend' as BodyId, scale: 1 }, 0); this.actors.push(a); a.root.visible = false; a.root.traverse(q => q.layers.enable(BY_FIRE)); this.scene.add(a.root); return a; }
  /** A full figure for a body in his hands. */
  private figure(o: One) {
    if (!o.actor) { let a = this.actors.find(q => !q.root.visible); if (!a) { if (this.actors.length >= FIGURES) return; a = this.spare(); } o.actor = a; a.root.visible = true; }
    const a = o.actor; a.root.position.copy(o.root.position); a.root.rotation.y = o.root.rotation.y; a.enemy(o.e, o.dt);
  }
  private gone(o: One) { if (o.actor) { o.actor.root.visible = false; o.actor = null; } }

  /** Whoever was drawn whole in the last frame, where his feet are and how tall he stood: the living, and the dead who had not come down yet (tools/seen.mjs). */ readonly solid: (V3 & { h: number })[] = []; private live: [number, One][] = [];
  /** Once a frame, after the game has told each where it stands. */
  update(dt: number, eye: V3, hidden = false) {
    const s = this.sim, live = this.live; live.length = 0; this.box.visible = !hidden;
    for (const o of this.all.values()) {
      const e = o.e; if (o.row >= 0) continue; if (e.state === 'dormant' || !o.live && !o.shown) { o.seen = false; o.clip = ''; continue; }
      const held = e.state === 'held' && ready('fiend') || !!o.actor && e.state === 'dead' && (e.t < 0.3 && s.player.fin?.foe === e.id || SHOW.owns(s, e.id)); if (held && SHOW.owns(s, e.id)) o.told = true; if (held) { this.figure(o); if (o.actor) { o.read.read(e, o.dt, DUEL.bout); o.live = false; o.shown = true; continue; } }
      if (e.state === 'dead') { if (o.live || o.shown) { o.wet = 0.12 + 0.1 * o.seed; this.wound(o); this.drop(o); this.gone(o); } continue; } this.gone(o); if (o.live) this.act(o); o.shown = true; live.push([hdist(o.root.position, eye), o]); o.live = false;
    }
  }
  /** A man killed on his feet is for a second as good a wall as a living one, and in slow motion for many: whoever of the dead is still up and before the lens is not drawn, and in a long finisher not again until the next shot. */
  private barred(o: One, bars: ((p: V3) => boolean) | null, shot: number, eye: V3): boolean {
    if (SHOW.owns(this.sim, o.e.id)) return false; if (bars && o.out === shot) return true; const c = this.at, h = this.hip; this.bone(o, 'Chest', c); this.bone(o, 'Hips', h); const y = Math.min(c.y, h.y); if (Math.max(c.y, h.y) < o.e.p.y + 0.55) return false;
    if (bars ? bars(c) || bars(h) : this.through(c, eye) > 0.3 || c.distanceTo(eye as Vector3) < 2) { o.out = shot; return true; } this.solid.push({ x: (c.x + h.x) / 2, y: y - 0.8, z: (c.z + h.z) / 2, h: Math.abs(c.y - h.y) + 1.3 }); return false;
  }
  /** Once the lens has its place for this frame, and not before: who is drawn hangs on where it stands. */
  draw(dt: number, eye: V3, hidden = false) {
    const s = this.sim, H = this.hosts(), live = this.live; for (const h of H) h.begin(); for (const q of live) q[0] = hdist(q[1].root.position, eye);
    this.solid.length = this.drags.length = this.flames.length = 0; const shot = SHOW.shot, bars = hidden ? null : SHOW.crowd(s); live.sort((a, b) => a[0] - b[0]); live.forEach(([d, o], i) => { const L = this.look(o, shards(o.e.lost)[0]!), arm = this.armed(o, false), h = i < NEAR && d < NEAR_M + 4 ? this.near : this.far; if (this.unseen(o.root.position.x, o.root.position.z, eye) || bars?.(o.root.position)) return; const k = bars ? 0 : d < 1.6 ? 0.9 : this.through(o.root.position, eye); L.gone = -k; if (k > 0.3 && this.veil.n >= VEIL) return; if (k > 0.02 && this.veil.n < VEIL) { this.veil.put(L); this.shade.put(L); if (k < 0.3) arm?.put(L); return; } h.put(L); arm?.put(L); this.shade.put(L); this.solid.push({ ...xyz(o.root.position), h: 1.75 }); });
    if (this.wreck) { const P = s.player; this.wreck.hero(P.p, P.vel); this.thaw(); this.great(dt); this.wreck.update(dt); if (this.scenery) { const S = s.horde.smashed; for (; this.smashed < S.length; this.smashed++) { const b = S[this.smashed]!; this.scenery.smash(b.i, b.p, b.v); this.hung = this.hung.filter(h => { if (h.i !== b.i) return true; this.wreck!.unpin(h.wreck); return false; }); } this.scenery.lens.copy(eye as Vector3); this.scenery.update(dt); } }
    if ((this.settled -= dt) < 0) { this.settled = 0.5; this.bury(); }
    let moved = false; for (const o of this.laid) {
      if (o.wreck >= 0 && !(o.lying > 0.5 && this.wreck!.asleep(o.wreck))) { this.wreck!.pose(o.wreck, this.down, o.row * this.F.wide * 4); moved = true; } if (o.wreck < 0 && !o.lying) moved = true; o.lying += dt; if (o.fire > 0) this.burn(o, dt); o.run = SOAK[0] + (SOAK[1] - SOAK[0]) * (1 - Math.exp(-o.lying * 1.6)); if (dt > 0 && (o.bleed > 0 || !o.pooled || o.wreck >= 0 && !this.wreck!.asleep(o.wreck))) this.leak(o, dt); if (this.barred(o, bars, shot, eye)) continue;
      // At rest and behind the lens, or under three others, he is not drawn. Whoever fell a while ago lies too flat for his shadow to be missed, unless he is near.
      this.bone(o, 'Hips', this.hip); const d = hdist(this.hip, eye), fresh = o.lying < 4 || o.wreck >= 0 && !this.wreck!.asleep(o.wreck); if (!fresh && (o.under || this.unseen(this.hip.x, this.hip.z, eye))) continue; const close = d < 7.5 || hdist(this.hip, s.player.p) < 3.5;
      const L = this.look(o, shards(o.e.lost)[0]!); L.x = L.y = L.z = L.yaw = L.mix = 0; L.size = 1; L.a = L.b = o.row; L.gone = Math.min(1, o.lying);
      const near = (b: string) => this.bone(o, b, this.at).distanceTo(eye as Vector3) < 1.4; for (const q of shards(o.e.lost)) { if (q.piece >= 0 && near(LIMB[PARTS[q.piece]!])) continue; L.shard = q; (close && q.piece < 0 || d < 4 ? this.dead : this.litter).put(L); if (fresh || close) this.deadShade.put(L); } if (!o.e.lost.includes('armR') && !near('RightHand')) { L.shard = shards(o.e.lost)[0]!; this.armed(o, true)?.put(L); }
    }
    for (const k of this.knocks) if (k.on === 'water' && this.bloody) this.gore.crown(k, clamp(k.speed / 9, 0.25, 1.3) * (k.handle < 0 ? 0.4 : 1)); else if (k.on === 'world' && k.speed > 4) this.gore.gush({ x: k.x, y: k.y + 0.1, z: k.z }, { x: 0, y: 1.6, z: 0 }, Math.min(12, Math.round(k.speed)), 2); this.gore.update(dt);
    if (moved) this.bones.needsUpdate = true; for (const h of H) h.end();
  }
  private L: Look = { x: 0, y: 0, z: 0, size: 1, yaw: 0, a: 0, b: 0, mix: 0, shard: { mask: 0, piece: -1 }, wet: 0, seed: 0, flash: 0, char: 0, cool: 0, frost: 0, gone: 0, hx: 0, hy: 0, hz: 0, run: 0 };
  private look(o: One, shard: Shard): Look { const L = this.L, p = o.root.position, a = this.sim.arsenal.ails.get(o.e.id); L.x = p.x; L.y = p.y - o.dip; L.z = p.z; L.size = o.size; L.yaw = o.root.rotation.y; L.a = o.now; L.b = o.was; L.mix = o.over > 0 ? o.fade / o.over : 0; L.mix = L.mix * L.mix * (3 - 2 * L.mix); L.shard = shard; L.wet = o.wet; L.seed = o.seed; L.flash = o.flash; if (a?.has('burning')) o.tilt = Math.min(1, o.tilt + 0.02); L.char = o.tilt; L.cool = o.lying > 0 ? clamp((o.lying - (o.e.alight ? 2 : 0)) / 4, 0, 1) : 0; L.frost = a?.has('frozen') ? 1 : 0; L.gone = 0; L.hx = o.hx; L.hy = o.hy; L.hz = o.hz; L.run = o.run; return L; }
  /** When something great goes through them, the dead are thrown with the living. */
  private great(dt: number) {
    const W = this.wreck!; for (const m of this.sim.rites.dooms.meets.live) if (!m.over && m.kind === 'whirl') { const k = Math.min(1, dt * 5); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + m.t, c = Math.cos(a), s = Math.sin(a); W.shove({ x: m.p.x + c * 2, y: m.p.y + 0.6 + (i & 1) * 2.2, z: m.p.z + s * 2 }, 2.6, { x: (-s * 11 - c * 5) * k, y: 0, z: (c * 11 - s * 5) * k }, 9 * k); } }
    for (const d of this.sim.rites.dooms.live) { const x = -Math.sin(d.yaw), z = -Math.cos(d.yaw);
      if (d.kind === 'earth' || d.kind === 'ice') { const n = d.id * 8 + d.phase; if (d.phase > 0 && !this.pushed.has(n)) { this.pushed.add(n); W.shove(d.at, d.kind === 'earth' ? 8.5 : 5.5, { x: 0, y: 0, z: 0 }, d.kind === 'earth' ? 7 : 5); } continue; }
      if (d.over) continue; const v = d.kind === 'wind' ? 16 : d.kind === 'water' ? 11 : 6, k = Math.min(1, dt * 5); for (const side of d.kind === 'wind' ? [-0.6, 0, 0.6] : [-0.4, 0, 0.4]) W.shove({ x: d.from.x + (x + z * side) * d.r, y: d.from.y + 0.4, z: d.from.z + (z - x * side) * d.r }, 3.2, { x: x * v * k, y: 0, z: z * v * k }, (d.kind === 'wind' ? 6 : 3) * k); }
  }
  dispose() { this.over = true; this.gore.dispose(); this.scene.remove(this.box); for (const h of this.hosts()) h.dispose(); for (const a of this.actors) this.scene.remove(a.root); this.scenery?.dispose(); this.wreck?.dispose(); this.bones.dispose(); }
}
