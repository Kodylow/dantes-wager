import type { Input, V3, Zone } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import type { World } from '../world.ts';
import { clamp, DT, hdist, inZone, lerp, turn, yawOf } from '../math.ts';
import { Being, toward } from './base.ts';
import type { MalebrancheSpec, Host } from './types.ts';

/** Every number that shapes the encounter. Metres, seconds, health points. */
const M = {
  escort: {
    grace: 2.5, halts: [0.26, 0.54, 0.8], haltFor: [5, 7.5, 6], haltRoom: 2.6, slots: [[3.8, 0], [2.3, -1.7], [2.6, 1.6], [0.5, -2], [0.2, 2], [-1.8, -1.7], [-2.1, 1.7], [-5.8, 0.8]],
    /** Suspicion, 0 to 1: at 1 they turn on you early. */
    strike: 0.5, flinch: 0.28, run: 0.4, stray: 0.35, dawdle: 0.09, dawdleAfter: 6, cool: 0.06,
  },
  jab: { tell: 0.8, thrust: 0.22, hold: 0.4, short: 0.55, gap: [1.1, 2.4] },
  signal: { calm: 2.1, early: 1.4, horn: 0.95 },
  /** The pack runs at `base` + `band` for each metre of lead beyond `near`: a clean runner settles about 7 m ahead, a walker is caught. */
  pack: { base: 6.2, band: 0.35, near: 3, max: 11, rest: 14, grace: 1.6 },
  mood: { run: 0, breath: -1.6, squeeze: 0.3, crescendo: 0.55 },
  snatch: { from: 2.6, reach: 3.2, tell: 0.75, dmg: 22, back: 7, hold: 0.9, whiff: 0.5 },
  drop: { lead: 7.3, tell: 0.95, r: 1.35, off: 0.9, dmg: 22, squat: 1.1 },
  bar: { lead: 11.5, tell: 0.75, wait: 3.2, low: 0.45, dmg: 18 },
  pinch: { lead: 10, tell: 0.75, trigger: 1.3, flash: 0.2, reach: 2.4, dmg: 24, wait: 3.4, again: 24 },
  hook: { lead: 6.2, tell: 0.8, r: 1.45, off: 1.3, dmg: 18 },
  ahead: 27,
  /** The first ambush leaves room to turn and run. Emptier ground than `gap` gets a second blow `combo` metres after the first. No two blows land within `mercy`. */
  first: 24, gap: 30, combo: 10, mercy: 0.9,
  hoist: { below: 3.2, dmg: 35, dur: 1.2, back: 8 },
  bank: { from: 6.6, to: 2.5, speed: 0.62, trust: 2.4, letGo: 0.3, pour: 12, stabAt: 3.6, tell: 0.95, every: 1.7, dmg: 14, past: 2.2, remind: 9 },
  take: 1, slide: 3, sag: 0.5,
} as const;
const NAMES = ['Barbariccia', 'Alichino', 'Calcabrina', 'Cagnazzo', 'Libicocco', 'Draghignazzo', 'Ciriatto', 'Graffiacane', 'Farfarello', 'Rubicante'] as const;
export type DevilName = (typeof NAMES)[number];
const [BARB, ALI, CALC, CAGN, LIBI, DRAG, CIRI, GRAF, FARF, RUBI] = NAMES.map((_, i) => i);

export type DevilAct = 'stand' | 'march' | 'jab' | 'signal' | 'run' | 'fly' | 'poise' | 'plunge' | 'squat' | 'low' | 'high' | 'pinch' | 'hook' | 'snatch' | 'gaffed' | 'grapple' | 'fall' | 'fan' | 'stab' | 'balk' | 'hoist';
/** One of the ten. The rig draws all of this and decides none of it. */
export interface Devil {
  name: DevilName; p: V3; vel: V3; yaw: number; act: DevilAct; /** Seconds in `act`. */ t: number;
  /** Feet above whatever is under them. Above about 0.4 he is on the wing. */ alt: number;
  /** Where the point of his gaff wants to be. */ aim: V3 | null;
  /** 0..1 each: mouth, tongue between the teeth, and what he means by you (seen with *sense*). */ jaw: number; tongue: number; malice: number;
  /** Gone from the hunt: gaffed, or in the pitch. */ out: boolean;
}
type BeatKind = 'drop' | 'low' | 'high' | 'pair' | 'hook';
export interface Beat { kind: BeatKind; /** Metres along the path. */ s: number; side: number; who: number[]; state: 'wait' | 'sent' | 'tell' | 'live' | 'done'; t: number; p: V3; yaw: number; hit: boolean; from: number; /** Reach of a blow that marks the ground, and its warning in seconds. 0 if it marks none. */ r: number; tell: number }
type Mood = keyof typeof M.mood;

/** The dike as a line that can be measured along. */
class Track {
  pts: V3[]; cum = [0]; len: number;
  constructor(pts: V3[]) { this.pts = pts; for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + hdist(pts[i - 1], pts[i])); this.len = this.cum[pts.length - 1]; }
  private seg(s: number) { let i = 1; while (i < this.pts.length - 1 && this.cum[i] < s) i++; return i; }
  dir(s: number) { const i = this.seg(s), a = this.pts[i - 1], b = this.pts[i], d = hdist(a, b) || 1; return { x: (b.x - a.x) / d, z: (b.z - a.z) / d }; }
  /** `lat` is metres to the runner's right. */
  at(s: number, lat = 0, up = 0): V3 {
    const i = this.seg(s), a = this.pts[i - 1], b = this.pts[i], d = this.dir(s), k = s - this.cum[i - 1], u = clamp(k / (this.cum[i] - this.cum[i - 1] || 1), 0, 1);
    return { x: a.x + d.x * k - d.z * lat, y: lerp(a.y, b.y, u) + up, z: a.z + d.z * k + d.x * lat };
  }
  /** Nearest place on the line, preferring to stay near `hint` where the path runs back beside itself. */
  near(p: V3, hint?: number): number {
    let best = 0, bs = Infinity;
    for (let i = 1; i < this.pts.length; i++) {
      const a = this.pts[i - 1], b = this.pts[i], x = b.x - a.x, z = b.z - a.z, l = x * x + z * z || 1, u = clamp(((p.x - a.x) * x + (p.z - a.z) * z) / l, 0, 1), s = this.cum[i - 1] + u * Math.sqrt(l);
      const c = Math.hypot(a.x + x * u - p.x, a.z + z * u - p.z) + Math.abs(lerp(a.y, b.y, u) - p.y) * 0.4 + (hint === undefined ? 0 : Math.max(0, Math.abs(s - hint) - 8) * 0.3);
      if (c < bs) { bs = c; best = s; }
    }
    return best;
  }
  floor(s: number) { let y = Infinity; for (let i = 0; i < this.pts.length; i++) if (this.cum[i] > s - 12 && this.cum[i] < s + 16) y = Math.min(y, this.pts[i].y); return Math.min(y, this.at(s).y); }
}
/** A steady coin for the bot, which may read but not roll the sim's dice. */
const coin = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const ease = (u: number) => u * u * (3 - 2 * u);
/** Distance run along the rock, 0..1: gathering, headlong, then held. */
const sluice = (u: number) => (u < 0.5 ? u * u : u < 0.88 ? 0.25 + u - 0.5 : 0.63 + (u - 0.88) - (u - 0.88) ** 2 / 0.24) / 0.69;

