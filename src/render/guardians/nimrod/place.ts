import { Group } from 'three/webgpu';
import type { Sim } from '../../../sim/sim.ts';
import type { Nimrod } from '../../../sim/guardians/nimrod.ts';
import type { NimrodPart } from '../nimrod.ts';
export function nimrodPlace(_g: Nimrod, _sim: Sim): NimrodPart { return { root: new Group(), update() {} }; }
