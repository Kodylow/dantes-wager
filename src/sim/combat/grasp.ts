/** The hand. Dante makes no fire: he takes up what God's justice has already put there, bends it, and sends it back. It is one chain with the blade: taken in the gap after a cut, carried off by the next. */
import type { V3 } from '../types.ts';
import type { Arrow, Enemy, Sim } from '../sim.ts';
import type { Element } from './elements.ts';
import { DT, clamp, fwd, hdist, v, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { heroMove } from './moves.ts';

export type Stuff = Exclude<Element, 'dark'>;
export interface Lifted { element: Stuff; mass: number; heat: number }
/** What the powers know: what lies within reach, lifting one measure of it, and letting it go. `throw` flies at `aim`, `sweep` leaves the blade, `set` stands before him. */
export interface Source {
  reach(p: V3, yaw: number, far?: number): { element: Stuff; p: V3; mass: number; from: string; flying: boolean } | null;
  take(p: V3, yaw: number, far?: number, only?: Stuff): Lifted | null;
  give(held: Lifted, how: 'throw' | 'sweep' | 'set', by: string, p: V3, yaw: number, aim?: V3 | null): unknown;
  /** The hand passes empty: only the air moves. */
  fan(p: V3, yaw: number): void;
}
/** What is in the hand. `size` 1 to 3. `heat` 0 to 1: how near it is to turning on him. `t`: seconds in this phase. `from`: where it was taken, so that it can be seen to come. */
export interface Hand { element: Stuff | 'arrow' | 'foe'; size: number; heat: number; t: number; phase: 'take' | 'hold' | 'throw' | 'set'; from: V3; foe: string | null; /** Going out on the blow now begun. */ carried: boolean; shot: Arrow | null; warm: number }

const OFF = new Set(['move', 'dive', 'climb', 'fly', 'finish', 'dead']);

export class Grasp {
  private s: Sim; private more = 0; private again = 0;
  constructor(s: Sim) { this.s = s; }

  /** One tick. `on`: the button is down. `press`: it was pressed just now and there is a gap to use it in. */
  tick(on: boolean, press: () => boolean) {
    const s = this.s, P = s.player, H = P.hand, C = T.hand;
    if (!H) { if (press()) this.reach(); return; }
    H.t += DT; if (OFF.has(P.state)) { this.drop(); return; }
    if (H.phase === 'throw' || H.phase === 'set') { if (H.t >= C.after) P.hand = null; return; }
    if (H.phase === 'take') { if (H.t < C.take) { this.bear(H); return; } H.phase = 'hold'; H.t = 0; this.more = C.more; }
    this.bear(H);
    // It does not like to be held. Anger feeds it.
    H.heat = Math.min(1, H.heat + DT / (H.element === 'foe' ? this.victim(H)?.common ? T.shield.secs : C.foe : C.burns) * (P.wrath > 0 ? 2.2 : 1)); if (s.level.ire && P.wrath <= 0 && H.element !== 'foe') P.ire = Math.min(99, P.ire + C.ire * H.size * DT);
    if (H.heat >= 1) { this.turnOn(H); return; }
    if (H.carried) return; if (!on) { this.throw(H); return; }
    if ((this.more -= DT) <= 0 && H.size < 3 && H.element !== 'arrow' && H.element !== 'foe') { this.more = C.more; if (s.source.take(P.p, P.yaw, undefined, H.element)) { H.size++; H.heat *= 0.5; s.emit({ t: 'grasp', p: { ...P.p }, element: H.element, size: H.size }); } }
  }
  /** Take the best thing there is: what is coming at him first, then a foe in the air, then what lies about. */
  private reach() {
    const s = this.s, P = s.player, C = T.hand, look = fwd(s.gaze), before = (q: V3, far: number) => { const x = q.x - P.p.x, z = q.z - P.p.z, d = Math.hypot(x, z) || 1; return d < far && (d < 1.2 || (x * look.x + z * look.z) / d > 0.2); };
    const shot = s.arrows.find(a => !a.returned && hdist(a.p, P.p) < C.arrow && (a.vel.x * (P.p.x - a.p.x) + a.vel.z * (P.p.z - a.p.z)) > 0);
    if (shot) { s.arrows = s.arrows.filter(a => a !== shot); s.hitstop = T.stop.evade; P.yaw = yawOf(shot.from.x - P.p.x, shot.from.z - P.p.z); this.hold('arrow', shot.p, { shot }); s.fight.answer(s.enemies.find(e => e.id === shot.shooter), 'catch'); return; }
    const up = s.fight.live().filter(e => e.state === 'launch' && e.spawn.kind !== 'brute' && !s.breeds.thieves.low(e) && before(e.p, C.body)).sort((a, b) => hdist(a.p, P.p) - hdist(b.p, P.p))[0];
    if (up) { up.act = null; up.state = 'held'; up.push.x = up.push.z = 0; up.hurled = 0; P.yaw = yawOf(up.p.x - P.p.x, up.p.z - P.p.z); this.hold('foe', up.p, { foe: up.id }); return; }
    // One of the many within arm's length: he takes it by the throat and turns it to face its friends.
    const near = s.fight.live().filter(e => e.common && e.spawn.kind !== 'hound' && e.state !== 'kneel' && e.state !== 'fall' && e.state !== 'idle' && Math.abs(e.p.y - P.p.y) < 0.9 && before(e.p, T.shield.reach)).sort((a, b) => hdist(a.p, P.p) - hdist(b.p, P.p))[0];
    if (near) { near.act = null; near.trod = []; near.state = 'held'; near.push.x = near.push.z = 0; near.hurled = 0; near.hp = Math.max(near.hp, 20); P.yaw = yawOf(near.p.x - P.p.x, near.p.z - P.p.z); this.hold('foe', near.p, { foe: near.id }); return; }
    const m = s.source, r = m.reach(P.p, s.gaze), got = r && m.take(P.p, s.gaze); if (!r || !got) { m.fan(P.p, s.gaze); this.rebuke(look); return; }
    P.yaw = yawOf(r.p.x - P.p.x, r.p.z - P.p.z); if (r.flying) s.hitstop = T.stop.evade; this.hold(got.element, r.p, { warm: got.heat, size: got.mass });
  }
  /** Nothing to take: an open hand, and the many before him are swept off their feet. From the second step of a streak it kills where they land. */
  get ready() { return this.s.time >= this.again; }
  private rebuke(look: { x: number; z: number }) {
    const s = this.s, P = s.player, C = T.rebuke; if (s.time < this.again) return; const met = s.fight.live().filter(e => { const x = e.p.x - P.p.x, z = e.p.z - P.p.z, d = Math.hypot(x, z) || 1; return e.common && e.state !== 'held' && e.state !== 'fall' && d < C.far && Math.abs(e.p.y - P.p.y) < 1.6 && (x * look.x + z * look.z) / d > C.cone; }); if (!met.length) return;
    this.again = s.time + C.rest; P.yaw = yawOf(look.x, look.z); s.emit({ t: 'cast', p: { ...P.p }, element: 'wind', size: 3, how: 'burst' }); s.hitstop = 3;
    for (const e of met) { const x = e.p.x - P.p.x, z = e.p.z - P.p.z, d = Math.hypot(x, z) || 1, f = { x: x / d, z: z / d }, k = 1 - d / C.far * 0.5; s.fight.smite(e, { dmg: C.dmg, poise: 50, react: 'launch', push: C.push * k }, f); if (e.state === 'launch') { e.lifted = 99; e.vy = C.lift * k; e.trod = []; e.thrown = P.streak.tier > 1; } }
  }
  private hold(element: Hand['element'], from: V3, o: Partial<Hand> = {}) {
    const P = this.s.player; if (P.state === 'attack' || P.state === 'dodge') { P.act = null; this.s.set('ground'); }
    P.hand = { element, size: 1, heat: 0, t: 0, phase: 'take', from: { ...from }, foe: null, carried: false, shot: null, warm: 0, ...o }; this.s.emit({ t: 'grasp', p: { ...from }, element, size: P.hand.size });
  }
  /** A blow that would have met him meets the body he holds. */
  shield(dmg: number): boolean {
    const s = this.s, H = s.player.hand, e = H?.element === 'foe' && H.phase === 'hold' ? this.victim(H) : undefined; if (!e?.common) return false; e.hp -= dmg * 0.5; s.emit({ t: 'hit', p: { ...e.p }, target: e.id, heavy: false, move: 'brute', dmg, react: 'flinch', way: 'thrust' });
    if (e.hp <= 0) { s.player.hand = null; e.state = 'down'; s.fight.slay(e, 'brute', dmg, 'stagger', fwd(s.player.yaw + Math.PI), 0.6); } return true;
  }
  private victim(H: Hand): Enemy | undefined { return H.foe ? this.s.enemies.find(e => e.id === H.foe && e.state === 'held') : undefined; }
  /** A foe in the hand hangs before him. */
  private bear(H: Hand) {
    if (H.element !== 'foe') return; const s = this.s, P = s.player, e = this.victim(H); if (!e) { P.hand = null; return; }
    const f = fwd(P.yaw), to = v(P.p.x + f.x * 0.85, P.p.y + 0.25, P.p.z + f.z * 0.85), k = 1 - Math.exp(-14 * DT), n = { x: e.p.x + (to.x - e.p.x) * k, y: e.p.y + (to.y - e.p.y) * k, z: e.p.z + (to.z - e.p.z) * k };
    if (s.world.ray(v(P.p.x, P.p.y + 1.2, P.p.z), v(n.x, P.p.y + 1.2, n.z)) >= 1) e.p = n; e.yaw = P.yaw + (e.common ? 0 : Math.PI);
  }
  /** Whom a throw would meet: the foe fixed on, or the one nearest the middle of the view. */
  aim(): Enemy | null {
    const s = this.s, P = s.player, H = P.hand, g = fwd(s.gaze), fixed = s.fight.foe(P.lock); if (fixed && fixed.id !== H?.foe && hdist(fixed.p, P.p) < T.hand.far) return fixed; let best: Enemy | null = null, bs = Infinity;
    for (const e of s.fight.live()) { const x = e.p.x - P.p.x, z = e.p.z - P.p.z, d = Math.hypot(x, z) || 1; if (e.id === H?.foe || e.state === 'held' || e.state === 'kneel' || d > T.hand.far) continue; const a = Math.acos(clamp((x * g.x + z * g.z) / d, -1, 1)); if (a > 0.7 * s.aid.aim) continue; const k = d * 0.25 + a * 8; if (k < bs && s.world.ray(v(P.p.x, P.p.y + 1.3, P.p.z), v(e.p.x, e.p.y + 1.2, e.p.z)) >= 1) { bs = k; best = e; } }
    return best;
  }
  private away(H: Hand, phase: Hand['phase'], how: 'throw' | 'sweep' | 'set' | 'burst') { H.phase = phase; H.t = 0; H.carried = false; this.s.emit({ t: 'cast', p: { ...this.s.player.p }, element: H.element, size: H.size, how }); }
  throw(H: Hand) {
    const s = this.s, P = s.player, e = this.aim(), yaw = e ? yawOf(e.p.x - P.p.x, e.p.z - P.p.z) : s.gaze; P.yaw = yaw;
    if (H.element === 'arrow') this.loose(H, e, yaw); else if (H.element === 'foe') this.fling(H, yaw); else s.source.give({ element: H.element, mass: H.size, heat: H.warm }, 'throw', 'hero', P.p, yaw, e?.p);
    this.away(H, 'throw', 'throw');
  }
  private loose(H: Hand, e: Enemy | null, yaw: number) {
    const s = this.s, P = s.player, f = fwd(yaw), p = v(P.p.x + f.x * 0.6, P.p.y + 1.3, P.p.z + f.z * 0.6), to = e ? v(e.p.x - p.x, e.p.y + 1.1 - p.y, e.p.z - p.z) : v(f.x, 0, f.z), k = T.arrow.speed * 1.4 / (Math.hypot(to.x, to.y, to.z) || 1);
    if (H.shot) s.arrows.push({ ...H.shot, p, vel: v(to.x * k, to.y * k, to.z * k), t: 0, returned: true });
  }
  private fling(H: Hand, yaw: number) {
    const e = this.victim(H); if (!e) return; const f = fwd(yaw); e.state = 'launch'; e.t = 9; e.lifted = 99; e.vy = T.hand.toss; this.s.fight.drive(e, f, T.hand.hurl); e.push.x = f.x * T.hand.hurl * T.push.fade; e.push.z = f.z * T.hand.hurl * T.push.fade; e.hurled = 1; e.trod = []; e.thrown = e.common;
  }
  /** A blow has begun: what the hand holds goes onto the blade. */
  carry() { const H = this.s.player.hand; if (H && (H.phase === 'hold' || H.phase === 'take')) { H.phase = 'hold'; H.carried = true; } }
  /** The first hit of that blow is out: a cut sends it along the arc, a strong blow splits it in three. */
  release() {
    const s = this.s, P = s.player, H = P.hand; if (!H?.carried) return;
    if (H.element === 'arrow' || H.element === 'foe') { this.throw(H); return; }
    const m = P.act ? heroMove(P.act.id) : null, great = !!m && m.hits.some(h => h.poise >= T.guard.breaks), at = (a: number, mass: number) => s.source.give({ element: H.element as Stuff, mass, heat: H.warm }, 'sweep', 'hero', P.p, P.yaw + a);
    if (great) for (const a of [-0.45, 0, 0.45]) at(a, H.size / 3 * T.hand.split); else at(0, H.size); this.away(H, 'throw', 'sweep');
  }
  /** Parrying: he puts it down between them. */
  set() {
    const s = this.s, P = s.player, H = P.hand; if (!H || H.phase === 'throw' || H.phase === 'set') return;
    if (H.element === 'foe') { const e = this.victim(H); if (e) { e.state = 'launch'; e.vy = 0; e.lifted = 99; e.t = 9; } } else if (H.element !== 'arrow') s.source.give({ element: H.element, mass: H.size, heat: H.warm }, 'set', 'hero', P.p, P.yaw);
    this.away(H, 'set', 'set');
  }
  /** Held too long. */
  private turnOn(H: Hand) {
    const s = this.s, P = s.player; if (H.element === 'foe') { this.fling(H, P.yaw); this.away(H, 'throw', 'throw'); return; }
    this.away(H, 'throw', 'burst'); if (H.element === 'arrow') { P.hand = null; return; } if (s.level.ire && P.wrath <= 0) P.ire = Math.min(99, P.ire + 10);
    s.hurt(T.hand.burst * H.size, null, H.element === 'fire' ? 'burn' : 'blow', undefined, { react: H.size > 1 ? 'stagger' : 'flinch', way: 'thrust', push: 0, stop: 4 }); P.hand = null;
  }
  /** Struck hard, or gone where a hand is no use: it is lost. */
  drop() { const s = this.s, H = s.player.hand; if (!H) return; if (H.phase === 'take' || H.phase === 'hold') { const e = this.victim(H); if (e) { e.state = 'launch'; e.vy = 0; e.lifted = 99; e.t = 9; } } s.player.hand = null; }
}
