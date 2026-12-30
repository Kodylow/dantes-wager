import { Group, type Object3D } from 'three/webgpu';
import type { Charon } from '../../sim/guardians/charon.ts';
import type { GuardianEvent } from '../../sim/guardians/types.ts';
import type { Sim } from '../../sim/sim.ts';
import type { GuardianRig } from './index.ts';

/** One share of the picture. `root` is laid in the frame of his ship (see charon/plan.ts). */
export interface CharonPart { root: Object3D; update(sim: Sim, dt: number): void; event?(e: GuardianEvent): void; dispose?(): void }
export function charonRig(g: Charon, _sim: Sim): GuardianRig {
  const root = new Group(), mine = new Group(), parts: CharonPart[] = []; mine.position.set(g.spec.p.x, g.spec.p.y, g.spec.p.z); mine.rotation.y = g.spec.yaw; root.add(mine); for (const p of parts) mine.add(p.root);
  return { root, update(s, dt) { for (const p of parts) p.update(s, dt); }, event(e) { for (const p of parts) p.event?.(e); }, dispose() { for (const p of parts) p.dispose?.(); } };
}
