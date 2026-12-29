import type { Bout, Clash } from './cue.ts';
import { T } from '../../sim/tuning.ts';
/** What bodies know of each other. The hero writes it, then every foe reads it, once a frame. Picture only: the sim never sees it. */
export const HERO = {
  on: false, x: 0, y: 0, z: 0, yaw: 0,
  /** Seconds until a takedown's blade goes in. */ thrust: 0,
  /** Nearest waking foe, as of the last frame. `d` is Infinity when there is none. */ foe: { x: 0, z: 0, d: Infinity }, next: { x: 0, z: 0, d: Infinity },
};
type Spot = { x: number; y: number; z: number };
/** A foe on its way up or down a ledge, however much of that the sim yet tells. `u`: 0 to 1 through the leap. `peer`: it is looking at the ledge, 1 for one above it and -1 for one below. */
export function scale(e: { state: string; t: number; p: Spot }) {
  const x = e as typeof e & { vault?: { from: Spot; to: Spot } | null; eye?: number }, V = x.state === 'vault' ? x.vault ?? null : null, secs = (T as unknown as { vault?: { secs?: number } }).vault?.secs ?? 0.62;
  return { leap: V && V.from && V.to ? { from: V.from, to: V.to, up: V.to.y > V.from.y, u: Math.min(1, Math.max(0, 1 - e.t / secs)) } : null, peer: !V && (x.eye ?? 0) > 0 && HERO.on ? HERO.y >= e.p.y ? 1 : -1 : 0 };
}
/** Metres from the hero at which a foe stops being drawn, stops casting a shadow, and has its cloth moved every second frame. */
export const FAR = { hide: 80, shadow: 42, cloth: 26 };
/** Metres from the hero to a foe, or 0 when there is no hero to measure from. */
export const away = (p: { x: number; y: number; z: number }) => HERO.on ? Math.hypot(p.x - HERO.x, p.y - HERO.y, p.z - HERO.z) : 0;
/** Whether to draw a foe, with slack so that one standing on the line does not flicker. */
export const near = (d: number, was: boolean) => d < FAR.hide + (was ? 3 : 0);
/** What the two sides of a fight tell each other's pictures: the finisher being played, and which way the last blow the hero turned was going. */
export const DUEL: { bout: Bout | null; clash: Clash; /** The kneeling foe whose sin is being named, how far, and for how many more frames that is news. */ plea: { x: number; z: number; k: number; news: number };
  /** Whose turn it is likely to be next (lowest `k`), whether some blow is still on its way, and the `last` time any of them struck. */ call: { id: string; k: number; busy: boolean; last: number }; calling: { id: string; k: number; busy: boolean; last: number }; /** Seconds of lull still to go before anyone shows that it is next. */ lull: number;
  /** Where the foe in the hero's hand is held, in the world, and for how many more frames that is news. */ grip: { x: number; y: number; z: number; news: number } } = { bout: null, clash: { way: 'left', n: 0 }, plea: { x: 0, z: 0, k: 0, news: 0 }, call: { id: '', k: Infinity, busy: false, last: 0 }, calling: { id: '', k: Infinity, busy: false, last: 0 }, lull: 0, grip: { x: 0, y: 0, z: 0, news: 0 } };
