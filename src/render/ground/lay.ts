import type { Level, Solid } from '../../sim/types.ts';
import { rng } from '../../sim/math.ts';

/*
 * Where dirt gathers. Hard boxes meet hard floors in a ruled line; real ground heaps against whatever stands on it and strews stones around.
 * This reads only the collision, so it works for every level however the level draws itself. No three.js here: tests run it.
 */
/** Banks: strips of vertices. `edge` runs 0 at the wall to 1 where the bank thins out into the floor. */
export interface Bank { p: number[]; edge: number[]; ix: number[] }
export interface Stone { x: number; y: number; z: number; r: number; turn: number; squash: number }
export interface Cell { x: number; z: number; bank: Bank; stones: Stone[] }
export interface Amount { /** Height of the banks where they are fullest, metres. */ high: number; /** Stones to a metre of wall. */ stones: number; /** Stones to a square metre of open floor where they lie thickest. */ strewn: number; /** Largest stone, half its width in metres. */ big: number }
/** Places seen from above that stay clean: middle x and z, half sizes. */
export type Clear = [x: number, z: number, hx: number, hz: number][];

const STEP = 0.55, CELL = 28, ACROSS = [-1, -0.4, 0, 0.22, 0.52, 1], RISE = [-0.1, 1.05, 1, 0.52, 0.17, -0.06], N = ACROSS.length;
interface Box { s: Solid; cos: number; sin: number; r: number; top: number; bot: number }
const h2 = (x: number, y: number) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
function noise(x: number, y: number) { const X = Math.floor(x), Y = Math.floor(y); let a = x - X, b = y - Y; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (h2(X, Y) * (1 - a) + h2(X + 1, Y) * a) * (1 - b) + (h2(X, Y + 1) * (1 - a) + h2(X + 1, Y + 1) * a) * b; }
/** How far a point lies inside a box seen from above; negative outside. */
const within = (b: Box, x: number, z: number) => { const X = x - b.s.c.x, Z = z - b.s.c.z; return Math.min(b.s.h.x - Math.abs(X * b.cos - Z * b.sin), b.s.h.z - Math.abs(X * b.sin + Z * b.cos)); };

