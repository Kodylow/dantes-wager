import type { Enemy } from '../../sim/sim.ts';
import { movesOf } from '../../sim/arsenal/keeper.ts';
import { clamp, ease, mix, pose, type Key, type Stance } from './anim.ts';
import { UMB } from './foecuts.ts';
import { DUEL, HERO } from './scene.ts';
import { angDiff } from '../../sim/math.ts';
import { T } from '../../sim/tuning.ts';
import type { Pose } from './skel.ts';

/** How an umbra waits. A ring of them must look like so many swordsmen, not one of them six times: each has a guard, a foot forward, a clock and a temper of its own, and the one that is about to come is plain before it lifts its blade. */
interface Guard { k: Required<Key>; st: Stance; /** Where a false attack sends the hand. */ jab: [number, number, number] }
const G = (k: Key, l: [number, number, number], r: [number, number, number], jab: [number, number, number]): Guard => ({ k: { ...UMB, ...k }, st: { l, r, quick: 0.19, lead: 0.1 }, jab });
const LEFT: [[number, number, number], [number, number, number]] = [[-0.22, -0.3, 0.2], [0.24, 0.3, -0.75]], RIGHT: [[number, number, number], [number, number, number]] = [[-0.24, 0.3, 0.75], [0.22, -0.3, -0.2]];
export const GUARDS: Guard[] = [
  // The roof: both hands at the shoulder, the blade standing.
  G({ y: 0.8, pr: [-0.12, -0.42, 0], ch: [-0.2, -0.3, 0.05], hd: [0.26, 0.68, 0], R: [0.26, 1.4, -0.2], b: [0.5, 0.82, 0.22], two: 1, sw: [0.25, 0.4] }, ...LEFT, [-0.1, -0.02, -0.16]),
  // The empty hand feels for you; the sword waits beside the hip, point up.
  G({ y: 0.79, pr: [-0.16, -0.34, 0], ch: [-0.24, -0.22, 0], hd: [0.32, 0.52, 0], L: [-0.2, 1.36, -0.5], R: [0.44, 1.14, -0.02], b: [-0.12, 0.62, -0.78], curl: [0.1, 1], sw: [0.1, 0.5] }, ...LEFT, [-0.12, 0.1, -0.3]),
  // The ox: hilt by the temple, point at your face.
  G({ y: 0.8, pr: [-0.1, -0.36, 0], ch: [-0.14, -0.3, 0], hd: [0.18, 0.62, 0.08], R: [0.27, 1.62, -0.2], b: [-0.34, -0.1, -0.94], two: 1, sw: [0.3, 0.75] }, ...LEFT, [-0.06, -0.04, -0.2]),
  // The plough: right foot first, both hands low, the point at your throat.
  G({ y: 0.78, pr: [-0.14, 0.36, 0], ch: [-0.26, 0.2, 0], hd: [0.34, -0.5, 0], R: [0.1, 1.12, -0.38], b: [-0.1, 0.56, -0.82], two: 1, sw: [0.15, 0.2] }, ...RIGHT, [0, 0.12, -0.16]),
  // The long sword laid back over the shoulder: contempt.
  G({ y: 0.83, pr: [-0.1, 0.3, 0.04], ch: [-0.16, 0.12, -0.04], hd: [0.22, -0.36, 0.1], L: [-0.42, 1.08, -0.18], R: [0.3, 1.3, -0.32], b: [0.3, 0.62, 0.72], curl: [0.4, 1], sw: [0.4, 0.3] }, ...RIGHT, [-0.04, 0.02, -0.16]),
];
/** Called: low, coiled, the blade drawn back behind it and the empty hand on you. All of them do this the same way, since it is a sign to be read. */
const CALL = G({ y: 0.68, pr: [-0.32, -0.5, 0], ch: [-0.34, -0.34, 0.04], hd: [0.56, 0.78, 0], L: [-0.1, 1.38, -0.52], R: [0.5, 1.3, 0.16], b: [0.3, 0.5, 0.8], curl: [0.25, 1], sw: [0.1, 0.7] }, [-0.18, -0.42, 0.1], [0.22, 0.36, -0.8], [0, 0, 0]);
const KEYS = GUARDS.map(g => pose(g.k)), CALLED = pose(CALL.k); let born = 0;

