import { Group, type Object3D } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { GuardianEvent } from '../../sim/guardians/types.ts';
import type { Minos } from '../../sim/guardians/minos.ts';
import type { GuardianRig } from './index.ts';
import { minosBody } from './minos/body.ts';
import { minosHall } from './minos/hall.ts';
import { minosStorm } from './minos/storm.ts';
import { minosTail } from './minos/tail.ts';

/** One share of the picture. `root` is laid in Minos' own frame (see minos/plan.ts): his seat at the origin, facing +Z. */
export interface MinosPart { root: Object3D; update(sim: Sim, dt: number): void; event?(e: GuardianEvent): void; dispose?(): void }
/** Four shares: the hall, the king, his tail, and everything that is not flesh or stone. */
export function minosRig(g: Minos, sim: Sim): GuardianRig {
  const root = new Group(), mine = new Group(), parts: MinosPart[] = [minosHall(g), minosBody(g), minosTail(g), minosStorm(g, sim)]; mine.position.set(g.spec.p.x, g.spec.p.y, g.spec.p.z); mine.rotation.y = g.spec.yaw; root.add(mine); for (const p of parts) mine.add(p.root);
  return { root, update(s, dt) { for (const p of parts) p.update(s, dt); }, event(e) { for (const p of parts) p.event?.(e); }, dispose() { for (const p of parts) p.dispose?.(); } };
}
