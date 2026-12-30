import type { Sim } from './sim.ts';
import type { Leap, V3, Zone } from './types.ts';
import { fwd } from './math.ts';
import { T } from './tuning.ts';

/** What the ground under him offers: read by whatever shows him where and when he can leap. Pure, and changes nothing. */
const inside = (p: V3, z: Zone, more = 0) => Math.abs(p.x - z.c.x) <= z.h.x + more && Math.abs(p.y - z.c.y) <= z.h.y && Math.abs(p.z - z.c.z) <= z.h.z + more;
/** How far off the line to the landing he may look or lean, as a cosine, and still mean it: nobody dives backwards. Nearer than `near` metres on the flat the landing is under him, and any way will do. */
export const FAITH = { cone: -0.1, near: 2.5, /** Outside the place itself he has to face the leap, or a step down beside it would take him over. */ sure: 0.5 } as const;

/** The way out over the edge. */ export const outward = (l: Leap) => l.by ?? l.to;
/** The leap of faith that a press of jump would make from `p`, going or else looking along `d`. Of two, the one he faces most. `more`: metres round the zone that still count. */
export function faith(leaps: readonly Leap[], p: V3, d: { x: number; z: number }, more = 0): Leap | null {
  let best: Leap | null = null, most: number = more ? FAITH.sure : FAITH.cone;
  for (const l of leaps) if (inside(p, l.zone, more)) { const o = outward(l), x = o.x - p.x, z = o.z - p.z, r = Math.hypot(x, z), k = r < FAITH.near ? 1 : (x * d.x + z * d.z) / r; if (k > most) { most = k; best = l; } }
  return best;
}
/** The leap he is coming up to, within `far` metres of its zone and facing it, and how far off it is. */
export function reached(leaps: readonly Leap[], p: V3, d: { x: number; z: number }, far: number): { leap: Leap; d: number } | null {
  let best: { leap: Leap; d: number } | null = null;
  for (const l of leaps) { const { c, h } = l.zone; if (Math.abs(p.y - c.y) > h.y + 0.5) continue; const x = Math.max(0, Math.abs(p.x - c.x) - h.x), z = Math.max(0, Math.abs(p.z - c.z) - h.z), at = Math.hypot(x, z); if (at < (best?.d ?? far) && ((c.x - p.x) * d.x + (c.z - p.z) * d.z > 0 || at < 0.7)) best = { leap: l, d: at }; }
  return best;
}
/** Which way he means to go: the stick, or else where he looks. */
export const meant = (s: Sim, dx = 0, dz = 0) => dx || dz ? { x: dx, z: dz } : fwd(s.player.yaw);

/** The last place to stand before the drop: from the middle of the zone towards the landing, the edge of the ground. Null if the zone has no ground in it. */
export function brink(ground: (x: number, z: number, y: number) => { y: number } | null | undefined, l: Leap): { p: V3; dir: { x: number; z: number } } | null {
  const { c, h } = l.zone; let from: V3 | null = null, near = Infinity;
  const at = (x: number, z: number) => { const g = ground(x, z, c.y + h.y); return g && g.y >= c.y - h.y ? g.y : null; };
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const x = c.x + h.x * i / 4.2, z = c.z + h.z * j / 4.2, y = at(x, z), d = Math.hypot(i, j); if (y !== null && d < near) { near = d; from = { x, y, z }; } }
  if (!from) return null; const o = outward(l), dx = o.x - from.x, dz = o.z - from.z, r = Math.hypot(dx, dz) || 1, dir = { x: dx / r, z: dz / r }; let p = from;
  for (let d = 0.2; d < Math.min(r, 14); d += 0.2) { const x = from.x + dir.x * d, z = from.z + dir.z * d, g = ground(x, z, p.y + 0.6); if (!g || g.y < p.y - 0.9) break; p = { x, y: g.y, z }; }
  return { p, dir };
}

/** Where the fall is at `u`, 0 to 1. `bend`: how much sooner he is out from the wall than down it. 1: evenly. */
export const falling = (a: V3, b: V3, u: number, bend = 1, by?: V3): V3 => {
  if (by) { const out = 1 - (1 - Math.min(1, u / 0.5)) ** 2, k = Math.max(0, (u - 0.7) / 0.3), back = k * k * (3 - 2 * k), y = falling(a, b, u).y; return { x: (a.x + (by.x - a.x) * out) * (1 - back) + b.x * back, y, z: (a.z + (by.z - a.z) * out) * (1 - back) + b.z * back }; }
  const w = 1 - (1 - u) ** bend; return { x: a.x + (b.x - a.x) * w, z: a.z + (b.z - a.z) * w, y: a.y + (b.y - a.y) * u * u + Math.sin(Math.min(1, u * 1.6) * Math.PI) * 1.1 * (1 - u) };
};
/** The straightest fall that goes through nothing on its way, or else the one that goes through least. */
export function clearFall(blocked: (p: V3) => boolean, a: V3, b: V3): number {
  let best = 1, least = Infinity; for (const bend of [1, 1.4, 1.9, 2.6, 3.6]) { let hits = 0; for (let i = 2; i < 38; i++) if (blocked(falling(a, b, i / 40, bend))) hits++; if (hits < least) { least = hits; best = bend; } if (!hits) break; } return best;
}

/** The leap of faith he would make if jump were pressed now. What lights the brink, leans him over it and shows the key all ask this. */
export const offered = (s: Sim): Leap | null => s.player.state === 'ground' && s.brink?.ready ? s.brink.leap : null;

/** Where the sure leap across a gap would set him down, if he stands before one and looks over it: the same question that `assist` asks when he goes. Null where he would not be carried. */
export function across(s: Sim): V3 | null {
  const P = s.player; if (s.cutscene || P.state !== 'ground' || !s.can('jump') || !s.can('assist')) return null; const f = fwd(P.yaw), ahead = s.world.ground(P.p.x + f.x * 1.7, P.p.z + f.z * 1.7, P.p.y + T.step, 0.05); if (ahead && ahead.y > P.p.y - 0.9) return null;
  const g = s.gravity, far = 1 / Math.sqrt(g), v = T.jumpV, G = T.gravity * g, rise = v * v / (2 * T.gravity);
  return s.landing(f.x, f.z, { min: T.leapMin, max: T.leapMax * far, up: T.leapUp + rise * (1 / g - 1) * 0.8, down: T.leapDown, cone: T.leapCone, ideal: 4 * far, time: dy => (v + Math.sqrt(Math.max(0, v * v - 2 * G * dy))) / G })?.to ?? null;
}
