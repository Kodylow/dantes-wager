import { describe, expect, it } from 'vitest';
import { EXECUTIONS, fitting, pace, pick, type Execution, type Moment, type When } from './executions.ts';

const all = Object.entries(EXECUTIONS) as [string, Execution][], any = new Set<When>(), seeded = (n: number) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const moment = (o: Partial<Moment> = {}): Moment => ({ kind: 'umbra', common: false, room: 9, tier: 3, has: any, others: 0, recent: [], since: 99, chance: seeded(7), ...o });
describe.each(all)('%s', (_, e) => {
  it('runs in order, kills on a beat, and stops only at beats', () => { const at = e.beats.map(b => b.at); expect(at).toEqual([...at].sort((a, b) => a - b)); expect(at).toContain(e.kill); expect(at[at.length - 1]).toBeLessThanOrEqual(e.dur); expect(e.stops.every(s => at.includes(s.at))).toBe(true); });
  it('is seen from the first moment to the last without a gap', () => { const S = e.shots; if (e.lens) { const K = e.lens.keys; expect(S).toEqual([]); expect(K.length).toBeGreaterThan(1); K.slice(1).forEach((k, i) => expect(k[0] - K[i][0]).toBeGreaterThan(0.1)); expect(K[0][0]).toBeGreaterThanOrEqual(0); expect(K[K.length - 1][0]).toBeLessThanOrEqual(e.dur); return; } expect(S[0].from).toBe(0); expect(S[S.length - 1].to).toBe(e.dur); S.slice(1).forEach((s, i) => expect(s.from).toBe(S[i].to)); for (const s of S) expect(s.to - s.from).toBeGreaterThan(0.2); });
  it('never holds the world long enough to look stuck', () => { for (const s of e.stops) expect(s.ticks).toBeLessThanOrEqual(s.at === e.kill ? 4 : 2); });
  it('ends its sentence on a blow that there is', () => { const v = e.verdict; if (!v) return; expect(v.says.length).toBeGreaterThan(0); if (v.blow !== undefined) expect(e.stops[v.blow]).toBeTruthy(); });
  it('slows and comes back to full speed', () => { for (let t = 0; t < e.dur; t += 1 / 60) { const r = pace(e, t); expect(r).toBeGreaterThanOrEqual(0.2); expect(r).toBeLessThanOrEqual(1); expect(Math.abs(pace(e, t + 1 / 240) - r)).toBeLessThan(0.12); } expect(pace(e, e.dur)).toBe(1); });
});
describe('which one', () => {
  const like = (o: Partial<Execution>): Execution => ({ ...EXECUTIONS.scissors, ...o } as Execution), list: [string, Execution][] = [['plain', like({})], ['other', like({})], ['wall', like({ when: ['wall'] })], ['back', like({ when: ['behind'] })], ['great', like({ on: ['brute'] })]];
  it('is the same for the same dice', () => expect(Array.from({ length: 9 }, (_, i) => pick(moment({ chance: seeded(i + 1) }), list))).toEqual(Array.from({ length: 9 }, (_, i) => pick(moment({ chance: seeded(i + 1) }), list))));
  it('never comes twice running while there is another', () => { const chance = seeded(3), recent: string[] = []; for (let i = 0; i < 80; i++) { const id = pick(moment({ chance, recent }), list)!; expect(id).not.toBe(recent[recent.length - 1]); recent.push(id); } expect(new Set(recent)).toEqual(new Set(['plain', 'other'])); });
  it('offers a long finisher that needs a wall, a drop or a second foe only where there is one, and near enough', () => {
    const row = (x: Partial<Execution>) => [['x', { ...EXECUTIONS.scissors, ...x }]] as [string, Execution][], m = { kind: 'umbra', room: 4, tier: 3 as const, has: new Set<When>() } as const, n = (x: Partial<Execution>, at: { wall?: number; edge?: number; has?: Set<When> } = {}) => fitting({ ...m, ...at }, row(x)).length;
    expect(n({})).toBe(1); expect(n({ wall: 1 })).toBe(0); expect(n({ wall: 1 }, { wall: 1.7 })).toBe(1); expect(n({ wall: 1 }, { wall: 2 })).toBe(0); expect(n({ edge: 1 }, { wall: 1 })).toBe(0); expect(n({ edge: 1 }, { edge: 0.4 })).toBe(1);
    expect(n({ second: { at: [1, 1, 0], dies: 2 } })).toBe(0); expect(n({ second: { at: [1, 1, 0], dies: 2 } }, { has: new Set(['pair']) })).toBe(1);
  });
  it('asks of the place what it needs', () => { expect(fitting(moment({ has: new Set(['wall']) }), list).map(e => e[0])).toEqual(['plain', 'other', 'wall']); expect(fitting(moment({ has: new Set(['behind']) }), list).map(e => e[0])).toEqual(['back']); expect(fitting(moment({ room: 1 }), list)).toEqual([]); });
  it('always for the last of them, for one of the many only on a streak, never soon after another in the thick of it', () => { for (let i = 1; i < 40; i++) { expect(pick(moment({ chance: seeded(i) }), list)).not.toBeNull(); expect(pick(moment({ chance: seeded(i), common: true, tier: 0 }), list)).toBeNull(); expect(pick(moment({ chance: seeded(i), common: true, since: 9 }), list)).toBeNull(); expect(pick(moment({ chance: seeded(i), others: 5, since: 4 }), list)).toBeNull(); } });
  it('crowns a streak through the many', () => { let n = 0; const chance = seeded(3); for (let i = 1; i < 60; i++) if (pick(moment({ chance, common: true, others: 30, tier: 2 }), list)) n++; expect(n).toBeGreaterThan(20); expect(n).toBeLessThan(59); });
});
