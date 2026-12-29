import { describe, expect, it } from 'vitest';
import type { Input, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { hdist } from '../math.ts';
import { beatOf } from '../../audio/sfx/beasts.ts';
import { lint } from '../lint.ts';
import { ARENAS } from './arenas.ts';
import { GuardedSim } from './index.ts';
import { FACES, RIDES, type Emperor, type Phase } from './emperor.ts';
import { E, PLATES, ROAD, SHELVES } from './emperor/plan.ts';
import { GuardianBot, trial } from './trial.ts';

const L = ARENAS.emperor, of = (s: GuardedSim) => s.guardians.all[0] as Emperor, cues = new Set<string>();
/** Bot-plays until something holds. */
const until = (f: (g: Emperor, s: GuardedSim) => boolean, seed = 3) => { const s = new GuardedSim(L, seed), b = new GuardianBot(s, undefined, seed); let k = 0; while (!f(of(s), s) && k++ < 60 * 400 && !s.done) { s.step(b.think()); for (const e of s.guardians.events) cues.add(e.what); } return { s, g: of(s), b }; };
/** From the start of a phase, somebody who plays only one way: seconds until he dies, or until the phase is over. */
const only = (phase: Phase, how: (g: Emperor, P: V3, k: number) => Partial<Input>, secs = 90) => { const { s, g } = until(g => g.phase === phase && !g.ride), t0 = s.time, d0 = s.deaths; let k = 0; while (s.time - t0 < secs && s.deaths === d0 && g.phase === phase && !g.ride) s.step({ ...NO_INPUT, ...how(g, g.mine(s.player.p), k++) }); return { s, g, died: s.deaths > d0, on: g.phase !== phase || !!g.ride, t: s.time - t0 }; };

describe('Lucifer, the Emperor', () => {
  it('is a sound level', () => expect(lint(L)).toEqual([]));
  it('is outlived by the expert on every seed, in three to five minutes', () => { let deaths = 0; for (let i = 1; i <= 12; i++) { const r = trial(L, i); expect(r.ok, JSON.stringify(r)).toBe(true); expect(r.time).toBeGreaterThan(180); expect(r.time).toBeLessThan(300); deaths += r.deaths; } expect(deaths / 12).toBeLessThan(2); }, 120000);
  it('is outlived by most novices', () => { let n = 0; for (let i = 1; i <= 8; i++) n += +trial(L, i, { skill: 0.45, aggression: 0.6 }).ok; expect(n).toBeGreaterThanOrEqual(7); }, 120000);
  it('replays exactly', () => expect(trial(L, 3).hash).toBe(trial(L, 3).hash), 60000);
  it('goes through his five attempts in order', () => { const seen: Phase[] = []; const { g } = until(g => { if (seen.at(-1) !== g.phase) seen.push(g.phase); return g.won; }); expect(seen).toEqual(['sleep', 'mill', 'gales', 'eyes', 'beast', 'wound', 'descent', 'sphere', 'rise', 'won']); expect(g.roll).toBe(1); }, 60000);
  it('blows with each of his three faces before he looks at anyone', () => { const seen = new Set<string>(); until(g => { if (g.wind > 0) for (const f of g.faces) seen.add(f); return g.phase === 'eyes'; }); expect([...seen].sort()).toEqual([...FACES].sort()); });
  it('freezes whoever stands in the pale wind, and lets him break out', () => { const { s, g } = until(g => g.phase === 'gales'); let was = false; for (let k = 0; k < 60 * 12 && !g.stiff; k++) s.step(NO_INPUT); was = g.stiff; for (let k = 0; k < 240 && g.stiff; k++) s.step({ ...NO_INPUT, attack: k % 12 < 3 }); expect(was).toBe(true); expect(g.stiff).toBe(false); });
  it('blows round the ice Dante lifts himself, and breaks it after', () => {
    const stood = (own: boolean) => { const { s, g } = until(g => g.phase === 'gales'), P = s.player; if (own) { for (let i = 0; i < 160 && P.hand?.size !== 3; i++) s.step({ ...NO_INPUT, hand: true }); expect(P.hand?.element).toBe('ice'); s.step({ ...NO_INPUT, hand: true, parry: true }); } const z = P.p.z; let far = 0; for (let i = 0; i < 60 * 12 && !(g.wind === 0 && far > 0 && g.beat === 'still'); i++) { s.step(NO_INPUT); if (g.wind > 0) far = Math.max(far, 0.001, Math.abs(P.p.z - z)); } return { far, left: s.matter.blocks.length }; };
    expect(stood(false).far).toBeGreaterThan(2); const mine = stood(true); expect(mine.far).toBeLessThan(0.5); expect(mine.left).toBe(0);
  });
  it('gives Dante the fire of the fallen stars, and his hand burns with it', () => {
    const { s, g } = until(g => g.healed && g.embers.length > 0), M = s.matter, id = g.embers[0].id; expect(M.left(id)).toBeGreaterThan(1); let burnt = false;
    for (let i = 0; i < 90 && !burnt; i++) { if (i % 10 === 0) { const q = g.world(g.hand.p), b = M.spawn('fire', 1, { x: q.x, y: q.y + 1, z: q.z }); b.at = 'loose'; b.by = 'hero'; } s.step(NO_INPUT); burnt = s.guardians.events.some(e => e.what === 'hand-burns'); }
    expect(burnt).toBe(true);
  });
  it('freezes his own hand to the lake with his own wings, and only then can it be opened', () => { let fast = 0, windy = false; const { g } = until(g => { if (g.wind > 0 && g.act?.kind === 'slam') windy = true; if (g.fast >= 1) fast = Math.max(fast, 1); return g.ride?.id === 'bone'; }); expect(windy).toBe(true); expect(fast).toBe(1); expect(g.healed).toBe(false); });
  it('breaks the shelter between two gusts, with another in reach', () => { let broke = false, left = 0; until((g, s) => { if (s.guardians.events.some(e => e.what === 'floe-breaks')) { broke = true; left = [...g.floes.values()].filter(f => f.will > 0).length; } return broke; }); expect(broke).toBe(true); expect(left).toBeGreaterThan(0); });
  it('sends the fallen after Dante: they cling, and let go when he tears loose', () => {
    const { s, g } = until(g => g.healed && g.embers.some(e => e.up >= 1)); g.act = null; (g as unknown as { lull: number }).lull = 20; let held = false, free = false; const d0 = s.deaths; for (let k = 0; k < 60 * 12 && !free && s.deaths === d0; k++) { s.step({ ...NO_INPUT, attack: held && k % 8 < 3 }); if (g.clasp) held = true; else if (held) free = true; } expect(held).toBe(true); expect(free).toBe(true); const x = s.player.p.x, z = s.player.p.z; for (let k = 0; k < 60; k++) s.step({ ...NO_INPUT, mx: 1 }); expect(Math.hypot(s.player.p.x - x, s.player.p.z - z)).toBeGreaterThan(1);
  });
  it('burns its own fist on whoever lies under it', () => { const { s, g } = until(g => g.healed && g.act?.kind === 'slam' && g.act.t < 0.3); g.embers.push({ id: 'x', p: { ...g.act!.at }, o: { ...g.act!.at }, t: 9, up: 1, yaw: 0, age: 9, hp: 9 }); let burnt = false; for (let k = 0; k < 240 && !burnt; k++) { const e = g.embers.find(e => e.id === 'x'); if (e && g.act) e.p = { ...g.act.at }; s.step(NO_INPUT); burnt = s.guardians.events.some(e => e.what === 'hand-burns'); } expect(burnt).toBe(true); });
  it('cannot be hurt: the hand that was cut to the bone is whole again', () => { let bare = 0; const { g } = until(g => { bare = Math.max(bare, g.hand.bare); return g.healed && !g.ride; }); expect(bare).toBeGreaterThan(0.95); expect(g.hand.bare).toBe(0); });
  it('never breaks the court so that his arm cannot be reached', () => { const kept = PLATES.filter(p => p.kept), seen = new Set([kept[0].id]), line = [kept[0]]; while (line.length) { const a = line.pop()!; for (const b of kept) if (!seen.has(b.id) && Math.abs(a.p.x - b.p.x) + Math.abs(a.p.z - b.p.z) < E.court.w + 1) { seen.add(b.id); line.push(b); } } expect(seen.size).toBe(kept.length); expect(kept.some(p => hdist(p.p, { x: E.laid.x - 3, y: 0, z: E.laid.z - 10 }) < 7)).toBe(true); });
  it('kills on the court whoever only stands or only swings', () => { expect(only('eyes', () => ({})).died).toBe(true); expect(only('eyes', (_g, _P, k) => ({ attack: k % 20 < 3 })).died).toBe(true); }, 60000);
  it('has an arm that can be walked from end to end', () => { for (let i = 1; i < ROAD.length; i++) { expect(ROAD[i].p.y - ROAD[i - 1].p.y).toBeLessThan(0.45); expect(hdist(ROAD[i].p, ROAD[i - 1].p)).toBeLessThan(2.6); } });
  it('freezes to death whoever goes on striking the light', () => { const r = only('wound', (g, P, k) => { const c = E.brow.c, d = hdist(c, P) || 1; return { attack: k % 14 < 3, mx: (c.x - P.x) / d * (d > 2 ? 1 : 0.25), mz: (c.z - P.z) / d * (d > 2 ? 1 : 0.25) }; }); expect(r.died).toBe(true); expect(r.t).toBeLessThan(40); });
  it('lets nobody go who has not struck it', () => { const r = only('wound', g => ({ parry: g.wind > 0 }), 40); expect(r.on).toBe(false); });
  it('drops whoever will not let go, and tears whoever never holds', () => { expect(only('descent', () => ({ parry: true })).died).toBe(true); const r = only('descent', () => ({})); expect(r.died || r.s.player.hp < 50).toBe(true); });
  it('always leaves a way past the ice on his side', () => { for (let i = 1; i < SHELVES.length; i++) expect(SHELVES[i - 1].y - SHELVES[i].y).toBeGreaterThan(7); });
  it('gives back the same attempt after a death', () => { for (const p of ['gales', 'eyes', 'beast', 'wound', 'descent'] as Phase[]) { const { s, g } = until(g => g.phase === p && !g.ride && g.pt > 2), d = s.deaths; s.kill('blow'); for (let k = 0; k < 400 && !(s.player.state !== 'dead' && k > 60); k++) s.step(NO_INPUT); expect(s.deaths, p).toBe(d + 1); expect(g.phase, p).toBe(p); for (let k = 0; k < 20; k++) s.step({ ...NO_INPUT, parry: true }); expect(s.player.state, p).not.toBe('dead'); } }, 60000);
  it('has a sound for what he does', () => { until(g => g.won); const silent = [...cues].filter(c => !beatOf({ kind: 'emperor', what: c })); const must = ['slam', 'wings-fall', 'star-lands', 'bone-heal', 'lift-rise', 'true-strike', 'let-go', 'turn-roll', 'gale-pale', 'gale-red', 'gale-black']; expect(must.filter(m => silent.includes(m))).toEqual([]); for (const id of Object.keys(RIDES)) expect(id).toBeTruthy(); }, 60000);
});
