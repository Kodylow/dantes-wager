import { describe, expect, it } from 'vitest';
import { pieces, place, slowStart } from './reel.ts';
const l = pieces({ secs: 5, cuts: [{ at: 0, level: 'wood' }, { at: 2, live: 7 }, { at: 2, level: 'dis' }] });
describe('the reel behind the title', () => {
  it('leaves bandwidth for the game on a slow first visit', () => {
    const script = { initiatorType: 'script', transferSize: 2_300_000, responseStart: 100, responseEnd: 1250 };
    expect(slowStart([script])).toBe(true);
    expect(slowStart([])).toBe(false);
    expect(slowStart([{ ...script, transferSize: 0 }, { ...script, transferSize: 7000 },
      { ...script, responseEnd: 200 }, { ...script, responseStart: 0 }, { ...script, initiatorType: 'video' }])).toBe(false);
  });
  it('knows how long each cut is', () => expect(l.map(p => [p.from, p.secs, p.at])).toEqual([[0, 2, 0], [2, 7, 2], [9, 3, 2]]));
  it('passes over the live view until the level is there', () => { expect(place(l, 2.5, false)).toEqual({ i: 2, u: 0.5 }); expect(place(l, 2.5, true)).toEqual({ i: 1, u: 0.5 }); expect(place(l, 12, true).i).toBe(0); });
});
