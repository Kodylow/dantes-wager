/** The last word on Dante's arms, before anything is drawn. Clips, the blends between them, the jar of a hit and the reach of a hand have each had their say, and between them they can ask for a wrist no man has. Here the arm is brought to what an arm can do,
 *  and the hand, with the steel in it, gives way last of all: first the elbow goes round to where the hand is easy, which nobody sees; only what is then still too much is taken off the hand.
 *  Shoulder and wrist stay where they were, so a cut still goes where it was aimed. */
import { Quaternion, Vector3 } from 'three/webgpu';
import { BEARING, LIMITS, near, onto, type Range } from './man.ts';

const D = 180 / Math.PI, X = new Vector3(1, 0, 0), clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)), wrap = (r: number) => Math.atan2(Math.sin(r), Math.cos(r));
/** A hand closed round a hilt. Tighter than LIMITS, which is as far as a wrist can be forced: this is as far as a swordsman lets it go. A wrist bent all the way back cannot lean as well, so the two are the axes of an oval: see `bent`. */
export const GRIP = { bends: [-50, 50], leans: [-20, 36], rolls: [-84, 84] } as const satisfies Record<string, Range>;
/** What a free hand may do, and one with his weight on it. */
export const FREE = { bends: LIMITS['wrist bends'], leans: LIMITS['wrist leans'], rolls: LIMITS['forearm rolls'] } as const satisfies Record<string, Range>, LEANT = { ...FREE, bends: BEARING['wrist bends'] } as const satisfies Record<string, Range>;
export type Hold = { readonly bends: Range; readonly leans: Range; readonly rolls: Range };
/** How much of what it can do a wrist is doing: 1 is the edge of the oval. Degrees to the palm and to the little finger. */ export const bent = (b: number, l: number, h: Hold) => Math.hypot(b / h.bends[b < 0 ? 0 : 1], l / h.leans[l < 0 ? 0 : 1]);
/** How far a hilt may turn in the hand that holds it, in radians: the last fingers open and the steel lies along where the wrist will not go. */ const SLIP = 0.26;
/** An elbow folds no further than this. */ const FOLD = 146;

/** Turns of the shoulder's end, upper arm, forearm and hand in the body's space, and where shoulder joint, elbow and wrist are. Changed in place. */
export interface Arm { on: Quaternion; upper: Quaternion; fore: Quaternion; hand: Quaternion; shoulder: Vector3; elbow: Vector3; wrist: Vector3; /** What the hilt has turned in the hand. */ slip: Quaternion }
const q1 = new Quaternion(), q2 = new Quaternion(), q3 = new Quaternion(), qa = new Quaternion(), v1 = new Vector3(), v2 = new Vector3(), axis = new Vector3();
const over = (x: number, [a, b]: Range, m: number) => Math.max(0, a + m - x, x - b + m);
/** How far past easy a hand is on a forearm that hangs from this upper arm. */
function strain(upper: Quaternion, fore: Quaternion, hand: Quaternion, k: number, h: Hold, last: number) {
  q2.copy(upper).invert().multiply(fore); q3.copy(fore).invert().multiply(hand); const r = last + wrap(2 * (Math.atan2(q2.x, q2.w) + Math.atan2(q3.x, q3.w)) * -k - last / D) * D; v2.set(k, 0, 0).applyQuaternion(q3.invert());
  const b = Math.atan2(v2.y, v2.x * k) * D, l = Math.asin(clamp(-v2.z, -1, 1)) * D; const e = bent(b, l, h); return 20 * e * e + (60 * Math.max(0, e - 0.8)) ** 2 + 0.5 * over(r, h.rolls, 10) ** 2;
}
/** Where the elbow was last taken to, how the upper arm lay in its sleeve and how far the forearm was rolled, so that each goes where it goes and does not jump there. */ export interface Memory { swing: number; hinge: number; roll: number }

