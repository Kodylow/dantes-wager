import { Group, type Object3D } from 'three/webgpu';
import type { V3 } from '../../sim/types.ts';
import type { Sim } from '../../sim/sim.ts';
import type { GuardianEvent } from '../../sim/guardians/types.ts';
import { Minos } from '../../sim/guardians/minos.ts';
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
/** The king and his tail alone, judging in a hall that somebody else has built: nothing here can be fought, and none of his own hall comes with him. `p` is his seat, and he faces +Z turned by `yaw`; `clock` is the time of the game, so that he stops when it does. A level that has him must bring `fetchMinos` before it is drawn (see `prepare` in render/assets). */
export function minosJudging(p: V3, yaw: number): { root: Object3D; update(sim: Sim, dt: number): void; dispose(): void } {
  const g = new Minos({ kind: 'minos', id: 'minos-judging', wake: '', p, yaw }), root = new Group(), parts = [minosBody(g), minosTail(g)]; let owed = 0; root.name = 'minos-judging'; root.position.set(p.x, p.y, p.z); root.rotation.y = yaw; for (const q of parts) root.add(q.root);
  return { root, update(sim, dt) { owed = Math.min(owed + dt, 0.1); for (; owed >= 1 / 60; owed -= 1 / 60) g.sit(sim.player.p); for (const q of parts) q.update(sim, dt); }, dispose() { for (const q of parts) q.dispose?.(); } };
}
