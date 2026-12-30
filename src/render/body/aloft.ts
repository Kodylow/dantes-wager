/** A man with nothing under him: carried by a wind, thrown out of it, or falling on somebody. The body is written upright and in its own space, and the whole of it is then turned about the hips by `q`,
 *  so that a roll or a somersault never goes through the limbs. Every part hangs on a spring in the air that goes past it: it is late into a turn, swings over, and is shaken by gusts.
 *  Recorded takes were tried first (tools/assets/moves.py, `fly-` and `fall-`): off the ground, the model bends its men towards a floor. */
import { Quaternion, Vector3 } from 'three/webgpu';
import { attach, clamp, ease, mix, REST, write } from './anim.ts';
import { P, type Pose, type Skel } from './skel.ts';

export interface Air {
  /** Metres a second in the frame he faces: right, up, back. */ x: number; y: number; z: number;
  /** -1 to 1: how hard he leans to his left or right. */ lean: number;
  /** Folded up to go faster. */ tuck: boolean; /** Borne up by his own cloak. */ wings?: boolean; /** Thrown out: seconds left, 0 for not. */ fling: number; /** Falling on a man, blade first. */ stoop: boolean; /** Metres to the floor, if one is near. */ floor: number;
  /** Which way is down for him. Unset: down. Turned round, he turns about his hips to follow it (Dis). */ down?: Vector3;
}
const TAU = Math.PI * 2, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), a = new Vector3(), b = new Quaternion(), c = new Quaternion();
class Spring { x = 0; v = 0; to(goal: number, w: number, z: number, dt: number) { const n = Math.max(1, Math.ceil(dt * w / 0.25)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((goal - this.x) * w * w - 2 * z * w * this.v) * h; this.x += this.v * h; } return this.x; } set(x: number) { this.x = x; this.v = 0; } }
/** Where hands and feet are, for a man arched on the wind, one folded like an arrow, one thrown and one coming down with the sword over his head. Left hand, right hand, left foot, right foot. */
type Shape = { at: number[]; chest: number; head: number; toe: number; curl: number };
const ARCH: Shape = { at: [-0.62, 1.6, 0.16, 0.6, 1.56, 0.2, -0.2, 0.2, 0.36, 0.24, 0.27, 0.42], chest: 0.34, head: 0.5, toe: 1.25, curl: 0.1 };
const ARROW: Shape = { at: [-0.3, 0.86, 0.2, 0.3, 0.84, 0.22, -0.07, 0.09, 0.06, 0.08, 0.13, 0.12], chest: 0.05, head: 0.42, toe: 1.35, curl: 0.55 };
const THROWN: Shape = { at: [-0.66, 1.72, -0.06, 0.6, 1.5, 0.3, -0.14, 0.52, -0.3, 0.18, 0.2, 0.46], chest: 0.2, head: 0.24, toe: 0.9, curl: 0.12 };
const LANDS: Shape = { at: [-0.56, 1.46, -0.2, 0.52, 1.3, 0.16, -0.13, 0.3, -0.24, 0.15, 0.2, 0.06], chest: -0.16, head: -0.05, toe: 0.2, curl: 0.2 };
/** The cloak spread between his fists, out and a little up, and his legs close behind him. */
const WINGS: Shape = { at: [-0.86, 1.52, 0.1, 0.86, 1.52, 0.1, -0.09, 0.1, 0.3, 0.09, 0.08, 0.34], chest: 0.3, head: 0.55, toe: 1.3, curl: 0.95 };
/** On the chain, his right fist over his head: legs reaching ahead of him on the way up, and trailing on the way down. */
const REACHES: Shape = { at: [-0.5, 1.12, -0.34, 0.1, 2.02, -0.06, -0.1, 0.34, -0.62, 0.12, 0.2, -0.46], chest: 0.14, head: -0.2, toe: 0.9, curl: 0.45 };
const TRAILS: Shape = { at: [-0.6, 1.24, 0.24, 0.1, 2.02, -0.06, -0.12, 0.2, 0.44, 0.1, 0.34, 0.2], chest: 0.3, head: 0.3, toe: 1.2, curl: 0.45 };
const UPWARD: Shape = { at: [-0.24, 0.96, 0.18, 0.1, 2.04, -0.08, -0.07, 0.06, 0.14, 0.09, 0.34, -0.06], chest: 0.2, head: 0.42, toe: 1.3, curl: 0.6 };
/** Down a slope: on the bent right leg, the left one out ahead of him with its heel in the rubble, his left hand forward for his balance and the right behind him, with the sword trailing. */
const SLED: Shape = { at: [-0.56, 1.0, -0.5, 0.62, 0.62, 0.42, -0.1, 0.1, -0.88, 0.17, 0.07, -0.3], chest: 0.06, head: -0.34, toe: -0.35, curl: 0.35 };
/** The leap of faith: the arms swept back as he drives off the lip, a cross in the air, folded to go over, flung out on his back in the heap, and up on one hand. */
const DRIVE: Shape = { at: [-0.42, 0.98, 0.5, 0.42, 0.98, 0.5, -0.09, 0.4, -0.16, 0.1, -0.02, 0.3], chest: 0.12, head: 0.3, toe: 1.0, curl: 0.35 };
const SWAN: Shape = { at: [-0.87, 1.5, 0.12, 0.87, 1.5, 0.12, -0.05, 0.0, 0.2, 0.08, 0.02, 0.15], chest: 0.38, head: 0.42, toe: 1.35, curl: 0.04 };
const BALL: Shape = { at: [-0.22, 0.74, -0.42, 0.22, 0.74, -0.42, -0.1, 0.5, -0.32, 0.1, 0.5, -0.28], chest: -0.72, head: -0.5, toe: 0.3, curl: 0.6 };
const LAID: Shape = { at: [-0.84, 1.36, -0.06, 0.82, 1.48, -0.02, -0.17, 0.1, -0.1, 0.16, 0.26, -0.3], chest: -0.1, head: -0.3, toe: 0.5, curl: 0.25 };
const RISES: Shape = { at: [-0.4, 0.66, 0.26, 0.34, 1.0, -0.4, -0.14, 0.34, -0.3, 0.13, 0.12, 0.05], chest: -0.4, head: -0.05, toe: 0.2, curl: 0.3 };
/** Where he is in it. `t` and `dur`: seconds into the fall and all of it; `path`: how steeply he goes down, radians. `nest`: seconds in the heap, `up`: 0 to 1 getting out, `tumble`: 1 to 0 rolling out of it. */
export interface Faith { t: number; dur: number; turn: number; path: number; nest: number; up: number; tumble: number; rolls: boolean }
const FLAT = -4.45;
export class Aloft {
  /** Metres his hips are lower than they stand. */ low = 0; private made = [0, 0, 0, 0, 0];
  private along = new Vector3(0, 1, 0); private sway = 0.5;
  /** Hung from the chain. `up`: from him to the ring, in the frame he faces; `v`: metres a second the same way. The whole of him lines up with the chain, a little late, and his legs swing through ahead of him or are left behind. */
  hang(k: Skel, o: Pose, up: { x: number; y: number; z: number }, v: { x: number; y: number; z: number }, pull: boolean, dt: number) {
    const cold = this.on === 0; this.on = 1; this.low = 0; this.t += dt; a.set(up.x, up.y, up.z).normalize(); if (cold) this.along.set(0, 1, 0); this.along.lerp(a, 1 - Math.exp(-dt * 13)).normalize(); this.q.setFromUnitVectors(Y, this.along);
    /* Going backwards, up is where his legs hang behind him. */ const rises = clamp(0.5 + v.y / 9 * (v.z > 0.5 ? -1 : 1)); this.sway += (rises - this.sway) * (1 - Math.exp(-dt * 6)); const u = ease(this.sway), T = (f: (s: Shape) => number) => pull ? f(UPWARD) : mix(f(TRAILS), f(REACHES), u), sp = Math.hypot(v.x, v.y, v.z);
    write(o, REST); o[P.ch] = T(s => s.chest); o[P.hd] = T(s => s.head); o[P.ch + 2] = -0.16; o[P.curl[0]] = T(s => s.curl); o[P.curl[1]] = 0.95;
    for (let i = 0; i < 12; i++) { const n = Math.floor(i / 3), s = this.limb[i], grip = n === 1, j = i % 3, f = 5.1 + n * 1.3 + j * 0.7, w = T(q => q.at[i]) + (grip ? 0 : Math.sin(this.t * f * 1.7 + i * 2.4) * 0.02 * clamp(sp / 12)); if (cold) s.set(w); else s.to(w, grip ? 26 : 10, 0.6, dt); o[(n < 2 ? P.hand[n] : P.foot[n - 2]) + j] = s.x; }
    for (let i = 0; i < 2; i++) { o[P.fpitch[i]] = T(s => s.toe); o[P.splay[i]] = 0; } o[P.blade] = 0.16; o[P.blade + 1] = -0.98; o[P.blade + 2] = -0.08; attach(k, o, 3, true); this.cold = true; return o;
  }
  /** Down a slope of `grade` on his back foot, `lean`ing into a turn; the stone shakes him the more the faster he goes. */
  slide(k: Skel, o: Pose, A: { grade: number; lean: number; sp: number; t: number }, dt: number) {
    const cold = this.on === 0; this.on = 1; this.t += dt; const lie = -Math.atan(A.grade) * 0.92, sit = cold ? 0.15 : ease(A.t / 0.2), shake = clamp(A.sp / 14); if (cold) { this.pitch.set(lie * 0.3); this.bank.set(0); }
    this.pitch.to(lie, 12, 0.8, dt); this.bank.to(-A.lean * 0.42, 9, 0.7, dt); this.q.setFromAxisAngle(Z, this.bank.x).multiply(b.setFromAxisAngle(X, this.pitch.x)); this.low = 0.57 * sit;
    write(o, REST); const jar = (Math.sin(this.t * 41) * 0.5 + Math.sin(this.t * 67) * 0.5) * 0.014 * shake; o[P.pr] = 0.52 * sit; o[P.pr + 1] = -0.32 * sit; o[P.ch] = SLED.chest + jar; o[P.ch + 1] = 0.2 * sit - A.lean * 0.2; o[P.hd] = SLED.head; o[P.hd + 1] = 0.12 * sit + A.lean * 0.3; o[P.curl[0]] = SLED.curl; o[P.curl[1]] = 0.95;
    for (let i = 0; i < 12; i++) { const n = Math.floor(i / 3), s = this.limb[i], hand = n < 2, j = i % 3, steer = hand && j === 1 ? A.lean * (n ? 0.22 : -0.22) : 0, gust = hand ? Math.sin(this.t * (6 + n * 1.7 + j) + i * 2.4) * 0.03 * shake : j === 1 ? Math.abs(jar) * 1.4 : 0, w = SLED.at[i] + gust + steer; if (cold) s.set(w); else s.to(w, hand ? 15 : 20, 0.65, dt); o[(hand ? P.hand[n] : P.foot[n - 2]) + j] = s.x; }
    o[P.fpitch[0]] = SLED.toe; o[P.fpitch[1]] = 0.5; o[P.splay[0]] = o[P.splay[1]] = 0; o[P.blade] = 0.3; o[P.blade + 1] = -0.3; o[P.blade + 2] = 0.9; attach(k, o, 3, true); o[P.pel + 1] = 0.95 - this.low + jar; this.cold = true; return o;
  }
  /** Gliding on the ice: low and forward, his weight going from one foot to the other while the free one pushes out behind him and comes home, his arms against his legs. `brake`: turned side on, with the sword in the ice. */
  skate(k: Skel, o: Pose, A: { sp: number; lean: number; stride: number; brake: number }, dt: number) {
    const cold = this.on === 0; this.on = 1; this.t += dt; const deep = ease((A.sp - 4) / 5), B = ease(A.brake), go = deep * (1 - B), turn = A.stride / 12.5 * TAU, push = [Math.max(0, Math.sin(turn)), Math.max(0, -Math.sin(turn))], home = [Math.cos(turn) < 0 ? push[0] : 0, Math.cos(turn) > 0 ? push[1] : 0]; if (cold) { this.pitch.set(0); this.bank.set(0); this.shape = [0, 0, 0, 0]; }
    this.bank.to(-A.lean * 0.5 * (1 - B), 9, 0.7, dt); this.pitch.to(0.24 * B, 10, 0.8, dt); this.q.setFromAxisAngle(Z, this.bank.x).multiply(b.setFromAxisAngle(X, this.pitch.x)); this.low = 0.12 * deep + 0.12 * B;
    write(o, REST); const over = push[1] - push[0]; o[P.pel] = -over * 0.09 * go; o[P.pr] = -0.42 * go; o[P.pr + 1] = -1.05 * B - over * 0.16 * go; o[P.pr + 2] = over * 0.08 * go; o[P.ch] = -0.26 * go - 0.12 * B; o[P.ch + 1] = over * 0.34 * go + 0.25 * B; o[P.hd] = 0.5 * go; o[P.hd + 1] = 0.75 * B - A.lean * 0.3; o[P.curl[0]] = 0.4; o[P.curl[1]] = 0.95;
    const at = [0, 1].flatMap(i => { const s = i ? 1 : -1, w = i ? push[0] : push[1]; /* The arm goes forward with the other leg's push. */ return [mix(s * 0.42, i ? 0.42 : -0.5, B), mix(0.98 + 0.16 * w * go, i ? 0.72 : 1.18, B), mix(0.12 - 0.62 * w * go, i ? -0.42 : 0.1, B)]; }).concat([0, 1].flatMap(i => { const s = i ? 1 : -1, u = push[i] * go, h = home[i] * go; return [mix(s * (0.09 + 0.4 * u), i ? 0.3 : -0.26, B), 0.05 + 0.16 * Math.sin(Math.PI * Math.min(1, h)) * (h > 0 ? 1 : 0), mix(-0.12 + 0.7 * u, i ? 0.22 : -0.34, B)]; }));
    for (let i = 0; i < 12; i++) { const n = Math.floor(i / 3), s = this.limb[i], hand = n < 2; if (cold) s.set(at[i]); else s.to(at[i], hand ? 13 : 26, 0.75, dt); o[(hand ? P.hand[n] : P.foot[n - 2]) + i % 3] = s.x; }
    for (let i = 0; i < 2; i++) { o[P.fpitch[i]] = 0.5 * push[i] * go; o[P.fyaw[i]] = (i ? -1 : 1) * 0.5 * push[i] * go - 1.1 * B; o[P.splay[i]] = 0; } o[P.blade] = mix(0.16, -0.05, B); o[P.blade + 1] = mix(-0.6, -0.93, B); o[P.blade + 2] = mix(0.78, -0.36, B); attach(k, o, 3, true); o[P.pel + 1] = 0.95 - this.low; this.cold = true; return o;
  }
  /** The whole of a leap of faith, on time to the tick, since where and when he lands is known. */
  faith(k: Skel, o: Pose, F: Faith, dt: number) {
    const cold = this.on === 0; this.on = 1; this.t += dt; const deep = 0.6, m = this.made, e = 1 - Math.exp(-dt * 11);
    let goal: number[], tip: number, low: number; const falling = !F.nest && !F.up && !F.tumble;
    if (falling) {
      // Off the lip, over it, down the line he falls along with his face to the ground, and over at the last.
      const last = clamp((F.t - (F.dur - F.turn)) / F.turn), over = last * last * (3 - 2 * last), lie = Math.max(-2.75, -Math.PI / 2 + F.path + 0.18), off = ease(F.t / 0.5), hang = mix(-0.32 * ease(F.t / 0.14), lie, off * ease((F.t - 0.1) / 0.62));
      tip = mix(hang, FLAT, over); low = deep * ease((last - 0.55) / 0.45); const drive = 1 - ease((F.t - 0.1) / 0.16), ball = Math.sin(Math.PI * clamp(last * 1.12)) ** 0.7, laid = ease((last - 0.62) / 0.38); goal = [drive, Math.max(0, 1 - drive - ball - laid), ball, laid * (F.rolls ? 0.25 : 1), 0]; if (F.rolls) goal[2] = Math.max(goal[2], laid);
    } else if (F.tumble) { const u = 1 - F.tumble, s = ease(u); tip = mix(FLAT, -TAU, s); low = mix(deep, 0, ease(u * 1.1 - 0.1)) + 0.1 * Math.sin(Math.PI * u); goal = [0, 0, 1 - ease((u - 0.55) / 0.45), 0, ease((u - 0.45) / 0.4)]; }
    else if (F.up) { const u = F.up; tip = mix(FLAT, -TAU, ease(u * 1.35)); low = mix(deep, 0, ease((u - 0.25) / 0.75)); goal = [0, 0, 0, 1 - ease(u / 0.35), ease(u / 0.35)]; }
    // The heap takes him in, gives, and bears him up again; then he only breathes.
    else { const n = F.nest; tip = FLAT + 0.12 * Math.exp(-n * 5) * Math.sin(n * 13); low = deep + 0.3 * Math.exp(-n * 5.5) * Math.sin(Math.min(Math.PI * 3, n * 11)) - 0.008 * Math.sin(n * 2.2); goal = [0, 0, 0, 1, 0]; }
    const sum = goal.reduce((a, b) => a + b, 0) || 1; goal.forEach((g, i) => { m[i] = cold ? g / sum : m[i] + (g / sum - m[i]) * e * (i === 2 ? 1.6 : 1); }); this.low = low;
    this.q.setFromAxisAngle(X, tip); const S = [DRIVE, SWAN, BALL, LAID, RISES], T = (f: (s: Shape) => number) => S.reduce((n, s, i) => n + f(s) * m[i], 0) / (m.reduce((a, b) => a + b, 0) || 1), wild = m[1] * clamp((F.t - 0.3) / 1.2);
    write(o, REST); o[P.ch] = T(s => s.chest); o[P.hd] = T(s => s.head); o[P.curl[0]] = o[P.curl[1]] = T(s => s.curl);
    for (let i = 0; i < 12; i++) { const n = Math.floor(i / 3), s = this.limb[i], hand = n < 2, j = i % 3, f = 5.1 + n * 1.3 + j * 0.7, gust = (Math.sin(this.t * f * 2.1 + i * 2.4) * 0.6 + Math.sin(this.t * f * 3.7 + i) * 0.4) * wild * (hand ? 0.03 : 0.04), w = T(q => q.at[i]) + gust; if (cold) s.set(w); else s.to(w, hand ? 17 : 14, 0.62, dt); o[(hand ? P.hand[n] : P.foot[n - 2]) + j] = s.x; }
    for (let i = 0; i < 2; i++) { o[P.fpitch[i]] = T(s => s.toe); o[P.splay[i]] = 0; } o[P.blade] = 0.16; o[P.blade + 1] = -0.98; o[P.blade + 2] = -0.08; attach(k, o, 3, true); o[P.pel + 1] = 0.95 - low; this.cold = true; return o;
  }
  /** How the whole of him is turned about his hips, in the frame he faces. */ readonly q = new Quaternion(); /** 0 when he is only standing. */ on = 0;
  private pitch = new Spring(); private bank = new Spring(); private limb = Array.from({ length: 12 }, () => new Spring()); private twist = new Spring(); private shape = [0, 0, 0, 0]; private was = { x: 0, y: 0, z: 0 };
  private rolls = 0; private turned = 0; private t = 0; private cold = true; private had = { tuck: false, fling: false };
  /** He goes over once about the way he flies: 1 to the right, -1 to the left. */ spin(way: number) { if (Math.abs(this.rolls - this.turned) < 2) this.rolls += Math.sign(way) * TAU; }
  /** Down again: whatever turn is left dies away as he finds his feet. */
  rest(dt: number) { if (!this.on) return this.q; this.low = 0; this.on = Math.max(0, this.on - dt / 0.16); this.q.slerp(b.identity(), 1 - Math.exp(-dt * 26)); if (!this.on) { this.q.identity(); this.cold = true; } return this.q; }
  step(k: Skel, o: Pose, A: Air, dt: number) {
    const h = Math.hypot(A.x, A.z), sp = Math.hypot(h, A.y), first = this.cold; if (first) { this.cold = false; this.pitch.set(0); this.bank.set(0); this.twist.set(0); this.rolls = this.turned = 0; this.shape = [0, 0, 1, 0]; this.was = { x: A.x, y: A.y, z: A.z }; this.had.tuck = A.tuck; this.had.fling = A.fling > 0; } this.on = 1; this.t += dt;
    // What he does with it: folding up and being thrown out of a race are done with a roll.
    if (A.tuck && !this.had.tuck && Math.abs(A.lean) > 0.25) this.spin(A.lean); if (A.fling > 0 && !this.had.fling && this.shape[1] > 0.6) this.spin(A.lean || 1); this.had.tuck = A.tuck; this.had.fling = A.fling > 0;
    const ax = dt > 0 ? (A.x - this.was.x) / dt : 0, ay = dt > 0 ? (A.y - this.was.y) / dt : 0, az = dt > 0 ? (A.z - this.was.z) / dt : 0; this.was = { x: A.x, y: A.y, z: A.z }; if (Math.abs(ax) > 90 && Math.abs(A.x) > 7.5 && !A.stoop && !A.fling) this.spin(ax);
    // Which way he lies: along the way he goes, a little head up; thrown, he comes over from lying to standing as he begins to fall; on somebody, headlong, with his feet round again at the last.
    const path = Math.atan2(A.y, Math.max(0.5, h)), near = A.stoop ? ease((3.6 - A.floor) / 2.6) : 0, falls = A.fling > 0 || !A.tuck && !A.stoop && A.lean === 0 && this.shape[2] > 0.5 ? ease((2 - A.y) / 9) : 0, lie = -Math.PI / 2 + path;
    const want = A.stoop ? mix(Math.max(-2.3, lie + 0.25), -0.25, near) : A.fling > 0 ? mix(-0.95, -0.12, falls) : lie + (A.tuck ? 0.06 : 0.2), goal = [0, 0, 0, 0]; goal[A.stoop ? 3 : A.fling > 0 ? 2 : A.tuck ? 1 : 0] = 1; const e = 1 - Math.exp(-dt * (A.stoop ? 16 : 8)); goal.forEach((g, i) => { this.shape[i] += (g - this.shape[i]) * e; });
    const turn = clamp(this.rolls - this.turned, -1e9, 1e9), rate = 9.5; if (Math.abs(turn) > 0.001) { const f = Math.min(1, Math.abs(turn) / 1.4, 0.35 + Math.abs(TAU - Math.abs(turn)) / 1.2); this.turned += Math.sign(turn) * Math.min(Math.abs(turn), rate * Math.max(0.12, f) * dt); }
    this.pitch.to(want, A.stoop ? 13 : 7, 0.8, dt); this.bank.to(clamp(A.lean, -1, 1) * -0.95 - clamp(ax * 0.012, -0.35, 0.35), 7.5, 0.62, dt); this.twist.to(clamp(-A.lean, -1, 1) * 0.28, 9, 0.6, dt);
    this.q.setFromAxisAngle(Z, this.bank.x).multiply(b.setFromAxisAngle(X, this.pitch.x)).multiply(c.setFromAxisAngle(Y, -this.turned)); if (A.down) { a.copy(A.down).negate().normalize(); this.q.premultiply(b.setFromUnitVectors(Y, a)); }
    // The limbs.
    const [fl, tk, th, st] = this.shape, land = ease(falls * 1.3 - 0.3), T = (f: (s: Shape) => number) => fl * f(A.wings ? WINGS : ARCH) + tk * f(ARROW) + th * mix(f(THROWN), f(LANDS), land) + st * f(LANDS), wild = clamp(sp / 16) * (1 - 0.72 * tk), pull = a.set(ax, ay, az).clampLength(0, 45).applyQuaternion(b.copy(this.q).invert());
    write(o, REST); o[P.pel + 1] = 0.95; o[P.ch] = T(s => s.chest); o[P.ch + 1] = this.twist.x; o[P.hd] = T(s => s.head); o[P.hd + 1] = -A.lean * 0.45 * (1 - tk); o[P.curl[0]] = o[P.curl[1]] = T(s => s.curl);
    for (let i = 0; i < 12; i++) {
      const n = Math.floor(i / 3), s = this.limb[i], hand = n < 2, j = i % 3, f = 5.1 + n * 1.3 + j * 0.7, gust = (Math.sin(this.t * f * 2.1 + i * 2.4) * 0.6 + Math.sin(this.t * f * 3.7 + i) * 0.4) * wild * (hand ? 0.034 : 0.045), lag = -(j === 0 ? pull.x : j === 1 ? pull.y : pull.z) * (hand ? 0.0042 : 0.0055);
      // Leaning, the arm on the inside of the turn goes down and back, and the other reaches out over it.
      const steer = n === 0 && j === 1 ? -A.lean * 0.16 : n === 1 && j === 1 ? A.lean * 0.16 : n === 0 && j === 2 ? Math.max(0, -A.lean) * 0.2 : n === 1 && j === 2 ? Math.max(0, A.lean) * 0.2 : 0; const w = T(q => q.at[i]) + gust + lag + steer * (1 - tk); if (first) s.set(w); else s.to(w, hand ? 15 : 12, 0.5, dt); o[(hand ? P.hand[n] : P.foot[n - 2]) + j] = s.x;
    }
    for (let i = 0; i < 2; i++) { o[P.fpitch[i]] = T(s => s.toe); o[P.splay[i]] = 0; } o[P.blade] = 0.16; o[P.blade + 1] = -0.98; o[P.blade + 2] = -0.08; attach(k, o, 3, true); return o;
  }
}
