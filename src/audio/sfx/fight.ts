import type { Enemy, Sim } from '../../sim/sim.ts';
import type { FoeAct, HeroAct } from '../../sim/combat/fight.ts';
import { FINISH, heroMove, type FinishId, type Hit } from '../../sim/combat/moves.ts';
import { movesOf } from '../../sim/arsenal/keeper.ts';
import type { EnemyKind, SimEvent } from '../../sim/types.ts';
import { air, contact, crash, cry, finisher, force, guardbreak, opened, parried, quake, room, roar, severed, spring, step, stir, thin, twofold, type Arm, type Contact, type Cue, type Layer, type Who } from './blows.ts';
import { HandSound, touch } from './hand.ts';
import { marks, mouth, RivalVoices } from './rivals.ts';
import { SHOTS } from '../../sim/rivals/forms.ts';
import type { Grip, Mixer, PlayOpt } from './mixer.ts';

const R = Math.random;
/** The air of a blow begins this long before contact. */
const LEAD = 0.2;
/** When a body reaches the floor: seconds after the wound, and how hard, in m/s. The marks are those of render/body/foecuts.ts. */
const FALLS: Record<string, [number, number][]> = { down: [[0.27, 6]], broken: [[0.32, 2.5]], front: [[0.42, 2.5], [0.94, 5]], back: [[0.28, 6]], left: [[0.46, 2.5], [0.82, 5]], right: [[0.46, 2.5], [0.82, 5]], thrown: [[0.25, 6], [0.66, 4]] };
interface Seen { state: string; hurled: number; t: number; falls: [number, number][]; act: FoeAct | null; n: number; hit: number; cried: number; grip: Grip; /** Which of its throws are done. */ cast: number }
/** What a move is struck with, when it is not a blade. */
const armOf = (id = ''): Arm | undefined => /^(ring|peel|noose|mill|crash|hook|heave|air|crack|twice|reel)/.test(id) ? 'cord' : /^(pierce|pelian|hurl|recall|vault|skewer|pin)/.test(id) ? 'spear' : undefined;

/** What a fight sounds like, from what the sim says and does. Used once the recordings are in; until then audio.ts plays the drawn sounds.
 *  Contact comes from events, on the frame. What leads up to a blow and what follows it is read off the sim's own clocks, so that a held blow, a stop or slow motion never pulls sound and picture apart. */
