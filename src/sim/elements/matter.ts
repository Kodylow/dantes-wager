import type { Solid, V3, Zone } from '../types.ts';
import type { World } from '../world.ts';
import type { Ground } from './ground.ts';
import { clamp, DT, fwd, hdist, rng, v } from '../math.ts';

/** Loose pieces of the elements: taken from the place, grown, thrown, split, set down, blown about. Seeded, fixed ticks, no input and no damage: whoever fights with them asks for `drain` and decides. */
import { Course, F, type Brook } from './flow.ts';
export type Kind = 'fire' | 'water' | 'ice' | 'earth' | 'steam';
/** Where an element can be taken from. */
export interface Spring {
  id: string; kind: 'fire' | 'water' | 'ice' | 'earth';
  /** A brazier or a heap has a middle and a radius of about a metre; a pool or a frozen lake has a zone whose top is its surface. */ p?: V3; zone?: Zone;
  /** What it holds when full. Default 3. It fills again by itself, over about ten seconds; a brazier that has been put out does not. */ full?: number;
  /** A brazier that begins cold and dead. */ out?: boolean;
  /** Gives what it holds and no more. */ once?: boolean; /** Whoever offers it draws it. */ unseen?: boolean;
  /** Throws a piece at whoever comes within `reach`. */ hurls?: { every: number; mass: number; speed: number; reach: number };
}
export interface Body {
  id: number; kind: Kind; /** 0 to 3. */ m: number; p: V3; v: V3;
  /** `lying`: fire on the ground, a puddle, a block at rest, a cloud. */ at: 'held' | 'loose' | 'lying';
  /** Whose hand it is in or last left. */ by: string | null; /** Seconds since it last changed `at`. */ t: number;
  /** Ice spread thin: a frozen floor, or a floe when `solid` is set. Earth that is flat is mud. */ flat: boolean; /** The solid it stands as. */ solid?: string; yaw: number;
}
export interface Mark { id: string; p: V3; r: number; h: number; safe?: boolean }
/** `hit`: a piece reached a body. `lingers`: it lies there and touches again and again. `react`: `a` met `b`. */
export type MatterEvent =
  | { t: 'hit'; target: string; kind: Kind; mass: number; speed: number; dir: V3; by: string | null; lingers: boolean; body: number; p: V3 }
  | { t: 'react'; a: Kind | 'wind'; b: Kind; size: number; p: V3 } | { t: 'land' | 'burst' | 'caught' | 'thrown'; kind: Kind; mass: number; p: V3; v: V3 }
  | { t: 'gust'; p: V3; yaw: number; strength: number } | { t: 'kindled' | 'quenched'; id: string; p: V3 }
  /** Mud has set hard, in fire or in frost: whoever stood in it is held by the feet. */ | { t: 'set'; by: Kind; p: V3; r: number };
/** What could be taken. */
export interface Offer { from: 'body' | 'spring' | 'ground' | 'stream'; id: number | string; kind: Kind; amount: number; p: V3; /** It is in the air and coming. */ flying: boolean }

export const M = {
  most: 3, least: 0.12, limit: 56, fall: { fire: 5, water: 12, ice: 13, earth: 17, steam: -0.5 } as Record<Kind, number>,
  /** How readily a wind carries it. */ sail: { fire: 0.7, water: 0.3, ice: 0.25, earth: 0.05, steam: 1 } as Record<Kind, number>,
  /** Share of its mass lost each second where it lies. */ waste: { fire: 0.11, water: 0.12, ice: 0.012, earth: 0, steam: 0.3 } as Record<Kind, number>,
  /** Mud: how much of the water it takes for a stone to go soft, how far it spreads, what it loses a second, and what it leaves of a man's pace. */ mud: { needs: 0.4, wide: 1.5, waste: 0.02, foe: 0.42, hero: 0.68 },
  hand: { up: 1.35, side: 0.38, fore: 0.35 }, cone: 0.35, catches: 2.4, shard: 0.22, breaks: 7, gust: { len: 8, wide: 0.6, feeds: 1.3 }, beat: 0.4, refill: 0.3,
} as const;
/** How big it looks and is: a ball in the air or the hand. */
export const girth = (m: number) => 0.27 * Math.cbrt(Math.max(m, 0.02)) * 1.15;
/** How far it covers when it lies. */
export const spread = (b: { kind: Kind; m: number; flat: boolean }) => b.kind === 'fire' ? 0.65 * Math.sqrt(b.m) : b.kind === 'earth' && b.flat ? M.mud.wide * Math.sqrt(b.m) : b.kind === 'water' || b.flat ? 1.05 * Math.sqrt(b.m) : b.kind === 'steam' ? 1.5 * Math.sqrt(b.m) : 0.42 * Math.cbrt(b.m);

interface Host { world: World; ground: Ground; marks(): readonly Mark[]; /** Is it freezing there? */ cold(p: V3): boolean; windAt(p: V3): V3 }
interface Well { s: Spring; m: number; lit: boolean; next: number; /** Offered during a fight, and not part of the place. */ guest?: boolean }

export class Matter {
  bodies: Body[] = []; readonly wells: Well[]; private next = 1; private events: MatterEvent[] = []; private touched = new Map<string, number>(); private now = 0; private host: Host; private seed: number; private rand: () => number;
  /** Where each hand is drawing from: for the picture. Old once `at` is behind `clock`. */ readonly flow = new Map<string, { at: number; kind: Kind; p: V3 }>(); get clock() { return this.now; }
  /** Water that runs. */ readonly courses: Course[]; private damless = '';
  constructor(host: Host, springs: readonly Spring[] = [], seed = 1, water: readonly Brook[] = []) { this.host = host; this.courses = water.map(w => new Course(w, host.world)); this.seed = seed; this.rand = rng(seed * 311 + 5); this.wells = springs.map(s => ({ s, m: s.out ? 0 : s.full ?? 3, lit: !s.out, next: s.hurls?.every ?? 0 })); }

