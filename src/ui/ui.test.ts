import { describe, expect, it } from 'vitest';
import poem from '../../content/poem/longfellow.json';
import { ORDER } from '../levels/index.ts';
import { T } from '../sim/tuning.ts';
import { place, threat } from './cues.ts';
import type { Enemy } from '../sim/sim.ts';
import { FOE } from '../sim/combat/moves.ts';
import { tipAt, tongue } from './flame.ts';
import { roman } from './hud.ts';
import { nearest } from './nav.ts';
import { parsePrefs } from './prefs.ts';
import { cite, EPIGRAPH, LAST } from './verses.ts';
const lines = ([c, a, b]: readonly number[]) => (poem as Record<string, string[]>)[c].slice(a - 1, b).join('\n').replace(/^[“‘]+|[”’]+$/g, '');
describe('verses', () => {
  it('has one for every canto of the game', () => expect(Object.keys(EPIGRAPH)).toEqual(ORDER));
  it.each([...Object.values(EPIGRAPH), LAST])('$ref is Longfellow, letter for letter', v => expect(v.text).toBe(lines(v.ref)));
  it('cites', () => { expect(cite([5, 142, 142])).toBe('Inferno 5.142'); expect(cite([3, 1, 9])).toBe('Inferno 3.1–9'); });
});
describe('menu movement', () => {
  const b = (left: number, top: number, w = 100, h = 20) => ({ left, top, right: left + w, bottom: top + h }), list = [b(0, 0), b(0, 30), b(0, 60), b(300, 30)];
  it('goes to the next line, not past it', () => { expect(nearest(list[0], list, 'down')).toBe(1); expect(nearest(list[2], list, 'up')).toBe(1); });
  it('crosses columns on the same line', () => { expect(nearest(list[1], list, 'right')).toBe(3); expect(nearest(list[3], list, 'left')).toBe(1); });
  it('stops at an edge', () => { expect(nearest(list[0], list, 'up')).toBe(-1); expect(nearest(list[3], list, 'right')).toBe(-1); });
});
describe('saved choices', () => {
  it('survives rubbish', () => { for (const s of [null, '', '{', '[]', '7', '{"volume":"loud","text":9,"reached":1e9}']) { const p = parsePrefs(s); expect(p.volume).toBe(0.8); expect(p.text).toBe('m'); expect(p.reached).toBeLessThan(ORDER.length); } });
  it('keeps what was chosen', () => expect(parsePrefs(JSON.stringify({ volume: 0, text: 'xl', plate: true, glosses: false, hud: 'always', map: 'off', turns: false, hints: false, known: ['parry'], slots: ['nine', null], hurt: 0.5, pace: 0.85, aim: 0, reached: 4, finished: true }))).toEqual({ volume: 0, text: 'xl', plate: true, glosses: false, hud: 'always', map: 'off', turns: false, hints: false, known: ['parry'], slots: ['nine', null], hurt: 0.5, pace: 0.85, aim: 0, reached: 4, finished: true }));
});
describe('the flame', () => {
  it('rises with ire', () => { const y = [0, T.ire.sullen, T.ire.low, T.ire.parry, T.ire.high, 100].map(tipAt); expect([...y].sort((a, b) => b - a)).toEqual(y); });
  it('is always a drawable path', () => { for (let t = 0; t < 9; t += 0.37) expect(tongue(80, 160, 120, 30, 9, t)).not.toMatch(/NaN|Infinity/); });
});
describe('marks over foes', () => {
  // Camera at the origin looking down -Z, square, 90 degrees.
  const id = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], eye = { matrixWorldInverse: { elements: id }, projectionMatrix: { elements: id } };
  it('sits on a foe in view', () => expect(place(eye, { x: 0, y: 0, z: -5 })).toMatchObject({ x: 0.5, y: 0.5, out: false }));
  it('points left for a foe to the left', () => { const p = place(eye, { x: -50, y: 0, z: -5 }); expect(p.out).toBe(true); expect(p.x).toBeLessThan(0.15); });
  it('closes once for each hit of a blow, and knows red from white', () => {
    const foe = (kind: 'umbra' | 'brute' | 'archer', id: string, n: number, t: number, state = 'windup') => ({ spawn: { kind }, state, t, act: { id, t: 0, n } }) as unknown as Enemy, two = FOE.umbra.pair.hits;
    expect(threat(foe('umbra', 'pair', 0, two[0].from))).toEqual({ u: 0, red: false }); expect(threat(foe('umbra', 'pair', 0, 0))!.u).toBe(1); expect(threat(foe('umbra', 'pair', 1, two[1].from - two[0].to))!.u).toBeCloseTo(0);
    expect(threat(foe('brute', 'slam', 0, 0.5))!.red).toBe(true); expect(threat(foe('brute', 'swipes', 0, 0.5))!.red).toBe(false); expect(threat(foe('archer', 'shot', 0, T.archer.loose))!.u).toBe(0); expect(threat(foe('umbra', 'cut', 0, 0, 'recover'))).toBeNull();
  });
  it('points down for a foe behind', () => { const p = place(eye, { x: 0, y: 3, z: 5 }); expect(p.out).toBe(true); expect(p.y).toBeGreaterThan(0.8); });
});
describe('the streak', () => {
  it('is cut in Roman numerals', () => expect([1, 4, 5, 9, 12, 25, 40, 49, 99, 444, 1994].map(roman)).toEqual(['I', 'IV', 'V', 'IX', 'XII', 'XXV', 'XL', 'XLIX', 'XCIX', 'CDXLIV', 'MCMXCIV']));
});
