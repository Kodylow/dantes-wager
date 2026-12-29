/** What he calls on: four of the nine on four keys, and the wrath of God on a fifth. The same key again, as it lands, is the answer. See docs/SPECIALS.md. */
import type { Enemy, Sim } from '../sim.ts';
import type { PowerId, WeaponId } from '../arsenal/types.ts';
import type { V3 } from '../types.ts';
import type { HeroMoveId } from '../combat/moves.ts';
import { heroMove } from '../combat/moves.ts';
import { POWERS } from '../arsenal/powers.ts';
import { DT, fwd, hdist, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { ANSWER, BACK, BAR, DEEP, DRAG, MILL, NINE, SPECIALS, TEN, type SpecialId } from './specials.ts';

export type Slots = (SpecialId | null)[];
export type SpecialPhase = 'call' | 'refused' | /** It lands: now. */ 'open' | 'answer' | /** Too soon: this one is spoilt. */ 'early' | /** The moment had gone. */ 'late' | 'over';
/** The one now going. `open`: seconds since it landed, or -1. `pressed`: seconds since the key was pressed again before that, or -1. */
export interface Going { id: SpecialId; t: number; open: number; pressed: number; answered: boolean; spoilt: boolean; paid: boolean; /** The star: strokes made, whom he goes to, and whom he has been to. */ n: number; foe: string | null; been: string[]; cut: boolean }
/** Which weapon, and how far he must have come with it. */
export const NEEDS: Partial<Record<SpecialId, { weapon: WeaponId; form: number }>> = { rise: { weapon: 'blade', form: 1 }, nine: { weapon: 'blade', form: 2 }, cast: { weapon: 'spear', form: 1 }, hook: { weapon: 'chain', form: 1 }, mill: { weapon: 'chain', form: 2 } };
/** The strokes of the star are his own cuts, from three sides. */
const STROKES: readonly HeroMoveId[] = ['turn', 'light1', 'light2'];

export class Calling {
  slots: Slots = [null, null, null, null]; going: Going | null = null; /** Prayers he has been given. */ readonly prayers = new Set<PowerId>();
  /** How many times he has answered in time since he came in, for whoever teaches it. */ answered = 0; /** The one he answered last: twice running pays nothing. */ last: SpecialId | null = null; /** What the last answer paid. */ gave = 0;
  private s: Sim; private wants: Slots = []; private was = 0; private judged = false; private judge0 = false; private had: WeaponId | null = null; private seen: Set<SpecialId> | null = null; private ate = 0; /** One whose moment has just gone: its key means nothing for a little longer, or a late press would pay for another. */ private lag: { id: SpecialId; t: number } | null = null;
  constructor(s: Sim) { this.s = s; for (const p of s.level.gifts?.powers ?? []) this.prayers.add(p); this.fill(); this.seen = new Set(this.own); }
  // --- what he has, and what he carries ----------------------------------------
  has(id: SpecialId) { const n = NEEDS[id]; return id === 'wrath' ? this.s.level.gifts?.wrath !== false : n ? this.s.warrior.forms[n.weapon] >= n.form : this.prayers.has(id as PowerId); }
  get own(): SpecialId[] { return TEN.filter(id => this.has(id)); }
  /** What the player has chosen to carry. What he has not won yet is passed over, and its key takes the first that is free. */
  wear(want: Slots) { this.wants = want.slice(0, 4); this.slots = [null, null, null, null]; this.fill(); }
  /** Puts one on a key. If it was on another, the two change places. */
  put(i: number, id: SpecialId) { if (id === 'wrath' || !this.has(id)) return; const from = this.slots.indexOf(id), old = this.slots[i] ?? null; this.slots[i] = id; if (from >= 0 && from !== i) this.slots[from] = old; this.wants = [...this.slots]; }
  private fill() {
    const S = this.slots; S.forEach((id, i) => { if (id && !this.has(id)) S[i] = null; }); this.wants.forEach((id, i) => { if (id && id !== 'wrath' && i < 4 && this.has(id) && S[i] !== id && !S.includes(id)) S[i] = id; });
    const g = this.s.level.gifts, free = [...(g?.slots ?? g?.powers ?? []), ...this.own].filter(id => id !== 'wrath'); for (let i = 0; i < 4; i++) if (!S[i]) S[i] = free.find(id => !S.includes(id) && this.has(id)) ?? null;
  }
  /** He is given a prayer. */
  grant(id: PowerId) { this.prayers.add(id); }
  /** Back from the dead. */
  reset(prayers: readonly PowerId[]) { this.going = this.lag = this.last = null; this.had = null; this.ate = 0; this.prayers.clear(); for (const p of prayers) this.prayers.add(p); this.fill(); this.seen = new Set(this.own); }
  price(id: SpecialId) { return SPECIALS[id].bars * BAR; }
  able(id: SpecialId) { return this.s.arsenal.grace.have >= this.price(id) || id === 'wrath' && this.s.player.wrath > 0; }
  /** Nothing can touch him on his way through the star. */
  get safe() { return this.going?.id === 'nine' && this.s.player.state === 'attack'; }
  /** The key that called it is still down: a throw may be held back and aimed. */
  get held() { const G = this.going; return !!G && this.was > 0 && this.slots[this.was - 1] === G.id && this.ate === this.was; }

  // --- presses ---------------------------------------------------------------
  /** Reads the keys before anything else does. The key of the one now going means the answer, and nothing else. Returns what is left for the rest of the sim. */
  hear(ask: number, judge: boolean): number {
    const G = this.going, down = ask && ask !== this.was, again = G && (G.id === 'wrath' ? judge && !this.judged : down && this.slots[ask - 1] === G.id); this.was = ask; this.judged = judge; if (this.lag && (this.lag.t -= DT) <= 0) this.lag = null; if (this.ate && ask !== this.ate) this.ate = 0;
    const L = this.lag; if (!G && L && (L.id === 'wrath' ? judge && !this.judge0 : down && this.slots[ask - 1] === L.id)) { this.ate = ask; this.lag = null; this.say('late', L.id); } this.judge0 = judge;
    if (again && G) { this.ate = ask; if (!G.answered && !G.spoilt) { if (G.open >= 0) this.answer(); else if (G.pressed >= 0) this.spoil(); else G.pressed = 0; } }
    return this.ate ? 0 : ask;
  }
  /** The answer is only his while one is going, so the second press of the wrath is never a second wrath. */
  get mine() { return (this.going ?? this.lag)?.id === 'wrath'; }
  /** Begin one of the five done with a weapon, or one of the four prayers. False: not now. */
  call(id: SpecialId, dx: number, dz: number): boolean {
    const s = this.s, P = s.player, W = s.warrior, S = SPECIALS[id]; if (this.going || !this.has(id) || id === 'wrath') return false;
    if (id in POWERS) { if (!s.rites.ask(id as PowerId)) { this.say('refused', id); return false; } this.begin(id); return true; }
    if (!s.can('attack')) return false; if (!this.able(id)) { s.rites.forget(); this.say('refused', id); return false; } if (id === 'cast' && W.spear.phase !== 'hand' || (id === 'hook' || id === 'mill') && W.chain.phase !== 'rest') return false;
    s.rites.forget(); s.arsenal.grace.have -= this.price(id); this.had ??= P.weapon; P.weapon = S.weapon!; P.pain = null; P.ask = null; this.begin(id);
    if (id === 'cast' || id === 'hook') W.special(id, dx, dz); else if (id === 'nine') { P.act = null; this.next(); } else { const e = s.fight.target(dx, dz, T.lunge); W.press(id === 'mill'); if (e) P.yaw = yawOf(e.p.x - P.p.x, e.p.z - P.p.z); s.fight.play(id as HeroMoveId, e, dx, dz); }
    return true;
  }
  /** The wrath has been called, by its own key. */
  wrath() { this.begin('wrath'); }
  private begin(id: SpecialId) { this.going = { id, t: 0, open: -1, pressed: -1, answered: false, spoilt: false, paid: false, n: 0, foe: null, been: [], cut: false }; this.ate = this.was; this.say('call', id); }
  private say(phase: SpecialPhase, id: SpecialId) { const P = this.s.player, G = this.going; this.s.emit({ t: 'special', p: { ...P.p }, id, phase, n: G?.n ?? 0 }); }

  // --- the moment --------------------------------------------------------------
  /** It has landed. A press just before counts; one made long before has spoilt it. */
  private open() { const G = this.going!; if (G.open >= 0) return; G.open = 0; if (G.spoilt) return; if (G.pressed > ANSWER.early) { this.spoil(); return; } this.say('open', G.id); if (G.pressed >= 0) this.answer(); }
  private spoil() { const G = this.going!; G.spoilt = true; this.say('early', G.id); }
  private answer() {
    const s = this.s, P = s.player, G = this.going!, S = SPECIALS[G.id]; G.answered = true; this.answered++; if (!G.paid) { G.paid = true; this.gave = this.last === G.id ? 0 : BACK; s.arsenal.grace.have = Math.min(100, s.arsenal.grace.have + this.gave); this.last = G.id; } P.still = Math.max(P.still, ANSWER.still); this.say('answer', G.id);
    if (G.id === 'nine') return; if (G.id === 'cast') s.warrior.home(); const C = s.warrior.chain, e = G.id === 'hook' ? s.fight.foe(C.foe) : null, f = fwd(P.yaw), wall = G.id === 'bulwark' ? s.arsenal.live.find(o => o.hero && o.power === 'bulwark') : null, at = wall ? { x: wall.p.x + f.x * 0.6, y: P.p.y, z: wall.p.z + f.z * 0.6 } /* from its far side: it would stop at the wall */ : S.at === 'foe' ? G.id === 'cast' ? s.warrior.spear.p : e?.p ?? P.p : P.p; this.burst(S, at);
  }
  private burst(S: (typeof SPECIALS)[SpecialId], at: V3) { const P = this.s.player; this.s.arsenal.casts.let(S.gives, `answer:${S.id}`, 'hero', { x: at.x, y: Math.min(at.y, P.p.y + 0.5), z: at.z }, P.yaw); }

  // --- once a tick -------------------------------------------------------------
  step() {
    const s = this.s, P = s.player, G = this.going, W = s.warrior; const own = this.own; for (const id of own) if (!this.seen!.has(id)) { this.seen!.add(id); this.fill(); s.emit({ t: 'given', p: { ...P.p }, id, key: this.slots.indexOf(id) }); }
    if (P.state === 'dead') { this.going = null; return; }
    if (!G) { if (this.had && P.state !== 'attack' && P.state !== 'move' && W.spear.phase === 'hand' && W.chain.phase === 'rest') { if (W.forms[this.had]) P.weapon = this.had; this.had = null; } return; }
    G.t += DT; if (G.open >= 0) G.open += DT; if (G.pressed >= 0) G.pressed += DT;
    if (this.landed(G)) this.open(); if (G.id === 'nine') { this.star(G); return; }
    if (G.open > ANSWER.late || G.answered && G.open >= 0) { if (G.id === 'cast' && W.spear.phase === 'stuck') W.home(); this.end(); } else if (G.t > 4 || P.state === 'hurt') this.end();
  }
  private end() { const G = this.going; this.going = null; if (G && G.open >= 0 && !G.answered && !G.spoilt && G.id !== 'nine') this.lag = { id: G.id, t: ANSWER.after }; if (G) this.s.emit({ t: 'special', p: { ...this.s.player.p }, id: G.id, phase: 'over', n: G.n }); }
  /** Has the thing just happened that he has to answer? */
  private landed(G: Going): boolean {
    const s = this.s, P = s.player, A = P.act, W = s.warrior; if (G.open >= 0) return false;
    switch (G.id) {
      case 'rise': if (A?.id === 'rise' && A.t >= heroMove('rise').hits[0]!.from) { this.lift(DEEP.r, DEEP.up, DEEP.arc); return true; } return !A && this.stop();
      case 'mill': if (A?.id === 'mill' && A.t >= heroMove('mill').hits[2]!.from) { this.lift(MILL.r, MILL.up, Math.PI, true); return true; } return !A && this.stop();
      case 'cast': return W.spear.phase === 'stuck' || G.t > 0.4 && W.spear.phase === 'home';
      case 'hook': if (W.chain.phase === 'taut') { this.drag(); return true; } return G.t > 0.4 && W.chain.phase !== 'out' && this.stop();
      case 'nine': return false;
      default: return P.ask ? P.ask.let : s.rites.falling ? false : G.id === 'wrath' ? true : this.stop();
    }
  }
  private stop() { this.going!.spoilt = true; this.going!.open = ANSWER.late; return false; }
  /** Everyone within reach leaves the ground: the many outright, the others if they were not holding firm. */
  private lift(r: number, up: number, arc: number, burns = false) {
    const s = this.s, P = s.player, f = fwd(P.yaw); for (const o of [...s.fight.live()]) { const x = o.p.x - P.p.x, z = o.p.z - P.p.z, d = Math.hypot(x, z) || 1; if (o.state === 'held' || o.state === 'idle' || o.state === 'kneel' || o.state === 'fall' || o.spawn.kind === 'brute' || d > r + T.enemy[o.spawn.kind].r || Math.abs(o.p.y - P.p.y) > 1.6 || Math.acos(Math.max(-1, Math.min(1, (x * f.x + z * f.z) / d))) > arc || !this.sees(o)) continue; s.fight.toss(o, { dmg: DEEP.dmg, poise: DEEP.poise, push: 0.8, tears: true }, { x: x / d, z: z / d }, up); if (burns && this.s.fight.foe(o.id)) s.arsenal.cling(o.id, 'fire', 1); }
  }
  private sees(o: Enemy) { const P = this.s.player.p; return this.s.world.ray({ ...P, y: P.y + 1.2 }, { ...o.p, y: o.p.y + 1.2 }) >= 1; }
  /** The hook has one, and the chain takes those about him along. */
  private drag() { const s = this.s, P = s.player, e = s.fight.foe(s.warrior.chain.foe); if (!e) return; const near = s.fight.live().filter(o => o !== e && o.spawn.kind !== 'brute' && !['held', 'fall', 'idle', 'kneel'].includes(o.state) && hdist(o.p, e.p) < DRAG.r && Math.abs(o.p.y - e.p.y) < 1.5).sort((a, b) => hdist(a.p, e.p) - hdist(b.p, e.p)).slice(0, DRAG.most); for (const o of near) { const d = hdist(o.p, P.p) || 1; s.fight.smite(o, { dmg: T.far.chain.dmg, poise: T.far.chain.poise, react: 'stagger', push: -T.far.chain.far }, { x: (o.p.x - P.p.x) / d, z: (o.p.z - P.p.z) / d }); } }

  // --- the star of nine ----------------------------------------------------------
  /** On to the next: the nearest he has not been to, and round again when he has been to all. False: there is nobody he can reach. */
  private next(): boolean {
    const s = this.s, P = s.player, G = this.going!, can = s.fight.live().filter(e => !['held', 'fall', 'idle', 'launch'].includes(e.state) && hdist(e.p, P.p) < NINE.far && Math.abs(e.p.y - P.p.y) < 1.5).sort((a, b) => hdist(a.p, P.p) - hdist(b.p, P.p)), fresh = can.filter(e => !G.been.includes(e.id)); if (!fresh.length) G.been = [];
    for (const e of [...fresh, ...can.filter(e => !fresh.includes(e))].slice(0, 6)) { const near = hdist(e.p, P.p) < T.enemy[e.spawn.kind].r + T.stand + 0.9; if (!near && !s.warrior.rush(e)) continue; G.foe = e.id; G.been.push(e.id); G.cut = false; G.n++; if (near) this.stroke(e); return true; }
    return false;
  }
  private stroke(e: Enemy) { const s = this.s, P = s.player, G = this.going!; P.yaw = yawOf(e.p.x - P.p.x, e.p.z - P.p.z); s.warrior.press(false); s.fight.play(STROKES[(G.n - 1) % 3]!, e); }
  private star(G: Going) {
    const s = this.s, P = s.player, A = P.act; if (G.n === 0) { this.stop(); this.end(); return; } if (P.state === 'move' || P.still > 0) return; const e = s.fight.foe(G.foe);
    if (P.state === 'ground' && !G.cut) { if (e) this.stroke(e); else if (!this.next()) this.end(); return; }
    if (!A || P.state !== 'attack') { this.end(); return; } const m = heroMove(A.id), h = m.hits[0]!;
    if (!G.cut) { if (A.t < h.from) return; G.cut = true; if (e && hdist(e.p, P.p) < 3.4) { const d = hdist(e.p, P.p) || 1; s.fight.strike(e, { ...h, ...NINE.hit, stop: 5 }, A.id, { x: (e.p.x - P.p.x) / d, z: (e.p.z - P.p.z) / d }); } if (G.n % NINE.part === 0) { if (G.n >= NINE.all) { this.burst(SPECIALS.nine, P.p); this.end(); return; } this.open(); } return; }
    if (G.n % NINE.part === 0) { if (!G.answered) { if (G.spoilt || G.open > ANSWER.late) this.end(); return; } G.answered = false; G.open = G.pressed = -1; } else if (A.t < h.to) return;
    P.act = null; if (P.state === 'attack') s.set('ground'); if (!this.next()) { this.burst(SPECIALS.nine, P.p); this.end(); }
  }
  hash() { const G = this.going; return G ? [G.t, G.open, G.n] : []; }
}
