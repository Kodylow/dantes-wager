import { Group, type Mesh, type Object3D } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { GuardianEvent } from '../../sim/guardians/types.ts';
import type { Nimrod } from '../../sim/guardians/nimrod.ts';
import type { GuardianRig } from './index.ts';
import { nimrodPlace } from './nimrod/place.ts';
import { nimrodBody } from './nimrod/body.ts';
import { nimrodStorm } from './nimrod/storm.ts';
import { nimrodBrother } from './nimrod/brother.ts';
import { nimrodCuts } from './nimrod/cuts.ts';

/** One share of the picture. `root` is laid in Nimrod's own frame (see nimrod/plan.ts): his waist at the origin, facing +Z. */
export interface NimrodPart { root: Object3D; update(sim: Sim, dt: number): void; event?(e: GuardianEvent): void; dispose?(): void }
export function nimrodRig(g: Nimrod, sim: Sim): GuardianRig {
  nimrodCuts(); const root = new Group(), mine = new Group(), parts: NimrodPart[] = [nimrodPlace(g, sim), nimrodBody(g, sim), nimrodStorm(g, sim), nimrodBrother(g)]; mine.position.set(g.spec.p.x, g.spec.p.y, g.spec.p.z); mine.rotation.y = g.spec.yaw; root.add(mine); for (const p of parts) mine.add(p.root);
  // On the tower there is no light under them to be shaded from: the court far below, his horn and his crown throw no shadow there.
  let low: Mesh[] | null = null, bell: Object3D | null = null; const shades = () => { if (!low) { let o: Object3D = root; while (o.parent) o = o.parent; if (o === root) return; low = []; o.traverse(q => { if ((q as Mesh).isMesh && q.castShadow && (/^solids:rock/.test(q.name) || q.name === 'nimrod-crown')) low!.push(q as Mesh); }); if (!low.length) low = null; } const on = !(g.phase === 'horn' || g.phase === 'babel' && g.pt > 4.6) || g.ruin > 0; if (low && low[0].castShadow !== on) for (const m of low) m.castShadow = on; bell ??= root.getObjectByName('nimrod-horn-grown') ?? null; if (bell) bell.castShadow = on; };
  return { root, update(s, dt) { for (const p of parts) p.update(s, dt); shades(); }, event(e) { for (const p of parts) p.event?.(e); }, dispose() { for (const p of parts) p.dispose?.(); } };
}
