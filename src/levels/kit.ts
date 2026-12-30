import { carried, winning } from './descent.ts';
import type { Chase, Cold, EnemyKind, EnemySpawn, Gravity, View, Hazard, Level, Mood, Mover, Prop, RoutePoint, RouteMode, Ring, Siege, Solid, Stream, Surface, V3, Zone } from '../sim/types.ts';
import { v, yawOf } from '../sim/math.ts';

type Opt = { climb?: boolean; skin?: string; hidden?: boolean; yaw?: number; id?: string; off?: boolean };
type With<T, K extends keyof T> = Partial<Omit<T, K>>;
/** Distances every level may rely on, in metres. tests/mechanics.test.ts proves each one. Details in docs/MECHANICS.md. */
export const SAFE = {
  /** Empty space, edge to edge, that a sprint leap clears: level, 1 m up, and 3 m down. */
  gap: 6, gapUp: 5.5, gapDown: 6,
  /** Unaided jump, for when cold has taken sprint and the aimed leap. */
  gapCold: 2,
  /** Highest ledge walked up, vaulted or hopped at a sprint, mantled at a sprint, and reached by pressing jump. */
  step: 0.4, hop: 1.2, mantle: 2.5, jumpMantle: 3.4,
  /** Fall that costs nothing, and fall that is survived from full health. */
  drop: 6, fall: 13,
  /** A leap also adds its own height, so leap down no further than this for free. */
  leapDrop: 5,
};
/** Level builder. Solids are described by their TOP surface, because that is what the player stands on. */
export class Kit {
  doors: NonNullable<Level['doors']> = {};
  /** A door to come in by, at this point of the way. */ door(id: string, x: number, y: number, z: number, yaw = 0, was?: string) { this.doors[id] = { p: v(x, y, z), yaw, i: this.route.length, ...was ? { was } : {} }; }
  solids: Solid[] = []; props: Prop[] = []; route: RoutePoint[] = [];
  movers: Mover[] = []; hazards: Hazard[] = []; surfaces: Surface[] = []; colds: Cold[] = []; sieges: Siege[] = []; chases: Chase[] = []; gravities: Gravity[] = []; views: View[] = []; streams: Stream[] = []; rings: Ring[] = []; enemies: EnemySpawn[] = [];
  private n = 0;
  private name(kind: string, list: unknown[]) { return `${kind}${list.length}`; }
  /** Block with top at `top`, footprint w (x) by d (z), extending `h` downwards. */
  slab(x: number, top: number, z: number, w: number, d: number, h: number, o: Opt = {}): Solid {
    const s: Solid = { id: o.id ?? `s${this.n++}`, c: v(x, top - h / 2, z), h: v(w / 2, h / 2, d / 2), yaw: o.yaw ?? 0, climb: o.climb, skin: o.skin ?? 'rock' }; if (o.off) s.off = true; if (o.hidden) s.hidden = true;
    this.solids.push(s); return s;
  }
  /** Climbable tower standing on `base`. */
  tower(x: number, base: number, z: number, w: number, d: number, h: number, o: Opt = {}) { return this.slab(x, base + h, z, w, d, h, { climb: true, skin: 'masonry', ...o }); }
  /** Low wall for vaulting. */
  wall(x: number, base: number, z: number, w: number, d: number, h = 1, o: Opt = {}) { return this.slab(x, base + h, z, w, d, h, { skin: 'masonry', ...o }); }
  /** Steps climbing along +dir in 0.4 m rises: the player walks straight up them. */
  stairs(x: number, base: number, z: number, dir: 'x' | '-x' | 'z' | '-z', count: number, width: number, run = 0.6, o: Opt = {}) {
    const s = dir[0] === '-' ? -1 : 1, onX = dir.endsWith('x');
    for (let i = 0; i < count; i++) { const k = s * (i + 0.5) * run, top = base + (i + 1) * 0.4; this.slab(x + (onX ? k : 0), top, z + (onX ? 0 : k), onX ? run : width, onX ? width : run, (i + 1) * 0.4 + 0.5, { skin: 'masonry', ...o }); }
  }
  /** Slab that looks sound and is not: falls `delay` s after being stood on, returns `back` s later. */
  lie(x: number, top: number, z: number, w: number, d: number, h: number, o: Opt & { delay?: number; back?: number } = {}) { const s = this.slab(x, top, z, w, d, h, o); s.lie = { delay: o.delay ?? 0.7, back: o.back }; return s; }

