import type { Act, Line, Shot } from './types.ts';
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
export const over = <T extends Shot>(line: Line, ...shots: T[]): T[] => shots.map((s, i) => i ? { ...s, on: true } : { ...s, line });
/** The same act seen in several pictures. `then` is written once, in the act's own time from 0 to 1, and cut to the part each picture shows. */
export const part = <T extends { at: number; by?: number }>(from: number, to: number, acts: T[]): T[] => acts.filter(a => a.at < to && (a.by ?? a.at) >= from).map(a => ({ ...a, at: (a.at - from) / (to - from), ...(a.by === undefined ? {} : { by: (a.by - from) / (to - from) }) }));
/** A lamp beyond the lens, for eyes that would lie in the dark: the cold of the storm, or a fire's colour. */
export const lit = (p: V3, colour = 0xcdd8ff, power = 4) => ({ at: 0, glow: { p, colour, power, radius: 6, secs: 40 } });
export const brow = (p: V3): V3 => v(p.x, p.y + 1.62, p.z);
/** His face, or Virgil's, as he looks at `to`. `side`: how far round the lens stands from that. `low`: he kneels or sits. `then`: what he does meanwhile. */
export const looks = (who: 'dante' | 'virgil', p: V3, yaw: number, to: V3, side: number, dur: number, o: { h?: number; colour?: number; power?: number; push?: number; then?: Act[]; low?: 'kneel' | 'sit' } = {}): Shot => {
  const az = toward(p, to) + side, a = az * Math.PI / 180, e = o.low ? v(p.x, p.y + (o.low === 'sit' ? 0.9 : 1.07), p.z) : brow(p); return { dur, ...face(e, az, { h: o.h ?? 0.32, fov: 19, push: o.push ?? 0.08 }), cast: [{ who, p, yaw, eyes: to, ...(o.low ? { pose: o.low } : {}), ...(o.then ? { then: o.then } : {}) }], film: { focus: who, beats: [lit(v(e.x + Math.sin(a) * 2.6 + 0.5, e.y + 0.7, e.z + Math.cos(a) * 2.6), o.colour, o.power)] } };
};
/** The pictures of one act, so that the dressing counts them all as shot `n`, a part of it each. */
export const act = <T extends Shot>(n: number, ...shots: T[]): T[] => { const all = shots.reduce((t, s) => t + s.dur, 0); let t = 0; return shots.map(s => ({ ...s, cue: [n + t / all * 0.99, n + (t += s.dur) / all * 0.99] })); };
/** What is cut in beside shot `n` of a scene, under the same words: pictures before it, pictures after it, and what changes in its own. Where its beats keep time with the dressing, it keeps the whole of its act and the others see the act stand still. */
export interface CutIn { first?: Shot[]; own?: Partial<Shot>; then?: Shot[] }
export const cutIn = (shots: Shot[], plan: Record<number, CutIn>): Shot[] => shots.flatMap((s, n) => {
  const { line, ...picture } = s, { first = [], own = {}, then = [] } = plan[n] ?? {}, main: Shot = { ...picture, ...own }, timed = !!s.film?.beats?.length;
  const all: Shot[] = timed ? [...first.map((x): Shot => ({ ...x, cue: [n, n + 1e-4] })), { ...main, cue: [n, n + 0.9999] }, ...then.map((x): Shot => ({ ...x, cue: [n + 0.9998, n + 0.9999] }))] : act(n, ...first, main, ...then);
  return line ? over(line, ...all) : all;
});
/** Words with no picture: said over play. */
export const heard = (...l: Line[]): Shot[] => l.map(line => ({ dur: 1, from: v(0, 0, 0), look: v(0, 0, -1), line }));
