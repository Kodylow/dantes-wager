import type { Level, Mood, Prop, RoutePoint, RouteMode, Solid, V3, Zone } from '../sim/types.ts';
import { v } from '../sim/math.ts';

type Opt = { climb?: boolean; skin?: string; hidden?: boolean; yaw?: number; id?: string };
/** Level builder. Solids are described by their TOP surface, because that is what the player stands on. */
export class Kit {
  solids: Solid[] = []; props: Prop[] = []; route: RoutePoint[] = [];
  private n = 0;
  /** Block with top at `top`, footprint w (x) by d (z), extending `h` downwards. */
  slab(x: number, top: number, z: number, w: number, d: number, h: number, o: Opt = {}): Solid {
    const s: Solid = { id: o.id ?? `s${this.n++}`, c: v(x, top - h / 2, z), h: v(w / 2, h / 2, d / 2), yaw: o.yaw ?? 0, climb: o.climb, skin: o.skin ?? 'rock', hidden: o.hidden };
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
  prop(kind: string, x: number, y: number, z: number, yaw = 0, s = 1) { this.props.push({ kind, p: v(x, y, z), yaw, s }); }
  go(mode: RouteMode, x: number, y: number, z: number, r?: number) { this.route.push({ p: v(x, y, z), mode, r }); }
}
export const zone = (x: number, y: number, z: number, w: number, h: number, d: number): Zone => ({ c: v(x, y, z), h: v(w / 2, h / 2, d / 2) });
export const at = (x: number, y: number, z: number): V3 => v(x, y, z);
export const ASHEN: Mood = { sky: 0x160d12, fog: 0x2a171b, fogDensity: 0.018, key: 0xff9a5c, keyDir: v(-0.5, 0.8, 0.3), ambient: 0x4a3a52, accent: 0xff5a1f, weather: 'ash' };
export function level(k: Kit, l: Omit<Level, 'solids' | 'props' | 'route' | 'winds' | 'leaps' | 'strikes' | 'enemies' | 'triggers' | 'ire' | 'killY'> & Partial<Level>): Level {
  return { winds: [], leaps: [], strikes: [], enemies: [], triggers: [], ire: true, killY: -40, ...l, solids: k.solids, props: k.props, route: k.route };
}
