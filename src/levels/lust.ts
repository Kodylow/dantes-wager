/** NEEDS, for the roll-out of real assets: a colossal seated king, forty metres, sculpted, with a crown and no face shown; a great scaled tail;
 *  naked bodies borne on wind, three poses near and one far; hall columns 60 m; court slabs and stelae; standing stones 3.5 m; worn ashlar and climbing holds;
 *  wind-scoured black rock; curved horns of rock 15 m; an open book; Francesca and Paolo, seen from behind, in moving cloth. */
import type { Mood } from '../sim/types.ts';
import { at, level } from './kit.ts';
import { MINOS, Plan, SUMMIT } from './lust/plan.ts';
import { stair } from './lust/stair.ts';
import { court } from './lust/court.ts';
import { rim } from './lust/rim.ts';
import { tower } from './lust/tower.ts';
import { silence } from './lust/silence.ts';
import { HERE, RUNS, stands } from './springs.ts';
/** One light: a cold, bruised violet from far off. "A place mute of all light" (5.28). */
const STORM: Mood = { sky: 0x07080d, fog: 0x10151f, fogDensity: 0.008, key: 0xdbe6ff, keyDir: at(-0.62, 0.5, 0.45), ambient: 0x46505f, accent: 0xa8481c, weather: 'storm', sun: 5.2 };
const p = new Plan(); stair(p); court(p); tower(p, rim(p)); silence(p);
// The level draws its own merged stone, in src/render/props/lust/stone.ts.
for (const s of p.k.solids) s.hidden = true;
p.k.solids.push(...stands('lust')); p.k.prop('braziers:lust', 0, 0, 0);
const place = (kind: string, q: { x: number; y: number; z: number }) => p.k.prop(kind, q.x, q.y, q.z);
for (const kind of ['lust-stone', 'lust-teeth', 'lust-ruin', 'lust-stair', 'lust-gaze', 'lust-restless', 'lust-flung', 'lust-hall', 'lust-spires', 'lust-tail', 'lust-queue', 'lust-river', 'lust-winds', 'lust-columns', 'lust-shrouds', 'lust-gusts', 'lust-funnel', 'lust-rain']) p.k.prop(kind, 0, 0, 0);
place('lust-minos', MINOS); place('lust-halo', SUMMIT); place('lust-memory', { x: SUMMIT.x, y: -400, z: SUMMIT.z }); /* As ROOM in src/story/lust/summit.ts. */ place('lust-book', { x: SUMMIT.x - 1.4, y: SUMMIT.y, z: SUMMIT.z - 4.6 });
export default level(p.k, { id: 'lust', heavy: [{ c: at(2, -30, -156), h: at(24, 18, 22) }], title: 'The Infernal Hurricane', canto: 'Canto V', mood: STORM, spawn: at(0, 0, 7), yaw: 0, killY: -76, springs: HERE.lust, water: RUNS.lust, winds: p.winds, leaps: p.leaps, strikes: p.strikes, enemies: p.enemies, triggers: p.triggers });
