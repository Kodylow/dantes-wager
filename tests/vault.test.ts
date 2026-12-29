import { describe, expect, it } from 'vitest';
import { arena } from '../tools/combat.ts';
import { at, Kit } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type EnemyKind } from '../src/sim/types.ts';

/** A block `h` high in the middle, the hero on it or beside it, a foe the other way. */
const table = (kind: EnemyKind, h: number, up: boolean) => {
  const l = arena([kind]), k = new Kit(); k.slab(0, h, 0, 6, 6, h); const s = new Sim({ ...l, solids: [...l.solids, ...k.solids.map(q => ({ ...q, id: 'table' }))] }), P = s.player, e = s.enemies[0];
  Object.assign(P.p, up ? at(0, h, 0) : at(0, 0, 4.4)); Object.assign(e.p, up ? at(0, 0, 4.5) : at(0, h, 1)); e.state = 'chase'; e.seen = 1; s.fight.token = 99; return { s, e };
};
const climbs = (kind: EnemyKind, h: number, up: boolean) => { const { s, e } = table(kind, h, up); let leapt = false; for (let i = 0; i < 60 * 8; i++) { s.fight.token = 99; s.step(NO_INPUT); leapt ||= e.state === 'vault'; } return { leapt, y: e.p.y }; };

describe('high ground', () => {
  it('is no refuge from an umbra or a hound', () => { for (const k of ['umbra', 'hound'] as const) for (const h of [1.6, 2.6]) { const r = climbs(k, h, true); expect(r.leapt, `${k} ${h}`).toBe(true); expect(r.y).toBeCloseTo(h, 1); } });
  it('is left again when he drops off it', () => { const r = climbs('umbra', 2.6, false); expect(r.leapt).toBe(true); expect(r.y).toBeCloseTo(0, 1); });
  it('stops them when it is too high, and always stops brutes', () => { expect(climbs('umbra', 4, true).leapt).toBe(false); expect(climbs('brute', 2, true).leapt).toBe(false); });
});
