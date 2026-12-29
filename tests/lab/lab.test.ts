import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/levels/index.ts';
import { at, ASHEN, Kit, level, zone } from '../../src/levels/kit.ts';
import type { Level } from '../../src/sim/types.ts';
import { KINDS } from '../../tools/lab/players.ts';
import { observe, type Run } from '../../tools/lab/observe.ts';
import { problems, spots, standIn, type Pictures } from '../../tools/lab/problems.ts';
import { affected } from '../../tools/lab/affected.ts';

const exit = (z: number, more = {}) => ({ id: 'x', zone: zone(0, 1, z, 4, 4, 4), actions: [{ do: 'next' as const, level: 'end' }], ...more });
const build = (k: Kit, l: Partial<Level>) => level(k, { id: 'bad', title: 'Bad', canto: '', mood: ASHEN, spawn: at(0, 0, 3), yaw: 0, killY: -10, ...l });
const gap = () => { const k = new Kit(); k.slab(0, 0, 0, 4, 10, 1); k.slab(0, 0, -21, 4, 10, 1); k.go('run', 0, 0, -22); return build(k, { triggers: [exit(-22)] }); };
const arena = (n: number) => { const k = new Kit(); k.slab(0, 0, 0, 30, 60, 1); k.go('fight', 0, 0, -8); k.go('interact', 0, 0, -20); return build(k, { enemies: Array.from({ length: n }, (_, i) => ({ id: `b${i}`, kind: 'brute' as const, p: at(i * 2 - n, 0, -9), yaw: Math.PI, group: 'g' })), triggers: [exit(-20, { cleared: 'g', interact: 'Go' }), { id: 'never', zone: zone(0, 90, 0, 1, 1, 1), actions: [] }] }); };
const all = (l: Level, seeds = 3) => KINDS.flatMap(k => Array.from({ length: seeds }, (_, i) => observe(l, k, i + 1, 240)));
const says = (l: Level, runs: Run[], pics?: Pictures) => problems(l, runs, pics).map(p => `${p.severity}: ${p.text}`).join('\n');

describe('the five players', () => {
  it.each(KINDS)('%s finishes the training ground, the same way each time', kind => {
    const a = observe(LEVELS.gym, kind, 4), b = observe(LEVELS.gym, kind, 4);
    expect(a.ok, a.why).toBe(true); expect(a.faults).toEqual([]); expect(b).toEqual(a);
  });
  it('they really play differently', () => expect(new Set(KINDS.map(k => observe(LEVELS.gym, k, 2).hash)).size).toBe(KINDS.length));
});
describe('the lab catches a bad level', () => {
  it('a gap nobody can cross is broken, and the place is named', () => { const l = gap(), s = says(l, all(l)); expect(s).toMatch(/broken: expert fails 3 of 3 runs near \(/); expect(s).toMatch(/fell out of the world/); });
  it('a slaughter is reported as a death spot with its killer', () => { const l = arena(5), runs = all(l); expect(runs.flatMap(r => r.deaths).length).toBeGreaterThan(0); expect(says(l, runs)).toMatch(/death spot near .*killed by brute/); });
  it('a trigger nobody can reach is named', () => { const l = arena(1); expect(says(l, all(l, 1))).toContain('no player ever set off: never'); });
  it('a crash in the sim is broken, not a crash of the lab', () => { const l = gap(); Object.defineProperty(l, 'winds', { get() { throw new Error('boom'); } }); const r = observe(l, 'expert', 1); expect(r.why).toBe('crash'); expect(says(l, [r])).toContain('broken: crash: boom'); });
  it('an impossible number is broken', () => { const l = gap(); l.winds.push({ zone: zone(0, 0, 0, 99, 99, 99), dir: at(NaN, 0, 0), strength: 1, period: 1, on: 1, phase: 0 }); expect(says(l, [observe(l, 'expert', 1)])).toContain('broken: player state is not a number'); });
});
describe('pictures', () => {
  const ok = observe(LEVELS.gym, 'expert', 1), view = { name: 'point-1', calls: 10, tris: 10, reached: true, spread: 30 };
  const report = (v: object, errors: string[] = []) => says(LEVELS.gym, [ok], { level: 'gym', views: [{ ...view, ...v }], errors });
  it('a view on the budget passes and one over it is named', () => { expect(report({ calls: 300 })).toBe(''); expect(report({ calls: 301 })).toContain('point-1 with 301'); expect(report({ tris: 1_300_000 })).toContain('1.30M'); });
  it('blank pictures, missed points and page errors are reported', () => { expect(report({ spread: 0.5 })).toContain('almost blank'); expect(report({ reached: false })).toContain('no picture'); expect(report({}, ['TypeError'])).toContain('broken: the page reported: TypeError'); });
});
it('a placeholder is not counted as a proven level', () => { expect(standIn(gap())).toBe(true); expect(standIn(LEVELS.gym)).toBe(false); });
it('nearby marks form one spot and distant ones do not', () => {
  const r = { ...observe(LEVELS.gym, 'expert', 1), deaths: [at(0, 0, 0), at(1, 0, 1), at(50, 0, 0)].map(p => ({ p, time: 0, point: 0, why: 'w' })) };
  expect(spots([r], x => x.deaths).map(s => s.n)).toEqual([2, 1]);
});
it('a change is matched to the levels it can affect', () => {
  expect(affected(['src/levels/lust.ts', 'src/render/props/lust/rocks.ts', 'tests/levels/dis.test.ts', 'docs/PLAN.md'])).toEqual(['lust', 'dis']);
  expect(affected(['docs/PLAN.md', 'CLAUDE.md'])).toEqual([]);
  for (const f of ['src/sim/sim.ts', 'src/levels/kit.ts', 'src/levels/index.ts', 'package.json', 'tools/lab/run.ts']) expect(affected(['docs/a.md', f])).toHaveLength(Object.keys(LEVELS).length);
});
