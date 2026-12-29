import type { Cast, Foe, FoeId } from './types.ts';
import type { Hit, React, Way } from '../combat/moves.ts';

const hit = (from: number, to: number, way: Way, dmg: number, poise: number, react: React, push: number, stop: number, reach: number, arc: number): Hit => ({ from, to, way, dmg, poise, react, reach, arc, push, stop });
/** A flake of the fire that never stops falling. Small, it can be trodden out. Two left alone become one that cannot. */
export const FLAKE: Cast = { element: 'fire', shape: { kind: 'field', r: 1.1, secs: 9, every: 0.25 }, dmg: 2, poise: 0, react: 'flinch', push: 0, charge: 0.22, joins: 4.5, douse: 1.4 };
const brand: Cast = { element: 'fire', shape: { kind: 'bolt', speed: 13, r: 0.3, life: 1.6 }, dmg: 9, poise: 14, react: 'flinch', push: 0.6, charge: 0.35, leaves: FLAKE };
const flakes: Cast = { element: 'fire', shape: { kind: 'rain', r: 4.2, n: 5, secs: 1.4, spot: 1 }, warn: 1, dmg: 8, poise: 10, react: 'flinch', push: 0.4, charge: 0.3, leaves: FLAKE };
/** Light with the love gone out of it. It does not burn: it takes away the wish to ask for anything. */
const shadow: Cast = { element: 'dark', shape: { kind: 'beam', len: 13, r: 0.45, secs: 1.5, every: 0.25 }, bend: 0.75, dmg: 5, poise: 5, react: 'flinch', push: 0, charge: 0.25 };
const plumes: Cast = { element: 'dark', shape: { kind: 'ring', r: 4.6, secs: 0.4 }, dmg: 12, poise: 40, react: 'stagger', push: 3.4, charge: 0.35 };

