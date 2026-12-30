/** Dante the Warrior: the arms he has won, what they do at a distance, and the measure his blows make. The fight calls it in a few places; it hurts through the fight's own doors and no others. See docs/WARRIOR.md. */
import { DT, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import type { Hit, HeroMoveId } from '../combat/moves.ts';
import type { WeaponId } from '../arsenal/types.ts';
import type { Enemy, Sim } from '../sim.ts';
import type { V3 } from '../types.ts';
import type { ArtId } from './arts.ts';
import { Canto, VOICES, fits, type Verse, type Voice } from './canto.ts';

/** How far he has come with each: nought, he has not won it; then three steps. */
export type Forms = Record<WeaponId, number>;
export const ORDER: readonly WeaponId[] = ['blade', 'spear', 'chain'];
/** The spear when it is not in his hand. `out`: flying. `stuck`: in the ground, a wall, or a man. `home`: on its way back. */
export interface Spear { phase: 'hand' | 'out' | 'stuck' | 'home'; p: V3; /** The way it points. */ dir: V3; far: number; t: number; /** The one it stands in. */ in: string | null; met: string[]; /** Whom it has gone through on the way out. */ wounded: number }
/** The chain when it is thrown. `taut`: it has hold of someone. */
export interface Chain { phase: 'rest' | 'out' | 'taut' | 'home'; p: V3; dir: V3; far: number; t: number; foe: string | null; /** He goes to it, and not it to him. */ draws: boolean }
const F = T.far;
const thrust = (dmg: number, poise: number, react: Hit['react'], push: number, stop: number): Hit => ({ from: 0, to: 0, way: 'thrust', dmg, poise, react, push, stop, reach: 0, arc: 0 });
const AIMED = thrust(F.spear.dmg * F.aim.dmg, F.spear.poise * F.aim.dmg, 'stagger', 5, 4), OUT = thrust(F.spear.dmg, F.spear.poise, 'stagger', 3, 2), HOME = thrust(F.spear.home, F.spear.poise, 'stagger', 1.4, 2), HARD = thrust(F.spear.dmg, F.spear.poise, 'down', 3, 2);
const TORN = thrust(F.spear.dmg * 2, F.spear.poise * 1.5, 'launch', 3, 3);
const REACH = new Set<Enemy['state']>(['stagger', 'kneel', 'broken']);

export class Warrior {
  readonly canto = new Canto(); forms: Forms; readonly spear: Spear = { phase: 'hand', p: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: -1 }, far: 0, t: 0, in: null, met: [], wounded: 0 }; readonly chain: Chain = { phase: 'rest', p: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: -1 }, far: 0, t: 0, foe: null, draws: false };
  /** The techniques he has learned. Whoever keeps his book fills it. */ readonly arts = new Set<ArtId>();
  /** The line a held throw would take, and whom it would meet on it. */ line0: V3 = { x: 0, y: 0, z: -1 }; marks: string[] = []; private kept = 0; private keptAt = -9;
  private s: Sim; /** The button of the blow now going. */ private voice: Voice = 'blade:strike'; private told: unknown = null; private way: V3 = { x: 0, y: 0, z: -1 }; private going: 'spear' | 'chain' | null = null; private flung = -9;
  constructor(s: Sim) { this.s = s; const g = s.level.gifts, f = g?.forms ?? {}, has = g?.weapons ?? []; this.forms = { blade: f.blade ?? 1, spear: has.includes('spear') ? f.spear ?? 1 : 0, chain: has.includes('chain') ? f.chain ?? 1 : 0 }; }
  get arms(): WeaponId[] { return ORDER.filter(w => this.forms[w] > 0); }
  /** What is in his fist: the sword, while the spear stands in somebody else. */
  get armed(): WeaponId { const w = this.s.player.weapon; return w === 'spear' && this.spear.phase !== 'hand' ? 'blade' : w; }
  /** He wins a weapon, or a further step with one he has. */
  win(weapon: WeaponId, form: number) { if (this.forms[weapon] >= form) return; const first = !this.forms[weapon]; this.forms[weapon] = form; const P = this.s.player; if (first) { P.weapon = weapon; } this.s.emit({ t: 'won', p: { ...P.p }, weapon, form }); }
  /** Back from the dead, or into a scene: everything is in its place. */
  reset() { this.canto.clear(); this.spear.phase = 'hand'; this.spear.in = null; this.chain.phase = 'rest'; this.chain.foe = null; this.going = null; this.nailed = this.hauling = false; if (!this.forms[this.s.player.weapon]) this.s.player.weapon = 'blade'; }

  // --- presses ---------------------------------------------------------------
  /** Which button this blow came from, for the sound of its line. */
  press(heavy: boolean) { this.voice = `${this.armed}:${heavy ? 'strong' : 'strike'}`; }
  /** Guard held, and a strike: what the weapon does at a distance. False: the press means what it always did. */
  far(heavy: boolean, dx: number, dz: number): boolean {
    const s = this.s, P = s.player, w = P.weapon, S = this.spear; if (w === 'blade' || P.state === 'guard' && P.t < F.guard || P.edge > 0) return false; if (s.fight.live().some(e => REACH.has(e.state) && hdist(e.p, P.p) < T.finish.range)) return false;
    if (w === 'spear') {
      if (S.phase === 'out' || S.phase === 'home') return true; // It is in the air: the press is taken, and nothing else begins.
      if (S.phase === 'hand') { if (heavy) return false; this.way = this.line(dx, dz, F.spear.far, true); return this.go('hurl', 'spear:far'); }
      if (heavy && this.forms.spear > 1 && this.follow(S.p, 'spear', S.in)) { this.voice = 'spear:strong'; return true; }
      P.yaw = yawOf(S.p.x - P.p.x, S.p.z - P.p.z); return this.go('recall', 'spear:far');
    }
    if (heavy || this.chain.phase !== 'rest') return false; this.way = this.line(dx, dz, this.throw, false); return this.go('hook', 'chain:far');
  }
  /** Asked for by name: the long cast goes through all of them, and the hook takes more than one. See calling.ts. */
  special(id: 'cast' | 'hook', dx: number, dz: number) { const spear = id === 'cast'; this.way = this.line(dx, dz, spear ? F.spear.far : this.throw, spear); this.long = spear; this.hard = false; this.go(spear ? 'hurl' : 'hook', spear ? 'spear:far' : 'chain:far'); }
  /** The long cast comes home: by itself, or, `hard`, torn back at once. */
  home(hard = false) { this.hard = hard; if (this.spear.phase === 'stuck') this.recall(); }
  private long = false; private hard = false;
  private get throw() { return F.chain.far * (this.arts.has('reach') ? 1.5 : 1); }
  /** The guard has only just come up, or the spear has not yet struck home: a press waits until it can be told what it means. */
  get soon() { const P = this.s.player; return P.state === 'guard' && P.edge <= 0 && P.weapon !== 'blade' && (P.t < F.guard || P.weapon === 'spear' && this.spear.phase === 'out'); }
  private go(id: HeroMoveId, v: Voice) { const P = this.s.player; if (id !== 'recall') P.yaw = yawOf(this.way.x, this.way.z); this.voice = v; this.kept = 0; this.marks = []; this.s.fight.play(id, null); return true; }
  /** Is he holding a throw back? The game slows the world while he does. */
  get aiming() { return this.s.tick - this.keptAt < 2; }
  /** The button is still down when the arm is ready: he waits, and it goes where he looks. False: let it go. */
  hold(down: boolean): boolean {
    const s = this.s, P = s.player, A = P.act, M = F.aim; if (!A || A.id !== 'hurl' && A.id !== 'hook' || A.met || A.t < M.at) return false; const spear = A.id === 'hurl';
    if (!down || this.kept >= M.most) return false; if (!this.kept) s.at('aim'); this.kept += DT; this.keptAt = s.tick; P.t = A.t; P.vel.x *= 0.7; P.vel.z *= 0.7;
    const w = this.way = this.line0 = this.line(0, 0, spear ? F.spear.far : this.throw, spear), to = yawOf(w.x, w.z); P.yaw = turn(P.yaw, to, 14 * DT); const on = s.fight.live().filter(e => e.state !== 'held' && e.state !== 'fall').map(e => { const x = e.p.x - P.p.x, z = e.p.z - P.p.z, f = Math.hypot(w.x, w.z) || 1; return { e, l: (x * w.x + z * w.z) / f, off: Math.abs(x * w.z - z * w.x) / f }; }).filter(q => q.l > 0 && q.l < (spear ? F.spear.far : this.throw) && q.off < T.enemy[q.e.spawn.kind].r + (spear ? F.spear.r : F.chain.r) && s.world.ray({ ...P.p, y: P.p.y + F.high }, { ...q.e.p, y: q.e.p.y + 1.1 }) >= 1).sort((a, b) => a.l - b.l);
    const end = spear ? on.findIndex(q => !q.e.common) : 0; this.marks = (end < 0 ? on : on.slice(0, end + 1)).map(q => q.e.id); return true;
  }
  /** Where to send it. `through`: along the line that meets most of them; otherwise at the one he means. */
  private line(dx: number, dz: number, far: number, through: boolean): V3 {
    const s = this.s, P = s.player, held = s.fight.foe(P.lock), look = dx || dz ? { x: dx, z: dz } : fwd(s.gaze), at = { x: P.p.x, y: P.p.y + F.high, z: P.p.z }; let best: V3 = { x: look.x, y: 0, z: look.z }, bs = -Infinity;
    const seen = s.fight.live().filter(e => e.state !== 'held' && e.state !== 'idle' || e === held).map(e => { const x = e.p.x - at.x, y = e.p.y + 1.1 - at.y, z = e.p.z - at.z, d = Math.hypot(x, z) || 1; return { e, d, x: x / d, y: y / d, z: z / d }; }).filter(q => q.d < far && q.d > 0.4 && Math.abs(q.y) < 1);
    for (const q of seen) {
      const c = q.x * look.x + q.z * look.z; if (q.e !== held && c < F.cone) continue; if (s.world.ray(at, { x: q.e.p.x, y: q.e.p.y + 1.1, z: q.e.p.z }) < 1) continue;
      const n = through ? seen.filter(o => { const l = (o.x * q.x + o.z * q.z) * o.d; return l > 0 && Math.abs(o.x * q.z - o.z * q.x) * o.d < 0.75; }).length : 0, k = (c - 1) * 14 + Math.min(n, 9) * 0.35 - q.d * (through ? 0.02 : 0.08) + (q.e === held ? 99 : 0) + (q.e.common ? 0 : 0.5); if (k > bs) { bs = k; best = { x: q.x, y: q.y, z: q.z }; }
    }
    const l = Math.hypot(best.x, best.y, best.z); return { x: best.x / l, y: best.y / l, z: best.z / l };
  }
  /** The moment in a move when the hand opens, or closes. */
  let(id: HeroMoveId) {
    const s = this.s, P = s.player, at = { x: P.p.x + this.way.x * 0.6, y: P.p.y + F.high, z: P.p.z + this.way.z * 0.6 }, S = this.spear, C = this.chain; if (P.act) P.act.met = true;
    if (id === 'hurl' && S.phase === 'hand') { if (s.calling.going?.id !== 'cast') this.long = this.hard = false; Object.assign(S, { phase: 'out', p: at, dir: { ...this.way }, far: 0, t: 0, in: null, met: [], wounded: 0 }); this.say('thrown'); }
    if (id === 'recall' && S.phase === 'stuck') this.recall();
    this.flung = -9; if (id === 'hook' && C.phase === 'rest') { Object.assign(C, { phase: 'out', p: at, dir: { ...this.way }, far: 0, t: 0, foe: null, draws: false }); }
  }
  private recall() { const S = this.spear, e = this.s.fight.foe(S.in); S.phase = 'home'; S.t = 0; S.met = []; S.in = null; this.told = null; this.say('called'); if (e) { S.met.push(e.id); this.bite(e, this.back, 'recall', this.toward(S.p)); } }
  private get back() { return this.hard ? TORN : this.arts.has('homeward') ? HARD : HOME; }
  private say(phase: 'thrown' | 'stuck' | 'called' | 'caught') { this.s.emit({ t: 'spear', p: { ...this.spear.p }, phase, in: this.spear.in ?? undefined }); }
  private away(p: V3) { const f = this.toward(p); return { x: -f.x, z: -f.z }; }
  private toward(p: V3) { const P = this.s.player.p, d = hdist(p, P) || 1; return { x: (P.x - p.x) / d, z: (P.z - p.z) / d }; }
  /** It goes through someone. He is held still for a moment by it, but never long. */
  private bite(e: Enemy, h: Hit, move: HeroMoveId, f: { x: number; z: number }) { const P = this.s.player, was = P.still; this.s.fight.strike(e, h, move, f); P.still = Math.min(Math.max(was, 3), P.still); }

  /** To where it stands, too fast to be touched. Never over a gap: there must be floor all the way. */
  private follow(to: V3, why: 'spear' | 'chain', foe: string | null): boolean { if (!this.dart(to, foe)) return false; this.going = why; return true; }
  /** To a man's face, faster than he can turn. */
  rush(e: Enemy): boolean { return this.dart(e.p, e.id, 0.09); }
  private dart(to: V3, foe: string | null, least = 0.16): boolean {
    const s = this.s, P = s.player, e = s.fight.foe(foe), d0 = hdist(to, P.p), f = { x: (to.x - P.p.x) / (d0 || 1), z: (to.z - P.p.z) / (d0 || 1) }, d = d0 - (e ? T.enemy[e.spawn.kind].r + T.stand : 0.5); if (d < 0.8) return false; let y = P.p.y;
    if (s.world.ray({ ...P.p, y: P.p.y + 1.2 }, { x: P.p.x + f.x * d, y: P.p.y + 1.2, z: P.p.z + f.z * d }) < 1) return false;
    for (let l = 0.4; ; l = Math.min(d, l + 0.4)) { const g = s.world.ground(P.p.x + f.x * l, P.p.z + f.z * l, y + 0.7, 0.05); if (!g || Math.abs(g.y - y) > 0.7) return false; y = g.y; if (l >= d) break; }
    const end = { x: P.p.x + f.x * d, y, z: P.p.z + f.z * d }; if (!s.clear(end)) return false; P.act = null; P.pain = null; P.yaw = yawOf(f.x, f.z); P.move = { kind: 'pursue', from: { ...P.p }, to: end, dur: Math.max(least, d / F.follow), arc: Math.min(1.1, d * 0.09), on: s.world.ground(end.x, end.z, y + 0.1, 0.05)?.s ?? null }; s.set('move'); s.at('pursue'); return true;
  }

  /** Up in the air the hook takes the next one, and they are drawn together; then it lets go. */
  haul(e: Enemy) { const C = this.chain; this.hauling = true; Object.assign(C, { phase: 'taut', t: 0, foe: e.id, draws: true, p: { x: e.p.x, y: e.p.y + 1.1, z: e.p.z } }); this.s.emit({ t: 'hooked', p: { ...C.p }, target: e.id, draws: false }); this.sing('chain:far'); }
  private hauling = false;
  /** Driven through him from above: it goes down with him and stands there, and Dante comes down to it. */
  nail(e: Enemy) { const S = this.spear; if (S.phase !== 'hand') return; Object.assign(S, { phase: 'stuck', p: { x: e.p.x, y: e.p.y + 1.15, z: e.p.z }, dir: { x: 0, y: -1, z: 0 }, far: 0, t: 0, in: e.id, met: [e.id], wounded: 1 }); this.nailed = true; this.say('stuck'); }
  private nailed = false;

  // --- once a tick -------------------------------------------------------------
  step() {
    const s = this.s, P = s.player, S = this.spear; if (P.state === 'dead') { this.reset(); return; }
    if (this.nailed && P.state !== 'air') { this.nailed = false; if (S.phase === 'stuck') { if (hdist(S.p, P.p) < 3.5) { S.phase = 'hand'; S.in = null; this.say('caught'); } else this.recall(); } }
    this.fly(); this.cast(); this.listen(); for (const v of P.state === 'finish' || P.state === 'move' ? [] : this.canto.tick(DT)) this.verse(v);
    if (this.going && P.state !== 'move') { const w = this.going; this.going = null; if (P.state === 'ground') { if (w === 'spear') { S.phase = 'hand'; S.in = null; this.say('caught'); } else { this.chain.phase = 'home'; this.chain.t = 0; } this.voice = w === 'spear' ? 'spear:strong' : 'chain:far'; s.fight.play('plunge', null); } }
  }
  private fly() {
    const s = this.s, S = this.spear, P = s.player; if (S.phase === 'hand') return; S.t += DT;
    if (S.phase === 'stuck') { const e = S.in ? s.fight.foe(S.in) : undefined; if (e) S.p = { x: e.p.x, y: e.p.y + 1.15, z: e.p.z }; else if (S.in) S.in = null; if (hdist(S.p, P.p) > F.spear.leash || S.t > 20 || S.p.y < s.level.killY) this.recall(); return; }
    const was = { ...S.p }, home = S.phase === 'home', hand = { x: P.p.x, y: P.p.y + F.high, z: P.p.z }, v = (home ? F.spear.back : F.spear.v) * DT;
    if (home) { const x = hand.x - S.p.x, y = hand.y - S.p.y, z = hand.z - S.p.z, l = Math.hypot(x, y, z); S.dir = { x: x / (l || 1), y: y / (l || 1), z: z / (l || 1) }; if (l <= v + 0.5) { S.phase = 'hand'; const n = Math.min(F.spear.heal * 3, S.wounded * F.spear.heal) * (this.arts.has('boon') ? 2 : 1); if (n) { P.hp = Math.min(T.hp, P.hp + n); } this.say('caught'); return; } }
    S.p = { x: S.p.x + S.dir.x * v, y: S.p.y + S.dir.y * v, z: S.p.z + S.dir.z * v }; S.far += v; const f = { x: S.dir.x, z: S.dir.z };
    for (const e of this.met(was, S.p, F.spear.r, S.met)) {
      S.met.push(e.id); this.bite(e, home ? this.back : this.kept >= F.aim.full ? AIMED : this.long ? HARD : OUT, home ? 'recall' : 'hurl', f); if (home) continue; S.wounded++;
      if (this.long ? this.next(e, f, true) : e.common || e.state === 'dead' || this.forms.spear > 2 && e.spawn.kind !== 'brute' && this.next(e, f)) continue; S.phase = 'stuck'; S.in = s.fight.foe(e.id) ? e.id : null; S.t = 0; S.p = { x: e.p.x, y: e.p.y + 1.15, z: e.p.z }; this.say('stuck'); if (this.arts.has('nailed') && e.spawn.kind !== 'brute') s.fight.smite(e, { dmg: 0, poise: F.spear.poise, react: 'down', push: 1 }, f); return;
    }
    if (home) return; const k = s.world.ray(was, S.p); if (k < 1) { S.p = { x: was.x + (S.p.x - was.x) * k, y: was.y + (S.p.y - was.y) * k, z: was.z + (S.p.z - was.z) * k }; S.phase = 'stuck'; S.t = 0; this.say('stuck'); return; }
    if (S.far > F.spear.dip) { S.dir.y -= F.spear.fall * DT; } if (S.far > F.spear.far * 1.6 || S.p.y < s.level.killY) this.recall();
  }
  /** From the third step it goes through a great one too, if another stands behind him: it stops in the last. */
  private next(e: Enemy, f: { x: number; z: number }, any = false) { return this.s.fight.live().some(o => { if (o.common && !any || o === e || this.spear.met.includes(o.id) || o.state === 'held' || o.state === 'fall') return false; const x = o.p.x - e.p.x, z = o.p.z - e.p.z, l = x * f.x + z * f.z; return l > 0 && l < 8 && Math.abs(x * f.z - z * f.x) < 0.7; }); }
  /** Whom a thing meets between two places. */
  private met(a: V3, b: V3, r: number, but: readonly string[]) {
    const x = b.x - a.x, z = b.z - a.z, q = x * x + z * z || 1e-6; return this.s.fight.live().filter(e => { if (but.includes(e.id) || e.state === 'held' || e.state === 'fall') return false; const u = clamp(((e.p.x - a.x) * x + (e.p.z - a.z) * z) / q, 0, 1), y = a.y + (b.y - a.y) * u - e.p.y; return Math.hypot(a.x + x * u - e.p.x, a.z + z * u - e.p.z) < T.enemy[e.spawn.kind].r + r && y > -0.2 && y < (e.spawn.kind === 'hound' ? 1.5 : e.spawn.kind === 'brute' ? 2.8 : 2); }).sort((p, o) => hdist(p.p, a) - hdist(o.p, a));
  }
  private cast() {
    const s = this.s, C = this.chain, P = s.player; if (C.phase === 'rest') return; C.t += DT;
    if (C.phase === 'home') { if (C.t > F.chain.gather) { C.phase = 'rest'; C.foe = null; } return; }
    if (this.hauling && (C.phase !== 'taut' || !P.sky || P.sky.go === null)) { this.hauling = false; if (C.phase === 'taut') { C.phase = 'home'; C.t = 0; return; } }
    if (C.phase === 'taut') { const e = s.enemies.find(q => q.id === C.foe); if (e) C.p = { x: e.p.x, y: e.p.y + 1.1, z: e.p.z }; if (!e || C.t > (C.draws ? 1.2 : F.chain.hold) || !C.draws && hdist(e.p, P.p) < 1.7) { if (e && !C.draws && this.arts.has('serpent') && e.state !== 'dead') s.fight.smite(e, { dmg: F.chain.dmg, poise: F.chain.poise, react: 'down', push: 0 }, this.toward(e.p)); C.phase = 'home'; C.t = 0; } return; }
    const was = { ...C.p }, v = F.chain.v * DT; C.p = { x: C.p.x + C.dir.x * v, y: C.p.y + C.dir.y * v, z: C.p.z + C.dir.z * v }; C.far += v; const e = this.met(was, C.p, F.chain.r, [])[0];
    if (!e) { if (C.far > this.throw || s.world.ray(was, C.p) < 1) { C.phase = 'home'; C.t = 0; } return; }
    C.phase = 'taut'; C.t = 0; C.foe = e.id; C.draws = e.spawn.kind === 'brute'; C.p = { x: e.p.x, y: e.p.y + 1.1, z: e.p.z }; s.emit({ t: 'hooked', p: { ...C.p }, target: e.id, draws: C.draws }); this.sing('chain:far'); if (this.arts.has('unquiet')) s.arsenal.cling(e.id, 'fire', 1);
    if (C.draws) { s.fight.smite(e, { dmg: F.chain.dmg, poise: F.chain.poise, react: 'stagger', push: 0 }, this.away(e.p)); if (!this.follow(e.p, 'chain', e.id)) { C.phase = 'home'; C.t = 0; } return; }
    // From the third step it has three hooks: whoever stands beside him comes too.
    let side = 0; for (const [k, o] of [e, ...this.forms.chain > 2 ? s.fight.live().filter(q => q !== e && q.common && !['held', 'fall', 'idle'].includes(q.state) && hdist(q.p, e.p) < 2.4).sort((a, b) => hdist(a.p, e.p) - hdist(b.p, e.p)).slice(0, 2) : []].entries()) { /* Those that come with him are not drawn into him: each has a place of his own at Dante's feet. */ const d = this.away(o.p), a = k ? (side = side ? -side : (o.p.x - e.p.x) * d.z - (o.p.z - e.p.z) * d.x > 0 ? -1 : 1) * 1.15 : 0, x = o.p.x - P.p.x + d.z * a, z = o.p.z - P.p.z - d.x * a, l = Math.hypot(x, z) || 1; s.fight.smite(o, { dmg: F.chain.dmg, poise: F.chain.poise, react: 'stagger', push: -this.throw }, { x: x / l, z: z / l }); }
  }

  /** From the second step the chain has been through the fire, and whoever its circles touch may take it from there. */
  burns(e: Enemy, move: string) { if (this.forms.chain > 1 && (move === 'ring3' || move === 'mill' || move === 'peel' || move === 'crash') && e.state !== 'dead') this.s.arsenal.cling(e.id, 'fire', F.chain.fire); }
  // --- the measure -------------------------------------------------------------
  /** Reads the tick's own events: which blow has landed, and whether he was hurt. */
  private listen() {
    if (this.forms.blade < 2) return; const s = this.s, P = s.player;
    for (const e of s.events.slice()) {
      if (e.t === 'cast' && e.how !== 'burst') this.flung = s.time; else if (e.t === 'parry' && this.arts.has('answer') && this.canto.want) this.sing(VOICES.find(v => fits(this.canto.want, v))!); else if (e.t === 'hurt' && e.by && !this.arts.has('upright')) for (const v of this.canto.wound()) this.verse(v);
      else if (e.t === 'hit' && e.blocked !== true || e.t === 'kill') {
        const m = e.move; if (m === 'cast') { if (s.time - this.flung < F.hand) { this.flung = -9; this.sing('hand'); } continue; }
        if (!m || m === 'arrow' || m === 'takedown' || m === 'brute' || m === 'slam' || m === 'ledge' || m === 'burn') continue;
        const key: unknown = m === 'hurl' || m === 'recall' ? this.spear.met : m === 'finish' ? P.fin ?? this.told : P.act; if (!key || key === this.told) continue; this.told = key; this.sing(m === 'hurl' || m === 'recall' ? 'spear:far' : this.voice);
      }
    }
  }
  private sing(v: Voice) { if (this.forms.blade < 2) return; for (const e of this.canto.say(v, T.canto.hold * (this.arts.has('style') ? 1.5 : 1))) this.verse(e, v); }
  private verse(e: Verse, voice?: Voice) {
    const s = this.s, P = s.player, C = T.canto; if (e.kind === 'broken') { s.emit({ t: 'verse', p: { ...P.p }, kind: 'broken', n: e.n, was: e.was, voice, voices: 0, r: 0 }); return; }
    if (e.kind === 'canto' && this.forms.blade < 3) e = { ...e, kind: 'line' }; const k = Math.ceil(e.n / 3), r = e.kind === 'tercet' ? C.r[k - 1] : e.kind === 'canto' ? C.whole : 0; s.emit({ t: 'verse', p: { ...P.p }, kind: e.kind, n: e.n, was: e.n - 1, voice, voices: e.voices, r }); if (!r) return;
    const all = e.kind === 'canto', dmg = all ? C.end * e.voices : C.dmg * e.voices; s.arsenal.grace.have = Math.min(100, s.arsenal.grace.have + (all ? 9 : 3)); if (all) P.hp = Math.min(T.hp, P.hp + C.heal);
    for (const o of s.fight.live()) { const d = hdist(o.p, P.p); if (o.state === 'held' || o.state === 'idle' || o.state === 'kneel' || d > r + T.enemy[o.spawn.kind].r || Math.abs(o.p.y - P.p.y) > 2 || s.world.ray({ ...P.p, y: P.p.y + 1.2 }, { ...o.p, y: o.p.y + 1.2 }) < 1) continue; /* Whoever stands open to him stays open: the verse must not take back what a parry won. */ const open = !all && o.state === 'stagger' ? o.t : 0; s.fight.smite(o, { dmg, poise: C.poise * k, react: all ? 'down' : 'stagger', push: all ? 4 : 1.2 }, { x: (o.p.x - P.p.x) / (d || 1), z: (o.p.z - P.p.z) / (d || 1) }); if (open > 0 && o.hp > 0 && o.poise > 0) { o.state = 'stagger'; o.t = Math.max(open, o.t); } }
  }
  hash() { const S = this.spear, C = this.chain; return this.canto.lines.length || S.phase !== 'hand' || C.phase !== 'rest' ? [this.canto.lines.length, this.canto.t, S.p.x, S.p.z, C.p.x, C.p.z] : []; }
}