/** An elbow is a hinge: the upper arm is rolled about its own length until the forearm folds to the front of it. Nothing that can be seen moves but the sleeve. And it folds only so far. */
function hinge(a: Arm, k: number, m?: Memory) {
  const f = v1.set(k, 0, 0).applyQuaternion(q1.copy(a.upper).invert().multiply(a.fore)), bent = Math.acos(clamp(f.x * k, -1, 1)) * D, w = clamp((bent - 3) / 5, 0, 1);
  /* All but straight it has no front to fold to, and keeps the roll it last had. */ const was = m?.hinge ?? 0, by = was + wrap(Math.atan2(f.y, -f.z) - was) * w; if (m) m.hinge = wrap(by); a.upper.multiply(q1.setFromAxisAngle(X, by));
  if (bent > FOLD) { v1.set(0, 1, 0).applyQuaternion(a.upper); q1.setFromAxisAngle(v1, (FOLD - bent) / D * k); a.fore.premultiply(q1); a.hand.premultiply(q1); a.wrist.sub(a.elbow).applyQuaternion(q1).add(a.elbow); }
}
export function sound(a: Arm, k: number, h: Hold, m: Memory) {
  hinge(a, k, m);
  // The elbow goes round the line from shoulder to wrist: far if the arm is all but straight, when it is only the whole arm that rolls, and less gladly the more it is bent.
  axis.copy(a.wrist).sub(a.shoulder).normalize(); const out = clamp(axis.angleTo(v1.copy(a.elbow).sub(a.shoulder)) * D / 40, 0, 1), dear = 0.002 + 0.03 * out * out, reach = Math.round(24 - 10 * out); let best = Infinity, to = 0; const cost = (s: number) => { qa.setFromAxisAngle(axis, s); return strain(q1.copy(a.upper).premultiply(qa), Q4.copy(a.fore).premultiply(qa), a.hand, k, h, m.roll) + (s * D) ** 2 * dear + ((s - m.swing) * D) ** 2 * 0.05; };
  for (let i = -reach; i <= reach; i++) { const c = cost(i * 5 / D); if (c < best) { best = c; to = i * 5 / D; } }
  { const e = 5 / D, x = cost(to - e), z = cost(to + e), g = x - 2 * best + z; if (g > 1e-6) to += e * clamp((x - z) / (2 * g), -0.5, 0.5); }
  m.swing = to; if (Math.abs(to) > 1e-4) { qa.setFromAxisAngle(axis, to); a.upper.premultiply(qa); a.fore.premultiply(qa); a.elbow.sub(a.shoulder).applyQuaternion(qa).add(a.shoulder); }
}
const Q4 = new Quaternion(), q5 = new Quaternion();
/** What is still too much is taken off the hand; and of the turn between elbow and hand the forearm takes its half, as it does in an arm. `most`: degrees the forearm may roll in this picture. A palm asked to go on past the end of its roll waits there, and does not come round from the other side. */
export function settle(a: Arm, k: number, h: Hold, m: Memory, most: number) {
  hinge(a, k); q5.copy(a.hand); const tw = (q: Quaternion) => 2 * Math.atan2(q.x, q.w), up = tw(q1.copy(a.upper).invert().multiply(a.fore)); q1.copy(a.fore).invert().multiply(a.hand);
  { const v = v1.set(k, 0, 0).applyQuaternion(q2.copy(q1).invert()), b = Math.atan2(v.y, v.x * k) * D, l = Math.asin(clamp(-v.z, -1, 1)) * D, e = bent(b, l, h), ok = near(e, [-9, 1], 0.2); if (ok < e) { const y = ok / e / D, B = b * y, L = l * y, x = onto([k * Math.cos(L) * Math.cos(B), Math.cos(L) * Math.sin(B), -Math.sin(L)], [v.x, v.y, v.z]); q1.multiply(q2.set(x[0], x[1], x[2], x[3])); } }
  const r = (up + tw(q1)) * -k * D, want = m.roll + wrap((r - m.roll) / D) * D, to = m.roll + clamp(near(want, h.rolls, 9) - m.roll, -most, most); m.roll = clamp(to, h.rolls[0], h.rolls[1]); q1.premultiply(q2.setFromAxisAngle(X, wrap((m.roll - r) / D) * -k)); a.hand.copy(a.fore).multiply(q1);
  a.slip.copy(a.hand).invert().multiply(q5); const off = 2 * Math.acos(Math.min(1, Math.abs(a.slip.w))); if (off > SLIP) a.slip.slerp(q2.identity(), 1 - SLIP / off);
  const t = wrap(tw(q1)), keep = 0.7; if (Math.abs(t) > keep) a.fore.multiply(q2.setFromAxisAngle(X, t - Math.sign(t) * keep));
}
