/** Where Dante truly is on Lucifer, tick by tick. The rules give him a seat; the picture has teeth that come together, a finger that closes and hair that hangs a yard off, and he stands on those and holds them. Writes SADDLE for his body to read (`render/body/emperorcuts.ts`). */
import { Quaternion, Vector3, type BufferAttribute, type Mesh, type Object3D } from 'three/webgpu';
import { RIDES, type Emperor } from '../../../sim/guardians/emperor.ts';
import { turned } from '../../../sim/guardians/emperor/lens.ts';
import type { Carry } from '../../../sim/guardians/types.ts';
import type { Sim } from '../../../sim/sim.ts';
import { RIDE_CUTS, SADDLE } from '../../body/ridecuts.ts';
import { HINGE, inn, out } from './body-face.ts';

const sm = (u: number) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Seconds into the beat; where his feet are in the measures of a face (x across it, y up, z out of it), how much of the lower jaw's turn they take, and how much he belongs there and not to his seat. */
type Key = [t: number, x: number, y: number, z: number, jaw: number, k: number];
const PALE = 1, BLACK = 2, RED = 0;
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
  'jaws-judas-climb': { i: RED, keys: [[0, MINE, -5.9, 12.35, 0, 1], [1.05, 2.6, -2.3, 0.6, 2, 1]] },
  'jaws-judas-again': { i: RED, keys: [[0, 2.6, -2.4, 0.6, 2, 1]] },
  'jaws-eye': { i: RED, keys: [[0, 2.6, -2.3, 0.6, 2, 1], [1.0, 2.2, 3.4, 0.5, 2, 1], [2, 2.2, 3.6, 0.5, 2, 1]] },
  'jaws-crest': { i: RED, keys: [[0, 2.2, 3.6, 0.5, 2, 1], [0.1, 2.2, 3.8, 0.7, 2, 1], [0.6, 2.2, 6, 1, 2, 0]] },
};
/** Holds on the ladder of teeth, by how many times he has pulled. */
const RUNGS: Key[] = [[0, MINE, LOW, 11.6, 1, 1], [0, MINE, -9.2, 12.0, 1, 1], [0, MINE, -8.0, 12.3, 0.4, 1], [0, MINE, -6.9, 12.35, 0, 1]];

