/** Where Dante truly is on Lucifer, tick by tick. The rules give him a seat; the picture has teeth that come together, a finger that closes and hair that hangs a yard off, and he stands on those and holds them. Writes SADDLE for his body to read (`render/body/emperorcuts.ts`). */
import { Quaternion, Vector3, type BufferAttribute, type Mesh, type Object3D } from 'three/webgpu';
import { K, RIDES, type Emperor } from '../../../sim/guardians/emperor.ts';
import { E } from '../../../sim/guardians/emperor/plan.ts';
import { turned } from '../../../sim/guardians/emperor/lens.ts';
import type { Carry } from '../../../sim/guardians/types.ts';
import type { Sim } from '../../../sim/sim.ts';
import { RIDE_CUTS, SADDLE } from '../../body/ridecuts.ts';
import { FACES } from '../../props/dis/carved.ts';
import { HINGE, inn, out } from './body-face.ts';
import { GASH } from './body-gash.ts';
import { backOf } from './body-hand.ts';

const sm = (u: number) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Seconds into the beat; where his feet are in the measures of a face (x across it, y up, z out of it), how much of the lower jaw's turn they take, and how much he belongs there and not to his seat. */
type Key = [t: number, x: number, y: number, z: number, jaw: number, k: number];
const o0 = (c: Carry) => c.id === 'brow-peace' ? c.t : 0;
const LEAST = K.brow.least, PALE = 1, BLACK = 2, RED = 0;
/** Under a tooth of the lower row, and up on one of the upper. The rows: 13 is the lower lip, -10.6 its points, -7.1 the points of the upper row, -4.75 their roots. */
const LOW = -10.5, UP = -8.2, /** At the tooth he has chosen to work at. */ MINE = 99;
const AT: Record<string, { i: number; keys: Key[] }> = {
  'jaws-mount': { i: PALE, keys: [[0, MINE, LOW, 11.2, 1, 0], [0.45, MINE, LOW, 11.2, 1, 0.1], [0.92, MINE, LOW, 11.2, 1, 1]] },
  'jaws-cassius-snap': { i: PALE, keys: [[0, MINE, LOW, 11.2, 1, 1], [0.03, MINE, LOW, 11.3, 1, 1], [0.13, MINE, UP, 12.5, 0, 1]] },
  'jaws-cassius-wedge': { i: PALE, keys: [[0, MINE, -10.95, 10.0, 1, 1]] },
  'jaws-cassius-free': { i: PALE, keys: [[0, MINE, -10.95, 10.0, 1, 1], [0.3, MINE, -10.95, 9.4, 1, 1], [1.1, MINE, LOW, 11.3, 1, 1]] },
  'jaws-wing': { i: PALE, keys: [[0, MINE, LOW, 11.3, 1, 1], [0.1, MINE, LOW, 11.5, 1, 1], [0.7, MINE, LOW, 11.3, 1, 0]] },
  'jaws-wing-leap': { i: BLACK, keys: [[0, MINE, LOW, 11.2, 1, 0], [0.4, MINE, LOW, 11.2, 1, 0], [1.0, MINE, LOW, 11.2, 1, 1]] },
  'jaws-brutus-snap': { i: BLACK, keys: [[0, MINE, LOW, 11.2, 1, 1], [0.03, MINE, LOW, 11.3, 1, 1], [0.13, MINE, UP, 12.5, 0, 1]] },
  'jaws-brutus-again': { i: BLACK, keys: [[0, MINE, UP, 12.5, 0, 1]] },
  'jaws-brutus-tongue': { i: BLACK, keys: [[0, 0.4, -11.0, 8.8, 1, 1], [0.24, 0.4, -11.0, 8.8, 1, 1], [0.6, 0.9, LOW, 11.0, 1, 1], [1.1, 0.9, LOW, 13, 1, 0]] },
  'jaws-judas-claw': { i: RED, keys: [[0, 5.4, -8.6, 0.55, 2, 1], [0.06, 5.4, -8.6, 0.6, 2, 1], [0.34, 3.4, -7.6, 14.5, 0, 1], [0.56, MINE, LOW, 11.2, 1, 1]] },
  'jaws-judas-climb': { i: RED, keys: [[0, MINE, -5.9, 12.35, 0, 1], [0.34, 2.0, -5.0, 2.6, 2, 1], [0.72, 2.6, -3.2, 2.2, 2, 1], [1.05, 2.6, -2.3, 0.6, 2, 1]] },
  'jaws-judas-again': { i: RED, keys: [[0, 2.6, -2.4, 0.6, 2, 1]] },
  'jaws-eye': { i: RED, keys: [[0, 2.6, -2.3, 0.6, 2, 1], [0.35, 2.7, -0.4, 1.7, 2, 1], [0.72, 3.0, 2.0, 4.4, 2, 1], [1.05, 3.4, 4.0, 4.8, 2, 1], [1.4, 3.5, 4.75, 0.6, 2, 1], [2, 3.5, 4.75, 0.6, 2, 1]] },
  'jaws-crest': { i: RED, keys: [[0, 3.5, 4.75, 0.6, 2, 1], [0.1, 3.5, 4.9, 0.7, 2, 1], [0.6, 3, 6.6, 1, 2, 0]] },
};
/** Holds on the ladder of teeth, by how many times he has pulled. */
const RUNGS: Key[] = [[0, MINE, LOW, 11.6, 1, 1], [0, MINE, -9.2, 12.0, 1, 1], [0, MINE, -8.0, 12.3, 0.4, 1], [0, MINE, -6.9, 12.35, 0, 1]];