/** Ten devils who walk you kindly along the pitch, then hunt you to a ledge where the only way on is to stop running (21.118-23.57). */
export class Malebranche extends Being<MalebrancheSpec> {
  readonly track: Track; readonly devils: Devil[];
  /** Player's and the pack front's place along the path. */ s = 0; front = 0;
  /** Escort: 0 calm, 1 they turn early. */ suspicion = 0;
  /** *Sense* is held: show what they mean. */ sensing = false;
  /** 0..1 as the signal nears: they look to their leader and wet their tongues. */ omen = 0;
  mood: Mood = 'run'; beats: Beat[] = [];
  /** Bank: how nearly the player has let go, 0..1, and how near the ring of hooks has come. */ trust = 0; ring: number = M.bank.from;
  /** The guide. Seen from the last stretch on: at the brink, then with you on his breast. `lie` 0 standing, 1 supine. */
  virgil: { p: V3; yaw: number; on: boolean; lie: number; hold: number };
  halted = false;
  /** Seconds the pack is held back. */ private hold = 0; private safe = 0; private prev = 0; private betrayAt: number; private idle = 0; private far = 0; private jabIn = 2; private jab: { who: number; flinched: boolean } | null = null; private halt = -1; private warned = 0; private moved = true;
  private grab: number | null = null; private hoist: { t: number; from: V3; to: V3 } | null = null; private stab: { who: number; t: number } | null = null; private stabIn = 0.6; private chute: V3[] = []; private begun = 0; private feet: number[] = NAMES.map(() => 0);
  constructor(spec: MalebrancheSpec) {
    super(spec); this.track = new Track(spec.path); this.betrayAt = this.track.cum[clamp(spec.betray, 1, spec.path.length - 1)];
    this.devils = NAMES.map((name, i) => { const k = 3 + Math.floor(i / 2) * 1.9, lat = i ? (i % 2 ? 1 : -1) * 1.75 : 0, p = this.track.at(i ? k : 13, lat), d = this.track.dir(k); return { name, p, vel: { x: 0, y: 0, z: 0 }, yaw: i ? yawOf(d.z * Math.sign(lat), -d.x * Math.sign(lat)) : yawOf(-d.x, -d.z), act: 'stand', t: i, alt: 0, aim: null, jaw: 0, tongue: 0, malice: 0.3, out: false }; });
    const e = this.brink(spec.ledge.c); this.virgil = { p: e, yaw: yawOf(spec.ledge.c.x - e.x, spec.ledge.c.z - e.z), on: false, lie: 0, hold: 0 };
  }
  /** The lip of the ledge on the way from `p` to the foot. */
  private brink(p: V3): V3 {
    const { ledge: z, foot } = this.spec, y = this.track.pts[this.track.pts.length - 1].y, dx = foot.x - p.x, dz = foot.z - p.z, d = Math.hypot(dx, dz) || 1, x = dx / d, w = dz / d;
    const kx = x ? (z.c.x + Math.sign(x) * z.h.x - p.x) / x : 1e9, kz = w ? (z.c.z + Math.sign(w) * z.h.z - p.z) / w : 1e9, k = clamp(Math.min(kx, kz) - 0.7, 0, d);
    return { x: p.x + x * k, y, z: p.z + w * k };
  }
  private get ledge(): Zone { const { c, h } = this.spec.ledge; return { c, h: { x: h.x + 0.4, y: Math.max(3, h.y), z: h.z + 0.4 } }; }
  /** Metres the pack is behind. */
  get gap() { return this.s - this.front; }
  get able() { return this.devils.filter(d => !d.out).length; }

  // --- reading the ground ----------------------------------------------------
  /** Level, straight, open footing from `s - back` to `s + ahead`, a lane and a half wide. */
  private open(w: World, s: number, back: number, ahead: number): boolean {
    if (s - back < 0 || s + ahead > this.track.len) return false;
    const y = this.track.at(s).y, d = this.track.dir(s);
    for (let k = -back; k <= ahead; k += 0.7) {
      const e = this.track.dir(s + k); if (e.x * d.x + e.z * d.z < 0.98) return false;
      for (const l of [-1, 0, 1]) { const q = this.track.at(s + k, l), g = w.ground(q.x, q.z, y + 0.45); if (!g || Math.abs(g.y - y) > 0.3 || w.blocked(q.x, y + 0.05, q.z, 0.3, 1.7)) return false; }
    }
    return true;
  }
  /** Which side the pitch is on: 1 right, -1 left. */
  private pitch(w: World, s: number, either: number): number {
    const bare = (l: number) => { const q = this.track.at(s, l * 4.2), g = w.ground(q.x, q.z, q.y + 0.6); return (!g || g.y < q.y - 2) && !w.blocked(q.x, q.y + 0.5, q.z, 0.3, 1.5); }, r = bare(1), l = bare(-1);
    return r === l ? either : r ? 1 : -1;
  }
  /** Room to stand beside the lane before a wall. */
  private room(w: World, s: number, side: number): number { let l = 0.8; for (; l < 2; l += 0.3) { const q = this.track.at(s, side * (l + 0.3)); if (w.blocked(q.x, q.y + 0.4, q.z, 0.35, 1.4)) break; } return l; }

  // --- the ten ---------------------------------------------------------------
  private act(i: number, a: DevilAct) { const d = this.devils[i]; if (d.act !== a) { d.act = a; d.t = 0; if (a !== 'jab' && a !== 'stab') d.aim = null; } }
  /** Carry devil `i` toward a point, on foot where there is ground and on the wing where there is not. */
  private go(h: Host, i: number, to: V3, sp: number, o: { fly?: boolean; face?: V3; stiff?: number } = {}) {
    const d = this.devils[i], P = h.player.p, k = o.stiff ?? 5; let x = (to.x - d.p.x) * k, z = (to.z - d.p.z) * k; const m = Math.hypot(x, z); if (m > sp) { x *= sp / m; z *= sp / m; }
    const a = 1 - Math.exp(-9 * DT); d.vel.x += (x - d.vel.x) * a; d.vel.z += (z - d.vel.z) * a;
    // They crowd, but they part for one another and never pin the player.
    if (d.act !== 'grapple' && d.act !== 'hoist') for (const e of [P, ...this.devils.filter((q, j) => j !== i && !q.out).map(q => q.p)]) { const q = hdist(e, d.p), r = e === P ? 1.25 : 1.05; if (q < r && q > 0.01 && Math.abs(e.y - d.p.y) < 1.8) { const f = (r - q) * 9; d.vel.x += (d.p.x - e.x) / q * f * 0.5; d.vel.z += (d.p.z - e.z) / q * f * 0.5; } }
    d.p.x += d.vel.x * DT; d.p.z += d.vel.z * DT;
    const g = h.world.ground(d.p.x, d.p.z, d.p.y + 1.35, 0.1), on = g && g.y > to.y - 2.2 ? g.y : null, y = o.fly || on === null ? to.y : on, vy = clamp((y - d.p.y) * 7, -22, 9);
    d.vel.y += (vy - d.vel.y) * (1 - Math.exp(-12 * DT)); d.p.y += d.vel.y * DT; if (on !== null && d.p.y < on) { d.p.y = on; d.vel.y = Math.max(0, d.vel.y); }
    d.alt = on === null ? Math.max(1, d.p.y - to.y + 1) : d.p.y - on;
    const v = Math.hypot(d.vel.x, d.vel.z), f = o.face ? yawOf(o.face.x - d.p.x, o.face.z - d.p.z) : v > 0.6 ? yawOf(d.vel.x, d.vel.z) : d.yaw; d.yaw = turn(d.yaw, f, (v > 5 ? 9 : 5) * DT);
    // Footfalls and wingbeats, for the ear.
    const n = this.feet[i]; this.feet[i] += d.alt < 0.3 ? v * DT / 1.35 : DT * 2.6; if (Math.floor(this.feet[i]) > Math.floor(n) && (d.alt > 0.3 || v > 1) && hdist(d.p, P) < 14) h.cue(d.alt < 0.3 ? 'hoof' : 'wingbeat', d.p, i === CIRI ? 1 : 0.5);
  }
  private chest(h: Host, up = 1.2): V3 { const p = h.player.p; return { x: p.x, y: p.y + up, z: p.z }; }

