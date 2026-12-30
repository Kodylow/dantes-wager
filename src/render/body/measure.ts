/** Holds any recorded motion against what a man does (man.ts): the checks every clip must pass. tests/motion.test.ts runs them, `node tools/motion.ts` prints them, and docs/MOTION.md says why.
 *  A clip here is anything that can say how each joint is turned at each picture, thirty a second or as many as it likes. */
import type { Book, Take } from './moves.ts';
import { between, chest, facing, head, hips, joints, QUICK, strains, type Joint, type Pose, type Quat } from './man.ts';

export interface Clip {
  id: string; /** Pictures. */ n: number; /** Pictures a second. */ fps: number; /** Names of the joints it turns. */ names: readonly string[]; pose(i: number): Pose;
  /** Toes in the world, 0 left and 1 right: x and z. */ toe?(i: number, foot: number): readonly [number, number];
  /** What bears weight: 1 and 2 the feet, 4 and 8 the hands. */ bears?(i: number): number;
  /** Metres a second over the ground. */ pace?: number; /** Pictures in one round, for one that goes round and round. */ round?: number;
}
export interface Fault { clip: string; /** Seconds in. */ at: number; what: string; /** How bad, as a share of what is allowed. */ by: number }
const none: Quat = [0, 0, 0, 1];
const worst = (f: Fault[]) => f.sort((a, b) => b.by - a.by);

