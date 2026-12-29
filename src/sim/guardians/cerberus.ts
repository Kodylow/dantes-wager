import type { Input, Solid, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { World } from '../world.ts';
import { angDiff, clamp, DT, fwd, hdist, lerp, turn, v, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { Being, local, part, toward } from './base.ts';
import type { CerberusSpec, Host } from './types.ts';

/** Every number of his, in metres and seconds. */
export const C = {
  // body
  radius: 1.95, spine: [-1.6, 0.6, 2.7], prowl: 1.7, hunt: [4.1, 5.5, 3.1], turn: [1.25, 1.75, 1.2], deadSide: 0.5,
  rise: 3.6, slumpDrop: 0.8, lieTop: 1.85,
  // necks: root height and depth, reach along the ground from the root, metres the body will lunge
  rootY: 2.75, rootZ: -2.3, reachMin: 2.4, reach: 4.5, lunge: 1.5, mouth: 1.25, arc: 1.15, range: 8.1,
  // belief
  hearing: 36, earFade: 0.12, sight: 32, cone: 0.7, eyeRise: 1.7, eyeFade: 0.32, sniff: 5, stale: 11, earthSmell: 0.72, sure: 0.3, bite: 0.5, hold: 0.12,
  // bite: whole tell, how long the spot is locked before the jaws arrive, the jaws' flight
  tell: [0.98, 0.84], lock: [0.5, 0.44], snap: 0.13, biteR: 1.5, biteDmg: 28, stuck: [2.3, 2.0], stone: 1.7, chew: 0.9, rest: [1.5, 0.8], second: 0.9,
  // hands
  slamTell: 1.05, slamR: 3.7, slamDmg: 22, slamNear: 4, slamAfter: 0.9, slamRest: 5,
  // whoever hangs at his flank or tail, where no head reaches: how long he bears it, then the tail, then he breaks away to face them
  vex: 3.5, vexNear: 7.5, lashTell: 0.95, lashR: 2.1, lashDmg: 16, lashReach: [1.2, 4.6], lashAfter: 0.5, breakFor: 1.7, breakRun: 6.2, wheel: 2.2, wheelRate: 3.4, wheelArc: 1.8,
  // feeding
  take: 2.1, regrow: 22, /** Handfuls each throat needs: the first two swallow one and want more. */ fill: [2, 3, 1], openAfter: 2, feed: 2.7, feedHigh: 3.4, gnaw: 3.4, fedPause: 3.2, cast: 13, castDur: 0.75,
  // the last head
  inhale: 1.35, howl: 1.15, howls: 2, wave: 21, waveMax: 46, howlDmg: 14, slump: 7.5, stalk: 5,
  calm0: 0.75, calm: 2.1, gather: 0.95, shake: 1.25, grace: 0.18, /** Shakes he bears with an empty-handed rider, and with one who has earth. */ bears: [3, 6], remind: 25, throwDmg: 8, settle: 4.2, grace0: 2.6,
};
export type Sense = 'ear' | 'nose' | 'eye';
export type HeadState = 'track' | 'rear' | 'snap' | 'stuck' | 'gag' | 'lift' | 'gnaw' | 'quiet' | 'high' | 'over';
/** One head: one sense, one belief about where you are, one throat. Public for the rig, which only reads. */
export interface Head {
  sense: Sense; /** Which side of the neck, -1 0 1. */ side: number; state: HeadState; t: number; fed: boolean; /** Handfuls down it so far. */ filled: number;
  /** Skull centre in the world, where it looks, and how open the jaw is. */
  at: V3; yaw: number; pitch: number; jaw: number;
  /** Where it thinks you are and how sure it is, 0..1. */
  belief: V3; sure: number; /** Locked point of the bite. */ spot: V3; stone: boolean; locked: boolean; hold: number; from: V3;
}
export interface Wave { p: V3; t: number; r: number; done: boolean }
export interface Clod { from: V3; to: V3; t: number; dur: number }
interface Crumb { p: V3; time: number }
interface Box { s: Solid; z0: number; z1: number; hx: number; top: number }
const MOVES = new Set(['hunt', 'stalk']);
const REST: Record<Sense, [number, number, number]> = { ear: [-1.75, 3.75, -4.3], nose: [0, 2.7, -5], eye: [1.75, 4.2, -4.2] };

/** One body, three minds. The surest head steers. */
export class Cerberus extends Being<CerberusSpec> {
  p: V3; yaw: number; speed = 0; heads: Head[]; /** Index of the head that steers, or -1 while he only prowls. */ lead = -1;
  /** 1 lying down, 0 standing. */ lie = 1; /** 1 when he sags between howls. */ slump = 0; /** 1 when the forehands are off the ground. */ rear = 0; /** 1 when the chest is down behind a bite. */ bow = 0;
  carrying = false; waves: Wave[] = []; clods: Clod[] = []; /** Riding him: what his back is doing. */ ride: { phase: 'calm' | 'gather' | 'shake'; t: number; held: number } | null = null;
  /** Per mound: seconds until the rain has softened it again. Taking a handful spends it. */ spent: number[];
  bites = 0; howled = 0;
  private boxes: Box[]; private headSolids: Solid[]; private trail: Crumb[] = []; private scent = 0; private rest = C.grace0; private slamRest = 0; private near = 0; private off = 0;
  private walls: World | null = null; private ruins!: World; private ruinList: Solid[] = []; private stride = 0; private snuffle = 0; private goal: V3 | null = null; private side = 1; private slammed: V3 = v(); private salt = 0; private thrown = 0;
  private toldSteel = false; private toldBait = false; private hunger = 0; private held = 0; private vex = 0; /** Left of the hard turn that ends a break. */ private wheel = 0;
  /** Where the tail is coming down, for the rig. Null when it hangs. */ lash: V3 | null = null;

  constructor(spec: CerberusSpec) {
    super(spec); this.p = { ...spec.p }; this.yaw = spec.yaw; this.state = 'sleep'; this.spent = spec.earth.map(() => 0);
    const id = spec.id, b = (n: string, z0: number, z1: number, hx: number, top: number, climb = false): Box => ({ s: part(`${id}.${n}`, spec.p, hx, 1, (z1 - z0) / 2, spec.yaw, climb), z0, z1, hx, top });
    this.boxes = [b('haunch', 1.7, 4.2, 1.8, 3.4, true), b('back', -0.6, 1.7, 1.6, 3.3), b('shoulders', -2.7, -0.6, 1.95, 3.6)];
    this.headSolids = [0, 1, 2].map(i => part(`${id}.head${i}`, spec.p, 0.6, 0.52, 0.85, spec.yaw));
    this.heads = (['ear', 'nose', 'eye'] as const).map((sense, i) => ({ sense, side: i - 1, state: 'track', t: 0, fed: false, filled: 0, at: v(), yaw: spec.yaw, pitch: 0, jaw: 0, belief: { ...spec.p }, sure: 0, spot: v(), stone: false, locked: false, hold: 0, from: v() }));
    for (const q of this.heads) q.at = this.layAt(q);
    this.solids = [...this.boxes.map(q => q.s), ...this.headSolids]; this.put();
  }
  // --- reading him ------------------------------------------------------------
  get fed() { return this.heads.filter(q => q.fed).length; }
  get last(): Head | null { return this.fed === 2 ? this.heads.find(q => !q.fed)! : null; }
  /** Index into the numbers that worsen as he is fed. */
  private get temper() { return Math.min(1, this.fed); }
  root(q: Head): V3 { return local(this.p, this.yaw, q.side * 1.15, C.rootY - this.lie * 1.6 - this.bow * 0.9 - this.slump * 0.5 + this.rear * 1.1, C.rootZ + this.rear * 0.8); }
  /** The open throat, where the earth has to go. */
  mouth(q: Head): V3 { const f = fwd(q.yaw), c = Math.cos(q.pitch); return { x: q.at.x + f.x * C.mouth * c, y: q.at.y + Math.sin(q.pitch) * C.mouth, z: q.at.z + f.z * C.mouth * c }; }
  /** A throat that earth can be thrown into from where the player stands. */
  open(h: Host): Head | null {
    const P = h.player;
    for (const q of this.heads) {
      if (q.fed) continue; const m = this.mouth(q);
      if (q.state === 'stuck' && Math.abs(m.y - P.p.y) < 2.2 && Math.min(hdist(m, P.p), hdist(q.at, P.p)) < C.feed) return q;
      if (q.state === 'over' && q.t > 0.7 && this.ride?.phase !== 'shake' && P.p.y > this.p.y + 2 && hdist(m, P.p) < C.feedHigh) return q;
    }
    return null;
  }
  mound(h: Host): V3 | null { const P = h.player; return this.spec.earth.find((e, i) => this.spent[i] <= 0 && hdist(e, P.p) < C.take && Math.abs(e.y - P.p.y) < 1.6) ?? null; }
  override prompt(h: Host) {
    if (this.state === 'settle' || this.state === 'won') return null;
    if (this.carrying) return this.open(h) ? 'Throw the earth down his throat' : null;
    return this.mound(h) ? 'Take up earth' : null;
  }
  override hash() { return [this.p.x, this.p.z, this.yaw, this.lie, this.lead, +this.carrying, ...this.heads.flatMap(q => [q.at.x, q.at.y, q.at.z, q.sure, +q.fed])]; }

  // --- one tick ---------------------------------------------------------------
  tick(h: Host, inp: Input) {
    this.survey(h);
    if (this.state === 'won') { this.lay(1); return; }
    for (const q of this.heads) q.t += DT;
    this.rest -= DT; this.wheel -= DT; this.slamRest -= DT; this.spent = this.spent.map(s => Math.max(0, s - DT));
    this.sense(h); this.hands(h); this.riding(h, inp); this.act(h); this.pose(h); this.howling(h); this.yield(h);
    this.put(h);
    this.camera = this.state === 'rise' ? { dist: 9, height: 0.5, look: this.up(3) } : this.ride ? { dist: 8, height: 1.4 } : this.last ? { dist: 9.5, height: 1.2 } : { dist: 8, height: 0.9 };
  }
  private up(y: number): V3 { return { ...this.p, y: this.p.y + y }; }
  private survey(h: Host) {
    if (this.walls) return; const a = this.spec.arena, y = this.spec.p.y;
    this.walls = new World(h.level.solids);
    this.ruinList = h.level.solids.filter(s => s.c.y + s.h.y > y + 0.6 && s.c.y - s.h.y < y + 4.2 && Math.abs(s.c.x - a.c.x) < a.h.x + Math.hypot(s.h.x, s.h.z) + 2 && Math.abs(s.c.z - a.c.z) < a.h.z + Math.hypot(s.h.x, s.h.z) + 2);
    this.ruins = new World(this.ruinList);
  }
  /** Three ways of being wrong about where you are. */
  private sense(h: Host) {
    const P = h.player.p, [ear, nose, eye] = this.heads;
    // A handful of earth cast away is a sound somewhere else, and the arm that casts it makes none.
    let n = h.player.state === 'attack' && this.off > 0 ? 0 : h.noise, from: V3 = P; this.off -= DT;
    for (const c of this.clods) { c.t += DT; if (c.t >= c.dur) { n = 1; from = c.to; h.cue('thud', c.to, 1); } } this.clods = this.clods.filter(c => c.t < c.dur);
    if (h.blow && hdist(h.blow.p, this.p) < 5.2) { h.cue('steel', h.blow.p, h.blow.heavy ? 1 : 0.6); n = 1; if (!this.toldSteel) { this.toldSteel = true; h.say('hint', 'Steel does nothing to him. Take earth from a mound'); } }
    if (!ear.fed) {
      const q = n * Math.max(0, 1 - hdist(ear.at, from) / C.hearing) * 1.3;
      if (q > 0.12 && q >= ear.sure - 0.25) { const e = (1 - Math.min(1, q)) * 2.4; ear.belief = { x: from.x + (h.rand() - 0.5) * e, y: from.y, z: from.z + (h.rand() - 0.5) * e }; ear.sure = Math.max(ear.sure, Math.min(1, q)); }
      else ear.sure = Math.max(0, ear.sure - C.earFade * DT);
    }
    if (!eye.fed) {
      const d = hdist(eye.at, P), see = d < C.sight && Math.abs(angDiff(yawOf(P.x - eye.at.x, P.z - eye.at.z), eye.yaw)) < C.cone + (d < 6 ? 0.4 : 0) && this.ruins.ray(eye.at, { ...P, y: P.y + 1.3 }) >= 1 && !this.ride;
      if (see) { eye.belief = { ...P }; eye.sure = Math.min(1, eye.sure + C.eyeRise * (1.25 - d / C.sight) * DT); } else eye.sure = Math.max(0, eye.sure - C.eyeFade * DT);
    }
    const tr = this.trail; if (!tr.length || hdist(tr[tr.length - 1].p, P) > 0.8) { tr.push({ p: { ...P }, time: h.time }); if (tr.length > 240) { tr.shift(); this.scent = Math.max(0, this.scent - 1); } }
    if (!nose.fed) {
      for (let i = tr.length - 1; i > this.scent; i--) if (hdist(tr[i].p, nose.at) < C.sniff) { this.scent = i; break; }
      const c = tr[Math.min(this.scent, tr.length - 1)], end = this.scent >= tr.length - 1, age = end ? 0 : h.time - c.time;
      if (this.carrying) { nose.belief = { ...P }; nose.sure = Math.min(C.earthSmell, nose.sure + DT); }
      else { nose.belief = end && hdist(P, nose.at) < C.sniff ? { ...P } : { ...c.p }; const s = 0.2 + 0.5 * clamp(1 - age / C.stale, 0, 1); nose.sure += clamp(s - nose.sure, -DT, DT * 0.6); }
    }
    let b = this.lead >= 0 && !this.heads[this.lead].fed ? this.lead : -1;
    this.heads.forEach((q, i) => { if (!q.fed && q.sure > (b < 0 ? C.sure : this.heads[b].sure + C.hold)) b = i; });
    if (b >= 0 && this.heads[b].sure <= C.sure - 0.05) b = -1;
    if (b !== this.lead) { this.lead = b; if (b >= 0 && MOVES.has(this.state)) h.cue('lead', this.heads[b].at, b); }
  }
  /** Taking earth, throwing it, losing it. */
  private hands(h: Host) {
    if (this.state === 'settle') return;
    const P = h.player, chest = { ...P.p, y: P.p.y + 1.2 };
    if (this.carrying && P.sinceHurt < DT * 1.5) { this.carrying = false; h.cue('spill', chest); }
    if (!this.carrying) { this.hunger += DT; this.held = 0; if (this.hunger > C.remind && this.state === 'hunt') { this.toldSteel = true; this.hunger = 0; h.say('hint', 'Steel does nothing to him. Take earth from a mound'); } }
    else if (this.state === 'hunt' && (this.held += DT) > C.remind) { this.held = 0; h.say('hint', 'Let him bite and miss, then fill the open throat'); }
    if (this.carrying && P.state === 'attack' && P.t < DT * 2.5) {
      const f = fwd(P.yaw), to = { x: P.p.x + f.x * C.cast, y: P.p.y, z: P.p.z + f.z * C.cast }, k = this.ruins.ray(chest, { ...to, y: chest.y }); to.x = lerp(P.p.x, to.x, k); to.z = lerp(P.p.z, to.z, k);
      this.carrying = false; this.off = 0.5; this.clods.push({ from: chest, to, t: 0, dur: C.castDur }); h.cue('cast', chest); return;
    }
    if (!h.pressed('interact') || P.state === 'dead') return;
    if (this.carrying) {
      const q = this.open(h); if (!q) return; this.carrying = false; this.feed(h, q, chest);
    } else if (this.mound(h)) { this.spent[this.spec.earth.indexOf(this.mound(h)!)] = C.regrow; this.carrying = true; this.hunger = 0; h.cue('take', P.p); if (!this.toldBait) { this.toldBait = true; h.say('hint', 'Let him bite and miss, then fill the open throat'); } }
  }
  private feed(h: Host, q: Head, from: V3) {
    h.cue('throw', from, this.heads.indexOf(q)); q.filled++; q.locked = false; q.t = 0;
    if (q.filled < C.fill[this.fed]) { q.state = 'gag'; q.sure = 0; this.rest = 1.9; h.cue('gulp', this.mouth(q), q.filled); h.say('objective', 'He swallows it, and wants more'); return; }
    q.fed = true; q.sure = 0; q.state = 'gnaw'; h.cue('fed', this.mouth(q), this.fed);
    for (const o of this.heads) if (!o.fed && o.state !== 'track') { o.state = 'lift'; o.t = 0; o.locked = false; }
    if (this.fed === 3) { this.ride = null; this.waves = []; this.to('settle'); h.cue('settle', this.p); return; }
    h.flag(`${this.spec.id}.fed${this.fed}`); h.say('objective', this.fed === 1 ? 'Two throats still bark' : 'One throat still howls'); this.ride = null; this.to('fed');
    if (this.fed === 2) h.say('hint', 'Climb him from behind. When he shakes, hold still');
  }

  /** Whether the player is on his back or his haunch. */
  on(h: Host) {
    if (h.support && this.boxes.some(b => b.s === h.support)) return true;
    const P = h.player.p, c = Math.cos(this.yaw), s = Math.sin(this.yaw), dx = P.x - this.p.x, dz = P.z - this.p.z, x = dx * c - dz * s, z = dx * s + dz * c;
    return Math.abs(x) < 2.1 && z > -2.9 && z < 4.4 && P.y > this.p.y + 1.9 - this.slump * 0.8 && h.player.state !== 'dead';
  }
  private riding(h: Host, inp: Input) {
    if (['rise', 'sleep', 'fed', 'settle'].includes(this.state)) { this.ride = null; return; }
    this.thrown -= DT; if (!this.on(h)) { if (this.ride) { this.ride = null; if (this.last) this.to('stalk'); else this.to('hunt'); } return; }
    if (!this.ride) { if (this.thrown > 0 || !h.support) return; this.ride = { phase: 'calm', t: 0, held: 0 }; this.waves = []; this.lash = null; this.to('ridden'); h.cue('mounted', this.up(3.4)); for (const q of this.heads) if (!q.fed && q.state !== 'track') { q.state = 'lift'; q.t = 0; q.locked = false; } }
    const r = this.ride, P = h.player; r.t += DT;
    if (r.phase === 'calm' && r.t > (r.held ? C.calm : C.calm0)) { r.phase = 'gather'; r.t = 0; h.cue('gather', this.up(3.4)); }
    else if (r.phase === 'gather' && r.t > C.gather) { r.phase = 'shake'; r.t = 0; h.cue('shake', this.up(3.4)); }
    else if (r.phase === 'shake') {
      const still = Math.hypot(inp.mx, inp.mz) < 0.2 && !inp.jump && !inp.dodge && !inp.attack, fast = (still || inp.parry || P.state === 'parry') && P.state !== 'air';
      // While a second neck lives he can reach his own back, and nobody stays there.
      if (r.t > C.grace && (!fast && P.state !== 'move' || (!this.last || r.held >= C.bears[+this.carrying]) && r.t > 0.5)) return this.toss(h);
      if (r.t > C.shake) { r.phase = 'calm'; r.t = 0; r.held++; h.cue('held', this.up(3.4), r.held); }
    }
  }
  private toss(h: Host) {
    const a = this.spec.arena, P = h.player.p, r = fwd(this.yaw - Math.PI / 2), c = Math.cos(this.yaw), s = Math.sin(this.yaw), side = (P.x - this.p.x) * c - (P.z - this.p.z) * s >= 0 ? 1 : -1;
    const fits = (k: number) => Math.abs(P.x + r.x * k * 8 - a.c.x) < a.h.x - 1 && Math.abs(P.z + r.z * k * 8 - a.c.z) < a.h.z - 1, k = fits(side) ? side : fits(-side) ? -side : 0;
    let dx = r.x * k, dz = r.z * k; if (!k) { const d = hdist(a.c, P) || 1; dx = (a.c.x - P.x) / d; dz = (a.c.z - P.z) / d; }
    this.ride = null; this.thrown = 1.2; h.cue('thrown', P); h.hurt(this.last ? C.throwDmg : 0.001, null); if (this.carrying) { this.carrying = false; h.cue('spill', P); }
    h.fling(dx * 7, 5, dz * 7); this.to(this.last ? 'stalk' : 'hunt'); this.rest = 1.6;
  }

  // --- what the body does -------------------------------------------------------
  private act(h: Host) {
    const P = h.player.p, k = this.temper; let want = 0, face = this.yaw, rate = 0; const ease = (x: number, to: number, r: number) => x + clamp(to - x, -r * DT, r * DT);
    const lead = this.lead >= 0 ? this.heads[this.lead] : null, pinned = this.heads.some(q => q.state === 'stuck' || q.state === 'snap'), biting = this.heads.filter(q => ['rear', 'snap', 'stuck'].includes(q.state));
    let tSlump = 0, tRear = 0, tBow = 0;
    switch (this.state) {
      case 'sleep': this.salt = h.rand() * 100; this.to('rise'); h.cue('rise', this.p); h.say('objective', 'Quiet his three throats'); break;
      case 'rise': this.lay(0); /* the scene that wakes him has already brought him to his feet */ if (this.t - DT < 1.7 && this.t >= 1.7) h.cue('roar', this.up(4), 1); if (this.t > C.rise) { this.to('hunt'); this.rest = 0.8; } break;
      case 'hunt': case 'stalk': {
        this.lay(ease(this.lie, 0, 1));
        const goal = this.aim(h, lead);
        if (!pinned && goal) {
          const d = hdist(goal, this.p), near = this.state === 'stalk' ? 5.5 : 5.2; face = yawOf(goal.x - this.p.x, goal.z - this.p.z); rate = C.turn[this.last ? 2 : k];
          const sp = !lead ? C.prowl : C.hunt[this.last ? 2 : k] * (lead.sense === 'nose' && !this.carrying ? 0.72 : 1), off = Math.abs(angDiff(face, this.yaw));
          if (d > near) { face = this.steer(goal); want = sp * clamp(1.6 - off * 1.15, 0.12, 1); } if (biting.length) { want *= 0.35; if (biting.some(q => q.locked)) { want = 0; rate = 0; } }
          // A dead head is a dead weight: he comes round slowly on that side.
          const dead = this.heads.reduce((a, q) => a + (q.fed ? q.side : 0), 0), dir = angDiff(face, this.yaw); if (dead && Math.sign(dead) === -Math.sign(dir)) rate *= C.deadSide;
          if (!lead) rate *= 0.6; if (this.wheel > 0 && !biting.length) rate = C.wheelRate;
        }
        if (this.state === 'hunt') { this.choose(h, biting); if (this.vexed(h)) break; } else if (this.t > C.stalk) { this.howled = 0; this.to('inhale'); h.cue('inhale', this.up(5)); break; }
        const chest = local(this.p, this.yaw, 0, 0, -3); this.near = hdist(chest, P) < C.slamNear && Math.abs(P.y - this.p.y) < 1.5 ? this.near + DT : 0;
        if (this.near > (k ? 0.8 : 2) && this.slamRest <= 0 && !biting.length) { this.slammed = local(this.p, this.yaw, 0, 0, -3.6); this.to('slam'); h.strike(this.slammed, C.slamR, C.slamTell, C.slamDmg); h.cue('heave', this.up(3)); }
        break;
      }
      case 'lash': if (this.t - DT < C.lashTell && this.t >= C.lashTell) h.cue('slam', this.lash!, 0.6); if (this.t > C.lashTell + C.lashAfter) { this.lash = null; this.wheel = C.breakFor + C.wheel; this.to('break'); } break;
      case 'break': {
        // Out of the circle they are running round him, toward the open side, until there is room to turn and bite.
        const a = this.spec.arena.c, d = hdist(this.p, P) || 1, x = (this.p.x - P.x) / d + (a.x - this.p.x) * 0.09, z = (this.p.z - P.z) / d + (a.z - this.p.z) * 0.09;
        face = this.steer({ x: this.p.x + x * 8, y: this.p.y, z: this.p.z + z * 8 }); rate = 2.2; want = C.breakRun * clamp(1.6 - Math.abs(angDiff(face, this.yaw)), 0.3, 1); if (this.t > C.breakFor) { this.rest = 0; this.to('hunt'); } break;
      }
      case 'slam': tRear = this.t < C.slamTell - 0.14 ? 1 : 0; if (this.t - DT < C.slamTell && this.t >= C.slamTell) h.cue('slam', this.slammed, 1); if (this.t > C.slamTell + C.slamAfter) { this.slamRest = C.slamRest; this.to(this.last ? 'stalk' : 'hunt'); } break;
      case 'fed': tBow = this.t < 1.6 ? 0.6 : 0; if (this.t - DT < 1.9 && this.t >= 1.9) h.cue('rage', this.up(4), this.fed); if (this.t > C.fedPause) { this.rest = 0.6; if (this.last) { this.howled = 0; this.to('inhale'); h.cue('inhale', this.up(5)); } else this.to('hunt'); } break;
      case 'inhale': tRear = 0.8; if (this.t > C.inhale) { this.to('howl'); this.waves.push({ p: { ...this.p }, t: 0, r: 0, done: false }); this.howled++; h.cue('howl', this.up(5.5), this.howled); } break;
      case 'howl': tRear = 0.8; if (this.t > C.howl) { if (this.howled < C.howls) { this.to('inhale'); h.cue('inhale', this.up(5)); } else { this.to('slump'); h.cue('slump', this.p); } } break;
      case 'slump': tSlump = this.t < C.slump - 0.9 ? 1 : 0; if (this.t > C.slump) this.to('stalk'); break;
      case 'ridden': {
        const r = this.ride; this.lay(ease(this.lie, 0, 1)); tBow = r?.phase === 'gather' ? 0.35 : 0;
        if (r?.phase === 'calm') { want = 1.4; face = this.steer(hdist(this.p, this.spec.arena.c) > 4 ? this.spec.arena.c : local(this.p, this.yaw, 3, 0, -6)); rate = 0.5; }
        else if (r?.phase === 'shake') { const q = Math.sin(r.t * 21) * 0.045 * Math.min(1, (C.shake - r.t) * 3); this.travel(h, this.p.x, this.p.z, this.yaw + q * 0.5); }
        break;
      }
      case 'settle': this.lay(clamp((this.t - 1.7) / 1.8, 0, 1)); this.slump = 0; if (this.t - DT < 3.4 && this.t >= 3.4) h.cue('fall', this.p, 1); if (this.t > C.settle) { this.lay(1); this.win(); h.say('objective', ''); } break;
    }
    this.slump = ease(this.slump, tSlump, 1.4); this.rear = ease(this.rear, tRear, tRear < this.rear ? 7 : 1.7); this.bow = ease(this.bow, Math.max(tBow, biting.some(q => q.locked) ? 1 : 0), 3.2);
    // Move.
    const lunge = biting.find(q => q.locked && q.state !== 'stuck'); this.speed = ease(this.speed, want, want > this.speed ? 7 : 12);
    let nx = this.p.x, nz = this.p.z; const y = turn(this.yaw, face, rate * DT), f = fwd(y);
    if (lunge) { const a = this.root(lunge), d = hdist(a, lunge.spot) - C.reach; if (d > 0.02) { const s = Math.min(d, C.lunge / (C.lock[k] - 0.1) * DT), g = { x: (lunge.spot.x - a.x), z: (lunge.spot.z - a.z) }, l = Math.hypot(g.x, g.z) || 1; nx += g.x / l * s; nz += g.z / l * s; } }
    else if (this.speed > 0.01) { nx += f.x * this.speed * DT; nz += f.z * this.speed * DT; }
    const o = { ...this.p }; if (nx !== o.x || nz !== o.z || y !== this.yaw) this.travel(h, nx, nz, y);
    this.stride += hdist(o, this.p) + Math.abs(angDiff(y, this.yaw)); if (this.stride > 1.7) { this.stride = 0; h.cue('step', this.p, clamp(this.speed / 5.5, 0.25, 1)); }
  }
  /** Too long at his flank or tail with no head able to reach: the tail first, then he breaks away. */
  private vexed(h: Host) {
    const P = h.player.p; if (this.rest > 0 || this.ride || hdist(P, this.p) > C.vexNear || this.heads.some(q => q.state !== 'track' && q.state !== 'quiet')) { if (hdist(P, this.p) > C.vexNear || this.heads.some(q => q.state === 'rear')) this.vex = 0; return false; }
    if ((this.vex += DT) < C.vex) return false;
    const root = local(this.p, this.yaw, 0, 0, 4), away = angDiff(yawOf(P.x - root.x, P.z - root.z), this.yaw + Math.PI), d = hdist(P, root);
    if (Math.abs(away) < 1.2 && d < C.lashReach[1] + 1) {
      const f = fwd(this.yaw + Math.PI + away), k = clamp(d, C.lashReach[0], C.lashReach[1]); this.vex = 0; this.lash = { x: root.x + f.x * k, y: this.p.y, z: root.z + f.z * k };
      this.to('lash'); h.strike(this.lash, C.lashR, C.lashTell, C.lashDmg); h.cue('heave', this.lash); return true;
    }
    if (this.vex < C.vex + 1) return false; this.vex = 0; this.wheel = C.breakFor + C.wheel; this.to('break'); return true;
  }
  private lay(x: number) { this.lie = x; }
  /** Where the surest head sends him; or, with none sure, slowly along the trail, snuffling. */
  private aim(h: Host, lead: Head | null): V3 | null {
    if (lead) { this.goal = null; return this.inside(lead.belief); }
    this.snuffle -= DT; if (this.snuffle <= 0) { this.snuffle = 2.4 + h.rand(); h.cue('snuffle', this.heads[1].at, 0.5); }
    if (!this.heads[1].fed) return this.inside(this.heads[1].belief);
    const a = this.spec.arena; if (!this.goal || hdist(this.goal, this.p) < 6.2) this.goal = this.inside({ x: a.c.x + (h.rand() * 2 - 1) * a.h.x * 0.8, y: this.p.y, z: a.c.z + (h.rand() * 2 - 1) * a.h.z * 0.8 }); return this.goal;
  }
  private inside(q: V3): V3 { const a = this.spec.arena; return { x: clamp(q.x, a.c.x - a.h.x + 1, a.c.x + a.h.x - 1), y: q.y, z: clamp(q.z, a.c.z - a.h.z + 1, a.c.z + a.h.z - 1) }; }
  /** Whiskers: the nearest heading to the goal that a body this wide can take between the ruins. */
  private steer(goal: V3): number {
    const y0 = yawOf(goal.x - this.p.x, goal.z - this.p.z), far = Math.min(hdist(goal, this.p), 7.5), a = { ...this.p, y: this.p.y + 1.5 };
    for (let i = 0; i < 9; i++) for (const s of i ? [this.side, -this.side] : [1]) { const y = y0 + s * i * 0.27, f = fwd(y); if (this.ruins.ray(a, { x: a.x + f.x * far, y: a.y, z: a.z + f.z * far }, C.radius + 0.15) >= 1) { if (i) this.side = s; return y; } }
    return y0;
  }
  /** Which head bites, and when. Each bites at what it believes. */
  private choose(h: Host, biting: Head[]) {
    if (this.rest > 0 || this.ride) return; const k = this.temper;
    if (biting.length && !(k && biting.length === 1 && (biting[0].state === 'stuck' ? biting[0].t > C.second : biting[0].t > 0.5))) return;
    const can = this.heads.filter(q => !q.fed && q.state === 'track' && q.sure > C.bite && Math.abs(q.belief.y - this.p.y) < 5 && hdist(q.belief, this.p) < C.range && Math.abs(angDiff(yawOf(q.belief.x - this.p.x, q.belief.z - this.p.z), this.yaw)) < (this.wheel > 0 ? C.wheelArc : C.arc)).sort((a, b) => b.sure - a.sure);
    const q = can[0]; if (!q) return;
    q.state = 'rear'; q.t = 0; q.locked = false; q.stone = false; this.bites++; h.cue('rear', q.at, this.heads.indexOf(q));
  }
  private heads3(h: Host, q: Head) {
    const k = this.temper, i = this.heads.indexOf(q), P = h.player;
    if (q.state === 'rear') {
      const tell = C.tell[k];
      if (!q.locked && q.t >= tell - C.lock[k]) {
        q.locked = true; const r = this.root(q), a = clamp(angDiff(yawOf(q.belief.x - r.x, q.belief.z - r.z), this.yaw), -C.arc - 0.2, C.arc + 0.2) + this.yaw, f = fwd(a), d = clamp(hdist(q.belief, r), C.reachMin, C.reach + C.lunge);
        q.spot = { x: r.x + f.x * d, y: Math.max(this.p.y, Math.min(q.belief.y, this.p.y + 4.6)), z: r.z + f.z * d };
        const eye = { x: r.x, y: Math.max(this.p.y + 1.6, q.spot.y + 0.7), z: r.z }, to = { ...q.spot, y: q.spot.y + 0.7 }, u = this.ruins.ray(eye, to, 0.25);
        if (u < 1) { q.stone = true; const w = Math.max(0, u - 0.25 / d); q.spot = { x: lerp(r.x, q.spot.x, w), y: this.p.y, z: lerp(r.z, q.spot.z, w) }; }
        h.strike(q.spot, C.biteR, C.lock[k], C.biteDmg); h.cue('lock', q.spot, i);
      }
      if (q.t >= tell - C.snap) { q.state = 'snap'; q.t = 0; q.from = { ...q.at }; }
    } else if (q.state === 'snap' && q.t >= C.snap) { q.state = 'stuck'; q.t = 0; q.hold = C.stuck[k] + (h.rand() - 0.5) * 0.4 + (q.stone ? C.stone : 0); h.cue(q.stone ? 'stone' : 'bite', q.spot, i); }
    else if (q.state === 'stuck') {
      if (q.t < DT * 6 && P.sinceHurt < DT * 3 && hdist(P.p, q.spot) < 4.5) { q.hold = C.chew; h.cue('caught', q.spot, i); }
      if (q.t > q.hold) { q.state = 'lift'; q.t = 0; q.locked = false; this.rest = C.rest[k] + h.rand() * 0.9; h.cue('wrench', q.at, i); }
    } else if (q.state === 'gag' && q.t > 1.5) { q.state = 'lift'; q.t = 0; } else if (q.state === 'lift' && q.t > 0.7) { q.state = 'track'; q.t = 0; }
    else if (q.state === 'gnaw' && q.t > C.gnaw) { q.state = 'quiet'; q.t = 0; h.cue('quiet', q.at, i); }
    else if (q === this.last && !['gnaw', 'quiet', 'gag'].includes(q.state)) { const to = this.ride && this.ride.held >= C.openAfter ? 'over' : this.state === 'fed' ? 'track' : 'high'; if (to !== q.state) { q.state = to; q.t = 0; if (to === 'over') { h.cue('turns', q.at, i); if (!this.carrying) h.say('hint', 'His throat is open and your hands are empty. Get down and take earth'); } } }
  }
  private layAt(q: Head): V3 { return local(this.p, this.yaw + q.side * -0.22, q.side * 1.6, 0.62, -4.5); }
  /** Where each skull is, which way it looks, and how wide the jaw is. */
  private pose(h: Host) {
    const time = h.time, P = h.player.p;
    this.heads.forEach((q, i) => {
      this.heads3(h, q); const s = q.side, w = time * (1.1 + i * 0.23) + i * 2.1; let to = local(this.p, this.yaw, REST[q.sense][0] + Math.sin(w) * 0.25, REST[q.sense][1] + Math.sin(w * 1.37) * 0.18 + this.rear - this.slump * 1.2, REST[q.sense][2] + this.rear), rate = 5, yaw = this.yaw, pitch = -0.12, jaw = 0.14 + 0.08 * Math.sin(w * 2.3), spin = 2.6;
      const at = yawOf(q.belief.x - q.at.x, q.belief.z - q.at.z), clampYaw = (y: number, m: number) => this.yaw + clamp(angDiff(y, this.yaw), -m, m);
      switch (q.state) {
        case 'track':
          if (q.sure > 0.22) yaw = clampYaw(at, 1.25); else yaw = this.yaw - s * 0.45 + Math.sin(time * 0.8 + i) * (q.sense === 'eye' ? 0.95 : 0.4);
          if (q.sense === 'nose' && (this.lead < 0 || this.lead === 1 && !this.carrying)) { to = local(this.p, this.yaw, Math.sin(time * 2.1) * 0.5, 0.85 + Math.sin(time * 9) * 0.05, -5); pitch = -0.35; }
          if (q.sense === 'ear') pitch = 0.05; if (this.lead === i) jaw += 0.12;
          if (this.state === 'rise' && this.t > 1.6 || this.state === 'fed' && this.t > 1.8 && this.t < 3) { jaw = 1; pitch = 0.4; }
          break;
        case 'rear': { const u = clamp(q.t / 0.45, 0, 1), a = q.locked ? yawOf(q.spot.x - q.at.x, q.spot.z - q.at.z) : at; to = local(this.p, this.yaw, s * 1.5, 4.9, -3); yaw = clampYaw(a, 1.4); pitch = -0.45 + u * 0.1; jaw = 0.25 + 0.75 * u; rate = 8; spin = 6; break; }
        case 'snap': case 'stuck': {
          const r = this.root(q), a = yawOf(q.spot.x - r.x, q.spot.z - r.z), f = fwd(a), end = { x: q.spot.x - f.x * C.mouth, y: this.p.y + 0.72 + (q.stone ? 0.15 : 0), z: q.spot.z - f.z * C.mouth }; if (q.state === 'snap' && q.spot.y > this.p.y + 1) end.y = q.spot.y + 0.6;
          yaw = a; spin = 14; pitch = -0.05; if (q.state === 'snap') { const u = clamp(q.t / C.snap, 0, 1), e = u * u; q.at = { x: lerp(q.from.x, end.x, e), y: lerp(q.from.y, end.y, e) + Math.sin(u * Math.PI) * 0.25, z: lerp(q.from.z, end.z, e) }; to = q.at; jaw = 1; }
          else { to = end; rate = 16; jaw = q.hold === C.chew ? 0.25 : q.t < 0.12 ? 0.35 : 0.95; const tug = Math.max(0, q.t - q.hold + 0.5); to.y += tug * 0.5; }
          break;
        }
        case 'gag': to = local(this.p, this.yaw, s * 1.7, 1.7 + q.t * 1.4 + Math.sin(q.t * 15) * 0.12, -4.3); rate = 5; yaw = this.yaw; pitch = 0.35 * Math.sin(q.t * 9); jaw = 0.4 + 0.35 * Math.sin(q.t * 13); break;
        case 'lift': yaw = clampYaw(at, 1); jaw = 0.3; rate = 4; break;
        case 'gnaw': { const lying = q.t < C.gnaw * 0.7; to = this.state === 'settle' ? local(this.p, this.yaw, s, 4.2 - clamp(this.t - 1.4, 0, 2) * 1.8, -3.6) : { ...q.at, y: this.p.y + (lying ? 0.8 : 1.5) + Math.sin(q.t * 13) * 0.09 }; rate = 6; yaw = q.yaw + Math.sin(q.t * 7) * 0.02; jaw = 0.3 + 0.3 * Math.sin(q.t * 11); pitch = -0.2 + Math.sin(q.t * 11) * 0.1; break; }
        case 'quiet': to = local(this.p, this.yaw, s * 1.2 + Math.sin(time * 1.3 + i) * 0.08 * (1 + this.speed), 1.05 + this.rear * 0.9, -4.0); rate = 3.2; yaw = this.yaw - s * 0.2; pitch = -0.75; jaw = 0.12; break;
        case 'high': { const hw = this.state === 'howl', inh = this.state === 'inhale'; to = local(this.p, this.yaw, s * 0.7, 5.3 + (hw ? 0.6 : 0) - this.slump * 1.6, -2.9); if (this.state === 'slump') { pitch = -0.4; jaw = 0.45 + Math.sin(time * 5) * 0.1; yaw = this.yaw + Math.sin(time * 0.9) * 0.5; } else { pitch = hw ? 0.95 : inh ? 0.35 : -0.35; jaw = hw ? 1 : inh ? 0.5 : 0.3; yaw = hw || inh ? this.yaw : clampYaw(at, 1.2); } break; }
        case 'over': { to = local(this.p, this.yaw, s * 0.4 + 0.45 * (s || 1), 4.85, -3.6); yaw = yawOf(P.x - q.at.x, P.z - q.at.z); spin = 3.4; pitch = -0.1; jaw = this.ride?.phase === 'shake' ? 0.3 : 0.92; break; }
      }
      if (this.ride?.phase === 'shake') { to.x += Math.sin(this.ride.t * 21 + 1 + i) * 0.35; to.y += Math.sin(this.ride.t * 17 + i) * 0.2; }
      if (this.lie > 0) { const l = this.layAt(q), u = this.state === 'rise' ? this.lie : Math.min(1, this.lie * 1.2); to = { x: lerp(to.x, l.x, u), y: lerp(to.y, l.y, u), z: lerp(to.z, l.z, u) }; yaw = this.yaw + angDiff(yaw, this.yaw) * (1 - u) - s * 0.35 * u; pitch = lerp(pitch, 0, u); if (this.state !== 'rise') jaw = lerp(jaw, 0.06, u); }
      const m = 1 - Math.exp(-rate * DT); q.at = { x: lerp(q.at.x, to.x, m), y: lerp(q.at.y, to.y, m), z: lerp(q.at.z, to.z, m) }; if (q.state === 'stuck') q.at.y = Math.max(q.at.y, this.p.y + 0.6);
      q.yaw = turn(q.yaw, yaw, spin * DT); q.pitch += clamp(pitch - q.pitch, -4 * DT, 4 * DT); q.jaw += clamp(jaw - q.jaw, -7 * DT, 4.5 * DT);
    });
  }
  /** The howl goes out as a ring. It knocks down whoever no stone shelters. */
  private howling(h: Host) {
    const P = h.player;
    for (const w of this.waves) {
      w.t += DT; w.r = w.t * C.wave; if (w.done || w.r < hdist(P.p, w.p)) continue; w.done = true;
      if (this.sheltered(P.p, w.p) || this.on(h)) { h.cue('sheltered', P.p); continue; } if (P.state === 'dodge' && P.t > T.iFrom && P.t < T.iTo) continue;
      const d = hdist(P.p, w.p) || 1, a = this.spec.arena; let x = (P.p.x - w.p.x) / d, z = (P.p.z - w.p.z) / d; if (Math.abs(P.p.x + x * 4 - a.c.x) > a.h.x) x = 0; if (Math.abs(P.p.z + z * 4 - a.c.z) > a.h.z) z = 0;
      h.hurt(C.howlDmg, null); if (this.carrying) { this.carrying = false; h.cue('spill', P.p); } h.fling(x * 6.5, 4.2, z * 6.5); h.cue('floored', P.p);
    }
    this.waves = this.waves.filter(w => w.r < C.waveMax);
  }
  sheltered(p: V3, from: V3 = this.p) { return this.ruins.ray({ ...from, y: this.p.y + 2.4 }, { ...p, y: p.y + 1 }, 0.12) < 1; }

  // --- a body that can be stood on ------------------------------------------------
  private where(b: Box, p: V3, yaw: number) { const top = lerp(b.top - this.slump * C.slumpDrop, C.lieTop, this.lie), half = (top + 0.3) / 2; return { c: local(p, yaw, 0, top - half, (b.z0 + b.z1) / 2), half }; }
  private put(h?: Host) {
    for (const b of this.boxes) {
      const { c, half } = this.where(b, this.p, this.yaw);
      // Resize from the top, so that a rider goes up and down with the back and not with the box's centre.
      b.s.c.y += b.s.h.y - half; b.s.h.y = half; if (h) h.move(b.s, c, this.yaw); else { b.s.c = c; b.s.yaw = this.yaw; }
    }
    this.heads.forEach((q, i) => {
      const s = this.headSolids[i], low = q.state === 'stuck' && q.t > 0.05 || q.state === 'gnaw' && q.t < 2 && this.state !== 'settle' || this.lie > 0.98; let c = local(this.p, this.yaw, 0, 0.3, 0.5), yaw = this.yaw;
      if (low) { const t = { c: { ...q.at, y: this.p.y + 0.52 }, yaw: q.yaw }; if (!h || !this.crushes(h, [{ ...s, ...t }])) { c = t.c; yaw = t.yaw; } }
      if (!h) { s.c = c; s.yaw = yaw; return; }
      if (!low && h.support === s && h.player.state !== 'dead') { const f = fwd(this.yaw + Math.PI / 2 * (q.side || 1)); h.fling(f.x * 5, 4, f.z * 5); }
      if (h.support === s && hdist(s.c, c) > 0.4) { s.c = c; s.yaw = yaw; h.rebuild(); } else h.move(s, c, yaw);
    });
  }
  /** Would these boxes press the player into stone? */
  private crushes(h: Host, b: Solid[]) { const q = { ...h.player.p }; return new World(b).push(q, T.radius, T.height, T.step) && this.walls!.blocked(q.x, q.y + T.step, q.z, T.radius - 0.04, T.height - T.step); }
  private travel(h: Host, x: number, z: number, yaw: number) {
    const a = this.spec.arena, R = C.radius, fit = (p: V3, y: number) => {
      for (let n = 0; n < 3; n++) for (const s of C.spine) {
        const q = local(p, y, 0, 0, s), o = { ...q }; this.ruins.push(q, R, 3, 0.6);
        q.x = clamp(q.x, a.c.x - a.h.x + R, a.c.x + a.h.x - R); q.z = clamp(q.z, a.c.z - a.h.z + R, a.c.z + a.h.z - R); p.x += (q.x - o.x) * 0.7; p.z += (q.z - o.z) * 0.7;
      }
      // Stone may turn him aside but never throw him.
      const d = hdist(p, this.p), m = 9 * DT; if (d > m) { p.x = this.p.x + (p.x - this.p.x) * m / d; p.z = this.p.z + (p.z - this.p.z) * m / d; } return p;
    };
    for (const [px, pz, y] of [[x, z, yaw], [x, z, this.yaw], [this.p.x, this.p.z, yaw]]) {
      const p = fit({ x: px, y: this.p.y, z: pz }, y); if (!this.safe(h, p, y)) continue; this.p = p; this.yaw = y; return;
    }
  }
  private safe(h: Host, p: V3, yaw: number) {
    const P = h.player; if (hdist(P.p, p) > 7 || P.state === 'dead') return true;
    if (h.support && this.boxes.some(b => b.s === h.support)) {
      const d = angDiff(yaw, this.yaw), c = Math.cos(d), s = Math.sin(d), x = P.p.x - this.p.x, z = P.p.z - this.p.z; return !this.walls!.blocked(p.x + x * c + z * s, P.p.y + 0.1, p.z - x * s + z * c, T.radius - 0.05, T.height - 0.2);
    }
    return !this.crushes(h, this.boxes.map(b => { const w = this.where(b, p, yaw); return { ...b.s, c: w.c, h: { ...b.s.h, y: w.half }, yaw }; }));
  }

  /** Walked into the wedge between him and a wall: the stone holds, and the beast gives way. */
  private yield(h: Host) {
    const P = h.player; if (P.state === 'dead' || P.state === 'move' || P.state === 'climb' || hdist(P.p, this.p) > 7 || !this.walls!.blocked(P.p.x, P.p.y + T.step, P.p.z, T.radius - 0.06, T.height - T.step)) return;
    this.walls!.push(P.p, T.radius, T.height, T.step); const d = hdist(this.p, P.p) || 1, x = (this.p.x - P.p.x) / d, z = (this.p.z - P.p.z) / d;
    for (let i = 0; i < 8 && new World(this.boxes.map(b => { const w = this.where(b, this.p, this.yaw); return { ...b.s, c: w.c, h: { ...b.s.h, y: w.half } }; })).push({ ...P.p }, T.radius, T.height, T.step); i++) { this.p = { ...this.p, x: this.p.x + x * 0.06, z: this.p.z + z * 0.06 }; }
  }

  /** Fed, and laid out as he fell. */
  override restore(h: Host, was: Record<string, unknown>) { if (!was.won) return; this.survey(h); for (const q of this.heads) { q.fed = true; q.filled = 1; q.state = 'quiet'; q.t = 99; } this.lay(1); for (const q of this.heads) q.at = this.layAt(q); this.win(); this.put(); }
  reset(h: Host) {
    this.survey(h); const a = this.spec.arena, P = h.player.p, spots = [this.spec.p, ...[[0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5], [0, 0]].map(([x, z]) => ({ x: a.c.x + x * a.h.x, y: this.spec.p.y, z: a.c.z + z * a.h.z }))];
    // Back to his place, unless that is on top of whoever has just returned.
    const free = spots.filter((s, i) => !i || !this.ruins.blocked(s.x, s.y, s.z, 4.5, 3)), at = free.find(s => hdist(s, P) > 13) ?? free.sort((s, t) => hdist(t, P) - hdist(s, P))[0];
    this.p = { ...at }; this.yaw = hdist(at, P) > 1 ? yawOf(P.x - at.x, P.z - at.z) : this.spec.yaw; this.speed = this.slump = this.rear = this.bow = this.near = 0; this.lie = 0; this.lead = -1; this.carrying = false; this.waves = []; this.clods = []; this.ride = null; this.lash = null; this.vex = this.wheel = this.hunger = this.held = 0; this.trail = []; this.scent = 0; this.rest = C.grace0; this.slamRest = C.grace0; this.goal = null; this.howled = this.thrown = 0;
    for (const q of this.heads) { q.state = q.fed ? 'quiet' : 'track'; q.t = 0; q.sure = 0; q.locked = false; q.belief = { ...this.p }; q.yaw = this.yaw; const [x, y, z] = REST[q.sense]; q.at = q.fed ? local(this.p, this.yaw, q.side * 1.2, 1.05, -4) : local(this.p, this.yaw, x, y, z); }
    this.put(); this.to(this.fed === 3 ? 'settle' : this.last ? 'stalk' : 'hunt');
  }

  // --- how a player would do it ------------------------------------------------------
  override advise(h: Host, skill: number, n: number): Input | null {
    const P = h.player, me = P.p, tap = n % 8 < 2, hold = { ...NO_INPUT }, sharp = skill > 0.9;
    if (this.state === 'settle' || P.state === 'move' || P.state === 'hurt') return hold;
    // The same slip for the same bite, however often it is asked.
    const luck = (k: number) => { const x = Math.sin(k * 127.1 + this.salt) * 43758.5453; return x - Math.floor(x); };
    const go = (to: V3, sprint = true): Input => {
      const d = hdist(me, to); if (d < 0.15) return hold; const y0 = yawOf(to.x - me.x, to.z - me.z), len = Math.min(d, 4.5), a = { ...me, y: me.y + 1 }, s0 = angDiff(yawOf(this.p.x - me.x, this.p.z - me.z), y0) > 0 ? -1 : 1;
      for (let i = 0; i < 9; i++) for (const s of i ? [s0, -s0] : [1]) { const y = y0 + s * i * 0.3, f = fwd(y); if (h.world.ray(a, { x: a.x + f.x * len, y: a.y, z: a.z + f.z * len }, 0.44) >= 1) return { ...NO_INPUT, mx: f.x, mz: f.z, sprint }; }
      return toward(me, to, sprint);
    };
    const r = this.ride;
    if (r && this.on(h)) {
      if (!this.last) return hold;
      if (r.phase === 'shake' || r.phase === 'gather' && r.t > C.gather - (sharp ? 0.25 : 0.1)) return sharp || luck(this.howled + r.held * 3 + Math.floor(this.p.x * 10)) < 0.35 + skill ? hold : { ...toward(me, local(this.p, this.yaw, 0, 0, -1.7), false) };
      if (P.climb) return { ...NO_INPUT, mx: -P.climb.nx, mz: -P.climb.nz, sprint: true };
      if (this.carrying && this.open(h)) return { ...hold, interact: tap };
      // No earth in hand: nothing to do up here. Step off the side.
      if (!this.carrying) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = (me.x - this.p.x) * c - (me.z - this.p.z) * s; return toward(me, local(this.p, this.yaw, x < 0 ? -6 : 6, 0, 1), false); }
      const s = local(this.p, this.yaw, 0, 0, -1.7); return hdist(me, s) > 0.5 ? toward(me, s, false) : hold;
    }
    // Get out of the way of what is coming.
    const jaws = this.heads.find(q => (q.state === 'rear' && q.locked || q.state === 'snap') && hdist(q.spot, me) < C.biteR + 0.7);
    if (jaws && (sharp || luck(this.bites) < 0.12 + skill)) {
      const late = sharp ? 0 : 0.12; if (jaws.state === 'rear' && jaws.t < C.tell[this.temper] - C.lock[this.temper] + late) return hold;
      const a = yawOf(jaws.spot.x - this.p.x, jaws.spot.z - this.p.z), clear = (s: number) => { const f = fwd(a + s * 1.4); return h.world.ray({ ...me, y: me.y + 1 }, { x: me.x + f.x * 3, y: me.y + 1, z: me.z + f.z * 3 }, 0.4); };
      const lx = angDiff(yawOf(me.x - this.p.x, me.z - this.p.z), a), pref = Math.abs(lx) > 0.02 ? Math.sign(lx) : 1, s = clear(pref) >= 0.9 ? pref : clear(-pref) > clear(pref) ? -pref : pref, f = fwd(a + s * 1.4);
      return { ...NO_INPUT, mx: f.x, mz: f.z, sprint: true, dodge: P.state === 'ground' && n % 2 === 0 };
    }
    if (this.state === 'slam' && this.t < C.slamTell && hdist(this.slammed, me) < C.slamR + 0.6 && (sharp || this.t > 0.3)) return go({ x: me.x * 2 - this.slammed.x, y: me.y, z: me.z * 2 - this.slammed.z });
    if (this.lash && this.t < C.lashTell && hdist(this.lash, me) < C.lashR + 0.6 && (sharp || this.t > 0.3)) return go({ x: me.x * 2 - this.lash.x, y: me.y, z: me.z * 2 - this.lash.z });
    const wave = this.waves.find(w => !w.done); if (sharp && wave && !this.sheltered(me, wave.p) && hdist(me, wave.p) - wave.r < C.wave * 0.1) return { ...go(this.p), dodge: n % 2 === 0 };
    if (this.carrying) {
      const q = this.heads.find(q => q.state === 'stuck' && q.hold !== C.chew && q.hold - q.t > hdist(this.mouth(q), me) / (sharp ? 9 : 6) - 0.2);
      if (this.open(h) && this.open(h)!.state === 'stuck') return { ...hold, interact: sharp ? tap : tap && this.open(h)!.t > 0.5 }; if (q) return go(this.mouth(q));
    } else if (!(this.state === 'inhale' || this.state === 'howl')) {
      // Earth first: the mound that is near me and far from him.
      let b = this.spec.earth[0], bs = Infinity; for (const [i, e] of this.spec.earth.entries()) { const s = this.spent[i] * 4 + hdist(e, me) - Math.min(14, hdist(e, this.p)) * 1.2; if (s < bs) { bs = s; b = e; } }
      return this.mound(h) ? { ...hold, interact: tap } : go(b);
    }
    if (this.last) {
      if (this.state === 'slump' && this.carrying && this.t < C.slump - 1.5) {
        const behind = local(this.p, this.yaw, 0, 0, 5.4), c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = (me.x - this.p.x) * c - (me.z - this.p.z) * s, z = (me.x - this.p.x) * s + (me.z - this.p.z) * c;
        if (z > 4.2 && Math.abs(x) < 1.5) return toward(me, local(this.p, this.yaw, x * 0.8, 0, 0)); return z < 4.8 ? go(local(this.p, this.yaw, (x < 0 ? -1 : 1) * 3.4, 0, z < 3 ? 5.2 : 5.6)) : go(behind);
      }
      // Stone between me and the howl.
      let b: V3 | null = null, bs = Infinity; for (const s of this.ruinList) { if (Math.max(s.h.x, s.h.z) > 4 || s.c.y + s.h.y < this.p.y + 2) continue; const d = hdist(s.c, this.p) || 1, k = Math.min(s.h.x, s.h.z) + 1.2, q = { x: s.c.x + (s.c.x - this.p.x) / d * k, y: this.p.y, z: s.c.z + (s.c.z - this.p.z) / d * k }, a = this.spec.arena; if (d < 5 || Math.abs(q.x - a.c.x) > a.h.x || Math.abs(q.z - a.c.z) > a.h.z) continue; const w = hdist(q, me) + d * 0.35; if (w < bs) { bs = w; b = q; } }
      if (b && (sharp || luck(this.howled + Math.floor(this.p.x * 10)) < 0.3 + skill)) return hdist(b, me) > 0.5 ? go(b) : hold; return hold;
    }
    // Hands full: stand where he will bite, and be ready to step aside.
    const d = hdist(me, this.p), f = local(this.p, this.yaw, 0, 0, -7); if (this.state !== 'hunt') return d < 7 ? go({ x: me.x * 2 - this.p.x, y: me.y, z: me.z * 2 - this.p.z }, false) : hold;
    return d < 5.4 ? go({ x: me.x * 2 - this.p.x, y: me.y, z: me.z * 2 - this.p.z }) : d > 7.4 || Math.abs(angDiff(yawOf(me.x - this.p.x, me.z - this.p.z), this.yaw)) > 1 ? go(f, d > 11) : hold;
  }
}
