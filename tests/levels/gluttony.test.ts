import { describe, expect, it } from 'vitest';
import gluttony from '../../src/levels/gluttony.ts';
import { G } from '../../src/levels/gluttony/plan.ts';
import { EXPERT, NOVICE, play } from '../../src/bot/bot.ts';
import { Sim } from '../../src/sim/sim.ts';
import { NO_INPUT } from '../../src/sim/types.ts';

const placed = (x: number, y: number, z: number) => { const s = new Sim({ ...gluttony, spawn: { x, y, z }, enemies: [], triggers: [], strikes: [] }); for (let i = 0; i < 30; i++) s.step(NO_INPUT); return s; };
describe('gluttony', () => {
  it('is finished by the expert on 20 seeds', () => { for (let s = 1; s <= 20; s++) { const r = play(new Sim(gluttony, s), EXPERT, s); expect(r.ok, JSON.stringify(r)).toBe(true); } });
  it('is no trap for a novice', () => { let d = 0; for (let s = 1; s <= 10; s++) { const r = play(new Sim(gluttony, s), NOVICE, s); expect(r.ok, JSON.stringify(r)).toBe(true); d += r.deaths; } expect(d / 10).toBeLessThan(4); });
  it('drowns whoever stands still in the mire, spares whoever stands on a table, and takes the full belly sooner', () => {
    const drown = (x: number, y: number, z: number, fed = false) => { const s = placed(x, y, z); if (fed) (s as unknown as { act(a: unknown): void }).act({ do: 'switch', id: 'glut', on: true }); for (let i = 0; i < 600; i++) { s.step(NO_INPUT); if (s.player.state === 'dead') return i; } return Infinity; };
    const hungry = drown(-4, 0, -70); expect(hungry).toBeLessThan(400); expect(drown(0, 1.8, -61)).toBe(Infinity); expect(drown(-4, 0, -70, true)).toBeLessThan(hungry * 0.7);
  });
  it('heals whoever eats at the tables, and weighs on them for a while', () => {
    G.feasts.forEach(([x, y, z], i) => {
      const s = new Sim({ ...gluttony, spawn: { x, y, z }, enemies: [], strikes: [], triggers: gluttony.triggers.filter(t => t.id.startsWith('feast')) }); for (let t = 0; t < 30; t++) s.step(NO_INPUT); s.player.hp = 30;
      expect(s.prompt()?.id).toBe(`feast-${i}`); s.step({ ...NO_INPUT, interact: true }); s.step(NO_INPUT); expect(s.player.hp).toBeGreaterThan(90); expect(s.can('sprint')).toBe(false); expect(s.isOn('glut')).toBe(true);
      for (let t = 0; t < 60 * 19; t++) s.step(NO_INPUT); expect(s.can('sprint')).toBe(true); expect(s.isOn('glut')).toBe(false);
    });
  });
  it('turns the rule round: the torrent cannot be crossed without its current', () => {
    expect(play(new Sim({ ...gluttony, winds: gluttony.winds.filter(w => w.dir.z >= 0) }, 1), EXPERT, 1).ok).toBe(false);
  });
  it('has no way round the granary through the mire', () => {
    for (const x of [-34, -28, -15, 15, 28, 34]) { const s = placed(x, 0, -245); for (let i = 0; i < 900; i++) s.step({ ...NO_INPUT, mz: -1, sprint: true, jump: i % 40 < 3 }); expect(s.player.p.z).toBeGreaterThan(G.granary.z); }
  });
  /** Sprints through the points in order, jumping whenever it gets nowhere. */
  const force = (s: Sim, path: [number, number][], secs: number, jumpAt?: number) => { let i = 0, still = 0; for (let t = 0; t < secs * 60 && i < path.length; t++) { if (s.cutscene) s.endCutscene(); const P = s.player.p, dx = path[i][0] - P.x, dz = path[i][1] - P.z, d = Math.hypot(dx, dz) || 1; if (d < 0.8) { i++; still = 0; continue; } still++; s.step({ ...NO_INPUT, mx: dx / d, mz: dz / d, sprint: true, jump: i === jumpAt ? still % 8 < 4 : still > 90 && t % 30 < 3 }); } return s.player.p; };
  it('has no way over the walls round Cerberus', () => {
    for (const x of [-1, 1]) { const s = placed(x * 9.2, 8, -270); const p = force(s, [[x * 9.2, -275.4], [x * 9.2, -279.6], [x * 26, -279.6], [x * 27.4, -285], [x * 27.4, -337.8], [x * 27.4, -342]], 40, 1); expect(p.z, `${x}`).toBeGreaterThan(G.nave.z - 28); }
  });
  it('has no way past the larder through the filth', () => { for (const x of [-34, -20, 4.2, 20, 34]) expect(force(placed(x, 0, -195), [[x, -240]], 20).z, `${x}`).toBeGreaterThan(-202.2); });
  it('lets the first of each foe be dropped on from above', () => {
    for (const [x, y, z, id] of [[-6, 5.2, -111.4, 'y1'], [-12, 10.4, -164.4, 'l1'], [-1.6, -6.6, -509.4, 'b1']] as const) {
      const s = new Sim({ ...gluttony, spawn: { x, y, z }, triggers: [], strikes: [] }), foe = s.enemies.find(e => e.id === id)!; for (let i = 0; i < 180; i++) s.step(NO_INPUT); expect(foe.state, id).toBe('idle');
      s.step({ ...NO_INPUT, attack: true }); for (let i = 0; i < 60; i++) s.step(NO_INPUT); expect(foe.state, id).toBe('dead');
    }
  });
  it('gives Cerberus the ground docs/GUARDIANS.md asks for', () => {
    G.stubs.forEach(([x, z], i) => G.stubs.forEach(([a, b], j) => { if (i !== j) expect(Math.hypot(x - a, z - b)).toBeGreaterThanOrEqual(8); }));
    expect(G.stubs.length).toBeGreaterThanOrEqual(4); expect(G.earth.length).toBeGreaterThanOrEqual(4);
    for (const [x, z] of G.earth) expect(Math.hypot(x, z - G.beast)).toBeGreaterThanOrEqual(10);
    const a = gluttony.guardians![0]; if (a.kind !== 'cerberus') throw new Error('no dog');
    for (const s of gluttony.solids) if (Math.abs(s.c.x - a.arena.c.x) < a.arena.h.x && Math.abs(s.c.z - a.arena.c.z) < a.arena.h.z) expect(s.c.y - s.h.y, s.id).toBeLessThan(a.p.y);
    for (const e of gluttony.enemies) expect(Math.hypot(e.p.x - a.p.x, e.p.z - a.p.z), e.id).toBeGreaterThan(30);
  });
  it('keeps the grate down until all three throats are quiet', () => {
    const past = (won: boolean) => { const s = new Sim({ ...gluttony, spawn: { x: -3, y: -6, z: G.nave.z - 21 }, enemies: [], guardians: [], strikes: [], triggers: gluttony.triggers.filter(t => t.id === 'quiet') }); if (won) s.fired.add('cerberus.won');
      for (let i = 0; i < 300; i++) s.step(NO_INPUT); for (let i = 0; i < 400; i++) s.step({ ...NO_INPUT, mz: -1, sprint: true, jump: i % 40 < 3 }); return s.player.p; };
    expect(past(false).z).toBeGreaterThan(G.nave.z - 23.3); expect(past(true).z).toBeLessThan(G.nave.z - 25);
  });
});
