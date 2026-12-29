import type { Input, Solid, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { clamp, DT, hdist, lerp, v } from '../math.ts';
import { Being } from './base.ts';
import type { Carry, EmperorSpec, Host } from './types.ts';
import { lens } from './emperor/lens.ts';
import { add, Ball, G, Shaft, turned, unit } from './emperor/sphere.ts';
import { box, E, FLOES, PLATES, ROAD, rowOf, SHELVES, SHOULDER, type Face } from './emperor/plan.ts';

/** Seconds, metres. He has no health: nothing here counts what Dante has done to him. */
export const K = {
  mill: 3.6, /** Each gale is two gusts with a lull between: the ice he stood behind gives way in it, and he must run to the next. */ beat: { still: 1.2, /** After one wind from each face he is silent this long, and that is the time to cross. */ hush: 5, open: 1.35, blow: 4.3, gust: 1.3 },
  /** The gales: metres a second, what holding fast leaves of it, and what each wind does. */
  gale: { push: 9.5, brace: 0.3, lee: 6.5, rime: 1.15, crack: 5, ire: 34, bite: 7, dark: 1.2, thrown: 16 },
  slam: { aim: 1.05, fall: 0.2, stuck: 3, up: 0.8, r: 5.4, dmg: 40 }, sweep: { set: 1.1, go: 1.8, back: 0.7, high: 2.6, dmg: 32 },
  wings: { tell: 1.35, stand: 3.4, half: 2.6, dmg: 34 }, spit: { every: 0.55, r: 2.6, n: 5, dur: 1, dmg: 26 }, stars: { r: 3.4, n: 7, every: 0.42, dur: 1.45, dmg: 30, waves: 3 },
  /** Cut deep enough, he beats his wings to tear himself loose, and his own wind freezes the hand to the lake (34.52): cuts before it, seconds to open and to blow, what it pushes. */
  rage: { cuts: 5, open: 0.9, blow: 1.3, push: 8 },
  /** Those who fell with him get up and drag themselves to the one living man: seconds they lie, seconds to rise, speed, reach; what their hold costs a second, presses to break it, and how long it lasts. */
  fallen: { lie: 2.4, rise: 0.9, go: 2.2, reach: 1.35, wear: 5, press: 4, hold: 3.2, rest: 3, hp: 2 },
  /** What he must have tried, once the hand is whole, before the other arm begins to tear loose. */ torn: 7,
  open: 8, window: 4, lull: 0.55, linger: 4.5,
  road: { every: 2.5, claw: 1.05, r: 3, dmg: 26, shake: 1, hold: 1.1, back: 7, ahead: 5, /** Steps before the shoulder from which he can leap to the faces, on the heave of the arm. */ up: 13 },
  answer: 2, slip: 12, bite: { t: 1.1, dmg: 28 },
  /** On the brow: frost for a blow, seconds of peace that end it, metres he rises for each blow. */
  brow: { frost: 0.11, thaw: 0.07, peace: 5, /** Blows it takes before letting go means anything. */ least: 7, rise: 4, slap: 3.4, tell: 1.15, r: 3, dmg: 24 },
  /** Down his side: speeds falling and holding, the ice that closes above, and the wind. */
  fall: { fast: 22, slow: 3.6, gain: 34, side: 10, lid: 8.4, lead: 26, near: 11, /** His hand comes down after Dante once: where, seconds from the first sign to the close, and what it takes. It gets whoever is holding on. */ snatch: { at: -8, tell: 1.15, dmg: 26 }, still: 2.1, open: 0.9, blow: 1.5, dmg: 18 },
} as const;
/** Half the breadth and length of his hand as it lies on the ice, and how far its middle is before the palm. */
const PALM = { x: 7.4, z: 11.5, on: 5.5 };
export const FACES: Face[] = ['pale', 'red', 'black'];
export type Phase = 'sleep' | 'mill' | 'gales' | 'eyes' | 'beast' | 'wound' | 'descent' | 'sphere' | 'rise' | 'won';
export type ActKind = 'slam' | 'sweep' | 'wings' | 'spit' | 'stars' | 'claw' | 'shake' | 'pluck';
export interface Act { kind: ActKind; t: number; at: V3; from: V3; hit: boolean; stuck: boolean; n: number; /** Where the wings stand: x of each wall. */ x: number[]; more: number }
export type RideId = 'bone' | 'lift' | 'jaws' | 'turn';
type Ask = 'attack' | 'interact' | 'jump' | 'dodge' | 'parry';
interface Beat { dur: number; ask?: Ask; n?: number; /** A bite or a claw that comes whether or not he is ready: answer inside this many seconds. */ fuse?: number; cue: string; hint?: string }
/** What Dante does on him. A step that asks waits for its button, `n` times; one with a fuse must be answered in time. */
export const RIDES: Record<RideId, Beat[]> = {
  // The greatest finisher in the game, on a hand. And then it heals.
  bone: [{ dur: 0.7, cue: 'mount' }, { dur: 0.7, ask: 'attack', cue: 'stab', hint: '{attack} Drive it in' }, { dur: 1.5, ask: 'attack', n: 3, cue: 'tear', hint: '{attack} {attack} {attack} Open him' }, { dur: 1.7, ask: 'attack', n: 5, cue: 'bare', hint: '{attack} {attack} {attack} To the bone' }, { dur: 1.6, cue: 'raise' }, { dur: 1.5, ask: 'attack', cue: 'through', hint: '{attack} Through' }, { dur: 2.6, cue: 'heal' }, { dur: 1, cue: 'leave' }],
  lift: [{ dur: 1.2, cue: 'close' }, { dur: 3.6, cue: 'rise' }, { dur: 1.2, ask: 'interact', n: 5, cue: 'pry', hint: '{interact} {interact} {interact} Force his fingers open' }, { dur: 1.2, ask: 'jump', cue: 'leap', hint: '{jump} Out, before the mouth' }],
  jaws: [
    { dur: 1.5, cue: 'mount' }, { dur: 0.7, ask: 'dodge', fuse: 1.25, cue: 'cassius-snap', hint: '{dodge} He bites' }, { dur: 1.5, ask: 'interact', n: 5, cue: 'cassius-wedge', hint: '{interact} {interact} {interact} Wedge the jaw with the sword' }, { dur: 1.1, ask: 'attack', cue: 'cassius-free', hint: '{attack} Break it out of the ice' },
    { dur: 1.6, ask: 'jump', cue: 'wing', hint: '{jump} On to the wing' }, { dur: 1.3, ask: 'parry', fuse: 1.2, cue: 'wing-hold', hint: '{parry} Hold fast, it beats' }, { dur: 1.2, ask: 'jump', cue: 'wing-leap', hint: '{jump} Now' },
    { dur: 0.6, ask: 'dodge', fuse: 0.95, cue: 'brutus-snap', hint: '{dodge} Listen for it' }, { dur: 0.6, ask: 'dodge', fuse: 0.75, cue: 'brutus-again' }, { dur: 1.1, ask: 'attack', n: 3, cue: 'brutus-tongue', hint: '{attack} {attack} {attack} Cut your way past' },
    { dur: 0.7, ask: 'dodge', fuse: 0.95, cue: 'judas-claw', hint: '{dodge} The claws that rake him' }, { dur: 1.4, ask: 'interact', n: 4, cue: 'judas-climb', hint: '{interact} {interact} {interact} Up the chin' }, { dur: 0.7, ask: 'dodge', fuse: 0.8, cue: 'judas-again' }, { dur: 2.8, cue: 'eye' }, { dur: 1.2, cue: 'crest' }],
  turn: [{ dur: 0.9, cue: 'seize' }, { dur: 5, ask: 'interact', n: 8, cue: 'roll', hint: '{interact} {interact} {interact} Turn round, with all your strength' }, /** The centre gives way: he is torn out of the hair and falls to it, and so does the lake, from every side. Here the ride lets him go; it takes him up again when he has come through. */ { dur: 3.6, cue: 'gather' }, /** Out, and he looks back: two legs stand in the air (34.88-90), and the stars. */ { dur: 6.5, cue: 'legs' }],
};
const mixV = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)), smooth = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** The order of his blows on the court, before and after the hand has healed. A figure: how many more follow at once. */
const HUNT = { first: ['slam', 'wings', 'sweep', 'slam1', 'spit'], second: ['stars', 'slam1', 'sweep1', 'stars', 'slam2', 'wings', 'spit', 'sweep1'] };
const at = (p: V3) => ROAD.reduce((b, s) => { const d = Math.hypot(p.x - s.p.x, p.z - s.p.z) + Math.abs(p.y - s.p.y) * 0.6; return d < b.d ? { d, i: s.i } : b; }, { d: 7, i: -1 }).i;

/** Lucifer, who cannot be killed. Five times he says "I will" (Isaiah 14:13-14) and heaves himself out of the ice, and each time the wind of his own wings freezes him back in (34.52). */
export class Emperor extends Being<EmperorSpec> {
  phase: Phase = 'sleep'; pt = 0;
  /** How far he has heaved himself out of the lake, metres. */ heave = 0;
  /** Which of him looks and where; jaws of the pale, red and black face, 0 shut. */ gaze = v(0, 6, 200); jaw = { pale: 0.1, red: 0.1, black: 0.1 };
  /** Wings, 0 folded to 1 opened wide, and the wind they make. */ spread = 0; wind = 0; beat: 'still' | 'opening' | 'blow' = 'still'; /** The faces that blow now. */ faces: Face[] = ['pale'];
  /** The free hand: where the palm is, how it turns, and how far it is shut. */ hand = { p: v(E.free.x, -12, E.free.z), yaw: 0, curl: 0.6, /** Bared to the bone, 0 to 1; it goes back to 0. */ bare: 0 };
  act: Act | null = null; ride: { id: RideId; step: number; t: number; go: boolean; wait: number; n: number; from: V3; answered: boolean } | null = null;
  /** Rime on Dante, 0 to 1: at 1 he cannot move. */ rime = 0; stiff = false; /** Light that is left, 1 to 0. */ dark = 0;
  floes = new Map(FLOES.map(f => [f.id, { up: 0, sunk: 0, /** What it does in this gale. */ will: 0 as -1 | 0 | 1 }])); plates = new Map(PLATES.map(p => [p.id, { k: 0 as 0 | 1 | 2 | 3, t: 0 }]));
  /** Stars that fell and lie burning in the court. */ embers: { id: string; /** Where it is now, and where it struck. */ p: V3; o: V3; t: number; /** 0 lying, 1 risen on its knees. */ up: number; yaw: number; age: number; hp: number }[] = []; private lit = 0;
  /** The fallen one that has hold of Dante. */ clasp: { id: string; t: number; n: number } | null = null; private spared = 0;
  /** His hand frozen to the lake by his own wings: 0 to 1. */ fast = 0; private rage = -1; /** Seconds the ice adds to how long the hand lies there. */ private held = 0; /** Where the edge of the hand throws a man it lands on. */ private shove: V3 | null = null; /** Metres he has still to rise on the brow. */ private rising = 0;
  /** Light in the scar, 0 to 1; frost up the arm that strikes it. */ light = 0.35; frost = 0; blows = 0; peace = 0;
  /** The descent: height on his side, steering, speed; the lid of new ice above. */ drop = { y: E.flank.top as number, x: 0, vy: 0, lid: E.flank.top + 26, held: false, struck: 0, /** Seconds since his hand reached for him; -1 before. */ snatch: -1 }; roll = 0;
  /** The little sphere: 0 to 1 how far it has packed together (`gather`), the ball while he is on it, the way up when it has burst. */ gather = 0; ball = new Ball(); shaft: Shaft | null = null; private brow = 0; private perch: V3 | null = null;
  healed = false; private cuts = 0; private inWindow = 0; private n = 0; private lull = 2; private gales = 0; private clock = 0; private stage = 0; private best = 0; /** Seconds left in which he tears at his other arm and does nothing else. */ private strain = 0; private row = 0; private told = new Set<string>(); private say = -1; private step = 0; private safe = v(0, 0, E.floe.from + 4);
  constructor(s: EmperorSpec) { super(s); this.solids = this.build(); }
  get carry(): Carry | null { const R = this.ride; if (R?.id === 'turn' && R.step === 2) return null; if (!R) return this.phase === 'descent' ? { id: this.drop.held ? 'descent-hold' : 'descent-fall', t: this.pt, dur: 99, waits: false } : null; const B = RIDES[R.id][R.step] ?? RIDES[R.id].at(-1)!; return { id: `${R.id}-${B.cue}`, t: R.go ? R.t : R.wait, dur: R.go ? B.dur : B.fuse ?? B.dur, waits: !R.go }; }

