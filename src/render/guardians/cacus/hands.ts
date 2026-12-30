import { type Mesh, Quaternion, Vector3 } from 'three/webgpu';
import { DEAF, type Cacus } from '../../../sim/guardians/cacus.ts';
import type { GuardianEvent } from '../../../sim/guardians/types.ts';
import type { Sim } from '../../../sim/sim.ts';
import type { V3 } from '../../../sim/types.ts';
import { SADDLE } from '../../body/ridecuts.ts';
import type { CacusBody } from './body.ts';
import { HOLE, OUT, RENT, TAKEN } from './body.ts';
import { MID, sm, V } from './bones.ts';
import { cacusCuts, HOME, TURN } from './cuts.ts';

const UP = V(0, 1, 0), cl = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x;
/** A place on his own sculpture, or on the dragon's, that goes with a bone. */
type Spot = [on: string, p: Vector3, beast?: true];
const S = (on: string, x: number, y: number, z: number, beast?: true): Spot => [on, V(x + (beast ? 0 : MID), y, z), beast];
const DOCK = { l: S('Tail0', 0.1, 4.12, -2.42), r: S('Tail0', -0.1, 3.72, -2.62) }, ROOTS = { l: S('Barrel', 0.24, 5.12, -1.6), r: S('Barrel', -0.24, 5.12, -1.62) }, MANE = { l: S('Barrel', 0.3, 5.16, -0.3), r: S('Barrel', -0.3, 5.16, -0.62) }, HORN = { l: S('Skull', 0.31, 1.62, 1.82, true), r: S('Skull', -0.37, 1.62, 1.82, true) };
/** Metres that he is drawn from the seat the rules give him: to his right, up, back. */
const OFF: Record<string, [number, number, number]> = { 'back-catch': [0, -1.75, 0.5], 'haul-caught': [0, -1.75, 0.5], 'haul-drags': [0, -1.75, 0.5], 'back-horns': [0, 1.2, 0], 'back-snakes': [0, 1.2, 0.05], 'back-ahead': [0, 1.2, 0.05], 'back-him': [0, 1.2, 0], 'end-reach': [0, 0.35, 0], 'end-sword': [0.1, 0.5, -0.05], 'end-drive': [0.05, 0.95, -0.35], 'end-falter': [0.1, 0.95, -0.3] };

