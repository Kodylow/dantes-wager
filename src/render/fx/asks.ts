import type { V3 } from '../../sim/types.ts';
import type { Burst, Noise } from '../cine/beats.ts';

/** What a level's own set dressing asks of the rest of the picture during play: dust, a sound, a jolt of the lens. It is written here as it happens and the game empties it once a frame. */
export const ASKS: { bursts: Burst[]; noises: Noise[]; /** How hard, and where: it fades with distance. */ jolts: { k: number; p: V3 }[] } = { bursts: [], noises: [], jolts: [] };
