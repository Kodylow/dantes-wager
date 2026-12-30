import type { V3 } from '../../types.ts';
import { clamp, lerp, v } from '../../math.ts';
export { box, round } from '../minos/plan.ts';

/** Every measure of Cerberus's fight, metres and seconds, shared by the sim and the picture. In his own frame: he faces +Z, from where Dante comes; the field he lies under is y 0.
 *  First he is the ground: a hill, and three necks that come up out of it far apart. Then he gets up, and what was the field hangs from his sides. */
export const M = {
  /** The field: as far as a man may walk, and where the fighting is. */ field: { r: 44, c: v(0, 0, 26), half: 25, deep: 17 }, hill: { c: v(0, 0, -16), r: 13, h: 8.5 },
  /** Necks: how thick, how long, how long the skull is, and how high a head hangs when it is only looking. */ neck: { r: 1.9, l: 34, skull: 7.5, high: 15 },
  /** Out of the ground, and on his shoulders once he stands. */ roots: [v(-22, -1, 1), v(0, -1, 5), v(22, -1, 1)], shoulders: [v(-6.5, 27, 1), v(0, 28, 3), v(6.5, 27, 1)],
  /** On his feet: how high his back is, and the flat of it. */ back: { y: 29, c: v(0, 29, -9), w: 7.5, l: 8, /** His spine goes on as far as this, where the chain comes over his rump. */ rump: -39 },
  /** "The great worm" (6.22): behind he is a snake. */ tail: { root: v(0, 26.5, -40), l: 60, r: 1.7 },
  /** The gullet of the middle head, laid out straight under everything: in at z 0, down towards -Z. */ throat: { y: -44, w: 3.4, h: 6.4, l: 62, from: -50, /** Where the other two bite through. */ bites: [-37, -24, -11] },
  /** Hercules' chain, from the kennel behind him up to his collar. */ chain: { n: 10, z0: -118, z1: -43, y0: 9, y1: 27.8, w: 1.9, l: 2.95 },
} as const;
export const HEADS = [0, 1, 2] as const;
/** The links that lie flat. Those between them stand on edge, and he goes through them. */
export const LINKS: V3[] = Array.from({ length: M.chain.n }, (_, i) => { const u = i / (M.chain.n - 1); return v(0.7 * Math.sin(i * 1.9), lerp(M.chain.y0, M.chain.y1, u) - 1.75 * Math.sin(u * Math.PI), lerp(M.chain.z0, M.chain.z1, u)); });
export const linkOf = (p: V3) => { let b = -1, d = 4.6; LINKS.forEach((q, i) => { const e = Math.max(0, Math.abs(p.z - q.z) - M.chain.l) * 2 + Math.max(0, Math.abs(p.x - q.x) - M.chain.w) + Math.abs(p.y - q.y); if (e < d) { d = e; b = i; } }); return b; };

/** One of his heads: the middle of the skull, which way it looks, and how wide it gapes. */
export interface Head { p: V3; d: V3; jaw: number; /** Twist about its own line. */ roll: number; /** Bitten through so often. */ torn: number; /** 1 while it is awake, 0 when it hangs. */ life: number }
/** What the picture needs. `up`: 0 he is a hill, 1 he stands. `roots`: where each neck leaves him now. */
export interface Frame { heads: Head[]; roots: V3[]; up: number; /** The end of his tail. */ tail: V3 }
/** How far a neck is out of the ground, 0 to 1: up with its head, or stretched along the field after it. */
export function outOf(f: Frame, i: number): number { const h = f.heads[i].p, r = f.roots[i]; return f.up > 0.5 ? 1 : Math.max(clamp((h.y + 6) / 13, 0, 1), h.y > -3 ? clamp((Math.hypot(h.x - r.x, h.z - r.z) - 7) / 6, 0, 1) : 0); }
/** The neck from its root to its skull, bent as one that has weight: `n` points. While the head is under the ground its neck is drawn in after it. */
export function neckOf(f: Frame, i: number, n = 14, lift = 1): V3[] {
  const h = f.heads[i], k = M.neck.skull * 0.42, out = outOf(f, i), a = { ...f.roots[i], y: f.roots[i].y - 13 * (1 - out) }, b = v(h.p.x - h.d.x * k, h.p.y - h.d.y * k, h.p.z - h.d.z * k), l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), slack = Math.max(0.12, 1 - l / M.neck.l), up = (5 + 20 * slack) * lift * out, c = v(a.x + (b.x - a.x) * 0.12, a.y + up * 0.9, a.z + (b.z - a.z) * 0.12), e = v(b.x - h.d.x * (4 + 8 * slack), b.y - h.d.y * (4 + 8 * slack) + up * 0.32, b.z - h.d.z * (4 + 8 * slack));
  return Array.from({ length: n }, (_, j) => { const u = j / (n - 1), w = 1 - u, A = w * w * w, B = 3 * w * w * u, C = 3 * w * u * u, D = u * u * u; return v(a.x * A + c.x * B + e.x * C + b.x * D, a.y * A + c.y * B + e.y * C + b.y * D, a.z * A + c.z * B + e.z * C + b.z * D); });
}
/** His tail from the rump to the end of it. */
export function tailOf(f: Frame, n = 16): V3[] { const a = { ...M.tail.root, y: M.tail.root.y - (1 - f.up) * 30 }, b = f.tail, l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), slack = Math.max(0.05, 1 - l / M.tail.l), c = v(a.x + (b.x - a.x) * 0.2, a.y + 6 + 16 * slack, a.z - 14), e = v(b.x + (b.x - a.x) * 0.1, b.y + 5 + 15 * slack, b.z + (a.z - b.z) * 0.25); return Array.from({ length: n }, (_, j) => { const u = j / (n - 1), w = 1 - u, A = w * w * w, B = 3 * w * w * u, C = 3 * w * u * u, D = u * u * u; return v(a.x * A + c.x * B + e.x * C + b.x * D, a.y * A + c.y * B + e.y * C + b.y * D, a.z * A + c.z * B + e.z * C + b.z * D); }); }
/** How far a place on the ground is from the part of a neck that lies on it: the last of it, behind the skull. */
export function offNeck(root: V3, head: V3, p: V3, reach = 13): number { const x = root.x - head.x, z = root.z - head.z, l = Math.hypot(x, z) || 1, m = Math.min(reach, l), u = clamp(((p.x - head.x) * x + (p.z - head.z) * z) / (l * l), 0, m / l); return Math.hypot(head.x + x * u - p.x, head.z + z * u - p.z); }
export const inField = (p: V3, pad = 1): V3 => v(clamp(p.x, -M.field.half + pad, M.field.half - pad), 0, clamp(p.z, M.field.c.z - M.field.deep + pad, M.field.c.z + M.field.deep - pad));
export const onBack = (p: V3, pad = 1): V3 => v(clamp(p.x, -M.back.w + pad, M.back.w - pad), M.back.y, clamp(p.z, M.back.c.z - M.back.l + pad, M.back.c.z + M.back.l - pad));
export const inThroat = (p: V3, pad = 0.8): V3 => v(clamp(p.x, -M.throat.w + pad, M.throat.w - pad), M.throat.y, clamp(p.z, -M.throat.l + pad, -2));
export type RideId = 'gulp' | 'burst' | 'earth';
