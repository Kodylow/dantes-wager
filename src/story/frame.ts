import type { Line, Shot } from './types.ts';
import type { V3 } from '../sim/types.ts';
import { v } from '../sim/math.ts';

type View = Pick<Shot, 'from' | 'to' | 'look' | 'lookTo' | 'fov'>;
/** How a head is framed. `h`: its share of the picture's height (0.3 is a close-up, 0.12 from the waist). `x`, `y`: where its middle lies in the picture, -1 to 1. `up`: metres the lens stands over it. `push`: how much nearer the lens is at the end. `swing`: degrees it goes round him meanwhile. `to`: where the head is at the end. */
export interface Face { h?: number; fov?: number; x?: number; y?: number; up?: number; push?: number; swing?: number; to?: V3 }
/** A lens on a head, from `az` degrees round it: 0 stands south of him (+z), 90 east (+x). A long lens far off, as a portrait is taken, and never a wide one near. */
export function face(head: V3, az: number, o: Face = {}): View {
  const { h = 0.3, fov = 20, x = 0, y = 0.16, up = 0, push = 0.06, swing = 0, to = head } = o, t = Math.tan(fov * Math.PI / 360), far = 0.24 / (2 * h * t);
  const at = (p: V3, a: number, d: number) => { a *= Math.PI / 180; const s = Math.sin(a), c = Math.cos(a), eye = v(p.x + s * d, p.y + up, p.z + c * d), side = x * t * d * 16 / 9; return { eye, look: v(p.x - c * side, p.y - y * t * d, p.z + s * side) }; };
  const a = at(head, az, far), b = at(to, az + swing, far * (1 - push)); return { from: a.eye, to: b.eye, look: a.look, lookTo: b.look, fov };
}
/** Which way `b` lies from `a`, in the degrees that `face` counts by: a lens 25 to 40 off it sees whoever at `a` looks at `b`, and the same side of the two must be kept for both. */
export const toward = (a: V3, b: V3) => Math.atan2(b.x - a.x, b.z - a.z) * 180 / Math.PI;
/** One line said over several pictures: the first begins it, and the rest run on under it. */
export const over = (line: Line, ...shots: Shot[]): Shot[] => shots.map((s, i) => i ? { ...s, on: true } : { ...s, line });
/** The same act seen in several pictures. `then` is written once, in the act's own time from 0 to 1, and cut to the part each picture shows. */
export const part = <T extends { at: number; by?: number }>(from: number, to: number, acts: T[]): T[] => acts.filter(a => a.at < to && (a.by ?? a.at) >= from).map(a => ({ ...a, at: (a.at - from) / (to - from), ...(a.by === undefined ? {} : { by: (a.by - from) / (to - from) }) }));
