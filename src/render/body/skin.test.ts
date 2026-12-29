import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { foeMoves, heroMove, type HeroMoveId } from '../../sim/combat/moves.ts';
import type { Marks } from '../assets/index.ts';
import { when } from './skin.ts';

const set = (who: string) => JSON.parse(readFileSync(new URL(`../../../public/assets/anim/${who}.json`, import.meta.url), 'utf8')) as Record<string, Marks>;
describe('captured blows', () => {
  for (const [id, m] of [...Object.entries(set('hero')), ...Object.entries(set('umbra'))]) {
    if (!/^(hero|umbra)\//.test(id)) continue;   // finishers and the pack's clips share these files, and are not blows in the sim
    const [who, name] = id.split('/'), move = who === 'hero' ? heroMove(name as HeroMoveId) : foeMoves(who as 'umbra')[name]; if (!move?.hits.length || !m.hit.length) continue;
    const hits = move.hits.map(h => h.from), at = (t: number) => when({ id, t, dur: move.dur, hits, still: false, struck: false, fresh: false }, m);
    it(`${id} lands when the sim says, and never runs backwards`, () => {
      expect(m.hit.length).toBe(hits.length); hits.forEach((h, i) => expect(at(h)).toBeCloseTo(m.hit[i], 5)); let was = -1; for (let t = 0; t <= move.dur; t += 1 / 120) { const x = at(t); expect(x).toBeGreaterThanOrEqual(was - 1e-6); expect(x).toBeLessThanOrEqual(m.dur + 1e-6); was = x; }
    });
  }
});
