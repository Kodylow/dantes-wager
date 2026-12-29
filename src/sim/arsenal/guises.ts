import type { Cast, CastMove, Element, Nature, Source } from './types.ts';

/** An umbra takes on the punishment of the circle it haunts: the same body and the same blows, one borrowed cast, and a new answer to the elements. */
export interface Guise {
  id: GuiseId; name: string; level: string; element: Element; takes: Nature; /** Carried by its ordinary blows. */ charge: number;
  move: CastMove; source: Source; asks: string; /** Multiplies its speed and its poise. */ speed: number; poise: number;
}
export type GuiseId = 'windborne' | 'drenched' | 'gilded' | 'mired' | 'frozen';
const none = { from: 0, to: 0, m: 0 };
/** One cast as a move: seen for `at`, committed a little before it, open a little after. */
const cast = (tell: 'white' | 'red', near: number, far: number, at: number, dur: number, c: Cast): CastMove => ({ tell, near, far, dur, hits: [], casts: [{ at, cast: c }], go: none, warp: 0, track: at - 0.12, open: at + 0.25, weight: 1.6 });

export const GUISES: Record<GuiseId, Guise> = {
  windborne: {
    id: 'windborne', name: 'Windborne umbra', level: 'lust', element: 'wind', takes: { wind: 0, earth: 1.6 }, charge: 0, speed: 1.2, poise: 0.8,
    move: cast('red', 2, 8, 0.85, 1.9, { element: 'wind', shape: { kind: 'wave', speed: 13, from: 1.2, to: 3.4, len: 8 }, dmg: 4, poise: 20, react: 'stagger', push: 5, charge: 0, meets: { fire: 'back' } }),
    source: { ref: '5.32', line: 'Hurtles the spirits onward in its rapine;', ours: 'That a shadow can throw the storm. In the poem it only throws them.' },
    asks: 'It hardly wounds, but it moves you. What is behind you?',
  },
  drenched: {
    id: 'drenched', name: 'Drenched umbra', level: 'gluttony', element: 'water', takes: { fire: 0, water: 0, ice: 1.8, wind: 0.6 }, charge: 0.2, speed: 0.85, poise: 1.1,
    move: cast('white', 2, 7, 0.8, 1.9, { element: 'water', shape: { kind: 'field', r: 2, secs: 7, every: 0.25 }, dmg: 0, poise: 0, react: 'turned', push: 0, charge: 0.15, meets: { fire: 'out' } }),
    source: { ref: '6.10', line: 'Huge hail, and water sombre-hued, and snow,', ours: 'That a shadow brings the rain with it.' },
    asks: 'Its foul water puts your fire out, and cold bites twice as fast in it. Fight on dry ground?',
  },
  gilded: {
    id: 'gilded', name: 'Gilded umbra', level: 'avarice', element: 'earth', takes: { fire: 0.6, earth: 0.4, wind: 0.4, water: 0.6 }, charge: 0, speed: 0.72, poise: 1.7,
    move: cast('red', 3, 10, 0.95, 2.4, { element: 'earth', shape: { kind: 'wave', speed: 9, from: 1.4, to: 1.8, len: 10 }, dmg: 18, poise: 50, react: 'down', push: 2.4, charge: 0 }),
    source: { ref: '7.27', line: 'Rolling weights forward by main force of chest.', ours: 'The gold: a shadow so laden that cuts glance off it.' },
    asks: 'Health is slow to take from it. Its poise is the way in: walls, parries, heavies.',
  },
  mired: {
    id: 'mired', name: 'Mired umbra', level: 'styx', element: 'earth', takes: { earth: 0, water: 0.4, fire: 1.4 }, charge: 0, speed: 0.8, poise: 1.2,
    move: cast('red', 2, 9, 0.9, 2.1, { element: 'earth', shape: { kind: 'rain', r: 2.6, n: 3, secs: 0.7, spot: 1.1 }, warn: 0.9, dmg: 4, poise: 8, react: 'flinch', push: 0, charge: 1 }),
    source: { ref: '7.124', line: 'Now we are sullen in this sable mire.’', ours: 'That what lies under the marsh takes hold of the feet.' },
    asks: 'It cannot catch you, so it holds you for the others. Whom do you watch?',
  },
  frozen: {
    id: 'frozen', name: 'Frost umbra', level: 'cocytus', element: 'ice', takes: { ice: 0, fire: 2, water: 0.3 }, charge: 0.3, speed: 0.8, poise: 1.3,
    move: cast('red', 0, 5, 1, 2.2, { element: 'ice', shape: { kind: 'ring', r: 4.2, secs: 0.45 }, dmg: 6, poise: 16, react: 'flinch', push: 0.4, charge: 0.55 }),
    source: { ref: '34.52', line: 'Thereby Cocytus wholly was congealed.', ours: 'That a shadow carries that wind in it.' },
    asks: 'Each touch slows you, and the next may stop you. Close in with fire, or keep away?',
  },
};
/** A blow's elements are felt through the guise first. */
export const guiseOf = (id: string): Guise | undefined => (GUISES as Record<string, Guise>)[id];
