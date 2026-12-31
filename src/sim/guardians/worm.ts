import type { Input, Solid, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { clamp, DT, hdist, lerp, v } from '../math.ts';
import { Being } from './base.ts';
import type { Carry, Host, WormSpec } from './types.ts';
import { lens } from './worm/lens.ts';
import { box, HEADS, inField, inThroat, linkOf, LINKS, M, offNeck, onBack, round, type Frame, type Head, type RideId } from './worm/plan.ts';

/** Seconds, metres, blows. */
export const K = {
  wake: 5.2, lull: 0.55, /** Bites one head must take from another, or `cuts` of Dante's that are worth one. */ torn: 4, cuts: 9, window: 4, near: 2.7,
  bite: { tell: 1, fall: 0.13, lie: 2.5, back: 0.6, r: 2.9, dmg: 42, /** How long after the first the second one strikes. */ second: 0.75 },
  sweep: { tell: 1, go: 1.35, back: 0.5, from: 1.15, /** What must be under his feet: in the field the neck ploughs, on the hide it lies whole. */ high: 1, whole: 1.7, half: 1.8, dmg: 34 }, dive: { tell: 0.8, run: 1.7, up: 0.85, r: 3, dmg: 40, speed: 15, back: 1.2 },
  quarrel: 3, swallow: { every: 3.6, tell: 0.9, speed: 26, push: 9, dmg: 18, brace: 0.12 }, fangs: { tell: 1.05, r: 2.6, dmg: 36, lie: 1.4 }, bile: { lag: 15, speed: 1.35, wear: 20 },
  snap: { tell: 0.95, r: 2.5, dmg: 30, every: 1.7 }, yank: { tell: 1, speed: 46, up: 6.5, dmg: 16 }, fall: { lag: 3.2, every: 1.75 }, slip: 14,
  shake: { tell: 0.9, dur: 2.1, push: 8, brace: 0.12 }, answer: 2,
} as const;
export type Phase = 'sleep' | 'wake' | 'field' | 'throat' | 'stand' | 'chain' | 'back' | 'won';
const directions = {
  field: 'You are standing on him. Make them bite each other',
  throat: 'He has eaten you. Get to the light',
  chain: 'He is up. Climb the chain of Hercules',
  back: 'Two of them still wake. Make them bite each other',
} satisfies Partial<Record<Phase, string>>;
export type ActKind = 'bite' | 'sweep' | 'dive' | 'swallow' | 'fangs' | 'snap' | 'yank' | 'shake';
/** The blow he is dealing. `head`: whose it is. `dir`: the side it comes from. `u`: how far a thing that travels has gone: the angle of a neck, metres along the gullet or the chain. */
export interface Act { kind: ActKind; t: number; at: V3; hit: boolean; head: number; dir: number; u: number; from: V3; /** What it bit, if not what it meant to. */ got: number }
interface Beat { dur: number; ask?: 'attack' | 'interact' | 'jump' | 'dodge'; n?: number; fuse?: number; cue: string; hint?: string }
export const RIDES: Record<RideId, Beat[]> = {
  // "He rends the spirits, flays, and quarters them" (6.18). The ground under him opens, and has teeth.
  gulp: [{ dur: 1.5, cue: 'open' }, { dur: 1.1, cue: 'shut' }, { dur: 1.9, cue: 'down' }],
  // Out by the hole his own brothers bit; and the field goes up with him.
  burst: [{ dur: 1, ask: 'attack', n: 5, cue: 'slit', hint: '{attack} × 5   Cut through his side' }, { dur: 1.5, cue: 'out' }, { dur: 5.4, cue: 'stands' }],
  // "Took of the earth, and with his fists well filled, / He threw it into those rapacious gullets" (6.26-27). Virgil the first, Dante the last.
  earth: [{ dur: 1.3, ask: 'interact', cue: 'scoop', hint: '{interact} Take the earth he wore' }, { dur: 2.4, cue: 'first' }, { dur: 1.1, ask: 'jump', cue: 'leap', hint: '{jump} Into the storm' }, { dur: 2.8, cue: 'whirl' }, { dur: 0.9, ask: 'dodge', fuse: 1.15, cue: 'miss', hint: '{dodge} Its jaws' }, { dur: 0.8, ask: 'attack', cue: 'dive', hint: '{attack} Down on it' }, { dur: 1.2, ask: 'attack', n: 5, cue: 'ram', hint: '{attack} × 5   Force the earth down its throat' }, { dur: 4.6, cue: 'sinks' }, { dur: 3.8, cue: 'quiet' }],
};
const FIELD = ['bite', 'bite', 'sweep', 'bite', 'dive', 'bite'] as const, BACK = ['bite', 'shake', 'bite', 'sweep'] as const;
const mixV = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)), smooth = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, unit = (a: V3) => { const l = Math.hypot(a.x, a.y, a.z) || 1; return v(a.x / l, a.y / l, a.z / l); }, to = (a: V3, b: V3) => unit(v(b.x - a.x, b.y - a.y, b.z - a.z));
const head = (i: number): Head => ({ p: v(M.roots[i].x, -9, M.roots[i].z + 2), d: v(0, 1, 0), jaw: 0, roll: 0, torn: 0, life: 1 });

/** "When Cerberus perceived us, the great worm!" (6.22). Dante has been walking on him since he came in. */
export class Worm extends Being<WormSpec> {
  readonly restartDirections = directions;
  phase: Phase = 'sleep'; pt = 0; frame: Frame = { heads: HEADS.map(head), roots: M.roots.map(q => ({ ...q })), up: 0, tail: v(0, -20, -80) };
  /** Two may strike at once: the first, and the one that means to have him while the first is fast. */ acts: Act[] = []; ride: { id: RideId; step: number; t: number; go: boolean; wait: number; n: number; from: V3; answered: boolean } | null = null;
  /** Bites they have dealt each other in this part of the fight. */ torn = 0; cuts = 0; /** Who tears at whom, and for how much longer. */ quarrel: { a: number; b: number; t: number } | null = null;
  /** Holes bitten in the gullet: 0, or the second of the fight it was made. */ holes = M.throat.bites.map(() => 0); /** How far up the gullet what he has drunk has risen, z. */ bile: number = -M.throat.l;
  /** How much of the chain has gone after the kennel, in links; the best link he has stood on. */ gone = 0; best = 0;
  /** The field: 1 whole, 0 torn away; how hard it bucks. */ ground = 1; buck = 0; /** Mounds of the furrow a head makes under the field, for the picture. */ furrow: { p: V3; t: number }[] = [];
  /** Seconds of the fight. */ since = 0; private lull = 1; private n = 0; private told = new Set<string>(); private say = -1; private inWindow = 0; private safe = v(0, 0, 26); private swallowed = 0; private next = 0; private stood = 0;
  constructor(s: WormSpec) { super(s); this.solids = this.build(); }
  get act(): Act | null { return this.acts[0] ?? null; }
  get carry(): Carry | null { const R = this.ride; if (!R) return this.asleep ? { id: 'earth-quiet', t: RIDES.earth.at(-1)!.dur, dur: RIDES.earth.at(-1)!.dur, waits: false } : null; const B = RIDES[R.id][R.step] ?? RIDES[R.id].at(-1)!; return { id: `${R.id}-${B.cue}`, t: R.go ? R.t : R.wait, dur: R.go ? B.dur : B.fuse ?? B.dur, waits: !R.go }; }
  /** He stands on the field that has come back, a while, before he goes on. */ private get asleep() { return this.won && this.pt < 1.2; }

