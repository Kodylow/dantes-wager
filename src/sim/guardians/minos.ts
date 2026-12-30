import type { Input, Solid, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { clamp, DT, hdist, lerp, v } from '../math.ts';
import { Being } from './base.ts';
import type { Carry, Host, MinosSpec } from './types.ts';
import { lens } from './minos/lens.ts';
import { box, COIL, DRAWN, HANDS, headOf, inHall, LANES, M, PILLARS, round, rowOf, ROWS, rowZ, SENTENCES, shoulderOf, side, stepOf, strideOf, TOMB, TOMBS, WALLS, type Frame, type Hand, type Limb, type RideId, type Sin, seamWay } from './minos/plan.ts';

/** Seconds, metres, blows. */
export const K = {
  wake: 4.2, lull: 0.6,
  /** A loop of the tail comes down round Dante and draws shut. */
  noose: { drop: 0.75, r: 5.8, shut: 1.9, end: 1.5, tube: 1.45, lie: 4.2, dmg: 42 },
  lash: { set: 1, go: 1.5, back: 0.4, high: 1.5, dmg: 32 }, gavel: { aim: 1, fall: 0.18, up: 0.7, r: 4.6, dmg: 42 }, topple: { tell: 1.1, fall: 0.42, lie: 2.6, back: 0.9, half: 2.7, dmg: 48 },
  /** Blows that open the tail: a light one counts 1, a heavy one 2; and the most one loop gives. */
  open: 13, window: 5, linger: 5,
  gird: 1.7, verdict: 0.9,
  wind: { push: 8.5, brace: 0.25, turn: 2 }, hail: { every: 0.34, r: 2.1, dur: 0.9, dmg: 24 }, stone: { r: 2, speed: 17, dmg: 28, every: 1.05 }, mire: { drag: 0.45, every: 1.5, r: 2.7, dur: 1.05, dmg: 22 },
  tomb: { beat: 2.1, tell: 1.15, dps: 60 }, flake: { every: 0.3, r: 1.5, dur: 1, dmg: 12, still: 9 }, ditch: { every: 2.2, tell: 1.15, gone: 1.5, dmg: 27 }, ice: { rime: 2, crack: 5, wear: 5 },
  road: { sting: 1.6, tell: 0.8, r: 2.2, dmg: 34, slip: 16, flow: 2.6 },
  /** On the last coil. */
  duel: { tell: 0.8, quick: 0.55, r: 2.1, dmg: 30, again: 16, stuck: 2.7, clap: 1.2, clapHigh: 2.2, roar: 1.3, blow: 1.5, push: 6.5, wounds: 13, window: 5 },
  answer: 2, slip: 12,
} as const;
export type Phase = 'sleep' | 'wake' | 'court' | 'judge' | 'coils' | 'duel' | 'won';
export type ActKind = 'noose' | 'lash' | 'gavel' | 'topple' | 'sting' | 'clap' | 'roar';
/** The blow he is dealing. `at`: where. `n`: the pillar, or blows still to come. */
export interface Act { kind: ActKind; t: number; at: V3; hit: boolean; hand: Hand; n: number; dir: number; /** The loop lies knotted, or the point of the tail is stuck fast. */ stuck: boolean; /** Radius of the loop. */ r: number }
interface Beat { dur: number; ask?: 'attack' | 'interact' | 'jump' | 'dodge'; n?: number; /** It comes whether or not he is ready: answer inside this many seconds. */ fuse?: number; cue: string; hint?: string }
/** What Dante does on him. A step that asks waits for its button, `n` times; one with a fuse must be answered in time. */
export const RIDES: Record<RideId, Beat[]> = {
  // The sword goes in, and the tail runs away from it, up through the roof, and opens itself along the blade.
  seam: [{ dur: 0.7, cue: 'mount' }, { dur: 0.6, ask: 'attack', cue: 'stab', hint: '{attack} Drive it in, and hold on' }, { dur: 1.7, cue: 'drag' }, { dur: 0.7, ask: 'dodge', fuse: 1.1, cue: 'rib', hint: '{dodge} Swing clear of the vault' }, { dur: 2.6, cue: 'roof' }, { dur: 1.5, ask: 'attack', n: 3, cue: 'slit', hint: '{attack} {attack} {attack} Lean on the blade' }, { dur: 1.5, cue: 'plunge' }, { dur: 0.9, cue: 'leave' }],
  // The ninth coil has Dante in it. He is lifted up to be weighed.
  weigh: [{ dur: 1.1, cue: 'caught' }, { dur: 2.4, cue: 'lift' }, { dur: 1.6, cue: 'snuff' }, { dur: 0.9, ask: 'attack', n: 5, cue: 'loose', hint: '{attack} {attack} {attack} Cut yourself out' }, { dur: 1.1, ask: 'jump', cue: 'leap', hint: '{jump} On to the coil' }],
  // "He bit himself for very rage": the end of his own tail, between his own teeth.
  gorge: [{ dur: 0.8, cue: 'seize' }, { dur: 1.2, ask: 'interact', n: 5, cue: 'haul', hint: '{interact} {interact} {interact} Haul it to his mouth' }, { dur: 1.3, ask: 'jump', cue: 'beard', hint: '{jump} Up the beard' }, { dur: 0.6, ask: 'dodge', fuse: 1, cue: 'claw', hint: '{dodge} His hand' }, { dur: 1.1, ask: 'attack', n: 4, cue: 'jam', hint: '{attack} {attack} {attack} Between his teeth' }, { dur: 1.7, cue: 'bite' }, { dur: 2.8, cue: 'ninth' }, { dur: 1, ask: 'jump', cue: 'away', hint: '{jump} Off him' }, { dur: 3.6, cue: 'pit' }, { dur: 1.2, cue: 'rest' }],
};
/** The order of his blows. */
const COURT = ['topple', 'noose', 'lash', 'gavel', 'noose', 'topple', 'lash', 'noose'] as const, DUEL = ['sting', 'clap', 'sting', 'roar', 'sting', 'sting', 'clap'] as const;
const mixV = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)), smooth = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const limb = (h: Hand): Limb => ({ p: v(side(h) * 11, 8, 12), yaw: 0, pitch: 0.4, roll: 0, curl: 0.4 });
const N = 8, BANK = v(0, 0.05, 88);

/** "There standeth Minos horribly, and snarls" (5.4). He sees with his tail, and he judges by it. */
export class Minos extends Being<MinosSpec> {
  phase: Phase = 'sleep'; pt = 0; frame: Frame = { base: v(0, 3, -6), lean: 0, yaw: 0, gaze: v(0, 6, 60), jaw: 0.1, L: limb('L'), R: limb('R') };
  act: Act | null = null; ride: { id: RideId; step: number; t: number; go: boolean; wait: number; n: number; from: V3; answered: boolean } | null = null;
  /** Each pillar: 0 stands, 1 is drawn up into the vault as he girds himself, 2 gone. */ posts = PILLARS.map(() => ({ k: 0 as 0 | 1 | 2, t: 0 }));
  /** Coils about him, 0 to 9. */ girds = 0; /** The sentence being carried out, 0 to 8, and seconds into it. */ sentence = -1; st = 0; stage: 'gird' | 'trial' | 'verdict' = 'gird';
  /** Light that is gone. */ dark = 0; gale = v(); /** Rime on Dante. */ rime = 0; stiff = false; stones: { x: number; z: number; dir: number; hit: boolean }[] = []; /** Which half of the lids burns, and how far. */ tomb = { odd: 0, k: 0 }; /** Bands of the floor: 0 there, 1 shaking, 2 gone. */ rows = ROWS.map(() => ({ k: 0 as 0 | 1 | 2, t: 0 })); mud = 0;
  /** The hall itself, 1 whole to 0 pulled down. */ hall = 1; /** The end of the tail: where it is, and where it points. */ tip = { p: v(0, 26, 20), d: v(0, -1, 0) }; /** Cuts in the tail, 0 to `K.open`, and in its point, 0 to 1. */ cuts = 0; wounds = 0; /** Metres the coils have slid. */ slid = 0; flow = 0; /** How far he has been bitten, bound and drawn down, 0 to 1. */ bitten = 0; ruin = 0; seamed = 0;
  private inWindow = 0; private lull = 1.2; private n = 0; private clock = 0; private count = 0; best = 0; private safe = v(0, 0.05, 60); private told = new Set<string>(); private say = -1; private crackN = 0; private safeT = 0; private last = -9;
  constructor(s: MinosSpec) { super(s); this.solids = this.build(); }
  get sin(): Sin | null { return this.phase === 'judge' && this.stage === 'trial' ? SENTENCES[this.sentence].sin : null; }
  get carry(): Carry | null { const R = this.ride; if (!R) return null; const B = RIDES[R.id][R.step] ?? RIDES[R.id].at(-1)!; return { id: `${R.id}-${B.cue}`, t: R.go ? R.t : R.wait, dur: R.go ? B.dur : B.fuse ?? B.dur, waits: !R.go }; }

