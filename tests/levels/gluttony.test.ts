import { describe, expect, it } from 'vitest';
import gluttony from '../../src/levels/gluttony.ts';
import { G } from '../../src/levels/gluttony/plan.ts';
import { Bot, EXPERT, NOVICE, play } from '../../src/bot/bot.ts';
import { arrive } from '../../src/sim/passage.ts';
import { Sim } from '../../src/sim/sim.ts';
import { NO_INPUT } from '../../src/sim/types.ts';
import { World } from '../../src/sim/world.ts';

const placed = (x: number, y: number, z: number) => { const s = new Sim({ ...gluttony, spawn: { x, y, z }, enemies: [], triggers: [], strikes: [] }); for (let i = 0; i < 30; i++) s.step(NO_INPUT); return s; };
describe('gluttony', () => {
  for (const from of [1, 6, 11, 16]) it(`is finished by the expert on seeds ${from} to ${from + 4}`, () => { for (let s = from; s < from + 5; s++) { const r = play(new Sim(gluttony, s), EXPERT, s); expect(r.ok, JSON.stringify(r)).toBe(true); } });
  const falls: number[] = [];
  it.each([1, 4, 7, 10])('is no trap for a novice, three runs from %i', a => { for (let i = a; i < Math.min(a + 3, 11); i++) { const r = play(new Sim(gluttony, i), NOVICE, i); expect(r.ok, JSON.stringify(r)).toBe(true); falls.push(r.deaths); } });
  it('fells the novice less than four times on average', () => { expect(falls.length).toBe(10); expect(falls.reduce((a, d) => a + d, 0) / 10).toBeLessThan(4); });
  it('drowns whoever stands still in the mire, spares whoever stands on a table, and takes the full belly sooner', () => {
    const drown = (x: number, y: number, z: number, fed = false) => { const s = placed(x, y, z); if (fed) (s as unknown as { act(a: unknown): void }).act({ do: 'switch', id: 'glut', on: true }); for (let i = 0; i < 600; i++) { s.step(NO_INPUT); if (s.player.state === 'dead') return i; } return Infinity; };
    const hungry = drown(-4, 0, -70); expect(hungry).toBeLessThan(400); expect(drown(0, 1.8, -61)).toBe(Infinity); expect(drown(-4, 0, -70, true)).toBeLessThan(hungry * 0.7);
  });
  it('needs all three blocks to get out of the hall, whatever the order', () => {
    for (const id of ['race', 'rings', 'wheel']) expect(play(new Sim({ ...gluttony, triggers: gluttony.triggers.filter(t => t.id !== `lever-${id}`), strikes: [] }, 1), EXPERT, 1).ok, id).toBe(false);
  });
  it('cannot be left by a leap from the rings, the towers or the wheel while any one block still hangs', () => {
    const H = G.hall, from: [number, number, number][] = [[5, 9, -92], [0, 9, -92], [-6.4, 9, -93], [-13.4, 9, -93.4], [-14.8, 9, -93.4], [-18, 5, -92.4], [-26, 6.4, -89], [-27, 12, -84], [-20.6, 2.4, -92], [26, 10.2, -94.6]];
    for (const up of [0, 1, 2]) for (const [x, y, z] of from) for (const [bx] of [...H.blocks, [x, 0] as const]) { const s = placed(x, y, z); if (Math.abs(s.player.p.y - y) > 0.3) continue;
      for (const i of [0, 1, 2]) if (i !== up) (s as unknown as { act(a: unknown): void }).act({ do: 'switch', id: `block-drop-${i}`, on: true }); for (let i = 0; i < 260; i++) s.step(NO_INPUT); if (Math.abs(s.player.p.y - y) > 0.3 && y !== 9) continue;
      for (let i = 0; i < 480; i++) { const p = s.player.p, dx = bx - p.x, dz = -101 - p.z, d = Math.hypot(dx, dz) || 1; s.step({ ...NO_INPUT, mx: dx / d, mz: dz / d, sprint: true, jump: i % 24 < 3 }); } expect(s.player.p.z, `${up} ${x},${y},${z}`).toBeGreaterThan(-103); }
  });
  it('lets a full belly do the work of one road, at the price of running until it is washed', () => {
    const H = G.hall, s = new Sim({ ...gluttony, spawn: { ...H.high, z: H.high.z - 3 }, enemies: [], strikes: [], triggers: gluttony.triggers.filter(t => ['table', 'ate', 'weigh', 'spout'].includes(t.id)) }), up = () => s.movers.find(m => m.solid === 'block-1')!.c.y, y0 = up();
    const walk = (x: number, z: number) => { for (let i = 0; i < 1200 && Math.hypot(x - s.player.p.x, z - s.player.p.z) > 0.8; i++) { const dx = x - s.player.p.x, dz = z - s.player.p.z, d = Math.hypot(dx, dz); s.step({ ...NO_INPUT, mx: dx / d, mz: dz / d, sprint: true, jump: i % 50 > 40, interact: i % 20 === 0 }); } };
    for (let i = 0; i < 10; i++) s.step(NO_INPUT); s.step({ ...NO_INPUT, interact: true }); expect(s.cutscene).toBe('gluttony-table'); s.choose('gluttony-table', 'eat'); s.endCutscene(); for (let i = 0; i < 5; i++) s.step(NO_INPUT); expect(s.can('sprint')).toBe(false); expect(s.isOn('glut')).toBe(true);
    walk(H.pan.x, H.pan.z); for (let i = 0; i < 300; i++) s.step(NO_INPUT); expect(up()).toBeLessThan(y0 - 6); expect(s.player.state).not.toBe('dead');
    walk(H.spout.x, H.spout.z); for (let i = 0; i < 120; i++) s.step({ ...NO_INPUT, interact: i % 20 === 0 }); expect(s.can('sprint')).toBe(true);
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
    for (const x of [-1, 1]) { const s = placed(x * 4, 25, -276.6); const p = force(s, [[x * 9.2, -279.6], [x * 26, -279.6], [x * 27.4, -285], [x * 27.4, -337.8], [x * 27.4, -342]], 40, 0); expect(p.z, `${x}`).toBeGreaterThan(G.nave.z - 28); }
  });
  it('gives no way up the silo but the grain, one gate after another', () => {
    for (const id of ['gate-1', 'gate-2', 'gate-3']) expect(play(new Sim({ ...gluttony, triggers: gluttony.triggers.filter(t => t.id !== id), strikes: [] }, 1), EXPERT, 1).ok, id).toBe(false);
    const { x, z, levels } = G.silo; levels.slice(0, 3).forEach((y, i) => { for (const [ax, az] of [[7.2, -272], [18, -261.5], [-2, -259.7], [0, -274], [15, -270], [1, -258]]) { const s = placed(x, y, z); for (let j = 1; j <= i; j++) for (const id of [`grain-${j}`, `grain-${j}-rise`]) (s as unknown as { act(a: unknown): void }).act({ do: 'switch', id, on: true });
      for (let t = 0; t < 300; t++) s.step({ ...NO_INPUT, mx: t % 40 < 20 ? 1 : -1 }); force(s, [[ax, az]], 15); expect(s.player.p.y, `${i} ${ax},${az}`).toBeLessThan(levels[i + 1] + 1.5); } });
  });
  it('lets nobody out of the mill but by the window', () => {
    for (const from of [[-15, 8, -275], [-3, 8, -275], [-9, 8.7, -266.5], [-1.8, 12.5, -266]] as const) for (const [x, z] of [[-3, -285], [-10, -285], [-25, -266], [2, -285]]) { const s = placed(from[0], from[1], from[2]); const p = force(s, [[x, z]], 14, 0); expect(p.z, `${from} ${x}`).toBeGreaterThan(-276.6); expect(p.x).toBeGreaterThan(-16); }
  });
  it('keeps the leap from the crown behind the hounds, and gives no way down to the mill or over the roof', () => {
    const run = (x: number, z: number, y = 25, sx = 2, sz = -271.6) => { const s = new Sim({ ...gluttony, spawn: { x: sx, y, z: sz }, enemies: [], strikes: [], triggers: [], guardians: [] }); return force(s, [[x, z]], 12, 0); };
    for (const x of [-4, -2]) expect(new World(gluttony.solids).blocked(x, 25.4, -271.6, 0.3, 1.2), `${x} is stone`).toBe(true);
    for (const x of [-0.4, 0, 2, 4]) { const p = run(x, -285, 25, x); expect(p.z, `${x}`).toBeGreaterThan(-273.4); expect(p.y).toBeGreaterThan(24.9); }
    for (const [x, z] of [[-10, -272], [-3, -262], [-10, -260], [12, -274], [-9, -266]]) { const p = run(x, z, 25, -0.4); expect(p.y, `${x},${z}`).toBeGreaterThan(7.9); expect(p.x > -4.5 && p.y < 28, `${x},${z} ${JSON.stringify(p)}`).toBe(true); }
  });
  it('has no way off the porch round the outside of the granary', () => { for (const x of [-24, 24]) for (let n = 0; n < 12; n++) { const s = placed(Math.sign(x) * 8, 8, -254.4), p = force(s, [[Math.sign(x) * (12.4 + n * 0.05), -254.4], [x, -256 - n * 0.2], [x, -270]], 12, 1); expect(p.z, `${x} ${n}`).toBeGreaterThan(-257.6); } });
  it('lifts whoever waits at a gate or stands on the grain, and swallows whoever stops there', () => {
    const s = new Sim({ ...gluttony, spawn: { x: 8, y: 8, z: -264 }, enemies: [], strikes: [], triggers: [] }), act = (id: string) => (s as unknown as { act(a: unknown): void }).act({ do: 'switch', id, on: true });
    for (const i of [1, 2, 3]) { act(`grain-${i}`); act(`grain-${i}-rise`); act(`sift-${i}`); for (let t = 0; t < 280; t++) s.step({ ...NO_INPUT, mx: t % 40 < 20 ? 1 : -1 }); expect(s.player.state).not.toBe('dead'); expect(Math.abs(s.player.p.y - G.silo.levels[i])).toBeLessThan(0.3); }
    for (let t = 0; t < 400; t++) s.step(NO_INPUT); expect(s.cause).toBe('mire');
  });
  it('never leaves anyone on the wrong side of the grain', () => {
    const s = new Sim({ ...gluttony, spawn: { ...G.silo.gates[1] }, enemies: [], strikes: [], triggers: gluttony.triggers.filter(t => /^(gate|shut)/.test(t.id)) }); for (let t = 0; t < 20; t++) s.step({ ...NO_INPUT, interact: t === 5 }); expect(s.fired.has('gate-2')).toBe(true); expect(s.fired.has('shut-out-2')).toBe(false);
    s.player.p = { x: -9, y: 8, z: -258 }; for (let t = 0; t < 200; t++) s.step(NO_INPUT); expect(s.player.p.x).toBeGreaterThan(0); expect(s.player.state).not.toBe('dead');
  });
  it('has no way past the larder through the filth', () => { for (const x of [-34, -20, 4.2, 20, 34]) expect(force(placed(x, 0, -195), [[x, -240]], 20).z, `${x}`).toBeGreaterThan(-202.2); });
  it('lets the first of each foe be dropped on from above', () => {
    for (const [x, y, z, id] of [[-6, 5.2, -111.4, 'y1'], [-1.6, -7, G.lip.z + 26.6, 'b2']] as const) {
      const s = new Sim({ ...gluttony, spawn: { x, y, z }, triggers: [], strikes: [], solids: [...gluttony.solids, { ...gluttony.solids.find(q => q.id === 'raft-b')!, id: 'moored', c: { x: -2, y: -7.4, z: G.lip.z + 31 } }] }), foe = s.enemies.find(e => e.id === id)!; for (let i = 0; i < 180; i++) s.step(NO_INPUT); expect(foe.state, id).toBe('idle');
      s.step({ ...NO_INPUT, attack: true }); for (let i = 0; i < 60; i++) s.step(NO_INPUT); expect(foe.state, id).toBe('dead');
    }
  });
  it('carries a rider over the carver, within reach of his back', () => {
    const s = new Sim({ ...gluttony, spawn: { x: -9.6, y: 10.8, z: -153.6 }, triggers: [], strikes: [], chases: [] }), l1 = s.enemies.find(e => e.id === 'l1')!, y = s.player.p.y;
    for (let i = 0; i < 6; i++) (s as unknown as { act(a: unknown): void }).act({ do: 'switch', id: `rail-${i}`, on: true });
    for (let i = 0; i < 1200 && s.player.p.z > -167.6; i++) s.step(NO_INPUT); expect(s.player.p.y).toBeGreaterThan(y - 0.5); expect(l1.state).toBe('idle');
    s.step({ ...NO_INPUT, attack: true }); for (let i = 0; i < 90; i++) s.step(NO_INPUT); expect(l1.state).toBe('dead');
  });
  it('holds the hooks still until the damper is open', () => { expect(play(new Sim({ ...gluttony, strikes: [], triggers: gluttony.triggers.filter(t => t.id !== 'damper') }, 1), EXPERT, 1).ok).toBe(false); });
  it('cannot be waded past the carver, nor past the dam', () => {
    for (const p of [[[-17, -143], [-17, -176], [-8.5, -185.5], [-8.5, -181]], [[-17, -150], [-13, -165], [-8.5, -176], [-8.5, -181]]] as [number, number][][]) { const s = placed(-6, 0.5, -138); force(s, p, 60, 3); expect(s.player.p.y).toBeLessThan(6); expect(s.player.p.z).toBeGreaterThan(-190); }
    const s = new Sim({ ...gluttony, spawn: { x: -14, y: 0, z: -204 }, enemies: [], strikes: [], triggers: gluttony.triggers.filter(t => t.id === 'aqueduct') }); force(s, [[-14, -216]], 3); expect(s.chases[0].on).toBe(true);
  });
  it('brings both tables back for whoever is left ashore', () => {
    const s = new Sim({ ...gluttony, spawn: { x: 0, y: -5, z: G.torrent - 60 }, enemies: [], strikes: [], triggers: [] }), at = (id: string) => s.movers.find(m => m.solid === id)!, act = (id: string) => (s as unknown as { act(a: unknown): void }).act({ do: 'switch', id, on: true });
    act('raft-a-run'); for (let i = 0; i < 312; i++) s.step(NO_INPUT); act('raft-b-run'); const apart: number[] = []; for (let i = 0; i < 9000; i++) { s.step(NO_INPUT); const a = at('raft-a').c, b = at('raft-b').c; if (Math.abs(a.y - b.y) < 1.2 && Math.abs(a.z - b.z) < 7 && a.z < -505 && a.z > -540) apart.push(i); } expect(apart[apart.length - 1] - apart[0]).toBeGreaterThan(5000);
  });
  it('stops the grain pulling once the last hounds are down, so nobody drowns reading the way out', () => {
    const bars = gluttony.triggers.find(t => t.id === 'bars')!; expect(bars.actions).toContainEqual({ do: 'switch', id: 'sift-3', on: false });
  });
  it('gives whoever has crossed half the aqueduct that half for good', () => {
    const half = gluttony.triggers.find(t => t.id === 'aqueduct-half')!, z = half.zone!; expect(half.actions).toContainEqual({ do: 'checkpoint' });
    const s = new Sim({ ...gluttony, spawn: { x: z.c.x, y: z.c.y - 0.8, z: z.c.z }, enemies: [], strikes: [], triggers: gluttony.triggers.filter(t => t.id === 'aqueduct-half').map(t => ({ ...t, after: undefined })) }); for (let i = 0; i < 60; i++) s.step(NO_INPUT); s.kill('caught'); for (let i = 0; i < 400; i++) s.step(NO_INPUT); expect(s.fired.has('aqueduct-half')).toBe(true); expect(Math.hypot(s.player.p.x - z.c.x, s.player.p.z - z.c.z)).toBeLessThan(2);
  });
  it('sends the dam after whoever stops on the aqueduct, and spares whoever runs', () => {
    const s = new Sim({ ...gluttony, spawn: { x: -5, y: 9.2, z: -206 }, enemies: [], strikes: [], triggers: gluttony.triggers.filter(t => t.id === 'aqueduct') }); for (let i = 0; i < 600; i++) s.step(NO_INPUT); expect(s.chases[0].on || s.player.state === 'dead').toBe(true); expect(s.cause).toBe('caught');
  });
  it('drowns whoever stays on the first table, and gives the ledge a way off', () => {
    const s = new Sim({ ...gluttony, spawn: { x: 1.5, y: -5.5, z: G.rafts.a.z }, enemies: [], strikes: [], triggers: gluttony.triggers.filter(t => /^raft/.test(t.id)) }); for (let i = 0; i < 1200 && s.player.state !== 'dead'; i++) s.step(NO_INPUT); expect(s.player.state).toBe('dead');
    const q = new Sim({ ...gluttony, spawn: { ...G.clinging }, enemies: [], strikes: [], triggers: gluttony.triggers.filter(t => ['clinging', 'let-go'].includes(t.id)) }); for (let i = 0; i < 900; i++) { if (q.cutscene) q.endCutscene(); q.step(NO_INPUT); } expect(q.player.p.z).toBeLessThan(G.lip.z + 25); expect(q.player.state).toBe('ground');
  });
  it('leads under the arch into Cerberus’s own field, and takes him up again on the far side of the wall', () => {
    const at = (z: number, x: number = G.kennel.x) => new Sim({ ...gluttony, spawn: { x, y: G.nave.y, z }, enemies: [], strikes: [] }), walks = (s: Sim, mx = 0) => { for (let i = 0; i < 400 && !s.done; i++) { if (s.cutscene) s.endCutscene(); s.step({ ...NO_INPUT, mx, mz: -1, sprint: true, jump: i % 40 < 3 }); } return s; };
    expect(walks(at(G.nave.z - 10)).going).toEqual({ level: 'arena-worm' }); for (const x of [-12, -8, 3, 8]) { const s = walks(at(G.nave.z - 10, x)); if (!s.done) expect(s.player.p.z, `${x}`).toBeGreaterThan(G.nave.z - 28); }
    const s = arrive(gluttony, { at: 'beyond' }); expect(s.player.p.z).toBeLessThan(G.shades.near); for (let i = 0; i < 90; i++) s.step(NO_INPUT); expect(s.warrior.forms.spear).toBe(2); expect(s.fired.has('quiet')).toBe(true); for (let i = 0; i < 300; i++) s.step({ ...NO_INPUT, mz: 1, sprint: true, jump: i % 40 < 3 }); expect(s.player.p.z).toBeLessThan(G.shades.near);
  });
  it('opens a save from when he was fought in the hall itself, before and after', () => {
    const old = (p: number[], fired: string[]) => { const s = new Sim(gluttony, 1), k = { ...s.leave()!, p, fired, guardians: fired.includes('cerberus.won') ? { cerberus: { won: true } } : {} }; expect(s.resume(JSON.parse(JSON.stringify(k)))).toBe(true); return s; };
    const a = old([0, -6, G.nave.z + 10], ['wake', 'nave']); expect(a.fired.has('beyond')).toBe(false); const b = old([0, 1, G.shades.near - 20], ['wake', 'nave', 'quiet', 'shades', 'cerberus.won']); expect(b.fired.has('beyond')).toBe(true); const m = new Bot(b); m.at(gluttony.doors!.beyond!.i); while (!b.done && b.time < 400) { if (b.cutscene) b.endCutscene(); b.step(m.think()); } expect(b.going).toEqual({ level: 'avarice' });
  }, 60000);
});
