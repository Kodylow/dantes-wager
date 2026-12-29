import type { ArmsMove, Weapon, WeaponId } from './types.ts';
import type { Hit, React, Way } from '../combat/moves.ts';

const hit = (from: number, to: number, way: Way, dmg: number, poise: number, react: React, push: number, stop: number, reach: number, arc: number): Hit => ({ from, to, way, dmg, poise, react, reach, arc, push, stop });
/** Moves of the other weapons. Same type and same rules as the first blade's, so every cancel, chain and finisher still holds. A blow with `push` below 0 draws its foe in. */
export const ARMS = {
  /** Long, light and wide: it holds a circle open and kills nobody. */
  lash1: { dur: 0.74, hits: [hit(0.24, 0.32, 'left', 8, 10, 'flinch', 0, 3, 4.6, 0.9)], go: { from: 0, to: 0.1, m: 0 }, warp: 0, light: 0.4, heavy: 0.4, guard: 0.26, then: { light: 'lash2', heavy: 'haul' } },
  lash2: { dur: 0.8, hits: [hit(0.24, 0.34, 'right', 9, 12, 'flinch', 0, 3, 4.6, 1.1)], go: { from: 0, to: 0.1, m: 0 }, warp: 0, light: 0.42, heavy: 0.42, guard: 0.28, then: { light: 'light3', heavy: 'sling' } },
  /** Round one foe, and home. It arrives open, at arm's length, wherever it stood. */
  haul: { dur: 1.05, hits: [hit(0.34, 0.44, 'thrust', 10, 40, 'stagger', -5.2, 8, 6.8, 0.28)], go: { from: 0, to: 0.1, m: 0 }, warp: 0, light: 0.62, heavy: 0.66, guard: 0.56, then: { light: 'light1', heavy: 'rise' } },
  /** Cut, cut, heavy: takes the legs from all round. */
  sling: { dur: 1.15, hits: [hit(0.36, 0.56, 'round', 14, 46, 'down', 0.6, 7, 4.4, Math.PI)], go: { from: 0, to: 0.1, m: 0 }, warp: 0, light: 0.78, heavy: 0.78, guard: 0.68 },

  /** Thrusts: narrow, far, and each keeps its distance. */
  pierce1: { dur: 0.7, hits: [hit(0.2, 0.27, 'thrust', 14, 12, 'flinch', 0.7, 5, 3.4, 0.32)], go: { from: 0.05, to: 0.2, m: 0.7 }, warp: 1.6, light: 0.38, heavy: 0.38, guard: 0.28, then: { light: 'pierce2', heavy: 'haft' } },
  pierce2: { dur: 0.82, hits: [hit(0.18, 0.24, 'thrust', 11, 10, 'flinch', 0.3, 4, 3.4, 0.32), hit(0.38, 0.45, 'thrust', 15, 14, 'flinch', 1, 6, 3.6, 0.32)], go: { from: 0.05, to: 0.38, m: 1.1 }, warp: 1.6, light: 0.58, heavy: 0.58, guard: 0.48, then: { heavy: 'haft' } },
  /** The whole weight behind the point. This is the blow that wounds, and the blow that heals. */
  pelian: { dur: 1.15, hits: [hit(0.46, 0.56, 'thrust', 36, 40, 'stagger', 1.8, 11, 4.2, 0.3)], go: { from: 0.28, to: 0.5, m: 1.8 }, warp: 2.4, light: 0.78, heavy: 0.8, guard: 0.68, wound: 28 },
  /** Thrust, heavy: the butt, for those who have got inside the point. */
  haft: { dur: 0.86, hits: [hit(0.24, 0.34, 'round', 12, 36, 'stagger', 2.4, 7, 2.4, 1.7)], go: { from: 0.1, to: 0.26, m: 0.2 }, warp: 0.6, light: 0.54, heavy: 0.5, guard: 0.44, then: { light: 'pierce1', heavy: 'pelian' } },
} as const satisfies Record<string, Omit<ArmsMove, 'then'> & { then?: { light?: string; heavy?: string } }>;
export type ArmsMoveId = keyof typeof ARMS;

export const WEAPONS: Record<WeaponId, Weapon> = {
  blade: {
    id: 'blade', name: 'The blade', moves: {},
    source: { ref: '2.132', line: 'That I began, like an intrepid person:', ours: 'All of it: in the poem Dante goes down unarmed.' }, asks: 'Which ending does this chain need?', from: 'wood',
  },
  cord: {
    id: 'cord', name: 'The cord', moves: { light: 'lash1', heavy: 'haul', turn: 'lash2' },
    source: { ref: '16.106', line: 'I had a cord around about me girt,', ours: 'That it is fought with. He says only that he once meant to take the panther with it, and at the abyss he must give it up.' },
    asks: 'Which of them do you want beside you?', from: 'wood', until: 'violence',
  },
  spear: {
    id: 'spear', name: 'The spear of Achilles', moves: { light: 'pierce1', heavy: 'pelian', dash: 'pelian', turn: 'haft' },
    source: { ref: '31.4', line: 'Thus do I hear that once Achilles’ spear,', ours: 'That Chiron, who reared Achilles (12.71), hands it to Dante. In the poem it is a likeness for Virgil’s tongue, which wounds and then heals.' },
    asks: 'You have opened a wound. Go back to that foe and be healed, or wound another?', from: 'violence',
  },
};
