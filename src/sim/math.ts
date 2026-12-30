import type { V3, Zone } from './types.ts';
export const DT = 1 / 60;
export const v = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
export const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const smooth = (u: number) => { const t = u < 0 ? 0 : u > 1 ? 1 : u; return t * t * (3 - 2 * t); };
export const smoothRange = (a: number, b: number, x: number) => smooth((x - a) / (b - a));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const hdist = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.z - b.z);
/** Yaw 0 faces -Z, matching three.js. */
export const yawOf = (x: number, z: number) => Math.atan2(-x, -z);
export const fwd = (yaw: number) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
export const angDiff = (a: number, b: number) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
export const turn = (a: number, b: number, max: number) => a + clamp(angDiff(b, a), -max, max);
export const inZone = (p: V3, z: Zone) => Math.abs(p.x - z.c.x) <= z.h.x && Math.abs(p.y - z.c.y) <= z.h.y && Math.abs(p.z - z.c.z) <= z.h.z;
/** Within a hazard's reach: in its zone and in none of its shelters. */
export const exposed = (p: V3, h: { zone: Zone; lee?: Zone[] }) => inZone(p, h.zone) && !h.lee?.some(l => inZone(p, l));
/** mulberry32: seeded, so every run replays exactly. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
