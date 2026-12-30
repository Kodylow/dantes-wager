import type { Input, Solid, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { angDiff, clamp, DT, hdist, lerp, v, yawOf } from '../math.ts';
import { Being } from './base.ts';
import type { Carry, Host, NimrodSpec } from './types.ts';
import { lens } from './nimrod/lens.ts';
import { box, CHEEK, elbowOf, FLAGS, HANDS, HANG, KEPT, N, PUNCHES, RAFT, RAMP, rampAt, raftAt, shoulderOf, side, STRIDE, SWING, TOPPLE, toppled, wristOf, type Frame, type Hand, type Limb, type RideId, type Shaft, type Shaken, type Wound, WOUNDS } from './nimrod/plan.ts';

/** Seconds, metres and wounds. */
export const K = {
  rise: 6.5,
  slam: { aim: 1.15, fall: 0.2, stuck: 2.8, up: 0.7, r: 4.7, dmg: 38 },
  sweep: { set: 1.15, go: 1.25, back: 0.7, high: 2.4, dmg: 22 },
  gale: { /** How far round Dante his labourers are thrown by it. */ sweeps: 11, breathe: 1.3, blow: 2.7, push: 10, chip: 5, brace: 0.3 },
  grab: { open: 0.9, seek: 1.5, r: 2.7, speed: 9, hold: 3.2, tugs: 5, dmg: 36 },
  /** Blows it takes to open an arm: a light one counts 1, a heavy one 2. */
  open: 8, /** The most that one opening gives before he tears the hand away. */ window: 5, lull: 0.55, linger: 4.5,
  /** The stump turned on him: kiln fire in a stream that swings after Dante. */
  spout: { aim: 1.1, pour: 2.6, turn: 0.62, half: 0.13, dps: 34 },
  cast: { wind: 1, air: 2.5, r: 3, dmg: 28, tall: 9, /** Seconds it holds a man who stands on it. */ bears: 2.2 }, bait: 4.2, pinned: 9,
  fall: { from: 2.5, rate: 2.5, rush: 8, /** While his fist props the wall. */ propped: 0.75 }, fist: { cuts: 6, reach: 4.6 }, punch: { see: 7, tell: 0.95, out: 0.5, reach: 1.7, dmg: 28 },
  horn: { /** How far he hauls himself up to meet Dante on the crown. */ heave: 18, /** And how far he leans over to him. */ lean: 9.5, breathe: 1.4, blow: 2.2, rest: 3.4, chip: 34, /** Rounds after which the crown itself goes. */ rounds: 6, slap: 1.25, r: 3.9, dmg: 30 },
  /** "Never was an earthquake of such might ... as Ephialtes suddenly shook himself" (31.106-108): `first` seconds into a phase, then `every` so many. His chains are heard at once, the first stone lands at `warn`, the others `gap` apart. */
  shake: { first: 15, every: 24, warn: 2.6, gap: 0.3, stones: 4, r: 2.7, dmg: 20, still: 1.1, over: 3.4 },
  /** How long he is given to answer in a ride, and what a slip costs. */
  answer: 1.9, slip: 14, /** The farthest a ride may carry him in one tick: 36 m a second. */ leash: 0.6, /** In the burst: when Dante is struck off him. */ gone: 0.36, /** Seconds in which the tower stands up. */ raise: 4.6, /** His other hand comes for Dante while he works. */ swat: { t: 1.05, dmg: 18 },
} as const;
export type Phase = 'sleep' | 'rise' | 'hunt' | 'heaven' | 'babel' | 'horn' | 'won';
export type ActKind = 'slam' | 'sweep' | 'gale' | 'grab' | 'cast' | 'spout' | 'punch';
/** The blow he is dealing. `at` is where it is meant to land, in his frame. */
export interface Act { kind: ActKind; hand: Hand; t: number; at: V3; from: V3; hit: boolean; mark: 'stuck' | 'pinned' | 'held' | 'wall' | null; tugs: number; /** Blows still to come before this hand stays down, or passes of the arm. */ more: number; /** Which way this pass of the arm goes: 1 inwards from his own side, -1 back. */ dir?: number }
interface Beat { dur: number; /** Presses it takes. */ n?: number; /** His other hand comes first: dodge it. */ swat?: true; /** The button that carries it. */ ask?: 'attack' | 'interact' | 'jump'; cue: string; wound?: Wound; hint?: string }
const TURN = Math.PI * 2;
/** What Dante does while he is on the body, step by step. A step that asks waits for the button, then runs. */
export const RIDES: Record<RideId, Beat[]> = {
  flay: [{ dur: 0.8, cue: 'mount' }, { dur: 0.6, ask: 'attack', cue: 'stab', wound: 'wristL', hint: '{attack} Drive it in' }, { dur: 1.2, ask: 'attack', n: 3, cue: 'tear', wound: 'foreL1', hint: '{attack} {attack} {attack} Tear' }, { dur: 1.3, ask: 'attack', n: 4, swat: true, cue: 'tear', wound: 'foreL2', hint: '{attack} {attack} {attack} Tear it off him' }, { dur: 1.1, cue: 'leave' }],
  // From the shoulder he is thrown, and what he comes down on is already rising.
  pierce: [{ dur: 1, cue: 'mount' }, { dur: 0.6, ask: 'jump', cue: 'through', hint: '{jump} Through his hand' }, { dur: 1.4, cue: 'run' }, { dur: 0.7, ask: 'attack', cue: 'stab', wound: 'shoulderL', hint: '{attack} Into the shoulder' }, { dur: 0.8, cue: 'roar' }, { dur: 1.35, cue: 'fling' }, { dur: 0.75, cue: 'lift' }],
  /* His death is one movement of some seventeen seconds, in three rides that hand on to each other. The tower breaks and goes over with Dante on it; he rides it down and springs from it to the breast; */
  pendent: [{ dur: 1, cue: 'break' }, { dur: 1.5, cue: 'slide' }, { dur: 1.2, ask: 'jump', cue: 'leap', hint: '{jump} Off it, to the belt on his breast' }],
  /* cuts the belt from the horn; */
  strap: [{ dur: 0.5, cue: 'mount' }, { dur: 0.5, ask: 'attack', n: 2, cue: 'cut', wound: 'breast', hint: '{attack} Cut the belt' }, { dur: 0.5, ask: 'attack', n: 2, swat: true, cue: 'cut', hint: '{attack} Again' }, { dur: 0.7, ask: 'attack', cue: 'part', wound: 'throat', hint: '{attack} Through' }],
  /* and with its ring in his fist swings under the beard and shuts his mouth with it, on his own horn. */
  ruin: [{ dur: 1.6, cue: 'swing' }, { dur: 0.9, ask: 'interact', n: 4, cue: 'turn', wound: 'jaw', hint: '{interact} Haul it shut, again and again' }, { dur: 1, cue: 'breath' }, { dur: 1.6, cue: 'burst' }, { dur: 2.3, cue: 'fall' }, { dur: 1.5, cue: 'rest' }],
};
const mixV = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)), smooth = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const limb = (h: Hand): Limb => ({ p: v(side(h) * 13, 4, 11), yaw: 0, pitch: 0, roll: 0, curl: 0.35 });
const REST: Record<Hand, V3> = { L: v(15, 3.6, 12.5), R: v(-15, 3.6, 12.5) };
/** How far the skin stands above the line of the bone, by how far up the arm: 0 at the wrist, 1 the elbow, 2 the shoulder. Measured on the sculpture. */
const SKIN: [number, number][] = [[0, 1.76], [0.1, 1.84], [0.3, 2.02], [0.55, 2.2], [1, 2.72], [1.6, 2.82], [1.85, 3.8], [2, 4.4]];
const skin = (k: number) => { let i = 1; while (i < SKIN.length - 1 && SKIN[i][0] < k) i++; const [a, b] = [SKIN[i - 1], SKIN[i]]; return lerp(a[1], b[1], clamp((k - a[0]) / (b[0] - a[0]), 0, 1)); };
/** Punches that stay in the wall and bar the way, and stones at which his people come down the ramp. */
export const WALLS = [30, 60, 85], PEOPLE = [3, 18, 36, 48, 65];
/** The order of his blows while both arms are whole, and after one is lost. A figure: how many more follow at once. */
export const HUNT = { first: ['slam', 'sweep', 'grab', 'slam1', 'gale', 'slam', 'sweep', 'slam1'], second: ['sweep1', 'gale', 'slam2', 'slam1', 'sweep1', 'grab', 'slam2', 'slam'] };
/** Where along the ramp somebody stands, in stones, or -1. */
export function stepOf(p: V3, from = -99): number { let best = -1, d = 6; for (const s of RAMP) { if (s.i < from) continue; const q = Math.hypot(p.x - s.p.x, p.z - s.p.z) + Math.abs(p.y - s.p.y) * 0.6; if (q < d) { d = q; best = s.i; } } return best; }

/** "This one is Nimrod, by whose evil thought / One language in the world is not still used" (31.77-78). Hunter, archer against heaven, builder; undone by his own breath. */
export class Nimrod extends Being<NimrodSpec> {
  phase: Phase = 'sleep'; /** Seconds in the phase. */ pt = 0;
  frame: Frame = { chest: { x: 0, y: -38, z: -4, yaw: 0 }, gaze: v(0, 8, 40), jaw: 0, L: limb('L'), R: limb('R'), horn: 0 };
  act: Act | null = null; ride: { id: RideId; hand: Hand; step: number; t: number; /** The button has been pressed. */ go: boolean; wait: number; from: V3; /** Seconds since it began. */ age: number; /** Presses given in this step. */ n: number; /** How far they have drawn, eased: 0 to 1. */ pull: number; /** Seconds until his other hand arrives, or null. */ swat: number | null } | null = null;
  wounds: Record<Wound, number> = Object.fromEntries(WOUNDS.map(w => [w, 0])) as Record<Wound, number>;
  cuts: Record<Hand, number> = { L: 0, R: 0 }; /** The right hand is off at the wrist; later brick and fire stand in for it. */ severed = false;
  /** Each flag: 0 whole, 1 cracked, 2 going, 3 gone. */ flags = new Map<string, { k: 0 | 1 | 2 | 3; t: number }>(FLAGS.map(f => [f.id, { k: 0, t: 0 }]));
  shafts: Shaft[] = []; /** How far the tower has risen, 0 to 1; stones of the ramp that have gone, counted from the foot. */ tower = 0; fallen = -8; /** Stones knocked out by his fist. */ holes = new Set<number>(); /** How far the ruin has gone, 0 to 1. */ ruin = 0; /** Seconds since the tower broke, or -1. */ topple = -1; /** The ring of his belt is in Dante's hand. */ trophy = false;
  /** Thrown or let fall: from, to, how high between, and what it costs him to land. */ tumble: { from: V3; to: V3; t: number; dur: number; up: number; dmg: number } | null = null; private aside: V3 | null = null; /** The hand that lies there is solid. */ private shut = false;
  /** Pins so far: from the first he tears himself loose. */ baits = 0; /** Cuts in the fist that blocks the ramp, 0 to 1. */ fist = 0; /** The two stones of the crown that shelter: near, far. */ merlons = [true, true];
  /** Ephialtes shaking himself: seconds, and the stones of the rim it brings down on the court. */ shake: { t: number; stones: Shaken[] } | null = null; private calm: number = K.shake.first; private perch = 0; private shot = 0;
  private inWindow = 0; private stage = 0; /** Not yet cut, when he last chose a blow. */ private hale = true; /** Volleys he owes, one upon the other. */ private rage = 0; private rounds = 0; private shakes = 0; private ducked = -9; private lull = 1.5; private n = 0; private volley = 0; private best = 0; private lost = 0; private gone = 0; private told = new Set<string>(); private cycle = 0; private sayRide = -1;
  constructor(s: NimrodSpec) { super(s); this.solids = this.build(); }