  // ---- for whoever fights here: a guardian may add to what the place offers ----
  /** Something more to take, from now until it is withdrawn, used up (`once`) or the fight begins again. */
  offer(s: Spring) { this.withdraw(s.id); this.wells.push({ s, m: s.full ?? 3, lit: true, next: s.hurls?.every ?? 0, guest: true }); }
  withdraw(id: string) { const i = this.wells.findIndex(w => w.guest && w.s.id === id); if (i >= 0) this.wells.splice(i, 1); }
  /** What an offer still holds; 0 when it is gone. */
  left(id: string) { return this.wells.find(w => w.s.id === id)?.m ?? 0; }
  /** Stones and ice that stand: they stop a ray as walls do. */
  get blocks(): readonly { id: number; kind: Kind; m: number; p: V3; r: number; top: number }[] { return this.bodies.filter(b => b.solid && !b.flat && b.at === 'lying').map(b => ({ id: b.id, kind: b.kind, m: b.m, p: b.p, r: spread(b) * 0.9, top: this.top(b) })); }
  /** One of them breaks: ice flies in splinters, stone falls apart. */
  crush(id: number, by: string | null = null, yaw?: number) { const b = this.bodies.find(q => q.id === id && q.at === 'lying'); if (!b) return; if (b.kind === 'ice') this.shatter(b, by, yaw); else { this.tell({ t: 'burst', kind: b.kind, mass: b.m, p: { ...b.p }, v: v(0, 3, 0) }); this.drop(b); } }
  /** Places that can be struck besides bodies. Whoever sets them reads `struck` in the same tick; nothing else is done about it. */ targets: Mark[] = [];
  struck: { target: string; kind: Kind; mass: number; speed: number; p: V3; by: string | null }[] = [];
  /** A wind of his own over everything within a zone: metres a second gained each second. Call it every tick it blows. */
  blow(z: Zone, dir: V3, strength: number) { for (const b of this.bodies) if (b.at === 'loose' && Math.abs(b.p.x - z.c.x) < z.h.x && Math.abs(b.p.y - z.c.y) < z.h.y && Math.abs(b.p.z - z.c.z) < z.h.z) { const k = strength * M.sail[b.kind] * DT; b.v.x += dir.x * k; b.v.y += dir.y * k; b.v.z += dir.z * k; } }

