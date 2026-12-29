import type { Mood } from '../sim/types.ts';
import { at, level } from './kit.ts';
import { Plan } from './lust/plan.ts';
import { stair } from './lust/stair.ts';
import { court } from './lust/court.ts';
import { rim } from './lust/rim.ts';
import { tower } from './lust/tower.ts';
import { silence } from './lust/silence.ts';
/** One light: a cold, bruised violet from far off. "A place mute of all light" (5.28). */
const STORM: Mood = { sky: 0x0d0a16, fog: 0x1b1528, fogDensity: 0.0075, key: 0xa79ae0, keyDir: at(-0.55, 0.62, 0.45), ambient: 0x4b4468, accent: 0x1c1420, weather: 'storm' };
const p = new Plan(); stair(p); court(p); tower(p, rim(p)); silence(p);
export default level(p.k, { id: 'lust', title: 'The Infernal Hurricane', canto: 'Canto V', mood: STORM, spawn: at(0, 0, 7), yaw: 0, killY: -76, winds: p.winds, leaps: p.leaps, strikes: p.strikes, enemies: p.enemies, triggers: p.triggers });
