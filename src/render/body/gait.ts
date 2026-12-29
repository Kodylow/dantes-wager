/** Which recorded steps to show, and how much of each, for a body going this way at this pace. All of them run on one clock, so that a left foot blends only with a left foot. */
export type Walker = 'hero' | 'umbra' | 'brute';
/** One recorded cycle on one body. `lead`: how far into its first round the left foot is furthest ahead. `stride`: metres covered by two steps. `down`: for left and right, whether that foot bears weight, in equal parts of the cycle. */
export interface Cycle { id: string; dur: number; turns: number; lead: number; stride: number; speed: number; down: [boolean[], boolean[]] }
/** What the Actor asks for. `x`, `z`: metres a second, in the body's own frame. `arms`: 1 where the trunk and arms follow the pose worked out by the Actor and only hips and legs are recorded. `drop`: metres to sink. */
export interface Gait { who: Walker; x: number; z: number; arms: number; roll: number; pitch: number; gaze: number; drop: number; /** Standing: the clip to stand in, on the feet of the pose. */ stand: string | null }
export const PARTS = 32;
const all = (n: string) => [0, 45, 90, 135, 180, 225, 270, 315].map(a => [a, `${n}${a}`] as const), cross = (n: string) => [0, 90, 180, 270].map(a => [a, `${n}${a}`] as const);
/** By pace, slowest first; each a ring of directions, clockwise from ahead. */
export const RINGS: Record<Walker, (readonly (readonly [number, string])[])[]> = {
  hero: [all('hero/walk'), all('hero/run'), [[0, 'hero/sprint']]],
  umbra: [cross('umbra/walk'), [[0, 'umbra/rush'], ...all('hero/run').slice(1)], [[0, 'umbra/sprint']]],
  brute: [cross('brute/walk'), [[0, 'brute/run0'], ...all('hero/run').slice(1)]],
};
/** Two neighbours in a ring that hold a direction between them, and the share of the second. */
export function between(ring: readonly (readonly [number, string])[], deg: number): [string, string, number] {
  if (ring.length < 2) return [ring[0][1], ring[0][1], 0]; const a = ((deg % 360) + 360) % 360; let i = ring.length - 1; while (i > 0 && ring[i][0] > a) i--; const j = (i + 1) % ring.length, span = ((ring[j][0] - ring[i][0]) + 360) % 360 || 360; return [ring[i][1], ring[j][1], (a - ring[i][0]) / span];
}
/** The clips to show and their shares, which come to 1. */
export function mixOf(who: Walker, x: number, z: number, of: (id: string) => Cycle | null): [Cycle, number][] {
  const sp = Math.hypot(x, z), deg = Math.atan2(x, -z) * 180 / Math.PI, out: [Cycle, number][] = [], rings = RINGS[who].filter(r => r.length > 1 || Math.abs(deg) < 32).map(r => { const [a, b, k] = between(r, deg), A = of(a), B = of(b); return A && B ? { A, B, k, speed: A.speed * (1 - k) + B.speed * k } : null; }).filter(r => r !== null);
  if (!rings.length) return out; let i = 0; while (i < rings.length - 2 && sp > rings[i + 1].speed) i++; const lo = rings[i], hi = rings[Math.min(i + 1, rings.length - 1)], u = hi === lo ? 0 : Math.min(1, Math.max(0, (sp - lo.speed) / Math.max(0.1, hi.speed - lo.speed)));
  const put = (c: Cycle, w: number) => { if (w < 0.01) return; const had = out.find(o => o[0] === c); if (had) had[1] += w; else out.push([c, w]); }; put(lo.A, (1 - u) * (1 - lo.k)); put(lo.B, (1 - u) * lo.k); put(hi.A, u * (1 - hi.k)); put(hi.B, u * hi.k); const sum = out.reduce((n, o) => n + o[1], 0); for (const o of out) o[1] /= sum; return out;
}
/** Reads the clock of a cycle out of where the feet go. `left`, `right`: how far ahead of the hips each foot is along the way it travels; `low`: how high its lowest point is off the ground. */
export function clockOf(left: number[], right: number[], low: [number[], number[]], near: number): { turns: number; lead: number; down: [boolean[], boolean[]] } {
  const n = left.length, d = left.map((v, i) => v - right[i]); let turns = 1, top = 0, lead = 0; for (let h = 1; h <= 3; h++) { let c = 0, s = 0; for (let i = 0; i < n; i++) { const a = 2 * Math.PI * h * i / n; c += d[i] * Math.cos(a); s += d[i] * Math.sin(a); } const m = Math.hypot(c, s); if (m > top * 1.25) { top = m; turns = h; lead = Math.atan2(s, c) / (2 * Math.PI); } }
  const down = low.map(l => { const min = Math.min(...l); return Array.from({ length: PARTS }, (_, p) => { let y = 0; for (let t = 0; t < turns; t++) y += l[Math.floor(((p + 0.5) / PARTS + lead + t + 1) / turns * n) % n]; return y / turns < min + near; }); }) as [boolean[], boolean[]]; return { turns, lead: ((lead % 1) + 1) % 1, down };
}
