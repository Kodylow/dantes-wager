import { describe, expect, it } from 'vitest';
import level from '../../src/levels/violence.ts';
import { P, TRUNKS } from '../../src/levels/violence/places.ts';
import { EXPERT, NOVICE, play } from '../../src/bot/bot.ts';
import { Sim } from '../../src/sim/sim.ts';
import { DT, hdist, inZone } from '../../src/sim/math.ts';
import { NO_INPUT, type Input } from '../../src/sim/types.ts';

const start = (x: number, y: number, z: number, on: string[] = []) => { const s = new Sim({ ...level, spawn: { x, y, z }, triggers: [], enemies: [] }); for (const id of on) (s as unknown as { strikeOn: Map<string, number> }).strikeOn.set(id, 0); return s; };
const run = (s: Sim, seconds: number, f: (t: number) => Partial<Input>) => { for (let t = 0; t < seconds; t += DT) s.step({ ...NO_INPUT, ...f(t) }); return s; };

describe('violence', () => {
  it('is finished by the bot on 20 of 20 seeds', () => { for (let i = 1; i <= 20; i++) { const r = play(new Sim(level, i), EXPERT, i); expect(r.ok, JSON.stringify(r)).toBe(true); } }, 120_000);
  it('does not trap a novice', () => { for (let i = 1; i <= 6; i++) { const r = play(new Sim(level, i), NOVICE, i); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBeLessThan(6); } }, 120_000);
  it('has Nessus carry you over the last of the river, and come back for whoever he left (12.93-99)', () => {
    const s = new Sim({ ...level, spawn: { x: -8, y: -45.5, z: -265.6 }, enemies: [], strikes: [] }); let far = 0, home = false;
    for (let t = 0; t < 30; t += DT) { while (s.cutscene) s.endCutscene(); s.step(NO_INPUT); const z = s.moverOf('nessus')!.c.z; far = Math.min(far, z); if (far < -289 && z > -267) home = true; }
    expect(far).toBeLessThan(-289); expect(home).toBe(true); expect(s.deaths).toBe(0);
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
    for (const id of ['minotaur', 'chiron', 'pier', 'hounds', 'brunetto', 'cord', 'mount', 'flight', 'landed']) expect(s.seenScenes, id).toContain(`violence.${id}`);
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
  it('has the secret within reach', () => {
    const s = new Sim({ ...level, spawn: { x: 34, y: -39, z: -446 }, enemies: [], strikes: [], triggers: level.triggers.filter(t => t.id === 'capaneus') });
    for (let t = 0; t < 25 && s.cutscene !== 'violence.capaneus'; t += DT) { const p = s.player, dx = 44 - p.p.x, dz = -455 - p.p.z, d = Math.hypot(dx, dz) || 1; s.step({ ...NO_INPUT, mx: dx / d, mz: dz / d, sprint: true, jump: p.state === 'ground' && p.p.x > 37.6 && Math.floor(t * 4) % 2 === 0 }); }
    expect(s.cutscene).toBe('violence.capaneus');
  });
});
