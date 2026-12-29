import type { Enemy, Sim } from '../../sim/sim.ts';
import type { FoeAct, HeroAct } from '../../sim/combat/fight.ts';
import { FINISH, heroMove, type FinishId, type Hit } from '../../sim/combat/moves.ts';
import { movesOf } from '../../sim/arsenal/keeper.ts';
import type { EnemyKind, SimEvent } from '../../sim/types.ts';
import { air, contact, crash, cry, finisher, force, guardbreak, opened, parried, quake, room, spring, stir, type Arm, type Contact, type Cue, type Layer, type Who } from './blows.ts';
import { HandSound, touch } from './hand.ts';
import type { Grip, Mixer, PlayOpt } from './mixer.ts';

const R = Math.random;
/** The air of a blow begins this long before contact. */
const LEAD = 0.2;
/** When a body reaches the floor: seconds after the wound, and how hard, in m/s. The marks are those of render/body/foecuts.ts. */
const FALLS: Record<string, [number, number][]> = { down: [[0.27, 6]], broken: [[0.32, 2.5]], front: [[0.42, 2.5], [0.94, 5]], back: [[0.28, 6]], left: [[0.46, 2.5], [0.82, 5]], right: [[0.46, 2.5], [0.82, 5]], thrown: [[0.25, 6], [0.66, 4]] };
interface Seen { state: string; hurled: number; t: number; falls: [number, number][]; act: FoeAct | null; n: number; hit: number; cried: number; grip: Grip; /** Which of its throws are done. */ cast: number }
/** What a move is struck with, when it is not a blade. */
const armOf = (id = ''): Arm | undefined => /^(lash|haul|sling|crack|twice|reel)/.test(id) ? 'cord' : /^(pierce|pelian)/.test(id) ? 'spear' : undefined;

/** What a fight sounds like, from what the sim says and does. Used once the recordings are in; until then audio.ts plays the drawn sounds.
 *  Contact comes from events, on the frame. What leads up to a blow and what follows it is read off the sim's own clocks, so that a held blow, a stop or slow motion never pulls sound and picture apart. */
export class Fight {
  private mix: Mixer; private foes = new Map<string, Seen>(); private act: HeroAct | null = null; private n = -1; private gathering = false; private grip: Grip = []; private fin: { id: FinishId; foe: string; cues: Cue[]; stops: Layer[][]; i: number; stop: number } | null = null; private time = 0; private last = 0; private hand: HandSound; private omen: string | null = null;
  constructor(mix: Mixer) { this.mix = mix; this.hand = new HandSound(mix); }
  reset() { this.hand.reset(); this.omen = null; this.foes.clear(); this.act = null; this.n = -1; this.fin = null; this.grip.length = 0; }
  private put(ls: Layer[], o: PlayOpt = {}) { this.mix.blow(ls, { ref: 6, ...o }); }
  private land(c: Contact, p: PlayOpt['p']) { const q = room(c); if (c.by === 'hero' || c.on === 'hero') this.mix.clear(q.db, q.sec); this.put(contact(c, R), { p }); }
  /** A voice, unless this one has only just used it. */
  private voice(e: Enemy, what: 'strike' | 'pain' | 'die' | 'fall', w: number, at = 0) { const f = this.seen(e); if (what !== 'die' && what !== 'fall' && this.time - f.cried < 0.45) return; f.cried = this.time; this.put(cry(e.spawn.kind, what, w, R, at), { p: e.p, ref: 7 }); }
  private seen(e: Enemy) { let f = this.foes.get(e.id); if (!f) this.foes.set(e.id, f = { state: e.state, hurled: e.hurled, t: 9, falls: [], act: null, n: -1, hit: -1, cried: -9, grip: [], cast: 0 }); return f; }

