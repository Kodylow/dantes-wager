import { describe, expect, it } from 'vitest';
import { ASHEN, Kit, level } from '../src/levels/kit.ts'; import { LEVELS } from '../src/levels/index.ts'; import { Sim } from '../src/sim/sim.ts'; import { NO_INPUT, type Input, type Level } from '../src/sim/types.ts'; import { brink } from '../src/sim/offer.ts'; import { T } from '../src/sim/tuning.ts'; import { v, yawOf } from '../src/sim/math.ts';
/** The leap of faith: the sign he is given and the key he presses must be one and the same thing. */
const bare = (l: Level) => new Sim({ ...l, enemies: [], triggers: [], strikes: [], winds: [], hazards: [] }, 1), go = (s: Sim, i: Partial<Input>) => s.step({ ...NO_INPUT, ...i });
const put = (s: Sim, x: number, y: number, z: number, yaw: number) => { Object.assign(s.player, { p: { x, y, z }, state: 'ground', yaw }); s.player.vel = { x: 0, y: 0, z: 0 }; go(s, {}); go(s, {}); };
/** Presses jump once and says whether a dive came of it. */
const press = (s: Sim, i: Partial<Input> = {}) => { for (let k = 0; k < 150; k++) if (go(s, { ...i, jump: k === 0 }).some(e => e.t === 'dive')) return true; return false; };
const wood = LEVELS.wood!, leap = wood.leaps[0], lip = () => { const s = bare(wood), b = brink((x, z, y) => s.world.ground(x, z, y), leap)!; return { s, b, yaw: yawOf(b.dir.x, b.dir.z) }; };

