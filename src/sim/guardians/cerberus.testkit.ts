import { vi } from 'vitest';
import { DT } from '../math.ts';
import { NO_INPUT, type Input, type Level, type V3 } from '../types.ts';
import ARENA, { ruins } from './arenas/cerberus.ts';
import { local, toward } from './base.ts';
import { type Cerberus, type Sense } from './cerberus.ts';
import { GuardedSim } from './index.ts';

/** Shared by Cerberus's test files. They are separate so that they run side by side. */
vi.setConfig({ testTimeout: 60000 }); // whole fights, on machines busy with other work
export const at = (x: number, y: number, z: number): V3 => ({ x, y, z });
/** As the Gluttony level places him: a sunk basilica, columns, a gallery along one side. */
export const BASILICA = ruins(52, 56, -6, [[-10, -14, 2, 2], [10, -14, 2, 2], [-10, 0, 2, 2], [10, 0, 2, 2], [-10, 14, 2, 2], [10, 14, 2, 2]], [at(-18, -6, 10), at(18, -6, -10), at(-16, -6, -20), at(15, -6, 20)], k => k.slab(-23, -1, 0, 6, 56, 1, { skin: 'masonry' }));
export const him = (s: GuardedSim) => s.guardians.all[0] as Cerberus;
export const head = (g: Cerberus, sense: Sense) => g.heads.find(q => q.sense === sense)!;
/** Awake and standing, with the player where we want them. */
export function met(level: Level = ARENA, seed = 1) { const s = new GuardedSim(level, seed), g = him(s); while (g.state !== 'hunt' && s.time < 20) s.step(g.state === 'sleep' ? toward(s.player.p, at(0, 0, 0)) : NO_INPUT); return { s, g }; }
export const put = (s: GuardedSim, p: V3) => { s.player.p = { ...p }; s.player.vel = at(0, 0, 0); s.player.state = 'ground'; s.player.climb = null; s.player.move = null; };
/** Skip to the last head. */
export function lastHead(sense: Sense, level: Level = ARENA) { const m = met(level); for (const q of m.g.heads) if (q.sense !== sense) { q.fed = true; q.state = 'quiet'; } m.g.state = 'stalk'; m.g.t = 0; return m; }
export const run = (s: GuardedSim, secs: number, f: (s: GuardedSim) => Input = () => NO_INPUT, each?: () => void) => { for (let t = 0; t < secs; t += DT) { s.step(f(s)); each?.(); } };
export const offset = (g: Cerberus, p: V3) => local(at(0, 0, 0), -g.yaw, p.x - g.p.x, p.y - g.p.y, p.z - g.p.z);
