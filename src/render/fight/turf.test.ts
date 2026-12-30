import { expect, it } from 'vitest';
import { Vector3 } from 'three/webgpu';
import { uniform } from 'three/tsl';
import type { Env } from '../fx/env.ts';
import { Turf } from './turf.ts';

/** Seven of the sixteen numbers a leaf is flown by: see `put`. */
const read = (t: Turf) => { const d = (t as unknown as { data: Float32Array }).data, out = []; for (let i = 0; i < d.length; i += 16) if (d[i + 3] >= 0) out.push({ from: d[i], y: d[i + 1], vy: d[i + 5], secs: d[i + 7], leaf: d[i + 9] >= 1, x: d[i] + d[i + 4] * (1 - Math.exp(-(d[i + 9] >= 1 ? 3.6 : 0.35) * d[i + 7])) / (d[i + 9] >= 1 ? 3.6 : 0.35), rest: d[i + 12], size: d[i + 8] }); return out; };
const env = () => ({ clock: uniform(0), clear: () => uniform(1), sun: new Vector3(0, 1, 0) }) as unknown as Env;

it('comes down on the ground that is there, a leaf slower than a clod', () => {
  // A step of half a metre two metres out: what flies past it lies on it.
  const t = new Turf(env(), p => ({ y: p.x > 2 ? -0.5 : 0, wet: 0, flat: 0 })); t.burst({ x: 1.6, y: 0, z: 0 }, { x: 1, y: 0.4, z: 0 }, 5, 1); const all = read(t); expect(all.length).toBeGreaterThan(40);
  for (const q of all) { expect(q.secs).toBeGreaterThan(0.05); expect(q.secs).toBeLessThan(4); if (Math.abs(q.x - 2) > 0.25) expect(Math.abs(q.rest - (q.x > 2 ? -0.5 : 0))).toBeLessThan(0.04); }
  const mean = (leaf: boolean) => { const l = all.filter(q => q.leaf === leaf); return l.reduce((n, q) => n + q.secs, 0) / l.length; }; expect(mean(true)).toBeGreaterThan(mean(false));
});
it('throws water and no leaves where the ground is a pool, and nothing where there is none', () => {
  let wet = 0; const t = new Turf(env(), p => p.x < 0 ? null : { y: 0, wet: 0.9, flat: 0 }); t.splash = () => { wet++; }; t.burst({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 3, 0.5); t.burst({ x: -1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 3, 0.5); expect(wet).toBe(1); expect(read(t).some(q => q.leaf)).toBe(false); expect(read(t).every(q => q.from > 0)).toBe(true);
});
it('drives the leaves away from under a body that lands, those that lay there too', () => {
  const e = env(), t = new Turf(e, () => ({ y: 0, wet: 0, flat: 0 })), P = { x: 0, y: 0, z: 0 }; t.burst(P, { x: 0, y: 1, z: 0 }, 1, 0.4, 0.2); const lay = read(t).filter(q => q.leaf); e.clock.value = 6; t.gust(P, 0.5, 1); const all = read(t).filter(q => q.leaf); expect(all.length).toBeGreaterThan(lay.length + 60);
  // The first are the ones that lay there, in their old places in the list: each sets out from where it had come down, and ends farther off on the same side.
  for (let i = 0; i < lay.length; i++) { expect(all[i].from).toBeCloseTo(lay[i].x, 4); expect(all[i].size).toBeCloseTo(lay[i].size, 4); if (Math.abs(lay[i].x) > 0.12) expect(all[i].x * Math.sign(lay[i].x)).toBeGreaterThan(Math.abs(lay[i].x) - 0.06); }
});