describe('a leap of faith', () => {
  it('is promised exactly where the key makes it, whichever way he looks, in every level', () => {
    let yes = 0, no = 0; for (const [id, level] of Object.entries(LEVELS)) for (const [n, l] of level!.leaps.entries()) {
      const { c, h } = l.zone, w = bare(level!).world; for (let i = 0; i < 40; i++) {
        const a = (n * 7 + i * 13) % 40 / 40, b = (n * 5 + i * 17) % 23 / 23, x = c.x + (a * 2 - 1) * (h.x + 2), z = c.z + (b * 2 - 1) * (h.z + 2), g = w.ground(x, z, c.y + h.y); if (!g || Math.abs(g.y - c.y) > h.y || w.blocked(x, g.y, z, 0.3, 1.6)) continue;
        const s = bare(level!); put(s, x, g.y + 0.02, z, i * 1.7); if (s.player.state !== 'ground' || Math.hypot(s.player.p.x - x, s.player.p.z - z) > 0.3) continue; const said = !!s.brink?.ready; if (said) yes++; else no++;
        expect(press(s), `${id} ${n} at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(said);
      }
    } expect(yes).toBeGreaterThan(300); expect(no).toBeGreaterThan(40);
  });
  it('is known of before he gets there, and the sign grows as he comes', () => {
    const gate = LEVELS.gate!, s = bare(gate), b = brink((x, z, y) => s.world.ground(x, z, y), gate.leaps[0])!; let last = -1, seen = 0; put(s, b.p.x - b.dir.x * 10, b.p.y + 0.02, b.p.z - b.dir.z * 10, yawOf(b.dir.x, b.dir.z));
    for (let k = 0; k < 90 && !s.brink?.ready; k++) { go(s, { mx: b.dir.x, mz: b.dir.z }); if (s.brink) { seen++; expect(s.brink.k).toBeGreaterThanOrEqual(last - 1e-6); last = s.brink.k; } } expect(seen).toBeGreaterThan(10); expect(s.brink?.ready).toBe(true); expect(s.brink!.p!.x).toBeCloseTo(b.p.x, 3);
  });
  it('takes a press that comes just after he has walked off the edge', () => {
    const { s, b, yaw } = lip(); put(s, b.p.x - b.dir.x, b.p.y + 0.02, b.p.z - b.dir.z, yaw); let t = 0; while (s.player.state === 'ground' && t++ < 120) go(s, { mx: b.dir.x, mz: b.dir.z }); expect(s.player.state).toBe('air');
    for (let k = 0; k < Math.floor(T.faith.late * 60) - 4; k++) go(s, { mx: b.dir.x, mz: b.dir.z }); expect(s.brink?.ready).toBe(true); expect(press(s, { mx: b.dir.x, mz: b.dir.z })).toBe(true);
    for (let k = 0; k < 300 && s.player.state === 'dive'; k++) go(s, {}); expect(s.deaths).toBe(0); expect(Math.hypot(s.player.p.x - leap.to.x, s.player.p.z - leap.to.z)).toBeLessThan(4);
  });
  it('forgives a step too few, but not a wall between, and never takes a step down beside the place for a leap', () => {
    // A ledge that ends at z -6, and the place to leap from is its last two metres.
    const ledge = (wall: boolean) => { const k = new Kit(); k.slab(0, 0, -2, 12, 8, 4); k.slab(0, -20, -14, 12, 8, 1); if (wall) k.wall(0, 0, -3.8, 12, 0.2, 3); return new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: v(0, 0, 0), yaw: 0, killY: -60, triggers: [], leaps: [{ zone: { c: v(0, 1, -5), h: v(3, 3, 1) }, to: v(0, -20, -13) }] })); };
    const s = ledge(false); put(s, 0, 0.02, -3.5, 0); expect(s.brink?.ready).toBe(true); expect(press(s)).toBe(true);
    const a = ledge(false); put(a, 3.4, 0.02, -5, -Math.PI / 2); expect(a.brink?.ready ?? false).toBe(false); expect(go(a, { mx: 1, jump: true }).some(e => e.t === 'jump')).toBe(true);
    const w = ledge(true); put(w, 0, 0.02, -3.4, 0); expect(w.brink?.ready ?? false).toBe(false); expect(press(w)).toBe(false);
  });
  it('ends in a roll if he is still steering, on his back in the heap if not, and he gets up when he is asked to', () => {
    const fall = (mx: number, mz: number) => { const { s, b, yaw } = lip(); put(s, b.p.x, b.p.y + 0.02, b.p.z, yaw); expect(press(s)).toBe(true); const i = { mx, mz }; for (let k = 0; k < 300 && s.player.move; k++) go(s, i); return s; }, { b } = lip();
    const on = fall(b.dir.x, b.dir.z).player; expect(on.state).toBe('ground'); expect(on.tumble).toBeGreaterThan(0); expect(Math.hypot(on.vel.x, on.vel.z)).toBeGreaterThan(5);
    const s = fall(0, 0), P = s.player; expect(P.state).toBe('dive'); for (let k = 0; k < 60; k++) go(s, {}); expect(P.nest).toBeGreaterThan(0.9); expect(P.state).toBe('dive'); expect(s.untouchable).toBe(true);
    for (let k = 0; k < 45; k++) go(s, { mx: 1 }); expect(P.state).toBe('ground'); expect(P.nest).toBe(0); const t = fall(0, 0); for (let k = 0; k < (T.faith.lie + T.faith.rise + 0.2) * 60; k++) go(t, {}); expect(t.player.state).toBe('ground');
  });
  it('but not long after: then he falls', () => { const { s, b, yaw } = lip(); put(s, b.p.x - b.dir.x, b.p.y + 0.02, b.p.z - b.dir.z, yaw); let t = 0; while (s.player.state === 'ground' && t++ < 120) go(s, { mx: b.dir.x, mz: b.dir.z }); for (let k = 0; k < T.faith.late * 60 + 4; k++) go(s, {}); expect(s.brink).toBeNull(); expect(press(s)).toBe(false); });
  it('draws him back from a deadly edge that has none, and never from one that has', () => {
    const { s, b, yaw } = lip(); put(s, b.p.x, b.p.y + 0.02, b.p.z, yaw); for (let k = 0; k < 60; k++) go(s, {}); expect(s.verge).toBe(0);
    const t = bare({ ...wood, leaps: [] }); put(t, b.p.x, b.p.y + 0.02, b.p.z, yaw); for (let k = 0; k < 60; k++) go(t, {}); expect(t.verge).toBeGreaterThan(0.9); for (let k = 0; k < 60; k++) go(t, { mx: -b.dir.x, mz: -b.dir.z }); expect(t.verge).toBeLessThan(0.1);
  });
});
