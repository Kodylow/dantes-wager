import type { Cerberus } from '../../sim/guardians/cerberus.ts';
import type { OnScreen } from '../props/types.ts';
import { cerberusAct } from '../cine/acts/cerberus.ts';
import type { Object3D, Scene } from 'three/webgpu';
import type { V3 } from '../../sim/types.ts';
import type { Sim } from '../../sim/sim.ts';
import type { Guardian, GuardianEvent, GuardianKind, Guardians } from '../../sim/guardians/index.ts';
import { cerberusRig } from './cerberus.ts';
import { minotaurRig } from './minotaur.ts';
import { malebrancheRig } from './malebranche.ts';
import { geryonRig } from './geryon.ts';
import { luciferRig } from './lucifer.ts';
import { nimrodRig } from './nimrod.ts';
import { cacusRig } from './cacus.ts';
import { asterionRig } from './asterion.ts';
import { charonRig } from './charon.ts';
import { wormRig } from './worm.ts';
import { minosRig } from './minos.ts';
import { emperorRig } from './emperor.ts';
import { geryonFallRig } from './geryon-fall.ts';

/** The picture of one guardian. Reads the sim, never writes to it. `root` stays at the world origin; the rig places its own parts. */
/** Guardians who act in cutscenes. Each gives the rig a stand-in with the same body for as long as his scene lasts, or null when he is not in it. The guardian himself, and the fight, never know. */
const ACTS: Partial<Record<GuardianKind, (g: never, scene: OnScreen) => Guardian | null>> = { cerberus: (g: Cerberus, scene) => cerberusAct(g, scene) };
export interface GuardianRig { root: Object3D; update(sim: Sim, dt: number): void; /** Draw this one from now on. */ cast?(g: Guardian): void; event?(e: GuardianEvent): void; dispose?(): void }
/** Metres from the middle of his arena at which a guardian is still drawn. */
const SEEN = 110;
export type Joined = Sim & { guardians: Guardians };
const RIGS: Record<GuardianKind, (g: never, sim: Sim) => GuardianRig> = { cerberus: cerberusRig, minotaur: minotaurRig, malebranche: malebrancheRig, geryon: geryonRig, lucifer: luciferRig, nimrod: nimrodRig, asterion: asterionRig, emperor: emperorRig, minos: minosRig, charon: charonRig, worm: wormRig, 'geryon-fall': geryonFallRig, cacus: cacusRig };

/** Create on level load, update every frame, dispose with the level. */
export class GuardianRigs {
  private rigs: { g: Guardian; r: GuardianRig }[]; private scene: Scene;
  constructor(scene: Scene, sim: Joined) { this.scene = scene; this.rigs = sim.guardians.all.map(g => ({ g, r: RIGS[g.spec.kind](g as never, sim) })); for (const { g, r } of this.rigs) { r.root.name = `guardian:${g.spec.kind}`; scene.add(r.root); } }
  /** Call for each sim step's events, so that none is missed when a frame holds two steps. */
  event(e: GuardianEvent) { for (const { g, r } of this.rigs) if (g.spec.id === e.id) r.event?.(e); }
  /** `at` is what the picture is centred on. A guardian who keeps to an arena is not drawn from far away. */
  update(sim: Sim, dt: number, at: V3 = sim.player.p, scene: OnScreen | null = null, run = dt) { for (const { g, r } of this.rigs) { const actor = scene && r.cast ? ACTS[g.spec.kind]?.(g as never, scene) ?? null : null; r.cast?.(actor ?? g); r.update(sim, actor ? run : dt); if ('arena' in g.spec) r.root.visible = Math.hypot(at.x - g.spec.arena.c.x, at.z - g.spec.arena.c.z) < SEEN; } }
  dispose() { for (const { r } of this.rigs) { this.scene.remove(r.root); r.dispose?.(); } }
}