export const FOES: Record<FoeId, Foe> = {
  ember: {
    id: 'ember', name: 'Ember', hp: 150, poise: 80, r: 0.4, speed: 4.2, keep: 7, trait: 'embers', takes: { fire: 0, water: 2, wind: 1.4, ice: 1.5 },
    moves: {
      brand: { tell: 'white', near: 4.5, far: 14, dur: 1.9, hits: [], casts: [{ at: 0.8, cast: brand }], go: { from: 0, to: 0, m: 0 }, warp: 0, track: 0.68, open: 1, weight: 3 },
      flakes: { tell: 'red', near: 3, far: 14, dur: 2.8, hits: [], casts: [{ at: 0.7, cast: flakes }], go: { from: 0, to: 0, m: 0 }, warp: 0, track: 0.6, open: 0.9, weight: 1.4 },
      shake: { tell: 'white', near: 0, far: 3.4, dur: 1.3, hits: [hit(0.52, 0.62, 'round', 14, 22, 'flinch', 1.4, 4, 2, 1.6)], element: 'fire', charge: 0.35, go: { from: 0.32, to: 0.54, m: 1.1 }, warp: 1.4, track: 0.46, open: 0.74, weight: 3 },
    },
    source: { ref: '14.36', line: 'Better extinguished was while it was single;', ours: 'A shadow of Dante’s own that has taken the fire. The burning souls themselves are never fought.' },
    asks: 'Its fires are small and easy to tread out. Leave two and they become one that is not. Him, or the fire?', levels: ['heresy', 'violence'],
  },
  scourger: {
    id: 'scourger', name: 'Scourger', hp: 250, poise: 170, r: 0.5, speed: 3.8, keep: 4.6, guards: ['butt', 'butt'], takes: { fire: 0.5, dark: 0, light: 1.5 },
    moves: {
      crack: { tell: 'white', near: 2.6, far: 5.6, dur: 1.9, hits: [hit(0.84, 0.92, 'left', 15, 24, 'flinch', 0.8, 5, 4.9, 0.45)], go: { from: 0, to: 0, m: 0 }, warp: 0, track: 0.66, open: 1, weight: 3 },
      twice: { tell: 'white', near: 2.6, far: 5.2, dur: 2.5, hits: [hit(0.7, 0.78, 'right', 12, 20, 'flinch', 0.4, 4, 4.7, 0.6), hit(1.4, 1.48, 'left', 15, 26, 'stagger', 1, 5, 4.7, 0.6)], go: { from: 0, to: 0, m: 0 }, warp: 0, track: 1.24, open: 1.62, weight: 2 },
      /** Low and all round, and it draws in whoever it catches. */
      reel: { tell: 'red', near: 0, far: 5, dur: 2.6, hits: [hit(1.05, 1.25, 'round', 18, 50, 'down', -2, 7, 4.8, Math.PI)], go: { from: 0, to: 0, m: 0 }, warp: 0, track: 0.9, open: 1.4, weight: 1.2 },
      /** All it has for someone inside the lash. */
      butt: { tell: 'white', near: 0, far: 1.8, dur: 1.8, hits: [hit(0.66, 0.74, 'thrust', 7, 24, 'stagger', 2.4, 4, 1.5, 0.6)], go: { from: 0.5, to: 0.7, m: 0.4 }, warp: 0.3, track: 0.5, open: 0.86, weight: 1.5 },
    },
    source: { ref: '18.35', line: 'Beheld I horned demons with great scourges,', ours: 'That they turn from their work to him. In the poem they only drive the sinners on.' },
    asks: 'At the end of the lash it is deadly, and inside it is nearly helpless. Will you go through to get there?', levels: ['malebolge', 'gate'],
  },
  cherub: {
    id: 'cherub', name: 'Black Cherub', hp: 320, poise: 190, guards: ['premise', 'syllogism'], r: 0.5, speed: 4.6, keep: 5, trait: 'logician', takes: { dark: 0, light: 2, fire: 0.6, ice: 0.6, earth: 0.5 },
    moves: {
      premise: { tell: 'white', near: 0, far: 4, dur: 1.5, hits: [hit(0.62, 0.7, 'left', 16, 24, 'flinch', 1, 5, 2.4, 0.9)], go: { from: 0.4, to: 0.64, m: 1.4 }, warp: 1.8, track: 0.54, open: 0.86, weight: 2.4 },
      /** Two that agree and one that does not: the third is late. */
      syllogism: { tell: 'white', near: 0, far: 4, dur: 3.1, hits: [hit(0.56, 0.63, 'right', 11, 16, 'flinch', 0.6, 4, 2.4, 0.9), hit(0.98, 1.05, 'left', 11, 16, 'flinch', 0.6, 4, 2.4, 0.9), hit(1.92, 2.0, 'down', 24, 44, 'stagger', 1.8, 8, 2.6, 0.6)], go: { from: 0.38, to: 1.95, m: 3.2 }, warp: 2, track: 1.8, open: 2.2, weight: 1.6 },
      shadow: { tell: 'red', near: 5, far: 14, dur: 3.2, hits: [], casts: [{ at: 1, cast: shadow }], go: { from: 0, to: 0, m: 0 }, warp: 0, track: 1, open: 2.5, weight: 2 },
      plumes: { tell: 'red', near: 0, far: 3.2, dur: 1.9, hits: [], casts: [{ at: 0.82, cast: plumes }], go: { from: 0, to: 0, m: 0 }, warp: 0, track: 0.4, open: 1.05, weight: 1.2 },
      /** Never chosen: its answer to a move used twice running. */
      therefore: { tell: 'white', near: 0, far: 6, dur: 1.1, hits: [hit(0.36, 0.43, 'thrust', 18, 34, 'stagger', 1.8, 7, 2.8, 0.7)], go: { from: 0.18, to: 0.38, m: 1.6 }, warp: 2.4, track: 0.3, open: 0.6, weight: 0 },
    },
    source: { ref: '27.123', line: 'Thou didst not think that I was a logician!’', ours: 'That it fights. In the poem it wins a soul from Saint Francis by argument, and the argument is about contradiction (27.120).' },
    asks: 'It has already answered whatever you did last. What have you not yet said?', levels: ['malebolge'],
  },
};
