import { Group, type Object3D, type PointLight } from 'three/webgpu';
import type { PropSet, Tick } from './types.ts';
import { MINOS, SUMMIT } from '../../levels/lust/plan.ts';
import { minos, tail } from './lust/minos.ts';
import { book, funnel, halo, hall, seen as cut, spires, thunder, words } from './lust/place.ts';
import { flow, flung, gust, gusts, idle, queue, rain, river } from './lust/shades.ts';
import { gaze, restless } from './lust/watch.ts';
import { winds } from './lust/wind.ts';
import { memory } from './lust/memory.ts';
import { columns } from './lust/columns.ts';
import { shrouds } from './lust/shrouds.ts';
import { wreck } from './lust/pieces.ts';
import { ruin, stair, stone, teeth } from './lust/stone.ts';

/** How hard the storm turns. It stops, wholly, from the moment Dante stands on the summit until he falls. */
const seen: { o: Object3D; near: number; far: number }[] = [];
/** Draw a thing only while the player is within a stretch of the descent (by z). */
const within = (o: Object3D, near: number, far: number) => { seen.push({ o, near, far }); return o; };
/** Where each scene is set, so its shots show the right stretch. */
const SET: Record<string, number> = { 'lust-minos': -94, 'lust-judged': -114 }, CALM = ['lust-francesca', 'lust-book'], /** Of the scene of the book, as the props count its shots: they are blown away again. */ LAST = 9;
let pace = 1, light: PointLight | null = null, cloud: Object3D | null = null;
const storm: Tick = (time, dt, sim, scene) => {
  idle.value = time; gust.value = scene ? time : sim.time;
  const P = sim.player.p, z = scene ? SET[scene.id] ?? -216 : P.z;
  for (const q of seen) q.o.visible = z < q.near && z > q.far;
  // The hall's walls, and then the storm's own cloud, stand before the common cliffs, wholly.
  if (cloud) { let top = cloud; while (top.parent) top = top.parent; for (const c of top.children) if (c.userData.common && c.renderOrder > 0) c.visible = false; cloud = null; }
  const talk = scene?.id === 'lust-francesca' || scene?.id === 'lust-book'; // One lamp serves twice: the fires before Minos while Dante is in his hall, and later the cold light on the two who are always together.
  if (light) { const hall = z > -200, L = light; L.intensity = hall ? 1500 * (0.92 + 0.05 * Math.sin(time * 7) + 0.04 * Math.sin(time * 11.7 + 1)) : talk ? 9 : 0; L.distance = hall ? 56 : 7; L.color.setHex(hall ? 0xff8440 : 0xcfd8ff); if (hall) L.position.set(MINOS.x - SUMMIT.x, MINOS.y + 25.5 - SUMMIT.y, MINOS.z + 22 - SUMMIT.z); else L.position.set(-6.4, 4.2, -5); }
  cut.value += ((!scene && sim.sensing && sim.seenScenes.has('lust-book') ? 1 : 0) - cut.value) * (1 - Math.exp(-dt * 2.4));
  // It blows until the two have let go of it, and has fallen by the time they are down.
  const called = scene?.id === 'lust-francesca' && scene.shot < 3, calm = !!scene && CALM.includes(scene.id) && !called, last = scene?.id === 'lust-book' && scene.shot === LAST, fell = sim.seenScenes.has('lust-book');
  const up = P.y > SUMMIT.y - 1.5 && Math.hypot(P.x - SUMMIT.x, P.z - SUMMIT.z) < 14, hush = calm && !last && !(scene?.id === 'lust-francesca' && scene.shot === 3), want = last ? 2.6 : called ? 1 : calm || up && !fell ? 0 : fell ? 1.6 : 1;
  pace += (want - pace) * (1 - Math.exp(-dt * (want ? 1.6 : 1.1))); if (hush) pace = Math.min(pace, 0.02); flow.value += dt * pace; thunder(dt, calm);
};
/** Set dressing for this level. Keys are Prop.kind values, prefixed with the level id. */
const props: PropSet = {
  'lust-stone': r => { seen.length = 0; const g = stone(r); within(g.getObjectByName('grown')!, -150, -999); return g; }, 'lust-hall': r => { const h = hall(r); within(h.getObjectByName('inner')!, 99, -204); return h; }, 'lust-spires': r => { const g = new Group(), w = wreck(r); g.add(spires(r), w); g.userData.tick = w.userData.tick; return within(g, -150, -999); }, 'lust-stair': stair, 'lust-columns': columns, 'lust-shrouds': shrouds, 'lust-teeth': () => within(teeth(), -200, -999), 'lust-ruin': r => within(ruin(r), -200, -999), 'lust-gaze': () => within(gaze(), 99, -204), 'lust-restless': () => within(restless(), 99, -204), 'lust-tail': () => within(tail(), 99, -204), 'lust-minos': () => within(minos(), 99, -204), 'lust-queue': r => within(queue(r), 99, -181), 'lust-gusts': r => within(gusts(r), -176, -999), 'lust-flung': () => within(flung(), 99, -204), 'lust-winds': r => within(winds(r), -204, -999), 'lust-book': () => { const g = book(); g.add(words()); return g; }, 'lust-memory': memory, 'lust-halo': () => { const g = halo(); light = g.children[0] as PointLight; return g; },
  'lust-funnel': () => { const g = new Group(); cloud = g; g.add(funnel()); g.userData.tick = storm; return g; }, 'lust-rain': r => within(rain(r), -280, -999), 'lust-river': r => within(river(r), -176, -999),
};
export default props;
