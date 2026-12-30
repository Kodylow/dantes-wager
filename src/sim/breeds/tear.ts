import type { Enemy, Sim } from '../sim.ts';
import { DT, angDiff, fwd, hdist, turn, yawOf } from '../math.ts';
import { BREED, BREED_MOVES } from './moves.ts';

/** Two who have each other. `hold`: they have come together. `bit`: how many bites so far. `for`: seconds until they come apart. */
export interface Brawl { a: Enemy; b: Enemy; hold: boolean; t: number; bit: number; for: number; was: [number, number] }
const RUNS = new Set(['chase', 'circle', 'windup', 'strike', 'recover', 'idle']);
export const tearer = (e: Enemy) => e.spawn.breed === 'tearer';

/** "They smote each other not alone with hands, / But with the head and with the breast and feet, / Tearing each other piecemeal with their teeth" (7.112-114). They hate whoever is nearest. Every few breaths two of them have each other by the throat, and then both are open; a blow meant for Dante that goes into one of their own begins it at once. So he need not fight them all: he has only to stand well. */
export class Tears {
  private s: Sim; readonly brawls: Brawl[] = []; private rest = new WeakMap<Enemy, number>(); private hurtBy = new WeakMap<Enemy, Enemy>(); private far = new WeakMap<Enemy, number>(); private wait = 3; private told = false;
  constructor(s: Sim) { this.s = s; }
  reset() { this.brawls.length = 0; this.wait = 3; }
  /** Metres gone, for his feet. */
  gone(e: Enemy) { return this.far.get(e) ?? 0; }
  /** The one he is at, or null. */
  with(e: Enemy): Brawl | null { return this.brawls.find(q => q.a === e || q.b === e) ?? null; }
  private free(e: Enemy) { return tearer(e) && (e.state === 'chase' || e.state === 'circle') && !e.act && !this.with(e) && !this.s.arsenal.held(e.id); }
  private say(q: { p: Enemy['p'] }, id: string, as: 'grip' | 'bite' | 'apart' | 'clawed') { this.s.emit({ t: 'tear', p: { ...q.p, y: q.p.y + 1.3 }, id, as }); }
  private join(a: Enemy, b: Enemy) { const C = BREED.tearer; this.brawls.push({ a, b, hold: false, t: 0, bit: 0, for: C.holds[0] + this.s.rand() * (C.holds[1] - C.holds[0]), was: [a.hp, b.hp] }); }
  /** Once a tick, before they move. */
  step() {
    const s = this.s, C = BREED.tearer; if (!s.level.enemies.some(e => e.breed === 'tearer')) return; this.wait -= DT;
    // A hand meant for Dante finds one of their own.
    for (const e of s.enemies) if (tearer(e) && e.act && e.state === 'strike') { const h = BREED_MOVES.tearer[e.act.id]!.hits[0]!; for (const o of s.enemies) if (o !== e && tearer(o) && RUNS.has(o.state) && o.state !== 'idle' && this.hurtBy.get(o) !== e && !this.with(o) && Math.abs(o.p.y - e.p.y) < 1 && hdist(o.p, e.p) < h.reach + 0.2 && Math.abs(angDiff(yawOf(o.p.x - e.p.x, o.p.z - e.p.z), e.yaw)) < 0.7) { this.hurtBy.set(o, e); o.hp = Math.max(1, o.hp - C.astray); o.act = null; o.struck = false; o.state = 'stagger'; o.t = 0.5; const f = fwd(e.yaw); o.push = { x: f.x * 3, z: f.z * 3 }; this.say(o, o.id, 'clawed'); } }
    const all = s.enemies.filter(e => this.free(e));
    for (const o of all) { const e = this.hurtBy.get(o); if (!e) continue; if (e.state === 'dead') this.hurtBy.delete(o); else if (this.free(e) && this.free(o)) { this.hurtBy.delete(o); this.join(o, e); this.wait = Math.max(this.wait, C.every[0]); if (!this.told) { this.told = true; s.tell('They hate each other as gladly as you. Let their blows fall on one another'); } } }
    if (this.wait <= 0 && !this.brawls.length && all.length > 1) {
      let best: [Enemy, Enemy] | null = null, bd = C.near as number; for (const a of all) for (const b of all) if (a.id < b.id && Math.abs(a.p.y - b.p.y) < 0.6) { const d = hdist(a.p, b.p); if (d < bd && s.world.ray({ ...a.p, y: a.p.y + 1 }, { ...b.p, y: b.p.y + 1 }) >= 1) { bd = d; best = [a, b]; } }
      this.wait = best ? C.every[0] + s.rand() * (C.every[1] - C.every[0]) : 1; if (best) this.join(...best);
    }
    for (let i = this.brawls.length - 1; i >= 0; i--) if (this.brawl(this.brawls[i]!)) this.brawls.splice(i, 1);
  }
  /** One tick of the two of them. True: it is over. */
  private brawl(q: Brawl): boolean {
    const s = this.s, C = BREED.tearer, { a, b } = q, both = [a, b] as const; q.t += DT;
    // Dante's blade, or anything else, and they remember him.
    if (both.some((e, i) => !RUNS.has(e.state) || s.arsenal.held(e.id) || e.hp < q.was[i]! - 0.01) || s.player.state === 'dead') { for (const e of both) if (e.state === 'recover' || e.state === 'chase') { e.state = 'chase'; e.landed = false; this.rest.set(e, 0.5); } return true; }
    const d = hdist(a.p, b.p) || 0.01, to = yawOf(b.p.x - a.p.x, b.p.z - a.p.z);
    if (!q.hold) {
      if (q.t > 3) return true; for (const [e, y] of [[a, to], [b, to + Math.PI]] as const) { e.state = 'chase'; e.act = null; e.yaw = turn(e.yaw, y, 11 * DT); const f = fwd(y); e.speed = C.run; if (s.fight.nudge(e, f.x * C.run * DT, f.z * C.run * DT, false, 0.3) !== 'ok') { q.t += DT * 4; e.speed = 0; } this.far.set(e, this.gone(e) + e.speed * DT); }
      if (d < C.apart + 0.15) { q.hold = true; q.t = 0; this.say(a, a.id, 'grip'); } return false;
    }
    const c = { x: (a.p.x + b.p.x) / 2, z: (a.p.z + b.p.z) / 2 }, yaw = to + Math.sin(s.time * 2.3) * 0.5 * DT * 2, f = fwd(yaw);
    for (const [e, k] of [[a, -1], [b, 1]] as const) { e.state = 'recover'; e.t = 1; e.landed = false; e.act = null; e.speed = 0; e.yaw = k < 0 ? yaw : yaw + Math.PI; s.fight.nudge(e, c.x + f.x * k * C.apart / 2 - e.p.x, c.z + f.z * k * C.apart / 2 - e.p.z, false, 0); }
    // Now the teeth of one, now the other's: the two clips run half a turn apart.
    const n = Math.floor((q.t + 0.39) / 0.75); if (n > q.bit) { q.bit = n; const o = n % 2 ? b : a; o.hp = Math.max(C.spares, o.hp - C.bite); this.say(o, o.id, 'bite'); q.was = [a.hp, b.hp]; }
    if (q.t < q.for) return false;
    for (const [e, k] of [[a, -1], [b, 1]] as const) { e.state = 'stagger'; e.t = 0.7; e.push = { x: f.x * k * 4, z: f.z * k * 4 }; this.rest.set(e, 0.9 + s.rand()); } this.say(a, a.id, 'apart'); return true;
  }
  /** One of them, one tick. True: nothing else is to move it. */
  tick(e: Enemy): boolean {
    if (!tearer(e) || e.state === 'dormant' || e.state === 'dead') return false; if (this.with(e)) return true; const s = this.s, P = s.player, C = BREED.tearer;
    if (!RUNS.has(e.state) || e.state === 'recover' && !e.act || e.state === 'idle' || e.act || s.arsenal.held(e.id)) return false;
    let wait = (this.rest.get(e) ?? 0.8 + s.rand()) - DT; const d = hdist(e.p, P.p), to = yawOf(P.p.x - e.p.x, P.p.z - e.p.z), f = fwd(to); e.state = 'chase'; e.calm += DT; e.yaw = turn(e.yaw, to, 8 * DT); e.speed = 0; if (P.state === 'dead' || P.state === 'finish') return true;
    const busy = s.enemies.some(o => o !== e && o.act);
    if (wait <= 0 && !busy && d < 3 && Math.abs(e.p.y - P.p.y) < 1) { s.fight.start(e, d > 2 && s.rand() < 0.4 ? 'maul' : 'rend'); wait = (C.again[0] + s.rand() * (C.again[1] - C.again[0])) / s.ease; }
    else {
      const hold = busy || wait > 0.4 ? 3.3 : 2.1; let v = d > hold + 0.4 ? d > 6 ? C.run : 3.4 : d < hold - 0.8 ? -1.5 : 0, x = f.x * v + f.z * e.side * 1.1, z = f.z * v - f.x * e.side * 1.1;
      for (const o of s.enemies) if (o !== e && tearer(o) && o.state !== 'dead' && o.state !== 'dormant') { const q = hdist(o.p, e.p); if (q < 1.5 && q > 0.01) { x += (e.p.x - o.p.x) / q * 1.6; z += (e.p.z - o.p.z) / q * 1.6; } }
      const k = s.arsenal.slow(e.id), l = Math.hypot(x, z) * k; if (s.fight.nudge(e, x * k * DT, z * k * DT, false, 0.3) === 'ok') e.speed = l; this.far.set(e, this.gone(e) + e.speed * DT * (v < 0 ? -1 : 1));
    }
    this.rest.set(e, wait); return true;
  }
}