export class Seat {
  /** Which press this is, and how long ago. */ private n = 0; private since = 9; private step = ''; private roll = 0; private head: Object3D | null = null; private hand: Object3D | null = null; private free: Object3D | null = null; private p = new Vector3(); private a = new Vector3(); private x = new Vector3(); private c = new Vector3(); private f = new Vector3(); private q = new Quaternion(); private carry: Carry = { id: '', t: 0, dur: 1, waits: false };
  /** Height of the finger he holds up, over his feet. */ private finger = 2;
  private g: Emperor; private root: Object3D;
  constructor(g: Emperor, root: Object3D) { this.g = g; this.root = root; SADDLE.before = this.before; }
  /** Per face, for the lower and the upper row: the points of the teeth, by three to the metre across it; and the one in each mouth where there is a whole tooth over a whole tooth. */
  private rows: { x: number; y: number; z: number }[][][] | null = null; private mine = [1.3, -1.3, 1.3];
  private teeth() {
    let o = this.root; while (o.parent) o = o.parent; const m = o.getObjectByName('emperor-mouths') as Mesh | undefined; if (!m) return; const p = m.geometry.getAttribute('position') as BufferAttribute, K = m.geometry.getAttribute('aKind'), J = m.geometry.getAttribute('aJaw'); const T = [0, 1, 2].map(() => [0, 1].map(() => Array.from({ length: 22 }, () => ({ x: 0, y: 0, z: 0 }))));
    for (let n = 0; n < p.count; n++) { if (K.getX(n) > 0.1) continue; const i = Math.round(J.getX(n)), w = J.getY(n) > 0.5 ? 0 : 1, v = inn(i, this.p.fromBufferAttribute(p, n)), b = Math.floor((v.x + 3.66) * 3); if (b < 0 || b > 21) continue; const q = T[i][w][b], d = w ? -1 : 1; if (!q.y || v.y * d > q.y * d) { q.x = v.x; q.y = v.y; q.z = v.z; } }
    this.rows = T; for (let i = 0; i < 3; i++) { let best = -99; for (let b = 5; b < 17; b++) { const u = T[i][1][b], l = T[i][0][b]; if (!u.y || !l.y) continue; const side = i === PALE ? -1 : 1, v = -u.y * 1.2 + Math.min(l.y, -10.2) - Math.abs(u.x - side * 1.3) * 0.5; if (v > best) { best = v; this.mine[i] = u.x; } } }
  }
  private point(i: number, low: boolean, x: number) { const T = this.rows![i][low ? 0 : 1], b = Math.max(0, Math.min(21, Math.floor((x + 3.66) * 3))); return T[b].y ? T[b] : T[Math.max(0, b - 1)].y ? T[Math.max(0, b - 1)] : T[Math.min(21, b + 1)]; }
  private find() { let o = this.root; while (o.parent) o = o.parent; this.head = o.getObjectByName('emperor-head-root') ?? null; this.hand = o.getObjectByName('emperor-laid-hand') ?? null; this.free = o.getObjectByName('emperor-hand') ?? null; }
  /** A place on a face, where it is now, in the fight's own measures. `jaw` 2: `z` is how far off the skin. */
  private on(i: number, x: number, y: number, z: number, jaw: number) {
    if (x === MINE) { x = this.mine[i]; if (jaw === 1 && y === LOW && this.rows) { const q = this.point(i, true, x); if (q.y) { y = q.y - 0.05; if (z > 9.5) z += q.z - 11.2; } } }
    const h = this.head!, D = h.userData as { jaws?: { x: number }[]; front?: (x: number, y: number) => number }; if (jaw > 1) { z += D.front ? D.front(x, y) : 11; jaw = 0; }
    const p = out(i, this.p.set(x, y, z)); this.rest.copy(p); if (jaw && D.jaws) { const c = out(i, this.c.copy(HINGE)), ax = out(i, this.x.set(1, 0, 0), true); p.sub(c).applyQuaternion(this.q.setFromAxisAngle(ax, D.jaws[i].x * jaw)).add(c); }
    return p.applyQuaternion(h.quaternion).add(h.position);
  }
  private feet(i: number, K: Key[], t: number) { let n = 0; while (n < K.length - 2 && t > K[n + 1][0]) n++; const a = K[n], b = K[Math.min(n + 1, K.length - 1)], u = b === a ? 0 : sm((t - a[0]) / (b[0] - a[0])); const A = this.a.copy(this.on(i, a[1], a[2], a[3], a[4])); this.f.copy(A).lerp(this.on(i, b[1], b[2], b[3], b[4]), u); return mix(a[5], b[5], u); }
  private grab(h: 'l' | 'r', p: Vector3, k: number, reach: number) { const G = SADDLE.grab, w = this.g.world(this.d.copy(p).add(this.drift)); if (h === 'l') { G.lx = w.x; G.ly = w.y; G.lz = w.z; G.l = k; } else { G.rx = w.x; G.ry = w.y; G.rz = w.z; G.r = k; } G.reach = reach; }
  /** He is posed before the giant is, so his body asks for this itself; and where nobody asks, it is done here. */
  update(sim: Sim, dt: number) { this.sim = sim; /* What he rides moves a metre in a tick, and is moved after him: he is put where it will be. */ const R = this.g.ride?.id, h = this.root && (R === 'lift' ? this.hand?.userData.now?.[1]?.p : R === 'bone' ? this.free?.userData.now?.[1]?.p : R === 'jaws' ? this.head?.position : null) as Vector3 | null | undefined; if (dt > 0) { if (h && this.rode === R) this.drift.copy(h).sub(this.wasAt); else this.drift.set(0, 0, 0); if (this.drift.lengthSq() > 9) this.drift.set(0, 0, 0); if (h) this.wasAt.copy(h); this.rode = h ? R! : ''; }
    if (this.asked) this.asked = false; else this.sit(sim, dt, sim.player.p, sim.player.yaw); }
  private drift = new Vector3(); private wasAt = new Vector3(); private rode = '';
  private sim: Sim | null = null; private asked = false; private before = (at: { x: number; y: number; z: number }, yaw: number, dt: number) => { if (this.sim) { this.asked = true; this.sit(this.sim, dt, at, yaw); } };
  /** Hands do not come to a hold, or leave it, in no time; and one that is to have another hold lets go of the first. */
  private sit(sim: Sim, dt: number, at: { x: number; y: number; z: number }, face: number) {
    const Z = SADDLE.steel, G = SADDLE.grab, H = this.had; H[0].set(Z.x, Z.y, Z.z); H[1].set(G.lx, G.ly, G.lz); H[2].set(G.rx, G.ry, G.rz); const k0 = Z.k, k1 = G.l, k2 = G.r; this.settle(sim, dt, at, face); if (dt <= 0) { Z.k = k0; G.l = k1; G.r = k2; Z.x = H[0].x; Z.y = H[0].y; Z.z = H[0].z; G.lx = H[1].x; G.ly = H[1].y; G.lz = H[1].z; G.rx = H[2].x; G.ry = H[2].y; G.rz = H[2].z; return; }
    const D = this.g.world(this.d.copy(this.drift)), O = this.g.world(this.d.set(0, 0, 0)); if (this.rode) for (const h of H) { h.x += D.x - O.x; h.y += D.y - O.y; h.z += D.z - O.z; }
    const ease = (had: Vector3, was: number, now: number, x: number, y: number, z: number, up: number, down: number) => { const far = Math.hypot(x - had.x, y - had.y, z - had.z) > 0.55; this.kept = was > 0.05 && (now <= 0 || far); if (this.kept) now = 0; return was + Math.max(-dt / down, Math.min(dt / up, now - was)); };
    Z.k = ease(H[0], k0, Z.k, Z.x, Z.y, Z.z, 0.09, 0.1); if (this.kept) { Z.x = H[0].x; Z.y = H[0].y; Z.z = H[0].z; }
    G.l = ease(H[1], k1, G.l, G.lx, G.ly, G.lz, 0.1, 0.1); if (this.kept) { G.lx = H[1].x; G.ly = H[1].y; G.lz = H[1].z; }
    G.r = ease(H[2], k2, G.r, G.rx, G.ry, G.rz, 0.1, 0.1); if (this.kept) { G.rx = H[2].x; G.ry = H[2].y; G.rz = H[2].z; }
  }
  private had = [new Vector3(), new Vector3(), new Vector3()]; private kept = false;
  private settle(sim: Sim, dt: number, at: { x: number; y: number; z: number }, face: number) {
    const g = this.g, R = g.ride, c = g.carry ?? this.bound(sim, dt), S = SADDLE, A = S.aside, G = S.grab, P = sim.player; if (!this.head) this.find(); if (!this.rows) this.teeth(); S.step = R?.step ?? 0; S.n = 0; S.of = 1; S.duck = -1; S.slope = 0; G.l = G.r = 0; A.x = A.z = A.y = 0; S.now = c; S.ground = null; S.steel.k = 0; S.free = c === this.own && this.own.id.startsWith('brow'); S.let = this.gave && g.phase === 'wound'; S.bare = g.phase === 'descent' || g.phase === 'won' || R?.id === 'turn'; S.rim += ((R?.id === 'jaws' && R.step > 8 && R.step < 14 ? 1 : R?.id === 'jaws' ? 0.35 : g.phase === 'sphere' || g.phase === 'rise' ? 1.5 : 0.3) - S.rim) * (1 - Math.exp(-dt * 4)); if (!c) { this.step = ''; return; }
    if (c === this.own) { if (this.own.id.startsWith('brow-strike')) this.strike(sim); else if (this.pinned) { const Z = this.pinned; Z.k = o0(c) < 1.72 ? 1 : 0; Z.x = this.spot.x; Z.y = P.p.y - 0.12; Z.z = this.spot.z; } this.step = ''; return; }
    // Every press is a clip of its own, played from the moment of it.
    /* In the tick that a beat begins its clock may still be the last one's. */ const id = c.id, late = id !== this.step && c.t > 0.1, n = R && !R.go ? R.n : 0; if (id !== this.step) { this.step = id; this.n = 0; this.since = 9; } if (n !== this.n) { this.since = n > this.n ? 0 : 9; this.n = n; } else this.since += dt; const o = this.carry; o.id = id; o.t = late ? 0 : c.t; o.dur = c.dur; o.waits = c.waits;
    if (c.waits && RIDE_CUTS[`${id}@${n}`]) { const m = RIDE_CUTS[o.id = `${id}@${n}`].m; o.waits = false; o.dur = m.dur; o.t = n ? this.since : late ? 0 : c.t; } S.now = o; const B = R ? RIDES[R.id][R.step] : null, u = R?.go && !late ? R.t : 0;
    // The turn follows his strength and not the clock: each heave carries him on, and he sinks back a little from it.
    if (id === 'turn-roll') { this.roll += (turned(g) - this.roll) * (1 - Math.exp(-dt * 9)); o.dur = 1; o.waits = false; o.t = Math.min(1, this.roll + (c.waits ? 0.035 * Math.exp(-this.since * 2.4) + 0.007 * Math.sin(this.since * 6) : 0)); } else if (id !== 'turn-silence') this.roll = 0;
    const me = g.mine(at), aim = this.f; let k = 0; this.yaw = face - g.spec.yaw; this.dt = dt; if (R?.id === 'bone' ? R.step === 0 : g.hand.bare < 0.01 && R?.id !== 'jaws') GASH.hand.clear(); if (R?.id === 'jaws' && R.step === 0) GASH.face.clear();
    if (R?.id === 'jaws' && this.head) {
      const T = AT[id]; if (T) { let K = T.keys, t = u; if (id === 'jaws-judas-climb' && !R.go) { K = this.rungs; const from = RUNGS[Math.max(0, Math.min(3, n - 1))], to = RUNGS[Math.min(3, n)]; for (let i = 0; i < 6; i++) { K[0][i] = from[i]; K[1][i] = to[i]; } K[1][0] = 0.46; t = Math.max(0, this.since - 0.12); } else if (id === 'jaws-judas-climb') { K[0][2] = -6.9; } k = this.feet(T.i, K, t); this.nailed(id, u, R.go, n); this.hold(id, T.i, u, c, n); }
    } else if (R?.id === 'lift') { k = this.lift(id, me, u, c, n, dt); }
    else if (R?.id === 'bone' && this.free) { const F = (this.free.userData.now as { p: Vector3; q: Quaternion }[])[1], open = g.hand.bare; this.palm.p.copy(F.p); this.palm.q.copy(F.q); this.palm.bare += (open - this.palm.bare) * (1 - Math.exp(-dt * 9)); aim.set(0, 2, 0).applyQuaternion(F.q).add(F.p); aim.x = mix(aim.x, me.x, 0.5); aim.z = mix(aim.z, me.z, 0.5); aim.y = this.back(aim.x, aim.z, aim.y); k = R.step === 0 ? sm((u - 0.3) / 0.25) : R.step === 7 ? 1 - sm(u / 0.25) : 1; if (k > 0.98) S.ground = this.ground; this.steel(R.step, R.go, n, u); /* The last sheet he has by its edge, and goes back with it. */ if (R.step === 2 && R.go && u > 0.02 && u < 0.5) { const q = this.palm, h = 0.87 * (0.34 * sm((u - 0.06) / 0.1) + 0.3 * sm((u - 0.18) / 0.1) + 0.36 * sm((u - 0.3) / 0.12)), p = this.p.set(0.36, 1.86 + h, 0.42).applyQuaternion(q.q).add(q.p); this.grab('l', p, sm(u / 0.06) * (1 - sm((u - 0.42) / 0.08)), 0.35); } }
    else if (g.phase === 'descent' || R?.id === 'turn') { aim.set(me.x - (R ? 1.5 : 0.5), me.y, me.z); k = 1; }
    // Hung from his own sword on a wing that beats.
    if (id === 'jaws-wing-hold') { const p = this.a.set(me.x, me.y + 2.0, me.z), y = face - g.spec.yaw; p.x -= Math.sin(y) * 0.66; p.z -= Math.cos(y) * 0.66; this.nail(p, R!.go ? 1 - sm((u - 1.05) / 0.12) : sm(c.t / 0.1)); }
    // The wing's bone is thicker than his seat on it.
    const over = R?.id !== 'jaws' ? 0 : R.step === 4 ? sm((u - 0.7) / 0.6) : R.step === 5 ? 1 : R.step === 6 ? 1 - sm(u / 0.5) : 0;
    if (k > 0) { const D = this.drift, dx = (aim.x + D.x - me.x) * k, dy = (aim.y + D.y - me.y) * k, dz = (aim.z + D.z - me.z) * k, y = face - g.spec.yaw, s = Math.sin(y), q = Math.cos(y); A.x = dx * q - dz * s; A.y = dy; A.z = dx * s + dz * q; } /* From the lip to the wing he goes round the hair and not through it. */ if (id === 'jaws-wing' && !c.waits) { const o = -13 * Math.sin(Math.PI * Math.min(1, u / 1.35)), y = face - g.spec.yaw; A.x += o * Math.cos(y); A.z += o * Math.sin(y); } A.y = (A.y ?? 0) + 1.85 * over; if (R?.id === 'lift' && R.step > 1) S.bare = true; void B;
  }
  /** What has hold of him where the rules carry him nowhere: the fallen one, and on the brow his own sword. */
  private own: Carry = { id: '', t: 0, dur: 1, waits: false }; private heaves = 0; private idle = 0;
  private bound(sim: Sim, dt: number): Carry | null {
    const g = this.g, P = sim.player, o = this.own, C = g.clasp;
    if (C) { if (o.id.startsWith('clasp') && C.n === this.heaves) o.t += dt; else { o.t = 0; this.heaves = C.n; } o.id = `clasp@${Math.min(3, C.n)}`; o.dur = RIDE_CUTS[o.id]?.m.dur ?? 1; return o; }
    // Every blow at the scar goes down into it, both hands on the hilt. The rules land it at a moment of their own, and his arms are brought there by then.
    if (g.phase === 'wound' && P.state === 'attack') { const q = g.mine(P.p); if (Math.hypot(q.x - E.brow.c.x, q.z - E.brow.c.z) < 3.4) { /* his arms are heavy, and three ticks behind what is asked of them */ const hit = P.combo === 2 ? 0.265 : 0.11; if (P.t < this.struck || !o.id.startsWith('brow-strike')) { this.thrust = (this.thrust + 1) % 2; this.home = false; } this.struck = P.t; this.pinned = null; this.idle = 0; this.set = false; o.id = `brow-strike@${this.thrust}`; o.dur = RIDE_CUTS[o.id].m.dur; o.waits = false; o.t = P.t < hit ? P.t / hit * 0.12 : 0.12 + P.t - hit; return o; } }
    // The last blow has gone in to the hilt and will not come out. Wings or no wings he holds on to it; and then he does not.
    if (g.phase !== 'wound' || g.peace < 0.05) this.gave = false; const still = P.state === 'guard' || P.state === 'parry' || P.state === 'ground' && Math.hypot(P.vel.x, P.vel.z) < 0.6;
    if (g.phase === 'wound' && g.blows >= LEAST && still && (!this.gave || o.id === 'brow-peace')) {
      this.idle += dt; if (this.idle > 0.1) { const b = o.id === 'brow-peace' || g.peace > 2.6 ? 'brow-peace' : 'brow-hold'; if (o.id !== b) { o.t = b === 'brow-peace' ? Math.max(0, g.peace - 3.2) : 0; o.id = b; } else o.t += dt; o.dur = b === 'brow-peace' ? 3 : 1e6; if (b === 'brow-peace' && o.t > 1.7) this.gave = true; if (!this.set) { this.set = true; this.spot.set(P.p.x - Math.sin(P.yaw) * 0.6, P.p.y, P.p.z - Math.cos(P.yaw) * 0.6); } this.pinned = SADDLE.steel; return o; }
    } else { this.idle = 0; this.set = false; } this.pinned = null; o.id = ''; return null;
  }
  private struck = 0; private thrust = 0; private home = false;
  /** In at arm's length, and hauled home to him while the light comes out behind it. */
  private strike(sim: Sim) {
    const P = sim.player, t = this.own.t, Z = SADDLE.steel, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), side = this.thrust ? 0.16 : -0.1; if (t < 0.075) return;
    if (!this.home) { this.home = true; this.spot.set(P.p.x + fx * 0.85 - fz * side, 0, P.p.z + fz * 0.85 + fx * side); } const run = 0.42 * sm((t - 0.13) / 0.2); Z.k = 1; Z.x = this.spot.x - fx * run; Z.z = this.spot.z - fz * run; Z.y = P.p.y + mix(0.12, -0.42, sm((t - 0.09) / 0.05));
  }
  private gave = false; private set = false; private spot = new Vector3(); private pinned: typeof SADDLE.steel | null = null;
  private rungs: Key[] = [[0, 0, 0, 0, 0, 1], [0.4, 0, 0, 0, 0, 1]];
  /** Hands on teeth, and the point of the sword in one. */
  private hold(id: string, i: number, u: number, c: Carry, n: number) {
    const tip = (u: number) => { const q = this.rows ? this.point(i, false, this.mine[i]) : null; return q && q.y ? this.on(i, this.mine[i], q.y + u, q.z, 0) : this.on(i, this.mine[i], -7.1 + u, 11.3, 0); }, two = (x: number, y: number, z: number, k: number, r = k) => { if (k > 0) this.grab('l', this.on(i, x - (i === BLACK ? -0.2 : 0.2), y, z, 0), k, 0.3); if (r > 0) this.grab('r', this.on(i, x + (i === BLACK ? -0.2 : 0.2), y - 0.1, z, 0), r, 0.3); };
    if (id === 'jaws-cassius-snap' && u > 0.08) two(this.mine[i], -6.15, 12.15, sm((u - 0.08) / 0.05));
    else if (id === 'jaws-brutus-snap' && u > 0.08) two(this.mine[i], -6.15, 12.15, sm((u - 0.08) / 0.05), 0);
    else if (id === 'jaws-brutus-again') two(this.mine[i], -6.15, 12.15, 1, sm(u / 0.05));
    else if (id === 'jaws-cassius-wedge' && (n || !c.waits || c.t > 0.2) || id === 'jaws-cassius-free' && u < 0.1) { const T = tip(0.05), w = this.a.set(T.x, T.y - 1.12, T.z); this.grab('r', w, 1, 0.35); w.y -= 0.13; if (!(id === 'jaws-cassius-wedge' && !c.waits && u > 0.6 && u < 1.3)) this.grab('l', w, 1, 0.35); }
  }
  /** What the sword goes into on his faces: the skin beside the teeth, for a nail to climb by; the tongue; the eye. */
  private nailed(id: string, u: number, go: boolean, n: number) {
    const s = this.since, on = (t: number, a: number, b: number) => sm((t - a + 0.05) / 0.03) * (1 - sm((t - b) / 0.06)); let k = 0;
    if (id === 'jaws-judas-climb') { // He hangs on the last nail while he draws it for the next.
      const m = go ? 4 : n; if (m === 0) { this.grab('l', this.on(RED, this.mine[RED] - 0.2, -8.5, 12.05, 0), 1, 0.3); return; } k = go ? on(u, 0.09, 0.42) : on(s, 0.085, 1e9); /* In a hand's breadth high of where it will hold, and his weight drags it down through the hide. */ const w = go ? u : s, slip = 0.42 * (1 - sm((w - 0.1) / 0.3)), y = RUNGS[Math.max(0, Math.min(3, m - 1))][2]; const N = this.on(RED, (m === 4 ? 1.6 : this.mine[RED]) + (m % 2 ? 0.35 : -0.1), (y === LOW ? -10.4 : y) + 2.25 / FACES[RED].s + slip, mix(0.12, -0.5, sm((w - 0.06) / 0.06)), 2); if (k > 0.6 && w > 0.085 && w < 1) GASH.face.run(m - 1, this.rest, this.dt); this.nail(N, k);
      if (go) { if (u > 0.36 && u < 0.76) this.grab('l', this.on(RED, 1.7, -2.6, 0.05, 2), 1, 0.4); if (u > 0.72) this.grab('r', this.on(RED, 2.75, -0.75, 0.05, 2), 1, 0.4); }
    } else if (id === 'jaws-judas-again') { if (!go || u < 0.1 || u > 0.5) this.grab('l', this.on(RED, 2.45, -0.6, 0.05, 2), 1, 0.3);
    } else if (id === 'jaws-brutus-tongue') {
      k = go ? on(u, 0.09, 0.56) : n === 1 ? on(s, 0.085, 0.24) : n === 2 ? on(s, 0.085, 0.16) : 0; const y = this.yaw + (n === 2 && !go ? 0.5 : go && u > 0.24 ? Math.PI * sm((u - 0.24) / 0.14) : 0), p = this.a.copy(this.f); p.x -= Math.sin(y) * 0.62; p.z -= Math.cos(y) * 0.62; p.y -= 0.42; this.nail(p, k);
    } else if (id === 'jaws-eye' && go) { const p = this.on(RED, 4.75, 6.6, -1.35, 2); this.nail(p, on(u, 1.55, 2.14)); if (u < 0.3) this.grab('l', this.on(RED, 2.5, -0.4, 0.1, 2), 1, 0.4); else if (u > 0.36 && u < 0.62) this.grab('l', this.on(RED, 2.9, 3.6, 4.0, 2), 1, 0.4); if (u > 0.16 && u < 0.42) this.grab('r', this.on(RED, 2.9, 1.7, 1.7, 2), 1, 0.4); else if (u > 0.56 && u < 0.9) this.grab('r', this.on(RED, 3.5, 5.7, 4.2, 2), 1, 0.4); if (u > 0.9) this.grab('l', this.on(RED, 2.9, 7.2, mix(4, 0.05, sm((u - 1.05) / 0.35)), 2), sm((u - 0.9) / 0.12), 0.45); }
  }
  private yaw = 0; private d = new Vector3(); /** The last place asked for, as it was carved. */ private rest = new Vector3(); private dt = 0;
  private nail(p: Vector3, k: number) { if (k <= 0) return; const w = this.g.world(this.d.copy(p).add(this.drift)), Z = SADDLE.steel; Z.k = k; Z.x = w.x; Z.y = w.y; Z.z = w.z; }
  /** Under the claw of the longest finger, on the slope of the palm. */
  private lift(id: string, me: { x: number; y: number; z: number }, u: number, c: Carry, n: number, dt: number) {
    const now = this.hand?.userData.now as { p: Vector3; q: Quaternion }[] | undefined; if (!now) return 0; const P = now[1], last = now[2 + 4 + 3], way = this.p.set(0, 0, 1).applyQuaternion(last.q), up = this.x.set(0, -1, 0).applyQuaternion(P.q), tip = this.a.copy(last.p).addScaledVector(way, 2).addScaledVector(up, -0.75), l = this.c.copy(tip).sub(P.p), high = l.dot(up); void n; void dt;
    this.f.copy(tip).addScaledVector(up, 1.95 - high); /* The finger goes up out of his hands and he stays where he was. */ if (id === 'lift-leap' || id === 'lift-pry' && !c.waits) this.f.copy(this.gone); else this.gone.copy(this.f); /* Till the claws are over him he is where he landed, on the skin of the palm, whichever way it is swung. */ if (id === 'lift-close' || id === 'lift-rise') { const w = id === 'lift-rise' ? /* the claws come down and shove him a step */ sm((u - 3.05) / 0.2) : 0; l.set(1.3, -1.62, 1.7).applyQuaternion(P.q).add(P.p); this.f.lerpVectors(l, this.f, w); this.gone.copy(this.f); } SADDLE.slope = up.z / up.y; this.finger = tip.y - this.f.y; void me;
    if (id === 'lift-pry' && u < 0.36) { const w = tip, k = this.finger < 2.6 ? 1 : 0; w.x -= 0.3; this.grab('l', w, k, 0.3); w.x += 0.6; this.grab('r', w, k, 0.3); }
    return id === 'lift-close' ? sm((u - 0.6) / 0.5) : id === 'lift-rise' ? 1 : id === 'lift-leap' ? 1 - sm(u / 0.5) : 1;
  }
  /** Where the sword stands in the hand, and when: a stab, and it stays there for a lever till the third sheet gives; then twice more, to the bone. (x, z of the palm; how deep) */
  private steel(step: number, go: boolean, n: number, u: number) {
    const s = this.since, on = (t: number, a: number, b: number) => sm((t - a + 0.05) / 0.03) * (1 - sm((t - b) / 0.06)), { p, q, bare } = this.palm; let k = 0, x = 0.2, z = 0.42, deep = 0.5, /** which cut */ c = -1, /** along it, 0 to 1 */ run = 1, long = 0, side = 0, /** since the point touched */ in_ = 1, /** and till it is out */ out_ = 1;
    if (step === 1) { if (go) { k = sm((u - 0.035) / 0.03); in_ = u - 0.085; run = sm((u - 0.12) / 0.42); long = 0.72; c = 0; } }
    else if (step === 2) { // It stands in him for a lever: over to one side, over to the other, and the slit goes with it.
      k = go ? 1 - sm((u - 0.14) / 0.08) : 1; c = 0; side = go ? 0.34 : n === 1 ? -0.3 * sm((s - 0.06) / 0.22) : n === 2 ? mix(-0.3, 0.34, sm((s - 0.06) / 0.24)) : 0; if (go) out_ = 0.16 - u;
    } else if (step === 3 && !go) {
      if (n === 1) { k = on(s, 0.085, 0.8); in_ = s - 0.085; run = sm((s - 0.13) / 0.42); long = 0.7; c = 1; out_ = 0.82 - s; }
      else if (n === 3) { k = on(s, 0.085, 0.95); in_ = s - 0.085; run = sm((s - 0.24) / 0.4); long = 0.6; x = 0.3; z = 0.34; deep = 0.62; c = 2; out_ = 0.97 - s; }
    } else if (step === 5 && go) { k = on(u, 0.1, 0.5); deep = 0.75; in_ = u - 0.1; run = sm((u - 0.15) / 0.3); long = 0.45; c = 3; out_ = 0.52 - u; }
    if (k <= 0) return;
    // Along the line from him to it: it goes in at the far end, and he hauls it home to him.
    const y = this.yaw, m = this.s.set(-Math.sin(y), 0, -Math.cos(y)).applyQuaternion(this.q.copy(q).invert()), al = Math.hypot(m.x, m.z) || 1, dx = m.x / al, dz = m.z / al; x += dx * long * (1 - run) - dz * side; z += dz * long * (1 - run) + dx * side;
    const top = backOf(x, z, bare); deep = mix(-0.12, deep, sm(in_ / 0.05)) ; if (out_ < 0.14) deep = mix(-0.2, deep, sm(out_ / 0.14));
    const l = this.s.set(x, top, z); if (deep > 0 && k > 0.5 && c >= 0) GASH.hand.run(c, l, this.dt); l.y -= deep; l.applyQuaternion(q).add(p); const w = this.g.world(l.add(this.drift)), Z = SADDLE.steel; Z.k = k; Z.x = w.x; Z.y = w.y; Z.z = w.z;
  }
  private gone = new Vector3(); private palm = { p: new Vector3(), q: new Quaternion(), bare: 0 }; private s = new Vector3();
  /** How high the back of his hand is under a place, in the fight's own measures. */
  private back(x: number, z: number, y: number) { const { p, q, bare } = this.palm, l = this.s; for (let i = 0; i < 2; i++) { l.set(x, y, z).sub(p).applyQuaternion(this.q.copy(q).invert()); l.y = backOf(l.x, l.z, bare); y = l.applyQuaternion(q).y + p.y; } return y; }
  /** The same for a place in the world: his body asks it where each boot goes. */
  private ground = (x: number, z: number, y: number) => { this.w.x = x; this.w.y = y; this.w.z = z; const m = this.g.mine(this.w); return y + this.back(m.x, m.z, m.y) - m.y; }; private w = { x: 0, y: 0, z: 0 };
  dispose() { const S = SADDLE; if (S.before === this.before) S.before = null; S.ground = null; S.steel.k = 0; S.now = null; S.bare = S.free = S.let = false; S.rim = 0; S.aside.x = S.aside.z = S.aside.y = 0; S.grab.l = S.grab.r = 0; }
}
