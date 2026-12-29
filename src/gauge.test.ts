import { expect, test } from 'vitest';
import { tally, WAYS, written } from './gauge.ts';
test('the speed test counts whole time, not the average of rates', () => {
  const t = tally('whole', [...Array.from({ length: 19 }, () => [10, 4] as [number, number]), [110, 6]]); expect(t.fps).toBeCloseTo(66.67, 1); expect(t.middle).toBe(10); expect(t.slow).toBe(110); expect(t.own).toBe(4);
  expect(tally('none', []).fps).toBe(0); expect(written({ machine: 'Apple M1', tallies: [t] })).toContain(`${WAYS.whole}: 66.7 frames a second`);
});