export class Seat {
  /** Which press this is, and how long ago. */ private n = 0; private since = 9; private step = ''; private roll = 0; private head: Object3D | null = null; private hand: Object3D | null = null; private free: Object3D | null = null; private p = new Vector3(); private a = new Vector3(); private x = new Vector3(); private c = new Vector3(); private f = new Vector3(); private q = new Quaternion(); private carry: Carry = { id: '', t: 0, dur: 1, waits: false };
  /** Height of the finger he holds up, over his feet. */ private finger = 2;
  private g: Emperor; private root: Object3D;
  constructor(g: Emperor, root: Object3D) { this.g = g; this.root = root; }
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
    const p = out(i, this.p.set(x, y, z)); if (jaw && D.jaws) { const c = out(i, this.c.copy(HINGE)), ax = out(i, this.x.set(1, 0, 0), true); p.sub(c).applyQuaternion(this.q.setFromAxisAngle(ax, D.jaws[i].x * jaw)).add(c); }
    return p.applyQuaternion(h.quaternion).add(h.position);
  }
  private feet(i: number, K: Key[], t: number) { let n = 0; while (n < K.length - 2 && t > K[n + 1][0]) n++; const a = K[n], b = K[Math.min(n + 1, K.length - 1)], u = b === a ? 0 : sm((t - a[0]) / (b[0] - a[0])); const A = this.a.copy(this.on(i, a[1], a[2], a[3], a[4])); this.f.copy(A).lerp(this.on(i, b[1], b[2], b[3], b[4]), u); return mix(a[5], b[5], u); }
  private grab(h: 'l' | 'r', p: Vector3, k: number, reach: number) { const G = SADDLE.grab, w = this.g.world(p); if (h === 'l') { G.lx = w.x; G.ly = w.y; G.lz = w.z; G.l = k; } else { G.rx = w.x; G.ry = w.y; G.rz = w.z; G.r = k; } G.reach = reach; }
  update(sim: Sim, dt: number) {
    const g = this.g, R = g.ride, c = g.carry, S = SADDLE, A = S.aside, G = S.grab, P = sim.player; if (!this.head) this.find(); if (!this.rows) this.teeth(); S.step = R?.step ?? 0; S.n = 0; S.of = 1; S.duck = -1; S.slope = 0; G.l = G.r = 0; A.x = A.z = A.y = 0; S.now = c; S.bare = g.phase === 'descent' || R?.id === 'turn'; if (!c) { this.step = ''; return; }
    // Every press is a clip of its own, played from the moment of it.
    const id = c.id, n = R && !R.go ? R.n : 0; if (id !== this.step) { this.step = id; this.n = 0; this.since = 9; } if (n !== this.n) { this.since = n > this.n ? 0 : 9; this.n = n; } else this.since += dt; const o = this.carry; o.id = id; o.t = c.t; o.dur = c.dur; o.waits = c.waits;
    if (c.waits && RIDE_CUTS[`${id}@${n}`]) { const m = RIDE_CUTS[o.id = `${id}@${n}`].m; o.waits = false; o.dur = m.dur; o.t = n ? this.since : c.t; } S.now = o; const B = R ? RIDES[R.id][R.step] : null, u = R?.go ? R.t : 0;
    // The turn follows his strength and not the clock: each heave carries him on, and he sinks back a little from it.
    if (id === 'turn-roll') { this.roll += (turned(g) - this.roll) * (1 - Math.exp(-dt * 9)); o.dur = 1; o.waits = false; o.t = Math.min(1, this.roll + (c.waits ? 0.03 * Math.exp(-this.since * 5) : 0)); } else if (id !== 'turn-silence') this.roll = 0;
    const me = g.mine(P.p), aim = this.f; let k = 0;
    if (R?.id === 'jaws' && this.head) {
      const T = AT[id]; if (T) { let K = T.keys, t = u; if (id === 'jaws-judas-climb' && !R.go) { K = this.rungs; const from = RUNGS[Math.max(0, Math.min(3, n - 1))], to = RUNGS[Math.min(3, n)]; for (let i = 0; i < 6; i++) { K[0][i] = from[i]; K[1][i] = to[i]; } K[1][0] = 0.4; t = this.since; } else if (id === 'jaws-judas-climb') { K[0][2] = -6.9; } k = this.feet(T.i, K, t); this.hold(id, T.i, u, c, n); }
    } else if (R?.id === 'lift') { k = this.lift(id, me, u, c, n, dt); }
    else if (R?.id === 'bone' && this.free) { const F = (this.free.userData.now as { p: Vector3; q: Quaternion }[])[1], top = mix(2.75, 2.15, sm(g.hand.bare / 0.4)); aim.set(0, top, 0).applyQuaternion(F.q).add(F.p); aim.x = mix(aim.x, me.x, 0.5); aim.z = mix(aim.z, me.z, 0.5); k = R.step === 0 ? sm((u - 0.3) / 0.25) : R.step === 7 ? 1 - sm(u / 0.25) : 1; }
    else if (g.phase === 'descent' || R?.id === 'turn') { aim.set(me.x - (R ? 1.5 : 0.5), me.y, me.z); k = 1; }
    // The wing's bone is thicker than his seat on it.
    const over = R?.id !== 'jaws' ? 0 : R.step === 4 ? sm((u - 0.7) / 0.6) : R.step === 5 ? 1 : R.step === 6 ? 1 - sm(u / 0.5) : 0;
    if (k > 0) { const dx = (aim.x - me.x) * k, dy = (aim.y - me.y) * k, dz = (aim.z - me.z) * k, y = P.yaw - g.spec.yaw, s = Math.sin(y), q = Math.cos(y); A.x = dx * q - dz * s; A.y = dy; A.z = dx * s + dz * q; } /* From the lip to the wing he goes round the hair and not through it. */ if (id === 'jaws-wing' && !c.waits) { const o = -13 * Math.sin(Math.PI * Math.min(1, u / 1.35)), y = P.yaw - g.spec.yaw; A.x += o * Math.cos(y); A.z += o * Math.sin(y); } A.y = (A.y ?? 0) + 1.85 * over; if (R?.id === 'lift' && R.step > 1) S.bare = true; void B;
  }
  private rungs: Key[] = [[0, 0, 0, 0, 0, 1], [0.4, 0, 0, 0, 0, 1]];
  /** Hands on teeth, and the point of the sword in one. */
  private hold(id: string, i: number, u: number, c: Carry, n: number) {
    const tip = (u: number) => { const q = this.rows ? this.point(i, false, this.mine[i]) : null; return q && q.y ? this.on(i, this.mine[i], q.y + u, q.z, 0) : this.on(i, this.mine[i], -7.1 + u, 11.3, 0); }, two = (x: number, y: number, z: number, k: number, r = k) => { if (k > 0) this.grab('l', this.on(i, x - (i === BLACK ? -0.2 : 0.2), y, z, 0), k, 0.3); if (r > 0) this.grab('r', this.on(i, x + (i === BLACK ? -0.2 : 0.2), y - 0.1, z, 0), r, 0.3); };
    if (id === 'jaws-cassius-snap' && u > 0.08) two(this.mine[i], -6.15, 12.15, sm((u - 0.08) / 0.05));
    else if (id === 'jaws-brutus-snap' && u > 0.08) two(this.mine[i], -6.15, 12.15, sm((u - 0.08) / 0.05), 0);
    else if (id === 'jaws-brutus-again') two(this.mine[i], -6.15, 12.15, 1, sm(u / 0.05));
    else if (id === 'jaws-cassius-wedge' && (n || !c.waits || c.t > 0.2) || id === 'jaws-cassius-free' && u < 0.1) { const T = tip(0.05), w = this.a.set(T.x, T.y - 1.12, T.z); this.grab('r', w, 1, 0.35); w.y -= 0.13; if (!(id === 'jaws-cassius-wedge' && !c.waits && u > 0.6 && u < 1.3)) this.grab('l', w, 1, 0.35); }
  }
  /** Under the claw of the longest finger, on the slope of the palm. */
  private lift(id: string, me: { x: number; y: number; z: number }, u: number, c: Carry, n: number, dt: number) {
    if (id !== 'lift-pry' && !(id === 'lift-rise' && u > 2.6) && id !== 'lift-leap') return 0; const now = this.hand?.userData.now as { p: Vector3; q: Quaternion }[] | undefined; if (!now) return 0; const P = now[1], last = now[2 + 4 + 3], way = this.p.set(0, 0, 1).applyQuaternion(last.q), up = this.x.set(0, -1, 0).applyQuaternion(P.q), tip = this.a.copy(last.p).addScaledVector(way, 2).addScaledVector(up, -0.75), l = this.c.copy(tip).sub(P.p), high = l.dot(up); void n; void dt;
    this.f.copy(tip).addScaledVector(up, 1.95 - high); /* The finger goes up out of his hands and he stays where he was. */ if (id === 'lift-leap' || id === 'lift-pry' && !c.waits) this.f.copy(this.gone); else this.gone.copy(this.f); SADDLE.slope = up.z / up.y; this.finger = tip.y - this.f.y; void me;
    if (id === 'lift-pry' && u < 0.36) { const w = tip, k = this.finger < 2.6 ? 1 : 0; w.x -= 0.3; this.grab('l', w, k, 0.3); w.x += 0.6; this.grab('r', w, k, 0.3); }
    return id === 'lift-rise' ? sm((u - 2.6) / 0.9) : id === 'lift-leap' ? 1 - sm(u / 0.5) : 1;
  }
  private gone = new Vector3();
  dispose() { const S = SADDLE; S.now = null; S.bare = false; S.aside.x = S.aside.z = S.aside.y = 0; S.grab.l = S.grab.r = 0; }
}
