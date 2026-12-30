import { describe, expect, it } from 'vitest';
import type { Scene } from '../../story/types.ts';
import { Talk } from './talk.ts';

const P = { x: 0, y: 0, z: 0 }, two: Scene = { id: 'x.talk', canto: '1', talk: true, teach: { point: '', source: '' }, shots: ['one', 'two'].map(text => ({ dur: 2, from: P, look: P, line: { who: 'Virgil', text } })) };
const hear = () => { const said: (string | null)[] = [], over: string[] = [], t = new Talk(l => said.push(l?.text ?? null), id => over.push(id)); return { said, over, t, run: (secs: number, held = false) => { for (let k = 0; k < secs * 60; k++) t.update(1 / 60, held); } }; };
describe('words said while he walks', () => {
  it('says each line once, in order, and then falls quiet', () => { const h = hear(); h.t.begin(two); h.run(1); expect(h.said).toEqual(['one']); h.run(5); expect(h.said).toEqual(['one', 'two', null]); expect(h.over).toEqual(['x.talk']); expect(h.t.now).toBe(null); });
  it('goes on to the next line when asked, and is over after the last', () => { const h = hear(); h.t.begin(two); h.run(1); h.t.next(); h.run(0.1); expect(h.said).toEqual(['one', 'two']); h.t.next(); h.run(0.1); expect(h.said).toEqual(['one', 'two', null]); expect(h.over).toEqual(['x.talk']); });
  it('gives way to a fight or a scene at once, and is over', () => { const h = hear(); h.t.begin(two); h.run(1); h.run(0.1, true); expect(h.said).toEqual(['one', null]); expect(h.over).toEqual(['x.talk']); h.run(5); expect(h.said.length).toBe(2); });
});