export function lay(l: Level, moving: Set<string>, amount: Amount, floor: (s: Solid) => boolean = () => true, clear: Clear = []): Cell[] {
  // Dirt does not lie on what swallows a man, nor on what only looks like a floor through which he sinks.
  const pools = [...l.surfaces.filter(q => q.kind === 'mire').map(q => q.zone), ...l.hazards.flatMap(q => q.kind === 'sand' && q.ground === false ? [q.zone] : [])];
  const wet = (x: number, y: number, z: number) => pools.some(q => Math.abs(x - q.c.x) < q.h.x + 0.3 && Math.abs(z - q.c.z) < q.h.z + 0.3 && Math.abs(y - q.c.y) < q.h.y + 0.6) || clear.some(q => Math.abs(x - q[0]) < q[2] && Math.abs(z - q[1]) < q[3]);
  const all: Box[] = l.solids.filter(s => s.skin !== 'none' && !moving.has(s.id)).map(s => ({ s, cos: Math.cos(s.yaw), sin: Math.sin(s.yaw), r: Math.hypot(s.h.x, s.h.z), top: s.c.y + s.h.y, bot: s.c.y - s.h.y }));
  const cells = new Map<string, Cell>(), r = rng(l.id.length * 977 + 5);
  const cell = (x: number, z: number) => { const i = Math.floor(x / CELL), k = Math.floor(z / CELL), key = `${i},${k}`; let c = cells.get(key); if (!c) cells.set(key, c = { x: (i + 0.5) * CELL, z: (k + 0.5) * CELL, bank: { p: [], edge: [], ix: [] }, stones: [] }); return c; };
  // Many crumbs and few blocks, bedded a little way in.
  const stone = (x: number, y: number, z: number, big: number) => { const k = r(), size = big * (0.16 + 0.84 * k * k * k); cell(x, z).stones.push({ x, y: y - size * 0.18, z, r: size, turn: r() * 6.283, squash: 0.45 + r() * 0.4 }); };
  for (const F of all) {
    if (Math.min(F.s.h.x, F.s.h.z) < 0.9 || !floor(F.s)) continue;
    const near = all.filter(o => o !== F && Math.hypot(o.s.c.x - F.s.c.x, o.s.c.z - F.s.c.z) < o.r + F.r + 1 && o.top > F.top + 0.02 && o.bot < F.top + 1.6);
    /** Open floor of this very box: on it, and under nothing. */
    const open = (x: number, z: number, skip?: Box) => within(F, x, z) > 0.12 && !wet(x, F.top, z) && !near.some(o => o !== skip && within(o, x, z) > -0.05);
    for (const W of near) {
      if (W.top < F.top + 0.45 || W.bot > F.top + 0.12) continue; const { h, c } = W.s;
      for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const half = ax ? h.x : h.z, long = ax ? h.z : h.x, n = Math.max(2, Math.round(2 * long / STEP)), at = (u: number, d: number): [number, number] => { const lx = ax * (half + d) + az * u, lz = az * (half + d) + ax * u; return [c.x + lx * W.cos + lz * W.sin, c.z - lx * W.sin + lz * W.cos]; };
        let run: number[] = []; const wound = ax ? 1 : -1;
        const flush = () => {
          if (run.length > 2) {
            const a = run[0], z = run[run.length - 1], [mx, mz] = at(-long + (a + z) * long / n, 0), B = cell(mx, mz).bank, base = B.p.length / 3;
            for (const i of run) {
              const u = -long + 2 * long * i / n, [x0, z0] = at(u, 0), full = noise(x0 * 0.23 + 7, z0 * 0.23), fine = noise(x0 * 1.1, z0 * 1.1 + 3), end = Math.min(1, Math.min(i - a, z - i) / 2);
              const tall = Math.min((W.top - F.top) * 0.4, amount.high * (0.2 + 1.5 * full ** 2.4 + 0.25 * fine) * (W.s.climb ? 0.6 : 1)) * end, [xe, ze] = at(u, 1.3), wide = (0.35 + tall * 1.5 + fine * 0.25) * (open(xe, ze, W) ? 1 : 0.6);
              ACROSS.forEach((k, j) => { const d = k < 0 ? k * Math.min(1, 0.15 + 1.7 * tall) : k * wide, [x, zz] = at(u, d), bump = j && j < N - 1 ? (noise(x * 2.7, zz * 2.7) - 0.5) * tall * 0.35 : 0; B.p.push(x, F.top + tall * RISE[j] + bump - (j === N - 1 ? 0.02 : 0), zz); B.edge.push(Math.max(0, k)); });
              if (r() < amount.stones * STEP * (0.3 + full * 1.4)) { const d = 0.1 + r() * (wide + 0.35), [x, zz] = at(u + (r() - 0.5) * STEP, d); if (open(x, zz, W)) stone(x, F.top + tall * Math.max(0, 1 - d / wide) ** 1.6, zz, amount.big); }
            }
            for (let i = 0; i < run.length - 1; i++) for (let j = 0; j < N - 1; j++) { const q = base + i * N + j, t = q + N; if (wound > 0) B.ix.push(q, t, q + 1, q + 1, t, t + 1); else B.ix.push(q, q + 1, t, q + 1, t + 1, t); }
          }
          run = [];
        };
        for (let i = 0; i <= n; i++) { const [x, z] = at(-long + 2 * long * i / n, 0.2); if (open(x, z, W)) run.push(i); else flush(); } flush();
      }
    }
    const area = 4 * F.s.h.x * F.s.h.z, tries = Math.min(900, Math.floor(area * amount.strewn));
    for (let i = 0; i < tries; i++) { const lx = (r() * 2 - 1) * F.s.h.x, lz = (r() * 2 - 1) * F.s.h.z, x = F.s.c.x + lx * F.cos + lz * F.sin, z = F.s.c.z - lx * F.sin + lz * F.cos; if (r() < (noise(x * 0.35 + 40, z * 0.35) - 0.45) * 3 && open(x, z)) stone(x, F.top, z, amount.big * 0.45); }
  }
  return [...cells.values()].filter(c => c.bank.ix.length || c.stones.length);
}
