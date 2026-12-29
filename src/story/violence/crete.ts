import type { V3 } from '../../sim/types.ts';
import type { Line, Shot } from '../types.ts';
import { P, Y } from '../../levels/violence/places.ts';
/** The Old Man of Crete (14.94-120). Told beside the stream, and played far outside the level in the hollow of Mount Ida (render/props/violence/crete.ts): keep shot order in step there. */
export const IDA: V3 = { x: 900, y: 0, z: -400 };
const at = (x: number, y: number, z: number): V3 => ({ x: IDA.x + x, y: IDA.y + y, z: IDA.z + z });
const b = (x: number, y: number, z: number): V3 => ({ x: P.brook + x, y: Y.dike + y, z: -408 + z });
const say = (c: number, a: number, e: number, text: string): Line => ({ who: 'virgil', text, ref: [c, a, e] });
export const crete: Shot[] = [
  { dur: 6, from: b(7.4, 1.9, 5.4), to: b(6.6, 1.8, 4.8), look: b(1.4, 0.7, -2), fov: 44, line: say(14, 94, 95, 'In the mid-sea there sits a wasted land'), cast: [{ who: 'dante', p: b(3, 0, 0), yaw: 0.9 }, { who: 'virgil', p: b(3.4, 0, -2.2), yaw: 1.2, pose: 'point' }] },
  { dur: 7.5, from: at(9, 0.9, 12.5), to: at(6.5, 1.1, 11.2), look: at(0, 5.6, 0), fov: 58, line: say(14, 103, 104, 'A grand old man stands in the mount erect,\nWho holds his shoulders turned tow’rds Damietta'), cast: [], film: { cut: 'dip', exact: true, path: 'line', beats: [{ at: 0.05, sound: { name: 'g_earth', p: at(0, 4, 0), db: -2 } }] } },
  { dur: 7, from: at(-5.4, 6.4, 5.8), to: at(-3.9, 10.6, 5.2), look: at(0, 7.4, 0), lookTo: at(0, 10.3, 0), fov: 46, line: say(14, 106, 107, 'His head is fashioned of refined gold,\nAnd of pure silver are the arms and breast;'), cast: [], film: { exact: true, path: 'line' } },
  { dur: 7, from: at(5.6, 4.6, 4.6), to: at(4.2, 0.9, 3.9), look: at(0, 4.4, 0), lookTo: at(0.5, 0.9, -0.1), fov: 48, line: say(14, 109, 110, 'From that point downward all is chosen iron,\nSave that the right foot is of kiln-baked clay,'), cast: [], film: { exact: true, path: 'line' } },
  { dur: 7, from: at(-3.4, 5.2, 4.2), to: at(-2.6, 7.4, 3.7), look: at(-0.2, 5.8, 0.4), lookTo: at(0, 7.7, 0.4), fov: 40, line: say(14, 112, 113, 'Each part, except the gold, is by a fissure\nAsunder cleft, that dripping is with tears,'), cast: [], film: { exact: true, path: 'line' } },
  { dur: 7, from: at(10.6, 1.3, 5.4), to: at(11, 0.7, 4.4), look: at(3, 3.4, 0), lookTo: at(7.2, -1.2, -0.6), fov: 56, line: say(14, 114, 115, 'Which gathered together perforate that cavern.\nFrom rock to rock they fall into this valley;'), cast: [], film: { exact: true, path: 'line' } },
  { dur: 7, from: b(6.4, 2.4, 7.6), to: b(6.9, 2.9, 8.4), look: b(0, 0, -8), fov: 46, line: say(14, 116, 118, 'Acheron, Styx, and Phlegethon they form;\nThen downward go along this narrow sluice'), cast: [{ who: 'dante', p: b(3, 0, 0), yaw: 0.6, pose: 'kneel' }, { who: 'virgil', p: b(3.4, 0, -2.2), yaw: 0.4 }], film: { cut: 'dip' } },
];