  /** Make a solid travel. `path` is offsets from where it was built, normally starting at at(0, 0, 0). Default: there and back at 2 m/s. */
  mover(s: Solid, path: V3[], o: With<Mover, 'solid' | 'path'> = {}): Mover { const m: Mover = { id: this.name('mover', this.movers), mode: 'pingpong', speed: 2, ...o, solid: s.id, path }; this.movers.push(m); return m; }
  /** Platform with its top at `top` that rises by `rise` and returns, resting at each end. */
  lift(x: number, top: number, z: number, w: number, d: number, rise: number, o: With<Mover, 'solid' | 'path'> & { h?: number; climb?: boolean; skin?: string } = {}): Mover {
    const { h = 1, climb, skin = 'masonry', ...m } = o; return this.mover(this.slab(x, top, z, w, d, h, { climb, skin }), [at(0, 0, 0), at(0, rise, 0)], { pause: 1.5, ...m });
  }
  /** Rolling weight, `size` high, `width` across, on a floor at `floor`. Rolls along `path` (offsets), hurting and throwing whoever it meets. */
  weight(x: number, floor: number, z: number, size: number, width: number, path: V3[], o: With<Mover, 'solid' | 'path'> & { climb?: boolean; skin?: string } = {}): Mover {
    const { climb, skin = 'weight', ...m } = o, yaw = yawOf(path[1].x - path[0].x, path[1].z - path[0].z);
    return this.mover(this.slab(x, floor + size, z, width, size, size, { yaw, climb, skin }), path, { speed: 5, hit: { damage: 35, knock: 9 }, ...m });
  }
  /** Fire jet. Default: 1.6 s rest, 0.8 s warning, 1.2 s of fire at 160 damage a second: running through costs about 40, standing in it kills. */
  jet(z: Zone, o: With<Hazard, 'zone'> = {}): Hazard { const h: Hazard = { id: this.name('hazard', this.hazards), kind: 'jet', rest: 1.6, warn: 0.8, on: 1.2, phase: 0, dps: 160, ...o, zone: z }; this.hazards.push(h); return h; }
  /** Burning floor, always on, that hurts only feet. */
  sand(z: Zone, o: With<Hazard, 'zone'> = {}): Hazard { return this.jet(z, { kind: 'sand', rest: 0, warn: 0, on: 1, dps: 14, ground: true, ...o }); }
  /** A look that kills. Default: 2 s away, 1 s warning, 2 s on, 90 a second. With `from`, only whoever can be seen from there is hurt, so stone is cover. Draw it yourself. */
  gaze(z: Zone, from?: V3, o: With<Hazard, 'zone'> = {}): Hazard { return this.jet(z, { kind: 'gaze', rest: 2, warn: 1, on: 2, dps: 90, from, ...o }); }
  /** Lighter air: leaps go higher and further, falls are softer. `g` is the share of common weight, 0.25 to 1. */
  /** Something worth looking at from a place: see `View`. */
  view(z: Zone, look: V3, after?: string): View { const x: View = { id: this.name('view', this.views), zone: z, at: look, after }; this.views.push(x); return x; }
  gravity(z: Zone, g: number, o: With<Gravity, 'zone' | 'g'> = {}): Gravity { const x: Gravity = { id: this.name('gravity', this.gravities), ...o, zone: z, g }; this.gravities.push(x); return x; }
  /** A river of air to ride, through these points. Get on by falling into it, or by a press of jump beside it. */
  /** A ring for the chain, at the height of the ring itself. */ ring(x: number, y: number, z: number, id?: string): Ring { const r: Ring = { id: id ?? `ring:${this.rings.length + 1}`, p: v(x, y, z) }; this.rings.push(r); return r; }
  stream(path: V3[], o: With<Stream, 'path'> = {}): Stream { const x: Stream = { id: this.name('stream', this.streams), ...o, path }; this.streams.push(x); return x; }
  private surface(kind: Surface['kind'], z: Zone, o: With<Surface, 'zone'>): Surface { const f: Surface = { id: this.name('surface', this.surfaces), ...o, kind, zone: z }; this.surfaces.push(f); return f; }
  mire(z: Zone, o: With<Surface, 'zone' | 'kind'> = {}) { return this.surface('mire', z, o); }
  ice(z: Zone, o: With<Surface, 'zone' | 'kind'> = {}) { return this.surface('ice', z, o); }
  river(z: Zone, flow: V3, o: With<Surface, 'zone' | 'kind'> = {}) { return this.surface('river', z, { ...o, flow }); }
  /** Cold that takes the verbs over `secs`; `warm` zones give them back. */
  cold(z: Zone, warm: Zone[], o: With<Cold, 'zone' | 'warm'> = {}): Cold { const c: Cold = { id: this.name('cold', this.colds), secs: 40, ...o, zone: z, warm }; this.colds.push(c); return c; }
  /** Endless waves from the dormant enemies of `group`. Start with a `switch`; go on with `after: id`. */
  siege(id: string, group: string, secs: number, o: With<Siege, 'id' | 'group' | 'secs'> = {}): Siege { const g: Siege = { every: 7, size: 2, max: 3, ...o, id, group, secs }; this.sieges.push(g); return g; }
  /** Pursuer along `path` (absolute points). Start with a `switch`; go on with `after: id`. */
  chase(id: string, path: V3[], o: With<Chase, 'id' | 'path'> = {}): Chase { const c: Chase = { kind: 'beast', speed: 5.6, lead: 9, ...o, id, path }; this.chases.push(c); return c; }
  enemy(id: string, kind: EnemyKind, x: number, y: number, z: number, group: string, o: Partial<EnemySpawn> = {}): EnemySpawn { const e: EnemySpawn = { yaw: 0, ...o, id, kind, p: v(x, y, z), group }; this.enemies.push(e); return e; }

