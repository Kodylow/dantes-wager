import { Group } from 'three/webgpu';
import type { Asterion } from '../../../sim/guardians/asterion.ts';
import type { Sim } from '../../../sim/sim.ts';
import type { AsterionPart } from '../asterion.ts';
import { Walls } from './place-walls.ts';
import { Crag } from './place-crag.ts';
import { Piers } from './place-piers.ts';
import { Slide } from './place-slide.ts';
import { now } from './place-stuff.ts';
import { thinning } from './thin.ts';

/** The shelf, the Labyrinth that tears up through it, and the mountain that takes them both. Everything heavy flies on the graphics card; here only clocks and a few numbers for each wall are kept, all of them read afresh from the rules. */
export function asterionPlace(g: Asterion, _sim: Sim): AsterionPart {
  const root = new Group(), walls = new Walls(), crag = new Crag(), piers = new Piers(), slide = new Slide(); let time = 0; root.add(crag.root, walls.root, piers.root, slide.root);
  return { root, update(s, dt) { time += dt; now.value = time; thinning(g, s.player.p, dt); const me = g.mine(s.player.p); crag.update(g); walls.update(g, dt, me); piers.update(g, dt, me); slide.update(g, dt, me); } };
}