export class Fight {
  private mix: Mixer; private foes = new Map<string, Seen>(); private act: HeroAct | null = null; private n = -1; private gathering = false; private grip: Grip = []; private fin: { id: FinishId; foe: string; cues: Cue[]; stops: Layer[][]; i: number; stop: number; rate: number } | null = null; private time = 0; private last = 0; private hand: HandSound; private omen: string | null = null;
  /** The pace of the killing: when each of the last few fell, and when each kind of sound was last let through. */
  private felled: number[] = []; private let = new Map<string, number>(); private gore: Grip = [];
  private men = new RivalVoices((ls, o) => this.put(ls, o, true), R);
  constructor(mix: Mixer) { this.mix = mix; this.hand = new HandSound(mix, (ls, o) => this.put(ls, o)); }
  reset() { this.hand.reset(); this.men.reset(); this.omen = null; this.felled = []; this.let.clear(); this.gore = []; this.foes.clear(); this.act = null; this.n = -1; this.fin = null; this.grip.length = 0; }
  private lately: number[] = [];
  /** When a wave throws a whole crowd down in one instant, the ear gets the first of it whole and only the heart of the rest: more than this at once is not louder, it is only noise. */
  private put(ls: Layer[], o: PlayOpt = {}, must = false) {
    const t = this.mix.ctx.currentTime; this.lately = this.lately.filter(x => x > t - 0.1 && x < t + 3); const n = this.lately.filter(x => x < t + 0.05).length; if (n > 20) ls = thin(ls, n > 27 ? 1 : 2);
    // No tenth of a second, now or still to come, is given more than can be told apart. The loudest are seated first, and for a death there is always room.
    const kept = new Set([...ls].sort((a, b) => b.db - a.db).filter((l, i) => { if (l.db <= -12) return true; const at = t + (l.at ?? 0); if ((i || !must) && this.lately.filter(x => Math.abs(x - at) < 0.1).length >= 20) return false; this.lately.push(at); return true; })); this.mix.blow(ls.filter(l => kept.has(l)), { ref: 6, ...o });
  }
  /** `many`: it is one of a crowd and still standing, so it leaves room above it for the one that falls. */
  private land(c: Contact, p: PlayOpt['p'], many = false) { const q = room(c); if (many) { this.put(thin(contact(c, R), 6), { p, db: -4, grip: this.gore }); return; } if (c.by === 'hero' || c.on === 'hero') this.mix.clear(q.db, q.sec); this.put(contact(c, R), { p }, !!c.kill); }
  /** A voice, unless this one has only just used it. */
  private voice(e: Enemy, what: 'strike' | 'pain' | 'die' | 'fall', w: number, at = 0) { if (what === 'strike' && marks(e)) return; /* He has his own for this. */ const f = this.seen(e); if (what !== 'die' && what !== 'fall' && this.time - f.cried < 0.45) return; f.cried = this.time; this.put(cry(e.spawn.kind, what, w, R, at), { p: mouth(e), ref: 7 }); }
  private seen(e: Enemy) { let f = this.foes.get(e.id); if (!f) this.foes.set(e.id, f = { state: e.state, hurled: e.hurled, t: 9, falls: [], act: null, n: -1, hit: -1, cried: -9, grip: [], cast: 0 }); return f; }

