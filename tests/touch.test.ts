import { afterEach, describe, expect, it } from 'vitest';
import { field, type Lie, type Stamp } from '../src/render/elements/field.ts';
import { MARK } from '../src/render/fight/scuffs.ts';
import { lands } from '../src/render/fx/particles.ts';
import { Touch } from '../src/render/fight/touch.ts';
import type { Edge } from '../src/render/fight/path.ts';
import { World } from '../src/sim/world.ts';
import { DT, v } from '../src/sim/math.ts';

/** A stone floor, and a wall whose face stands at x 3. */
function place(lie: Lie | null = null) {
  const world = new World([{ id: 'floor', c: v(0, -1, 0), h: v(20, 1, 20), yaw: 0, skin: 'rock' }, { id: 'wall', c: v(4, 2, 0), h: v(1, 3, 20), yaw: 0, skin: 'rock' }]), sim = { world, time: 0, matter: { blocks: [] as { p: { x: number; y: number; z: number }; r: number; top: number }[] } }, marks: { kind: number; n: number[]; p: { x: number; y: number } }[] = [], thrown: Record<string, number> = {}, stamps: Stamp[] = [];
  const count = (k: string) => (_p: unknown, _d: unknown, n: number) => { thrown[k] = (thrown[k] ?? 0) + n; }, spray = { sparks: count('sparks'), puff: count('puff'), chips: count('chips'), flare() {} }, scuffs = { put: (kind: number, p: { x: number; y: number }, _a: number, _b: number, _c: number, x: number, y: number, z: number) => marks.push({ kind, p, n: [x, y, z] }) };
  field.lie = lie ? () => lie : null; field.stamp = s => { stamps.push(s); }; const t = new Touch(sim as never, spray as never, scuffs as never);
  const cut = (from: Edge, to: Edge, live = true, n = 8) => { t.blade('a', from, 0, live); for (let i = 1; i <= n; i++) { t.begin(); sim.time += DT; t.blade('a', from.map((q, j) => q + (to[j]! - q) * i / n) as Edge, DT, live); if (t.rang.length) thrown.rang = (thrown.rang ?? 0) + t.rang.length; } };
  return { t, cut, marks, thrown, stamps, sim };
}
const own = Object.getPrototypeOf(field).stamp; afterEach(() => { field.lie = null; field.stamp = own; });