  /** `flay-tear`, `strap-cut` and so on (see RIDES); `held` while his fist is shut on Dante. */
  get carry(): Carry | null { const R = this.ride; if (R) { const B = RIDES[R.id][R.step] ?? RIDES[R.id].at(-1)!; return R.swat !== null ? { id: `${R.id}-duck`, t: K.swat.t - R.swat, dur: K.swat.t, waits: false } : { id: `${R.id}-${B.cue}`, t: R.t, dur: B.dur, waits: !R.go }; } const f = this.tumble; if (f) return { id: 'tumbled', t: f.t, dur: f.dur, waits: false }; return this.act?.mark === 'held' ? { id: 'held', t: this.act.t, dur: K.grab.hold, waits: true } : null; }

  // --- frames ----
  world(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw); return v(p.x + q.x * c + q.z * s, p.y + q.y, p.z - q.x * s + q.z * c); }
  mine(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw), x = q.x - p.x, z = q.z - p.z; return v(x * c - z * s, q.y - p.y, x * s + z * c); }
  private dir(x: number, y: number, z: number): V3 { const o = this.world(v()), q = this.world(v(x, y, z)); return v(q.x - o.x, q.y - o.y, q.z - o.z); }
  private solid(id: string, c: V3, hx: number, hy: number, hz: number, yaw = 0, climb = false): Solid { return box(`${this.spec.id}.${id}`, this.world(c), hx, hy, hz, yaw + this.spec.yaw, climb); }
  /** Everything that can be stood on now. */
  private build(): Solid[] {
    const C = N.court, T = N.tower, out: Solid[] = [];
    for (const f of FLAGS) if (this.flags.get(f.id)!.k < 3) out.push(this.solid(f.id, v(f.p.x, -C.thick / 2, f.p.z), C.w / 2, C.thick / 2, C.d / 2));
    /* While he is being borne out of the way of a thing it does not yet shut him in. */ this.shafts.forEach(s => { if (s.down && !(this.aside && hdist(s.p, this.aside) < 2.2)) out.push(this.solid(`shaft${s.n}`, v(s.p.x, K.cast.tall / 2, s.p.z), 1, K.cast.tall / 2, 1, s.yaw, true)); });
    if (this.phase === 'babel' || this.phase === 'horn') {
      for (const s of RAMP) { if (s.gap || s.i < this.fallen || this.holes.has(s.i)) continue; out.push(this.solid(`step${s.i}`, v(s.p.x, s.p.y - 1.5, s.p.z), STRIDE / 2 + 0.25, 1.5, T.wide / 2, s.a)); if (s.bar) out.push(this.solid(`bar${s.i}`, v(s.p.x, s.p.y + 0.5, s.p.z), 0.45, 0.5, T.wide / 2, s.a)); }
      for (let i = 0; i < RAMP.length; i += 3) { const s = RAMP[i]; out.push(this.solid(`wall${i}`, v(Math.sin(s.a) * (T.inner - 0.4), s.p.y + 3, Math.cos(s.a) * (T.inner - 0.4)), STRIDE * 1.5, 6, 0.6, s.a)); }
      const c = this.crown(), turned = Math.atan2(c.x, c.z); out.push(this.solid('crown', c, 6.5, 1.5, 6.5, turned)); for (const k of [-1, 1]) if (this.merlons[k < 0 ? 0 : 1]) out.push(this.solid(`merlon${k}`, this.onCrown(k * 3.4, 2.4, 0.4), 1.3, 2, 0.6, turned));
    }
    if (this.act?.mark === 'wall') { const s = RAMP[this.act.tugs]; out.push(this.solid('fist', v(s.p.x, s.p.y + 1.8, s.p.z), 1.9, 1.9, N.tower.wide / 2 + 0.3, s.a)); }
    if (this.shut) for (const q of this.lain()) out.push(this.solid(q.id, q.c, q.x, q.y, q.z, q.yaw));
    return out;
  }
  /** The unfinished top of the tower, and a point on it: `o` metres along the way he came, `y` above it, `d` out from the middle. */
  crown(): V3 { const e = RAMP[RAMP.length - 1], a = e.a + 7.6 / N.tower.r; return v(Math.sin(a) * N.tower.r, e.p.y - 1.5, Math.cos(a) * N.tower.r); }
  onCrown(o: number, y: number, d: number): V3 { const c = this.crown(), a = Math.atan2(c.x, c.z); return v(c.x + Math.cos(a) * o - Math.sin(a) * d, c.y + 1.5 + y, c.z - Math.sin(a) * o - Math.cos(a) * d); }
  private renew(h: Host) {
    this.solids = this.build(); h.rebuild();
    // Whoever hangs on an arrow hangs on the one that stands now, and falls with one that has gone.
    const P = h.player, c = P.climb; if (!c?.s.id.startsWith(`${this.spec.id}.shaft`)) return; const s = this.solids.find(s => s.id === c.s.id); if (s) c.s = s; else h.fling(c.nx * 2, 1, c.nz * 2);
  }
  /** The hand that lies on the court, and as much of the arm behind it as he could walk into. */
  lain(): { id: string; c: V3; x: number; y: number; z: number; yaw: number }[] {
    const a = this.act; if (!a || a.mark !== 'stuck' && a.mark !== 'pinned') return []; const l = this.frame[a.hand], w = wristOf(l), e = elbowOf(this.frame, a.hand), high = a.mark === 'pinned' ? 3 : 1.5, /* On the shaft it stands half clenched, twice a man's height: he fights beside it, for on it he would be in it. */ out = [{ id: 'hand', c: v(l.p.x, high - 0.4, l.p.z), x: 3.8, y: high, z: 3.8, yaw: l.yaw }, { id: 'wrist', c: v(w.x, 1.4, w.z), x: 2, y: 1.9, z: 2.4, yaw: l.yaw }];
    for (const k of [0.22, 0.42]) { const q = mixV(w, e, k), top = q.y + skin(k); if (top < 7.5) out.push({ id: `fore${k * 100}`, c: v(q.x, top / 2, q.z), x: 1.9, y: top / 2, z: 1.9, yaw: l.yaw }); } return out;
  }
  /** Whether a man who stands there would be in it. */
  private inside(P: V3, by: number) { return this.lain().some(q => { const c = Math.cos(q.yaw), s = Math.sin(q.yaw), x = P.x - q.c.x, z = P.z - q.c.z; return P.y < q.c.y + q.y && P.y + 1.7 > q.c.y - q.y && Math.abs(x * c - z * s) < q.x + by && Math.abs(x * s + z * c) < q.z + by; }); }
  /** The hand has come down where Dante's dodge left him: it is nothing solid until he is beside it and not in it. */
  private clear(h: Host) {
    const a = this.act; if (!a || a.mark !== 'stuck' && a.mark !== 'pinned') { this.shut = false; return; } if (this.aside) return; const P = this.mine(h.player.p); /* Nobody fights from the back of it while it is pinned: it heaves under him and he is down beside it. */ if (a.mark === 'pinned' && !this.ride && h.player.state !== 'dead' && (h.player.state !== 'air' || a.t < DT * 2) && P.y > 4.4 && this.inside({ ...P, y: 3 }, 0.2)) { this.beside(P); const q = this.aside as V3 | null; this.aside = null; if (q) { const l = hdist(q, P) || 1, d = this.dir((q.x - P.x) / l, 0, (q.z - P.z) / l); h.fling(d.x * 8, 1.5, d.z * 8); } return; } if (this.shut) return; if (!this.inside(P, 0.45)) { this.shut = true; this.renew(h); return; } if (h.player.state === 'dead' || h.player.state === 'move') return;
    this.beside(P);
  }
  /** Sends him to the nearest free place on the floor. */
  private beside(P: V3) {
    for (let r = 0.4; r < 11; r += 0.4) for (let i = 0; i < 24; i++) { const q = v(P.x + Math.cos(i * Math.PI / 12) * r, P.y, P.z + Math.sin(i * Math.PI / 12) * r), f = FLAGS.find(f => Math.abs(f.p.x - q.x) <= 5 && Math.abs(f.p.z - q.z) <= 4.5); if (f && this.flags.get(f.id)!.k < 3 && !this.inside({ ...q, y: 0 }, 0.6) && !this.shafts.some(s => s.down && hdist(s.p, q) < 1.9)) { this.aside = q; return; } }
  }
  /** The wind of it, which takes him there in a few ticks and not in one. */
  private swept(h: Host) { const q = this.aside, P = h.player; if (!q) return; if (P.state === 'dead' || P.state === 'move' || this.ride) { this.aside = null; this.renew(h); return; } const p = this.mine(P.p), d = hdist(p, q), k = Math.min(1, 0.3 / (d || 1)); P.p = this.world(v(lerp(p.x, q.x, k), p.y, lerp(p.z, q.z, k))); if (k >= 1) { this.aside = null; this.renew(h); } }
  private once(h: Host, key: string, text: string) { if (!this.told.has(key)) { this.told.add(key); h.say('hint', text); } }

  // --- the body follows its orders ----
  private ease(to: V3, l: V3, rate: number) { const k = 1 - Math.exp(-DT * rate); l.x += (to.x - l.x) * k; l.y += (to.y - l.y) * k; l.z += (to.z - l.z) * k; }
  private limbTo(h: Hand, p: V3, rate: number, o: Partial<Omit<Limb, 'p'>> = {}) {
    const l = this.frame[h], k = 1 - Math.exp(-DT * rate); this.ease(p, l.p, rate); l.pitch += ((o.pitch ?? 0) - l.pitch) * k; l.roll += ((o.roll ?? 0) - l.roll) * k; l.curl += ((o.curl ?? 0.35) - l.curl) * k;
    const s = shoulderOf(this.frame, h), y = o.yaw ?? clamp(Math.atan2(l.p.x - s.x, Math.max(4, l.p.z - s.z)), -1.3, 1.3); l.yaw += (y - l.yaw) * k;
  }
  private body(h: Host) {
    const F = this.frame, P = this.mine(h.player.p), a = this.act, breath = Math.sin(this.pt * 0.9) * 0.3; let lean = 0, x = 0, y = breath, yaw = 0, jaw = 0.1 + 0.1 * Math.sin(this.pt * 2.3), horn = 0, look = v(P.x, P.y + 2, Math.max(P.z, 12));
    if (a && a.kind !== 'gale') { const l = F[a.hand].p; lean = clamp((l.z - 14) * 0.42, 0, 11); x = clamp(l.x * 0.16, -4, 4); yaw = clamp(l.x * 0.012, -0.35, 0.35) * (a.hand === 'L' ? 1 : 1); y = -lean * 0.28; }
    if (a?.kind === 'gale') { const u = a.t < K.gale.breathe ? a.t / K.gale.breathe : 1; horn = 1; lean = -4 * smooth(u) + (a.t > K.gale.breathe ? 8 : 0); jaw = 0.3; }
    if (this.phase === 'horn') { const c = this.crown(); const l = Math.hypot(c.x, c.z), near = K.horn.lean * (this.hornState === 'breathe' ? 0.72 : 1); yaw = Math.atan2(c.x, c.z) * 0.92; look = this.mine(h.player.p); x = c.x / l * near; if (this.hornState === 'breathe' || this.hornState === 'blow') { horn = 1; } lean = c.z / l * near; y += K.horn.heave; /* he hauls himself up out of the well to have him, eye to eye */ if (this.topple >= 0) { /* What he stood on goes from under him, and he with it, turning to the court. */ yaw *= 1 - 0.9 * smooth((this.topple - 1.6) / 6); y = breath + lerp(K.horn.heave, 2.4, smooth((this.topple - 2.4) / 7.5)); const u = 1 - smooth((this.topple - 0.4) / 3); x *= u; lean = lerp(-2, lean, u); } }
    if (this.phase === 'babel') { const q = P; yaw = clamp(Math.atan2(q.x, q.z), -1, 1) * 0.6; look = q; lean = -3; }
    if (this.phase === 'rise') { const u = smooth(this.pt / 4.2); y = lerp(-38, 0, u); lean = lerp(-4, 5 * Math.sin(u * Math.PI), u); jaw = this.pt > 4 ? 1 : 0.1; }
    if (this.ride) { jaw = this.ride.id === 'flay' || this.ride.id === 'pierce' ? 0.9 : 0.6; if (this.ride.id === 'ruin') { const s = this.ride.step; horn = s ? 1 : smooth(this.ride.t - 0.4); lean = s === 2 ? -5 * smooth(this.ride.t) : s >= 3 ? 4 * Math.sin(this.pt * 31) * (1 - this.ruin) - 8 * this.ruin : 0; if (s >= 3) y = lerp(y, -9, smooth(this.ruin * 1.6)); /* Open round the horn, until Dante hangs on it with all his weight. */ jaw = s === 1 ? 1 - 0.35 * this.ride.pull : s === 2 ? lerp(0.65, 0.12, smooth(this.ride.t / 0.6)) : s === 3 ? this.ride.t < 0.36 ? 0.12 : 1 : 1; } }
    if (this.won) { y = -9; lean = -8; jaw = 0.5 + 0.4 * Math.sin(this.pt * 3.1); horn = 1; look = v(P.x, 4, 30); }
    const k = 1 - Math.exp(-DT * (this.ride?.id === 'ruin' && this.ride.step > 2 ? 9 : 3.2)), c = F.chest; c.x += (x - c.x) * k; c.y += (y - c.y) * k; c.z += (lean - c.z) * k; c.yaw += (yaw - c.yaw) * k; this.ease(look, F.gaze, 5); F.jaw += (jaw - F.jaw) * (1 - Math.exp(-DT * 9)); F.horn += (horn - F.horn) * (1 - Math.exp(-DT * 4.5));
    for (const g of HANDS) if (!(a && (a.hand === g || a.kind === 'cast' && g === 'L')) && !(this.ride && (this.ride.hand === g || this.ride.id === 'ruin' || this.ride.swat !== null))) {
      const s = side(g), r = REST[g];
      if (this.phase === 'rise') { const at = g === 'L' ? 0.6 : 1.6, u = (this.pt - at) / 0.8; this.limbTo(g, u < 0 ? v(s * 17, -14, 9) : u < 1 ? v(s * 16, 9 * Math.sin(u * 3.1) + 1, 13) : v(s * 15, 1.1, 14), 9, { curl: u < 1 ? 0.1 : 0.75 }); continue; }
      if (F.horn > 0.2 && g === 'R') { const m = N.mouth; this.limbTo('R', v(m.x - 3 + F.chest.x, m.y - 3.4 + F.chest.y, m.z + 5 + F.chest.z), 6, { pitch: 1.2, curl: 0.8, yaw: 0.6 }); continue; }
      if (this.phase === 'horn' && g === 'L' && (this.hornState === 'slap' || this.hornState === 'rest' && this.hornT < 1.4)) { const q = this.slapAt, up = this.hornState === 'slap' && this.hornT < K.horn.slap - 0.16; this.limbTo('L', v(q.x, q.y + (up ? 11 : 1.1), q.z), up ? 7 : 34, { curl: 1 }); continue; }
      if (this.phase === 'babel' || this.phase === 'horn') { this.limbTo(g, v(s * 14, 13 + Math.max(0, F.chest.y), 13), 4, { pitch: 1, curl: 0.9 }); continue; }
      this.limbTo(g, v(r.x + Math.sin(this.pt * 0.7 + s) * 1.2, r.y + 2 + Math.sin(this.pt * 0.9 + s) * 0.8, r.z), 3.2, { curl: 0.45 });
    }
  }

  // --- a tick ----
  tick(h: Host, inp: Input) {
    this.pt += DT; h.rouse(); this.lands(h); this.flagsFall(h); if (this.topple >= 0) this.topple += DT; this.swept(h); this.clear(h);
    if (this.phase === 'sleep') { this.go(h, 'rise'); h.cue('rise', this.world(v(0, 0, 12))); h.say('objective', 'These are not towers, but giants'); }
    this.quake(h);
    if (this.tumble) this.tumbling(h); else if (this.ride) this.riding(h);
    else switch (this.phase) {
      case 'rise': if (this.pt > 4.1 && this.pt - DT <= 4.1) h.cue('roar', this.world(N.mouth)); if (this.pt >= K.rise) { this.go(h, 'hunt'); h.say('objective', 'Cut off his hands'); } break;
      case 'hunt': this.hunt(h, inp); break;
      case 'heaven': this.heaven(h, inp); break;
      case 'babel': this.babel(h); break;
      case 'horn': this.crownFight(h, inp); break;
    }
    this.body(h);
    this.camera = lens(this, h.player.p);
  }
  private go(h: Host, p: Phase) { this.phase = p; this.to(p); this.pt = 0; this.act = null; this.lull = 1.2; h.flag(`${this.spec.id}.${p}`); h.cue(`phase-${p}`, this.world(N.mouth)); this.renew(h); }
  private begin(kind: ActKind, hand: Hand, at: V3): Act { this.n++; return this.act = { kind, hand, t: 0, at: { ...at }, from: { ...this.frame[hand].p }, hit: false, mark: null, tugs: 0, more: 0 }; }
  private reachable(p: V3): V3 { return v(clamp(p.x, -27, 27), 0, clamp(p.z, 13, 45)); }
  /** A great thing has come down: it hurts him, crushes his own, and breaks the floor. */
  private smash(h: Host, at: V3, r: number, dmg: number) {
    const w = this.world(at), P = h.player; h.cue('slam', w, r); h.crush(w, r + 0.8);
    const d = hdist(w, P.p); if (d < r && Math.abs(P.p.y - w.y) < 3) { const hp = P.hp; h.hurt(dmg, w); if (P.hp < hp && P.hp > 0) h.fling((P.p.x - w.x) / (d || 1) * 9, 6, (P.p.z - w.z) / (d || 1) * 9); }
    const f = FLAGS.find(f => Math.abs(f.p.x - at.x) <= N.court.w / 2 && Math.abs(f.p.z - at.z) <= N.court.d / 2); if (f) this.crack(h, f.id);
    // The break runs on: the nearest whole stone cracks, and a cracked one at the edge of the blow gives way.
    const near = FLAGS.filter(q => q !== f && hdist(q.p, at) < 13).sort((a, b) => hdist(a.p, at) - hdist(b.p, at)), whole = near.find(q => this.flags.get(q.id)!.k === 0), weak = near.find(q => this.flags.get(q.id)!.k === 1 && !KEPT.has(q.id)); if (whole) this.crack(h, whole.id); if (weak) this.crack(h, weak.id);
  }
  private crack(h: Host, id: string) { const s = this.flags.get(id)!, f = FLAGS.find(q => q.id === id)!; if (s.k === 0) { s.k = 1; h.cue('crack', this.world(f.p)); } else if (s.k === 1 && !KEPT.has(id)) { s.k = 2; s.t = 0.9; h.cue('give', this.world(f.p)); } }
  private flagsFall(h: Host) { for (const [id, s] of this.flags) if (s.k === 2 && (s.t -= DT) <= 0) { s.k = 3; h.cue('flag-falls', this.world(FLAGS.find(f => f.id === id)!.p)); this.renew(h); } }

  /** The other giant of the well. He never gets an arm free; but the whole court feels him try. It begins between two blows of Nimrod's and never while Dante is on the arm. */
  private quake(h: Host) {
    const S = K.shake, q = this.shake, on = this.phase === 'hunt' || this.phase === 'heaven'; if (!on || this.ride) { if (q && (!on || q.t < S.warn)) this.shake = null; if (!on) return; }
    if (!this.shake) {
      if (this.ride || (this.calm -= DT) > 0 || this.act || this.tumble || h.player.state === 'dead') return; const P = this.reachable(this.mine(h.player.p)); this.calm = S.every; this.lull = Math.max(this.lull, S.still); this.shakes++;
      // The first where he stands; the rest round him, so that the way out of one is not into the next.
      const a0 = this.shakes * 2.4, stones: Shaken[] = [{ p: P, land: S.warn, down: false }]; for (let i = 1; i < S.stones; i++) { const a = a0 + i * TURN / (S.stones - 1); stones.push({ p: this.reachable(v(P.x + Math.sin(a) * 7.5, 0, P.z + Math.cos(a) * 7.5)), land: S.warn + i * S.gap, down: false }); }
      this.shake = { t: 0, stones: stones.filter(s => { const f = FLAGS.find(f => Math.abs(f.p.x - s.p.x) <= 5 && Math.abs(f.p.z - s.p.z) <= 4.5); return !!f && this.flags.get(f.id)!.k < 3; }) }; h.cue('shake', this.world(N.brother.p)); this.once(h, 'shake', 'Ephialtes shakes his chains. Move'); return;
    }
    const k = this.shake; k.t += DT;
    for (const s of k.stones) if (!s.down && k.t >= s.land) {
      s.down = true; const w = this.world(s.p), P = h.player, d = hdist(w, P.p); h.cue('rubble', w, S.r); h.crush(w, S.r + 1.5); if (this.ride || this.tumble || d >= S.r || P.p.y - w.y > 3) continue;
      const hp = P.hp; h.hurt(S.dmg, w); if (P.hp < hp && P.hp > 0) h.fling((P.p.x - w.x) / (d || 1) * 6, 4, (P.p.z - w.z) / (d || 1) * 6);
    }
    if (k.t > S.over) this.shake = null;
  }

  // --- I. "He was a mighty hunter" (Genesis 10:9) ----
  private hunt(h: Host, inp: Input) {
    const a = this.act; if (a) { this.deal(h, inp, a); return; } if ((this.lull -= DT) > 0) return;
    const P = this.mine(h.player.p), left = this.wounds.foreL2 < 1, whole = left && !this.severed, hands: Hand[] = whole ? ['L', 'R'] : left ? ['L'] : ['R'], hand = hands.length > 1 ? (P.x > 2 ? 'L' : P.x < -2 ? 'R' : hands[this.n % 2]) : hands[0];
    // Every blow he has is seen, however short the fight: once hurt he begins his second order from its beginning.
    if (!whole && this.hale) this.stage = 0; this.hale = whole; const list = whole ? HUNT.first : HUNT.second, what = P.z > 48.5 ? 'cast' : list[this.stage++ % list.length], kind = what.replace(/\d/, '') as ActKind, b = this.begin(kind, kind === 'cast' ? 'L' : hand, this.reachable(P)); b.more = +(/\d/.exec(what)?.[0] ?? 0); this.inWindow = 0;
    h.cue(`${kind}-tell`, this.world(this.frame[hand].p));
  }
  private deal(h: Host, inp: Input, a: Act) {
    if (a.kind === 'cast') { this.cast(h, a); return; }
    a.t += DT; const P = this.mine(h.player.p), l = this.frame[a.hand];
    if (a.kind === 'slam') {
      const S = K.slam, down = S.aim + S.fall;
      if (a.mark === 'stuck') { this.openArm(h, a); return; }
      if (a.mark === 'pinned') { this.pinned(h, a); return; }
      if (a.t < S.aim) { if (a.t < S.aim - 0.3) { const q = this.reachable(v(P.x, 0, P.z)); a.at = mixV(a.at, q, 1 - Math.exp(-DT * 7)); } this.limbTo(a.hand, v(a.at.x * 0.9, 17 + 2 * Math.sin(a.t * 3), a.at.z - 3), 7, { pitch: 0.5, curl: 1 }); if (a.t < S.aim - 0.3 && Math.floor(a.t * 60) % 6 === 0) h.cue('shade', this.world(a.at), a.t / S.aim); }
      else if (a.t < down) { const u = (a.t - S.aim) / S.fall; this.limbTo(a.hand, v(a.at.x, lerp(17, 1.1, u * u), a.at.z), 40, { curl: this.phase === 'heaven' ? 0 : 1 }); }
      else if (!a.hit) {
        a.hit = true; l.p = v(a.at.x, 1.1, a.at.z); this.smash(h, a.at, S.r, S.dmg); if (a.more > 0) { a.more--; a.hit = false; a.t = S.aim - 0.72; h.cue('slam-tell', this.world(l.p)); return; } const i = this.phase === 'heaven' ? this.shafts.findIndex(s => s.down && hdist(s.p, a.at) < K.bait) : -1;
        if (i >= 0 && P.y > 4 && hdist(P, this.shafts[i].p) < 2.4) { const s = this.shafts.splice(i, 1)[0], w = this.world(s.p); h.cue('shaft-breaks', w); const hp = h.player.hp; h.hurt(26, w); if (h.player.hp > 0 && h.player.hp < hp) { const d = this.dir(-Math.sign(s.p.x || 1), 0, 0.6); h.fling(d.x * 7, 5, d.z * 7); } a.mark = 'stuck'; a.t = 0; }
        else if (i >= 0) { const s = this.shafts[i]; l.p = v(s.p.x, 3.2, s.p.z); a.at = { ...s.p }; a.mark = 'pinned'; a.t = 0; this.wounds.palmL = 1; h.cue('pierced', this.world(l.p)); h.addIre(12); this.baits++; this.inWindow = 0; h.say('objective', this.baits > 1 ? 'Climb the arrow' : 'Cut the hand while it is pinned'); } else { a.mark = 'stuck'; a.t = 0; this.once(h, 'stuck', 'His hand is down. Cut it open'); }
        this.shut = false; this.clear(h); this.renew(h);
      }
      return;
    }
    if (a.kind === 'sweep') {
      const S = K.sweep, s = side(a.hand) * (a.dir ?? 1), z = clamp(a.at.z, 15, 38);
      if (a.t < S.set) { a.at.z += (clamp(P.z, 15, 38) - a.at.z) * (1 - Math.exp(-DT * 5)); this.limbTo(a.hand, v(s * 33, 2, z), 6, { roll: 1.4, curl: 0.2, yaw: a.dir === -1 ? -side(a.hand) * 0.9 : s * 0.2 }); }
      else if (a.t < S.set + S.go) {
        const u = (a.t - S.set) / S.go, x = lerp(s * 33, -s * 31, u * u * (3 - 2 * u)); this.limbTo(a.hand, v(x, 1.8, z), 60, { roll: 1.4, curl: 0.15, yaw: -side(a.hand) * 0.9 * (a.dir === -1 ? 1 - u : u) }); if (u < DT * 1.5) h.cue('sweep', this.world(v(x, 1, z)));
        h.crush(this.world(v(l.p.x, 0, z)), 4.2); h.crush(this.world(v(l.p.x + s * 2, 0, z - 6)), 3.4);
        if (!a.hit && Math.abs(P.x - l.p.x) < 2.6 && P.z < z + 4 && P.z > z - 13 && P.y < K.sweep.high) { const hp = h.player.hp; h.hurt(S.dmg, this.world(l.p)); if (h.player.hp < hp) { a.hit = true; if (h.player.hp > 0) { const d = this.dir(-s, 0, 0.3); h.fling(d.x * 9, 7, d.z * 9); } } }
      } else if (a.more > 0 && a.t > S.set + S.go + 0.1) { a.more--; a.hit = false; a.t = S.set - 0.55; a.dir = -(a.dir ?? 1); h.cue('sweep-tell', this.world(l.p)); }
      else if (a.t > S.set + S.go + S.back) this.done();
      return;
    }
    if (a.kind === 'gale') { const G = K.gale; if (a.t < G.breathe) { if (a.t <= DT * 1.5) h.cue('inhale', this.world(N.mouth)); this.once(h, 'gale', 'Get behind stone, or hold {parry}'); return; } if (a.t < G.breathe + G.blow) { if (!a.hit) { a.hit = true; h.cue('horn', this.world(N.mouth)); /* His own people are blown off their feet by it. */ h.crush(this.world(v(P.x, 0, P.z - 5)), G.sweeps); } this.blast(h, inp, v(0, 0.02, 1), G.push, G.chip); } else if (a.t > G.breathe + G.blow + 0.8) this.done(); return; }
    if (a.kind === 'grab') {
      const G = K.grab;
      if (a.mark === 'held') {
        const q = mixV(a.from, v(side(a.hand) * 6 + 1.6 * Math.sin(a.t * 3.1), 17 + Math.sin(a.t * 5), 20), smooth(a.t / 1.1)); this.limbTo(a.hand, q, 14, { pitch: 1.1 * smooth(a.t / 0.9), curl: 0.85 }); this.carried(h, v(l.p.x, l.p.y + 1.6, l.p.z + 0.4), this.spec.yaw); this.act!.tugs += h.pressed('attack') ? 1 : 0; if (h.pressed('attack')) h.cue('cut', h.player.p, 1);
        if (a.tugs >= G.tugs) { this.cuts[a.hand] += 3; h.cue('loosed', h.player.p); this.setDown(h, v(clamp(l.p.x, -9, 9), 0, 27), 0); this.done(); } else if (a.t > G.hold) { h.cue('crushed', h.player.p); h.hurt(G.dmg, null); if (h.player.hp > 0) this.setDown(h, v(0, 0, 34), 0); this.done(); }
        return;
      }
      if (a.t < G.open) { const q = this.reachable(P); this.limbTo(a.hand, v(q.x, 7, q.z - 6), 6, { pitch: 0.4, curl: 0 }); }
      else if (a.t < G.open + G.seek) { const dx = P.x - l.p.x, dz = P.z - l.p.z, d = Math.hypot(dx, dz) || 1, s = Math.min(d, G.speed * DT); this.limbTo(a.hand, v(l.p.x + dx / d * s * 8, 1.6, l.p.z + dz / d * s * 8), 8, { curl: 0.1 }); if (d < G.r && P.y < 3 && a.t > G.open + 0.25) { const st = h.player; if (st.state !== 'dodge' && st.state !== 'dead') { a.mark = 'held'; a.t = 0; a.from = { ...l.p }; h.cue('caught', st.p); h.say('hint', '{attack} Cut yourself out'); } } }
      else if (a.t > G.open + G.seek + 0.5) this.done();
      else this.limbTo(a.hand, v(l.p.x, 1.3, l.p.z), 14, { curl: 1 });
      return;
    }
  }
  private done() { this.act = null; this.lull = K.lull; }
  /** Down he goes, and every metre of it is seen. */
  private setDown(h: Host, at: V3, dmg: number) { const from = this.mine(h.player.p), to = v(at.x, 0.05, at.z), far = Math.hypot(to.x - from.x, to.z - from.z); this.tumble = { from, to, t: 0, dur: clamp(Math.max(far / 24, Math.sqrt(Math.max(0, from.y) / 13)), 0.5, 1.3), up: from.y > 6 ? 1.2 : 2.4, dmg }; }
  private tumbling(h: Host) {
    const f = this.tumble!; if (h.player.state === 'dead') { this.tumble = null; return; } f.t += DT; const u = Math.min(1, f.t / f.dur), p = mixV(f.from, f.to, u); p.y = lerp(f.from.y, f.to.y, u * u) + 4 * f.up * u * (1 - u); this.carried(h, p, h.player.yaw - this.spec.yaw);
    if (u >= 1) { this.tumble = null; h.release(); h.place(this.world(f.to)); if (f.dmg) h.hurt(f.dmg, null); }
  }
  /** Held to a place this tick, and never drawn there faster than he could fly. */
  private carried(h: Host, p: V3, yaw: number) { const P = this.mine(h.player.p), d = Math.hypot(p.x - P.x, p.y - P.y, p.z - P.z); h.seat(this.world(d > K.leash ? mixV(P, p, K.leash / d) : p), yaw); }
  /** The hand lies on the floor: it can be cut, and once it is cut deep enough, climbed. */
  private openArm(h: Host, a: Act) {
    const S = K.slam, l = this.frame[a.hand], open = this.cuts[a.hand] >= K.open && this.phase === 'hunt', b = h.blow, stay = open ? K.linger : S.stuck;
    this.limbTo(a.hand, v(l.p.x, 1.1, l.p.z), 20, { curl: open ? 0.2 : 0.8 });
    if (b && this.phase === 'hunt') { const q = this.mine(b.p), w = wristOf(l); if (Math.min(Math.hypot(q.x - l.p.x, q.z - l.p.z), Math.hypot(q.x - w.x, q.z - w.z)) < 6 && q.y < 4) { const was = this.cuts[a.hand]; const d = Math.min(b.heavy ? 2 : 1, K.window - this.inWindow); this.inWindow += d; this.cuts[a.hand] += d; if (!open && this.inWindow >= K.window && this.cuts[a.hand] < K.open) { a.t = Math.max(a.t, S.stuck - 0.25); h.cue('recoil', this.world(l.p)); } h.cue('cut', b.p, this.cuts[a.hand] / K.open); h.addIre(3); if (was < K.open && this.cuts[a.hand] >= K.open) { a.t = 0; h.cue('opened', this.world(l.p)); h.say('hint', 'His arm is open. Get on it'); } } }
    if (open && this.near(h, l) && h.pressed('interact')) { this.start(h, 'flay', a.hand); return; }
    if (a.t > stay) { a.mark = null; a.t = -99; this.act = null; this.lull = K.lull; this.renew(h); }
  }
  private near(h: Host, l: Limb) { const P = this.mine(h.player.p), w = wristOf(l); return Math.min(Math.hypot(P.x - l.p.x, P.z - l.p.z), Math.hypot(P.x - w.x, P.z - w.z)) < 6.2 && P.y < 6; }
  /** Breath of the horn. A stone between is shelter; holding fast helps. */
  private blast(h: Host, inp: Input, to: V3, push: number, chip: number) {
    const P = h.player, m = this.world(v(N.mouth.x + this.frame.chest.x, N.mouth.y + Math.max(0, this.frame.chest.y), N.mouth.z)), e = v(P.p.x, P.p.y + 1, P.p.z); if (h.world.ray(e, mixV(e, m, 0.25)) < 1 || P.state === 'dead') return;
    const k = push * (inp.parry ? K.gale.brace : 1) * DT, d = this.dir(to.x, 0, to.z), l = Math.hypot(d.x, d.z) || 1; P.p.x += d.x / l * k; P.p.z += d.z / l * k; h.world.push(P.p, 0.35, 1.8, 0.45); h.wear(chip * (inp.parry ? K.gale.brace : 1) * DT);
  }

  private cast(h: Host, a: Act) {
    a.t += DT; const w = K.cast.wind, u = a.t / w; this.limbTo('L', u < 0.45 ? v(16, 2, 12) : v(13, 27 + u * 3, 4), u < 0.45 ? 9 : 14, { pitch: u < 0.45 ? 0 : 1.2, curl: 1 });
      if (!a.hit && a.t >= w) { a.hit = true; const n = Math.min(this.baits ? 5 : 3, 1 + this.volley); this.volley++; const P = this.mine(h.player.p); h.cue('loose', this.world(this.frame.L.p));
        for (let i = 0; i < n; i++) { const s = i === 0 ? v(P.x + (h.rand() - 0.5) * 3, 0, P.z + (h.rand() - 0.5) * 3) : v(P.x + (h.rand() - 0.5) * 18, 0, P.z + (h.rand() - 0.5) * 14), at = v(clamp(s.x, -17, 17), 0, clamp(s.z, 21, 58)); this.shafts.push({ n: ++this.shot, p: at, t: 0, land: K.cast.air + i * 0.42, lean: 0.12 + h.rand() * 0.16, yaw: h.rand() * 6.28, down: false, blood: 0 }); } }
      if (a.t > w + 0.6) { this.act = null; this.lull = this.volley >= 2 ? 2.4 : 1.7; }
  }

  // --- II. "They cast the arrows toward the heavens, and all the arrows fell upon them filled with blood" (Jasher 9) ----
  private heaven(h: Host, inp: Input) {
    const a = this.act;
    if (a?.kind === 'cast') { this.cast(h, a); return; }
    if (a?.kind === 'spout') {
      a.t += DT; const S = K.spout, P = this.mine(h.player.p), from = v(-11, 5, 11), want = Math.atan2(P.x - from.x, P.z - from.z); if (a.t <= DT * 1.5) a.tugs = want - 0.75 * Math.sign(P.x - from.x || 1);
      this.limbTo('R', v(from.x + Math.sin(a.tugs) * 4, 4.4, from.z + Math.cos(a.tugs) * 4), 8, { yaw: a.tugs }); if (a.t < S.aim) return; if (!a.hit) { a.hit = true; h.cue('spout', this.world(from)); }
      if (a.t < S.aim + S.pour) { a.tugs += clamp(angDiff(want, a.tugs), -S.turn * DT, S.turn * DT); const e = v(h.player.p.x, h.player.p.y + 1, h.player.p.z), w = this.world(v(from.x, 2, from.z)); if (Math.abs(angDiff(want, a.tugs)) < S.half + 0.6 / Math.max(4, hdist(P, from)) && P.y < 4.5 && !h.untouchable && h.world.ray(e, mixV(e, w, 0.8)) >= 1) h.wear(S.dps * DT); }
      else if (a.t > S.aim + S.pour + 0.5) this.done(); return;
    }
    if (a) { this.deal(h, inp, a); return; } if ((this.lull -= DT) > 0) return; const standing = this.shafts.filter(s => s.down).length;
    if (this.rage > 0 || this.volley < 2 || !standing || this.mine(h.player.p).z > 48.5 || this.volley < 3 && this.n % 3 === 0) { this.once(h, 'cast', 'His arrows fall back on him'); this.rage = Math.max(0, this.rage - 1); this.begin('cast', 'L', v()); h.cue('cast-tell', this.world(this.frame.L.p)); }
    else if (this.n % 3 === (this.baits ? 0 : 1)) { this.once(h, 'spout', 'Get an arrow between you and the fire'); this.begin('spout', 'R', v()); h.cue('spout-tell', this.world(this.frame.R.p)); }
    else { this.once(h, 'bait', 'Stand by an arrow. When he strikes, {dodge}'); this.begin('slam', 'L', this.reachable(this.mine(h.player.p))); h.cue('slam-tell', this.world(this.frame.L.p)); }
  }
  private lands(h: Host) {
    for (const s of this.shafts) { if (s.down) { s.blood = Math.min(1, s.blood + DT / 5); continue; } const w = s.t; s.t += DT; if (w < s.land - 1.15 && s.t >= s.land - 1.15) { h.cue('shaft-tell', this.world(s.p)); h.strike(this.world(s.p), K.cast.r, 1.15, K.cast.dmg); }
      if (s.t >= s.land) { s.down = true; const P = this.mine(h.player.p); if (hdist(P, s.p) < 1.5 && P.y < K.cast.tall && !this.ride) { const d = hdist(P, s.p) || 1; this.aside = v(s.p.x + (P.x - s.p.x) / d * 1.9 + (d < 0.1 ? 1.9 : 0), P.y, s.p.z + (P.z - s.p.z) / d * 1.9); } h.crush(this.world(s.p), 5); h.cue('shaft', this.world(s.p)); const f = FLAGS.find(f => Math.abs(f.p.x - s.p.x) <= N.court.w / 2 && Math.abs(f.p.z - s.p.z) <= N.court.d / 2); if (f && this.flags.get(f.id)!.k === 0) this.crack(h, f.id); this.renew(h); } }
    // The bank is frozen rock: an arrow that comes down there, out of reach of his hand, breaks on it. Nobody may wait him out behind it.
    const far = this.shafts.findIndex(s => s.down && s.p.z > 47); if (far >= 0) { h.cue('shaft-breaks', this.world(this.shafts.splice(far, 1)[0].p)); this.renew(h); }
    // An arrow bears a man for a breath or two, no longer; and none while the hand lies pinned below him, which is where the work is.
    const Q = this.mine(h.player.p), on = this.ride || Q.y < K.cast.tall - 1.5 ? -1 : this.shafts.findIndex(s => s.down && hdist(s.p, Q) < 2.2 && !(this.act?.mark === 'pinned' && hdist(s.p, this.act.at) < 0.1)); this.perch = Q.y < 3 ? 0 : on < 0 ? this.perch : this.perch + DT; /* Hopping from one to the next buys nothing. */ if (on >= 0 && (this.perch > K.cast.bears || this.act?.mark === 'pinned')) { this.perch = K.cast.bears - 0.6; h.cue('shaft-breaks', this.world(this.shafts.splice(on, 1)[0].p)); this.renew(h); }
    // Too many to walk among: the oldest breaks.
    const up = this.shafts.filter(s => s.down); if (up.length > 7) { const s = up[0]; this.shafts.splice(this.shafts.indexOf(s), 1); h.cue('shaft-breaks', this.world(s.p)); this.renew(h); }
  }
  private pinned(h: Host, a: Act) {
    const l = this.frame.L; a.t; this.limbTo('L', v(a.at.x + Math.sin(this.pt * 23) * 0.12, 3.2 + Math.max(0, Math.sin(this.pt * 5)) * 0.5, a.at.z), 24, { curl: 0.35 + 0.3 * Math.sin(this.pt * 9) });
    if (this.baits > 1) { if (this.near(h, l) && h.pressed('interact')) { this.start(h, 'pierce', 'L'); return; } }
    else {
      // The first time he is stronger than the arrow: cut deep enough, he rips the hand off it, and what he does next is worse.
      const b = h.blow; if (b) { const q = this.mine(b.p); if (Math.hypot(q.x - l.p.x, q.z - l.p.z) < 6 && q.y < 5) { this.inWindow += b.heavy ? 2 : 1; h.cue('cut', b.p, this.inWindow / K.open); h.addIre(3); } }
      if (this.inWindow >= K.open || a.t > K.pinned) { const s = this.shafts.findIndex(s => hdist(s.p, a.at) < 0.1); if (s >= 0) this.shafts.splice(s, 1); h.cue('ripped', this.world(l.p)); this.volley = 1; this.n = 0; this.rage = 2; this.act = null; this.lull = 0.8; this.renew(h); }
      return;
    }
    if (a.t > K.pinned) { const i = this.shafts.findIndex(s => hdist(s.p, a.at) < 0.1); if (i >= 0) this.shafts.splice(i, 1); h.cue('shaft-breaks', this.world(a.at)); a.mark = null; this.done(); this.renew(h); }
  }

  // --- III. "Let us build us a city and a tower" (Genesis 11:4) ----
  /** Hell is for ever ("before me there were no created things, only eterne, and I eternal last", 3.7-8): what has been broken through on the way up closes again, one flag after the other, under the tower. */
  private heals(h: Host) { let i = 0; for (const [id, s] of this.flags) { if (s.k < 2) continue; if (this.pt < 1.6 + 0.35 * i++) break; s.k = 0; s.t = 0; h.cue('flag-closes', this.world(FLAGS.find(f => f.id === id)!.p)); this.renew(h); break; } }
  private babel(h: Host) {
    this.heals(h);
    this.tower = Math.min(1, this.tower + DT / K.raise); const P = this.mine(h.player.p), i = stepOf(P, this.fallen); if (i > this.best) { this.best = i; if (PEOPLE.includes(i)) h.raise(`${this.spec.id}-people`, [this.world(this.ahead(i + 5, -1.6)), this.world(this.ahead(i + 6, 1.4))]); }
    if (this.pt > K.fall.from) { const was = Math.floor(this.fallen); this.fallen = Math.min(RAMP.length - 6, Math.max(this.fallen + (this.act?.mark === 'wall' ? K.fall.propped : K.fall.rate) * DT, this.best - K.fall.rush)); const now = Math.floor(this.fallen); if (now > was && now >= 0) { for (let s = Math.max(0, was + 1); s <= now; s++) h.cue('stone-falls', this.world(RAMP[s].p), s); this.renew(h); } }
    if (this.pt > K.fall.from - 0.6 && this.gone === 0) { this.gone = 1; h.cue('collapse', this.world(RAMP[0].p)); this.once(h, 'run', 'Run. It falls behind you'); }
    // Off the ramp there is nothing worth landing on.
    this.lost = i < 0 ? this.lost + DT : 0; if (P.y < RAMP[Math.max(0, this.best)].p.y - 9 || this.lost > 0.8 && h.player.state === 'ground') { h.kill(); return; }
    const a = this.act;
    if (a) {
      if (a.mark === 'wall') {
        const s = RAMP[a.tugs], at = v(Math.sin(s.a) * (N.tower.r + 0.5), s.p.y + 1.8, Math.cos(s.a) * (N.tower.r + 0.5)), b = h.blow; this.limbTo('R', at, 30, { curl: 1, yaw: s.a });
        if (b) { const q = this.mine(b.p); if (hdist(q, at) < K.fist.reach && Math.abs(q.y - at.y) < 4) { this.fist = Math.min(1, this.fist + (b.heavy ? 2 : 1) / K.fist.cuts); h.cue('cut', b.p, this.fist); h.addIre(4); } }
        if (this.fist >= 1 || i > a.tugs) { h.cue('fist-bursts', this.world(at)); this.act = null; this.renew(h); } return;
      }
      a.t += DT; const s = RAMP[a.tugs], X = K.punch, out = N.tower.r + 0.5, back = v(Math.sin(s.a) * 17, s.p.y + 1, Math.cos(s.a) * 17), hit = v(Math.sin(s.a) * out, s.p.y + 1.7, Math.cos(s.a) * out);
      if (a.t < X.tell) this.limbTo('R', back, 8, { curl: 1, yaw: s.a }); else if (a.t < X.tell + X.out) { const u = (a.t - X.tell) / 0.12; this.limbTo('R', mixV(back, hit, clamp(u, 0, 1)), 50, { curl: 1, yaw: s.a }); if (u >= 1 && !a.hit) { a.hit = true; h.cue('punch', this.world(hit)); if (WALLS.includes(s.i) && i < s.i) { a.mark = 'wall'; this.fist = 0; h.say('hint', 'His fist holds up the tower. Cut through it'); } else this.holes.add(s.i); this.renew(h); if (Math.abs(i - s.i) <= X.reach && P.y < s.p.y + 3.4) { const hp = h.player.hp; h.hurt(X.dmg, this.world(back)); if (h.player.hp < hp && h.player.hp > 0) { const d = this.dir(-Math.cos(s.a), 0, Math.sin(s.a)); h.fling(d.x * 6, 4, d.z * 6); } } } }
      else { this.limbTo('R', back, 7, { curl: 1, yaw: s.a }); if (a.t > X.tell + X.out + 0.35) this.act = null; }
    } else { const next = PUNCHES.find(p => p > this.cycle && p - i <= K.punch.see && p > i); if (next !== undefined && i >= 0) { this.cycle = next; const q = this.begin('punch', 'R', RAMP[next].p); q.tugs = next; h.cue('punch-tell', this.world(v(Math.sin(RAMP[next].a) * N.tower.inner, RAMP[next].p.y + 2, Math.cos(RAMP[next].a) * N.tower.inner)), next); } }
    if (hdist(P, this.crown()) < 5.6 && P.y > this.crown().y + 1) { this.go(h, 'horn'); this.crowned(h); h.say('objective', 'Take his horn from him'); }
  }

  /** A place on the ramp, `out` metres from its middle line. */
  private ahead(i: number, out: number): V3 { const s = RAMP[Math.min(RAMP.length - 1, i)], r = N.tower.r + out; return v(Math.sin(s.a) * r, s.p.y + 0.05, Math.cos(s.a) * r); }

  // --- IV. "Keep to thy horn, and vent thyself with that" (31.71) ----
  hornState: 'breathe' | 'blow' | 'slap' | 'rest' = 'rest'; hornT = 0; /** Where the fist is coming down on the crown. */ slapAt = v();
  private crowned(h: Host) { this.hornT = 0; this.hornState = 'breathe'; this.rounds = 0; this.merlons = [true, true]; this.renew(h); }
  private crownFight(h: Host, inp: Input) {
    const H = K.horn, P = this.mine(h.player.p), c = this.crown(); this.hornT += DT; { /* The last turn below the crown still stands: it is the way he will go down. */ const was = this.fallen; this.fallen = Math.max(was, Math.min(TOPPLE.keep, was + DT * 3)); if (Math.floor(this.fallen) !== Math.floor(was)) this.renew(h); }
    if (P.y < c.y - 6) { h.kill(); return; }
    const set = (s: 'breathe' | 'blow' | 'slap' | 'rest') => { this.hornState = s; this.hornT = 0; };
    if (this.hornState === 'breathe') { if (this.hornT <= DT * 1.5) { h.cue('inhale', this.world(N.mouth)); this.once(h, 'crown', 'Get behind the far stone'); } if (this.hornT > H.breathe) { set('blow'); h.cue('horn', this.world(N.mouth), 1); } }
    else if (this.hornState === 'blow') { const a = Math.atan2(c.x, c.z); if (this.hornT > 0.25 && this.merlons[0] || this.hornT > 1.7 && this.merlons[1] && this.rounds >= 2) { const k = this.merlons[0] ? 0 : 1; this.merlons[k] = false; h.cue('merlon', this.world(this.onCrown(k ? 3.4 : -3.4, 1.8, 0.4)), k); this.renew(h); } this.blast(h, inp, v(Math.sin(a), 0, Math.cos(a)), 5.5, H.chip); if (this.hornT > H.blow) { this.rounds++; if (this.rounds >= H.rounds) { h.cue('collapse', this.world(c)); h.kill(); return; } set('slap'); this.slapAt = { ...P }; h.cue('slam-tell', this.world(this.slapAt)); } }
    else if (this.hornState === 'slap') { if (this.hornT < H.slap - 0.45) { this.slapAt = v(P.x, c.y + 1.5, P.z); const k = hdist(P, c); if (k > 5) { this.slapAt.x = c.x + (P.x - c.x) / k * 5; this.slapAt.z = c.z + (P.z - c.z) / k * 5; } } if (this.hornT >= H.slap) { set('rest'); const w = this.world(this.slapAt); h.cue('slam', w, H.r); if (hdist(P, this.slapAt) < H.r && P.y < c.y + 4) h.hurt(H.dmg, w); h.cue('spent', this.world(N.mouth)); this.once(h, 'strap', '{jump} Leap for his belt'); } }
    else { if ((h.pressed('interact') || h.pressed('jump')) && this.atEdge(h)) { this.topple = 0; this.start(h, 'pendent', 'R'); h.say('objective', 'Down, and take him with you'); return; } if (this.hornT > H.rest) set('breathe'); }
  }
  private atEdge(h: Host) { const P = this.mine(h.player.p), r = Math.hypot(P.x, P.z), c = this.crown(); return hdist(P, c) < 9 && r < N.tower.r - 2.6 && P.y > c.y; }

  // --- on the body ----
  private start(h: Host, id: RideId, hand: Hand) { this.ride = { id, hand, step: 0, t: 0, go: true, wait: 0, age: 0, from: this.mine(h.player.p), n: 0, pull: 0, swat: null }; this.sayRide = -1; if (this.act) { this.act.mark = null; this.act = null; } h.cue(`${id}-mount`, h.player.p); h.flag(`${this.spec.id}.${id}`); this.renew(h); }
  /** Where Dante is on him now, which way he faces, and how the arm he is on is thrown about. */
  private saddle(h: Host): { p: V3; yaw: number } {
    const R = this.ride!, l = this.frame[R.hand], B = RIDES[R.id][R.step], u = clamp(R.t / B.dur, 0, 1), F = this.frame, s = side(R.hand);
    if (R.id === 'flay') {
      const w = this.pt * 2.2, high = R.step === 0 ? 2 : 13 + 3 * Math.sin(w), swing = R.step === 0 ? 0 : 7 * Math.sin(w * 0.8); this.limbTo(R.hand, R.step === 4 ? v(s * 8, 2.5, 26) : v(s * 12 + swing, high, 18 + 3 * Math.cos(w)), R.step === 0 ? 2 : 4, { roll: 0.3 * Math.sin(w * 1.3), curl: 0.6 + 0.4 * Math.sin(w * 3) });
      const a = wristOf(l), b = elbowOf(F, R.hand), K0 = [0.05, 0.1, 0.3, 0.55, 0.3], k = lerp(K0[Math.max(0, R.step - 1)], K0[R.step], smooth(u * 2.5)), q = mixV(a, b, k), on = v(q.x, q.y + skin(k), q.z), p = R.step === 0 ? mixV(R.from, on, smooth(u)) : R.step === 4 ? mixV(on, v(clamp(l.p.x, -14, 14), 0.1, 31), smooth(u)) : on; if (R.step === 0 || R.step === 4) p.y += Math.sin(u * Math.PI) * 3; return { p, yaw: yawOf(b.x - a.x, b.z - a.z) };
    }
    if (R.id === 'pierce') {
      const w = wristOf(l), e = elbowOf(F, 'L'), sh = shoulderOf(F, 'L'); if (R.step >= 2) this.limbTo('L', v(15 + 4 * Math.sin(this.pt * 3), 9 + 3 * Math.sin(this.pt * 4), 22), 3, { curl: 0.7 }); else this.limbTo('L', v(l.p.x + 0.3 * Math.sin(R.age * 9), 4 + 0.5 * Math.sin(R.age * 6), l.p.z), 6, { curl: 0.2 });
      if (R.step >= 5) {
        // Off the shoulder, over and out, and the first stones of Babel come up through the floor to meet him, carry him past their place, and drop back into it.
        const S0 = RAMP[3], to = v(S0.p.x, 0.4, S0.p.z), yaw = S0.a - Math.PI / 2; if (R.step === 5) { const p = mixV(R.from, to, u); p.y = lerp(R.from.y, to.y, u * u) + 4 * 3 * u * (1 - u); return { p, yaw: lerp(yawOf(to.x - R.from.x, to.z - R.from.z), yaw, smooth(u)) }; }
        const over = u < 0.6 ? 4.4 * smooth(u / 0.6) : lerp(4.4, S0.p.y + 0.05 - to.y, ((u - 0.6) / 0.4) ** 2); return { p: v(to.x, to.y + over, to.z), yaw };
      }
      const up = R.step === 1 && !R.go ? 0.5 * smooth(R.wait * 1.4) : R.step === 1 ? 0.5 * (1 - u) : 0, top = v(l.p.x + 0.4 * Math.sin(R.age * 5), l.p.y + K.cast.tall * 0.55 + up, l.p.z), arm = u < 0.5 ? mixV(w, e, u * 2) : mixV(e, sh, u * 2 - 1), foot = v(sh.x - 1.5 + 0.35 * Math.sin(R.age * 4.3), sh.y + 4.28, sh.z + 0.6 + 0.3 * Math.sin(R.age * 5.7)), p = R.step === 0 ? mixV(R.from, top, lerp(u, smooth(u), 0.5)) : R.step === 1 ? mixV(top, v(w.x, w.y + 1.76, w.z), smooth(u)) : R.step === 2 ? v(arm.x, arm.y + skin(u * 2), arm.z) : mixV(v(sh.x, sh.y + skin(2), sh.z), foot, R.step === 3 ? Math.min(1, (R.wait + R.t) * 4) : 1); return { p, yaw: yawOf(sh.x - w.x, sh.z - w.z) };
    }
    const T = N.strap, c = F.chest, q = (a: V3) => { const C = Math.cos(c.yaw), S = Math.sin(c.yaw); return v(a.x * C + a.z * S + c.x, a.y + c.y, -a.x * S + a.z * C + c.z); }, sway = v(0.55 * Math.sin(R.age * 3.7), 0.22 * Math.sin(R.age * 7.4), 0.3 * Math.sin(R.age * 4.9) ** 2), belt = (k: number) => { const o = mixV(T.to, T.over, k); return v(o.x + sway.x, o.y + sway.y, o.z + 0.6 + sway.z); };
    if (R.id === 'pendent') {
      if (R.step === 2 && R.go) { const to = q(belt(0)), p = mixV(R.from, to, u); p.y += 4 * 3.6 * u * (1 - u); return { p, yaw: yawOf(to.x - R.from.x, to.z - R.from.z) }; }
      // Along the ramp by its angle round him. He is on the stone and the stone is going over, so where he is, is where `toppled` has taken it.
      const w = R.step === 2 ? R.wait : 0, s = R.step === 0 ? 5 * R.t * R.t : R.step === 1 ? 5 + 10 * R.t + 2.33 * R.t * R.t : 25.24 + 10.2 * (1 - Math.exp(-w / 0.6)), r0 = Math.hypot(R.from.x, R.from.z), a0 = Math.atan2(R.from.x, R.from.z) + Math.PI * 2, a = a0 - s / N.tower.r, end = RAMP[RAMP.length - 1].a, k = smooth((R.age - 0.1) / 1.1);
      const r = lerp(r0, N.tower.r + 1.7 * Math.sin(s * 0.19), k), y = lerp(R.from.y, rampAt(a), smooth((end - a) / 0.1 + 1)) + 0.05; return { p: toppled(v(Math.sin(a) * r, y, Math.cos(a) * r), this.topple), yaw: Math.atan2(Math.cos(a), -Math.sin(a)) };
    }
    if (R.id === 'strap') {
      // Hand over hand up the belt with every cut, and he is never still: the breast he hangs on heaves and goes down.
      const k = [0, 0.34, 0.7, 1], was = R.step ? k[R.step - 1] : 0, on = belt(R.step ? lerp(was, k[R.step], 0.3 * R.pull + 0.7 * (R.go ? smooth(u) : 0)) : 0); if (R.step === 0) { const s = Math.sin(u * Math.PI) * (1 - u); on.x -= 3.4 * s; on.y -= 1.2 * s; on.z += 1.5 * s; } if (R.swat !== null) { const s = smooth(1 - R.swat / K.swat.t); on.x += 0.9 * s; on.y -= 0.7 * s; } return { p: q(on), yaw: c.yaw };
    }
    // His hands go where any man's would. They are too great, and too late.
    const gone = this.ruin, wide = smooth(gone * 6); this.limbTo('L', v(lerp(22 + 2 * Math.sin(R.age * 4), 24, wide), lerp(27 + c.y + 1.6 * Math.sin(R.age * 5.1), 20 - 14 * gone, wide), lerp(13, 8, wide)), R.step > 2 ? 6 : 3.2, { pitch: 1.2, curl: 0.25 + 0.2 * Math.sin(R.age * 6), yaw: -0.5 }); this.limbTo('R', v(lerp(-13 - 2 * Math.sin(R.age * 3.4), -23, wide), lerp(21 + c.y + 2 * Math.sin(R.age * 4.3), 20 - 14 * gone, wide), 12), R.step > 2 ? 6 : 3.2, { pitch: 1.1, curl: 0.5 });
    if (R.step === 0) { const t = lerp(u, smooth(u), 0.55), m = 1 - t, [A, B1, B2, D] = SWING; return { p: q(v(m * m * m * A.x + 3 * m * m * t * B1.x + 3 * m * t * t * B2.x + t * t * t * D.x, m * m * m * A.y + 3 * m * m * t * B1.y + 3 * m * t * t * B2.y + t * t * t * D.y, m * m * m * A.z + 3 * m * m * t * B1.z + 3 * m * t * t * B2.z + t * t * t * D.z)), yaw: c.yaw - 2.2 * Math.sin(u * Math.PI) }; }
    const heave = R.step === 1 ? R.pull + (R.go ? 0.35 * smooth(u) : 0) : 1.35, tug = v(CHEEK.x + 0.9 * heave + 0.24 * Math.sin(R.age * 6.1), CHEEK.y + 0.5 * heave + 0.14 * Math.sin(R.age * 8.3), CHEEK.z + 1.7 * heave + 0.2 * Math.sin(R.age * 4.7)); if (R.step === 1) return { p: q(tug), yaw: c.yaw - 0.3 * heave };
    const hang = v(HANG.x + 0.7 * Math.sin(R.age * 3.1), HANG.y + 0.16 * Math.sin(R.age * 9), HANG.z + 0.4 * Math.sin(R.age * 4.4)); if (R.step === 2) { const m = mixV(tug, hang, smooth(u * 1.5)); m.z += 1.5 * Math.sin(Math.min(1, u * 1.5) * Math.PI); return { p: q(m), yaw: c.yaw - 0.4 }; }
    if (R.step === 3 && R.t < K.gone) return { p: q(hang), yaw: c.yaw - 0.4 };
    // Struck off him with the ring in his fist; on to the last stone that is still in the air; and down on it.
    if (R.step === 3) { const k = clamp((R.t - K.gone) / (B.dur - K.gone), 0, 1), to = raftAt(0).p, p = mixV(R.from, v(to.x, to.y + 0.5, to.z), k); p.y += 4 * 2.6 * k * (1 - k); return { p, yaw: lerp(c.yaw - 0.4, Math.PI, smooth(k)) }; }
    if (R.step === 4) { const r = raftAt(R.t).p, t = R.t - RAFT.dur, on = v(r.x + 0.5 * Math.sin(R.t * 4), r.y + 0.5 * (1 - smooth(t / 0.15)), r.z + 0.6 * smooth(R.t)), k = clamp(t / (B.dur - RAFT.dur), 0, 1), p = t <= 0 ? on : v(lerp(on.x, 3, smooth(k)), lerp(on.y, 0.05, smooth(k * 3)) + 0.5 * Math.sin(Math.min(1, k * 1.6) * Math.PI), lerp(on.z, 34.3, 1 - (1 - k) ** 2)); return { p, yaw: Math.PI }; }
    return { p: v(3, 0.05, 34.3 + 1.7 * lerp(u * u, u, 0.6)), yaw: Math.PI };
  }
  private riding(h: Host) {
    const R = this.ride!, L = RIDES[R.id], B = L[R.step]; if (h.player.state === 'dead') return; R.age += DT; R.pull += ((R.go ? 1 : R.n / (B.n ?? 1)) - R.pull) * (1 - Math.exp(-DT * 11));
    if (this.sayRide !== R.step) { this.sayRide = R.step; R.go = !B.ask; R.wait = 0; R.t = 0; R.n = 0; R.pull = 0; R.swat = B.swat ? K.swat.t : null; if (R.swat !== null) { h.say('hint', '{dodge} His other hand'); h.cue('swat-tell', h.player.p); } else if (B.hint) h.say('hint', B.hint); if (!B.ask) this.strikeBeat(h, B); }
    if (R.swat !== null) {
      // He gives up his own flesh to be rid of the man on it.
      const o: Hand = R.hand === 'L' ? 'R' : 'L', P = this.mine(h.player.p), k = 1 - R.swat / K.swat.t; if (h.pressed('dodge') || h.pressed('jump')) this.ducked = h.time; R.swat -= DT;
      const out = side(o) * lerp(13, -5, k * k * k); this.limbTo(o, v(P.x + out, P.y + lerp(5, 1.4, k * k), P.z + 2.5), 14, { curl: 0.15, roll: 0.8 });
      if (R.swat <= 0) { R.swat = null; if (h.time - this.ducked < 0.55) { h.cue('swat-miss', h.player.p); h.addIre(10); if (B.hint) h.say('hint', B.hint); } else { h.cue('swat', h.player.p); /* In his last fall there is no ground to throw him to: he is struck, and holds. */ if (this.topple >= 0) { h.hurt(K.swat.dmg, null); if (h.player.hp <= 0) return; if (B.hint) h.say('hint', B.hint); } else { h.hurt(K.swat.dmg - K.slip, null); if (h.player.hp > 0) this.thrown(h); return; } } }
    } else if (!R.go) {
      R.wait += DT; if (h.pressed(B.ask!)) { R.n++; R.wait = Math.min(R.wait, 0.4); if (R.n >= (B.n ?? 1)) { R.go = true; if (R.id === 'pendent') R.from = this.mine(h.player.p); this.strikeBeat(h, B); } else { h.cue(`${R.id}-heave`, h.player.p, R.n / B.n!); h.addIre(3); if (B.wound && !(R.id === 'flay' && R.hand === 'R')) this.wounds[B.wound] = Math.max(this.wounds[B.wound], 0.45 * R.n / B.n!); } } else if (R.wait > K.answer) { if (this.topple < 0) { this.thrown(h); return; } /* It costs him blood, and it is asked again; only the stone will not wait. */ R.wait = 0; h.cue('slipped', h.player.p); h.hurt(K.slip, null); if (h.player.hp <= 0) return; if (R.id === 'pendent') { R.go = true; R.from = this.mine(h.player.p); this.strikeBeat(h, B); } }
    } else R.t += DT;
    if (R.id === 'ruin' && R.step >= 3) this.ruin = Math.min(1, this.ruin + DT / 5);
    if (R.id === 'pierce' && R.step >= 5) this.tower = Math.min(1, this.tower + DT / K.raise);
    if (R.id === 'ruin' && R.step === 3 && !this.trophy && R.t >= K.gone) { this.trophy = true; R.from = this.mine(h.player.p); h.cue('ring', h.player.p); h.addIre(12); }
    if (R.id === 'ruin' && R.step === 4 && R.t >= RAFT.dur && R.t - DT < RAFT.dur) { h.cue('raft', this.world(RAFT.to)); }
    const s = this.saddle(h); this.carried(h, s.p, s.yaw + this.spec.yaw); if (R.t < B.dur) return;
    if (++R.step < L.length) { /* The new beat at the old clock would throw him, the hand and the lens far off for one tick. */ R.go = !L[R.step].ask; R.t = R.wait = R.n = R.pull = 0; if (R.id === 'pierce' && R.step === 5) { R.from = this.mine(h.player.p); h.crush(this.world(v(0, 0, 30)), 40); this.shafts = []; } return; } const id = R.id, hand = R.hand; this.ride = null;
    if (id === 'flay') { if (hand === 'R') { this.severed = true; this.wounds.wristR = 1; h.cue('severed', this.world(this.frame.R.p)); } h.release(); h.flag(`${this.spec.id}.flayed${hand}`); h.cue('flayed', h.player.p); this.lull = 1.6; if (this.wounds.foreL2 >= 1 && this.severed) { this.go(h, 'heaven'); h.say('objective', 'He makes war on heaven'); } }
    else if (id === 'pierce') { h.release(); this.go(h, 'babel'); this.best = 0; this.fallen = -8; this.cycle = 0; this.gone = 0; this.renew(h); this.stand(h, 3); h.say('objective', 'Up. Before the tower comes down'); }
    else if (id === 'pendent') this.start(h, 'strap', 'R');
    else if (id === 'strap') { this.start(h, 'ruin', 'R'); h.cue('strap-parts', h.player.p); }
    else { h.release(); this.ruin = 1; h.place(this.world(v(3, 0.05, 36)), this.spec.yaw); this.phase = 'won'; this.pt = 0; for (const s of this.flags.values()) if (s.k === 2) s.k = 3; this.tower = 0; this.topple = -1; this.win(); this.renew(h); h.say('objective', 'Leave him to his horn'); }
  }
  private stand(h: Host, i: number) { const s = RAMP[i]; h.place(this.world(v(s.p.x, s.p.y + 0.05, s.p.z)), s.a - Math.PI / 2 + this.spec.yaw); }
  private strikeBeat(h: Host, B: Beat) { if (B.cue === 'burst') h.crush(this.world(v(0, 0, 30)), 60); const R = this.ride!; h.cue(`${R.id}-${B.cue}`, h.player.p, R.step); const w = B.wound; if (w) { const id = R.hand === 'R' && R.id === 'flay' ? 'wristR' : w; this.wounds[id] = R.id === 'flay' && R.hand === 'R' ? R.step / 3 : 1; } if (B.ask) h.addIre(8); }
  /** Too slow: he shakes him off. What was torn stays torn. */
  private thrown(h: Host) {
    const R = this.ride!; this.ride = null; h.cue('thrown', h.player.p); this.cuts[R.hand] = Math.min(this.cuts[R.hand], K.open - 2);
    this.setDown(h, v(0, 0, 31), K.slip); this.lull = 1.2; this.renew(h);
  }

  reset(h: Host) {
    this.shake = null; this.calm = K.shake.first;
    const back = this.phase === 'rise' ? 'hunt' : this.phase; this.ride = null; this.act = null; this.shafts = []; this.ruin = 0; this.topple = -1; this.trophy = false; this.tumble = this.aside = null; this.lull = 1.5; this.volley = Math.min(this.volley, 1); this.lost = 0; this.pt = 0;
    if (back === 'hunt' || back === 'heaven') this.tower = 0; if (back === 'hunt' || back === 'heaven') for (const s of this.flags.values()) { s.k = Math.min(s.k, 1) as 0 | 1; }
    this.holes.clear(); this.told.clear(); this.stage = 0; this.rage = 0; this.fist = 0; this.baits = Math.min(this.baits, 1);
    if (back === 'horn') { this.wounds.breast = this.wounds.throat = this.wounds.jaw = 0; this.tower = 1; this.crowned(h); h.place(this.world(this.onCrown(-4.6, 0.05, -1)), Math.atan2(this.crown().x, this.crown().z) + this.spec.yaw); return; }
    if (back === 'babel') { this.phase = 'babel'; /* Every wall cut through is a turn of the tower kept. */ const from = [...WALLS].reverse().find(w => this.best > w && w < RAMP.length - 8), at = from === undefined ? 3 : from + 1; this.best = from === undefined ? 0 : at; this.fallen = at - 11; this.gone = 0; this.cycle = at; this.tower = 1; this.hornState = 'rest'; this.wounds.breast = this.wounds.throat = 0; this.renew(h); if (this.phase === 'babel') this.stand(h, at); return; }
    this.phase = back; this.cuts.L = Math.min(this.cuts.L, K.open - 1); this.cuts.R = Math.min(this.cuts.R, K.open - 1); this.renew(h);
  }
  override prompt(h: Host) {
    const a = this.act; if (this.ride) { const B = RIDES[this.ride.id][this.ride.step]; return B.ask === 'interact' && !this.ride.go ? 'Shut his mouth' : null; }
    if (a?.mark === 'stuck' && this.phase === 'hunt' && this.cuts[a.hand] >= K.open && this.near(h, this.frame[a.hand])) return 'Get on his arm'; if (a?.mark === 'pinned' && this.near(h, this.frame.L)) return 'Run up the arrow';
    return this.phase === 'horn' && this.hornState === 'rest' && this.atEdge(h) ? 'Leap for the belt' : null;
  }

  // --- how to win ----
  override advise(h: Host, skill: number, n: number): Input | null {
    if (this.won) return null; const inp: Input = { ...NO_INPUT }, P = this.mine(h.player.p), a = this.act, beat = n % 14 < 3, late = (1 - skill) * 0.55, run = (q: V3, sprint = true) => { const d = this.dir(q.x - P.x, 0, q.z - P.z), l = Math.hypot(d.x, d.z) || 1; inp.mx = d.x / l; inp.mz = d.z / l; inp.sprint = sprint; return inp; };
    if (this.tumble) return inp; if (this.ride) { const R = this.ride, B = RIDES[R.id][R.step]; if (R.swat !== null) { inp.dodge = R.swat < 0.4 - late * 0.4 && R.swat > 0.05 && n % 6 < 3; return inp; } if (B.ask && !R.go && R.wait > 0.15 + late * 1.2 && (skill > 0.7 || h.time % 9 > 0.9)) inp[B.ask] = n % (skill > 0.7 ? 10 : 16) < 3; return inp; }
    if (this.phase === 'rise' || this.phase === 'sleep') return hdist(P, v(0, 0, 30)) > 3 ? run(v(0, 0, 30)) : inp;
    if (this.phase === 'hunt' || this.phase === 'heaven') {
      const safe = (q: V3) => { const f = FLAGS.find(f => Math.abs(f.p.x - q.x) <= 5 && Math.abs(f.p.z - q.z) <= 4.5); return !!f && KEPT.has(f.id); }, away = (from: V3) => { let best = v(0, 0, 33), s = -1; for (const x of [-12, -6, 0, 6, 12]) for (const z of [24, 30, 36, 42]) { const q = v(x, 0, z); if (!safe(q)) continue; const k = Math.min(12, hdist(q, from)) - hdist(q, P) * 0.35; if (k > s) { s = k; best = q; } } return best; };
      const rock = this.shake?.stones.find(s => !s.down && s.land - this.shake!.t < 1.2 - late && hdist(s.p, P) < K.shake.r + 0.9); if (rock && !a) { const o = hdist(rock.p, P) || 1, others = this.shake!.stones.filter(s => !s.down && s !== rock); let to = v(P.x + (P.x - rock.p.x) / o * 5, 0, P.z + (P.z - rock.p.z) / o * 5), best = -99; for (let i = 0; i < 12; i++) { const q = v(rock.p.x + Math.sin(i * TURN / 12) * 4.6, 0, rock.p.z + Math.cos(i * TURN / 12) * 4.6), k = Math.min(9, ...others.map(s => hdist(s.p, q))) * 1.4 - hdist(q, P) + (safe(q) ? 0 : -20); if (k > best) { best = k; to = q; } } return run(to); }
      const busy = a && (a.kind === 'sweep' && a.t > 0.6 || a.kind === 'slam' && !a.mark && a.t > 0.55 || a.kind === 'grab' || a.kind === 'gale' && a.t > 0.8 || a.mark === 'pinned'); if (!busy && h.pressing) return null;
      const s = this.shafts.find(s => !s.down && s.t > s.land - 1.15 + late && hdist(s.p, P) < K.cast.r + 1.2); if (s) return run(away(s.p));
      if (a?.kind === 'slam') {
        if (a.mark === 'stuck' && this.phase === 'hunt') { const l = this.frame[a.hand], d = hdist(P, l.p); if (this.cuts[a.hand] >= K.open) { if (this.near(h, l)) { inp.interact = n % 20 < 3; return d > 5 ? Object.assign(run(l.p, false), { interact: inp.interact }) : inp; } return run(l.p); } if (d > 5) return run(l.p); run(l.p, false); inp.mx *= 0.3; inp.mz *= 0.3; inp.attack = beat; return inp; }
        if (a.mark === 'pinned' && this.baits < 2) { const l = this.frame.L; if (hdist(P, l.p) > 5.9) return run(l.p); run(l.p, false); inp.mx *= 0.3; inp.mz *= 0.3; inp.attack = beat; return inp; }
        if (a.mark === 'pinned') { inp.interact = n % 20 < 3; return this.near(h, this.frame.L) ? inp : run(a.at); }
        if (!a.mark && a.t < K.slam.aim + K.slam.fall + 0.05) { if (this.phase === 'heaven') { const t = this.shafts.filter(s => s.down).sort((x, y) => hdist(x.p, P) - hdist(y.p, P))[0]; if (t && a.t < K.slam.aim - 0.28 + late) return hdist(t.p, P) > 2.4 ? run(t.p) : inp; } if (a.t > K.slam.aim - 0.3 + late || this.phase === 'hunt' && a.t > 0.5 + late) { if (hdist(a.at, P) < K.slam.r + 1.5) { run(away(a.at)); inp.dodge = a.t > K.slam.aim + 0.02 + late * 0.3 && n % 4 < 2; return inp; } } return inp; }
        return inp;
      }
      if (a?.kind === 'sweep') { const x = this.frame[a.hand].p.x, s2 = side(a.hand) * (a.dir ?? 1), d = (x - P.x) * s2; if (a.t > K.sweep.set && !a.hit && d > 0 && d < 8 - late * 6) { inp.dodge = n % 6 < 3; const q = this.dir(s2, 0, 0); inp.mx = q.x; inp.mz = q.z; } return inp; }
      if (a?.kind === 'spout') { const t = this.shafts.filter(s => s.down).sort((x, y) => hdist(x.p, P) - hdist(y.p, P))[0], f = v(-11, 0, 11); if (!t) return inp; const d = hdist(t.p, f) || 1, q = v(t.p.x + (t.p.x - f.x) / d * 2.3, 0, t.p.z + (t.p.z - f.z) / d * 2.3); return a.t > late * 2 && hdist(q, P) > 0.6 ? run(q, hdist(q, P) > 3) : inp; }
      if (a?.kind === 'gale') { inp.parry = a.t > K.gale.breathe - 0.2 + late; return inp; }
      if (a?.kind === 'grab') { if (a.mark === 'held') { inp.attack = n % (skill > 0.7 ? 12 : 26) < 3; return inp; } const l = this.frame[a.hand].p, d = hdist(l, P); if (d < 7) { run(away(l)); inp.dodge = d < 3.6 && beat && skill > 0.6; } return inp; }
      if (this.phase === 'heaven') { const t = this.shafts.filter(s => s.down).sort((x, y) => hdist(x.p, P) - hdist(y.p, P))[0]; if (t && hdist(t.p, P) > 2.6 && !this.shafts.some(s => !s.down)) return run(t.p); if (t) return inp; }
      if (!safe(P)) return run(v(0, 0, 30)); return null;
    }
    if (this.phase === 'babel') {
      const i = Math.max(0, stepOf(P, this.fallen)), nx = RAMP[Math.min(RAMP.length - 1, i + 2)], end = i >= RAMP.length - 3; run(end ? this.crown() : nx.p); const out = v(P.x, 0, P.z), r = Math.hypot(out.x, out.z), pull = clamp((N.tower.r - r) * 0.12, -0.35, 0.35), q = this.dir(out.x / r * pull, 0, out.z / r * pull); if (!end) { inp.mx += q.x; inp.mz += q.z; }
      if (a?.mark === 'wall') { const s = RAMP[a.tugs]; run(s.p, i < a.tugs - 2); if (i >= a.tugs - 2) inp.attack = beat; return inp; }
      if (a?.kind === 'punch') { const d = a.tugs - i; if (d > 0 && d <= 3 && a.t < K.punch.tell + 0.16 - late) { inp.mx = inp.mz = 0; inp.sprint = false; } }
      const g = RAMP[Math.min(RAMP.length - 1, i + 1)], along = i + angDiff(Math.atan2(P.x, P.z), RAMP[i].a) / (RAMP[1].a - RAMP[0].a), hole = (g.gap || this.holes.has(g.i)) && !RAMP[i].gap; if (hole && along > i + 0.12 + late * 0.4 || g.bar && along > i - 0.1) inp.jump = n % 8 < 4; return inp;
    }
    if (this.phase === 'horn' && this.hornState === 'slap') { if (this.hornT > K.horn.slap - 0.42 + late && hdist(P, this.slapAt) < K.horn.r + 0.8) { const c = this.crown(), dx = c.x - this.slapAt.x, dz = c.z - this.slapAt.z, l = Math.hypot(dx, dz) || 1; run(v(P.x + dx / l * 5, 0, P.z + dz / l * 5)); inp.dodge = this.hornT > K.horn.slap - 0.2 + late * 0.3 && n % 4 < 2; } return inp; }
    if (this.phase === 'horn') { const cover = this.onCrown(3.4, 0, -1.3), c = v(this.crown().x, 0, this.crown().z); void c; if (this.hornState === 'rest') { if (this.atEdge(h)) { if (this.hornT > 0.3 + late) inp.interact = n % 20 < 3; return inp; } return run(this.onCrown(0.4, 0, 5.4)); } const d = hdist(cover, P); if (d > 0.7) { run(cover, d > 3); return inp; } inp.parry = true; return inp; }
    return inp;
  }
  override hash() { const F = this.frame; return [this.pt, this.phase.length, F.L.p.x, F.L.p.y, F.R.p.x, F.chest.z, this.cuts.L, this.cuts.R, this.fallen, this.ruin, this.shafts.length, this.ride?.step ?? -1, this.shake?.t ?? -1]; }
}
