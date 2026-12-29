import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RIVAL } from '../../sim/rivals/rivals.ts';
import { formOf, SHOTS } from '../../sim/rivals/forms.ts';
import type { Marks } from '../assets/index.ts';
import { clipOf, OWN } from '../arsenal/standin.ts';
import { FOE_CUTS } from '../body/foecuts.ts';
import { CH } from '../body/hound.ts';
import { when } from '../body/skin.ts';

const read = (n: string) => JSON.parse(readFileSync(`public/assets/anim/rival-${n}.json`, 'utf8')) as Record<string, Marks>, clips = { ...read('brute'), ...read('umbra') };
const cue = (id: string, t: number, dur: number, hits: number[]) => ({ id, t, dur, hits, still: false, struck: false, fresh: false });
describe('the moves of those who come back', () => {
  it('each has a clip, and a pose beneath it', () => { expect(Object.keys(clips).sort()).toEqual(Object.keys(OWN).sort()); for (const id of Object.keys(OWN)) expect(FOE_CUTS[id], id).toBeDefined(); });
  it('what only he does is shown by a clip of its own, and lands when the fight says', () => {
    for (const [kind, cut] of [['brute', 'head'], ['brute', 'armL'], ['brute', 'whole'], ['archer', 'armL'], ['archer', 'whole']] as const) {
      const F = formOf({ kind, cut }), m = F.moves[F.own]!, id = `${kind}/${clipOf(F.own, kind)}`, hits = kind === 'archer' ? [...new Set(SHOTS[F.own]!.map(s => s.at))] : m.hits.map(h => h.from); expect(id).toBe(`${kind}/${F.own}`); expect(clips[id]!.hit.length).toBe(hits.length);
      hits.forEach((h, i) => { expect(clips[id]!.hit[i]).toBeCloseTo(h, 2); expect(when(cue(id, h, m.dur, hits), clips[id]!)).toBeCloseTo(clips[id]!.hit[i]!, 2); });
    }
  });
  it('he gropes for as long as he is blind, and is quick with an arrow', () => { expect(RIVAL.snatch).toBeLessThan(1); expect(clips['brute/grope']!.loop && clips['umbra/grope']!.loop).toBe(true); expect(CH.neck).toBe(4); });
});
