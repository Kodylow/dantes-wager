import { describe, expect, it } from 'vitest';
import level from '../../src/levels/violence.ts';
import { LEES, P, TRUNKS } from '../../src/levels/violence/places.ts';
import { Bot, EXPERT, NOVICE, play } from '../../src/bot/bot.ts';
import { Sim } from '../../src/sim/sim.ts';
import { DT, hdist, inZone } from '../../src/sim/math.ts';
import { NO_INPUT, type Input } from '../../src/sim/types.ts';

const start = (x: number, y: number, z: number, on: string[] = []) => { const s = new Sim({ ...level, spawn: { x, y, z }, triggers: [], enemies: [] }); for (const id of on) (s as unknown as { strikeOn: Map<string, number> }).strikeOn.set(id, 0); return s; };
const run = (s: Sim, seconds: number, f: (t: number) => Partial<Input>) => { for (let t = 0; t < seconds; t += DT) s.step({ ...NO_INPUT, ...f(t) }); return s; };

describe('violence', () => {
  it.each([1, 5, 9, 13, 17])('is finished by the bot on 20 of 20 seeds, four from %i', a => { for (let i = a; i < a + 4; i++) { const r = play(new Sim(level, i), EXPERT, i); expect(r.ok, JSON.stringify(r)).toBe(true); } }, 120_000);
  // Six days of play told more of luck than of the level: over forty, a weak player falls 1.8 to 1.9 times, and one day in forty is a very bad one. So: every day ends, and the bar is set on twenty-four.
  const falls: number[] = [];
  it.each([1, 7, 13, 19])('does not trap a novice, six days from %i', a => { for (let i = a; i < a + 6; i++) { const r = play(new Sim(level, i), NOVICE, i); expect(r.ok, JSON.stringify(r)).toBe(true); falls.push(r.deaths); } }, 120_000);
  it('fells the novice less than 2.5 times on average, and six times or more on two days of twenty-four at most', () => { expect(falls.length).toBe(24); expect(falls.reduce((a, d) => a + d, 0) / 24, falls.join()).toBeLessThan(2.5); expect(falls.filter(d => d >= 6).length, falls.join()).toBeLessThanOrEqual(2); });
  it('has Nessus wait to be called, wait again behind the quay, and then carry you over (12.93-99)', () => {
    const at = (x: number, y: number, z: number, fired: string[] = []) => { const s = new Sim({ ...level, spawn: { x, y, z }, enemies: [], strikes: [] }); fired.forEach(f => s.fired.add(f)); return s; }, wait = (s: Sim, secs: number) => { for (let t = 0; t < secs; t += DT) { while (s.cutscene) s.endCutscene(); s.step(NO_INPUT); } return s; };
    expect(wait(at(-8, -45.5, -265.6), 5).moverOf('nessus')!.c.z).toBeCloseTo(P.nessus.z, 1);
    // Whoever stays on his back is borne into the boil. The hint says to climb.
    expect(wait(at(-8, -45.5, -265.6, ['called']), 14).cause).toBe('burn');
    // He may be left as long as you like behind the quay, and the last reach starts only with you.
    const s = new Sim({ ...level, spawn: { x: -5, y: -42, z: -277 }, enemies: [], strikes: [], movers: level.movers.map(m => m.id === 'ford' ? { ...m, off: false } : m) }); s.fired.add('called').add('carried'); wait(s, 30); expect(s.moverOf('nessus')!.c.z).toBeCloseTo(-280.4, 1); expect(s.fired.has('met')).toBe(false);
    for (let t = 0; t < 12 && s.player.p.z > -289; t += DT) s.step({ ...NO_INPUT, mz: s.fired.has('met') || s.player.p.z < -280 ? 0 : -0.6 }); expect(s.fired.has('met')).toBe(true); expect(s.player.p.z).toBeLessThan(-288); expect(s.deaths).toBe(0);
  });
  it('has him come back for whoever turns to the wall again', () => {
    const s = new Sim({ ...level, spawn: { x: -5, y: -42, z: -277 }, enemies: [], strikes: [], movers: level.movers.map(m => m.id === 'reach' ? { ...m, off: false } : m) }); let far = false, home = false;
    for (let t = 0; t < 30; t += DT) { s.step(NO_INPUT); const z = s.moverOf('nessus2')!.c.z; if (z < -289) far = true; if (far && z > -281) home = true; } expect(home).toBe(true);
  });
  it('cannot be dodged through while either wall of fire stands', () => {
    for (const id of ['wall0', 'wall1']) for (let z = 0; z < 2.4; z += 0.2) for (const wait of [0.4, 0.55, 0.7]) {
      const zone = level.hazards.find(h => h.id === id)!.zone, s = new Sim({ ...level, spawn: { x: -6, y: -46, z: zone.c.z + zone.h.z + 2.6 + z }, triggers: [], enemies: [], strikes: [], hazards: level.hazards.filter(h => h.id === id) }); let t0 = -9;
      for (let t = 0; t < 3; t += DT) { const go = s.player.p.z < zone.c.z + zone.h.z + 0.5 && t - t0 > wait; if (go) t0 = t; s.step({ ...NO_INPUT, mz: s.player.p.z > -486 ? -1 : 0, sprint: true, dodge: t - t0 < 0.05 }); } expect(s.deaths, `${id} ${z} ${wait}`).toBeGreaterThan(0);
    }
  });
  it('gives no lasting place in the field: the open burns, and so does the shelter', () => {
    const [x, z] = LEES[0]; expect(run(start(-50, -46, -434), 14, () => ({})).deaths).toBeGreaterThan(0); const s = run(start(x, -46, z), 9, () => ({})); expect(s.deaths).toBe(0); expect(s.player.hp).toBeLessThan(90);
    // The shelter is worth having: at its worst the open costs twice what the rock does.
    let low = 100; const t = start(-50, -46, -434); run(t, 9, () => { low = Math.min(low, t.player.hp); return {}; }); expect(100 - low).toBeGreaterThan((100 - s.player.hp) * 1.8);
  });
  it('bars the plain until both sluices are open, in either order', () => {
    const cross = (open: string[]) => { const s = new Sim({ ...level, spawn: { x: -6, y: -46, z: -473 }, triggers: [], enemies: [], strikes: [], hazards: level.hazards.filter(h => h.id.startsWith('wall') && !open.includes(h.id)) }); return run(s, 4, () => ({ mz: s.player.p.z > -486 ? -1 : 0, sprint: true })).deaths; };
    expect(cross([])).toBeGreaterThan(0); expect(cross(['wall0'])).toBeGreaterThan(0); expect(cross(['wall1'])).toBeGreaterThan(0); expect(cross(['wall0', 'wall1'])).toBe(0);
    for (const id of ['sluiceW', 'sluiceE']) expect(level.triggers.find(t => t.id === id)!.after).toBeUndefined();
  });
  it('lets no one run in the wood, and gives it back at the edge', () => {
    const s = new Sim(level, 2), b = new Bot(s, EXPERT, 2); let ran = 0; while (!s.done && s.time < 900 && !s.fired.has('dike1')) { if (s.cutscene) { s.endCutscene(); continue; } s.step(b.think()); if (s.fired.has('wood') && !s.fired.has('confine') && s.can('sprint')) ran++; } expect(ran).toBeLessThan(3); expect(s.can('sprint')).toBe(true);
  });
  it('burns whoever enters the river', () => expect(run(start(30, -46, -240), 3, () => ({})).deaths).toBe(1));
  it('punishes whoever stops on the sand, and spares whoever runs', () => {
    expect(run(start(30, -46, -520, ['fire', 'fire2']), 12, () => ({})).deaths).toBeGreaterThan(0);
    const s = run(start(45, -46, -530, ['fire', 'fire2']), 10, () => ({ mx: -1, sprint: true })); expect(s.deaths).toBe(0); expect(s.player.hp).toBeGreaterThan(60);
  });
  it('keeps the stone margins safe', () => expect(run(start(P.brook + 3.2, -44, -500, ['fire', 'fire2']), 12, () => ({})).player.hp).toBe(100));
  it('puts no fight, strike or wind in the wood', () => {
    const inWood = (z: number) => z < -292 && z > -392;
    expect(level.enemies.filter(e => inWood(e.p.z))).toEqual([]); expect(level.winds).toEqual([]);
    for (const s of level.strikes) for (const [x, z] of TRUNKS) expect(inZone({ x, y: -45, z }, s.zone)).toBe(false);
  });
  it('leaves the pit clear for the flight: 42 m about the axis, but for the spur', () => {
    for (const s of level.solids) { const top = s.c.y + s.h.y; if (top <= P.well.y + 0.1 || top < -140) continue; const dx = Math.max(0, Math.abs(s.c.x - P.well.x) - s.h.x), dz = Math.max(0, Math.abs(s.c.z - P.well.z) - s.h.z); if (Math.hypot(dx, dz) < 42) expect([s.c.x, s.c.z]).toEqual([40, -592]); }
    expect(Math.abs(hdist(P.mooring, P.well) - 28)).toBeLessThan(1.5); expect(hdist(P.land, P.well)).toBeLessThan(28);
  });
  it('lets the stream shelter whoever wades it (15.2-3)', () => expect(run(start(P.brook, -44.8, -500, ['fire', 'fire2']), 12, () => ({})).player.hp).toBe(100));
  it('shows the main scenes to every player who finishes', () => {
    const s = new Sim(level, 3); expect(play(s, EXPERT, 3).ok).toBe(true);
    for (const id of ['minotaur', 'chiron', 'pier', 'hounds', 'brunetto', 'wheel', 'cord', 'usurers', 'mount', 'flight', 'landed']) expect(s.seenScenes, id).toContain(`violence.${id}`);
  });
  it('does not spend the ride on a fall from the spur', () => {
    const dir = (mx: number, mz: number, x: number, z: number) => { const s = new Sim({ ...level, spawn: { x, y: -48, z }, enemies: [], strikes: [] }); s.seenScenes.add('violence.cord'); s.fired.add('cord'); for (let t = 0; t < 8; t += DT) { while (s.cutscene) s.endCutscene(); s.step({ ...NO_INPUT, mx, mz, sprint: true, jump: Math.floor(t * 5) % 2 === 0 && s.player.p.z > -593 }); } return s; };
    for (const s of [dir(-1, 0, 40, -588), dir(1, 0, 40, -588), dir(-0.6, -0.8, 38, -590)]) { expect(s.deaths).toBeGreaterThan(0); expect(s.seenScenes.has('violence.flight')).toBe(false); expect(s.seenScenes.has('violence.landed')).toBe(false); }
  });
  it('cannot reach the spur without passing the cord', () => {
    for (let x = 36; x <= 58; x += 2) { const s = new Sim({ ...level, spawn: { x, y: -46, z: -545 }, enemies: [], strikes: [], triggers: [] }); for (let t = 0; t < 5; t += DT) s.step({ ...NO_INPUT, mz: -1, sprint: true, jump: Math.floor(t * 5) % 2 === 0 }); expect(s.player.p.z, `x ${x}`).toBeGreaterThan(-553); }
  });
  it('lets the leaves be gathered in any order', () => { for (const t of level.triggers.filter(q => /^leaf\d$/.test(q.id))) expect(t.after).toBe('hounds'); });
  it('wins the Minotaur and the ride on the way', () => { const s = new Sim(level, 5); expect(play(s, EXPERT, 5).ok).toBe(true); expect(s.guardians.all.map(g => [g.spec.kind, g.won])).toEqual([['minotaur', true], ['geryon', true]]); });
  it('meets them on the sand in the order of the poem', () => { const s = new Sim(level, 5); expect(play(s, EXPERT, 5).ok).toBe(true); const seen = [...s.seenScenes], at = ['capaneus', 'crete', 'brunetto', 'wheel', 'cord'].map(n => seen.indexOf(`violence.${n}`)); expect(at.every(n => n >= 0)).toBe(true); expect(at).toEqual([...at].sort((a, b) => a - b)); });
  it('has the secret within reach', () => {
    const s = new Sim({ ...level, spawn: { x: 34, y: -39, z: -446 }, enemies: [], strikes: [], triggers: level.triggers.filter(t => t.id === 'thebes') });
    for (let t = 0; t < 25 && s.cutscene !== 'violence.thebes'; t += DT) { const p = s.player, dx = 44 - p.p.x, dz = -455 - p.p.z, d = Math.hypot(dx, dz) || 1; s.step({ ...NO_INPUT, mx: dx / d, mz: dz / d, sprint: true, jump: p.state === 'ground' && p.p.x > 37.6 && Math.floor(t * 4) % 2 === 0 }); }
    expect(s.cutscene).toBe('violence.thebes');
  });
});
