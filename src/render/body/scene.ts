import type { Bout, Clash } from './cue.ts';
/** What bodies know of each other. The hero writes it, then every foe reads it, once a frame. Picture only: the sim never sees it. */
export const HERO = {
  on: false, x: 0, y: 0, z: 0,
  /** Seconds until a takedown's blade goes in. */ thrust: 0,
  /** Nearest waking foe, as of the last frame. `d` is Infinity when there is none. */ foe: { x: 0, z: 0, d: Infinity }, next: { x: 0, z: 0, d: Infinity },
};
/** Metres from the hero at which a foe stops being drawn, stops casting a shadow, and has its cloth moved every second frame. */
export const FAR = { hide: 80, shadow: 42, cloth: 26 };
/** Metres from the hero to a foe, or 0 when there is no hero to measure from. */
export const away = (p: { x: number; y: number; z: number }) => HERO.on ? Math.hypot(p.x - HERO.x, p.y - HERO.y, p.z - HERO.z) : 0;
/** Whether to draw a foe, with slack so that one standing on the line does not flicker. */
export const near = (d: number, was: boolean) => d < FAR.hide + (was ? 3 : 0);
/** What the two sides of a fight tell each other's pictures: the finisher being played, and which way the last blow the hero turned was going. */
export const DUEL: { bout: Bout | null; clash: Clash; /** The kneeling foe whose sin is being named, how far, and for how many more frames that is news. */ plea: { x: number; z: number; k: number; news: number } } = { bout: null, clash: { way: 'left', n: 0 }, plea: { x: 0, z: 0, k: 0, news: 0 } };
