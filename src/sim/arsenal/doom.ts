import type { V3 } from '../types.ts';
import type { Enemy, Sim } from '../sim.ts';
import type { Source } from './types.ts';
import { angDiff, clamp, DT, fwd, hdist, v, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { MEET, Meets } from './meet.ts';

/** The great answers: God's own wrath, asked for once and falling on everyone at once. What is nearest to his hand decides which. */
export type DoomKind = 'wind' | 'fire' | 'water' | 'earth' | 'ice';
export type DoomPhase = 'let' | 'fall' | 'burst' | 'end';
export const DOOM = {
  /** Out of 100. Righteous or not it is God's wrath: in his own, it takes that instead and leaves him calm. */ cost: 50, start: 60,
  /** Seconds: when it is let go, how long he stands, when he may guard and strike again. */ at: 0.36, dur: 0.95, guard: 0.62, light: 0.7,
  /** How far off a source of its element may lie. */ far: 6,
  wind: { len: 19, speed: 34, arc: 0.95, dmg: 26, out: 21, up: 6.5, secs: 1.3 },
  fire: { len: 22, speed: 15, half: 5.2, dmg: 120, out: 8, up: 5, every: 2.6 },
  water: { len: 24, speed: 13, half: 6.4, dmg: 24, ride: 1.25, end: 92, out: 12, up: 4.5 },
  earth: { ahead: 5.5, r: 8.5, dmg: 20, up: 2.9, falls: 1, /** Seconds more until it is down. */ lands: 0.14, end: 140, secs: 1.7 },
  ice: { lift: 0.62, speed: 27, len: 21, r: 1.9, dmg: 95, burst: 5.2, end: 110, self: 420 },
} as const;
/** Where each comes from. Shown in the menus and in docs/POWERS.md. */
export const DOOMS: Record<DoomKind, { name: string; source: Source }> = {
  wind: { name: 'The Infernal Hurricane', source: { ref: '5.32', line: 'Hurtles the spirits onward in its rapine;', ours: 'That it comes when he asks. It is the wind that already punishes this Hell.' } },
  fire: { name: 'The Rain Turned Aside', source: { ref: '14.16', line: 'Vengeance of God, O how much oughtest thou', ours: 'That the fire which falls on the burning sand can be sent along the ground.' } },
  water: { name: 'The Closing Sea', source: { ref: '26.142', line: 'Until the sea above us closed again.”', ours: 'That the sea which closed over Ulysses closes over his enemies.' } },
  earth: { name: 'The Ruin', source: { ref: '12.45', line: 'Both here and elsewhere made such overthrow.', ours: 'That the shaking which broke Hell when Christ came down to it is not over.' } },
  ice: { name: 'The Lake of Glass', source: { ref: '32.24', line: 'The semblance had of glass, and not of water.', ours: 'That one of them can be shut in it, and thrown.' } },
};
/** One of them at work. `at`: its front, or its middle, or the body thrown. `r`: its true edge now. */
export interface Doom { id: number; kind: DoomKind; from: V3; at: V3; yaw: number; t: number; /** How far it can go before stone stops it. */ len: number; r: number; met: string[]; over: boolean; foe: string | null; left: number; phase: number }

/** Bodies thrown by one keep their speed in the air until they meet something. */
interface Thrown { x: number; z: number; t: number }

export class Dooms {
  readonly live: Doom[] = []; private s: Sim; private next = 1; private air = new Map<string, Thrown>(); /** Where each one thrown stood before. */ private stood = new Map<string, V3>();
  /** What the wind has become where it crossed fire or water. */ readonly meets: Meets; private last: { kind: DoomKind; at: number } | null = null;
  constructor(s: Sim) { this.s = s; this.meets = new Meets(s, { hurl: (...a) => this.hurl(...a), steer: (id, x, z) => { const a = this.air.get(id); if (!a) return false; a.t = 0; a.x = x; a.z = z; return true; }, foes: met => this.foes(met) }); }
  get busy() { return this.live.some(d => !d.over); }
  reset() { this.live.length = 0; this.air.clear(); this.stood.clear(); this.meets.reset(); this.last = null; }
  /** Which one would answer now. */
  kind(): DoomKind | null {
    const s = this.s, P = s.player, H = P.hand, g = s.level.gifts?.wrath; if (g === false) return null;
    if (P.state === 'air') return 'earth'; if (H?.element === 'foe') return 'ice'; if (H && H.element !== 'arrow' && H.element !== 'light') return H.element as DoomKind;
    // After fire, or the sea, comes the wind: it takes up what they left.
    if (this.last && (this.last.kind === 'fire' || this.last.kind === 'water') && s.time - this.last.at < MEET.within) return 'wind';
    const near = s.matter.reach(P.p, s.gaze, DOOM.far, undefined, 'hero').find(o => o.amount > 0.3); return near ? near.kind === 'steam' ? 'water' : near.kind : g ?? 'wind';
  }
  private foes(met: string[] = []) { return this.s.fight.live().filter(e => e.state !== 'held' && !met.includes(e.id)); }
  private seen(a: V3, e: Enemy) { return this.s.world.ray(v(a.x, a.y + 1.3, a.z), v(e.p.x, e.p.y + 1.3, e.p.z)) >= 0.97; }
  private tell(d: Doom, phase: DoomPhase, p: V3 = d.at) { this.s.emit({ t: 'doom', p: { ...p }, id: d.id, kind: d.kind, phase, yaw: d.yaw }); }

  let(kind: DoomKind, p: V3, yaw: number, foe: string | null = null) {
    const s = this.s, f = fwd(yaw), D = DOOM[kind], long = 'len' in D ? D.len : 0; let len = long;
    if (long) { const a = v(p.x, p.y + 1.4, p.z), k = s.world.ray(a, v(a.x + f.x * long, a.y, a.z + f.z * long)); len = Math.max(1.5, long * k); }
    const d: Doom = { id: this.next++, kind, from: { ...p }, at: { ...p }, yaw, t: 0, len, r: 0, met: [], over: false, foe: null, left: 0, phase: 0 };
    if (kind === 'earth') d.at = this.middle(p, yaw);
    if (kind === 'ice') { const e = s.fight.foe(foe) ?? this.chosen(p, yaw); if (e) { d.foe = e.id; e.act = null; e.state = 'held'; e.push.x = e.push.z = 0; d.at = { ...e.p }; s.arsenal.cling(e.id, 'ice', 1); } }
    this.live.push(d); this.last = { kind, at: s.time }; if (kind === 'wind') { this.meets.scent(d); s.matter.gust(p, yaw, 3, 'hero'); } this.tell(d, 'let');
  }
  /** The ground breaks where most of them stand, not under his own feet. */
  private middle(p: V3, yaw: number): V3 {
    const f = fwd(yaw), E = DOOM.earth, m = v(p.x + f.x * E.ahead, p.y, p.z + f.z * E.ahead), near = this.foes().filter(e => hdist(e.p, m) < E.r + 2 && Math.abs(e.p.y - p.y) < 3); if (!near.length) return m;
    const x = near.reduce((n, e) => n + e.p.x, 0) / near.length, z = near.reduce((n, e) => n + e.p.z, 0) / near.length; return v((x + m.x) / 2, p.y, (z + m.z) / 2);
  }
  /** The one lifted: the nearest that he faces. */
  private chosen(p: V3, yaw: number) { return this.foes().filter(e => hdist(e.p, p) < 11 && Math.abs(angDiff(yawOf(e.p.x - p.x, e.p.z - p.z), yaw)) < 1.1 && this.seen(p, e)).sort((a, b) => hdist(a.p, p) - hdist(b.p, p))[0] ?? null; }
  /** Hurts one, and sends it off with this speed. The brute is too heavy to fly far, but nothing stands. */
  private hurl(e: Enemy, dmg: number, x: number, up: number, z: number, tears = false) {
    const s = this.s, heavy = e.spawn.kind === 'brute' ? 0.55 : 1, l = Math.hypot(x, z) || 1, f = { x: x / l, z: z / l }; if (!this.stood.has(e.id)) this.stood.set(e.id, { ...e.p }); s.fight.toss(e, { dmg, poise: 60, push: 1, tears, force: Math.max(1.4, l * 0.2) }, f, up * heavy); this.air.set(e.id, { x: x * heavy, z: z * heavy, t: 0 });
  }
  /** Bodies in the air fly on; the push of an ordinary blow would die in a step or two. */
  private flying() {
    for (const [id, a] of this.air) {
      const e = this.s.enemies.find(q => q.id === id); a.t += DT; const up = e && (e.state === 'launch' || e.state === 'fall' || e.state === 'dead' && e.hurled === 2);
      if (!e || !up || a.t > 4 || a.t > DT * 1.5 && !e.push.x && !e.push.z && Math.hypot(a.x, a.z) > 1) { this.air.delete(id); if (e && !up) { e.push.x *= 0.5; e.push.z *= 0.5; } continue; }
      if (e.still > 0) continue; const k = Math.exp(-DT * 0.35); a.x *= k; a.z *= k; e.push.x = a.x; e.push.z = a.z; if (e.state !== 'dead') e.hurled = 1;
    }
  }
  /** Whoever comes to his feet on a wall or a roof that he was thrown up to would wait there for ever, out of reach: he goes over the edge again, back to where he stood. */
  private landed() {
    for (const [id, p] of [...this.stood]) {
      const e = this.s.enemies.find(q => q.id === id); if (!e || e.state === 'dead' || e.state === 'dormant' || e.state === 'held') { this.stood.delete(id); continue; } if (e.state === 'launch' || e.state === 'fall' || e.state === 'down') continue;
      if (e.p.y < p.y + 2.5) { this.stood.delete(id); continue; } const x = p.x - e.p.x, z = p.z - e.p.z, l = Math.hypot(x, z) || 1, k = clamp(l, 5, 14) / l; this.hurl(e, 0, x * k, 4.5, z * k);
    }
  }
  step() {
    for (const d of this.live) { d.t += DT; if (!d.over) this[d.kind](d, fwd(d.yaw)); } for (let i = this.live.length - 1; i >= 0; i--) if (this.live[i].over && (this.live[i].left += DT) > 2.5) this.live.splice(i, 1); this.meets.step(); this.flying(); this.landed();
  }
  private end(d: Doom) { d.over = true; d.left = 0; this.tell(d, 'end'); }
  /** Sets its front `m` metres on, on whatever floor is there. */
  private front(d: Doom, f: { x: number; z: number }, m: number) { d.at.x = d.from.x + f.x * m; d.at.z = d.from.z + f.z * m; const g = this.s.world.ground(d.at.x, d.at.z, d.at.y + 1.6, 0.2); if (g && g.y > d.at.y - 3) d.at.y = g.y; d.r = m; }
  /** How far along the line of it a body is, and how far to the side. */
  private lane(d: Doom, f: { x: number; z: number }, e: Enemy) { const x = e.p.x - d.from.x, z = e.p.z - d.from.z; return { on: x * f.x + z * f.z, off: x * f.z - z * f.x }; }

  /** A rank is picked up and carried off: over the edge, if there is one. */
  private wind(d: Doom, f: { x: number; z: number }) {
    const W = DOOM.wind; this.front(d, f, Math.min(W.len, 2 + d.t * W.speed));
    for (const e of this.foes(d.met)) {
      const x = e.p.x - d.from.x, z = e.p.z - d.from.z, l = Math.hypot(x, z); if (l > d.r || Math.abs(e.p.y - d.from.y) > 4 || l > 1.6 && Math.abs(angDiff(yawOf(x, z), d.yaw)) > W.arc || !this.seen(d.from, e)) continue;
      d.met.push(e.id); const k = W.out * (1 - 0.4 * l / W.len), q = l > 0.4 ? { x: x / l * 0.5 + f.x * 0.5, z: z / l * 0.5 + f.z * 0.5 } : f; const c = this.meets.into(d, e), wet = this.meets.wet(e); if (wet && !c) this.hurl(e, Math.min(W.dmg, e.hp - 1), q.x * k * 0.55, W.up + 1.5 + this.s.rand() * 2, q.z * k * 0.55); /* heavy with water: not so far, and into the lightning */ else if (c) this.hurl(e, Math.min(W.dmg, e.hp - 1), c.x, W.up, c.z); else this.hurl(e, W.dmg, q.x * k, W.up + this.s.rand() * 3, q.z * k, this.s.rand() < 0.4); this.meets.pass(d, e);
    }
    this.meets.pass(d, null);
    if (d.t >= W.secs) this.end(d);
  }
  /** A wall of it goes through them and leaves the floor burning. */
  private fire(d: Doom, f: { x: number; z: number }) {
    const s = this.s, F = DOOM.fire, m = 1.2 + d.t * F.speed; this.front(d, f, Math.min(d.len, m));
    for (const e of this.foes(d.met)) { const { on, off } = this.lane(d, f, e); if (on > d.r + 0.6 || on < d.r - 2.2 || Math.abs(off) > F.half || Math.abs(e.p.y - d.at.y) > 2.6 || !this.seen(d.from, e)) continue; d.met.push(e.id); const n = (s.rites.nature(e.id, 'fire') > 0 ? 1 : 0.4); this.hurl(e, F.dmg * n, f.x * F.out + f.z * off * 0.7, F.up + s.rand() * 2, f.z * F.out - f.x * off * 0.7); s.arsenal.cling(e.id, 'fire', 1); }
    s.ground.ignite(d.at, 2.4); if (d.r >= d.phase * F.every + 2) { d.phase++; for (const o of [-3.4, 0, 3.4]) { const p = v(d.at.x + f.z * o, d.at.y, d.at.z - f.x * o); if (s.world.ground(p.x, p.z, p.y + 0.5, 0.05)) s.matter.spawn('fire', 0.75, v(p.x, p.y + 0.2, p.z), v(0, 0, 0), 'wrath') /* it does not burn whoever called it */; } }
    if (m >= d.len) this.end(d);
  }
  /** A wave sweeps the hall and takes them with it, to the wall or the edge. */
  private water(d: Doom, f: { x: number; z: number }) {
    const s = this.s, W = DOOM.water, m = 1 + d.t * W.speed; this.front(d, f, Math.min(d.len, m));
    for (const e of this.foes(d.met)) { const { on, off } = this.lane(d, f, e); if (on > d.r + 0.8 || on < d.r - 2.4 || Math.abs(off) > W.half || Math.abs(e.p.y - d.at.y) > 3 || !this.seen(d.from, e)) continue; d.met.push(e.id); this.hurl(e, W.dmg, f.x * W.speed, 3, f.z * W.speed); s.arsenal.cling(e.id, 'water', 1); }
    // Its spray reaches further than it does: whoever stands beside it, or past where it breaks, is wet through.
    for (const e of this.foes(d.met)) { const { on, off } = this.lane(d, f, e); if (Math.abs(on - d.r) < 4.5 && Math.abs(off) < W.half + 6 && Math.abs(e.p.y - d.at.y) < 3 && !s.arsenal.ails.get(e.id)?.has('soaked') && this.seen(d.from, e)) s.arsenal.cling(e.id, 'water', 1); }
    // Whoever is in it stays in it, turning over, until it breaks.
    for (const id of d.met) { const e = s.enemies.find(q => q.id === id), a = this.air.get(id); if (!e || !a || e.state !== 'launch' && e.state !== 'dead') continue; const g = s.world.ground(e.p.x, e.p.z, e.p.y + 0.6, 0.1); if (!g || g.y < e.p.y - 3) continue; const { on } = this.lane(d, f, e), k = e.spawn.kind === 'brute' ? 0.7 : 1; a.t = 0; a.x = f.x * W.speed * k * clamp(1 + (d.r - 0.5 - on) * 0.25, 0.6, 1.5); a.z = f.z * W.speed * k * clamp(1 + (d.r - 0.5 - on) * 0.25, 0.6, 1.5); e.vy = (g.y + W.ride + 0.35 * Math.sin(d.t * 7 + e.spawn.p.x) - e.p.y) * 7; }
    s.ground.douse(d.at, 3); for (const b of s.matter.bodies) if (b.kind === 'fire' && b.at !== 'held') { const x = b.p.x - d.from.x, z = b.p.z - d.from.z, on = x * f.x + z * f.z; if (Math.abs(on - d.r) < 1.5 && Math.abs(x * f.z - z * f.x) < W.half) b.m = 0; }
    if (m < d.len) return; for (const id of d.met) { const e = s.fight.foe(id); if (e && e.state === 'launch') this.hurl(e, W.end, f.x * W.out + (s.rand() - 0.5) * 6, W.up + s.rand() * 2, f.z * W.out + (s.rand() - 0.5) * 6); }
    for (const o of [-4, -1.4, 1.4, 4]) s.matter.spawn('water', 1.6, v(d.at.x + f.z * o - f.x * 1.2, d.at.y + 0.6, d.at.z - f.x * o - f.z * 1.2), v(f.x * 2, 1, f.z * 2), 'hero'); this.tell(d, 'burst'); this.end(d);
  }
  /** The floor is flung up with them on it, and comes down as anything flung up does: nothing hangs. */
  private earth(d: Doom) {
    const s = this.s, E = DOOM.earth; d.r = Math.min(E.r, 1 + d.t * 26);
    if (!d.phase) for (const e of this.foes(d.met)) { const l = hdist(e.p, d.at); if (l > d.r || Math.abs(e.p.y - d.at.y) > 2.5) continue; d.met.push(e.id); this.hurl(e, E.dmg, 0, 8, 0); }
    if (d.t <= DT * 1.5) s.matter.toss(d.at, E.r, 6.5, 'hero');
    const mine = d.met.map(id => s.fight.foe(id)).filter((e): e is Enemy => !!e && e.state === 'launch');
    // One throw for each: up and down again in the time the floor takes, whenever it reached him.
    const u = Math.min(1, (d.t + DT) / (E.falls + E.lands)), arc = 4 * u * (1 - u); for (const [i, e] of mine.entries()) { const l = hdist(e.p, d.at), y = d.at.y + 0.02 + (E.up * (1.15 - 0.45 * l / E.r) + (i * 0.618 % 1) * 0.9) * (e.spawn.kind === 'brute' ? 0.6 : 1) * arc; if (d.phase < 2) e.vy = clamp((y - e.p.y) / DT, -30, 16) + T.lift.g * DT; }
    if (d.t < E.falls) return; if (!d.phase) d.phase = 1;
    if (d.phase === 1 && d.t >= E.falls + E.lands) {
      d.phase = 2; this.tell(d, 'fall'); for (const e of s.fight.live()) if (d.met.includes(e.id) && e.state !== 'held') { const x = e.p.x - d.at.x, z = e.p.z - d.at.z, l = Math.hypot(x, z) || 1; e.p.y = Math.max(s.world.ground(e.p.x, e.p.z, e.p.y + 0.3, 0.1)?.y ?? e.p.y, d.at.y - 1); this.hurl(e, E.end, x / l * 4, 4 + s.rand() * 2.5, z / l * 4, true); }
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + d.yaw, p = v(d.at.x + Math.sin(a) * 4.5, d.at.y + 2, d.at.z + Math.cos(a) * 4.5); if (hdist(p, s.player.p) > 2.5) s.matter.spawn('earth', 0.9, p, v(0, -6, 0), 'hero'); }
    }
    if (d.t >= E.secs) this.end(d);
  }
  /** One of them is lifted, shut in ice, and thrown through the rest. */
  private ice(d: Doom, f: { x: number; z: number }) {
    const s = this.s, I = DOOM.ice, e = d.foe ? s.enemies.find(q => q.id === d.foe) : undefined;
    if (e && e.state !== 'held') { this.shatter(d, null); return; }
    if (d.t < I.lift) { if (e) { const u = Math.min(1, d.t / I.lift), k = 1 - Math.exp(-DT * 9), y = d.from.y + 2.1 * Math.sin(u * 1.57); e.p.y += (y - e.p.y) * k; d.at = { ...e.p }; } return; }
    if (!d.phase) { // Aimed, now, at where they stand thickest.
      d.phase = 1; const a = d.at; let best = d.yaw, bs = 0; for (const o of this.foes([d.foe ?? ''])) { const l = hdist(o.p, a), y = yawOf(o.p.x - a.x, o.p.z - a.z); if (l > I.len || l < 0.5 || Math.abs(angDiff(y, d.yaw)) > 0.9) continue; const n = this.foes([d.foe ?? '']).filter(q => hdist(q.p, a) < I.len && Math.abs(angDiff(yawOf(q.p.x - a.x, q.p.z - a.z), y)) * hdist(q.p, a) < I.r).length + 1 / (4 + l); if (n > bs) { bs = n; best = y; } }
      d.yaw = best; f = fwd(best); d.from = { ...d.at }; d.len = I.len * s.world.ray(v(a.x, d.at.y - 0.9 + 1, a.z), v(a.x + f.x * I.len, d.at.y + 0.1, a.z + f.z * I.len)); d.t = I.lift; this.tell(d, 'fall');
    }
    const m = Math.min(d.len - 0.4, (d.t - I.lift) * I.speed); d.at = v(d.from.x + f.x * m, d.from.y - 1.5 * Math.min(1, m / 4), d.from.z + f.z * m); d.r = m; const g = s.world.ground(d.at.x, d.at.z, d.at.y + 1.5, 0.1); if (g && d.at.y < g.y + 0.25) d.at.y = g.y + 0.25; if (e) { e.p = { ...d.at }; e.yaw += 11 * DT; }
    for (const o of this.foes([...d.met, d.foe ?? ''])) { const x = o.p.x - d.at.x, z = o.p.z - d.at.z; if (Math.hypot(x, z) > I.r || Math.abs(o.p.y - d.at.y) > 2.4) continue; d.met.push(o.id); const side = Math.sign(x * f.z - z * f.x) || 1; this.hurl(o, I.dmg, f.x * 11 + f.z * side * 6, 5 + s.rand() * 2.5, f.z * 11 - f.x * side * 6, s.rand() < 0.5); s.arsenal.cling(o.id, 'ice', 0.5); }
    if (m >= d.len - 0.45) this.shatter(d, e ?? null);
  }
  private shatter(d: Doom, e: Enemy | null) {
    const s = this.s, I = DOOM.ice; d.phase = 2; this.tell(d, 'burst'); if (e) { e.state = 'launch'; e.t = 9; e.vy = 0; this.hurl(e, I.self, -Math.sin(d.yaw) * 2, 4, -Math.cos(d.yaw) * 2, true); }
    for (const o of this.foes([d.foe ?? ''])) { const x = o.p.x - d.at.x, z = o.p.z - d.at.z, l = Math.hypot(x, z) || 1; if (l > I.burst || Math.abs(o.p.y - d.at.y) > 3) continue; this.hurl(o, I.end, x / l * 9, 5 + s.rand() * 2, z / l * 9, true); s.arsenal.cling(o.id, 'ice', 1); }
    s.rites.shards(d.at, 2, 'hero'); this.end(d);
  }
}
/** Where a body thrown now would come down, for tests and bots. */
export const reachOf = (out: number, up: number) => out * 2 * up / T.lift.g;