  /** So much sounds already that a mere blow among it would not be heard. Deaths always are. */
  private get full() { const t = this.mix.ctx.currentTime; return this.lately.filter(x => x <= t && t - x < 0.1).length > 14; }
  private pack = 0;
  private few(key: string, gap: number) { if (this.time - (this.let.get(key) ?? -9) < gap && this.time >= (this.let.get(key) ?? -9)) return false; this.let.set(key, this.time); return true; }
  /** One of the many falls. A dozen in ten seconds have to be a dozen, so each cuts short what was left of the last, the busier it is the fewer layers each has, and only some of them have time to scream. */
  private reap(e: SimEvent & { t: 'kill' }, o: Enemy, s: Sim) {
    const t = this.time, lost = e.lost ?? [], two = this.felled.length > 0 && t - this.felled.at(-1)! < 0.12 && t >= this.felled.at(-1)!; this.felled = [...this.felled.filter(x => x <= t && t - x < 1.8), t]; const busy = this.felled.length;
    if (!two) { this.mix.drop(this.gore, 0.05); this.gore = []; }
    /** The long low note is for when there is room for it. */
    const tight = (ls: Layer[]) => busy > 2 ? ls.map(l => l.n === 'b_vast' ? { ...l, n: 'b_deep', rate: 0.9 } : l) : ls;
    // The first of them is as loud as any death; after that, there will be another.
    const less = busy > 1 ? -1.5 : 0; if (two) { if (this.few('two', 0.3)) { this.mix.clear(14, 0.22); this.put(twofold(R), { p: e.p }); } /* A wrath can end thirty in one instant. Thirty sounds at once are one bad one; so they are heard as a wave that runs out through them. */ const late = Math.max(0, this.felled.filter(x => t - x < 0.02).length - 2) * 0.045; this.put(thin(severed(lost, R), late ? 2 : 3).map(l => ({ ...l, at: (l.at ?? 0) + late })), { p: e.p, db: -2 - Math.min(4, late * 4), grip: this.gore }, true); }
    else {
      const c: Contact = { arm: e.move === 'cast' ? 'thrown' : armOf(s.player.act?.id), by: e.move === 'arrow' ? 'archer' : e.move === 'brute' ? 'brute' : 'hero', on: o.spawn.kind, react: 'stagger', dmg: Math.max(24, Math.min(44, e.dmg ?? 24)), stop: Math.max(s.hitstop, s.player.still) / 60 }, q = room(c); this.mix.clear(q.db + 2, Math.min(0.16, q.sec));
      const slam = e.move === 'slam' || e.move === 'ledge', burn = e.move === 'burn'; this.put(slam ? [{ n: 't_snap', db: -3, rate: 0.8 + R() * 0.1 }, { n: 't_bone', db: -4, rate: 0.85 }, { n: 't_wet', db: -7, at: 0.03 }] : burn ? touch('fire', 'land', 2, R) : tight(thin(contact(c, R), busy > 3 ? 5 : 8)), { p: e.p, db: less, grip: this.gore }, true); if (!slam && !burn && e.move !== 'cast') this.put(tight(thin(severed(lost, R), busy > 3 ? 4 : 7)), { p: e.p, db: less, grip: this.gore });
    }
    // No head, no voice. The rest take turns.
    if (!lost.includes('head')) { if (this.few('die', 0.7)) this.voice(o, 'die', 1, 0.06); else if (!this.full && R() < 0.5 && this.few('ache', 0.4)) this.put(cry(o.spawn.kind, 'pain', 0.5, R, 0.03), { p: e.p }); }
    // And those who are watching.
    if ((e.streak ?? 0) > 2 && this.few('fear', 1.7 - 0.3 * s.player.streak.tier)) this.fear(s, 1, 0.16);
  }
  /** Some of those still standing cry out. They are further off, higher and shorter than the dying. */
  private fear(s: Sim, n: number, at: number) { const far = (o: Enemy) => Math.hypot(o.p.x - s.player.p.x, o.p.z - s.player.p.z), l = s.enemies.filter(o => o.common && o.spawn.kind !== 'hound' && o.state !== 'dead' && o.state !== 'dormant' && o.state !== 'idle' && far(o) < 16).sort((a, b) => far(b) - far(a)); l.slice(0, n).forEach((o, i) => this.put(cry(o.spawn.kind, 'pain', 0.8, R, at + i * (0.09 + R() * 0.12)).map(x => ({ ...x, rate: (x.rate ?? 1) * (1.12 + R() * 0.14), slide: 1.12, wet: 2 })), { p: o.p, ref: 8, db: -3, bus: 'sfx' })); }

