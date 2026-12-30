import { describe, expect, it } from 'vitest';
import type { Input, Level } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { ARENAS } from './arenas.ts';
import { GuardedSim } from './index.ts';
import type { Minos, Phase } from './minos.ts';
import { K, RIDES } from './minos.ts';
import { COIL, HANDS, M, SENTENCES, shoulderOf, strideOf, wristOf } from './minos/plan.ts';
import { GuardianBot, trial } from './trial.ts';

const L = ARENAS.minos, of = (s: GuardedSim) => s.guardians.all[0] as Minos;
/** Bot-plays until something holds. */
const until = (f: (g: Minos, s: GuardedSim) => boolean, seed = 2) => { const s = new GuardedSim(L, seed), b = new GuardianBot(s, undefined, seed); let k = 0; while (!f(of(s), s) && k++ < 60 * 300 && !s.done) s.step(b.think()); return { s, g: of(s), b }; };
const run = (s: GuardedSim, secs: number, i: Partial<Input> = {}) => { for (let k = 0; k < secs * 60; k++) s.step({ ...NO_INPUT, ...i }); };

describe('Minos', () => {
  it('is beaten by the expert on every seed', () => { let deaths = 0; for (let i = 1; i <= 20; i++) { const r = trial(L, i); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.deaths).toBeLessThanOrEqual(2); deaths += r.deaths; } expect(deaths / 20).toBeLessThan(1.5); }, 120000);
  it('is beaten by most novices, who die on the way', () => { let n = 0, d = 0; for (let i = 1; i <= 10; i++) { const r = trial(L, i, { skill: 0.45, aggression: 0.6 }); n += +r.ok; d += r.deaths; } expect(n).toBeGreaterThanOrEqual(8); expect(d).toBeGreaterThan(0); }, 120000);
  it('replays exactly', () => expect(trial(L, 3).hash).toBe(trial(L, 3).hash), 60000);
  for (const phase of ['court', 'judge', 'coils', 'duel'] as Phase[]) it(`kills whoever stands and whoever only swings: ${phase}`, () => { for (const swing of [false, true]) { const { s, g } = until(g => g.phase === phase); for (let k = 0; k < 60 * 90 && !s.deaths; k++) s.step({ ...NO_INPUT, attack: swing && k % 20 < 3 }); expect(s.deaths, String(swing)).toBeGreaterThan(0); expect(g.phase).toBe(phase); } }, 60000);
  it('goes through the whole fight in order', () => { const seen: Phase[] = [], sins = new Set<string>(); const { g } = until(g => { if (seen.at(-1) !== g.phase) seen.push(g.phase); if (g.sin) sins.add(g.sin); return g.won; }); expect(seen).toEqual(['sleep', 'wake', 'court', 'judge', 'coils', 'duel', 'won']); expect([...sins]).toEqual(SENTENCES.map(s => s.sin)); expect(g.girds).toBe(9); expect(g.seamed).toBe(1); expect(g.bitten).toBe(1); expect(g.posts.every((p, i) => p.k === 2 || i < 0)).toBe(true); });
  it('goes on from every checkpoint after a death', () => { for (const phase of ['court', 'judge', 'coils', 'duel'] as Phase[]) { const { s, g, b } = until(g => g.phase === phase && g.pt > 3); s.player.hp = 1; s.hurt?.(50, null as never); for (let k = 0; k < 60 * 300 && !g.won; k++) s.step(b.think()); expect(g.won, phase).toBe(true); } }, 120000);
  it('gives back the last wall run along to whoever falls above it', () => { const { s, g } = until(g => g.phase === 'coils' && g.best > 34); s.player.p = { x: 80, y: 10, z: 0 }; s.player.state = 'air'; run(s, 3); expect(g.mine(s.player.p).y).toBeGreaterThan(M.coil.y0); });
  it('builds a coil a runner can climb, whose gaps are a wall run long', () => { for (let i = 1; i < COIL.length; i++) expect(COIL[i].p.y - COIL[i - 1].p.y).toBeLessThan(0.45); let w = 0; for (const s of COIL) { w = s.gap ? w + strideOf(s.i) : 0; expect(w).toBeLessThan(10); } });
  it('keeps his arms within reach of his hands', () => { until(g => { for (const h of HANDS) { const a = shoulderOf(g.frame, h), w = wristOf(g.frame[h]), d = Math.hypot(a.x - w.x, a.y - w.y, a.z - w.z); expect(d / (M.size.upper + M.size.fore), `${g.phase} ${g.act?.kind} ${g.ride?.id}${g.ride?.step} ${h}`).toBeLessThan(1.3); } return g.won; }); });
  it('shows every blow he has', () => { const seen = new Set<string>(); until(g => { if (g.act) seen.add(g.act.kind); return g.won; }); for (const k of ['topple', 'noose', 'lash', 'gavel', 'sting', 'clap', 'roar']) expect(seen, k).toContain(k); });
  it('asks for a button in every ride', () => { for (const r of Object.values(RIDES)) expect(r.some(b => b.ask)).toBe(true); expect(K.noose.shut).toBeGreaterThan(0.7); });
  it('fights the same wherever the level puts him', () => {
    const yaw = Math.PI / 2, turn = (p: { x: number; y: number; z: number }) => ({ x: p.z + 300, y: p.y + 5, z: -p.x - 40 }), z = (q: { c: { x: number; y: number; z: number }; h: { x: number; y: number; z: number } }) => ({ c: turn(q.c), h: { x: q.h.z, y: q.h.y, z: q.h.x } });
    const l: Level = { ...L, killY: L.killY + 5, spawn: turn(L.spawn), yaw: L.yaw + yaw, solids: L.solids.map(s => ({ ...s, c: turn(s.c), yaw: s.yaw + yaw })), route: L.route.map(r => ({ ...r, p: turn(r.p) })), triggers: L.triggers.map(t => t.zone ? { ...t, zone: z(t.zone) } : t), guardians: [{ kind: 'minos', id: 'minos', wake: 'hall', p: turn({ x: 0, y: 0, z: 0 }), yaw }] };
    const r = trial(l, 1); expect(r.ok, JSON.stringify(r)).toBe(true);
  });
});
