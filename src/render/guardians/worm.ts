import { Group } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { GuardianEvent } from '../../sim/guardians/types.ts';
import type { Worm } from '../../sim/guardians/worm.ts';
import type { GuardianRig } from './index.ts';
export interface WormPart { root: Group | import('three/webgpu').Object3D; update(sim: Sim, dt: number): void; event?(e: GuardianEvent): void; dispose?(): void }
export const wormRig = (_g: Worm, _sim: Sim): GuardianRig => ({ root: new Group(), update() {} });
