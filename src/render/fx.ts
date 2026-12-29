import type { Scene } from 'three/webgpu';
import type { Sim } from '../sim/sim.ts';
import type { SimEvent } from '../sim/types.ts';
/** Particles, telegraph rings, weather, trails. Reads sim state and events; never writes. */
export class Fx { constructor(_scene: Scene, _sim: Sim) {} event(_e: SimEvent) {} update(_sim: Sim, _dt: number) {} dispose() {} }
