/** The seam between the fight and whoever moves the bodies. It reads the sim and says which clip plays and how far through it is; it knows nothing of skeletons.
 *
 *  A body asks once a frame: `const cue = reader.read(...)`, finds a motion by `cue.id`, and samples it at `bend(cue, motion)`.
 *  A motion is anything with `dur`, `marks` (its own contact moments, one for each hit of the move) and, if part of it may be held or stretched, `rest`.
 *  A captured clip plugs in by stating those three; nothing in the sim or here changes. Contact on screen then falls on `hit.from`, whatever the clip's own pace.
 *
 *  Names: `<who>/<move>` from moves.ts; `<who>/flinch|stagger|down|death/<side struck>`; `<who>/block|launch|fall|land|getup|getup/face|broken|held|kneel|spared`;
 *  `hero/guard|guardHit|parry|parryL|parryR|hang`; `finish/<finisher>/hero|foe`, `quick/<finisher>/hero|foe`. Where a set lacks a side it may fall back to `<who>/flinch/front`. */
import { SUB } from './sub.ts';
import { DOOM } from '../../sim/arsenal/doom.ts';
import type { Enemy, Player } from '../../sim/sim.ts';
import { POWERS } from '../../sim/arsenal/powers.ts';
import type { PowerId } from '../../sim/arsenal/types.ts';
import { movesOf } from '../../sim/arsenal/keeper.ts';
import { SHOTS } from '../../sim/rivals/forms.ts';
import { RIVAL } from '../../sim/rivals/rivals.ts';
import { BREED, BREED_MOVES } from '../../sim/breeds/moves.ts';
import { air } from './breeds.ts';
import { bodyOf, clipOf, HERO_LIKE } from '../arsenal/standin.ts';
import { FINISH, heroMove, type FinishId, type React, type Side, type Way } from '../../sim/combat/moves.ts';
import { executionOf } from '../../sim/combat/executions.ts';
import type { Pain } from '../../sim/combat/fight.ts';
import { T } from '../../sim/tuning.ts';
import { dieOf } from './deaths.ts';
import { fallOf, reelOf } from './struck.ts';
import { prayer } from './prayers.ts';
import { QUICK } from './quickcuts.ts';
import type { Pair } from '../../sim/breeds/ram.ts';

/** Which clip shows a finisher: the short ones for the many have a file of their own. */
const cutOf = (id: FinishId) => (id in QUICK ? 'quick/' : 'finish/') + id;

export interface Cue {
  id: string;
  /** Seconds into it, how long the sim gives it, and when its hits land. */ t: number; dur: number; hits: readonly number[];
  /** The body is held at contact. `struck`: because it was hit, so it shudders. */ still: boolean; struck: boolean;
  /** True on the frame in which it begins, or begins again. */ fresh: boolean;
  /** 0 to 1: how far a held blow has gathered. */ gather?: number;
}
export interface Timed { dur: number; marks?: readonly number[]; /** From here to here it may be held for as long as the sim likes; the rest keeps its pace. */ rest?: readonly [number, number] }

/** The moment of the clip to show. Runs through every contact exactly and never jerks between them (monotone cubic). */
export function bend(c: Cue, m: Timed): number {
  const n = Math.min(c.hits.length, m.marks?.length ?? 0);
  if (!n) { const r = m.rest; if (!r) return Math.min(c.t * (c.dur < m.dur ? m.dur / c.dur : 1), m.dur); const tail = m.dur - r[1], a = Math.min(r[0], Math.max(0, c.dur - tail)); return c.t <= a ? c.t : c.t >= c.dur - tail ? Math.min(m.dur, m.dur - (c.dur - c.t)) : r[0] + (r[1] - r[0]) * (c.t - a) / Math.max(1e-4, c.dur - tail - a); }
  const X = [0], Y = [0]; for (let i = 0; i < n; i++) if (c.hits[i] > X[X.length - 1] + 1e-4) { X.push(c.hits[i]); Y.push(m.marks![i]); } else Y[Y.length - 1] = m.marks![i]; if (c.dur > X[X.length - 1]) { X.push(c.dur); Y.push(m.dur); }
  let i = 0; while (i < X.length - 2 && c.t > X[i + 1]) i++; const s = (j: number) => (Y[j + 1] - Y[j]) / (X[j + 1] - X[j]), k = (j: number) => { if (j <= 0) return s(0); if (j >= X.length - 1) return s(X.length - 2); const a = s(j - 1), b = s(j); return 2 * a * b / (a + b || 1); };
  const h = X[i + 1] - X[i], u = Math.min(1, Math.max(0, (c.t - X[i]) / h)), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * k(i) + (3 * u2 - 2 * u3) * Y[i + 1] + (u3 - u2) * h * k(i + 1);
}
const NONE: readonly number[] = [];
const begins = (m: { hits: readonly { from: number }[] }) => m.hits.map(h => h.from);
/** Those who flinch together do not flinch alike. */ let shied = 0;
export type Clash = { way: Way; n: number };

