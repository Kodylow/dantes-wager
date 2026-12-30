import { Quaternion, Vector3 } from 'three/webgpu';
import type { Motion } from '../../body/motion.ts';
import { B, P, Skel, type Pose } from '../../body/skel.ts';

/** What the arm that holds the sword can do (docs/MOTION.md), a little inside its limits: how far the forearm rolls from thumb up, how near its own line and how far from it the blade may lie, how much of its reach it may use. */
const ROLL = 1.35, NEAR = 0.36, FAR = 1.28, REACH = 0.93;
const S = new Vector3(), E = new Vector3(), W = new Vector3(), u = new Vector3(), a = new Vector3(), n = new Vector3(), b = new Vector3(), m = new Vector3(), palm = new Vector3(), t = new Vector3(), q = new Quaternion(), cl = (x: number, lo: number, hi: number) => x < lo ? lo : x > hi ? hi : x;
let k: Skel | null = null; const o: Pose = new Float32Array(P.N);
/** The right arm of a pose, seen from an upright chest, with the elbow swung out by `sw`: `a` runs along the forearm, `n` is the hinge of the elbow. */
function arm(v: Pose, sw: number) { k ??= new Skel(); o.fill(0); o[1] = 0.945; for (let i = 12; i < 24; i++) o[i] = v[i]; o[P.swiv[1]] = sw; o[33] = o[34] = 1; k.solve(o); S.copy(k.bones[B.arm[1]].position); E.copy(k.bones[B.fore[1]].position); W.copy(k.bones[B.hand[1]].position); u.copy(E).sub(S).normalize(); a.copy(W).sub(E).normalize(); n.crossVectors(u, a); if (n.lengthSq() < 1e-6) n.set(-1, 0, 0); n.normalize(); }
/** Radians the forearm is rolled from thumb up to lay the blade along `m`. */
function rolled() { palm.copy(m).multiplyScalar(-1).addScaledVector(a, m.dot(a)); if (palm.lengthSq() < 1e-5) return 0; palm.normalize(); t.crossVectors(palm, a).negate(); return Math.atan2(t.dot(S.crossVectors(a, n)), -t.dot(n)); }
/** Radians of roll, and between blade and forearm, in a pose as it stands. */
export function grip(v: Pose) { arm(v, v[P.swiv[1]]); b.set(v[30], v[31], v[32]).normalize(); const rev = a.dot(b) < -0.34; m.copy(b).multiplyScalar(rev ? -1 : 1); return { roll: rolled(), angle: Math.acos(cl(a.dot(m), -1, 1)), rev }; }
const STEP = 1 / 20, was = new Vector3(), best = new Vector3();
/** Of the ways to lay the blade with the elbow swung out by `sw`, the one an arm can hold that asks least of the drawing and lies nearest where it lay before. Leaves it in `m` and says what it costs. */
function lay(v: Pose, sw: number, before: boolean) {
  arm(v, sw); b.set(v[30], v[31], v[32]).normalize(); const rev = a.dot(b) < -0.34 ? -1 : 1, r = (m.copy(b).multiplyScalar(rev), rolled()), over = Math.abs(r) - ROLL, first = m.clone(); let c = 1e9;
  for (const to of over > 0 ? [ROLL, -ROLL] : [r]) { m.copy(first).applyQuaternion(q.setFromAxisAngle(a, r - to)); if (Math.abs(rolled() - to) > 0.02) m.copy(first).applyQuaternion(q.setFromAxisAngle(a, to - r)); const th = Math.acos(cl(a.dot(m), -1, 1)), near = cl(th, NEAR, FAR); if (Math.abs(near - th) > 1e-3) { t.crossVectors(a, m); if (t.lengthSq() > 1e-6) m.applyQuaternion(q.setFromAxisAngle(t.normalize(), near - th)); } m.multiplyScalar(rev); const x = m.angleTo(b) ** 2 + (before ? 1.6 * m.angleTo(was) ** 2 : 0); if (x < c) { c = x; best.copy(m); } }
  m.copy(best); return c;
}
/** Brings a motion within what his sword arm can do, twenty times a second of it: the hand no further than it reaches, the elbow where forearm and wrist have the least to do, and what is still too much the blade gives way. Hands are read on the chest, as `Motion` keeps them. */
export function fit(M: Motion): Motion {
  const T = M['t'], end = T[T.length - 1]; if (T.length < 2 || end < STEP || done.has(M)) return M; done.add(M); const n0 = Math.max(2, Math.ceil(end / STEP) + 1), at = Array.from({ length: n0 }, (_, i) => end * i / (n0 - 1)), V = at.map(x => { M['chan'](x, 0, M['s'].length); return M['s'].slice(); }); let had = 0, on = false;
  for (const v of V) {
    const own = v[P.swiv[1]]; arm(v, own); const L = (k!.upper + k!.fore) * REACH, r = t.set(v[15], v[16], v[17]).sub(S), l = r.length(); if (l > L) { r.multiplyScalar(L / l).add(S); v[15] = r.x; v[16] = r.y; v[17] = r.z; }
    if (v[P.two] > 0.5) { on = false; continue; } let low = 1e9, sw = own; for (let g = -1.2; g <= 2.4; g += 0.1) { const c = lay(v, g, on) + (g - own) ** 2 * 0.05 + (on ? (g - had) ** 2 * 0.25 : 0); if (c < low) { low = c; sw = g; } }
    lay(v, sw, on); was.copy(m); on = true; had = v[P.swiv[1]] = sw; v[30] = m.x; v[31] = m.y; v[32] = m.z;
  }
  M['t'] = at; M['v'] = V; M['m'] = V.map((v, i) => v.map((x, j) => { if (!i || i === V.length - 1) return 0; const h = at[1], p = (x - V[i - 1][j]) / h, s = (V[i + 1][j] - x) / h; return p * s <= 0 ? 0 : Math.sign(p) * Math.min(Math.abs(p + s) / 2, 3 * Math.min(Math.abs(p), Math.abs(s))); }));
  return M;
}
const done = new WeakSet<Motion>();