  // --- frames ----
  world(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw); return v(p.x + q.x * c + q.z * s, p.y + q.y, p.z - q.x * s + q.z * c); }
  mine(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw), x = q.x - p.x, z = q.z - p.z; return v(x * c - z * s, q.y - p.y, x * s + z * c); }
  private dir(x: number, z: number): V3 { const c = Math.cos(this.spec.yaw), s = Math.sin(this.spec.yaw); return v(x * c + z * s, 0, -x * s + z * c); }
  private build(): Solid[] {
    const p = this.phase, out: Solid[] = [], R = M.field.r;
    if (this.ground > 0.5) { out.push(...round('field', v(0, -2, 0), R, 2)); if (p !== 'won') out.push(...round('hill', v(M.hill.c.x, M.hill.h / 2, M.hill.c.z), M.hill.r, M.hill.h / 2)); }
    if (p === 'throat') { const T = M.throat; out.push(box('gullet', v(0, T.y - 1, -T.l / 2), T.w, 1, T.l / 2)); for (const s of [-1, 1]) out.push(box(`wall${s}`, v(s * (T.w + 0.6), T.y + 4, -T.l / 2), 0.6, 5, T.l / 2 + 2)); out.push(box('lips', v(0, T.y + 4, 0.4), T.w, 5, 0.6), box('pit', v(0, T.y + 4, -T.l - 0.6), T.w, 5, 0.6)); }
    if (p === 'chain' || p === 'stand') LINKS.forEach((q, i) => { if (i >= Math.floor(this.gone)) out.push(box(`link${i}`, v(q.x, q.y - 0.7, q.z), M.chain.w, 0.7, M.chain.l)); });
    if (p === 'chain' || p === 'back') { const B = M.back; out.push(box('back', v(B.c.x, B.y - 2, (B.c.z + B.l + B.rump) / 2), B.w, 2, (B.c.z + B.l - B.rump) / 2)); if (p === 'back') { for (const s of [-1, 1]) out.push(box(`side${s}`, v(s * (B.w + 0.4), B.y + 2.5, B.c.z), 0.4, 3, B.l)); for (const s of [-1, 1]) out.push(box(`end${s}`, v(0, B.y + 2.5, B.c.z + s * (B.l + 0.4)), B.w, 3, 0.4)); } }
    return out.map(s => ({ ...s, id: `${this.spec.id}.${s.id}`, c: this.world(s.c), yaw: s.yaw + this.spec.yaw }));
  }
  private renew(h: Host) { this.solids = this.build(); h.rebuild(); }
  private once(h: Host, key: string, text: string) { if (!this.told.has(key)) { this.told.add(key); h.say('hint', text); } }
  private go(h: Host, p: Phase) { this.phase = p; this.to(p); this.pt = 0; this.acts = []; this.quarrel = null; this.lull = 1.1; this.n = 0; this.inWindow = 0; this.cuts = 0; this.torn = 0; h.flag(`${this.spec.id}.${p}`); h.cue(`phase-${p}`, this.world(this.frame.heads[1].p)); this.renew(h); }
  private begin(h: Host, kind: ActKind, head: number, at: V3, o: Partial<Act> = {}): Act { const a: Act = { kind, t: 0, at: { ...at }, hit: false, head, dir: 1, u: 0, from: { ...this.frame.heads[head].p }, got: -1, ...o }; this.acts.push(a); h.cue(`${kind}-tell`, this.world(kind === 'bite' || kind === 'sweep' ? a.from : at)); return a; }
  private end(a: Act, rest: number = K.lull) { this.acts = this.acts.filter(b => b !== a); if (!this.acts.length) { this.lull = rest; this.inWindow = 0; } }
  private struck(h: Host, dmg: number, from: V3, out: number): boolean { const P = h.player, hp = P.hp, w = this.world(from); if (h.untouchable) return false; h.hurt(dmg, w); if (P.hp >= hp) return false; if (P.hp > 0 && out) { const d = hdist(P.p, w) || 1; h.fling((P.p.x - w.x) / d * out, 5, (P.p.z - w.z) / d * out); } return true; }
  /** The heads that can still bite. */ private live() { return HEADS.filter(i => this.frame.heads[i].life > 0.5); }

  tick(h: Host, inp: Input) {
    this.pt += DT; this.since += DT; this.buck *= Math.exp(-DT * 1.8); this.furrow = this.furrow.filter(f => this.since - f.t < 6); if (this.quarrel && (this.quarrel.t -= DT) <= 0) this.quarrel = null;
    if (this.won) { this.pose(h); if (this.asleep) { h.seat(this.world(this.lay0), Math.PI + this.spec.yaw); this.camera = lens(this, h.player.p); } else { this.camera = null; if (h.player.state === 'move') h.release(); } return; } h.rouse(); this.pose(h);
    if (this.ride) this.riding(h);
    else switch (this.phase) {
      case 'sleep': this.go(h, 'wake'); h.say('objective', 'Cross the field'); break;
      case 'wake': this.waking(h); break;
      case 'field': this.fighting(h, FIELD, inp); break;
      case 'throat': this.throat(h, inp); break;
      case 'chain': this.chain(h, inp); break;
      case 'back': this.fighting(h, BACK, inp); break;
    }
    this.camera = lens(this, h.player.p);
  }

  // --- the body follows its orders ----
  private place(i: number, p: V3, d: V3, jaw: number, rate: number) { const q = this.frame.heads[i], k = 1 - Math.exp(-DT * rate); q.p = mixV(q.p, p, k); q.d = unit(mixV(q.d, d, Math.min(1, k * 1.3))); q.jaw += (jaw - q.jaw) * Math.min(1, k * 1.6); q.roll *= 1 - k; }
  /** Where head `i` hangs when it is only looking at him. */
  private rest(i: number, P: V3): V3 { const r = this.frame.roots[i], t = this.since, up = this.frame.up, x = P.x - r.x, z = P.z - r.z, l = Math.hypot(x, z) || 1, out = up > 0.5 ? 9 : Math.min(16, l * 0.55), high = up > 0.5 ? 10 : M.neck.high; return v(r.x + x / l * out + 1.5 * Math.sin(t * 0.7 + i * 2.1), r.y + high + 1.3 * Math.sin(t * 0.9 + i * 1.7), r.z + z / l * out + 1.2 * Math.cos(t * 0.6 + i)); }
  private pose(h: Host) {
    const F = this.frame, P = this.mine(h.player.p), t = this.pt, p = this.phase, B = this.ride ? RIDES[this.ride.id][this.ride.step] : null, u = B && this.ride!.go ? clamp(this.ride!.t / B.dur, 0, 1) : 0;
    const up = p === 'chain' || p === 'back' ? 1 : p === 'stand' ? smooth((t - 0.6) / 4) : 0; if (p !== 'won') F.up = B?.cue === 'sinks' ? 1 - smooth(u * 1.15 - 0.15) : B?.cue === 'quiet' ? 0 : up; /* The necks are on his shoulders as soon as his shoulders are out. */ { const k = smooth(F.up * 2.6); F.roots = M.roots.map((a, i) => { const b = M.shoulders[i]; return v(lerp(a.x, b.x, k), lerp(a.y, b.y, F.up), lerp(a.z, b.z, k)); }); } if (B?.cue === 'shut' || B?.cue === 'open' && u >= 0.36) F.roots[1] = v(this.seat0.x, -26, this.seat0.z - 3);
    const breath = 0.08 + 0.05 * Math.sin(this.since * 2.3), eye = v(P.x, P.y + 1.2, P.z);
    for (const i of HEADS) {
      const q = F.heads[i], a = this.acts.find(a => a.head === i && a.kind !== 'snap' && a.kind !== 'swallow' && a.kind !== 'yank' && a.kind !== 'shake'), r = F.roots[i], rest = this.rest(i, P);
      if (B && this.held(i, B.cue, u, P)) continue;
      if (p === 'sleep' || p === 'won') { this.place(i, v(M.roots[i].x, -9, M.roots[i].z + 2), v(0, 1, 0), 0, 4); continue; }
      if (p === 'wake') { const out = smooth((t - 1.4 - i * 0.5 * (i === 1 ? 2.4 : 1)) / 1.1), over = v(r.x, lerp(-9, M.neck.high + 6, out), r.z + 4 * out); this.place(i, t > 4.2 ? rest : over, t > 3.6 ? to(q.p, eye) : v(0, lerp(1, 0.3, out), 0.5 * out), t > 3.4 && t < 4.7 ? 1 : 0.2, out > 0 && out < 1 ? 12 : 4); continue; }
      if (q.life < 0.5) { const drop = v(r.x + (i - 1) * 2.4, r.y - (F.up > 0.5 ? 16 : -0.4), r.z + (F.up > 0.5 ? 8 : 15)); this.place(i, drop, unit(v(0.1 * Math.sin(this.since * 0.6), F.up > 0.5 ? -1 : -0.2, 0.35)), 0.35, 2.2); continue; }
      if (this.quarrel && (i === this.quarrel.a || i === this.quarrel.b)) { const o = i === this.quarrel.a ? this.quarrel.b : this.quarrel.a, A = F.roots[i], O = F.roots[o], w = this.since * 7 + i * 2, m = v((A.x + O.x) / 2 + (A.x > O.x ? 3 : -3) + Math.sin(w) * 1.4, Math.max(A.y, O.y) + (F.up > 0.5 ? 9.5 : 13) + Math.sin(w * 1.3) * 2, (A.z + O.z) / 2 + (F.up > 0.5 ? -4.5 : 9) + Math.cos(w * 0.8) * 2); this.place(i, m, to(q.p, F.heads[o].p), 0.6 + 0.5 * Math.sin(w * 1.7), 7); q.roll = 0.5 * Math.sin(w); continue; }
      if (a?.kind === 'bite') { const S = K.bite, flat = F.up > 0.5 ? this.floor() : 0; if (a.t < S.tell) { const back = smooth(a.t / S.tell), l = to(a.at, r); this.place(i, v(a.at.x + l.x * (10 + 4 * back), flat + 9 + 5 * back, a.at.z + l.z * (10 + 4 * back)), to(q.p, a.at), 0.35 + 0.75 * back, 7); } else if (a.t < S.tell + S.fall + S.lie) { const l = to(v(r.x, 0, r.z), v(a.at.x, 0, a.at.z)); this.place(i, v(a.at.x - l.x * 1.6, flat + (a.got >= 0 ? 3.1 : 1.7), a.at.z - l.z * 1.6), unit(v(l.x, -0.42 + 0.1 * Math.sin(a.t * 17), l.z)), a.got >= 0 ? 0.35 : 0.2, 38); q.roll = 0.14 * Math.sin(a.t * 13); } else this.place(i, rest, to(q.p, eye), 0.5, 4); continue; }
      if (a?.kind === 'sweep') { const S = K.sweep, th = a.t < S.tell ? -a.dir * S.from : a.u, L = F.up > 0.5 ? 15 : 27, q2 = v(r.x * (F.up > 0.5 ? 1 : 0.4) + Math.sin(th) * L, (F.up > 0.5 ? M.back.y + 0.5 : -0.7) + (a.t < S.tell ? 4.5 * (1 - smooth(a.t / S.tell)) : 0), r.z + Math.cos(th) * L * (F.up > 0.5 ? -1 : 1)); this.place(i, q2, unit(v(Math.cos(th) * a.dir, -0.12, -Math.sin(th) * a.dir * (F.up > 0.5 ? -1 : 1))), 0.7, a.t < S.tell ? 6 : 40); continue; }
      if (a?.kind === 'dive') { const S = K.dive; if (a.t < S.tell) this.place(i, v(a.from.x, lerp(a.from.y + 3, -8, smooth(a.t / S.tell * 1.4 - 0.4)), a.from.z), v(0, -1, 0.15), 0.4, 11); else if (!a.hit) this.place(i, v(a.at.x, -8, a.at.z), v(0, 1, 0), 0.9, 14); else this.place(i, v(a.at.x, lerp(11, 8, smooth((a.t - S.tell - S.run - S.up) / 1)), a.at.z), v(0, 1, 0.05), 1.1, 22); continue; }
      if (p === 'throat') { this.place(i, rest, to(q.p, eye), breath, 3); continue; }
      // On the chain the heads come round to look back over his shoulders at who is on it.
      if (p === 'chain') { this.place(i, v(r.x + (i - 1) * 7 + Math.sin(this.since + i), r.y + 7 + Math.sin(this.since * 0.8 + i * 2), Math.min(r.z - 4, Math.max(P.z + 17, r.z - 22))), to(q.p, eye), breath + 0.2, 3); continue; }
      const cry = this.quarrel || this.acts.some(a => a.kind === 'shake') ? 0.9 : breath; this.place(i, rest, to(q.p, eye), cry, 3.4);
    }
    { const a = this.acts.find(a => a.kind === 'snap'), S = K.snap, t = this.since, low = -34 * (1 - F.up); if (!a) F.tail = mixV(F.tail, v(11 * Math.sin(t * 0.9), 31 + 5 * Math.sin(t * 1.3) + low, -72 + 5 * Math.cos(t * 0.8)), 1 - Math.exp(-DT * 2.5)); else F.tail = a.t < S.tell ? mixV(F.tail, v(a.at.x + a.dir * (4 + 3 * Math.sin(a.t * 6)), a.at.y + 6 + 7 * smooth(a.t / S.tell), a.at.z + 3), 1 - Math.exp(-DT * 8)) : mixV(F.tail, v(a.at.x - a.dir * 0.6, a.at.y + 0.5, a.at.z - 0.8), 1 - Math.exp(-DT * 34)); }
    if (F.up > 0 && p !== 'won') for (const a of this.acts) if (a.kind === 'shake') for (const i of HEADS) if (F.heads[i].life > 0.5) { const w = Math.sin(a.t * 17 + i) * clamp((a.t - K.shake.tell) * 3, 0, 1); F.heads[i].roll = w * 0.9; F.heads[i].p.x += w * 0.5; }
  }
  /** What the heads do while he is on them or in them. */
  private held(i: number, cue: string, u: number, P: V3): boolean {
    const F = this.frame, S = this.seat0, q = F.heads[i], R = this.ride!, far = this.live().filter(j => j !== this.fed), last = far.includes(1) && far.length === 1 ? 1 : far[0] ?? 2;
    // He draws the middle one in like an eel, and it comes up again under Dante's feet, neck and all.
    if (cue === 'open' && i === 1) { const r = M.roots[1]; if (u < 0.36) this.place(i, v(r.x, lerp(12, -14, smooth(u * 3.2)), r.z + 1), v(0, 1, 0.1), 0.2, 16); else { if (q.p.z !== S.z) { q.p = v(S.x, -14, S.z); q.d = v(0, 1, 0); } this.place(i, v(S.x, lerp(-14, -3.4, smooth((u - 0.36) * 2.2)), S.z), v(0, 1, 0), 1.25, 26); } return true; }
    if (cue === 'shut' && i === 1) { this.place(i, v(S.x, -3.4 + 18 * smooth(u), S.z), unit(v(0, 1, 0.3 * u)), lerp(1.25, 0, smooth(u * 2.2 - 0.2)), 24); return true; }
    if (cue === 'down' && i === 1) { this.place(i, v(S.x * 0.8, 16, S.z - 4), unit(v(0, 0.8, 0.5)), 0, 5); return true; }
    if (R.id === 'burst' && i === 1) { if (cue === 'slit') return false; q.life = 0; }
    if (R.id !== 'earth') return false;
    if (cue === 'first' && i === this.fed) { this.place(i, v(M.shoulders[i].x * 1.2, M.back.y + lerp(7, 3, smooth(u * 2)), M.back.c.z + 4), unit(v(-0.2 * Math.sign(M.shoulders[i].x), -0.35, -1)), u < 0.45 ? 1.2 : lerp(1.2, 0, smooth((u - 0.45) * 4)), 6); q.roll = u > 0.5 ? 0.3 * Math.sin(u * 40) * (1 - u) : 0; if (u > 0.85) q.life = 0; return true; }
    if (i !== last) return false; const D = this.maw();
    if (cue === 'scoop' || cue === 'first') { this.place(i, v(D.x, D.y + 3, D.z), to(q.p, v(P.x, P.y + 1, P.z)), 0.4, 3); return true; }
    if (cue === 'leap' || cue === 'whirl') { this.place(i, mixV(D, P, 0.35), to(q.p, P), 0.7 + 0.4 * Math.sin(R.t * 9), 4); return true; }
    if (cue === 'miss') { const s = R.go ? smooth(u * 2) : 0; this.place(i, R.go ? v(D.x, D.y + 2 * s, D.z) : mixV(q.p, P, R.wait > 0.95 ? 0.9 : 0.25), to(q.p, P), R.go ? 0.1 : 1.3, R.go ? 9 : 5); return true; }
    if (cue === 'dive') { this.place(i, D, unit(v(0, 1, 0.12)), 1.3, 8); return true; }
    if (cue === 'ram') { this.place(i, v(D.x + 0.3 * Math.sin(R.t * 11), D.y - 0.35 * R.n, D.z), unit(v(0.12 * Math.sin(this.since * 9), 1, 0.12)), R.go ? lerp(1.2, 0.3, u) : 1.15, 9); return true; }
    if (cue === 'sinks') { this.place(i, v(lerp(D.x, S.x, u), lerp(D.y - 1.7, -8, smooth(u * 1.08)), lerp(D.z, 26, smooth(u))), unit(v(0, lerp(1, 0.05, smooth(u * 1.6)), lerp(0.12, 1, u))), 0.06, 5); if (u > 0.3) q.life = 0.6; return true; }
    q.life = 0; this.place(i, v(S.x, -9, 26), v(0, 0, 1), 0, 4); return true;
  }
  /** Where the last head hangs over his back with its throat to the sky. */ private maw(): V3 { return v(0, M.back.y + 9, M.back.c.z + 6); }
  private floor() { return this.frame.up > 0.5 ? M.back.y : 0; }

  // --- I. "Nor had he a limb that he kept still" (6.24) ----
  private waking(h: Host) {
    const t = this.pt, on = (s: number) => t > s && t - DT <= s; if (on(0.5)) { this.buck = 1; h.cue('bucks', this.world(v(0, 0, 10))); } for (const i of HEADS) if (on(1.4 + i * 0.5 * (i === 1 ? 2.4 : 1))) { this.buck = 1; h.cue('neck', this.world(v(M.roots[i].x, 0, M.roots[i].z)), i); } if (on(3.5)) h.cue('cry', this.world(this.frame.heads[1].p));
    if (t > K.wake) { this.go(h, 'field'); h.say('objective', directions.field); }
  }
  private fighting(h: Host, list: readonly ActKind[], inp: Input) {
    const P = this.mine(h.player.p), high = this.phase === 'back', pen = (q: V3) => high ? onBack(q, 1.2) : inField(q, 1.2), live = this.live(), f = this.floor(); if (high && P.y < f - 3) { h.release(); h.place(this.world(v(0, f + 0.05, M.back.c.z))); h.hurt(K.slip, null); return; }
    if (!high) { const q = v(P.x, 0, P.z), out = inField(q, -0.5); if (hdist(q, out) > 0.1) { const d = this.dir(out.x - q.x, out.z - q.z), l = Math.hypot(d.x, d.z), k = Math.min(l, 9 * DT) / l; h.player.p.x += d.x * k; h.player.p.z += d.z * k; } }
    if (this.torn >= K.torn && !this.quarrel && !this.acts.length) { this.begins(h, high ? 'earth' : 'gulp', P); return; }
    if (!this.acts.length && !this.quarrel) {
      if ((this.lull -= DT) > 0) return; const w = this.n++ < list.length ? list[this.n - 1] : list[Math.floor(h.rand() * list.length)], near = [...live].sort((a, b) => this.reach(a, P) - this.reach(b, P)), i = near[Math.min(near.length - 1, Math.floor(h.rand() * (high ? 2 : 3)))], q = pen(P);
      if (w === 'bite') { this.begin(h, 'bite', i, q); this.once(h, 'bite', 'Stand by the neck that is down, and {dodge} when the next one strikes'); } else if (w === 'sweep') { const a = this.begin(h, 'sweep', high ? near[0] : 1, q, { dir: P.x > 0 ? 1 : -1 }); a.u = -a.dir * K.sweep.from; if (this.frame.heads[a.head].life < 0.5) a.head = near[0]; this.once(h, high ? 'sweep-high' : 'sweep', high ? 'It lies higher here. {jump} {jump}' : 'A neck, along the ground. {jump}'); } else if (w === 'dive') { this.begin(h, 'dive', i, q); this.once(h, 'dive', 'It goes under. Watch the ground'); } else { this.begin(h, 'shake', near[0], q); this.once(h, 'shake', 'He shakes himself. {parry} Hold fast'); } return;
    }
    for (const a of [...this.acts]) {
      a.t += DT;
      if (a.kind === 'bite') {
        const S = K.bite, down = S.tell + S.fall; if (a.t < S.tell - 0.24) a.at = mixV(a.at, pen(P), 0.2);
        if (!a.hit && a.t >= down) {
          a.hit = true; const other = this.acts.find(b => b !== a && b.kind === 'bite' && b.hit && b.t < down + S.lie); // What is under his teeth: Dante, or his own brother's neck.
          if (other && offNeck(this.frame.roots[other.head], other.at, a.at) < K.near) { a.got = other.head; this.tear(h, other.head, a.head, a.at); this.acts = this.acts.filter(b => b === a); a.t = down + S.lie - 0.9; } else h.cue('bite', this.world(a.at)); this.buck = Math.max(this.buck, 0.4); if (hdist(P, a.at) < S.r && P.y < f + 2.8) this.struck(h, S.dmg, a.at, 8); continue;
        }
        if (a === this.acts[0] && a.hit && a.got < 0 && this.acts.length === 1 && live.length > 1 && a.t >= down + K.bite.second - 0.07 * this.torn && a.t < down + K.bite.second - 0.07 * this.torn + 0.1) this.begin(h, 'bite', live.filter(j => j !== a.head).sort((x, y) => this.reach(x, P) - this.reach(y, P))[0], pen(P));
        const b = h.blow; if (a.hit && a.got < 0 && b && a.t < down + S.lie && offNeck(this.frame.roots[a.head], a.at, this.mine(b.p), 9) < 3.2 && this.inWindow < K.window) { const k = Math.min(b.heavy ? 2 : 1, K.window - this.inWindow); this.inWindow += k; this.cuts += k; h.addIre(3); h.cue('cut', b.p, this.cuts / K.cuts); if (this.cuts >= K.cuts) { this.cuts = 0; this.tear(h, a.head, -1, a.at); this.acts = []; return; } }
        if (a.t > down + S.lie + S.back) this.end(a, this.phase === 'back' ? 0.35 : K.lull); continue;
      }
      if (a.kind === 'sweep') {
        const S = K.sweep; if (a.t < S.tell) continue; if (a.t - DT < S.tell) h.cue('sweep', this.world(this.frame.heads[a.head].p)); a.u = lerp(-a.dir * S.from, a.dir * S.from, clamp((a.t - S.tell) / S.go, 0, 1)); const r = this.frame.roots[a.head], x = P.x - r.x * (high ? 1 : 0.4), z = (P.z - r.z) * (high ? -1 : 1), th = Math.atan2(x, z), off = Math.abs(th - a.u) * Math.hypot(x, z); if (!a.hit && a.t < S.tell + S.go && off < S.half && Math.hypot(x, z) < (high ? 17 : 31) && P.y < f + (high ? S.whole : S.high)) a.hit = this.struck(h, S.dmg, v(P.x - a.dir * 2, 0, P.z), high ? 0 : 9); if (a.t > S.tell + S.go + S.back) this.end(a); continue;
      }
      if (a.kind === 'dive') {
        const S = K.dive, up = S.tell + S.run + S.up; if (a.t > S.tell && a.t < up - 0.35) { const l = hdist(a.at, P); if (a.t - DT <= S.tell) { a.at = v(a.from.x, 0, Math.max(a.from.z, 9)); h.cue('under', this.world(a.at)); } const k = Math.min(1, S.speed * DT / (l || 1)); a.at = inField(v(a.at.x + (P.x - a.at.x) * k, 0, a.at.z + (P.z - a.at.z) * k)); if (!this.furrow.length || hdist(this.furrow[this.furrow.length - 1].p, a.at) > 1.3) this.furrow.push({ p: { ...a.at }, t: this.since }); this.buck = Math.max(this.buck, 0.2); }
        if (!a.hit && a.t >= up) { a.hit = true; this.buck = 0.9; h.cue('bursts', this.world(a.at)); if (hdist(P, a.at) < S.r && P.y < 4) this.struck(h, S.dmg, a.at, 10); } if (a.t > up + S.back) this.end(a); continue;
      }
      if (a.kind === 'shake') { const S = K.shake, u = clamp((a.t - S.tell) / 0.3, 0, 1) * clamp((S.tell + S.dur - a.t) / 0.3, 0, 1); if (a.t >= S.tell && a.t - DT < S.tell) h.cue('shake', this.world(M.back.c)); if (u > 0) { const w = Math.sin(a.t * 17), k = S.push * u * (inp.parry ? S.brace : 1) * DT, g = this.dir(w + (P.x > 0 ? 0.6 : -0.6), 0); h.player.p.x += g.x * k; h.player.p.z += g.z * k; h.world.push(h.player.p, 0.35, 1.8, 0.45); if (!inp.parry && !a.hit && Math.abs(P.x) > M.back.w - 1.4) { a.hit = true; h.hurt(20, null); } if (!inp.parry) h.wear(9 * DT); } if (a.t > S.tell + S.dur + 0.2) this.end(a); continue; }
      this.end(a);
    }
  }
  private reach(i: number, P: V3) { return hdist(this.frame.roots[i], P); }
  /** One of them has another by the neck, and for a while they have no eyes for him. */
  private tear(h: Host, who: number, by: number, at: V3) { this.torn++; this.frame.heads[who].torn++; h.addIre(10); h.cue('torn', this.world(at), this.torn / K.torn); if (by < 0) by = this.live().find(j => j !== who) ?? who; if (by !== who) this.quarrel = { a: by, b: who, t: K.quarrel }; this.lull = 0.5; if (this.torn < K.torn) this.once(h, 'torn', 'They fight over him. Again'); }

  // --- II. In the dark, with everybody he has eaten ----
  private throat(h: Host, inp: Input) {
    const T = M.throat, P = this.mine(h.player.p); if (P.y < T.y - 2) { h.release(); h.place(this.world(v(0, T.y + 0.05, Math.max(P.z, T.from)))); h.hurt(K.slip, null); return; }
    this.once(h, 'dark', 'Up his throat. {parry} Hold fast when he swallows'); this.stood = Math.max(this.stood, P.z); this.bile = Math.max(this.bile, -T.l + Math.max(0, this.pt - 2) * K.bile.speed, this.stood - K.bile.lag); if (P.z < this.bile) h.wear(K.bile.wear * DT);
    const made = this.holes.filter(x => x).length; if (made < 3 && this.acts.every(a => a.kind === 'swallow' && a.hit) && this.stood > T.bites[made] - 8 && this.pt > 1.6) { this.begin(h, 'fangs', made % 2 ? 2 : 0, inThroat(P)); this.once(h, 'fangs', 'The others bite. Every hole lets you nearer the light'); }
    if (made === 3 && Math.abs(P.z - this.gap) < 3.4 && this.acts.every(a => a.kind !== 'fangs')) { if (h.blow) { this.begins(h, 'burst', P); return; } this.once(h, 'gap', '{attack} Where they bit through'); }
    if ((this.swallowed += DT) > K.swallow.every && !this.acts.length) { this.swallowed = 0; this.begin(h, 'swallow', 1, v(0, T.y, 0), { u: 0 }); }
    for (const a of [...this.acts]) {
      a.t += DT;
      if (a.kind === 'swallow') { const S = K.swallow; if (a.t < S.tell) continue; const was = a.u; if (a.t - DT < S.tell) h.cue('swallow', this.world(v(0, T.y, Math.min(-2, P.z + 12)))); a.u -= S.speed * DT; if (was >= P.z && a.u < P.z) { a.hit = true; const firm = this.fast(h, inp); if (!firm && !h.untouchable) { h.hurt(S.dmg, null); const d = this.dir(0, -1); if (h.player.hp > 0) h.fling(d.x * S.push, 3.4, d.z * S.push); h.cue('swept', h.player.p); } else if (firm) { h.addIre(3); h.cue('held', h.player.p); } } if (a.u < -T.l) this.end(a); continue; }
      const S = K.fangs; if (a.t < S.tell - 0.24) a.at = inThroat(mixV(a.at, P, 0.18)); if (!a.hit && a.t >= S.tell) { a.hit = true; this.holes[made] = this.since; this.gaps[made] = a.at.z; h.cue('fangs', this.world(a.at), made); this.buck = 0.6; if (hdist(P, a.at) < S.r && P.y < T.y + 4) this.struck(h, S.dmg, a.at, 6); } if (a.t > S.tell + S.lie) this.end(a);
    }
  }
  /** Where each bite went through, along the gullet; the last is the way out. */ gaps = [...M.throat.bites] as number[]; get gap() { return this.gaps[2]; }

  // --- III. Hercules' chain: "Your Cerberus ... for that / Still bears his chin and gullet peeled" (9.98-99) ----
  private chain(h: Host, inp: Input) {
    const P = this.mine(h.player.p), i = linkOf(P), on = i >= 0 && h.player.state !== 'air'; if (on) this.best = Math.max(this.best, i); this.once(h, 'chain', 'The kennel falls, and the chain after it. {jump} Up the links');
    const was = Math.floor(this.gone); this.gone = Math.min(M.chain.n, Math.max(0, (this.pt - K.fall.lag) / K.fall.every)); if (Math.floor(this.gone) > was) { h.cue('link-falls', this.world(LINKS[Math.min(was, LINKS.length - 1)])); this.renew(h); }
    if (P.z > M.back.c.z - M.back.l + 1.4 && P.y > M.back.y - 1) { this.go(h, 'back'); h.say('objective', directions.back); return; }
    if (P.y < LINKS[Math.max(0, this.best - 1)].y - 7) { h.cue('caught', h.player.p); h.release(); this.gone = Math.min(this.gone, Math.max(0, this.best - 1)); this.pt = Math.min(this.pt, K.fall.lag + this.gone * K.fall.every); this.renew(h); this.onLink(h, this.best); h.hurt(K.slip, null); return; }
    if ((this.next -= DT) < 0 && !this.acts.length) { const yank = this.n++ % 3 === 2; if (yank) { this.begin(h, 'yank', 0, LINKS[LINKS.length - 1]); this.once(h, 'yank', 'He pulls. {parry} Hold fast'); } else if (on) { const j = Math.min(LINKS.length - 1, i + 1), t = this.n % 2 ? i : j, side = this.n % 4 < 2 ? 1 : -1; this.begin(h, 'snap', 0, LINKS[t], { dir: side, from: { ...this.frame.tail } }); this.once(h, 'tail', 'Behind he is a serpent. Watch where it rises'); } this.next = K.snap.every; }
    for (const a of [...this.acts]) {
      a.t += DT; if (a.kind === 'yank') { const S = K.yank; if (a.t < S.tell) continue; if (a.t - DT < S.tell) h.cue('yank', this.world(LINKS[LINKS.length - 1])); const z = M.chain.z1 + 6 - a.u; a.u += S.speed * DT; if (!a.hit && z - S.speed * DT < P.z) { a.hit = true; if (on && !this.fast(h, inp) && !h.untouchable) { h.hurt(S.dmg, null); if (h.player.hp > 0) h.fling(0, S.up, 0); } } if (a.u > 95) this.end(a); continue; }
      const S = K.snap; if (!a.hit && a.t >= S.tell) { a.hit = true; h.cue('snap', this.world(a.at)); if (hdist(P, a.at) < S.r + 0.6 && Math.abs(P.y - a.at.y) < 2.5) this.struck(h, S.dmg, a.at, 0); } if (a.t > S.tell + 0.8) this.end(a);
    }
  }
  /** Holding fast. */ private fast(h: Host, inp: Input) { return !!inp.parry || h.player.state === 'parry'; }
  private onLink(h: Host, i: number) { const q = LINKS[clamp(i, 0, LINKS.length - 1)]; h.release(); h.place(this.world(v(q.x, q.y + 0.05, q.z - 1.6)), Math.PI + this.spec.yaw); }

  // --- on him, and in him ----
  /** Where he stood when it began. */ seat0 = v(0, 0, 26); private lay0 = v(0, 0, 26); /** Where he wakes when it is over. */ get bed() { return this.lay0; } private leapFrom = v(); /** The head that swallows Virgil's handful. */ fed = -1;
  private begins(h: Host, id: RideId, at: V3) {
    h.say('objective', id === 'burst' ? 'Cut your way out' : id === 'earth' ? 'Silence the heads with earth' : 'Survive the fall');
    this.ride = { id, step: 0, t: 0, go: true, wait: 0, n: 0, from: { ...at }, answered: false }; this.say = -1; this.acts = []; this.quarrel = null; this.seat0 = { ...at }; if (id === 'gulp') { this.seat0 = inField(at, 5); h.say('objective', 'The ground has teeth'); } if (id === 'earth') { this.fed = this.live().at(-1) ?? 2; h.say('objective', 'Do as Virgil does. Fill his throats with earth'); } h.flag(`${this.spec.id}.${id}`); }
  /** Where Dante is held in a ride, and which way he looks. */
  saddle(): { p: V3; yaw: number } {
    const R = this.ride!, B = RIDES[R.id][R.step], c = B.cue, u = R.go ? clamp(R.t / B.dur, 0, 1) : 0, S = this.seat0, hop = (a: V3, b: V3, up: number) => { const m = mixV(a, b, smooth(u)); m.y += Math.sin(u * Math.PI) * up; return m; };
    if (R.id === 'gulp') { const T = M.throat; if (c === 'open') return { p: v(lerp(R.from.x, S.x, smooth(u * 2)), 0.05 + 0.45 * smooth(u * 2 - 1), lerp(R.from.z, S.z, smooth(u * 2))), yaw: Math.PI }; if (c === 'shut') { const m = this.frame.heads[1].p; return { p: v(m.x, m.y + lerp(3.4, -1.2, smooth(u * 1.7 - 0.15)), m.z + 2.2 * (1 - smooth(u * 1.7))), yaw: Math.PI }; } const w = smooth(u); return { p: v(0.8 * Math.sin(u * 9) * (1 - u), T.y + 0.05 + 1.4 * (1 - u) + 0.6 * Math.abs(Math.sin(u * 7)) * (1 - u), lerp(-9, T.from, w)), yaw: 0 }; }
    if (R.id === 'burst') { const T = M.throat; if (c === 'slit') return { p: v(T.w - 1.1, T.y + 0.05, this.gap), yaw: -Math.PI / 2 }; const a = this.leapFrom; if (c === 'out') { const n = this.frame.heads[1].p; return { p: v(lerp(n.x + 2, 9, u), lerp(12, 2, u) + 5 * Math.sin(u * Math.PI), lerp(n.z - 6, -20, u)), yaw: Math.PI }; } void a; /* Flung up with the turf, right by the lens, and down on the chain. */ const l = LINKS[2], k = smooth((u - 0.04) / 0.76), w = 1 - k, b = (p: number, q: number, r: number) => p * w * w + 2 * q * w * k + r * k * k; return { p: v(b(9, 31, l.x), b(2, 24, l.y + 0.05), b(-20, -52, l.z)), yaw: Math.PI * (1 - smooth(u * 3 - 1.6)) + Math.PI * smooth(u * 3 - 1.6) }; }
    const f = M.back.y, foot = onBack(S, 2), D = this.maw(), W = (a: number, r: number, y: number) => v(D.x + Math.sin(a) * r, y, D.z + Math.cos(a) * r);
    if (c === 'scoop' || c === 'first') return { p: v(foot.x, f + 0.02, foot.z), yaw: Math.PI }; if (c === 'leap') return { p: R.go ? hop(v(foot.x, f + 0.02, foot.z), W(-2.2, 9, D.y + 3), 2.5) : v(foot.x, f + 0.02, foot.z), yaw: Math.PI };
    if (c === 'whirl') { const a = -2.2 + u * 7.2; return { p: W(a, 9 - 1.5 * u, D.y + 3 + 7 * smooth(u)), yaw: a + Math.PI / 2 + Math.PI }; } const top = W(5, 7.5, D.y + 10);
    if (c === 'miss') { const s = R.go ? u : 0, w = R.go ? 0 : Math.sin(R.wait * 5) * 0.4; return { p: v(lerp(top.x, D.x, smooth(s)), top.y + w + 3.5 * smooth(s), lerp(top.z, D.z, smooth(s))), yaw: 5 + Math.PI }; }
    const m = this.frame.heads[HEADS.find(i => i !== this.fed && this.frame.heads[i].life > 0.55) ?? 0].p, in0 = v(D.x, m.y + 3, D.z + 4); if (c === 'dive') return { p: R.go ? mixV(v(D.x, top.y + 3.5, D.z), in0, u * u) : v(D.x, top.y + 3.5 + 0.3 * Math.sin(R.wait * 4), D.z), yaw: Math.PI }; if (c === 'ram') return { p: v(m.x, m.y + 3 - 0.12 * R.n, m.z + 4 - 0.12 * R.n), yaw: Math.PI };
    if (c === 'sinks') { const b = this.lay0; return { p: v(lerp(D.x, b.x, smooth(u)), Math.max(0.05, lerp(D.y + 1, -5, smooth(u * 1.08))), lerp(D.z, b.z, smooth(u))), yaw: Math.PI }; } return { p: { ...this.lay0 }, yaw: Math.PI };
  }
  private riding(h: Host) {
    const R = this.ride!, L = RIDES[R.id], B = L[R.step];
    if (this.say !== R.step) { this.say = R.step; R.go = !B.ask; R.t = R.wait = R.n = 0; R.answered = false; this.leapFrom = this.mine(h.player.p); if (B.hint) h.say('hint', B.hint); if (B.fuse) h.cue(`${B.cue}-tell`, h.player.p, B.fuse); if (B.cue === 'stands') h.say('objective', directions.chain); if (R.go) this.strikeBeat(h, B); }
    if (!R.go) {
      R.wait += DT;
      if (B.fuse) { if (h.pressed(B.ask!) && R.wait > B.fuse - 0.6) R.answered = true; if (R.wait >= B.fuse) { if (!R.answered) { h.cue('caught', h.player.p); h.hurt(K.slip + 8, null); if (h.player.hp <= 0 || h.player.state === 'dead') return; } else h.addIre(6); R.go = true; this.strikeBeat(h, B); } }
      else if (h.pressed(B.ask!)) { R.n++; R.wait = Math.min(R.wait, 0.4); if (R.n >= (B.n ?? 1)) { R.go = true; this.leapFrom = this.mine(h.player.p); this.strikeBeat(h, B); } else h.cue(`${R.id}-heave`, h.player.p, R.n / B.n!); }
      else if (R.wait > K.answer) { h.cue('shaken', h.player.p); if (B.hint) h.say('hint', B.hint); R.wait = 0; R.n = Math.max(0, R.n - 2); h.hurt(K.slip, null); if (h.player.hp <= 0 || h.player.state === 'dead') return; }
    } else R.t += DT;
    const c = B.cue, u = R.go ? clamp(R.t / B.dur, 0, 1) : 0; if (c === 'open') this.buck = Math.max(this.buck, 0.5); if (c === 'down' && this.phase === 'field') { this.phase = 'throat'; this.to('throat'); this.pt = 0; this.bile = -M.throat.l; this.stood = M.throat.from; this.swallowed = 0; this.renew(h); }
    if (c === 'out' && this.phase === 'throat') { this.phase = 'stand'; this.to('stand'); this.pt = 0; this.renew(h); } if (c === 'stands') { this.pt = 0.6 + 4.6 * u; this.buck = 1 - 0.6 * u; const g = this.ground; this.ground = 1 - smooth((R.t - 0.4) / 2.6); if (g > 0.5 && this.ground <= 0.5) { h.cue('field-goes', this.world(v(0, 0, 20))); this.renew(h); } } else if (this.phase === 'stand') this.pt = Math.min(this.pt, 0.6);
    if (c === 'sinks') { this.ground = smooth(u * 1.3 - 0.3); this.buck = 0.6 * (1 - u); } if (c === 'quiet') this.ground = 1;
    const s = this.saddle(); h.seat(this.world(s.p), s.yaw + this.spec.yaw); if (R.t < B.dur) return; if (++R.step < L.length) return; const id = R.id; this.ride = null; h.release();
    if (id === 'gulp') { h.place(this.world(v(0, M.throat.y + 0.05, M.throat.from)), Math.PI + this.spec.yaw); this.go(h, 'throat'); h.say('objective', directions.throat); }
    else if (id === 'burst') { this.ground = 0; this.gone = 0; this.best = 2; this.next = 1.4; this.go(h, 'chain'); this.onLink(h, 2); h.say('objective', directions.chain); }
    else { this.ground = 1; this.go(h, 'won'); this.win(); this.phase = 'won'; h.say('objective', 'Such as that dog is, who by barking craves, / And quiet grows soon as his food he gnaws'); }
  }
  private strikeBeat(h: Host, B: Beat) { const R = this.ride!; h.cue(`${R.id}-${B.cue}`, h.player.p, R.step); if (B.ask === 'attack') h.addIre(10); if (R.id === 'earth') h.flag(`${this.spec.id}.${B.cue}`); }

  // --- death, saves ----
  /** What each part of the fight begins with. */
  private lay(p: Phase) {
    this.ride = null; this.acts = []; this.quarrel = null; this.lull = 1.6; this.pt = 0; this.n = 0; this.told.clear(); this.say = -1; this.inWindow = 0; this.furrow = []; this.swallowed = 0; this.fed = -1; const late = p === 'chain' || p === 'back'; this.ground = late ? 0 : 1; this.frame.up = late ? 1 : 0; this.frame.roots = (late ? M.shoulders : M.roots).map(q => ({ ...q })); this.frame.heads.forEach((q, i) => { q.life = late && i === 1 ? 0 : 1; }); if (p === 'throat') { this.holes = this.holes.map(() => 0); this.bile = -M.throat.l; this.stood = M.throat.from; } if (p === 'chain') { this.gone = Math.max(0, this.best - 1); this.pt = Math.min(K.fall.lag, 1) + this.gone * K.fall.every; this.next = 1.6; }
  }
  private put(h: Host) { const p = this.phase; if (p === 'throat') h.place(this.world(v(0, M.throat.y + 0.05, M.throat.from)), Math.PI + this.spec.yaw); else if (p === 'chain') this.onLink(h, this.best); else if (p === 'back') h.place(this.world(v(0, M.back.y + 0.05, M.back.c.z)), Math.PI + this.spec.yaw); else if (p !== 'wake') h.place(this.world(this.safe), this.spec.yaw); }
  reset(h: Host) { if (this.won || this.phase === 'sleep') return; const p: Phase = this.phase === 'stand' ? 'chain' : this.phase; if (p === 'chain') this.best = Math.max(2, this.best - 1); this.torn = Math.min(this.torn, K.torn - 1); this.phase = p; this.to(p); this.lay(p); this.renew(h); h.release(); this.put(h); }
  override keep() { if (this.won) return { won: true }; if (this.ride) return null; if (this.phase === 'sleep' || this.phase === 'wake') return {}; return { phase: this.phase, torn: this.torn, cuts: this.cuts, best: this.best }; }
  override restore(h: Host, was: Record<string, unknown>) {
    if (was.won) { super.restore(h, was); this.phase = 'won'; this.lay('field'); this.phase = 'won'; this.pt = 99; this.frame.heads.forEach(q => { q.life = 0; }); this.renew(h); return; } if (!was.phase) return;
    this.phase = was.phase as Phase; this.to(this.phase); this.torn = +(was.torn ?? 0); this.cuts = +(was.cuts ?? 0); this.best = +(was.best ?? 0); this.lay(this.phase); this.renew(h); if (this.phase !== 'field') this.put(h);
  }
  override prompt() { return null; }

  // --- how to win ----
  override advise(h: Host, skill: number, n: number): Input | null {
    if (this.won) return this.asleep ? { ...NO_INPUT } : null; const inp: Input = { ...NO_INPUT }, P = this.mine(h.player.p), late = (1 - skill) * 0.5, beat = n % 14 < 3, run = (q: V3, sprint = true) => { const d = this.dir(q.x - P.x, q.z - P.z), l = Math.hypot(d.x, d.z) || 1; inp.mx = d.x / l; inp.mz = d.z / l; inp.sprint = sprint; return inp; }, hitAt = (q: V3, near: number) => { if (hdist(q, P) > near) return run(q, hdist(q, P) > near + 2); run(q, false); inp.mx *= 0.3; inp.mz *= 0.3; inp.attack = beat; return inp; };
    if (this.ride) { const R = this.ride, B = RIDES[R.id][R.step]; if (!B.ask || R.go) return inp; if (B.fuse) { inp[B.ask] = R.wait > B.fuse - 0.42 + late * 0.7 && n % 6 < 3; return inp; } if (R.wait > 0.12 + late) inp[B.ask] = n % (skill > 0.7 ? 10 : 16) < 3; return inp; }
    if (this.phase === 'sleep' || this.phase === 'wake') return inp; const high = this.phase === 'back', pen = (q: V3) => high ? onBack(q, 1.3) : inField(q, 1.5);
    if (this.phase === 'field' || high) {
      const mid = high ? M.back.c : M.field.c, bites = this.acts.filter(a => a.kind === 'bite'), down = K.bite.tell + K.bite.fall, coming = bites.find(a => !a.hit), stuck = bites.find(a => a.hit && a.got < 0 && a.t < down + K.bite.lie), a = this.act;
      const aside = (from: V3, away?: V3) => { let b = pen(v(P.x, 0, P.z)), s = -99; for (let i = 0; i < 16; i++) { const t = i * Math.PI / 8, q = v(P.x + Math.cos(t) * 5.5, 0, P.z + Math.sin(t) * 5.5), w = pen(q); if (hdist(q, w) > 0.3) continue; const k = Math.min(8, hdist(q, from)) + (away ? Math.min(5, hdist(q, away)) * 0.4 : 0) - hdist(q, mid) * 0.08; if (k > s) { s = k; b = q; } } return b; };
      if (coming) { /* one who is new to it does not see every one of them */ if (skill < 0.7 && Math.floor(coming.from.x * 97 + coming.from.z * 31 + 999) % 5 < 2) return inp; const left = down - coming.t; if (left < 0.36 - late * 0.95 && hdist(P, coming.at) < K.bite.r + 1.2) { run(aside(coming.at, stuck?.at)); inp.dodge = left < 0.24 - late * 0.5 && n % 4 < 2; return inp; } if (stuck) { const r = this.frame.roots[stuck.head], l = to(v(stuck.at.x, 0, stuck.at.z), v(r.x, 0, r.z)), s = Math.sign((P.x - stuck.at.x) * l.z - (P.z - stuck.at.z) * l.x) || 1, q = pen(v(stuck.at.x + l.x * 4.5 + l.z * 1.4 * s, 0, stuck.at.z + l.z * 4.5 - l.x * 1.4 * s)); if (skill < 0.7 && this.n % 2) return inp; return hdist(P, q) > 0.8 ? run(q, hdist(P, q) > 2) : inp; } return inp; }
      if (stuck) { const r = this.frame.roots[stuck.head], l = to(v(stuck.at.x, 0, stuck.at.z), v(r.x, 0, r.z)); return hitAt(v(stuck.at.x + l.x * 4, 0, stuck.at.z + l.z * 4), 2.4); }
      if (a?.kind === 'sweep') { const r = this.frame.roots[a.head], x = P.x - r.x * (high ? 1 : 0.4), z = (P.z - r.z) * (high ? -1 : 1), off = (Math.atan2(x, z) - a.u) * a.dir * Math.hypot(x, z), w = 2 * K.sweep.from / K.sweep.go * Math.hypot(x, z); const go = off > 0 && Math.max(0, K.sweep.tell - a.t) + off / w < (high ? 0.62 : 0.4) - late * 0.6; inp.jump = (h.player.state === 'ground' ? go && n % 8 < 5 : h.player.vel.y > (high ? 3 : 1.5) || high && !a.hit && h.player.vel.y < 0.4 && n % 4 < 2); return inp; }
      if (a?.kind === 'dive') { const up = K.dive.tell + K.dive.run + K.dive.up; if (!a.hit && a.t > K.dive.tell) { const c = Math.atan2(P.x - mid.x, P.z - mid.z) + 0.5; if (up - a.t < 0.4 - late * 0.8) { run(aside(a.at)); inp.dodge = up - a.t < 0.2 && n % 4 < 2; return inp; } return run(v(mid.x + Math.sin(c) * 11, 0, mid.z + Math.cos(c) * 9), up - a.t < 0.8); } return inp; }
      if (a?.kind === 'shake') { inp.parry = a.t > K.shake.tell - 0.3 + late; return inp; } if (this.quarrel) return hdist(P, mid) > 5 ? run(mid, false) : inp; return hdist(P, mid) > (high ? 2.5 : 6) ? run(mid) : inp;
    }
    if (this.phase === 'throat') {
      const s = this.acts.find(a => a.kind === 'swallow'), f = this.acts.find(a => a.kind === 'fangs' && !a.hit), made = this.holes.filter(x => x).length; if (s && !s.hit && (s.t > K.swallow.tell - 0.15 || s.u < 0) && (s.u - P.z) / K.swallow.speed < 0.5 - late * 0.8) { inp.parry = true; return inp; }
      if (f && f.t > K.fangs.tell - 0.4 + late && hdist(P, f.at) < K.fangs.r + 1) { run(v(P.x, 0, P.z + (made === 2 && P.z > -8 ? -6 : 6))); inp.dodge = f.t > K.fangs.tell - 0.2 + late * 0.4 && n % 4 < 2; return inp; } if (s && f && f.t < K.fangs.tell - 0.4) return inp; if (made === 3 && !this.acts.some(a => a.kind === 'fangs')) return hitAt(v(0, 0, this.gap), 1.6); return run(v(0, 0, made === 3 ? this.gap : Math.min(-5, P.z + 5)), skill > 0.7 || this.pt % 3 < 2);
    }
    if (this.phase === 'chain') {
      const i = linkOf(P), on = h.player.state === 'ground', at = on && i >= 0 ? i : this.best, last = at >= LINKS.length - 1, goal = last || P.z > M.back.rump - 1 ? v(0, M.back.y, M.back.c.z - 3) : LINKS[at + 1], q = LINKS[at], a = this.act;
      if (a?.kind === 'yank' && !a.hit && on && a.t > K.yank.tell - 0.2 + late && (M.chain.z1 + 6 - a.u - P.z) / K.yank.speed < 0.32) { inp.parry = true; return inp; } if (a?.kind === 'snap' && !a.hit && hdist(goal, a.at) < 2 && on && a.t < K.snap.tell - 0.2 && P.z > q.z) return inp;
      run(goal); if (on) { inp.jump = P.z > q.z + M.chain.l - 0.75 && n % 6 < 3; return inp; } const d = hdist(P, goal); if (d < 1.2) { inp.mx *= 0.2; inp.mz *= 0.2; } inp.jump = h.player.air.leap && h.player.vel.y > 0 || h.player.air.leap && h.player.vel.y < -0.8 - late * 4 && P.y < goal.y + 0.6 && n % 4 < 2; return inp;
    }
    return inp;
  }
  override hash() { const F = this.frame; return [this.pt, this.phase.length, F.up, ...F.heads.flatMap(q => [q.p.x, q.p.y, q.jaw]), this.torn, this.cuts, this.best, this.gone, this.bile, this.ground, this.ride?.step ?? -1]; }
}
