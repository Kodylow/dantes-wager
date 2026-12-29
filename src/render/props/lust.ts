import { Group, type Object3D, type PointLight } from 'three/webgpu';
import type { PropSet, Tick } from './types.ts';
import { SCENES } from '../../story/index.ts';
import { SUMMIT } from '../../levels/lust/plan.ts';
import { minos, tail } from './lust/minos.ts';
import { book, funnel, halo, hall, seen as cut, spires, words } from './lust/place.ts';
import { bodies, flow, flung, gust, gusts, idle, queue, rain, river } from './lust/shades.ts';
import { gaze, restless } from './lust/watch.ts';
import { winds } from './lust/wind.ts';
import { ruin, stair, stone, teeth } from './lust/stone.ts';

/** How hard the storm turns. It stops, wholly, from the moment Dante stands on the summit until he falls. */
const seen: { o: Object3D; near: number; far: number }[] = [];
/** Draw a thing only while the player is within a stretch of the descent (by z). */
const within = (o: Object3D, near: number, far: number) => { seen.push({ o, near, far }); return o; };
/** Where each scene is set, so its shots show the right stretch. */
const SET: Record<string, number> = { 'lust-minos': -94, 'lust-judged': -114 }, CALM = ['lust-francesca', 'lust-book'];
let pace = 1, light: PointLight | null = null;
const storm: Tick = (time, dt, sim, scene) => {
  idle.value = time; gust.value = scene ? time : sim.time;
  const P = sim.player.p, z = scene ? SET[scene.id] ?? -216 : P.z, high = scene ? !['lust-storm', 'lust-semiramis', 'lust-judged'].includes(scene.id) : P.y > 22;
  for (const q of seen) q.o.visible = z < q.near && z > q.far; const near = z < -206; bodies.low.forEach((o, i) => o.visible = !high && (i > 2 || near)); bodies.high.forEach((o, i) => o.visible = high || i > 2 && !near);
  const talk = scene?.id === 'lust-francesca' || scene?.id === 'lust-book'; if (talk && (scene.id === 'lust-book' || scene.shot > 1)) bodies.high.slice(0, 3).forEach(o => o.visible = false); if (light) light.intensity = talk ? 9 : 0;
  cut.value += ((!scene && sim.sensing && sim.seenScenes.has('lust-book') ? 1 : 0) - cut.value) * (1 - Math.exp(-dt * 2.4));
  const calm = !!scene && CALM.includes(scene.id), last = scene?.id === 'lust-book' && scene.shot === SCENES['lust-book'].shots.length - 1, fell = sim.seenScenes.has('lust-book');
  const up = P.y > SUMMIT.y - 1.5 && Math.hypot(P.x - SUMMIT.x, P.z - SUMMIT.z) < 14, want = last ? 2.6 : calm || up && !fell ? 0 : fell ? 1.6 : 1;
  pace += (want - pace) * (1 - Math.exp(-dt * (want ? 1.6 : 1.1))); if (calm && !last) pace = Math.min(pace, 0.02); flow.value += dt * pace;
};
/** Set dressing for this level. Keys are Prop.kind values, prefixed with the level id. */
const props: PropSet = {
  'lust-stone': r => { seen.length = 0; return stone(r); }, 'lust-hall': r => { const h = hall(r); within(h.getObjectByName('inner')!, 99, -204); return h; }, 'lust-spires': spires, 'lust-stair': stair, 'lust-teeth': () => within(teeth(), -200, -999), 'lust-ruin': r => within(ruin(r), -200, -999), 'lust-gaze': () => within(gaze(), 99, -204), 'lust-restless': () => within(restless(), 99, -204), 'lust-tail': () => within(tail(), 99, -204), 'lust-minos': () => within(minos(), 99, -204), 'lust-queue': r => within(queue(r), 99, -181), 'lust-gusts': r => within(gusts(r), -176, -999), 'lust-flung': () => within(flung(), 99, -204), 'lust-winds': r => within(winds(r), -204, -999), 'lust-book': () => { const g = book(); g.add(words()); return g; }, 'lust-halo': () => { const g = halo(); light = g.children[0] as PointLight; return g; },
  'lust-funnel': () => { const g = new Group(); g.add(funnel()); g.userData.tick = storm; return g; }, 'lust-rain': r => within(rain(r), -280, -999), 'lust-river': r => within(river(r), -176, -999),
};
export default props;