/** What Dante's hands are on while Cacus has him, or he Cacus: tail, serpents, horns, his own sword in another's fist, and an old club. His body asks before it takes a pose, so that all this is said of this tick and not the last. */
export class Hands {
  private g: Cacus; private body: CacusBody; private mace: Mesh; private sim: Sim | null = null; private a = V(); private b = V(); private c = V(); private q = new Quaternion(); private at: V3 = { x: 0, y: 0, z: 0 }; private yaw = 0; private L = { at: V(), k: 0 }; private R = { at: V(), k: 0 }; private steel = { k: 0, at: V() }; private had = false; private fell: { p: Vector3; v: Vector3; q: Quaternion; w: number; done: boolean } | null = null; private held = false;
  constructor(g: Cacus, body: CacusBody, mace: Mesh) { this.g = g; this.body = body; this.mace = mace; cacusCuts(); SADDLE.before = this.before; }
  private before = (at: { x: number; y: number; z: number }, yaw: number, dt: number) => { this.at.x = at.x; this.at.y = at.y; this.at.z = at.z; this.yaw = yaw; if (this.sim) this.sit(this.sim, dt); };
  /** From his own frame, as he stands this tick, to the world; and moved as Dante is between two ticks. */
  private out(p: Vector3): Vector3 { const g = this.g, y = g.yaw + Math.PI, c = Math.cos(y), s = Math.sin(y), w = g.world({ x: g.p.x + p.x * c + p.z * s, y: g.p.y + p.y, z: g.p.z - p.x * s + p.z * c }), P = this.sim!.player.p; return p.set(w.x + this.at.x - P.x, w.y + this.at.y - P.y, w.z + this.at.z - P.z); }
  private spot([on, p, beast]: Spot, out: Vector3) { return (beast ? this.body.beast : this.body.F).on(on, p, out); }
  /** Kept in his own frame: a fist that changes hold crosses from one to the other, and does not lag behind a horse at a gallop. */
  private take(h: 'L' | 'R', to: Spot | Vector3 | null, k: number, dt: number) { const H = this[h], t = to ? to instanceof Vector3 ? to : this.spot(to, this.c) : null; if (t) { if (H.k < 0.02) H.at.copy(t); else H.at.lerp(t, 1 - Math.exp(-dt * (this.fast ? 110 : 24))); } const want = t ? k : 0; H.k += cl(want - H.k, -dt / 0.09, dt / 0.09); }
  private sit(sim: Sim, dt: number) {
    const g = this.g, R = g.ride, c = g.carry, Z = SADDLE, G = Z.grab, A = Z.aside, id = c?.id ?? '', go = !!c && !c.waits, t = go ? c!.t : 0, stuck = this.body.stuck, W = this.steel; Z.now = c; Z.step = R?.step ?? 0; Z.n = 0; TURN.n = id === 'end-blow' && go && c!.t >= 0.2 ? Math.max(0, g.count - 1) : g.count; Z.of = 1; Z.duck = id === 'back-duck' && go ? c!.t : -1; Z.slope = id.startsWith('tip-') ? -0.6 * g.tip : 0; Z.horn = !!g.club?.held; Z.free = false; Z.ground = null; Z.rim += ((R?.id === 'back' || R?.id === 'end' && R.step < 5 ? 0.38 : R?.id === 'theft' ? 0.32 : R || g.phase === 'sleep' || g.phase === 'won' ? 0 : g.phase === 'cave' ? 0.14 : 0.3) - Z.rim) * (1 - Math.exp(-Math.max(0, dt) * 5));
    /* It is out of his hands from the moment he lets go till he has it again, and from when it is in him. */ Z.bare = g.phase !== 'won' && (id === 'end-sword' ? t < HOME['end-sword'] : id === 'end-drive' ? t >= HOME['end-drive'] : id === 'theft-let' ? t > 0.1 : id === 'after-gone' ? t < TAKEN : R?.id === 'after' || g.bare || g.lodged); if (g.phase === 'won' || g.phase === 'sleep') Z.bare = false;
    if (dt <= 0) return; const e = 1 - Math.exp(-dt * (id === 'back-horns' ? 9 : 11)); if (!c) { A.x = A.z = 0; A.y = 0; this.L.k = this.R.k = W.k = G.l = G.r = Z.steel.k = 0; this.had = false; return; } if (!this.had) { this.had = true; }
    /* He goes where the hilt goes: thrown about at the end of it, and not beside it. */ const pinned = this.fast = id === 'end-drive' && t >= HOME['end-drive'] - 0.03 || id === 'end-falter'; this.ahead(dt); if (pinned) { const w = this.out(this.hole(0, this.a)), dx = w.x - this.at.x, dz = w.z - this.at.z, cs = Math.cos(this.yaw), sn = Math.sin(this.yaw), k = 1 - Math.exp(-dt * 90); A.x += (cl(dx * cs - dz * sn - 0.03, -1.2, 1.2) - A.x) * k; A.y = (A.y ?? 0) + (cl(w.y - this.at.y - 1.14, 0, 1.5) - (A.y ?? 0)) * k; A.z += (cl(dx * sn + dz * cs + 0.58, -1.5, 1.5) - A.z) * k; }
    else { const o = OFF[id], u = id === 'back-catch' || id === 'haul-caught' ? sm((t - 0.1) / 0.3) : id === 'back-horns' ? go ? sm((t - 0.1) / 0.35) : 0 : id === 'end-drive' ? 1 : 1, x = o ? o[0] * u : 0, y = o ? o[1] * u : 0, z = o ? o[2] * u : 0; let k = e; if (id === 'back-haul') k = go ? 1 - Math.exp(-dt * 6) : 0; const tx = id === 'back-haul' && !go ? A.x : x, ty = id === 'back-haul' && !go ? A.y ?? 0 : y, tz = id === 'back-haul' && !go ? A.z : z; A.x += (tx - A.x) * k; A.y = (A.y ?? 0) + (ty - (A.y ?? 0)) * k; A.z += (tz - A.z) * k; }
    let l: Spot | Vector3 | null = null, r: Spot | Vector3 | null = null, kl = 1, kr = 1, reach = 0.35, tip: Vector3 | null = null;
    // --- the sword in his flank, and Dante on the end of it ---
    if (id === 'coil' || R?.id === 'theft' && (R.step < 3 || id === 'theft-let' && (!go || t < 0.1))) {
      const s = R ? R.side : g.act!.side, B = this.body.F.bone('Barrel'), pull = go && (id === 'theft-pull' || id === 'theft-drag') ? Math.sin(Math.min(1, t / 0.5) * Math.PI) : 0, z = R ? -0.97 : cl(this.mineZ(sim), -1.7, 0.3), hang = R ? 2.28 : 2.12, x = R ? 1.34 : 1.42; const fist = this.a.set(-s * (x + 0.22 * pull) + MID, hang - 0.05 * pull, z); tip = this.b.set(-s * (0.66 + 0.14 * pull) + MID, 2.96, z + 0.02);
      stuck.on = true; { const d = V().copy(tip).sub(fist).normalize(); stuck.way.copy(d); stuck.p.copy(fist).sub(this.body.F.rest[this.body.F.at('Barrel')]); } void B; r = V(); this.body.F.on('Barrel', fist, r); tip = this.body.F.on('Barrel', tip, V()); reach = 0.5; if (id === 'theft-pull' || id === 'theft-drag') { l = V().copy(r).addScaledVector(V(-s * 0.5, -0.8, 0).normalize(), 0.13); }
    } else if (!R || R.id !== 'theft') stuck.on = false;
    switch (id) {
      case 'haul-drags': l = DOCK.l; r = DOCK.r; reach = 0.6; break; case 'haul-thrown': if (t < 0.12) { l = DOCK.l; r = DOCK.r; reach = 0.6; } break;
      case 'haul-caught': case 'back-catch': if (t > 0.28) { l = DOCK.l; r = DOCK.r; reach = 0.5; } break;
      case 'back-haul': if (!go || t < 0.3) { l = DOCK.l; r = DOCK.r; reach = 0.6; } else { l = ROOTS.l; r = ROOTS.r; reach = 0.4; } break;
      case 'back-tear': if (!go || t < 0.16) { l = ROOTS.l; r = ROOTS.r; reach = 0.2; } break;
      case 'back-climb': l = !go || t > 0.45 ? MANE.l : ROOTS.l; r = !go || t < 0.2 ? ROOTS.r : MANE.r; reach = 0.2; break; case 'back-duck': l = MANE.l; r = go ? MANE.r : null; reach = 0.15; break;
      case 'back-horns': if (go && t > 0.24) { l = HORN.l; r = HORN.r; reach = 0.9; } break; case 'back-snakes': case 'back-ahead': case 'back-him': l = HORN.l; r = HORN.r; reach = 0.9; break;
      case 'end-reach': if (t > 0.34) { r = this.wrist(0.0, this.a); l = this.wrist(-0.26, this.b); reach = 0.6; } break;
      case 'end-sword': if (t < HOME['end-sword']) { r = this.wrist(0, this.a); l = this.wrist(-0.16, this.b); reach = 0.6; } break;
      case 'end-drive': { const h = HOME['end-drive']; if (go && t > h - 0.09) { tip = V(); this.hole(0.95, tip); if (t >= h) { r = V(); this.hole(0, r); l = V(); this.hole(-0.13, l); reach = 0.7; } } break; }
      case 'end-falter': r = V(); this.hole(0, r); l = V(); this.hole(-0.13, l); reach = 0.7; break;
      case 'after-gone': if (t > 3.75 && t < TAKEN + 0.05) { r = this.inward(this.a.copy(this.body.marks.grip)); reach = 0.7; } break;
      case 'end-fall': if (t < 0.4) { r = V(); this.hole(0, r); l = r; reach = 0.8; } break;
      case 'end-club': if (!g.club?.held && g.club) { const p = this.mace, w = this.a.set(0, 0.42, 0).applyQuaternion(p.quaternion).add(p.position), y = this.inward(w); r = y; l = this.inward(this.b.set(0, 0.2, 0).applyQuaternion(p.quaternion).add(p.position)).clone(); reach = 0.35; } break;
    }
    this.take('L', l, kl, dt); this.take('R', r, kr, dt); G.reach = reach; { const w = this.out(this.a.copy(this.L.at)); G.lx = w.x; G.ly = w.y; G.lz = w.z; G.l = sm(this.L.k); } { const w = this.out(this.a.copy(this.R.at)); G.rx = w.x; G.ry = w.y; G.rz = w.z; G.r = sm(this.R.k); }
    if (tip) { if (W.k < 0.02) W.at.copy(tip); else W.at.lerp(tip, 1 - Math.exp(-dt * 30)); } const bare = id === 'end-drive' && t >= HOME['end-drive']; W.k += cl((tip ? 1 : 0) - W.k, -dt / 0.08, dt / 0.07); if (bare) W.k = 0; { const w = this.out(this.a.copy(W.at)); Z.steel.x = w.x; Z.steel.y = w.y; Z.steel.z = w.z; Z.steel.k = W.k; }
  }
  /** How far forward on the horse he stands. */ private mineZ(sim: Sim) { const g = this.g, m = g.mine(sim.player.p), y = g.yaw + Math.PI, dx = m.x - g.p.x, dz = m.z - g.p.z; return dx * Math.sin(y) + dz * Math.cos(y); }
  /** From the fight's frame to his own. */ private inward(w: Vector3) { const g = this.g, y = g.yaw + Math.PI, c = Math.cos(y), s = Math.sin(y), dx = w.x - g.p.x, dz = w.z - g.p.z; return w.set(dx * c - dz * s, w.y - g.p.y, dx * s + dz * c); }
  /** On the hilt where he holds it, or on the wrist behind it. */ private wrist(along: number, out: Vector3) { const m = this.body.marks; return this.inward(out.copy(m.grip).addScaledVector(m.way, along)); }
  /** On his own sword where it will stand in the neck, so far along it. */ private hole(along: number, out: Vector3) { return this.body.F.on('Yoke', this.c.copy(HOLE.hilt).addScaledVector(RENT, this.g.tore).addScaledVector(this.b.copy(HOLE.way).normalize(), along - OUT(this.g)), out).add(this.lead); }
  /** Dante is posed before the beast is, in every frame: so that the hilt is in his hands and not where it was, he reaches for where it will be. */ private fast = false; private lead = V(); private lastHole = V();
  private ahead(dt: number) { const n = this.lead.set(0, 0, 0) && this.hole(0, V()), v = n.clone().sub(this.lastHole); this.lastHole.copy(n); if (dt > 0 && v.length() < 0.6) this.lead.copy(v).clampLength(0, 0.28); }

