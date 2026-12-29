import { Group } from 'three/webgpu';
import type { Asterion } from '../../sim/guardians/asterion.ts';
import type { Sim } from '../../sim/sim.ts';
import type { GuardianRig } from './index.ts';

/** The picture of the Minotaur. Empty until his body is joined to the rules. */
export function asterionRig(_g: Asterion, _sim: Sim): GuardianRig { return { root: new Group(), update() {} }; }
