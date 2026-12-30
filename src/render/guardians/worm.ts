import { Group, type Object3D } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { GuardianEvent } from '../../sim/guardians/types.ts';
import type { Worm } from '../../sim/guardians/worm.ts';
import type { GuardianRig } from './index.ts';
import { wormBody } from './worm/body.ts';
import { wormChain } from './worm/chain.ts';
import { wormField } from './worm/field.ts';
import { wormGuide } from './worm/guide.ts';
import { wormNecks } from './worm/necks.ts';
import { skulls, WORM } from './worm/shared.ts';
import { wormStorm } from './worm/storm.ts';
import { wormThroat } from './worm/throat.ts';

/** One share of the picture. `root` is laid in his own frame (see worm/plan.ts). */
export interface WormPart { root: Object3D; update(sim: Sim, dt: number): void; event?(e: GuardianEvent): void; dispose?(): void }
export function wormRig(g: Worm, sim: Sim): GuardianRig {
  const root = new Group(), mine = new Group(), S = skulls(), parts: WormPart[] = [wormBody(g, S), wormNecks(g, S), wormField(g), wormChain(g), wormThroat(g), wormStorm(g, S, sim), wormGuide(g)]; mine.position.set(g.spec.p.x, g.spec.p.y, g.spec.p.z); mine.rotation.y = g.spec.yaw; root.add(mine); for (const p of parts) mine.add(p.root);
  return { root, update(s, dt) { const P = g.mine(s.player.p); WORM.time.value += Math.min(dt, 0.1); WORM.since.value = g.since; WORM.up.value = g.frame.up; WORM.ground.value = g.ground; WORM.buck.value = g.buck; WORM.hero.value.set(P.x, P.y, P.z); WORM.hail.value += ((g.won || g.ride?.id === 'earth' && g.ride.step >= 7 ? 0 : 1) - WORM.hail.value) * Math.min(1, dt * 0.8); const under = g.phase === 'throat' || g.ride?.id === 'gulp' && g.ride.step === 2; parts[0].root.visible = parts[1].root.visible = !under; for (const p of parts) p.update(s, dt); }, event(e) { for (const p of parts) p.event?.(e); }, dispose() { for (const p of parts) p.dispose?.(); } };
}
