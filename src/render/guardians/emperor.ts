import { Group, type Object3D } from 'three/webgpu';
import type { Emperor } from '../../sim/guardians/emperor.ts';
import type { GuardianEvent } from '../../sim/guardians/types.ts';
import type { Sim } from '../../sim/sim.ts';
import { emperorBody } from './emperor/body.ts';
import { emperorPlace } from './emperor/place.ts';
import { emperorStorm } from './emperor/storm.ts';
import type { GuardianRig } from './index.ts';

/** One share of the picture. `root` is laid in the fight's own frame (see emperor/plan.ts): he stands at the origin, facing +Z. */
export interface EmperorPart { root: Object3D; update(sim: Sim, dt: number): void; event?(e: GuardianEvent): void; dispose?(): void }
export function emperorRig(g: Emperor, sim: Sim): GuardianRig {
  const root = new Group(), mine = new Group(), parts: EmperorPart[] = [emperorPlace(g, sim), emperorBody(g, sim), emperorStorm(g, sim)]; mine.position.set(g.spec.p.x, g.spec.p.y, g.spec.p.z); mine.rotation.y = g.spec.yaw; root.add(mine); for (const p of parts) mine.add(p.root);
  return { root, update(s, dt) { for (const p of parts) p.update(s, dt); }, event(e) { for (const p of parts) p.event?.(e); }, dispose() { for (const p of parts) p.dispose?.(); } };
}
