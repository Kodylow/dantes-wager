import { describe, expect, it } from 'vitest';
import { LEVELS, ORDER, PART, told } from '../src/levels/index.ts';
import { carried } from '../src/levels/descent.ts';
import { parseSave } from '../src/save.ts';
import { Count } from '../src/sim/book/count.ts';

describe('a level that is part of another', () => {
  it('is entered from it, and leads on to the canto after it', () => {
    for (const [id, whole] of Object.entries(PART)) {
      const ways = (l: string) => LEVELS[l]!.triggers.flatMap(t => t.actions.flatMap(a => a.do === 'next' ? [a.level] : []));
      expect(ways(whole)).toEqual([id]); expect(ways(id)).toEqual([ORDER[ORDER.indexOf(whole) + 1]]);
    }
  });
  it('leaves him what he had, and can be saved', () => { for (const [id, whole] of Object.entries(PART)) { expect(carried(id)).toEqual(carried(whole)); expect(told(id)).toBe(true); expect(parseSave(JSON.stringify({ level: id, kept: null }))).toEqual({ level: id, kept: null }); } });
  it('is not the end of the canto', () => { const look = { time: 0, common: () => false, back: () => false }, p = { x: 0, y: 0, z: 0 }; expect(new Count().read({ t: 'next', p, level: 'arena-charon' } as never, look)).toEqual([]); expect(new Count().read({ t: 'next', p, level: 'limbo' } as never, look)).toHaveLength(1); });
});
