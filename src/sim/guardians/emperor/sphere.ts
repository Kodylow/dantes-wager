import type { Input, V3 } from '../../types.ts';
import { NO_INPUT } from '../../types.ts';
import { angDiff, clamp, DT, lerp, v } from '../../math.ts';
import type { Host } from '../types.ts';
import { E } from './plan.ts';
import { BULK, COMING, over, W as K, WRECKS, type Kind, type Slab as Course, type Wreck } from './wreck.ts';

/** The little sphere (34.116) and the way up out of it (34.133-139). All that is heavy has fallen to one point and packed there; Dante runs on it and his hand comes round it after him. The ball turns under Dante as he goes, so that the ground he treads is always the top of it, his own up is the world's, and everything else, stars and giant and all, goes round. */

export type { Kind, Wreck };
// --- turning things ----
export interface Turn { x: number; y: number; z: number; w: number }
export const NONE: Turn = { x: 0, y: 0, z: 0, w: 1 };
export const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z, cross = (a: V3, b: V3) => v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x), add = (a: V3, b: V3, k = 1) => v(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k), unit = (a: V3) => { const l = Math.hypot(a.x, a.y, a.z) || 1; return v(a.x / l, a.y / l, a.z / l); };
export const about = (n: V3, a: number): Turn => { const s = Math.sin(a / 2); return { x: n.x * s, y: n.y * s, z: n.z * s, w: Math.cos(a / 2) }; };
export const after = (a: Turn, b: Turn): Turn => { const q = { x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z }, l = Math.hypot(q.x, q.y, q.z, q.w); return { x: q.x / l, y: q.y / l, z: q.z / l, w: q.w / l }; };
export const turned = (q: Turn, p: V3): V3 => { const t = cross(q, p); return add(add(p, t, 2 * q.w), cross(q, t), 2); }, back = (q: Turn, p: V3): V3 => turned({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, p);
const UP = v(0, 1, 0), S = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** Along the ground from `n` in direction `f` (both of length 1, `f` at right angles), so far round. */
const round = (n: V3, f: V3, a: number) => add(v(n.x * Math.cos(a), n.y * Math.cos(a), n.z * Math.cos(a)), f, Math.sin(a));
const flat = (f: V3, n: V3) => unit(add(f, n, -dot(f, n)));

export const G = {
  /** Metres: the ball when it has just packed, and when it is about to go. */ r0: WRECKS ? 25 : 17, r1: WRECKS ? 18.5 : 12.4,
  /** Where Dante stands on it, in the frame of the fight. */ floor: E.hip - 4, at: v(78, 0, 6),
  slam: { aim: 1.2, lock: 0.6, fall: 0.17, stay: 0.85, r: 5.2, /** Metres from its middle that it takes up as it lies, and how fast it shoves him out from beside it. */ body: 8, shove: 15, dmg: 24, /** How far he strikes ahead of one who runs. */ lead: 0.92 },
  /** Four nails: how far to the side of the middle each runs, half the breadth of a furrow, metres a second. */
  rake: { tell: 1.05, lock: 0.4, lanes: [-6.2, -2.05, 2.05, 6.2], half: 1.05, from: -21, to: 4, speed: 17, dmg: 16 },
  sweep: { tell: 1.05, lock: 0.45, from: -30, to: 30, speed: 23, half: 3.4, /** Its finger ends are this far on this side of him. */ tips: 4.6, dmg: 18 },
  /** Ice that runs out in a ring from under his fist, to be leapt. */ wave: { v: 14, half: 0.6, high: 0.45, dmg: 9 },
  slab: { due: 1.55, r: 2.1, dmg: 12, v: 40 },
  /** What a blow on whole ice takes of the ball, what one on a wound takes, and what the nails take. All of it is 1. */ fresh: WRECKS ? 0.13 : 0.19, deeper: WRECKS ? 0.2 : 0.32, scratch: WRECKS ? 0.03 : 0.035,
  bowl: { r: 4.4, deep: 0.85, drag: 0.34 }, /** Metres round from Dante at which the hand waits, over the horizon. */ hover: 20.5,
} as const;
export type Blow = 'slam' | 'rake' | 'sweep';
const ORDER = ['slam', 'rake', 'slam', 'sweep', 'slam1', 'rake', 'slam1', 'sweep', 'slam', 'rake'];
/** Where the first four lie when he comes to his feet: degrees round from +Z, and metres off. */
const FIRST = [[28, 13.5], [118, 13], [205, 19], [298, 14.5]] as const;
/** A slab on its way to the ball. All in the ball's own frame: `n` where it will strike and `from` whence it comes, both of length 1. It strikes when `t` reaches `due`. */
export interface Slab { id: number; n: V3; from: V3; t: number; due: number; size: number; hit: boolean }
export interface Wound { n: V3; deep: number; want: number; t: number }
/** `n` is the place struck at and `f` the way it goes there, in the ball's frame; `on` while it can hurt; `u` how far the warning has come, 0 to 1. */
export interface Strike { kind: Blow; t: number; n: V3; f: V3; locked: boolean; hit: boolean; got: boolean; more: number; side: 1 | -1; u: number; run: number }

export class Ball {
  /** What is left of the fights he has won (`wreck.ts`). Its order never changes. */ wrecks: Wreck[] = (WRECKS ? COMING : []).map((c, id) => { const [deg, far] = FIRST[id] ?? [id * 77, 40], t = deg * Math.PI / 180, f = v(Math.sin(t), 0, Math.cos(t)), n = round(UP, f, far / G.r0), k = id * 2.4 + 0.6, x = flat(v(Math.sin(k), 0.2, Math.cos(k)), n); return { id, kind: c.kind, n, f: x, from: unit(v(Math.sin(k * 1.7) * 0.8, 0.75, Math.cos(k * 1.7) * 0.8)), t: 0, due: K.due, state: id < FIRST.length ? 'lies' : 'waits', fling: UP }; });
  /** How high he stands over the ice, on what lies there. */ stand = 0;
  t = 0; /** Its middle, in the frame of the fight. */ c = v(G.at.x, G.floor - G.r0, G.at.z); r: number = G.r0; /** From the ball's own frame to that of the fight. */ q: Turn = NONE; /** Where on it Dante stands, in its own frame. */ up = UP;
  /** 0 whole to 1 split. */ cracks = 0; wounds: Wound[] = []; slabs: Slab[] = []; waves: { n: V3; t: number; hit: boolean }[] = []; furrows: { n: V3; f: V3; t: number; run: number }[] = [];
  /** Palm of his hand in the ball's frame, the way its back looks and its fingers point, and how far it is shut. */ hand = { p: v(0, -G.r0, -G.r0), back: UP, fore: v(0, 0, 1), curl: 0.3 };
  act: Strike | null = null; /** The side it comes from, radians about Dante: 0 is +Z, as the lens counts. */ az = Math.PI; private lull = 1.5; private n = 0; private next = 1.3; private made = 0; private was: V3 | null = null; /** The way he runs, metres a second, over the ground. */ going = v(); blows = 0; /** Blows that got him. */ got = 0;
  /** Set down on it, at the start or after a death; what has been broken stays broken. */
  begin(P: V3, whole = false) { this.t = 0; this.act = null; this.slabs = []; this.waves = []; this.furrows = []; this.lull = 1.9; this.next = 1.7; this.was = { ...P }; for (const w of this.wrecks) if (w.state === 'falls' || w.state === 'lies' && this.arc(w.n) < K.size[w.kind] + 2) { w.state = w.state === 'falls' ? 'waits' : 'torn'; w.t = w.state === 'torn' ? 9 : 0; } this.stand = 0; if (whole) { this.cracks = 0; this.wounds = []; this.r = G.r0; this.n = 0; } this.r = this.size; this.c = v(P.x, G.floor - this.r, P.z); }
  private get size() { return lerp(G.r0, G.r1, clamp(this.cracks, 0, 1)); }
  world(p: V3): V3 { return add(this.c, turned(this.q, p)); } mine(p: V3): V3 { return back(this.q, add(p, this.c, -1)); }
  /** Metres over the ground from Dante to a place on it. */ arc(n: V3, m = this.up) { return this.r * Math.acos(clamp(dot(n, m), -1, 1)); }
  /** How deep the ground lies at a place under where it was. */ dig(n: V3) { let d = 0; for (const w of this.wounds) { const u = this.arc(n, w.n) / G.bowl.r; if (u < 1) d += w.deep * G.bowl.deep * (1 - u * u) ** 2; } return Math.min(1.2, d); }
  /** The ice under him, in the frame of the fight. */ get ice() { return this.c.y + this.r - this.dig(this.up); } /** What he stands on, ice or wreck. */ get floor() { return this.ice + this.stand; }
  /** A place on the ball in the frame of a wreck: metres to the side and along. Null on the far side. */
  local(w: Wreck, m = this.up) { const d = dot(m, w.n); return d < 0.45 ? null : { x: this.r * dot(m, cross(w.n, w.f)) / d, z: this.r * dot(m, w.f) / d }; }
  /** What stands over a place. */
  private courses(m: V3): Course[] { const out: Course[] = []; for (const w of this.wrecks) if (w.state === 'lies' && this.arc(w.n, m) < 11) { const q = this.local(w, m); if (q) out.push(...over(w.kind, q.x, q.z)); } return out; }
  /** Whether something bars him there, with his feet so high over the ice; and else how high the ground is. */
  private ground(m: V3, feet: number): { bars: Course | null; top: number } { let bars: Course | null = null, top = 0; for (const c of this.courses(m)) { if (c.top <= feet + K.step) top = Math.max(top, c.top); else if (c.under < feet + K.tall) bars = !bars || c.top > bars.top ? c : bars; } return { bars, top }; }
  /** So many metres on from where he is, over the ground of the fight. */
  private onward(dx: number, dz: number) { const l = Math.hypot(dx, dz); return l < 1e-7 ? this.up : back(this.q, round(UP, v(dx / l, 0, dz / l), l / this.r)); }
  /** A blow tears off the nearest thing it reaches. It goes with the hand, and out. */
  private tear(w: Wreck, along: V3, cue: (what: string, p: V3, k?: number) => void) { w.state = 'torn'; w.t = 0; w.fling = unit(add(add(w.n, along, 0.75), cross(w.n, along), 0.3)); this.torn++; cue('wreck-torn', this.world(v(w.n.x * this.r, w.n.y * this.r, w.n.z * this.r)), w.id); }
  /** How many have been torn off. */ torn = 0;
  private limbs: { a: V3; b: V3; r: number }[] = []; private told = -1;
  /** The bulk of what lies near him and of what is coming down, in the ball's frame: for the lens. */
  bulk() {
    if (this.told === this.t) return this.limbs; this.told = this.t; this.limbs = []; for (const w of this.wrecks) if ((w.state === 'lies' || w.state === 'falls') && this.arc(w.n) < 24) {
      const x = cross(w.n, w.f), far = w.state === 'falls' ? (w.due - w.t) * K.v : 0, at = (p: V3) => { const d = unit(add(add(w.n, x, p.x / this.r), w.f, p.z / this.r)), h = this.r + p.y; return add(v(d.x * h, d.y * h, d.z * h), w.from, far); }; for (const l of BULK[w.kind]) this.limbs.push({ a: at(l.a), b: at(l.b), r: l.r }); } return this.limbs;
  }
  private lying() { return this.wrecks.filter(w => w.state === 'lies'); }
  /** The way it comes from, over the ground, in the frame of the fight. */ get side(): V3 { return v(Math.sin(this.az), 0, Math.cos(this.az)); }
  /** Where Dante will be, in the ball's frame, if he goes on as he goes. */
  private ahead(s: number): V3 { const l = Math.hypot(this.going.x, this.going.z); return l < 0.4 ? this.up : back(this.q, round(UP, v(this.going.x / l, 0, this.going.z / l), l * s / this.r)); }
  /** Places in the frame of a strike: metres along it and to the side of it. */
  along(a: Strike, m = this.up) { const s = cross(a.n, a.f); return { z: this.r * Math.atan2(dot(m, a.f), dot(m, a.n)), x: this.r * Math.asin(clamp(dot(m, s), -1, 1)) }; }

  /** One tick on it. `P` in the frame of the fight. True once it is split. */
  tick(h: Host, P: V3, vel: V3, cue: (what: string, p: V3, k?: number) => void): boolean {
    this.t += DT; const w = this.was ?? P, feet = Math.max(0, P.y - this.ice); let dx = P.x - w.x, dz = P.z - w.z;
    // What stands on it bars his way as a wall does: he slides along it, or stops.
    if (Math.hypot(dx, dz) > 1e-7 && Math.hypot(dx, dz) < 4) {
      const here = this.ground(this.up, feet).bars, x0 = dx, z0 = dz;
      if (here) { const o = this.lying().reduce<Wreck | null>((a, b) => !a || this.arc(b.n) < this.arc(a.n) ? b : a, null), q = o ? this.out(o.n) : UP, l = Math.hypot(q.x, q.z) || 1; dx = q.x / l * 5 * DT; dz = q.z / l * 5 * DT; }
      else if (this.ground(this.onward(dx, dz), feet).bars) { let ok = false; for (const a of [0.45, -0.45, 0.9, -0.9, 1.3, -1.3]) { const c = Math.cos(a), s = Math.sin(a), nx = (x0 * c + z0 * s) * c, nz = (z0 * c - x0 * s) * c; if (!this.ground(this.onward(nx, nz), feet).bars) { dx = nx; dz = nz; ok = true; break; } } if (!ok) dx = dz = 0; }
      h.player.p.x += dx - x0; h.player.p.z += dz - z0; P = { x: P.x + dx - x0, y: P.y, z: P.z + dz - z0 };
    }
    const d = Math.hypot(dx, dz); this.was = { ...P };
    // It rolls without slipping: the ice under his foot stands still in the world.
    if (d > 1e-7 && d < 4) this.q = after(about(cross(v(dx / d, 0, dz / d), UP), d / this.r), this.q); this.c.x = P.x; this.c.z = P.z; this.up = back(this.q, UP);
    const e = 1 - Math.exp(-DT * 9); this.going = v(lerp(this.going.x, vel.x, e), 0, lerp(this.going.z, vel.z, e)); this.r += clamp(this.size - this.r, -2.4 * DT, 2.4 * DT); this.c.y = G.floor - this.r; for (const w of this.wounds) { w.t += DT; w.deep += clamp(w.want - w.deep, 0, DT * 3); }
    for (const f of this.furrows) f.t += DT; this.stand = this.ground(this.up, Math.max(0, P.y - this.ice)).top; const air = P.y - this.floor, high = P.y - this.ice; this.arrive(h, air, cue);
    this.falling(h, air, cue); this.ring(h, high, cue); this.strike(h, air, high, cue); return this.cracks >= 1 && !this.act;
  }
  /** What hits him throws him, and the ground goes on under him. */
  private hurt(h: Host, dmg: number, to: V3, k: number) { this.got++; h.hurt(dmg, null); if (h.player.hp > 0 && h.player.state !== 'dead' && k) { const l = Math.hypot(to.x, to.z) || 1; h.fling(to.x / l * k, 5.2, to.z / l * k); } }
  private out(n: V3): V3 { const o = add(UP, turned(this.q, n), -1); return Math.hypot(o.x, o.z) < 0.01 ? v(-this.side.x, 0, -this.side.z) : v(o.x, 0, o.z); }
  /** The great pieces go on arriving, each at a clear place ahead of him, and where it lands the ground is another. */
  private arrive(h: Host, air: number, cue: (what: string, p: V3, k?: number) => void) {
    for (const w of this.wrecks) {
      if (w.state === 'torn') { w.t += DT; continue; } if (w.state === 'waits') {
        if (this.cracks >= 1 || this.t < COMING[w.id].at || this.wrecks.some(o => o.state === 'falls')) continue; const a = this.side, l = Math.hypot(this.going.x, this.going.z), g = l > 1 ? v(this.going.x / l, 0, this.going.z / l) : v(a.x, 0, a.z); let best = -1e9;
        for (let i = 0; i < 12; i++) { const t = (h.rand() - 0.5) * 2.6, far = 13 + h.rand() * 9, f = v(g.x * Math.cos(t) + g.z * Math.sin(t), 0, g.z * Math.cos(t) - g.x * Math.sin(t)), n = back(this.q, round(UP, f, far / this.r)); let free = 6; for (const o of this.lying()) free = Math.min(free, this.arc(o.n, n) - K.size[o.kind] - K.size[w.kind]); const k = free - Math.abs(t) * 0.8; if (k > best) { best = k; w.n = n; w.f = flat(back(this.q, v(f.x * Math.cos(1.1 * i) + f.z * Math.sin(1.1 * i), 0, f.z * Math.cos(1.1 * i) - f.x * Math.sin(1.1 * i))), n); } }
        // Along the way he goes lies whatever he can run up on.
        if (w.kind === 'bridge' || w.kind === 'tower' || w.kind === 'ship') w.f = flat(back(this.q, v(-g.x, 0, -g.z)), w.n);
        const N = turned(this.q, w.n); w.from = back(this.q, unit(add(add(N, a, 0.55), v(a.z, 0, -a.x), h.rand() - 0.5))); w.t = 0; w.state = 'falls'; cue('wreck-tell', this.world(v(w.n.x * this.r, w.n.y * this.r, w.n.z * this.r)), w.id); continue;
      }
      if (w.state !== 'falls') continue; w.t += DT; if (w.t < w.due) continue; w.state = 'lies'; w.t = 0; const p = this.world(v(w.n.x * this.r, w.n.y * this.r, w.n.z * this.r)); cue('wreck', p, w.id);
      for (const o of this.lying()) if (o !== w && this.arc(o.n, w.n) < (K.size[o.kind] + K.size[w.kind]) * 0.62) this.tear(o, flat(add(o.n, w.n, -1), o.n), cue);
      if (this.arc(w.n) < K.size[w.kind] && air < 4 && !h.untouchable) this.hurt(h, K.dmg, this.out(w.n), 8);
    }
  }
  private falling(h: Host, air: number, cue: (what: string, p: V3, k?: number) => void) {
    if (this.cracks < 1 && (this.next -= DT) <= 0) {
      const i = this.made++, due = G.slab.due, a = this.side; this.next = lerp(1.05, 0.62, this.cracks) * (0.85 + 0.3 * h.rand());
      // Every other one at where he will be. The rest fall where he can see them, and none through the lens at his back.
      let n = this.ahead(due * 0.95); if (i % 2) { const t = (h.rand() - 0.5) * 3.4, l = 5 + h.rand() * 15, f = v(a.x * Math.cos(t) + a.z * Math.sin(t), 0, a.z * Math.cos(t) - a.x * Math.sin(t)); n = back(this.q, round(UP, f, l / this.r)); }
      const lean = (h.rand() - 0.5) * 1.5, m = add(add(turned(this.q, n), a, 0.25 + 0.4 * h.rand() + Math.max(0, -0.5 - dot(turned(this.q, n), a) * this.r) * 0.3), v(a.z, 0, -a.x), lean); this.slabs.push({ id: i, n, from: back(this.q, unit(m)), t: 0, due, size: 0.8 + 0.45 * h.rand(), hit: false }); if (i % 2 === 0) cue('slab-tell', this.world(v(n.x * this.r, n.y * this.r, n.z * this.r)));
    }
    for (const s of this.slabs) { s.t += DT; if (s.hit || s.t < s.due) continue; s.hit = true; const p = this.world(v(s.n.x * this.r, s.n.y * this.r, s.n.z * this.r)); cue('slab', p, s.size); if (this.arc(s.n) < G.slab.r * s.size + 0.3 && air < 2.6 && !h.untouchable) this.hurt(h, G.slab.dmg, this.out(s.n), 5); }
    this.slabs = this.slabs.filter(s => s.t < s.due + 1.4);
  }
  private ring(h: Host, air: number, cue: (what: string, p: V3, k?: number) => void) {
    const W = G.wave; for (const w of this.waves) { w.t += DT; const at = w.t * W.v; if (!w.hit && Math.abs(this.arc(w.n) - at) < W.half && at > 4 && at < this.r * 2.9) { if (air < W.high && !h.untouchable) { w.hit = true; cue('wave-hits', this.was!); this.hurt(h, W.dmg, this.out(w.n), 3.5); } } }
    this.waves = this.waves.filter(w => w.t * W.v < this.r * Math.PI);
  }
  /** Moves the hand towards a place and a way of lying; all in the frame of the fight, about the ball's middle. */
  private reach(p: V3, up: V3, fore: V3, curl: number, rate: number) { const k = 1 - Math.exp(-DT * rate), H = this.hand, to = (a: V3, b: V3) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)); H.p = to(H.p, back(this.q, p)); H.fore = unit(to(H.fore, back(this.q, fore))); H.back = flat(to(H.back, back(this.q, up)), H.fore); H.curl += (curl - H.curl) * k; }
  /** At so many degrees from over Dante's head to its horizon, so high over the ice; `rear`: the fingers lifted, radians. */
  private over(deg: number, high: number, curl: number, rate: number, rear = 0, aside = 0) { const a = this.side, t = deg * Math.PI / 180, n = v(a.x * Math.sin(t), Math.cos(t), a.z * Math.sin(t)), f = v(-a.x * Math.cos(t), Math.sin(t), -a.z * Math.cos(t)), l = this.r + high, c = Math.cos(rear), s = Math.sin(rear); this.reach(v(n.x * l + a.z * aside, n.y * l, n.z * l - a.x * aside), v(n.x * c - f.x * s, n.y * c - f.y * s, n.z * c - f.z * s), v(f.x * c + n.x * s, f.y * c + n.y * s, f.z * c + n.z * s), curl, rate); }
  private strike(h: Host, air: number, high: number, cue: (what: string, p: V3, k?: number) => void) {
    const a = this.act; if (this.cracks >= 1 && !a) return;
    if (!a) {
      this.over((WRECKS ? G.hover / this.r * 180 / Math.PI : 62) + 4 * Math.sin(this.t * 1.7), 8.5 + 1.6 * Math.sin(this.t * 2.3), 0.35 + 0.15 * Math.sin(this.t * 3.1), 3.2, 0.25, 5 * Math.sin(this.t * 0.9)); if ((this.lull -= DT) > 0) return;
      // It comes up over the side he runs to, though it has to go some way round for that.
      if (Math.hypot(this.going.x, this.going.z) > 2.5) this.az += clamp(angDiff(Math.atan2(this.going.x, this.going.z), this.az), -1.1, 1.1);
      const w = ORDER[this.n++ % ORDER.length], kind = w.replace(/\d/, '') as Blow, side = this.n % 2 ? 1 : -1; this.act = { kind, t: 0, n: this.up, f: back(this.q, v(-this.side.x, 0, -this.side.z)), locked: false, hit: false, got: false, more: +(w.match(/\d/)?.[0] ?? 0), side, u: 0, run: 0 }; cue(`orb-${kind}-tell`, this.was!); return;
    }
    a.t += DT; const s = this.side, safe = h.untouchable, spot = (n: V3, high: number) => turned(this.q, v(n.x * (this.r + high), n.y * (this.r + high), n.z * (this.r + high))), end = (rest: number) => { this.act = null; this.lull = rest; };
    if (a.kind === 'slam') {
      const M = G.slam, hits = M.aim + M.fall; a.u = clamp(a.t / hits, 0, 1); if (!a.locked) { a.n = this.ahead(Math.max(0, hits - a.t) * M.lead); a.f = flat(back(this.q, v(-s.x, 0, -s.z)), a.n); if (a.t >= M.aim - M.lock) { a.locked = true; cue('orb-lock', this.world(v(a.n.x * this.r, a.n.y * this.r, a.n.z * this.r))); } }
      const n = turned(this.q, a.n), f = turned(this.q, a.f);
      if (a.t < M.aim) { const u = S(a.t / (M.aim - 0.2)); this.reach(add(spot(a.n, lerp(9, 15, u)), f, lerp(-14, -9, u)), add(n, f, -0.7 * u), add(f, n, 0.7 * u), lerp(0.4, 0.85, u), 7); return; }
      this.reach(add(spot(a.n, 2.4), f, -2.2), n, f, 0.9, a.t < hits ? 26 : 40);
      if (!a.hit && a.t >= hits) {
        a.hit = true; const p = this.world(v(a.n.x * this.r, a.n.y * this.r, a.n.z * this.r)); this.waves.push({ n: a.n, t: 0, hit: false }); a.got = this.arc(a.n) < M.r && air < 3.4 && !safe; cue('orb-slam', p, a.got ? 0.4 : 1);
        { const near = this.lying().map(w => ({ w, d: this.arc(a.n, w.n) - K.size[w.kind] })).filter(o => o.d < 5).sort((x, y) => x.d - y.d)[0]; if (near) this.tear(near.w, flat(add(near.w.n, a.n, -1), near.w.n), cue); }
        // What it strikes through him is not struck on the ice. Only a blow that has missed him breaks the ball.
        if (a.got) this.hurt(h, M.dmg, this.out(a.n), 9); else { const old = this.wounds.find(w => this.arc(a.n, w.n) < G.bowl.r); this.blows++; if (old) { old.want = Math.min(1.25, old.want + 0.4); old.t = 0; this.cracks += G.deeper; cue('orb-deeper', p, this.cracks); } else { this.wounds.push({ n: a.n, deep: 0, want: 0.65, t: 0 }); this.cracks += G.fresh; cue('orb-cracks', p, this.cracks); } if (this.wounds.length > 10) this.wounds.shift(); if (this.cracks >= 1) { this.cracks = 1; } }
      }
      // It lies there a while, and nobody walks through it. The blast of it carries him out from beside it, where nobody could see him.
      if (a.hit) { const o = this.arc(a.n), P = h.player.p; if (o < M.body && air < 3) { const q = this.out(a.n), l = Math.hypot(q.x, q.z) || 1, k = Math.min(M.shove * DT * Math.min(1, (M.body - o) / 1.5 + 0.1), M.body - o); P.x += q.x / l * k; P.z += q.z / l * k; } }
      if (a.t > hits + (a.more ? 0.45 : M.stay)) { if (a.more && this.cracks < 1) { a.more--; a.t = 0.3; a.hit = a.locked = false; cue('orb-slam-tell', this.was!); } else end(lerp(0.75, 0.4, this.cracks)); } return;
    }
    const M = a.kind === 'rake' ? G.rake : G.sweep; a.u = clamp(a.t / M.tell, 0, 1);
    if (!a.locked) {
      const n = this.ahead(Math.max(0, M.tell - a.t + -M.from / M.speed) * 0.8), f = a.kind === 'rake' ? v(-s.x, 0, -s.z) : v(s.z * a.side, 0, -s.x * a.side); a.n = n; a.f = flat(back(this.q, f), n);
      // One of the four nails has his name on it.
      if (a.kind === 'rake') a.n = round(n, cross(n, a.f), 2.05 * a.side / this.r); a.f = flat(a.f, a.n); if (a.t >= M.tell - M.lock) { a.locked = true; cue(`orb-${a.kind}-lock`, this.was!); }
    }
    const go = a.t - M.tell, z = M.from + Math.max(0, go) * M.speed, was = a.run, n = round(a.n, a.f, z / this.r), f = flat(a.f, n), N = turned(this.q, n), F = turned(this.q, f), at = this.along(a); a.run = z;
    // It takes one thing with it as it goes.
    if (go > 0 && !a.more) for (const w of this.lying()) { const o = this.along(a, w.n), s_ = K.size[w.kind] * 0.6; if (o.z - s_ > was && o.z - s_ <= z && z < M.to && (a.kind === 'rake' ? Math.abs(o.x) < 6 + s_ : dot(add(UP, turned(this.q, w.n), -1), s) * this.r < 4)) { a.more = 1; this.tear(w, flat(a.f, w.n), cue); break; } }
    if (a.kind === 'rake') {
      // The nails go before the palm.
      const back_ = round(a.n, a.f, (z - 9) / this.r), g = turned(this.q, flat(a.f, back_)), b = turned(this.q, back_), u = go < 0 ? 5 + 3 * Math.sin(a.u * 3) : 4.4; this.reach(spot(back_, u), go < 0 ? add(b, g, -0.5) : b, go < 0 ? add(g, b, 0.45) : add(g, b, -0.12), 0.42, go < 0 ? 7 : 30);
      if (go >= 0 && !a.hit) { a.hit = true; this.furrows.push({ n: a.n, f: a.f, t: 0, run: z }); if (this.furrows.length > 4) this.furrows.shift(); cue('orb-rake', this.world(v(n.x * this.r, n.y * this.r, n.z * this.r))); } if (a.hit && this.furrows.length) this.furrows.at(-1)!.run = Math.min(z, M.to);
      if (go >= 0 && !a.got && Math.abs(at.z - z) < 1.3 && high < 1.8 && !safe && G.rake.lanes.some(l => Math.abs(at.x - l) < G.rake.half + 0.2)) { a.got = true; this.hurt(h, M.dmg, F, 6); }
      if (z > M.to) { if (!a.got) this.cracks = Math.min(0.99, this.cracks + G.scratch); end(0.55); } return;
    }
    const mid = 9.2, w = turned(this.q, cross(a.n, a.f)), out = add(spot(n, go < 0 ? 5.5 : 4.4), s, mid); void w; this.reach(out, N, v(-s.x, 0.1, -s.z), 0.12, go < 0 ? 6 : 30); if (go >= 0 && !a.hit) { a.hit = true; cue('orb-sweep', this.was!); }
    // Whoever lies flat is gone over; whoever stands or leaps is not.
    if (go >= 0 && !a.got && Math.abs(at.z - z) < G.sweep.half && air < 5 && !safe && dot(add(UP, turned(this.q, a.n), -1), s) * this.r > -G.sweep.tips) { a.got = true; this.hurt(h, M.dmg, F, 11); }
    if (z > M.to) end(0.5);
  }

  /** How to stay alive on it, by ordinary input: of sixteen ways to go, the one under which least comes down. */
  advise(P: V3, skill: number, n: number): Input {
    const inp: Input = { ...NO_INPUT }, late = (1 - skill) * 0.4, a = this.act, W = G.wave;
    for (const w of this.waves) { const to = this.arc(w.n) - w.t * W.v - W.half, o = this.out(w.n), l = Math.hypot(o.x, o.z) || 1, meet = to / Math.max(3, W.v - (this.going.x * o.x + this.going.z * o.z) / l); if (!w.hit && to > 0 && meet < 0.16 + late * 0.35) inp.jump = n % 8 < 5; }
    if (a?.kind === 'sweep' && a.t > G.sweep.tell - 0.1) { const d = this.along(a).z - a.run; if (d > 0 && d < G.sweep.speed * (0.15 + late * 0.2) + G.sweep.half) { inp.dodge = n % 6 < 3; const f = turned(this.q, a.f); inp.mx = -f.x; inp.mz = -f.z; return inp; } }
    // It falls, and he is still under it: through the fall of it, on his back.
    const near = a?.kind === 'slam' && !a.hit ? G.slam.aim + G.slam.fall - a.t : 9; if (near < 0.2 - late * 0.4 && this.arc(a!.n) < G.slam.r + 0.4 || a?.kind === 'rake' && a.t > G.rake.tell && Math.abs(this.along(a).z - a.run - 2.5) < 2 && G.rake.lanes.some(l => Math.abs(this.along(a).x - l) < 1.5) && late < 0.2) { inp.dodge = n % 6 < 3; const o = this.out(a!.n), l = Math.hypot(o.x, o.z) || 1; inp.mx = o.x / l; inp.mz = o.z / l; return inp; }
    const wound = skill > 0.7 && !a ? this.wounds[0] : null;
    let best = 1e9, go = -1; for (let i = -1; i < 16; i++) {
      const t = i * Math.PI / 8, f = v(Math.cos(t), 0, Math.sin(t)), run = i < 0 ? 0 : 7; let k = i < 0 ? 0.6 : 0.25 * Math.abs(angDiff(t, Math.atan2(this.going.z, this.going.x))) * (Math.hypot(this.going.x, this.going.z) > 1 ? 1 : 0); const at = (s: number) => back(this.q, round(UP, f, run * Math.min(s, 1.6) / this.r));
      // The ground on that way, foot by foot: a wall ends it, a low thing is leapt, and what can be run up on is above the ice that runs and above his nails.
      if (i >= 0) { let feet = this.stand; for (let l = 0.25; l < 5.5; l += 0.25) { const o = this.ground(back(this.q, round(UP, f, l / this.r)), feet); if (o.bars) { k += o.bars.top - feet < 1.15 && o.bars.under < 0.3 ? 0.9 : 8 - l; break; } feet = o.top; } if (skill > 0.7) k -= Math.min(3, feet) * 0.5; }
      for (const w of this.wrecks) if (w.state === 'falls' && w.t > late) k += Math.max(0, K.size[w.kind] + 1.5 - this.arc(w.n, at(w.due - w.t))) * 3;
      for (const s of this.slabs) if (!s.hit && s.t > late) { const d = this.arc(s.n, at(s.due - s.t)); k += Math.max(0, G.slab.r * s.size + 1.3 - d) * 5; }
      if (a?.kind === 'slam' && !a.hit && a.t > (a.locked ? G.slam.aim - G.slam.lock + late * 0.7 : 0.4)) { const d = this.arc(a.n, at(G.slam.aim + G.slam.fall - a.t)); k += Math.max(0, G.slam.r + 1.2 - d) * 9; }
      if (a?.kind === 'rake' && a.t > G.rake.tell - G.rake.lock + late) { const m = this.along(a, at(0.45)); if (m.z > a.run - 1) k += 12 * Math.max(0, ...G.rake.lanes.map(l => 1.7 - Math.abs(m.x - l))); }
      if (this.hand && a?.kind === 'slam' && a.hit) k += Math.max(0, G.slam.r + 1 - this.arc(a.n, at(0.4))) * 3; if (wound) k += 0.08 * this.arc(wound.n, at(1)); if (k < best) { best = k; go = i; }
    }
    // He is let strike where it is already broken.
    if (go < 0 && !a && this.wounds.length && skill > 0.7) { const w = this.wounds.reduce((x, y) => this.arc(x.n) < this.arc(y.n) ? x : y), d = this.arc(w.n); if (d > 1.5) { const o = this.out(w.n), l = Math.hypot(o.x, o.z) || 1; inp.mx = -o.x / l; inp.mz = -o.z / l; inp.sprint = d > 5; return inp; } }
    if (go >= 0) { const t = go * Math.PI / 8; inp.mx = Math.cos(t); inp.mz = Math.sin(t); inp.sprint = true; const f = v(inp.mx, 0, inp.mz); let feet = this.stand, bar: Course | null = null; for (let l = 0.25; l < 1.6 && !bar; l += 0.25) { const o = this.ground(back(this.q, round(UP, f, l / this.r)), feet); bar = o.bars; feet = o.top; } if (bar && bar.top - feet < 1.2) inp.jump = n % 8 < 5; } void P; return inp;
  }
}

