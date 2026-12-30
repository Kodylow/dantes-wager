import type { ArmsMove, Weapon, WeaponId } from './types.ts';
import type { Hit, React, Way } from '../combat/moves.ts';

const hit = (from: number, to: number, way: Way, dmg: number, poise: number, react: React, push: number, stop: number, reach: number, arc: number): Hit => ({ from, to, way, dmg, poise, react, reach, arc, push, stop });
/** One that goes round: from here to there about him, in degrees to his left. The numbers are where the chain truly is (tools/blender/bake.py prints them), so that men go down in the order in which it comes to them. */
const round = (h: Hit, a: number, b: number): Hit => ({ ...h, sweep: [a * Math.PI / 180, b * Math.PI / 180] });
/** Moves of the other weapons. Same type and same rules as the first blade's, so every cancel, chain and finisher still holds. A blow with `push` below 0 draws its foe in. */
export const ARMS = {
  /** The chain, the weapon of the circle. Wide and slow to kill: it holds a ring open. Two half circles and a whole one. */
  ring1: { dur: 0.76, hits: [round(hit(0.23, 0.37, 'left', 11, 12, 'flinch', 0.9, 3, 4.4, 1.5), -90, 86)], go: { from: 0, to: 0.12, m: 0.2 }, warp: 0.6, keep: 1.9, light: 0.42, heavy: 0.42, guard: 0.28, then: { light: 'ring2', heavy: 'noose' } },
  ring2: { dur: 0.8, hits: [round(hit(0.23, 0.35, 'right', 12, 12, 'flinch', 0.9, 3, 4.4, 1.5), 94, -88)], go: { from: 0, to: 0.12, m: 0.2 }, warp: 0.6, keep: 1.9, light: 0.42, heavy: 0.42, guard: 0.28, then: { light: 'ring3', heavy: 'mill' } },
  ring3: { dur: 1.05, hits: [round(hit(0.23, 0.44, 'round', 18, 30, 'stagger', 1.8, 5, 4.6, Math.PI), 22, 382)], go: { from: 0.1, to: 0.3, m: 0.3 }, warp: 0.4, keep: 1.9, light: 0.7, heavy: 0.7, guard: 0.58, then: { light: 'ring1', heavy: 'mill' } },
  /** Straight down, at the end of its length: it breaks a guard. */
  peel: { dur: 1.1, hits: [hit(0.45, 0.52, 'down', 32, 48, 'stagger', 0.8, 9, 5.2, 0.34)], go: { from: 0.1, to: 0.3, m: 0.4 }, warp: 0.6, keep: 3.2, light: 0.7, heavy: 0.74, guard: 0.6, then: { light: 'ring2', heavy: 'noose' } },
  /** Round everyone before him, and home. They arrive open, at arm's length, wherever they stood. */
  noose: { dur: 1.05, hits: [hit(0.34, 0.44, 'thrust', 10, 40, 'stagger', -6.2, 8, 7.2, 0.62)], go: { from: 0, to: 0.1, m: 0 }, warp: 0, light: 0.62, heavy: 0.66, guard: 0.56, then: { light: 'ring3', heavy: 'heave' } },
  /** Those it has brought him go up. Held, he goes with them. */
  heave: { dur: 0.95, hits: [hit(0.3, 0.4, 'up', 16, 28, 'launch', 0.2, 7, 3.6, 0.8)], go: { from: 0.08, to: 0.28, m: 0.3 }, warp: 0.6, light: 0.52, heavy: 0.54, guard: 0.48, then: { light: 'ring3', heavy: 'mill' } },
  /** Three circles, each wider than the last. */
  mill: { dur: 1.75, hits: [round(hit(0.2, 0.57, 'round', 14, 24, 'flinch', 0.3, 2, 2.8, Math.PI), -120, 180), round(hit(0.58, 0.88, 'round', 16, 28, 'stagger', 0.8, 3, 4.4, Math.PI), -180, 180), round(hit(0.89, 1.21, 'round', 22, 46, 'down', 3.4, 7, 6, Math.PI), -180, 130)], go: { from: 0.1, to: 1, m: 0.6 }, warp: 0.4, keep: 1.8, light: 1.34, heavy: 1.36, guard: 1.2, armour: { from: 0.2, to: 1.21 }, then: { heavy: 'crash' } },
  /** After the circles, heavy once more: he goes up with all of it trailing after him, and comes down with it. Whoever stands where it lands is broken; whoever stands near is thrown. */
  crash: { dur: 1.6, hits: [hit(0.7, 0.75, 'down', 44, 70, 'down', 1.4, 11, 3.9, 0.45), hit(0.75, 0.82, 'round', 14, 40, 'launch', 1.6, 0, 3.4, Math.PI)], go: { from: 0.26, to: 0.66, m: 2.2 }, warp: 1.8, keep: 2.6, light: 1.02, heavy: 1.06, guard: 0.94, armour: { from: 0.1, to: 0.82 }, then: { light: 'ring1', heavy: 'noose' } },
  /** At a distance: it goes out, and somebody comes back with it. */
  hook: { dur: 0.95, hits: [hit(0.24, 0.27, 'thrust', 0, 0, 'flinch', 0, 0, -1, 0)], go: { from: 0, to: 0.1, m: 0 }, warp: 0, light: 0.56, heavy: 0.6, guard: 0.46, lets: true, then: { light: 'ring3', heavy: 'mill' } },

  /** Thrusts: narrow, far, and each keeps its distance. */
  pierce1: { dur: 0.7, hits: [hit(0.2, 0.27, 'thrust', 14, 12, 'flinch', 0.7, 5, 3.4, 0.32)], go: { from: 0.05, to: 0.2, m: 0.7 }, warp: 1.6, keep: 1.15, light: 0.38, heavy: 0.38, guard: 0.28, then: { light: 'pierce2', heavy: 'haft' } },
  pierce2: { dur: 0.82, hits: [hit(0.18, 0.24, 'thrust', 11, 10, 'flinch', 0.3, 4, 3.4, 0.32), hit(0.38, 0.45, 'thrust', 15, 14, 'flinch', 1, 6, 3.6, 0.32)], go: { from: 0.05, to: 0.38, m: 1.1 }, warp: 1.6, keep: 1.15, light: 0.58, heavy: 0.58, guard: 0.48, then: { heavy: 'vault' } },
  /** From the floor up through him with both hands, and he goes up on it. Held, Dante goes up after him. */
  vault: { dur: 0.95, hits: [hit(0.26, 0.34, 'up', 18, 30, 'launch', 0.3, 8, 2.9, 0.6)], go: { from: 0.05, to: 0.26, m: 0.7 }, warp: 2, keep: 0.7, light: 0.48, heavy: 0.5, guard: 0.44, then: { light: 'pierce1', heavy: 'pelian' } },
  /** The whole weight behind the point. This is the blow that wounds, and the blow that heals. */
  pelian: { dur: 1.15, hits: [hit(0.46, 0.56, 'thrust', 36, 40, 'stagger', 1.8, 11, 4.2, 0.3)], go: { from: 0.28, to: 0.5, m: 1.8 }, warp: 2.4, keep: 1.6, light: 0.78, heavy: 0.8, guard: 0.68, wound: 28 },
  /** Thrust, heavy: once round with the whole length of it, for those who have come in past the point. */
  haft: { dur: 0.86, hits: [hit(0.24, 0.34, 'round', 12, 36, 'stagger', 2.4, 7, 2.9, Math.PI)], go: { from: 0.1, to: 0.26, m: 0.2 }, warp: 0.6, keep: 0.85, light: 0.54, heavy: 0.5, guard: 0.44, then: { light: 'pierce1', heavy: 'pelian' } },
  /** Thrown, along the line that meets the most of them. */
  hurl: { dur: 0.8, hits: [hit(0.28, 0.31, 'thrust', 0, 0, 'flinch', 0, 0, -1, 0)], go: { from: 0.1, to: 0.3, m: 0.5 }, warp: 0, light: 0.46, heavy: 0.46, guard: 0.4, lets: true, wound: 28 },
  /** Called home: an open hand. What it wounded on the way out it can heal on the way back. */
  recall: { dur: 0.55, hits: [hit(0.12, 0.15, 'thrust', 0, 0, 'flinch', 0, 0, -1, 0)], go: { from: 0, to: 0.1, m: 0 }, warp: 0, light: 0.24, heavy: 0.24, guard: 0.2, lets: true, wound: 28 },

  /** In the air (combat/sky.ts). The line: one thrust that holds him up there, one through him and whoever is behind him, and one straight down, which nails him to the ground. */
  skewer1: { dur: 0.42, hits: [hit(0.11, 0.17, 'thrust', 11, 11, 'launch', 0.1, 4, 3, 0.35)], go: { from: 0, to: 0, m: 0 }, warp: 0, light: 0.25, heavy: 0.24, guard: 0.18 },
  skewer2: { dur: 0.6, hits: [{ ...hit(0.2, 0.28, 'thrust', 19, 24, 'launch', 6, 8, 4, 0.35), fling: 2 }], go: { from: 0, to: 0, m: 0 }, warp: 0, light: 0.38, heavy: 0.38, guard: 0.3 },
  pin: { dur: 0.62, hits: [hit(0.24, 0.3, 'down', 26, 46, 'launch', 0, 11, 2.7, 0.7)], go: { from: 0, to: 0, m: 0 }, warp: 0, light: 0.56, heavy: 0.56, guard: 0.32 },
  /** The circle: two rings that cross and hold everyone up, one that throws them all out, and one stood on end that takes them down. */
  airring1: { dur: 0.42, hits: [hit(0.11, 0.17, 'left', 8, 9, 'launch', 0.1, 3, 3.3, 1.5)], go: { from: 0, to: 0, m: 0 }, warp: 0, light: 0.25, heavy: 0.24, guard: 0.18 },
  airring2: { dur: 0.42, hits: [hit(0.11, 0.17, 'right', 8, 9, 'launch', 0.1, 3, 3.3, 1.5)], go: { from: 0, to: 0, m: 0 }, warp: 0, light: 0.25, heavy: 0.24, guard: 0.18 },
  airring3: { dur: 0.62, hits: [{ ...hit(0.18, 0.34, 'round', 14, 20, 'launch', 4.5, 7, 4.2, Math.PI), fling: 3 }], go: { from: 0, to: 0, m: 0 }, warp: 0, light: 0.42, heavy: 0.42, guard: 0.36 },
  aircrash: { dur: 0.62, hits: [hit(0.24, 0.3, 'down', 20, 40, 'launch', 0, 10, 3.6, 1)], go: { from: 0, to: 0, m: 0 }, warp: 0, light: 0.56, heavy: 0.56, guard: 0.32 },
} as const satisfies Record<string, Omit<ArmsMove, 'then'> & { then?: { light?: string; heavy?: string } }>;
export type ArmsMoveId = keyof typeof ARMS;