  // ---- calls ----
  held(by: string): Body | null { return this.bodies.find(b => b.at === 'held' && b.by === by) ?? null; }
  spawn(kind: Kind, mass: number, p: V3, vel: V3 = v(), by: string | null = null): Body {
    if (this.bodies.length >= M.limit) { const old = this.bodies.filter(b => b.at === 'lying').sort((a, b) => a.m - b.m)[0] ?? this.bodies.find(b => b.at !== 'held'); if (old) this.drop(old); }
    const b: Body = { id: this.next++, kind, m: Math.min(M.most, mass), p: { ...p }, v: { ...vel }, at: 'loose', by, t: 0, flat: false, yaw: this.rand() * 6.283 }; this.bodies.push(b); if (kind === 'steam') b.at = 'lying'; return b;
  }
  /** Where fire burns that a man flying at `p` could be thrown into: every lit brazier with enough in it. */
  get fires(): V3[] { return this.wells.filter(w => w.s.kind === 'fire' && w.s.p && w.lit && w.m > 0.8 && !w.s.unseen).map(w => w.s.p!); }
  /** A body goes into the brazier at `p` and what burned there flies on along `f`. It fills again as it does when somebody has taken from it. */
  spill(p: V3, f: { x: number; z: number }, by: string | null) {
    const w = this.wells.find(q => q.s.p === p); if (!w) return; const each = Math.min(0.9, w.m / 3); w.m = 0; for (let i = -1; i < 2; i++) { const c = Math.cos(i * 0.55), s = Math.sin(i * 0.55), k = 4.6 - Math.abs(i) * 0.8; this.spawn('fire', each, v(p.x + f.x * 0.5, p.y + 0.35, p.z + f.z * 0.5), v((f.x * c - f.z * s) * k, 2.4, (f.z * c + f.x * s) * k), by); }
  }
  /** Everything within `reach` ahead that could be taken, best first. Something flying at you comes before all else. */
  reach(p: V3, yaw: number, reach: number, only?: Kind, by?: string): Offer[] {
    const f = fwd(yaw), out: (Offer & { k: number })[] = [], look = (q: V3, r: number) => { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), c = d < 0.8 ? 1 : (dx * f.x + dz * f.z) / d; return d - r > reach || Math.abs(q.y - p.y) > 3 || c < M.cone ? -1 : Math.max(0, d - r) + (1 - c) * 2; };
    const add = (o: Offer, k: number) => { if (k >= 0 && (!only || o.kind === only)) out.push({ ...o, k }); };
    for (const b of this.bodies) if (b.at !== 'held' && b.kind !== 'steam' && b.m > 0.05 && !(b.kind === 'earth' && b.flat)) {
      const flying = b.at === 'loose'; if (flying && b.by === by && b.t < 0.5) continue; if (flying && hdist(b.p, p) > M.catches) continue; add({ from: 'body', id: b.id, kind: b.kind, amount: b.m, p: { ...b.p }, flying }, flying && b.by !== by ? 0 : look(b.p, spread(b)) + 0.2);
    }
    for (const w of this.wells) if (w.m > 0.05) { const q = this.mouth(w.s, p, f, reach); add({ from: 'spring', id: w.s.id, kind: w.s.kind, amount: w.m, p: q, flying: false }, look(q, w.s.p ? 0.8 : 0) + (w.s.zone ? 0.6 : 0)); }
    const wade = this.water(v(p.x + f.x * 1.3, p.y, p.z + f.z * 1.3)) ?? this.water(p); if (wade && wade.deep > F.wades) { const q = v(p.x + f.x * 1.3, wade.y, p.z + f.z * 1.3); add({ from: 'stream', id: 'stream', kind: 'water', amount: wade.deep, p: q, flying: false }, look(q, 0) + 0.6); }
    const g = this.host.ground.nearest(v(p.x + f.x * reach * 0.5, p.y, p.z + f.z * reach * 0.5), reach * 0.6); if (g) add({ from: 'ground', id: 'ground', kind: 'fire', amount: 1, p: g, flying: false }, look(g, 0.3));
    return out.sort((a, b) => a.k - b.k).map(({ k: _, ...o }) => o);
  }
  /** One tick of drawing at `rate` a second. Returns where it is coming from, or null when there is nothing to take. What is held decides what more may be drawn. */
  draw(by: string, p: V3, yaw: number, reach: number, rate: number): Offer | null {
    const h = this.held(by), o = this.reach(p, yaw, reach, h?.kind, by)[0]; if (!o) return null; const room = M.most - (h?.m ?? 0); if (room <= 0.001 && !o.flying) return null;
    this.flow.set(by, { at: this.now, kind: o.kind, p: o.p }); let got = Math.min(rate * DT, room, o.amount);
    if (o.from === 'body') { const b = this.bodies.find(q => q.id === o.id)!; if (o.flying) { got = Math.min(room, b.m); this.tell({ t: 'caught', kind: b.kind, mass: b.m, p: { ...b.p }, v: { ...b.v } }); this.drop(b); } else { if (b.kind === 'earth' || b.kind === 'ice' && !b.flat) { if (b.m <= room + 0.01) { got = b.m; this.drop(b); } else return null; } else { b.m -= got; if (b.m <= 0.05) this.drop(b); } } }
    else if (o.from === 'spring') { const w = this.wells.find(q => q.s.id === o.id)!; w.m -= got; }
    else if (o.from === 'stream') for (const c of this.courses) c.dip(o.p.x, o.p.z, got * 0.06);
    else if (h ? Math.floor(h.t * 5) !== Math.floor((h.t + DT) * 5) : true) this.host.ground.douse(o.p, 0.45);
    if (h) h.m = Math.min(M.most, h.m + got); else { const b = this.spawn(o.kind, Math.max(got, 0.06), o.flying ? o.p : this.palm(p, yaw), v(), by); b.at = 'held'; }
    return o;
  }
  /** Keeps what is held in the hand. Call it each tick for a hand that holds something, after its owner has moved. */
  carry(by: string, p: V3, yaw: number) { const h = this.held(by); if (!h) return; const q = this.palm(p, yaw), k = 1 - Math.exp(-DT * 18), was = { ...h.p }; h.p.x += (q.x - h.p.x) * k; h.p.y += (q.y - h.p.y) * k; h.p.z += (q.z - h.p.z) * k; h.v = v((h.p.x - was.x) / DT, (h.p.y - was.y) / DT, (h.p.z - was.z) / DT); }
  palm(p: V3, yaw: number): V3 { const f = fwd(yaw), h = M.hand; return v(p.x + f.x * h.fore + f.z * h.side, p.y + h.up, p.z + f.z * h.fore - f.x * h.side); }
  throwIt(by: string, vel: V3): Body | null { const h = this.held(by); if (!h) return null; h.at = 'loose'; h.v = { ...vel }; h.t = 0; this.tell({ t: 'thrown', kind: h.kind, mass: h.m, p: { ...h.p }, v: { ...vel } }); return h; }
  /** Lets it go as `n` pieces across `arc` radians. */
  split(by: string, n: number, arc: number, yaw: number, speed: number, up = 1.5): Body[] {
    const h = this.held(by); if (!h) return []; this.drop(h); const out: Body[] = [];
    for (let i = 0; i < n; i++) { const f = fwd(yaw + (n > 1 ? i / (n - 1) - 0.5 : 0) * arc), b = this.spawn(h.kind, h.m / n, v(h.p.x + f.x * 0.3, h.p.y, h.p.z + f.z * 0.3), v(f.x * speed, up, f.z * speed), by); out.push(b); } this.tell({ t: 'thrown', kind: h.kind, mass: h.m, p: { ...h.p }, v: v() }); return out;
  }
  /** Puts it down at `p`: a stone or a block of ice stands there, water is poured, fire lies burning. */
  set(by: string, p: V3): Body | null { const h = this.held(by); if (!h) return null; const y = this.host.world.ground(p.x, p.z, p.y + 0.6)?.y ?? p.y; h.p = v(p.x, y + 0.02, p.z); h.v = v(); h.at = 'loose'; h.t = 0; this.land(h, y); if (h.kind === 'ice' && !h.solid && this.bodies.includes(h)) this.stand(h); return h; }
  /** The velocity that carries a piece from `a` to `b` at about `speed`. */
  aim(kind: Kind, a: V3, b: V3, speed: number): V3 { const d = Math.max(0.5, Math.hypot(b.x - a.x, b.z - a.z)), t = d / speed; return v((b.x - a.x) / t, (b.y - a.y) / t + M.fall[kind] * t / 2, (b.z - a.z) / t); }
  /** A push of air from `p`. It feeds fire and carries it on, turns back what is thrown, clears steam and drives burning grass. */
  gust(p: V3, yaw: number, strength: number, by: string | null) {
    const f = fwd(yaw), G = M.gust, ahead = (q: V3) => { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); return d < G.len && Math.abs(q.y - p.y - 1) < 3 && (d < 0.7 || (dx * f.x + dz * f.z) / d > 1 - G.wide) ? 1 - d / G.len * 0.6 : 0; };
    this.tell({ t: 'gust', p: { ...p }, yaw, strength });
    for (const b of [...this.bodies]) {
      if (b.at === 'held' || b.solid) continue; const k = ahead(b.p) * strength; if (!k) continue; const s = M.sail[b.kind];
      if (b.at === 'loose') { const into = b.v.x * f.x + b.v.z * f.z; if (into < 0 && b.kind !== 'earth') { const sp = Math.max(9, Math.hypot(b.v.x, b.v.z)) * 1.1; b.v = v(f.x * sp, 2.2, f.z * sp); b.by = by; b.t = 0; } else { b.v.x += f.x * 9 * k * s; b.v.z += f.z * 9 * k * s; } }
      else if (b.flat || b.kind === 'water') continue; else if (b.kind === 'fire') { b.at = 'loose'; b.t = 0; b.by = by; b.v = v(f.x * 9 * k, 2.4, f.z * 9 * k); b.p.y += 0.25; } else { b.v.x += f.x * 7 * k * s; b.v.z += f.z * 7 * k * s; if (b.kind === 'steam') b.m *= 0.6; }
      if (b.kind === 'fire') { b.m = Math.min(M.most, b.m * (1 + (G.feeds - 1) * k)); this.tell({ t: 'react', a: 'wind', b: 'fire', size: b.m, p: { ...b.p } }); }
    }
    for (const w of this.wells) if (w.s.kind === 'fire' && w.s.p && w.lit && w.m > 0.6 && ahead(w.s.p)) { const m = Math.min(1.2, w.m * 0.4); w.m -= m; const q = w.s.p; this.spawn('fire', m, v(q.x + f.x * 0.9, q.y + 0.5, q.z + f.z * 0.9), v(f.x * 9 * strength, 2.6, f.z * 9 * strength), by); this.tell({ t: 'react', a: 'wind', b: 'fire', size: m, p: { ...q } }); }
    this.host.ground.fan(p, f, G.len, 3 * strength);
  }
  /** A heavy blow, or a hard landing: ice within `r` breaks into flying splinters, and small fires go out under it. */
  smash(p: V3, r: number, by: string | null, yaw?: number) { for (const b of [...this.bodies]) if (b.at === 'lying' && Math.abs(b.p.y - p.y) < 1.2 && hdist(b.p, p) < r + spread(b)) { if (b.kind === 'ice') this.shatter(b, by, yaw); else if (b.kind === 'fire' && b.m < 0.7) this.drop(b); } }
  /** Can it be seen through? 0 clear, 1 hidden. */
  veil(p: V3) { let k = 0; for (const b of this.bodies) if (b.kind === 'steam') k = Math.max(k, clamp((spread(b) - hdist(b.p, p)) * 1.5, 0, 1) * Math.min(1, b.m)); return k; }
  /** Is there thin ice underfoot? */
  slick(p: V3) { return this.bodies.some(b => b.kind === 'ice' && b.flat && b.at === 'lying' && Math.abs(b.p.y - p.y) < 0.4 && hdist(b.p, p) < spread(b)); }
  /** Is there mud underfoot? */
  mud(p: V3) { return this.bodies.some(b => b.kind === 'earth' && b.flat && Math.abs(b.p.y - p.y) < 0.4 && hdist(b.p, p) < spread(b)); }
  drain() { const e = this.events; this.events = []; return e; }
  save() { return { wells: this.wells.filter(w => !w.guest).map(w => ({ m: w.m, lit: w.lit })), water: this.courses.map(c => c.save()) }; }
  load(s: ReturnType<Matter['save']>) { for (const b of [...this.bodies]) this.drop(b); for (let i = this.wells.length; i--;) if (this.wells[i].guest) this.wells.splice(i, 1); this.targets = []; this.struck = []; s.water.forEach((x, i) => { this.courses[i].load(x); this.courses[i].dam([]); }); this.damless = ''; s.wells.forEach((x, i) => { const w = this.wells[i]; w.m = x.m; w.lit = x.lit; w.next = w.s.hurls?.every ?? 0; }); this.events = []; this.touched.clear(); this.rand = rng(this.seed * 311 + 5); }

  // ---- each tick ----
  step(seek?: V3) {
    this.struck = []; this.now += DT; if (this.now % 5 < DT) for (const [k, t] of this.touched) if (t < this.now) this.touched.delete(k);
    for (const w of this.wells) {
      if (w.lit && !w.s.once) w.m = Math.min(w.s.full ?? 3, w.m + M.refill * DT); const h = w.s.hurls; if (!h || !w.lit || !w.s.p || !seek) continue;
      if (hdist(seek, w.s.p) > h.reach) { w.next = Math.max(w.next, 1); continue; } if ((w.next -= DT) > 0) continue; w.next = h.every;
      const a = v(w.s.p.x, w.s.p.y + 0.8, w.s.p.z); this.spawn(w.s.kind, h.mass, a, this.aim(w.s.kind, a, v(seek.x, seek.y + 1, seek.z), h.speed), `spring:${w.s.id}`);
    }
    for (const b of [...this.bodies]) if (this.bodies.includes(b)) { b.t += DT; if (b.at === 'loose') this.fly(b); else if (b.at === 'lying') this.lie(b); }
    if (this.courses.length) this.run(seek);
    // Whoever stands in burning grass burns.
    if (this.host.ground.patches.length) for (const q of this.host.marks()) if (q.id !== 'hero' && !q.safe && this.host.ground.heat(q.p) > 0) this.sear(q, 'ground', 0, 1, null);
    this.mingle();
  }
  /** Water runs; stones and ice stand in its way; it drowns fire, and a flood takes the legs from under people. */
  private run(seek?: V3) {
    const near = this.courses.filter(c => !seek || Math.hypot(Math.max(0, Math.abs(seek.x - c.s.zone.c.x) - c.s.zone.h.x), Math.max(0, Math.abs(seek.z - c.s.zone.c.z) - c.s.zone.h.z)) < (c.s.wakes ?? F.near) && (!c.s.wakes || Math.abs(seek.y - c.s.zone.c.y) < c.s.wakes)); if (!near.length) return;
    const blocks = this.bodies.filter(b => b.solid && b.at === 'lying').map(b => ({ p: b.p, r: spread(b) * 0.95 + 0.2, top: b.flat ? b.p.y + 0.05 : this.top(b) })), k = blocks.map(b => `${b.p.x.toFixed(1)},${b.p.z.toFixed(1)},${b.top.toFixed(1)},${b.r.toFixed(1)}`).join(); if (k !== this.damless) { this.damless = k; for (const c of this.courses) c.dam(blocks); }
    for (const c of near) c.step(); const beat = Math.round(this.now / DT) % 15 === 0;
    if (beat) {
      for (const b of [...this.bodies]) if (b.kind === 'fire' && b.at === 'lying') { const w = this.pool(b.p); if (w) { this.tell({ t: 'react', a: 'water', b: 'fire', size: b.m, p: { ...b.p } }); this.steam(b.m, w); this.drop(b); } }
      for (const o of this.wells) if (o.lit && o.s.kind === 'fire' && o.s.p) { const w = this.water(o.s.p); if (w && w.y > o.s.p.y - 0.15) { o.lit = false; o.m = 0; this.tell({ t: 'quenched', id: o.s.id, p: { ...o.s.p } }); this.tell({ t: 'react', a: 'water', b: 'fire', size: 2, p: { ...o.s.p } }); this.steam(1.5, o.s.p); } }
      if (this.host.ground.patches.length) for (const c of near) for (let z = 1; z < c.d; z += 2) for (let x = 1; x < c.w; x += 2) { const j = z * c.w + x; if (c.deep[j] > F.wades) this.host.ground.douse(v(c.x0 + x * F.cell, c.rise[j], c.z0 + z * F.cell), 0.8); }
    }
    for (const q of this.host.marks()) { if (q.safe) continue; const w = this.current(q.p); if (!w || w.deep < 0.3) continue; const sp = Math.hypot(w.x, w.z), push = sp * w.deep, key = `flood:${q.id}`; if (push < F.sweeps || (this.touched.get(key) ?? 0) > this.now) continue; this.touched.set(key, this.now + 1.5); this.tell({ t: 'hit', target: q.id, kind: 'water', mass: Math.min(M.most, push * 1.2), speed: sp, dir: v(w.x / sp, 0, w.z / sp), by: null, lingers: false, body: 0, p: { ...q.p } }); }
  }
  private sear(q: Mark, what: string, body: number, mass: number, by: string | null) { const k = `${what}:${q.id}`; if ((this.touched.get(k) ?? 0) > this.now) return; this.touched.set(k, this.now + M.beat); this.tell({ t: 'hit', target: q.id, kind: 'fire', mass, speed: 0, dir: v(), by, lingers: true, body, p: { ...q.p } }); }
  private tell(e: MatterEvent) { this.events.push(e); }
  /** The floor under them is thrown up: stones and blocks at rest within `r` of `p` go with it. */
  toss(p: V3, r: number, up: number, by: string) { for (const b of this.bodies) if (b.at === 'lying' && (b.kind === 'earth' || b.kind === 'ice' && !b.flat) && hdist(b.p, p) < r && Math.abs(b.p.y - p.y) < 1) { if (b.solid) { this.host.world.remove(b.solid); b.solid = undefined; } b.at = 'loose'; b.t = 0; b.by = by; b.p.y += 0.05; b.v = v(0, up / Math.max(1, b.m * 0.8), 0); } }
  private drop(b: Body) { const i = this.bodies.indexOf(b); if (i >= 0) this.bodies.splice(i, 1); if (b.solid) { this.host.world.remove(b.solid); b.solid = undefined; } }
  private mouth(s: Spring, p: V3, f: { x: number; z: number }, reach: number): V3 { if (s.p) return s.p; const z = s.zone!, d = Math.min(reach, 1.6); return v(clamp(p.x + f.x * d, z.c.x - z.h.x, z.c.x + z.h.x), z.c.y + z.h.y, clamp(p.z + f.z * d, z.c.z - z.h.z, z.c.z + z.h.z)); }
  private pool(p: V3): V3 | null { for (const w of this.wells) if (w.s.kind === 'water' && w.s.zone) { const z = w.s.zone; if (Math.abs(p.x - z.c.x) < z.h.x && Math.abs(p.z - z.c.z) < z.h.z && p.y <= z.c.y + z.h.y + 0.05 && p.y > z.c.y - z.h.y - 0.6) return v(p.x, z.c.y + z.h.y, p.z); } const w = this.water(p); return w && w.deep > F.wades && p.y <= w.y + 0.05 ? v(p.x, w.y, p.z) : null; }
  /** The running water that stands or would stand over `p`: not a bridge above it. */
  private water(p: V3) { for (const c of this.courses) { const w = c.at(p.x, p.z); if (w && p.y > w.y - w.deep - 0.8 && p.y < w.y + 1.6) return w; } return null; }
  /** What the water does to whoever wades there: how it carries him, and how deep he stands in it. */
  current(p: V3): { x: number; z: number; deep: number } | null { const w = this.courses.length ? this.water(p) : null; return w && p.y < w.y - 0.05 ? { x: w.vx, z: w.vz, deep: Math.min(w.deep, w.y - p.y) } : null; }
  private fly(b: Body) {
    const w = this.host.windAt(b.p), s = M.sail[b.kind], W = this.host.world; b.v.x += w.x * s * DT; b.v.z += w.z * s * DT; b.v.y += w.y * s * DT - M.fall[b.kind] * DT;
    // Water let go in the cold is ice before it lands.
    if (b.kind === 'water' && b.t > 0.18 && this.host.cold(b.p)) { b.kind = 'ice'; this.tell({ t: 'react', a: 'ice', b: 'water', size: b.m, p: { ...b.p } }); }
    const mark = this.targets.length ? this.targets.find(q => { const d = Math.hypot(b.p.x - q.p.x, b.p.z - q.p.z), r = girth(b.m); return q.id !== b.by && !q.safe && d < q.r + r && b.p.y > q.p.y - r && b.p.y < q.p.y + q.h + r; }) : null;
    if (mark) { this.struck.push({ target: mark.id, kind: b.kind, mass: b.m, speed: Math.hypot(b.v.x, b.v.y, b.v.z), p: { ...b.p }, by: b.by }); this.tell({ t: 'burst', kind: b.kind, mass: b.m, p: { ...b.p }, v: { ...b.v } }); this.drop(b); return; }
    if (b.kind === 'fire' && (b.m -= (this.host.cold(b.p) ? 0.5 : 0.08) * DT) <= 0) { this.drop(b); return; } // burnt out in the air: there is nothing left to strike with
    const to = v(b.p.x + b.v.x * DT, b.p.y + b.v.y * DT, b.p.z + b.v.z * DT), r = girth(b.m), sp = Math.hypot(b.v.x, b.v.y, b.v.z);
    for (const q of this.host.marks()) { if (q.id === b.by || q.safe) continue; const d = Math.hypot(to.x - q.p.x, to.z - q.p.z); if (d < q.r + r && to.y > q.p.y - r && to.y < q.p.y + q.h + r) { const l = Math.hypot(b.v.x, b.v.z) || 1; this.tell({ t: 'hit', target: q.id, kind: b.kind, mass: b.m, speed: sp, dir: v(b.v.x / l, 0, b.v.z / l), by: b.by, lingers: false, body: b.id, p: { ...to } }); b.p = to; this.touched.set(`${b.id}:${q.id}`, this.now + 1); this.burst(b, q.p.y, true); return; } }
    for (const o of this.wells) if (o.s.p && o.s.kind === 'fire' && Math.hypot(to.x - o.s.p.x, to.y - o.s.p.y - 0.4, to.z - o.s.p.z) < 0.9 + r && b.by !== `spring:${o.s.id}`) { if (b.kind === 'fire' && !o.lit) { o.lit = true; o.m = Math.min(3, o.m + b.m + 0.5); this.tell({ t: 'kindled', id: o.s.id, p: { ...o.s.p } }); this.drop(b); return; } if ((b.kind === 'water' || b.kind === 'ice' || b.kind === 'earth') && o.lit) { o.lit = false; o.m = 0; this.tell({ t: 'quenched', id: o.s.id, p: { ...o.s.p } }); if (b.kind !== 'earth') { this.steam(b.m, v(o.s.p.x, o.s.p.y + 0.6, o.s.p.z)); this.tell({ t: 'react', a: 'water', b: 'fire', size: b.m, p: { ...o.s.p } }); this.drop(b); return; } } }
    const wet = b.v.y < 0 ? this.pool(to) : null; if (wet) { this.sink(b, wet); return; }
    const g = W.ground(to.x, to.z, b.p.y + 0.3, 0.05);
    // On another stone it does not balance: it rolls off the side it struck.
    if (g && b.v.y <= 0 && to.y <= g.y + r * 0.5 && (b.kind === 'earth' || b.kind === 'ice') && (g.s.id.startsWith('matter-') && this.bodies.some(q => q.solid === g.s.id && !q.flat) || g.s.skin === 'none' && Math.min(g.s.h.x, g.s.h.z) < 1.5 /* nor on a living back, such as a centaur's */)) { const x = to.x - g.s.c.x, z = to.z - g.s.c.z, l = Math.hypot(x, z), f = l > 0.05 ? { x: x / l, z: z / l } : fwd(b.yaw); b.p = v(to.x, g.y + r * 0.5 + 0.01, to.z); b.v = v(f.x * 2.4, 1.2, f.z * 2.4); return; }
    if (g && b.v.y <= 0 && to.y <= g.y + r * 0.5) { b.p = v(to.x, g.y, to.z); this.burst(b, g.y, false); return; }
    if (W.ray(b.p, to) < 1) { const y = W.ground(b.p.x, b.p.z, b.p.y, 0.05)?.y ?? b.p.y; this.burst(b, y, false); return; }
    b.p = to; if (to.y < -80 || b.t > 8 || b.m < M.least * 0.5) this.drop(b);
  }
  /** It has struck something: what is brittle breaks, the rest falls to the floor at `y`. */
  private burst(b: Body, y: number, body: boolean) {
    const sp = Math.hypot(b.v.x, b.v.y, b.v.z); this.tell({ t: 'burst', kind: b.kind, mass: b.m, p: { ...b.p }, v: { ...b.v } });
    if (b.kind === 'ice' && sp > M.breaks) { if (b.m > M.shard * 1.5) this.shatter(b, b.by); else this.drop(b); return; }
    if (b.kind === 'earth' && body) { /* off him, to whichever side it struck: straight up, it would come down on him again */ const q = this.host.marks().find(q => Math.hypot(b.p.x - q.p.x, b.p.z - q.p.z) < q.r + girth(b.m) + 0.05), x = q ? b.p.x - q.p.x : 0, z = q ? b.p.z - q.p.z : 0, l = Math.hypot(x, z), f = l > 0.02 ? { x: x / l, z: z / l } : fwd(b.yaw); b.v = v(f.x * 1.6 - b.v.x * 0.1, 2, f.z * 1.6 - b.v.z * 0.1); b.by = null; return; } this.land(b, y);
  }
  private land(b: Body, y: number) {
    if (b.m < M.least && b.kind !== 'fire') { this.drop(b); return; } const wet = this.pool(v(b.p.x, y, b.p.z)); if (wet) { this.sink(b, wet); return; }
    b.p.y = y; b.v = v(); b.at = 'lying'; b.t = 0; this.tell({ t: 'land', kind: b.kind, mass: b.m, p: { ...b.p }, v: v() });
    if (b.kind === 'fire') this.host.ground.ignite(b.p, 0.35 + spread(b) * 0.6);
    else if (b.kind === 'water') { this.host.ground.douse(b.p, spread(b)); if (this.host.cold(b.p)) { b.kind = 'ice'; b.flat = true; } }
    else if (b.kind === 'earth') { this.host.ground.douse(b.p, 0.6 + b.m * 0.3); this.stand(b); }
  }
  /** Into the pool: fire goes up as steam, ice floats as a floe, stone sinks and may stand clear of the water. */
  private sink(b: Body, s: V3) {
    this.tell({ t: 'land', kind: b.kind, mass: b.m, p: { ...s }, v: { ...b.v } }); if (b.kind === 'fire') { this.tell({ t: 'react', a: 'water', b: 'fire', size: b.m, p: { ...s } }); this.steam(b.m, s); this.drop(b); return; } if (b.kind === 'water' || b.m < M.least) { this.drop(b); return; }
    b.v = v(); b.at = 'lying'; b.t = 0; if (b.kind === 'ice') { b.flat = true; b.p = v(s.x, s.y + 0.06, s.z); this.tell({ t: 'react', a: 'ice', b: 'water', size: b.m, p: { ...s } }); } else b.p.y = this.host.world.ground(s.x, s.z, s.y, 0.05)?.y ?? s.y - 0.7; this.stand(b);
  }
  /** Large pieces can be stood on and hidden behind. */
  private stand(b: Body) {
    if (b.m < 0.5) return; const r = spread(b); /* Not on the feet of whoever it struck: it rolls off him. */ if (!b.flat) for (const q of this.host.marks()) { const x = b.p.x - q.p.x, z = b.p.z - q.p.z, d = Math.hypot(x, z), room = r * 1.25 + q.r; if (d >= room || Math.abs(q.p.y - b.p.y) > 1.2) continue; const f = d > 0.05 ? { x: x / d, z: z / d } : fwd(b.yaw), to = v(q.p.x + f.x * room, b.p.y, q.p.z + f.z * room), g = this.host.world.ground(to.x, to.z, b.p.y + 0.3, 0.05); if (g && Math.abs(g.y - b.p.y) < 0.3) { b.p.x = to.x; b.p.z = to.z; } } const flat = b.flat, h = flat ? 0.12 : b.kind === 'earth' ? r * 0.95 : r; b.solid = `matter-${b.id}`;
    const s: Solid = { id: b.solid, c: v(b.p.x, flat ? b.p.y - h : b.p.y + h, b.p.z), h: v(r * 0.9, h, r * 0.9), yaw: flat ? 0 : b.yaw, skin: 'raised', hidden: true }; this.host.world.add(s);
  }
  private shatter(b: Body, by: string | null, yaw?: number) {
    const n = Math.min(9, Math.max(3, Math.round(b.m * 4))), m = b.m / n, base = yaw ?? (Math.hypot(b.v.x, b.v.z) > 1 ? Math.atan2(-b.v.x, -b.v.z) : null); this.drop(b); this.tell({ t: 'burst', kind: 'ice', mass: b.m, p: { ...b.p }, v: { ...b.v } });
    for (let i = 0; i < n; i++) { const f = fwd(base === null ? i / n * 6.283 + this.rand() * 0.5 : base + (i / (n - 1) - 0.5) * 1.6), sp = 9 + this.rand() * 5; this.spawn('ice', Math.min(m, M.shard), v(b.p.x + f.x * 0.3, b.p.y + 0.5, b.p.z + f.z * 0.3), v(f.x * sp, 1.6 + this.rand() * 2.2, f.z * sp), by); }
  }
  private steam(m: number, p: V3) { const near = this.bodies.find(b => b.kind === 'steam' && hdist(b.p, p) < 1.2 && Math.abs(b.p.y - p.y) < 1.5); if (near) { near.m = Math.min(M.most, near.m + m); near.t = Math.min(near.t, 0.5); } else this.spawn('steam', Math.max(0.3, m), v(p.x, p.y + 0.2, p.z)); }
  private lie(b: Body) {
    if (b.kind === 'earth' && b.flat) b.m -= b.m * M.mud.waste * DT;
    b.m -= Math.max(0.03, b.m) * M.waste[b.kind] * DT * (b.kind === 'fire' && this.host.cold(b.p) ? 3 : b.kind === 'ice' ? (b.m < 0.25 ? 8 : this.host.cold(b.p) ? 0 : 1) : 1); if (b.m < 0.09) { this.drop(b); return; }
    if (b.kind === 'steam') { const w = this.host.windAt(b.p), k = Math.exp(-DT * 0.8); b.v.x = b.v.x * k + w.x * DT; b.v.z = b.v.z * k + w.z * DT; b.p.x += b.v.x * DT; b.p.z += b.v.z * DT; b.p.y += 0.12 * DT; return; }
    // Its footing is gone: a floe melted, a block fell away.
    if (b.kind === 'ice' && b.solid && b.m < 0.4) { this.drop(b); return; }
    if (b.kind === 'fire') for (const q of this.host.marks()) if (!q.safe && Math.abs(q.p.y - b.p.y) < 0.8 && hdist(q.p, b.p) < spread(b) + q.r * 0.5) this.sear(q, `${b.id}`, b.id, b.m, b.by);
    if (b.kind === 'earth' && b.flat && this.host.cold(b.p) && b.t > 1.2) this.harden(b, 'ice');
  }
  private harden(b: Body, by: Kind) { this.tell({ t: 'set', by, p: { ...b.p }, r: spread(b) }); b.m = 0; }
  /** A stone goes soft and spreads: it stands no longer, and it holds the feet. */
  private soften(e: Body, w: Body, p: V3) {
    const m = Math.min(M.most, (e.m + w.m) * 0.9), y = (e.at === 'lying' ? e : w).p.y; w.m = 0; if (e.solid) { this.host.world.remove(e.solid); e.solid = undefined; }
    e.m = m; e.flat = true; e.at = 'lying'; e.t = 0; e.v = v(); e.p.y = y; this.host.ground.douse(e.p, spread(e)); this.tell({ t: 'react', a: 'earth', b: 'water', size: m, p });
  }
  /** What meets what. */
  private mingle() {
    const L = this.bodies; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if (a.kind === b.kind && a.kind !== 'fire' || a.kind === 'steam' || b.kind === 'steam') continue; if (a.at === 'held' && b.at === 'held') continue;
      const ra = a.at === 'lying' ? spread(a) : girth(a.m), rb = b.at === 'lying' ? spread(b) : girth(b.m); if (Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z) > (ra + rb) * 0.85 || a.p.y > this.top(b) + 0.35 || b.p.y > this.top(a) + 0.35) continue;
      this.meet(a, b);
    }
    for (const b of [...L]) if (b.m < 0.05) this.drop(b);
  }
  private top(b: Body) { return b.p.y + (b.at !== 'lying' ? girth(b.m) : b.flat || b.kind === 'water' ? 0.05 : spread(b) * (b.kind === 'ice' ? 2 : b.kind === 'earth' ? 1.9 : 0.8)); }
  private meet(a: Body, b: Body) {
    if (a.kind === 'fire' && b.kind === 'fire') { if (a.at !== 'lying' || b.at !== 'lying' || a.t < 1 && b.t < 1) return; const big = a.m >= b.m ? a : b, less = big === a ? b : a; big.m = Math.min(M.most, big.m + less.m); less.m = 0; return; }
    if (b.kind === 'fire') [a, b] = [b, a]; const p = v((a.p.x + b.p.x) / 2, Math.max(a.p.y, b.p.y), (a.p.z + b.p.z) / 2), both = Math.min(a.m, b.m);
    if (a.kind === 'fire' && b.kind === 'water') { a.m -= both; b.m -= both; this.steam(both, p); this.tell({ t: 'react', a: 'water', b: 'fire', size: both, p }); }
    else if (a.kind === 'fire' && b.kind === 'ice') { const k = Math.min(a.m, b.m); a.m -= k * 0.6; b.m -= k; if (b.m < 0.05 && b.solid) this.drop(b); if (!this.pool(p)) { const w = this.spawn('water', k, p); if (b.at === 'lying') this.land(w, b.p.y); } this.tell({ t: 'react', a: 'fire', b: 'ice', size: k, p }); }
    else if (a.kind === 'fire' && b.kind === 'earth' && b.flat) { a.m -= Math.min(a.m, b.m * 0.6); this.harden(b, 'fire'); this.steam(0.6, p); }
    else if (a.kind === 'fire' && b.kind === 'earth') { if (b.t < 0.3 && a.at === 'lying') { a.m = 0; this.tell({ t: 'react', a: 'earth', b: 'fire', size: both, p }); } }
    else { if (b.kind === 'water') [a, b] = [b, a];
      if (b.kind === 'earth' && b.flat) { if (a.at !== 'held') { if (a.kind === 'water') { b.m = Math.min(M.most, b.m + a.m); a.m = 0; } else if (a.at === 'loose') this.harden(b, 'ice'); } return; }
      if (a.kind === 'water' && b.kind === 'earth') { if ((a.at === 'lying') !== (b.at === 'lying') && a.at !== 'held' && b.at !== 'held' && a.m >= b.m * M.mud.needs && !this.pool(p)) this.soften(b, a, p); return; }
      if (a.kind === 'water' && b.kind === 'ice') { if ((a.at === 'lying') === (b.at === 'lying') || a.at === 'held' || b.at === 'held') return; const lying = a.at === 'lying' ? a : b, other = lying === a ? b : a; lying.kind = 'ice'; lying.flat = true; lying.m = Math.min(M.most, lying.m + (other.at === 'loose' ? other.m : 0)); if (other.at === 'loose') other.m = 0; this.tell({ t: 'react', a: 'ice', b: 'water', size: lying.m, p }); } }
  }
}
