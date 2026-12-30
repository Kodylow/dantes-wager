import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { circle, CIRCLES } from '../src/audio/sfx/circles.ts';
import { RECIPES } from '../src/audio/sfx/bank.ts';
import { TAKES } from '../src/audio/sfx/blows.ts';

const types = readFileSync('src/sim/types.ts', 'utf8'), KINDS = ['roll', 'purse', 'gorge', 'cur', 'tear', 'sullen', 'tomb', 'mad', 'lead', 'cleft', 'thief', 'swarm', 'ram', 'ruled', 'locked', 'neutral'];
it('gives every moment of every circle\'s own foes a sound', () => { const want = KINDS.flatMap(k => { const m = types.match(new RegExp(`t: '${k}';[^}]*?as: ((?:[^;}]|/\\*.*?\\*/)*)`)); expect(m, k).not.toBeNull(); return [...m![1]!.replace(/\/\*.*?\*\//g, '').matchAll(/'(\w+)'/g)].map(x => `${k}:${x[1]}`); }); expect(want.length).toBeGreaterThan(60); expect([...CIRCLES].sort()).toEqual(want.sort()); });
it('uses only sounds there are, at levels that can be heard and do not drown a fight', () => { for (const k of CIRCLES) for (const l of circle(...k.split(':') as [string, string], () => 0.5)!) { expect(TAKES.includes(l.n as never) || l.n in RECIPES, `${k}: ${l.n}`).toBe(true); expect(l.db + (l.n in RECIPES ? RECIPES[l.n]!.db + 20 : 0), `${k}: ${l.n}`).toBeLessThan(8); expect(Number.isFinite(l.rate ?? 1)).toBe(true); } });
