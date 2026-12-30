import type { Input, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { angDiff, clamp, DT, fwd, hdist, inZone, lerp, rng, v, yawOf } from '../math.ts';
import { Being, local, part, toward } from './base.ts';
import type { GeryonSpec, Host } from './types.ts';

/** Every number of the ride: metres, seconds, and turns of the spiral. */
export const G = {
  /** Body, measured back from the breast. The neck runs forward of it. */
  neck: 3.4, seat: 1.75, virgil: 3.15, trunk: 11, tail: 22, girth: 0.95,
  /** The tube you lean him inside: half width and half height. */
  tubeX: 7, tubeY: 4,
  leanTau: 0.14, moveTau: 0.26, vx: 9, vy: 7, holdLean: 0.22, lookIn: 0.2,
  /** Metres per second in each circle, and at the bottom of a stoop. */
  speed: [8.6, 9.6, 10.6, 11.4, 10.8], stoopSpeed: 17.5, hang: 4.2,
  /** Where he stoops, in turns; how long the stall before it lasts; the share of the drop each one takes. */
  stoops: [[1.56, 1.84], [2.71, 2.97]] as [number, number][], stall: 1.35, stoopDrop: 0.29,
  /** Your seat, 0..1. It goes in a stoop unless you hold fast; blows shake it. */
  gripLoss: 0.62, gripBack: 0.55, gripHeld: 1.1, gripHit: 0.38, gripHitHeld: 0.12,
  /** Hands tire: after this long without letting go, the grip drains (per second) until you rest them. */
  /** Taken up again a little before the circle's end, so that the next signs can be read. */ reseatBack: 5,
  tire: 7, tireLoss: 0.12, rest: 4,
  mount: 1.3, back: 3, shove: 6.6, backOff: 9, join: 2.6, fall: 1.25, settle: 1, slow: 2.4,
  /** Seconds before a fork: when the signs begin, when a lying tail turns true, the last moment a turn still works, when the false way breaks. */
  sign: 4, sign1: 4.6, flick: 3.1, commit: 1.5, reveal: 0.45,
  body: 1.1, rockDmg: 30, waterDmg: 18, fireDmg: 30, falseDmg: 38, firstDmg: 10, heal: 35, reseatHp: 70,
} as const;

export type Way = 'L' | 'R' | 'U' | 'D';
export const WAY: Record<Way, { x: number; y: number }> = { L: { x: -1, y: 0 }, R: { x: 1, y: 0 }, U: { x: 0, y: 1 }, D: { x: 0, y: -1 } };
/** Rock, as tapering limbs across the flight tube: x outward (his right), y up, from the tube's middle. The rig draws exactly these. */
export type Limb = [x0: number, y0: number, r0: number, x1: number, y1: number, r1: number];
export type Peril = 'rock' | 'water' | 'fire';
export interface Obstacle {
  /** Metres along the rail. */ s: number; dmg: number; rock: Limb[];
  /** Falling water or rising fire: middle and half width. Fire wakes as you come. */
  cols: { kind: 'water' | 'fire'; x: number; w: number }[];
  fork: null | { ways: Way[]; truth: Way; lie: Way; peril: Peril; /** Tail agrees with the face until `flick`. */ flick: boolean; /** Tail out of sight: only its shadow tells. */ shadow: boolean; lead: number };
  passed: boolean;
}
const limbDist = (l: Limb, x: number, y: number) => { const bx = l[3] - l[0], by = l[4] - l[1], q = bx * bx + by * by, t = q > 0 ? clamp(((x - l[0]) * bx + (y - l[1]) * by) / q, 0, 1) : 0; return Math.hypot(x - l[0] - bx * t, y - l[1] - by * t) - lerp(l[2], l[5], t); };
/** Which opening of a fork a point lies in. */
export function wayAt(ways: Way[], x: number, y: number): Way {
  if (ways.length === 2) return ways[0] === 'L' ? (x < 0 ? 'L' : 'R') : (y > 0 ? 'U' : 'D');
  return Math.abs(x) / 9 > Math.abs(y) / 6 ? (x < 0 ? 'L' : 'R') : (y > 0 ? 'U' : 'D');
}
/** What a body at (x, y) in the tube would strike. `pad` asks for extra room. */
export function strikes(o: Obstacle, x: number, y: number, pad = 0): Peril | 'false' | null {
  for (const l of o.rock) if (limbDist(l, x, y) < G.body + pad) return 'rock';
  for (const c of o.cols) if (Math.abs(x - c.x) < c.w + 0.5 + pad) return c.kind;
  return o.fork && wayAt(o.fork.ways, x, y) !== o.fork.truth ? 'false' : null;
}
const SPUR: Limb[] = [[18, -2.5, 7, 0.3, 0.8, 1.5]];
const SHELF: Limb[] = [[18, -4.2, 3.6, -10, -2.9, 1.7]];
/** A great tooth of stone hung from an overhang: left or right of it. */
const TOOTH: Limb[] = [[19, 15, 4, 0.4, 12.5, 2.6], [0.4, 12.5, 2.6, 0, 0, 1.45], [0, 0, 1.45, -0.3, -9, 0.3]];
/** A blade of stone out of the wall: over or under. */
const BLADE: Limb[] = [[18, -0.4, 2.6, 0, 0, 1.25], [0, 0, 1.25, -10.5, 0.2, 0.4]];
/** A caltrop: four openings. */
const THORN: Limb[] = [[0, 0, 1.45, 0, 0, 1.45], [0, 0, 0.55, 9, 6, 0.5], [9, 6, 0.55, 19, 9, 2.4], [0, 0, 0.55, 9, -6, 0.5], [9, -6, 0.55, 19, -10, 2.8], [0, 0, 0.6, -9.5, 6.3, 0.2], [0, 0, 0.6, -9.5, -6.3, 0.2]];
/** A ragged ring to thread, rooted in the wall. */
const ring = (x: number, y: number): Limb[] => { const o: Limb[] = [], n = 9, q = (i: number) => [x + Math.cos(i / n * Math.PI * 2) * 4.7, y + Math.sin(i / n * Math.PI * 2) * 4.5, 1.2 + 0.35 * Math.sin(i * 2.4)]; for (let i = 0; i < n; i++) o.push([...q(i), ...q((i + 1) % n)] as Limb); o.push([x + 4.6, y, 1.6, 19, y - 1.5, 4.2]); return o; };
const LR: Way[] = ['L', 'R'], UD: Way[] = ['U', 'D'], ALL: Way[] = ['L', 'R', 'U', 'D'];

/** Geryon: he bears you down in circles. His face lies; his tail does not. Hold fast when he stoops. */
export class Geryon extends Being<GeryonSpec> {
  /** Metres flown along the rail, and metres per second. */
  s = 0; v = 0;
  /** Where he is in the tube, how fast he crosses it, and how he leans (-1..1). */
  x = 0; y = 0; dx = 0; dy = 0; leanX = 0; leanY = 0;
  /** Your seat. At 0 you fall. */
  grip = 1; holding = false;
  /** Seconds the hands have been clenched. */
  held = 0;
  /** Circles completed since mounting. */
  circle = 0; lost = 0;
  /** 0..1: the stall before a stoop, then the stoop itself. */
  stall = 0; stoop = 0;
  /** Which way his face looks and his tail points, eased: length 0 is ahead, 1 is a full sign. */
  face = { x: 0, y: 0 }; sting = { x: 0, y: 0 };
  /** Tail shaking with the truth; tail hidden, so that only its shadow shows; tail striking at Virgil (0..1..0). */
  quiver = 0; hidden = 0; strike = 0;
  /** 0 aground, 1 wholly afloat on the rail. */
  afloat = 0;
  /** Last blow, for the picture: seconds since. */
  jolt = 9;
  obstacles: Obstacle[] = []; next = 0;
  /** Length of the spiral and of the glide after it. */
  readonly spiral: number; readonly glide: number;
  private a0: number; private y0: number; private y1: number; private end: V3; private endYaw: number; private from = v();
  private log: { s: number; x: number; y: number }[] = []; private tellAt = 0; private stroke = 0; private rolled = false; private told = 0; private tries = 0;
  /** Seconds of truth shown before the last useful moment, for each fork met. Tests read it. */
  readonly warned: number[] = []; private trueFor = 0;

  constructor(spec: GeryonSpec) {
    super(spec); const { p, centre: c, land, radius: R } = spec, phi = (q: V3) => Math.atan2(q.z - c.z, q.x - c.x), tau = Math.PI * 2;
    // He wheels to the left, so that the wall and the whirlpool are on the right (17.118).
    this.a0 = phi(p) - 0.42; this.y0 = p.y - 3; this.y1 = land.y + 7;
    // Leave the spiral about a quarter turn before the landing place, at the whole number of circles nearest what was asked.
    const want = spec.turns * tau, leave = hdist(land, c) > 6 ? phi(land) + 1.25 : this.a0 - want; let A = ((this.a0 - leave) % tau + tau) % tau; while (A < want - Math.PI) A += tau; if (A < 4.3 * tau) A = 4.3 * tau;
    this.spiral = A * R;
    const e = this.helix(this.spiral), h = yawOf(land.x - e.p.x, land.z - e.p.z); this.endYaw = e.yaw + angDiff(h, e.yaw) * 1.25;
    // He stops with the rider beside the landing place.
    const f = fwd(this.endYaw); this.end = { x: land.x + f.x * G.seat + Math.cos(this.endYaw) * -2.2, y: land.y + 1.5, z: land.z + f.z * G.seat - Math.sin(this.endYaw) * -2.2 };
    this.glide = Math.hypot(this.end.x - e.p.x, this.end.y - e.p.y, this.end.z - e.p.z) * 1.06;
    this.score(); this.lay();
  }
  /** The course. Taught in the first circle, water in the second, fire and four ways in the third, then a tail that lies until it flicks, then only its shadow. */
  private score() {
    const r = rng(Math.round(this.spec.p.x * 31 + this.spec.p.z * 17 + this.spec.p.y * 7) + 17), side = () => r() < 0.5 ? -1 : 1, tau = Math.PI * 2 * this.spec.radius, O = this.obstacles;
    const add = (turn: number, o: Partial<Obstacle>) => { if (turn * tau < this.spiral - 14) O.push({ s: turn * tau, dmg: G.rockDmg, rock: [], cols: [], fork: null, passed: false, ...o }); };
    const fork = (turn: number, ways: Way[], peril: Peril, o: { flick?: boolean; shadow?: boolean; lead?: number; dmg?: number } = {}) => add(turn, { dmg: o.dmg ?? G.falseDmg, rock: ways === LR ? TOOTH : ways === UD ? BLADE : THORN, fork: { ways, truth: ways[0], lie: ways[1], peril, flick: !!o.flick, shadow: !!o.shadow, lead: o.lead ?? G.sign } });
    const fire = (x: number, w = 1.5) => ({ kind: 'fire' as const, x, w }), water = (x: number, w: number) => ({ kind: 'water' as const, x, w });
    add(0.17, { rock: SPUR, dmg: 14 }); add(0.33, { rock: SHELF, dmg: 14 });
    fork(0.57, LR, 'rock', { lead: G.sign1, dmg: G.firstDmg }); fork(0.84, LR, 'rock', { dmg: 20 });
    add(1.13, { cols: [water(4.4, 3.4)], dmg: G.waterDmg }); { const k = side(); add(1.23, { rock: ring(k * 2.4, 1.1) }); }
    fork(1.48, UD, 'water'); fork(2.17, LR, 'water');
    { const k = side(); add(2.32, { cols: [fire(-k * 4.4, 2.1), fire(k * 0.8, 1.2)], dmg: G.fireDmg }); }
    fork(2.53, ALL, 'fire'); { const k = side(); add(2.88, { rock: ring(k * 2.6, 0.4) }); }
    fork(3.2, ALL, 'fire', { flick: true, lead: 4.3 }); add(3.33, { cols: [fire(-3.4, 2.4)], rock: [[18, 3.4, 5, 4.5, 3, 1.1]], dmg: G.fireDmg });
    fork(3.56, ALL, 'fire', { shadow: true, lead: 4.3 }); fork(3.84, ALL, 'fire', { flick: true, lead: 4.3 });
    fork(4.2, ALL, 'fire', { shadow: true, flick: true, lead: 4.6 }); if (this.spiral > 4.42 * tau) add(4.35, { rock: SPUR });
    // Only a long spiral reaches these.
    fork(4.66, ALL, 'fire', { flick: true, lead: 4.3 }); fork(4.96, ALL, 'fire', { shadow: true, lead: 4.3 }); fork(5.26, ALL, 'fire', { flick: true, lead: 4.3 });
  }
  /** Truth and lie are drawn afresh for each attempt: nothing here can be learned by heart. */
  private deal(h: Host) { for (const o of this.obstacles) if (o.fork && !o.passed) { const f = o.fork, pick = (w: Way[]) => w[Math.min(w.length - 1, Math.floor(h.rand() * w.length))]; f.truth = pick(f.ways); f.lie = pick(f.ways.filter(w => w !== f.truth)); } }
  /** Collision while he lies on the brink. */
  private lay() { const { p, yaw } = this.spec, at = (z: number, y: number) => { const q = local(p, yaw, 0, y, z); return q; }; this.solids = [part(`${this.spec.id}.bust`, at(1.2, -G.girth), G.girth * 0.8, G.girth, 3.2, yaw), part(`${this.spec.id}.neck`, at(-2.9, 0.5), 0.5, 0.9, 0.9, yaw)]; }

  // --- the rail -------------------------------------------------------------
  private helix(s: number): { p: V3; yaw: number } {
    const { centre: c, radius: R } = this.spec, phi = this.a0 - s / R, tau = Math.PI * 2 * R, sm = (a: number, b: number) => { const u = clamp((s / tau - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
    const k = G.stoopDrop, fall = (1 - 2 * k) * clamp(s / this.spiral, 0, 1.2) + k * (sm(...G.stoops[0]) + sm(...G.stoops[1]));
    return { p: { x: c.x + R * Math.cos(phi), y: lerp(this.y0, this.y1, fall), z: c.z + R * Math.sin(phi) }, yaw: -phi };
  }
  /** Middle of the tube `s` metres along: the spiral, then the glide to the ground, then the arrow's flight away. */
  rail(s: number): { p: V3; yaw: number } {
    if (s <= this.spiral) return this.helix(s);
    const a = this.helix(this.spiral), g = this.glide, u = (s - this.spiral) / g, e = this.end, f1 = fwd(this.endYaw);
    if (u > 1) { const w = s - this.spiral - g, h = 16 * (1 - Math.exp(-w / 16)); return { p: { x: e.x + f1.x * h, y: e.y + w * w / (w + 13), z: e.z + f1.z * h }, yaw: this.endYaw }; }
    const f0 = fwd(a.yaw), h00 = (1 + 2 * u) * (1 - u) ** 2, h10 = u * (1 - u) ** 2, h01 = u * u * (3 - 2 * u), h11 = u * u * (u - 1);
    return { p: { x: h00 * a.p.x + h10 * f0.x * g + h01 * e.x + h11 * f1.x * g, y: h00 * a.p.y - h10 * 1.2 + h01 * e.y - h11 * -0.4, z: h00 * a.p.z + h10 * f0.z * g + h01 * e.z + h11 * f1.z * g }, yaw: a.yaw + angDiff(this.endYaw, a.yaw) * (u * u * (3 - 2 * u)) };
  }
  /** Where the tube's (x, y) lies in the world at `s`. */
  tube(s: number, x: number, y: number): V3 { const r = this.rail(s); return { x: r.p.x + Math.cos(r.yaw) * x, y: r.p.y + y, z: r.p.z - Math.sin(r.yaw) * x }; }
  /** The offset his breast had when it passed `s`: his body goes where it went. */
  private was(s: number) { const L = this.log; for (let i = L.length - 1; i > 0; i--) if (L[i - 1].s <= s) { const a = L[i - 1], b = L[i], u = b.s > a.s ? clamp((s - a.s) / (b.s - a.s), 0, 1) : 1; return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) }; } return L[0] ?? { x: 0, y: 0 }; }
  /** His floating place before he takes the rail: backward like a boat, then round. */
  private berth(t: number): { p: V3; yaw: number } {
    const { p, yaw } = this.spec, q: V3 = { ...p, y: p.y - G.girth }; if (this.state === 'rest' || this.state === 'mount' || t <= 0) return { p: q, yaw };
    const f = fwd(yaw), B = G.backOff, e = this.helix(0), u = clamp(t / G.back, 0, 1), k = u * u * (1.5 - 0.5 * u), w = clamp((t - G.back) / (G.shove - G.back), 0, 1);
    const b = { x: q.x - f.x * B * k, y: q.y - 0.7 * k, z: q.z - f.z * B * k }; if (w <= 0) return { p: b, yaw };
    const T = G.shove - G.back, f1 = fwd(e.yaw), v0 = B * 1.5 / G.back * T, v1 = G.speed[0] * T, h00 = (1 + 2 * w) * (1 - w) ** 2, h10 = w * (1 - w) ** 2, h01 = w * w * (3 - 2 * w), h11 = w * w * (w - 1);
    return { p: { x: h00 * b.x - h10 * f.x * v0 + h01 * e.p.x + h11 * f1.x * v1, y: lerp(b.y, e.p.y, h01), z: h00 * b.z - h10 * f.z * v0 + h01 * e.p.z + h11 * f1.z * v1 }, yaw: yaw + angDiff(e.yaw, yaw) * w * w * (3 - 2 * w) };
  }
  private clock = 0;
  /** A point on his spine, `d` metres behind the breast (negative: along the neck), living and moving. The rig and the rider share it. */
  spine(d: number): V3 {
    const n = Math.max(0, -d) / G.neck, back = Math.max(0, d), fl = this.afloat, away = this.state === 'won' ? clamp(this.t * 1.5, 0, 1) : 0;
    // An eel: a wave runs down him, small at the rider and wide at the tail (17.104).
    const amp = (0.03 + 0.011 * back * back) * (0.35 + 0.65 * Math.min(1, fl * 2)) * (1 - 0.75 * this.stoop) * (1 - away * 0.9), w = Math.min(1.35, amp) * Math.sin(back * 0.62 - this.clock * 2.5), hv = Math.min(0.4, amp * 0.35) * Math.sin(back * 0.5 - this.clock * 1.9 + 1);
    let p = v(), yaw = 0;
    if (fl > 0) {
      const s = this.s - d, o = d > 0 ? this.was(s) : { x: this.x + this.dx * n * 0.22, y: this.y + this.dy * n * 0.22 }, r = this.rail(s); yaw = r.yaw; p = { x: r.p.x + Math.cos(yaw) * o.x, y: r.p.y + o.y, z: r.p.z - Math.sin(yaw) * o.x };
    }
    if (fl < 1) {
      const t = this.state === 'shove' ? this.t : this.state === 'fly' ? G.shove + this.t : 0; let q = this.berth(t).p, y = this.berth(t).yaw; const step = 0.9, afloat = this.state !== 'rest' && this.state !== 'mount' ? clamp(t / 1.5, 0, 1) : 0;
      if (d < 0) q = local(q, y, 0, 0, d);
      for (let k = 0; k < d; k += step) { const m = Math.min(step, d - k), b = fwd(this.berth(t - (k + m / 2) * 0.13).yaw); q = { x: q.x - b.x * m, y: q.y - m * Math.min(0.75, Math.max(0, k - 2.5) * 0.11) * (1 - afloat * 0.9), z: q.z - b.z * m }; }
      y = this.berth(t - d * 0.13).yaw; const e = fl * fl * (3 - 2 * fl); p = fl > 0 ? { x: lerp(q.x, p.x, e), y: lerp(q.y, p.y, e), z: lerp(q.z, p.z, e) } : q; yaw = fl > 0 ? y + angDiff(yaw, y) * e : y;
    }
    // The neck lifts, and cranes toward what the face pretends to look at.
    const up = n ** 1.4 * lerp(1.75, 0.35, Math.max(this.stoop, away)) + n * n * this.face.y * 1.1, sx = w + n * n * this.face.x * 1.5;
    return { x: p.x + Math.cos(yaw) * sx, y: p.y + hv + up + 0.05 * Math.sin(this.clock * 1.6), z: p.z - Math.sin(yaw) * sx };
  }
  /** Which way his body runs at `d`. */
  yawAt(d: number) { const a = this.spine(d - 0.4), b = this.spine(d + 0.4); return yawOf(a.x - b.x, a.z - b.z); }
  get yaw() { const y = this.rail(this.s - G.seat).yaw; if (this.afloat >= 1) return y; return this.yawAt(G.seat); }
  /** Which way the rider looks: into the turn, so that what is coming stands in the middle of the picture. The stick is read in this frame. */
  get look() { return this.yaw + G.lookIn * Math.min(1, this.afloat * 2) * (this.state === 'fly' || this.state === 'land' ? 1 : 0); }
  /** How steeply the rail falls at `s`: metres down for each metre along. */
  slope(s: number) { return (this.rail(s - 0.5).p.y - this.rail(s + 0.5).p.y); }
  /** Where the rider's feet are. As the grip goes, the wind lifts him off and back. */
  seat(): V3 { const p = this.spine(G.seat), k = 1 - this.grip, f = fwd(this.yaw); return { x: p.x - f.x * k * 0.7, y: p.y + G.girth - 0.74 + k * 0.75, z: p.z - f.z * k * 0.7 }; }
  /** Seconds until he reaches `s` at this pace. */
  eta(s: number) { return (s - this.s) / Math.max(3, this.v); }
  /** The fork he is signing now. */
  get signing(): Obstacle | null { for (let i = Math.max(0, this.next - 1); i < Math.min(this.obstacles.length, this.next + 1); i++) { const o = this.obstacles[i]; if (o.fork && this.eta(o.s) < o.fork.lead && this.eta(o.s) > -0.45) return o; } return null; }

  // --- the ride -------------------------------------------------------------
  override prompt(h: Host) { return this.state === 'rest' && inZone(h.player.p, this.spec.mount) ? 'Mount his shoulders' : null; }
  override tick(h: Host, inp: Input) {
    const P = h.player; this.clock += DT * (1 + this.stoop + (this.state === 'fly' ? 0.25 : 0)); this.jolt += DT;
    if (!this.rolled) { this.rolled = true; this.deal(h); }
    switch (this.state) {
      case 'rest': {
        this.quiver = 0.5; if (Math.floor(this.t / 4) !== Math.floor((this.t - DT) / 4)) h.cue('quiver', this.spine(G.trunk), 0.4);
        if (this.prompt(h) && h.pressed('interact')) { this.from = { ...P.p }; this.solids = []; h.rebuild(); this.to('mount'); h.flag(`${this.spec.id}.mounted`); h.cue('mount', P.p); h.seat(P.p, P.yaw); }
        break;
      }
      case 'mount': {
        const u = clamp(this.t / G.mount, 0, 1), e = u * u * (3 - 2 * u), q = this.seat(), y = this.yaw; h.seat({ x: lerp(this.from.x, q.x, e), y: lerp(this.from.y, q.y, e) + Math.sin(e * Math.PI) * 0.9, z: lerp(this.from.z, q.z, e) }, P.yaw + angDiff(y, P.yaw) * 0.12);
        this.film(0); if (u >= 1) { this.to('shove'); h.cue('shove', this.spec.p); h.say('objective', 'Ride him down'); } break;
      }
      case 'shove': {
        this.quiver *= 0.98; this.s = 0; this.v = G.speed[0]; h.seat(this.seat(), this.look); this.film(0); this.lean(inp, 0);
        if (this.t >= G.shove) { this.begin(0); this.afloat = 0.001; this.to('fly'); h.cue('afloat', P.p); h.say('hint', 'Lean him left and right, up and down'); }
        break;
      }
      case 'fly': this.fly(h, inp); break;
      case 'lost': {
        this.s += this.v * DT; if (this.t >= G.fall) { this.to('fly'); this.tries++; P.hp = Math.max(P.hp, G.reseatHp); this.seatAt(h); h.cue('caught', P.p); } break;
      }
      case 'land': {
        this.lean(NO_INPUT, 0); this.x *= 0.97; this.y *= 0.97; this.signs(h); const left = this.spiral + this.glide - this.s; this.v += (clamp(left / G.slow * 1.6, 0.6, G.speed[4]) - this.v) * DT * 3; this.s = Math.min(this.spiral + this.glide, this.s + this.v * DT); this.track(); h.seat(this.seat(), this.look); this.film(0);
        if (left < 0.12) { h.release(); h.place(this.spec.land, this.endYaw); P.state = 'ground'; h.cue('setdown', this.spec.land); this.win(); }
        break;
      }
      // "He sped away as arrow from the string" (17.136).
      case 'won': if (this.t > G.settle && this.t < 9) { if (this.t - DT <= G.settle) h.cue('away', this.spine(0)); this.s += (4 + (this.t - G.settle) ** 2 * 30) * DT; this.track(); } this.face.x *= 0.95; this.face.y *= 0.95; this.sting.x *= 0.95; this.sting.y *= 0.95; break;
    }
  }
  private begin(s: number) { this.s = s; this.x = this.y = this.dx = this.dy = this.leanX = this.leanY = 0; this.grip = 1; this.held = 0; this.stall = this.stoop = this.hidden = this.strike = 0; this.face = v(); this.sting = v(); this.log = [{ s: s - 60, x: 0, y: 0 }, { s, x: 0, y: 0 }]; this.next = this.obstacles.findIndex(o => o.s > s); if (this.next < 0) this.next = this.obstacles.length; this.obstacles.forEach((o, i) => { o.passed = i < this.next; }); this.trueFor = 0; this.v = G.speed[Math.min(4, this.circle)]; this.jolt = 9; }
  /** Back upon his shoulders, where the last whole circle closed. */
  private seatAt(h: Host) { this.begin(Math.max(0, this.circle * Math.PI * 2 * this.spec.radius - G.reseatBack)); this.afloat = 1; this.deal(h); h.seat(this.seat(), this.look); }
  private lean(inp: Input, k: number) {
    // Stick into his own frame: right is outward, forward is up.
    const y = this.look, f = fwd(y), m = Math.max(1, Math.hypot(inp.mx, inp.mz)), ix = (inp.mx * Math.cos(y) - inp.mz * Math.sin(y)) / m * k, iy = (inp.mx * f.x + inp.mz * f.z) / m * k;
    const a = 1 - Math.exp(-DT / G.leanTau), b = 1 - Math.exp(-DT / G.moveTau); this.leanX += (ix - this.leanX) * a; this.leanY += (iy - this.leanY) * a;
    this.dx += (this.leanX * G.vx - this.dx) * b; this.dy += (this.leanY * G.vy - this.dy) * b; this.x += this.dx * DT; this.y += this.dy * DT;
    if (Math.abs(this.x) > G.tubeX) { this.x = Math.sign(this.x) * G.tubeX; this.dx = 0; } if (Math.abs(this.y) > G.tubeY) { this.y = Math.sign(this.y) * G.tubeY; this.dy = 0; }
  }
  private track() { this.log.push({ s: this.s, x: this.x, y: this.y }); while (this.log.length > 2 && this.log[1].s < this.s - 34) this.log.shift(); }
  private fly(h: Host, inp: Input) {
    const tau = Math.PI * 2 * this.spec.radius, turn = this.s / tau, P = h.player; this.afloat = Math.min(1, this.afloat + DT / G.join); this.holding = inp.parry;
    // Wounds do not close in this wind; only a circle finished gives breath back.
    P.sinceHurt = Math.min(P.sinceHurt, 3);
    // Pace. Before each stoop he hangs, weary; then he drops.
    const i = G.stoops.findIndex(([a, b]) => { const lead = (a - turn) * tau; return lead < G.hang * G.stall && turn < b; }), st = i < 0 ? null : G.stoops[i]; let want: number = G.speed[Math.min(4, Math.floor(turn + 1e-6))], ease = 1.6;
    const inStoop = !!st && turn >= st[0], hanging = !!st && !inStoop;
    if (hanging) { if (this.tellAt !== i + 1) { this.tellAt = i + 1; h.cue('stoop-tell', P.p, i + 1); if (this.told < 1) { this.told = 1; h.say('hint', 'He stoops. Hold parry to hold fast'); } } want = G.hang; ease = 4; }
    else this.tellAt = inStoop ? this.tellAt : 0;
    if (inStoop) { if (this.stoop < 0.01) h.cue('stoop', P.p, i + 1); const u = (turn - st![0]) / (st![1] - st![0]); want = lerp(G.stoopSpeed, want, clamp((u - 0.75) / 0.25, 0, 1) * 0.7); ease = 2.4; }
    this.stall += ((hanging ? 1 : 0) - this.stall) * DT * 5; this.stoop += ((inStoop && turn < st![1] - 0.03 ? 1 : 0) - this.stoop) * DT * 4; if (!inStoop && this.stoop < 0.02) this.stoop = 0;
    this.v += (want - this.v) * DT * ease;
    // Seat.
    this.held = this.holding ? this.held + DT : Math.max(0, this.held - G.rest * DT); const was = this.grip, tired = this.held > G.tire;
    if (tired && !this.weary) { this.weary = true; h.say('hint', 'Your hands tire. Let go, and hold only when he stoops'); }
    if (tired) this.grip -= G.tireLoss * DT; else if (inStoop && !this.holding) this.grip -= G.gripLoss * DT * clamp(this.stoop * 1.4, 0, 1); else this.grip = Math.min(1, this.grip + (this.holding ? G.gripHeld : G.gripBack) * DT);
    if (this.grip < 0.5 && was >= 0.5) h.cue('slip', P.p);
    this.lean(inp, this.holding ? G.holdLean : 1);
    const s0 = this.s; this.s += this.v * DT; this.track(); this.signs(h);
    if ((this.stroke += DT * (1 - this.stoop)) > 1.5) { this.stroke = 0; h.cue('stroke', this.spine(0)); }
    // What he meets.
    const o = this.obstacles[this.next];
    if (o && this.s >= o.s) {
      this.next++; o.passed = true; const hit = strikes(o, this.x, this.y); if (o.fork) { this.warned.push(this.trueFor); this.trueFor = 0; }
      if (hit) {
        const kind = hit === 'false' ? o.fork!.peril : hit; h.cue(`hit-${kind}`, P.p, o.dmg / G.falseDmg); this.jolt = 0; this.grip -= this.holding ? G.gripHitHeld : G.gripHit; this.dx += this.x > 0 ? -5 : 5; if (kind === 'water') this.dy -= 7;
        if (hit === 'false' && this.told < 2) { this.told = 2; h.say('hint', 'His face lied. Watch the tail'); }
        h.hurt(o.dmg, null); if (P.hp <= 0) return;
      } else { h.cue('pass', P.p, o.fork ? 1 : 0.5); }
    }
    const crossed = Math.floor(this.s / tau + 1e-9); if (crossed > this.circle && crossed > Math.floor(s0 / tau + 1e-9)) { this.circle = crossed; h.flag(`${this.spec.id}.circle${crossed}`); h.cue('circle', P.p, crossed); P.hp = Math.min(100, P.hp + G.heal); this.strikeAt = 0.001; h.cue('sting', this.spine(G.virgil)); if (crossed === 1) h.cue('whirlpool', P.p); if (crossed === 2) h.cue('laments', P.p); }
    // The sting is meant for Virgil, who sits midway for that reason (17.83-84).
    if (this.strikeAt > 0) { const b = this.strikeAt; this.strikeAt += DT; const u = this.strikeAt; this.strike = u < 0.55 ? (u / 0.55) ** 3 : Math.max(0, 1 - (u - 0.55) / 0.8); if (b < 0.55 && u >= 0.55) h.cue('turned', this.spine(G.virgil)); if (u > 1.4) this.strikeAt = this.strike = 0; }
    if (this.grip <= 0) { this.lost++; this.to('lost'); h.cue('lost', P.p); this.camera = null; const f = fwd(this.yaw); h.fling(-f.x * 2 + f.x * this.v * 0.6, 4, -f.z * 2 + f.z * this.v * 0.6); return; }
    h.seat(this.seat(), this.look); this.film(1);
    if (this.s >= this.spiral) { this.to('land'); h.cue('landing', P.p); }
  }
  private strikeAt = 0; private weary = false;
  /** Face and tail. The lie is slow and mild; the truth, when it turns, cracks like a whip. */
  private signs(h: Host) {
    const o = this.signing, f = o?.fork, left = o ? this.eta(o.s) : 0, lying = !!f && f.flick && left > G.flick, F = f ? WAY[f.lie] : v(), S = f ? lying ? WAY[f.lie] : WAY[f.truth] : v();
    const a = 1 - Math.exp(-DT / 0.26), b = 1 - Math.exp(-DT / (f ? 0.11 : 0.4)); this.face.x += (F.x - this.face.x) * a; this.face.y += (F.y - this.face.y) * a; this.sting.x += (S.x - this.sting.x) * b; this.sting.y += (S.y - this.sting.y) * b;
    this.hidden += ((f?.shadow || this.obstacles[this.next]?.fork?.shadow && this.eta(this.obstacles[this.next].s) < 5.6 ? 1 : 0) - this.hidden) * DT * 4; this.quiver += ((f && !lying ? 1 : 0) - this.quiver) * DT * 7;
    if (f && o && !o.passed) {
      if (this.lastSign !== o) { this.lastSign = o; this.flicked = false; h.cue('sign', this.spine(-G.neck), f.ways.length); }
      if (f.flick && !lying && !this.flicked) { this.flicked = true; h.cue('flick', this.spine(G.seat)); }
      if (left < G.reveal && !this.broke) { this.broke = true; h.cue(`break-${f.peril}`, this.tube(o.s, 0, 0)); }
      if (left > G.commit && this.sting.x * WAY[f.truth].x + this.sting.y * WAY[f.truth].y > 0.8) this.trueFor += DT;
    } else this.broke = false;
  }
  private lastSign: Obstacle | null = null; private flicked = false; private broke = false;
  private film(k: number) {
    const flying = this.afloat, ahead = flying > 0 ? this.tube(this.s + 15 + this.stoop * 4, this.x * 0.75 + 3.2, this.y * 0.8 + 1.4) : local(this.spine(0), this.yaw, 0, 1.4, -12), e = clamp(this.state === 'mount' ? this.t / G.mount : 1, 0, 1);
    this.camera = { dist: lerp(5, lerp(10.4, 8.2, this.stoop), e), height: lerp(0, lerp(1.6, 6.5, this.stoop), e), fov: lerp(62, lerp(72, 88, this.stoop) + this.stall * -5, e), roll: k * (0.05 - this.leanX * 0.1 + (this.jolt < 0.5 ? Math.sin(this.jolt * 40) * 0.05 * (1 - this.jolt * 2) : 0) + this.stoop * Math.sin(this.clock * 9) * 0.012), look: ahead };
  }
  /** No save is made in the air. */
  override keep() { return this.won ? { won: true } : this.state === 'rest' ? {} : null; }
  /** Long gone. */
  override restore(_h: Host, was: Record<string, unknown>) { if (!was.won) return; this.solids = []; this.s = this.spiral + this.glide + 9000; this.win(); this.t = 99; }
  override reset(h: Host) {
    if (this.state === 'rest') return; this.tries++;
    if (this.state === 'mount' || this.state === 'shove') { this.lay(); this.to('rest'); this.camera = null; return; }
    // The checkpoint is on the brink, but he has not let go of what you have flown.
    this.to('fly'); this.seatAt(h);
  }

  // --- how to win -----------------------------------------------------------
  /** A number that is fixed for this obstacle and this attempt, so the novice errs the same way throughout. */
  private luck(i: number, salt: number) { const q = Math.sin(i * 127.1 + this.tries * 311.7 + this.lost * 57.3 + salt * 74.7 + this.spiral + (this.obstacles[i]?.fork ? 'LRUD'.indexOf(this.obstacles[i].fork!.truth) * 3.3 : 0)) * 43758.5453; return q - Math.floor(q); }
  override advise(h: Host, skill: number, n: number): Input | null {
    if (this.state === 'rest') { const m = this.spec.mount.c; return this.prompt(h) && hdist(h.player.p, m) < 1.2 ? { ...NO_INPUT, interact: n % 20 < 2 } : toward(h.player.p, m, false); }
    const inp: Input = { ...NO_INPUT }; if (this.state !== 'fly') return inp;
    const slow = 1 - skill, tau = Math.PI * 2 * this.spec.radius, turn = this.s / tau, late = 0.1 + slow * 1.3, i = G.stoops.findIndex(([a, b]) => turn > a - 0.03 * skill + slow * 0.13 && turn < b - 0.02);
    const o = this.obstacles[this.next], left = o ? this.eta(o.s) : 99; let tx = 0, ty = 0, urgent = false;
    if (o && left < (o.fork ? o.fork.lead : 4.2) - late) {
      const miss = this.luck(this.next, 1), f = o.fork; let truth: Way | null = null;
      if (f) { const seen = this.sting.x * WAY[f.truth].x + this.sting.y * WAY[f.truth].y > 0.7; truth = miss < slow * (this.told < 2 ? 0.8 : 0.6) ? f.lie : seen && (!f.flick || left < G.flick - late * 0.8) ? f.truth : null; }
      if (f ? truth : miss > slow * 0.22) {
        let best = 1e9; for (let x = -6; x <= 6; x += 0.75) for (let y = -3; y <= 3; y += 0.75) { if (f ? strikes({ ...o, fork: { ...f, truth: truth! } }, x, y, 0.4) : strikes(o, x, y, 0.55)) continue; const d = Math.hypot(x - this.x, y - this.y) + Math.hypot(x, y) * 0.15; if (d < best) { best = d; tx = x; ty = y; } }
        urgent = strikes(o, this.x + this.dx * 0.25, this.y + this.dy * 0.25, 0.1) !== null;
      }
    }
    // Hold fast in the fall, and let go only to lean clear of what is coming.
    if (i >= 0 && !(this.luck(i, 5) < slow * 0.5 && this.grip > 0.3)) inp.parry = !(urgent && left < 1.5 && this.grip > 0.35);
    const ex = clamp((tx - this.x) * 0.9 - this.dx * 0.28, -1, 1), ey = clamp((ty - this.y) * 1.1 - this.dy * 0.28, -1, 1), y = this.look, f = fwd(y), wob = slow * 0.25 * Math.sin(n * 0.05);
    inp.mx = Math.cos(y) * (ex + wob) + f.x * ey; inp.mz = -Math.sin(y) * (ex + wob) + f.z * ey; return inp;
  }
  override hash() { return [this.s, this.v, this.x, this.y, this.grip, this.held, this.circle, this.lost, this.next, this.sting.x, this.sting.y]; }
}
