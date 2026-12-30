import { describe, expect, it } from 'vitest';
import type { Lost } from '../../sim/types.ts';
import { goingOn } from '../horde/wreck.ts';
import { PARTS } from '../horde/limp.ts';
import { fallOf, LET_GO, reelOf, STRUCK_ACTS } from './struck.ts';

const dead = (way: string, lost: Lost[] = []) => ({ lost, blow: { x: 0, z: -1, force: 1.4, way } }) as unknown as Parameters<typeof fallOf>[0];
const shot = (id: string | null) => STRUCK_ACTS[id!]!.takes[0]!;
describe('men who are struck as a stuntman was', () => {
  it('has a take for every way a blade goes, and never the same one twice running', () => { for (const way of ['left', 'right', 'up', 'down', 'thrust', 'round']) { let was = ''; for (let i = 0; i < 6; i++) { const id = fallOf(dead(way), 'front')!; expect(STRUCK_ACTS[id], id).toBeTruthy(); expect(id).not.toBe(was); was = id; } } });
  it('gives the cut from the other side to the same man in a glass', () => { for (let i = 0; i < 3; i++) { expect(shot(fallOf(dead('left'), 'front')).mirror).toBe(true); expect(shot(fallOf(dead('right'), 'front')).mirror).toBeFalsy(); } });
  it('leaves to his own weight whoever has lost what he stood on', () => { expect(fallOf(dead('left', ['legL']), 'front')).toBeNull(); expect(fallOf(dead('left', ['half']), 'front')).toBeNull(); expect(fallOf(dead('left', ['armR']), 'front')).toBeTruthy(); });
  it('throws on his face whoever is struck from behind', () => { for (const way of ['down', 'thrust']) expect(shot(fallOf(dead(way), 'back')).clip).toMatch(/fell/); for (const way of ['left', 'right', 'round']) expect(shot(fallOf(dead(way), 'back')).clip).toMatch(/reap/); expect(reelOf({ way: 'left', side: 'back' }, false)).toBeNull(); });
  it('flings him open when his blade was beaten aside, and not when he was cut', () => { expect(shot(reelOf({ way: 'left', side: 'front' }, true)).clip).toMatch(/wide/); expect(shot(reelOf({ way: 'left', side: 'front' }, false)).clip).toMatch(/ribsL/); expect(shot(reelOf({ way: 'right', side: 'front' }, false)).clip).toMatch(/ribsR/); });
  it('lets him go before he would lie still in the air', () => { expect(LET_GO.most).toBeLessThanOrEqual(1.2); });
});
describe('one who goes on falling', () => {
  const at = (x: number, y: number, a: number) => PARTS.flatMap(() => [x, y, 0, 0, Math.sin(a / 2), 0, Math.cos(a / 2)]);
  it('has the speed and the turn he had', () => { for (const g of goingOn(at(0, 1, 0), at(0.02, 0.95, 0.05), 1 / 60)) { expect(g.v.x).toBeCloseTo(1.2); expect(g.v.y).toBeCloseTo(-3); expect(g.w.y).toBeCloseTo(3); expect(Math.abs(g.w.x) + Math.abs(g.w.z)).toBeCloseTo(0); } });
  it('is not flung by a jump in the take', () => { for (const g of goingOn(at(0, 1, 0), at(1, 1, 3), 1 / 60)) { expect(Math.hypot(g.v.x, g.v.y, g.v.z)).toBeLessThanOrEqual(6.01); expect(Math.hypot(g.w.x, g.w.y, g.w.z)).toBeLessThanOrEqual(9.01); } });
});
