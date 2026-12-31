import type { Enemy, Sim } from '../sim/sim.ts';
import type { Input, SimEvent } from '../sim/types.ts';
import { actOf } from '../sim/combat/fight.ts';
import { hdist } from '../sim/math.ts';
import { T } from '../sim/tuning.ts';
import { SPECIALS, type SpecialId } from '../sim/warrior/specials.ts';

/** What he is shown in the fight itself, at the moment it can be done. The world slows until he has done it or let it go by, and once he can do it nothing is said again. Nothing here makes a fight easier for whoever knows it. Ours, all of it. */
export interface Lesson {
  id: string; /** `{parry}` and the like become the key in use. Before the bar: what to press. After it: what it does. */ say: string | ((s: Sim) => string);
  when(s: Sim, n: Seen): boolean; did(e: SimEvent, s: Sim): boolean;
  /** Share of normal speed while it waits for him. 1: time goes on. */ slow: number; /** How many times he must do it before it is taken as known. */ times: number;
  /** No lesson but the thing itself: it is said every time, whatever he knows. */ must?: true;
}
/** What has happened of late. Seconds since, and counts. */
export interface Seen { fought: number; cuts: number; turned: number; parried: number; opened: string }
/** Seconds until this foe's next blow can land, and whether it can be turned. */
export function due(e: Enemy): { left: number; red: boolean } | null { const m = actOf(e); if (!m || e.state !== 'windup') return null; if (!m.hits[e.act!.n]) return null; return { left: e.t, red: m.tell === 'red' }; }
const at = (s: Sim, r: number) => s.fight.live().filter(e => e.state !== 'idle' && hdist(e.p, s.player.p) < r && Math.abs(e.p.y - s.player.p.y) < 1.6);
const coming = (s: Sim, red: boolean, secs: number) => at(s, 4.2).some(e => { const d = due(e); return !!d && d.red === red && d.left < secs && d.left > 0; });
/** Whether something is about to come down where he will be, or run him over, and how soon. */
const under = (s: Sim, secs: number) => s.strikes.some(k => { const left = k.dur - k.t; return left < secs && left > 0.05 && Math.hypot(k.p.x - s.player.p.x - s.player.vel.x * left, k.p.z - s.player.p.z - s.player.vel.z * left) < k.r + 0.2 && Math.abs(k.p.y - s.player.p.y) < 2.5; });
const ran = (s: Sim, secs: number) => s.movers.some(m => { if (!m.on || !m.mover.hit || Math.hypot(m.vel.x, m.vel.z) < 5) return false; const o = s.world.solid(m.solid), c = s.foresee(m.solid, secs), P = s.player.p; if (!o || !c) return false; const x = P.x - c.x, z = P.z - c.z, k = Math.cos(o.yaw), i = Math.sin(o.yaw); return P.y < c.y + o.h.y && P.y + T.height > c.y - o.h.y && Math.abs(x * k - z * i) < o.h.x + 0.4 && Math.abs(x * i + z * k) < o.h.z + 0.4; });
const shot = (s: Sim, secs: number) => s.arrows.some(a => { if (a.returned) return false; const d = hdist(a.p, s.player.p), v = Math.hypot(a.vel.x, a.vel.z) || 1; return (d - T.arrow.r) / v < secs && (a.vel.x * (s.player.p.x - a.p.x) + a.vel.z * (s.player.p.z - a.p.z)) / (v * d || 1) > 0.9; });
const idle = (s: Sim) => s.player.state === 'ground' || s.player.state === 'attack' || s.player.state === 'guard';
const cut = (e: SimEvent, ...ids: string[]) => e.t === 'swing' && ids.includes(e.move ?? '');
/** The first of his specials that he could call now. */
const ready = (s: Sim) => s.calling.going ? -1 : s.calling.slots.findIndex(id => !!id && s.calling.able(id));

