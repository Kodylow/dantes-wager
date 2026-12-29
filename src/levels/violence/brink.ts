import type { EnemySpawn, Trigger } from '../../sim/types.ts';
import { at, type Kit } from '../kit.ts';
import { Y } from './places.ts';

/** Stones that stand out of the abyss before the edge: [id, x, height over the edge, z, width, depth]. Two bear nests; the lesser two lie between them and the edge, so that whoever is let fall out there can come back by himself. */
export const STACKS: [id: string, x: number, up: number, z: number, w: number, d: number][] = [
  ['nest1', 0, 3, -589, 8.4, 8], ['step1', -3.6, 1.3, -579, 6, 4.8],
  ['nest2', -20, 4.2, -588.6, 8, 7.8], ['step2', -16.4, 1.4, -578.8, 6, 4.8],
];
const stack = (id: string) => { const [, x, up, z] = STACKS.find(s => s[0] === id)!; return at(x, Y.verge + up, z); };
/** Where the nests are. */
export const NESTS = [stack('nest1'), stack('nest2')];
/** A foot of baked clay as high as a house, broken off at the shin. It stands at the end of the edge, out of the way of the fight. */
export const FOOT = { x: -31.5, z: -561.5, yaw: 0.25 };
/** The fight at the edge of the abyss. "The brutal Harpies" (13.10) keep to the wood in the poem; that some have followed him out of it is ours, for nothing may be fought among the thorns. They come three, then four; now and then one takes him up and out. */
export function edge(k: Kit): { enemies: EnemySpawn[]; triggers: Trigger[] } {
  for (const [id, x, up, z, w, d] of STACKS) Object.assign(k.slab(x, Y.verge + up, z, w, d, 60, { id, skin: 'rock' }), { hidden: true, astray: true });
  k.slab(FOOT.x, Y.verge + 10, FOOT.z, 2.2, 8.4, 10, { id: 'clayfoot', skin: 'rock', yaw: FOOT.yaw }).hidden = true;
  const bird = (i: number, group: string, common: boolean): EnemySpawn => ({ id: `harpy${i}`, kind: 'umbra', breed: 'harpy', nests: NESTS, p: at(-10 + i, Y.verge, -560), yaw: 0, group, dormant: true, ...common && { rank: 'common' as const } });
  return {
    enemies: [bird(1, 'harpies', false), bird(2, 'harpies', true), bird(3, 'harpies', true), bird(4, 'flock', false), bird(5, 'flock', false), bird(6, 'flock', true), bird(7, 'flock', true)],
    triggers: [
      { id: 'harpies-in', after: 'verge', delay: 0.4, actions: [{ do: 'spawn', group: 'harpies' }, { do: 'hint', text: 'They have followed you out of the wood. White you can turn; from red get away' }] },
      { id: 'flock-in', cleared: 'harpies', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'spawn', group: 'flock' }] },
      { id: 'harpies-out', cleared: 'flock', actions: [{ do: 'switch', id: 'gleed0', on: true }, { do: 'switch', id: 'gleed1', on: true }, { do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Follow the edge to the right' }] },
    ],
  };
}
