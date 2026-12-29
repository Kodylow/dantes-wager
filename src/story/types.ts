import type { V3 } from '../sim/types.ts';
/** `fallen` lies face down and stays down; `wake` lies the same and pushes himself up on his forearms. */
export type Pose = 'stand' | 'kneel' | 'weep' | 'point' | 'reach' | 'fallen' | 'wake' | 'sit' | 'embrace' | 'frozen';
export interface Cast { who: string; p: V3; yaw: number; pose?: Pose; to?: V3 }
/** `ref` = [canto, first line, last line] in content/poem/longfellow.json: the text must appear there verbatim (a test enforces it).
 *  A line without `ref` is our own writing and must set `ours`.
 *  `plain` is what the screen shows while the Italian is spoken: our own plain English for the same verses, copied from no translator. Older lines have theirs in plain.json. */
export interface Line { who: string; text: string; ref?: [number, number, number]; ours?: true; plain?: string }
export interface Shot { dur: number; from: V3; to?: V3; look: V3; lookTo?: V3; fov?: number; line?: Line; cast?: Cast[] }
export interface Choice { prompt: string; options: { id: string; text: string; ire: number; note: string }[] }
/** `teach`: what the scene should leave the player understanding, and where that reading comes from. */
export interface Scene { id: string; canto: string; teach: { point: string; source: string }; shots: Shot[]; choice?: Choice }