  event(e: GuardianEvent) { if (e.what === 'dropped') this.drops(); }
  private drops() { const m = this.mace; this.fell = { p: m.position.clone(), v: V(0, -0.4, 0), q: m.quaternion.clone(), w: 1.5, done: false }; }
  /** After his body has been posed: the club goes where his fists are, and the serpents know where to hold him. */
  update(sim: Sim, dt: number) {
    this.sim = sim; const g = this.g, o = SADDLE.fist, m = this.mace, c = g.club, P = this.at, s = Math.sin(this.yaw), k = Math.cos(this.yaw); if (g.ride || g.act?.kind === 'coil') { const w = g.mine({ x: P.x + o.x * k + o.z * s, y: P.y + o.y, z: P.z - o.x * s + o.z * k }); this.body.reach.set(w.x, w.y, w.z); this.dir(this.body.reachWay); }
    if (!c) { this.fell = null; this.held = false; return; }
    if (c.held) {
      this.fell = null; m.visible = true; const f = this.a.copy(this.body.reach), d = this.dir(this.b), id = g.carry?.id, t = g.carry && !g.carry.waits ? g.carry.t : 0; // It is wood from end to end, and it is the end of it that meets his head.
      /* It comes down on him, stays there as long as a heavy thing does, and is taken back. */ const on = (h: number) => t < h ? Math.exp(-(((t - h) / 0.07) ** 2)) : Math.exp(-((Math.max(0, t - h - 0.15) / 0.09) ** 2)), near = t <= 0 ? 0 : id === 'end-blow' ? on(HOME['end-blow']) : id === 'end-on' ? Math.max(...DEAF.map(on)) : 0; if (near > 0.05) { this.c.copy(this.body.marks.head).sub(f).normalize(); d.lerp(this.c, near * 0.85).normalize(); } m.quaternion.setFromUnitVectors(UP, d); m.position.copy(f).addScaledVector(d, -0.3); if (!this.held) { this.held = true; }
    } else if (this.fell) {
      const F = this.fell, y = g.floor(F.p.z) + 0.12; m.visible = true; if (!F.done && dt > 0) { F.v.y -= 9.8 * dt; F.p.addScaledVector(F.v, dt); const tilt = this.q.setFromUnitVectors(this.b.copy(UP).applyQuaternion(F.q), this.c.copy(UP).applyQuaternion(F.q).setY(0).normalize()); const flat = F.p.y < y + 1.2 ? 1 - Math.exp(-dt * 9) : 0; F.q.premultiply(new Quaternion().slerp(tilt, flat)); if (F.p.y < y) { F.p.y = y; F.v.y *= -0.25; if (Math.abs(F.v.y) < 0.4) { F.v.y = 0; F.w -= dt; if (F.w < 0) F.done = true; } } } m.position.copy(F.p); m.quaternion.copy(F.q);
    } else this.held = false;
  }
  /** Which way what he holds points, in the fight's frame. */
  private dir(out: Vector3) { const o = SADDLE.fist, s = Math.sin(this.yaw), k = Math.cos(this.yaw), x = o.bx * k + o.bz * s, z = -o.bx * s + o.bz * k, y = this.g.spec.yaw, c = Math.cos(y), n = Math.sin(y); return out.set(x * c - z * n, o.by, x * n + z * c).normalize(); }
  dispose() { const Z = SADDLE; if (Z.before === this.before) Z.before = null; Z.now = null; Z.bare = Z.horn = Z.free = false; Z.rim = 0; Z.steel.k = Z.grab.l = Z.grab.r = 0; Z.aside.x = Z.aside.z = 0; Z.aside.y = 0; Z.slope = 0; Z.duck = -1; Z.ground = null; }
}
