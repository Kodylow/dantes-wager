import { describe, expect, it } from 'vitest';
import { pieces, place } from './reel.ts';
const l = pieces({ secs: 5, cuts: [{ at: 0, level: 'wood' }, { at: 2, live: 7 }, { at: 2, level: 'dis' }] });
describe('the reel behind the title', () => {
  it('knows how long each cut is', () => expect(l.map(p => [p.from, p.secs, p.at])).toEqual([[0, 2, 0], [2, 7, 2], [9, 3, 2]]));
  it('passes over the live view until the level is there', () => { expect(place(l, 2.5, false)).toEqual({ i: 2, u: 0.5 }); expect(place(l, 2.5, true)).toEqual({ i: 1, u: 0.5 }); expect(place(l, 12, true).i).toBe(0); });
});
