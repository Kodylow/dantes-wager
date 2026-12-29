import { Group } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { Lucifer } from '../../sim/guardians/lucifer.ts';
import type { GuardianRig } from './index.ts';
export function luciferRig(_g: Lucifer, _sim: Sim): GuardianRig { return { root: new Group(), update() {} }; }
