import type { Input, Solid, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { clamp, DT, hdist, lerp, v } from '../math.ts';
import { Being } from './base.ts';
import type { Carry, CharonSpec, Host } from './types.ts';
import { lens } from './charon/lens.ts';
import { box, CELL, cellAt, cellOf, HANDS, headOf, M, onDeck, onKeel, RUNGS, rungOf, shoulderOf, side, SOULS, type Frame, type Hand, type Limb, type RideId } from './charon/plan.ts';

/** Seconds, metres, blows. */
export const K = {
  wake: 3.4, lull: 0.6,
  /** The oar goes round over one side of the deck, as far as the mast. */
  sweep: { tell: 0.95, go: 1.7, back: 0.6, from: 0.62, high: 1, half: 1, dmg: 36, mast: 3 },
  chop: { tell: 1, fall: 0.14, lie: 2.5, back: 0.6, half: 1.3, dmg: 44 }, /** He comes wading along her side for it. */ grab: { tell: 1.5, r: 2.7, lie: 1.3, dmg: 38 }, hurl: { tell: 0.8, each: 0.38, n: 3, r: 2.3, dur: 0.85, dmg: 24 }, fell: { tell: 1.1, fall: 0.5, half: 1.6, dmg: 44 },
  /** Blows that break the oar, and the most one fall of it gives. */ open: 12, window: 5,
  rise: 6.4,
  pike: { tell: 0.95, fall: 0.12, lie: 2.5, back: 0.5, r: 2.3, dmg: 44 }, heave: { tell: 0.8, hold: 2.8, push: 7, brace: 0.15 }, swat: { tell: 0.85, go: 1.25, high: 1, dmg: 34 }, lost: 9, spent: 10, linger: 5,
  rung: { tell: 0.95, r: 2.3, every: 1.9, dmg: 30, slip: 14, /** Metres a second the river comes up between the halves. */ flood: 0.3 },
  keel: { tell: 0.8, quick: 0.55, r: 2.2, dmg: 32, again: 17, stuck: 2.6, wounds: 12, window: 5, rake: 1, along: 1.1, high: 1, rock: 1, roll: 1.6, push: 5.5 },
  answer: 2, slip: 12,
} as const;
export type Phase = 'sleep' | 'wake' | 'deck' | 'rise' | 'hull' | 'halves' | 'keel' | 'won';
const directions = {
  deck: 'He will not carry the living. Break his oar',
  hull: 'He stands on the bed of the river. Keep off the holes',
  halves: 'He has broken his own ship. Climb between the halves',
  keel: 'Hold the keel',
} satisfies Partial<Record<Phase, string>>;
export type ActKind = 'sweep' | 'chop' | 'grab' | 'hurl' | 'fell' | 'pike' | 'heave' | 'swat' | 'fist' | 'rake' | 'rock';
/** The blow he is dealing. `dir`: the side it comes from. `n`: blows still to come. `u`: how far the thing that sweeps has gone: an angle for the oar, metres along for a hand. */
export interface Act { kind: ActKind; t: number; at: V3; hit: boolean; hand: Hand; n: number; dir: number; stuck: boolean; u: number }
interface Beat { dur: number; ask?: 'attack' | 'interact' | 'jump' | 'dodge'; n?: number; fuse?: number; cue: string; hint?: string }
export const RIDES: Record<RideId, Beat[]> = {
  // Up the stave that stands in the hull, over his fist, to the wheels of flame about his eyes (3.99).
  stave: [{ dur: 1.3, cue: 'run' }, { dur: 0.8, ask: 'attack', cue: 'fist', hint: '{attack} His hand' }, { dur: 1.6, cue: 'lift' }, { dur: 0.9, ask: 'jump', cue: 'beard', hint: '{jump} Into his beard' }, { dur: 1.2, ask: 'attack', n: 4, cue: 'wheel', hint: '{attack} × 4   Put out the wheel of fire' }, { dur: 1.3, cue: 'thrown' }, { dur: 3.4, cue: 'break' }],
  over: [{ dur: 0.9, cue: 'top' }, { dur: 0.9, ask: 'jump', fuse: 1.1, cue: 'tip', hint: '{jump} She goes over. Get on her back' }, { dur: 2.4, cue: 'turn' }, { dur: 0.6, cue: 'land' }],
  // Nobody strikes him down. "It is so willed there where is power to do / That which is willed" (3.95-96).
  vex: [{ dur: 1.5, cue: 'raise' }, { dur: 1, ask: 'interact', cue: 'lower', hint: '{interact} Sheathe your sword' }, { dur: 9.6, cue: 'word' }, { dur: 3.4, cue: 'quiet' }, { dur: 5.4, cue: 'quake' }, { dur: 4.6, cue: 'sleep' }],
};
const DECK = ['sweep', 'chop', 'grab', 'sweep', 'hurl', 'chop', 'sweep', 'grab', 'chop'] as const, HULL = ['pike', 'swat', 'pike', 'heave', 'pike', 'swat'] as const, KEEL = ['fist', 'rake', 'fist', 'rock', 'fist', 'fist', 'rake'] as const;
const mixV = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)), smooth = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const limb = (h: Hand): Limb => ({ p: v(side(h) * 4.4, 2, -25), yaw: 0, pitch: 0.2, roll: 0, curl: 0.6 });
/** Where the oar turns: over the bow, between his hands. */
export const PIVOT = v(0, 3, -27);
const BESIDE = -17;
/** As fast as he goes through the river, metres a second. */
const WADE = 36;

/** "An old man, hoary with the hair of eld, / Crying: Woe unto you, ye souls depraved!" (3.83-84). */
export class Charon extends Being<CharonSpec> {
  /** The optional keel replay ends when the sword is home. */
  shortEnding = false;
  readonly restartDirections = directions;
  phase: Phase = 'sleep'; pt = 0; frame: Frame = { base: v(0, -8, -33), lean: 2, yaw: 0, gaze: v(0, 2, 20), jaw: 0.1, L: limb('L'), R: limb('R') };
  act: Act | null = null; ride: { id: RideId; step: number; t: number; go: boolean; wait: number; n: number; from: V3; answered: boolean } | null = null;
  /** The dead aboard: at what time each was swept off her, and which way; 0 while he stands. */ souls = SOULS.map(() => ({ t: 0, x: 0, z: 0 })); /** Holes in her, and when each was made. */ holes = Array.from({ length: M.plank.cols * M.plank.rows }, () => 0);
  /** Hits the mast has had, and seconds since it fell. */ mast = 0; felled = 0; /** The oar: 1 with its blade, 0 a stave. */ blade = 1; /** Cuts in it, 0 to `K.open`, then in the stave, 0 to `K.spent`. */ cuts = 0; wounds = 0; /** He has got up, 0 to 1. */ tall = 0;
  /** How she lies: heeled over to a side, radians; and broken, 0 whole to 1 with both halves on end; then turned over. */ list = 0; broken = 0; over = 0; /** Where the river stands. */ flood: number = M.water; /** The wheels of flame that still burn. */ wheels = 2;
  /** Told it is willed: 0 to 1; the river open to its bed; Dante's sleep. */ stilled = 0; quake = 0; sleep = 0; /** The end of the oar, for the picture. */ tip = { p: v(0, 1, 10), d: v(0, 0, 1) };
  best = 0; private inWindow = 0; private lull = 1.2; private n = 0; private safe = v(0, 0.05, 8); private told = new Set<string>(); private say = -1; private grip = v(0, 4, -28); private lingered = 0;
  constructor(s: CharonSpec) { super(s); this.solids = this.build(); }
  get carry(): Carry | null { const R = this.ride; if (!R) return this.asleep ? { id: 'vex-sleep', t: RIDES.vex.at(-1)!.dur, dur: RIDES.vex.at(-1)!.dur, waits: false } : null; const B = RIDES[R.id][R.step] ?? RIDES[R.id].at(-1)!; return { id: `${R.id}-${B.cue}`, t: R.go ? R.t : R.wait, dur: R.go ? B.dur : B.fuse ?? B.dur, waits: !R.go }; }

  /** "And as a man whom sleep hath seized I fell" (3.136). He lies there until the place is taken from under him. */
  get asleep() { return this.won && this.pt < 90; }

