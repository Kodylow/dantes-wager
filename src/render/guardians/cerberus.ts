import { Group } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { Cerberus } from '../../sim/guardians/cerberus.ts';
import type { GuardianRig } from './index.ts';
export function cerberusRig(_g: Cerberus, _sim: Sim): GuardianRig { return { root: new Group(), update() {} }; }
