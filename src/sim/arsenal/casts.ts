import type { Cast, CastEvent, Element, Out } from './types.ts';
import type { Solid, V3 } from '../types.ts';
import type { World } from '../world.ts';
import { angDiff, clamp, DT, fwd, hdist, turn, v, yawOf } from '../math.ts';

/** A body that casts can reach. Feet at `p`. */
export interface Target { id: string; hero: boolean; p: V3; r: number; h: number; /** Cannot be touched now: a dodge, a finisher. */ safe?: boolean }
export interface Host {
  world: World; rand: () => number; targets(): readonly Target[];
  /** Something reached a body. `dir`: the way it was going, unit length, flat. `beat`: one beat of a thing that lasts, so it does not stagger by itself. */
  leave?(cast: Cast, by: string, p: V3): boolean;
  struck(target: Target, by: Out, cast: Cast, dir: V3, beat: boolean): void | 'home';
  emit(e: CastEvent): void;
}
export const C = {
  /** A field no wider than its `douse` is put out by what meets it; a larger one only shrinks to this share. "Better extinguished was while it was single" (14.36). */
  shrink: 0.6,
  /** Fields join when they overlap, after this long on the ground. */
  settle: 1.2,
  /** Defaults for a wall. */
  wall: { ahead: 2.2, thick: 0.9, rise: 0.22, hold: 90 }, warn: 0.9,
  /** How far up or down the ground a wave can follow. */
  climb: 1.2,
  /** Thickness of a moving front. */
  front: 0.6, height: 2.4,
} as const;
const LIMIT = 24;