export const LESSONS: readonly Lesson[] = [
  { id: 'peril-under', must: true, slow: 1, times: Infinity, say: '{dodge} Under her | Now', when: s => s.perils.ask === 'dodge' && s.perils.now!.peril.kind !== 'boulder', did: e => e.t === 'peril' && e.phase === 'clear' },
  { id: 'peril-stone', must: true, slow: 1, times: Infinity, say: '{dodge} Past it | Now', when: s => s.perils.ask === 'dodge' && s.perils.now!.peril.kind === 'boulder', did: e => e.t === 'peril' && e.phase === 'clear' },
  { id: 'peril-over', must: true, slow: 1, times: Infinity, say: '{jump} Over it | Now', when: s => s.perils.ask === 'jump' && s.perils.now!.peril.kind !== 'brink', did: e => e.t === 'peril' && e.phase === 'clear' },
  { id: 'peril-brink', must: true, slow: 1, times: Infinity, say: '{jump} Leap | Now', when: s => s.perils.ask === 'jump' && s.perils.now!.peril.kind === 'brink', did: e => e.t === 'peril' && e.phase === 'clear' },
  { id: 'strike', slow: 1, times: 3, say: '{attack} Strike | Again as each blow lands, and they run together', when: (s, n) => n.cuts === 0 && at(s, 5).length > 0, did: e => e.t === 'swing' },
  { id: 'answer', slow: 0.07, times: 3, say: s => { const id = s.calling.going?.id, i = id ? s.calling.slots.indexOf(id) : -1; return `${id === 'wrath' ? '{judge}' : `{ask${i + 1}}`} Now, again | ${id ? SPECIALS[id].answer : ''}`; }, when: s => { const G = s.calling.going; return !!G && G.open >= 0 && !G.answered && !G.spoilt; }, did: e => e.t === 'special' && e.phase === 'answer' },
  { id: 'perfect', slow: 0.12, times: 2, say: '{dodge} Through the blow | Time gives way only if you dodge at the last instant',
    when: s => !!s.level.yard && !!s.level.teaches?.[0]?.only.includes('perfect') && idle(s) &&
      (coming(s, true, T.fine - 0.03) || coming(s, false, T.fine - 0.03)),
    did: (e, s) => !!s.level.yard && e.t === 'evade' && !!s.level.teaches?.[0]?.only.includes('perfect') },
  { id: 'dodge', slow: 0.12, times: 2, say: '{dodge} Go through it | A red blow cannot be turned. At the last moment, time itself gives way', when: s => idle(s) && coming(s, true, 0.2), did: e => e.t === 'dodge' || e.t === 'evade' },
  { id: 'parry', slow: 0.12, times: 3, say: '{parry} Turn it | A white blow, met as the ring closes, throws him wide open', when: s => idle(s) && s.can('parry') && s.player.wrath <= 0 && coming(s, false, 0.16), did: e => e.t === 'parry' },
  { id: 'spring', slow: 0.12, times: 2, say: '{dodge} Out from under | It lands where you were going', when: s => idle(s) && under(s, 0.26), did: (e, s) => e.t === 'dodge' && s.strikes.length > 0 },
  { id: 'aside', slow: 0.12, times: 2, say: '{dodge} Step aside | What comes straight cannot turn', when: s => idle(s) && ran(s, 0.3), did: (e, s) => e.t === 'dodge' && ran(s, 0.5) },
  { id: 'arrow', slow: 0.12, times: 2, say: '{parry} Send it back | An arrow, met as it arrives, goes home', when: s => idle(s) && s.can('parry') && s.player.wrath <= 0 && shot(s, 0.15), did: (e, s) => e.t === 'parry' && s.arrows.some(a => a.returned) },
  { id: 'riposte', slow: 0.3, times: 2, say: '{attack} Now | He is open: one thrust, straight through', when: (s, n) => n.parried < 0.7 && idle(s) && at(s, 3).some(e => e.state === 'stagger' || e.state === 'broken'), did: e => cut(e, 'riposte') || e.t === 'finish' },
  { id: 'finish', slow: 0.35, times: 2, say: '{attack} End him | His poise is gone', when: s => idle(s) && at(s, T.finish.range).some(e => !e.common && s.fight.finishable(e)), did: e => e.t === 'finish' },
  { id: 'special', slow: 0.3, times: 3, say: s => { const i = ready(s), id = s.calling.slots[i] as SpecialId; return `{ask${i + 1}} ${SPECIALS[id].name} | ${SPECIALS[id].does}`; }, when: s => ready(s) >= 0 && s.player.state === 'ground' && at(s, 5).length > 1, did: e => e.t === 'special' && e.phase === 'call' && e.id !== 'wrath' },
  { id: 'break', slow: 0.35, times: 2, say: '{heavy} Break it | Light cuts die on a raised guard. The strong blow goes through', when: (s, n) => n.turned >= 2 && idle(s) && at(s, 3).length > 0, did: e => cut(e, 'heavy', 'gathered', 'pelian', 'peel') || e.t === 'guardbreak' },
  { id: 'rise', slow: 0.3, times: 2, say: '{heavy} Now | One cut, then strong: he leaves the ground', when: s => s.player.act?.id === 'light1' && s.player.act.met && s.player.act.t > 0.24, did: e => cut(e, 'rise') },
  { id: 'wheel', slow: 0.3, times: 2, say: '{heavy} Now | Two cuts, then strong: the whole ring about you', when: s => s.player.act?.id === 'light2' && s.player.act.met && s.player.act.t > 0.23 && at(s, 3).length > 1, did: e => cut(e, 'wheel') },
  { id: 'drive', slow: 0.3, times: 2, say: '{heavy} Now | Three cuts, then strong: through him, and into whoever stands behind', when: s => s.player.act?.id === 'light3' && s.player.act.met && s.player.act.t > 0.4, did: e => cut(e, 'drive') },
  { id: 'judge', slow: 0.4, times: 1, say: '{judge} The wrath of God | Not yours. What falls depends on what is near', when: s => !s.calling.going && s.player.state === 'ground' && s.calling.has('wrath') && s.calling.able('wrath') && !!s.rites.dooms.kind() && !s.rites.dooms.busy && at(s, 9).length > 2, did: e => e.t === 'doom' },
  { id: 'swap', slow: 0.5, times: 2, say: '{arm} Change weapons as you strike | Drawing it is a blow of its own', when: (s, n) => s.warrior.arms.length > 1 && n.cuts > 7 && s.player.state === 'ground' && at(s, 3.5).length > 0, did: e => e.t === 'arm' },
  { id: 'cast', slow: 0.5, times: 2, say: 'Hold {parry} and strike {attack} | The spear flies through all of them. Keep {attack} down and time waits while you aim', when: s => s.player.weapon === 'spear' && s.warrior.spear.phase === 'hand' && s.player.state === 'ground' && at(s, 3).length === 0 && at(s, 12).length > 0, did: e => e.t === 'spear' && e.phase === 'thrown' },
  { id: 'recall', slow: 1, times: 2, say: 'Hold {parry} and strike {attack} | Call it home, through whoever stands between. {heavy} instead, and you go to it', when: s => s.warrior.spear.phase === 'stuck' && s.warrior.spear.t > 0.8 && !s.calling.going, did: e => e.t === 'spear' && e.phase === 'called' || e.t === 'pursue' },
  { id: 'chain', slow: 0.5, times: 2, say: 'Hold {parry} and strike {attack} | The hook takes him, and he comes to you', when: s => s.player.weapon === 'chain' && s.warrior.chain.phase === 'rest' && s.player.state === 'ground' && at(s, 3.5).length === 0 && at(s, 11).length > 0, did: e => e.t === 'hooked' },
  { id: 'lock', slow: 1, times: 1, say: '{lock} Fix your eyes on one | The rest will still come', when: (s, n) => n.fought > 20 && !s.player.lock && at(s, 12).some(e => !e.common) && at(s, 12).length > 2, did: (_, s) => !!s.player.lock },
];
/** Real seconds one is up at the most, real seconds of peace after it, and how often one that he does not take up is offered. */
export const TEACH = { up: 5, rest: 5, soon: 1.2, offers: 4 } as const;

