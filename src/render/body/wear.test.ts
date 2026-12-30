import { describe, expect, it } from 'vitest';
import { WEARS, wearOf } from './wear.ts';

describe('men who can be told apart', () => {
  it('gives five who stand together five different looks', () => { expect(new Set([0, 1, 2, 3, 4].map(wearOf)).size).toBe(5); });
  it('keeps every one a man of near the same height, so that steel meets him where the rules say', () => { for (const w of WEARS) expect(Math.abs(w.tall - 1)).toBeLessThanOrEqual(0.05); });
  it('puts none in red, which is Dante\'s', () => { for (const w of WEARS) expect(w.cloth[0] / w.cloth[1]).toBeLessThan(1.3); });
});