describe('a blade', () => {
  it('that passes over the floor touches nothing', () => { const q = place(); q.cut([0, 1, 0, 1, 0.5, -1], [0, 1, 0, 1, 0.5, 1]); expect(q.marks).toEqual([]); expect(q.thrown).toEqual({}); });
  it('drawn through the floor strikes once, throws sparks and leaves one scar along it', () => { const q = place(); q.cut([0, 1, 0, 1, -0.1, -1], [0, 1, 0, 1, -0.1, 1]); expect(q.thrown.rang).toBe(1); expect(q.thrown.sparks).toBeGreaterThan(15); expect(q.marks.length).toBeGreaterThan(4); for (const m of q.marks) { expect(m.kind).toBe(MARK.score); expect(m.n).toEqual([0, 1, 0]); expect(m.p.y).toBeCloseTo(0); } });
  it('strikes sparks from a thrown stone and leaves no scar on it, for the stone may roll away', () => {
    const q = place(); q.sim.world.add({ id: 'matter-1', c: v(1, 0.4, 0), h: v(0.6, 0.4, 0.6), yaw: 0, skin: 'rock' }); q.sim.matter.blocks.push({ p: v(1, 0, 0), r: 0.6, top: 0.8 });
    q.cut([0.9, 1.6, 0, 1, 0.6, -0.4], [0.9, 1.6, 0, 1, 0.6, 0.4]); expect(q.thrown.sparks).toBeGreaterThan(5); expect(q.marks).toEqual([]);
  });
  it('scars a wall on its face, looking outward', () => { const q = place(); q.cut([2, 1.5, -0.3, 3.4, 1.5, -1], [2, 1.5, 0.3, 3.4, 1.5, 1]); expect(q.marks.length).toBeGreaterThan(3); for (const m of q.marks) { expect(m.p.x).toBeCloseTo(3, 1); expect(m.n[0]).toBeCloseTo(-1, 1); } });
  it('at rest on the stone, or merely carried, does nothing', () => { const q = place(); q.cut([0, 1, 0, 1, -0.05, 0], [0, 1, 0, 1, -0.05, 0.05]); q.cut([0, 1, 0, 1, -0.1, -1], [0, 1, 0, 1, -0.1, 1], false); expect(q.marks).toEqual([]); expect(q.thrown).toEqual({}); });
  it('in ash finds no stone: it ploughs, without a spark', () => { const q = place({ ash: 1, water: 0 }); q.cut([0, 1, 0, 1, -0.1, -1], [0, 1, 0, 1, -0.1, 1]); expect(q.thrown.sparks).toBeUndefined(); expect(q.thrown.puff).toBeGreaterThan(0); expect(q.stamps.length).toBeGreaterThan(3); });
});
describe('what comes down', () => {
  it('throws up ash where ash lies, and nothing where the stone is bare', () => { const k = { x: 0, y: 0.1, z: 0, speed: 6, handle: 1, on: 'world' as const }, a = place({ ash: 1, water: 0 }); a.t.knock(k); const b = place({ ash: 0, water: 0 }); b.t.knock(k); expect(a.thrown.puff).toBeGreaterThan(5); expect(b.thrown.puff).toBeUndefined(); expect(a.stamps[0]!.press).toBeGreaterThan(0.7); });
  it('in snow and in filth breaks no stone: it digs a pit and throws up what lies there', () => { for (const of of ['snow', 'mud'] as const) { const q = place({ ash: 1, water: 0, of }); q.t.begin(); q.t.shatter(v(0, 0, 0), 3); expect(q.stamps.some(s => s.crack)).toBe(false); expect(q.stamps[0]!.press).toBe(1); expect(q.thrown.puff).toBeGreaterThan(20); expect(q.thrown.sparks).toBeUndefined(); } });
  it('presses the harder the faster it fell', () => { const q = place({ ash: 1, water: 0 }), k = { x: 0, y: 0.1, z: 0, handle: 1, on: 'world' as const }; q.t.begin(); q.t.knock({ ...k, speed: 3 }); q.t.knock({ ...k, speed: 10 }); expect(q.stamps[1]!.r).toBeGreaterThan(q.stamps[0]!.r); expect(q.stamps[1]!.press!).toBeGreaterThan(q.stamps[0]!.press!); });
  it('in the air marks nothing', () => { const q = place(); q.t.knock({ x: 0, y: 1.4, z: 0, speed: 9, handle: 1, on: 'world' }); expect(q.stamps).toEqual([]); });
  it('walks with a left foot and a right, and only a giant breaks the floor', () => { const walk = (size: number) => { const q = place({ ash: 1, water: 0 }); let broke = 0; for (let i = 0; i < 120; i++) if (q.t.step('e', v(0, 0, -i * 0.05), 0, size, DT)) broke++; return { broke, xs: q.stamps.map(s => Math.sign(s.x)) }; }; const man = walk(1), great = walk(1.42); expect(man.broke).toBe(0); expect(great.broke).toBeGreaterThan(3); expect(man.xs.length).toBeGreaterThan(5); for (let i = 1; i < man.xs.length; i++) expect(man.xs[i]).toBe(-man.xs[i - 1]!); });
});

it('a spark comes down when the card says it does', () => {
  const p = { y: 1.4, vy: 3, floor: 0, gravity: -16, drag: 2.2, life: 1.2 }, t = lands(p), y = (t: number) => p.y + p.vy * (1 - Math.exp(-p.drag * t)) / p.drag + p.gravity * t * t / 2;
  expect(t).toBeGreaterThan(0.2); expect(Math.abs(y(t) - 0.012)).toBeLessThan(0.02);
  expect(lands({ ...p, life: 0.1 })).toBe(1e3); expect(lands({ ...p, floor: -1e4 })).toBe(1e3);
  // Struck from the floor itself it rises first.
  expect(lands({ ...p, y: -0.01, vy: 4 })).toBeGreaterThan(0.2);
});
