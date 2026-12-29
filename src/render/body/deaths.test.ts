import { expect, it } from 'vitest';
import { DIE_ACTS, dieOf } from './deaths.ts';
import { GRAPPLE_ACTS } from './grapple.ts';
import { wayAt } from './takes.ts';

type D = Parameters<typeof dieOf>[0]; const dead = (way: string, force = 1.4, lost: string[] = []) => ({ lost, blow: { x: 0, z: -1, force, way } }) as unknown as D;
it('no two that fall one after the other fall alike', () => { for (const d of [dead('left'), dead('right'), dead('thrust'), dead('down'), dead('up'), dead('left', 5), dead('left', 1, ['head']), dead('right', 1, ['half'])]) { let was = ''; for (let i = 0; i < 12; i++) { const id = dieOf(d, 'front'); expect(DIE_ACTS[id], id).toBeTruthy(); expect(id).not.toBe(was); was = id; } } });
it('dies of what struck him', () => { const k = (d: D) => dieOf(d, 'front').split('/')[1]; expect(k(dead('left'))).toBe('spin'); expect(k(dead('thrust'))).toBe('fold'); expect(k(dead('left', 5))).toBe('flung'); expect(k(dead('left', 1.4, ['armR', 'head']))).toBe('headless'); expect(k(dead('left', 5, ['half']))).toBe('half'); });
it('is turned the way the blade went', () => { const out: number[] = []; for (const [way, s] of [['left', -1], ['right', 1]] as const) for (let i = 0; i < 6; i++) expect(Math.sign(wayAt(DIE_ACTS[dieOf(dead(way), 'front')].go!, 0.3, out)[0]), way).toBe(s); });
it('ends every fall on the ground', () => { for (const [id, a] of Object.entries({ ...DIE_ACTS, ...GRAPPLE_ACTS })) if (id.startsWith('die')) expect(wayAt(a.go!, 3, [])[2], id).toBeCloseTo(0); });
