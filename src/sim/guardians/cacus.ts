import type { Input, Solid, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { angDiff, clamp, DT, fwd, hdist, lerp, turn, v, yawOf } from '../math.ts';
import { Being } from './base.ts';
import type { CacusSpec, Carry, Host } from './types.ts';
import { lens } from './cacus/lens.ts';
import { A, box, COUNT, floorAt, IN, PILLARS, SAID, stride, trunk, WOUNDS, type RideId, type Wound } from './cacus/plan.ts';

/** Seconds, metres and wounds. */
export const K = {
  /** Out of the dark at a gallop, and over Dante's head, and round. `wait`: for so long there are only the serpents that run before him; `spring`: from here he leaps, so high and for so long; `fire`: between these the dragon breathes. */ coming: { from: 24, wait: 1.5, spring: 6.6, high: 2.7, secs: 0.95, fire: [36, 13], cry: 1.6 },
  gallop: 15, canter: 11, acc: 17, brake: 26,
  /** One pass: the cry before it, how near he still bends his line (and how fast), how far he goes on after. Half his breadth and a foot under his hooves; `arm`: from here to here out from him, on the side he lets it hang. */
  pass: { tell: 0.95, lock: 8.5, bend: 0.75, over: 9, half: 1.5, dmg: 27, armDmg: 19, arm: [1.1, 4.1], cave: 13 },
  /** He turns on his haunches, and goes up: that is the opening. */ wheel: 0.95, rear: { up: 0.5, down: 1.3, at: 2.3, r: 4.4, dmg: 24 }, pant: 2, stumble: 2.9,
  /** Cuts that open him: each `deep` of them one great wound, and with the third he has the sword. By the hamstring as he goes by, or from under his belly, one is worth `by`. */ deep: 6, by: 4, chip: 0.1,
  /** Hacked at where he is whole, the serpents take the arm that does it. */ coil: { after: 5, tugs: 4, hold: 2.6, dmg: 20, deep: 3 },
  kick: { tell: 0.7, dur: 1.5, reach: 5.4, arc: 0.8, dmg: 25 }, swat: { tell: 0.78, dur: 1.55, reach: 6.2, arc: 1.25, dmg: 18 },
  /** The dragon over his head: a jet of fire, and where he has run, the road burns. */ gout: { tell: 0.85, burn: 1, long: 18, half: 1.05, dmg: 14, turn: 0.36 }, spit: { every: 1.5, warn: 1, r: 2, dmg: 13 },
  fire: { half: 1.35, life: 15, dmg: 7, again: 0.7, most: 4 },
  /** Dante's own cuts, at seven metres' height, with fire along the edge. */ cut: { tell: 0.85, next: 0.68, dur: 1.5, reach: 8.6, arc: 1.15, dmg: 21 }, cleave: { tell: 1, long: 9.4, half: 1.35, dmg: 30, stuck: 1.8, dur: 3.1 },
  /** So many of his blows come to nothing, and he breaks the road. */ foils: 6, doom: 1.35,
  /** But only at the top of that half of it which Dante came by, so that there is a whole street to fall down. Whoever is not there, between `least` and `most`, he takes there: by the serpents of his croup, backwards, as he drove the cattle. `reach`, `wide`: how far they are thrown; `to`: there he stops, coming from the one side or from the other, and what he drags flies on. */ herd: { least: 1, most: 22, reach: 8.2, wide: 4.4, to: [-3, 23] }, /** Down the chute: seconds the road takes to fall, and Dante to go down it; and how long he may think about what comes over him. */ chute: { falls: 2.6, secs: 5, late: 0.95 },
  /** The dark. How long he walks in it; what a pillar does to him. */ lurk: { most: 5, speed: 8 }, stun: 3, sweep: { tell: 1.25, dur: 2.5, wide: 2.3, half: 1.2, dmg: 18 }, rubble: { r: 2.1, warn: 1, dmg: 13 },
  /** He bolts past Dante for the light. `near`: from here a hand has him by the tail. */ bolt: { speed: 10.5, side: 2.5, near: 4.7, ahead: 2.4, behind: 5.2, early: 0.3 },
  answer: 1.8, /** Seconds he is still seen running when all is over. */ gone: 1.5, slip: 12, ride: 13, slide: { secs: 3.7, long: 28 }, ditch: 20, ends: 8, stale: { hint: 24, after: 42, every: 1.1, dmg: 7 },
} as const;
export type Phase = 'sleep' | 'road' | 'blade' | 'cave' | 'roof' | 'won';
export type ActKind = 'come' | 'cry' | 'pass' | 'wheel' | 'rear' | 'pant' | 'stumble' | 'off' | 'kick' | 'swat' | 'gout' | 'cutR' | 'cutL' | 'cleave' | 'herd' | 'doom' | 'lurk' | 'stun' | 'sweep' | 'bolt' | 'coil' | 'walk';
/** What he is doing. */
export interface Act { kind: ActKind; t: number; dur: number; hit: boolean; got: 'hit' | 'miss' | 'parried' | 'blocked' | null; /** Where it is meant for. */ to: V3; /** Which arm, which way round, or which way the fire goes: -1 or 1. 0: neither. */ side: number; /** Blows still to come after this. */ more: ActKind[]; roll: number; /** Metres gone in a run, or the way the fire looks. */ far: number; /** Cut as he went by. */ cut: boolean }
export interface Beat { dur: number; ask?: 'attack' | 'interact' | 'jump' | 'dodge'; cue: string; hint?: string; /** So many presses, each a whole blow. */ n?: number }
export const RIDES: Record<RideId, Beat[]> = {
  // The third deep cut. The serpents close on the blade, and it stays with him.
  theft: [{ dur: 0.75, cue: 'bitten' }, { dur: 0.7, ask: 'attack', cue: 'pull', hint: '{attack} Pull it out' }, { dur: 0.75, ask: 'attack', cue: 'drag', hint: '{attack} Pull' }, { dur: 0.8, ask: 'dodge', cue: 'let', hint: '{dodge} Let go' }, { dur: 3.5, cue: 'look' }],
  haul: [{ dur: 0.6, cue: 'caught' }, { dur: 30, cue: 'drags' }, { dur: 0.85, cue: 'thrown' }, { dur: 0.85, cue: 'stamp' }],
  tip: [{ dur: 1.3, cue: 'breaks' }, { dur: 1.7, cue: 'slides' }, { dur: 1.15, ask: 'dodge', cue: 'slab', hint: '{dodge} Aside' }, { dur: 1.1, cue: 'chute' }, { dur: 1.1, ask: 'jump', cue: 'leaps', hint: '{jump} Jump' }],
  sky: [{ dur: 1, cue: 'dive' }, { dur: 4, cue: 'light' }],
  back: [{ dur: 0.95, cue: 'catch' }, { dur: 1.1, ask: 'interact', cue: 'haul', hint: '{interact} Up' }, { dur: 1, ask: 'attack', cue: 'tear', hint: '{attack} Tear them off' }, { dur: 1.1, ask: 'interact', cue: 'climb', hint: '{interact} On' }, { dur: 1.05, ask: 'dodge', cue: 'duck', hint: '{dodge} Down' }, { dur: 1, ask: 'interact', cue: 'horns', hint: '{interact} By the horns' }, { dur: 1.5, ask: 'attack', cue: 'snakes', hint: '{attack} Turn its head' }, { dur: 1.7, ask: 'attack', cue: 'ahead', hint: '{attack} Burn the road' }, { dur: 1.7, ask: 'attack', cue: 'him', hint: '{attack} Burn him' }],
  end: [{ dur: 0.8, cue: 'reach' }, { dur: 1.15, ask: 'interact', cue: 'sword', hint: '{interact} It is yours' }, { dur: 1.25, ask: 'attack', cue: 'drive', hint: '{attack} Drive it in' }, { dur: 12, cue: 'falter' }, { dur: K.slide.secs, cue: 'fall' }, { dur: 1.2, cue: 'rolls' }, { dur: 1.5, ask: 'interact', cue: 'club', hint: '{interact} The mace of Hercules' }, { dur: 0.62, ask: 'attack', cue: 'blow', hint: '{attack}', n: COUNT }, { dur: 4.2, cue: 'on' }],
  after: [{ dur: 1.7, cue: 'bite' }, { dur: 2.3, cue: 'burns' }, { dur: 2.2, cue: 'ash' }, { dur: 2.6, cue: 'again' }, { dur: 5.2, cue: 'gone' }],
};
/** Seconds each of the ten takes: he leans longer into every one. */
export const BLOW = (n: number) => 0.52 + 0.035 * n;
/** When, with the steel in him, Dante throws himself aside on it: once, and again. */ export const HAUL = [0.42, 1.35] as const;
/** When, in `on`, the blows go on that he does not feel. */ export const DEAF = [0.45, 1.05, 1.62, 2.2, 2.8, 3.45];
/** What Dante's hands are on at each step: metres forward, to his right, and up, on him as he stands. */
const SEAT = { back: [[-2.5, 0.1, 4.55], [-2.05, 0.2, 4.95], [-1.35, 0.15, 4.95], [-0.45, 0, 4.92], [-0.2, 0, 4.9], [0.1, 0, 4.92], [0.1, 0, 4.92], [0.1, 0, 4.92], [0.12, 0, 4.92]], end: [[0.2, 0.42, 4.95], [0.3, 0.5, 4.97], [0.4, 0.12, 5.05], [0.35, 0.2, 5]] } as const;
const smooth = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
const ahead = (p: V3, yaw: number, f: number, x = 0, y = 0) => { const c = Math.cos(yaw), s = Math.sin(yaw); return v(p.x + x * c - f * s, p.y + y, p.z - x * s - f * c); };
/** What he does near by, and with the sword, in turn. */
const NEAR: ActKind[][] = [['swat'], ['gout'], ['swat', 'kick'], ['off']], BLADE: ActKind[][] = [['cutR', 'cutL'], ['cry'], ['cleave'], ['cutL', 'cleave'], ['gout'], ['cry'], ['cutR', 'cutL', 'cleave']], DARK: ActKind[][] = [['lurk'], ['lurk'], ['sweep']];
const HALF = A.road.half, W = HALF - 1.9, /** How far out a man gets before the serpents at the end of the road have him. */ ENDS = A.road.long - 1.2;

/** "And I beheld a Centaur full of rage / Come crying out: Where is, where is the scoffer?" (25.17-18). A thief: whatever he takes from you, he fights you with. */
export class Cacus extends Being<CacusSpec> {
  phase: Phase = 'sleep'; pt = 0;
  /** In the fight's frame. */ p: V3 = v(0, 0, -K.coming.from); yaw = Math.PI; speed = 0; /** How far through a stride he is, 0 to 1, counted on; on which lead he goes. */ step = 0; lead = -1; /** 0 on four feet to 1 upright. */ rear = 0; private rearV = 0; /** 0 to 1: thrown on his left side. */ down = 0; /** Metres over the ground, in a leap. */ leap = 0; /** Radians a second he turns by, smoothed. */ bend = 0;
  act: Act | null = null; ride: { id: RideId; step: number; t: number; go: boolean; wait: number; from: V3; n: number; /** Seconds since it began. */ age: number; at: V3; yaw: number; /** The side with more room to see from. */ side: number } | null = null;
  wounds: Record<Wound, number> = { thigh: 0, ribs: 0, flank: 0, burnt: 0, shoulder: 0, head: 0 };
  /** The sword is his. */ bare = false; /** It is out of his flank and in his hand, and how it burns, 0 to 1. */ armed = false; blaze = 0; /** Driven back into him. */ lodged = false;
  /** Fire on his track. */ fires: { x: number; z0: number; z1: number; t: number; life: number }[] = []; /** The dragon's fire now: 0 to 1, from the mouth, the way it goes in the fight's frame (yaw) and up. */ breath = { k: 0, yaw: 0, up: 0, glow: 0 };
  /** Prints in the wet, with the toes the wrong way. */ prints: { p: V3; yaw: number; t: number; side: number }[] = [];
  /** 0 to 1: how far the road has tipped; how thick the smoke is; how far the roof is gone. */ tip = 0; smoke = 0; sky = 0; pillars = PILLARS.map(() => -1);
  /** The dead wood: where it stands in the rock, and whether Dante has it. */ club: { p: V3; yaw: number; held: boolean } | null = null; /** Blows he has felt, and all there were. */ count = 0; blows = 0; /** How tight the serpents have him, 0 to 1. */ bound = 0; /** One of them goes in at the neck, 0 to 1; he burns; he is ash. */ fang = 0; burning = 0; ash = 0;
  /** Deep cuts so far, and what counts towards the next. */ deep = 0; wear = 0; foiled = 0;
  private lull = 0.5; private n = 0; private glance = 0; private told = new Set<string>(); private was = v(); private vel = v(); private spat = 0; private burnt = 0; private track: Cacus['fires'][number] | null = null; private near = 0; private asked = 0; private missed = 0; heading = -1; private wheeling = 0; private gone = 0; private foot = 0; private sayRide = -1; private drove = 0; /** Seconds since the last pillar fell, or since the hill came off. */ private stale = 0; private bitten = 0;
  /** Seconds since Dante last did him any harm. */ private spared = 0;
  /** What he stands on, fore and hind: nobody stands in under him while he stands himself. */ private legs: Solid[]; private on0: V3 | null = null; private owed = v(); private owedV = v(); private owedYaw = 0; private onYaw = 0; private pace0 = v(); private sat = false; private setting: { to: V3; yaw: number; t: number; v: V3 } | null = null;
  constructor(s: CacusSpec) { super(s); this.legs = [0, 1].map(i => ({ ...box(`${s.id}.${i ? 'hind' : 'fore'}`, v(0, -500, 0), 0.92, 2.3, 1.2), skin: 'none' as const })); this.solids = this.build(); }

  get carry(): Carry | null { const R = this.ride; if (R) { const B = RIDES[R.id][R.step] ?? RIDES[R.id].at(-1)!; return { id: `${R.id}-${B.cue}`, t: R.t, dur: this.long(R, B), waits: !R.go }; } if (this.setting) return { id: 'cast', t: this.setting.t, dur: 0.3, waits: false }; return this.act?.kind === 'coil' ? { id: 'coil', t: this.act.t, dur: K.coil.hold, waits: true } : null; }
  private long(R: NonNullable<Cacus['ride']>, B: Beat) { return B.n ? BLOW(R.n) : B.dur; }
  /** Is he open? A blow now goes in. */
  get tender() { const a = this.act; return !!a && (a.kind === 'rear' && a.t > 0.2 || a.kind === 'pant' || a.kind === 'stumble' || a.kind === 'stun' || a.kind === 'cleave' && a.hit && a.got !== 'hit' && a.t < K.cleave.tell + K.cleave.stuck || (a.kind === 'swat' || a.kind === 'kick') && a.hit && a.got !== 'hit' && a.got !== 'blocked'); }

  // --- frames ----
  world(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw); return v(p.x + q.x * c + q.z * s, p.y + q.y, p.z - q.x * s + q.z * c); }
  mine(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw), x = q.x - p.x, z = q.z - p.z; return v(x * c - z * s, q.y - p.y, x * s + z * c); }
  private dir(x: number, z: number) { const { yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw); return { x: x * c + z * s, z: -x * s + z * c }; }
  private solid(id: string, c: V3, hx: number, hy: number, hz: number): Solid { return box(`${this.spec.id}.${id}`, this.world(c), hx, hy, hz, this.spec.yaw); }
  private build(): Solid[] {
    const out: Solid[] = [...this.legs], R = A.road, C = A.cave, n = 26, d = 2 * R.long / n, fell = this.tip >= 1;
    for (let i = 0; i < n; i++) { const z = -R.long + (i + 0.5) * d; if (!fell || z < 0) out.push(this.solid(`road${i}`, v(0, -R.thick / 2, z), HALF, R.thick / 2, d / 2)); }
    /* In a level's own ditch the dike has sides, and a foot. */ const D = this.spec.ditch; if (D) for (const [z0, z1] of fell ? [[-R.long, 0]] : [[-R.long, 0], [0, R.long]]) { const z = (z0 + z1) / 2, l = (z1 - z0) / 2; out.push(this.solid(`core${z0}`, v(0, -(D.deep + 1 + R.thick) / 2, z), HALF, (D.deep + 1 - R.thick) / 2, l), this.solid(`foot${z0}`, v(0, 1 - D.deep, z), HALF + 2.6, 2, l)); }
    if (fell) {
      const m = 172, w = C.foot / m; /* No step of it is more than a man takes without lifting his foot. */ for (let i = 0; i < m; i++) { const z = (i + 0.5) * w; out.push(this.solid(`way${i}`, v(0, floorAt(z, 1) - 1, z), HALF, 1, w / 2)); }
      const y = -C.deep, mid = (C.from + C.to) / 2; out.push(this.solid('floor', v(0, y - 1.5, mid + 1), C.half + 2, 1.5, (C.to - C.from) / 2 + 3), this.solid('back', v(0, y + 7, C.to + 1), C.half + 2, 8, 1)); /* Over the door there is rock, up to where the road was. */ out.push(this.solid('lintel', v(0, (y + C.sky) / 2, C.from + 0.6), HALF + 1.6, -(y + C.sky) / 2, 0.6)); for (const s of [-1, 1]) out.push(this.solid(`side${s}`, v(s * (C.half + 1), y + 7, mid), 1, 8, (C.to - C.from) / 2 + 2), this.solid(`jamb${s}`, v(s * (HALF + 7.5), y + 7, C.from - 1), 7.5, 8, 1), this.solid(`cheek${s}`, v(s * (HALF + 1.3), y / 2 - 0.7, C.from / 2), 1.3, C.deep / 2 + 0.7, C.from / 2));
      if (this.phase === 'cave' || this.phase === 'roof') out.push(this.solid('choke', v(0, y + 6, C.from + 0.5), HALF, 9, 1));
      PILLARS.forEach((p, i) => { if (this.pillars[i] < 0) out.push(this.solid(p.id, v(p.p.x, y + 6, p.p.z), A.pillar.r * 0.86, 6.5, A.pillar.r * 0.86)); });
    }
    return out;
  }
  private renew(h: Host) { this.solids = this.build(); h.rebuild(); }
  private hint(h: Host, key: string, text: string) { if (!this.told.has(key)) { this.told.add(key); h.say('hint', text); } }
  /** The ground under him. */ floor(z: number) { return floorAt(z, this.tip); }
  /** How his trunk lies this tick: its lift, and how far his nose is up. */
  get trunk() { const g = trunk(this.step, this.speed), k = 1 - smooth(this.rear * 3), s = 1.7, slope = Math.atan2(this.floor(this.p.z - Math.cos(this.yaw) * s) - this.floor(this.p.z + Math.cos(this.yaw) * s), 2 * s); return { y: g.y * k + this.leap, pitch: g.pitch * k, slope: slope * (1 - this.down), rear: this.rear * 0.92 }; }
  /** A place on him: `f` metres forward, `r` to his right, `y` up as he stands, brought to where it is now. */
  on(f: number, r: number, y: number): V3 {
    const T = this.trunk, h = A.body.hip, a = T.rear, c = Math.cos(a), s = Math.sin(a); let F = h.f + (f - h.f) * c - (y - h.y) * s, Y = h.y - 0.55 * this.rear + (f - h.f) * s + (y - h.y) * c; const b = T.pitch + T.slope, cb = Math.cos(b), sb = Math.sin(b), F2 = F * cb - (Y - 4.2) * sb; Y = 4.2 + F * sb + (Y - 4.2) * cb + T.y; F = F2;
    if (this.down > 0) { const q = this.down * 1.5, cq = Math.cos(q), sq = Math.sin(q), y0 = lerp(3.75, 1.2, smooth(this.down)); const x = r * cq - (Y - 3.75) * sq; Y = y0 + r * sq + (Y - 3.75) * cq; r = x; }
    return ahead(this.p, this.yaw, F, r, Y);
  }
  /** How far his neck has been laid open with the blade that is in it: two hauls, and it stays so. */ get tore() { const R = this.ride; if (!R || R.id !== 'end' && R.id !== 'after') return 0; if (R.id === 'after') return R.step < 3 ? 1 : 0; return R.step < 3 ? 0 : R.step > 3 ? 1 : 0.5 * smooth((R.t - HAUL[0]) / 0.3) + 0.5 * smooth((R.t - HAUL[1]) / 0.36); }
  /** Where his head is. */ get head() { return this.on(1.95, 0, 6.6); } /** And the dragon's, over it. */ get maw() { return this.on(2.3, 0, 8); }
  /** Where a place is from him: `z` metres ahead, `x` to his right. */
  private rel(q: V3) { const f = fwd(this.yaw), x = q.x - this.p.x, z = q.z - this.p.z; return { z: x * f.x + z * f.z, x: x * -f.z + z * f.x }; }

  // --- a tick ----
  /** Where he stood a tick ago: only for whoever draws him, and Dante on him, between two ticks. */ readonly past = { p: v(0, 0, -K.coming.from), yaw: Math.PI };
  tick(h: Host, inp: Input) { this.past.p.x = this.p.x; this.past.p.y = this.p.y; this.past.p.z = this.p.z; this.past.yaw = this.yaw;
    this.pt += DT; h.rouse(); void inp; const P = this.mine(h.player.p); this.vel = v((P.x - this.was.x) / DT, 0, (P.z - this.was.z) / DT); if (Math.hypot(this.vel.x, this.vel.z) > 14) this.vel = v(); this.was = P; const yaw0 = this.yaw;
    if (this.phase === 'sleep') { this.go(h, 'road'); /* As far off as the dike lets him be. */ this.p.z = this.past.p.z = clamp(P.z - 66, 5 - A.road.long, -K.coming.from); this.begin('come', { dur: 99 }); h.say('objective', SAID.name.text); h.cue('comes', this.world(this.p)); }
    if (!this.sat || h.player.state === 'dead') this.on0 = null; this.sat = false; if (h.player.state === 'dead') this.setting = null; if (this.setting) this.sets(h, this.setting);
    this.asked = h.pressed('interact') ? K.bolt.early : this.asked - DT; this.spared = this.ride ? 0 : this.spared + DT; this.breath.k = Math.max(0, this.breath.k - DT * 4); let up = 0;
    if (this.ride) up = this.riding(h) ?? 0;
    else if (this.phase !== 'won') { this.feel(h, P); this.stifles(h); if (!this.ride) { if (this.act) this.doing(h, P, this.act); else if ((this.lull -= DT) <= 0) this.choose(h, P); else { this.speed = Math.max(0, this.speed - K.brake * DT); this.face(P, 1.8); } } up = this.lift(); }
    else if (this.pt < K.gone) { /* He runs on till the smoke has him. */ const f = fwd(this.yaw); this.p.x += f.x * this.speed * DT; this.p.z += f.z * this.speed * DT; }
    // His weight goes up and comes down as a weight does.
    { const w = up > this.rear ? 7.5 : 11, d = this.rear - up, a = (this.rearV + w * d) * DT, e = Math.exp(-w * DT); this.rearV = (this.rearV - w * a) * e; this.rear = Math.max(0, up + (d + a) * e); }
    this.step += this.speed * DT / stride(this.speed); this.bend += (angDiff(this.yaw, yaw0) / DT - this.bend) * (1 - Math.exp(-9 * DT)); if (Math.abs(this.bend) > 0.35 && this.speed > 4) this.lead = this.bend > 0 ? -1 : 1; this.p.y = this.floor(this.p.z) * (this.ride?.id === 'tip' ? 1 : 1);
    this.treads(h); this.burns(h, P); this.ditch(h, P); this.dims(); this.place(h); this.camera = lens(this, h.player.p);
  }
  private go(h: Host, p: Phase) {
    this.phase = p; this.to(p); this.pt = 0; this.act = null; this.lull = 0.4; this.glance = this.spared = this.foiled = this.near = this.n = this.missed = this.stale = 0; h.flag(`${this.spec.id}.${p}`); h.cue(`phase-${p}`, this.world(this.p)); this.renew(h);
  }
  private begin(kind: ActKind, o: Partial<Act> = {}): Act { return this.act = { kind, t: 0, dur: 0, hit: false, got: null, to: v(), side: 0, more: [], roll: 0, far: 0, cut: false, ...o }; }
  private done(lull = 0.3) { this.act = null; this.lull = lull; }
  private face(q: V3, rate: number) { this.yaw = turn(this.yaw, yawOf(q.x - this.p.x, q.z - this.p.z), rate * DT); }
  /** How high he means to be, 0 to 1. */
  private lift() { const a = this.act; if (!a) return 0; if (a.kind === 'rear') return a.t < K.rear.down - 0.14 ? 1 : 0; if (a.kind === 'cry') return a.t < K.pass.tell * 0.55 ? 0.42 : 0; if (a.kind === 'doom') return a.t < K.doom - 0.16 ? 1.08 : 0; if (a.kind === 'come') return a.side === 1 && a.t - a.roll < 0.3 ? 0.5 : this.speed < 1 && a.t - a.far < 1.05 && a.far > 0 ? 1 : 0; if (a.kind === 'cleave') return !a.hit && a.t > 0.25 && a.t < K.cleave.tell - 0.12 ? 0.5 : 0; if (a.kind === 'kick') return Math.abs(a.t - K.kick.tell) < 0.2 ? -0.32 : 0; return a.kind === 'wheel' ? 0.3 * Math.sin(Math.min(1, a.t / K.wheel) * Math.PI) : 0; }
  /** Forward, on the road or in the hall. True if its edge has stopped him. */
  private move(most: number, acc: number = K.acc) {
    this.speed = most > this.speed ? Math.min(most, this.speed + acc * DT) : Math.max(most, this.speed - K.brake * DT); const f = fwd(this.yaw), x = this.p.x + f.x * this.speed * DT, z = this.p.z + f.z * this.speed * DT, [wx, z0, z1] = this.phase === 'cave' || this.phase === 'roof' ? [A.cave.half - 2.6, IN + 29.5, A.cave.to - 4] : [W, -A.road.long + 3, A.road.long - 3]; this.p.x = clamp(x, -wx, wx); this.p.z = this.act?.kind === 'come' ? z : clamp(z, z0, z1); return z < z0 || z > z1 || (this.phase === 'cave' || this.phase === 'roof') && Math.abs(x) > wx;
  }
  /** His legs are in the way of feet while he stands. */
  private place(h: Host) { const a = this.act, still = !this.ride && this.phase !== 'won' && this.speed < 1.5 && this.down === 0 && a?.kind !== 'coil' && a?.kind !== 'kick', B = A.body; void B; this.legs.forEach((s, i) => { const up = still && !(i === 0 && this.rear > 0.12), q = ahead(this.p, this.yaw, i ? -1.35 : 1.15); h.move(s, this.world(v(q.x, up ? this.p.y + 2.3 : -500, q.z)), this.yaw + this.spec.yaw); }); }
  /** What of his feet is heard and what is left on the ground. */
  private treads(h: Host) {
    if (this.speed < 1) return; const beats = this.speed > 5 ? [0, 0.11, 0.32, 0.46] : [0, 0.25, 0.5, 0.75], u = this.step % 1, was = this.foot; this.foot = u; for (const [i, b] of beats.entries()) if (was <= b && u > b || was > u && (b >= was || b < u)) { h.cue('hoof', this.world(this.p), this.speed > 5 ? 1 : 0.4); if (this.phase === 'cave' && this.ride === null) { const s = i % 2 ? 1 : -1; this.prints.push({ p: ahead(this.p, this.yaw, i < 2 ? A.body.hind : A.body.fore, s * 0.55), yaw: this.yaw + Math.PI, t: 0, side: s }); if (this.prints.length > 48) this.prints.shift(); } }
    for (const q of this.prints) q.t += DT;
  }
  private dims() { const to = this.phase === 'cave' ? this.ride?.id === 'sky' ? 0.25 : 1 : this.phase === 'roof' ? 0.12 : 0; this.smoke += (to - this.smoke) * (1 - Math.exp(-DT * (to < this.smoke ? 1.2 : 0.7))); this.blaze += ((this.armed && !this.lodged && this.ride?.id !== 'end' ? 1 : 0) - this.blaze) * (1 - Math.exp(-DT * 3)); this.pillars.forEach((t, i) => { if (t >= 0) this.pillars[i] = t + DT; }); const g = this.act, mouth = g?.kind === 'gout' && g.t < K.gout.tell || g?.kind === 'sweep' && g.t < K.sweep.tell || g?.kind === 'cry' ? 1 : 0; this.breath.glow += (Math.max(mouth, this.breath.k) - this.breath.glow) * (1 - Math.exp(-DT * 6)); }

  // --- what is done to him ----
  private feel(h: Host, P: V3) {
    const b = h.blow, a = this.act; if (!b || this.setting || !a && this.lull > 90) return; const q = this.rel(this.mine(b.p)); if (Math.abs(q.x) > 2.4 || Math.abs(q.z) > 4) return; const n = b.heavy ? 2 : 1, me = this.rel(P);
    // As he goes by: at the hamstring, or up into him from between his hooves.
    if (a?.kind === 'pass' && this.phase === 'road') { if (a.cut || a.got === 'hit' || me.z > 1.6) return; a.cut = true; this.spared = 0; this.wounds.thigh = 1; h.cue(Math.abs(me.x) < 1.2 ? 'belly' : 'hamstring', b.p); h.addIre(10); this.takes(h, K.by, P); return; }
    if (!this.tender) { h.cue('glance', b.p); if (this.bare || this.phase !== 'road' || this.speed > 4) return; if ((this.glance += n) >= K.coil.after) { this.glance = 0; this.begin('coil', { dur: K.coil.hold, far: 0, to: { ...P }, side: me.x < 0 ? -1 : 1 }); h.cue('coil', h.player.p); h.say('hint', '{attack} Tear loose'); } return; }
    this.spared = 0; this.glance = 0; h.addIre(3); h.cue(this.bare ? 'fist' : 'cut', b.p, n / 2);
    if (!this.bare) { this.takes(h, n, P); return; } if (this.phase === 'blade') this.foiled += n * 0.18; else if (this.phase === 'cave') { this.wear += n; this.wounds.head = Math.min(0.3, this.wear * 0.02); }
  }
  private takes(h: Host, n: number, P: V3) {
    this.wear += n; const D = K.deep; this.wounds.ribs = clamp(this.wear / (3 * D), 0, 1); const to = Math.min(3, Math.floor(this.wear / D)); if (to <= this.deep) return; this.deep = to; h.cue('deep', this.world(this.on(-0.9, this.rel(P).x < 0 ? -1 : 1, 3.7)), to);
    if (to === 3) { this.wounds.flank = 1; this.fires.forEach(f => { f.life = Math.min(f.life, f.t + 2); }); this.start(h, 'theft', P); }
  }
  /** Hurts him, and throws him. */
  private wound(h: Host, dmg: number, from: V3, push: number, up = 0.5): boolean {
    const P = h.player, hp = P.hp; if (h.untouchable || this.ride) return false; h.hurt(dmg, this.world(from)); if (P.hp >= hp) return false;
    if (P.hp > 0 && P.state !== 'dead' && push > 0) { const q = this.mine(P.p); let x = q.x - from.x, z = q.z - from.z; const l = Math.hypot(x, z) || 1; x /= l; z /= l; if (this.tip < 1) { const e = clamp(Math.abs(q.x) / 5, 0, 1); /* Not into the ditch: that he does to himself. */ if (Math.sign(x) === Math.sign(q.x)) x *= 1 - e; if (Math.abs(q.x) > 3.5) x = -Math.sign(q.x) * 0.25; } const d = this.dir(x, z); h.fling(d.x * push, push * up, d.z * push); } return true;
  }
  /** Off the side of the road. The serpents have him, and he has himself out of them again, with what they leave him. */
  private ditch(h: Host, P: V3) {
    if (this.ride || h.player.state === 'dead' || this.phase === 'cave' || this.phase === 'roof' || this.phase === 'won') return;
    // The way back is shut, and the way on: what lives in the ditches stands up at both ends of the road.
    this.drove -= DT; if (Math.abs(P.z) > ENDS && this.drove <= 0 && !this.setting) { this.drove = 1.2; const d = this.dir(0, -Math.sign(P.z) * 7.5); h.cue('driven', h.player.p); h.hurt(K.ends, null); if (h.player.hp > 0) h.fling(d.x, 3.4, d.z); return; }
    if (Math.abs(P.x) < HALF || P.y > -2.6) return; const s = Math.sign(P.x); h.cue('ditch', h.player.p); h.hurt(K.ditch, null); if (h.player.hp <= 0) return; const d = this.dir(-s * 6.4, 0); h.fling(d.x, 11.6, d.z);
  }
  /** What burns on the road burns whoever stands in it. */
  private burns(h: Host, P: V3) {
    this.burnt -= DT; for (const f of this.fires) f.t += DT; if (this.fires.some(f => f.t > f.life)) this.fires = this.fires.filter(f => f.t <= f.life); if (this.burnt > 0 || this.ride || h.untouchable || P.y > 1.1 || h.player.state === 'dead') return;
    for (const f of this.fires) if (Math.abs(P.x - f.x) < K.fire.half - 0.1 && P.z > Math.min(f.z0, f.z1) - 0.4 && P.z < Math.max(f.z0, f.z1) + 0.4 && f.t < f.life - 0.6) { this.burnt = K.fire.again; h.cue('seared', h.player.p); h.hurt(K.fire.dmg, null); return; }
  }
  /** Lays fire where he has just been. The longer nobody has harmed him, the longer it burns. */
  private lays(h: Host) { const z = this.p.z - fwd(this.yaw).z * 3.4; if (!this.track) { this.track = { x: this.p.x, z0: z, z1: z, t: 0, life: K.fire.life + Math.min(40, this.spared * 1.2) }; this.fires.push(this.track); if (this.fires.length > K.fire.most + (this.spared > 25 ? 2 : 0)) this.fires.shift(); h.cue('lays-fire', this.world(this.p)); } this.track.z1 = z; this.breath.k = 1; this.breath.yaw = this.yaw + Math.PI; this.breath.up = -1.05; }

  // --- what he does next ----
  private choose(h: Host, P: V3) {
    const d = hdist(P, this.p), q = this.rel(P); this.speed = 0; this.track = null; this.n++;
    if (this.phase === 'road') {
      if (d > 17) { this.cries(h, P); return; } if (q.z < -0.5 && d < 6) { this.kicks(h); return; } const set = NEAR[this.near++ % NEAR.length]; if (set[0] === 'off' || d > 9 && set[0] !== 'gout') { this.near = 0; this.offs(h, P); return; } this.does(h, set[0], set.slice(1), P); return;
    }
    if (this.phase === 'blade') { if (this.foiled >= K.foils || this.pt > 42) { if (P.z < K.herd.least || P.z > K.herd.most) { this.begin('herd', { dur: 99, roll: h.rand() }); h.cue('scream', this.world(this.head)); return; } this.begin('doom', { dur: K.doom }); h.cue('doom-tell', this.world(this.head)); return; } if (q.z < -0.5 && d < 6) { this.kicks(h); return; } const set = BLADE[this.near % BLADE.length]; if (set[0] === 'cry') { this.near++; if (d < 17) { this.offs(h, P); return; } this.cries(h, P); return; } if (d > 9.5 && set[0] !== 'gout') { this.begin('walk', { dur: 2.5, roll: h.rand() }); return; } this.near++; this.does(h, set[0], set.slice(1), P); return; }
    if (this.phase === 'cave') { const set = DARK[this.near++ % DARK.length]; if (d < 8 && this.near % 2) { this.does(h, this.near % 4 === 1 ? 'cutR' : 'cutL', this.near % 3 ? [] : ['cleave'], P); return; } if (set[0] === 'sweep') { const to = yawOf(P.x - this.p.x, P.z - this.p.z), s = h.rand() < 0.5 ? -1 : 1; this.begin('sweep', { dur: K.sweep.tell + K.sweep.dur, side: s, far: to - s * K.sweep.wide / 2, roll: h.rand() }); h.cue('sweep-tell', this.world(this.maw)); this.hint(h, 'sweep', 'Behind a pillar'); return; } this.lurks(h, P); return; }
    if (this.phase === 'roof') { if (this.p.z < IN + 50) { this.lurks(h, P, true); return; } this.cries(h, P); }
  }
  private does(h: Host, k: ActKind, more: ActKind[], P: V3) { const s = k === 'cutR' ? 1 : k === 'cutL' ? -1 : this.rel(P).x < 0 ? -1 : 1; this.speed = Math.min(this.speed, 2); this.begin(k, { more, side: s, to: { ...P }, roll: h.rand(), far: yawOf(P.x - this.p.x, P.z - this.p.z), dur: k === 'swat' ? K.swat.dur : k === 'cleave' ? K.cleave.dur : k === 'gout' ? K.gout.tell + K.gout.burn + 0.3 : K.cut.dur }); h.cue(`${k}-tell`, this.world(k === 'gout' ? this.maw : this.head)); if (k === 'gout') this.hint(h, 'gout', 'The dragon'); if (k === 'cutR') this.hint(h, 'blade', 'Your own cuts. {parry}'); if (k === 'cleave') this.hint(h, 'cleave', 'Aside'); }
  private kicks(h: Host) { this.begin('kick', { dur: K.kick.dur, roll: h.rand() }); h.cue('kick-tell', this.world(this.p)); }
  /** Before a pass he goes up a little and screams for the scoffer. */
  private cries(h: Host, P: V3) { const x = this.rel(P).x, arm = this.phase !== 'roof' && (this.phase === 'blade' || this.missed++ % 2 === 1); this.begin('cry', { dur: K.pass.tell, side: arm ? (h.rand() < 0.5 ? -1 : 1) : 0, to: { ...P }, roll: h.rand() }); void x; h.cue('charge-tell', this.world(this.head)); }
  /** Off, to have room for the next. Where there is no other way it is past Dante. */
  private offs(h: Host, P: V3) { const L = A.road.long - 5, own = this.p.z >= P.z ? 1 : -1, room = (s: number) => s > 0 ? L - P.z : P.z + L, s = room(own) > 23 ? own : -own, x = clamp(P.x > 0 ? P.x - 6.4 : P.x + 6.4, -W, W); this.begin('off', { dur: 7, to: v(s === own ? this.p.x * 0.5 : x, 0, clamp(P.z + s * 28, -L, L)), roll: h.rand() }); this.spat = 0.5; h.cue('off', this.world(this.p)); }
  /** In the smoke, to where nobody looks for him. He leaves prints, and they point where he has come from. */
  private lurks(h: Host, P: V3, far = false) {
    let to = v(0, 0, IN + 58), b = -99; const y = -A.cave.deep; for (let i = 0; i < 9; i++) { const q = v([-14, 0, 14][i % 3], y, IN + (far ? 58 : [33, 46, 60][Math.floor(i / 3)])), d = hdist(q, P), j = this.pillarOn(q, P, 3), c = far || j < 0 ? 0 : hdist(PILLARS[j].p, q) < 9 ? -12 : 3, k = Math.min(d, 26) + c - (hdist(q, this.p) < 7 ? 9 : 0) - (d < 13 ? 20 : 0) - this.passes(this.p, q, P) + h.rand() * 5; if (k > b) { b = k; to = q; } }
    this.begin('lurk', { dur: K.lurk.most, to, roll: h.rand() }); h.cue('lurk', this.world(this.p)); if (!far) this.hint(h, 'prints', 'His prints lie');
  }
  private passes(a: V3, b: V3, P: V3) { const u = clamp(((P.x - a.x) * (b.x - a.x) + (P.z - a.z) * (b.z - a.z)) / (hdist(a, b) ** 2 || 1), 0, 1), d = hdist(mix(a, b, u), P); return d < 5 ? 12 - d * 2 : 0; }
  /** Is there a pillar between two places? */
  private shut(a: V3, b: V3) { return this.pillarOn(a, b, 1.9) >= 0; }
  private pillarOn(a: V3, b: V3, w: number) { const l = hdist(a, b) || 1, x = (b.x - a.x) / l, z = (b.z - a.z) / l; let best = -1, n = l + 0.5; PILLARS.forEach((p, i) => { if (this.pillars[i] >= 0) return; const q = p.p.x - a.x, r = p.p.z - a.z, f = q * x + r * z; if (f > 0 && f < n && Math.abs(q * -z + r * x) < w) { best = i; n = f; } }); return best; }

  // --- doing it ----
  private doing(h: Host, P: V3, a: Act) {
    a.t += DT; const q = this.rel(P), d = hdist(P, this.p), slow = () => { this.move(0); };
    switch (a.kind) {
      case 'come': {
        // First what runs before him; then his feet; then the fire over them, and all of him over Dante's head. Then he stands in the way back, and screams. `side`: 0 on the way, 1 in the air, 2 down.
        const C = K.coming; if (a.t < C.wait) { this.speed = 0; return; }
        if (a.side === 0) { this.yaw = turn(this.yaw, yawOf(P.x * 0.9 - this.p.x, P.z - this.p.z), 1.2 * DT); this.move(K.gallop); if (d < C.fire[0] && d > C.fire[1]) { const B = this.breath; if (B.k === 0) h.cue('gout', this.world(this.maw)); B.k = 1; B.yaw = this.yaw + 0.22 * Math.sin(a.t * 5); B.up = lerp(0.12, -0.1, (d - C.fire[1]) / 22); } if (q.z < C.spring) { a.side = 1; a.roll = a.t; h.cue('charge', this.world(this.p)); } return; }
        if (a.side === 1) { this.move(K.gallop); const u = (a.t - a.roll) / C.secs; this.leap = C.high * Math.max(0, Math.sin(Math.min(1, u) * Math.PI)); if (u >= 1) { this.leap = 0; a.side = 2; h.cue('stamp', this.world(this.p), 1); } return; }
        if (a.far === 0) { this.move(0); this.p.z = clamp(this.p.z, -A.road.long + 5, A.road.long - 5); if (this.speed < 3) this.face(P, 3.6); if (this.speed <= 0 && Math.abs(angDiff(yawOf(P.x - this.p.x, P.z - this.p.z), this.yaw)) < 0.3) { a.far = a.t; h.cue('scream', this.world(this.head)); h.say('objective', SAID.comes.text); } return; }
        this.face(P, 1.5); this.speed = 0; { const u = a.t - a.far; /* And the thing on his shoulders screams fire, straight up. */ if (u > 0.3 && u < 1.15) { this.breath.k = 1; this.breath.yaw = this.yaw; this.breath.up = 0.95 - 0.35 * u; } } if (a.t - a.far > C.cry) this.begin('walk', { dur: 2, roll: h.rand() }); return;
      }
      case 'walk': this.face(P, 2.2); this.move(d > 8.6 ? 6 : 1.5); if (d < 9.2 || a.t > a.dur) this.done(0); return;
      case 'cry': this.speed = 0; this.face(P, a.t < 0.6 ? 3 : 1.4); if (a.t >= a.dur) { const s = a.side; if (this.phase === 'roof') { const e = P.x > 2 ? -1 : P.x < -2 ? 1 : s || 1; this.begin('bolt', { side: e, to: v(clamp(P.x + e * K.bolt.side, -12, 12), 0, P.z), roll: h.rand() }); this.hint(h, 'bolt', '{interact} By the tail'); } else { this.begin('pass', { side: s, roll: h.rand(), to: { ...P } }); if (s && !this.bare) this.hint(h, 'arm', 'Mind his arm'); else if (!this.bare) this.hint(h, 'pass', 'Aside, and cut as he goes by'); } h.cue('charge', this.world(this.p)); } return;
      case 'pass': this.passing(h, P, a, q); return;
      case 'bolt': this.bolts(h, P, a, q); return;
      case 'off': {
        const to = a.to, left = Math.abs(to.z - this.p.z), brake = this.speed ** 2 / 2 / K.brake + 1; /* Past Dante, not over him. */ const tx = q.z > -1 && q.z < 12 && Math.abs(P.x - this.p.x) < 4.4 ? (P.x > 0 ? P.x - 5 : P.x + 5) : to.x; this.yaw = turn(this.yaw, yawOf(tx - this.p.x, to.z - this.p.z), (this.speed < 4 ? 3.4 : 1.7) * DT); const ok = Math.abs(angDiff(yawOf(to.x - this.p.x, to.z - this.p.z), this.yaw)) < 0.9; this.move(left < brake ? 0 : ok ? K.canter : 2.5); if (this.speed > 6 && q.z < -6.5) this.lays(h); if (this.speed > 7.5) this.tramples(h, a, q);
        // Over its shoulder it spits at whoever is behind.
        if ((this.spat -= DT) <= 0 && d > 7) { this.spat = K.spit.every; const l = K.spit.warn * 0.75, at = v(clamp(P.x + this.vel.x * l, -HALF, HALF), 0, P.z + this.vel.z * l); h.strike(this.world(at), K.spit.r, K.spit.warn, K.spit.dmg); h.cue('spit', this.world(at), K.spit.warn); }
        if (left < brake && this.speed < 1.5 || a.t > a.dur) { this.track = null; this.wheels(h, P); } return;
      }
      case 'wheel': { slow(); this.yaw += a.far / K.wheel * DT * (a.t < K.wheel ? 1 : 0); if (a.t >= a.dur) { if (a.cut) { this.begin('stumble', { dur: K.stumble }); h.cue('stumble', this.world(this.p)); } else if (a.got === 'miss') { this.begin('rear', { dur: K.rear.down + 0.25, roll: h.rand() }); h.cue('rear-tell', this.world(this.head)); } else if (this.phase === 'cave' || d < 15) this.done(0.1); else this.cries(h, P); } return; }
      case 'rear': slow(); if (a.t < 0.4) this.face(P, 2); if (!a.hit && a.t >= K.rear.down) { a.hit = true; const R = K.rear, at = ahead(this.p, this.yaw, R.at); h.cue('stamp', this.world(at), 1); h.crush(this.world(at), R.r); a.got = hdist(P, at) < R.r && P.y < 1.2 && this.wound(h, R.dmg, at, 8) ? 'hit' : 'miss'; } if (a.t >= a.dur) { if (a.got === 'hit') this.done(0.3); else this.begin('pant', { dur: K.pant }); } return;
      case 'pant': case 'stumble': case 'stun': slow(); if (a.t >= a.dur) this.done(0.15); return;
      case 'kick': { const B = K.kick; slow(); if (!a.hit && a.t < B.tell - 0.2) this.yaw = turn(this.yaw, yawOf(this.p.x - P.x, this.p.z - P.z), 1.5 * DT); if (!a.hit && a.t >= B.tell) { a.hit = true; a.got = q.z < 0.5 && d < B.reach && Math.abs(angDiff(yawOf(this.p.x - P.x, this.p.z - P.z), this.yaw)) < B.arc && P.y - this.p.y < 3 ? this.lands(h, B.dmg, 12, false) : 'miss'; h.cue('kick', this.world(ahead(this.p, this.yaw, -3.6, 0, 1.8))); } if (a.t >= a.dur) this.done(0.2); return; }
      case 'swat': case 'cutR': case 'cutL': {
        const B = a.kind === 'swat' ? K.swat : K.cut, tell = a.dur < K.cut.dur && a.kind !== 'swat' ? K.cut.next : B.tell; if (!a.hit) { if (a.t < tell - 0.17) { this.face(P, 2.6); this.move(d > B.reach * 0.74 ? 4.4 : 0); } else slow(); } else slow();
        if (!a.hit && a.t >= tell) { a.hit = true; a.got = d < B.reach && Math.abs(angDiff(yawOf(P.x - this.p.x, P.z - this.p.z), this.yaw)) < B.arc && P.y - this.p.y < 2.6 ? this.lands(h, B.dmg, 9, true) : 'miss'; h.cue(a.kind === 'swat' ? 'swing' : 'swing-fire', this.world(ahead(this.p, this.yaw, 4.5, 0, 1.2)), a.side); if (a.kind !== 'swat') this.foiled += a.got === 'parried' ? 1.1 : a.got === 'miss' ? 0.55 : 0; }
        if (a.hit && a.t >= tell + 0.34 && a.more.length) { const [k, ...m] = a.more; if (k === 'kick') { this.kicks(h); return; } this.does(h, k, m, P); if (k !== 'cleave') this.act!.dur = K.cut.dur - 0.17; return; } if (a.t >= a.dur) this.done(a.got === 'parried' ? 0.7 : 0.25); return;
      }
      case 'cleave': {
        const B = K.cleave; slow(); if (!a.hit && a.t < B.tell - 0.24) this.face(P, 2.4); if (!a.hit && a.t >= B.tell) { a.hit = true; const r = this.rel(P); a.got = r.z > 0 && r.z < B.long && Math.abs(r.x) < B.half && P.y - this.p.y < 3 ? this.lands(h, B.dmg, 8, false) : 'miss'; h.cue('cleave', this.world(ahead(this.p, this.yaw, 7)), 1); if (a.got === 'miss') { this.foiled += 1; h.cue('stuck', this.world(ahead(this.p, this.yaw, 7.5))); this.hint(h, 'fists', 'He is stuck. Your hands'); } } if (a.t >= (a.got === 'hit' ? B.tell + 0.9 : a.dur)) this.done(0.25); return;
      }
      case 'gout': { const B = K.gout; slow(); this.face(P, 1); if (a.t < B.tell) { a.far = turn(a.far, yawOf(P.x - this.p.x, P.z - this.p.z), 3 * DT); return; } if (a.t < B.tell + B.burn) { if (!a.hit) { a.hit = true; h.cue('gout', this.world(this.maw)); } a.far = turn(a.far, yawOf(P.x - this.p.x, P.z - this.p.z), B.turn * DT); this.jets(h, P, a, B.long, B.half, B.dmg); } if (a.t >= a.dur) { if (a.got !== 'hit' && this.phase === 'road') this.offs(h, P); else this.done(0.2); } return; }
      case 'sweep': { const B = K.sweep; slow(); if (a.t < B.tell) { this.yaw = turn(this.yaw, a.far, 2.4 * DT); this.breath.yaw = a.far; return; } const u = (a.t - B.tell) / B.dur; if (!a.hit) { a.hit = true; h.cue('sweep', this.world(this.maw)); } if (u < 1) { a.far += a.side * B.wide / B.dur * DT; this.yaw = turn(this.yaw, a.far, 2 * DT); this.jets(h, P, a, 46, B.half, B.dmg); } if (a.t >= a.dur) this.done(0.2); return; }
      case 'lurk': {
        const D = hdist(a.to, this.p); let y = yawOf(a.to.x - this.p.x, a.to.z - this.p.z); const i = this.pillarOn(this.p, a.to, 3.2); if (i >= 0 && hdist(PILLARS[i].p, this.p) < 9) { const c = this.rel(PILLARS[i].p); y += c.x > 0 ? 0.75 : -0.75; } this.yaw = turn(this.yaw, y, 2.6 * DT); this.move(D < 2 ? 0 : K.lurk.speed); if (D < 2.2 && this.speed < 1 || a.t > a.dur) { if (this.phase === 'roof') { if (this.p.z > 48) this.cries(h, P); else if (a.t > 5) this.done(0); return; } this.cries(h, P); } return;
      }
      case 'herd': {
        /* Which way it is to go: 1 is +Z. */ const H = K.herd, w = P.z < (H.least + H.most) / 2 ? 1 : -1, off = Math.abs(angDiff(this.yaw, w > 0 ? Math.PI : 0)), slowly = this.speed < 4, past = (this.p.z - P.z) * w; if (P.z > H.least + 4 && P.z < H.most - 3 && q.z > 0) { this.begin('doom', { dur: K.doom }); h.cue('doom-tell', this.world(this.head)); return; }
        if (off < 0.8 && q.z < 0.4 && q.z > -H.reach && Math.abs(q.x) < H.wide && h.player.state !== 'dead') { this.start(h, 'haul', P); return; }
        // To him, if he is on the far side; and then away from him with the serpents out behind.
        if (a.side === 0) { if (past < -4 || d < 6.6) a.side = 1; else { this.face(P, slowly ? 3.4 : 2); this.move(q.z > 0 ? K.canter : 2); } return; }
        const by = past < 1 ? P.x + (P.x > 0 ? -3.2 : 3.2) : P.x * 0.6, to = yawOf(clamp(by, -W, W) - this.p.x, 11 * w); this.yaw = turn(this.yaw, to, (slowly ? 3.8 : 1.8) * DT); this.move(off < 0.6 && past < 0 ? K.gallop : off < 0.6 ? 6 : 1.5); if (past > H.reach + 2) a.side = 0; return;
      }
      case 'doom': slow(); if (a.t >= K.doom) { h.cue('doom', this.world(ahead(this.p, this.yaw, 2.3)), 1); if (P.z < 0 || P.z > K.herd.most + 5) { this.begin('herd', { dur: 99, roll: h.rand() }); return; } this.start(h, 'tip', P); } return;
      case 'coil': { const B = K.coil, at = this.on(-0.9, a.side * (1.5 + 0.12 * Math.sin(a.t * 13)), 2.5 + 0.1 * Math.sin(a.t * 9)); slow(); this.seat(h, v(at.x, Math.max(this.p.y, at.y - 1.6), at.z), this.yaw + a.side * Math.PI / 2); if (h.pressed('attack')) { a.far++; h.cue('tear', h.player.p); } if (a.far >= B.tugs || a.t > B.hold) { const out = a.far >= B.tugs, s = a.side, to = ahead(this.p, this.yaw, -0.9, s * 3.4, 0.05); if (!out) { h.cue('constricted', h.player.p); h.hurt(B.dmg, null); if (h.player.hp <= 0) return; } else h.cue('loosed', h.player.p); const f = this.dir(Math.cos(this.yaw) * s, -Math.sin(this.yaw) * s); this.act = null; this.lull = 0.9; this.lets(h, this.within(to), f.x * 4, 3, f.z * 4); this.takes(h, B.deep, P); } return; }
    }
  }
  private within(q: V3) { const x = this.tip < 1 ? HALF - 0.6 : A.cave.half - 0.8; return v(clamp(q.x, -x, x), q.y, q.z); }
  /** A blow that has found him: turned, taken on the blade, or home. */
  private lands(h: Host, dmg: number, push: number, parry: boolean): Act['got'] {
    if (parry && h.parrying) { this.spared = 0; h.cue('parried', h.player.p); h.addIre(8); return 'parried'; } if (h.untouchable) return 'miss'; if (parry && h.player.state === 'guard') { h.wear(dmg * 0.4); h.cue('blocked', h.player.p); return 'blocked'; } if (this.wound(h, dmg, this.p, push)) { h.cue('struck', h.player.p); return 'hit'; } return 'miss';
  }
  /** A jet of it along the ground. A pillar is shelter. */
  private jets(h: Host, P: V3, a: Act, long: number, half: number, dmg: number) {
    this.breath.k = 1; this.breath.yaw = a.far; this.breath.up = -0.42; const f = fwd(a.far), x = P.x - this.p.x, z = P.z - this.p.z, l = x * f.x + z * f.z, w = Math.abs(x * -f.z + z * f.x); if (a.got === 'hit' || l < 1.5 || l > long || w > half + l * 0.025 || P.y - this.p.y > 2.4 || this.shut(this.p, P)) return; if (this.wound(h, dmg, this.p, 6)) { a.got = 'hit'; h.cue('seared', h.player.p); }
  }
  private wheels(h: Host, P: V3, o: Partial<Act> = {}) { const to = yawOf(P.x - this.p.x, P.z - this.p.z); let by = angDiff(to, this.yaw); /* With his rump to the ditch and never his nose. */ if (Math.abs(by) > 2.2 && Math.abs(this.p.x) > 1) { const s = Math.sign(this.p.x) * -Math.sign(fwd(this.yaw).z) * -1; by = Math.abs(by) * s; } this.begin('wheel', { dur: K.wheel, far: by, ...o }); h.cue('skid', this.world(this.p)); }
  /** Nobody waits it out down there. In his smoke no one breathes for long; and when the hill is off, what boiled in the ditches comes in. */
  private stifles(h: Host) {
    if (this.phase !== 'cave' && this.phase !== 'roof' || h.player.state === 'dead') return; this.stale += DT; const C = K.stale, dark = this.phase === 'cave'; if (dark && this.stale > C.hint) this.hint(h, 'rock', 'Into the rock with him'); if (this.stale < C.after) return; this.bitten -= DT; if (this.bitten > 0 || h.untouchable) return; this.bitten = C.every; h.cue(dark ? 'choked' : 'driven', h.player.p); h.hurt(C.dmg, null);
  }
  /** What is under his hooves, whatever he is about. */
  private tramples(h: Host, a: Act, q: { x: number; z: number }) { if (a.got || a.cut || Math.abs(q.x) > K.pass.half || q.z < -1.7 || q.z > 2.9 || this.speed < 5 || h.player.p.y - this.world(this.p).y > 3) return; if (h.untouchable) { if (Math.abs(q.x) < 1.1 && !this.told.has('under-now')) { this.told.add('under-now'); h.cue('under', h.player.p); h.addIre(6); } return; } if (this.wound(h, K.pass.dmg, ahead(this.p, this.yaw, -1.5), 10, 0.55)) { a.got = 'hit'; h.cue('trampled', h.player.p); } }
  private passing(h: Host, P: V3, a: Act, q: { x: number; z: number }) {
    const C = K.pass, cave = this.phase === 'cave'; if (a.t < DT * 1.5) { this.told.delete('under-now'); a.far = 0; }
    if (a.far === 0) { if (q.z < C.lock) a.far = 0.001; else { const s = q.z / K.gallop * 0.55, to = v(clamp(P.x + this.vel.x * s, cave ? -99 : -W - 0.4, cave ? 99 : W + 0.4), 0, P.z + this.vel.z * s); this.face(to, C.bend * (this.speed < 5 ? 3 : 1)); } } else a.far += this.speed * DT;
    // Along the dike he straightens out, or he would be over the side of it.
    if (!cave && a.far > 0) this.yaw = turn(this.yaw, fwd(this.yaw).z < 0 ? 0 : Math.PI, 0.8 * DT);
    const edge = this.move(cave ? C.cave : K.gallop); if (!cave && a.far > 0 && q.z > -1.5) this.lays(h); /* As far as Dante and no farther: beyond him is where they meet. */ else this.track = null; this.tramples(h, a, q);
    if (a.side && !a.got && !a.hit && q.x * a.side > C.arm[0] && q.x * a.side < C.arm[1] + (this.armed ? 1.2 : 0) && q.z < 2.6 && q.z > 0) { a.hit = true; const got = this.lands(h, this.armed ? K.cut.dmg : C.armDmg, 9, true); if (got === 'hit') a.got = 'hit'; else if (got === 'parried') { if (this.phase === 'road') { a.cut = true; } else this.foiled += 1.2; } }
    if (cave) { const i = PILLARS.findIndex((p, i) => { if (this.pillars[i] >= 0) return false; const r = this.rel(p.p); return this.speed > 7 && Math.abs(r.x) < A.pillar.r + 1.05 && r.z > 0 && r.z < 2.6 + A.pillar.r; }); if (i >= 0) { this.meets(h, i); return; } }
    if (edge || q.z < -C.over || !cave && q.z < -4 && Math.abs(this.p.z) > 51 && this.p.z * P.z > 0 && Math.abs(this.p.z) > Math.abs(P.z) || a.t > 9) { this.track = null; if (a.got !== 'hit' && this.phase === 'blade') this.foiled += 1; if (edge && cave) h.cue('skid', this.world(this.p)); this.wheels(h, P, { cut: a.cut, got: this.phase === 'cave' ? null : a.got ?? 'miss' }); }
  }
  /** Blind in his own smoke he runs into the rock; and that was what held up the hill. */
  private meets(h: Host, i: number) {
    this.speed = this.stale = 0; const fell = [i]; if (this.wear >= 14) { this.wear = 0; const j = PILLARS.findIndex((_, k) => k !== i && this.pillars[k] < 0); if (j >= 0 && this.pillars.filter(t => t < 0).length > 2) fell.push(j); } for (const k of fell) { this.pillars[k] = 0; h.cue('pillar', this.world(v(PILLARS[k].p.x, -A.cave.deep + 3, PILLARS[k].p.z)), k); } this.renew(h); this.wounds.head = Math.min(0.4, this.wounds.head + 0.1);
    if (this.pillars.every(t => t >= 0)) { this.start(h, 'sky', this.mine(h.player.p)); return; } this.begin('stun', { dur: K.stun }); h.cue('stun', this.world(this.head)); const P = this.mine(h.player.p); for (let k = 0; k < 3; k++) { const x = clamp(lerp(PILLARS[i].p.x, P.x, k * 0.4) + (h.rand() - 0.5) * 9, -18, 18), z = clamp(lerp(PILLARS[i].p.z, P.z, k * 0.4) + (h.rand() - 0.5) * 9, IN + 31, IN + 63); if (hdist(v(x, 0, z), this.p) > 4.5) { const at = v(x, -A.cave.deep, z); h.strike(this.world(at), K.rubble.r, K.rubble.warn + k * 0.25, K.rubble.dmg); h.cue('rubble', this.world(at), K.rubble.warn + k * 0.25); } }
  }
  /** There is light, and he runs for it, and Dante is in between. */
  private bolts(h: Host, P: V3, a: Act, q: { x: number; z: number }) {
    const B = K.bolt; if (q.z > 9) { a.to = v(clamp(P.x + a.side * B.side, -12, 12), 0, P.z); this.face(q.z > 14 ? a.to : v(a.to.x, 0, a.to.z), 1.8); } else if (q.z < 0) this.face(v(0, 0, IN + 30), 1.3); this.move(B.speed); if (this.holds(h, P)) return; this.tramples(h, a, q);
    if (this.p.z < IN + 32.5) { this.wheels(h, P, { got: null }); this.begin('pant', { dur: 2.4 }); h.cue('snort', this.world(this.head)); } else if (a.t > 7) this.done(0.2);
  }
  private inReach(P: V3) { const B = K.bolt, q = this.rel(P), a = this.act?.kind; return this.phase === 'roof' && (a === 'bolt' || a === 'pant') && Math.abs(q.x) < B.near && q.z < B.ahead && q.z > -B.behind; }
  private holds(h: Host, P: V3) { if (this.asked > 0 && this.inReach(P) && h.player.state !== 'dead') { this.asked = 0; this.start(h, 'back', P); return true; } return false; }

  // --- with him, and on him ----
  private start(h: Host, id: RideId, P: V3) {
    this.ride = { id, step: 0, t: 0, go: true, wait: 0, from: { ...P }, n: 0, age: 0, at: { ...this.p }, yaw: this.yaw, side: P.x > 0 ? -1 : 1 }; this.setting = null; this.sayRide = -1; this.act = null; this.track = null; h.flag(`${this.spec.id}.${id}`);
    if (id === 'theft') { this.ride.side = this.rel(P).x < 0 ? -1 : 1; this.speed = 0; }
    if (id === 'haul') { this.ride.side = P.z < (K.herd.least + K.herd.most) / 2 ? 1 : -1; }
    if (id === 'tip') { this.fires = []; this.speed = 0; }
    if (id === 'sky') { this.speed = 0; }
    if (id === 'back') { this.heading = -1; this.wheeling = 0; this.renew(h); }
  }
  /** Dante is held there, facing that way. However far off that is, he is brought to it and not put there: what he lacks of it runs out in a third of a second. */
  private seat(h: Host, q: V3, yaw: number) {
    const w = 16, o = this.owed, u = this.owedV, e = Math.exp(-w * DT), P = this.on0 ?? this.mine(h.player.p), goal = this.on0 ? v(this.on0.x + this.pace0.x, this.on0.y + this.pace0.y, this.on0.z + this.pace0.z) : null;
    if (!goal) { o.x = P.x - q.x; o.y = P.y - q.y; o.z = P.z - q.z; u.x = u.y = u.z = 0; this.owedYaw = angDiff(h.player.yaw - this.spec.yaw, yaw); }
    else { if (Math.hypot(q.x - goal.x, q.y - goal.y, q.z - goal.z) > 0.2) { o.x += goal.x - q.x; o.y += goal.y - q.y; o.z += goal.z - q.z; } const d = angDiff(this.onYaw, yaw); if (Math.abs(d) > 0.3) this.owedYaw = angDiff(this.owedYaw + d, 0); }
    if (this.on0) { const far = Math.hypot(q.x - this.on0.x, q.y - this.on0.y, q.z - this.on0.z), k = far > 0.6 ? 0 : 1; this.pace0 = v((q.x - this.on0.x) * k, (q.y - this.on0.y) * k, (q.z - this.on0.z) * k); } else this.pace0 = v();
    for (const c of ['x', 'y', 'z'] as const) { const k = (u[c] + w * o[c]) * DT; u[c] = (u[c] - w * k) * e; o[c] = (o[c] + k) * e; } this.owedYaw *= Math.exp(-12 * DT);
    this.on0 = { ...q }; this.onYaw = yaw; this.sat = true; h.seat(this.world(v(q.x + o.x, q.y + o.y, q.z + o.z)), yaw + this.owedYaw + this.spec.yaw);
  }
  private lets(h: Host, to: V3, x = 0, y = 0, z = 0) { this.setting = { to, yaw: this.onYaw, t: 0, v: v(x, y, z) }; this.sets(h, this.setting); }
  private sets(h: Host, s: NonNullable<Cacus['setting']>) { s.t += DT; this.seat(h, s.to, s.yaw); if (Math.hypot(this.owed.x, this.owed.y, this.owed.z) < 0.12 || s.t > 0.4) { this.setting = null; this.on0 = null; h.release(s.v.x, s.v.y, s.v.z); } }
  /** One tick of it. What it gives back is how high he rears. */
  private riding(h: Host): number | undefined {
    const R = this.ride!, L = RIDES[R.id], B = L[R.step]; if (h.player.state === 'dead') return;
    if (this.sayRide !== R.step) { this.sayRide = R.step; R.go = !B.ask; R.wait = R.t = R.n = 0; if (B.hint) h.say('hint', B.hint); if (!B.ask) this.beat(h, B); }
    R.age += DT; if (!R.go) { R.wait += DT; if (h.pressed(B.ask!)) { R.go = true; this.beat(h, B); } else if (B.cue === 'slab' && R.wait > K.chute.late) { R.go = true; h.cue('slipped', h.player.p); h.hurt(K.slip, null); if (h.player.hp <= 0) return; this.beat(h, B); } else if (R.wait > K.answer) { R.wait = 0; h.cue('slipped', h.player.p); h.hurt(K.slip, null); if (h.player.hp <= 0) return; } } else R.t += DT;
    const up = R.id === 'theft' ? this.stolen(h, R, B) : R.id === 'haul' ? this.hauls(h, R) : R.id === 'tip' ? this.tips(h, R) : R.id === 'sky' ? this.opens(h, R) : R.id === 'back' ? this.rides(h, R) : R.id === 'end' ? this.ends(h, R) : this.dies(h, R);
    const over = R.go && R.t >= this.long(R, B) && !(R.id === 'end' && B.cue === 'falter' && !this.gone); if (!over) return up;
    if (B.n && ++R.n < B.n) { R.go = false; R.t = R.wait = 0; return up; }
    if (++R.step < L.length) { R.go = !L[R.step].ask; R.t = R.wait = 0; R.n = 0; R.from = { ...this.on0! }; return up; }
    this.ride = null; const id = R.id;
    if (id === 'theft') { h.release(); this.deep = 3; this.go(h, 'blade'); h.say('objective', SAID.theft.text); this.lull = 0.15; }
    else if (id === 'haul') { this.start(h, 'tip', this.on0!); }
    else if (id === 'tip') { h.release(); this.tip = 1; this.wear = 0; this.go(h, 'cave'); h.place(h.player.p); h.say('objective', SAID.lake.text); this.p = v(2, -A.cave.deep, IN + 58); this.lull = 0.7; }
    else if (id === 'sky') { h.release(); this.sky = 1; this.go(h, 'roof'); h.say('objective', 'He runs. Go with him'); this.lull = 0.1; }
    else if (id === 'back') { this.start(h, 'end', this.on0!); }
    else if (id === 'end') { this.start(h, 'after', this.on0!); }
    else { h.release(); h.place(h.player.p); this.bare = false; this.phase = 'won'; this.pt = 0; this.win(); this.renew(h); h.say('objective', 'Nobody in Hell is ever finished with'); }
    return up;
  }
  private beat(h: Host, B: Beat) { const R = this.ride!; h.cue(`${R.id}-${B.cue}`, h.player.p, B.n ? R.n + 1 : R.step); if (B.ask) h.addIre(5); }

  /** The blade is in to the hilt behind his ribs, and the serpents have it, and then his wrist. */
  private stolen(h: Host, R: NonNullable<Cacus['ride']>, B: Beat): number {
    const s = R.side, k = B.cue, tug = R.go && (k === 'pull' || k === 'drag') ? Math.sin(clamp(R.t / 0.5, 0, 1) * Math.PI) : 0, sway = 0.1 * Math.sin(R.age * 4.3), at = ahead(this.p, this.yaw, -0.95 + sway, s * (1.72 + 0.45 * tug), 0.02);
    // He turns his head to see what is there, and goes round after it, with Dante on the end of it.
    if (R.step < 3) { this.yaw += 0.32 * DT * (R.step ? 1 : 0.4) * s; this.p.x = clamp(this.p.x, -W + 1.6, W - 1.6); this.seat(h, this.within(at), this.yaw + s * Math.PI / 2); return 0; }
    if (k === 'let') { const u = R.go ? smooth(R.t / 0.6) : 0, back = ahead(this.p, this.yaw, -0.95, s * lerp(1.72, 4.9, u), 0.02); back.y += 0.35 * Math.sin(u * Math.PI); this.seat(h, this.within(back), this.yaw + s * Math.PI / 2); if (!this.bare && R.go && R.t > 0.1) { this.bare = true; h.cue('unarmed', h.player.p); } return 0; }
    // Out of his own side he draws it, holds it up before his eyes, and the dragon looks at it too, and breathes on it.
    const q = this.within(ahead(this.p, this.yaw, -0.95, s * 4.9, 0.02)); if (!R.n) { R.n = 1; R.at = q; } if (!this.armed && R.t > 0.75) { this.armed = true; h.cue('drawn', this.world(this.on(0.6, s * 1.6, 4.6))); } if (R.t > 1.9 && R.t - DT <= 1.9) h.cue('kindled', this.world(this.maw)); if (R.t > 1.9 && R.t < 2.7) { this.breath.k = 0.8; this.breath.yaw = this.yaw; this.breath.up = -0.2; }
    if (R.t > 2.3) this.face(R.at, 1.6); this.seat(h, R.at, yawOf(this.p.x - R.at.x, this.p.z - R.at.z)); return R.t > 2.9 ? 0.35 : 0;
  }
  /** "Dragging them backward by the tail" (Aeneid 8.210): and so he takes Dante, to where the road will break. */
  private hauls(h: Host, R: NonNullable<Cacus['ride']>): number {
    const k = RIDES.haul[R.step].cue, w = R.side, b = SEAT.back[0], /* Behind his quarter, where he is seen, and not behind the tail. */ tail = () => this.on(b[0] - 0.25, 0.95 + 0.16 * Math.sin(R.age * 6), b[2] - 0.15), on = () => { this.yaw = turn(this.yaw, yawOf(clamp(this.p.x, -2.5, 2.5) - this.p.x, 9 * w), 2 * DT); };
    if (k === 'caught') { on(); this.move(R.t > 0.2 ? 7 : 2); const u = smooth(R.t / 0.55), q = mix(R.from, tail(), u); q.y += 0.5 * Math.sin(u * Math.PI); this.seat(h, q, this.yaw); return 0; }
    if (k === 'drags') { on(); this.move(K.gallop); this.seat(h, tail(), this.yaw); if ((w > 0 ? this.p.z > K.herd.to[0] : this.p.z < K.herd.to[1]) && R.t > 0.3) R.t = RIDES.haul[1].dur; return 0; }
    if (k === 'thrown') {
      // He stops, and what was behind him does not.
      if (R.n === 0) { R.n = 1; const s = this.p.x > 0 ? -1 : 1; R.at = v(clamp(this.p.x + s * 2.9, -4.6, 4.6), 0, this.p.z + 11.5 * w); h.cue('flung', h.player.p); } this.move(0); const u = clamp(R.t / 0.8, 0, 1), q = v(lerp(R.from.x, R.at.x, smooth(u * 1.9)), lerp(R.from.y, 0.02, u * u) + 0.9 * Math.sin(u * Math.PI), lerp(R.from.z, R.at.z, u * (1.25 - 0.25 * u))); this.seat(h, q, this.yaw); if (u >= 1 && R.t - DT < 0.8) h.cue('landed', h.player.p); return 0;
    }
    this.speed = 0; this.face(R.at, 3); this.seat(h, R.at, this.onYaw + clamp(angDiff(Math.PI, this.onYaw), -5 * DT, 5 * DT)); if (R.t > 0.8 && R.t - DT <= 0.8) h.cue('doom', this.world(ahead(this.p, this.yaw, 2.3)), 1); return R.t < 0.62 ? 1.08 : 0;
  }
  /** Both of them go down with the road: it falls to the length of a street, and lies, and they go down it with what is left of it behind them. */
  private tips(h: Host, R: NonNullable<Cacus['ride']>): number {
    const C = K.chute, foot = A.cave.foot - 3; this.tip = smooth(R.age / C.falls) ** 1.2;
    const o = this.origin ??= { P: { ...R.from }, p: { ...this.p } }, t = Math.max(0, R.age - 0.7), u = smooth(t / C.secs), z = lerp(o.P.z, foot, u), s = this.side0 = o.P.x > 0 ? 1 : -1, last = R.step === 4 && R.go, j = last ? clamp(R.t / 0.85, 0, 1) : 0, dodge = R.step === 2 && R.go ? smooth(R.t / 0.3) : R.step > 2 ? 1 : 0, q = v(lerp(lerp(o.P.x, clamp(o.P.x, -2.4, 2.4), u), -s * 2.2, dodge), 0, lerp(z, IN + 38, j)); q.y = this.floor(q.z) + 0.02 + Math.sin(j * Math.PI) * 1.9;
    this.seat(h, q, Math.PI); const w = smooth((R.age - 0.4) / (C.secs + 0.2)), was = this.p.z, wide = smooth((this.p.z - IN - 28) / 14); this.p.z = lerp(o.p.z, IN + 60, w); this.p.x = lerp(lerp(o.p.x, s * 3.4, smooth(w * 3)), s * 9, wide); this.speed = Math.min(K.gallop, Math.abs(this.p.z - was) / DT); this.yaw = turn(this.yaw, Math.PI, 1.6 * DT);
    if (R.step === 2 && R.go && R.t > 0.28 && R.t - DT <= 0.28) h.cue('over-him', h.player.p); if (last && R.t > 0.8 && R.t - DT <= 0.8) h.cue('landed', h.player.p); if (last && R.t >= RIDES.tip[4].dur) this.origin = null; return R.age < 0.9 ? 0.4 : 0;
  }
  /** Which side of the chute Dante goes down first, 1 or -1 of X: there the slab comes, and he goes to the other. */ side0 = 1;
  private origin: { P: V3; p: V3 } | null = null;
  /** The last pillar, and the hill comes off as it did for Hercules (Aeneid 8.233-246). */
  private opens(h: Host, R: NonNullable<Cacus['ride']>): number {
    const o = this.origin ??= { P: { ...R.from }, p: { ...this.p } }, s = o.P.x > 0 ? 1 : -1, to = v(s * 13.5, -A.cave.deep + 0.02, clamp(o.P.z, IN + 34, IN + 46)), u = R.step === 0 ? smooth(R.t / 0.95) : 1, q = mix(o.P, to, u); q.y += Math.sin(u * Math.PI) * 0.7; this.seat(h, q, R.step === 0 ? yawOf(to.x - o.P.x || s, to.z - o.P.z) : yawOf(-to.x, IN + 46 - to.z)); if (R.step === 1) this.sky = clamp((R.t - 0.25) / 2.6, 0, 1); if (R.step === 1 && R.t > 0.25 && R.t - DT <= 0.25) h.cue('hill', this.world(v(0, -A.cave.deep + 12, IN + 46)));
    // Struck blind by it, he gives ground to the back of his hall.
    this.speed = 0; const g = v(-s * 6, 0, IN + 57), k = clamp((R.age - 0.6) / 3, 0, 1); if (k > 0 && k < 1) { const d = hdist(g, this.p); if (d > 0.5) { const m = Math.min(4.2, d) * DT, x = (g.x - this.p.x) / d, z = (g.z - this.p.z) / d; this.p.x += x * m; this.p.z += z * m; this.speed = m / DT; this.face(g, 2); } } else if (k >= 1) this.face(to, 2.4); if (R.step === 1 && R.t >= RIDES.sky[1].dur) this.origin = null; return R.step === 1 && R.t > 0.7 && R.t < 1.8 ? 0.75 : 0;
  }

  /** At a gallop with Dante on his back: out of the hall, up the fallen road, along the dike to its end, round on his haunches, and back. */
  private runs(h: Host, dt = DT): number {
    const p = this.p, H = this.heading, end = H < 0 ? -58 : -7; let up = 0; if (this.wheeling > 0) { this.wheeling -= dt; const by = Math.PI / 1.15; this.yaw += by * dt * (H < 0 ? 1 : -1); this.speed = Math.max(2.6, this.speed - 20 * dt); up = 0.42 * Math.sin(clamp(this.wheeling / 1.15, 0, 1) * Math.PI); if (this.wheeling <= 0) { this.wheeling = 0; } }
    else {
      const up_ = p.z > 1, to = p.z > IN + 31 ? v(clamp(p.x * 0.4, -2.5, 2.5), 0, IN + 29) : up_ ? v(0, 0, p.z - 12) : v(H < 0 ? 2.4 : -2.4, 0, p.z + H * 11), left = (end - p.z) * H; const want = left < 12 && !up_ ? 4.5 : K.ride; this.yaw = turn(this.yaw, yawOf(to.x - p.x, to.z - p.z), 1.7 * dt); this.speed = want > this.speed ? Math.min(want, this.speed + 12 * dt) : Math.max(want, this.speed - 10 * dt); if (left < 1.5 && !up_) { this.wheeling = 1.15; this.heading = -H; h.cue('wheels', this.world(p)); }
    }
    const f = fwd(this.yaw), k = this.phase === 'cave' || this.phase === 'roof' ? 0 : 0; void k; p.x = clamp(p.x + f.x * this.speed * dt, p.z > IN + 30 ? -17 : -W, p.z > IN + 30 ? 17 : W); p.z = clamp(p.z + f.z * this.speed * dt, -61, IN + 63); return up;
  }
  private rides(h: Host, R: NonNullable<Cacus['ride']>): number {
    let up = this.runs(h); const k = RIDES.back[R.step].cue, S = SEAT.back, i = R.step, u = R.go ? smooth(R.t / (RIDES.back[i].dur * 0.75)) : 0, a = S[Math.max(0, i - 1)], b = S[i], wild = 0.09 * Math.sin(R.age * 5.1);
    if (i === 0) { const q = this.on(b[0], b[1], b[2]), w = smooth(R.t / 0.75), m = mix(R.from, q, w); m.y += Math.sin(w * Math.PI) * 0.9; this.seat(h, m, this.yaw); }
    else { const q = this.on(lerp(a[0], b[0], u), lerp(a[1], b[1], u) + wild, lerp(a[2], b[2], u)); this.seat(h, q, this.yaw); }
    if (R.age < 1.4) up *= 0.5; const T = this.breath, fire = (yaw: number, e: number) => { T.k = 1; T.yaw = yaw; T.up = e; };
    if (k === 'duck') { if (R.go && R.t < 0.85) fire(this.yaw + Math.PI, -0.12); else if (!R.go) T.glow = 1; if (R.go && R.t > 0.12 && R.t - DT <= 0.12) h.cue('over-him', h.player.p); }
    if (k === 'snakes' && R.go && R.t > 0.35) { fire(this.yaw + Math.PI + 0.35 * Math.sin(R.t * 6), -0.6); this.bound = Math.min(this.bound, 0); this.scorched = Math.max(this.scorched, smooth((R.t - 0.35) / 1)); }
    if (k === 'ahead' && R.go) { if (R.t > 0.3) fire(this.yaw + 0.2 * Math.sin(R.t * 5), -0.7); if (R.t > 1.05 && R.t - DT <= 1.05) { h.cue('road-burns', this.world(ahead(this.p, this.yaw, 11))); } this.leap = 1.7 * Math.max(0, Math.sin(clamp((R.t - 0.95) / 0.75, 0, 1) * Math.PI)); } else this.leap = Math.max(0, this.leap - 6 * DT);
    if (k === 'him' && R.go && R.t > 0.35) { fire(this.yaw, -1.25); this.wounds.burnt = Math.max(this.wounds.burnt, smooth((R.t - 0.35) / 1.1)); if (R.t < 1.5) up = Math.max(up, 0.16 * Math.sin(R.t * 8)); }
    if (this.p.z < -1 && this.phase === 'roof' && !this.told.has('out')) { this.told.add('out'); h.cue('out', this.world(this.p)); } return up;
  }
  /** How much of what grew on his back is burnt off, 0 to 1. */ scorched = 0;

  /** He reaches back over his shoulder with what he stole, and it is taken from him; and it goes home; and he goes down. */
  private ends(h: Host, R: NonNullable<Cacus['ride']>): number {
    const k = RIDES.end[R.step].cue, S = SEAT.end; this.leap = Math.max(0, this.leap - 6 * DT);
    if (R.step < 4) {
      const up = this.runs(h), i = Math.min(R.step, 3), u = R.go ? smooth(R.t / 0.5) : 0, a = i ? S[i - 1] : SEAT.back[8], b = S[i], j = k === 'falter' ? 0.12 * Math.sin(R.age * 7) : 0.05 * Math.sin(R.age * 5); this.seat(h, this.on(lerp(a[0], b[0], u), lerp(a[1], b[1], u) + j, lerp(a[2], b[2], u)), this.yaw);
      if (k === 'sword' && R.go && R.t > 0.62 && this.armed) { this.armed = false; this.bare = false; h.cue('retaken', h.player.p); }
      if (k === 'drive' && R.go && R.t > 0.42 && !this.lodged) { this.lodged = true; this.wounds.shoulder = 1; h.cue('home', this.world(this.on(1.25, 0.25, 6))); }
      if (k === 'falter') for (const t of HAUL) if (R.t >= t && R.t - DT < t) h.cue('rent', this.world(this.on(1, 0.7, 6.3)), t === HAUL[0] ? 1 : 2);
      if (k === 'falter' && R.t > 2.3) { const H = this.heading, room = H < 0 ? this.p.z + 58 : -4 - this.p.z; if (this.wheeling <= 0 && room > K.slide.long + 5 && this.p.z < -2 && Math.abs(angDiff(this.yaw, H < 0 ? 0 : Math.PI)) < 0.2) { this.gone = 1; R.t = 99; R.at = { ...this.p }; this.yaw0 = this.yaw; const e = this.lies(H), c = Math.cos(this.yaw0); void c; this.club = { p: ahead(e, H < 0 ? 0 : Math.PI, 4.6, -6.3), yaw: H < 0 ? 0 : Math.PI, held: false }; } } return up;
    }
    const H = this.heading, yaw = H < 0 ? 0 : Math.PI, L = K.slide;
    if (k === 'fall') { const u = clamp(R.t / L.secs, 0, 1), go = L.long * (1 - (1 - u) ** 2), to = this.lies(H); this.p.z = R.at.z + H * go; this.p.x = lerp(R.at.x, to.x, smooth(u * 1.4)); this.speed = 0; this.down = Math.min(1, (R.t / 0.62) ** 2); this.yaw = turn(this.yaw, yaw + 0.16 * Math.sin(u * 5) * (1 - u), 2 * DT); if (this.down >= 1 && R.n === 0) { R.n = 1; h.cue('crash', this.world(this.p)); } const q = this.on(0.7, lerp(0.2, 1.25, this.down), lerp(5, 4.3, this.down)); q.y += 0.06 * Math.sin(R.t * 31) * (1 - u); this.seat(h, q, this.yaw); if (u >= 1) this.down = 1; return 0; }
    this.down = 1; this.speed = 0; const C = this.club!, by = ahead(this.p, yaw, 4.2, -5.3, 0.02), stand = ahead(this.p, yaw, 2.95, -4.55, 0.02);
    if (k === 'rolls') { const u = smooth(R.t / 1), q = mix(R.from, by, u); q.y = lerp(R.from.y, by.y, u * u) + 0.7 * Math.sin(u * Math.PI); this.seat(h, q, yaw + lerp(0, 0.9, u)); return 0; }
    if (k === 'club') { if (R.go && R.t > 0.7 && !C.held) { C.held = true; h.cue('wrested', this.world(C.p)); } this.seat(h, mix(by, stand, R.go ? smooth((R.t - 0.75) / 0.7) : 0), yaw + lerp(0.9, -2.2, R.go ? smooth((R.t - 0.7) / 0.6) : 0)); return 0; }
    // Ten that he feels, each worse than the last; and at every one the serpents wind him tighter.
    const face = yaw - 2.2 + 0.05 * Math.sin(R.age * 3); if (k === 'blow') { if (R.go && R.t >= 0.2 && R.t - DT < 0.2) { this.blows++; this.count++; this.wounds.head = 0.4 + 0.6 * this.count / COUNT; h.cue('mace', this.world(this.on(1.9, 0, 6.6)), this.count); } this.bound += (clamp(this.count / COUNT, 0, 1) - this.bound) * (1 - Math.exp(-5 * DT)); }
    if (k === 'on') { for (const t of DEAF) if (R.t >= t && R.t - DT < t) { this.blows++; h.cue('unfelt', this.world(this.on(1.9, 0, 6.6)), this.blows); } if (R.t > 2.6 && R.t - DT <= 2.6) h.say('objective', SAID.ten.text); }
    this.seat(h, stand, face); return 0;
  }
  private yaw0 = 0; /** Where he comes to rest. */ private lies(H: number) { return v(1.2 * (H < 0 ? 1 : -1), 0, this.ride!.at.z + H * K.slide.long); }
  /** "There darted forth a serpent" (24.98): and then all of it, and then he is as he was, and has forgotten. */
  private dies(h: Host, R: NonNullable<Cacus['ride']>): number {
    const k = RIDES.after[R.step].cue, yaw = this.heading < 0 ? 0 : Math.PI, stand = ahead(this.stood ??= { ...this.p }, yaw, 2.95, -4.55, 0.02), back = ahead(this.stood, yaw, 4.9, -4.3, 0.02), away = this.within(back), u = k === 'bite' ? smooth((R.t - 0.7) / 0.9) : 1, at = mix(this.within(stand), away, u); let face = yaw - 2.2;
    if (k === 'bite') { this.fang = smooth((R.t - 0.35) / 0.18); if (R.t > 0.5 && R.t - DT <= 0.5) h.cue('transfixed', this.world(this.on(1.5, 0, 6.2))); }
    if (k === 'burns') { this.burning = smooth(R.t / 0.5); this.ash = smooth((R.t - 0.5) / 1.7); if (R.t < DT * 1.5) h.say('objective', SAID.burned.text); }
    if (k === 'ash') { this.burning = 1 - smooth(R.t / 0.7); this.ash = 1; if (this.club) this.club.held = R.t < 0.9; if (R.t > 0.9 && R.t - DT <= 0.9) h.cue('dropped', h.player.p); if (this.lodged) this.lodged = false; }
    if (k === 'again') { if (R.t < DT * 1.5) { this.down = 0; this.yaw = 0; this.p.x = clamp(this.p.x, -2, 2); for (const w of WOUNDS) this.wounds[w] = 0; this.scorched = this.fang = this.bound = this.count = 0; h.say('objective', SAID.again.text); } this.ash = 1 - smooth(R.t / 2.1); if (R.t > 2 && R.t - DT <= 2) h.cue('whole', this.world(this.p)); }
    if (k === 'gone') { this.ash = 0; if (R.t > 0.9) { if (R.t - DT <= 0.9) { h.cue('scream', this.world(this.head)); h.say('objective', SAID.comes.text); } if (R.t > 1.7) { this.yaw = turn(this.yaw, clamp(this.p.x * 0.06, -0.2, 0.2), 0.6 * DT); this.speed = Math.min(K.gallop, this.speed + 9 * DT); const f = fwd(this.yaw); this.p.x += f.x * this.speed * DT; this.p.z += f.z * this.speed * DT; } } }
    if (k === 'again' || k === 'gone') { const to = yawOf(this.p.x - at.x, this.p.z - at.z); face = k === 'again' ? turn(face, to, 3 * R.t) : to; } this.seat(h, at, face); return k === 'gone' && R.t > 0.85 && R.t < 1.55 ? 0.85 : 0;
  }
  /** Where he lay. */ stood: V3 | null = null;

  reset(h: Host) {
    const p = this.phase === 'sleep' || this.phase === 'won' ? 'road' : this.phase; this.ride = null; this.act = null; this.setting = this.on0 = this.origin = this.stood = this.track = null; this.fires = []; this.prints = []; this.leap = this.down = this.bound = this.fang = this.burning = this.ash = this.count = this.blows = this.scorched = this.gone = 0; this.club = null; this.lodged = false; this.speed = this.rear = this.rearV = 0; this.breath.k = 0;
    if (p === 'road') { this.bare = this.armed = false; this.deep = this.wear = 0; for (const w of WOUNDS) this.wounds[w] = 0; } else { this.bare = this.armed = true; this.wounds.shoulder = this.wounds.burnt = 0; this.wounds.head = p === 'roof' ? 0.4 : 0; }
    if (p === 'road' || p === 'blade') { this.tip = 0; this.p = v(0, 0, -14); this.yaw = Math.PI; } else { this.tip = 1; this.p = v(4, -A.cave.deep, IN + 58); this.yaw = 0; this.wear = 0; if (p === 'cave') { this.pillars = PILLARS.map(() => -1); this.sky = 0; } else { this.pillars = PILLARS.map(() => 9); this.sky = 1; } }
    this.go(h, p); h.place(this.world(p === 'road' || p === 'blade' ? v(0, 0.05, 10) : v(0, -A.cave.deep + 0.05, IN + 36)), this.spec.yaw + (this.tip ? Math.PI : 0)); this.was = this.mine(h.player.p); this.lull = 1;
  }
  /** A save knows how far down it has come. */
  override keep(): object | null { const p = this.phase; return p === 'sleep' ? {} : p === 'won' || this.won ? { won: true, tip: this.tip } : this.ride ? null : { phase: p }; }
  override restore(h: Host, was: Record<string, unknown>) {
    super.restore(h, was); if (this.won) { /* A save from when the road could break behind him: he stood on the half that now is gone. */ if (was.turned === true) { const q = this.mine(h.player.p); h.place(this.world(v(-q.x, q.y, -q.z)), h.player.yaw + Math.PI); } this.phase = 'won'; this.pt = 99; this.tip = was.tip === 1 ? 1 : 0; if (this.tip) { this.pillars = PILLARS.map(() => 9); this.sky = 1; } this.renew(h); return; }
    if (was.phase === 'road' || was.phase === 'blade' || was.phase === 'cave' || was.phase === 'roof') { this.phase = was.phase; this.reset(h); }
  }
  override prompt(h: Host) { const R = this.ride; if (R) { const B = RIDES[R.id][R.step]; return B.ask === 'interact' && !R.go ? B.hint!.replace('{interact} ', '') : null; } return this.inReach(this.mine(h.player.p)) ? 'By the tail' : null; }

  // --- how to win ----
  override advise(h: Host, skill: number, n: number): Input | null {
    const inp = this.wants(h, skill, n); if (inp && this.tip < 1 && !this.ride) { const q = this.mine(h.player.p), c = this.mine(v(h.player.p.x + inp.mx, 0, h.player.p.z + inp.mz)); if (Math.abs(q.z) > ENDS - 2.2 && (c.z - q.z) * q.z > 0) { const w = this.dir(c.x - q.x, 0); inp.mx = w.x; inp.mz = w.z; } }
    if (!inp || this.ride || !inp.mx && !inp.mz || !this.fires.length) return inp;
    // Nobody walks into a fire he sees, unless he is thrown there or there is worse behind him.
    const P = this.mine(h.player.p), c = this.mine(v(h.player.p.x + inp.mx * 1.1, 0, h.player.p.z + inp.mz * 1.1)), hot = (q: V3) => this.fires.some(f => f.t < f.life - 0.6 && Math.abs(q.x - f.x) < K.fire.half + 0.1 && q.z > Math.min(f.z0, f.z1) - 0.6 && q.z < Math.max(f.z0, f.z1) + 0.6);
    if (hot(P) || !hot(c) || inp.dodge) return inp; const go = (x: number, z: number) => { const w = this.dir(x, z); inp.mx = w.x; inp.mz = w.z; return inp; }, dx = c.x - P.x, dz = c.z - P.z; if (!hot(v(P.x, 0, P.z + Math.sign(dz) * 1.1)) && Math.abs(dz) > 0.2) return go(0, Math.sign(dz)); if (!hot(v(P.x + Math.sign(dx) * 1.1, 0, P.z)) && Math.abs(dx) > 0.2) return go(Math.sign(dx), 0); return go(0, 0);
  }
  private wants(h: Host, skill: number, n: number): Input | null {
    if (this.won || this.phase === 'sleep') return null; const inp: Input = { ...NO_INPUT }, P = this.mine(h.player.p), a = this.act, late = a && a.roll > skill + 0.12 ? 0.22 : 0, tap = n % 4 < 2, d = hdist(P, this.p), q = this.rel(P), road = this.tip < 1;
    const go = (x: number, z: number, sprint = true) => { const l = Math.hypot(x, z) || 1, w = this.dir(x / l, z / l); inp.mx = w.x; inp.mz = w.z; inp.sprint = sprint; return inp; }, run = (to: V3, sprint = true) => go(to.x - P.x, to.z - P.z, sprint);
    if (this.ride) { const R = this.ride, B = RIDES[R.id][R.step]; if (B.ask && !R.go && R.wait > (B.n ? 0.08 : 0.2) + (1 - skill) * 0.7 && (skill > 0.7 || h.time % 7 > 1)) inp[B.ask] = n % 12 < 3; return inp; } if (this.setting) return inp;
    if (a?.kind === 'coil') { inp.attack = n % (skill > 0.7 ? 12 : 26) < 3; return inp; }
    /** A place on the road that does not burn and is not on its edge, near where he is. */
    const cool = (x: number) => { const bad = (x: number) => this.fires.some(f => Math.abs(x - f.x) < K.fire.half + 0.5 && P.z > Math.min(f.z0, f.z1) - 1.5 && P.z < Math.max(f.z0, f.z1) + 1.5); if (!road || !bad(x)) return x; for (let k = 0.5; k < 12; k += 0.5) for (const s of [1, -1]) if (Math.abs(x + s * k) < HALF - 1 && !bad(x + s * k)) return x + s * k; return x; };
    const swing = () => { inp.attack = skill > 0.7 ? tap : n % 24 < 3; }, idle = () => { const x = cool(clamp(P.x, -4.5, 4.5)); return Math.abs(x - P.x) > 0.3 ? go(x - P.x, 0) : inp; };
    /** Across his line, to the side with room. */
    const aside = (s0: number) => { const f = fwd(this.yaw), w = road ? HALF - 1.2 : A.cave.half - 1.5, s = Math.abs(P.x - f.z * s0 * 4) < w ? s0 : -s0; return go(-f.z * s, f.x * s); };
    const cut = () => { const f = clamp(q.z, -2, 1.6), s = q.x < 0 ? -1 : 1, at = this.within(ahead(this.p, this.yaw, f, s * 2)), near = hdist(at, P); run(at, near > 3); if (near < 1.4) { const w = this.dir(this.p.x - P.x, this.p.z - P.z), l = Math.hypot(w.x, w.z) || 1; inp.mx = w.x / l * 0.3; inp.mz = w.z / l * 0.3; inp.sprint = false; swing(); } return inp; };
    if (!a || a.kind === 'come') return this.phase === 'cave' && !a ? this.shelter(P, inp, run) : idle();
    if (this.phase === 'roof' && (a.kind === 'bolt' || a.kind === 'pant')) { if (this.inReach(P)) { inp.interact = n % (skill > 0.7 ? 6 : 14) < 3; if (skill > 0.7 || a.roll < 0.6) return inp; } if (a.kind === 'pant') return run(ahead(this.p, this.yaw, -2.6, q.x < 0 ? -2 : 2)); return inp; }
    if (a.kind === 'off' || a.kind === 'cry' || a.kind === 'wheel' && a.got !== 'miss' && !a.cut) { if (this.phase === 'cave') return this.shelter(P, inp, run); if (a.kind === 'off' && d > 7 && this.spat > K.spit.every - K.spit.warn && this.spat < K.spit.every - 0.15 - late && skill > 0.3) { return go(P.x > 0 ? -1 : 1, 0.6); } if (Math.abs(q.x) < 2.2 && Math.abs(q.z) < 7 && this.speed > 4) return aside(q.x < 0 ? -1 : 1); return idle(); }
    if (a.kind === 'pass') {
      if (this.phase === 'cave') { if (this.pillarOn(this.p, P, 1.7) >= 0) return inp; } const due = q.z / Math.max(6, this.speed); if (q.z < -3) return this.phase === 'road' || this.phase === 'blade' ? idle() : inp;
      const free = a.side ? -a.side : q.x < 0 ? -1 : 1; if (due < 0.17 - late * 0.5 && q.z > -2 && (Math.abs(q.x) < K.pass.half + 0.4 || a.side && q.x * a.side > 0)) { aside(free); inp.dodge = tap; return inp; }
      if (this.phase === 'road' && q.z < 2.4 && Math.abs(q.x) < 3.4 && skill > 0.6) { const w = this.dir(this.p.x - P.x, this.p.z - P.z), l = Math.hypot(w.x, w.z) || 1; inp.mx = w.x / l * 0.2; inp.mz = w.z / l * 0.2; inp.attack = tap; return inp; }
      if (due < (skill > 0.5 ? 0.75 : 0.5) - late && (Math.abs(q.x) < 2.3 || a.side && q.x * a.side > 0 && Math.abs(q.x) < 4.5)) return aside(free); return idle();
    }
    if (a.kind === 'rear' && !a.hit) { const at = ahead(this.p, this.yaw, K.rear.at), left = K.rear.down - a.t; if (left < 0.5 - late && hdist(P, at) < K.rear.r + 0.7) { go(P.x - at.x || 0.1, P.z - at.z); if (road && Math.abs(P.x) > HALF - 2) go(-P.x * 0.4, P.z - at.z); inp.dodge = left < 0.12 && tap; return inp; } return hdist(P, at) > K.rear.r + 1 ? run(ahead(this.p, this.yaw, -1.4, (q.x < 0 ? -1 : 1) * 2.6)) : cut(); }
    if (a.kind === 'kick' && !a.hit) { const left = K.kick.tell - a.t; if (q.z < 1 && d < K.kick.reach + 0.6) { aside(q.x < 0 ? -1 : 1); inp.dodge = left < 0.13 - late && left > -0.05 && tap; } return inp; }
    if ((a.kind === 'swat' || a.kind === 'cutL' || a.kind === 'cutR') && !a.hit) { const B = a.kind === 'swat' ? K.swat : K.cut, tell = a.dur < K.cut.dur && a.kind !== 'swat' ? K.cut.next : B.tell, left = tell - a.t; if (d < B.reach + 0.6) { if (left < 0.11 - late && left > -0.05) inp.parry = tap; } return inp; }
    if (a.kind === 'cleave' && !a.hit) { const left = K.cleave.tell - a.t; if (Math.abs(q.x) < K.cleave.half + 1 && left < 0.32 - late) { aside(q.x < 0 ? -1 : 1); inp.dodge = left < 0.14 && tap; } return inp; }
    if (a.kind === 'gout') { if (a.t > K.gout.tell - 0.12 + late && a.t < K.gout.tell + K.gout.burn) { const f = fwd(a.far), x = P.x - this.p.x, z = P.z - this.p.z, w = x * -f.z + z * f.x; if (Math.abs(w) < 3.4) { aside(w < 0 ? -1 : 1); inp.dodge = Math.abs(w) < 1.7 && tap; } } return inp; }
    if (a.kind === 'sweep') { const f = fwd(a.far), x = P.x - this.p.x, z = P.z - this.p.z, w = (x * -f.z + z * f.x) * -a.side; if (this.shut(this.p, P)) return inp; if (a.t < K.sweep.tell) return this.shelter(P, inp, run); if (w > -1 && w < 2 - late * 4 && x * f.x + z * f.z > 0) { go(f.z * a.side, -f.x * a.side); inp.dodge = tap; } return inp; }
    if (this.tender) return cut(); if (this.phase === 'cave') return this.shelter(P, inp, run); if (a.kind === 'wheel') return run(ahead(this.p, this.yaw, -0.5, (q.x < 0 ? -1 : 1) * 3)); return idle();
  }
  /** To where the nearest pillar stands between them. */
  private shelter(P: V3, inp: Input, run: (q: V3, s?: boolean) => Input) { let to: V3 | null = null, b = 1e9; PILLARS.forEach((p, i) => { if (this.pillars[i] >= 0) return; const l = hdist(p.p, this.p) || 1, q = v(p.p.x + (p.p.x - this.p.x) / l * 3.3, 0, p.p.z + (p.p.z - this.p.z) / l * 3.3), d = hdist(q, P) + (Math.abs(q.x) > A.cave.half - 1 || q.z < IN + 31 || q.z > A.cave.to - 1 ? 14 : 0) + (l < 7 ? 12 : 0); if (d < b) { b = d; to = q; } }); return to && hdist(to, P) > 0.7 ? run(to, hdist(to, P) > 2) : inp; }
  override hash() { return [this.pt, this.phase.length, this.p.x, this.p.z, this.yaw, this.speed, this.step, this.rear, this.wear, this.foiled, this.tip, this.sky, this.down, this.count, this.ash, this.fires.length, this.ride?.step ?? -1, this.act?.t ?? -1]; }
}
