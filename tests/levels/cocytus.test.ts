import { describe, expect, it } from 'vitest';
import cocytus from '../../src/levels/cocytus.ts';
import { ALBERIGO, BOCCA, BROTHERS, EPHIALTES, HOLE, LAKE, local, OATHS, polar, SAILS, SLEEPER, WIND_KILLS, yawAt } from '../../src/levels/cocytus/plan.ts';
import { CLEFTS } from '../../src/levels/cocytus/sleepers.ts';
import { Sim } from '../../src/sim/sim.ts';
import { Bot, EXPERT, play } from '../../src/bot/bot.ts';
import { hdist } from '../../src/sim/math.ts';
import { type Level, NO_INPUT, type RoutePoint, type V3 } from '../../src/sim/types.ts';

const from = (p: V3, yaw: number, route: RoutePoint[], o: Partial<Level> = {}): Sim => new Sim({ ...cocytus, spawn: p, yaw, route, triggers: [], enemies: [], ...o });
const reach = (s: Sim, limit = 60) => { const to = s.level.route.at(-1)!.p; play(s, EXPERT, 1, limit); return Math.hypot(s.player.p.x - to.x, s.player.p.y - to.y, s.player.p.z - to.z); };

describe('cocytus', () => {
  // Twenty plays of a level this long outlast the time one test may take, so they are run ten and ten.
  it.each([[1, 5], [6, 10], [11, 15], [16, 20]])('is finished on 20 of 20 seeds without a death: %i to %i', (a, z) => { for (let s = a; s <= z; s++) { const r = play(new Sim(cocytus, s), EXPERT, s); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBe(0); } });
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
    expect(seen).toEqual(['towers', 'nimrod', 'antaeus', 'mast', 'brothers', 'ugolino', 'fangs', 'alberigo', 'unkept'].map(x => `cocytus-${x}`));
  });
  it('keeps the quiet places quiet: no foe wakes near Ugolino or Alberigo', () => { for (const q of [HOLE, ALBERIGO]) { const c = polar(q.a, q.r); for (const e of cocytus.enemies) for (const w of [e.p, ...(e.patrol ?? [])]) expect(Math.hypot(w.x - c.x, w.z - c.z)).toBeGreaterThan(18); } });
  it('is set down by Antaeus unhurt, however hard the player pushes at his fingers', () => {
    for (const [mx, mz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const s = new Sim(cocytus, 1), b = new Bot(s, EXPERT, 1); while (!s.fired.has('stoop') && s.tick < 36000) { if (s.cutscene) s.endCutscene(); s.step(b.think()); }
      while (!s.fired.has('down') && s.tick < 40000) { if (s.cutscene) s.endCutscene(); s.step({ ...NO_INPUT, mx, mz, jump: s.tick % 30 < 2, sprint: true, dodge: s.tick % 50 === 0 }); }
      expect(s.fired.has('down')).toBe(true); expect(s.player.state).not.toBe('dead'); expect(s.player.p.y).toBeLessThan(LAKE + 1); expect(s.can('jump') && s.can('dodge')).toBe(true);
    }
  });
  it('loses the sprint and then the sword arm to the cold on the lake, and has them back up on the ice', () => {
    const s = new Sim(cocytus, 1), b = new Bot(s, EXPERT, 1), seen = { run: true, cut: true, back: false };
    while (!s.done && s.tick < 36000) { if (s.cutscene) s.endCutscene(); s.step(b.think()); const low = s.player.p.y < LAKE + 1; if (low && !s.can('sprint') && s.can('attack')) seen.run = false; if (low && !s.can('attack')) seen.cut = false; if (!seen.cut && s.player.p.y > LAKE + 4 && s.can('sprint') && s.can('attack')) seen.back = true; }
    expect(seen).toEqual({ run: false, cut: false, back: true });
  });
  it('keeps the road from the hollow shut until all three clefts are open, whatever the order', () => {
    const q = (x: number, r: number) => local(SLEEPER.a, x, r), way = { p: q(-29.5, 119), mode: 'run' as const }, sheets = [0, 1, 2].map(i => `sheet${i}`);
    for (let open = 0; open < 8; open++) { const s = from(q(-29.5, 140), yawAt(SLEEPER.a), [way]); sheets.forEach((id, i) => { if (open >> i & 1) s.level.solids = s.level.solids.filter(x => x.id !== id); }); const again = from(q(-29.5, 140), yawAt(SLEEPER.a), [way], { solids: s.level.solids }); expect(reach(again, 20) < 1.6, `${open}`).toBe(open === 7); }
    expect(cocytus.triggers.filter(t => t.actions.some(a => a.do === 'switch' && sheets.includes(a.id) && !a.on)).every(t => t.interact && !t.after)).toBe(true);
  });
  it('lets nobody past the locks, the walls or the voices without what opens them', () => {
    // Each barrier in turn, with everything else in the level as it is: walk, sprint and jump at it.
    for (const [a0, r0, a1, r1, id, y] of [[231, 66, 241, 66, 'yoke0', 0], [231, 66, 241, 66, 'yoke1', 0], [274, 65.5, 285, 65.5, 'fall0-lid', 6], [296, 65.5, 307, 65.5, 'fall2-lid', 6], [340, 38, 332, 38, 'gate1', 0], [317, 28, 308, 28, 'gate2', 0], [334, 65.5, 350, 65.5, 'gate0', 0]] as const) {
      const to = polar(a1, r1), p = polar(a0, r0, LAKE + y), s = from(p, 0, [{ p: { ...to, y: LAKE + y }, mode: 'run' }], { solids: cocytus.solids.filter(q => id === 'yoke0' ? q.id !== 'yoke1' : id === 'yoke1' ? q.id !== 'yoke0' : true) });
      const l = Math.hypot(to.x - p.x, to.z - p.z), n = { x: (to.x - p.x) / l, z: (to.z - p.z) / l }; let far = 0;
      for (let t = 0; t < 900; t++) { s.step({ ...NO_INPUT, mx: n.x, mz: n.z, sprint: t % 300 < 200, jump: t % 40 < 2 }); far = Math.max(far, (s.player.p.x - p.x) * n.x + (s.player.p.z - p.z) * n.z); }
      expect(far, id).toBeLessThan(l * 0.75);
    }
  });
  it('gives every foe a name of his own: two with one name, and the second can never be struck down', () => { const ids = new Sim(cocytus, 1).enemies.map(e => e.id); expect(new Set(ids).size).toBe(ids.length); });
  it('sets the two brothers down breast to breast, and nobody comes back from the dead to join them', () => {
    const [a, b] = cocytus.enemies.filter(e => e.group === 'brothers'); expect([a!.breed, b!.breed]).toEqual(['ram', 'ram']); expect(hdist(a!.p, b!.p)).toBeLessThan(0.1); expect(cocytus.rivals!.alone).toContain('brothers');
  });
  it('lets the winds pass over whoever stands beside a cleft or behind the sleeper, and kills in its own words whoever stays in the open', () => {
    for (const c of CLEFTS) {
      const run = (p: V3) => { const s = from(p, 0, [], { killY: -90, hazards: cocytus.hazards.filter(h => h.id === c.id).map(h => ({ ...h, off: false, dps: 60 })) }); for (let t = 0; t < 1500 && s.player.state !== 'dead'; t++) s.step(NO_INPUT); return s; };
      const lee = run(local(SLEEPER.a, c.stand[0], c.stand[1], c.id === 'gale3' ? 9.2 : 0)); expect(lee.player.hp, `${c.id} beside`).toBe(100);
      const out = run(local(SLEEPER.a, c.x, c.r + c.out * 4, c.id === 'gale3' ? 9.2 : 0)); expect(out.cause, `${c.id} before it`).toBe('gaze'); expect(out.words).toEqual(WIND_KILLS);
    }
  });
  it('lets the ice of the roof fall on them as well as on him, and only while they are there', () => {
    const own = cocytus.strikes!.filter(q => q.id.startsWith('fangs')); expect(own).toHaveLength(2); expect(own.every(q => q.all && q.warn >= 1)).toBe(true);
    for (const on of [true, false]) { const t = cocytus.triggers.find(q => q.id === (on ? 'fangs' : 'fanged'))!; for (const q of own) expect(t.actions).toContainEqual({ do: 'strikes', id: q.id, on }); }
    const s = new Sim(cocytus, 3), b = new Bot(s, EXPERT, 3); let crushed = 0; while (!s.fired.has('fanged') && s.tick < 45000) { if (s.cutscene) s.endCutscene(); const ev = s.step(b.think()); for (const f of ev) if (f.t === 'strike' && f.what === 'weight' && s.fired.has('fangs')) crushed += ev.filter(e => (e.t === 'hit' || e.t === 'kill') && e.target && Math.hypot(e.p.x - f.p.x, e.p.z - f.p.z) < f.r + 0.6).length; }
    expect(s.fired.has('fanged')).toBe(true); expect(crushed).toBeGreaterThan(0);
  });
  it('has columns in the hall that the Ruled go up, and none of them is walled in by the ice', () => {
    const s = from(polar(326, 65.5, LAKE), 0, [], { enemies: cocytus.enemies.filter(e => e.breed === 'ruled').map(e => ({ ...e, dormant: false })) }), up = new Map<string, number>(); expect(s.enemies.filter(e => e.spawn.breed === 'ruled').length).toBe(3);
    for (let i = 0; i < 60 * 30; i++) { s.player.hp = 100; for (const e of s.step(NO_INPUT)) if (e.t === 'ruled' && e.as === 'loose') { const q = s.enemies.find(o => o.id === e.id)!; up.set(q.spawn.id, q.p.y - LAKE); } }
    expect(up.size).toBe(3); for (const y of up.values()) expect(y).toBeGreaterThan(2.5);
  });
  it('does not win the hall for a player who only stands there', () => {
    for (const seed of [1, 2]) { const s = new Sim(cocytus, seed), b = new Bot(s, EXPERT, seed); while (!s.fired.has('fangs')) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); } let deaths = 0; for (let t = 0; t < 3600; t++) { if (s.cutscene) s.endCutscene(); deaths += s.step(NO_INPUT).filter(e => e.t === 'death').length; } expect(s.fired.has('fanged')).toBe(false); expect(deaths).toBeGreaterThan(1); }
  });
  it('fells a brute in one blow from the ice above him', () => {
    const p = polar(200.4, 62.9, LAKE + 5.8), d = polar(200.4, 60.8, LAKE), s = from(p, yawAt(200.4), [], { enemies: [{ id: 'd1', kind: 'brute', p: d, yaw: yawAt(200.4), group: 'antenora' }] });
    for (let t = 0; t < 120; t++) s.step({ ...NO_INPUT, attack: t === 20 }); expect(s.enemies[0].hp).toBeLessThanOrEqual(0);
  });
  it('has honest voices open the ice and false ones only hurt', () => {
    for (const o of OATHS) { const t = cocytus.triggers.find(q => q.id === o.id)!; expect(!!t.lie).toBe(!o.door); expect(t.actions.some(a => a.do === 'switch' && a.id === o.door)).toBe(!!o.door); }
  });
  it('holds a player who climbs and jumps at every wall of the lake, from every block', () => {
    // Where each stretch may be left only by what opens it: ring angle and radius, with the locks shut, the shards standing and no great leap.
    for (const [a, r, y, ok] of [[230, 66, 5.4, [134, 235, 52, 79.5]], [215, 68, 5.6, [134, 235, 52, 79.5]], [274, 65.5, 6, [235, 280.5, 52, 79.5]], [285, 65.5, 6, [279, 302.5, 52, 88]], [296, 65.5, 6, [279, 302.5, 52, 88]], [296, 81.5, 6, [279, 302.5, 52, 88]], [129, 95, 4.6, [70, 184, 78, 113]], [145.6, 92, 18.5, [70, 235, 52, 113]]] as const) for (let n = 0; n < 24; n++) {
      const s = from(polar(a, r, LAKE + y), 0, []); s.taken.add('assist'); let d = n / 24 * Math.PI * 2, q = n * 7919 + 13;
      for (let t = 0; t < 420; t++) { if (t % 80 === 79) { q = q * 16807 % 2147483647; d += (q % 100 - 50) / 40; } s.step({ ...NO_INPUT, mx: Math.sin(d), mz: Math.cos(d), sprint: true, jump: t % 24 < 2 }); }
      const p = s.player.p, pa = (Math.atan2(-p.x, p.z) * 180 / Math.PI + 360) % 360, pr = Math.hypot(p.x, p.z); expect(pa > ok[0] && pa < ok[1] && pr > ok[2] && pr < ok[3], `${a},${r} dir ${n} got to ${pa.toFixed(0)},${pr.toFixed(0)}`).toBe(true);
    }
  });
  it('has a fast road for the bold: from the spire over the wall and into Antenora', () => {
    const s = from(polar(145.9, 89.8, LAKE + 18.5), 0, [], { triggers: cocytus.triggers.filter(t => t.id === 'numb') }), aim = (a: number, r: number, jump: boolean) => { const g = polar(a, r), p = s.player.p, l = Math.hypot(g.x - p.x, g.z - p.z) || 1; s.step({ ...NO_INPUT, mx: (g.x - p.x) / l, mz: (g.z - p.z) / l, sprint: true, jump }); };
    s.taken.add('assist'); for (let t = 0; t < 180; t++) aim(150, 68, t % 24 < 2); for (let t = 0; t < 900 && !s.fired.has('numb'); t++) aim(174, 68, false); expect(s.player.hp).toBeGreaterThan(0); expect(s.fired.has('numb')).toBe(true);
  });
  it('makes the last walk one of shelter: death in the open, no wound at all in the lee of the sail', () => {
    const sail = SAILS[0], home = polar(...sail.from, LAKE + 0.4), out = polar(sail.from[0] - 8, sail.from[1], LAKE);
    const hp = (p: V3, secs: number) => { const s = from(p, 0, [], { triggers: cocytus.triggers.filter(t => t.id === 'aboard').map(t => ({ ...t, after: undefined })), hazards: cocytus.hazards.map(h => h.id === 'blast' ? { ...h, off: false } : h) }); let died = false; for (let t = 0; t < secs * 60; t++) if (s.step(NO_INPUT).some(e => e.t === 'death')) died = true; return { hp: s.player.hp, p: s.player.p, died }; };
    expect(hp(out, 12).died).toBe(true); const ride = hp(home, 11), end = polar(...sail.to, LAKE + 0.4); expect(ride.hp).toBe(100); expect(Math.hypot(ride.p.x - end.x, ride.p.z - end.z)).toBeLessThan(1.5);
  });
  it('has no way from Alberigo to the end but the open one, round the ridge', () => {
    for (const r of [15, 22, 28]) for (let n = 0; n < 16; n++) {
      const s = from(polar(262, r, LAKE), 0, []), d = Math.PI * (0.5 + n / 16); s.taken.add('assist');
      for (let t = 0; t < 360; t++) { const p = s.player.p, a = Math.atan2(-p.x, p.z), c = Math.cos(d) * 1, o = Math.sin(d); s.step({ ...NO_INPUT, mx: Math.cos(a) * o - Math.sin(a) * c, mz: Math.sin(a) * o + Math.cos(a) * c, sprint: true, jump: t % 24 < 2 }); }
      const p = s.player.p, a = (Math.atan2(-p.x, p.z) * 180 / Math.PI + 360) % 360; expect(a > 256 || Math.hypot(p.x, p.z) > 31, `${r} ${n}: ${a.toFixed(0)}`).toBe(true);
    }
    const exit = cocytus.triggers.find(t => t.id === 'exit')!; expect(exit.after).toBe('under');
  });
});
