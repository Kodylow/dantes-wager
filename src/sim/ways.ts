/** The ways he moves that he did not have in the wood. Each is won in one circle and his from then on; src/levels/descent.ts says where. docs/WAYS.md has all eleven: one is put here when it is built.
 *  What they do is in soar.ts and flight.ts; this says only which there are, what they are called, and how to use them. */
export type WayId = 'leap' | 'walls' | 'storm' | 'chain' | 'wheel' | 'hail' | 'force' | 'flame' | 'slide' | 'glass';
export interface Way { name: string; /** The line it comes from, as Longfellow has it. */ line: string; ref: [canto: number, line: number]; /** Ours. */ how: string }
export const WAYS: Record<WayId, Way> = {
  leap: { name: 'The Lighter Vessel', line: 'A lighter vessel needs must carry thee.', ref: [3, 93], how: 'Jump again in the air' },
  walls: { name: 'The Seven Walls', line: 'Seven times encompassed with lofty walls,', ref: [4, 107], how: 'Jump beside a wall to run along it, or at one to run up it. Jump again to spring off' },
  storm: { name: 'The Starlings', line: 'It hither, thither, downward, upward, drives them;', ref: [5, 43], how: 'On the wind, sprint to fold and race. Its end flings you. Strike to fall on whoever is below' },
  chain: { name: 'The Chain', line: 'For that still bears his chin and gullet peeled.', ref: [9, 99], how: 'In the air, hold the hand to hook a ring and swing; let go to fly on. From the ground it draws you up' },
  glass: { name: 'The Glass', line: 'The semblance had of glass, and not of water.', ref: [32, 24], how: 'Sprint on the ice to glide, let go to brake on the sword. {dodge} takes you through it, and you burst up where you like' },
  slide: { name: 'The Pendent Rock', line: 'Supine he gave him to the pendent rock,', ref: [23, 44], how: 'Dodge down a slope to slide: steer, cut the legs from those below, and {jump} out of it with all your speed' },
  flame: { name: 'Through the Flame', line: 'For flames between the sepulchres were scattered,', ref: [9, 118], how: 'Dash or dodge through fire: it does not hurt you, carries you on, and your steel comes out burning' },
  force: { name: 'Main Force', line: 'Rolling weights forward by main force of chest.', ref: [7, 27], how: 'Jump with a man under your feet to spring off him. He goes one way and you the other' },
  hail: { name: 'The Hail', line: 'Athwart the tenebrous air pour down amain;', ref: [6, 11], how: 'Far into a fall, strike: you come down like a stone, unhurt, and all around are thrown. Jump as you land to bound up again' },
  wheel: { name: 'Geryon’s Wheel', line: 'Wheels and descends, but I perceive it only', ref: [17, 116], how: 'Falling, hold jump to spread the cloak. Sprint dives, leaning back slows, and rising wind bears you up' },
};
