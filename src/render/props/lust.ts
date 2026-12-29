import { Group, type Object3D } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { PropSet } from './types.ts';
import { SCENES } from '../../story/index.ts';
import { SUMMIT } from '../../levels/lust/plan.ts';
import { minos, tail } from './lust/minos.ts';
import { book, funnel, hall, spires } from './lust/place.ts';
import { flow, gust, gusts, idle, queue, river } from './lust/shades.ts';
import { stone } from './lust/stone.ts';

/** How hard the storm turns. It stops, wholly, from the moment Dante stands on the summit until he falls. */
const seen: { o: Object3D; near: number; far: number }[] = [];
/** Draw a thing only while the player is within a stretch of the descent (by z). */
const within = (o: Object3D, near: number, far: number) => { seen.push({ o, near, far }); return o; };
let pace = 1, since = 0;
function storm(time: number, dt: number, sim?: Sim) {
  const z = !sim?.cutscene ? sim?.player.p.z : sim.cutscene === 'lust-minos' ? -94 : -216;
  if (z !== undefined) for (const q of seen) q.o.visible = z < q.near && z > q.far;
  idle.value = time; gust.value = sim ? sim.time : time;
  const fell = !!sim?.seenScenes.has('lust-book'), talk = sim?.cutscene?.startsWith('lust-') ? sim.cutscene : ''; since = talk === 'lust-book' ? since + dt : 0;
  const shots = SCENES['lust-book'].shots, returns = shots.slice(0, -1).reduce((s, q) => s + q.dur, 0);
  const up = !!sim && sim.player.p.y > SUMMIT.y - 1.5 && Math.hypot(sim.player.p.x - SUMMIT.x, sim.player.p.z - SUMMIT.z) < 14;
  const want = talk === 'lust-book' && since > returns ? 2.6 : talk === 'lust-francesca' || talk === 'lust-book' || talk === 'lust-again' || up && !fell ? 0 : fell ? 1.6 : 1;
  pace += (want - pace) * (1 - Math.exp(-dt * (want ? 1.6 : 1.1))); if (talk && !want) pace = Math.min(pace, 0.02); flow.value += dt * pace;
}
/** Set dressing for this level. Keys are Prop.kind values, prefixed with the level id. */
const props: PropSet = {
  'lust-stone': r => { seen.length = 0; return stone(r); }, 'lust-hall': r => { const h = hall(r); within(h.getObjectByName('inner')!, 99, -214); return h; }, 'lust-spires': spires, 'lust-tail': () => within(tail(), 99, -214), 'lust-minos': () => within(minos(), 99, -214), 'lust-queue': r => within(queue(r), 99, -181), 'lust-gusts': r => within(gusts(r), -176, -999), 'lust-book': book,
  'lust-funnel': () => { const g = new Group(); g.add(funnel()); g.userData.tick = storm; return g; }, 'lust-river': r => within(river(r), -176, -999),
};
export default props;
