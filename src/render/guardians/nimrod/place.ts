import { Group } from 'three/webgpu';
import type { Sim } from '../../../sim/sim.ts';
import type { Nimrod } from '../../../sim/guardians/nimrod.ts';
import type { NimrodPart } from '../nimrod.ts';
import { Court } from './place-court.ts';
import { Spray } from './place-spray.ts';
import { Ruin } from './place-ruin.ts';
import { Shafts } from './place-shafts.ts';
import { Walls } from './place-walls.ts';
import { Tower } from './place-tower.ts';
import { kiln, now } from './place-stuff.ts';

/** Court, shafts, tower and ruin. Everything heavy flies on the graphics card; here only clocks and a few numbers for each stone are kept. */
export function nimrodPlace(g: Nimrod, sim: Sim): NimrodPart {
  const root = new Group(), spray = new Spray(), court = new Court(), tower = new Tower(), shafts = new Shafts(), ruin = new Ruin(), walls = new Walls(g, sim); let time = 0; root.add(court.root, walls.root, tower.root, shafts.root, ruin.root, spray.root);
  return {
    root,
    update(_s, dt) { time += dt; now.value = time; spray.update(time); court.update(g, dt); tower.update(g, dt, spray); shafts.update(g, dt); ruin.update(g); kiln.value = (g.phase === 'babel' || g.phase === 'horn' ? g.tower : 0) * (1 - g.ruin); },
    event(e) { court.event(e, g, spray); tower.event(e, spray); shafts.event(e, g, spray); },
  };
}
