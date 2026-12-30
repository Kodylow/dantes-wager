import type { V3 } from '../types.ts';
import type { Enemy, Sim } from '../sim.ts';
import { DT, angDiff, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import type { Hit } from '../combat/moves.ts';
import { BREED, BREED_MOVES } from './moves.ts';

/** Two brothers in one piece of ice. `yaw`: from the first to the second. `mode`: what the two of them are at. `lead`: which goes before when they ram. `far`: metres they have gone, for their feet. */
export interface Pair { id: string; a: Enemy; b: Enemy; c: V3; yaw: number; bound: boolean; mode: 'turn' | 'ram' | 'whirl' | 'butt'; t: number; wait: number; rows: number; cracks: number; melt: number; struck: boolean; lead: 0 | 1; far: number; /** Which way that was: 1, the first goes forward. */ way: number; /** Alone: seconds until they next go for each other; whether they are running at it. */ spite: number; hate: boolean; hit: boolean }
const RUNS = new Set(['chase', 'circle', 'windup', 'strike', 'recover', 'idle']);
export const ram = (e: Enemy) => e.spawn.breed === 'ram';

/** "Clamp never bound together wood with wood / So strongly; whereat they, like two he-goats, / Butted together, so much wrath o'ercame them" (32.49-51): the sons of Alberto, who killed each other. They stand breast to breast in one ice and turn an iced back to whoever comes. Between them, from the side, a strong blow goes in like a wedge, and so does fire, or a wall at a run. Parted, each has left half his face on the other, and hates him more than Dante: whoever stands between the two is butted from both sides, and whoever steps out lets them have each other. That they walk is ours. */
export class Rams {
  private s: Sim; private pairs: Pair[] | null = null; private told = false; private rest = new WeakMap<Enemy, number>();
  constructor(s: Sim) { this.s = s; }
  reset() { this.pairs = null; }
  get all(): Pair[] {
    if (this.pairs) return this.pairs; const out: Pair[] = [], of = new Map<string, Enemy>();
    for (const e of this.s.enemies) if (ram(e)) { const k = `${e.spawn.group} ${e.spawn.pair ?? ''}`, a = of.get(k); if (!a) { of.set(k, e); continue; } of.delete(k); const yaw = a.spawn.yaw, f = fwd(yaw); out.push({ id: a.id, a, b: e, c: { x: a.spawn.p.x + f.x * BREED.ram.half, y: a.spawn.p.y, z: a.spawn.p.z + f.z * BREED.ram.half }, yaw, bound: a.state !== 'dead' && e.state !== 'dead', mode: 'turn', t: 0, wait: 1.4, rows: 0, cracks: 0, melt: 0, struck: false, lead: 0, far: 0, way: 1, spite: 2, hate: false, hit: false }); }
    return this.pairs = out;
  }
  of(e: Enemy) { return ram(e) ? this.all.find(p => p.a === e || p.b === e) ?? null : null; }
  /** Still in one piece with his brother. */
  bound(e: Enemy) { return !!this.of(e)?.bound; }
  private say(p: Pair, as: 'ice' | 'crack' | 'part' | 'ram' | 'butt' | 'melt', at: V3 = p.c) { this.s.emit({ t: 'ram', p: { ...at, y: at.y + 1.3 }, id: p.id, as }); }
  /** How far from the seam Dante stands: 0 before one of their backs, 1 right at the side of them. */
  private aside(p: Pair) { const P = this.s.player.p; return Math.abs(Math.sin(angDiff(yawOf(P.x - p.c.x, P.z - p.c.z), p.yaw))); }
  /** A blow of his meets the two of them. Null: this one is alone, and it goes in as into anybody. */
  ward(e: Enemy, h: Pick<Hit, 'dmg' | 'poise' | 'stop' | 'way'>): 'ice' | 'in' | null {
    const p = this.of(e), s = this.s, C = BREED.ram; if (!p?.bound) return null; const strong = h.poise >= T.guard.breaks, open = p.mode === 'butt' || p.mode === 'ram' && !!e.act && p.t > C.ends;
    if (this.aside(p) < C.seam) { this.hurt(p, e, h.dmg * C.ice); this.say(p, 'ice', e.p); if (!this.told) { this.told = true; s.tell('Their backs are ice. Get to the side of them and strike between with {heavy}'); } return 'ice'; }
    this.hurt(p, e, h.dmg); if (strong) { p.cracks += open ? 2 : 1; this.say(p, 'crack'); s.hitstop = Math.max(s.hitstop, 5); if (p.cracks >= C.cracks) this.part(p); } return 'in';
  }
  /** Something thrown or asked for. True: it is dealt with. */
  smitten(e: Enemy, h: { dmg: number; poise: number; opens?: boolean }): boolean {
    const p = this.of(e); if (!p?.bound) return false; this.hurt(p, e, h.dmg * 0.5); this.say(p, 'crack', e.p); if (h.opens || h.poise >= T.guard.breaks) { p.cracks++; if (h.opens || p.cracks >= BREED.ram.cracks) this.part(p); } return true;
  }
  /** Fire lets go what the frost has hold of. */
  warmed(e: Enemy, dmg: number): boolean { const p = this.of(e); if (!p?.bound) return false; this.hurt(p, e, dmg * 0.5); p.melt += dmg; if (p.melt > BREED.ram.thaws) { this.say(p, 'melt'); this.part(p); } return true; }
  private hurt(p: Pair, e: Enemy, dmg: number) { e.hp = Math.max(1, e.hp - dmg); e.seen = 1; e.calm = 0; if (e.hp < T.enemy.umbra.hp * BREED.ram.gives) this.part(p); }
  /** The ice goes, and takes what it held of both. */
  part(p: Pair, soft = false) {
    if (!p.bound) return; const s = this.s, C = BREED.ram; p.bound = false; p.hate = false; p.spite = C.spite; this.say(p, 'part'); s.hitstop = Math.max(s.hitstop, 8);
    for (const [e, k] of [[p.a, -1], [p.b, 1]] as const) { if (e.state === 'dead' || e.state === 'dormant') continue; e.act = null; e.struck = false; if (!RUNS.has(e.state)) continue; const f = fwd(p.yaw); e.hp = Math.max(1, e.hp - C.tears); e.state = 'stagger'; e.t = C.reels; e.push = { x: f.x * k * (soft ? 2.5 : 5), z: f.z * k * (soft ? 2.5 : 5) }; }
    s.tell('Parted, they hate each other more than you. Step out from between them');
  }
  /** Once a tick, before they move. */
  step() {
    const s = this.s, C = BREED.ram; if (!s.level.enemies.some(e => e.breed === 'ram')) return;
    for (const p of this.all) {
      const { a, b } = p; if (a.state === 'dormant' && b.state === 'dormant') continue; if (!p.bound) { this.hating(p); continue; }
      if ([a, b].some(e => !RUNS.has(e.state) || s.arsenal.held(e.id))) { this.part(p, true); continue; } this.joined(p); void C;
    }
  }
  private place(p: Pair) { const f = fwd(p.yaw), h = BREED.ram.half; for (const [e, k] of [[p.a, -1], [p.b, 1]] as const) { e.p.x = p.c.x + f.x * h * k; e.p.z = p.c.z + f.z * h * k; e.p.y = this.s.world.ground(e.p.x, e.p.z, p.c.y + T.step, 0.05)?.y ?? p.c.y; if (Math.abs(e.p.y - p.c.y) > T.step) e.p.y = p.c.y; e.yaw = k < 0 ? p.yaw : p.yaw + Math.PI; e.push = { x: 0, z: 0 }; } }
  /** Moves the two of them, whoever goes before first against the stone. */
  private go(p: Pair, f: { x: number; z: number }, v: number): 'ok' | 'wall' | 'edge' {
    const ax = fwd(p.yaw), on = f.x * ax.x + f.z * ax.z, e = on > 0 ? p.b : p.a, k = on > 0 ? 1 : -1, was = this.s.fight.nudge(e, f.x * v * DT, f.z * v * DT, false, 0.4); const x = e.p.x - ax.x * BREED.ram.half * k, z = e.p.z - ax.z * BREED.ram.half * k, l = Math.hypot(x - p.c.x, z - p.c.z); p.c = { x, y: e.p.y, z }; p.far += l; p.way = on > 0 ? 1 : -1; return was;
  }
  private joined(p: Pair) {
    const s = this.s, P = s.player, C = BREED.ram, { a, b } = p, d = hdist(p.c, P.p), to = yawOf(P.p.x - p.c.x, P.p.z - p.c.z); p.t += DT; p.wait -= DT; a.poise = b.poise = T.enemy.umbra.poise; a.calm += DT; b.calm += DT;
    if (a.state === 'idle' && b.state === 'idle' && (d > 20 || Math.abs(p.c.y - P.p.y) > 4)) { this.place(p); return; } a.seen = b.seen = 1;
    const near = Math.abs(angDiff(to, p.yaw)) < Math.PI / 2 ? p.yaw : p.yaw + Math.PI, off = angDiff(to, near); a.speed = b.speed = 0;
    if (p.mode === 'ram') return this.ramming(p, to);
    if (p.mode === 'whirl') return this.whirling(p);
    if (p.mode === 'butt') { for (const [i, at] of [0.42, 1.22].entries()) if (p.rows === i && p.t >= at) { p.rows++; this.say(p, 'butt'); } if (p.t >= C.butts) { p.mode = 'turn'; p.t = 0; } a.state = b.state = 'chase'; this.place(p); return; }
    a.state = b.state = 'chase'; a.act = b.act = null; const w = clamp(off, -C.turn * DT, C.turn * DT); p.yaw += w; if (Math.abs(w) > 0.004) { p.far += Math.abs(w) * 0.6; a.speed = b.speed = 0.6; }
    if (d > C.near && Math.abs(off) < 0.9) { const f = fwd(near); if (this.go(p, f, C.v) !== 'edge') a.speed = b.speed = C.v; }
    if (P.state !== 'dead' && P.state !== 'finish' && p.wait <= 0 && Math.abs(p.c.y - P.p.y) < 1) {
      if (d < C.to && d > C.from && Math.abs(off) < 0.22 && !s.enemies.some(o => o !== a && o !== b && o.act)) { p.mode = 'ram'; p.t = 0; p.struck = false; p.lead = near === p.yaw ? 1 : 0; s.fight.start(p.lead ? b : a, 'ram'); p.wait = (C.every[0] + s.rand() * (C.every[1] - C.every[0])) / s.ease; this.place(p); return; }
      if (d < 2.2 && p.wait < -0.35 && !s.enemies.some(o => o !== a && o !== b && o.act)) { p.mode = 'whirl'; p.t = 0; s.fight.start(a, 'whirl'); p.wait = C.every[0] / s.ease; }
    }
    this.place(p);
  }
  /** Half a step back, once round, and then they are at each other over whose fault it was. */
  private whirling(p: Pair) {
    const s = this.s, C = BREED.ram, { a, b } = p, m = BREED_MOVES.ram.whirl!, h = m.hits[0]!, A = a.act; if (!A) { p.mode = 'turn'; p.t = 0; return; } A.t += DT; p.t = A.t; b.state = 'chase'; const [on, off] = C.whirls, w = A.t < 0.25 ? 0 : A.t < on ? -0.9 / (on - 0.25) : A.t < off ? (Math.PI * 2 + 0.9) / (off - on) : 0;
    p.yaw += w * DT; p.far += Math.abs(w) * DT * BREED.ram.half; a.speed = b.speed = Math.abs(w) > 3 ? 4 : w ? 0.6 : 0; if (A.t < h.from) { a.state = 'windup'; a.t = h.from - A.t; } else if (A.t < h.to) { a.state = 'strike'; a.t = h.to - A.t; if (A.t - DT < h.from) this.say(p, 'ram'); const at = a.p; if (!a.struck) { a.p = { ...p.c }; s.fight.blow(a, h, m); a.p = at; } if (a.act !== A) { p.mode = 'turn'; return; } } else { a.state = 'recover'; a.t = m.dur - A.t; }
    this.place(p); if (A.t >= m.dur) { a.act = null; a.landed = false; const hit = a.struck; a.struck = false; if (hit) { p.mode = 'turn'; p.t = 0; } else this.quarrel(p); }
  }
  private quarrel(p: Pair) { p.mode = 'butt'; p.t = 0; p.rows = 0; p.a.act = p.b.act = null; p.wait = Math.max(p.wait, 2.2); }
  /** One drives, the other goes backward before him, and what they weigh is behind that back. */
  private ramming(p: Pair, to: number) {
    const s = this.s, C = BREED.ram, e = p.lead ? p.b : p.a, o = p.lead ? p.a : p.b, m = BREED_MOVES.ram.ram!, h = m.hits[0]!, A = e.act; if (!A) { p.mode = 'turn'; p.t = 0; return; } A.t += DT; p.t = A.t;
    const face = p.lead ? p.yaw : p.yaw + Math.PI; if (A.t < m.track) p.yaw += clamp(angDiff(to, face), -C.turn * 1.5 * DT, C.turn * 1.5 * DT); const f = fwd(p.lead ? p.yaw : p.yaw + Math.PI); o.state = 'chase';
    if (A.t < C.goes) { e.state = 'windup'; e.t = h.from - A.t; if (A.t > 0.2 && A.t < 0.6) { this.go(p, { x: -f.x, z: -f.z }, 1.6); a_(p, 1.6); } }
    else if (A.t < C.ends) {
      const was = this.go(p, f, C.rush); a_(p, C.rush); if (A.t - DT < C.goes) this.say(p, 'ram'); e.state = 'strike'; e.t = C.ends - A.t;
      if (was === 'wall') { this.say(p, 'crack', e.p); s.emit({ t: 'slam', p: { ...e.p }, target: e.id, on: 'wall', speed: C.rush }); this.part(p); return; } if (was === 'edge') A.t = Math.max(A.t, C.ends);
      if (!p.struck && A.t >= h.from) { const yaw = e.yaw; e.yaw = yawOf(f.x, f.z); const had = e.struck; s.fight.blow(e, h, m); e.yaw = yaw; if (e.struck && !had) p.struck = true; if (e.act !== A) { p.mode = 'turn'; if (p.bound) this.part(p); return; } }
    } else { e.state = 'recover'; e.t = m.dur - A.t; const v = C.rush * Math.max(0, 1 - (A.t - C.ends) / 0.3); if (v > 0.5) { this.go(p, f, v * 0.5); a_(p, v * 0.5); } }
    if (A.t >= m.dur) { e.act = null; e.landed = false; const hit = e.struck; e.struck = false; if (hit) { p.mode = 'turn'; p.t = 0; } else this.quarrel(p); }
    this.place(p);
  }
  /** Alone: now and then each forgets Dante for the other. */
  private hating(p: Pair) {
    const s = this.s, C = BREED.ram, { a, b } = p, P = s.player; if ([a, b].some(e => e.state === 'dead' || e.state === 'dormant')) { p.hate = false; return; } p.spite -= DT; const can = [a, b].every(e => (e.state === 'chase' || e.state === 'circle') && !e.act && !s.arsenal.held(e.id)), d = hdist(a.p, b.p);
    if (!p.hate) { if (p.spite <= 0 && can && d > 3 && d < 14 && Math.abs(a.p.y - b.p.y) < 0.6 && s.world.ray({ ...a.p, y: a.p.y + 1 }, { ...b.p, y: b.p.y + 1 }) >= 1) { p.hate = true; p.t = 0; p.hit = false; this.say(p, 'ram', a.p); } return; }
    p.t += DT; if (!can || p.t > 3) { p.hate = false; p.spite = C.spite; return; }
    // Whoever is between them has it from both.
    if (!p.hit && p.t > 0.25) for (const [e, o] of [[a, b], [b, a]] as const) { const q = hdist(e.p, P.p); if (q < 1.15 && Math.abs(angDiff(yawOf(P.p.x - e.p.x, P.p.z - e.p.z), yawOf(o.p.x - e.p.x, o.p.z - e.p.z))) < 0.7 && Math.abs(e.p.y - P.p.y) < 1) { p.hit = true; s.hurt(C.between, e.p, 'blow', e.id, { react: 'stagger', way: 'thrust', push: 2, stop: 6 }); } }
    if (d < 1.15) { p.hate = false; p.spite = C.spite + s.rand() * 3; const x = (b.p.x - a.p.x) / d, z = (b.p.z - a.p.z) / d; this.say(p, 'butt', { x: (a.p.x + b.p.x) / 2, y: a.p.y, z: (a.p.z + b.p.z) / 2 }); s.hitstop = Math.max(s.hitstop, 4); for (const [e, k] of [[a, -1], [b, 1]] as const) { e.hp = Math.max(1, e.hp - C.dashed); e.act = null; e.state = 'stagger'; e.t = C.stuns; e.push = { x: x * 4 * k, z: z * 4 * k }; } }
  }
  /** One of them, one tick. True: nothing else is to move it. */
  tick(e: Enemy): boolean {
    if (!ram(e)) return false; const p = this.of(e), s = this.s, P = s.player, C = BREED.ram; if (!p || e.state === 'dormant' || e.state === 'dead') return false; if (p.bound) return true;
    if (!RUNS.has(e.state) || e.state === 'recover' && !e.act || s.arsenal.held(e.id)) return false; if (e.act) return false; let wait = (this.rest.get(e) ?? 1) - DT; const o = e === p.a ? p.b : p.a;
    if (p.hate) { const to = yawOf(o.p.x - e.p.x, o.p.z - e.p.z), f = fwd(to); e.yaw = turn(e.yaw, to, 12 * DT); e.state = 'chase'; e.speed = C.hates; if (s.fight.nudge(e, f.x * C.hates * DT, f.z * C.hates * DT, false, 0.3) !== 'ok') p.t += DT * 4; return true; }
    const d = hdist(e.p, P.p), to = yawOf(P.p.x - e.p.x, P.p.z - e.p.z), f = fwd(to); e.state = 'chase'; e.calm += DT; e.yaw = turn(e.yaw, to, 8 * DT); e.speed = 0;
    if (P.state === 'dead' || P.state === 'finish') return true; const busy = s.enemies.some(q => q !== e && q.act);
    if (wait <= 0 && !busy && d < 3 && Math.abs(e.p.y - P.p.y) < 1) { s.fight.start(e, 'gore'); wait = C.gores[0] + s.rand() * (C.gores[1] - C.gores[0]); }
    else { const hold = busy || wait > 0.4 ? 3.4 : 2.2, side = e === p.a ? 1 : -1, v = d > hold + 0.4 ? C.run : d < hold - 0.8 ? -1.6 : 0, x = f.x * v + f.z * side * 1.1, z = f.z * v - f.x * side * 1.1, l = Math.hypot(x, z); if (s.fight.nudge(e, x * DT, z * DT, false, 0.3) === 'ok') e.speed = l; }
    this.rest.set(e, wait); return true;
  }
}
const a_ = (p: Pair, v: number) => { p.a.speed = p.b.speed = v; };