  // --- running ---------------------------------------------------------------
  tick(h: Host, inp: Input) {
    const P = h.player; this.sinceHurt = P.sinceHurt; if (!this.begun) { this.begun = 1; this.s = this.prev = this.track.near(P.p); this.to('escort'); h.say('hint', 'Walk with them. Do not run, and do not strike.'); h.cue('form', this.devils[BARB].p); }
    this.sensing = inp.sense; for (const d of this.devils) { d.t += DT; d.tongue = Math.max(0, d.tongue - DT * 3); d.jaw += ((this.sensing ? 0.25 : 0.1) + 0.1 * Math.sin(d.t * 2.1 + d.name.length) - d.jaw) * 6 * DT; }
    if (this.state !== 'won' && this.state !== 'slide' && this.state !== 'taken' && !this.hoist) { this.prev = this.s; this.s = this.track.near(P.p, this.s); if (P.state === 'ground') this.safe = this.s; }
    switch (this.state) {
      case 'escort': this.escort(h, inp); break;
      case 'signal': this.signal(h); break;
      case 'chase': this.chase(h, inp); break;
      case 'bank': this.bank(h, inp); break;
      case 'taken': case 'slide': this.carried(h); break;
      case 'won': this.rim(h); break;
    }
    if (this.state === 'escort' || this.state === 'signal' || this.state === 'chase') this.pitchfall(h);
    this.virgil.on ||= this.state === 'chase' && this.s > this.track.len - 45;
  }

  // 1. The false escort -------------------------------------------------------
  private escort(h: Host, inp: Input) {
    const P = h.player, E = M.escort, k = this.track, side = this.pitch(h.world, this.s, 1), sp = Math.hypot(P.vel.x, P.vel.z), end = this.betrayAt, was = this.suspicion;
    this.camera = { dist: 5.2, height: 0.5 }; this.omen = clamp((this.s - end + 14) / 14, 0, 1);
    // Barbariccia stops the file to look over the pitch. Nerve is standing there.
    if (!this.halted && this.halt + 1 < E.halts.length && this.s > E.halts[this.halt + 1] * end - 0.6) { this.halted = true; this.halt++; this.idle = 0; this.jabIn = 0.9; h.cue('halt', this.devils[BARB].p); this.haltT = 0; }
    if (this.halted) { this.haltT += DT; if (this.haltT > E.haltFor[this.halt]) { this.halted = false; this.jabIn = 1.6; h.cue('march', this.devils[BARB].p); } }
    const post = this.halt >= 0 ? E.halts[this.halt] * end : 0;
    // What they make of you.
    let d = -E.cool * DT; const free = this.t > E.grace;
    if (h.pressed('attack')) d += E.strike;
    if (free && inp.sprint && sp > 5.4) d += E.run * DT;
    if (free && (hdist(P.p, k.at(this.s)) > 4.5 || this.halted && this.s > post + E.haltRoom)) d += E.stray * DT;
    // Standing, pacing and going back are all the same to them: not coming along.
    this.idle = this.halted || this.s > this.far + 0.02 ? 0 : this.idle + DT; this.far = Math.max(this.far, this.s); if (this.idle > E.dawdleAfter) d += E.dawdle * DT;
    if (this.jab && !this.jab.flinched && (h.pressed('dodge') || h.pressed('jump') || h.pressed('parry') || h.pressed('attack'))) { this.jab.flinched = true; d += E.flinch; h.cue('jeer', this.devils[this.jab.who].p); }
    this.suspicion = clamp(this.suspicion + d, 0, 1);
    for (const [n, at] of [[1, 0.35], [2, 0.7]]) if (was < at && this.suspicion >= at) { if (this.warned < n) this.warned = n; h.cue('growl', this.devils[BARB].p, n); }
    // The file: eight on the dike, two on the wing over the pitch.
    for (let i = 0; i < 10; i++) {
      const D = this.devils[i]; let to: V3, fly = false, face: V3 | undefined; const sway = Math.sin(this.t * 0.9 + i * 2.3);
      if (i === GRAF || i === FARF) { fly = true; to = k.at(this.s + (i === GRAF ? 1.6 : -2.4) + sway * 0.6, side * (4.3 + sway * 0.4), 0.9 + Math.sin(this.t * 2.2 + i) * 0.3); face = P.p; }
      else { const [ds, l] = E.slots[[BARB, ALI, CALC, CAGN, LIBI, DRAG, CIRI, RUBI].indexOf(i)], base = this.halted ? Math.min(this.s, post) : this.s; to = k.at(Math.max(0, base + ds + sway * 0.3), l * (1 - 0.16 * Math.max(0, sway) * (1 + this.suspicion))); if (this.halted || sp < 0.8) face = i === BARB || sway > -0.4 ? P.p : k.at(this.s, side * 9); }
      if (D.act !== 'jab') this.act(i, this.halted || sp < 0.5 ? 'stand' : 'march');
      this.go(h, i, to, fly ? 7 : Math.max(2.4, sp + 1.6), { fly, face });
      D.malice = clamp(0.25 + this.suspicion * 0.4 + this.omen * 0.5, 0, 1); if (this.omen > 0.35 && i !== BARB) D.tongue = Math.max(D.tongue, this.sensing ? this.omen : this.omen * 0.3);
    }
    this.jabbing(h);
    if (this.suspicion >= 1 || this.s >= end) this.betray(h, this.suspicion >= 1);
  }
  private haltT = 0;
  /** The points come within a hand of you and stop. They have not leave to touch you, while you do not run. */
  private jabbing(h: Host) {
    const J = M.jab;
    if (!this.jab) {
      this.jabIn -= DT; if (this.jabIn > 0) return;
      const near = [CAGN, LIBI, RUBI, DRAG, CIRI, ALI].filter(i => hdist(this.devils[i].p, h.player.p) < 3.6); if (!near.length) { this.jabIn = 0.4; return; }
      const who = near[Math.floor(h.rand() * near.length)]; this.jab = { who, flinched: false }; this.act(who, 'jab'); h.cue('gnash', this.devils[who].p, this.suspicion);
    }
    const d = this.devils[this.jab.who], c = this.chest(h, 1.05), q = hdist(c, d.p) || 1, u = clamp((d.t - J.tell) / J.thrust, 0, 1), stop = lerp(Math.min(1.5, q * 0.6), J.short, u);
    d.aim = { x: c.x + (d.p.x - c.x) / q * stop, y: c.y, z: c.z + (d.p.z - c.z) / q * stop }; d.jaw = 0.4 + 0.35 * Math.abs(Math.sin(d.t * 17)); d.malice = 1; d.yaw = turn(d.yaw, yawOf(c.x - d.p.x, c.z - d.p.z), 7 * DT);
    if (d.t - DT < J.tell && d.t >= J.tell) h.cue('jab', d.aim);
    if (d.t > J.tell + J.thrust + J.hold) { this.act(this.jab.who, 'march'); this.jab = null; const [a, b] = J.gap; this.jabIn = (a + h.rand() * (b - a)) * (this.halted ? 0.4 : 1); }
  }
  private betray(h: Host, early: boolean) {
    this.to('signal'); this.jab = null; this.halted = false; this.betrayAt = Math.min(this.betrayAt, this.s); this.front = this.s - 1.5; this.hold = early ? M.signal.early : lerp(M.signal.calm, M.signal.early, this.suspicion); this.omen = 1;
    this.plan(h); h.flag(`${this.spec.id}.betrayed`); h.cue('signal', this.devils[BARB].p, early ? 1 : 0); h.say('hint', 'Run.');
  }