/** The three ways he answers a blow he has turned: through the chest, drawn out over the collar, low and under the arm. The clock is one; in turn, so that no two men running die alike. */ const ANSWERS = ['', '-b', '-c'];
/** The hero's cue, or null when he is only moving about. */
export class HeroReader {
  private nth = -1; private answered = 9;
  private id = ''; private t = 0; private beat = 0; private turned = 9; private side: 'L' | 'R' = 'R'; private was = '';
  read(p: Player, dt: number, clash: Clash): Cue | null {
    const st = p.state, still = p.still > 0; let c: Omit<Cue, 'fresh' | 'still' | 'struck'> | null = null; const landed = this.was === 'parry' && st === 'ground' && p.edge > T.edge - 0.1;
    if (landed) { this.turned = 0; this.beat = clash.n; } this.turned = st === 'ground' ? this.turned + dt : 9; if (this.turned < 0.05 && (p.met || clash.n !== this.beat)) this.side = (p.met ?? clash.way) === 'right' || (p.met ?? clash.way) === 'up' ? 'L' : 'R'; this.was = st;
    if ((st === 'attack' || st === 'air' && p.sky) && p.act) { const m = heroMove(p.act.id); if (p.act.id === 'riposte' && (p.act.t < this.answered || !this.id.startsWith('hero/riposte'))) this.nth++; this.answered = p.act.id === 'riposte' ? p.act.t : 9; c = { id: 'hero/' + (HERO_LIKE[p.act.id] ?? p.act.id) + (p.act.id === 'riposte' ? ANSWERS[this.nth % ANSWERS.length] : ''), t: p.act.t, dur: m.dur, hits: begins(m), gather: p.act.id === 'heavy' ? Math.max(0, Math.min(1, p.act.gather / T.gather2.full)) : 0 }; }
    else if (st === 'finish' && p.fin) { const F = FINISH[p.fin.id]; c = { id: `${cutOf(p.fin.id)}/hero`, t: p.t + SUB.fin, dur: F.dur, hits: F.stops.map(s => s.at) }; }
    else if (st === 'hurt') { const w = p.pain, r: React = w?.react ?? 'flinch'; c = { id: `hero/${r === 'flinch' || r === 'turned' ? 'flinch' : r === 'stagger' ? 'stagger' : 'down'}/${w?.side ?? 'front'}`, t: p.t, dur: w?.dur ?? T.hurtDur, hits: NONE }; }
    // The sword goes up while he calls, and what he called comes down with it.
    else if (st === 'ask' && p.ask?.id === 'wrath') c = { id: prayer('wrath', p.ask.kind), t: p.ask.t, dur: DOOM.dur, hits: [DOOM.at] };
    else if (st === 'ask' && p.ask) { const a = POWERS[p.ask.id as PowerId]; c = { id: prayer(p.ask.id), t: p.ask.t, dur: a.dur, hits: [a.at] }; }
    else if (st === 'parry') c = { id: 'hero/parry', t: p.t, dur: T.parryDur, hits: NONE };
    else if (st === 'guard') c = p.sinceGuard < 0.3 ? { id: 'hero/guardHit', t: p.sinceGuard, dur: 0.3, hits: NONE } : { id: 'hero/guard', t: p.t, dur: 1, hits: NONE };
    else if (st === 'air' && p.plunge) c = { id: 'hero/hang', t: 0, dur: 1, hits: NONE };
    else if (st === 'move' && p.move?.kind === 'borne') c = (p.move.cut ?? 9) < 0.34 ? { id: 'hero/borne-cut', t: p.move.cut!, dur: 0.34, hits: NONE } : { id: 'hero/borne', t: 0.5 - 0.5 * Math.cos(p.t * 2.6), dur: 1, hits: NONE };
    else if (this.turned < 0.42) c = { id: 'hero/parry' + this.side, t: this.turned, dur: 0.42, hits: NONE };
    if (!c && p.hand?.element === 'foe' && p.hand.phase === 'throw' && st === 'ground') c = { id: 'hero/hurl', t: p.hand.t, dur: 0.34, hits: NONE };
    if (!c) { this.id = ''; return null; } const fresh = c.id !== this.id || c.t < this.t - 0.02; this.id = c.id; this.t = c.t; return { ...c, fresh, still, struck: false };
  }
}
/** Whoever has a weight before him, and how many metres it has rolled; and how many purses a squanderer has yet, none while his hand is empty. -1: on his knees in gold. */
export const HEAVES = new Map<string, number>();
/** Two brothers in one ice, by the name of each: what they are at, and which of them this is. */
export const RAMS = new Map<string, { p: Pair; first: boolean }>();
/** The Gorged, the Tearers and the Curs, by the name of each: what each is at, for how long, and the metres his feet have gone. */
export const HUNGRY = new Map<string, { at: string; t: number; far: number }>();
/** So far into a walk, by the metres gone: `long`, metres in one round of it. */
const pace = (far: number, long: number, secs: number) => ((far / long % 1) + 1) % 1 * secs;
/** What foes need to know of the hero's finisher: which, on whom, how far in. */
export interface Bout { id: FinishId; foe: string; t: number; /** Another who dies with it. */ also?: string | null }
/** A foe's cue. Wounds run on a clock of their own that stops while the body is held at contact. */
export class FoeReader {
  private pain: Pain | null = null; private st = ''; private id = ''; private from = ''; /** Seconds in this state, and since the latest wound. */ in = 0; since = 9; private span = 1; private last = 0; private fin: FinishId | null = null; private ran: { t: number; e: number } | null = null; private act = ''; private how = ''; private shy = 0; private tossed = false; private tip: Side = 'front'; /** It lies on its face. */ private face = false; /** Its body adds a light wound to what it is doing, and needs no other motion for it. */ adds = false; /** The takes of the filmed man are there for it, and it stands where each is looked at. */ filmed = false; private reel: string | null | undefined; private was: Cue | null = null; /** What he shows of a wound is a take of the filmed man. */ get taken() { return this.st === 'dead' ? this.how.startsWith('struck/') : (this.st === 'stagger' || this.st === 'recover') && !!this.reel; } private hp = 0;
  /** Dead by a long kill that is not being acted any more. */ get loose() { return this.st === 'dead' && !!this.fin && !!executionOf(this.fin) && !!this.ran; }
  /** Whether a wound came this very frame. */ hit = false; /** Changes hand with every wound, for bodies struck from the front. */ flip = false;
  private two = false; /** Seconds on the wind. */ private air = 0;
  /** While the steel holds him he stays as it found him; the take has him from the moment it lets go. */
  read(e: Enemy, dt: number, bout: Bout | null): Cue | null {
    const c = this.next(e, dt, bout); if (c && e.still > 0 && c.id.startsWith('struck/')) { this.id = ''; return this.was && { ...this.was, fresh: false, still: true, struck: c.struck }; } return this.was = c;
  }
  private next(e: Enemy, dt: number, bout: Bout | null): Cue | null {
    const who = bodyOf(e), st = e.state, still = e.still > 0, whole = e.hp >= this.hp; this.hp = e.hp; if (!still) { this.in += dt; this.since += dt; } this.hit = false;
    if (e.pain && e.pain !== this.pain) { this.hit = true; this.since = 0; this.flip = !this.flip; } this.pain = e.pain;
    const rock = this.hit && st === 'stagger' && this.st === 'stagger' && e.pain!.react === 'stagger', again = rock || e.t > this.last + 0.05 && (st === 'recover' || st === 'stagger' || st === 'broken' || st === 'down'); if (st !== this.st || again) { if (st !== this.st) this.from = this.st; this.st = st; this.in = 0; this.reel = undefined; this.tip = e.pain?.side ?? 'front'; this.span = Math.max(0.05, e.t); } this.last = e.t;
    const side: Side = e.pain?.side ?? 'front', cue = (id: string, t: number, dur: number, hits: readonly number[] = NONE): Cue => { const key = id + (e.act?.id ?? '') + (this.hit && !e.act ? '!' : ''), fresh = key !== this.id || again || this.act !== '' && !!e.act && e.act.t < 0.02; this.id = id + (e.act?.id ?? ''); this.act = e.act?.id ?? ''; return { id, t, dur, hits, fresh, still, struck: still && this.since < 0.03 }; };
    if (st === 'held' && bout && bout.also === e.id && executionOf(bout.id)?.second) { this.fin = bout.id; this.ran = null; this.two = true; return cue(`${cutOf(bout.id)}/foe2`, bout.t + SUB.fin, FINISH[bout.id].dur, FINISH[bout.id].stops.map(s => s.at)); }
    if (st === 'held' && bout && bout.foe === e.id) { this.fin = bout.id; this.ran = null; this.two = false; const F = FINISH[bout.id]; return cue(`${cutOf(bout.id)}/foe`, bout.t + SUB.fin, F.dur, F.stops.map(s => s.at)); }
    if (st === 'held') return cue(e.common && this.adds && who === 'umbra' ? 'umbra/clasped' : `${who}/held`, this.in, 1);
    if (st === 'launch' && this.adds && who === 'umbra' && !(e.thrown || e.hurled === 1 && !e.crash) && (e.pain?.react === 'launch') && this.since < 3) { const w = e.crash ? 'down' : e.pain.way; return cue(`air/${w === 'left' || w === 'right' || w === 'down' ? w : 'up'}`, this.since * (0.8 + (e.id.charCodeAt(e.id.length - 1) % 5) * 0.12) /* no two alike */, 1); }
    if (st === 'launch' && (e.thrown || e.hurled === 1) && this.adds && who === 'umbra') { this.tossed = true; return cue(`fly/${e.id.charCodeAt(e.id.length - 1) & 1}`, this.in, 1); } if (st !== 'dead') this.tossed = false;
    this.air += dt; const fly = this.adds && who === 'umbra' && st !== 'dead' ? air(e, this.air) : null; if (fly) return cue(fly.id, fly.t, fly.dur);
    if (e.spawn.breed === 'entombed' && st === 'vault') return cue('tomb/climb', BREED.entombed.climb - e.t, BREED.entombed.climb);
    if (e.spawn.breed === 'roller' && HEAVES.get(e.id) === -1) return cue('heave/rake', this.in % 1.5, 1.5);
    if (e.spawn.breed === 'roller') { const far = HEAVES.get(e.id); if (e.act?.id === 'shove') return cue('heave/shove', e.act.t, BREED_MOVES.roller.shove!.dur, begins(BREED_MOVES.roller.shove!)); if (far !== undefined && (st === 'chase' || st === 'circle' || st === 'recover' && e.landed)) return st === 'recover' ? cue('heave/jolt', this.in, 0.72) : e.speed > 0.4 ? cue('heave/walk', far / 1.75 % 0.933, 0.933) : cue('heave/stand', this.in % 2.6, 2.6); }
    if (e.spawn.breed === 'ram' && (st === 'chase' || st === 'windup' || st === 'strike' || st === 'recover' && e.act)) {
      const r = RAMS.get(e.id), S = 1.15 * 0.933; if (r?.p.bound) {
        const p = r.p, ahead = p.mode === 'ram' && (p.lead === 1) !== r.first; if (p.mode === 'butt') return cue('ram/butt', p.t % 0.8, 0.8, [0.42]);
        if (p.mode === 'ram' && p.t > BREED.ram.goes - 0.24 && p.t < BREED.ram.ends + 0.12) return ahead ? cue('ram/driven', p.t % 0.5, 0.5) : cue('ram/drive', p.t % 0.433, 0.433);
        if (p.mode === 'whirl' && e.speed > 3) return cue(r.first ? 'ram/drive' : 'ram/driven', p.t % (r.first ? 0.433 : 0.5), r.first ? 0.433 : 0.5);
        if (e.speed < 0.4) return cue('ram/stand', (this.in + (r.first ? 0 : 1.2)) % 2.4, 2.4); const k = p.far / S % 1; return cue('ram/walk', (r.first === (p.way > 0) ? k : 1 - k) * 0.933, 0.933);
      }
      if (e.act?.id === 'gore') return cue('ram/gore', e.act.t, 1.3, begins(BREED_MOVES.ram.gore!)); if (!e.act && e.speed > 3) return cue('ram/run', this.in % 0.6, 0.6);
    }
    { const h = HUNGRY.get(e.id); if (h && (st === 'chase' || st === 'windup' || st === 'strike' || st === 'recover' && (e.act || h.at !== 'go'))) {
      const at = this.in % 60; if (e.spawn.breed === 'gorged') {
        if (e.act) return cue(`gorged/${e.act.id}`, e.act.t, e.act.id === 'slam' ? 2.2 : 1.4, begins(BREED_MOVES.gorged[e.act.id]!)); if (h.at === 'kneel') return cue('gorged/kneel', Math.min(h.t, 0.69), 0.7); if (h.at === 'eat') return cue('gorged/eat', h.t % 1.6, 1.6); if (h.at === 'swell') return cue('gorged/swell', Math.min(h.t, 1.29), 1.3); if (h.at === 'ripe') return cue('gorged/burst', h.t % 0.433, 0.433);
        return e.speed > 0.3 ? cue('gorged/walk', pace(h.far, 1.365, 1.3), 1.3) : cue('gorged/stand', at % 3, 3);
      }
      if (e.spawn.breed === 'tearer') {
        if (e.act) return cue(`tearer/${e.act.id}`, e.act.t, e.act.id === 'maul' ? 1.7 : 1.133, begins(BREED_MOVES.tearer[e.act.id]!)); if (h.at === 'grip') return cue('tearer/grip', h.t % 1.5, 1.5); return e.speed > 3 ? cue('tearer/run', pace(h.far, 3.17, 0.567), 0.567) : e.speed > 0.6 ? null : cue('tearer/stand', at % 1.9, 1.9);
      }
      if (e.spawn.breed === 'cur') {
        if (e.act) return cue('cur/leap', e.act.t, 1.25, begins(BREED_MOVES.cur.leap!)); if (h.at === 'rise') return cue('cur/rise', Math.min(h.t, 1.19), 1.2); if (h.at === 'dive') return cue('cur/rise', Math.max(0.02, 0.8 - h.t), 1.2); if (h.at === 'howl') return cue('cur/howl', Math.max(0, Math.min(h.t, 1.99)), 2);
        return e.speed > 4.6 ? cue('cur/run', pace(h.far, 3.27, 0.467), 0.467) : e.speed > 0.3 ? cue('cur/walk', pace(h.far, 1.56, 0.933), 0.933) : cue('cur/stand', at % 1.7, 1.7);
      }
    } }
    { const h = HUNGRY.get(e.id), b = e.spawn.breed; if (h && (b === 'leaden' || b === 'cloven' || b === 'stung') && (st === 'chase' || st === 'circle' || st === 'idle' || st === 'windup' || st === 'strike' || st === 'recover' && (e.act || h.at !== 'go'))) {
      const at = this.in % 60; if (b === 'leaden') {
        if (e.act) return cue(`leaden/${e.act.id}`, e.act.t, e.act.id === 'sweep' ? 2.4 : 1.6, begins(BREED_MOVES.leaden[e.act.id]!)); if (h.at === 'fell') return cue('leaden/drop', Math.min(h.t + BREED.leaden.falls, 1.59), 1.6); if (h.at === 'topple') return cue('leaden/topple', Math.min(h.t, 0.89), 0.9); if (h.at === 'lie') return cue('leaden/lie', h.t % 2, 2); if (h.at === 'rise') return cue('leaden/rise', Math.min(h.t, 1.79), 1.8);
        return e.speed > 0.3 ? cue('leaden/walk', pace(h.far, 1.364, 2.2), 2.2) : cue('leaden/stand', at % 3.6, 3.6);
      }
      if (b === 'cloven') { if (h.at === 'walk') return e.speed > 0.3 ? cue('cloven/walk', pace(h.far, 1.485, 1.1), 1.1) : cue('cloven/stand', at % 2.6, 2.6); if (h.at === 'close') return cue('cloven/close', Math.min(h.t, 1.09), 1.1); }
      else { if (e.act) return cue('stung/lash', e.act.t, 1.2, begins(BREED_MOVES.stung.lash!)); return e.speed > 0.8 ? cue('stung/run', pace(h.far, 8.773, 1.567), 1.567) : cue('stung/stand', at % 1.5, 1.5); }
    } }
    if (e.spawn.breed === 'ruled') { const h = HUNGRY.get(e.id); if (h && (st === 'chase' || st === 'circle' || st === 'idle' || st === 'windup' || st === 'strike' || st === 'recover')) {
      if (e.act) return cue(`ruled/${e.act.id}`, e.act.t, e.act.id === 'drop' ? 2.2 : 1.4, begins(BREED_MOVES.ruled[e.act.id]!)); if (h.at === 'limp') return cue('ruled/limp', Math.min(h.t, 1.59), 1.6); if (h.at === 'jerk') return cue('ruled/jerk', Math.min(h.t, 1.09), 1.1); if (h.at === 'climb') return cue('ruled/climb', h.t % 0.567, 0.567); if (h.at === 'cling') return cue('ruled/cling', h.t % 2, 2);
      return e.speed > 2.4 ? cue('ruled/crawl', pace(h.far, 2.52, 0.6), 0.6) : e.speed > 0.3 ? cue('ruled/creep', pace(h.far, 1.65, 1.1), 1.1) : cue('ruled/stand', this.in % 60 % 2.8, 2.8); } }
    if (e.spawn.breed === 'locked') { const h = HUNGRY.get(e.id); if (h && (st === 'idle' || st === 'windup' || st === 'strike' || st === 'recover')) { if (e.act) return cue('locked/bite', e.act.t, 1.6, begins(BREED_MOVES.locked.bite!)); const n = h.at === 'gnaw' ? 0.8 : h.at === 'numb' ? 2 : 2.4; return cue(`locked/${h.at === 'gnaw' || h.at === 'numb' ? h.at : 'still'}`, h.t % n, n); } }
    if (e.spawn.breed === 'thief' && e.act && (e.act.id === 'cuts' || e.act.id === 'fell')) return cue(e.act.id === 'cuts' ? 'hero/light3' : 'hero/heavy', e.act.t, BREED_MOVES.thief[e.act.id]!.dur, begins(BREED_MOVES.thief[e.act.id]!));
    if (e.spawn.breed === 'sullen') { const h = HUNGRY.get(e.id); if (h && st === 'recover' && h.at !== 'sunk') { const D: Record<string, number> = { reach: 0.7, grip: 0.9, miss: 0.9, haul: 0.7, open: 1.8, sink: 1 }, n = D[h.at] ?? 1, l = h.at === 'grip' || h.at === 'open'; return cue(`sullen/${h.at}`, l ? h.t % n : Math.min(h.t, n - 0.01), n); } }
    if (e.spawn.breed === 'squanderer' && e.act) return e.act.id === 'fling' ? cue('umbra/high', e.act.t, BREED_MOVES.squanderer.fling!.dur, [BREED.squanderer.loose]) : cue('umbra/lunge', e.act.t, BREED_MOVES.squanderer.snatch!.dur, begins(BREED_MOVES.squanderer.snatch!));
    if (who === 'archer' && e.act?.id === 'grope') return cue('umbra/sweep', e.act.t, BREED_MOVES.seer.grope!.dur, begins(BREED_MOVES.seer.grope!));
    if (st === 'kneel') return cue(`${who}/kneel`, this.in, 1);
    if (st === 'dead' && e.spared) return cue(`${who}/spared`, e.t, 3);
    if (st === 'dead') {
      if (this.fin) { const F = FINISH[this.fin], run = bout && bout.id === this.fin && (bout.foe === e.id || this.two) && executionOf(this.fin) ? bout.t + SUB.fin : null, on = run ?? (this.ran ? this.ran.t + e.t - this.ran.e : null); /* one clock for all of them while it lasts, and it runs on from there: the dead do not go back to an earlier moment when he lets go */ if (run !== null) this.ran = { t: run, e: e.t }; if (this.two) return cue(`${cutOf(this.fin)}/foe2`, on ?? executionOf(this.fin)!.second!.dies + e.t, F.dur + 1, F.stops.map(s => s.at)); return cue(`${cutOf(this.fin)}/foe`, on ?? F.kill + e.t, F.dur + 1, F.stops.map(s => s.at)); }
      if (!this.how) { /* Once: a body held on the blade has no time of its own, and would choose again every frame. */ const r = e.pain?.react, far = Math.hypot(e.push?.x ?? 0, e.push?.z ?? 0); this.how = this.from === 'launch' || this.from === 'fall' ? 'air' : this.from === 'down' ? 'lying' : this.from === '' || this.from === 'idle' || this.from === 'dormant' ? 'asleep' : (r === 'down' || r === 'launch') && far > 12 ? 'thrown/' + side : side; const shot = this.filmed && who === 'umbra' && this.how === side ? fallOf(e, side) : null; if (shot) this.how = shot; else if (e.common && this.adds && who === 'umbra' && e.blow && (this.how === side || this.how.startsWith('thrown'))) this.how = dieOf(e, side); if (this.tossed) this.how = `die/slam/${e.id.charCodeAt(e.id.length - 1) & 1}`; }
      if (this.how.startsWith('die/') || this.how.startsWith('struck/')) return cue(this.how, e.t, 3);
      return cue(`${who}/death/${this.how}`, e.t, 3);
    }
    this.fin = null; this.how = '';
    const B = e.rival; if (B && who !== 'hound') {
      // Out of the air with the arrow that killed him; on his hands and feet after his own head; and up again with it.
      if (B.snatch > 0 && !(e.act && SHOTS[e.act.id]?.[e.act.n])) return cue(`${who}/catch`, RIVAL.snatch - B.snatch, RIVAL.snatch);
      if (B.head && !e.act && (st === 'chase' || st === 'circle')) return cue(`${who}/grope`, this.in, 1);
      if (B.cut === 'head' && !B.head && st === 'recover' && B.firm > RIVAL.blind.firm - 0.56) return cue(`${who}/lift`, RIVAL.blind.firm - B.firm, 0.6);
    }
    const m = e.act && movesOf(e)[e.act.id]; if (e.act && m) { return cue(`${who}/${clipOf(e.act.id, who)}`, e.act.t, m.dur, who === 'archer' && SHOTS[e.act.id] ? [...new Set(SHOTS[e.act.id].map(q => q.at))] : m.casts ? m.casts.map(c => c.at) : e.act.id === 'heave' ? [BREED.hurler.loose] : begins(m)); }
    switch (st) {
      case 'launch': case 'fall': return cue(`${who}/${st}`, this.in, 1);
      case 'down': if (this.in === 0) this.face = this.from !== 'launch' && this.from !== 'fall' && side === 'back'; return cue(this.from === 'launch' || this.from === 'fall' ? `${who}/land` : `${who}/down/${side}`, this.in, this.span);
      case 'broken': return cue(`${who}/broken`, this.in, this.in + e.t);
      // A light cut into a reeling body jars it, and then it goes on reeling the way it was sent.
      case 'stagger': if (!this.adds && this.in > 0.15 && this.since < 0.3 && e.pain?.react === 'flinch') return cue(`${who}/flinch/${side}`, this.since, 0.3); if (this.reel === undefined) this.reel = this.filmed && who === 'umbra' && e.pain ? reelOf(e.pain, whole) : null; return cue(this.reel ?? `${who}/stagger/${this.tip}`, this.in, this.in + e.t);
      case 'recover': if (e.common && this.adds && who === 'umbra' && !e.landed && this.since > this.in + 0.02) { if (this.in === 0) this.shy = shied++ * 3 % 5; return cue(`awe/${this.shy}`, this.in, this.span); } if (this.reel === undefined) this.reel = this.filmed && who === 'umbra' && this.hit && e.pain ? reelOf(e.pain, false) : null; if (this.reel) return cue(this.reel, this.in, this.span); return e.landed && !e.pain ? cue(`${who}/getup${this.face ? '/face' : ''}`, T.rise - e.t, T.rise) : cue(`${who}/flinch/${side}`, this.in, this.span);
    }
    if (this.since < 0.3 && who !== 'brute' && e.pain?.react === 'turned') return cue(`${who}/block`, this.since, 0.3);
    this.id = this.act = ''; return null;
  }
}