  /** Answers what it can. False: somebody else has more to say about this one. */
  event(e: SimEvent, s: Sim): boolean {
    const { mix } = this, foe = (id?: string) => s.enemies.find(x => x.id === id), kind = (id?: string): EnemyKind => foe(id)?.spawn.kind ?? 'umbra', P = s.player; this.time = s.time;
    switch (e.t) {
      // Each one along a chain is a little higher than the last, so that it is heard to run.
      case 'burst': if (this.few('burst', 0.05)) { const k = 1 + e.n * 0.09; this.put([{ n: 't_rip', db: 1, rate: 0.8 * k }, { n: 't_wet', db: 1, rate: 0.7 * k }, { n: 't_bone', db: -2, rate: 0.75 * k, at: 0.02 }, ...(e.n ? [] : [{ n: 'b_deep', db: 0, rate: 0.9 }]), { n: 't_wet', db: -8, rate: 1.15 * k, at: 0.28 }], { p: e.p }, true); } return true;
      case 'topple': { const p = e.down ? { x: e.p.x + e.f.x * e.long * 0.6, y: e.p.y, z: e.p.z + e.f.z * e.long * 0.6 } : e.p; if (e.down) mix.clear(10, 0.35); this.put(e.down ? [{ n: 'b_sub', db: 2 }, { n: 't_stone', db: 3, rate: 0.45 }, { n: 't_punch', db: 1, rate: 0.45 }, { n: 't_rocks', db: 2, rate: 0.65 }, { n: 't_wet', db: -2, rate: 0.6, at: 0.03 }, { n: 't_rubble', db: 0, rate: 0.8, at: 0.12 }] : [{ n: 't_snap', db: 1, rate: 0.4 }, { n: 't_stone', db: -1, rate: 0.6 }, { n: 't_rubble', db: -5, rate: 0.7, at: 0.15 }], { p }, e.down); return true; }
      case 'spill': this.put(touch('fire', 'burst', 3, R), { p: e.p }, true); return true;
      case 'spit': this.put([{ n: 't_flesh', db: 2, rate: 0.7 }, { n: 't_snap', db: -1, rate: 0.7 }, { n: 't_wet', db: -1, rate: 0.8, at: 0.05 }], { p: e.p }, true); return true;
      case 'swing': mix.play('cloth', { bus: 'foley' }); if (e.move === 'plunge') this.put(quake(0.45, R)); return true;
      case 'windup': {
        const o = foe(e.by); if (!o) return false; const k = o.spawn.kind, red = e.tell === 'red', q: PlayOpt = { p: e.p, ref: 9, wet: 0.6 };
        // One sound means one thing: doom is `get out of the way`, whoever it comes from. Steel can be met.
        if (red) { mix.play('warn_doom', { ...q, rate: k === 'brute' ? 1 : 1.3 }); this.voice(o, 'strike', 0.6, 0.06); } else if (k === 'archer') { if (e.move && SHOTS[e.move]) mix.play('warn_bow', q); } else if (k === 'hound') mix.play('warn_hound', q); else { mix.play('warn_steel', { ...q, rate: k === 'brute' ? 0.72 : 1 }); if (k === 'brute') this.voice(o, 'strike', 0, 0.1); } return true;
      }
      case 'rival': this.men.phase(e.phase, foe(e.target)); return true;
      case 'cease': mix.drop(e.by === 'hero' ? this.grip : this.foes.get(e.by)?.grip ?? []); return true;
      case 'hit': {
        const o = foe(e.target), on = kind(e.target); if (e.move === 'finish') { const X = this.fin; if (X) { const F = FINISH[X.id], ls = X.stops[X.stop++]; if (ls) { const last = X.stop === F.stops.length, quick = X.rate > 1; if (quick) { mix.drop(this.gore, 0.05); this.gore = []; } mix.clear(last ? 16 : 11, s.hitstop / 60 + (last ? 0.4 : 0.12) / X.rate); this.put(quick ? thin(ls, last ? 10 : 6) : ls, { p: e.p, db: quick ? -3.5 : 0, grip: quick ? this.gore : undefined }); } } return true; }
        // One stroke through a crowd: the first two are heard.
        if ((o?.common || e.move === 'cast' || e.move === 'slam') && this.full) return true; if (o?.common && e.move !== 'slam') { this.pack = this.few('stroke', 0.05) ? 1 : this.pack + 1; if (this.pack > 2) return true; }
        // What was thrown has said how it broke; this is only the body under it.
        if (e.move === 'cast') { if ((e.dmg ?? 0) >= 6) this.put(contact({ by: 'hero', on, react: e.react ?? 'flinch', dmg: e.dmg ?? 14, arm: 'thrown' }, R), { p: e.p, db: -4 }); }
        else if (e.move !== 'slam') { const by: Who = e.move === 'brute' ? 'brute' : e.move === 'arrow' ? 'archer' : 'hero', h = by === 'hero' && P.act ? heroMove(P.act.id).hits[e.n ?? 0] : null; this.land({ by, on, react: e.react ?? (e.blocked ? 'turned' : e.heavy ? 'stagger' : 'flinch'), arm: by === 'hero' ? armOf(P.act?.id) : undefined, dmg: Math.max(e.dmg ?? 14, (h?.dmg ?? 0) * 0.8), stop: (e.stop ?? s.hitstop) / 60 }, e.p, o?.common); }
        if (o && e.react !== 'turned') { const w = e.move === 'slam' ? 0.8 : force(e.dmg ?? 14); if (e.heavy || R() < 0.5) this.voice(o, 'pain', w, 0.05); } return true;
      }
      case 'kill': {
        const o = foe(e.target); if (e.move === 'takedown') return false; if (e.move === 'finish') { if (o && this.fin && this.fin.foe !== e.target) { this.put(twofold(R), { p: e.p }); this.put(thin(severed(e.lost ?? [], R), 5), { p: e.p }); this.felled.push(s.time); } else if (o?.common) { this.felled.push(s.time); if (this.few('fear', 1.2)) this.fear(s, 2, 0.25); } return true; }
        if (e.move === 'ledge' && o && o.p.y < s.player.p.y - 8) { this.put([{ n: 't_fall', db: -2, rate: 0.7, dull: 900 }, { n: 'b_low', db: -5 }], { p: e.p, ref: 9 }, true); return true; } // Its voice has gone on ahead of it. This is the floor, a long way down.
        if (o?.common) { this.reap(e, o, s); return true; }
        if (e.move === 'burn') this.put(touch('fire', 'land', 2, R), { p: e.p }, true); else if (e.move !== 'slam' && e.move !== 'ledge') { this.land({ arm: e.move === 'cast' ? 'thrown' : armOf(P.act?.id), by: e.move === 'brute' ? 'brute' : e.move === 'arrow' ? 'archer' : 'hero', on: kind(e.target), react: 'down', dmg: Math.max(26, e.dmg ?? 0), kill: true, stop: Math.max(s.hitstop, P.still) / 60 }, e.p); }
        if (e.move === 'slam') this.put(thin(severed(e.lost ?? [], R), 4), { p: e.p }, true); // The wall was heard as he struck it. This is what gave way in him.
        if (o) this.voice(o, 'die', 1, 0.07); mix.play('kill', { p: e.p, ref: 6, db: -11, rate: 0.85 + R() * 0.08, wet: 1.5 }); return true;
      }
      case 'hurt': { if (!e.by) return false; const dmg = e.dmg ?? 12, o = foe(e.by); this.land({ arm: o && o.spawn.kind !== 'archer' && !this.blow(o) ? 'thrown' : armOf(o?.act?.id), by: kind(e.by), on: 'hero', react: e.react ?? (dmg > 20 ? 'stagger' : 'flinch'), dmg, stop: (e.stop ?? s.hitstop) / 60 }, undefined); if (P.hp > 0 && (dmg > 14 || R() < 0.5)) this.put(cry('hero', 'pain', force(dmg), R, 0.05)); mix.play('hurt', { bus: 'sfx', db: -11 }); return true; }
      case 'clash': { const o = foe(e.by), h = this.blow(o), H = P.hand; if (H && H.phase === 'hold' && (H.element === 'ice' || H.element === 'earth')) { mix.clear(8, 0.2); this.put(touch(H.element, 'burst', H.size, R)); return true; } this.land({ by: kind(e.by), on: 'hero', react: 'turned', dmg: h?.dmg ?? 16, stop: 0.05 }, undefined); return true; }
      case 'guardbreak': mix.clear(11, 0.25); this.put(guardbreak(R)); return true;
      case 'parry': mix.clear(8, 0.2); this.put(parried(kind(e.by) === 'brute', R)); return false;
      case 'evade': mix.clear(9, 0.3); mix.play('t_swish', { bus: 'blow', db: -4, rate: 0.36, wet: 1.8 }); mix.play('swing_2', { bus: 'blow', db: -8, rate: 0.6, wet: 1.4 }); return true;
      case 'broken': { const o = foe(e.target); mix.clear(8, 0.18); this.put(opened(kind(e.target), R), { p: e.p }); if (o) this.voice(o, 'pain', 1, 0.08); return true; }
      case 'slam': { if (this.full || foe(e.target)?.common && !this.few('slam', 0.07)) return true; const v = e.on === 'floor' ? Math.min(12, e.speed) : Math.min(12, e.speed * 0.8); mix.clear(6, 0.12); this.put(crash(kind(e.target), e.on === 'floor' ? 'ground' : e.on, v, R), { p: e.p }); return true; }
      case 'finish': { const F = finisher(e.id, kind(e.target), R); this.fin = { id: e.id, foe: e.target, cues: F.cues.sort((a, b) => a.t - b.t), stops: F.stops, i: 0, stop: 0, rate: e.rate ?? 1 }; mix.clear(7, 0.5); return true; }
      case 'roar': mix.clear(16, 0.4); this.put(roar(R), { p: e.p }); this.put(cry('hero', 'strike', 1, R)); this.fear(s, 3, 0.3); return true;
      // Each step in is heard, by him and by them. Losing it is only a breath let go.
      case 'streak': if (e.n > e.was) { mix.clear(6, 0.25); this.put(step(e.tier, R)); this.fear(s, e.tier + 1, 0.35); } else if (e.was > 4 && P.state !== 'dead') mix.play('verb_off', { bus: 'sfx', db: -10, wet: 1.4 }); return true;
    }
    return this.hand.event(e, s);
  }
  private blow(e: Enemy | undefined): Hit | undefined { return e?.act ? movesOf(e)[e.act.id]?.hits[e.act.n] : undefined; }

