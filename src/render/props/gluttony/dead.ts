import { Many, type Skin } from '../../assets/crowd.ts';
/** Skin gone grey in the rain, with the filth of the third circle on it. */
const SODDEN: Skin = { light: 1.25, tint: 0xccd0b4, coat: [0x14140d, 0.42], rough: 0.4 };
/** Most lie on their faces. Some try to get up, and some turn: "one side they make a shelter for the other; oft turn themselves the wretched reprobates" (6.20-21). */
const HOW = ['shade/lie', 'shade/writhe', 'shade/lie', 'shade/crawl'], DEEP = [0.05, 0.07, 0.1, 0.2];
export interface Lying { x: number; y: number; z: number; yaw: number; s: number; pose: number }
/** The prone dead. `y` is where the filth comes to. Call `live` every frame. */
export const dead = (list: Lying[], shadow = false): Many => new Many(list.map((b, i) => ({ x: b.x, y: b.y - DEEP[b.pose], z: b.z, yaw: b.yaw, size: b.s, clip: HOW[b.pose], rate: b.pose === 3 ? 0.35 : 0.55 + (i * 0.37) % 0.4 })), { ...SODDEN, shadow, end: 105 });