  // --- frames ----
  world(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw); return v(p.x + q.x * c + q.z * s, p.y + q.y, p.z - q.x * s + q.z * c); }
  mine(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw), x = q.x - p.x, z = q.z - p.z; return v(x * c - z * s, q.y - p.y, x * s + z * c); }
  private dir(x: number, z: number): V3 { const c = Math.cos(this.spec.yaw), s = Math.sin(this.spec.yaw); return v(x * c + z * s, 0, -x * s + z * c); }
  private own(s: Solid): Solid { return { ...s, id: `${this.spec.id}.${s.id}`, c: this.world(s.c), yaw: s.yaw + this.spec.yaw }; }
  /** The eight lengths of the loop as it lies or closes. */
  private ring(a: Act): Solid[] { const K0 = K.noose, y = a.t < K0.drop ? lerp(20, K0.tube, (a.t / K0.drop) ** 2) : K0.tube; return Array.from({ length: N }, (_, i) => { const g = (i + 0.5) / N * Math.PI * 2; return box(`loop${i}`, v(a.at.x + Math.sin(g) * a.r, y, a.at.z + Math.cos(g) * a.r), a.r * Math.tan(Math.PI / N) + 0.35, K0.tube, K0.tube * 0.85, g); }); }
  private build(): Solid[] {
    const C = M.court, p = this.phase, out: Solid[] = [], floor = p === 'sleep' || p === 'wake' || p === 'court' || p === 'judge', a = this.act;
    if (floor) {
      for (const r of ROWS) if (this.rows[r].k < 2) out.push(box(`row${r}`, v(0, -C.thick / 2, rowZ(r)), M.wall, C.thick / 2, C.d / 2));
      for (const q of PILLARS) if (this.posts[q.i].k === 0 && !(a?.kind === 'topple' && a.n === q.i && a.t > K.topple.tell)) out.push(...round(`post${q.i}`, v(q.x, M.vault / 2, q.z), M.pillar.r, M.vault / 2));
      if (p === 'court' || p === 'judge') out.push(box('door', v(0, 2.6, C.z0 + C.d * C.rows + 1.6), M.wall, 2.6, 1.6));
      out.push(...round('trunk', v(this.frame.base.x, 5, Math.min(6, this.frame.base.z)), 7, 5));
    }
    if (a?.kind === 'noose' && a.t > K.noose.drop * 0.5) out.push(...this.ring(a));
    if (a?.kind === 'topple' && a.hit && a.t < K.topple.tell + K.topple.fall + K.topple.lie) { const q = PILLARS[a.n]; out.push(box('fallen', v(q.x + a.dir * 15.5, 1.2, q.z), 14, 1.2, 1.9)); }
    if (p === 'coils' || p === 'duel') { for (const s of COIL) if (!s.gap) out.push(box(`coil${s.i}`, v(s.p.x, s.p.y - 1.6, s.p.z), strideOf(s.i) / 2 + 0.35, 1.6, M.coil.wide / 2, s.a)); WALLS.forEach((w, i) => out.push(box(`wall${i}`, w.p, w.h.x, w.h.y, w.h.z, w.a))); out.push(...round('knot', v(M.knot.c.x, M.knot.c.y - 2, M.knot.c.z), M.knot.r, 2)); }
    return out.map(s => this.own(s));
  }
  private renew(h: Host) { this.solids = this.build(); h.rebuild(); }
  private once(h: Host, key: string, text: string) { if (!this.told.has(key)) { this.told.add(key); h.say('hint', text); } }
  private go(h: Host, p: Phase) { this.phase = p; this.to(p); this.pt = 0; this.act = null; this.lull = 1.2; this.n = 0; h.flag(`${this.spec.id}.${p}`); h.cue(`phase-${p}`, this.world(headOf(this.frame))); this.renew(h); }
  private begin(h: Host, kind: ActKind, at: V3, o: Partial<Act> = {}): Act { this.act = { kind, t: 0, at: { ...at }, hit: false, hand: at.x > 0 ? 'L' : 'R', n: 0, dir: 1, stuck: false, r: K.noose.r, ...o }; h.cue(`${kind}-tell`, this.world(at)); return this.act; }
  private done(h: Host, rest: number = K.lull) { this.act = null; this.lull = rest; this.renew(h); }
  private struck(h: Host, dmg: number, from: V3, out: number): boolean { const P = h.player, hp = P.hp, w = this.world(from); if (h.untouchable) return false; h.hurt(dmg, w); if (P.hp >= hp) return false; if (P.hp > 0 && out) { const d = hdist(P.p, w) || 1; h.fling((P.p.x - w.x) / d * out, 5.5, (P.p.z - w.z) / d * out); } return true; }

  // --- a tick ----
  tick(h: Host, inp: Input) {
    this.pt += DT; if (this.won) { this.judging(); this.pose(h); return; } h.rouse(); this.pose(h);
    if (this.ride) this.riding(h);
    else switch (this.phase) {
      case 'sleep': this.go(h, 'wake'); h.say('objective', 'Go up to the judge'); break;
      case 'wake': if (this.pt > 1.4 && this.pt - DT <= 1.4) h.cue('stir', this.world(v(PILLARS[4].x, 8, PILLARS[4].z))); if (this.pt > 2.9 && this.pt - DT <= 2.9) h.cue('snarl', this.world(headOf(this.frame))); if (this.pt > K.wake && this.mine(h.player.p).z < 75) { // The door goes down behind him, not before him.
        this.go(h, 'court'); h.say('objective', 'The pillars are his tail. Cut it open'); } break;
      case 'court': this.court(h); this.under(h); break;
      case 'judge': this.judge(h, inp); this.under(h); break;
      case 'coils': this.coils(h); break;
      case 'duel': this.duel(h, inp); break;
    }
    this.camera = lens(this, h.player.p);
  }

  /** After the end: the tail comes out from between his teeth, and he girds himself for the next of the dead, as many times as that one's circle. */
  private judging() { const t = this.pt - 3.2; if (t < 0) return; const n = [2, 5, 3, 7][Math.floor(t / 6) % 4], u = t % 6; this.girds = u < 4.4 ? n * smooth(u / 2.4) : n * (1 - smooth((u - 4.4) / 1.4)); this.bitten = Math.max(0, this.bitten - DT); }

  /** Not to be fought: he sits in some other hall and judges, as he does at the end. One tick, with the place of whoever he looks at. Such a Minos is made by the picture alone (`minosJudging`) and never listed in a level. */
  sit(at: V3) { if (this.phase !== 'won') { this.phase = 'won'; this.won = true; this.pt = 6; } this.pt += DT; this.judging(); this.pose({ player: { p: at } }); }

  // --- the body follows its orders ----
  private limbTo(g: Hand, q: V3, rate: number, o: Partial<Omit<Limb, 'p'>> = {}) { const l = this.frame[g], k = 1 - Math.exp(-DT * rate), s = shoulderOf(this.frame, g); l.p.x += (q.x - l.p.x) * k; l.p.y += (q.y - l.p.y) * k; l.p.z += (q.z - l.p.z) * k; l.pitch += ((o.pitch ?? 0) - l.pitch) * k; l.roll += ((o.roll ?? 0) - l.roll) * k; l.curl += ((o.curl ?? 0.35) - l.curl) * k; l.yaw += ((o.yaw ?? clamp(Math.atan2(l.p.x - s.x, Math.max(4, l.p.z - s.z)), -1.3, 1.3)) - l.yaw) * k; }
  private tipTo(q: V3, d: V3, rate: number) { const k = 1 - Math.exp(-DT * rate), T = this.tip; T.p.x += (q.x - T.p.x) * k; T.p.y += (q.y - T.p.y) * k; T.p.z += (q.z - T.p.z) * k; T.d.x += (d.x - T.d.x) * k; T.d.y += (d.y - T.d.y) * k; T.d.z += (d.z - T.d.z) * k; }
  private pose(h: { player: { p: V3 } }) {
    const F = this.frame, P = this.mine(h.player.p), a = this.act, B = this.carry?.id ?? '', t = this.pt, k = (r: number) => 1 - Math.exp(-DT * r); let base = v(0, 3, -4), lean = 1 + Math.sin(t * 0.9) * 0.4, jaw = 0.12 + 0.08 * Math.sin(t * 2.1), yaw = clamp(Math.atan2(P.x, Math.max(10, P.z)), -0.5, 0.5) * 0.7, look = v(P.x, P.y + 1.5, P.z);
    // He goes on his tail: towards whoever is before him, and never quite straight.
    if (this.phase === 'wake') { const u = smooth((t - 1.2) / 2.2); base = v(0, lerp(1, 7, u), lerp(-6, 4, u)); lean = lerp(7, 0, u); jaw = t > 2.8 ? 1 : 0.1; look = t < 2.6 ? v(0, 4, 40) : look; }
    if (this.phase === 'court') { base = v(clamp(P.x * 0.45, -6, 6) + Math.sin(t * 0.7) * 1.5, 6 + Math.sin(t * 1.1) * 0.6, clamp(P.z - 30, -2, 22)); lean = 3; if (a?.kind === 'gavel') { lean = a.t < K.gavel.aim ? 0.5 : 8; base.z = clamp(a.at.z - 16, -2, 56); } if (a?.kind === 'topple') jaw = 0.6; }
    if (this.phase === 'judge') { const g = this.stage === 'gird'; base = v(Math.sin(t * 0.8) * 2, 6 + this.girds * 1.1, -2); lean = g ? -2 : 5; jaw = g ? 0.9 : 0.25; }
    if (this.phase === 'coils') { base = v(0, 15.6 + Math.sin(t * 1.2) * 0.4, 6); const q = Math.atan2(P.x - 0, P.z - 6); yaw = clamp(q, -1.2, 1.2) * 0.55; lean = 2; jaw = 0.5 + 0.3 * Math.sin(t * 3); }
    if (this.phase === 'duel') { /* He keeps his beard off the coil he fights on. */ base = v(Math.sin(t * 0.9) * 1.6, 15.6, -1); lean = 4 + (a?.kind === 'roar' && a.t > K.duel.roar ? 4 : 0); jaw = a?.kind === 'roar' ? (a.t < K.duel.roar ? 0.2 : 1.2) : 0.35; yaw *= 0.6; }
    if (this.ride) { const id = this.ride.id; if (id === 'seam') { base = v(0, 7, 6); lean = B === 'seam-roof' || B === 'seam-slit' ? -4 : 2; jaw = 1; look = v(P.x, Math.min(P.y, 40), P.z); } if (id === 'weigh') { base = v(0, 15.6, 5); lean = B === 'weigh-snuff' || B === 'weigh-loose' ? 7 : 3; jaw = B === 'weigh-snuff' ? 0.5 : 0.2; }
      if (id === 'gorge') { const r = this.ruin; base = v(0, 15.6 - 5.5 * r * r + (B === 'gorge-bite' ? 2.4 : 0), -1); lean = B === 'gorge-bite' ? 3 : B === 'gorge-ninth' ? -3 : 6; jaw = this.bitten > 0 ? 0.28 : 1.1; yaw = 0; } }
    // "And judges, and sends according as he girds him" (5.6). He is not killed, and he does not stop: the next one is already before him.
    if (this.phase === 'won') { base = v(0, 10.1, -1); lean = 4 + Math.sin(t * 0.7); jaw = t < 2.6 ? 0.28 : 0.15 + 0.1 * Math.sin(t * 2); yaw = 0.25 * Math.sin(t * 0.4); look = v(-9, 2, 40); }
    F.base.x += (base.x - F.base.x) * k(2.4); F.base.y += (base.y - F.base.y) * k(this.ruin > 0 ? 6 : 2.2); F.base.z += (base.z - F.base.z) * k(a?.kind === 'gavel' ? 5 : 2); F.lean += (lean - F.lean) * k(3.4); F.yaw += (yaw - F.yaw) * k(2.6); F.jaw += (jaw - F.jaw) * k(8); F.gaze = mixV(F.gaze, look, k(5));
    // Hands.
    for (const g of HANDS) {
      const s = side(g), sh = shoulderOf(F, g);
      if (a?.kind === 'gavel' && a.hand === g) { const up = a.t < K.gavel.aim, down = a.t < K.gavel.aim + K.gavel.fall + 0.5; this.limbTo(g, v(a.at.x, up ? 19 : down ? 1.1 : 9, a.at.z - (up ? 4 : 0)), up ? 7 : down ? 36 : 6, { curl: 1, pitch: up ? 0.6 : 0 }); continue; }
      if (a?.kind === 'clap') { const D = K.duel, x = a.t < D.clap - 0.16 ? 13 + 3 * smooth(a.t) : a.t < D.clap + 0.35 ? 1.8 : 12; this.limbTo(g, v(M.knot.c.x + s * x, M.knot.c.y + 1.8, M.knot.c.z), a.t > D.clap - 0.16 && a.t < D.clap + 0.35 ? 34 : 7, { roll: 1.5, curl: 0.1, yaw: -s * 0.35 }); continue; }
      if (B === 'gorge-claw' && g === 'R') { const u = this.ride!.go ? 1 : clamp(this.ride!.wait / 1, 0, 1); this.limbTo(g, v(P.x - lerp(13, this.ride!.go ? 1.6 : 3, u ** 3), P.y + 0.6, P.z + 0.4), 12, { roll: 1, curl: 0.3 }); continue; }
      if (B === 'gorge-bite' || B === 'gorge-ninth' || B === 'gorge-away' || B === 'gorge-pit') { const q = headOf(F); this.limbTo(g, v(q.x + s * (8.6 + Math.sin(t * 9 + s)), q.y - 5 + Math.sin(t * 11 + s), q.z + 3), 9, { pitch: 1.2, curl: 0.6 + 0.4 * Math.sin(t * 8) }); continue; }
      if (this.phase === 'judge') { this.limbTo(g, v(sh.x + s * 7, sh.y - 5 + 3 * smooth(this.stage === 'gird' ? this.st : 0), sh.z + 11), 4, { pitch: this.stage === 'gird' ? 1.1 : 0.3, curl: 0.2 }); continue; }
      // On the coils he lifts an arm out of the way of what he is watching.
      if (this.phase === 'coils' && P.x * s > -5 && P.y > sh.y - 17) { this.limbTo(g, v(sh.x + s * 1.5, sh.y + 8 + Math.sin(t * 1.1 + s), sh.z + 7), 3.4, { pitch: 1, curl: 0.35 }); continue; }
      this.limbTo(g, v(sh.x + s * 4 + Math.sin(t * 0.8 + s) * 1.5, sh.y - 8 + Math.sin(t * 1.1 + s) * 1, sh.z + 13), 3, { pitch: 0.5, curl: 0.45 });
    }
    // The end of the tail hangs over him and is never still; it is what he sees with.
    if (this.phase === 'duel' && a?.kind === 'sting') { const D = K.duel, q = a.at, tell = a.n < 0 ? D.quick : D.tell; if (a.stuck) this.tipTo(v(q.x, M.knot.c.y + 1.1 + 0.12 * Math.sin(t * 40), q.z), v(0, -1, 0.35), 40); else if (a.t < tell) { const u = a.t / tell, up = lerp(5.5, 9.5, smooth(u)); this.tipTo(v(q.x, M.knot.c.y + up, q.z + 1.5), v((P.x - this.tip.p.x) * 0.1, -1, (P.z - this.tip.p.z) * 0.1), 9); } else this.tipTo(v(q.x, M.knot.c.y + 0.6, q.z), v(0, -1, 0.3), 46); }
    else if (this.phase === 'coils' && a?.kind === 'sting') this.tipTo(v(a.at.x, a.at.y + (a.t < K.road.tell - 0.12 ? 7 : 0.6), a.at.z), v(0, -1, 0), a.t < K.road.tell - 0.12 ? 7 : 40);
    else if (this.phase === 'won') this.tipTo(this.pt < 2.6 ? v(headOf(F).x, headOf(F).y - 2.4, headOf(F).z + 4.6) : v(-7 + 2 * Math.sin(t * 0.8), 14, 27), this.pt < 2.6 ? v(0, 0.25, -1) : v(-0.1, -0.8, 0.5), this.pt < 2.6 ? 16 : 1.6);
    else if (this.ride?.id === 'gorge') { const m = headOf(F), s = this.ride.step, at = s >= 4 ? v(m.x - 0.2, m.y - 0.7, m.z + 6) : s === 3 ? v(P.x - 0.9, P.y + 1.7, P.z + 0.8) : v(P.x - 0.3, P.y + 1.3, P.z + 0.45); /* It comes to him from his left, clear of the lens. */ this.tipTo(at, s >= 4 ? v(0.35, 0.1, -0.93) : v(0.8, 0.16, -0.56), 16); }
    else { const q = this.phase === 'duel' ? v(M.knot.c.x + 5 * Math.sin(t * 1.3), M.knot.c.y + 9 + Math.sin(t * 2), M.knot.c.z + 6) : this.phase === 'coils' ? v(P.x * 1.35, P.y + 8, 6 + (P.z - 6) * 1.35) : v(F.base.x + 9 * Math.sin(t * 0.6), F.base.y + 30, F.base.z + 13 + 3 * Math.sin(t)); this.tipTo(q, v(P.x - q.x, P.y - q.y, P.z - q.z), 3); const l = Math.hypot(this.tip.d.x, this.tip.d.y, this.tip.d.z) || 1; if (l > 1.5) { this.tip.d.x /= l; this.tip.d.y /= l; this.tip.d.z /= l; } }
  }

  // --- I. The hall: "There standeth Minos horribly" (5.4) ----
  private stand(): number[] { return PILLARS.filter(q => this.posts[q.i].k === 0).map(q => q.i); }
  private court(h: Host) {
    if (this.act) { this.deal(h); return; } if ((this.lull -= DT) > 0) return;
    const P = inHall(this.mine(h.player.p), 2.2), wall = Math.abs(P.x) > 18.4, w = wall ? 'gavel' : COURT[this.n++ % COURT.length]; this.inWindow = 0;
    if (w === 'topple') { const q = this.stand().map(i => PILLARS[i]).sort((x, y) => Math.abs(x.z - P.z) - Math.abs(y.z - P.z) + (Math.abs(x.x - P.x) - Math.abs(y.x - P.x)) * 0.1)[0]; this.begin(h, 'topple', v(q.x, 0, q.z), { n: q.i, dir: q.x < 0 ? 1 : -1 }); this.once(h, 'topple', 'That is no pillar. {dodge} Get out of its line'); }
    else if (w === 'lash') this.begin(h, 'lash', v(P.x, 0, P.z), { dir: this.n % 4 < 2 ? 1 : -1 });
    else if (w === 'noose' && P.z > 21.5 && P.z < 74.5) { this.begin(h, 'noose', v(clamp(P.x, -16, 16), 0, clamp(P.z, 24, 73))); this.once(h, 'noose', 'His tail closes round you. Run at it: {jump} up and over'); }
    else this.begin(h, 'gavel', P);
  }
  private deal(h: Host) {
    const a = this.act!, P = this.mine(h.player.p); a.t += DT;
    switch (a.kind) {
      case 'topple': {
        const S = K.topple, q = PILLARS[a.n], down = S.tell + S.fall;
        if (!a.hit && a.t >= down) { a.hit = true; const c = this.world(v(q.x + a.dir * 14, 0, q.z)); h.cue('topple', c); for (let i = 0; i < 5; i++) h.crush(this.world(v(q.x + a.dir * (3 + i * 6), 0, q.z)), 3); if (Math.abs(P.z - q.z) < S.half && (P.x - q.x) * a.dir > -1 && P.y < 4) this.struck(h, S.dmg, v(P.x, 0, q.z), 9); this.renew(h); }
        else if (a.t >= S.tell && a.t - DT < S.tell) this.renew(h);
        if (a.hit && a.t >= down + S.lie && a.t - DT < down + S.lie) { h.cue('drawn-up', this.world(v(q.x, 4, q.z))); this.renew(h); } if (a.hit && a.t < down + S.lie) this.cut(h, a, v(clamp(P.x, q.x + (a.dir > 0 ? 1.5 : -29.5), q.x + (a.dir > 0 ? 29.5 : -1.5)), 1, q.z), 3);
        if (a.t > down + S.lie + S.back) this.done(h); return;
      }
      case 'lash': {
        const S = K.lash; if (a.t < S.set) { a.at.z = lerp(a.at.z, clamp(P.z, 21, 75), a.t < S.set - 0.35 ? 0.12 : 0); return; } const u = (a.t - S.set) / S.go; if (a.t - DT < S.set) h.cue('lash', this.world(a.at)); const x = lerp(-a.dir * 24, a.dir * 24, u); a.r = x;
        if (u < 1 && !a.hit && Math.abs(P.x - x) < 1.7 && Math.abs(P.z - a.at.z) < 11 && P.y < S.high) a.hit = this.struck(h, S.dmg, v(x - a.dir * 2, 0, P.z), 8); if (a.t > S.set + S.go + S.back) { if (this.dark > 0.5 && a.n > 0) { a.n--; a.t = S.set - 0.75; a.dir *= -1; a.hit = false; h.cue('lash-tell', this.world(v(-a.dir * 20, 1, P.z))); } else this.done(h); } return;
      }
      case 'gavel': {
        const S = K.gavel; if (a.t < S.aim - 0.3) { const q = inHall(P); a.at = mixV(a.at, q, 0.12); } if (!a.hit && a.t >= S.aim + S.fall) { a.hit = true; const w = this.world(a.at); h.cue('gavel', w); h.crush(w, S.r); if (hdist(P, a.at) < S.r && P.y < 3) this.struck(h, S.dmg, a.at, 9); } if (a.t > S.aim + S.fall + S.up) this.done(h); return;
      }
      default: this.noose(h, a, P);
    }
  }
  private noose(h: Host, a: Act, P: V3) {
    const S = K.noose; if (a.t < S.drop * 0.6 && !a.hit) { a.at.x = clamp(lerp(a.at.x, P.x, 0.1), -16, 16); a.at.z = clamp(lerp(a.at.z, P.z, 0.1), 24, 73); }
    if (a.t >= S.drop * 0.5 && a.t - DT < S.drop * 0.5) this.renew(h); if (a.t >= S.drop && a.t - DT < S.drop) h.cue('noose', this.world(a.at)); const inside = hdist(P, a.at) < a.r && P.y < 2.2;
    if (!a.stuck) {
      a.r = lerp(S.r, S.end, clamp((a.t - S.drop) / S.shut, 0, 1) ** 1.4); if (a.t < S.drop + S.shut) { this.lay(h, a); return; }
      a.stuck = true; if (inside) { h.cue('crushed', h.player.p); h.hurt(S.dmg, null); if (h.player.hp > 0) { const d = this.dir(P.x > 0 ? -1 : 1, 0.6); h.fling(d.x * 7, 9, d.z * 7); } } h.cue('knotted', this.world(a.at)); a.t = 0; this.once(h, 'cut', 'It is knotted. {attack} Cut it'); this.lay(h, a); return;
    }
    const open = this.cuts >= K.open; this.cut(h, a, a.at, 4.6); if (!open && this.cuts >= K.open) { a.t = 0; h.cue('opened', this.world(a.at)); h.say('hint', '{interact} Put the sword in to the hilt'); }
    if (open && hdist(P, a.at) < 5.4 && P.y < 5 && h.pressed('interact')) { this.start(h, 'seam'); return; } if (a.t > (open ? K.linger : S.lie)) { h.cue('drawn-up', this.world(a.at)); this.done(h); }
  }
  private lay(h: Host, a: Act) { if (a.t < K.noose.drop * 0.5 && !a.stuck) return; for (const s of this.ring(a)) { const w = this.own(s), o = this.solids.find(q => q.id === w.id); if (o) { o.h.x = w.h.x; h.move(o, w.c, w.yaw); } } }
  private cut(h: Host, a: Act, at: V3, near: number) { const b = h.blow; if (!b || hdist(this.mine(b.p), at) > near) return; const k = Math.min(b.heavy ? 2 : 1, K.window - this.inWindow, K.open - this.cuts); if (k <= 0) return; this.inWindow += k; this.cuts += k; h.addIre(3); h.cue('cut', b.p, this.cuts / K.open); void a; }

  // --- II. The nine sentences: "Girds himself with his tail as many times" (5.11) ----
  private judge(h: Host, inp: Input) {
    this.st += DT; const S = SENTENCES[this.sentence], P = this.mine(h.player.p);
    this.dark += ((S.sin === 'dark' && this.stage === 'trial' ? 1 : 0) - this.dark) * (1 - Math.exp(-DT * 3)); this.mud += ((S.sin === 'mire' && this.stage === 'trial' ? 1 : 0) - this.mud) * (1 - Math.exp(-DT * 2.5)); if (S.sin !== 'ice') this.rime = Math.max(0, this.rime - DT);
    if (this.stage === 'gird') {
      const i = DRAWN[this.sentence]; if (this.st - DT <= 0) { h.cue('gird', this.world(v(0, 12, 4)), this.sentence + 1); if (i !== undefined && this.posts[i].k === 0) { this.posts[i].k = 1; this.renew(h); } h.say('hint', S.say); }
      this.girds = this.sentence + smooth(this.st / K.gird); if (i !== undefined) this.posts[i].t += DT; if (this.st < K.gird) return; if (i !== undefined) this.posts[i].k = 2; this.girds = this.sentence + 1; this.stage = 'trial'; this.st = 0; this.count = 0; this.clock = 0; h.cue(`sin-${S.sin}`, this.world(v(0, 8, 40)), this.sentence + 1); return;
    }
    if (this.stage === 'trial') {
      this.trial(h, inp, S.sin, P); if (this.st < S.secs || this.stiff) return; this.stage = 'verdict'; this.st = 0; this.act = null; this.stones = []; this.tomb.k = 0; this.gale = v(); for (const r of this.rows) r.k = 0; this.renew(h); h.cue('verdict', this.world(v(0, 10, 10)), this.sentence + 1); return;
    }
    this.hall = 1 - (this.sentence + 1) * 0.055; if (this.st < K.verdict) return; if (this.sentence < 8) { this.sentence++; this.stage = 'gird'; this.st = 0; if (this.sentence % 3 === 0) { h.flag(`${this.spec.id}.grade${this.sentence}`); } } else { this.start(h, 'weigh'); }
  }
  private trial(h: Host, inp: Input, sin: Sin, P: V3) {
    const t = this.st, pl = h.player, d = (q: V3) => this.world(inHall(q)), ahead = (k: number) => v(P.x + this.mine(v(this.spec.p.x + pl.vel.x, 0, this.spec.p.z + pl.vel.z)).x * k, 0, P.z + this.mine(v(this.spec.p.x + pl.vel.x, 0, this.spec.p.z + pl.vel.z)).z * k), last = SENTENCES[this.sentence].secs, tick = (every: number) => { if (t > last - 1) return false; this.clock += DT; if (this.clock < every) return false; this.clock -= every; this.count++; return true; };
    switch (sin) {
      case 'dark': if (this.act) this.deal(h); else if (t > 0.5 && t < 2.6) this.begin(h, 'lash', v(P.x, 0, P.z), { n: 1, dir: P.x > 0 ? -1 : 1 }); return;
      case 'wind': { const W = K.wind, u = t / W.turn, s = Math.floor(u) % 2 ? -1 : 1, k = smooth((u % 1) * 5) * smooth((1 - u % 1) * 5); if (Math.floor(u) !== Math.floor((t - DT) / W.turn)) h.cue('gust', pl.p, s); this.gale = v(s * k, 0, 0.35 * k); const g = this.dir(this.gale.x, this.gale.z), f = W.push * (inp.parry ? W.brace : 1) * DT; pl.p.x += g.x * f; pl.p.z += g.z * f; h.world.push(pl.p, 0.35, 1.8, 0.45);
        // Whom the wind carries strikes whoever stands in it.
        if (tick(1.5)) { this.drop(h, ahead(0.3), 2, 1, 14); h.cue('borne', d(P)); } return; }
      case 'hail': if (tick(K.hail.every)) { const q = this.count % 2 ? ahead(0.4) : v(P.x + (h.rand() - 0.5) * 16, 0, P.z + (h.rand() - 0.5) * 14); this.drop(h, q, K.hail.r, K.hail.dur, K.hail.dmg); h.cue('hailstone', d(q)); } return;
      case 'weights': {
        const S = K.stone; if (t < 5.4 && tick(S.every)) { const near = [...LANES].sort((a, b) => Math.abs(a - P.z) - Math.abs(b - P.z))[0], k = this.count % 2 ? near : LANES[(LANES.indexOf(near) + 2 + this.count) % LANES.length], dir = this.count % 2 ? 1 : -1; this.stones.push({ x: -dir * 30, z: k, dir, hit: false }); h.cue('stone-rolls', this.world(v(-dir * 24, 1, k)), dir); }
        for (const s of this.stones) { s.x += s.dir * S.speed * DT; if (!s.hit && Math.abs(P.x - s.x) < S.r + 0.3 && Math.abs(P.z - s.z) < S.r + 0.3 && P.y < 3.4) s.hit = this.struck(h, S.dmg, v(s.x - s.dir * 2, 0, s.z), 9); } this.stones = this.stones.filter(s => Math.abs(s.x) < 34); return;
      }
      case 'mire': { const S = K.mire, free = pl.state === 'dodge' || pl.state === 'air'; if (!free && pl.state !== 'dead') { pl.p.x -= pl.vel.x * S.drag * DT; pl.p.z -= pl.vel.z * S.drag * DT; } if (tick(S.every)) { this.drop(h, P, S.r, S.dur, S.dmg); h.cue('hands', d(P)); } return; }
      case 'tombs': { const S = K.tomb, u = t / S.beat, k = u % 1 * S.beat; this.tomb.odd = Math.floor(u) % 2; this.tomb.k = k < S.tell ? k / S.tell * 0.5 : 1; if (k < DT) h.cue('lids', this.world(v(0, 0, 48)), this.tomb.odd); if (k >= S.tell && k - DT < S.tell) h.cue('lids-open', this.world(v(P.x, 0, P.z)), this.tomb.odd); const on = TOMBS.find(q => Math.abs(P.x - q.x) < TOMB.w / 2 && Math.abs(P.z - q.z) < TOMB.d / 2); if (on && on.odd === this.tomb.odd && k > S.tell + 0.08 && P.y < 2.6 && !h.untouchable) h.wear(S.dps * DT); return; }
      case 'flakes': { const S = K.flake; if (tick(S.every)) { const q = this.count % 3 === 0 ? ahead(0.55) : v(P.x + (h.rand() - 0.5) * 18, 0, P.z + (h.rand() - 0.5) * 16); this.drop(h, q, S.r, S.dur, S.dmg); } if (Math.hypot(pl.vel.x, pl.vel.z) < 1.5 && t > 0.8) h.wear(S.still * DT); return; }
      case 'ditches': {
        const S = K.ditch; if (t < 5 && tick(this.count ? S.every : 0.3)) { const r = clamp(rowOf(P.z), 0, 5); for (const i of ROWS) if ((i - r) % 2 === 0) this.rows[i] = { k: 1, t: S.tell }; h.cue('ditch-tell', this.world(v(0, 0, rowZ(r)))); }
        this.rows.forEach((r, i) => { if (!r.k || (r.t -= DT) > 0) return; if (r.k === 1) { r.k = 2; r.t = S.gone; h.cue('ditch', this.world(v(0, 0, rowZ(i)))); } else r.k = 0; this.renew(h); }); return;
      }
      case 'ice': {
        const S = K.ice; if (t < 0.5) return; if (!this.stiff) { this.rime = Math.min(1, this.rime + DT / S.rime); if (this.rime >= 1 && t < 5) { this.stiff = true; this.crackN = 0; h.cue('frozen', pl.p); } return; }
        h.seat(pl.p, pl.yaw); h.wear(S.wear * DT); if (h.pressed('attack') || h.pressed('jump') || h.pressed('dodge')) { this.crackN++; h.cue('crack', pl.p, this.crackN / S.crack); } if (this.crackN >= S.crack) { this.stiff = false; this.rime = 0; h.release(0, 3, 0); h.cue('shattered', pl.p); h.addIre(8); }
      }
    }
  }
  /** Down a gap in the floor: the tail throws him back up. */
  private under(h: Host) {
    const P = this.mine(h.player.p), r = rowOf(P.z); if (P.y > -3) { if (h.player.state === 'ground' && P.y > -0.5 && P.y < 0.6 && P.z < 78 && (r < 0 || !this.rows[r]?.k)) this.safe = v(clamp(P.x, -19, 19), 0.05, clamp(P.z, 20, 76)); return; }
    h.cue('thrown-up', h.player.p); this.stiff = false; const ok = ROWS.filter(i => this.rows[i].k === 0).sort((a, b) => Math.abs(rowZ(a) - this.safe.z) - Math.abs(rowZ(b) - this.safe.z))[0] ?? 3; h.release(); h.place(this.world(v(this.safe.x * 0.6, 0.05, this.rows[rowOf(this.safe.z)]?.k ? rowZ(ok) : this.safe.z))); h.hurt(K.ditch.dmg, null);
  }

  // --- III. Up the coils, while they slide and the hall comes down ----
  private coils(h: Host) {
    const P = this.mine(h.player.p), i = stepOf(P), R = K.road, C = M.coil; this.best = Math.max(this.best, P.y > 0 ? i : 0); this.hall = Math.max(0, 0.5 - this.pt * 0.022);
    // He draws them tighter, now one way and now the other.
    const beat = this.pt % 7; this.flow = this.pt < 2 || beat < 3 ? 0 : (Math.floor(this.pt / 7) % 2 ? 1 : -1) * R.flow * smooth((beat - 3) * 2) * smooth((7 - beat) * 2); if (beat >= 3 && beat - DT < 3 && this.pt > 2) h.cue('slide', h.player.p, Math.floor(this.pt / 7) % 2 ? 1 : -1); this.slid += this.flow * DT;
    if (i >= 0 && h.player.state === 'ground' && this.flow) { const a = COIL[i].a, d = this.dir(Math.cos(a), -Math.sin(a)); h.player.p.x += d.x * this.flow * DT; h.player.p.z += d.z * this.flow * DT; }
    if (i >= 0 && h.player.state === 'ground') { this.safeT = i; } const lost = COIL[clamp(this.safeT, 0, C.n - 1)].p.y - 7; if (P.y < lost) { h.cue('thrown-up', h.player.p); this.onCoil(h, Math.max(1, this.safeT - 2)); h.hurt(R.slip, null); return; }
    if (this.pt > 0.8) this.once(h, 'coil', 'Up the coils, to the judge'); for (const [n, w] of WALLS.entries()) if (i >= w.from - 9 && i < w.from) this.once(h, `wall${n}`, 'The coil hangs away. {jump} at its edge, and {jump} again beside the wall to run along it');
    if (hdist(P, M.knot.c) < M.knot.r - 1.5 && P.y > M.knot.c.y - 1) { this.go(h, 'duel'); h.say('objective', 'He has nothing left to judge from but you'); return; }
    const a = this.act; if (!a) { if ((this.lull -= DT) > 0 || i < 0) return; const idle = i <= this.last + 1, w = COIL[Math.min(C.n - 1, i + (idle ? 0 : 3))]; this.last = i; if (w.gap || WALLS.some(q => i > q.from - 6 && i < q.to)) { this.lull = 0.5; return; } this.begin(h, 'sting', w.p); return; }
    a.t += DT; if (!a.hit && a.t >= R.tell) { a.hit = true; h.cue('sting', this.world(a.at)); if (hdist(P, a.at) < R.r && Math.abs(P.y - a.at.y) < 3 && !h.untouchable) h.hurt(R.dmg, this.world(a.at)); } if (a.t > R.tell + 0.45) this.done(h, i <= this.last ? 0.25 : R.sting - 1);
  }
  private onCoil(h: Host, i: number) { while (i > 0 && (COIL[i].gap || COIL[i + 1]?.gap)) i--; const s = COIL[i]; h.release(); h.place(this.world(v(s.p.x, s.p.y + 0.05, s.p.z)), s.a - Math.PI / 2 + this.spec.yaw); }

  // --- IV. On the last coil, before his face ----
  /** Blows on their way down. */ duel(h: Host, inp: Input) {
    const D = K.duel, c = M.knot.c, P = this.mine(h.player.p); this.hall = 0; if (P.y < c.y - 6) { h.cue('thrown-up', h.player.p); h.release(); h.place(this.world(v(c.x, c.y + 0.05, c.z + 2))); h.hurt(K.road.slip, null); return; }
    const a = this.act, spent = this.wounds >= D.wounds;
    if (!a) {
      if ((this.lull -= DT) > 0) return; const w = DUEL[this.n++ % DUEL.length]; this.inWindow = 0; if (w === 'sting') { this.begin(h, 'sting', this.onKnot(P), { n: this.wounds > 4 ? 2 : this.wounds > 0 ? 1 : 0 }); this.once(h, 'sting', 'The end of his tail. {parry} Turn it, or {dodge}, and it sticks fast'); }
      else this.begin(h, w, { ...c }); if (w === 'clap') this.once(h, 'clap', 'His hands. {jump}'); if (w === 'roar') this.once(h, 'roar', 'He snarls. {parry} Hold fast'); return;
    }
    a.t += DT;
    if (a.kind === 'sting') {
      const tell = a.dir < 0 ? D.quick : D.tell;
      if (a.stuck) { const b = h.blow; if (b && hdist(this.mine(b.p), a.at) < 3.2 && this.inWindow < D.window) { this.inWindow++; this.wounds += b.heavy ? 2 : 1; h.cue('cut', b.p, Math.min(1, this.wounds / D.wounds)); h.addIre(4); if (!spent && this.wounds >= D.wounds) { a.t = 0; h.cue('opened', this.world(a.at)); h.say('hint', '{interact} Take his tail in both hands'); } }
        if (spent && hdist(P, a.at) < 4 && h.pressed('interact')) { this.start(h, 'gorge'); return; } if (a.t > (spent ? K.linger : D.stuck)) { h.cue('pulled-free', this.world(a.at)); this.done(h); } return; }
      if (a.t < tell - 0.18) a.at = mixV(a.at, this.onKnot(P), 0.16); if (a.hit || a.t < tell + 0.06) return; a.hit = true; const near = hdist(P, a.at) < D.r && P.y < c.y + 2.5, turned = near && h.parrying; h.cue(turned ? 'turned' : 'sting', this.world(a.at)); if (near && !turned) this.struck(h, a.dir < 0 ? D.again : D.dmg, a.at, 0);
      if (a.n > 0 && !turned) { a.n--; a.dir = -1; a.t = 0; a.hit = false; return; } a.stuck = true; a.t = 0; if (turned) h.addIre(8); return;
    }
    if (a.kind === 'clap') { if (!a.hit && a.t >= D.clap) { a.hit = true; h.cue('clap', this.world(v(c.x, c.y + 1.5, c.z))); if (P.y < c.y + D.clapHigh * 0.55) this.struck(h, D.dmg + 6, v(P.x, 0, P.z - 1), 0); } if (a.t > D.clap + 0.8) this.done(h); return; }
    if (a.t < D.roar) return; if (!a.hit) { a.hit = true; h.cue('roar', this.world(headOf(this.frame))); } if (a.t < D.roar + D.blow) { const d = this.dir(0, 1), k = D.push * (inp.parry ? 0.12 : 1) * DT; h.player.p.x += d.x * k; h.player.p.z += d.z * k; if (!inp.parry) h.wear(12 * DT); } else this.done(h);
  }
  private onKnot(q: V3): V3 { const c = M.knot.c, x = q.x - c.x, z = q.z - c.z, l = Math.hypot(x, z), r = Math.min(l, M.knot.r - 1.4) / (l || 1); return v(c.x + x * r, c.y, c.z + z * r); }

  // --- on him ----
  private start(h: Host, id: RideId) { this.rime = 0; this.stiff = false; this.ride = { id, step: 0, t: 0, go: true, wait: 0, n: 0, from: this.mine(h.player.p), answered: false }; this.say = -1; const at = this.act?.at; if (at) this.seat0 = { ...at }; this.act = null; h.flag(`${this.spec.id}.${id}`); this.renew(h); }
  /** Where the sword went in. */ seat0 = v(0, 0, 50);
  /** Metres of tail that have run past the sword, and the line it runs on. */
  private saddle(): { p: V3; yaw: number } {
    const R = this.ride!, B = RIDES[R.id][R.step], u = R.go ? clamp(R.t / B.dur, 0, 1) : 0, s = R.step, o = this.seat0, hop = (a: V3, b: V3, up: number) => { const m = mixV(a, b, smooth(u)); m.y += Math.sin(u * Math.PI) * up; return m; };
    if (R.id === 'seam') {
      const W = seamWay(o), low = v(o.x, 2.9, o.z);
      if (s === 0) return { p: hop(R.from, low, 2), yaw: 0 }; if (s === 1) return { p: low, yaw: 0 }; if (s === 2) return { p: mixV(low, W.hole, u * u), yaw: 0 }; if (s === 3) return { p: mixV(W.hole, W.top, R.go ? 0.35 + 0.65 * u : clamp(R.wait / B.fuse!, 0, 1) * 0.35), yaw: 0 };
      if (s === 4) return { p: hop(W.top, W.far, 5), yaw: 0 }; if (s === 5) { const k = R.go ? 0.5 + 0.5 * u : R.n / (B.n ?? 1) * 0.5, p = mixV(W.far, W.lip, k), out = Math.sin(k * Math.PI); p.y += out * 0.12; p.z -= out * 0.4; return { p, yaw: 0 }; }
      if (s === 6) return { p: mixV(W.lip, W.low, u * u), yaw: Math.PI * smooth(Math.min(1, u * 3)) }; return { p: hop(W.low, W.foot, 1.5), yaw: Math.PI * (1 - smooth(Math.min(1, u * 1.4))) };
    }
    const h = headOf(this.frame);
    if (R.id === 'weigh') { const up = v(0, 31, 26), st = COIL[2].p; if (s === 0) return { p: hop(R.from, v(R.from.x * 0.7, 5, R.from.z), 0), yaw: 0 }; if (s === 1) return { p: hop(v(R.from.x * 0.7, 5, R.from.z), up, 6), yaw: 0 }; if (s < 4) return { p: v(up.x + Math.sin(this.pt * 2) * 0.4, up.y + Math.sin(this.pt * 1.4) * 0.5, up.z - (s >= 2 ? 1.5 : 0)), yaw: 0 }; return { p: hop(up, v(st.x, st.y + 0.05, st.z), 2), yaw: COIL[2].a - Math.PI / 2 }; }
    const on = v(this.seat0.x * 0.4, M.knot.c.y + 0.05, M.knot.c.z + 3.6), /* On the beard, under his lip; and on the iron over his nose. */ chin = v(h.x + 1.5, h.y - 4.2, h.z + 7.9), brow = v(h.x + 0.4, h.y + 3.4, h.z + 7.3);
    if (s === 0) return { p: hop(R.from, on, 0.4), yaw: 0 }; if (s === 1) return { p: v(on.x, on.y, on.z - (R.go ? 1 : R.n / 5) * 1.2), yaw: 0 }; if (s === 2) return { p: hop(v(on.x, on.y, on.z - 1.2), chin, 3), yaw: 0 }; if (s < 6) return { p: v(chin.x + (s === 3 ? 1.2 * (R.go ? Math.sin(u * Math.PI) : 0) : 0), chin.y, chin.z), yaw: 0 }; if (s === 6) return { p: hop(chin, brow, 2.5), yaw: 0 };
    const out = v(0, M.knot.c.y + 16, 46); if (s === 7) return { p: R.go ? hop(this.leapFrom, out, 6) : brow, yaw: Math.PI }; if (s === 8) { const m = mixV(out, BANK, u); m.y = lerp(out.y, BANK.y, u ** 1.7); m.x += Math.sin(u * Math.PI * 1.5) * 9 * (1 - u); return { p: m, yaw: Math.PI + Math.sin(u * 6) * 0.4 }; } return { p: BANK, yaw: 0 };
  }
  private leapFrom = v();
  /** What is coming down on him next, for whoever advises, and for the picture. */ due: { p: V3; r: number; at: number }[] = [];
  private drop(h: Host, q: V3, r: number, dur: number, dmg: number) { const p = inHall(q); this.due = this.due.filter(d => d.at > this.pt); this.due.push({ p, r, at: this.pt + dur }); h.strike(this.world(p), r, dur, dmg, this.sin === 'mire' ? 'shaft' : this.sin === 'flakes' ? 'fire' : 'weight'); }
  private riding(h: Host) {
    const R = this.ride!, L = RIDES[R.id], B = L[R.step];
    if (this.say !== R.step) { this.say = R.step; R.go = !B.ask; R.t = R.wait = R.n = 0; R.answered = false; if (B.hint) h.say('hint', B.hint); if (B.fuse) h.cue(`${B.cue}-tell`, h.player.p, B.fuse); if (R.go) this.strikeBeat(h, B); }
    if (!R.go) {
      R.wait += DT;
      if (B.fuse) { if (h.pressed(B.ask!) && R.wait > B.fuse - 0.6) R.answered = true; if (R.wait >= B.fuse) { if (!R.answered) { h.cue('caught', h.player.p); h.hurt(K.slip + 8, null); if (h.player.hp <= 0 || h.player.state === 'dead') return; } else h.addIre(6); R.go = true; this.strikeBeat(h, B); } }
      else if (h.pressed(B.ask!)) { R.n++; R.wait = Math.min(R.wait, 0.4); if (R.n >= (B.n ?? 1)) { R.go = true; this.strikeBeat(h, B); } else h.cue(`${R.id}-heave`, h.player.p, R.n / B.n!); }
      else if (R.wait > K.answer) { h.cue('shaken', h.player.p); h.hurt(K.slip, null); R.wait = 0; R.n = Math.max(0, R.n - 2); if (h.player.hp <= 0 || h.player.state === 'dead') return; }
    } else R.t += DT;
    if (R.id === 'seam') { const k = [0, 0.05, 0.4, 0.5, 0.75, 1, 1, 1]; this.seamed = Math.max(this.seamed, lerp(k[Math.max(0, R.step - 1)], k[R.step], R.go ? clamp(R.t / B.dur, 0, 1) : 0)); } if (R.id === 'gorge') { if (R.step >= 5) this.bitten = Math.min(1, this.bitten + DT / 0.35); if (R.step >= 6) this.ruin = Math.min(1, this.ruin + DT / 8.6); }
    if (R.id === 'weigh') { this.hall = Math.max(0.5, this.hall - DT * 0.03); }
    const s = this.saddle(); if (R.id === 'gorge' && R.step === 7 && !R.go) this.leapFrom = s.p; h.seat(this.world(s.p), s.yaw + this.spec.yaw); if (R.t < B.dur) return; if (++R.step < L.length) return; const id = R.id; this.ride = null; h.release();
    if (id === 'seam') { this.sentence = 0; this.stage = 'gird'; this.st = 0; this.cuts = 0; this.go(h, 'judge'); h.say('objective', 'He girds himself. Live through the nine sentences'); }
    else if (id === 'weigh') { this.girds = 9; this.best = 0; this.safeT = 2; this.go(h, 'coils'); this.onCoil(h, 2); h.say('objective', 'He has bound himself. Climb him'); }
    else { this.phase = 'won'; this.pt = 0; this.ruin = 1; this.win(); this.renew(h); h.place(this.world(BANK), Math.PI + this.spec.yaw); h.say('objective', 'Go down into the storm'); }
  }
  private strikeBeat(h: Host, B: Beat) { const R = this.ride!; h.cue(`${R.id}-${B.cue}`, h.player.p, R.step); if (B.ask === 'attack') h.addIre(10); }

  reset(h: Host) {
    this.ride = null; this.act = null; this.lull = 1.6; this.pt = 0; this.stiff = false; this.rime = this.dark = this.mud = 0; this.stones = []; this.due = []; this.gale = v(); this.tomb.k = 0; this.told.clear(); this.say = -1; this.flow = 0; for (const r of this.rows) { r.k = 0; r.t = 0; } if (this.phase === 'sleep') return;
    if (this.phase === 'wake') this.phase = 'court'; if (this.phase === 'court') { this.cuts = Math.min(this.cuts, K.open - 1); this.safe = v(0, 0.05, 62); }
    if (this.phase === 'judge') { this.sentence = Math.floor(Math.max(0, this.sentence) / 3) * 3; this.girds = this.sentence; this.stage = 'gird'; this.st = 0; this.posts.forEach((q, i) => { q.t = 0; q.k = DRAWN.indexOf(i) < this.sentence ? 2 : 0; }); this.hall = 1 - this.sentence * 0.055; this.safe = v(0, 0.05, 56); }
    if (this.phase === 'coils') { this.renew(h); const w = [...WALLS].reverse().find(w => this.best > w.to), i = w ? w.to + 1 : 2; this.safeT = i; this.onCoil(h, i); return; }
    if (this.phase === 'duel') { this.wounds = Math.min(this.wounds, 7); this.bitten = this.ruin = 0; this.renew(h); h.place(this.world(v(M.knot.c.x, M.knot.c.y + 0.05, M.knot.c.z + 3)), this.spec.yaw); return; }
    this.renew(h); h.place(this.world(this.safe), this.spec.yaw);
  }
  /** A save takes the fight up in the part it had come to: he has judged this man already. */
  override keep() { if (this.won) return { won: true }; if (this.ride) return null; if (this.phase === 'sleep' || this.phase === 'wake') return {}; return { phase: this.phase, cuts: this.cuts, sentence: this.sentence, best: this.best, wounds: this.wounds }; }
  override restore(h: Host, was: Record<string, unknown>) {
    const n = (k: string, top: number) => typeof was[k] === 'number' && Number.isFinite(was[k]) ? clamp(Math.floor(was[k] as number), 0, top) : 0, late = () => { this.posts.forEach(q => { q.k = 2; }); this.girds = 9; this.hall = was.phase === 'coils' ? 0.5 : 0; this.seamed = 1; };
    if (was.won) { late(); this.phase = 'won'; this.hall = 0; this.ruin = this.bitten = 1; this.win(); this.t = 99; this.pt = 99; this.renew(h); return; }
    if (was.phase !== 'court' && was.phase !== 'judge' && was.phase !== 'coils' && was.phase !== 'duel') return; this.phase = was.phase; this.to(was.phase); this.cuts = n('cuts', K.open); this.sentence = n('sentence', 8); this.best = n('best', M.coil.n - 1); this.wounds = n('wounds', K.duel.wounds); if (this.phase === 'judge') this.seamed = 1; else if (this.phase !== 'court') late(); this.reset(h);
  }
  override prompt(h: Host) { const P = this.mine(h.player.p), R = this.ride, a = this.act; if (R) { const B = RIDES[R.id][R.step]; return B.ask === 'interact' && !R.go ? 'Haul' : null; } if (a?.kind === 'noose' && a.stuck && this.cuts >= K.open && hdist(P, a.at) < 5.4) return 'Drive the sword in'; return a?.kind === 'sting' && a.stuck && this.wounds >= K.duel.wounds && hdist(P, a.at) < 4 ? 'Take hold of his tail' : null; }

  // --- how to win ----
  override advise(h: Host, skill: number, n: number): Input | null {
    if (this.won) return null; const inp: Input = { ...NO_INPUT }, P = this.mine(h.player.p), a = this.act, late = (1 - skill) * 0.5, beat = n % 14 < 3, run = (q: V3, sprint = true) => { const d = this.dir(q.x - P.x, q.z - P.z), l = Math.hypot(d.x, d.z) || 1; inp.mx = d.x / l; inp.mz = d.z / l; inp.sprint = sprint; return inp; }, hitAt = (q: V3, near: number) => { if (hdist(q, P) > near) return run(q, hdist(q, P) > near + 2); run(q, false); inp.mx *= 0.3; inp.mz *= 0.3; inp.attack = beat; return inp; };
    if (this.stiff) { inp.attack = n % (skill > 0.7 ? 10 : 18) < 3; return inp; }
    if (this.ride) { const R = this.ride, B = RIDES[R.id][R.step]; if (!B.ask || R.go) return inp; if (B.fuse) { inp[B.ask] = R.wait > B.fuse - 0.42 + late * 0.7 && n % 6 < 3; return inp; } if (R.wait > 0.12 + late) inp[B.ask] = n % (skill > 0.7 ? 10 : 16) < 3; return inp; }
    if (this.phase === 'sleep') return run(v(0, 0, 60), false); if (this.phase === 'wake') return P.z > 62 ? run(v(0, 0, 58), false) : inp;
    // Round the pillars, not into them.
    const free = (q: V3) => !this.stand().some(i => hdist(v(PILLARS[i].x, 0, PILLARS[i].z), q) < 4) && !this.rows[clamp(rowOf(q.z), 0, 5)].k, go = (q: V3, sprint = true) => { const post = this.stand().map(i => PILLARS[i]).find(p => { const dx = q.x - P.x, dz = q.z - P.z, l = Math.hypot(dx, dz) || 1, k = ((p.x - P.x) * dx + (p.z - P.z) * dz) / l; return k > 0 && k < Math.min(l, 7) && Math.abs((p.x - P.x) * dz - (p.z - P.z) * dx) / l < 3.6; }); if (post) { const dx = q.x - P.x, dz = q.z - P.z, s = (post.x - P.x) * dz - (post.z - P.z) * dx > 0 ? -1 : 1, l = Math.hypot(dx, dz) || 1; return run(v(post.x + dz / l * 4.6 * s, 0, post.z - dx / l * 4.6 * s), sprint); } return run(q, sprint); };
    const away = (from: V3, r = 8) => { let b = v(0, 0, 48), s = -99; for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6, q = v(P.x + Math.cos(t) * r, 0, P.z + Math.sin(t) * r); if (Math.abs(q.x) > 19 || q.z < 21 || q.z > 75 || !free(q)) continue; const k = Math.min(10, hdist(q, from)) - hdist(q, v(0, 0, 48)) * 0.06; if (k > s) { s = k; b = q; } } return b; };
    if (this.phase === 'court' || this.sin === 'dark') {
      if (!a) return P.z > 70 || P.z < 26 || Math.abs(P.x) > 9 ? go(v(0, 0, clamp(P.z, 34, 62))) : inp;
      if (a.kind === 'topple') { const q = PILLARS[a.n], S = K.topple; if (!a.hit) { if (Math.abs(P.z - q.z) > 4 || a.t < late * 1.4) return inp; const s = P.z > q.z ? 1 : -1, z = q.z + s * 6 > 75 || q.z + s * 6 < 21 ? q.z - s * 6 : q.z + s * 6; run(v(P.x, 0, z)); inp.dodge = a.t > S.tell - 0.1 && n % 6 < 3; return inp; } if (a.t < S.tell + S.fall + S.lie - 0.4 && this.cuts < K.open - 1 && this.inWindow < K.window) return hitAt(v(clamp(P.x, -10, 10), 0, q.z), 2.9); return inp; }
      if (a.kind === 'lash') { const d = (P.x - a.r) * a.dir; if (a.t > K.lash.set && d > 0 && d < 7.5 - late * 9) { inp.jump = n % 8 < 5; const q = this.dir(-a.dir, 0); inp.mx = q.x; inp.mz = q.z; inp.sprint = true; } return inp; }
      if (a.kind === 'gavel') { if (!a.hit && a.t > K.gavel.aim - 0.36 + late && hdist(P, a.at) < K.gavel.r + 1.4) { run(away(a.at)); inp.dodge = a.t > K.gavel.aim - 0.05 + late * 0.3 && n % 4 < 2; } return inp; }
      if (a.stuck) { const d = hdist(P, a.at); if (this.cuts >= K.open) { inp.interact = d < 5 && n % 20 < 3; return d > 4.6 ? Object.assign(go(a.at), { interact: inp.interact }) : inp; } return this.inWindow >= K.window ? inp : d > 5 ? go(a.at) : hitAt(a.at, 3.7); }
      if (a.t > K.noose.drop + late * 1.6 && hdist(P, a.at) < a.r + 0.6 && P.y < 5) { const o = P.x || P.z - a.at.z ? (Math.atan2(P.x - a.at.x || 0.01, P.z - a.at.z)) : 0, g = (Math.round(o / (Math.PI / 4) - 0.5) + 0.5) * Math.PI / 4; run(v(a.at.x + Math.sin(g) * 12, 0, a.at.z + Math.cos(g) * 12)); inp.jump = hdist(P, a.at) > a.r - 2.3 && n % 12 < 5; } return inp;
    }
    if (this.phase === 'judge') {
      const t = this.st; if (this.stage !== 'trial') return Math.abs(P.x) > 7 || P.z > 62 || P.z < 34 ? go(v(0, 0, clamp(P.z, 38, 58))) : inp;
      switch (this.sin) {
        case 'wind': { const b = this.due.find(q => q.at > this.pt && q.at - this.pt < 0.42 - late * 0.8 && hdist(q.p, P) < q.r + 1); if (b) { run(away(b.p)); inp.dodge = n % 4 < 2; return inp; } inp.parry = t > late * 2; return inp; }
        case 'hail': case 'flakes': { const g = this.pt * 0.75; return skill < 0.7 && this.pt % 3 < 0.7 ? inp : go(v(Math.cos(g) * 9, 0, 48 + Math.sin(g) * 12)); }
        case 'weights': { const z = LANES.map(l => l + 5).filter(z => z < 76).sort((a, b) => Math.abs(a - P.z) - Math.abs(b - P.z))[0]; return t > late * 2 && Math.abs(P.z - z) > 0.6 ? run(v(P.x, 0, z), Math.abs(P.z - z) > 3) : inp; }
        case 'mire': { run(v(P.x > 0 ? -12 : 12, 0, 48)); inp.dodge = (t % K.mire.every) > K.mire.dur - 0.25 + late * 0.6 && n % 8 < 4; return inp; }
        case 'tombs': { const on = TOMBS.find(q => Math.abs(P.x - q.x) < 7 && Math.abs(P.z - q.z) < 5); if (!on || on.odd !== this.tomb.odd || (t % K.tomb.beat) < late) return inp; const to = TOMBS.filter(q => q.odd !== this.tomb.odd).sort((a, b) => hdist(a as never, P) - hdist(b as never, P))[0]; return run(v(to.x, 0, to.z)); }
        case 'ditches': { const r = clamp(rowOf(P.z), 0, 5); if (!this.rows[r].k) return Math.abs(P.z - rowZ(r)) > 2 ? run(v(P.x, 0, rowZ(r)), false) : inp; if (this.rows[r].t > K.ditch.tell - late * 1.4) return inp; const to = ROWS.filter(i => !this.rows[i].k).sort((a, b) => Math.abs(rowZ(a) - P.z) - Math.abs(rowZ(b) - P.z))[0]; run(v(P.x, 0, rowZ(to))); inp.dodge = this.rows[r].t < 0.2 && n % 6 < 3; return inp; }
        default: return inp;
      }
    }
    if (this.phase === 'coils') {
      const i = Math.max(0, stepOf(P)), C = M.coil, wall = WALLS.find(w => i >= w.from - 4 && i <= w.to), end = i >= C.n - 4, s = COIL[Math.min(C.n - 1, i + 2)], c = C.c, r = Math.hypot(P.x - c.x, P.z - c.z), want = Math.hypot(s.p.x - c.x, s.p.z - c.z) - (wall ? 1.1 : 0); if (end) return run(M.knot.c);
      const g = Math.atan2(P.x - c.x, P.z - c.z), t = v(Math.cos(g), 0, -Math.sin(g)), out = clamp((want - r) * 0.5, -0.45, 0.45); run(v(P.x + t.x + Math.sin(g) * out, 0, P.z + t.z + Math.cos(g) * out));
      if (wall) { const st = h.player.state, f = COIL[wall.from], e = Math.hypot(P.x - f.p.x, P.z - f.p.z); inp.jump = st === 'air' ? !h.player.air.wall && h.player.t > 0.12 + late * 0.2 && n % 8 < 4 : i >= wall.from - 1 && e < 1.6 && n % 8 < 4; return inp; }
      if (a?.kind === 'sting' && !a.hit) { const d = hdist(P, a.at), q = stepOf(a.at) - i; if (q >= 1 && d < 4.2 && a.t > late) { inp.mx = inp.mz = 0; inp.sprint = false; } else if (q <= 0 && d < 2.6) inp.dodge = a.t > K.road.tell - 0.3 + late && n % 6 < 3; } return inp;
    }
    if (this.phase === 'duel') {
      const c = M.knot.c, D = K.duel; if (!a) return hdist(P, c) > 2.5 ? run(c, false) : inp; if (a.kind === 'roar') { inp.parry = a.t > D.roar - 0.25 + late * 0.6; return inp; } if (a.kind === 'clap') { inp.jump = a.t > D.clap - 0.34 + late * 0.8 && a.t < D.clap && n % 20 < 6; return inp; }
      if (a.stuck) { if (this.wounds >= D.wounds) { inp.interact = hdist(P, a.at) < 3.8 && n % 20 < 3; return hdist(P, a.at) > 3 ? Object.assign(run(a.at, false), { interact: inp.interact }) : inp; } return this.inWindow >= D.window ? inp : hitAt(a.at, 1.9); }
      const tell = a.dir < 0 ? D.quick : D.tell; if (hdist(P, a.at) < D.r + 0.8 && a.t > tell - (skill > 0.7 ? 0.08 : 0.16) + late * 0.45) { if (skill > 0.7) inp.parry = true; else { run(v(c.x - (P.x - c.x), 0, c.z - (P.z - c.z))); inp.dodge = n % 4 < 2; } } return inp;
    }
    return inp;
  }
  override hash() { const F = this.frame; return [this.pt, this.phase.length, F.base.y, F.L.p.x, F.R.p.y, this.cuts, this.girds, this.wounds, this.best, this.ruin, this.ride?.step ?? -1, this.tip.p.x]; }
}