  // --- frames ----
  world(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw); return v(p.x + q.x * c + q.z * s, p.y + q.y, p.z - q.x * s + q.z * c); }
  mine(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw), x = q.x - p.x, z = q.z - p.z; return v(x * c - z * s, q.y - p.y, x * s + z * c); }
  private dir(x: number, z: number): V3 { const c = Math.cos(this.spec.yaw), s = Math.sin(this.spec.yaw); return v(x * c + z * s, 0, -x * s + z * c); }
  /** The hand as it lies: the middle of it, fingers and all. */
  private palm() { const H = this.hand; return v(H.p.x + Math.sin(H.yaw) * PALM.on, 0, H.p.z + Math.cos(H.yaw) * PALM.on); }
  /** From a point to the edge of the hand, 0 inside it; and the way out to its nearer side. */
  private fromHand(q: V3) { const c = this.palm(), s = Math.sin(this.hand.yaw), k = Math.cos(this.hand.yaw), dx = q.x - c.x, dz = q.z - c.z, x = dx * k - dz * s, z = dx * s + dz * k; return { d: Math.hypot(Math.max(0, Math.abs(x) - PALM.x), Math.max(0, Math.abs(z) - PALM.z)), x, z, out: (w: number) => { const to = (x < 0 ? -1 : 1) * w; return v(c.x + to * k + z * s, q.y, c.z - to * s + z * k); } }; }
  private solid(id: string, c: V3, hx: number, hy: number, hz: number, yaw = 0, climb = false): Solid { return box(`${this.spec.id}.${id}`, this.world(c), hx, hy, hz, yaw + this.spec.yaw, climb); }
  private build(): Solid[] {
    const F = E.floe, out: Solid[] = [], p = this.phase;
    if (p === 'sleep' || p === 'mill' || p === 'gales' || p === 'eyes') for (const f of FLOES) { const s = this.floes.get(f.id)!; out.push(this.solid(f.id, v(f.p.x, s.up * F.lift - s.sunk * 9 - F.thick / 2, f.p.z), F.w / 2, F.thick / 2, F.d / 2, 0, true)); }
    if (p === 'sleep' || p === 'mill' || p === 'gales' || p === 'eyes') { for (const q of PLATES) if (this.plates.get(q.id)!.k < 3) out.push(this.solid(q.id, v(q.p.x, -E.floe.thick / 2, q.p.z), E.court.w / 2, E.floe.thick / 2, E.court.d / 2)); out.push(this.solid('laid', v(E.laid.x - 3, 1.2, E.laid.z - 10), 6, 1.2, 9, 0, true)); }
    if (this.act?.kind === 'wings' && this.act.hit) this.act.x.forEach((x, i) => out.push(this.solid(`wing${i}`, v(x, 7, (E.court.z0 + E.court.z1) / 2), 0.7, 8, 37)));
    if (this.act?.stuck && !this.shove) out.push(this.solid('hand', { ...this.palm(), y: 1.4 }, PALM.x, 1.7, PALM.z, this.hand.yaw)); if (this.act?.stuck) { /* The wrist goes back from it towards the root of the arm: nobody stands inside it. */ const x = E.free.x - this.hand.p.x, z = E.free.z - this.hand.p.z, l = Math.hypot(x, z) || 1; out.push(this.solid('wrist', v(this.hand.p.x + x / l * 9.5, 2.4, this.hand.p.z + z / l * 9.5), 3.2, 2.8, 6.5, Math.atan2(-x, -z))); }
    this.embers.forEach((e, i) => e.up === 0 && out.push(this.solid(`ember${i}`, v(e.p.x, 1.1, e.p.z), 1.3, 1.6, 1.3, i)));
    if (p === 'beast') { for (const s of ROAD) out.push(this.solid(`road${s.i}`, v(s.p.x, s.p.y - 3, s.p.z), 4.6, 3, s.run / 2 + 0.35, s.yaw)); out.push(this.solid('shoulder', v(SHOULDER.x, SHOULDER.y - 3, SHOULDER.z), 11, 3, 11)); }
    if (p === 'wound') out.push(this.solid('brow', v(E.brow.c.x, E.brow.c.y + this.heave - 2, E.brow.c.z), E.brow.r, 2, E.brow.r));
    if (p === 'descent') out.push(this.solid('brow', v(E.brow.c.x, E.brow.c.y + this.brow - 2, E.brow.c.z), E.brow.r, 2, E.brow.r));
    if (p === 'sphere') out.push(this.solid('orb', v(G.at.x, this.ball.floor - 2, G.at.z), 600, 2, 600)); if (p === 'rise' && this.perch) out.push(this.solid('perch', v(this.perch.x, this.perch.y - 1.7, this.perch.z), 1, 0.5, 1));
    if (p === 'won') out.push(this.solid('below', v(E.flank.x, E.hip - 8, 40), 40, 2, 40));
    return out;
  }
  /** What Dante can take in his hand here: the ice of the lake while the wings blow, and the fire of the stars that lie in the court. Offered afresh whenever it is not there, so a death takes nothing away. */
  private readonly taken = new Map<string, V3>(); private readonly mark = { id: 'emperor.hand', p: v(), r: 5, h: 6 };
  private elements(h: Host) {
    const M = h.matter, lake = `${this.spec.id}.lake`, sea = this.phase === 'mill' || this.phase === 'gales', fire = this.phase === 'eyes';
    if (!sea) M.withdraw(lake); else if (!M.left(lake)) { const c = this.world(v(0, -0.3, (E.court.z0 + E.floe.from) / 2)); M.offer({ id: lake, kind: 'ice', full: 6, unseen: true, zone: { c, h: v(42, 0.5, (E.floe.from - E.court.z0) / 2) } }); }
    if (this.phase === 'gales' && this.wind > 0) M.blow({ c: this.world(v(0, 5, 200)), h: v(60, 20, 130) }, this.dir(0, 1), 16 * this.wind);
    for (const id of this.taken.keys()) if (!fire || !this.embers.some(e => e.id === id)) { M.withdraw(id); this.taken.delete(id); }
    for (const e of this.embers) if (this.taken.has(e.id)) Object.assign(this.taken.get(e.id)!, this.world(e.p)); for (const e of this.embers) if (!this.taken.has(e.id)) { const p = this.world(e.p); this.taken.set(e.id, p); M.offer({ id: e.id, kind: 'fire', full: 1.5, once: true, unseen: true, p }); if (this.healed) this.once(h, 'fire', 'What fell is still burning. {hand} Take it, and throw it at his hand'); } else if (M.left(e.id) < 0.06) e.t = 0;
    // Steel he heals at once. The fire of a star that fell with him he does not: he snatches the hand away and tears at the other arm the sooner.
    if (fire && this.healed) { this.mark.p = this.world(v(this.hand.p.x, this.hand.p.y - 2, this.hand.p.z)); if (!M.targets.includes(this.mark)) M.targets.push(this.mark); const hit = M.struck.find(q => q.target === this.mark.id && q.kind === 'fire'); if (hit) { this.stage += 2; h.cue('hand-burns', hit.p, hit.mass); h.addIre(12); if (this.act?.kind === 'slam' || this.act?.kind === 'sweep') { this.act = null; this.lull = 1.6; this.renew(h); } } }
    else if (M.targets.includes(this.mark)) M.targets.splice(M.targets.indexOf(this.mark), 1);
  }
  private renew(h: Host) { this.solids = this.build(); h.rebuild(); }
  private once(h: Host, key: string, text: string) { if (!this.told.has(key)) { this.told.add(key); h.say('hint', text); } }
  private go(h: Host, p: Phase) { this.phase = p; this.to(p); this.pt = 0; this.act = null; this.lull = 1.4; this.stage = 0; h.flag(`${this.spec.id}.${p}`); h.cue(`phase-${p}`, this.world(E.heads)); this.renew(h); }
  private setDown(h: Host, q: V3, dmg: number) { h.release(); h.place(this.world(v(q.x, q.y + 0.05, q.z))); if (dmg) h.hurt(dmg, null); }
  private begin(kind: ActKind, q: V3, more = 0): Act { return this.act = { kind, t: 0, at: { ...q }, from: { ...this.hand.p }, hit: false, stuck: false, n: 0, x: [], more }; }

  // --- a tick ----
  tick(h: Host, inp: Input) {
    this.pt += DT; h.rouse(); this.pose(h);
    if (this.ride) { this.riding(h, inp); }
    else switch (this.phase) {
      case 'sleep': this.go(h, 'mill'); h.say('objective', 'Go toward the thing that turns in the fog'); break;
      case 'mill': if (this.pt > K.mill) { this.go(h, 'gales'); } break;
      case 'gales': this.blowing(h, inp); break;
      case 'eyes': this.eyes(h, inp); break;
      case 'beast': this.beast(h, inp); break;
      case 'wound': this.wound(h, inp); break;
      case 'descent': this.descend(h, inp); break;
      case 'sphere': this.onBall(h); break;
      case 'rise': this.rising_(h, inp); break;
    }
    this.elements(h); this.camera = lens(this, h.player.p);
  }
  /** How wide the mouth stands that Dante is in, while he is in it; null for one that is chewing by itself. He stands on the jaw, so this is how far down it carries him; the bite itself is the picture's. */
  private mouth(f: Face, cue: string): number | null {
    const who = { pale: 'cassius', red: 'judas', black: 'brutus' }[f], R = this.ride!, id = cue.replace('jaws-', '');
    if (id === 'mount') return f === 'pale' ? 0.6 : null; if (id === 'eye' || id === 'crest') return f === 'red' ? 0.2 : null; if (!id.startsWith(who)) return null;
    // As far as a man with a sword upright can hold it open; and at the last, near enough shut for both rows of teeth to be a ladder.
    if (id === 'cassius-wedge') return R.go ? 0.47 : 0.41 + 0.01 * R.n; return ({ 'cassius-free': 0.6, 'brutus-tongue': 0.55, 'judas-claw': 0.6, 'judas-climb': 0.35 } as Record<string, number>)[id] ?? 0.75;
  }
  private pose(h: Host) {
    const P = this.mine(h.player.p), k = (r: number) => 1 - Math.exp(-DT * r), blind = this.phase === 'mill' || this.phase === 'gales'; const look = blind ? v(0, 30, 300) : /* He stands round the little sphere from Dante, and only the picture knows where: before him and a little below. */ this.phase === 'sphere' || this.phase === 'rise' ? v(0, 66, 84) : P; this.gaze.x += (look.x - this.gaze.x) * k(4); this.gaze.y += (look.y - this.gaze.y) * k(4); this.gaze.z += (look.z - this.gaze.z) * k(4);
    const rise = this.phase === 'gales' ? 3 * this.spread : this.phase === 'eyes' ? 6 : this.phase === 'beast' ? 12 : this.phase === 'wound' ? this.heave : this.phase === 'descent' ? 30 - 34 * Math.min(1, this.pt / 14) : this.phase === 'won' || this.phase === 'sphere' || this.phase === 'rise' ? -6 : 0; if (this.phase !== 'wound') this.heave += (rise - this.heave) * k(1.4);
    const chew = (o: number) => 0.12 + 0.12 * Math.max(0, Math.sin(this.pt * 2.2 + o)), B = this.carry?.id ?? ''; for (const f of FACES) { const open = this.wind > 0 && this.faces.includes(f) ? 0.8 : this.phase === 'wound' && this.act ? 0.9 : this.ride?.id === 'jaws' && this.mouth(f, B) !== null ? this.mouth(f, B)! : chew(FACES.indexOf(f) * 2); this.jaw[f] += (open - this.jaw[f]) * k(7); }
    this.hand.bare = Math.max(0, this.hand.bare - (B === 'bone-heal' || !this.ride ? DT / 2.2 : 0));
    if (!this.act && !this.ride && this.phase !== 'gales' && this.phase !== 'mill' && this.phase !== 'sphere' && this.phase !== 'rise') { const q = this.phase === 'eyes' ? v(34 + 3 * Math.sin(this.pt), 12 + 2 * Math.sin(this.pt * 0.8), 118) : this.phase === 'beast' ? v(10, 74, 60) : v(30, 80, 44); this.reach(q, 2.4, 0.3); }
  }
  private reach(q: V3, rate: number, curl: number) { const k = 1 - Math.exp(-DT * rate), H = this.hand; H.p.x += (q.x - H.p.x) * k; H.p.y += (q.y - H.p.y) * k; H.p.z += (q.z - H.p.z) * k; H.curl += (curl - H.curl) * k; H.yaw += (clamp((H.p.x - E.free.x) / Math.max(20, H.p.z - 40), -1.2, 1.2) - H.yaw) * k; }

  // --- I. "I will ascend into heaven": three winds ----
  /** Is Dante behind something that stands, his own ice as well? The wind comes from him, along +Z. */
  private lee(h: Host) { const p = h.player.p, a = v(p.x, p.y + 1, p.z), d = this.dir(0, -1); return h.world.ray(a, v(a.x + d.x * K.gale.lee, a.y, a.z + d.z * K.gale.lee)) < 1; }
  /** One stroke of the wings: calm, opening, and the blow. True on the tick a blow has ended. */
  private flap(h: Host, still: number, open: number, blow: number, gust = 0): boolean {
    const was = this.beat; this.clock += DT; const c = this.clock; this.beat = c < still ? 'still' : c < still + open ? 'opening' : 'blow'; const w = c - still - open;
    this.spread = this.beat === 'still' ? 0.12 + 0.06 * Math.sin(this.pt) : this.beat === 'opening' ? smooth((c - still) / open) : 0.6 + 0.4 * Math.cos(w / blow * Math.PI * 4); const puff = (a: number, b: number) => clamp(Math.min((w - a) / 0.3, (b - w) / 0.3), 0, 1); this.wind = this.beat !== 'blow' ? 0 : gust ? Math.max(puff(0, gust), puff(blow - gust, blow)) : clamp(Math.min(w / 0.35, (blow - w) / 0.4), 0, 1);
    if (gust && this.beat === 'blow' && w >= gust && w - DT < gust) this.give(h); if (gust && this.beat === 'blow' && w >= blow - gust && w - DT < blow - gust) h.cue(`gale-${this.faces[0]}`, this.world(E.heads), this.faces.length);
    if (this.beat !== was && this.beat !== 'still') h.cue(this.beat === 'opening' ? 'wings-open' : `gale-${this.faces[0]}`, this.world(E.heads), this.faces.length); if (c < still + open + blow) return false; this.clock = 0; this.wind = 0; this.beat = 'still'; h.cue('gale-ends', h.player.p); return true;
  }
  /** The first gust has broken the ice he stood behind. The next row still stands. */
  private give(h: Host) { const rows = new Set(FLOES.filter(f => this.floes.get(f.id)!.will > 0).map(f => f.row)), first = Math.min(...rows); if (rows.size < 2) return; for (const f of FLOES) { const s = this.floes.get(f.id)!; if (s.will > 0 && f.row === first) { s.will = 0; h.cue('floe-breaks', this.world(v(f.p.x, 1.5, f.p.z))); } } this.once(h, 'next', 'It is breaking. Run to the next before he beats again'); }
  /** What each face's wind does to a man who stands in it. */
  private blown(h: Host, inp: Input, push: number) {
    const G = K.gale, P = h.player, on = this.wind > 0 && !this.lee(h) && P.state !== 'dead', hold = inp.parry ? G.brace : 1, has = (f: Face) => this.wind > 0 && this.faces.includes(f);
    this.dark += ((has('black') || this.beat === 'opening' && this.faces.includes('black') ? 1 : 0) - this.dark) * (1 - Math.exp(-DT * 2.4));
    if (on) { const d = this.dir(0, 1), k = push * hold * this.wind * DT; P.p.x += d.x * k; P.p.z += d.z * k; h.world.push(P.p, 0.35, 1.8, 0.45); }
    // Impotence: he stiffens. Struggle breaks it.
    this.rime = clamp(this.rime + (on && has('pale') ? DT / G.rime * this.wind * (Math.hypot(inp.mx, inp.mz) > 0.3 ? 0.75 : 1.2) : -DT * 0.35), 0, 1);
    if (this.rime >= 1 && !this.stiff) { this.stiff = true; this.step = 0; h.cue('frozen', P.p); this.once(h, 'stiff', '{attack} {attack} {attack} Break out of the ice'); }
    if (this.stiff) { h.seat(P.p, P.yaw); h.wear(4 * DT); if (h.pressed('attack') || h.pressed('jump') || h.pressed('dodge')) { this.step++; h.cue('crack', P.p, this.step / G.crack); } if (this.step >= G.crack) { this.stiff = false; this.rime = 0.25; h.release(0, 2, 0); h.cue('shattered', P.p); } }
    // Hatred: it is his own anger that burns him.
    if (on && has('red')) { h.addIre(G.ire * hold * this.wind * DT); h.wear(G.bite * hold * this.wind * DT); if (h.blow) h.wear(6); }
  }
  /** The ice answers each beat: floes ride up in rows, to stand behind; and in the black wind some go under. */
  private split(h: Host) {
    const row = clamp(rowOf(this.mine(h.player.p).z), 0, E.floe.rows - 1), black = this.faces.includes('black'); for (const f of FLOES) { const s = this.floes.get(f.id)!, odd = (f.i + f.row + this.gales) % 2 === 0; s.will = (f.row === row + 1 || f.row === row + 2) && odd ? 1 : black && f.row >= row - 2 && f.row <= row + 3 && !odd && f.row !== row ? -1 : 0; if (s.will) h.cue(s.will > 0 ? 'floe-rises' : 'floe-sinks', this.world(f.p)); }
  }
  private ice(h: Host) {
    for (const f of FLOES) { const s = this.floes.get(f.id)!, up = s.will > 0 && this.beat !== 'still' ? 1 : 0, sunk = s.will < 0 && this.beat === 'blow' ? 1 : 0, u = clamp(s.up + clamp(up - s.up, this.beat === 'blow' ? -DT / 0.3 : -DT / 0.9, DT / 0.8), 0, 1), d = clamp(s.sunk + clamp(sunk - s.sunk, -DT / 0.8, DT / 0.7), 0, 1); if (u === s.up && d === s.sunk) continue; s.up = u; s.sunk = d; const o = this.solids.find(q => q.id === `${this.spec.id}.${f.id}`); if (o) h.move(o, this.world(v(f.p.x, smooth(u) * E.floe.lift - smooth(d) * 9 - E.floe.thick / 2, f.p.z))); }
  }
  /** Through the ice: he is out again, colder, where it last bore him. */
  private under(h: Host) { const P = this.mine(h.player.p); if (P.y > -3.2) { if (h.player.state === 'ground' && P.y > -0.5 && P.y < 1) { const f = FLOES.find(f => Math.abs(f.p.x - P.x) < 6 && Math.abs(f.p.z - P.z) < 5); if (!f || this.floes.get(f.id)!.will >= 0) this.safe = f ? v(f.p.x, 0, f.p.z) : v(P.x, 0, P.z); } return; } this.stiff = false; h.cue('under', h.player.p); this.rime = 0.5; this.setDown(h, this.safe, K.gale.thrown); }
  private blowing(h: Host, inp: Input) {
    const P = this.mine(h.player.p), was = this.beat; const done = this.flap(h, this.gales < 3 ? K.beat.still : K.beat.hush, K.beat.open, K.beat.blow, K.beat.gust); if (was === 'still' && this.beat === 'opening') { this.split(h); if (this.gales === 0) h.say('hint', 'He opens his wings. Get behind the ice that rises'); else if (this.faces[0] === 'red') this.once(h, 'red', 'The red face hates. Do not strike. {parry} Hold fast'); else if (this.faces[0] === 'black') this.once(h, 'black', 'The black face knows nothing. Trust only the ice that shines'); if (this.gales === 1) this.once(h, 'own', 'Or make your own. Hold {hand} to lift ice from the lake, set it down with {parry}, and stand behind it'); }
    if (done) { for (const b of [...h.matter.blocks]) h.matter.crush(b.id, this.spec.id, this.spec.yaw); this.gales++; this.faces = [FACES[this.gales % 3]]; }
    this.ice(h); this.blown(h, inp, K.gale.push); this.under(h); this.row = Math.max(this.row, rowOf(P.z));
    if (P.z < E.court.z1 + 14 && this.gales >= 3 && this.beat === 'still' && !this.stiff) { this.wind = this.spread = this.dark = this.rime = 0; for (const s of this.floes.values()) { s.will = 0; s.up = s.sunk = 0; } this.go(h, 'eyes'); h.say('objective', 'He has seen you'); }
  }

  // --- II. "I will exalt my throne above the stars of God": he notices ----
  private eyes(h: Host, inp: Input) {
    this.spread += ((this.act?.kind === 'wings' ? 1 : 0.35) - this.spread) * (1 - Math.exp(-DT * 3)); this.under(h); this.rime = Math.max(0, this.rime - DT * 0.4); this.dark *= 0.97; const P = this.mine(h.player.p); if (P.z > E.court.z1 + 6) { const d = this.dir(0, -1); h.player.p.x += d.x * 6 * DT; h.player.p.z += d.z * 6 * DT; }
    for (const q of PLATES) { const s = this.plates.get(q.id)!; if (s.k !== 2) continue; s.t += DT; if (s.t > 1.1) { s.k = 3; h.cue('plate-falls', this.world(q.p)); this.renew(h); } }
    this.fallen(h, P); const e = this.embers.length; this.embers = this.embers.filter(x => (x.t -= DT) > 0); if (e !== this.embers.length) this.renew(h);
    if (this.healed && this.stage >= K.torn && !this.act) { if (this.strain <= 0) { this.strain = 10; h.cue('strain', this.world(E.laid)); } if ((this.strain -= DT) <= 0) { this.stage = K.torn - 1; this.lull = 0.2; } this.lull = Math.max(this.lull, 0.05 + 2 * DT); this.once(h, 'laid', 'His other arm is breaking loose. Get on it'); if (hdist(P, v(E.laid.x - 3, 0, E.laid.z - 10)) < 10.5 && h.pressed('interact')) { this.start(h, 'lift'); return; } }
    if (this.act) { this.acting(h, inp, P); return; }
    if ((this.lull -= DT) > 0) return; const L = this.healed ? HUNT.second : HUNT.first, w = L[this.n++ % L.length]; if (this.healed) this.stage++; this.deal(h, w.replace(/\d/, '') as ActKind, +(w.match(/\d/)?.[0] ?? 0), P);
  }
  private deal(h: Host, kind: ActKind, more: number, P: V3) {
    const q = v(clamp(P.x, -34, 36), 0, clamp(P.z, E.court.z0 + 4, E.court.z1 + 5)), a = this.begin(kind, q, more); h.cue(`${kind}-tell`, this.world(kind === 'wings' || kind === 'stars' ? E.heads : q));
    if (kind === 'wings') { const o = this.n % 2 ? 0 : 7; a.x = [-28, -14, 0, 14, 28].map(x => x + o).filter(x => Math.abs(x) < 40); this.once(h, 'wings', 'His wings come down as walls. Stand between them'); }
    if (kind === 'spit') this.once(h, 'spit', 'What is left of Judas. Keep moving'); if (kind === 'stars') this.once(h, 'stars', 'The roof of Hell is falling');
  }
  private crack(h: Host, q: V3) { const p = PLATES.find(p => Math.abs(p.p.x - q.x) <= E.court.w / 2 && Math.abs(p.p.z - q.z) <= E.court.d / 2); if (!p) return; const s = this.plates.get(p.id)!; if (s.k === 0) s.k = 1; else if (s.k === 1 && !p.kept) { s.k = 2; s.t = 0; h.cue('plate-breaks', this.world(p.p)); } }
  private acting(h: Host, inp: Input, P: V3) {
    const a = this.act!; a.t += DT; const X = h.untouchable, end = (rest: number = K.lull) => { this.act = null; this.lull = rest; this.renew(h); };
    switch (a.kind) {
      case 'slam': {
        const S = K.slam, till = S.aim + S.fall + S.stuck + this.held; if (a.t < S.aim) { if (a.t < S.aim - 0.4) /* Not on to his own other hand, that lies in the ice at the left. */ a.at = v(clamp(P.x, P.z > 122 ? -14 : -30, 36), 0, clamp(P.z, E.court.z0 + 4, E.court.z1 + 5)); this.reach(v(a.at.x, 17, a.at.z), 7, 0.9); return; }
        if (!a.hit) { this.reach(v(a.at.x, 0.6, a.at.z), 34, 0.9); if (a.t < S.aim + S.fall) return; a.hit = true; this.held = 0; h.cue('slam', this.world(a.at)); h.crush(this.world(a.at), S.r); this.crack(h, a.at); const lit = this.embers.filter(e => hdist(e.p, a.at) < S.r); if (lit.length) { for (const e of lit) this.quench(h, e, 'angel-crushed'); this.stage += 2; h.cue('hand-burns', this.world(this.hand.p), 1); h.addIre(12); if (hdist(P, a.at) < S.r && P.y < 3 && !X) h.hurt(S.dmg, this.world(a.at)); this.once(h, 'lure', 'He burns himself on those who fell with him. Let him strike where they are'); end(1.6); return; } if (hdist(P, a.at) < S.r && P.y < 3 && !X) h.hurt(S.dmg, this.world(a.at)); if (a.more > 0) { a.more--; a.hit = false; a.t = 0.25; h.cue('slam-tell', this.world(P)); return; } a.stuck = !this.healed || a.n === 0; this.inWindow = 0; { const F = this.fromHand(P); if (a.stuck && F.d < 0.4 && P.y < 3) this.shove = F.out(PALM.x + 0.5); } this.renew(h); if (!this.healed) this.once(h, 'hand', 'Cut his hand open'); return; }
        this.reach(v(a.at.x, 0.6, a.at.z), 20, 0.8);
        // Thrown clear, not put there: the hand is stone to him again once he is out from under it.
        if (this.shove) { const o = this.world(this.shove), X = h.player.p, x = o.x - X.x, z = o.z - X.z, l = Math.hypot(x, z), k = Math.min(1, 42 * DT / (l || 1)); X.x += x * k; X.z += z * k; if (k >= 1) { this.shove = null; this.renew(h); } }
        if (a.stuck && h.blow && this.fromHand(this.mine(h.blow.p)).d < 2.4) { const k = Math.min(h.blow.heavy ? 2 : 1, this.fast >= 1 || this.healed ? 9 : Math.min(K.window - this.inWindow, K.open - 1 - this.cuts)); if (k > 0) { this.inWindow += k; this.cuts += k; h.cue('cut', h.blow.p, this.cuts / K.open); a.t = Math.min(a.t, till - 0.5); if (this.healed) this.once(h, 'vain', 'The cut is ice before it can bleed'); else if (this.cuts >= K.open) { h.cue('opened', this.world(this.hand.p)); h.say('hint', '{interact} Get on his hand'); a.t = till - K.linger; } } }
        if (a.stuck && !this.healed && this.cuts >= K.rage.cuts) this.tears(h, inp, a, till);
        if (a.stuck && !this.healed && this.cuts >= K.open && this.fromHand(P).d < 2.6 && P.y < 5 && h.pressed('interact')) { this.start(h, 'bone'); return; }
        if (a.stuck && this.healed && a.t > S.aim + S.fall + 1.3 || a.t > S.aim + S.fall + S.stuck + this.held) end(); return;
      }
      case 'sweep': {
        const S = K.sweep, z = a.at.z, dir = a.n % 2 ? 1 : -1, x0 = -dir * 46; if (a.t < S.set) { a.at.z = lerp(a.at.z, clamp(P.z, E.court.z0 + 5, E.court.z1 + 4), a.t < S.set - 0.4 ? 0.1 : 0); this.reach(v(x0, 2, a.at.z), 6, 0.1); return; }
        const u = (a.t - S.set) / S.go; if (u < 1) { this.hand.p = v(lerp(x0, -x0, u), 1.8, z); if (!a.hit && Math.abs(P.x - this.hand.p.x) < 4.4 && Math.abs(P.z - z) < 9 && P.y < S.high && !X) { a.hit = true; h.hurt(S.dmg, this.world(this.hand.p)); } if (this.embers.length) { const n = this.embers.length; this.embers = this.embers.filter(e => Math.abs(e.p.x - this.hand.p.x) > 3 || Math.abs(e.p.z - z) > 8 || (e.up > 0 && h.cue('angel-crushed', this.world(e.p)), false)); if (n !== this.embers.length) { this.renew(h); h.cue('ember-swept', this.world(this.hand.p)); } } return; }
        if (a.more > 0) { a.more--; a.n++; a.hit = false; a.t = S.set - 0.75; h.cue('sweep-tell', this.world(this.hand.p)); return; } if (a.t > S.set + S.go + S.back) end(); return;
      }
      case 'wings': {
        const W = K.wings; if (a.t < W.tell) return; if (!a.hit) { a.hit = true; h.cue('wings-fall', this.world(v(0, 0, 130)), a.x.length); const x = a.x.find(x => Math.abs(P.x - x) < W.half); if (x !== undefined && P.y < 9) { if (!X) h.hurt(W.dmg, null); const o = v(x + (P.x < x ? -1.5 : 1.5), P.y, P.z), q = this.world(o); h.player.p.x = q.x; h.player.p.z = q.z; } this.embers = []; this.renew(h); }
        // In the lane between two wings there is one way for what he spits to go.
        const n = Math.floor((a.t - W.tell - 0.5) / 0.75); if (n >= a.n && n < 3 && a.t > W.tell + 0.5) { a.n = n + 1; const q = v(P.x, 0, clamp(P.z, 102, 172)); h.cue('spit', this.world(E.heads)); h.strike(this.world(q), K.spit.r, K.spit.dur, K.spit.dmg); } if (a.t > W.tell + W.stand) { h.cue('wings-lift', this.world(v(0, 0, 130))); end(); } return;
      }
      case 'spit': { const S = K.spit, n = Math.floor((a.t - 0.7) / S.every); if (n >= a.n && n < S.n && a.t > 0.7) { a.n = n + 1; h.cue('spit', this.world(E.heads)); const s = this.mine(v(h.player.p.x + h.player.vel.x * 0.5, 0, h.player.p.z + h.player.vel.z * 0.5)); h.strike(this.world(v(clamp(s.x, -41, 41), 0, clamp(s.z, 101, 173))), S.r, S.dur, S.dmg); } if (a.t > 0.7 + S.n * S.every + S.dur) end(); return; }
      case 'stars': {
        const S = K.stars, n = Math.floor((a.t - 1) / S.every); if (n >= a.n && n < S.n && a.t > 1) { a.n = n + 1; const q = n % 3 === 0 ? v(P.x, 0, P.z) : v(P.x + (h.rand() - 0.5) * 26, 0, P.z + (h.rand() - 0.5) * 22); q.x = clamp(q.x, -40, 40); q.z = clamp(q.z, 102, 172); h.cue('star', this.world(q), n); h.strike(this.world(q), S.r, S.dur, S.dmg); a.x.push(q.x, q.z, a.t + S.dur); }
        for (let i = 0; i < a.x.length; i += 3) if (a.x[i + 2] > 0 && a.t >= a.x[i + 2]) { a.x[i + 2] = -1; const q = v(a.x[i], 0, a.x[i + 1]); h.cue('star-lands', this.world(q)); this.crack(h, q); if (hdist(q, P) > 3 && this.embers.length < 6) { this.embers.push({ id: `${this.spec.id}.star${this.lit++ % 40}`, p: q, o: { ...q }, t: 14, up: 0, yaw: this.lit * 2.4, age: 0, hp: K.fallen.hp }); this.renew(h); } } if (a.t > 1 + S.n * S.every + S.dur + 0.2) end(0.9); return;
      }
      default: void inp; end();
    }
  }

  /** He beats his wings to get the hand free, and that is what holds it. */
  private tears(h: Host, inp: Input, a: Act, until: number) {
    const G = K.rage; if (this.fast >= 1) return; if (this.rage < 0) { this.rage = 0; h.cue('rage-open', this.world(E.heads)); this.once(h, 'rage', 'He beats his wings to tear it loose. {parry} Hold fast'); } this.rage += DT; a.t = Math.min(a.t, until - 0.6);
    this.spread = smooth(this.rage / G.open); const w = this.rage - G.open; if (w < 0) return; if (w - DT < 0) { this.faces = ['red']; h.cue('gale-red', this.world(E.heads), 1); }
    this.wind = clamp(Math.min(w / 0.25, (G.blow - w) / 0.3), 0, 1); this.fast = clamp(w / G.blow, 0.01, 0.99); const P = h.player; if (P.state !== 'dead' && !this.lee(h)) { const d = this.dir(0, 1), k = G.push * this.wind * (inp.parry ? K.gale.brace : 1) * DT; P.p.x += d.x * k; P.p.z += d.z * k; h.world.push(P.p, 0.35, 1.8, 0.45); }
    if (w >= G.blow) { this.fast = 1; this.wind = 0; this.held = 8.4; h.cue('hand-frozen', this.world(this.hand.p)); this.once(h, 'fast', 'His own wind has frozen his hand to the lake. Now cut'); }
  }
  /** One of the fallen is gone. */
  private quench(h: Host, e: Emperor['embers'][number], cue: string) { e.t = 0; h.cue(cue, this.world(e.p)); if (this.clasp?.id === e.id) { this.clasp = null; this.spared = K.fallen.rest; h.release(0, 3, 0); } }
  /** They want what he has, a way out, and all they can do is hold him. */
  private fallen(h: Host, P: V3) {
    const F = K.fallen, X = h.player; this.spared = Math.max(0, this.spared - DT); let rose = false;
    for (const e of this.embers) {
      e.age += DT; if (e.age < F.lie || e.t <= 0) continue; if (e.up === 0) { rose = true; h.cue('angel-rises', this.world(e.p)); this.once(h, 'fallen', 'Those who fell with him. They cling to what lives'); } e.up = Math.min(1, e.up + DT / F.rise);
      if (h.blow && this.clasp?.id !== e.id && hdist(this.mine(h.blow.p), e.p) < 1.9) { e.hp -= h.blow.heavy ? 2 : 1; h.cue('angel-cut', h.blow.p); if (e.hp <= 0) { this.quench(h, e, 'angel-breaks'); h.addIre(6); continue; } }
      if (this.clasp?.id === e.id) continue; const d = hdist(P, e.p); if (d > 0.01) e.yaw = Math.atan2(P.x - e.p.x, P.z - e.p.z); if (e.up < 1 || X.state === 'dead') continue;
      if (d > F.reach) { const k = Math.min(F.go * DT, d - F.reach + 0.05); e.p.x += (P.x - e.p.x) / d * k; e.p.z += (P.z - e.p.z) / d * k; } else if (!this.clasp && this.spared <= 0 && P.y < 1 && X.state === 'ground' && !h.untouchable && !this.act?.stuck && this.act?.kind !== 'stars') { this.clasp = { id: e.id, t: 0, n: 0 }; h.cue('angel-clasps', X.p); this.once(h, 'clasp', '{attack} {attack} {attack} Tear loose'); }
    }
    const C = this.clasp, e = C && this.embers.find(e => e.id === C.id); if (C && !e) { this.clasp = null; this.spared = K.fallen.rest; h.release(); } if (C && e) { C.t += DT; e.t = Math.max(e.t, 0.5); h.seat(X.p, X.yaw); h.wear(F.wear * DT); if (h.pressed('attack') || h.pressed('dodge') || h.pressed('interact')) { C.n++; h.cue('angel-heave', X.p, C.n / F.press); } if (C.n >= F.press || C.t > F.hold || X.state === 'dead') this.quench(h, e, 'angel-breaks'); }
    if (rose) this.renew(h);
  }

  // --- III. "I will sit also upon the mount of the congregation": up the beast ----
  private beast(h: Host, inp: Input) {
    const P = this.mine(h.player.p), i = at(P), R = K.road, last = ROAD.length - 1; if (i > this.best) this.best = i; this.spread = 0.5 + 0.3 * Math.sin(this.pt * 1.3);
    const under = i >= 0 ? ROAD[i].p.y : SHOULDER.y; if (P.y < under - 7 || P.y < 30) { h.kill(); return; }
    if (P.y < SHOULDER.y + 4 && i >= last - R.up) { this.once(h, 'up', '{interact} Up, to the faces'); if (h.pressed('interact')) { this.start(h, 'jaws'); return; } }
    const a = this.act; if (!a) { if ((this.lull -= DT) > 0 || i < 0 || i > last - R.up - 2) return; if (this.n++ % 2 === 0) { const s = ROAD[Math.min(last, i + R.ahead)]; this.begin('claw', s.p); h.cue('claw-tell', this.world(s.p)); } else { this.begin('shake', P); h.cue('shake-tell', h.player.p); this.once(h, 'shake', '{parry} Hold on to the hair'); } return; }
    a.t += DT;
    if (a.kind === 'claw') { const up = a.t < R.claw - 0.18; this.reach(v(a.at.x, a.at.y + (up ? 12 : 0.6), a.at.z), up ? 8 : 34, up ? 0.2 : 0.8); if (!a.hit && a.t > R.claw) { a.hit = true; h.cue('claw', this.world(a.at)); if (hdist(P, a.at) < R.r && Math.abs(P.y - a.at.y) < 3.5 && !h.untouchable) h.hurt(R.dmg, this.world(a.at)); } if (a.t > R.claw + 0.5) { this.act = null; this.lull = R.every - 1.2; } return; }
    if (a.t > R.shake) { if (!a.hit) { a.hit = true; h.cue('shake', h.player.p); } if (a.n === 0 && !inp.parry && h.player.state !== 'air' && i >= 0 && a.t > R.shake + 0.12) { a.n = 1; const s = ROAD[Math.max(0, i - R.back)]; h.cue('thrown', h.player.p); this.setDown(h, s.p, K.slip); } } if (a.t > R.shake + R.hold) { this.act = null; this.lull = R.every - 1; }
  }

  // --- IV. "I will ascend above the heights of the clouds": the light that is left ----
  private wound(h: Host, inp: Input) {
    const B = K.brow, c = E.brow.c, P = this.mine(h.player.p), top = c.y + this.heave; this.flap(h, 2.4, 1, 1.4); this.faces = this.blows > 3 ? ['pale', 'black'] : ['pale']; if (P.y < top - 9) { h.kill(); return; }
    this.pushOnBrow(h, inp, P);
    if (h.blow) {
      const q = this.mine(h.blow.p); if (hdist(q, c) < 3.4) { this.blows++; this.peace = 0; this.frost += B.frost * (h.blow.heavy ? 1.5 : 1); this.light = Math.min(1, this.light + 0.12); h.cue('true-strike', h.blow.p, this.frost); h.addIre(30);
        if (this.heave + this.rising < 28) this.rising += B.rise;
        if (this.frost >= 0.5) this.once(h, 'frost', 'Every blow you strike freezes you'); if (this.frost >= 1) { h.cue('straw', h.player.p); this.once(h, 'let', 'Stop.'); h.kill(); return; } }
    }
    if (this.rising > 0) { const up = Math.min(this.rising, B.rise / 0.4 * DT), s = this.solids.find(s => s.id.endsWith('.brow')); this.rising -= up; this.heave += up; if (s) h.move(s, this.world(v(c.x, c.y + this.heave - 2, c.z))); }
    this.peace += DT; if (this.peace > 1.5) this.frost = Math.max(0, this.frost - B.thaw * DT);
    if (this.blows < B.least) { this.peace = Math.min(this.peace, 1.9); /* He thaws while he waits, or the frost would shut him out of the last blows. */ if (this.pt > 5) this.once(h, 'light', 'There is light in the scar. {attack} Strike'); } else if (this.peace > 2) this.once(h, 'peace', 'Let go. Wait out his wings');
    const a = this.act; if (!a) { if ((this.lull -= DT) < 0) { this.begin('pluck', v(P.x, top, P.z)); h.cue('pluck-tell', this.world(v(P.x, top, P.z))); } } else { a.t += DT; const up = a.t < B.tell - 0.16; this.reach(v(a.at.x, top + (up ? 11 : 0.8), a.at.z), up ? 7 : 34, up ? 0.1 : 0.9); if (!a.hit && a.t > B.tell) { a.hit = true; h.cue('pluck', this.world(a.at)); if (hdist(P, a.at) < B.r && !h.untouchable) h.hurt(B.dmg, this.world(a.at)); } if (a.t > B.tell + 0.5) { this.act = null; this.lull = B.slap - this.blows * 0.15; } }
    if (this.peace > B.peace) { h.flag(`${this.spec.id}.disarmed`); h.cue('let-go', this.world(c)); this.brow = this.heave; this.wind = this.spread = this.dark = 0; this.drop = { y: E.flank.top, x: 0, vy: 0, lid: E.flank.top + K.fall.lead, held: false, struck: 0, snatch: -1 }; this.clock = 0; this.beat = 'still'; this.go(h, 'descent'); h.say('objective', 'Down. Between the hair and the ice'); }
  }
  private pushOnBrow(h: Host, inp: Input, P: V3) { if (this.wind <= 0) return; const k = 5.5 * this.wind * (inp.parry ? 0.12 : 1) * DT, d = this.dir(0, 1); if (P.z > E.brow.c.z + E.brow.r + 1) return; h.player.p.x += d.x * k; h.player.p.z += d.z * k; this.once(h, 'brow', '{parry} Hold fast when the wings beat'); }

  // --- V. "I will be like the most High": down, and round ----
  /** Dante's place on his side, `D.x` across it. */
  flank(y: number, x: number): V3 { return v(E.flank.x + 1.2 * Math.sin(y * 0.09), y, E.flank.z + x); }
  private descend(h: Host, inp: Input) {
    const F = K.fall, D = this.drop, done = this.flap(h, F.still, F.open, F.blow); void done; this.faces = FACES; D.held = inp.parry || inp.interact; D.struck = Math.max(0, D.struck - DT);
    const want = D.held ? -F.slow : -F.fast; D.vy += clamp(want - D.vy, -F.gain * DT, F.gain * 2.4 * DT); const was = D.y; D.y += D.vy * DT; D.lid -= Math.max(F.lid, (D.lid - D.y - F.near) * 4) * Math.min(1, this.pt / 2.5) * DT; /* It never lets him get far ahead. */
    // The stick is across his side: right of the screen, seen from behind Dante, is towards his back.
    const m = this.mine(v(this.spec.p.x + inp.mx, 0, this.spec.p.z + inp.mz)); D.x = clamp(D.x + m.z * F.side * (D.held ? 0.55 : 1) * DT, -E.flank.half, E.flank.half);
    if (this.pt < 0.1) this.once(h, 'down', '{parry} Hold the hair. Let go to fall');
    for (const s of SHELVES) if (was > s.y && D.y <= s.y) { const o = s.open * 3.6, clear = Math.abs(D.x - o) < 2.6; h.cue(clear ? 'shelf-passed' : 'shelf', h.player.p); if (!clear && D.struck <= 0) { D.struck = 0.8; D.vy = Math.max(D.vy, -4); h.hurt(F.dmg * (D.held ? 0.5 : 1), null); } }
    // From above, past the lens: the one time that holding on is wrong.
    const G = F.snatch; if (D.snatch < 0 && D.y < G.at && this.beat === 'still' && this.clock < 0.9) { D.snatch = 0; h.cue('snatch-tell', h.player.p); this.once(h, 'snatch', 'His hand. Let go!'); }
    if (D.snatch >= 0 && D.snatch < 9) { const s = D.snatch, f = this.flank(D.y, D.x); D.snatch += DT; const u = clamp(s / G.tell, 0, 1); this.hand.p = v(f.x + lerp(5, 1.2, u), D.y + lerp(24, 1, u * u), f.z); this.hand.curl = u > 0.86 ? 1 : 0.15; if (s < G.tell && D.snatch >= G.tell) { h.cue('snatch', h.player.p); if (D.held && D.struck <= 0) { D.struck = 0.9; D.vy = 0; h.hurt(G.dmg, h.player.p); } } if (D.snatch > G.tell + 0.8) D.snatch = 9; }
    if (this.wind > 0.4 && !D.held && D.struck <= 0) { D.struck = 0.9; h.cue('torn', h.player.p); h.hurt(F.dmg, null); }
    if (h.player.state === 'dead' || h.player.hp <= 0) return; if (D.lid < D.y + 1.5) { h.cue('closed-in', h.player.p); h.kill(); return; }
    if (D.y <= E.hip) { D.y = E.hip; this.wind = 0; this.start(h, 'turn'); return; } const p = this.flank(D.y, D.x); h.seat(this.world(p), Math.PI / 2 + this.spec.yaw);
  }

  // --- "Thou hast thy feet upon the little sphere" (34.116) ----
  /** He is held by nothing, and goes where the rules take him, in the air. */
  /** The Turning (34.79). Which way is down for him goes over in half a second, by his own right side, and always the same way round: 0 is upright, PI head down, 2 PI upright again. */
  private heel = 0; private faced = 0;
  private turnTo(h: Host, headDown: boolean) { const P = h.player; if (this.heel === 0) this.faced = P.yaw; const to = headDown ? Math.PI : this.heel > 0 ? Math.PI * 2 : 0; this.heel = Math.min(to, this.heel + Math.PI * DT / 0.5); if (this.heel >= Math.PI * 2 - 1e-9) this.heel = 0; const s = Math.sin(this.heel); P.down = v(-Math.sin(this.faced) * s, -Math.cos(this.heel), -Math.cos(this.faced) * s); }
  private float(h: Host, q: V3, vel: V3) { const X = h.player; if (X.state === 'dead') return; if (X.state !== 'air' || X.move) { h.release(); if (X.state !== 'air') h.fling(0, 0, 0); } X.p = this.world(q); X.vel = { ...vel }; X.air.ready = true; X.air.leap = false; }
  /** A way over the ground of the world, in the frame of the fight. */ private level_(x: number, z: number) { const o = this.mine(v(this.spec.p.x + x, 0, this.spec.p.z + z)); return { x: o.x, z: o.z }; }
  private onBall(h: Host) {
    const X = h.player, B = this.ball, P = this.mine(X.p), at0 = this.mine(v(this.spec.p.x + X.vel.x, 0, this.spec.p.z + X.vel.z)); if (P.y < G.floor - 9) { h.kill(); return; } this.spread = 0.3;
    if (this.pt < 0.1) { this.once(h, 'orb', 'His hand is coming round it. Do not stand still'); } if (B.waves.length) this.once(h, 'wave', '{jump} Leap the ice that runs'); if (B.act?.kind === 'sweep') this.once(h, 'orb-sweep', '{dodge} Under it, against it'); if (B.blows === 1 && B.t > 4) this.once(h, 'bait', 'He is breaking it himself. Let him strike where it is broken');
    const split = B.tick(h, P, at0, (w, p, k) => h.cue(w, this.world(p), k)); const s = this.solids.find(s => s.id.endsWith('.orb')), q = this.world(v(G.at.x, B.floor - 2, G.at.z)); if (s) { const y = X.p.y, low = q.y < s.c.y - 0.3; h.move(s, q); /* Over an edge, or when what he stood on is torn away, he falls; the ground does not take him down with it. */ if (low) X.p.y = y; /* And who comes down on a slope is on it, never in it. */ const top = this.world(v(0, B.floor, 0)).y; if (X.p.y < top && X.state !== 'dead') X.p.y = top; }
    // Everything heavy draws to the middle of it, and he too.
    if (X.state !== 'dead') X.down = unit(add(this.world(B.c), X.p, -1)); this.hand.p = B.world(B.hand.p); this.hand.curl = B.hand.curl; { const f = turned(B.q, B.hand.fore); this.hand.yaw = Math.atan2(f.x, f.z); }
    const D = B.wounds; for (const w of D) if (w.deep > 0.1 && B.arc(w.n) < G.bowl.r && X.state === 'ground') { const k = G.bowl.drag * w.deep * DT; X.p.x -= X.vel.x * k; X.p.z -= X.vel.z * k; break; }
    if (split && h.player.hp > 0) { this.perch = this.mine(X.p); this.up(h); }
  }
  /** It bursts, and past the centre down is up. */
  private up(h: Host) { const P = this.mine(h.player.p), a = this.ball.side; this.shaft = new Shaft(P, this.out(), a); this.perch = P; this.go(h, 'rise'); h.cue('orb-bursts', h.player.p); h.say('objective', 'Up, to the stars'); }
  private rising_(h: Host, inp: Input) {
    const S = this.shaft!, X = h.player; if (this.pt > 1 && this.pt < 1.1) this.once(h, 'rise', 'Down is up. Steer between the ice'); const done = S.tick(h, this.level_(inp.mx, inp.mz), (w, p, k) => h.cue(w, p, k)); if (X.state === 'dead') return;
    // Past the centre he falls towards the stars; then the new earth has him, and he comes out of it with his head up (34.103-111).
    this.turnTo(h, S.t > 0.7 && S.t < 6.9); const d = this.dir(S.vx, S.vz); /* His true speed through the air of the shaft: up. */ this.float(h, S.at, v(d.x, S.v, d.z)); this.hand.p = { ...S.at, y: S.at.y - S.gap - 9 }; this.hand.curl = S.curl;
    if (done) { this.heel = 0; X.down = v(0, -1, 0); h.cue('turn-silence', X.p); this.ride = { id: 'turn', step: 3, t: 0, go: true, wait: 0, n: 0, from: S.at, answered: false }; this.say = -1; }
  }

  // --- on him ----
  private start(h: Host, id: RideId) { this.ride = { id, step: 0, t: 0, go: true, wait: 0, n: 0, from: this.mine(h.player.p), answered: false }; this.say = -1; this.act = null; h.cue(`${id}-mount`, h.player.p); h.flag(`${this.spec.id}.${id}`); this.renew(h); }
  /** Where Dante is on him. */
  private saddle(): { p: V3; yaw: number } {
    const R = this.ride!, B = RIDES[R.id][R.step], u = R.go ? clamp(R.t / B.dur, 0, 1) : 0, H = this.hand, hop = (a: V3, b: V3, up: number) => { const m = mixV(a, b, smooth(u)); m.y += Math.sin(u * Math.PI) * up; return m; };
    if (R.id === 'bone') { const w = this.pt * 1.7, up = R.step === 0 ? 1 : R.step < 4 ? 9 + 2 * Math.sin(w) : R.step < 7 ? 26 : 16; this.reach(v(R.step === 7 ? clamp(H.p.x, -20, 24) : 14 + 6 * Math.sin(w * 0.7), up, R.step === 7 ? 118 : 128), R.step < 4 ? 3 : 1.8, 0.3 + 0.3 * Math.max(0, Math.sin(w * 3))); if (R.step >= 2 && R.step < 6) H.bare = Math.min(1, R.step === 2 ? 0.4 * (R.go ? 1 : R.n / 3) : R.step === 3 ? 0.4 + 0.6 * (R.go ? 1 : R.n / 5) : 1); const on = v(H.p.x, H.p.y + 2, H.p.z); return { p: R.step === 0 ? hop(R.from, on, 3) : R.step === 7 ? hop(on, v(clamp(H.p.x, -20, 24), 0.1, 150), 3) : on, yaw: Math.PI }; }
    if (R.id === 'lift') { const a = v(E.laid.x, 7.5, E.laid.z), mouth = v(-10, 80, 32), k = R.step === 0 ? 0 : R.step === 1 ? smooth(u) : 1, palm = mixV(a, mouth, k); palm.z += Math.sin(k * Math.PI) * 22; if (R.step === 0) return { p: hop(R.from, a, 2), yaw: 0 }; if (R.step === 3) return { p: hop(palm, v(ROAD[1].p.x, ROAD[1].p.y + 0.05, ROAD[1].p.z), 5), yaw: ROAD[1].yaw }; return { p: palm, yaw: 0 }; }
    if (R.id === 'jaws') {
      const cas = v(-11, 78, 9), wing = v(-6, 74 + 9 * Math.sin(this.pt * 2.1), -30), bru = v(12, 78, 8), jud = v(2, 73, 17), eye = v(3, 88, 16), top = v(E.brow.c.x, E.brow.c.y + 0.05, E.brow.c.z + 3), s = R.step;
      const path: [V3, V3, number][] = [[R.from, cas, 14], [cas, v(-13, 80, 8), 1], [v(-13, 80, 8), cas, 0], [cas, v(-14, 82, 4), 1], [v(-14, 82, 4), wing, 8], [wing, wing, 0], [wing, bru, 9], [bru, v(14, 80, 7), 1], [v(14, 80, 7), bru, 1], [bru, v(9, 76, 13), 0], [v(9, 76, 13), jud, 2], [jud, v(3, 80, 17.5), 0], [v(3, 80, 17.5), v(4, 81, 17), 1], [v(4, 81, 17), eye, 0], [eye, top, 3]], [a, b, up] = path[s], p = hop(a, b, up), out = Math.sin(u * Math.PI); /* Round the head and not through it; and clear of lip and brow on the way up. */ if (s === 6) { p.x += 12 * out; p.z -= 5 * out; } else if (s === 11 || s === 13) p.z += 2.5 * out; else if (s === 14) p.z += 4 * out; return { p, yaw: Math.atan2(b.x === a.x && b.z === a.z ? 0 : -(E.heads.x - b.x) * -1, 1) };
    }
    if (R.step === 3) return { p: this.out(), yaw: 0 }; this.roll = R.step === 0 ? 0 : R.step === 1 ? (R.go ? lerp(0.75, 1, smooth(u)) : 0.75 * R.n / 8) : 1; if (R.step === 2) { this.gather = u; const k = smooth(u); return { p: v(lerp(E.flank.x, G.at.x, k), lerp(E.hip, G.floor + 0.4, u) + 5 * Math.sin(u * Math.PI), G.at.z), yaw: Math.PI / 2 }; }
    return { p: v(E.flank.x, E.hip, E.flank.z + lerp(this.drop.x, 0, this.roll)), yaw: Math.PI / 2 };
  }
  /** Where he comes out, under other stars. */
  private out() { return v(E.flank.x, E.hip - 5.95, E.flank.z + 24); }
  private riding(h: Host, inp: Input) {
    const R = this.ride!, L = RIDES[R.id], B = L[R.step]; void inp;
    if (this.say !== R.step) { this.say = R.step; if (R.id === 'turn' && R.step === 3) { this.roll = 1; this.phase = 'won'; this.pt = 0; this.renew(h); h.say('objective', 'He does not know where you went'); } R.go = !B.ask; R.t = R.wait = R.n = 0; R.answered = false; if (B.hint) h.say('hint', B.hint); if (B.fuse) h.cue(`${B.cue}-tell`, h.player.p, B.fuse); if (R.go) this.strikeBeat(h, B); }
    if (!R.go) {
      R.wait += DT;
      if (B.fuse) { if (h.pressed(B.ask!) && R.wait > B.fuse - 0.65) R.answered = true; if (R.wait >= B.fuse) { if (R.answered) { R.go = true; h.addIre(6); this.strikeBeat(h, B); } else { h.cue('bitten', h.player.p); h.hurt(K.bite.dmg, null); R.wait = -0.35; if (h.player.hp <= 0 || h.player.state === 'dead') return; } } }
      else if (h.pressed(B.ask!)) { R.n++; R.wait = Math.min(R.wait, 0.4); if (R.n >= (B.n ?? 1)) { R.go = true; this.strikeBeat(h, B); } else h.cue(`${R.id}-heave`, h.player.p, R.n / B.n!); }
      else if (R.wait > K.answer) { h.cue('shaken', h.player.p); h.hurt(K.slip, null); R.wait = 0; R.n = Math.max(0, R.n - 2); if (h.player.hp <= 0 || h.player.state === 'dead') return; }
    } else R.t += DT;
    const s = this.saddle(); if (R.id === 'turn' && R.step === 2) { const w = this.mine(h.player.p); if (R.t <= DT * 1.5) { this.heel = Math.PI; this.faced = h.player.yaw; } this.turnTo(h, R.t < 1.3); this.float(h, s.p, this.dir((s.p.x - w.x) / DT * 0.2, 0)); h.player.vel.y = -9; } else h.seat(this.world(s.p), s.yaw + this.spec.yaw); if (R.t < B.dur) return;
    if (R.id === 'turn' && R.step === 2) { this.ride = null; this.toBall(h); return; }
    if (++R.step < L.length) { /* The new beat at the old clock would throw him, the hand and the lens far off for one tick. */ R.go = !L[R.step].ask; R.t = R.wait = R.n = 0; return; } this.ride = null; const id = R.id;
    if (id === 'bone') { this.healed = true; this.fast = 0; this.rage = -1; this.wind = 0; this.hand.bare = 0; this.cuts = 0; this.n = 0; this.stage = 0; h.release(); this.lull = 1.2; h.say('objective', 'Nothing you do hurts him'); h.flag(`${this.spec.id}.healed`); this.renew(h); }
    else if (id === 'lift') { h.release(); this.clasp = null; this.best = 0; this.n = 0; this.embers = []; this.go(h, 'beast'); this.onRoad(h, 1); h.say('objective', 'Along his arm, to the shoulder'); }
    else if (id === 'jaws') { h.release(); this.heave = 0; this.crest(h); h.say('objective', 'The light he had'); }
    else { h.release(); this.win(); h.place(this.world(this.out()), this.spec.yaw); }
  }
  private toBall(h: Host) { this.gather = 1; this.ball = new Ball(); this.ball.begin(this.mine(h.player.p), true); this.heel = 0; h.player.down = v(0, -1, 0); this.go(h, 'sphere'); h.say('objective', 'Stay on your feet'); }
  private strikeBeat(h: Host, B: Beat) { const R = this.ride!; h.cue(`${R.id}-${B.cue}`, h.player.p, R.step); if (B.ask === 'attack') h.addIre(10); }
  private onRoad(h: Host, i: number) { const s = ROAD[i]; h.place(this.world(v(s.p.x, s.p.y + 0.05, s.p.z)), s.yaw + this.spec.yaw); }
  private crest(h: Host) { this.blows = 0; this.frost = 0; this.peace = 0; this.light = 0.35; this.heave = this.rising = 0; this.clock = 0; this.beat = 'still'; this.go(h, 'wound'); h.place(this.world(v(E.brow.c.x, E.brow.c.y + 0.05, E.brow.c.z + 4.4)), this.spec.yaw); }

  reset(h: Host) {
    this.ride = null; this.act = null; this.lull = 1.6; this.pt = 0; this.stiff = false; this.rime = this.dark = this.wind = 0; this.clock = 0; this.beat = 'still'; this.embers = []; this.clasp = null; this.spared = 0; this.fast = 0; this.rage = -1; this.told.clear(); this.say = -1; for (const s of this.floes.values()) s.up = s.sunk = s.will = 0; for (const s of this.plates.values()) if (s.k > 1) s.k = 1;
    if (this.phase === 'mill' || this.phase === 'gales') { this.phase = 'gales'; this.faces = [FACES[this.gales % 3]]; this.renew(h); const f = FLOES.filter(f => f.row === clamp(this.row - 1, 0, E.floe.rows - 1))[2]; this.safe = { ...f.p }; h.place(this.world(v(f.p.x, 0.05, f.p.z)), this.spec.yaw); return; }
    if (this.phase === 'eyes') { this.stage = Math.min(this.stage, 2); this.strain = 0; this.cuts = Math.min(this.cuts, K.open - 1); this.safe = v(0, 0, 160); this.renew(h); h.place(this.world(v(0, 0.05, 160)), this.spec.yaw); return; }
    if (this.phase === 'beast') { this.renew(h); this.onRoad(h, this.best >= ROAD.length - 6 ? ROAD.length - 4 : this.best > 23 ? 23 : 1); return; }
    if (this.phase === 'wound') { this.crest(h); return; }
    if (this.phase === 'descent') { const D = this.drop, from = [...SHELVES].reverse().find((s, i) => i > 0 && D.y < s.y - 14 && SHELVES.indexOf(s) % 3 === 2), y = from ? from.y - 4 : E.flank.top; this.drop = { y, x: 0, vy: 0, lid: y + K.fall.lead, held: false, struck: 1.2, snatch: y < K.fall.snatch.at ? 9 : -1 }; this.renew(h); return; }
    if (this.phase === 'sphere') { this.gather = 1; const az = this.ball.az; this.ball = new Ball(); this.ball.az = az; const q = v(G.at.x, G.floor + 0.05, G.at.z); this.ball.begin(q, true); this.renew(h); h.place(this.world(q)); return; }
    if (this.phase === 'rise') { const q = this.perch ?? v(G.at.x, G.floor, G.at.z), a = this.ball.side; this.gather = 1; this.ball.cracks = 1; this.heel = 0; this.shaft = new Shaft(q, this.out(), a); this.renew(h); h.place(this.world(q)); }
  }
  /** Every heave but the first can be taken up on another day, from its beginning. */
  override keep(): object | null { const p = this.phase; return this.won ? { won: true } : p === 'sleep' || p === 'mill' || p === 'gales' ? {} : { phase: p === 'won' ? 'rise' : p, healed: this.healed, heave: p === 'wound' ? 0 : this.brow }; }
  override restore(h: Host, was: Record<string, unknown>) {
    super.restore(h, was); if (this.won) { this.phase = 'won'; this.pt = 99; this.roll = this.gather = 1; this.renew(h); return; } const p = was.phase as Phase; if (!['eyes', 'beast', 'wound', 'descent', 'sphere', 'rise'].includes(p)) return;
    this.phase = p; this.to(p); this.healed = was.healed === true; this.gales = 3; this.brow = typeof was.heave === 'number' && Number.isFinite(was.heave) ? was.heave : 0; if (p !== 'eyes' && p !== 'beast' && p !== 'wound') h.flag(`${this.spec.id}.disarmed`); if (p === 'rise') this.perch = this.mine(h.checkpoint); this.reset(h);
  }
  override prompt(h: Host) {
    const P = this.mine(h.player.p), R = this.ride; if (R) { const B = RIDES[R.id][R.step]; return B.ask === 'interact' && !R.go ? { bone: 'Hold', lift: 'Force his fingers', jaws: 'Heave', turn: 'Turn round' }[R.id] : null; }
    if (this.phase === 'eyes' && this.act?.stuck && !this.healed && this.cuts >= K.open && this.fromHand(P).d < 2.6) return 'Get on his hand'; if (this.phase === 'eyes' && this.healed && this.stage >= K.torn && !this.act && hdist(P, v(E.laid.x - 3, 0, E.laid.z - 10)) < 10.5) return 'Get on his arm'; return this.phase === 'beast' && at(P) >= ROAD.length - 1 - K.road.up ? 'Up, to the faces' : null;
  }

  // --- how to live through him ----
  override advise(h: Host, skill: number, n: number): Input | null {
    if (this.won) return null; const inp: Input = { ...NO_INPUT }, P = this.mine(h.player.p), a = this.act, beat = n % 14 < 3, late = (1 - skill) * 0.55, run = (q: V3, sprint = true) => { const d = this.dir(q.x - P.x, q.z - P.z), l = Math.hypot(d.x, d.z) || 1; inp.mx = d.x / l; inp.mz = d.z / l; inp.sprint = sprint; return inp; };
    if (this.stiff) { inp.attack = n % (skill > 0.7 ? 10 : 18) < 3; return inp; }
    if (this.ride) { const R = this.ride, B = RIDES[R.id][R.step]; if (!B.ask || R.go) return inp; if (B.fuse) { inp[B.ask] = R.wait > B.fuse - 0.45 + late * 0.75 && n % 6 < 3; return inp; } if (R.wait > 0.12 + late) inp[B.ask] = n % (skill > 0.7 ? 10 : 16) < 3; return inp; }
    if (this.phase === 'sleep' || this.phase === 'mill') return this.phase === 'sleep' || P.z > 249 ? run(v(P.x, 0, P.z - 6), false) : inp;
    if (this.phase === 'gales') {
      const c = this.beat === 'still' ? K.beat.still - this.clock : 0;
      if (this.beat !== 'still') { const up = FLOES.filter(f => this.floes.get(f.id)!.will > 0 && f.p.z < P.z + 2).map(f => v(clamp(P.x, f.p.x - 5, f.p.x + 5), 0, f.p.z + E.floe.d / 2 + 1.4)).sort((x, y) => hdist(x, P) - hdist(y, P))[0]; if (this.beat === 'blow' && this.lee(h) && late < 0.4) return inp; if (up && hdist(up, P) > 0.8) { run(up, hdist(up, P) > 3); if (this.wind > 0.15 && hdist(up, P) > 4) inp.parry = true; return inp; } inp.parry = this.beat === 'blow'; return inp; }
      void c; const goal = v(clamp(P.x, -30, 30), 0, Math.max(P.z - 8, E.court.z1 - 12)); if (hdist(goal, P) < 1) return inp; run(goal); const g = h.world.blocked(h.player.p.x + inp.mx * 1.2, h.player.p.y + 0.6, h.player.p.z + inp.mz * 1.2, 0.3, 1); if (g) inp.jump = n % 20 < 3; return inp;
    }
    if (this.phase === 'eyes') {
      if (this.clasp) { inp.attack = n % (skill > 0.7 ? 8 : 14) < 3; return inp; }
      const home = v(0, 0, 140), kept = (q: V3) => PLATES.some(p => (p.kept || this.plates.get(p.id)!.k < 2) && Math.abs(p.p.x - q.x) < 7 && Math.abs(p.p.z - q.z) < 6.1), away = (from: V3, r = 9) => { let b = home, s = -99; for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6, q = v(P.x + Math.cos(t) * r, 0, P.z + Math.sin(t) * r); if (Math.abs(q.x) > 36 || q.z < 104 || q.z > 170 || !kept(q)) continue; const k = Math.min(12, hdist(q, from)) - hdist(q, home) * 0.12; if (k > s) { s = k; b = q; } } return b; };
      if (a?.kind === 'slam') { if (a.stuck) { if (this.healed) return this.fromHand(P).d < 3 ? run(away(this.hand.p)) : inp; const d = this.fromHand(P).d; if (this.cuts >= K.open) { run(this.hand.p, d > 3); inp.interact = d < 2.2 && n % 20 < 3; return inp; } if (d > 1.4) return run(this.over(P, this.hand.p)); run(this.hand.p, false); inp.mx *= 0.3; inp.mz *= 0.3; inp.attack = beat; return inp; } if (!a.hit && a.t > K.slam.aim - 0.34 + late) { run(away(a.at)); inp.dodge = a.t > K.slam.aim + late * 0.3 && n % 4 < 2; } return inp; }
      if (a?.kind === 'sweep') { const s = a.n % 2 ? 1 : -1, d = (P.x - this.hand.p.x) * s; if (a.t > K.sweep.set && d > 0 && d < 13 - late * 9) { inp.dodge = n % 6 < 3; const q = this.dir(-s, 0); inp.mx = q.x; inp.mz = q.z; } return inp; }
      if (a?.kind === 'wings' && !a.hit) { const x = a.x.map((x, i) => (x + (a.x[i + 1] ?? x + 14)) / 2).concat(a.x[0] - 7).filter(x => Math.abs(x) < 38).sort((x, y) => Math.abs(x - P.x) - Math.abs(y - P.x))[0]; return a.t > late * 1.6 && Math.abs(x - P.x) > 1 ? run(v(x, 0, P.z)) : inp; }
      if (a && (a.kind === 'wings' || a.kind === 'spit' || a.kind === 'stars')) { const on = a.kind === 'wings' ? v(P.x, 0, P.z + (Math.floor(this.pt / 2.2) % 2 ? 8 : -8)) : a.kind === 'stars' ? (t => v(Math.cos(t) * 17, 0, 137 + Math.sin(t) * 17))(Math.atan2(P.z - 137, P.x) + 0.7) : away(v(P.x - h.player.vel.x, 0, P.z - h.player.vel.z)); if (a.kind === 'stars') return run(this.over(P, on)); if (skill < 0.7 && this.pt % 5 < 1) return inp; if (a.kind === 'wings') { on.z = P.z > 160 ? P.z - 8 : P.z < 110 ? P.z + 8 : on.z; } return run(on); }
      const near = this.embers.filter(e => e.up > 0 && hdist(e.p, P) < 4.5).sort((x, y) => hdist(x.p, P) - hdist(y.p, P))[0]; if (near && a?.kind !== 'stars') { run(near.p, false); if (hdist(near.p, P) < 2.2) { inp.mx *= 0.3; inp.mz *= 0.3; inp.attack = beat; } return inp; }
      if (this.healed && this.stage >= K.torn) { const q = v(E.laid.x - 3, 0, E.laid.z - 10); if (hdist(q, P) < 9.5) { inp.interact = n % 20 < 3; return inp; } return run(this.over(P, q)); } return hdist(P, home) > 9 ? run(this.over(P, home)) : inp;
    }
    if (this.phase === 'beast') {
      const i = Math.max(0, at(P)), last = ROAD.length - 1; if (i >= last - K.road.up) { inp.interact = n % 20 < 3; return hdist(P, SHOULDER) > 5 ? Object.assign(run(SHOULDER, false), { interact: inp.interact }) : inp; }
      if (a?.kind === 'shake' && a.t > K.road.shake - 0.3 + late * 0.75) { inp.parry = true; return inp; } if (a?.kind === 'claw' && !a.hit && at(a.at) - i <= 3 && at(a.at) - i >= -1) { if (skill < 0.7 && n % 400 < 150) return run(ROAD[Math.min(last, i + 2)].p, false); const s = ROAD[Math.max(0, at(a.at) - 5)]; return i > s.i ? run(s.p, false) : inp; } return run(ROAD[Math.min(last, i + 2)].p, i < 20 ? true : true);
    }
    if (this.phase === 'wound') {
      const c = E.brow.c; if (this.wind > 0 || this.beat === 'opening' && this.clock > 2.9) { if (!(a && !a.hit && a.t > 0.7)) { inp.parry = true; return inp; } }
      if (a && !a.hit && a.t > K.brow.tell - 0.4 + late && hdist(P, a.at) < K.brow.r + 0.8) { const o = v(c.x - (a.at.x - c.x) * 1.4 + (P.x > c.x ? -3 : 3), 0, c.z + (P.z > c.z ? -2.5 : 2.5)); run(o); inp.dodge = a.t > K.brow.tell - 0.22 + late * 0.4 && n % 4 < 2; return inp; }
      const stop = K.brow.least + (skill > 0.7 ? 0 : 1), d = hdist(P, c); if (this.blows < stop && this.frost < 0.8) { if (d > 2.1) return run(c, false); run(c, false); inp.mx *= 0.25; inp.mz *= 0.25; inp.attack = beat; return inp; } return d > 3.6 ? run(c, false) : inp;
    }
    if (this.phase === 'sphere') { const i = this.ball.advise(P, skill, n), d = this.dir(i.mx, i.mz); i.mx = d.x; i.mz = d.z; return i; } if (this.phase === 'rise') { const i = this.shaft!.advise(skill, n), d = this.dir(i.mx, i.mz); i.mx = d.x; i.mz = d.z; return i; }
    if (this.phase === 'descent') { const D = this.drop, s = SHELVES.find(s => s.y < D.y - 0.5), o = (s?.open ?? 0) * 3.6, dx = o - D.x, far = s ? D.y - s.y : 99, q = this.dir(0, clamp(dx, -1, 1)); inp.mx = q.x; inp.mz = q.z; inp.parry = this.beat === 'opening' && this.clock > K.fall.still + K.fall.open - 0.35 + late * 0.6 || this.wind > 0 || Math.abs(dx) > 2 && far < 5 + skill * 3 && D.lid > D.y + 6; if (D.snatch > K.fall.snatch.tell - 0.5 + late && D.snatch < K.fall.snatch.tell + 0.1) inp.parry = false; return inp; }
    return inp;
  }
  /** The way over the plates that are left, for whoever cannot see the holes. */
  private over(P: V3, q: V3): V3 {
    const id = (p: V3) => clamp(Math.floor(p.x / E.court.w + 3), 0, 5) + 6 * clamp(Math.floor((p.z - E.court.z0) / E.court.d), 0, 5), from = id(P), to = id(q), gone = (n: number) => this.plates.get(PLATES[n].id)!.k > 1; if (from === to) return q; const back = new Map([[to, to]]), line = [to];
    while (line.length) { const n = line.shift()!; if (n === from) { const next = back.get(n)!; return next === to ? q : PLATES[next].p; } for (const [d, ok] of [[1, n % 6 < 5], [-1, n % 6 > 0], [6, n < 30], [-6, n > 5]] as const) if (ok && !back.has(n + d) && !gone(n + d)) { back.set(n + d, n); line.push(n + d); } } return q;
  }
  override hash() { return [this.pt, this.phase.length, this.heave, this.hand.p.x, this.hand.p.y, this.gales, this.cuts, this.frost, this.drop.y, this.ride?.step ?? -1, this.rime, this.ball.cracks, this.ball.up.x, this.ball.up.z, this.shaft?.x ?? 0]; }
}
