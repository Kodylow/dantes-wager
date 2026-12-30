import { Group, type Object3D } from 'three/webgpu';
import type { Asterion } from '../../sim/guardians/asterion.ts';
import type { GuardianEvent } from '../../sim/guardians/types.ts';
import type { Sim } from '../../sim/sim.ts';
import { asterionBody } from './asterion/grown/body.ts';
import { asterionPlace } from './asterion/place.ts';
import { asterionStorm } from './asterion/storm.ts';
import type { GuardianRig } from './index.ts';

/** One share of the picture. `root` is laid in the fight's own frame (see asterion/plan.ts): the middle of the court at the origin. */
export interface AsterionPart { root: Object3D; update(sim: Sim, dt: number): void; event?(e: GuardianEvent): void; dispose?(): void }
export function asterionRig(g: Asterion, sim: Sim): GuardianRig {
  const root = new Group(), mine = new Group(), parts: AsterionPart[] = [asterionPlace(g, sim), asterionBody(g, sim), asterionStorm(g, sim)]; mine.position.set(g.spec.p.x, g.spec.p.y, g.spec.p.z); mine.rotation.y = g.spec.yaw; root.add(mine); for (const p of parts) mine.add(p.root);
  return { root, update(s, dt) { for (const p of parts) p.update(s, dt); }, event(e) { for (const p of parts) p.event?.(e); }, dispose() { for (const p of parts) p.dispose?.(); } };
}
