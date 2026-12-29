import type { Sim } from '../sim/sim.ts';
import type { SimEvent } from '../sim/types.ts';
/** All sound is synthesised with WebAudio. `start` must run inside a user gesture. */
export class Audio { start() {} level(_id: string) {} event(_e: SimEvent) {} update(_sim: Sim, _dt: number) {} line(_who: string, _text: string) {} setVolume(_v: number) {} }
