import { Group } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { Nimrod } from '../../sim/guardians/nimrod.ts';
import type { GuardianRig } from './index.ts';
export function nimrodRig(_g: Nimrod, _sim: Sim): GuardianRig { return { root: new Group(), update() {} }; }
