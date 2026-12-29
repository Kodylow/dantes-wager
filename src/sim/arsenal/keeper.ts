import { Arsenal, GUISES, POWERS, WEAPONS, foeOf, type Keeper } from './index.ts';
import type { Cast, CastMove, Element, PowerId, Status, WeaponId } from './types.ts';
import type { GuiseId } from './guises.ts';
import type { Target } from './casts.ts';
import type { Enemy, Sim } from '../sim.ts';
import type { V3 } from '../types.ts';
import { angDiff, DT, fwd, hdist, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { foeMoves } from '../combat/moves.ts';

/** What a level lets him carry. Without it he has the blade, and asks for nothing. */
export interface Gifts { powers?: readonly PowerId[]; weapons?: readonly WeaponId[]; /** Grace to begin with. */ grace?: number }

const worn = new Map<GuiseId, Record<string, CastMove>>();
/** The moves of this foe: its kind's, and the one its circle lends it. */
export function movesOf(e: Enemy): Record<string, CastMove> {
  const g = e.spawn.guise, M = foeMoves(e.spawn.kind) as Record<string, CastMove>; if (!g) return M;
  let m = worn.get(g); if (!m) worn.set(g, m = { ...M, [g]: GUISES[g].move }); return m;
}
/** The arsenal, joined to the fight: who can be reached, what reaching them does, and what a body in this state may still do. The sim calls it; it changes health and reactions only through the fight's own doors. */
export class Rites implements Keeper {
  world; rand: () => number; arsenal: Arsenal; private s: Sim;
  constructor(s: Sim) {
    this.s = s; this.world = s.world; this.rand = () => s.rand(); this.arsenal = new Arsenal(this, s.level.wells);
    const g = s.level.gifts; if (g?.grace) this.arsenal.grace.have = g.grace;
  }
  // --- what the arsenal asks of the sim ----------------------------------------
  targets(): readonly Target[] {
    const s = this.s, P = s.player, out: Target[] = []; if (P.state !== 'dead') out.push({ id: 'hero', hero: true, p: P.p, r: T.radius, h: T.height, safe: s.untouchable });
    for (const e of s.enemies) if (e.state !== 'dead' && e.state !== 'dormant') out.push({ id: e.id, hero: false, p: e.p, r: T.enemy[e.spawn.kind].r, h: e.spawn.kind === 'hound' ? 1 : e.spawn.kind === 'brute' ? 2.6 : 1.9, safe: e.state === 'held' });
    return out;
  }
  private foe(id: string) { return this.s.enemies.find(e => e.id === id && e.state !== 'dead' && e.state !== 'dormant'); }
  struck(target: string, c: Cast, by: string, dir: V3, beat: boolean, power: string): boolean | 'home' {
    const s = this.s, P = s.player;
    if (target !== 'hero') {
      const e = this.foe(target); if (!e) return false; const k = this.nature(target, c.element); if (k <= 0) return false;
      if (beat) { if (c.dmg) s.fight.wear(e, c.dmg * k, c.poise * k); return true; }
      // Light asked for as the blow falls opens whoever is striking, as a parry does.
      const m = e.act && movesOf(e)[e.act.id], next = m?.hits[e.act!.n]?.from ?? m?.casts?.[e.act!.c ?? 0]?.at, opens = !!(POWERS as Record<string, { opens?: boolean }>)[power]?.opens && next !== undefined && next - e.act!.t < 0.5;
      s.fight.smite(e, { dmg: c.dmg * k, poise: c.poise * k, react: opens ? 'stagger' : c.react, push: c.push, opens }, dir, 'cast'); return this.foe(target) !== undefined;
    }
    if (beat) { if (c.dmg) this.sear(c.dmg, by, c.element); return true; }
    const from = { x: P.p.x - dir.x, y: P.p.y, z: P.p.z - dir.z }, bolt = c.shape.kind === 'bolt', face = Math.abs(angDiff(yawOf(-dir.x, -dir.z), P.yaw)) < T.block.arc;
    // A thrown thing can be parried like a blow, and goes home.
    if (bolt && P.state === 'parry' && P.t <= s.parryWindow) { s.parried(from); this.arsenal.casts.let(c, power, 'hero', P.p, yawOf(-dir.x, -dir.z)); return 'home'; }
    if (bolt && face && P.state === 'guard') { P.guard -= c.poise; P.sinceGuard = 0; s.bruise(c.dmg * T.block.chip, by); s.emit({ t: 'clash', p: { ...P.p }, by, way: 'thrust' }); return false; }
    return s.hurt(c.dmg, from, 'blow', by, { react: c.react, way: 'thrust', push: c.push, stop: 3 });
  }
  /** Small, steady harm: it does not stagger, and it does not wait its turn. */
  private sear(dmg: number, by: string, e: Element) {
    const s = this.s, P = s.player; if (P.state === 'dead' || s.untouchable) return; dmg = Math.min(P.hp, dmg * s.ease); P.hp -= dmg; P.sinceHurt = 0;
    if (this.beat <= 0) { this.beat = 0.4; s.emit(e === 'fire' ? { t: 'burn', p: { ...P.p } } : { t: 'hurt', p: { ...P.p }, by, dmg }); } if (P.hp <= 0) s.kill(e === 'fire' ? 'burn' : 'blow');
  }
  private beat = 0;
  ail(target: string, dmg: number, kind: Status) { if (target === 'hero') this.sear(dmg, '', kind === 'burning' ? 'fire' : 'ice'); else { const e = this.foe(target); if (e && e.state !== 'held') this.s.fight.wear(e, dmg, 0); } }
  holds(by: string) { const e = this.foe(by); return e?.act && movesOf(e)[e.act.id]?.casts?.some(c => c.cast.shape.kind === 'beam') ? { p: e.p, aim: this.s.player.p } : null; }
  nature(target: string, element: Element) {
    if (target === 'hero') return 1; const e = this.foe(target); if (!e) return 1; const g = e.spawn.guise && GUISES[e.spawn.guise].takes[element]; return g ?? foeOf(e.spawn.kind)?.takes[element] ?? (e.spawn.kind === 'brute' && element === 'earth' ? 0.5 : 1);
  }
  // --- what the fight asks of the arsenal ----------------------------------------
  /** The hero's move for this press, with the weapon in his hand. */
  move(slot: 'light' | 'heavy' | 'dash' | 'turn', plain: string) { return WEAPONS[this.s.player.weapon].moves[slot] ?? plain; }
  /** A blow of the hero's has bitten. */
  bit(e: Enemy, move: string, wound: number | undefined, react: string) {
    const A = this.arsenal, s = this.s, edge = A.edge; if (edge) A.cling(e.id, edge.element, edge.charge);
    if (wound && A.of(e.id).wound()) { s.player.hp = Math.min(T.hp, s.player.hp + wound); s.emit({ t: 'healed', p: { ...e.p }, target: e.id, hp: wound, move }); }
    if (react !== 'turned' && react !== 'flinch') { const x = A.shatter(e.id); if (x) { s.emit({ t: 'shatter', p: { ...e.p }, target: e.id }); return x; } } return null;
  }
  /** A foe's blow has bitten him: what it carried goes with it. */
  bitten(e: Enemy, m: CastMove) { const g = e.spawn.guise && GUISES[e.spawn.guise]; if (m.element && m.charge) this.arsenal.cling('hero', m.element, m.charge); else if (g && g.charge) this.arsenal.cling('hero', g.element, g.charge); }
  /** A foe lets go what its move has ready. */
  let(e: Enemy, c: Cast, id: string) { const P = this.s.player; this.arsenal.foe(c, id, e.id, e.p, e.yaw, { x: P.p.x + P.vel.x * 0.4, y: P.p.y, z: P.p.z + P.vel.z * 0.4 }); }
  /** May this foe take a turn? The dazzled and the frozen do not. */
  able(e: Enemy) { const a = this.arsenal.ails.get(e.id); return !a || !a.has('dazzled') && !a.has('frozen') && !a.has('dread'); }
  pace(e: Enemy) { return this.arsenal.slow(e.id) * (e.spawn.guise ? GUISES[e.spawn.guise].speed : 1); }
  /** A foe's great blow meets a raised wall. */
  batter(e: Enemy, reach: number, poise: number) { for (const o of [...this.arsenal.live]) if (o.solid && o.hero && hdist(o.p, e.p) < reach + o.r && poise >= T.guard.breaks) this.arsenal.casts.batter(o.solid, poise); }
  /** The Cherub has already answered this. */
  refutes(e: Enemy, move: string, last: string | null) { const f = foeOf(e.spawn.kind); return !!f && Arsenal.answers(f, move, last); }
  // --- prayer ----------------------------------------------------------------
  private was = 0; private want = 0; private wait = 0; private armed = false;
  /** Read the hand that asks. A press is remembered for a moment, as every press is. */
  press(ask: number, swap: boolean) {
    const s = this.s, have = s.level.gifts?.powers ?? []; this.wait -= DT; this.beat -= DT; if (ask && ask !== this.was) { this.want = ask; this.wait = T.buffer; } this.was = ask;
    const arms = this.weapons; if (swap && !this.armed && arms.length > 1) { s.player.weapon = arms[(arms.indexOf(s.player.weapon) + 1) % arms.length]; s.emit({ t: 'arm', p: { ...s.player.p }, weapon: s.player.weapon }); } this.armed = swap;
    return this.wait > 0 ? have[this.want - 1] ?? null : null;
  }
  get weapons(): WeaponId[] { return ['blade', ...(this.s.level.gifts?.weapons ?? []).filter(w => w !== 'blade')]; }
  /** Begin to ask. */
  ask(id: PowerId) {
    const s = this.s, P = s.player; this.wait = 0; const answer = this.arsenal.ask(id, s.band); s.emit({ t: 'ask', p: { ...P.p }, power: id, answer }); if (answer !== 'given') return false;
    P.act = null; P.pain = null; P.ask = { id, t: 0, let: false }; const e = s.fight.foe(P.lock) ?? s.fight.target(0, 0, 9); if (e) P.yaw = yawOf(e.p.x - P.p.x, e.p.z - P.p.z); s.set('ask'); return true;
  }
  /** One tick of asking. */
  asking() {
    const s = this.s, P = s.player, A = P.ask; if (!A) { s.set('ground'); return; } const W = POWERS[A.id]; A.t += DT; P.vel.x *= 0.8; P.vel.z *= 0.8;
    if (!A.let && A.t >= W.at) { A.let = true; this.arsenal.release(A.id, P.p, P.yaw); } if (A.t >= W.dur) { P.ask = null; s.set('ground'); }
  }
  gain(what: 'parry' | 'evade' | 'spare') { this.arsenal.grace.gain(what, this.arsenal.of('hero').has('dread')); }
  /** Once a tick, after everyone has moved. */
  step() {
    const s = this.s, P = s.player, A = this.arsenal; if (P.state === 'dodge') A.casts.stamp(P.p, 0.35);
    A.step(); for (const e of A.drain()) s.emit(e);
    // Fire catches in what is dry, and water puts it out.
    if (s.ground.patches.length) for (const o of A.live) { const k = o.cast.shape.kind, e = o.cast.element; if (e !== 'fire' && e !== 'water' || k !== 'field' && k !== 'wave') continue; const f = fwd(o.yaw), m = k === 'wave' ? o.t * (o.cast.shape as { speed: number }).speed : 0, at = { x: o.p.x + f.x * m, y: o.p.y, z: o.p.z + f.z * m }; if (e === 'fire') s.ground.ignite(at, o.r); else s.ground.douse(at, o.r); }
  }
  /** Numbers for the replay fingerprint. */
  hash() { const A = this.arsenal; return A.live.length || A.grace.have ? [A.grace.have, ...A.live.flatMap(o => [o.p.x, o.p.z, o.r])] : []; }
}
