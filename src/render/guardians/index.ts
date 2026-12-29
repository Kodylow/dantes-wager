import type { Object3D, Scene } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { Guardian, GuardianEvent, GuardianKind, Guardians } from '../../sim/guardians/index.ts';
import { cerberusRig } from './cerberus.ts';
import { minotaurRig } from './minotaur.ts';
import { malebrancheRig } from './malebranche.ts';
import { geryonRig } from './geryon.ts';
import { luciferRig } from './lucifer.ts';

/** The picture of one guardian. Reads the sim, never writes to it. `root` stays at the world origin; the rig places its own parts. */
export interface GuardianRig { root: Object3D; update(sim: Sim, dt: number): void; event?(e: GuardianEvent): void; dispose?(): void }
export type Joined = Sim & { guardians: Guardians };
const RIGS: Record<GuardianKind, (g: never, sim: Sim) => GuardianRig> = { cerberus: cerberusRig, minotaur: minotaurRig, malebranche: malebrancheRig, geryon: geryonRig, lucifer: luciferRig };

/** Create on level load, update every frame, dispose with the level. */
export class GuardianRigs {
  private rigs: { g: Guardian; r: GuardianRig }[]; private scene: Scene;
  constructor(scene: Scene, sim: Joined) { this.scene = scene; this.rigs = sim.guardians.all.map(g => ({ g, r: RIGS[g.spec.kind](g as never, sim) })); for (const { g, r } of this.rigs) { r.root.name = `guardian:${g.spec.kind}`; scene.add(r.root); } }
  /** Call for each sim step's events, so that none is missed when a frame holds two steps. */
  event(e: GuardianEvent) { for (const { g, r } of this.rigs) if (g.spec.id === e.id) r.event?.(e); }
  update(sim: Sim, dt: number) { for (const { r } of this.rigs) r.update(sim, dt); }
  dispose() { for (const { r } of this.rigs) { this.scene.remove(r.root); r.dispose?.(); } }
}