/** Every waking foe says once a frame how near its turn is, by the rule the sim chooses by: how close, how long since it last struck, whether it stands in the inner ring. */
export function claim(e: Enemy, d: number) {
  const C = DUEL.calling, last = e.last ?? 0; if (last > C.last) C.last = last; if (e.act) { const m = movesOf(e)[e.act.id]; if (m && e.act.t < (m.hits[m.hits.length - 1]?.to ?? m.casts?.[m.casts.length - 1]?.at ?? m.open)) C.busy = true; return; }
  if (e.state !== 'chase' && e.state !== 'circle') return; if (d > (e.rank > 1 ? 6.7 : 4.8) || Math.abs(angDiff(Math.atan2(-(e.p.x - HERO.x), -(e.p.z - HERO.z)), HERO.yaw)) > T.rhythm.view) return; const k = d * 0.3 + Math.max(-8, last - DUEL.call.last) + (e.rank > 1 ? 4 : 0); if (k < C.k) { C.k = k; C.id = e.id; }
}
export class Wait {
  /** 0 to 1: how plainly it shows that its turn has come. */ call = 0;
  private n = born++; private g = this.n % GUARDS.length; private was = this.g; private turn = 1; private t = this.n * 2.39; private next = 1.5 + (this.n * 1.618) % 2.6; private feint = 9; private hold = 5 + (this.n * 2.618) % 5; private st: Stance = { l: [0, 0, 0], r: [0, 0, 0] };
  /** Writes the guard into `o` and gives back where the feet belong. `d`: metres to the hero. */
  show(o: Pose, e: Enemy, dt: number, d: number, sp: number): Stance {
    // While another's blow is on its way the next one is already half gathered, since they often come in twos.
    const next = d < 7.5 && DUEL.call.id === e.id, called = d < 7.5 && !!e.eager || next && !DUEL.call.busy && DUEL.lull <= 0; this.call += ((called ? 1 : next && DUEL.call.busy ? 0.6 : 0) - this.call) * (1 - Math.exp(-dt * (called ? 9 : 5))); this.t += dt * mix(1, 1.5, this.n * 0.618 % 1); this.feint += dt; const c = ease(this.call);
    if (!called) { if ((this.next -= dt) < 0 && sp < 1.4) { this.feint = 0; this.next = 1.9 + (this.t * 7.3) % 3.2; } if ((this.hold -= dt) < 0 && this.feint > 0.6) { this.hold = 6 + (this.t * 3.7) % 5; this.was = this.g; this.g = (this.g + 1 + this.n % 3) % GUARDS.length; this.turn = 0; } }
    this.turn = Math.min(1, this.turn + dt / 0.55); const u = ease(this.turn), a = KEYS[this.was], b = KEYS[this.g], A = GUARDS[u < 0.4 ? this.was : this.g], J = GUARDS[this.g].jab; for (let i = 0; i < o.length; i++) o[i] = mix(mix(a[i], b[i], u), CALLED[i], c);
    // Weight goes from foot to foot, the point draws small circles, nothing on it is ever quite still. The one that is called stops all that.
    const q = 1.3 * (1 - c * 0.8), s = Math.sin(this.t * 1.5), s2 = Math.sin(this.t * 0.93 + 1), s3 = Math.sin(this.t * 2.7), c3 = Math.cos(this.t * 2.7); o[0] += 0.055 * s * q; o[1] -= 0.03 * (0.5 + 0.5 * s2) * q; o[2] += 0.045 * s2 * q; o[5] += 0.05 * s * q; o[8] -= 0.085 * s * q; o[11] += 0.04 * s * q; o[7] += 0.06 * s2 * q;
    o[15] += 0.025 * s3 * q; o[16] += 0.03 * c3 * q; o[12] += 0.03 * s2 * q; o[13] += 0.035 * s3 * q; o[30] += 0.1 * c3 * q; o[31] += 0.08 * s3 * q; if (c > 0.05) { o[16] += Math.sin(this.t * 31) * 0.004 * c; o[14] -= 0.03 * c * s3; }
    // A false attack: shoulder, hand and foot go, and come straight back.
    const f = this.feint < 0.5 ? ease(this.feint / 0.12) * (1 - ease((this.feint - 0.18) / 0.3)) * (1 - c) : 0; if (f) { o[1] -= 0.06 * f; o[2] -= 0.13 * f; o[3] -= 0.12 * f; o[6] -= 0.14 * f; o[9] += 0.2 * f; for (let i = 0; i < 3; i++) o[15 + i] += J[i] * f; o[32] -= 0.6 * f; }
    const F = c > 0.5 ? CALL.st : A.st, R = this.st, lunge = f > 0.3 ? -0.2 : 0, first = F.l[1] < F.r[1]; for (let i = 0; i < 3; i++) { R.l[i] = F.l[i]; R.r[i] = F.r[i]; } R.quick = f > 0.3 ? 0.12 : clamp(0.21 - sp * 0.03, 0.12, 0.21); R.lead = 0.1; if (first) R.l[1] += lunge; else R.r[1] += lunge; return R;
  }
}
