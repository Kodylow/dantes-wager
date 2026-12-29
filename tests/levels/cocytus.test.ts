import { describe, expect, it } from 'vitest';
import cocytus from '../../src/levels/cocytus.ts';
import { ALBERIGO, BOCCA, BROTHERS, EPHIALTES, HOLE, LAKE, local, polar, yawAt } from '../../src/levels/cocytus/plan.ts';
import { Sim } from '../../src/sim/sim.ts';
import { EXPERT, play } from '../../src/bot/bot.ts';
import type { Level, RoutePoint, V3 } from '../../src/sim/types.ts';

const from = (p: V3, yaw: number, route: RoutePoint[], o: Partial<Level> = {}): Sim => new Sim({ ...cocytus, spawn: p, yaw, route, triggers: [], enemies: [], ...o });
const reach = (s: Sim, limit = 60) => { const to = s.level.route.at(-1)!.p; play(s, EXPERT, 1, limit); return Math.hypot(s.player.p.x - to.x, s.player.p.y - to.y, s.player.p.z - to.z); };

describe('cocytus', () => {
  it('is finished on 20 of 20 seeds without a death', () => { for (let s = 1; s <= 20; s++) { const r = play(new Sim(cocytus, s), EXPERT, s); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBe(0); } });
  it("needs Nimrod's horn to cross the broken margin", () => expect(play(new Sim({ ...cocytus, winds: [] }), EXPERT, 1, 240).ok).toBe(false));
  it('lets a climber reach the crown of Ephialtes and look for Briareus', () => {
    const p = (x: number, r: number, y: number) => local(EPHIALTES.a, x, r, y);
    expect(reach(from(p(0, 107, 13.3), yawAt(EPHIALTES.a), [{ p: p(0, 104, 20.6), mode: 'climb' }]))).toBeLessThan(1.5);
  });
  it('leads on foot to the souls who can be asked', () => {
    for (const [g, a, r] of [[BROTHERS, 104, 88], [BOCCA, 218, 62]] as const) { const to = polar(g.a + 1.5, g.r + 1.6, LAKE); expect(reach(from(polar(a, r, LAKE), 0, [{ p: to, mode: 'run' }])), `${g.a}`).toBeLessThan(1.6); }
  });
  it('plays every scene the way needs, in order', () => {
    const s = new Sim(cocytus, 1), seen: string[] = [], end = s.endCutscene.bind(s); s.endCutscene = () => { seen.push(s.cutscene!); end(); }; play(s, EXPERT, 1);
    expect(seen).toEqual(['towers', 'nimrod', 'antaeus', 'mast', 'ugolino', 'alberigo', 'unkept'].map(x => `cocytus-${x}`));
  });
  it('keeps the quiet places quiet: no foe wakes near Ugolino or Alberigo', () => { for (const q of [HOLE, ALBERIGO]) { const c = polar(q.a, q.r); for (const e of cocytus.enemies) for (const w of [e.p, ...(e.patrol ?? [])]) expect(Math.hypot(w.x - c.x, w.z - c.z)).toBeGreaterThan(18); } });
});