/** Three, for the three parts of Hell and the three words over its gate (3.5-6), and each is a figure of geometry: the triangle, the line, the circle. */
export const WEAPONS: Record<WeaponId, Weapon> = {
  blade: {
    id: 'blade', name: 'The sword', moves: { swap: 'turn' },
    source: { ref: '2.4', line: 'Made myself ready to sustain the war,', ours: 'All of it: in the poem Dante goes down unarmed, though he says he has seen horsemen move camp and begin the storming (22.1).' }, asks: 'Which ending does this chain need?', from: 'wood',
  },
  spear: {
    id: 'spear', name: 'The spear of Achilles', moves: { light: 'pierce1', heavy: 'pelian', dash: 'pelian', turn: 'haft', swap: 'haft' },
    source: { ref: '31.4', line: 'Thus do I hear that once Achilles’ spear,', ours: 'That Dante wins it, where he sees Achilles among the lustful (5.65). In the poem it is a likeness for Virgil’s tongue, which wounds and then heals.' },
    asks: 'You have opened a wound. Go back to that foe and be healed, or wound another?', from: 'lust',
  },
  chain: {
    id: 'chain', name: 'The chain of the gate', moves: { light: 'ring1', heavy: 'peel', turn: 'ring2', dash: 'ring3', swap: 'ring3' },
    source: { ref: '9.99', line: 'For that still bears his chin and gullet peeled.”', ours: 'That it lies broken at the gate of Dis and that Dante takes it up. The one sent from Heaven says only that Cerberus was dragged, and still bears the marks.' },
    asks: 'Which of them do you want beside you?', from: 'styx',
  },
};
