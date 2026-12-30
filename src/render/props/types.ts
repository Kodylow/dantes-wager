import type { V3 } from '../../sim/types.ts';
import type { Object3D } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
/** The cutscene shot on screen: its scene, index and progress 0 to 1. */
export interface OnScreen { id: string; shot: number; u: number; /** Where the camera stands and what it looks at, for whatever is drawn only where it can be seen: on a cut the last picture tells nothing. */ eye?: V3; look?: V3; /** The line being said, also under the pictures after the one that began it, and how many seconds into its recording: for a speaker who is not one of the cast. */ said?: { who: string; key: string; t: number } }
/** `time` always runs; `sim.time` stops in pauses and cutscenes. Read the sim, never change it. */
export type Tick = (time: number, dt: number, sim: Sim, scene: OnScreen | null) => void;
/** `rand` is seeded per prop. Set `userData.tick` to a `Tick` for animated props. Merge geometry; share materials. */
export type PropSet = Record<string, (rand: () => number) => Object3D>;
