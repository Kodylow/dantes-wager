import type { Object3D } from 'three/webgpu';
import type { Enemy, Player } from '../sim/sim.ts';
import type { EnemyKind } from '../sim/types.ts';
import type { Pose } from '../story/types.ts';
import { Actor } from './body/actor.ts';
import { CAST } from './body/cast.ts';
import { Hound } from './body/hound.ts';
import { geryon, ulysses, vigna } from './body/odd.ts';

/** Every body on screen is a Rig. Animation is a pure function of sim state, so it can never change gameplay.
 *  Game code moves `root` (position, yaw) first, then calls player, enemy or pose once a frame. `root` must sit directly in the scene. */
export interface Rig { root: Object3D; player?(p: Player, dt: number): void; enemy?(e: Enemy, dt: number): void; pose(p: Pose, time: number): void }

export const makePlayer = (): Rig => new Actor(CAST.player());
/** Umbrae come in three makes, dealt in turn so that no group is of one pattern. The sim knows only the one kind. */
const UMBRAE = ['umbra', 'umbra-headsman', 'umbra-reaper']; let dealt = 0;
export const makeEnemy = (k: EnemyKind): Rig => k === 'hound' ? new Hound() : new Actor((CAST[k === 'umbra' ? UMBRAE[dealt++ % 3] : k] ?? CAST.umbra)());
const ODD: Record<string, () => Rig> = { geryon, vigna, ulysses, hound: () => new Hound() };
const ALIAS: Record<string, string> = { pier: 'vigna', 'pier della vigna': 'vigna', 'filippo argenti': 'argenti', satan: 'lucifer', dis: 'lucifer', angel: 'messenger', diomed: 'ulysses', player: 'dante' };
/** Everyone the cutscenes can call for. */
export const FIGURES = [...Object.keys(CAST).filter(k => k !== 'player'), ...Object.keys(ODD)];
/** Cutscene cast by name. Unknown names give a hooded shade.
 *  Origin is the ground under the feet, except lucifer, whose origin is the ice at his breast. Rough heights in metres: minos 4.9, charon 2.4, plutus 3.6, malacoda 2.9, antaeus 12.5, lucifer 20 above the ice, geryon 12 long. */
export const makeFigure = (who: string): Rig => { const id = who.toLowerCase(), n = ALIAS[id] ?? id; return ODD[n]?.() ?? new Actor((n !== 'player' && CAST[n] || CAST.shade)()); };