  // --- frames ----
  world(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw); return v(p.x + q.x * c + q.z * s, p.y + q.y, p.z - q.x * s + q.z * c); }
  mine(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw), x = q.x - p.x, z = q.z - p.z; return v(x * c - z * s, q.y - p.y, x * s + z * c); }
  private dir(x: number, z: number): V3 { const c = Math.cos(this.spec.yaw), s = Math.sin(this.spec.yaw); return v(x * c + z * s, 0, -x * s + z * c); }
  private build(): Solid[] {
    const p = this.phase, S = M.ship, out: Solid[] = [];
    if (p === 'sleep' || p === 'wake' || p === 'deck' || p === 'rise' || p === 'hull') {
      this.holes.forEach((t, i) => { if (t) return; const q = cellAt(i); out.push(box(`plank${i}`, v(q.x, -S.thick / 2, q.z), CELL.x, S.thick / 2, CELL.z)); });
      for (const s of [-1, 1]) out.push(box(`rail${s}`, v(s * (S.w + 0.3), 1.4, 0), 0.3, 2.6, S.l)); out.push(box('bow', v(0, 1.4, -S.l - 0.3), S.w, 2.6, 0.3)); if (this.spec.aboard || p !== 'sleep' && p !== 'wake') out.push(box('stern', v(0, 1.4, S.l + 0.3), S.w, 2.6, 0.3));
      if (!this.felled) out.push(box('mast', v(0, M.mast.h / 2, M.mast.z), M.mast.r, M.mast.h / 2, M.mast.r));
    }
    if (p === 'halves') { const R = M.rise; for (const r of RUNGS) out.push(box(`rung${r.i}`, v(r.p.x, r.p.y - 0.3, r.p.z), R.wide / 2, 0.3, R.deep / 2)); for (const s of [-1, 1]) out.push(box(`deck${s}`, v(0, 8, s * (R.gap + R.deep + 1.7)), S.w, 13, 0.5)); }
    if (p === 'keel') out.push(box('keel', v(0, M.keel.y - 1.5, 0), M.keel.w, 1.5, M.keel.l));
    return out.map(s => ({ ...s, id: `${this.spec.id}.${s.id}`, c: this.world(s.c), yaw: s.yaw + this.spec.yaw }));
  }
  private renew(h: Host) { this.solids = this.build(); h.rebuild(); }
  private once(h: Host, key: string, text: string) { if (!this.told.has(key)) { this.told.add(key); h.say('hint', text); } }
  private go(h: Host, p: Phase) { this.phase = p; this.to(p); this.pt = 0; this.act = null; this.lull = 1.2; this.n = 0; this.inWindow = 0; h.flag(`${this.spec.id}.${p}`); h.cue(`phase-${p}`, this.world(headOf(this.frame))); this.renew(h); }
  private begin(h: Host, kind: ActKind, at: V3, o: Partial<Act> = {}): Act { this.act = { kind, t: 0, at: { ...at }, hit: false, hand: at.z > 0 ? 'L' : 'R', n: 0, dir: 1, stuck: false, u: 0, ...o }; h.cue(`${kind}-tell`, this.world(at)); return this.act; }
  private done(h: Host, rest: number = K.lull) { this.act = null; this.lull = rest; this.renew(h); }
  private struck(h: Host, dmg: number, from: V3, out: number): boolean { const P = h.player, hp = P.hp, w = this.world(from); if (h.untouchable) return false; h.hurt(dmg, w); if (P.hp >= hp) return false; if (P.hp > 0 && out) { const d = hdist(P.p, w) || 1; h.fling((P.p.x - w.x) / d * out, 5, (P.p.z - w.z) / d * out); } return true; }
  /** Over the side with them: everyone within a line or a ring. */
  private clear(on: (x: number, z: number) => boolean, x: number, z: number) { SOULS.forEach((s, i) => { const q = this.souls[i]; if (!q.t && on(s.x, s.z)) { q.t = this.since; q.x = x + (s.x > 0 ? 1 : -1) * 0.3; q.z = z; } }); }
  /** Seconds of the fight, for the picture of those who fall. */ since = 0.01;

  tick(h: Host, inp: Input) {
    this.pt += DT; this.since += DT; if (this.felled) this.felled += DT; if (this.won) { this.pose(h); if (this.asleep) { h.seat(this.world(onKeel(this.lay0, 0.8)), Math.PI / 2 + this.spec.yaw); this.camera = lens(this, h.player.p); } else { this.camera = null; if (h.player.state === 'move') h.release(); } return; } h.rouse(); this.pose(h);
    if (this.ride) this.riding(h);
    else switch (this.phase) {
      case 'sleep': this.go(h, 'wake'); if (!this.spec.aboard) h.say('objective', 'Get aboard'); break;
      case 'wake': if (this.pt > 1 && this.pt - DT <= 1) h.cue('cry', this.world(headOf(this.frame))); if (this.pt > K.wake && this.mine(h.player.p).z < M.ship.l - 3) { this.go(h, 'deck'); h.say('objective', directions.deck); } break;
      case 'deck': this.deck(h); this.under(h); break;
      case 'rise': this.rising(h); this.under(h); break;
      case 'hull': this.hull(h, inp); this.under(h); break;
      case 'halves': this.halves(h); break;
      case 'keel': this.keel(h, inp); break;
    }
    this.camera = lens(this, h.player.p);
  }

  // --- the body follows its orders ----
  private limbTo(g: Hand, q: V3, rate: number, o: Partial<Omit<Limb, 'p'>> = {}) { const l = this.frame[g], k = 1 - Math.exp(-DT * rate), s = shoulderOf(this.frame, g); l.p.x += (q.x - l.p.x) * k; l.p.y += (q.y - l.p.y) * k; l.p.z += (q.z - l.p.z) * k; const e = Math.hypot(l.p.x - s.x, l.p.y - s.y, l.p.z - s.z), most = (M.size.upper + M.size.fore + M.size.hand / 2) * 1.12; if (e > most) { const f = most / e; l.p.x = s.x + (l.p.x - s.x) * f; l.p.y = s.y + (l.p.y - s.y) * f; l.p.z = s.z + (l.p.z - s.z) * f; } l.pitch += ((o.pitch ?? 0) - l.pitch) * k; l.roll += ((o.roll ?? 0) - l.roll) * k; l.curl += ((o.curl ?? 0.4) - l.curl) * k; const yaw = o.yaw ?? this.frame.yaw + clamp(Math.atan2((l.p.x - s.x) * Math.cos(this.frame.yaw) - (l.p.z - s.z) * Math.sin(this.frame.yaw), Math.max(3, (l.p.x - s.x) * Math.sin(this.frame.yaw) + (l.p.z - s.z) * Math.cos(this.frame.yaw))), -1.2, 1.2); l.yaw += (yaw - l.yaw) * k; }
  /** Both hands on the shaft, and the end of it at `end`. */
  private oarTo(end: V3, near: V3, rate: number, gripAt = 0, one = false) { const k = 1 - Math.exp(-DT * rate), T = this.tip, d = v(end.x - near.x, end.y - near.y, end.z - near.z), l = Math.hypot(d.x, d.y, d.z) || 1; T.p = mixV(T.p, end, k); const g = this.grip = mixV(this.grip, near, k); T.d = v(d.x / l, d.y / l, d.z / l); const e = v(T.p.x - g.x, T.p.y - g.y, T.p.z - g.z), n = Math.hypot(e.x, e.y, e.z) || 1; T.d = v(e.x / n, e.y / n, e.z / n); this.limbTo('R', v(g.x + T.d.x * (gripAt + 2.6), g.y + T.d.y * (gripAt + 2.6), g.z + T.d.z * (gripAt + 2.6)), 30, { curl: 0.85, roll: 0.3 }); if (one) { const s = shoulderOf(this.frame, 'L'); this.limbTo('L', v(s.x + 3.4, s.y - 9.5, s.z - 0.8), 1.8, { pitch: 0.3, curl: 0.25 }); } else this.limbTo('L', v(g.x - T.d.x * 2, g.y - T.d.y * 2, g.z - T.d.z * 2), 30, { curl: 0.85, roll: -0.3 }); }
  /** Where the end of the oar is when it is laid over the deck at an angle from her length. */
  private blow(th: number, y: number = M.oar.high, l: number = M.oar.l): V3 { return v(PIVOT.x + Math.sin(th) * l, y, PIVOT.z + Math.cos(th) * l); }
  private pose(h: Host) {
    const F = this.frame, P = this.mine(h.player.p), a = this.act, B = this.carry?.id ?? '', t = this.pt, k = (r: number) => 1 - Math.exp(-DT * r), up = (u: number) => lerp(-8, M.bed + M.size.hip, u); let base = v(0, up(this.tall), -33), lean = 2 + Math.sin(t * 0.9) * 0.3, jaw = 0.1 + 0.06 * Math.sin(t * 2.1), yaw = clamp(Math.atan2(P.x, Math.max(8, P.z + 33)), -0.4, 0.4), look = v(P.x, P.y + 1.4, P.z);
    if (this.phase === 'wake') { jaw = t > 1 && t < 3 ? 1 : 0.1; lean = 3; }
    if (this.phase === 'deck' && a?.kind === 'grab' && a.t < K.grab.tell + K.grab.lie - 0.3) { const o = a.at.x > 0 ? 1 : -1; base = v(o * 15.5, up(0) + 1, clamp(a.at.z + 1, -20, 22)); yaw = -o * Math.PI / 2; lean = a.hit ? 4.4 : 3; jaw = 0.5; }
    if (this.phase === 'rise') { this.tall = smooth((t - 1) / 2.6); base.y = up(this.tall); lean = t < 1 ? 5 : t < 3.6 ? -1 : t < 5.4 ? 1 : 6; jaw = t > 1.4 && t < 3.6 ? 1 : 0.2; const go = smooth((t - 2.8) / 2.2); base.x = lerp(0, BESIDE, go); base.z = lerp(-33, -4, go); yaw = lerp(yaw, Math.PI / 2, go); }
    if (this.phase === 'hull') { base = v(BESIDE, up(1), clamp(P.z * 0.8, -16, 16)); yaw = Math.PI / 2 + clamp((base.z - P.z) * 0.03, -0.4, 0.4); lean = 4; if (a?.kind === 'heave') { lean = 6; base.y -= 2 * smooth(a.t / K.heave.tell); } if (a?.kind === 'swat') lean = 6.5; if (a?.kind === 'pike') lean = a.t < K.pike.tell ? 1 : 6; }
    if (this.phase === 'halves') { base = v(BESIDE - 1, up(1) + clamp(P.y - 9, -2, 1), Math.sin(t * 0.6) * 1.5); yaw = Math.PI / 2; lean = 4 + (a?.hit ? 2 : 0); jaw = 0.4 + 0.3 * Math.sin(t * 3); }
    if (this.phase === 'keel') { base = v(BESIDE + 2, up(0.88), clamp(P.z * 0.7, -8, 8)); yaw = Math.PI / 2 + clamp((base.z - P.z) * 0.04, -0.3, 0.3); lean = 6 + (a?.stuck ? 1.5 : 0); jaw = 0.4; }
    if (this.ride) { base = v(BESIDE, up(1), 0); yaw = Math.PI / 2; const id = this.ride.id, u = clamp(this.ride.t / RIDES[id][this.ride.step].dur, 0, 1);
      if (id === 'stave') { base.z = this.seat0.z * 0.7; lean = B === 'stave-lift' || B === 'stave-beard' || B === 'stave-wheel' ? 0.5 : 4; jaw = B === 'stave-wheel' || B === 'stave-thrown' ? 1.1 : 0.3; if (B === 'stave-break') { base = v(BESIDE + 6, up(1) - 3 * Math.sin(u * 3.1), 0); lean = u < 0.35 ? 7 : u < 0.6 ? 1 : 4; jaw = 0.9; } }
      if (id === 'over') { lean = 2; jaw = 0.6; }
      if (id === 'vex') { base = v(BESIDE + 2, up(B === 'vex-raise' || B === 'vex-lower' ? 1 : lerp(1, 0.72, this.stilled)), 0); lean = B === 'vex-raise' || B === 'vex-lower' ? -1.5 : lerp(-1.5, 3, this.stilled); jaw = lerp(0.9, 0.04, this.stilled); } }
    if (this.phase === 'won') { base = v(BESIDE + 2, up(0.72), 0); yaw = Math.PI / 2; lean = 3 + 0.3 * Math.sin(t * 0.7); jaw = 0.04; }
    { const q = a?.kind === 'grab' ? 9 : this.phase === 'deck' ? 5 : 2.6, x = (base.x - F.base.x) * k(q), z = (base.z - F.base.z) * k(q), l = Math.hypot(x, z), f = Math.min(1, WADE * DT / (l || 1)); F.base.x += x * f; F.base.z += z * f; } F.base.y += (base.y - F.base.y) * k(3.2); F.lean += (lean - F.lean) * k(3.6); F.yaw += (yaw - F.yaw) * k(2.8); F.jaw += (jaw - F.jaw) * k(8); F.gaze = mixV(F.gaze, look, k(5));
    this.hands(P, a, B, t);
  }
  private hands(P: V3, a: Act | null, B: string, t: number) {
    const F = this.frame, sh = (g: Hand) => shoulderOf(F, g), idle = (g: Hand) => { const s = sh(g), c = Math.cos(F.yaw), q = Math.sin(F.yaw), o = side(g) * 2.4 + Math.sin(t * 0.8 + side(g)), f = 6.5 + Math.sin(t * 1.1) * 0.6; this.limbTo(g, v(s.x + o * c + f * q, s.y - 6 + Math.sin(t * 1.3 + side(g)), s.z - o * q + f * c), 3.4, { pitch: 0.3 }); };
    if (this.phase === 'sleep' || this.phase === 'wake' || this.phase === 'deck') {
      if (a?.kind === 'grab') { const down = a.t >= K.grab.tell, u = smooth(a.t / K.grab.tell), g = a.hand, o = a.at.x > 0 ? 1 : -1; this.oarTo(v(F.base.x + o * 2, 1, F.base.z - 26), v(F.base.x - o * 2, 6, F.base.z - 7), 6); this.limbTo(g, down ? v(a.at.x, 0.9, a.at.z) : v(lerp(F.base.x - o * 6, a.at.x, u * 0.6), 5 + 5 * Math.sin(u * 2.4), lerp(F.base.z + 3, a.at.z, u)), down ? 34 : 9, { pitch: down ? 0 : 0.8, curl: down ? 0.7 : 0.1 }); return; }
      if (a?.kind === 'sweep') { const S = K.sweep; this.oarTo(a.t < S.tell ? this.blow(a.dir * (S.from + 0.2), 3.4 - 2 * smooth(a.t / S.tell)) : this.blow(a.u, S.high - 0.55), PIVOT, a.t < S.tell ? 6 : 60); return; }
      if (a?.kind === 'chop') { const S = K.chop, th = Math.atan2(a.at.x - PIVOT.x, a.at.z - PIVOT.z), u = smooth(a.t / S.tell); if (a.t < S.tell) this.oarTo(v(PIVOT.x + Math.sin(th) * 22 * (1 - u * 0.7), 14 + u * 22, PIVOT.z + Math.cos(th) * 30 * (1 - u * 0.8)), v(0, 5 + u * 2, -29), 8); else if (a.t < S.tell + S.fall + S.lie) this.oarTo(this.blow(th, 0.4), PIVOT, 34); else this.oarTo(this.blow(th, 5), PIVOT, 5); return; }
      if (a?.kind === 'hurl') { const u = a.t % K.hurl.each; this.oarTo(v(-12, 9, -8), v(-3, 4, -28), 5); this.limbTo('L', a.t < K.hurl.tell ? v(4, 0.8, -18) : v(3, 6 + 6 * Math.sin(u / K.hurl.each * 3), -20), 12, { curl: 0.8 }); return; }
      this.oarTo(this.blow(0.5 * Math.sin(t * 0.7), 6 + Math.sin(t * 1.1)), v(0, 4, -28), 3); return;
    }
    if (this.phase === 'rise') { const near = v(F.base.x + 5 * Math.sin(F.yaw), F.base.y + 11 + (t > 4.6 ? 4 : 0), F.base.z + 5 * Math.cos(F.yaw)); this.oarTo(t < 1 ? this.blow(0.2, 2) : t < 5.4 ? v(near.x + 6, near.y + 14, near.z) : v(0, -3, 0), t > 5.4 ? v(BESIDE + 9, 11, -2) : near, t > 5.4 ? 26 : 5); return; }
    if (this.phase === 'hull' || B === 'stave-run' || B === 'stave-fist') {
      if (a?.kind === 'heave') { for (const g of HANDS) this.limbTo(g, v(-M.ship.w - 0.4, 1.4, F.base.z + side(g) * -5), 9, { curl: 0.8 }); this.tip.p = v(BESIDE - 4, -2, F.base.z + 14); this.grip = v(BESIDE - 4, 20, F.base.z + 14); this.tip.d = v(0, -1, 0); return; }
      if (a?.kind === 'swat') { const S = K.swat, z = a.t < S.tell ? -a.dir * 21 : a.u, r: Hand = 'R'; this.limbTo('L', v(BESIDE + 4, 10, F.base.z + 4), 5); this.oarBack(); F.base.z += (clamp(z, -18, 18) - F.base.z) * (1 - Math.exp(-DT * 14)); this.limbTo(r, v(-1, a.t < S.tell ? 4 : S.high - 0.3, z), a.t < S.tell ? 7 : 40, { roll: 1.4 * a.dir, curl: 0.15 }); return; }
      const at = B ? this.seat0 : a?.kind === 'pike' ? a.at : null; if (at) { const S = K.pike, down = !!B || a!.t >= S.tell && a!.t < S.tell + S.fall + S.lie, near = v(lerp(BESIDE + 8, at.x, 0.12), down ? 11.5 : 17, lerp(F.base.z, at.z, 0.4)); this.oarTo(down ? v(at.x, -2.6, at.z) : v(at.x, 6, at.z), near, down ? 32 : 8); return; }
      this.oarTo(v(2, 9 + Math.sin(t * 1.2), F.base.z + 4), v(BESIDE + 7, 14, F.base.z), 4); return;
    }
    if (B === 'stave-lift' || B === 'stave-beard' || B === 'stave-wheel') { const q = headOf(F); this.oarBack(); this.limbTo('R', v(q.x + 6.4, q.y - 3.6 + (B === 'stave-lift' ? 0 : -3), q.z - 0.6), B === 'stave-lift' ? 5 : 4, { pitch: 0.2, roll: 0.2, curl: 0.5 }); this.limbTo('L', v(q.x + 5, q.y - 9 + Math.sin(t * 7), q.z + 6), 6, { curl: 0.9 }); return; }
    if (B === 'stave-thrown' || B === 'stave-break') { const u = this.broken; this.oarBack(); for (const g of HANDS) this.limbTo(g, v(-5 + 2 * u, -0.6 + 3.5 * Math.sin(Math.min(1, this.ride!.t / 1.2) * 1.6) * (1 - u) + 4 * u, side(g) * -(9 - 2 * u)), 9, { curl: 0.85 }); return; }
    if (this.phase === 'halves') { this.oarBack(); const r = a ? a.at : null; for (const g of HANDS) { if (r && g === a!.hand) this.limbTo(g, a!.t < K.rung.tell ? v(-9, r.y + 6, r.z * 1.2) : v(r.x - 0.6, r.y + 0.9, r.z), a!.t < K.rung.tell ? 8 : 34, { curl: 1 }); else idle(g); } return; }
    if (B.startsWith('over')) { this.oarBack(); for (const g of HANDS) this.limbTo(g, v(-3, 14 * (1 - this.over) + 1, side(g) * -6), 6, { curl: 0.7 }); return; }
    if (this.phase === 'keel') {
      if (B) { const q = headOf(F), k = B === 'vex-raise' || B === 'vex-lower' ? 0 : smooth(B === 'vex-word' ? this.ride!.t / 3.4 : 1); this.oarTo(v(lerp(q.x + 9, q.x + 4, k), lerp(q.y + 20, -4, k), q.z + lerp(4, 9.6, k)), v(lerp(q.x + 1, q.x + 3, k), lerp(q.y + 7, 6, k), q.z + 8.6 * k), B === 'vex-raise' ? 5 : 2.2, 0, k > 0.12); return; }
      if (a?.kind === 'rake') { const z = a.t < K.keel.rake ? -a.dir * 13 : a.u; this.limbTo('L', v(BESIDE + 7, 7, F.base.z + 5), 5); this.oarBack(); this.limbTo('R', v(0, a.t < K.keel.rake ? 6 : M.keel.y + K.keel.high - 0.6, z), a.t < K.keel.rake ? 7 : 40, { roll: 1.3 * a.dir, curl: 0.3 }); return; }
      if (a?.kind === 'rock') { for (const g of HANDS) this.limbTo(g, v(-3.4, 0.4 + 1.4 * Math.sin(a.t * 7), F.base.z - side(g) * 4), 9, { curl: 0.7 }); this.oarBack(); return; }
      if (a?.kind === 'fist') { this.oarBack(); for (const g of HANDS) { if (g !== a.hand) { idle(g); continue; } const T0 = a.dir < 0 ? K.keel.quick : K.keel.tell; this.limbTo(g, a.stuck || a.t >= T0 ? v(a.at.x, M.keel.y + 0.8, a.at.z) : v(-6, 12, a.at.z), a.stuck || a.t >= T0 ? 34 : 9, { curl: 1 }); } return; }
    }
    if (this.phase === 'won') { const q = headOf(F); this.oarTo(v(q.x + 4, -4, q.z + 9.6), v(q.x + 3, 6, q.z + 8.6), 1.4, 0, true); return; } this.oarBack(); for (const g of HANDS) idle(g);
  }
  /** The stave is stood in the river bed behind him while he has both hands for something else. */
  private oarBack() { const F = this.frame, k = 1 - Math.exp(-DT * 4), c = v(BESIDE - 5, 14, F.base.z + 9); this.grip = mixV(this.grip, c, k); this.tip.p = mixV(this.tip.p, v(c.x, -12, c.z), k); const d = v(this.tip.p.x - this.grip.x, this.tip.p.y - this.grip.y, this.tip.p.z - this.grip.z), l = Math.hypot(d.x, d.y, d.z) || 1; this.tip.d = v(d.x / l, d.y / l, d.z / l); }

  // --- I. Aboard: "Beats with his oar whoever lags behind" (3.111) ----
  private deck(h: Host) {
    this.list = 0.05 * Math.sin(this.pt * 0.8); if (this.act) { this.deal(h); return; } if ((this.lull -= DT) > 0) return;
    if (this.cuts >= K.open) { this.cuts = 0; this.go(h, 'rise'); h.say('objective', 'He is getting up'); return; }
    const P = onDeck(this.mine(h.player.p), 1.6); this.inWindow = 0; if (this.mast >= K.sweep.mast && !this.felled) { this.begin(h, 'fell', v(clamp(P.x, -4, 4), 0, 8)); this.once(h, 'fell', 'The mast. {dodge} Get out of its line'); return; }
    const w = DECK[this.n++ % DECK.length];
    if (w === 'sweep') { this.begin(h, 'sweep', P, { dir: P.x >= 0 ? 1 : -1 }); this.once(h, 'sweep', 'The oar comes round. {jump} over it, or cross to the other side'); } else if (w === 'chop') { this.begin(h, 'chop', P); this.once(h, 'chop', 'The oar comes down. {dodge}, and {attack} cut it while it lies'); }
    else if (w === 'grab') this.begin(h, 'grab', P, { hand: P.x > 0 ? 'L' : 'R' }); else { this.begin(h, 'hurl', P, { n: K.hurl.n }); this.once(h, 'hurl', 'He throws the dead. Keep moving'); }
  }
  /** Metres from the shaft as it lies on the deck, and whether that place is under it. */
  private off(P: V3, th: number) { const x = P.x - PIVOT.x, z = P.z - PIVOT.z; return x * Math.cos(th) - z * Math.sin(th); }
  private deal(h: Host) {
    const a = this.act!, P = this.mine(h.player.p); a.t += DT;
    switch (a.kind) {
      case 'sweep': {
        const S = K.sweep; a.u = a.dir * S.from; if (a.t < S.tell) return; if (a.t - DT < S.tell) h.cue('sweep', this.world(a.at)); const u = clamp((a.t - S.tell) / S.go, 0, 1), th = a.u = a.dir * lerp(S.from, 0.02, u);
        this.clear((x, z) => x * a.dir > -0.4 && Math.abs(this.off(v(x, 0, z), th)) < 0.9, -a.dir * 9, 2); if (u < 1 && !a.hit && Math.abs(this.off(P, th)) < S.half && P.y < S.high) a.hit = this.struck(h, S.dmg, v(P.x + a.dir * 2, 0, P.z), 8);
        if (u >= 1 && !a.stuck) { a.stuck = true; if (!this.felled) { this.mast++; h.cue('mast-hit', this.world(v(0, 1, M.mast.z)), this.mast / S.mast); } } if (a.t > S.tell + S.go + S.back) this.done(h); return;
      }
      case 'chop': {
        const S = K.chop, down = S.tell + S.fall; if (a.t < S.tell - 0.32) a.at = mixV(a.at, onDeck(P, 1.2), 0.14); const th = Math.atan2(a.at.x - PIVOT.x, a.at.z - PIVOT.z);
        if (!a.hit && a.t >= down) { a.hit = true; h.cue('chop', this.world(a.at)); this.clear((x, z) => Math.abs(this.off(v(x, 0, z), th)) < 1.3, 0, 3); if (Math.abs(this.off(P, th)) < S.half && P.y < 2.4) this.struck(h, S.dmg, v(P.x - 0.5, 0, P.z - 1), 7); }
        if (a.hit && a.t < down + S.lie) { const b = h.blow; if (b && Math.abs(this.off(this.mine(b.p), th)) < 2.3) this.cut(h, b.p, b.heavy, K.open); } if (a.t > down + S.lie + S.back || this.inWindow >= K.window && a.t < down + S.lie - 0.3 && (a.t = down + S.lie - 0.3) < 0) this.done(h); return;
      }
      case 'grab': {
        const S = K.grab; if (a.t < S.tell - 0.28) a.at = mixV(a.at, onDeck(P, 1.4), 0.13); if (!a.hit && a.t >= S.tell) { a.hit = true; const w = this.world(a.at); h.cue('grab', w); this.clear((x, z) => Math.hypot(x - a.at.x, z - a.at.z) < 3, a.at.x > 0 ? 6 : -6, -4); if (hdist(P, a.at) < S.r && P.y < 2.6) this.struck(h, S.dmg, a.at, 8); }
        if (a.hit) { const b = h.blow; if (b && hdist(this.mine(b.p), a.at) < 3.4) this.cut(h, b.p, b.heavy, K.open); } if (a.t > S.tell + S.lie) this.done(h, K.lull + 0.5); return;
      }
      case 'hurl': {
        const S = K.hurl; if (a.t < S.tell) return; const i = Math.floor((a.t - S.tell) / S.each); if (a.n > 0 && S.n - a.n <= i) { a.n--; const V = this.mine(v(this.spec.p.x + h.player.vel.x, 0, this.spec.p.z + h.player.vel.z)), q = onDeck(v(P.x + V.x * 0.45 * (i % 2), 0, P.z + V.z * 0.45 * (i % 2))); h.strike(this.world(q), S.r, S.dur, S.dmg, 'weight'); h.cue('hurl', this.world(q)); const s = this.souls.findIndex((s, j) => !s.t && SOULS[j].z < 0); if (s >= 0) { this.souls[s] = { t: this.since, x: (q.x - SOULS[s].x) / S.dur, z: (q.z - SOULS[s].z) / S.dur }; } }
        if (a.t > S.tell + S.each * S.n + S.dur + 0.2) this.done(h); return;
      }
      case 'fell': {
        const S = K.fell; if (a.hit || a.t < S.tell) { if (a.t > S.tell + S.fall + 0.6) this.done(h); return; } if (!this.felled) { this.felled = DT; h.cue('mast-falls', this.world(v(0, 6, M.mast.z))); this.renew(h); }
        if (a.t >= S.tell + S.fall) { a.hit = true; const th = Math.atan2(a.at.x, a.at.z - M.mast.z), d = Math.abs(P.x * Math.cos(th) - (P.z - M.mast.z) * Math.sin(th)); h.cue('mast-down', this.world(a.at)); this.clear((x, z) => z > M.mast.z && Math.abs(x * Math.cos(th) - (z - M.mast.z) * Math.sin(th)) < 1.5, a.at.x > 0 ? 3 : -3, 4); if (d < S.half && P.z > M.mast.z && P.z < M.mast.z + M.mast.h && P.y < 2) this.struck(h, S.dmg, v(P.x, 0, P.z - 1), 7); }
        return;
      }
      default: this.done(h);
    }
  }
  private cut(h: Host, at: V3, heavy: boolean, most: number) { const k = Math.min(heavy ? 2 : 1, K.window - this.inWindow, most - this.cuts); if (k <= 0) return; this.inWindow += k; this.cuts += k; h.addIre(3); h.cue('cut', at, this.cuts / most); }
  /** Overboard. Those who are in the water already hand him back. */
  private under(h: Host) {
    const P = this.mine(h.player.p), c = cellOf(P); if (P.y > -2.6) { if (h.player.state === 'ground' && P.y > -0.4 && P.y < 0.5 && c >= 0 && !this.holes[c]) this.safe = onDeck(P, 1.5); return; }
    h.cue('hands', h.player.p); h.release(); const s = this.holes[cellOf(this.safe)] ? cellAt(this.sound(this.safe)) : this.safe; h.place(this.world(v(s.x, 0.05, s.z))); h.hurt(K.slip + 8, null);
  }
  /** The nearest whole part of her. */
  private sound(P: V3): number { let b = 0, d = 99; this.holes.forEach((t, i) => { const q = hdist(cellAt(i), P); if (!t && q < d) { d = q; b = i; } }); return b; }

  // --- II. "All downcast his eyes ... with eyes of glede" (3.109). He was never aboard. ----
  private rising(h: Host) {
    const t = this.pt, on = (s: number) => t > s && t - DT <= s, P = this.mine(h.player.p); if (on(0.3)) { h.cue('blade-snaps', this.world(v(0, 1, -8))); this.blade = 0; } if (on(1)) h.cue('stands', this.world(headOf(this.frame))); if (on(2.2)) h.cue('cry', this.world(headOf(this.frame)));
    if (on(3.9) && !this.felled) { this.felled = DT; h.cue('mast-falls', this.world(v(0, 6, M.mast.z))); this.renew(h); } if (on(4.5)) h.strike(this.world(v(0, 0, 0)), 4.4, 1.1, 30, 'shaft');
    if (on(5.6)) { h.cue('hull', this.world(v(0, 0, 0))); this.clear((_x, z) => Math.abs(z) < 6, 0, 0); this.hole(h, 10); this.hole(h, 13); if (cellOf(P) === 10 || cellOf(P) === 13) this.struck(h, 10, v(P.x, 0, P.z - 2), 7); }
    this.list = 0.05 * Math.sin(t * 0.8) + (t > 3 ? 0.07 * Math.sin(t * 5) * Math.exp(-(t - 3)) : 0); if (t > K.rise) { this.go(h, 'hull'); h.say('objective', directions.hull); }
  }
  private hole(h: Host, i: number) { if (i < 0 || this.holes[i]) return; this.holes[i] = this.since; h.cue('plank', this.world(cellAt(i))); this.renew(h); }
  private hull(h: Host, inp: Input) {
    const a = this.act, P = this.mine(h.player.p); if (a?.kind !== 'heave') this.list += (0.05 * Math.sin(this.pt * 0.8) - this.list) * 0.05; if (!a) {
      if ((this.lull -= DT) > 0) return; const spent = this.cuts >= K.spent, w = spent ? 'pike' : HULL[this.n++ % HULL.length], q = onDeck(P, 1.4); this.inWindow = 0;
      if (w === 'pike') { this.begin(h, 'pike', q); this.once(h, 'pike', 'Down through the hull. {dodge}, and {attack} while it is fast'); } else if (w === 'heave') { this.begin(h, 'heave', q, { dir: 1 }); this.once(h, 'heave', 'He heels her over. {parry} Hold fast'); } else { this.begin(h, 'swat', q, { dir: P.z > 0 ? -1 : 1 }); this.once(h, 'swat', 'His hand sweeps the hull. {jump} just before it reaches you'); } return;
    }
    a.t += DT;
    if (a.kind === 'pike') {
      const S = K.pike, down = S.tell + S.fall, spent = this.cuts >= K.spent; if (a.t < S.tell - 0.3) a.at = mixV(a.at, onDeck(P, 1.2), 0.15);
      if (!a.hit && a.t >= down) { a.hit = true; h.cue('pike', this.world(a.at)); this.clear((x, z) => Math.hypot(x - a.at.x, z - a.at.z) < 3.4, 0, 0); if (hdist(P, a.at) < S.r && P.y < 3) this.struck(h, S.dmg, a.at, 7); if (spent) { h.say('objective', 'Climb the planted oar'); h.say('hint', '{interact} Up the stave'); } }
      const b = h.blow; if (a.hit && b && hdist(this.mine(b.p), a.at) < 3.2 && !spent) this.cut(h, b.p, b.heavy, K.spent); if (a.hit && spent && hdist(P, a.at) < 4.2 && h.pressed('interact')) { this.start(h, 'stave', a.at); return; }
      if (a.t > down + (spent ? K.linger : S.lie)) { const i = cellOf(a.at), lost = this.holes.filter(t => t).length; if (lost < K.lost) this.hole(h, i); h.cue('pulled-free', this.world(a.at)); this.done(h); } return;
    }
    if (a.kind === 'heave') {
      const S = K.heave, u = smooth(a.t / S.tell) * smooth((S.tell + S.hold - a.t) / 0.6); this.list = -0.3 * u; if (a.t - DT < S.tell && a.t >= S.tell) h.cue('heave', this.world(v(-M.ship.w, 0, 0))); if (a.t > S.tell * 0.6) { const f = this.dir(-1, 0), k = S.push * u * (inp.parry ? S.brace : 1) * DT; h.player.p.x += f.x * k; h.player.p.z += f.z * k; h.world.push(h.player.p, 0.35, 1.8, 0.45); if (!inp.parry && P.x < -M.ship.w + 1.6 && a.t > S.tell) h.wear(22 * DT); }
      this.clear((x) => a.t > S.tell && x < -7 + (a.t - S.tell) * 4, -5, 0); if (a.t > S.tell + S.hold) this.done(h); return;
    }
    const S = K.swat; if (a.t < S.tell) { a.u = -a.dir * 21; return; } if (a.t - DT < S.tell) h.cue('swat', this.world(v(0, 1, -a.dir * 18))); a.u = lerp(-a.dir * 21, a.dir * 24, clamp((a.t - S.tell) / S.go, 0, 1)); this.clear((_x, z) => Math.abs(z - a.u) < 1.4, 0, a.dir * 12); if (!a.hit && Math.abs(P.z - a.u) < 1.5 && P.y < S.high) a.hit = this.struck(h, S.dmg, v(P.x, 0, P.z - a.dir * 2), 9); if (a.t > S.tell + S.go + 0.3) this.done(h);
  }

  // --- III. Between the halves: "a lighter vessel needs must carry thee" (3.93) ----
  private halves(h: Host) {
    const P = this.mine(h.player.p), R = K.rung, i = rungOf(P), on = i >= 0 && h.player.state !== 'air' && P.y - RUNGS[i].p.y < 0.4; if (on) { this.lingered = i === this.best ? this.lingered + DT : 0; this.best = Math.max(this.best, i); this.safe = RUNGS[i].p; }
    this.flood = Math.min(RUNGS[this.best].p.y - 1.2, M.water + Math.max(0, this.pt - 2) * R.flood); if (this.pt > 0.6) this.once(h, 'rung', 'She is on end. {jump}, and {jump} again in the air, from one half to the other');
    if (P.y < Math.max(this.flood, RUNGS[Math.max(0, this.best - 1)].p.y - 5)) { h.cue('hands', h.player.p); this.onRung(h, Math.max(0, this.best)); h.hurt(R.slip, null); return; }
    if (on && i === RUNGS.length - 1) { this.start(h, 'over', P); return; }
    const a = this.act; if (!a) { if ((this.lull -= DT) > 0 || !on) return; this.begin(h, 'fist', RUNGS[i].p, { hand: RUNGS[i].s > 0 ? 'R' : 'L' }); return; }
    a.t += DT; if (!a.hit && a.t >= R.tell) { a.hit = true; h.cue('rung', this.world(a.at)); if (hdist(P, a.at) < R.r && Math.abs(P.y - a.at.y) < 2.4 && !h.untouchable) h.hurt(R.dmg, this.world(a.at)); } if (a.t > R.tell + 0.5) this.done(h, this.lingered > 2.5 ? 0.3 : R.every - 0.6);
  }
  private onRung(h: Host, i: number) { const q = RUNGS[i]; h.release(); h.place(this.world(v(q.p.x, q.p.y + 0.05, q.p.z)), (q.s > 0 ? 0 : Math.PI) + this.spec.yaw); }

  // --- IV. Along the keel ----
  private keel(h: Host, inp: Input) {
    const D = K.keel, Y = M.keel.y, P = this.mine(h.player.p), a = this.act; if (P.y < Y - 3.4) { h.cue('hands', h.player.p); h.release(); h.place(this.world(v(0, Y + 0.05, clamp(P.z, -7, 7)))); h.hurt(K.slip + 4, null); return; }
    if (a?.kind !== 'rock') this.list += (0.06 * Math.sin(this.pt) - this.list) * 0.06;
    if (!a) {
      if ((this.lull -= DT) > 0) return; if (this.wounds >= D.wounds) { this.start(h, 'vex', P); return; } const w = KEEL[this.n++ % KEEL.length], q = onKeel(P); this.inWindow = 0;
      if (w === 'fist') { this.begin(h, 'fist', q, { hand: P.z > this.frame.base.z ? 'R' : 'L', n: this.wounds > 5 ? 2 : this.wounds > 0 ? 1 : 0 }); this.once(h, 'fist', 'His fist. {parry} Turn it, or {dodge}, and {attack} while it is down'); } else if (w === 'rake') { this.begin(h, 'rake', q, { dir: P.z > 0 ? -1 : 1 }); this.once(h, 'rake', 'His hand, along the keel. {jump} as it nears, or {dodge} through it'); } else { this.begin(h, 'rock', q, { dir: this.n % 2 ? 1 : -1 }); this.once(h, 'rock', 'He rocks her. {parry} Hold fast'); } return;
    }
    a.t += DT;
    if (a.kind === 'fist') {
      const tell = a.dir < 0 ? D.quick : D.tell; if (a.stuck) { const b = h.blow; if (b && hdist(this.mine(b.p), a.at) < 3.2 && this.inWindow < D.window) { this.inWindow++; this.wounds += b.heavy ? 2 : 1; h.cue('cut', b.p, Math.min(1, this.wounds / D.wounds)); h.addIre(4); } if (a.t > D.stuck || this.wounds >= D.wounds) { h.cue('pulled-free', this.world(a.at)); this.done(h, this.wounds >= D.wounds ? 0.2 : K.lull); } return; }
      if (a.t < tell - 0.18) a.at = mixV(a.at, onKeel(P), 0.16); if (a.hit || a.t < tell + 0.06) return; a.hit = true; const near = hdist(P, a.at) < D.r && P.y < Y + 2.5, turned = near && h.parrying; h.cue(turned ? 'turned' : 'fist', this.world(a.at)); if (near && !turned) this.struck(h, a.dir < 0 ? D.again : D.dmg, a.at, 0); if (turned) h.addIre(8);
      if (a.n > 0 && !turned) { a.n--; a.dir = -1; a.t = 0; a.hit = false; return; } a.stuck = true; a.t = 0; return;
    }
    if (a.kind === 'rake') { if (a.t < D.rake) { a.u = -a.dir * 13; return; } if (a.t - DT < D.rake) h.cue('rake', this.world(v(0, Y, -a.dir * 10))); a.u = lerp(-a.dir * 13, a.dir * 13, clamp((a.t - D.rake) / D.along, 0, 1)); if (!a.hit && Math.abs(P.z - a.u) < 1.4 && P.y < Y + D.high) a.hit = this.struck(h, D.dmg, v(P.x, 0, P.z - a.dir * 2), 0); if (a.t > D.rake + D.along + 0.3) this.done(h); return; }
    const u = clamp((a.t - D.rock) / 0.3, 0, 1) * clamp((D.rock + D.roll - a.t) / 0.3, 0, 1); if (a.t >= D.rock && a.t - DT < D.rock) h.cue('rock', this.world(v(0, Y, P.z))); this.list = a.dir * 0.26 * u * Math.cos((a.t - D.rock) * 2); if (u > 0) { const f = this.dir(a.dir, 0), k = D.push * u * (inp.parry ? 0.06 : 1) * DT; h.player.p.x += f.x * k; h.player.p.z += f.z * k; } if (a.t > D.rock + D.roll) this.done(h);
  }

  // --- on him ----
  /** Where the stave went in, or where he stood when it began. */ seat0 = v(0, 0, 4);
  private start(h: Host, id: RideId, at: V3) { this.ride = { id, step: 0, t: 0, go: true, wait: 0, n: 0, from: this.mine(h.player.p), answered: false }; this.say = -1; this.seat0 = { ...at }; this.act = null; h.flag(`${this.spec.id}.${id}`); h.say('objective', id === 'stave' ? 'Climb to the burning eye' : id === 'over' ? 'Leap onto the keel' : 'Sheathe your sword');
    if (id === 'over') this.phase = 'halves'; this.renew(h); }
  /** Where Dante is held in a ride, and which way he looks. */
  saddle(): { p: V3; yaw: number } {
    const R = this.ride!, B = RIDES[R.id][R.step], u = R.go ? clamp(R.t / B.dur, 0, 1) : 0, s = R.step, hop = (a: V3, b: V3, up: number) => { const m = mixV(a, b, smooth(u)); m.y += Math.sin(u * Math.PI) * up; return m; }, F = this.frame, q = headOf(F), W = Math.PI / 2;
    if (R.id === 'stave') {
      const palm = F.R.p, fist = v(palm.x + 0.4, palm.y + 1.2, palm.z), beard = v(q.x + 2.6, q.y - 2.6, q.z), wheel = v(q.x + 2.7, q.y - 0.9, q.z + 1), stern = v(1, 1.8, M.ship.l - 3);
      if (s === 0) { const foot = v(this.seat0.x, 0.4, this.seat0.z); return { p: u < 0.2 ? mixV(R.from, foot, u / 0.2) : mixV(foot, fist, (u - 0.2) / 0.8), yaw: W }; } if (s === 1 || s === 2) return { p: fist, yaw: W }; if (s === 3) return { p: R.go ? hop(this.leapFrom, beard, 2) : fist, yaw: W }; if (s === 4) return { p: mixV(beard, wheel, R.go ? 1 : R.n / (B.n ?? 1)), yaw: W }; if (s === 5) return { p: hop(this.leapFrom, stern, 5), yaw: -W * (1 - u) }; const r = this.broken; return { p: v(stern.x, lerp(stern.y, RUNGS[2].p.y + 3, r), lerp(stern.z, 6, r)), yaw: 0 };
    }
    if (R.id === 'over') { const T = RUNGS.at(-1)!.p, top = v(T.x, T.y + 3.2, T.z), end = v(0, M.keel.y + 0.05, -4); if (s === 0) return { p: hop(R.from, top, 1), yaw: Math.PI }; if (s === 1) return { p: v(top.x, top.y + 1.4 * smooth(u) , top.z - 0.8 * u), yaw: Math.PI }; if (s === 2) return { p: v(lerp(top.x, 0, u), lerp(top.y + 1.4, M.keel.y + 1.4, u * u), lerp(top.z - 0.8, -5.4, smooth(u))), yaw: Math.PI * (1 - smooth(u)) }; return { p: hop(v(0, M.keel.y + 1.4, -5.4), end, 0.6), yaw: 0 }; }
    const on = onKeel(R.from, 0.8); on.y += 0.02; return { p: on, yaw: W };
  }
  private leapFrom = v(); private lay0 = v();
  private riding(h: Host) {
    const R = this.ride!, L = RIDES[R.id], B = L[R.step];
    if (this.say !== R.step) { this.say = R.step; R.go = !B.ask; R.t = R.wait = R.n = 0; R.answered = false; this.leapFrom = this.mine(h.player.p); if (B.hint) h.say('hint', B.hint); if (B.fuse) h.cue(`${B.cue}-tell`, h.player.p, B.fuse); if (R.go) this.strikeBeat(h, B); }
    if (!R.go) {
      R.wait += DT;
      if (B.fuse) { if (h.pressed(B.ask!) && R.wait > B.fuse - 0.6) R.answered = true; if (R.wait >= B.fuse) { if (!R.answered) { h.cue('caught', h.player.p); h.hurt(K.slip + 8, null); if (h.player.hp <= 0 || h.player.state === 'dead') return; } else h.addIre(6); R.go = true; this.strikeBeat(h, B); } }
      else if (h.pressed(B.ask!)) { R.n++; R.wait = Math.min(R.wait, 0.4); if (R.n >= (B.n ?? 1)) { R.go = true; this.leapFrom = this.mine(h.player.p); this.strikeBeat(h, B); } else h.cue(`${R.id}-heave`, h.player.p, R.n / B.n!); }
      else if (R.wait > K.answer) { h.cue('shaken', h.player.p); if (B.hint) h.say('hint', B.hint); R.wait = 0; R.n = Math.max(0, R.n - 2); if (R.id !== 'vex') { h.hurt(K.slip, null); if (h.player.hp <= 0 || h.player.state === 'dead') return; } }
    } else R.t += DT;
    const c = B.cue, u = R.go ? clamp(R.t / B.dur, 0, 1) : 0; if (c === 'wheel' && R.go) this.wheels = 1; if (c === 'break') { const was = this.broken; this.broken = smooth((R.t - 1.1) / 2.1); if (was === 0 && this.broken > 0) { h.cue('halves', this.world(v(0, 0, 0))); this.clear(() => true, 0, 8); } }
    if (R.id === 'over') { if (R.step >= 2) this.over = Math.max(this.over, R.step > 2 ? 1 : smooth(u)); this.flood += (M.water - this.flood) * DT * 1.5; }
    if (R.id === 'vex') { if (c === 'word') this.stilled = smooth((u - 0.25) / 0.6); if (R.step > 2) this.stilled = 1; if (c === 'quake') this.quake = smooth(u * 1.3); if (R.step > 4) { this.quake = 1; this.sleep = smooth(u * 1.6 - 0.25); } }
    const s = this.saddle(); h.seat(this.world(s.p), s.yaw + this.spec.yaw); if (R.t < B.dur) return; if (++R.step < L.length && !(this.shortEnding && R.id === 'vex' && B.cue === 'lower')) return; const id = R.id; if (id === 'vex') this.lay0 = R.from; else h.release(); this.ride = null;
    if (id === 'stave') { this.best = 0; this.broken = 1; this.cuts = 0; this.go(h, 'halves'); this.onRung(h, 0); h.say('objective', directions.halves); }
    else if (id === 'over') { this.over = 1; this.flood = M.water; this.go(h, 'keel'); h.release(); h.place(this.world(v(0, M.keel.y + 0.05, -4)), Math.PI / 2 + this.spec.yaw); h.say('objective', directions.keel); }
    else { this.stilled = this.quake = this.sleep = 1; this.go(h, 'won'); this.win(); this.phase = 'won'; h.say('objective', 'It is so willed there where is power to do / That which is willed'); }
  }
  private strikeBeat(h: Host, B: Beat) { const R = this.ride!; h.cue(`${R.id}-${B.cue}`, h.player.p, R.step); if (B.ask === 'attack') h.addIre(10); if (B.cue === 'lower') h.say('objective', ''); if (R.id === 'vex') h.flag(`${this.spec.id}.${B.cue}`); }
  // --- death, saves ----
  /** What each part of the fight begins with. */
  private lay(p: Phase) {
    this.ride = null; this.act = null; this.lull = 1.6; this.pt = 0; this.n = 0; this.told.clear(); this.say = -1; this.list = 0; this.flood = M.water; const late = p === 'hull' || p === 'halves' || p === 'keel'; if (p === 'hull') this.holes = this.holes.map((_, i) => i === 10 || i === 13 ? 1 : 0); if (late) { this.tall = 1; this.blade = 0; this.felled ||= 9; } if (p === 'deck') { this.tall = 0; } this.broken = p === 'halves' || p === 'keel' ? 1 : 0; this.over = p === 'keel' ? 1 : 0; this.wheels = p === 'halves' || p === 'keel' ? 1 : 2; this.safe = v(0, 0.05, 12);
  }
  reset(h: Host) {
    if (this.won || this.phase === 'sleep') return; const p: Phase = this.phase === 'rise' ? 'deck' : this.phase; if (p === 'deck') this.cuts = Math.min(this.phase === 'rise' ? K.open - 2 : this.cuts, K.open - 2); if (p === 'hull') this.cuts = Math.min(this.cuts, K.spent); this.wounds = Math.min(this.wounds, K.keel.wounds - 2); this.phase = p; this.to(p); this.lay(p); this.renew(h); h.release();
    if (p === 'halves') this.onRung(h, Math.max(0, this.best = Math.max(0, this.best - 1))); else if (p === 'keel') h.place(this.world(v(0, M.keel.y + 0.05, -4)), Math.PI / 2 + this.spec.yaw); else if (p !== 'wake') h.place(this.world(v(0, 0.05, 16)), this.spec.yaw);
  }
  override keep() { if (this.won) return { won: true }; if (this.ride) return null; if (this.phase === 'sleep' || this.phase === 'wake') return {}; return { phase: this.phase === 'rise' ? 'deck' : this.phase, cuts: this.phase === 'rise' ? K.open - 2 : this.cuts, wounds: this.wounds, best: this.best, mast: this.mast, felled: this.felled > 0 }; }
  override restore(h: Host, was: Record<string, unknown>) {
    if (was.won) { super.restore(h, was); this.phase = 'won'; this.pt = 99; this.stilled = this.quake = this.sleep = 1; this.lay('keel'); this.renew(h); return; } if (!was.phase) return;
    this.phase = was.phase as Phase; this.to(this.phase); this.cuts = +(was.cuts ?? 0); this.wounds = +(was.wounds ?? 0); this.best = +(was.best ?? 0); this.mast = +(was.mast ?? 0); this.felled = was.felled ? 9 : 0; this.lay(this.phase); this.renew(h);
    if (this.phase === 'halves') this.onRung(h, this.best); else if (this.phase === 'keel') h.place(this.world(v(0, M.keel.y + 0.05, -4)), Math.PI / 2 + this.spec.yaw);
  }
  override prompt(h: Host) { const a = this.act, P = this.mine(h.player.p); return a?.kind === 'pike' && a.hit && this.cuts >= K.spent && hdist(P, a.at) < 4.2 ? 'Up the stave' : null; }

  // --- how to win ----
  override advise(h: Host, skill: number, n: number): Input | null {
    if (this.won) return this.asleep ? { ...NO_INPUT } : null; const inp: Input = { ...NO_INPUT }, P = this.mine(h.player.p), a = this.act, late = (1 - skill) * 0.5, beat = n % 14 < 3, run = (q: V3, sprint = true) => { const d = this.dir(q.x - P.x, q.z - P.z), l = Math.hypot(d.x, d.z) || 1; inp.mx = d.x / l; inp.mz = d.z / l; inp.sprint = sprint; return inp; }, hitAt = (q: V3, near: number) => { if (hdist(q, P) > near) return run(q, hdist(q, P) > near + 2); run(q, false); inp.mx *= 0.3; inp.mz *= 0.3; inp.attack = beat; return inp; };
    if (this.ride) { const R = this.ride, B = RIDES[R.id][R.step]; if (!B.ask || R.go) return inp; if (B.fuse) { inp[B.ask] = R.wait > B.fuse - 0.42 + late * 0.7 && n % 6 < 3; return inp; } if (R.wait > 0.12 + late) inp[B.ask] = n % (skill > 0.7 ? 10 : 16) < 3; return inp; }
    if (this.phase === 'sleep' || this.phase === 'wake') return P.z > 13 ? run(v(0, 0, 12), false) : inp;
    const whole = (q: V3) => { const i = cellOf(q); return i >= 0 && !this.holes[i]; };
    /** Over whole planks only: the next step of the shortest way. */
    const go = (q: V3, sprint = true) => { const from = cellOf(P), to = cellOf(q); if (from < 0 || to < 0 || from === to) return run(q, sprint); const C = M.plank.cols, prev = new Map<number, number>([[to, -1]]), list = [to]; for (let k = 0; k < list.length && !prev.has(from); k++) { const c = list[k], x = c % C; for (const [dx, d] of [[-1, -1], [1, 1], [0, C], [0, -C]]) { const e = c + d; if (x + dx < 0 || x + dx >= C || e < 0 || e >= this.holes.length || prev.has(e) || this.holes[e] && e !== from) continue; prev.set(e, c); list.push(e); } } const next = prev.get(from); if (next === undefined || next < 0) return run(q, sprint); const w = cellAt(next), here = cellAt(from), side = Math.abs(w.x - here.x) > 1; return run(side ? v(w.x, 0, Math.abs(P.z - here.z) > 2 ? here.z : P.z) : v(Math.abs(P.x - w.x) > 1.6 ? w.x : P.x, 0, w.z), sprint); };
    const away = (from: V3, r: number) => { let b = v(0, 0, 8), s = -99; for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6, q = v(P.x + Math.cos(t) * r, 0, P.z + Math.sin(t) * r); if (Math.abs(q.x) > M.ship.w - 0.9 || Math.abs(q.z) > M.ship.l - 1 || !whole(q)) continue; const k = Math.min(10, hdist(q, from)) - Math.abs(q.z - 6) * 0.05; if (k > s) { s = k; b = q; } } return b; };
    if (this.phase === 'deck' || this.phase === 'rise') {
      if (!a) return this.phase === 'rise' && Math.abs(P.z) < 9 ? go(v(P.x, 0, 14)) : P.z > 18 || P.z < 4 ? go(v(0, 0, 11)) : inp;
      if (a.kind === 'sweep') { const d = this.off(P, a.u) * a.dir; if (a.t > K.sweep.tell && !a.stuck && P.x * a.dir > -0.6 && d < 0 && d > -3.4 + late * 5) inp.jump = n % 8 < 5; return inp; }
      if (a.kind === 'chop') { const S = K.chop, th = Math.atan2(a.at.x - PIVOT.x, a.at.z - PIVOT.z), d = this.off(P, th); if (!a.hit) { if (a.t < S.tell - 0.34 + late || Math.abs(d) > 2) return inp; run(v(P.x + (P.x > 0 ? -5 : 5), 0, P.z)); inp.dodge = a.t > S.tell - 0.2 + late * 0.3 && n % 4 < 2; return inp; } return a.t < S.tell + S.fall + S.lie - 0.3 && this.inWindow < K.window && this.cuts < K.open ? hitAt(v(PIVOT.x + Math.tan(th) * (P.z - PIVOT.z), 0, P.z), 1.7) : inp; }
      if (a.kind === 'fell') { const th = Math.atan2(a.at.x, a.at.z - M.mast.z), d = P.x * Math.cos(th) - (P.z - M.mast.z) * Math.sin(th); return a.t > late && Math.abs(d) < 3 ? run(v(P.x + (d > 0 ? (P.x > 4 ? -8 : 4) : P.x < -4 ? 8 : -4), 0, P.z)) : inp; }
      if (a.kind === 'grab') { if (!a.hit && a.t > K.grab.tell - 0.34 + late && hdist(P, a.at) < K.grab.r + 1) { run(away(a.at, 6)); inp.dodge = a.t > K.grab.tell - 0.12 + late * 0.3 && n % 4 < 2; } else if (a.hit && hdist(P, a.at) < 6) return hitAt(a.at, 2.6); return inp; }
      const g = this.pt * 0.9; return skill < 0.7 && this.pt % 3 < 0.8 ? inp : go(v(Math.cos(g) * 4.5, 0, 10 + Math.sin(g) * 7));
    }
    if (this.phase === 'hull') {
      if (!a) { const c = cellOf(P); return c >= 0 && !this.holes[c] && hdist(P, cellAt(c)) > 1.6 ? run(cellAt(c), false) : inp; }
      if (a.kind === 'heave') { inp.parry = a.t > K.heave.tell * 0.5 + late; return inp; } if (a.kind === 'swat') { const d = (P.z - a.u) * a.dir; inp.jump = a.t > K.swat.tell && d > 0 && d < 7.5 - late * 9 && n % 8 < 5; return inp; }
      const S = K.pike; if (!a.hit) { if (a.t > S.tell - 0.34 + late && hdist(P, a.at) < S.r + 1) { run(away(a.at, 5)); inp.dodge = a.t > S.tell - 0.14 + late * 0.3 && n % 4 < 2; } return inp; }
      if (this.cuts >= K.spent) { inp.interact = hdist(P, a.at) < 3.8 && n % 20 < 3; return hdist(P, a.at) > 3 ? Object.assign(go(a.at), { interact: inp.interact }) : inp; } return a.t < S.tell + S.fall + S.lie - 0.5 && this.inWindow < K.window ? (hdist(P, a.at) > 4 ? go(a.at) : hitAt(a.at, 2)) : hdist(P, a.at) < 4 && cellOf(P) === cellOf(a.at) ? run(away(a.at, 5)) : inp;
    }
    if (this.phase === 'halves') {
      const i = rungOf(P), on = h.player.state === 'ground', at = Math.max(0, on && i >= 0 ? i : this.best), to = RUNGS[Math.min(RUNGS.length - 1, at + 1)], q = RUNGS[at];
      if (on) { const edge = q.p.z - q.s * (M.rise.deep / 2 - 0.35), line = v(clamp(to.p.x, q.p.x - 1.6, q.p.x + 1.6), 0, q.p.z + q.s * 0.7); if (a && !a.hit && a.t > K.rung.tell - 0.5 && hdist(P, a.at) < 2.6 && this.lined !== at) { inp.dodge = a.t > K.rung.tell - 0.14 + late && n % 4 < 2; return inp; } if (this.lined !== at) { if (Math.hypot(P.x - line.x, P.z - line.z) > 0.5) return run(line, false); this.lined = at; this.linedAt = n; } if (n - this.linedAt < late * 60) return inp; run(to.p); inp.jump = (P.z - edge) * q.s < 0.5; if (Math.hypot(P.x - line.x, P.z - line.z) > 3.4) this.lined = -1; return inp; }
      this.lined = -1; run(to.p); const d = hdist(P, to.p); if (d < 1) { inp.mx *= 0.2; inp.mz *= 0.2; inp.sprint = false; } inp.jump = Math.abs(P.z) < M.rise.gap && (h.player.vel.y > 0 || h.player.air.leap && h.player.vel.y < -0.6 - late * 5 && n % 4 < 2); return inp;
    }
    if (this.phase === 'keel') {
      const D = K.keel, c = v(0, 0, clamp(P.z, -5, 5)); if (!a) return hdist(P, c) > 0.8 ? run(c, false) : inp; if (a.kind === 'rock') { inp.parry = a.t > D.rock - 0.3 + late * 0.6; return inp; } if (a.kind === 'rake') { const d = (P.z - a.u) * a.dir; inp.jump = a.t > D.rake && d > 0 && d < 5.5 - late * 6 && n % 8 < 5; return inp; }
      if (a.stuck) return this.inWindow >= D.window ? inp : hitAt(v(a.at.x, 0, a.at.z), 1.9); const tell = a.dir < 0 ? D.quick : D.tell; if (hdist(P, a.at) < D.r + 0.8 && a.t > tell - (skill > 0.7 ? 0.08 : 0.16) + late * 0.45) { if (skill > 0.7) inp.parry = true; else { run(v(0, 0, P.z > 0 ? P.z - 6 : P.z + 6)); inp.dodge = n % 4 < 2; } } return inp;
    }
    return inp;
  }
  private lined = -1; private linedAt = 0;
  override hash() { const F = this.frame; return [this.pt, this.phase.length, F.base.y, F.L.p.x, F.R.p.y, this.cuts, this.wounds, this.best, this.list, this.flood, this.ride?.step ?? -1, this.tip.p.x]; }
}
