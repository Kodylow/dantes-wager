import { describe, expect, it } from 'vitest';
import type { Input, Level } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { ARENAS } from './arenas.ts';
import type { Charon, Phase } from './charon.ts';
import { K, RIDES } from './charon.ts';
import { HANDS, M, RUNGS, shoulderOf } from './charon/plan.ts';
import { GuardedSim } from './index.ts';
import { GuardianBot, trial } from './trial.ts';

const L = ARENAS.charon, of = (s: GuardedSim) => s.guardians.all[0] as Charon;
const until = (f: (g: Charon, s: GuardedSim) => boolean, seed = 2) => { const s = new GuardedSim(L, seed), b = new GuardianBot(s, undefined, seed); let k = 0; while (!f(of(s), s) && k++ < 60 * 300 && !s.done) s.step(b.think()); return { s, g: of(s), b }; };
const run = (s: GuardedSim, secs: number, i: Partial<Input> = {}) => { for (let k = 0; k < secs * 60; k++) s.step({ ...NO_INPUT, ...i }); };

describe('Charon', () => {
  it('is beaten by the expert on every seed', () => { let deaths = 0; for (let i = 1; i <= 20; i++) { const r = trial(L, i); expect(r.ok, JSON.stringify(r)).toBe(true); deaths += r.deaths; } expect(deaths / 20).toBeLessThan(1.5); }, 120000);
  it('is beaten by most novices, who die on the way', () => { let n = 0, d = 0; for (let i = 1; i <= 10; i++) { const r = trial(L, i, { skill: 0.45, aggression: 0.6 }); n += +r.ok; d += r.deaths; } expect(n).toBeGreaterThanOrEqual(8); expect(d).toBeGreaterThan(0); }, 120000);
  it('replays exactly', () => expect(trial(L, 3).hash).toBe(trial(L, 3).hash), 60000);
  for (const phase of ['deck', 'hull', 'halves', 'keel'] as Phase[]) it(`kills whoever stands and whoever only swings: ${phase}`, () => { for (const swing of [false, true]) { const { s, g } = until(g => g.phase === phase); for (let k = 0; k < 60 * 120 && !s.deaths; k++) s.step({ ...NO_INPUT, attack: swing && k % 20 < 3 }); expect(s.deaths, String(swing)).toBeGreaterThan(0); expect(g.phase).toBe(phase); } }, 60000);
  it('goes through the whole fight in order', () => { const seen: Phase[] = [], rides = new Set<string>(); const { g } = until(g => { if (seen.at(-1) !== g.phase) seen.push(g.phase); if (g.ride) rides.add(g.ride.id); return g.won; }); expect(seen).toEqual(['sleep', 'wake', 'deck', 'rise', 'hull', 'halves', 'keel', 'won']); expect([...rides]).toEqual(['stave', 'over', 'vex']); expect(g.stilled).toBe(1); });
  it('goes on from every checkpoint after a death', () => { for (const phase of ['deck', 'hull', 'halves', 'keel'] as Phase[]) { const { s, g, b } = until(g => g.phase === phase && g.pt > 3); s.player.hp = 1; s.hurt?.(50, null as never); for (let k = 0; k < 60 * 300 && !g.won; k++) s.step(b.think()); expect(g.won, phase).toBe(true); } }, 120000);
  it('hands whoever falls between the halves back to the last rung he stood on', () => { const { s, g } = until(g => g.phase === 'halves' && g.best === 4); s.player.p = g.world({ x: 0, y: 1, z: 0 }); s.player.state = 'air'; run(s, 0.5); expect(g.mine(s.player.p).y).toBeGreaterThan(RUNGS[4].p.y - 0.5); });
  it('asks for the second leap: one alone crosses no gap that climbs', () => { for (let i = 1; i < RUNGS.length; i++) { const a = RUNGS[i - 1].p, b = RUNGS[i].p; expect(Math.abs(a.z - b.z) - M.rise.deep, String(i)).toBeGreaterThan(6.4); expect(b.y - a.y).toBeLessThan(2.6); } });
  it('leaves enough of the deck to stand on', () => { let most = 0; until(g => { if (g.phase === 'hull') most = Math.max(most, g.holes.filter(t => t).length); return g.phase === 'halves'; }); expect(most).toBeLessThanOrEqual(K.lost + 1); });
  it('keeps his arms within reach of his hands', () => { until(g => { for (const h of HANDS) { const a = shoulderOf(g.frame, h), w = g.frame[h].p, d = Math.hypot(a.x - w.x, a.y - w.y, a.z - w.z); expect(d / (M.size.upper + M.size.fore + M.size.hand / 2), `${g.phase} ${g.pt.toFixed(1)} ${g.act?.kind} ${g.ride?.id}${g.ride?.step} ${h}`).toBeLessThan(1.2); } return g.won; }); });
  it('shows every blow he has', () => { const seen = new Set<string>(); until(g => { if (g.act) seen.add(g.act.kind); return g.won; }); for (const k of ['sweep', 'chop', 'grab', 'hurl', 'pike', 'swat', 'fist']) expect(seen, k).toContain(k); });
  it('gives time to see every blow', () => { for (const t of [K.sweep.tell, K.chop.tell, K.grab.tell, K.hurl.tell, K.fell.tell, K.pike.tell, K.heave.tell, K.swat.tell, K.rung.tell, K.keel.tell]) expect(t).toBeGreaterThanOrEqual(0.7); expect(RIDES.vex.filter(b => b.ask === 'attack')).toHaveLength(0); });
  it('fights the same wherever the level puts him', () => {
    const yaw = Math.PI / 2, turn = (p: { x: number; y: number; z: number }) => ({ x: p.z + 300, y: p.y + 5, z: -p.x - 40 }), z = (q: { c: { x: number; y: number; z: number }; h: { x: number; y: number; z: number } }) => ({ c: turn(q.c), h: { x: q.h.z, y: q.h.y, z: q.h.x } });
    const l: Level = { ...L, killY: L.killY + 5, spawn: turn(L.spawn), yaw: L.yaw + yaw, solids: L.solids.map(s => ({ ...s, c: turn(s.c), yaw: s.yaw + yaw })), route: L.route.map(r => ({ ...r, p: turn(r.p) })), triggers: L.triggers.map(t => t.zone ? { ...t, zone: z(t.zone) } : t), guardians: L.guardians!.map(g => ({ ...g, p: turn({ x: 0, y: 0, z: 0 }), yaw })) as Level['guardians'] };
    const r = trial(l, 1); expect(r.ok, JSON.stringify(r)).toBe(true);
  });
});