  /** Answers what it can. False: somebody else has more to say about this one. */
  event(e: SimEvent, s: Sim): boolean {
    const { mix } = this, foe = (id?: string) => s.enemies.find(x => x.id === id), kind = (id?: string): EnemyKind => foe(id)?.spawn.kind ?? 'umbra', P = s.player; this.time = s.time;
    switch (e.t) {
      case 'swing': mix.play('cloth', { bus: 'foley' }); if (e.move === 'plunge') this.put(quake(0.45, R)); return true;
      case 'windup': {
        const o = foe(e.by); if (!o) return false; const k = o.spawn.kind, red = e.tell === 'red', q: PlayOpt = { p: e.p, ref: 9, wet: 0.6 };
        // One sound means one thing: doom is `get out of the way`, whoever it comes from. Steel can be met.
        if (red) { mix.play('warn_doom', { ...q, rate: k === 'brute' ? 1 : 1.3 }); this.voice(o, 'strike', 0.6, 0.06); } else if (k === 'archer') { if (e.move === 'shot') mix.play('warn_bow', q); } else if (k === 'hound') mix.play('warn_hound', q); else { mix.play('warn_steel', { ...q, rate: k === 'brute' ? 0.72 : 1 }); if (k === 'brute') this.voice(o, 'strike', 0, 0.1); } return true;
      }
      case 'cease': mix.drop(e.by === 'hero' ? this.grip : this.foes.get(e.by)?.grip ?? []); return true;
      case 'hit': {
        const o = foe(e.target), on = kind(e.target); if (e.move === 'finish') { const X = this.fin; if (X) { const F = FINISH[X.id], ls = X.stops[X.stop++]; if (ls) { mix.clear(X.stop === F.stops.length ? 16 : 11, s.hitstop / 60 + (X.stop === F.stops.length ? 0.4 : 0.12)); this.put(ls, { p: e.p }); } } return true; }
        // What was thrown has said how it broke; this is only the body under it.
        if (e.move === 'cast') { if ((e.dmg ?? 0) >= 6) this.put(contact({ by: 'hero', on, react: !e.react || e.react === 'turned' ? 'flinch' : e.react, dmg: e.dmg ?? 14, arm: 'thrown' }, R), { p: e.p, db: -4 }); }
        else if (e.move !== 'slam') { const by: Who = e.move === 'brute' ? 'brute' : e.move === 'arrow' ? 'archer' : 'hero', h = by === 'hero' && P.act ? heroMove(P.act.id).hits[e.n ?? 0] : null; this.land({ by, on, react: e.react ?? (e.blocked ? 'turned' : e.heavy ? 'stagger' : 'flinch'), arm: by === 'hero' ? armOf(P.act?.id) : undefined, dmg: Math.max(e.dmg ?? 14, (h?.dmg ?? 0) * 0.8), stop: (e.stop ?? s.hitstop) / 60 }, e.p); }
        if (o && e.react !== 'turned') { const w = e.move === 'slam' ? 0.8 : force(e.dmg ?? 14); if (e.heavy || R() < 0.5) this.voice(o, 'pain', w, 0.05); } return true;
      }
      case 'kill': {
        const o = foe(e.target); if (e.move === 'takedown') return false; if (e.move === 'finish') return true;
        if (e.move === 'ledge' && o && o.p.y < s.player.p.y - 8) return true; // Its voice has gone on ahead of it.
        if (e.move === 'burn') this.put(touch('fire', 'land', 2, R), { p: e.p }); else if (e.move !== 'slam' && e.move !== 'ledge') { this.land({ arm: e.move === 'cast' ? 'thrown' : armOf(P.act?.id), by: e.move === 'brute' ? 'brute' : e.move === 'arrow' ? 'archer' : 'hero', on: kind(e.target), react: 'down', dmg: Math.max(26, e.dmg ?? 0), kill: true, stop: Math.max(s.hitstop, P.still) / 60 }, e.p); }
        if (o) this.voice(o, 'die', 1, 0.07); mix.play('kill', { p: e.p, ref: 6, db: -11, rate: 0.85 + R() * 0.08, wet: 1.5 }); return true;
      }
      case 'hurt': { if (!e.by) return false; const dmg = e.dmg ?? 12, o = foe(e.by); this.land({ arm: o && o.spawn.kind !== 'archer' && !this.blow(o) ? 'thrown' : armOf(o?.act?.id), by: kind(e.by), on: 'hero', react: e.react ?? (dmg > 20 ? 'stagger' : 'flinch'), dmg, stop: (e.stop ?? s.hitstop) / 60 }, undefined); if (P.hp > 0 && (dmg > 14 || R() < 0.5)) this.put(cry('hero', 'pain', force(dmg), R, 0.05)); mix.play('hurt', { bus: 'sfx', db: -11 }); return true; }
      case 'clash': { const o = foe(e.by), h = this.blow(o), H = P.hand; if (H && H.phase === 'hold' && (H.element === 'ice' || H.element === 'earth')) { mix.clear(8, 0.2); this.put(touch(H.element, 'burst', H.size, R)); return true; } this.land({ by: kind(e.by), on: 'hero', react: 'turned', dmg: h?.dmg ?? 16, stop: 0.05 }, undefined); return true; }
      case 'guardbreak': mix.clear(11, 0.25); this.put(guardbreak(R)); return true;
      case 'parry': mix.clear(8, 0.2); this.put(parried(kind(e.by) === 'brute', R)); return false;
      case 'evade': mix.clear(9, 0.3); mix.play('t_swish', { bus: 'blow', db: -4, rate: 0.36, wet: 1.8 }); mix.play('swing_2', { bus: 'blow', db: -8, rate: 0.6, wet: 1.4 }); return true;
      case 'broken': { const o = foe(e.target); mix.clear(8, 0.18); this.put(opened(kind(e.target), R), { p: e.p }); if (o) this.voice(o, 'pain', 1, 0.08); return true; }
      case 'slam': { const v = e.on === 'floor' ? Math.min(12, e.speed) : Math.min(12, e.speed * 0.8); mix.clear(6, 0.12); this.put(crash(kind(e.target), e.on === 'floor' ? 'ground' : e.on, v, R), { p: e.p }); return true; }
      case 'finish': { const F = finisher(e.id, kind(e.target), R); this.fin = { id: e.id, foe: e.target, cues: F.cues.sort((a, b) => a.t - b.t), stops: F.stops, i: 0, stop: 0 }; mix.clear(7, 0.5); return true; }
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
      if (h && A.n !== this.n && lead <= LEAD && !(A.id === 'heavy' && A.gather >= 0)) { this.n = A.n; if (lead > -0.02) { this.put(air('hero', h.dmg, Math.max(0, lead), R, armOf(A.id)), { bus: 'sfx', db: P.wrath > 0 ? 2 : 0, grip: this.grip }); if (h.dmg >= 30 || R() < 0.22) this.put(cry('hero', 'strike', force(h.dmg), R, Math.max(0, lead - 0.1)), { bus: 'sfx', grip: this.grip }); } }
    }
    for (const e of s.enemies) {
      const f = this.seen(e), p = e.p; if (e.still <= 0) f.t += past;
      if (e.act !== f.act) { f.act = e.act; f.n = f.hit = -1; f.grip = []; f.cast = 0; }
      if (e.act && !(e.spawn.kind === 'archer' && e.act.id === 'shot')) {
        const m = movesOf(e)[e.act.id], h = m.hits[e.act.n], lead = h ? h.from - e.act.t : 9, k = m.casts?.[f.cast];
        if (k && e.act.t >= k.at - 0.12) { f.cast++; this.voice(e, 'strike', 0.9); this.put(air(e.spawn.kind, 30, 0.12, R), { bus: 'sfx', p, grip: f.grip }); }
        if (h && e.act.n !== f.n && lead <= LEAD) { f.n = e.act.n; if (lead > -0.02) { this.put(air(e.spawn.kind, h.dmg, Math.max(0, lead), R, armOf(e.act.id)), { bus: 'sfx', p, db: -1, grip: f.grip }); if (h.dmg > 24 || R() < 0.7) this.voice(e, 'strike', force(h.dmg) * 0.6 + 0.4, Math.max(0, lead - 0.12)); } }
        // What comes down hard comes down on something, met or not.
        if (h && lead <= 0 && f.hit !== e.act.n) { f.hit = e.act.n; if (e.spawn.kind === 'brute' && (e.act.id === 'slam' || e.act.id === 'stamp')) this.put(quake(e.act.id === 'slam' ? 0.85 : 0.5, R), { p }); }
      }
      if (e.state !== f.state) {
        const from = f.state; f.state = e.state; f.t = 0; f.falls = []; const held = this.fin?.foe === e.id, air = from === 'launch' || from === 'fall', side = e.pain?.side ?? 'front';
        if (held || from === 'down' || from === 'broken' && e.state === 'down') { /* It is on the floor already, or the finisher tells it. */ }
        else if (e.state === 'down' && !air) f.falls = [...FALLS.down]; else if (e.state === 'broken') f.falls = [...FALLS.broken];
        else if (e.state === 'dead' && !air && e.hurled !== 2) f.falls = [...FALLS[Math.hypot(e.push.x, e.push.z) > 12 ? 'thrown' : side]];
        // Up on its hands, or straight off the edge; and the ground at the far end of it.
        if (e.state === 'vault' && e.vault) { this.voice(e, 'strike', 0.35); this.put(spring(e.spawn.kind, e.vault.to.y > e.vault.from.y, R), { p, bus: 'sfx' }); } else if (from === 'vault' && e.state !== 'dead') this.put(crash(e.spawn.kind, 'ground', 3.6, R), { p, db: -3 });
        if (e.state === 'fall') { const g = s.world.ground(p.x, p.z, p.y + 0.1, 0.05); if (!g || g.y < p.y - 5) this.voice(e, 'fall', 1); }
      }
      while (f.falls.length && (e.state === 'dead' ? e.t : f.t) >= f.falls[0][0]) this.put(crash(e.spawn.kind, 'ground', f.falls.shift()![1], R), { p, db: -2 });
      if (f.hurled === 2 && e.hurled !== 2 && e.state === 'dead') this.put(crash(e.spawn.kind, 'ground', 8, R), { p }); f.hurled = e.hurled;
    }
    const X = this.fin; if (!X) return; const o = s.enemies.find(e => e.id === X.foe), t = P.fin?.foe === X.foe ? P.t : o?.state === 'dead' ? FINISH[X.id].kill + o.t : Infinity; if (t === Infinity) { this.fin = null; return; }
    while (X.i < X.cues.length && X.cues[X.i].t <= t) { const c = X.cues[X.i++]; if (c.hush) mix.clear(...c.hush); if (c.ls.length) this.put(c.ls, { p: o?.p }); } if (X.i >= X.cues.length && X.stop >= X.stops.length) this.fin = null;
  }
}