  /** Once a frame, after the events. */
  update(s: Sim) {
    const P = s.player, A = P.act, { mix } = this, past = Math.max(0, s.time - this.last); this.last = this.time = s.time; this.hand.update(s);
    // Half a second before one of them comes: a boot, a breath, from where it stands. Quiet on purpose; it is for the ear that is listening.
    const om = s.fight.omen; if ((om?.id ?? null) !== this.omen) { this.omen = om?.id ?? null; const o = s.enemies.find(e => e.id === om?.id); if (o) this.put(stir(o.spawn.kind, R), { p: o.p, ref: 7, bus: 'sfx' }); }
    if (A !== this.act) { this.act = A; this.n = -1; this.gathering = false; this.grip = []; }
    if (A) {
      const h = heroMove(A.id).hits[A.n], lead = h ? h.from - A.t : 9;
      if (A.id === 'heavy' && A.gather > 0 && !this.gathering) { this.gathering = true; mix.play('t_leather', { bus: 'sfx', db: -8, rate: 0.6 }); mix.play('t_scrape', { bus: 'sfx', db: -17, rate: 0.5, wet: 1.5 }); }
      if (h && A.n !== this.n && lead <= LEAD && !(A.id === 'heavy' && A.gather >= 0)) { this.n = A.n; if (lead > -0.02) { if (P.streak.n > 2) mix.clear(6, Math.max(0, lead)); /* Deep in it, everything draws in ahead of each cut, or the cut would have nothing to land in. */ this.put(air('hero', h.dmg, Math.max(0, lead), R, armOf(A.id)), { bus: 'sfx', db: (P.wrath > 0 ? 2 : 0) - (P.streak.n > 2 ? 3 : 0), grip: this.grip }); if (h.dmg >= 30 || R() < 0.22) this.put(cry('hero', 'strike', force(h.dmg), R, Math.max(0, lead - 0.1)), { bus: 'sfx', grip: this.grip }); } }
    }
    for (const e of s.enemies) {
      const f = this.seen(e), p = e.p; if (e.still <= 0) f.t += past;
      if (e.act !== f.act) { f.act = e.act; f.n = f.hit = -1; f.grip = []; f.cast = 0; }
      if (e.act && !(e.spawn.kind === 'archer' && SHOTS[e.act.id])) {
        const m = movesOf(e)[e.act.id], h = m.hits[e.act.n], lead = h ? h.from - e.act.t : 9, k = m.casts?.[f.cast];
        if (k && e.act.t >= k.at - 0.12) { f.cast++; this.voice(e, 'strike', 0.9); this.put(air(e.spawn.kind, 30, 0.12, R), { bus: 'sfx', p, grip: f.grip }); }
        if (h && e.act.n !== f.n && lead <= LEAD) { f.n = e.act.n; if (lead > -0.02) { this.put(air(e.spawn.kind, h.dmg, Math.max(0, lead), R, armOf(e.act.id)), { bus: 'sfx', p, db: e.common ? -5 : -1, grip: f.grip }); if (h.dmg > 24 || R() < 0.7) this.voice(e, 'strike', force(h.dmg) * 0.6 + 0.4, Math.max(0, lead - 0.12)); } }
        // What comes down hard comes down on something, met or not.
        if (h && lead <= 0 && f.hit !== e.act.n) { f.hit = e.act.n; if (e.spawn.kind === 'brute' && (e.act.id === 'slam' || e.act.id === 'stamp' || e.act.id === 'quake')) this.put(quake(e.act.id === 'quake' ? 1 : e.act.id === 'slam' ? 0.85 : 0.5, R), { p }); }
      }
      this.men.update(e, s.time, f.grip);
      if (e.state !== f.state) {
        const from = f.state; f.state = e.state; f.t = 0; f.falls = []; const held = this.fin?.foe === e.id, air = from === 'launch' || from === 'fall', side = e.pain?.side ?? 'front';
        if (held || from === 'down' || from === 'broken' && e.state === 'down') { /* It is on the floor already, or the finisher tells it. */ }
        else if (e.state === 'down' && !air) f.falls = [...FALLS.down]; else if (e.state === 'broken') f.falls = [...FALLS.broken];
        else if (e.state === 'dead' && !air && e.hurled !== 2) f.falls = [...FALLS[Math.hypot(e.push.x, e.push.z) > 12 ? 'thrown' : side]];
        // Up on its hands, or straight off the edge; and the ground at the far end of it.
        if (e.state === 'vault' && e.vault) { this.voice(e, 'strike', 0.35); this.put(spring(e.spawn.kind, e.vault.to.y > e.vault.from.y, R), { p, bus: 'sfx' }); } else if (from === 'vault' && e.state !== 'dead') this.put(crash(e.spawn.kind, 'ground', 3.6, R), { p, db: -3 });
        if (e.state === 'fall') { const g = s.world.ground(p.x, p.z, p.y + 0.1, 0.05); if (!g || g.y < p.y - 5) this.voice(e, 'fall', 1); }
      }
      while (f.falls.length && (e.state === 'dead' ? e.t : f.t) >= f.falls[0][0]) { const [, v] = f.falls.shift()!; if (!e.common || this.few('thud', 0.35)) this.put(e.common ? thin(crash(e.spawn.kind, 'ground', v, R), 3) : crash(e.spawn.kind, 'ground', v, R), { p, db: e.common ? -6 : -2, grip: e.common ? this.gore : undefined }); }
      if (f.hurled === 2 && e.hurled !== 2 && e.state === 'dead') this.put(crash(e.spawn.kind, 'ground', 8, R), { p }); f.hurled = e.hurled;
    }
    const X = this.fin; if (!X) return; const o = s.enemies.find(e => e.id === X.foe), t = P.fin?.foe === X.foe ? P.t : o?.state === 'dead' ? FINISH[X.id].kill + o.t : Infinity; if (t === Infinity) { this.fin = null; return; }
    while (X.i < X.cues.length && X.cues[X.i].t <= t) { const c = X.cues[X.i++]; if (c.hush) mix.clear(...c.hush); if (c.ls.length) this.put(X.rate > 1 ? thin(c.ls, 3) : c.ls, { p: o?.p, db: X.rate > 1 ? -5 : 0, grip: X.rate > 1 ? this.gore : undefined }); } if (X.i >= X.cues.length && X.stop >= X.stops.length) this.fin = null;
  }
}