  prop(kind: string, x: number, y: number, z: number, yaw = 0, s = 1) { this.props.push({ kind, p: v(x, y, z), yaw, s }); }
  go(mode: RouteMode, x: number, y: number, z: number, r?: number) { this.route.push({ p: v(x, y, z), mode, r }); }
  /** Route: board this mover and stay on it until it reaches path point `node`. The next route point is where to get off to. */
  ride(m: Mover, node: number, r?: number) { const s = this.solids.find(q => q.id === m.solid)!, o = m.path[node]; this.route.push({ p: v(s.c.x + o.x, s.c.y + s.h.y + o.y, s.c.z + o.z), mode: 'ride', on: m.solid, r }); }
  /** Route: stand here until trigger, siege or chase `until` has fired. */
  wait(x: number, y: number, z: number, until: string, r?: number) { this.route.push({ p: v(x, y, z), mode: 'wait', until, r }); }
}
export const zone = (x: number, y: number, z: number, w: number, h: number, d: number): Zone => ({ c: v(x, y, z), h: v(w / 2, h / 2, d / 2) });
export const at = (x: number, y: number, z: number): V3 => v(x, y, z);
export const ASHEN: Mood = { sky: 0x160d12, fog: 0x2a171b, fogDensity: 0.018, key: 0xff9a5c, keyDir: v(-0.5, 0.8, 0.3), ambient: 0x4a3a52, accent: 0xff5a1f, weather: 'ash' };
type Lists = 'solids' | 'props' | 'route' | 'winds' | 'leaps' | 'strikes' | 'enemies' | 'triggers' | 'movers' | 'hazards' | 'surfaces' | 'colds' | 'sieges' | 'chases' | 'gravities' | 'views' | 'streams' | 'rings';
/** Everything built with the kit, plus whatever is listed by hand. */
export function level(k: Kit, l: Omit<Level, Lists | 'ire' | 'killY'> & Partial<Level>): Level {
  const and = <T>(a: T[], b?: T[]) => b ? [...a, ...b] : a;
  return {
    winds: [], leaps: [], strikes: [], ire: true, killY: -40, gifts: carried(l.id), ...l, /* what he wins comes first: the way out ends everything after it */ triggers: and(winning(l.id), l.triggers ?? []), solids: k.solids, props: k.props, route: k.route, ...Object.keys(k.doors).length ? { doors: k.doors } : {},
    enemies: and(k.enemies, l.enemies), movers: and(k.movers, l.movers), hazards: and(k.hazards, l.hazards), surfaces: and(k.surfaces, l.surfaces), colds: and(k.colds, l.colds), sieges: and(k.sieges, l.sieges), chases: and(k.chases, l.chases), views: and(k.views, l.views), gravities: and(k.gravities, l.gravities), streams: and(k.streams, l.streams), rings: and(k.rings, l.rings),
  };
}
