import { describe, expect, it } from 'vitest';
import { between, clockOf, mixOf, PARTS, RINGS, type Cycle } from './gait.ts';
import { named } from './skin.ts';

const full = (v: boolean) => Array.from({ length: PARTS }, () => v), of = (id: string): Cycle => ({ id, dur: 1, turns: 1, lead: 0, stride: 1, speed: id.includes('sprint') ? 7.5 : id.includes('run') ? 5 : 1, down: [full(true), full(false)] });
describe('recorded steps', () => {
  it('takes the two neighbours of a direction, round the back of the ring too', () => {
    const r = RINGS.hero[0]; expect(between(r, 20)).toEqual(['hero/walk0', 'hero/walk45', 20 / 45]); const [a, b, k] = between(r, -10); expect([a, b]).toEqual(['hero/walk315', 'hero/walk0']); expect(k).toBeCloseTo(35 / 45);
  });
  it('always shows a whole body, whatever the way and the pace', () => {
    for (const who of ['hero', 'umbra', 'brute'] as const) for (let d = 0; d < 360; d += 15) for (const sp of [0.4, 1.3, 3, 4.6, 7.6, 10]) { const m = mixOf(who, Math.sin(d * Math.PI / 180) * sp, -Math.cos(d * Math.PI / 180) * sp, of); expect(m.reduce((n, o) => n + o[1], 0)).toBeCloseTo(1); expect(m.every(o => o[1] > 0)).toBe(true); }
  });
  it('sprints only straight ahead', () => { expect(mixOf('hero', 0, -7.6, of).some(([c]) => c.id === 'hero/sprint')).toBe(true); expect(mixOf('hero', 7.6, 0, of).some(([c]) => c.id === 'hero/sprint')).toBe(false); });
  it('finds which foot leads, and how many times round a clip goes', () => {
    const n = 60, l = Array.from({ length: n }, (_, i) => Math.cos(4 * Math.PI * (i / n - 0.1))), low = l.map(() => 0), c = clockOf(l, l.map(v => -v), [low, low], 0.03); expect(c.turns).toBe(2); /* The left foot is furthest ahead a tenth of the way in, which is a fifth of one round. */ expect(c.lead).toBeCloseTo(0.2, 2);
  });
});
describe('what the recordings are called', () => {
  const has = (id: string) => /^(umbra\/(flinch|stagger|death)[FBLR]|umbra\/(getup|broken|down|launch|pair)|hero\/(flinchF|staggerF|guard|heavy))$/.test(id);
  it('knows the side a blow came from', () => { expect(named('umbra/flinch/left', 0, has)).toBe('umbra/flinchL'); expect(named('brute/stagger/back', 0, has)).toBe('umbra/staggerB'); expect(named('hero/flinch/left', 0, has)).toBe('umbra/flinchL'); });
  it('lets bodies struck from the front die two ways', () => { expect(new Set([0, 1, 2].map(n => named('umbra/death/front', n, has))).size).toBe(2); expect(named('umbra/death/right', 0, has)).toBe('umbra/deathL'); });
});