  // The signal: each a tongue between his teeth, and the leader's answer ------
  private signal(h: Host) {
    this.camera = { dist: 6.2, height: 0.9, fov: 74, look: this.t < 0.7 ? this.devils[BARB].p : undefined };
    for (let i = 0; i < 10; i++) { const d = this.devils[i]; this.act(i, 'signal'); d.malice = 1; d.tongue = i === BARB ? 0 : 1; this.go(h, i, { ...d.p }, 1, { fly: d.alt > 0.5, face: this.t < M.signal.horn ? this.devils[i === BARB ? ALI : BARB].p : h.player.p }); }
    if (this.t - DT < M.signal.horn && this.t >= M.signal.horn) h.cue('horn', this.devils[BARB].p);
    if (this.t >= this.hold) { this.hold = 0; this.front = Math.min(this.front, this.s - 1.5); this.to('chase'); h.cue('turn', this.devils[BARB].p); }
  }

  // 2. The chase --------------------------------------------------------------
  /** Lay the hunt out over the ground there is: teach, breathe, squeeze, crescendo. */
  private plan(h: Host) {
    const a = this.betrayAt, L = this.track.len - a, w = h.world; let last = a + (L > 120 ? M.first - 7.5 : 9);
    const want: [BeatKind, number, number[]][] = [
      ['drop', 0.12, [CIRI]], ['low', 0.21, [CAGN]], ['high', 0.31, [FARF]], ['pair', 0.4, [LIBI, DRAG]],
      ['hook', 0.54, [GRAF]], ['hook', 0.575, [RUBI]], ['hook', 0.61, [GRAF]], ['pair', 0.7, [ALI, CALC]],
      ['drop', 0.78, [RUBI]], ['low', 0.83, [CIRI]], ['high', 0.88, [CAGN]], ['drop', 0.93, [FARF]],
    ];
    this.beats = [];
    for (const [kind, f, who] of want) {
      const s0 = a + f * L + (h.rand() - 0.5) * 4, [back, ahead] = kind === 'low' ? [3.5, 3.6] : kind === 'pair' ? [2.4, 3.6] : kind === 'high' ? [2.4, 3.4] : kind === 'drop' ? [4, 2] : [2, 2]; let s = -1;
      for (let k = 0; k < 24 && s < 0; k++) { const q = s0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.8; if (q > last + (kind === 'hook' ? 4.5 : 7.5) && q < this.track.len - 8 && this.open(w, q, back, ahead)) s = q; }
      // Too close together to cross the lane between them, two blows fall on the same side.
      const before = this.beats[this.beats.length - 1], coin = h.rand() < 0.5 ? 1 : -1, either = before && s - before.s < 7.5 ? before.side : coin; if (s < 0) continue; last = s; this.beats.push(this.beat(w, kind, s, who, either));
    }
    // A long dike: answer one blow and another follows on its heels, the leader himself among them.
    const then: Record<BeatKind, BeatKind> = { drop: 'hook', low: 'drop', high: 'low', pair: 'high', hook: 'high' }, spare = [BARB, FARF, RUBI, CAGN, CIRI]; let turn = 0;
    const laid = [...this.beats]; for (const [i, b] of laid.entries()) {
      const c = laid[i + 1], f = (b.s - a) / L; if (!c || c.s - b.s < M.gap || f > 0.36 && f < 0.54) continue;
      const kind = then[b.kind], who = spare.filter(o => !b.who.includes(o) && !c.who.includes(o))[turn++ % 3], [back, ahead] = kind === 'low' ? [3.5, 3.6] : [2.4, 3.4];
      for (let s = b.s + M.combo; s < Math.min(c.s - 9, b.s + M.combo + 9); s += 0.8) if (this.open(w, s, back, ahead)) { this.beats.push(this.beat(w, kind, s, [who], -b.side)); break; }
    }
    this.beats.sort((x, y) => x.s - y.s);
  }
  private beat(w: World, kind: BeatKind, s: number, who: number[], either: number): Beat { const side = this.pitch(w, s, either), d = this.track.dir(s), off = kind === 'drop' ? M.drop.off : kind === 'hook' ? M.hook.off : 0; return { kind, s, side, who, state: 'wait', t: 0, p: this.track.at(s, side * off), yaw: yawOf(d.x, d.z), hit: false, from: 0, r: kind === 'drop' ? M.drop.r : kind === 'hook' ? M.hook.r : 0, tell: kind === 'drop' ? M.drop.tell : M.hook.tell }; }
  private setMood(h: Host, m: Mood) { if (this.mood !== m) { this.mood = m; h.cue(m === 'run' ? 'hunt' : m, h.player.p); } }
  private get spared() { return this.sinceHurt < M.mercy; } private sinceHurt = 9;
  private hurt(h: Host, dmg: number): boolean {
    if (this.spared) return false;
    // Whatever strikes you drives you on along the dike, never back into them.
    const P = h.player, hp = P.hp, to = this.track.at(Math.min(this.track.len, this.s + 3)), d = hdist(to, P.p) || 1; h.hurt(dmg, { x: P.p.x - (to.x - P.p.x) / d, y: P.p.y, z: P.p.z - (to.z - P.p.z) / d }); return P.hp < hp;
  }
  private chase(h: Host, inp: Input) {
    const P = h.player, k = this.track, f = (this.s - this.betrayAt) / (k.len - this.betrayAt), pk = M.pack;
    this.setMood(h, f < 0.44 ? 'run' : f < 0.52 ? 'breath' : f < 0.66 ? 'squeeze' : f < 0.75 ? 'run' : 'crescendo');
    this.camera = { dist: 3.9, height: 0.35, fov: this.mood === 'crescendo' ? 74 : 70 };
    if (!this.moved && (inp.mx || inp.mz || this.t > 4)) this.moved = true;
    if (this.hold > 0) { if (this.moved) this.hold -= DT; } else if (!this.hoist) this.front += clamp(pk.base + M.mood[this.mood] + (this.gap - pk.near) * pk.band, 3, pk.max) * DT;
    this.front = Math.min(this.front, this.s - 0.8);
    const busy = new Set<number>(); for (const b of this.beats) { this.play(h, b); if (b.state !== 'wait' && b.state !== 'done') b.who.forEach(i => busy.add(i)); }
    this.snatch(h, busy);
    if (this.hoist) busy.add(GRAF);
    // The rest: runners on the dike, others above, two abreast of you over the pitch.
    const pack = this.devils.map((_, i) => i).filter(i => !this.devils[i].out && !busy.has(i) && this.grab !== i && !this.squatting(i)), side = this.pitch(h.world, this.s, 1);
    pack.forEach((i, n) => {
      const out = pack.length - n, flank = this.mood !== 'breath' && this.hold <= 0 && pack.length > 5 && out <= 2; let to: V3, fly = false;
      if (flank) { fly = true; to = k.at(this.s + (out === 1 ? 2.6 : -0.6), side * (out === 1 ? 5 : 4), 1.1 + out * 0.7 + Math.sin(this.t * 3 + i) * 0.3); }
      else { const row = Math.floor(n / 2), l = (n % 2 ? 1 : -1) * (0.8 + 0.25 * (row % 2)); fly = n % 3 === 2; to = k.at(Math.max(0, this.front - row * 1.7 - (n % 2) * 0.7), fly ? side * 2.6 : l, fly ? 2.2 + Math.sin(this.t * 3 + i) * 0.4 : 0); }
      this.act(i, fly ? 'fly' : 'run'); const D = this.devils[i]; D.malice = 1; D.jaw = 0.55 + 0.3 * Math.sin(this.t * 9 + i); D.aim = null;
      this.go(h, i, to, 13, { fly, face: flank ? P.p : undefined });
    });
    if (inZone(P.p, this.ledge) && P.state !== 'dead') { this.to('bank'); this.ring = M.bank.from; this.hold = 0; this.trust = 0; this.virgil.on = true; h.flag(`${this.spec.id}.bank`); h.cue('bank', P.p); h.say('hint', 'There is nowhere left to run. Stand still.'); this.beats.forEach(b => { b.state = 'done'; }); this.grab = null; }
  }
  private squatting(i: number) { const d = this.devils[i]; if (d.act === 'squat' && d.t < M.drop.squat) { d.vel = { x: 0, y: 0, z: 0 }; return true; } if (d.act === 'grapple' || d.act === 'fall' || d.act === 'gaffed') return true; return false; }
  /** The front rank reaches for you. Outrun it, or slip it. */
  private snatch(h: Host, busy: Set<number>) {
    const S = M.snatch, P = h.player;
    if (this.grab === null) {
      if (this.gap > S.from || this.hold > 0 || this.hoist || P.state === 'move' || this.beats.some(b => b.state === 'tell' && (b.kind === 'drop' || b.kind === 'hook'))) return;
      const i = this.devils.map((_, j) => j).filter(j => !this.devils[j].out && !busy.has(j) && !this.squatting(j)).sort((a, b) => hdist(this.devils[a].p, P.p) - hdist(this.devils[b].p, P.p))[0]; if (i === undefined) return;
      this.grab = i; this.act(i, 'snatch'); this.devils[i].t = 0; h.cue('snatch', this.devils[i].p);
    }
    const i = this.grab, d = this.devils[i]; d.aim = this.chest(h); d.jaw = 1; this.go(h, i, this.track.at(this.s - lerp(2.4, 1.4, clamp(d.t / S.tell, 0, 1)), 0.5), 12, { face: P.p });
    if (d.t < S.tell || this.spared || P.state === 'air' || P.state === 'dive') return;
    const near = this.gap < S.reach, hit = near && this.hurt(h, S.dmg); this.act(i, 'run'); this.grab = null;
    if (hit) { h.cue('caught', P.p); this.front = this.s - S.back; this.hold = S.hold; } else { h.cue('miss', P.p); if (near) { this.front -= 2.5; this.hold = S.whiff; } }
  }
  /** One ambush, from the summons to the blow. */
  private play(h: Host, b: Beat) {
    const P = h.player, k = this.track, w = b.who, was = b.state; b.t += DT; if (was === 'done') return;
    const set = (s: Beat['state']) => { b.state = s; b.t = 0; }, ahead = b.s - this.s, crossed = this.prev < b.s && this.s >= b.s && !this.hoist, over = () => { set('done'); w.forEach(i => { if (!this.devils[i].out && this.devils[i].act !== 'squat') this.act(i, 'fly'); }); };
    if (was === 'wait') { if (ahead < -1) { b.state = 'done'; return; } if (ahead > M.ahead || w.some(i => this.devils[i].out || i === this.grab) || this.hoist || this.beats.some(o => o !== b && (o.state === 'sent' || o.state === 'tell' || o.state === 'live') && o.who.some(i => w.includes(i)))) return; set('sent'); w.forEach(i => this.act(i, 'poise')); h.cue('overhead', this.devils[w[0]].p); }
    const at = (s: number, l: number, up: number) => k.at(s, l, up), g = b.p.y;
    if (b.kind === 'drop') {
      const D = M.drop, i = w[0], d = this.devils[i];
      if (b.state === 'sent') { this.go(h, i, { ...b.p, y: g + 5.5 }, 21, { fly: true, face: P.p }); if (ahead < -3) return over(); if (ahead < D.lead) { set('tell'); this.act(i, 'plunge'); h.strike(b.p, D.r, D.tell, D.dmg); h.cue('drop', b.p, D.tell); } return; }
      const u = clamp(b.t / D.tell, 0, 1); d.aim = b.p; d.jaw = 1; d.p.x += (b.p.x - d.p.x) * 8 * DT; d.p.z += (b.p.z - d.p.z) * 8 * DT; d.p.y = Math.max(g, Math.min(d.p.y, g + 5.5 * (1 - u ** 3))); d.alt = d.p.y - g; d.vel = { x: 0, y: -3, z: 0 };
      if (b.t >= D.tell) { d.p = { ...b.p }; d.alt = 0; this.act(i, 'squat'); h.cue('slam', b.p, i === CIRI ? 1 : 0.7); set('done'); }
      return;
    }
    if (b.kind === 'hook') {
      const H = M.hook, i = w[0], d = this.devils[i], q = at(b.s, b.side * 3.1, -1.3 + (b.state === 'tell' ? 0.8 : 0));
      this.go(h, i, q, 20, { fly: true, face: b.p }); if (b.state === 'sent') { d.aim = at(b.s, b.side * 2.4, 1.8); if (ahead < -3) return over(); if (ahead < H.lead) { set('tell'); this.act(i, 'hook'); h.strike(b.p, H.r, H.tell, H.dmg); h.cue('hook', b.p, H.tell); } return; }
      const u = clamp((b.t - H.tell + 0.16) / 0.16, 0, 1); d.aim = at(b.s, b.side * lerp(2.3, 0.2, u), lerp(2, 0.5, u)); d.jaw = 1; if (b.t > H.tell + 0.45) over(); return;
    }
    if (b.kind === 'low' || b.kind === 'high') {
      const B = M.bar, i = w[0], d = this.devils[i], up = b.kind === 'low' ? 0.38 : 1.35, q = at(b.s, b.side * 2.1, b.kind === 'low' ? -0.25 : 0.2), u = b.state === 'sent' ? 0 : b.state === 'live' ? 1 : ease(clamp(b.t / B.tell, 0, 1));
      this.go(h, i, q, 21, { fly: true, face: at(b.s, 0, 0) }); d.aim = at(b.s, b.side * lerp(1.6, -1.3, u), lerp(2.6, up, u));
      if (b.state === 'sent') { if (ahead < -2) return over(); if (ahead < B.lead) { set('tell'); this.act(i, b.kind as 'low' | 'high'); h.cue('bar', b.p, b.kind === 'low' ? 0 : 1); } return; }
      if (b.state === 'tell' && b.t >= B.tell) set('live');
      if (b.state === 'live' && crossed) { const clears = b.kind === 'low' && P.p.y - g > B.low; b.hit = !clears && this.hurt(h, B.dmg); h.cue(b.hit ? 'hooked' : clears ? 'leapt' : 'ducked', P.p); return over(); }
      if (b.state === 'live' && (b.t > B.wait || ahead < -1)) over(); return;
    }
    // Two at once. Be gone from between them and each finds the other.
    const N = M.pinch, last = w[0] === ALI; w.forEach((i, n) => { const d = this.devils[i], l = (n ? -1 : 1) * this.room(h.world, b.s, n ? -1 : 1), q = at(b.s, l, 0); if (b.state !== 'live') this.go(h, i, q, 21, { fly: b.state === 'sent' && Math.abs(b.s - this.track.near(d.p, b.s)) > 1.5, face: P.p }); d.jaw = 0.9; const u = b.state === 'live' ? clamp(b.t / N.flash, 0, 1) : 0; d.aim = at(b.s, lerp(l * 0.7, -l * 0.35, u), lerp(b.state === 'sent' ? 1.8 : 2.5, 1.1, u)); });
    if (b.state === 'sent') { if (ahead < -2.5) return over(); if (ahead < N.lead) { set('tell'); w.forEach(i => this.act(i, 'pinch')); h.cue('pinch', b.p); } return; }
    if (b.state === 'tell') { if (b.t > N.tell && ahead < N.trigger) { set('live'); h.cue('flash', b.p); } else if (b.t > N.wait) over(); return; }
    if (b.t < N.flash) return;
    if (this.spared) { over(); if (last) this.again(h, b); return; }
    if (Math.abs(ahead) < N.reach && hdist(P.p, b.p) < N.reach + 0.4 && this.hurt(h, N.dmg)) { b.hit = true; h.cue('hooked', P.p); over(); if (last) this.again(h, b); return; }
    if (Math.abs(ahead) >= N.reach && ahead > 0) { over(); if (last) this.again(h, b); return; }
    set('done'); h.cue('clash', b.p); if (last) this.quarrel(h); else for (const i of w) { this.devils[i].out = true; this.act(i, 'gaffed'); }
    this.hold = Math.max(this.hold, 0.8);
  }
  /** Missed the chance: the two who hate each other come round again. */
  private again(h: Host, b: Beat) { for (let s = b.s + M.pinch.again; s < Math.min(this.track.len - 9, b.s + M.pinch.again + 30); s += 0.8) if (this.open(h.world, s, 2.4, 3.6) && this.beats.every(o => o === b || o.state === 'done' || Math.abs(o.s - s) > 6.5)) { this.beats.push(this.beat(h.world, 'pair', s, b.who, b.side)); return; } }
  /** "He turned his talons upon his companion, / And grappled with him right above the moat" (22.137-138). */
  private quarrel(h: Host) { if (this.devils[ALI].out) return; for (const i of [ALI, CALC]) { this.devils[i].out = true; this.act(i, 'grapple'); } this.fallSide = this.pitch(h.world, Math.min(this.s, this.track.len - 1), 1); this.fallAt = this.state === 'bank' ? this.track.len - 3 : this.s + 5; h.flag(`${this.spec.id}.grappled`); h.cue('grapple', this.devils[ALI].p); }
  private fallAt = 0; private fallSide = 1;
  private brawl(h: Host) {
    const a = this.devils[ALI], c = this.devils[CALC]; if (!a.out || a.act === 'stand') return;
    const t = a.t, m = this.track.at(this.fallAt, this.fallSide * 5.2, 2.6), sp = t * 5.5;
    if (a.act === 'grapple') { for (const [d, q] of [[a, 0], [c, Math.PI]] as const) { const x = m.x + Math.sin(sp + q) * 0.55, z = m.z + Math.cos(sp + q) * 0.55; d.vel = { x: (x - d.p.x) * 5, y: (m.y - d.p.y) * 5, z: (z - d.p.z) * 5 }; d.p.x += d.vel.x * DT; d.p.y += d.vel.y * DT; d.p.z += d.vel.z * DT; d.yaw = turn(d.yaw, yawOf(m.x - d.p.x, m.z - d.p.z), 12 * DT); d.alt = 3; d.jaw = 1; } if (t > 1.5) { this.act(ALI, 'fall'); this.act(CALC, 'fall'); } return; }
    if (a.act !== 'fall') return; const y0 = m.y - 11 * t * t, g = h.world.ground(m.x, m.z, m.y); [a, c].forEach((d, n) => { const q = n * Math.PI + sp * 1.6; d.p = { x: m.x + Math.sin(q) * 0.5, y: y0, z: m.z + Math.cos(q) * 0.5 }; d.yaw = q; d.alt = 9; d.vel = { x: 0, y: -22 * t, z: 0 }; }); if (y0 < (g ? g.y : m.y - 12)) { this.act(ALI, 'stand'); this.act(CALC, 'stand'); a.p.y = c.p.y = y0 - 6; h.cue('splash', { x: m.x, y: y0, z: m.z }, 1); }
  }
  /** Graffiacane has him: over the pack and down on the dike. */
  private lift(h: Host) {
    const P = h.player, H = M.hoist, k = this.track, o = this.hoist!, d = this.devils[GRAF]; o.t += DT; const u = clamp(o.t / H.dur, 0, 1), e = ease(u), q = { x: lerp(o.from.x, o.to.x, e), y: lerp(o.from.y, o.to.y, Math.sin(Math.min(1, u * 1.5) * Math.PI / 2)) + Math.sin(u * Math.PI) * 1.4, z: lerp(o.from.z, o.to.z, e) };
    h.seat(q, P.yaw); this.act(GRAF, 'hoist'); d.p = { x: q.x, y: q.y + 2.6, z: q.z }; d.alt = 4; d.aim = { x: q.x, y: q.y + 1.5, z: q.z }; d.out = false;
    if (u >= 1) { this.hoist = null; h.release(); this.s = this.prev = k.near(o.to, this.s); this.front = this.s - H.back; this.hold = 0.8; this.act(GRAF, 'fly'); h.cue('thrown', q); if (this.state === 'escort') this.betray(h, true); }
  }
  /** Off the dike. If he has strength left they fish him out, "by his tresses smeared with pitch" (22.34-36), and throw him on ahead of them for the sport of it. */
  private pitchfall(h: Host) {
    this.brawl(h); if (this.hoist) return this.lift(h); const P = h.player, H = M.hoist, k = this.track;
    if (P.state === 'dead' || P.p.y > k.floor(this.s) - H.below) return;
    if (this.state === 'chase' && this.s > k.len - 7) return this.take(h, true);
    if (P.hp <= H.dmg) { h.cue('splash', P.p, 1); h.kill(); return; }
    let s = Math.max(this.safe, this.s) + 1; while (s < k.len - 3 && !this.open(h.world, s, 0.8, 1.6)) s += 0.5;
    const to = k.at(Math.min(s, k.len - 3)); h.cue('splash', P.p, 0.6); P.vel.x = P.vel.z = 0; h.hurt(H.dmg, null); this.grab = null; this.hoist = { t: 0, from: { ...P.p }, to }; h.seat(P.p, P.yaw); h.cue('hoist', P.p);
  }

