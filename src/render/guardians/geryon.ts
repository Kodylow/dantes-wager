import { Group } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { Geryon } from '../../sim/guardians/geryon.ts';
import type { GuardianRig } from './index.ts';
export function geryonRig(_g: Geryon, _sim: Sim): GuardianRig { return { root: new Group(), update() {} }; }
