/** The many as one body: how they pour in, close round him, surge, leap over each other's heads, lose heart and run. What a single blow does to one is in combat/fight.ts. */
import type { Enemy, Sim } from '../sim.ts';
import type { React } from '../combat/moves.ts';
import type { Blow, Solid, V3 } from '../types.ts';
import { DT, angDiff, clamp, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { LIVE, helpless } from '../combat/fight.ts';
import { executionOf } from '../combat/executions.ts';

export const HORDE = {
  /** Seconds after a long finisher before they dare to close in again. */ awe: 1.1,
  /** Metres between two bodies pressed together, and how far apart they would like to be. */ body: 0.62, room: 1.05,
  /** How far they stand off from a long finisher. */ floor: 3.7,
  /** Seconds before he swings a man that they come in on him, or before the last second of a blow that throws them. */ dare: 0.8,
  /** How close the front stands, and how much closer in a surge. */ front: 2.15, surge: 0.95,
  /** Running speed as a share of the kind's own; in a surge; in flight. */ run: 1.25, rush: 1.5, flee: 1.3, /** With fewer than this about him, the rest come at the run. */ thick: 12,
  /** Seconds between surges, how long one lasts, and how wide it is to each side (radians). */ every: [3.2, 3], lasts: 1.5, wide: 0.8,
  /** Behind the camera's shoulder they keep clear, or they would hide him. */ blind: 2.45, near: 6.5,
  /** Leaps over the front rank. `from`, `to`: at what distance; `rest`: seconds between two; `arc`: metres above the straight line. */ leap: { near: 3.6, far: 8, rest: [0.9, 1.6], arc: 1.5, secs: 0.72 },
  /** What the death of a neighbour does to the heart, how fast it mends, and how many of them may run at once. */ fear: { kill: 0.13, awe: 0.3, wrath: 0.9, far: 7, mend: 0.07, share: 0.4, few: 6, secs: [1.6, 1.6] },
  /** A flying body takes others down: from what speed, how many, and how many metres it knocks them at most. */ bowl: { speed: 5.5, most: 4, dmg: 7, push: 2.6 },
  /** One of the many killed by more than a body can take comes apart, and what flies out of him strikes those beside him, who may burst in their turn.
   *  `speed`: into stone, from what speed. `share`: of those a strong blow kills, by the streak he is on; of those a wrath tears; of those another's burst kills. `deep`: how far it runs. `wait`: seconds from one to the next, so that it is seen to run. */
  burst: { speed: 9, blow: [0, 0.25, 0.4, 0.6], torn: 0.5, next: 0.8, deep: 4, wait: 0.09, reach: 1.5, most: 5, dmg: 22, push: 2, /** What it takes from a great one. */ great: { dmg: 12, poise: 8 } },
  /** What is sharp, and how many it holds; how far off it draws a flying man, how nearly he must fly that way (cosine), and how fast he is turned to it. */
  spit: { /** How near the middle of a brazier he must come to be in it. */ fire: 1.15, holds: { stake: 1, barricade: 2 } as Partial<Record<PropKind, number>>, far: 2.8, cone: 0.82, pull: 0.3, /** Metres a second he keeps while something draws him. */ keep: 8 },
  /** A standing pier brought down. `speed`: how fast a body must strike it. `secs`: from the blow until it lies. `wide`: metres to each side of its middle that it crushes. `aim`: how far (radians) it may turn from the blow towards where most of them stand.
   *  `great`: what it takes from a great one; `his`: from him, if he stays under it. */
  pier: { speed: 6, secs: 0.8, wide: 0.95, aim: 0.7, /** It holds until so many of the many stand where it can fall, and he can see it: within so many metres, and radians of where he looks. */ many: 4, far: 11, seen: 1.1, great: { dmg: 60, poise: 60 }, his: 22 },
  /** Seconds a body has lain before one of the endless may take his place in the count. */ rise: 5, /** How deep the water is into which they throw themselves. */ water: -1.6,
  /** From what speed a flying body breaks what it flies into. One of the many does not live through it. */ crash: 4,
} as const;
/** What one of them has in it. */
interface Mind { heart: number; fear: number; rout: number; pace: number; hand: number; look: number; leapt: boolean; /** Seconds it has been out of the place. */ out: number; /** It has gone into the water. */ wet?: boolean; /** What it runs from, if not from him. */ from?: V3 | null }
/** A place they come from: over a wall, up out of a pit. `from`: where one is first seen; `to`: where it lands. `wide`: metres to each side, along `along`. */
export interface Mouth { from: V3; to: V3; wide: number; along: { x: number; z: number } }
/** A level fought by a horde. They wake as others die: `start` at first, one more for every `grow` killed, never more than `most`. `beats`: groups that come once so many are dead. */
export interface HordeSpec { group: string; start: number; most: number; grow: number; mouths: Mouth[]; beats?: { at: number; group: string; /** Not before all of these are dead. */ after?: string }[]; /** Half the width and depth of the place, about `c` or the origin. Whoever ends up outside comes in again. */ within?: { x: number; z: number; c?: { x: number; z: number } };
  /** The trigger or scene that lets them loose, and the one after which they are gone (a scene should cover it). Unset: they are there when the level opens, and come until there are none left. */ after?: string; until?: string;
  /** There are always more: once all have been called, the first to die are called again. */ endless?: boolean;
  /** For a place where the one sent from Heaven walks: after this trigger so many of those who are left stand within it, and fight nobody. As he comes they go over its edges into the water, "even as the frogs before the hostile serpent" (9.76). */ host?: { after: string; many: number }; /** What stands there to be broken. */ things?: Prop[];
  /** Nobody stands there when it opens: even the first come in at the mouths. */ climb?: boolean;
  /** From the first of them until `until`, no man out of his past comes too (rivals/rivals.ts). */ closed?: boolean;
  /** From this trigger nobody more comes, and whoever is left runs to the nearest mouth and goes back out by it. */ ebb?: string;
  /** Height of the water, or the blood, about the place. Whoever falls through it is seen to go in, and does not come out again. */ water?: number; /** What it is, for how it splashes. Water if unset. */ liquid?: 'blood' }
export type PropKind = 'rack' | 'barrel' | 'cart' | 'cage' | 'urn' | 'slab' | 'stake' | 'barricade' | 'pier';
/** Something that stands until a body goes through it. Nobody is stopped by it but by a pier, which falls whole and kills those it falls on; the many go round them while they stand. `y` is the ground, but for a cage: there it is the hook its chain hangs from. */
export interface Prop { kind: PropKind; x: number; y: number; z: number; yaw: number; size?: number }
/** Half its length, how thick it is to each side, and how tall. A cage hangs over their heads. */
const PROP: Record<PropKind, { l: number; r: number; h: number } | null> = { rack: { l: 0.95, r: 0.4, h: 1.7 }, barrel: { l: 0, r: 0.38, h: 1 }, cart: { l: 0.6, r: 0.7, h: 1.2 }, cage: null, urn: { l: 0, r: 0.35, h: 0.9 }, slab: { l: 0.6, r: 0.42, h: 0.5 }, stake: { l: 0, r: 0.2, h: 1.7 }, barricade: { l: 0.95, r: 0.5, h: 1.3 }, pier: { l: 0, r: 0.5, h: 5 } };
/** How far over it has gone, 0 to 1, `u` of the way through its fall: slowly, and then all at once. */
export const lean = (u: number) => { const k = clamp(u, 0, 1); return 0.06 * k + 0.94 * k ** 3.2; };
/** The block a pier is to whoever walks or is thrown against it. */
const block = (o: Prop, i: number): Solid => { const S = PROP.pier!, k = o.size ?? 1; return { id: `pier-${i}`, c: { x: o.x, y: o.y + S.h * k / 2, z: o.z }, h: { x: 0.42 * k, y: S.h * k / 2, z: 0.42 * k }, yaw: o.yaw, skin: 'masonry', hidden: true }; };

/** How much faster than for a barrel a body must fly to go through it. */
const STOUT: Partial<Record<Prop['kind'], number>> = { slab: 6, cart: 4.4, barricade: 3.4, rack: 2.2 };
export class Horde {
  private s: Sim; private minds = new Map<string, Mind>(); private cells = new Map<number, Enemy[]>(); private wait = 2.5; private rest = 1; private pour = 0; private mouth = 0; private called = new Set<string>(); private met = false;
  /** The surge now running: its bearing from him, and seconds left. */ wave: { a: number; t: number } = { a: 0, t: 0 };
  /** What has been broken, in order: which of `things`, where it was struck and how fast. */ readonly smashed: { i: number; p: V3; v: V3 }[] = []; private things: { o: Prop; whole: boolean; /** How many hang on it. */ men: number }[];
  private blasts: { p: V3; f: { x: number; z: number } | null; r: number; t: number; n: number }[] = []; /** Which burst is being felt now, counted from the first; 0: none. */ private link = 0; private shares = 0; /** Piers on their way down. */ private falls: { o: Prop; f: { x: number; z: number }; t: number }[] = [];
  /** The blocks of the piers, also of those that have fallen: ask the world which still stand. */ get piers(): Solid[] { return this.things.flatMap((t, i) => t.o.kind === 'pier' ? [block(t.o, i)] : []); }
  /** How far through its fall the pier at `i` is, 0 to 1; 1 once it lies. */ fallen(i: number) { const q = this.falls.find(k => k.o === this.things[i]?.o); return q ? Math.min(q.t / HORDE.pier.secs, 1) : 1; }
  /** How many of the many are awake, and how many are running from him. */ awake = 0; routed = 0; /** How many are within five metres of him. */ close = 0; dead = 0;
  constructor(s: Sim) { this.s = s; this.things = (s.level.horde?.things ?? []).map(o => ({ o, whole: true, men: 0 })); this.things.forEach((t, i) => { if (t.o.kind === 'pier') s.world.add(block(t.o, i)); }); }
  private done(id: string) { return this.s.fired.has(id) || this.s.seenScenes.has(id); }
  /** The many are loose here, or have been. A level can have its own foes before them. */ get on() { const o = this.s.level.horde; return !!o && (!o.after || this.done(o.after)); }
  /** They stand and wait for the one who is sent, and no longer fight. */ get still() { const o = this.s.level.horde; return !!o?.host && this.done(o.host.after); } /** The fight is over, and they go back where they came from. */ get ebbing() { const o = this.s.level.horde; return !!o?.ebb && this.done(o.ebb); } /** None of them fights any more. */ get spent() { return this.still || this.ebbing; } private stood = false;
  reset() { this.blasts.length = 0; this.falls.length = 0; this.link = 0; this.stood = false; this.minds.clear(); this.wait = 2.5; this.rest = 1; this.pour = 0; this.wave.t = 0; this.hush = -9; this.called.clear(); this.met = false; }
  mind(e: Enemy): Mind { let m = this.minds.get(e.id); if (!m) { const r = () => this.s.rand(); this.minds.set(e.id, m = { heart: 0.35 + r() * 0.65, fear: 0, rout: 0, pace: 0.86 + r() * 0.3, hand: r() < 0.5 ? -1 : 1, look: r() * 0.4, leapt: false, out: 0 }); } return m; }
  /** Running for its life: it takes no turn. */
  flees(e: Enemy) { return e.common && (this.minds.get(e.id)?.rout ?? 0) > 0; }
  /** This one no longer fights. A level's own foes, met after the many have gone, do. */
  yields(e: Enemy) { return !!e.spawn.ebbs && this.ebbing || e.common && (this.still || this.ebbing && e.spawn.group === this.s.level.horde!.group); }
  /** One of the great ones who came with the many. He does not lose sight of him while they fight, however wide the place. */
  leads(e: Enemy) { return !e.common && this.called.has(e.spawn.group) && !this.spent; }
  /** It has seen something it will not forget, and has not got over it yet. */
  shaken(e: Enemy) { return e.common && (this.minds.get(e.id)?.fear ?? 0) > 0.3; }
  private key(x: number, z: number) { return Math.floor(x / 1.5) * 4096 + Math.floor(z / 1.5); }
  /** Whoever stands within `r` (up to 1.5 m) of a place. */
  private round(p: V3, r: number, out: Enemy[]): Enemy[] {
    out.length = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const c = this.cells.get(this.key(p.x + i * 1.5, p.z + j * 1.5)); if (c) for (const o of c) if (hdist(o.p, p) < r && Math.abs(o.p.y - p.y) < 1.6) out.push(o); } return out;
  }
  private near: Enemy[] = [];

  /** Once a tick, before any of them moves. */
  tick() {
    const s = this.s, P = s.player, H = HORDE, spec = s.level.horde; for (const c of this.cells.values()) c.length = 0; this.awake = this.routed = this.close = 0; if (spec && !this.on) return;
    for (const e of s.enemies) { if (!LIVE(e) || e.state === 'held') continue; const k = this.key(e.p.x, e.p.z), c = this.cells.get(k); if (c) c.push(e); else this.cells.set(k, [e]); if (e.common) { this.awake++; if (hdist(e.p, P.p) < 5) this.close++; if (this.flees(e)) this.routed++; } }
    this.blow(); this.land(); if (spec?.water !== undefined) for (const e of s.enemies) if (e.p.y < spec.water && e.state !== 'vault' && e.state !== 'dormant' && e.state !== 'held' && (e.state !== 'dead' || e.hurled)) { const M = this.mind(e); if (!M.wet) { M.wet = true; s.emit({ t: 'plunge', p: { x: e.p.x, y: spec.water, z: e.p.z }, by: e.id }); if (e.state !== 'dead') { e.thrown = e.hurled > 0; /* it did not jump */ s.fight.slay(e, 'ledge', e.hp, 'down'); e.hurled = 2; } } }
    if (this.things.length) this.trample(); if (spec && this.on) { if (this.still) this.muster(spec); else { this.fill(spec); if (spec.within && !(spec.until && this.done(spec.until))) this.strays(spec.within, spec); } } if (!this.awake || P.state === 'dead') return;
    if (this.awed || this.ebbing) this.wave.t = 0; else if (this.wave.t > 0) this.wave.t -= DT; else if ((this.wait -= DT) <= 0 && this.awake > 5) { // Whichever side is thickest comes on.
      let best = 0, n = -1; for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.75; let c = s.rand() * 3; for (const e of s.enemies) if (e.common && LIVE(e) && hdist(e.p, P.p) < 10 && Math.abs(angDiff(this.at(e), a)) < H.wide) c++; if (c > n) { n = c; best = a; } }
      this.wave = { a: best, t: H.lasts }; this.wait = H.every[0] + s.rand() * H.every[1]; s.emit({ t: 'surge', p: { x: P.p.x + fwd(s.gaze + best).x * 4, y: P.p.y, z: P.p.z + fwd(s.gaze + best).z * 4 }, n: Math.round(n) });
    }
    this.rest -= DT;
  }
  /** Its bearing from him, against where he looks. */
  private at(e: Enemy) { const P = this.s.player; return angDiff(yawOf(e.p.x - P.p.x, e.p.z - P.p.z), this.s.gaze); }

  /** Keeps the place full: as they die, more come over the walls. */
  private fill(o: HordeSpec) {
    const s = this.s; let here = 0, left: Enemy | null = null, old = -1; this.dead = this.risen; for (let i = 0; i < s.enemies.length; i++) { const e = s.enemies[i]!; if (e.spawn.group !== o.group) continue; if (e.state === 'dead') { this.dead++; if (old < 0 && e.t > HORDE.rise) old = i; } else if (e.state === 'dormant') left ??= e; else here++; }
    if (o.until && this.done(o.until)) { for (const e of s.enemies) if ((e.spawn.group === o.group || e.spawn.ebbs) && LIVE(e)) { e.act = null; e.vault = null; e.state = 'dormant'; } return; }
    if (this.ebbing) return;
    for (const b of o.beats ?? []) if (this.dead >= b.at && !this.called.has(b.group) && (!b.after || s.groupCleared(b.after))) { this.called.add(b.group); s.summon(b.group); if (o.climb) for (const e of s.enemies) if (e.spawn.group === b.group && LIVE(e)) { /* the great ones too come in by the nearest mouth, and at him */ let best = Infinity; o.mouths.forEach((m, i) => { const d = hdist(m.to, e.spawn.p); if (d < best) { best = d; this.mouth = i; } }); this.enter(e, o); } }
    if (!left && o.endless && old >= 0) left = this.raise(old);
    if (!left || here >= Math.min(this.s.rites.sent?.here ? 44 : o.most, o.start + Math.floor(this.dead / o.grow)) || (this.pour -= DT) > 0) return;
    if (!this.met && !o.climb) { // The first of them already stand there.
      this.met = true; let n = 0; for (const e of s.enemies) if (e.spawn.group === o.group && e.state === 'dormant' && n < o.start) { n++; e.state = 'chase'; e.t = 0; e.seen = 1; } return;
    }
    for (let i = 0; i < 3; i++) { this.mouth = (this.mouth + 1 + Math.floor(s.rand() * 2)) % o.mouths.length; const q = o.mouths[this.mouth]!.to; /* Most come where he can see them come. */ if (Math.abs(angDiff(yawOf(q.x - s.player.p.x, q.z - s.player.p.z), s.gaze)) < 0.9 || s.rand() < 0.35) break; }
    this.enter(left, o); this.pour = here < o.most * 0.7 ? 0.02 + s.rand() * 0.06 : 0.08 + s.rand() * 0.12;
  }
  /** Over the wall at the mouth whose turn it is. */
  private enter(e: Enemy, o: HordeSpec) {
    const s = this.s, m = o.mouths[this.mouth]!, w = (s.rand() * 2 - 1) * m.wide, from = { x: m.from.x + m.along.x * w, y: m.from.y, z: m.from.z + m.along.z * w }, k = w + (s.rand() - 0.5) * 2, to = { x: m.to.x + m.along.x * k, y: m.to.y, z: m.to.z + m.along.z * k };
    /* From beneath a lake: the ice goes where he comes through. */ if (s.ice && from.y < s.ice.spec.y - 1 && !s.ice.isOpen(from.x, from.z)) s.ice.open({ ...from, y: s.ice.spec.y }, 0.8);
    e.p = { ...from }; e.yaw = yawOf(to.x - from.x, to.z - from.z); e.seen = 1; this.leap(e, to, 0.7 + Math.max(0, from.y - to.y) * 0.05, 0.62 + Math.abs(from.y - to.y) * 0.055); 
  }
  /** Thrown or carried out over the wall, it would be out of his reach for good; and a great one with it, whose death something may wait for. */
  private strays(W: NonNullable<HordeSpec['within']>, o: HordeSpec) {
    for (const e of this.s.enemies) if (e.state === 'idle' && this.called.has(e.spawn.group)) { e.state = 'chase'; e.t = 0; e.seen = 1; } // a great one that has been called does not go back to sleep behind a wall
    for (const e of this.s.enemies) { if (!e.common && !this.called.has(e.spawn.group) || !LIVE(e) || e.state === 'vault' || e.state === 'held') continue; const M = this.mind(e), c = W.c ?? { x: 0, z: 0 }; if (Math.abs(e.p.x - c.x) < W.x && Math.abs(e.p.z - c.z) < W.z) { M.out = 0; continue; } if ((M.out += DT) > 2) { M.out = 0; e.act = null; this.enter(e, o); } }
  }
  private leap(e: Enemy, to: V3, arc: number, secs: number) { e.state = 'vault'; e.t = secs; e.vault = { from: { ...e.p }, to, arc, secs }; e.push.x = e.push.z = 0; this.s.emit({ t: 'pounce', p: { ...e.p }, by: e.id, to: { ...to }, secs }); }
  /** One tick of a leap through the air. True once it has landed. */
  flying(e: Enemy): boolean {
    const v = e.vault!, u = clamp(1 - e.t / v.secs!, 0, 1); for (const k of ['x', 'y', 'z'] as const) e.p[k] = v.from[k] + (v.to[k] - v.from[k]) * (k === 'y' ? v.to.y < v.from.y - 1 ? u * u : u : u); e.p.y += v.arc! * 4 * u * (1 - u);
    if (e.t > 0) return false; e.p = { ...v.to }; e.vault = null; if (v.gone) { e.state = 'dormant'; this.s.emit({ t: 'plunge', p: { ...v.to }, by: e.id }); return false; } e.eager = true; e.last = -9; return true;
  }

  /** The rest of the thousand, shoulder to shoulder between him and the gate. */
  private muster(o: HordeSpec) {
    const s = this.s; if (s.rites.sent?.phase === 'gone') { if (this.stood) for (const e of s.enemies) if ((e.spawn.group === o.group || e.spawn.ebbs) && LIVE(e)) { e.act = null; e.vault = null; e.state = 'dormant'; } return; } if (this.stood) return; this.stood = true; const W = o.within!, c = W.c ?? { x: 0, z: 0 }; let n = 0; this.wave.t = 0;
    for (let i = 0; i < s.enemies.length; i++) { let e = s.enemies[i]!; if (e.spawn.group !== o.group) continue; if (e.state === 'dead') { if (!o.endless || n >= o.host!.many) continue; e = this.raise(i); } e.act = null; e.vault = null; e.push.x = e.push.z = 0; e.state = 'dormant'; if (n >= o.host!.many) continue;
      for (let k = 0; k < 12; k++) { const x = c.x + (s.rand() * 2 - 1) * (W.x - 1.5), z = c.z - 2.5 + (s.rand() * 2 - 1) * (W.z - 4), g = s.world.ground(x, z, s.player.p.y + 1, 0.3); if (!g || Math.abs(g.y - o.mouths[0]!.to.y) > 0.2 || s.world.blocked(x, g.y + 0.05, z, 0.4, 1.6) || s.enemies.some(q => q.common && LIVE(q) && hdist(q.p, { x, y: 0, z }) < 1)) continue; e.p = { x, y: g.y, z }; e.state = 'chase'; e.t = 0; e.seen = 1; e.yaw = yawOf(s.player.p.x - x, s.player.p.z - z); n++; break; } }
  }
  /** Where one lies, another of the thousand takes his name. The old one stays where he fell: it is a new body. */
  private raise(i: number): Enemy { const s = this.s, n = s.freshEnemy(s.enemies[i]!.spawn); this.risen++; this.minds.delete(n.id); s.enemies[i] = n; return n; }
  private risen = 0;
  /** Before the one sent from Heaven: to the nearer side, away from him, and over the edge. */
  private scatter(e: Enemy, M: Mind, sp: number, walk: (yaw: number, sp: number) => string) {
    const W = this.s.level.horde!.within!, c = W.c ?? { x: 0, z: 0 }, from = M.from!, side = e.p.x - c.x || M.hand, dx = Math.sign(side), dz = clamp((e.p.z - from.z) / 9, -0.6, 0.6); e.state = 'chase'; const way = yawOf(dx, dz); e.yaw = turn(e.yaw, way, 11 * DT);
    if (W.x - Math.abs(e.p.x - c.x) > 1.3 && (M.out += DT) < 4 /* or something stands in his way */) { if (walk(way, sp * HORDE.flee) !== 'ok') walk(yawOf(dx * 0.2, dz < 0 ? -1 : 1), sp); return; }
    const to = { x: c.x + dx * (W.x + 2.2 + M.heart * 2.4), y: HORDE.water, z: e.p.z + dz * 2 }; this.leap(e, to, 1.3, 0.95); e.vault!.gone = true;
  }

  /** Back to the nearest mouth, and out by it. */
  private leave(e: Enemy, M: Mind, sp: number, walk: (yaw: number, sp: number) => string) {
    let m: Mouth | null = null, w = 0, best = Infinity; for (const o of this.s.level.horde!.mouths) { const u = clamp((e.p.x - o.to.x) * o.along.x + (e.p.z - o.to.z) * o.along.z, -o.wide, o.wide), d = Math.hypot(e.p.x - o.to.x - o.along.x * u, e.p.z - o.to.z - o.along.z * u); if (d < best) { best = d; m = o; w = u; } }
    if (!m) return; const way = yawOf(m.to.x + m.along.x * w - e.p.x, m.to.z + m.along.z * w - e.p.z); e.state = 'chase'; e.yaw = turn(e.yaw, way, 11 * DT);
    if (best > 1.2 && (M.out += DT) < 4 /* or something stands in his way */) { if (walk(way, sp * HORDE.flee) !== 'ok') walk(way + M.hand * 1.3, sp); return; }
    this.leap(e, { x: m.from.x + m.along.x * w, y: m.from.y, z: m.from.z + m.along.z * w }, 1.3, 0.95); e.vault!.gone = true;
  }

  // --- each of them -----------------------------------------------------------
  /** He is at one of the long finishers: they give him the floor, and watch. */
  get awed() { const X = this.s.player.fin; if (X && executionOf(X.id)) this.hush = this.s.time + HORDE.awe; return this.s.time < this.hush; }
  private hush = -9;
  /** How close this one wants to stand. */
  hold(e: Enemy) {
    // While he is bent over the one he means to swing, they come in on him. That is their mistake.
    const X = this.s.player.fin, L = X && executionOf(X.id); if (X && L && !X.killed && this.s.player.t > (L.swing ? L.swing.turns[0][0] : L.ring ? L.kill - 1 : 99) - HORDE.dare) return HORDE.front + (e.rank > 9 ? 0.8 : 0) + (e.rank > 18 ? 0.8 : 0);
    if (this.awed) return HORDE.floor + (e.rank > 9 ? 0.9 : 0) + (e.rank > 20 ? 0.9 : 0); const H = HORDE, k = e.spawn.kind === 'hound' ? 0.5 : 0, w = this.wave; if (w.t > 0 && e.rank < 16 && Math.abs(angDiff(this.at(e), w.a)) < H.wide) return H.front - H.surge + 0.5 + k;
    return H.front + k + (e.rank > 5 ? 0.9 : 0) + (e.rank > 14 ? 0.8 : 0) - (e.eager ? 0.8 : 0);
  }
  stalk(e: Enemy, d: number, to: number, sp: number, walk: (yaw: number, sp: number) => string) {
    const s = this.s, H = HORDE, M = this.mind(e), out = fwd(to + Math.PI); M.fear = Math.max(0, M.fear - H.fear.mend * DT); M.look -= DT; sp *= M.pace;
    if (this.still) { if (M.rout > 0 && M.from) { this.scatter(e, M, sp, walk); return; } e.state = 'circle'; const S = s.rites.sent; if (S?.here) e.yaw = turn(e.yaw, yawOf(S.p.x - e.p.x, S.p.z - e.p.z), 4 * DT); return; }
    if (this.yields(e)) { this.leave(e, M, sp, walk); return; }
    if (M.rout > 0) {
      M.rout -= DT; const away = (M.from ? yawOf(e.p.x - M.from.x, e.p.z - M.from.z) : to + Math.PI) + Math.sin(M.rout * 5 + M.heart * 9) * 0.5; e.yaw = turn(e.yaw, away, 11 * DT); e.state = 'chase'; const r = walk(away, sp * H.flee); if (r !== 'ok') { M.rout = Math.min(M.rout, 0.25); if (M.from) { /* nowhere left to run: it covers its head */ M.rout = 0; M.from = null; e.state = 'recover'; e.t = 1 + s.rand(); e.speed = 0; return; } } if (M.rout <= 0) { M.fear = 0; M.from = null; M.heart = Math.min(1, M.heart + 0.2); } return;
    }
    if (e.p.y - s.player.p.y > 1.5 && s.player.state === 'ground' && this.down(e, d, out)) return;
    const hold = this.hold(e), gap = d - hold, w = this.wave, on = w.t > 0 && Math.abs(angDiff(this.at(e), w.a)) < H.wide, fast = sp * (on || d > 5 && this.close < H.thick ? H.rush : H.run), /* the way his gaze turns to the right of it */ side = fwd(to - Math.PI / 2); let radial = gap > 0 ? Math.min(fast, 0.6 + gap * 3) : Math.max(this.awed ? -6 : -2.6, gap * 3), x = 0, z = 0, slip = 0;
    // Shoulder to shoulder: each makes room, and whoever finds a back before him goes round it.
    let ahead = 0, left = 0, right = 0; for (const o of this.round(e.p, 1.5, this.near)) if (o !== e) {
      const q = Math.max(0.05, hdist(o.p, e.p)), ax = (e.p.x - o.p.x) / q, az = (e.p.z - o.p.z) / q; if (q < H.room) { const k = (H.room - q) / H.room * (q < H.body ? 9 : 4.5) * (o.common ? 1 : 1.6); x += ax * k; z += az * k; }
      if (ax * out.x + az * out.z > 0.55) ahead++; const t = -(ax * side.x + az * side.z); if (t > 0.2) left++; else if (t < -0.2) right++;
    }
    if (ahead && gap > -0.3) { if (M.look <= 0) { M.look = 0.45; if (left !== right) M.hand = left < right ? 1 : -1; } slip = M.hand * (gap > 1 ? 2.6 : 1.5); radial *= 0.45; if (gap > 0.6 && gap < 6 && this.jump(e, d, out)) return; }
    for (const t of this.things) if (t.whole) { const c = this.off(t.o, e.p); if (!c || c.d > 0.75) continue; const k = (0.75 - c.d) * 9; x += c.x * k - c.z * M.hand * 1.6; z += c.z * k + c.x * M.hand * 1.6; }
    // Not between him and whoever is watching over his shoulder.
    const a = this.at(e); if (Math.abs(a) > H.blind && d < H.near) { slip = (a > 0 ? -1 : 1) * 3.6; radial = Math.max(radial * 0.3, -1); }
    x += -out.x * radial + side.x * slip; z += -out.z * radial + side.z * slip; const v = Math.min(fast, Math.hypot(x, z)), way = yawOf(x, z); e.state = Math.abs(gap) < 0.6 ? 'circle' : 'chase';
    e.yaw = turn(e.yaw, v > 3 && d > 4.5 ? way : to, 9 * DT); if (v < 0.35) return; if (d > 9 || e.skirt) s.approach(e, d, way, v, walk); else walk(way, v);
  }
  /** Left standing on a wall: down it comes. */
  private down(e: Enemy, d: number, out: { x: number; z: number }): boolean {
    const P = this.s.player.p, W = this.s.world; for (let l = Math.min(d, 9); l > 1.6; l -= 0.8) { const to = { x: P.x + out.x * l, y: P.y, z: P.z + out.z * l }, g = W.ground(to.x, to.z, P.y + T.step, 0.2); if (!g || Math.abs(g.y - P.y) > 0.5 || W.blocked(to.x, g.y + 0.05, to.z, 0.35, 1.6)) continue; to.y = g.y; const h = e.p.y - to.y; this.leap(e, to, 0.7, 0.62 + h * 0.055); return true; } return false;
  }
  /** Over the heads of those in front. */
  private jump(e: Enemy, d: number, out: { x: number; z: number }): boolean {
    const s = this.s, P = s.player, L = HORDE.leap; if (this.rest > 0 || d < L.near || d > L.far || e.spawn.kind === 'archer' || Math.abs(this.at(e)) > 1.5 || this.awake < 8 || Math.abs(P.p.y - e.p.y) > 0.6) return false;
    const to = { x: P.p.x + out.x * 1.75, y: P.p.y, z: P.p.z + out.z * 1.75 }, g = s.world.ground(to.x, to.z, P.p.y + T.step, 0.2); if (!g || Math.abs(g.y - P.p.y) > 0.5) return false; to.y = g.y;
    if (s.world.blocked(to.x, to.y + 0.05, to.z, 0.35, 1.6) || s.world.ray({ ...e.p, y: e.p.y + 2.2 }, { ...to, y: to.y + 1.2 }) < 1) return false;
    this.rest = L.rest[0] + s.rand() * L.rest[1]; this.mind(e).leapt = true; e.yaw = yawOf(-out.x, -out.z); this.leap(e, to, L.arc, L.secs); return true;
  }

  // --- what stands about ------------------------------------------------------
  /** How far a point is from a thing, over the ground, and which way out. Null where it stands above or below. */
  private off(o: Prop, p: V3): { d: number; x: number; z: number } | null {
    const S = PROP[o.kind], k = o.size ?? 1; if (!S || p.y > o.y + S.h * k || p.y < o.y - 1.6) return null; const ax = Math.cos(o.yaw), az = -Math.sin(o.yaw), u = clamp((p.x - o.x) * ax + (p.z - o.z) * az, -S.l * k, S.l * k), x = p.x - o.x - ax * u, z = p.z - o.z - az * u, q = Math.hypot(x, z);
    return q < 0.01 ? { d: -S.r * k, x: -az, z: ax } : { d: q - S.r * k, x: x / q, z: z / q };
  }
  private smash(i: number, p: V3, v: V3) { const t = this.things[i]!; t.whole = false; if (t.o.kind === 'pier') v = this.topple(i, v); this.smashed.push({ i, p: { x: p.x, y: p.y + 0.9, z: p.z }, v }); }
  /** Over it goes, the way it was struck, or a little aside to where most of them stand. */
  private topple(i: number, v: V3): V3 {
    const s = this.s, o = this.things[i]!.o, { f } = this.aim(o, v); s.world.remove(`pier-${i}`);
    // Whoever stands there sees it come, and covers his head.
    for (const e of s.enemies) if (e.common && LIVE(e) && !helpless(e) && (e.state === 'chase' || e.state === 'circle') && this.under(o, f, e.p, HORDE.pier.wide)) { e.act = null; e.state = 'recover'; e.t = HORDE.pier.secs + 0.3; e.speed = 0; }
    this.falls.push({ o, f, t: 0 }); s.emit({ t: 'topple', p: { x: o.x, y: o.y, z: o.z }, f, long: PROP.pier!.h * (o.size ?? 1), down: false }); return { x: f.x * 5, y: 0, z: f.z * 5 };
  }
  /** Which way a pier struck along `v` would fall, and on how many. */
  private aim(o: Prop, v: { x: number; z: number }) {
    const a = yawOf(v.x, v.z); let f = fwd(a), n = -1; for (const k of [0, 0.5, -0.5, 1, -1]) { const g = fwd(a + k * HORDE.pier.aim), m = this.s.enemies.filter(e => LIVE(e) && this.under(o, g, e.p, HORDE.pier.wide)).length; if (m > n) { n = m; f = g; } } return { f, n };
  }
  /** Whether a place lies where a pier falling along `f` will lie. */
  private under(o: Prop, f: { x: number; z: number }, p: V3, wide: number) { const x = p.x - o.x, z = p.z - o.z, u = x * f.x + z * f.z, k = o.size ?? 1; return u > 0.2 && u < PROP.pier!.h * k + 0.5 && Math.abs(x * f.z - z * f.x) < wide * k && Math.abs(p.y - o.y) < 1.4; }
  /** What comes down on them kills them, all at once, and most of them are not whole afterwards. */
  private land() {
    if (!this.falls.length) return; const s = this.s, H = HORDE.pier, due = this.falls.filter(q => (q.t += DT) >= H.secs); if (!due.length) return; this.falls = this.falls.filter(q => q.t < H.secs);
    for (const { o, f } of due) {
      const P = s.player, long = PROP.pier!.h * (o.size ?? 1), mid = { x: o.x + f.x * long * 0.6, y: o.y, z: o.z + f.z * long * 0.6 }; s.emit({ t: 'topple', p: { x: o.x, y: o.y, z: o.z }, f, long, down: true });
      this.link = HORDE.burst.deep - 1; for (const e of s.enemies) {
        if (!LIVE(e) || e.state === 'vault' || e.state === 'held' || !this.under(o, f, e.p, H.wide)) continue; const x = e.p.x - o.x, z = e.p.z - o.z, w = Math.sign(x * f.z - z * f.x) || 1, d = { x: f.z * w, z: -f.x * w };
        if (!e.common) { s.fight.smite(e, { ...H.great, react: 'down', push: 0.6 }, d); continue; } e.blow = { x: d.x, z: d.z, force: 3, way: 'down' }; s.fight.smite(e, { dmg: 999, poise: 99, react: 'down', push: 1 }, d);
      }
      this.link = 0; if (P.state !== 'dead' && this.under(o, f, P.p, H.wide - 0.2)) s.hurt(H.his, mid, 'crush'); this.dread(mid, HORDE.fear.awe);
    }
  }
  /** Struck by a body at `sp`, along `v`: the pier that stands there comes down, if it has whom to fall on and he would see it. */
  shove(p: V3, v: { x: number; z: number }, sp: number) { if (sp < HORDE.pier.speed) return; const H = HORDE.pier, P = this.s.player.p, i = this.things.findIndex(t => t.whole && t.o.kind === 'pier' && (this.off(t.o, p)?.d ?? 99) < 0.75); if (i < 0) return; const o = this.things[i]!.o; if (hdist(o, P) < H.far && Math.abs(angDiff(yawOf(o.x - P.x, o.z - P.z), this.s.gaze)) < H.seen && this.aim(o, v).n >= H.many) this.smash(i, p, { x: v.x, y: 0, z: v.z }); }
  /** Whatever stands where a long finisher will be is broken as they come together. */
  clear(p: V3, from: V3, r: number) { this.things.forEach((t, i) => { if (t.whole && (this.off(t.o, p)?.d ?? 99) < r) { const l = hdist(t.o, from) || 1; this.smash(i, p, { x: (t.o.x - from.x) / l * 5, y: 2, z: (t.o.z - from.z) / l * 5 }); } }); }
  /** He, the giants, and the wrath of God go straight through. */
  private trample() {
    const s = this.s, P = s.player, sp = Math.hypot(P.vel.x, P.vel.z); this.things.forEach((t, i) => { if (!t.whole) return; const at = (p: V3) => this.off(t.o, p)?.d ?? 99;
      const pier = t.o.kind === 'pier'; if (!pier && sp > 1.5 && at(P.p) < 0.4) { this.smash(i, P.p, { x: P.vel.x * 1.15, y: 1, z: P.vel.z * 1.15 }); return; }
      for (const m of s.rites.dooms.meets.live) if (m.kind === 'whirl' && !m.over && (STOUT[t.o.kind] ?? 1) <= 3 && hdist(m.p, t.o) < 1.9) { const x = t.o.x - m.p.x, z = t.o.z - m.p.z, l = Math.hypot(x, z) || 1; this.smash(i, t.o, { x: (x - z) / l * 7, y: 6, z: (z + x) / l * 7 }); return; }
      for (const d of s.rites.dooms.live) if (!d.over && !(d.kind === 'wind' && !pier && (STOUT[t.o.kind] ?? 1) > 3) /* stone, a laden cart and staked timber stand in any wind */ && hdist(d.kind === 'earth' || d.kind === 'ice' ? d.at : { x: d.from.x - Math.sin(d.yaw) * d.r, y: 0, z: d.from.z - Math.cos(d.yaw) * d.r }, t.o) < 1.9 && (d.phase > 0 || d.kind !== 'earth' && d.kind !== 'ice')) { const f = fwd(d.yaw), k = d.kind === 'wind' ? 13 : 8; this.smash(i, t.o, { x: f.x * k, y: d.kind === 'earth' ? 6 : 3, z: f.z * k }); return; }
      if (!pier) for (const e of s.enemies) if (!e.common && LIVE(e) && e.state !== 'vault' && at(e.p) < T.enemy[e.spawn.kind].r) { const f = fwd(e.yaw); this.smash(i, e.p, { x: f.x * 5, y: 1.5, z: f.z * 5 }); return; } });
  }
  /** A body that flies at `sp` goes through whatever is in its way. True if it struck something. */
  crash(e: Enemy, sp: number): boolean {
    if (sp < HORDE.crash) return false; for (let i = 0; i < this.things.length; i++) { const t = this.things[i]!; if (!t.whole || t.o.kind === 'pier' /* that is a wall to him: see `shove` */ || sp < HORDE.crash * (STOUT[t.o.kind] ?? 1) || (this.off(t.o, e.p)?.d ?? 99) > 0.4) continue; this.smash(i, e.p, { x: e.push.x * 0.9, y: 1.2, z: e.push.z * 0.9 }); e.push.x *= 0.75; e.push.z *= 0.75; return true; } return false;
  }

  // --- the heart --------------------------------------------------------------
  /** It runs from `p`, whatever it was about. */
  rout(e: Enemy, p: V3) { const M = this.mind(e); M.fear = 1; M.from = p; if (M.rout < 0.4) M.rout = 0.8 + this.s.rand() * 0.8; if (e.act && !helpless(e)) { e.act = null; e.state = 'chase'; e.t = 0; } }
  /** Something terrible at `p`. Those who see it are afraid, and some of them run. */
  dread(p: V3, much: number, far: number = HORDE.fear.far) {
    const s = this.s, F = HORDE.fear; if (this.awake < F.few) return; const stay = s.enemies.some(e => !e.common && LIVE(e) && !helpless(e) && hdist(e.p, p) < 12) ? 0.5 : 1;
    for (const e of s.enemies) { if (!e.common || !LIVE(e) || e.spawn.kind === 'archer') continue; const d = hdist(e.p, p); if (d > far) continue; const M = this.mind(e); M.fear += much * stay * (1 - 0.6 * d / far);
      if (M.fear > M.heart && !M.rout && !helpless(e) && !e.act && e.state !== 'vault' && e.state !== 'idle' && this.routed < this.awake * F.share) { M.rout = F.secs[0] + s.rand() * F.secs[1]; this.routed++; if (this.routed % 3 === 1) s.emit({ t: 'rout', p: { ...e.p }, by: e.id }); } }
  }
  // --- coming apart -----------------------------------------------------------
  /** One of the many is dying of `move`, with what he lost already settled: is that all of him? `sp`: how fast he flew. */
  rend(e: Enemy, move: Blow, react: React, sp: number) {
    const s = this.s, B = HORDE.burst; if (!e.common || e.spit !== undefined || move === 'ledge' || move === 'finish' || move === 'takedown') return;
    const share = this.link ? this.link < B.deep ? B.next : 0 : move === 'slam' ? sp > B.speed ? 1 : 0 : move === 'cast' ? e.lost.length ? B.torn : 0 : react === 'launch' || react === 'down' ? B.blow[s.player.streak.tier]! : 0;
    // Drawn apart from the fight's own chances, and evenly: never long without one, never one after another.
    if (!share || (++this.shares * 0.6180339887) % 1 >= share) return; const odd = this.shares % 2 > 0;
    e.lost = ['half', 'head', odd ? 'armL' : 'armR', odd ? 'legR' : 'legL']; this.blast(e.p, null, B.reach, this.link + 1, e.id);
  }
  /** What a burst does at `p`: those within `r` (up to 1.5 m) are struck by the pieces, all about or only along `f`. For whoever stages one himself, too. */
  blast(p: V3, f: { x: number; z: number } | null, r: number = HORDE.burst.reach, n = 1, id = '') { this.blasts.push({ p: { ...p }, f, r, t: HORDE.burst.wait, n }); this.s.emit({ t: 'burst', p: { ...p }, target: id, n: n - 1 }); }
  private blow() {
    if (!this.blasts.length) return; const s = this.s, B = HORDE.burst, due = this.blasts.filter(b => (b.t -= DT) <= 0); if (!due.length) return; this.blasts = this.blasts.filter(b => b.t > 0);
    for (const b of due) { let k = 0; this.link = b.n; for (const o of this.round(b.p, b.r, []).sort((x, y) => hdist(x.p, b.p) - hdist(y.p, b.p))) {
      if (k >= B.most || !LIVE(o) || o.state === 'vault' || o.state === 'held') continue; const l = hdist(o.p, b.p), d = l > 0.05 ? { x: (o.p.x - b.p.x) / l, z: (o.p.z - b.p.z) / l } : fwd(o.yaw); if (b.f && d.x * b.f.x + d.z * b.f.z < 0.3) continue;
      if (!o.common) { s.fight.smite(o, { ...B.great, react: 'flinch', push: 0 }, d); continue; }
      k++; o.blow = { x: d.x, z: d.z, force: 2.4, way: 'up' }; s.fight.smite(o, { dmg: B.dmg, poise: 40, react: 'down', push: B.push }, d); if (LIVE(o)) o.blow = null; } }
    this.link = 0;
  }
  /** A living man flung into a fire takes it with him over whoever stands behind. Flung on to something sharp he is held by it, and one who flies nearly that way is drawn to it. When it is full, the next one breaks it. */
  spit(e: Enemy, sp: number): boolean {
    if (!e.common || !LIVE(e) || e.thrown || sp < HORDE.crash) return false; const s = this.s, S = HORDE.spit, f = { x: e.push.x / sp, z: e.push.z / sp }; let to = null as { x: number; z: number } | null, near: number = S.far;
    for (let i = 0; i < this.things.length; i++) {
      const t = this.things[i]!, pier = t.o.kind === 'pier', most = pier ? 1 : S.holds[t.o.kind]; if (!t.whole || !most || t.men >= most) continue; const x = t.o.x - e.p.x, z = t.o.z - e.p.z, l = Math.hypot(x, z);
      if (!pier && (this.off(t.o, e.p)?.d ?? 99) < 0.35) {
        t.men++; e.spit = i; if (t.o.kind === 'stake') { e.p.x = t.o.x - f.x * 0.12; e.p.z = t.o.z - f.z * 0.12; } e.p.y = t.o.y; e.blow = { x: f.x, z: f.z, force: 1.5, way: 'thrust' };
        s.emit({ t: 'spit', p: { ...e.p }, target: e.id, i }); s.fight.slay(e, 'slam', e.hp, 'down', f, 0); e.push.x = e.push.z = 0; e.vy = 0; e.hurled = 0; return true;
      }
      if (l < near && Math.abs(t.o.y - e.p.y) < 1.5 && (x * f.x + z * f.z) / l > S.cone) { near = l; to = { x: x / l, z: z / l }; }
    }
    for (const p of s.matter.fires) {
      const x = p.x - e.p.x, z = p.z - e.p.z, l = Math.hypot(x, z) || 1; if (Math.abs(p.y - e.p.y - 1) > 1.6) continue;
      if (l < S.fire) { s.matter.spill(p, f, 'hero'); s.emit({ t: 'spill', p: { ...p }, target: e.id, f }); s.emit({ t: 'slam', p: { ...e.p }, target: e.id, on: 'wall', speed: sp }); s.fight.slay(e, 'burn', e.hp, 'down', f, sp * 0.3); return true; }
      if (l < near && (x * f.x + z * f.z) / l > S.cone) { near = l; to = { x: x / l, z: z / l }; }
    }
    if (to) { const x = f.x + (to.x - f.x) * S.pull, z = f.z + (to.z - f.z) * S.pull, l = Math.hypot(x, z) || 1, v = Math.max(sp, S.keep); e.push.x = x / l * v; e.push.z = z / l * v; } return false;
  }
  /** A body flying through them takes them off their feet. */
  bowl(e: Enemy, sp: number) {
    const s = this.s, B = HORDE.bowl; if (sp < B.speed || e.trod.length >= B.most) return; const f = { x: e.push.x / sp, z: e.push.z / sp };
    for (const o of this.round(e.p, 1, [])) { if (o === e || !o.common || helpless(o) || e.trod.includes(o.id) || e.trod.length >= B.most) continue; e.trod.push(o.id); s.emit({ t: 'slam', p: { ...o.p }, target: o.id, on: 'foe', speed: sp }); s.fight.smite(o, { dmg: B.dmg, poise: 30, react: 'down', push: Math.min(B.push, sp * 0.2) }, f); e.push.x *= 0.8; e.push.z *= 0.8; }
  }
}
