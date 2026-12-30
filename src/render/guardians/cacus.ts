import { Group, type Object3D } from 'three/webgpu';
import type { Cacus } from '../../sim/guardians/cacus.ts';
import type { GuardianEvent } from '../../sim/guardians/types.ts';
import type { Sim } from '../../sim/sim.ts';
import { CacusBody } from './cacus/body.ts';
import { CacusPlace } from './cacus/place.ts';
import { Hands } from './cacus/hands.ts';
import { CacusStorm } from './cacus/storm.ts';
import type { GuardianRig } from './index.ts';

/** One share of the picture. `root` is laid in the fight's own frame (see sim/guardians/cacus/plan.ts), which turns half round if the road breaks behind Dante. */
export interface CacusPart { root: Object3D; update(sim: Sim, dt: number): void; event?(e: GuardianEvent): void; dispose?(): void }
export function cacusRig(g: Cacus, sim: Sim): GuardianRig {
  const root = new Group(), mine = new Group(), body = new CacusBody(g), place = new CacusPlace(g, sim), storm = new CacusStorm(g, sim, body), hands = new Hands(g, body, place.mace), parts: CacusPart[] = [place, body]; mine.position.set(g.spec.p.x, g.spec.p.y, g.spec.p.z); mine.rotation.y = g.turnedYaw; root.add(mine, storm.root); for (const p of parts) mine.add(p.root);
  return { root, update(s, dt) { mine.rotation.y = g.turnedYaw; mine.updateMatrixWorld(true); for (const p of parts) p.update(s, dt); hands.update(s, dt); storm.update(s, dt); }, event(e) { for (const p of parts) p.event?.(e); hands.event(e); storm.event(e); }, dispose() { hands.dispose(); storm.dispose(); for (const p of parts) p.dispose?.(); } };
}
