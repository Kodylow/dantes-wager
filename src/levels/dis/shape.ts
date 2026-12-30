/** The measured shape of Dis, shared by collision (src/levels/dis.ts) and by the sculpture (src/render/props/dis).
 *  Written in the space the player starts in: the ice is y = 0, Lucifer faces +Z, and his hip joint is the centre of the earth. */
import type { V3 } from '../../sim/types.ts';
import { clamp, lerp, v } from '../../sim/math.ts';

/** Height of the centre, "the point to which things heavy draw from every side" (34.110-111). */
export const CENTRE = -84;
/** Front plane of the haunch, where the world turns. */
export const HAUNCH_Z = 29;

const curve = (pts: number[][], y: number, k: number) => {
  if (y >= pts[0][0]) return pts[0][k];
  for (let i = 1; i < pts.length; i++) if (y >= pts[i][0]) { const u = (y - pts[i][0]) / (pts[i - 1][0] - pts[i][0]), e = u * u * (3 - 2 * u); return lerp(pts[i][k], pts[i - 1][k], e); }
  return pts[pts.length - 1][k];
};
/** [y, half width, half depth] of the trunk, from the collar to the hip. */
const TRUNK = [[46, 40, 17], [38, 48, 22], [20, 48, 26], [0, 44, 27], [-24, 39, 25], [-50, 35, 23], [-70, 37, 25], [CENTRE, 39, 27.5]];
export const trunk = (y: number) => ({ a: curve(TRUNK, y, 1), b: curve(TRUNK, y, 2) });
/** Radius of a superellipse section in direction `t`: squarer than an ellipse, as a trunk is. */
export const section = (a: number, b: number, t: number, n = 3.6) => { const c = Math.abs(Math.cos(t)) / a, s = Math.abs(Math.sin(t)) / b; return (c ** n + s ** n) ** (-1 / n); };

/** Arm laid along the ice: hand, wrist, forearm, elbow, upper arm, shoulder. Points on its walkable crest, `w` its half width. */
export const ARM: { p: V3; w: number }[] = [
  { p: v(-30, 7, 164), w: 9 }, { p: v(-34, 9, 146), w: 7 }, { p: v(-43, 11, 118), w: 8.5 }, { p: v(-56, 15, 84), w: 10 }, { p: v(-62, 17, 66), w: 11 },
  { p: v(-60, 22.5, 51), w: 10.5 }, { p: v(-55, 31, 29), w: 12 }, { p: v(-50, 40, 8), w: 15 },
];
export const armAt = (u: number) => { const k = clamp(u, 0, 0.9999) * (ARM.length - 1), i = Math.floor(k), f = k - i, a = ARM[i], b = ARM[i + 1]; return { p: v(lerp(a.p.x, b.p.x, f), lerp(a.p.y, b.p.y, f), lerp(a.p.z, b.p.z, f)), w: lerp(a.w, b.w, f) }; };

/** The tomb: a shaft gnawed by the stream, from the cavern floor up to the round opening. */
export const TOMB = { x: 128, z: 48, foot: -44, lip: 72 };
export const tombR = (y: number) => { const u = clamp((y - TOMB.foot) / (TOMB.lip - TOMB.foot), 0, 1); return u < 0.68 ? 27 + Math.sin(u * 9) * 1.5 : lerp(27, 10, ((u - 0.68) / 0.32) ** 1.5); };

/** True when the player stands in the southern hemisphere, where up is the other way. Between x = ±9 at the centre itself, only the story can tell. */
export const beyond = (p: V3) => p.x > 60 || p.y < -4 && p.x > 9;

/** Where the cave floor has fallen in, behind his legs: from x to x, in the southern half. */
export const CHASM: [number, number] = [-30, 18];