/** Joints past what they can do. A bearing hand or foot is given a moment on either side to roll on and off. */
export function strained(c: Clip, spare = 1): Fault[] {
  const out: Fault[] = [], near = Math.round(c.fps * 0.27); for (let i = 0; i < c.n; i++) { let on = 0; for (let k = -near; k <= near; k++) on |= c.bears?.(Math.max(0, Math.min(c.n - 1, i + k))) ?? 0; for (const s of strains(c.pose(i), on, spare)) out.push({ clip: c.id, at: i / c.fps, what: `${s.side} ${s.joint} ${s.at.toFixed(0)}`.trim(), by: s.over }); } return worst(out);
}
const part = (n: string): keyof typeof QUICK | null => /ForeArm/.test(n) ? 'elbow' : /Arm|Shoulder/.test(n) ? 'arm' : /Hand$/.test(n) ? 'wrist' : /Leg/.test(n) ? 'thigh' : /Shin/.test(n) ? 'knee' : /Foot/.test(n) ? 'foot' : /Spine|Chest/.test(n) ? 'back' : /Neck|Head/.test(n) ? 'neck' : null;
/** Joints that turn faster than a man's between two pictures: a snap. */
export function snaps(c: Clip): Fault[] {
  const out: Fault[] = []; let was: Quat[] = []; for (let i = 0; i < c.n; i++) { const p = c.pose(i), now = c.names.map(n => p(n)); if (i) now.forEach((q, j) => { const k = part(c.names[j]), v = between(q, was[j]) * c.fps; if (k && v > QUICK[k]) out.push({ clip: c.id, at: i / c.fps, what: `${c.names[j]} ${v.toFixed(0)} degrees a second`, by: v / QUICK[k] }); }); was = now; } return worst(out);
}
/** How fast a foot goes over the ground while it bears weight: metres a second, on the whole. */
export function slide(c: Clip): number {
  if (!c.toe || !c.bears) return 0; let n = 0, s = 0; for (let i = 1; i < c.n; i++) for (const f of [0, 1]) if (c.bears(i) & c.bears(i - 1) & f + 1) { const a = c.toe(i, f), b = c.toe(i - 1, f); s += Math.hypot(a[0] - b[0], a[1] - b[1]) * c.fps; n++; } return n ? s / n : 0;
}
/** How badly one that goes round fails to close: the most any joint jumps from its last picture to its first beyond what it does from picture to picture elsewhere, in degrees. */
export function seam(c: Clip): number {
  const m = c.round ?? c.n - 1; let gap = 0; for (const n of c.names) { let usual = 0; for (let i = 1; i < m; i++) usual = Math.max(usual, between(c.pose(i)(n), c.pose(i - 1)(n))); gap = Math.max(gap, between(c.pose(m - 1)(n), c.pose(c.round ? m % c.n : 0)(n)) - usual); } return Math.max(0, gap);
}

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / (v.length || 1);
/** From the lowest to the highest, leaving out the odd picture. */ const span = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * 0.96))] - s[Math.floor(s.length * 0.04)]; };
/** 1 when two go together, -1 when they go against each other. */ const alike = (a: number[], b: number[]) => { const x = mean(a), y = mean(b); let s = 0, p = 0, q = 0; a.forEach((v, i) => { s += (v - x) * (b[i] - y); p += (v - x) ** 2; q += (b[i] - y) ** 2; }); return s / (Math.sqrt(p * q) || 1); };
export interface Going { pace: number; /** Steps a second. */ rate: number; /** Metres. */ step: number; down: number; lean: number; hips: number; chest: number; /** Hips against chest: -1 is each quite against the other. */ against: number; /** Degrees the chest and the head nod in a stride, and the head turns. */ nods: number; headNods: number; headTurns: number }
/** How he goes, over a take at one steady pace. */
export function going(c: Clip): Going {
  const P = Array.from({ length: c.n }, (_, i) => c.pose(i)), on = (i: number, f: number) => (c.bears?.(i) ?? 0) & f + 1 ? 1 : 0, lands: number[] = [], down: number[] = []; for (let i = 0; i < c.n; i++) for (const f of [0, 1]) { down.push(on(i, f)); if (i && on(i, f) && !on(i - 1, f)) lands.push(i); } lands.sort((a, b) => a - b);
  const rate = (lands.length - 1) / ((lands[lands.length - 1] - lands[0]) / c.fps), H = P.map(hips), C = P.map(facing), ch = P.map(chest), hd = P.map(head), pace = c.pace ?? 0;
  return { pace, rate, step: pace / rate, down: mean(down), lean: mean(ch.map(x => x[0])), hips: span(H), chest: span(C), against: alike(H, C), nods: span(ch.map(x => x[0])), headNods: span(hd.map(x => x[0])), headTurns: span(hd.map(x => x[1])) };
}
/** When each part of an arm, or of a blow, is at its fastest between two moments, in seconds: hips, chest, shoulder, elbow, wrist. In a blow each should come after the one before. */
export function order(c: Clip, side: 'Left' | 'Right', from = 0, to = c.n / c.fps): Record<'hips' | 'chest' | 'shoulder' | 'elbow' | 'wrist', number> {
  const top = { hips: [0, 0], chest: [0, 0], shoulder: [0, 0], elbow: [0, 0], wrist: [0, 0] }; for (let i = Math.max(1, Math.round(from * c.fps)); i < Math.min(c.n, to * c.fps); i++) {
    const a = c.pose(i - 1), b = c.pose(i), see = (k: keyof typeof top, v: number) => { if (v > top[k][0]) top[k] = [v, (i - 0.5) / c.fps]; }, j = (p: Pose, n: Joint) => joints(p).find(x => x.joint === n && x.side === side.toLowerCase())!.at;
    see('hips', Math.abs(hips(b) - hips(a))); see('chest', Math.abs(facing(b) - facing(a))); see('shoulder', between(b(side + 'Arm'), a(side + 'Arm'))); see('elbow', Math.abs(j(b, 'elbow bends') - j(a, 'elbow bends'))); see('wrist', Math.abs(j(b, 'wrist bends') - j(a, 'wrist bends')) + Math.abs(j(b, 'wrist leans') - j(a, 'wrist leans')));
  } return { hips: top.hips[1], chest: top.chest[1], shoulder: top.shoulder[1], elbow: top.elbow[1], wrist: top.wrist[1] };
}

/** A take of the book of movement, as a clip. */
export function clipOf(B: Book, c: Take): Clip {
  const J = B.joints.length, at = new Map(B.joints.map((n, i) => [n, i])), P = B.path, T = B.toes, f = (i: number) => c.at + i; let far = 0; for (let i = 1; i < c.n; i++) far += Math.hypot(P[f(i) * 6] - P[f(i - 1) * 6], P[f(i) * 6 + 1] - P[f(i - 1) * 6 + 1]);
  return { id: `${c.id} ${c.set}`, n: c.n, fps: 30, names: B.joints, round: c.loop, pace: far / (c.n - 1) * 30, bears: i => B.feet[f(i)], pose: i => n => { const j = at.get(n); if (j === undefined) return none; const o = (f(i) * J + j) * 4, q = [B.turn[o] / 32767, B.turn[o + 1] / 32767, B.turn[o + 2] / 32767, B.turn[o + 3] / 32767], l = Math.hypot(...q); return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; },
    toe: (i, h) => { const p = f(i) * 6, t = p + h * 3, s = Math.sin(P[p + 2]), k = Math.cos(P[p + 2]); return [P[p] + T[t] * k + T[t + 2] * s, P[p + 1] - T[t] * s + T[t + 2] * k]; } };
}