const KEYS = ['attack', 'heavy', 'parry', 'dodge', 'ask', 'judge', 'arm', 'jump'] as const;
export class Lessons {
  on = true; readonly known: Set<string>; now: Lesson | null = null; private learned: () => void; private did = new Map<string, number>(); private offered = new Map<string, number>();
  private up = 0; private rest = 2; private gone = 0; private kept = ''; private n: Seen = { fought: 0, cuts: 0, turned: 0, parried: 9, opened: '' };
  /** Only these are given, in a place that teaches them in its own order. */ only: string[] | null = null;
  constructor(known: Set<string> = new Set(), learned: () => void = () => {}) { this.known = known; this.learned = learned; }
  begin() { this.now = null; this.rest = 2; this.n = { fought: 0, cuts: 0, turned: 0, parried: 9, opened: '' }; }
  private key(l: Lesson) { return `fight.${l.id}`; }
  knows(id: string) { return this.known.has(`fight.${id}`); }
  event(e: SimEvent, s: Sim) {
    const n = this.n; if (e.t === 'swing') n.cuts++; else if (e.t === 'arm') n.cuts = 0; else if (e.t === 'parry') n.parried = 0; else if (e.t === 'hit') n.turned = e.blocked ? n.turned + 1 : 0;
    for (const l of LESSONS) {
      const known = this.known.has(this.key(l));
      if ((known && this.now !== l) || !l.did(e, s)) continue;
      if (this.now === l) this.drop(s.level.yard && this.only ? 0 : TEACH.soon);
      if (known) continue;
      const k = (this.did.get(l.id) ?? 0) + 1;
      this.did.set(l.id, k);
      if (k >= l.times) { this.known.add(this.key(l)); this.learned(); }
    }
  }
  private wants(q: Lesson, s: Sim) { if (q.must) return q.when(s, this.n); return (!!s.level.yard && !!this.only || !this.known.has(this.key(q))) && !(this.only && !this.only.includes(q.id)) && (!!this.only || (this.offered.get(q.id) ?? 0) < TEACH.offers) && q.when(s, this.n); }
  private drop(rest: number) { this.now = null; this.rest = rest; this.up = 0; this.gone = 0; }
  /** Once a frame, in real seconds. `free`: nothing else is being said to him. */
  update(s: Sim, free: boolean, dt: number): string {
    const n = this.n, P = s.player; n.parried += dt; if (s.inCombat) n.fought += dt; this.rest -= dt; this.haste -= dt; if (s.perils.ask && this.now && !this.now.must) this.drop(0); if (!this.on && !s.perils.ask || !free || P.state === 'dead' || s.cutscene || P.state === 'finish') { if (this.now) this.drop(TEACH.soon); return ''; }
    // A chosen drill owns the whole visit, even between waves. Keep coaching
    // until its own target is met, which may exceed the story's target.
    const drill = s.level.yard && s.level.teaches?.[0];
    if (drill && !s.step1) { if (this.now) this.drop(0); return ''; }
    this.only = drill ? drill.only : s.level.teaches?.find(q => s.enemies.some(e => e.spawn.group === q.foes && e.state !== 'dormant' && e.state !== 'idle' && e.state !== 'dead'))?.only ?? null;
    // A word that keeps nobody waiting gives way to one whose moment is now.
    const l = this.now; if (l && !(l.slow === 1 && LESSONS.some(q => q.slow < 1 && this.wants(q, s)))) { this.up += dt; const still = l.when(s, n); if (still) this.kept = said(l, s); this.gone = still ? 0 : this.gone + dt; if (this.up > TEACH.up || this.gone > 0.35) this.drop(l.slow === 1 ? TEACH.soon : TEACH.rest); return this.now ? this.kept : ''; }
    for (const q of LESSONS) {
      // In a drill the opening blow can come before the usual two seconds of quiet.
      const follow = q.id === 'answer' || drill && !this.offered.has(q.id);
      if (l && q.slow === 1 || !q.must && !follow && this.rest > 0 || !this.wants(q, s)) continue;
      this.now = q; this.up = this.gone = 0; this.offered.set(q.id, (this.offered.get(q.id) ?? 0) + 1); return this.kept = said(q, s);
    }
    return '';
  }
  /** Share of normal speed the world should run at. */
  get slow() { return this.now && this.gone <= 0 && this.haste <= 0 ? this.now.slow : 1; }
  /** A key has gone down: he is not to be kept waiting for the answer to it. */
  press(i: Input) { let m = 0; KEYS.forEach((k, j) => { if (i[k]) m |= 1 << j; }); if (m & ~this.keys) this.haste = 0.2; this.keys = m; } private keys = 0; private haste = 0;
}
const said = (l: Lesson, s: Sim) => typeof l.say === 'string' ? l.say : l.say(s);
