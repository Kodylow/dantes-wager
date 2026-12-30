/** Carries Dante over the ground on recorded motion: many times a second it asks the search which moment of the book is most like the one on show and leads where the player wants to go, and passes over into it with his feet where they are.
 *  The sim moves at once and he can't: his body is let run a little behind it and a little beside it, and is drawn in again while he moves, so that a start pushes off, a stop is slid into and a turn is planted.
 *  Moves the sim lays out from end to end (a dodge, a vault, a climb, the air) are takes laid along its own time. No three.js here. */
import { ask, wrap, type Kit, type Search, type Take } from './moves.ts';

export interface Trip {
  st: 'ground' | 'dodge' | 'air' | 'move' | 'climb' | 'wall'; /** Seconds in this state. */ t: number;
  /** Where the sim has him, and which way he faces. */ x: number; y: number; z: number; yaw: number; vx: number; vy: number; vz: number;
  kit: Kit; /** He faces a foe and does not turn with his steps. */ held: boolean; /** 0 to 1 through a move with an end, and what it is. */ u: number; kind: string; /** How fast he came down. */ fell: number; /** The air is dashed through. */ dash: boolean; /** He has come to a place to pray in, and nothing is asked of him. */ kneel?: boolean;
  /** What threw him up when it wasn't the ground, and, on a wall, which side of him it is: 1 right, -1 left, 0 ahead. */ soar: '' | 'leap' | 'kick'; side: number;
  /** The lip he goes over, or where the wall he is on lies and how high it goes: a point on it and the way into it. */ edge: { x: number; y: number; z: number; fx: number; fz: number } | null;
}
/** Off the ground he is drawn in to where the sim has him by the time he lands. */
const FAR = 0.5, NEAR = 0.24, DODGE = 0.42;
export class Mover {
  readonly s: Search; /** The take on show and how far into it, in pictures. */ take: Take; at = 0; /** Where the drawn path is in the world, and its heading. */ x = 0; z = 0; yaw = 0;
  /** Set for one frame when another moment was gone over to: seconds to pass over in, 0 for none. */ span = 0; /** What was on show. */ was: { take: Take; at: number } | null = null;
  /** Pictures a second. */ rate = 1; live = false; private since = 0; private hold = 0; private st = ''; private kind = ''; private vx = 0; private vz = 0; private spin = 0; private face = 0; private want = new Float32Array(12); private a: [number, number, number] = [0, 0, 0]; private b: [number, number, number] = [0, 0, 0]; private used = new Map<string, number>(); private n = 0; private vy0 = 7.6; private px = 0; private py = 0; private pz = 0; private low = 0; private was0 = 0; private dashed = false; private still = 0;
  constructor(s: Search) { this.s = s; this.take = s.book.clips.find(c => c.kind === 'idle') ?? s.book.clips[0]; }
  /** The picture on show. */
  get f() { return this.take.at + Math.min(this.take.n - 1, Math.max(0, Math.round(this.at))); }
  /** After a teleport, or when something else had his body. `facing` and place are the sim's. */
  begin(t: Trip) { this.live = false; this.x = t.x; this.z = t.z; this.yaw = t.yaw; this.st = ''; }
  /** The floor he is on has moved, and he with it. */
  borne(x: number, y: number, z: number) { this.x += x; this.z += z; this.px += x; this.py += y; this.pz += z; }
  private toes(f: number, x: number, z: number, yaw: number, foot: number): [number, number] { const T = this.s.book.toes, o = f * 6 + foot * 3, s = Math.sin(yaw), c = Math.cos(yaw); return [x + T[o] * c + T[o + 2] * s, z - T[o] * s + T[o + 2] * c]; }
  /** Where a foot's toes are in the world now, between two pictures as he is: at a sprint half a picture is ten centimetres of ground. */
  toe(foot: number): [number, number] { const T = this.s.book.toes, i = Math.max(0, Math.min(this.take.n - 1, this.at)), a = Math.floor(i), b = Math.min(this.take.n - 1, a + 1), u = i - a, o = (this.take.at + a) * 6 + foot * 3, q = (this.take.at + b) * 6 + foot * 3, lx = T[o] + (T[q] - T[o]) * u, lz = T[o + 2] + (T[q + 2] - T[o + 2]) * u, s = Math.sin(this.yaw), c = Math.cos(this.yaw); return [this.x + lx * c + lz * s, this.z - lx * s + lz * c]; }
  private hipsAt(f: number, x: number, z: number, yaw: number): [number, number] { const P = this.s.book.path, o = f * 6, s = Math.sin(yaw), c = Math.cos(yaw); return [x + P[o + 3] * c + P[o + 5] * s, z - P[o + 3] * s + P[o + 5] * c]; }
  /** Goes over to another moment. What bears weight stays where it is in the world; with both feet in the air, the hips do. */
  private go(f: number, span: number, near = true) {
    const had = this.f, live = this.live, stood = [this.toe(0), this.toe(1)]; this.was = { take: this.take, at: this.at }; this.take = this.s.book.clips[this.s.of[f]]; this.at = f - this.take.at; this.span = span; this.since = 0; if (!near || !live) return;
    const on = this.s.book.feet[f], old = this.s.book.feet[had] & on, foot = old & 1 ? 0 : old & 2 ? 1 : on & 1 ? 0 : on & 2 ? 1 : -1, was = foot < 0 ? this.hipsAt(had, this.x, this.z, this.yaw) : stood[foot], now = foot < 0 ? this.hipsAt(f, this.x, this.z, this.yaw) : this.toes(f, this.x, this.z, this.yaw, foot); this.x += was[0] - now[0]; this.z += was[1] - now[1];
  }
  /** The takes of these kinds whose first moment is most like him now, one after another in turn. */
  private choose(kinds: readonly string[], kit: Kit | null, from: (c: Take) => number): number {
    let best = -1, cost = Infinity; for (const c of this.s.book.clips) { if (!kinds.includes(c.kind) || kit && c.set !== kit) continue; const f = c.at + Math.min(c.n - 1, Math.round(from(c) * 30)), w = this.s.apart(this.f, f) + (this.used.has(c.id) ? 14 / (1 + this.n - this.used.get(c.id)!) : 0); if (w < cost) { cost = w; best = f; } }
    if (best >= 0) this.used.set(this.s.book.clips[this.s.of[best]].id, this.n++); return best;
  }
  /** Runs the take on, and the path under him with it. */
  private run(dt: number, rate: number) {
    const i = this.at, j = i + dt * 30 * rate, s = this.s; s.way(this.take, 0, this.a); this.path(i, this.a); this.path(j, this.b); const dx = this.b[0] - this.a[0], dz = this.b[1] - this.a[1], d = this.yaw - this.a[2], c = Math.cos(d), q = Math.sin(d); this.x += dx * c + dz * q; this.z += -dx * q + dz * c; this.yaw = wrap(this.yaw + this.b[2] - this.a[2]); this.at = Math.min(j, this.take.n - 1); const o = this.take.loop; if (o && this.at > this.take.n - 12) this.at -= o * Math.floor((this.at - 6) / o);
  }
  private path(i: number, o: [number, number, number]) { const k = Math.floor(i), u = i - k; this.s.way(this.take, k, o); if (u > 0) { const x = o[0], z = o[1], y = o[2]; this.s.way(this.take, k + 1, o); o[0] = x + (o[0] - x) * u; o[1] = z + (o[1] - z) * u; o[2] = y + (o[2] - y) * u; } return o; }
  /** Draws him in to where the sim has him: `k` of the way a second, and never further off than `max`. */
  private draw(t: Trip, dt: number, k: number, turn: number, max: number) {
    // It is done while his feet are off the ground, where it can't be seen.
    if (t.st === 'ground') { const on = this.s.book.feet[this.f]; k *= on ? 0.4 : 2; turn *= on ? 0.6 : 1.5; } let dx = t.x - this.x, dz = t.z - this.z; const e = 1 - Math.exp(-dt * k); this.x += dx * e; this.z += dz * e; dx = this.x - t.x; dz = this.z - t.z; const l = Math.hypot(dx, dz); if (l > max) { this.x = t.x + dx * max / l; this.z = t.z + dz * max / l; } this.yaw = wrap(this.yaw + wrap(t.yaw - this.yaw) * (1 - Math.exp(-dt * turn))); const o = wrap(this.yaw - t.yaw), most = t.held ? 0.35 : 1.1; if (Math.abs(o) > most) this.yaw = wrap(t.yaw + Math.sign(o) * most);
  }
  step(t: Trip, dt: number) {
    this.span = 0; this.was = null; if (!this.live) { this.x = t.x; this.z = t.z; this.yaw = t.yaw; } const enters = t.st !== this.st || t.st === 'move' && t.kind !== this.kind || t.t < 1e-3 + dt && t.st === 'dodge' && this.hold <= 0 || t.st === 'air' && !!t.soar && t.t < this.was0 - 0.02 /* thrown up again */, from = this.st, turned = dt > 0 ? wrap(t.yaw - this.face) / dt : 0; this.st = t.st; this.kind = t.kind; this.face = t.yaw; if (dt > 0) this.spin += (Math.max(-6, Math.min(6, turned)) - this.spin) * Math.min(1, dt * 12); this.since += dt; this.slipped += dt; this.hold -= dt; this.was0 = t.t; let sudden = false;
    { const d = Math.hypot(t.vx - this.vx, t.vz - this.vz); if (d > 1.1) sudden = true; }
    switch (t.st) {
      case 'move': {
        const kinds = t.kind === 'mantle' || t.kind === 'wallrun' ? ['mantle'] : t.kind === 'hop' ? ['step-up'] : t.kind === 'pursue' ? ['pursue'] : ['vault']; if (enters || !this.live) { const f = this.choose(kinds, null, c => c.from!); if (f >= 0) this.go(f, 0.12, false); }
        const c = this.take; if (c.to !== undefined && kinds.includes(c.kind)) this.at = (c.from! + (c.to - c.from!) * t.u) * 30; this.draw(t, dt, 14, 16, FAR); this.hold = c.kind === 'mantle' ? 0.26 : 0.12; if (c.kind === 'mantle') this.rate = 1.3; break;
      }
      case 'climb': this.climb(t, dt, enters); break;
      case 'wall': if (t.side) this.ground(t, dt, enters ? 'wall' : '', false); else this.climb(t, dt, enters, 'wall-up'); break;
      case 'air': this.air(t, dt, enters, from); break;
      case 'dodge': if (enters || !this.live) this.dodge(t); this.run(dt, this.rate); this.draw(t, dt, 9, 14, FAR); break;
      case 'ground': this.ground(t, dt, enters ? from : '', sudden); break;
    }
    this.px = t.x; this.py = t.y; this.pz = t.z; this.vx = t.vx; this.vz = t.vz; this.live = true;
  }
  private slipped = 9;
  /** In a fight one long step takes him out of the way, on his feet and facing them. Only when he must go again at once, or with no sword in his hand, does he go over his shoulder. */
  private dodge(t: Trip) {
    const s = Math.sin(t.yaw), c = Math.cos(t.yaw), x = t.vx * c - t.vz * s, z = t.vx * s + t.vz * c, a = Math.atan2(x, -z), tumbles = !t.held && (t.kit === 'u' || this.slipped < 0.6), kinds = tumbles ? ['roll'] : Math.abs(a) < 0.7 ? ['dodge-ahead'] : Math.abs(a) > 2.4 ? ['dodge-back'] : a > 0 ? ['dodge-right'] : ['dodge-left'];
    const f = this.choose(kinds, null, c => c.from!); this.slipped = tumbles ? 9 : 0; if (f < 0) return; this.go(f, 0.13, false); this.x = t.x; this.z = t.z; this.rate = (this.take.to! - this.take.from!) / DODGE; this.hold = this.take.out ? (this.take.out - this.take.from!) / this.rate : DODGE + 0.06;
  }
  private air(t: Trip, dt: number, enters: boolean, from: string) {
    const sp = Math.hypot(t.vx, t.vz); this.draw(t, dt, 12, 14, FAR);
    const dash = t.dash && !this.dashed; this.dashed = t.dash; if (enters || dash || !this.live) { this.vy0 = Math.max(4, t.vy); this.low = 0; const f = dash ? this.choose(['air-dash'], null, c => c.from!) : t.soar && enters ? this.choose(t.soar === 'kick' ? ['wall-kick', 'flip'] : ['flip'], null, c => c.from!) : this.choose(sp > 2.6 ? sp > 6 ? ['leap', 'leap-far'] : ['leap'] : ['jump'], null, c => t.vy > 2 ? c.from! : (c.from! + c.to!) / 2); if (f >= 0) this.go(f, from === 'climb' || from === 'move' ? 0.2 : t.soar ? 0.09 : 0.12, false); }
    const c = this.take; if (c.to === undefined) return; let u = Math.max(0, Math.min(1, (this.vy0 - t.vy) / (2 * this.vy0))); if (t.dash) u = Math.min(u, 0.5); const over = /flip|kick/.test(c.kind), end = over ? 0.95 : 0.86; /* Head over heels, he is the right way up again well before he meets anything. */ if (over) { if (u > 0.68) { const f = this.choose(sp > 6 ? ['leap', 'leap-far'] : ['jump'], null, c => c.from! + (c.to! - c.from!) * u); if (f >= 0) { this.go(f, 0.2, false); return; } } u = Math.min(1, u / 0.72); }
    // Going down further than he came up: he hangs just short of landing, and treads the air.
    if (u > end) { this.low += dt; u = end + (1 - end) * 0.36 * Math.sin(Math.min(1.2, this.low) * 2.2); } const aim = (c.from! + (c.to - c.from!) * u) * 30; this.at += Math.max(-0.8, Math.min(1.1, (aim - this.at) * 0.45)); this.hold = 0;
  }
  private climb(t: Trip, dt: number, enters: boolean, only = '') {
    const s = Math.sin(t.yaw), c = Math.cos(t.yaw), dx = t.x - this.px, dz = t.z - this.pz, side = enters ? 0 : dx * c - dz * s, up = enters ? 0 : t.y - this.py, want = Math.abs(side) > Math.abs(up) * 1.2 && Math.abs(side) > 1e-4 ? side > 0 ? 'climb-right' : 'climb-left' : 'climb-up', kind = only || want;
    const move = Math.abs(side) + Math.abs(up) > 1e-4; if (enters || !this.live || move && kind !== this.take.kind && this.since > 0.15) { const f = this.choose([kind], null, c => c.from!); if (f >= 0) this.go(f, 0.18, false); }
    this.draw(t, dt, 16, 16, FAR); const k = this.take, way = k.way ?? 1; if (!move || dt <= 0) return; let d = (k.kind === 'climb-up' || only ? up : Math.abs(side)) / way * 30; /* No man's arms go that fast: past twice the pace he throws himself further with each reach (Skin.clutch). */ if (Math.abs(d) > 1.1) d = Math.sign(d) * (only ? 1.5 : 1.1); const a = k.from! * 30, b = k.to! * 30; let i = this.at + d;
    // Round the loop: the cut hides in the blend.
    if (i > b) { const q = i - b; this.go(this.take.at + Math.round(a), 0.14, false); i = a + q; } else if (i < a) { const q = a - i; this.go(this.take.at + Math.round(b), 0.14, false); i = b - q; } this.at = i;
  }
  private ground(t: Trip, dt: number, from: string, sudden: boolean) {
    const sp = Math.hypot(t.vx, t.vz), T = this.take, B = this.s.book;
    if (!this.live) { const g = this.seek(t, true); this.go(g.f, 0.2, false); }
    else if (from === 'air') {
      // Down: into a run where he has the speed for one, or on to bent knees.
      const f = sp > 2.6 ? /leap|flip|kick|dash/.test(T.kind) && t.fell < 10 ? T.at + Math.round(T.to! * 30) : this.choose(['leap', 'leap-far'], null, c => c.to!) : t.fell > 5.5 ? this.choose(['land'], null, c => c.to!) : /jump|flip|kick/.test(T.kind) ? T.at + Math.round(T.to! * 30) : this.choose(['jump'], null, c => c.to!);
      if (f >= 0) this.go(f, 0.07); this.hold = sp > 2.6 ? 0.1 : 0.22; this.rate = sp > 2.6 ? 1.15 : 1.25;
    }
    if (t.kneel && sp < 0.1) {
      if (this.take.kind !== 'kneel') { const f = this.choose(['kneel'], null, c => c.from!); if (f >= 0) this.go(f, 0.35, false); } const k = this.take;
      if (k.kind === 'kneel') { this.at = Math.min(k.n - 9, this.at + dt * (this.at < k.to! * 30 ? 24 : 12)); this.still += dt; return; }
    }
    const c = this.take, up = c.kind === 'kneel', done = up || this.at >= c.n - 8;
    const rests = sp < 0.1 && c.kind.endsWith('idle') && c.set === t.kit; if (this.hold <= 0 && (done || !rests && ( sudden && this.since > 0.07 || this.since > 0.1 && this.beat(dt)))) { const g = this.seek(t, done); if (g.f !== this.f && (done || g.cost < g.stay * 0.85)) this.go(g.f, up ? sp > 0.5 ? 0.34 : 0.75 : this.still > 0.9 ? 0.6 : g.cost > 26 ? 0.3 : 0.22); }
    // He makes up what is missing by quicker steps, as far as they can be made quicker.
    this.path(this.at, this.a); this.path(this.at + 2, this.b); const own = Math.hypot(this.b[0] - this.a[0], this.b[1] - this.a[1]) * 15, ex = t.x - this.x, ez = t.z - this.z, lag = sp > 0.5 ? (ex * t.vx + ez * t.vz) / sp : 0, to = own > 0.8 && sp > 0.8 ? Math.max(0.8, Math.min(1.35, (sp + lag * 2) / own)) : sp > 1.5 || own > 0.8 ? 1.3 : 1; if (this.hold <= 0) this.rate += (to - this.rate) * Math.min(1, dt * 9);
    this.run(dt, this.rate); const off = Math.hypot(ex, ez); this.still = sp < 0.1 ? this.still + dt : 0; this.draw(t, dt, sp > 0.5 ? 3.5 + off * 6 : off > 0.12 && this.still < 0.6 ? 2.2 : 0, sp > 0.5 || own > 0.5 ? 7 : 3, t.held || t.kit !== 'u' ? NEAR : FAR); void B;
  }
  /** Metres a second of a steady take. */ private paces = new Map<Take, number>();
  private pace(c: Take): number { let v = this.paces.get(c); if (v === undefined) { const n = c.loop ?? c.n - 1; this.s.way(c, 0, this.a); this.s.way(c, n, this.b); v = Math.max(0.1, Math.hypot(this.b[0] - this.a[0], this.b[1] - this.a[1]) / n * 30); this.paces.set(c, v); } return v; }
  /** Metres a second over the ground at every picture, over the third of a second that follows. */ private goes_: Float32Array | null = null;
  private goes() { if (!this.goes_) { const B = this.s.book, o = this.goes_ = new Float32Array(this.s.of.length); for (const c of B.clips) for (let i = 0; i < c.n; i++) { const a = Math.max(0, Math.min(i + 2, c.n - 4)), b = Math.min(c.n - 1, i + 12); this.s.way(c, a, this.a); this.s.way(c, b, this.b); o[c.at + i] = Math.hypot(this.b[0] - this.a[0], this.b[1] - this.a[1]) * 30 / Math.max(1, b - a); } } return this.goes_; }
  private tick = 0; private beat(dt: number) { this.tick += dt; if (this.tick < 0.1) return false; this.tick = 0; return true; }
  private seek(t: Trip, must: boolean) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), sp = Math.hypot(t.vx, t.vz), k = sp > 6.3 ? 6.3 / sp : 1, vx = t.vx * k, vz = t.vz * k, ex = (t.x - this.x) * 0.6, ez = (t.z - this.z) * 0.6, w = sp > 0.5 && !t.held ? this.spin * 0.8 : 0;
    ask(ex * c - ez * s, ex * s + ez * c, vx * c - vz * s, vx * s + vz * c, wrap(t.yaw - this.yaw), w, this.want); const idle = sp < 0.1, T = this.take, goes = !!T.loop || !/idle|stop|land|kneel/.test(T.kind) /* he was on his way until now */, even = sp > 1 && Math.abs(this.spin) < 0.4 && Math.abs(wrap(t.yaw - this.yaw)) < 0.12 && Math.hypot(ex, ez) < 0.25 /* straight on at one pace: the takes that go round and round are for that */, clips = this.s.book.clips, of = this.s.of, path = this.s.book.path, go = this.goes(), poor = (f: number) => Math.max(0, 0.88 - path[f * 6 + 4]) * 34 /* he would rather not stoop */ + (sp > 1 ? Math.min(6, Math.max(0, sp / Math.max(0.5, go[f]) - 1.3) * 10) : 0) /* nor take steps too short for the ground he covers: his feet would slide */;
    const near = (c: Take) => { const r = sp / this.pace(c); return r > 0.72 && r < 1.35; };
    // He stops on the steps of a stop, sword up already if need be, and only then stands: at his full height, on one leg, for as long as nothing is asked of him.
    const rest = idle && T.kind !== 'kneel' && !goes && this.still > 0.9 && !T.kind.endsWith('idle'), kit = idle && t.kit === 'g' && !rest && !T.kind.endsWith('idle') ? 'a' : t.kit;
    return this.s.best(kit, this.f, this.want, (must || idle && !!T.loop ? -1e6 : rest ? -12 : idle ? 3 : even && T.loop && near(T) ? 9.5 : 2.5) - poor(this.f), f => { if (this.take.loop && clips[of[f]] === this.take) return 50; const q = clips[of[f]].kind; return poor(f) + (idle ? q === 'idle' || q === 'guard-idle' ? goes ? 3 : f - clips[of[f]].at < 45 ? -6 : 3 /* there is a long breath left in it */ : q.startsWith('stop') && goes ? -4 : 3 : even && clips[of[f]].loop && near(clips[of[f]]) ? -7 : 0); });
  }
}
