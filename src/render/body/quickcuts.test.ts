import { describe, expect, it } from 'vitest';
import { type QuickId } from '../../sim/combat/moves.ts';
import { QUICK, QUICK_ACTS, QUICK_CUTS } from './quickcuts.ts';
import { mapped, takeAt, wayAt } from './takes.ts';

describe('quick kills', () => {
  it('are over in under a second, and dead before the end', () => { expect(Object.keys(QUICK).length).toBeGreaterThanOrEqual(6); for (const [n, q] of Object.entries(QUICK)) { expect(q.dur, n).toBeGreaterThanOrEqual(0.5); expect(q.dur, n).toBeLessThanOrEqual(0.9); expect(q.kill, n).toBeLessThan(q.dur); expect(q.stops.at(-1)!.at, n).toBe(q.kill); } });
  it('have both halves, and a pose for every take that asks for one', () => { for (const n in QUICK) for (const s of ['hero', 'foe']) { const id = `quick/${n}/${s}`, a = QUICK_ACTS[id]; expect(a, id).toBeTruthy(); if (a.takes.some(k => k.clip === null)) expect(QUICK_CUTS[id], id).toBeTruthy(); for (let i = 1; i < a.takes.length; i++) expect(a.takes[i].at).toBeGreaterThan(a.takes[i - 1].at); } });
  it('put the recorded contact on the tick the sim stops at', () => { for (const n in QUICK) for (const k of QUICK_ACTS[`quick/${n}/hero`].takes) if (k.hit) expect(QUICK[n as QuickId].stops.some(s => Math.abs(s.at - k.hit![0]) < 0.021), n).toBe(true); });
  it('go from take to take and never past a key', () => {
    const a = { takes: [{ at: 0, clip: 'a' }, { at: 0.3, clip: 'b', map: [[0.3, 1], [0.5, 2]] as const }] }; expect([0, 0.29, 0.3, 2].map(t => takeAt(a, t))).toEqual([0, 0, 1, 1]); expect(mapped(a.takes[1], 0.4, { dur: 5 } as never)).toBeCloseTo(1.5); expect(mapped(a.takes[1], 9, { dur: 5 } as never)).toBe(5);
    const out: number[] = [], go = [[0, 0], [0.2, 90], [0.4, 90], [0.6, 360]] as const; let was = 0; for (let t = 0; t < 0.7; t += 0.01) { wayAt(go, t, out); expect(out[0]).toBeGreaterThanOrEqual(was - 1e-9); expect(out[0]).toBeLessThanOrEqual(360 + 1e-9); was = out[0]; }
  });
});
