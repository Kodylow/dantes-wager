import { readFileSync } from 'node:fs'; import { describe, expect, it } from 'vitest';
import { Drape, type Cut } from './drape.ts';
const open = (n: string) => { const at = new URL(`../../../public/assets/cloth/${n}`, import.meta.url).pathname, J = JSON.parse(readFileSync(at + '.json', 'utf8')), B = readFileSync(at + '.bin'); return { J, F: new Float32Array(B.buffer.slice(B.byteOffset, B.byteOffset + J.floats * 4)) }; }, WOOL = open('hawk'), COAT = open('hawk-coat'), J = { garments: [...WOOL.J.garments, ...COAT.J.garments] };
/** 0 the hood, 1 the cloak, 2 to 5 the skirts of the coat. */
const cut = (k: number): Cut => { const F = k < 2 ? WOOL.F : COAT.F; const g = J.garments[k], n = g.rows * g.cols, s = (o: number, m: number) => F.subarray(o, o + m); return { ...g, calm: g.behind < 0.1, at: s(g.at, n * 3), hold: s(g.hold, n), leash: s(g.leash, n), along: s(g.along, g.rows * (g.cols - 1)), down: s(g.down, (g.rows - 1) * g.cols), cross: s(g.cross, (g.rows - 1) * (g.cols - 1)), back: s(g.back, (g.rows - 1) * (g.cols - 1)) }; }, CALM = { x: 0, y: 0, z: 0 };
/** He stands, spins half round in a fifth of a second, and stops. */
function spin(k: number, fps: number, secs = 2, begin = 0.5) {
  const c = cut(k), d = new Drape(c), rest = Float64Array.from(c.at), log: { t: number; far: number; fast: number; strain: number }[] = []; let was = d.p.slice(); const n = Math.round(secs * fps);
  for (let i = 0; i <= n; i++) { const t = i / fps, a = Math.PI * Math.min(1, Math.max(0, (t - begin) / 0.2)), s = Math.sin(a), q = Math.cos(a); for (let j = 0; j < d.n; j++) { const x = rest[j * 3]!, z = rest[j * 3 + 2]!; d.goal[j * 3] = x * q + z * s; d.goal[j * 3 + 1] = rest[j * 3 + 1]!; d.goal[j * 3 + 2] = -x * s + z * q; } d.update(1 / fps, CALM, [{ ax: 0, ay: 0.9, az: 0, bx: 0, by: 1.4, bz: 0, r: 0.13 }]); let far = 0, fast = 0; for (let j = 0; j < d.n * 3; j += 3) { far = Math.max(far, Math.hypot(d.p[j]!, d.p[j + 2]!)); fast = Math.max(fast, Math.hypot(d.p[j]! - was[j]!, d.p[j + 1]! - was[j + 1]!, d.p[j + 2]! - was[j + 2]!) * fps); } was = d.p.slice(); log.push({ t, far, fast, strain: d.strain() }); }
  return { d, log };
}
describe('the cloak', () => {
  it('hangs still when he stands still', () => { const { log } = spin(1, 60, 1.5, 2); expect(log.at(-1)!.fast).toBeLessThan(0.5); expect(log.at(-1)!.strain).toBeLessThan(0.12); });
  it('opens when he turns, is never torn, and comes to rest', () => { const { log } = spin(1, 60, 6), still = log[25]!.far; expect(Math.max(...log.map(l => l.far))).toBeGreaterThan(still + 0.12); expect(Math.max(...log.map(l => l.strain))).toBeLessThan(0.35); expect(log.at(-1)!.fast).toBeLessThan(0.6); });
  it('is not torn on a slow machine, which takes longer steps', () => { const { log } = spin(1, 25, 6); expect(Math.max(...log.map(l => l.strain))).toBeLessThan(0.35); expect(log.at(-1)!.fast).toBeLessThan(0.6); });
  it('is not flung about by a picture that comes at once after another, as when it is photographed', () => {
    const hang = (extra: boolean) => { const d = new Drape(cut(1)); for (let i = 0; i < 120; i++) { d.update(1 / 30, CALM, []); if (extra) d.update(0.0001, CALM, []); } return d; }, a = hang(false), b = hang(true);
    let m = 0; for (let j = 0; j < a.n * 3; j++) m = Math.max(m, Math.abs(a.p[j]! - b.p[j]!)); expect(m).toBeLessThan(0.05);
  });
  it('moves the same at 60 pictures a second and at 120', () => { const a = spin(1, 60), b = spin(1, 120); let m = 0; for (let i = 0; i < a.d.n * 3; i++) m = Math.max(m, Math.abs(a.d.p[i]! - b.d.p[i]!)); expect(m).toBeLessThan(0.25); });
});
describe('the hood', () => { it('goes with his head and does not leave it', () => { const { d } = spin(0, 60, 1.5); let m = 0; for (let j = 0; j < d.n * 3; j += 3) m = Math.max(m, Math.hypot(d.p[j]! - d.goal[j]!, d.p[j + 1]! - d.goal[j + 1]!, d.p[j + 2]! - d.goal[j + 2]!)); expect(m).toBeLessThan(0.14); }); });
describe('the skirts of his coat', () => { it.each([2, 3, 4, 5])('panel %i hangs still, and is not torn when he turns', k => { const { log } = spin(k, 60, 5); expect(Math.max(...log.map(l => l.strain))).toBeLessThan(0.35); expect(log.at(-1)!.fast).toBeLessThan(0.6); }); });
if (process.env.TELL) for (const k of [0, 1, 2, 4]) { spin(k, 60, 1); const t = performance.now(), { log } = spin(k, 60, 3); console.log(J.garments[k].name, ((performance.now() - t) / 181).toFixed(3), 'ms a picture', log.filter((_, i) => i % 15 === 0).map(l => `${l.t.toFixed(2)}: far ${l.far.toFixed(2)} fast ${l.fast.toFixed(2)} strain ${l.strain.toFixed(2)}`).join('\n')); }
