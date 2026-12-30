import { describe, expect, it } from 'vitest';
import { NO_INPUT, type Input } from '../types.ts';
import { ARENAS } from './arenas.ts';
import type { GeryonFall, Phase } from './geryon-fall.ts';
import { F, RIDES } from './fall/plan.ts';
import { GuardedSim } from './index.ts';
import { GuardianBot, trial } from './trial.ts';

const L = ARENAS['geryon-fall'], of = (s: GuardedSim) => s.guardians.all[0] as GeryonFall, AIR: Phase[] = ['hang', 'fall', 'blind', 'walls', 'neck'];
/** Bot-plays until something holds. */
const until = (f: (g: GeryonFall, s: GuardedSim) => boolean, seed = 2) => { const s = new GuardedSim(L, seed), b = new GuardianBot(s, undefined, seed); let k = 0; while (!f(of(s), s) && k++ < 60 * 260 && !s.done) s.step(b.think()); return { s, g: of(s), b }; };
/** The three ways of losing: to do nothing, to hack without looking, and to go head first through everything. */
const FOOLS: Record<string, (s: GuardedSim) => Partial<Input>> = { 'stands still': () => ({}), 'only swings': s => ({ attack: s.tick % 26 < 3 }), 'only dives': () => ({ dodge: true }) };

describe('Geryon in the air', () => {
  it('is beaten by the expert on every seed', () => { let deaths = 0; for (let i = 1; i <= 10; i++) { const r = trial(L, i); expect(r.ok, JSON.stringify(r)).toBe(true); deaths += r.deaths; } expect(deaths / 10).toBeLessThan(1); }, 120000);
  it('is beaten by novices, who are hurt on the way', () => { let n = 0, hurts = 0; for (let i = 1; i <= 10; i++) { const r = trial(L, i, { skill: 0.45, aggression: 0.6 }); n += +r.ok; hurts += r.hurts; } expect(n).toBeGreaterThanOrEqual(8); expect(hurts / 10).toBeGreaterThan(3); }, 120000);
  it('replays exactly', () => expect(trial(L, 3).hash).toBe(trial(L, 3).hash), 60000);
  for (const [name, f] of Object.entries(FOOLS)) it.each(AIR)(`kills whoever ${name}: %s`, p => { const { s, g } = until(g => g.phase === p && !g.ride); const d = s.deaths; expect(g.phase).toBe(p); for (let k = 0; k < 60 * 75 && s.deaths === d; k++) s.step({ ...NO_INPUT, ...f(s) }); expect(s.deaths).toBeGreaterThan(d); expect(g.phase).toBe(p); }, 60000);
  it('goes through all of it in order, and every body of him is hurt in its own way', () => {
    const seen: Phase[] = [], rides: string[] = []; const { g } = until(g => { if (seen.at(-1) !== g.phase) seen.push(g.phase); const r = g.ride?.id; if (r && rides.at(-1) !== r) rides.push(r); return g.won; });
    expect(seen.filter(x => x !== 'sleep')).toEqual(['lie', ...AIR, 'won']); expect(rides).toEqual(['seat', 'skin', 'pale', 'end']); expect(g.cut.size).toBe(F.cords.length); expect(g.wounds).toBe(3); expect(g.pins).toBe(3); expect(g.nails.length).toBe(3);
  });
  it('gives each movement back to whoever dies in it, whole, and nothing before it', () => {
    for (const p of AIR) { const { s, g } = until(g => g.phase === p && !g.ride && g.pt > 1); for (let k = 0; k < 60 * 75 && !s.deaths; k++) s.step(NO_INPUT); expect(s.deaths, p).toBe(1); for (let k = 0; k < 60 * 12 && s.player.state === 'dead'; k++) s.step(NO_INPUT); expect(s.player.state, p).not.toBe('dead'); expect(g.phase).toBe(p); expect(s.player.hp).toBeGreaterThan(0); const b = new GuardianBot(s, undefined, 1); for (let k = 0; k < 60 * 240 && !s.done; k++) s.step(b.think()); expect(s.done, `finished after a death in ${p}`).toBe(true); }
  }, 120000);
  it('keeps the movement in what is saved, and the same fight goes on from it', () => {
    for (const p of AIR) { const { s, g } = until(g => g.phase === p && !g.ride && g.pt > 1), kept = JSON.parse(JSON.stringify(g.keep())); const t = new GuardedSim(L, 5), h = of(t); t.step(NO_INPUT); t.guardians.restore({ [h.spec.id]: kept }); expect(h.phase).toBe(p); void s; }
  });
  it('is taken up again from every save, as after closing the page, and finished', () => {
    const s = new GuardedSim(L, 1), b = new GuardianBot(s), saves: string[] = []; let owed = false; while (!s.done && s.time < 200) { if (s.step(b.think()).some(e => e.t === 'checkpoint')) owed = true; const k = owed && s.keep(); if (k) { owed = false; saves.push(JSON.stringify(k)); } } expect(saves.length).toBeGreaterThanOrEqual(6);
    for (const [i, k] of saves.entries()) { const t = new GuardedSim(L, 1); expect(t.resume(JSON.parse(k)), `save ${i}`).toBe(true); const c = new GuardianBot(t); while (!t.done && t.time < 200) t.step(c.think()); expect(t.done, `save ${i}`).toBe(true); }
  }, 120000);
  it('never lets the lens jump, from the saddle to the stone he is set down on', () => {
    // One take: across no tick may the glass leap or snap round, the last movement above all.
    let was: { x: number; y: number; z: number } | null = null, phase = '', most = 0, at = ''; const { s } = until((g, s) => { const q = g.camera?.shot?.eye ?? null; expect(g.camera?.shot?.cut ?? 0).toBe(0); if (q && was && g.phase === phase && s.player.state !== 'dead') { const d = Math.hypot(q.x - was.x, q.y - was.y, q.z - was.z); if (d > most) { most = d; at = `${g.phase} ${g.ride?.id ?? ''}${g.ride?.step ?? ''} ${g.pt.toFixed(1)}`; } } was = q && { ...q }; phase = g.phase; return g.won; }); void s;
    expect(most, at).toBeLessThan(1.1);
  });
  it('says no more than a few words at a time', () => { for (const l of Object.values(RIDES)) for (const b of l) if ('hint' in b && b.hint) expect(b.hint.replace(/\{\w+\}/g, '').trim().split(/\s+/).length).toBeLessThanOrEqual(5); });
});
