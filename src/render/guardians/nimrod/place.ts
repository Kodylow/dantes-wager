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
import { kiln, man, now } from './place-stuff.ts';

/** Court, shafts, tower and ruin. Everything heavy flies on the graphics card; here only clocks and a few numbers for each stone are kept. */
export function nimrodPlace(g: Nimrod, sim: Sim): NimrodPart {
  const root = new Group(), spray = new Spray(), court = new Court(), tower = new Tower(), shafts = new Shafts(), ruin = new Ruin(), walls = new Walls(g, sim); let time = 0; root.add(court.root, walls.root, tower.root, shafts.root, ruin.root, spray.root);
  return {
    root,
    update(s, dt) { time += dt; now.value = time; (man.value as { set(x: number, y: number, z: number): void }).set(s.player.p.x, s.player.p.y + 1, s.player.p.z); spray.update(time); court.update(g, dt); tower.update(g, dt, spray, g.mine(s.player.p)); shafts.update(g, dt); ruin.update(g); kiln.value = g.tower * (1 - g.ruin); },
    event(e) { court.event(e, g, spray); tower.event(e, spray); shafts.event(e, g, spray); },
  };
}
