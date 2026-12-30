import { existsSync, readdirSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { SCENES } from './index.ts';
import { before, great, keyOf, RECORDED, roomy, spoken } from './spoken.ts';
import type { Shot } from './types.ts';

const DIR = 'public/assets/sound/voices', P = { x: 0, y: 0, z: 0 };
const shot = (ref: [number, number, number], dur: number): Shot => ({ dur, from: P, look: P, line: { who: 'The angel', text: 'x', ref } });
const made: string[] = []; const record = (s: Shot, sec: number) => { const k = keyOf(s.line!); made.push(k); RECORDED[k] = sec; };
afterEach(() => { for (const k of made.splice(0)) delete RECORDED[k]; });

describe('the poem said aloud', () => {
  it('has a file for every recording, and a recording for every file', () => {
    expect(existsSync(DIR) ? readdirSync(DIR).filter(f => f !== 'credit.json').map(f => f.replace(/\.mp3$/, '')).sort() : []).toEqual(Object.keys(RECORDED).sort());
  });
  it('is heard in some scene, each of them', () => {
    const lines = new Set(Object.values(SCENES).flatMap(s => s.shots.flatMap(x => x.line ? [keyOf(x.line)] : []))); expect(Object.keys(RECORDED).filter(k => !lines.has(k))).toEqual([]);
  });
  it('is never cut off by the picture', () => { for (const s of Object.values(SCENES)) s.shots.forEach((x, i) => { let j = i + 1, has = x.dur; while (s.shots[j]?.on) has += s.shots[j++].dur; if (spoken(x.line)) expect(has, `${s.id} ${x.line!.ref}`).toBeGreaterThanOrEqual(before(x.line!) + spoken(x.line)); }); });
  it('lengthens a short shot and leaves a long one alone', () => {
    const a = shot([1, 1, 3], 4), b = shot([1, 4, 6], 30), c = shot([1, 7, 9], 4); record(a, 8); record(b, 8); expect(roomy(a).dur).toBeCloseTo(8.85); expect(roomy(b)).toBe(b); expect(roomy(c)).toBe(c);
  });
  it('is given silence before and after where the line is great', () => { const g = shot([3, 9, 9], 4), n = shot([3, 10, 12], 4); expect(great(g.line!)).toBe(true); expect(great(n.line!)).toBe(false); record(g, 5); record(n, 5); expect(roomy(g).dur).toBeGreaterThan(roomy(n).dur); });
  it('knows a speaker however the name is written, and never finds a voice for our own words', () => {
    expect(keyOf({ who: 'The angel', text: '', ref: [9, 91, 93] })).toBe('9.91.93.angel'); expect(keyOf({ who: 'angel', text: '', ref: [9, 91, 93] })).toBe('9.91.93.angel'); expect(spoken({ who: 'virgil', text: 'x', ours: true })).toBe(0);
  });
});