  // 3. The bank ---------------------------------------------------------------
  private still(h: Host, inp: Input) { const P = h.player; return P.state === 'ground' && Math.hypot(inp.mx, inp.mz) < 0.1 && !inp.attack && !inp.jump && !inp.dodge && !inp.parry && Math.hypot(P.vel.x, P.vel.z) < 0.6; }
  private bank(h: Host, inp: Input) {
    const P = h.player, B = M.bank, k = this.track, c = this.spec.ledge.c, gy = k.pts[k.pts.length - 1].y, here = inZone(P.p, this.ledge); this.brawl(h);
    // From behind and above the ten: their backs, the ring closing, and beyond them the one who waits.
    this.camera = { dist: lerp(6, 10, ease(clamp(this.t / 0.9, 0, 1))), height: lerp(0.8, 4, ease(clamp(this.t / 0.9, 0, 1))), fov: 60, look: { x: this.virgil.p.x, y: this.virgil.p.y + 1, z: this.virgil.p.z } };
    if (Math.floor(this.t / B.remind) > Math.floor((this.t - DT) / B.remind)) h.say('hint', 'Stop. Stand still, and let him take you.');
    const calm = here && this.still(h, inp), was = this.trust; this.trust = clamp(this.trust + (calm ? DT / B.trust : -DT * 2), 0, 1); if (was === 0 && this.trust > 0) h.cue('still', P.p);
    this.ring = Math.max(B.to, this.ring - B.speed * (0.4 + 0.06 * this.able) * DT);
    this.fan(h, c, this.ring, i => this.stab?.who === i ? 'stab' : 'fan');
    if (this.hoist) return this.lift(h);
    // The way back is shut: whoever breaks through the ring is thrown down on the ledge again.
    const { h: half } = this.spec.ledge, out = Math.max(Math.abs(P.p.x - c.x) - half.x, Math.abs(P.p.z - c.z) - half.z), f = this.spec.foot, land = (P.p.x - c.x) * (f.x - c.x) + (P.p.z - c.z) * (f.z - c.z) < 0;
    if (P.state !== 'dead' && land && out > B.past) { this.stab = null; h.cue('caught', P.p); h.hurt(B.dmg, null); if (P.hp > 0) { this.hoist = { t: 0, from: { ...P.p }, to: { x: c.x, y: gy, z: c.z } }; h.seat(P.p, P.yaw); h.cue('hoist', P.p); } return; }
    // Their blows herd you to the middle of the ledge. They would keep you, not lose you.
    if (this.stab) {
      const d = this.devils[this.stab.who], u = clamp((d.t - B.tell + 0.14) / 0.14, 0, 1), e = this.chest(h), q = hdist(d.p, P.p) || 1; d.aim = { x: lerp(d.p.x + (e.x - d.p.x) / q * 1.6, e.x, u), y: e.y, z: lerp(d.p.z + (e.z - d.p.z) / q * 1.6, e.z, u) }; d.jaw = 1;
      if (d.t >= B.tell && P.state !== 'air') { if (q < 3.4) { const o = hdist(P.p, c); h.hurt(B.dmg, o > 0.8 ? { x: P.p.x * 2 - c.x, y: gy, z: P.p.z * 2 - c.z } : null); } h.cue('stab', P.p); this.act(this.stab.who, 'fan'); this.stab = null; this.stabIn = B.every; }
    } else if ((this.stabIn -= DT) <= 0 && this.trust < B.letGo) { const i = this.devils.map((_, j) => j).filter(j => !this.devils[j].out && this.devils[j].alt < 0.5 && hdist(this.devils[j].p, P.p) < Math.max(3, Math.min(B.stabAt, this.ring + 1))).sort((a, b) => hdist(this.devils[a].p, P.p) - hdist(this.devils[b].p, P.p))[0]; if (i !== undefined) { this.stab = { who: i, t: 0 }; this.act(i, 'stab'); this.devils[i].t = 0; h.cue('gnash', this.devils[i].p, 1); } }
    if (this.trust >= 1 || here && P.state === 'ground' && h.pressed('interact')) return this.take(h, false);
    // To leap without him is still to be caught by him.
    if (P.p.y < gy - 1.2 && P.state !== 'dead') this.take(h, true);
  }
  /** Spread across the landward side of the ledge, hooks inward, the winged ones at either end over the drop. */
  private fan(h: Host, c: V3, r: number, act: (i: number) => DevilAct) {
    const out = yawOf(this.spec.foot.x - c.x, this.spec.foot.z - c.z), all = this.devils.map((_, i) => i).filter(i => !this.devils[i].out), n = all.length, y = this.track.pts[this.track.pts.length - 1].y;
    all.forEach((i, j) => { const a = out + Math.PI + ((j + 0.5) / n - 0.5) * 3.5 + Math.sin(this.t * 0.7 + i) * 0.05, rr = r + (j % 2) * 1.1, q = { x: c.x - Math.sin(a) * rr, y, z: c.z - Math.cos(a) * rr }, g = h.world.ground(q.x, q.z, y + 0.5, 0.1), fly = !g || g.y < y - 1; if (fly) q.y += 0.7 + Math.sin(this.t * 2.6 + i) * 0.35; const d = this.devils[i]; this.act(i, act(i)); d.malice = 1; if (d.act === 'fan') { const e = this.chest(h), l = hdist(e, d.p) || 1; d.aim = { x: d.p.x + (e.x - d.p.x) / l * 1.9, y: e.y + 0.3 + Math.sin(this.t * 1.7 + i) * 0.25, z: d.p.z + (e.z - d.p.z) / l * 1.9 }; d.jaw = 0.4 + 0.3 * Math.sin(this.t * 7 + i * 2); } this.go(h, i, q, this.state === 'bank' && this.t < 1.6 ? M.bank.pour : 6, { fly, face: h.player.p }); });
  }
  private take(h: Host, leapt: boolean) {
    const P = h.player.p, e = this.brink(this.spec.ledge.c), f = this.spec.foot; let join = e;
    if (leapt) { const u = clamp(hdist(P, e) / (hdist(e, f) || 1) + 0.12, 0.1, 0.6); join = { x: lerp(e.x, f.x, u), y: Math.min(P.y, lerp(e.y, f.y, u)), z: lerp(e.z, f.z, u) }; }
    this.chute = [{ ...P }, join, { ...f }]; this.to(leapt ? 'slide' : 'taken'); this.stab = null; this.trust = 1; this.guideFrom = { ...this.virgil.p }; h.seat(P, h.player.yaw); if (!this.devils[ALI].out) this.quarrel(h);
    h.cue('taken', P); if (leapt) h.cue('slide', P);
  }
  private guideFrom: V3 = { x: 0, y: 0, z: 0 };
  /** "Ne'er ran so swiftly water through a sluice" (23.46): down the rock on his back, with you on his breast. */
  private carried(h: Host) {
    const V = this.virgil, f = this.spec.foot, [a, b] = this.chute, yaw = yawOf(f.x - b.x, f.z - b.z), sx = -Math.sin(yaw), sz = -Math.cos(yaw); this.brawl(h); V.on = true;
    if (this.state === 'taken') {
      // He comes round you, and his arms close.
      const u = ease(clamp(this.t / (M.take * 0.7), 0, 1)), to = { x: a.x - sx * 0.42, y: a.y, z: a.z - sz * 0.42 }, bow = Math.sin(u * Math.PI) * 0.9; V.p = { x: lerp(this.guideFrom.x, to.x, u) + sz * bow, y: to.y, z: lerp(this.guideFrom.z, to.z, u) - sx * bow }; V.yaw = turn(V.yaw, yaw, 6 * DT); V.hold = u;
      h.seat(a, turn(h.player.yaw, yaw, 5 * DT)); this.camera = { dist: 5.4, height: 0.8, look: V.p }; this.fan(h, this.spec.ledge.c, this.ring + 0.5, () => 'fan'); if (this.t >= M.take) { this.to('slide'); h.cue('slide', a); } return;
    }
    const l1 = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), l2 = Math.hypot(f.x - b.x, f.y - b.y, f.z - b.z), u = clamp(this.t / M.slide, 0, 1), d = sluice(u) * (l1 + l2), one = d < l1, q = one ? d / (l1 || 1) : (d - l1) / (l2 || 1), A = one ? a : b, B = one ? b : f, p = { x: lerp(A.x, B.x, q), y: lerp(A.y, B.y, q), z: lerp(A.z, B.z, q) };
    const lie = clamp(this.t / 0.4, 0, 1) * clamp((1 - u) / 0.1, 0, 1); V.lie = lie; V.hold = 1; V.yaw = yaw; V.p = { x: p.x - sx * 0.42, y: p.y + (one ? 0 : 0.42 * (B.y - A.y) / -(l2 || 1) * lie), z: p.z - sz * 0.42 };
    h.seat({ x: p.x, y: p.y - M.sag * lie, z: p.z }, yaw); { const steep = Math.max(0, b.y - f.y) / (Math.hypot(f.x - b.x, f.z - b.z) || 1), k = lie; this.camera = { dist: 3.2, height: 0.5 + 3.1 * steep * k, fov: 76, look: { x: p.x + sx * 9 * k, y: p.y + 1 - 9 * steep * k, z: p.z + sz * 9 * k } }; } this.rim(h);
    if (u >= 1) { h.place({ ...f }, yaw); h.release(); V.lie = 0; V.hold = 0; V.p = { x: f.x - sx * 1.1, y: f.y, z: f.z - sz * 1.1 }; h.cue('foot', f); this.win(); }
  }
  /** "The power of thence departing took from all" (23.57). They come to the rim as to a wall. */
  private rim(h: Host) {
    this.brawl(h); const e = this.brink(this.spec.ledge.c), f = this.spec.foot, yaw = yawOf(f.x - e.x, f.z - e.z), x = Math.cos(yaw), z = -Math.sin(yaw), sx = -Math.sin(yaw), sz = -Math.cos(yaw), all = this.devils.map((_, i) => i).filter(i => !this.devils[i].out), n = all.length;
    all.forEach((i, j) => {
      const D = this.devils[i], l = (j - (n - 1) / 2) * 1.15, beat = this.t * 0.8 + i * 0.37, shy = this.state === 'slide' ? 2.4 * (1 - ease(clamp((this.t - 1.2) / 1.2, 0, 1))) : 0, lunge = this.t < 7 && !shy ? Math.max(0, Math.sin(beat * Math.PI * 2)) ** 3 : 0, q = { x: e.x + x * l - sx * (0.9 + shy - lunge * 0.95), y: e.y, z: e.z + z * l - sz * (0.9 + shy - lunge * 0.95) }, g = h.world.ground(q.x, q.z, e.y + 0.5, 0.1);
      this.act(i, 'balk'); D.malice = this.t < 7 ? 1 : 0.4; D.jaw = lunge; D.aim = { x: D.p.x + sx * (1.4 + lunge * 0.5), y: D.p.y + 0.9 - lunge * 0.8, z: D.p.z + sz * (1.4 + lunge * 0.5) };
      if (!g || g.y < e.y - 1) q.y += 0.8; this.go(h, i, q, 7, { fly: !g || g.y < e.y - 1, face: f }); if (j % 3 === 0 && lunge > 0.98 && Math.floor(beat) !== this.balked) { this.balked = Math.floor(beat); h.cue('balk', D.p); }
    });
  }
  private balked = -1;

  // --- after death, prompts, bot ---------------------------------------------
  /** No save is made between their first kindness and the slide: the chase is one breath. */
  override keep() { return this.won ? { won: true, out: this.devils.flatMap((d, i) => d.out ? [i] : []) } : this.begun ? null : {}; }
  override restore(h: Host, was: Record<string, unknown>) { if (!was.won) return; this.begun = 1; const V = this.virgil, f = this.spec.foot, e = this.brink(this.spec.ledge.c), d = hdist(e, f) || 1; V.on = true; V.p = { x: f.x + (e.x - f.x) / d * 1.1, y: f.y, z: f.z + (e.z - f.z) / d * 1.1 }; for (const i of Array.isArray(was.out) ? was.out : []) if (this.devils[i as number]) this.devils[i as number]!.out = true; for (const q of this.devils) q.p = { ...e }; super.restore(h, was); }
  reset(h: Host) {
    const P = h.player, k = this.track, id = this.spec.id; this.s = this.prev = this.safe = k.near(P.p); this.jab = null; this.stab = null; this.grab = null; this.hoist = null; this.halted = false; this.idle = 0; this.far = this.s; this.trust = 0; this.camera = null;
    this.virgil.lie = this.virgil.hold = 0; const e = this.brink(this.spec.ledge.c); this.virgil.p = e; this.virgil.yaw = yawOf(this.spec.ledge.c.x - e.x, this.spec.ledge.c.z - e.z); if (!this.begun) return;
    if (!h.has(`${id}.betrayed`)) { this.suspicion = 0; this.halt = M.escort.halts.filter(f => f * this.betrayAt < this.s).length - 1; this.jabIn = 2.5; this.to('escort'); }
    else if (inZone(P.p, this.ledge)) { this.to('bank'); this.ring = M.bank.from; this.stabIn = 1.5; }
    else {
      this.to('chase'); this.mood = 'run'; this.front = this.s - M.pack.rest; this.hold = M.pack.grace; this.moved = false;
      // What was won stays won: whoever is gaffed or drowned does not come back.
      this.beats = this.beats.filter((b, i, l) => b.who[0] !== ALI || i === l.findIndex(o => o.who[0] === ALI)); for (const b of this.beats) { b.state = b.s > this.s + 11 ? 'wait' : 'done'; b.t = 0; b.hit = false; }
    }
    let n = 0; for (const [i, d] of this.devils.entries()) if (!d.out) { this.act(i, 'stand'); const back = this.state === 'escort' ? M.escort.slots[n % 8][0] : -M.pack.rest - Math.floor(n / 2) * 1.8; d.p = k.at(Math.max(0, this.s + back), (n % 2 ? 1 : -1) * 0.9); d.vel = { x: 0, y: 0, z: 0 }; n++; } else if (d.act === 'grapple' || d.act === 'fall') { d.act = 'stand'; d.p.y -= 30; }
  }
  override prompt(h: Host) { return this.state === 'bank' && h.player.state === 'ground' && inZone(h.player.p, this.ledge) ? 'Let go' : null; }

  /** Runs the dike as src/bot/bot.ts runs a route, and answers what it notices. */
  override advise(h: Host, skill: number, n: number): Input | null {
    const P = h.player, k = this.track; if (!this.begun || this.hoist || this.state === 'taken' || this.state === 'slide' || this.state === 'won') return { ...NO_INPUT };
    const s = this.s, wild = 1 - skill, pick = (i: number, p: number) => coin(i, Math.floor(this.beats.length + h.level.id.length)) < p;
    if (this.state === 'bank') {
      // The slow of heart run about on the ledge before they stop.
      const c = this.spec.ledge.c, fret = wild * 6 * coin(Math.floor(this.front * 7), 3); if (this.t < fret) return toward(P.p, { x: c.x + Math.sin(this.t * 2) * 1.6, y: c.y, z: c.z + Math.cos(this.t * 2.6) * 1.6 }, false);
      return hdist(P.p, c) > 1.4 ? toward(P.p, c, false) : { ...NO_INPUT };
    }
    let j = 1; while (j < k.pts.length - 1 && k.cum[j] < s + 0.9) j++;
    let to = k.pts[j], sprint = true, jump = false, dodge = false;
    if (this.state === 'escort') {
      const J = this.jab, scared = J && pick(Math.floor(this.devils[J.who].p.x * 31 + this.halt * 7), wild * 0.35) && this.devils[J.who].t > M.jab.tell;
      if (this.halted && s > M.escort.halts[this.halt] * this.betrayAt) return { ...NO_INPUT, dodge: !!scared && n % 20 < 2, sense: skill > 0.8 };
      const i = toward(P.p, k.at(Math.min(k.len, s + 3)), pick(Math.floor(this.t / 2.5), wild * 0.4)); i.dodge = !!scared && n % 20 < 2; i.sense = skill > 0.8; return i;
    }
    // Fumbles: a stumble to a walk now and then.
    if (coin(Math.floor(h.time / 1.3), Math.floor(this.betrayAt)) < wild * 0.32) sprint = false;
    if (this.grab !== null && this.gap < M.snatch.reach && this.devils[this.grab].t > M.snatch.tell - 0.1 && coin(Math.floor(this.s), 5) < skill) dodge = n % 2 === 0;
    const b = this.beats.filter(o => o.state !== 'done' && o.state !== 'wait' && o.s > s - 1.6).sort((x, y) => x.s - y.s)[0]; let lat = 0;
    if (b && coin(Math.floor(b.s * 13), h.time < 1 ? 0 : Math.floor(h.time - b.t) % 97) < 0.3 + 0.75 * skill) {
      const a = b.s - s, late = wild * 0.9;
      if ((b.kind === 'drop' || b.kind === 'hook') && a < 13 - wild * 8) lat = -b.side * 0.85;
      if (b.kind === 'low') jump = a < 2.5 - late && a > 0.3 && b.state !== 'sent' && n % 2 === 0;
      if (b.kind === 'high') dodge = a < 1.7 - late && a > 0 && b.state !== 'sent' && n % 2 === 0;
      if (b.kind === 'pair') dodge = b.state === 'live' && b.t > late * 0.12 && n % 2 === 0;
    }
    if ((lat || hdist(P.p, to) > 3) && P.state === 'ground') { const q = k.at(lat ? s + 3 : Math.min(k.cum[j], s + 3.2), lat), g = h.world.ground(q.x, q.z, P.p.y + 0.5); if (g && Math.abs(g.y - P.p.y) < 0.4) to = q; }
    const i = toward(P.p, to, sprint || !h.world.ground(P.p.x + (to.x - P.p.x) * 0.3, P.p.z + (to.z - P.p.z) * 0.3, P.p.y + 0.5)); i.jump = jump || P.state === 'ground' && Math.hypot(P.vel.x, P.vel.z) < 0.5 && this.t > 1 && n % 30 < 2; i.dodge = dodge; return i;
  }
  hash() { return [this.s, this.front, this.suspicion, this.trust, this.ring, this.beats.length, ...this.devils.flatMap(d => [d.p.x, d.p.y, d.p.z, d.yaw])]; }
}
