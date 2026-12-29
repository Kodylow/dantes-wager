import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { foeMoves, heroMove, type HeroMoveId } from '../../sim/combat/moves.ts';
import type { Marks } from '../assets/index.ts';
import { part, when } from './skin.ts';

const set = (who: string) => JSON.parse(readFileSync(new URL(`../../../public/assets/anim/${who}.json`, import.meta.url), 'utf8')) as Record<string, Marks>;
describe('captured blows', () => {
  for (const [id, m] of [...Object.entries(set('hero')), ...Object.entries(set('umbra'))]) {
    if (/^(finish|fiend)\//.test(id)) continue; // Two bodies on one clock, and the many in the distance: neither is held to a move.
    const [who, name] = id.split('/'), move = who === 'hero' ? heroMove(name as HeroMoveId) : foeMoves(who as 'umbra')[name]; if (!move?.hits.length || !m.hit.length) continue;
    const hits = move.hits.map(h => h.from), at = (t: number) => when({ id, t, dur: move.dur, hits, still: false, struck: false, fresh: false }, m);
    it(`${id} lands when the sim says, and never runs backwards`, () => {
      expect(m.hit.length).toBe(hits.length); hits.forEach((h, i) => expect(at(h)).toBeCloseTo(m.hit[i], 5)); let was = -1; for (let t = 0; t <= move.dur; t += 1 / 120) { const x = at(t); expect(x).toBeGreaterThanOrEqual(was - 1e-6); expect(x).toBeLessThanOrEqual(m.dur + 1e-6); was = x; }
    });
  }
  const brute = set('brute'), cue = (id: string, t: number) => { const m = foeMoves('brute')[id]; return { id: 'brute/' + id, t, dur: m.dur, hits: m.hits.map(h => h.from), still: false, struck: false, fresh: false }; };
  it('the brute lands his slam when the sim says', () => expect(when(cue('slam', foeMoves('brute').slam.hits[0].from), brute['brute/over'], 'brute/over')).toBeCloseTo(brute['brute/over'].hit[0], 5));
  it('the brute swipes with two clips, each at its own contact when the sim says', () => {
    const [a, b] = foeMoves('brute').swipes.hits.map(h => h.from), at = (t: number) => { const p = part(cue('swipes', t), id => id in brute)!; return [p.id, when(p.cue, brute[p.id], p.id)] as const; };
    expect(at(a)[0]).toBe('brute/sweep'); expect(at(a)[1]).toBeCloseTo(brute['brute/sweep'].hit[0], 5); expect(at(b)[0]).toBe('brute/back'); expect(at(b)[1]).toBeCloseTo(brute['brute/back'].hit[0], 5);
    // The change of clip is over well before the second contact.
    expect(at(b - 0.2)[0]).toBe('brute/back');
  });
  it('a killing blow has the body down within six tenths of a second', () => { const u = set('umbra'), at = (id: string, t: number, m: Marks) => when({ id, t, dur: 3, hits: [], still: false, struck: false, fresh: false }, m, id); expect(at('umbra/deathF', 0.5, u['umbra/deathF'])).toBeGreaterThan(1.6); expect(at('umbra/deathB', 0.5, u['umbra/deathB'])).toBeGreaterThan(0.7); let was = -1; for (let t = 0; t < 3; t += 1 / 60) { const x = at('umbra/deathL', t, u['umbra/deathL']); expect(x).toBeGreaterThanOrEqual(was); was = x; } });
});
