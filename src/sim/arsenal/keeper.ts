import type { WayId } from '../ways.ts';
import { Arsenal, GUISES, POWERS, WEAPONS, foeOf, type Keeper } from './index.ts';
import type { Cast, CastMove, Element, PowerId, Status, WeaponId } from './types.ts';
import type { Target } from './casts.ts';
import type { Enemy, Sim } from '../sim.ts';
import type { SpecialId } from '../warrior/specials.ts';
import type { V3 } from '../types.ts';
import type { HeroMoveId, Way } from '../combat/moves.ts';
import { DOOM, Dooms, type DoomKind } from './doom.ts';
import { moved, sinOf } from './sins.ts';
import { TURN, Turners } from './turners.ts';
import { Sent, SENT, type SentCue } from './sent.ts';
import type { Answer } from '../combat/fight.ts';
import { GIVES, H, type Give, type Held, type Reach } from './take.ts';
import { M as MATTER, type MatterEvent } from '../elements/matter.ts';
import { angDiff, clamp, DT, fwd, hdist, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { BREED_MOVES } from '../breeds/moves.ts';
import { foeMoves } from '../combat/moves.ts';

/** The elements that are loose matter in the world (`sim/elements/matter.ts`). Wind, light and dark are not: they stay casts. */
const LOOSE: Partial<Record<Element, 'fire' | 'water' | 'ice' | 'earth'>> = { fire: 'fire', water: 'water', ice: 'ice', earth: 'earth' };
/** What a foe itself is made of or throws. */
const own = (e: Enemy): Element | undefined => e.rival?.element ?? (e.spawn.guise ? GUISES[e.spawn.guise].element : e.spawn.kind === 'ember' ? 'fire' : e.spawn.kind === 'cherub' ? 'dark' : undefined);
const SPEED = { fire: 19, water: 16, ice: 22, earth: 15 } as const;
/** An empty hand passes through the air. It hurts nobody: what it moves does. */
const BREATH: Cast = { element: 'wind', shape: { kind: 'wave', speed: 20, from: 1.4, to: 3.4, len: 5 }, dmg: 0, poise: 6, react: 'turned', push: 1.6, charge: 0.2, meets: { fire: 'back', dark: 'back', ice: 'back', earth: 'back' } };

/** What a level lets him carry. Without it he has the blade, and asks for nothing. */
export interface Gifts { powers?: readonly PowerId[]; /** In what order his four keys fill, until he chooses. */ slots?: readonly SpecialId[]; weapons?: readonly WeaponId[]; /** How far he has come with each, 1 to 3. The sword is his from the start. */ forms?: Partial<Record<WeaponId, number>>; /** The ways he can move. */ ways?: readonly WayId[]; /** Grace to begin with. */ grace?: number; /** Which wrath answers where nothing is near: the wind, unless it says. False: none here. */ wrath?: DoomKind | false }

const worn = new Map<string, Record<string, CastMove>>();
/** The moves of this foe: its kind's, and the one its circle lends it. */
export function movesOf(e: Enemy): Record<string, CastMove> {
  if (e.rival) return e.rival.moves;
  const g = e.spawn.guise, b = e.spawn.breed, M = foeMoves(e.spawn.kind) as Record<string, CastMove>; if (e.spawn.kind !== 'umbra' && !b) return M;
  const key = `${e.spawn.kind} ${g} ${b}`; let m = worn.get(key); if (!m) worn.set(key, m = e.spawn.kind !== 'umbra' ? { ...M, ...BREED_MOVES[b!] } : { ...b && BREED_MOVES[b], ...M, turn: TURN, ...g && { [g]: GUISES[g].move } }); return m;
}
/** The arsenal, joined to the fight: who can be reached, what reaching them does, and what a body in this state may still do. The sim calls it; it changes health and reactions only through the fight's own doors. */
export class Rites implements Keeper {
  world; rand: () => number; arsenal: Arsenal; readonly dooms: Dooms; readonly turners: Turners; /** The one sent, where he walks through a fight. */ readonly sent: Sent | null; private s: Sim;
  constructor(s: Sim) {
    this.s = s; this.world = s.world; this.rand = () => s.rand(); this.arsenal = new Arsenal(this, s.level.wells);
    s.fight.virtue = (e, how) => this.virtue(e, how); const g = s.level.gifts; this.dooms = new Dooms(s); this.turners = new Turners(s); this.sent = s.level.sent ? new Sent(s.level.sent) : null; if (g?.grace !== undefined) this.arsenal.grace.have = g.grace; else if (g?.wrath !== false) this.arsenal.grace.have = DOOM.start;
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
      const e = this.foe(target); if (!e || by === 'hero' && c.shape.kind === 'bolt' && s.breeds.seers.foresees(e, dir.x, dir.z)) return false; const k = this.nature(target, c.element); if (k <= 0) return false;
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
    if (target === 'hero') return 1; const e = this.foe(target); if (!e) return 1; const g = e.spawn.guise && GUISES[e.spawn.guise].takes[element]; return e.rival?.takes[element] ?? g ?? foeOf(e.spawn.kind)?.takes[element] ?? (e.spawn.kind === 'brute' && element === 'earth' ? 0.5 : 1);
  }
  // --- the sentence: each sin has its answer -------------------------------------
  private said = new Map<string, { n: number; t: number }>();
  /** Was this an answer to its sin, and enough of them? A right one takes a share of its poise; the last opens it. */
  private virtue(e: Enemy, how: Answer) {
    const S = sinOf(e.spawn); if (!S || !S.by.includes(how)) return false; let q = this.said.get(e.id); if (!q) this.said.set(e.id, q = { n: 0, t: -9 }); if (this.s.time - q.t < 0.6) return false;
    q.n++; q.t = this.s.time; const done = q.n >= S.need; this.s.emit({ t: 'answered', p: { ...e.p }, target: e.id, sin: S.id, by: how, left: S.need - q.n }); if (done) { q.n = 0; this.arsenal.grace.gain('parry', this.arsenal.of('hero').has('dread')); } else e.poise = Math.max(1, e.poise - T.enemy[e.spawn.kind].poise / S.need); return done;
  }
  /** What he holds, as this foe sees it: something to shy from, something to press in for, or nothing to it. */
  minds(e: Enemy): 'fears' | 'wants' | null {
    if (this.sent?.flees(e.p)) return 'fears';
    const H = this.s.player.hand; if (!H || H.phase !== 'hold' || H.element === 'arrow' || H.element === 'foe') return null; const m = moved(e.spawn); return m.fears.includes(H.element) ? 'fears' : m.wants.includes(H.element) ? 'wants' : null;
  }
  // --- the hand: what grasp.ts takes from and gives to ---------------------------
  /** What could be taken: loose matter and springs first, then the wind and light that only the arsenal knows. */
  reach(p: V3, yaw: number, far: number = H.far): Reach | null {
    const m = this.s.matter.reach(p, yaw, far, undefined, 'hero')[0], a = this.arsenal.reach(p, yaw, far); if (!m) return a;
    if (a && !m.flying && hdist(a.p, p) < hdist(m.p, p)) return a; return { element: m.kind as Held['element'], p: m.p, mass: m.amount, from: String(m.id), flying: m.flying };
  }
  take(p: V3, yaw: number, far: number = H.far, only?: Held['element']): Held | null {
    const M = this.s.matter, r = this.reach(p, yaw, far); if (!r) return null; if (only && r.element !== only) return null; if (r.element === 'wind' || r.element === 'light' || !M.reach(p, yaw, far, undefined, 'hero').length) return this.arsenal.take(p, yaw, far, only);
    const before = M.held('hero')?.m ?? 0; if (!M.draw('hero', p, yaw, far, 1 / DT)) return null; const h = M.held('hero')!, got = h.m - before; if (got < 0.12) { if (!before) M.split('hero', 0, 0, 0, 0); return null; }
    return { element: h.kind as Held['element'], mass: clamp(Math.round(got), 1, H.max), heat: h.kind === 'fire' ? 1 : 0 };
  }
  give(h: Held, how: Give, by: string, p: V3, yaw: number, aim?: V3 | null) {
    const M = this.s.matter, k = LOOSE[h.element], f = fwd(yaw), hot = this.s.player.wrath > 0 ? 1.3 : 1; if (!k) return this.arsenal.give(h, how, by, p, yaw, aim); let b = M.held(by); const sp = SPEED[k] * hot;
    if (how === 'set') { if (!b) { b = M.spawn(k, h.mass, M.palm(p, yaw), undefined, by); b.at = 'held'; } b.m = h.mass; return M.set(by, { x: p.x + f.x * 1.5, y: p.y, z: p.z + f.z * 1.5 }); }
    if (how === 'throw') { if (!b) { b = M.spawn(k, h.mass, M.palm(p, yaw), undefined, by); b.at = 'held'; } b.m = h.mass; return M.throwIt(by, M.aim(k, b.p, aim ? { x: aim.x, y: aim.y + 1, z: aim.z } : { x: p.x + f.x * 13, y: p.y, z: p.z + f.z * 13 }, sp)); }
    if (b) M.split(by, 0, 0, 0, 0); return M.spawn(k, h.mass, { x: p.x + f.x * 0.9, y: p.y + 1.15, z: p.z + f.z * 0.9 }, { x: f.x * sp, y: 1.2, z: f.z * sp }, by);
  }
  fan(p: V3, yaw: number) { this.s.matter.gust(p, yaw, 1, 'hero'); this.arsenal.casts.let(BREATH, 'breath', 'hero', p, yaw); }
  /** A strong blow meets what lies there: ice bursts into splinters. */
  smash(p: V3, yaw: number) { const f = fwd(yaw); this.s.matter.smash({ x: p.x + f.x * 1.4, y: p.y, z: p.z + f.z * 1.4 }, 1.1, 'hero', yaw); }
  /** Stone or ice in the hand takes the blow meant for him. Stone lasts a blow for each measure of it; ice bursts, and the splinters go where the blow came from. */
  ward(e: Enemy, h: { poise: number; way: Way }) {
    const s = this.s, P = s.player, H = P.hand, M = s.matter; if (!H || H.phase !== 'take' && H.phase !== 'hold' || H.element !== 'earth' && H.element !== 'ice') return false;
    const k = H.element, left = k === 'ice' ? 0 : H.size - (h.poise >= T.guard.breaks ? 2 : 1), size = H.size; if (left > 0) H.size = left; else { M.split('hero', 0, 0, 0, 0); P.hand = null; }
    P.still = e.still = 4; s.emit({ t: 'clash', p: { ...P.p }, by: e.id, way: h.way }); if (k === 'ice') this.shards({ x: P.p.x, y: P.p.y + 0.6, z: P.p.z }, 0.3 * size + 0.4, 'hero', yawOf(e.p.x - P.p.x, e.p.z - P.p.z)); s.fight.answer(e, k); return true;
  }
  /** Ice breaks and its splinters fly: all round, or within a fan about `yaw`. */
  shards(p: V3, mass: number, by: string, yaw?: number) {
    const n = 6, near = yaw === undefined ? this.s.fight.live().filter(o => { const d = hdist(o.p, p); return d > 0.3 && d < 4.5; }).map(o => yawOf(o.p.x - p.x, o.p.z - p.z)) : []; // one for each who stands near, the rest anywhere
    for (let i = 0; i < n; i++) { const f = fwd(yaw === undefined ? near[i] ?? (i + this.rand() * 0.5) / n * Math.PI * 2 : yaw + (i / (n - 1) - 0.5) * 1.1), sp = 10 + this.rand() * 4; this.s.matter.spawn('ice', mass / n, { x: p.x + f.x * 0.7, y: p.y + 0.6, z: p.z + f.z * 0.7 }, { x: f.x * sp, y: 1.5 + this.rand() * 1.5, z: f.z * sp }, by); }
  }
  leave(c: Cast, by: string, p: V3) { const k = LOOSE[c.element]; if (!k || c.shape.kind !== 'field') return false; this.s.matter.spawn(k, (c.shape.r / 1.05) ** 2, { x: p.x, y: p.y + 0.1, z: p.z }, undefined, by); return true; }
  private slipped = new Map<string, number>();
  /** Once a tick: what he holds stays in his hand, the rest flies, burns, melts, and meets bodies. */
  private loose() {
    const s = this.s, P = s.player, M = s.matter, H = P.hand, h = M.held('hero'); if (!M.wells.length && !M.bodies.length && !M.courses.length) return;
    if (h) { if (H && (H.phase === 'take' || H.phase === 'hold') && H.element === h.kind) { h.m = H.size; M.carry('hero', P.p, P.yaw); } else M.throwIt('hero', { x: P.vel.x * 0.5, y: -2.5, z: P.vel.z * 0.5 }); }
    M.step(P.state === 'dead' ? undefined : P.p); for (const m of M.drain()) { s.emit({ t: 'matter', p: { ...m.p }, m }); if (m.t === 'hit') this.met(m); else if (m.t === 'set') for (const e of s.fight.live()) if (Math.abs(e.p.y - m.p.y) < 0.6 && hdist(e.p, m.p) < m.r + 0.2) { s.fight.smite(e, { dmg: 4, poise: 30, react: 'flinch', push: 0 }, fwd(e.yaw), 'cast'); this.arsenal.of(e.id).feel('earth', 1); } }
    // Whoever burns sets light to what he runs through.
    if (s.ground.patches.length) for (const [id, a] of this.arsenal.ails) if (a.has('burning')) { const e = this.foe(id); if (e) s.ground.ignite(e.p, 0.4); }
    // Thin ice takes the feet from under whoever runs on it.
    for (const e of s.enemies) if (e.state === 'chase' && e.speed > 2.4 && (this.slipped.get(e.id) ?? -9) < s.time - 4 && M.slick(e.p)) { this.slipped.set(e.id, s.time); const f = fwd(e.yaw); s.fight.smite(e, { dmg: 2, poise: 22, react: 'down', push: 1.2 }, f, 'cast'); }
  }
  /** A loose piece has reached a body. The numbers are those of the throw in take.ts, less for less of it. */
  private met(m: MatterEvent & { t: 'hit' }) {
    if (m.kind === 'steam') return; const s = this.s, k = m.kind, by = m.by ?? '';
    if (m.lingers) { if (m.target === 'hero' && by === 'wrath') return; const hero = m.target === 'hero', d = (hero ? 2 : 3.2) * Math.min(1.4, Math.sqrt(m.mass)); if (hero) this.sear(d, by, k); else { const e = this.foe(m.target), n = this.nature(m.target, k); if (e && n > 0 && e.state !== 'held') s.fight.wear(e, d * n, 4 * n); } this.arsenal.cling(m.target, k, 0.22); return; }
    if (m.speed < 3.5) return; const c = GIVES[k].throw(Math.max(1, m.mass)), q = Math.min(1, m.mass) ** 0.7, cast: Cast = { ...c, dmg: c.dmg * q, poise: c.poise * q, push: c.push * q, react: q < 0.55 ? 'flinch' : c.react };
    if (m.target === 'hero') { const P = s.player, from = { x: P.p.x - m.dir.x, y: P.p.y, z: P.p.z - m.dir.z }; if (P.state === 'parry' && P.t <= s.parryWindow && Math.abs(angDiff(yawOf(-m.dir.x, -m.dir.z), P.yaw)) < T.block.arc) { s.parried(from); this.home(m); return; } }
    if (this.struck(m.target, { ...cast, dmg: m.target === 'hero' ? cast.dmg * 0.7 : cast.dmg }, by, m.dir, false, 'matter')) { this.arsenal.cling(m.target, k, c.charge * q); }
    const e = m.target !== 'hero' && by === 'hero' ? this.foe(m.target) : null; if (e && cast.poise >= 20 && (k === 'earth' || k === 'ice')) { const x = this.arsenal.shatter(e.id); if (x) { s.emit({ t: 'shatter', p: { ...e.p }, target: e.id }); this.shards(e.p, 1.8, 'hero'); s.fight.wear(e, x.dmg, x.poise); } }
    if (m.target !== 'hero' && by === 'hero') { const o = this.foe(m.target); if (o) s.fight.answer(o, k === own(o) ? 'return' : k); if (m.mass >= 1.8) this.splash(m, cast); }
  }
  /** Two measures or more do not stop at the body they meet: fire and water wash over whoever stands with it, ice and stone knock them aside. */
  private splash(m: MatterEvent & { t: 'hit' }, c: Cast) {
    for (const o of [...this.s.fight.live()]) { const x = o.p.x - m.p.x, z = o.p.z - m.p.z, d = Math.hypot(x, z); if (o.id === m.target || o.state === 'held' || o.state === 'kneel' || d > 1 + 0.6 * m.mass || Math.abs(o.p.y - m.p.y) > 2) continue; this.struck(o.id, { ...c, dmg: c.dmg * 0.4, poise: c.poise * 0.6, push: c.push * 0.7, react: 'stagger' }, 'hero', d > 0.1 ? { x: x / d, y: 0, z: z / d } : m.dir, false, 'matter'); this.arsenal.cling(o.id, m.kind as Element, c.charge * 0.8); }
  }
  /** Turned on the blade, it goes back to whoever threw it. */
  private home(m: MatterEvent & { t: 'hit' }) { const M = this.s.matter, b = M.bodies.find(x => x.id === m.body), e = this.foe(m.by ?? ''), P = this.s.player, a = { x: P.p.x, y: P.p.y + 1.2, z: P.p.z }; if (b) b.m = 0; const f = fwd(P.yaw); M.spawn(m.kind, m.mass, a, M.aim(m.kind, a, e ? { x: e.p.x, y: e.p.y + 1, z: e.p.z } : { x: a.x + f.x * 12, y: P.p.y, z: a.z + f.z * 12 }, m.speed * 1.2), 'hero'); }
  // --- what the fight asks of the arsenal ----------------------------------------
  /** The hero's move for this press, with the weapon in his hand. */
  move(slot: 'light' | 'heavy' | 'dash' | 'turn', plain: string) { return WEAPONS[this.s.warrior.armed].moves[slot] ?? plain; }
  /** A blow of the hero's has bitten. */
  bit(e: Enemy, move: string, wound: number | undefined, react: string) {
    const A = this.arsenal, s = this.s, edge = A.edge; if (edge) A.cling(e.id, edge.element, edge.charge);
    s.warrior.burns(e, move);
    if (wound && A.of(e.id).wound()) { s.player.hp = Math.min(T.hp, s.player.hp + wound); s.emit({ t: 'healed', p: { ...e.p }, target: e.id, hp: wound, move }); }
    if (react !== 'turned' && react !== 'flinch') { const x = A.shatter(e.id); if (x) { s.emit({ t: 'shatter', p: { ...e.p }, target: e.id }); this.shards(e.p, 1.8, 'hero'); return x; } } return null;
  }
  /** A foe's blow has bitten him: what it carried goes with it. */
  bitten(e: Enemy, m: CastMove) { const g = e.spawn.guise && GUISES[e.spawn.guise]; if (m.element && m.charge) this.arsenal.cling('hero', m.element, m.charge); else if (g && g.charge) this.arsenal.cling('hero', g.element, g.charge); }
  /** A foe lets go what its move has ready. */
  let(e: Enemy, c: Cast, id: string) {
    if (id === 'turn') { this.turners.let(e); return; }
    const P = this.s.player, k = LOOSE[c.element]; if (k && c.shape.kind === 'bolt') { const f = fwd(e.yaw), a = { x: e.p.x + f.x * 0.7, y: e.p.y + 1.4, z: e.p.z + f.z * 0.7 }, M = this.s.matter, sp = c.shape.speed, t = hdist(a, P.p) / sp * 0.6; M.spawn(k, 0.7 + c.poise / 40, a, M.aim(k, a, { x: P.p.x + P.vel.x * t, y: P.p.y + 1, z: P.p.z + P.vel.z * t }, sp), e.id); return; }
    this.arsenal.foe(c, id, e.id, e.p, e.yaw, { x: P.p.x + P.vel.x * 0.4, y: P.p.y, z: P.p.z + P.vel.z * 0.4 }); }
  /** May this foe take a turn? The dazzled and the frozen do not. */
  able(e: Enemy) { if (this.sent?.flees(e.p) || this.s.horde.still || this.s.horde.yields(e)) return false; const a = this.arsenal.ails.get(e.id), M = this.s.matter; if (M.bodies.length && hdist(e.p, this.s.player.p) > 2.4 && Math.max(M.veil(e.p), M.veil(this.s.player.p)) > 0.5) return false; /* a shade on fire thinks of nothing else */ if (a?.has('burning') && this.nature(e.id, 'fire') > 0.5 && e.spawn.kind !== 'brute') return false; return !a || !a.has('dazzled') && !a.has('frozen') && !a.has('dread'); }
  pace(e: Enemy) { return this.arsenal.slow(e.id) * (e.spawn.guise ? GUISES[e.spawn.guise].speed : 1) * (e.spawn.guise !== 'mired' && this.s.matter.mud(e.p) ? MATTER.mud.foe : 1) * (e.spawn.guise !== 'mired' ? this.s.surfaceAt(e.p)?.foes ?? 1 : 1); }
  /** A foe's great blow meets a raised wall. */
  batter(e: Enemy, reach: number, poise: number) { if (poise >= T.guard.breaks) this.s.matter.smash(e.p, reach, e.id, e.yaw); for (const o of [...this.arsenal.live]) if (o.solid && o.hero && hdist(o.p, e.p) < reach + o.r && poise >= T.guard.breaks) this.arsenal.casts.batter(o.solid, poise); }
  /** The Cherub has already answered this. */
  refutes(e: Enemy, move: string, last: string | null) { const f = foeOf(e.spawn.kind); return !!f && Arsenal.answers(f, move, last); }
  // --- prayer ----------------------------------------------------------------
  private was = 0; private want = 0; private wait = 0;
  /** Read the hand that asks. A press is remembered for a moment, as every press is. */
  press(ask: number, swap: number): SpecialId | null {
    const have = this.s.calling.slots; this.wait -= DT; this.beat -= DT; if (ask && ask !== this.was) { this.want = ask; this.wait = T.buffer; } this.was = ask;
    if (swap) this.arm(swap);
    return this.wait > 0 ? have[this.want - 1] ?? null : null;
  }
  /** The press has been taken. */ forget() { this.wait = 0; }
  get weapons(): WeaponId[] { return this.s.warrior.arms; }
  /** Takes up the next weapon, or the one before. In a fight that is a blow of its own: it lands with what he has just drawn. */
  private arm(way: number) {
    const s = this.s, P = s.player, A = this.weapons; if (A.length < 2 || !s.can('attack')) return; P.weapon = A[(A.indexOf(P.weapon) + way + A.length) % A.length]; s.emit({ t: 'arm', p: { ...P.p }, weapon: P.weapon });
    const e = s.inCombat && P.state !== 'guard' ? s.fight.target(0, 0, T.lunge) : null; if (!e || e.state === 'kneel' || e.state === 'broken') return; const id = WEAPONS[s.warrior.armed].moves.swap; if (id) { s.warrior.press(false); s.fight.play(id as HeroMoveId, e); }
  }
  /** Begin to ask. */
  ask(id: PowerId) {
    const s = this.s, P = s.player; this.wait = 0; const answer = this.arsenal.ask(id, s.band); s.emit({ t: 'ask', p: { ...P.p }, power: id, answer }); if (answer !== 'given') return false;
    P.act = null; P.pain = null; P.ask = { id, t: 0, let: false }; const e = s.fight.foe(P.lock) ?? s.fight.target(0, 0, 9); if (e) P.yaw = yawOf(e.p.x - P.p.x, e.p.z - P.p.z); s.set('ask'); return true;
  }
  /** One tick of asking. */
  asking() {
    const s = this.s, P = s.player, A = P.ask; if (!A) { s.set('ground'); return; } if (A.id === 'wrath') { this.wrath(); return; } const W = POWERS[A.id]; A.t += DT; P.vel.x *= 0.8; P.vel.z *= 0.8;
    if (!A.let && A.t >= W.at) { A.let = true; this.arsenal.release(A.id, P.p, P.yaw); if (A.id === 'hand') s.matter.gust(P.p, P.yaw, 2, 'hero'); } if (A.t >= W.dur) { P.ask = null; s.set('ground'); }
  }
  // --- the wrath of God ---------------------------------------------------------
  /** Call it down. In his own wrath it takes that instead of grace, and leaves him calm: the anger was never his to keep. */
  judge(): boolean {
    const s = this.s, P = s.player, kind = this.dooms.kind(), G = this.arsenal.grace; if (!kind || this.dooms.busy) return false; const rage = P.wrath > 0;
    if (!rage && G.have < DOOM.cost) { s.emit({ t: 'unheard', p: { ...P.p } }); return false; } if (rage) { P.wrath = 0; P.ire = 40; } else { G.have -= DOOM.cost; if (s.level.ire) P.ire = Math.max(P.ire, 50); /* it wakes him: this anger is righteous */ }
    const foe = P.hand?.element === 'foe' ? P.hand.foe : null; if (P.hand) { if (!foe) s.matter.split('hero', 0, 0, 0, 0); P.hand = null; }
    P.act = null; P.pain = null; if (P.state === 'air') { this.falling = true; P.vel.x *= 0.3; P.vel.z *= 0.3; P.vel.y = -20; P.plunge = true; s.calling.wrath(); return true; }
    const near = s.fight.foe(P.lock); P.yaw = near ? yawOf(near.p.x - P.p.x, near.p.z - P.p.z) : s.gaze; P.ask = { id: 'wrath', t: 0, let: false, kind, foe }; s.set('ask'); s.calling.wrath(); return true;
  }
  /** He called it in the air, and comes down with it. */ falling = false;
  private wrath() {
    const s = this.s, P = s.player, A = P.ask!; A.t += DT; P.vel.x *= 0.8; P.vel.z *= 0.8; if (A.foe) { const e = s.enemies.find(q => q.id === A.foe); if (e) { e.state = 'held'; } }
    if (!A.let && A.t >= DOOM.at) { A.let = true; this.dooms.let(A.kind!, P.p, P.yaw, A.foe); } if (A.t >= DOOM.dur) { P.ask = null; s.set('ground'); }
  }
  gain(what: 'parry' | 'evade' | 'spare' | 'kill' | 'finish' | 'common') {
    if ((what === 'kill' || what === 'common') && this.dooms.live.length) { this.arsenal.grace.gain('swept'); return; } this.arsenal.grace.gain(what, this.arsenal.of('hero').has('dread')); }
  /** He walks, and there is no resistance (9.90): they run from him as frogs before the snake, and what burns or flies near him goes out. */
  private passes() {
    const s = this.s, S = this.sent, M = s.matter; if (!S) return; const say = (c: SentCue) => s.emit({ t: 'sent', p: { ...S.p }, cue: c }); if (S.phase === 'far') { const A = S.way.after; if ((S.way.dead !== undefined && s.horde.dead >= S.way.dead || A && (s.fired.has(A) || s.seenScenes.has(A))) && S.begin()) say('clangour'); return; }
    const P = s.player; for (const c of S.tick(P.state !== 'ground' || Math.hypot(P.vel.x, P.vel.z) > 0.4)) say(c); if (S.phase === 'gone') s.fired.add(S.way.id); if (!S.here) return;
    for (const e of s.enemies) if (e.common && e.state !== 'dormant' && e.state !== 'dead' && S.flees(e.p)) s.horde.rout(e, S.p);
    for (const b of [...M.bodies]) if (b.by !== 'hero' && b.at !== 'held' && b.kind !== 'earth' && hdist(b.p, S.p) < SENT.hush) b.m -= 2.5 * DT;
    for (const o of [...this.arsenal.live]) if (!o.hero && hdist(o.p, S.p) < SENT.hush) this.arsenal.casts.loose(o.by);
  }
  /** Once a tick, after everyone has moved. */
  step() {
    const s = this.s, P = s.player, A = this.arsenal; if (P.state === 'dodge') A.casts.stamp(P.p, 0.35);
    if (this.falling && P.state !== 'air') { this.falling = false; if (P.state === 'ground' || P.state === 'attack') this.dooms.let('earth', P.p, P.yaw); } this.dooms.step(); A.step(); this.turners.step(); this.passes(); this.loose(); for (const e of A.drain()) s.emit(e);
    // Fire catches in what is dry, and water puts it out.
    if (s.ground.patches.length) for (const o of A.live) { const k = o.cast.shape.kind, e = o.cast.element; if (e !== 'fire' && e !== 'water' || k !== 'field' && k !== 'wave') continue; const f = fwd(o.yaw), m = k === 'wave' ? o.t * (o.cast.shape as { speed: number }).speed : 0, at = { x: o.p.x + f.x * m, y: o.p.y, z: o.p.z + f.z * m }; if (e === 'fire') s.ground.ignite(at, o.r); else s.ground.douse(at, o.r); }
  }
  /** Numbers for the replay fingerprint. */
  hash() { const A = this.arsenal; return A.live.length || A.grace.have || this.s.matter.bodies.length ? [A.grace.have, ...this.s.matter.bodies.flatMap(b => [b.p.x, b.p.z, b.m]), ...A.live.flatMap(o => [o.p.x, o.p.z, o.r])] : []; }
}
