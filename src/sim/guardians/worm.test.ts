import { describe, expect, it } from 'vitest';
import type { Input, Level } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { ARENAS } from './arenas.ts';
import type { Worm, Phase } from './worm.ts';
import { K, RIDES } from './worm.ts';
import { HEADS, LINKS, M, neckOf, tailOf } from './worm/plan.ts';
import { GuardedSim } from './index.ts';
import { GuardianBot, trial } from './trial.ts';

const L = ARENAS.worm, of = (s: GuardedSim) => s.guardians.all[0] as Worm;
const until = (f: (g: Worm, s: GuardedSim) => boolean, seed = 2) => { const s = new GuardedSim(L, seed), b = new GuardianBot(s, undefined, seed); let k = 0; while (!f(of(s), s) && k++ < 60 * 300 && !s.done) s.step(b.think()); return { s, g: of(s), b }; };
const run = (s: GuardedSim, secs: number, i: Partial<Input> = {}) => { for (let k = 0; k < secs * 60; k++) s.step({ ...NO_INPUT, ...i }); };

describe('Cerberus, the ground', () => {
  it('is beaten by the expert on every seed', () => { let deaths = 0; for (let i = 1; i <= 20; i++) { const r = trial(L, i); expect(r.ok, JSON.stringify(r)).toBe(true); deaths += r.deaths; } expect(deaths / 20).toBeLessThan(1.5); }, 120000);
  it('is beaten by most novices, who die on the way', () => { let n = 0, d = 0; for (let i = 1; i <= 10; i++) { const r = trial(L, i, { skill: 0.45, aggression: 0.6 }); n += +r.ok; d += r.deaths; } expect(n).toBeGreaterThanOrEqual(8); expect(d).toBeGreaterThan(0); }, 120000);
  it('replays exactly', () => expect(trial(L, 3).hash).toBe(trial(L, 3).hash), 60000);
  for (const phase of ['field', 'throat', 'chain', 'back'] as Phase[]) it(`kills whoever stands and whoever only swings: ${phase}`, () => { for (const swing of [false, true]) { const { s, g } = until(g => g.phase === phase); for (let k = 0; k < 60 * 120 && !s.deaths; k++) s.step({ ...NO_INPUT, attack: swing && k % 20 < 3 }); expect(s.deaths, String(swing)).toBeGreaterThan(0); expect(g.phase).toBe(phase); } }, 60000);
  it('goes through the whole fight in order', () => { const seen: Phase[] = [], rides = new Set<string>(); const { g } = until(g => { if (seen.at(-1) !== g.phase) seen.push(g.phase); if (g.ride) rides.add(g.ride.id); return g.won; }); expect(seen).toEqual(['sleep', 'wake', 'field', 'throat', 'stand', 'chain', 'back', 'won']); expect([...rides]).toEqual(['gulp', 'burst', 'earth']); expect(g.ground).toBe(1); });
  it('goes on from every checkpoint after a death', () => { for (const phase of ['field', 'throat', 'chain', 'back'] as Phase[]) { const { s, g, b } = until(g => g.phase === phase && g.pt > 3); s.player.hp = 1; s.hurt?.(50, null as never); for (let k = 0; k < 60 * 300 && !g.won; k++) s.step(b.think()); expect(g.won, phase).toBe(true); } }, 120000);
  it('hands whoever falls off the chain back to the best link he stood on', () => { const { s, g } = until(g => g.phase === 'chain' && g.best === 5 && !g.ride); s.player.p = g.world({ x: 0, y: 2, z: -60 }); s.player.state = 'air'; run(s, 0.4); const p = g.mine(s.player.p); expect(Math.abs(p.z - LINKS[5].z)).toBeLessThan(M.chain.l + 0.5); expect(p.y).toBeGreaterThan(LINKS[5].y - 1); });
  it('leaves gaps in the chain that a leap can cross', () => { for (let i = 1; i < LINKS.length; i++) { const a = LINKS[i - 1], b = LINKS[i]; expect(b.z - a.z - 2 * M.chain.l, String(i)).toBeLessThan(4); expect(b.y - a.y).toBeLessThan(2.9); } });
  it('is torn by his own heads, not by the sword alone', () => { const got: number[] = []; until(g => { for (const a of g.acts) if (a.got >= 0 && a.t < K.bite.tell + K.bite.fall + K.bite.lie) got.push(a.got); return g.won; }); expect(new Set(got).size).toBeGreaterThan(1); });
  it('never pulls a neck longer than it is', () => { until(g => { for (const i of HEADS) { const n = neckOf(g.frame, i); let l = 0; for (let k = 1; k < n.length; k++) l += Math.hypot(n[k].x - n[k - 1].x, n[k].y - n[k - 1].y, n[k].z - n[k - 1].z); expect(l, `${g.phase} ${g.pt.toFixed(1)} ${g.acts.map(a => a.kind)} ${g.ride?.id}${g.ride?.step} head ${i}`).toBeLessThan(M.neck.l * 1.35); } const n = tailOf(g.frame); let l = 0; for (let k = 1; k < n.length; k++) l += Math.hypot(n[k].x - n[k - 1].x, n[k].y - n[k - 1].y, n[k].z - n[k - 1].z); if (g.frame.up === 1) expect(l, 'tail').toBeLessThan(M.tail.l * 1.35); return g.won; }); });
  it('shows every blow he has', () => { const seen = new Set<string>(); for (const seed of [2, 5]) until(g => { for (const a of g.acts) seen.add(a.kind); return g.won; }, seed); for (const k of ['bite', 'sweep', 'dive', 'swallow', 'fangs', 'snap', 'yank', 'shake']) expect(seen, k).toContain(k); });
  it('gives time to see every blow', () => { for (const t of [K.bite.tell, K.sweep.tell, K.dive.tell, K.swallow.tell, K.fangs.tell, K.snap.tell, K.yank.tell, K.shake.tell]) expect(t).toBeGreaterThanOrEqual(0.7); });
  it('ends with earth, Virgil first and Dante last', () => { expect(RIDES.earth.map(b => b.cue)).toEqual(['scoop', 'first', 'leap', 'whirl', 'miss', 'dive', 'ram', 'sinks', 'quiet']); const { g } = until(g => g.won); expect(g.frame.up).toBe(0); });
  it('fights the same wherever the level puts him', () => {
    const yaw = Math.PI / 2, turn = (p: { x: number; y: number; z: number }) => ({ x: p.z + 300, y: p.y + 5, z: -p.x - 40 }), z = (q: { c: { x: number; y: number; z: number }; h: { x: number; y: number; z: number } }) => ({ c: turn(q.c), h: { x: q.h.z, y: q.h.y, z: q.h.x } });
    const l: Level = { ...L, killY: L.killY + 5, spawn: turn(L.spawn), yaw: L.yaw + yaw, solids: L.solids.map(s => ({ ...s, c: turn(s.c), yaw: s.yaw + yaw })), route: L.route.map(r => ({ ...r, p: turn(r.p) })), triggers: L.triggers.map(t => t.zone ? { ...t, zone: z(t.zone) } : t), guardians: L.guardians!.map(g => ({ ...g, p: turn({ x: 0, y: 0, z: 0 }), yaw })) as Level['guardians'] };
    const r = trial(l, 1); expect(r.ok, JSON.stringify(r)).toBe(true);
  });
});
