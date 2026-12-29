import { expect, test } from 'vitest';
import { flowing, tally, type Seen, WAYS, written } from './gauge.ts';
test('the speed test counts whole time, not the average of rates', () => {
  const t = tally('whole', [...Array.from({ length: 19 }, () => [10, 4] as [number, number]), [110, 6]]); expect(t.fps).toBeCloseTo(66.67, 1); expect(t.middle).toBe(10); expect(t.slow).toBe(110); expect(t.own).toBe(4);
  expect(tally('none', []).fps).toBe(0); expect(written({ machine: 'Apple M1', tallies: [t], flow: flowing([]) })).toContain(`${WAYS.whole}: 66.7 frames a second`);
});
const seen = (xs: number[], o: Partial<Seen> = {}): Seen[] => xs.map(x => ({ gap: 8, at: [x, 0, 0], held: false, doing: 'attack', ...o }));
test('a hand that glides is smooth; one that steps every other frame is not, however fast the frames come', () => {
  expect(flowing([seen([...Array(20).keys()].map(i => i * 0.02))])).toMatchObject({ still: 0, leaps: 0, stops: 0, late: 0, worst: 8 });
  expect(flowing([seen([...Array(20).keys()].map(i => (i >> 1) * 0.04))]).still).toBe(1);
  expect(flowing([seen([0, 0.01, 0.02, 0.5, 0.51, 0.52])]).leaps).toBeGreaterThan(0);
  expect(flowing([[...seen([0, 1]), ...seen([1, 1], { held: true }), ...seen([1, 2])]]).stops).toBeGreaterThan(0);
  expect(flowing([seen([0, 0.02]), seen([5, 5.02])]).leaps).toBe(0); // nothing is counted from one turn to the next
});
