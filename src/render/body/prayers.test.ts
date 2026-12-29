import { expect, it } from 'vitest';
import { DOOM, DOOMS, type DoomKind } from '../../sim/arsenal/doom.ts';
import { POWERS } from '../../sim/arsenal/powers.ts';
import { PRAY_ACTS, PRAY_CUTS } from './prayers.ts';
import { wayAt } from './takes.ts';

it('has a body for everything he can ask, open at the moment it is granted', () => {
  for (const p of Object.values(POWERS)) { expect(PRAY_CUTS[`pray/${p.id}`]?.marks, p.id).toEqual([p.at]); expect(PRAY_CUTS[`pray/${p.id}`].dur, p.id).toBeCloseTo(p.dur); }
  for (const k of Object.keys(DOOMS) as DoomKind[]) expect(PRAY_CUTS[`pray/wrath/${k}`]?.marks, k).toEqual([DOOM.at]);
});
it('is on the ground when it lands', () => { for (const [id, a] of Object.entries(PRAY_ACTS)) if (a.go) expect(wayAt(a.go, DOOM.at, [])[2], id).toBeCloseTo(0); });
