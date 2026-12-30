import type { V3 } from '../types.ts';
import type { Enemy, Sim } from '../sim.ts';
import type { Wing } from './breeds.ts';
import { DT, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { BREED, BREED_MOVES } from './moves.ts';

/** `on`: whom he comes down upon. */
export interface Idler { mode: 'watch' | 'stoop' | 'leave'; t: number; next: number; on: string | null; r: number; a: number; from: V3; to: V3; out: V3; struck: boolean }
const UPRIGHT = new Set(['chase', 'circle', 'windup', 'strike', 'recover', 'idle']);
export const neutral = (e: Enemy) => e.spawn.breed === 'neutral';

/** "That caitiff choir / Of Angels, who have not rebellious been, / Nor faithful were to God, but were for self" (3.36-38). They hang over a fight and do nothing, until it is plain who is winning; and then they are his. So the first of them who comes down on a demon tells Dante that he has won, and the first who comes down on him, that he had better. When nobody is left to side with they go. "Let us not speak of them, but look, and pass" (3.50). */
export class Neutrals {
  /** Above 0 it goes Dante's way, below it the other; it fades as a fight is forgotten. */ tide = 0; private hp: number = T.hp; private fallen = new Set<string>(); private s: Sim; private of_ = new WeakMap<Enemy, Idler>(); private wait = 2; private side = 0; private told = 0;
  constructor(s: Sim) { this.s = s; }
  reset() { this.of_ = new WeakMap(); this.tide = 0; this.hp = T.hp; this.fallen.clear(); this.wait = 2; this.side = 0; }
  of(e: Enemy): Idler { let g = this.of_.get(e); if (!g) { let h = 7; for (const c of e.id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const k = (h & 255) / 255; g = { mode: 'watch', t: 0, next: 2 + k * 2, on: null, r: 6 + k * 2.5, a: k * Math.PI * 2, from: { ...e.p }, to: { ...e.p }, out: { x: 0, y: 0, z: 0 }, struck: false }; this.of_.set(e, g); if (!e.common && e.hp === T.enemy.umbra.hp) e.hp = BREED.neutral.hp; } return g; }
  private say(e: Enemy, as: 'side' | 'strike' | 'leave', to?: 'hero' | 'foe') { this.s.emit({ t: 'neutral', p: { ...e.p }, id: e.id, as, to }); }
  /** Those there are to side with. */ private rest() { return this.s.fight.live().filter(o => !neutral(o) && o.state !== 'idle'); }
  /** Once a tick, before they move: how it goes. */
  step() {
    const s = this.s, P = s.player, C = BREED.neutral; if (!s.level.enemies.some(e => e.breed === 'neutral')) return; this.wait -= DT; this.tide *= Math.exp(-DT / C.fades);
    if (P.hp < this.hp) this.tide -= (this.hp - P.hp) * C.wound; this.hp = P.hp; for (const e of s.enemies) if (!neutral(e)) { if (e.state === 'dead') { if (!this.fallen.has(e.id)) { this.fallen.add(e.id); this.tide += e.common ? C.common : C.kill; } } else this.fallen.delete(e.id); } this.tide = clamp(this.tide, -2, 2);
  }
  /** One of them in the air, one tick. True: nothing else is to move him. Struck down he is on his feet for a while, as whoever the wind has let go of (breeds.ts). */
  tick(e: Enemy): boolean {
    if (!neutral(e) || e.state === 'dormant' || e.state === 'dead') return false; const w = e.wing; if (!w?.up || !UPRIGHT.has(e.state) || this.s.arsenal.held(e.id)) return false;
    const s = this.s, P = s.player, C = BREED.neutral, g = this.of(e), A = e.act; g.t += DT; g.next -= DT; e.calm += DT; w.mode = 'ride'; w.t += DT;
    if (g.mode === 'leave') { w.v = { x: w.v.x, y: Math.min(14, w.v.y + 9 * DT), z: w.v.z }; e.p.x += w.v.x * DT; e.p.y += w.v.y * DT; e.p.z += w.v.z * DT; e.state = 'chase'; if (g.t > 3) { e.act = null; e.state = 'dead'; e.t = 0; e.spared = true; e.hurled = 0; e.vy = 0; e.p = { ...e.p, y: s.level.killY - 60 }; if (P.lock === e.id) P.lock = null; } return true; }
    const rest = this.rest(), here = P.state !== 'dead' && P.state !== 'finish';
    if (A && g.mode === 'stoop') return this.stoop(e, w, g); if (A) e.act = null; if (g.mode === 'stoop') this.go(g, 'watch'); e.state = 'chase'; e.landed = false; e.seen = 1;
    if (!rest.length && g.t > 1.5 && !s.enemies.some(o => !neutral(o) && o.spawn.group === e.spawn.group && o.state !== 'dead')) { this.go(g, 'leave'); w.v = { ...w.v, y: 1 }; this.say(e, 'leave'); return true; }
    // Round about them and above, and not too near to either.
    g.a += C.turn * (e.side > 0 ? 1 : -1) * DT; const f = fwd(g.a), at = { x: P.p.x + f.x * g.r, y: P.p.y + C.h + Math.sin(s.time * 0.9 + g.r * 5) * 0.5, z: P.p.z + f.z * g.r }; this.fly(e, w, at, C.v); e.yaw = turn(e.yaw, yawOf(P.p.x - e.p.x, P.p.z - e.p.z), 3 * DT);
    const side = this.tide > C.plain ? 1 : this.tide < -C.plain ? -1 : 0; if (side && side !== this.side) { this.side = side; this.say(e, 'side', side > 0 ? 'hero' : 'foe'); if (!(this.told & (side > 0 ? 1 : 2))) { this.told |= side > 0 ? 1 : 2; s.tell(side > 0 ? 'You are winning, and so they are yours' : 'You are losing, and so they are theirs'); } }
    if (!side || g.next > 0 || this.wait > 0 || !here || s.enemies.some(o => o !== e && o.act && (o.wing?.up || side < 0))) return true;
    const q = side > 0 ? rest.filter(o => !o.wing?.up && o.state !== 'held' && o.state !== 'broken' && o.state !== 'kneel' && hdist(o.p, e.p) < C.far && this.clear(e, o.p)).sort((a, b) => hdist(b.p, P.p) - hdist(a.p, P.p))[0] : undefined; if (side > 0 ? !q : !this.clear(e, P.p)) return true;
    g.on = side > 0 ? q!.id : 'hero'; g.struck = false; this.go(g, 'stoop'); g.from = { ...e.p }; g.to = { ...(q ?? P).p }; g.next = C.each / s.ease; this.wait = C.every / s.ease; s.fight.start(e, side > 0 ? 'help' : 'stoop'); return true;
  }
  private go(g: Idler, mode: Idler['mode']) { g.mode = mode; g.t = 0; }
  private clear(e: Enemy, p: V3) { return this.s.world.ray({ ...e.p, y: e.p.y + 0.9 }, { ...p, y: p.y + 1.2 }) >= 1; }
  private fly(e: Enemy, w: Wing, to: V3, v: number) { const x = to.x - e.p.x, y = to.y - e.p.y, z = to.z - e.p.z, d = Math.hypot(x, y, z) || 1, sp = Math.min(v, d * 2), k = Math.min(1, 3 * DT); w.v.x += (x / d * sp - w.v.x) * k; w.v.y += (y / d * sp - w.v.y) * k; w.v.z += (z / d * sp - w.v.z) * k; this.move(e, w.v.x * DT, w.v.y * DT, w.v.z * DT); e.speed = Math.hypot(w.v.x, w.v.z); }
  private move(e: Enemy, x: number, y: number, z: number) { const s = this.s, n = { x: e.p.x + x, y: e.p.y + y, z: e.p.z + z }; s.world.push(n, T.enemy.umbra.r, 1.8, 0.1); const g = s.world.ground(n.x, n.z, Math.max(e.p.y, n.y) + 0.5, 0.2); e.p.x = n.x; e.p.z = n.z; e.p.y = g && n.y < g.y ? g.y : n.y; }
  /** Down through whoever is losing, and up. */
  private stoop(e: Enemy, w: Wing, g: Idler): boolean {
    const s = this.s, P = s.player, A = e.act!, m = BREED_MOVES.neutral[A.id]!, h = m.hits[0]!, C = BREED.neutral, meet = (h.from + h.to) / 2, o = g.on === 'hero' ? null : s.enemies.find(q => q.id === g.on), aim = g.on === 'hero' ? P.p : o?.p; A.t += DT;
    if (!aim || o && o.state === 'dead' && A.t < h.from) { e.act = null; this.go(g, 'watch'); return true; }
    if (A.t < C.warn) { const k = Math.exp(-DT * 5); w.v = { x: w.v.x * k, y: w.v.y * k + 1.6 * DT, z: w.v.z * k }; this.move(e, w.v.x * DT, w.v.y * DT, w.v.z * DT); g.from = { ...e.p }; e.yaw = turn(e.yaw, yawOf(aim.x - e.p.x, aim.z - e.p.z), 9 * DT); }
    else if (A.t < meet) { if (A.t < m.track) g.to = { ...aim }; const u = clamp((A.t - C.warn) / (meet - C.warn), 0, 1), q = u * u * (1.6 - 0.6 * u), n = { x: g.from.x + (g.to.x - g.from.x) * q, y: g.from.y + (g.to.y + 0.25 - g.from.y) * (1 - (1 - q) ** 2), z: g.from.z + (g.to.z - g.from.z) * q }, x = n.x - e.p.x, y = n.y - e.p.y, z = n.z - e.p.z; this.move(e, x, y, z); w.v = { x: x / DT, y: y / DT, z: z / DT }; e.yaw = turn(e.yaw, yawOf(x, z), 16 * DT); g.out = fwdOf(g.to.x - g.from.x, g.to.z - g.from.z); }
    else { const u = (A.t - meet) / (m.dur - meet); w.v = { x: g.out.x * 11 * (1 - 0.5 * u), y: 11 * u, z: g.out.z * 11 * (1 - 0.5 * u) }; this.move(e, w.v.x * DT, w.v.y * DT, w.v.z * DT); }
    e.speed = Math.hypot(w.v.x, w.v.z);
    if (A.t < h.from) { e.state = 'windup'; e.t = h.from - A.t; } else if (A.t < h.to) {
      e.state = 'strike'; e.t = h.to - A.t; if (!o) { if (!e.struck) s.fight.blow(e, h, m); if (e.act !== A) return true; }
      else if (!g.struck && hdist(o.p, e.p) < 1.9 && Math.abs(o.p.y - e.p.y) < 1.8) { g.struck = true; this.say(e, 'strike', 'foe'); s.fight.smite(o, { dmg: C.helps, poise: 70, react: 'down', push: 4 }, { x: g.out.x, z: g.out.z }); }
    } else { A.n = 1; e.state = 'recover'; e.t = m.dur - A.t; }
    if (A.t >= m.dur) { e.act = null; e.struck = false; e.state = 'chase'; this.go(g, 'watch'); g.a = yawOf(e.p.x - P.p.x, e.p.z - P.p.z); } return true;
  }
}
const fwdOf = (x: number, z: number): V3 => { const l = Math.hypot(x, z) || 1; return { x: x / l, y: 0, z: z / l }; };