/** Falling upward: seconds until the burst lets him go, and how long it all takes; how fast, how far he can go to the side, and what is in the way. */
export const R = { free: 1.5, over: 11, end: 11.6, wide: 6.2, side: 10, gain: 34, rock: { ahead: 1.7, dmg: 11, every: 0.62 }, grab: { at: [1.9, 6.7], tell: 0.85, dmg: 16 }, v0: 9, v1: 34, /** Seconds at which his feet go before him, and at which his head does. */ feet: 0.7, head: 6.9 } as const;
export interface Rock { id: number; x: number; z: number; /** How far up the shaft it hangs. */ s: number; size: number; hit: boolean; gone: boolean }
export class Shaft {
  t = 0; /** Metres risen, and how fast. */ s = 0; v: number = R.v0; /** Where he is across it, from its middle, and how fast he goes there. */ x = 0; z = 0; vx = 0; vz = 0; rocks: Rock[] = []; /** Metres from his feet to the ends of the fingers, and how far they are shut. */ gap = 26; curl = 0.2; /** Seconds into a grab, or -1. */ grab = -1; private n = 0; private due = 0.5; private made = 0; /** What is left of a tumble, seconds. */ tumble = 0; hits = 0; /** Where he began and where he will come out, in the frame of the fight. */ from: V3; to: V3; /** The way the lens looks, over the ground. */ readonly face: V3; private rush = 0;
  constructor(from: V3, to: V3, face: V3) { this.from = from; this.to = to; this.face = face; }
  /** Metres to the stars. */ get left() { return Math.max(0, 238 - this.s); }
  get at(): V3 { const u = S(this.t / R.end), k = 1 - S((this.t - R.over) / (R.end - R.over)); return v(lerp(this.from.x, this.to.x, u) + this.x * k, lerp(this.from.y, this.to.y, u), lerp(this.from.z, this.to.z, u) + this.z * k); }
  /** Where the lens is: 0 over him, looking down at the hand, 1 under him, looking up at the hole. It is never under him while the hand is near, or the hand would stand before it. */
  get under() { return S((this.t - 3.5) / 1) * (1 - S((this.t - 5.9) / 0.8)) + S((this.t - 8.7) / 0.9) * (1 - S((this.t - R.over + 1) / 0.9)); }
  /** Seen from below, up on the stick is towards the lens: what is asked, as it goes over the shaft. */
  way(mx: number, mz: number): { x: number; z: number } { const f = this.face, k = this.under > 0.5 ? 2 * (mx * f.x + mz * f.z) : 0; return { x: mx - k * f.x, z: mz - k * f.z }; }
  tick(h: Host, m: { x: number; z: number }, cue: (what: string, p: V3, k?: number) => void): boolean {
    this.t += DT; this.tumble = Math.max(0, this.tumble - DT); const P = h.player.p, q = this.way(m.x, m.z), k = this.tumble > 0.5 ? 0.25 : 1, want = lerp(R.v0, R.v1, S((this.t - 0.6) / 5)) * (this.tumble > 0 ? 0.72 : 1); this.v += clamp(want - this.v, -40 * DT, 16 * DT); this.s += this.v * DT;
    this.vx += clamp(q.x * R.side - this.vx, -R.gain * DT, R.gain * DT) * k; this.vz += clamp(q.z * R.side - this.vz, -R.gain * DT, R.gain * DT) * k; this.rush -= DT; if (this.rush <= 0 && h.pressed('dodge') && Math.hypot(q.x, q.z) > 0.3) { const e = 17 / Math.hypot(q.x, q.z); this.rush = 0.8; this.vx = q.x * e; this.vz = q.z * e; cue('rise-rush', P); } this.x += this.vx * DT; this.z += this.vz * DT; const l = Math.hypot(this.x, this.z); if (l > R.wide) { this.x *= R.wide / l; this.z *= R.wide / l; }
    const O = R.rock; if (this.t > R.free && this.t < R.over - 1.8 && (this.due -= DT) <= 0) { const i = this.made++; this.due = O.every * (0.85 + 0.3 * h.rand()); const on = i % 3 !== 2, x = on ? this.x + this.vx * O.ahead * 0.7 + (h.rand() - 0.5) * 1.6 : (h.rand() - 0.5) * 12, z = on ? this.z + this.vz * O.ahead * 0.7 + (h.rand() - 0.5) * 1.6 : (h.rand() - 0.5) * 12, e = Math.min(1, 7 / (Math.hypot(x, z) || 1)); this.rocks.push({ id: i, x: x * e, z: z * e, s: this.s + this.v * O.ahead + 6, size: 1.7 + h.rand() * 1.1, hit: false, gone: false }); }
    for (const r of this.rocks) if (!r.gone && r.s <= this.s + 0.9) { r.gone = true; const d = Math.hypot(r.x - this.x, r.z - this.z); if (d < r.size + 0.35 && !h.untouchable) { r.hit = true; this.hits++; this.tumble = 1.1; const e = d > 0.1 ? 1 / d : 1; this.vx = (this.x - r.x) * e * 8; this.vz = (this.z - r.z) * e * 8; cue('rise-hit', P); h.hurt(O.dmg, null); if (h.player.hp <= 0 || h.player.state === 'dead') return false; } else if (d < r.size + 3) cue('rise-past', P, 1 - (d - r.size) / 3); }
    this.rocks = this.rocks.filter(r => r.s > this.s - 60);
    // The hand. It shuts on whoever hangs still or has just been struck; the others it misses by the length of a nail.
    const A = R.grab; if (this.grab < 0 && this.n < A.at.length && this.t >= A.at[this.n]) { this.n++; this.grab = 0; cue('rise-grab-tell', P); }
    if (this.grab >= 0) { const was = this.grab; this.grab += DT; const u = this.grab / A.tell; this.gap = u < 1 ? lerp(14, 1.4, S(u) ** 1.4) : lerp(1.4, 13, S((this.grab - A.tell - 0.3) / 0.8)); this.curl = u < 0.82 ? 0.12 : Math.min(1, this.curl + DT / 0.13); if (was < A.tell && this.grab >= A.tell) { const got = (this.tumble > 0.25 || Math.hypot(this.vx, this.vz) < 1.6) && !h.untouchable; cue('rise-grab', P, got ? 1 : 0); if (got) { this.tumble = 0.9; h.hurt(A.dmg, null); } } if (this.grab > A.tell + 1.1) { this.grab = -1; } }
    else { this.gap += ((this.t > R.over - 2 ? 40 : 13 + 2 * Math.sin(this.t * 2)) - this.gap) * (1 - Math.exp(-DT * 1.6)); this.curl += (0.2 - this.curl) * (1 - Math.exp(-DT * 4)); }
    return this.t >= R.end;
  }
  advise(skill: number, n: number): Input {
    const inp: Input = { ...NO_INPUT }; let best = 1e9, bx = 0, bz = 0; const near = this.rocks.filter(r => !r.gone && (r.s - this.s) / this.v < 0.4 + skill * 1.2);
    for (let i = 0; i < 25; i++) { const t = i * 2.4, l = Math.sqrt(i) * 1.1, x = Math.cos(t) * l, z = Math.sin(t) * l; let k = Math.hypot(x - this.x, z - this.z) * 0.12; for (const r of near) k += Math.max(0, r.size + 1.1 - Math.hypot(x - r.x, z - r.z)) * 4 / (0.4 + (r.s - this.s) / this.v); if (k < best) { best = k; bx = x; bz = z; } }
    let dx = bx - this.x, dz = bz - this.z; if (this.grab >= 0 && this.grab < R.grab.tell && Math.hypot(dx, dz) < 1.5) { const s = Math.floor(n / 25) % 2 ? 1 : -1; dx += 2 * s; } const l = Math.max(1, Math.hypot(dx, dz)), m = this.way(dx / l, dz / l); inp.mx = m.x; inp.mz = m.z; return inp;
  }
}