/** Everything let go in a fight. Pure and seeded: it steps simple shapes, and the picture may be as rich as it likes over them. */
export class Casts {
  live: Out[] = []; private met = new Map<number, Set<string>>(); private next = 1;
  private host: Host;
  constructor(host: Host) { this.host = host; }
  /** Let one go. `aim`: where rain is meant to fall. */
  let(cast: Cast, power: string, by: string, from: V3, yaw: number, aim?: V3): Out {
    const f = fwd(yaw), s = cast.shape, o: Out = { id: this.next++, power, cast, by, hero: by === 'hero', p: { ...from }, yaw, t: 0, r: 0, met: [] };
    if (s.kind === 'bolt') { o.p.y += 1.2; o.p.x += f.x * 0.6; o.p.z += f.z * 0.6; o.r = s.r; }
    else if (s.kind === 'field') { o.r = s.r; o.p = this.floor(o.p); }
    else if (s.kind === 'rain') {
      const at = aim ?? from; o.p = { ...at }; o.r = s.r; o.spots = [];
      // Even turns with a little chance, so that spots never pile up and never line up.
      for (let i = 0, a = this.host.rand() * 6.283; i < s.n; i++, a += 2.4) { const d = s.r * Math.sqrt((i + this.host.rand() * 0.6) / s.n); o.spots.push(this.floor(v(at.x + Math.cos(a) * d, at.y, at.z + Math.sin(a) * d))); }
    } else if (s.kind === 'wall') {
      const d = cast.ahead ?? C.wall.ahead; o.p = this.floor(v(from.x + f.x * d, from.y, from.z + f.z * d)); o.r = s.w / 2; o.hold = cast.hold ?? C.wall.hold; o.solid = `cast-${o.id}`;
      const stone: Solid = { id: o.solid, c: v(o.p.x, o.p.y - s.h / 2, o.p.z), h: v(s.w / 2, s.h / 2, (cast.thick ?? C.wall.thick) / 2), yaw, skin: 'raised', hidden: true }; this.host.world.add(stone);
    }
    this.live.push(o); this.met.set(o.id, new Set()); this.tell('let', o);
    if (this.live.length > LIMIT) this.end(this.live.find(q => q !== o && q.cast.shape.kind === 'field') ?? this.live[0], true);
    return o;
  }
  /** Feet come down hard, or roll through: small fires there go out. Returns how many did. */
  stamp(p: V3, r: number): number {
    let k = 0;
    for (const o of [...this.live]) if (o.cast.shape.kind === 'field' && o.r <= (o.cast.douse ?? 0) && hdist(o.p, p) < o.r + r && Math.abs(o.p.y - p.y) < 0.6) { this.quell(o, 'earth'); k++; }
    return k;
  }
  /** A hand takes up a measure of it. A small one is taken whole; a large one shrinks. */
  lift(id: number) { const o = this.live.find(q => q.id === id); if (!o) return; if (o.cast.shape.kind === 'field' && o.r > 1.2) { o.r *= C.shrink; return; } if (this.drop(o)) this.tell('taken', o); }
  /** A blow lands on a raised wall. */
  batter(solid: string, poise: number) { const o = this.live.find(q => q.solid === solid); if (o && (o.hold! -= poise) <= 0) { this.tell('break', o); this.drop(o); } }
  /** The one who let it go has died or been stopped: what needs a hand on it ends. */
  loose(by: string) { for (const o of [...this.live]) if (o.by === by && o.cast.shape.kind === 'beam') this.end(o); }
  clear() { for (const o of [...this.live]) this.drop(o); }
  /** Water, light or a holy step undoes all that is foul within `r`. */
  hush(p: V3, r: number, what: readonly Element[], by: Element) { for (const o of [...this.live]) if (what.includes(o.cast.element) && hdist(o.p, p) < r) this.quell(o, by); }
  private tell(t: 'let' | 'end' | 'break' | 'join' | 'turned' | 'taken', o: Out) { this.host.emit({ t, p: { ...o.p }, id: o.id, element: o.cast.element }); }
  private floor(p: V3): V3 { const g = this.host.world.ground(p.x, p.z, p.y + C.climb); return g ? v(p.x, g.y, p.z) : p; }
  private drop(o: Out) { const i = this.live.indexOf(o); if (i < 0) return false; this.live.splice(i, 1); this.met.delete(o.id); if (o.solid) this.host.world.remove(o.solid); return true; }
  private end(o: Out, bare = false) { if (!this.drop(o)) return; this.tell('end', o); if (o.cast.leaves && !bare && o.cast.shape.kind !== 'rain') this.leave(o.cast.leaves, o.power, o.by, o.p, o.yaw); }
  /** Let go of what is left where something ended. */
  leave(c: Cast, power: string, by: string, p: V3, yaw: number) { if (!this.host.leave?.(c, by, p)) this.let(c, power, by, p, yaw); }
  private quell(o: Out, by: Element) { if (this.drop(o)) this.host.emit({ t: 'quell', p: { ...o.p }, id: o.id, element: o.cast.element, by }); }
  /** `follow`: where the caster of a beam now stands and what it looks at, or null if gone. */
  tick(follow: (by: string) => { p: V3; aim: V3 } | null = () => null) {
    for (const o of [...this.live]) if (this.live.includes(o)) { o.t += DT; this.run(o, follow); }
    this.join();
  }
  private run(o: Out, follow: (by: string) => { p: V3; aim: V3 } | null) {
    const c = o.cast, s = c.shape, f = fwd(o.yaw), W = this.host.world;
    switch (s.kind) {
      case 'bolt': {
        if (s.home) { const q = this.foes(o).sort((a, b) => hdist(a.p, o.p) - hdist(b.p, o.p))[0]; if (q) o.yaw = turn(o.yaw, yawOf(q.p.x - o.p.x, q.p.z - o.p.z), s.home * DT); }
        const g = fwd(o.yaw), to = v(o.p.x + g.x * s.speed * DT, o.p.y, o.p.z + g.z * s.speed * DT), u = W.ray(o.p, to, 0.05);
        o.p = v(o.p.x + (to.x - o.p.x) * u, o.p.y, o.p.z + (to.z - o.p.z) * u);
        for (const q of this.foes(o)) if (!q.safe && hdist(q.p, o.p) < q.r + s.r && o.p.y > q.p.y - s.r && o.p.y < q.p.y + q.h + s.r) return this.end(o, this.touch(q, o, g) === 'home');
        if (u < 1 || o.t >= s.life) this.end(o); break;
      }
      case 'wave': {
        const d = o.t * s.speed; o.r = (s.from + (s.to - s.from) * clamp(d / s.len, 0, 1)) / 2;
        this.sweep(o, p => ({ front: d - (p.x - o.p.x) * f.x - (p.z - o.p.z) * f.z, side: Math.abs((p.z - o.p.z) * f.x - (p.x - o.p.x) * f.z) - o.r }), () => f);
        if (d >= s.len) this.end(o); break;
      }
      case 'ring': {
        const k = clamp(o.t / s.secs, 0, 1), d = s.r * (1 - (1 - k) ** 2); o.r = d;
        this.sweep(o, p => ({ front: d - hdist(p, o.p), side: -1 }), q => { const l = hdist(q, o.p) || 1; return { x: (q.x - o.p.x) / l, z: (q.z - o.p.z) / l }; });
        if (k >= 1) this.end(o); break;
      }
      case 'field': {
        if (this.beat(o, s.every)) for (const q of this.foes(o)) if (!q.safe && hdist(q.p, o.p) < o.r + q.r * 0.5 && Math.abs(q.p.y - o.p.y) < 0.5) this.host.struck(q, o, c, this.from(o.p, q.p), true);
        for (const q of [...this.live]) if (q !== o && c.meets?.[q.cast.element] === 'out' && q.hero !== o.hero && (q.cast.shape.kind === 'field' || q.cast.shape.kind === 'bolt') && hdist(q.p, o.p) < o.r) this.quell(q, c.element);
        if (o.t >= s.secs) this.end(o); break;
      }
      case 'wall': {
        const rise = c.rise ?? C.wall.rise, up = clamp(o.t / rise, 0, 1), k = Math.min(1 - (1 - up) ** 2, clamp((s.secs - o.t) / 0.5, 0, 1));
        W.place(o.solid!, v(o.p.x, o.p.y + s.h * (k - 0.5), o.p.z));
        // Whoever stands where it rises is hurled off it once, to the side they were on.
        if (up < 1) for (const q of this.foes(o)) if (!q.safe && !this.met.get(o.id)!.has(q.id) && W.depth(o.solid!, q.p, q.r, q.h, 0.1) > 0) { const side = (q.p.x - o.p.x) * f.x + (q.p.z - o.p.z) * f.z >= 0 ? 1 : -1; this.touch(q, o, { x: f.x * side, z: f.z * side }); }
        if (o.t >= s.secs) this.end(o); break;
      }
      case 'beam': {
        const w = follow(o.by); if (!w) return this.end(o);
        o.p = { ...w.p }; o.yaw = turn(o.yaw, yawOf(w.aim.x - w.p.x, w.aim.z - w.p.z), (c.bend ?? 0) * DT);
        const g = fwd(o.yaw), y = o.p.y + 1.2; o.r = s.len * W.ray(v(o.p.x, y, o.p.z), v(o.p.x + g.x * s.len, y, o.p.z + g.z * s.len));
        if (this.beat(o, s.every)) for (const q of this.foes(o)) {
          const m = clamp((q.p.x - o.p.x) * g.x + (q.p.z - o.p.z) * g.z, 0, o.r);
          if (!q.safe && Math.hypot(q.p.x - o.p.x - g.x * m, q.p.z - o.p.z - g.z * m) < s.r + q.r && y > q.p.y && y < q.p.y + q.h) this.host.struck(q, o, c, v(g.x, 0, g.z), true);
        }
        if (o.t >= s.secs) this.end(o); break;
      }
      case 'rain': {
        const warn = c.warn ?? C.warn, every = s.n > 1 ? s.secs / (s.n - 1) : 0;
        for (let i = 0; i < s.n; i++) {
          const due = warn + i * every, at = o.spots![i]; if (o.t < due || o.t - DT >= due) continue;
          this.host.emit({ t: 'spot', p: { ...at }, id: o.id, element: c.element, r: s.spot });
          for (const q of this.foes(o)) if (!q.safe && hdist(q.p, at) < s.spot + q.r * 0.5 && Math.abs(q.p.y - at.y) < 1) this.host.struck(q, o, c, this.from(at, q.p), false);
          if (c.leaves) this.leave(c.leaves, o.power, o.by, at, 0);
        }
        if (o.t > warn + s.secs + DT) this.end(o);
      }
    }
  }
  private from(a: V3, b: V3): V3 { const l = hdist(a, b); return l > 1e-4 ? v((b.x - a.x) / l, 0, (b.z - a.z) / l) : v(0, 0, -1); }
  private beat(o: Out, every: number) { return Math.floor(o.t / every + 1e-6) > Math.floor((o.t - DT) / every + 1e-6); }
  private foes(o: Out) { return this.host.targets().filter(q => q.hero !== o.hero); }
  /** Bodies and other casts that a moving front has just reached. Stone in between shelters them. */
  private sweep(o: Out, where: (p: V3) => { front: number; side: number }, dir: (p: V3) => { x: number; z: number }) {
    const c = o.cast, was = this.met.get(o.id)!, reach = (p: V3, r: number) => { const w = where(p); return w.front >= -r && w.front <= C.front + r && w.side <= r && Math.abs(p.y - o.p.y) < C.height && this.host.world.ray(v(o.p.x, o.p.y + 1, o.p.z), v(p.x, Math.max(p.y, o.p.y) + 1, p.z)) >= 1; };
    // Casts first, so that a wind which has crossed a fire carries it to the bodies behind.
    for (const q of [...this.live]) {
      const does = c.meets?.[q.cast.element], kind = q.cast.shape.kind; if (q === o || !does || was.has(`#${q.id}`) || kind !== 'field' && kind !== 'bolt') continue;
      const foul = kind === 'field' || q.hero !== o.hero; if (!foul || !reach(q.p, q.r)) continue; was.add(`#${q.id}`); o.met.push(`#${q.id}`);
      if (does === 'back' && kind === 'bolt') { const d = dir(q.p); q.hero = o.hero; q.by = o.by; q.yaw = yawOf(d.x, d.z); q.t = 0; this.tell('turned', q); continue; }
      if (c.element === 'wind' && q.cast.element === 'fire') was.add('fire');
      if (kind === 'field' && q.r > (q.cast.douse ?? Infinity)) q.r *= C.shrink; else this.quell(q, c.element);
    }
    for (const q of this.foes(o)) {
      if (q.safe || was.has(q.id) || !reach(q.p, q.r)) continue; const d = dir(q.p);
      this.touch(q, o, d); if (was.has('fire')) this.host.struck(q, o, CARRIED, v(d.x, 0, d.z), true);
    }
  }
  /** 'home' if it was turned back: then it leaves nothing where it was met. */
  private touch(q: Target, o: Out, d: { x: number; z: number }) { this.met.get(o.id)?.add(q.id); o.met.push(q.id); return this.host.struck(q, o, o.cast, v(d.x, 0, d.z), false); }
  /** Fires left alone find each other. */
  private join() {
    const fs = this.live.filter(o => o.cast.shape.kind === 'field' && o.cast.joins && o.t >= C.settle);
    for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
      const a = fs[i], b = fs[j]; if (!this.live.includes(a) || !this.live.includes(b) || a.cast.element !== b.cast.element || a.hero !== b.hero || hdist(a.p, b.p) > a.r + b.r || Math.abs(a.p.y - b.p.y) > 0.6) continue;
      const wa = a.r * a.r, wb = b.r * b.r, k = wb / (wa + wb); a.p = this.floor(v(a.p.x + (b.p.x - a.p.x) * k, Math.max(a.p.y, b.p.y), a.p.z + (b.p.z - a.p.z) * k));
      a.r = Math.max(a.r, Math.min(a.cast.joins!, Math.hypot(a.r, b.r) * 1.15)); a.t = C.settle; this.drop(b); this.tell('join', a);
    }
  }
}
/** What a wind picks up as it crosses a fire. */
const CARRIED: Cast = { element: 'fire', shape: { kind: 'ring', r: 0, secs: 0 }, dmg: 6, poise: 0, react: 'flinch', push: 0, charge: 1 };
/** Is `yaw` within `arc` of facing from `a` to `b`? */
export const facing = (a: V3, yaw: number, b: V3, arc: number) => Math.abs(angDiff(yawOf(b.x - a.x, b.z - a.z), yaw)) <= arc;
