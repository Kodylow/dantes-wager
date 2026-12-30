import { beforeAll, describe, expect, it } from 'vitest';
import type { Input, V3 } from '../../types.ts';
import { NO_INPUT } from '../../types.ts';
import { ARENAS } from '../arenas.ts';
import { GuardedSim } from '../index.ts';
import { GuardianBot } from '../trial.ts';
import type { Emperor, Phase } from '../emperor.ts';
import { room } from './lens.ts';
import { dot, turned, unit } from './sphere.ts';

const of = (s: GuardedSim) => s.guardians.all[0] as Emperor, L = ARENAS.emperor;
/** A fight taken up at the start of a phase, as a save would. */
const at = (phase: Phase, seed = 1) => { const s = new GuardedSim(L, seed), b = new GuardianBot(s, undefined, seed); let k = 0; while (!(of(s).phase === phase && !of(s).ride) && k++ < 60 * 400 && !s.done) s.step(b.think()); return { s, g: of(s) }; };
/** Somebody who knows only one thing: how it ends for him. */
const only = (phase: Phase, seed: number, how: (k: number, g: Emperor) => Partial<Input>) => { const { s, g } = at(phase, seed), d = s.deaths, t = s.time; let k = 0; while (s.deaths === d && g.phase === phase && s.time - t < 60) s.step({ ...NO_INPUT, ...how(k++, g) }); return { died: s.deaths > d, t: s.time - t, cracks: g.ball.cracks, hits: g.shaft?.hits ?? 0, hp: s.player.hp }; };
const len = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe('the little sphere', () => {
  interface Seen { phase: Phase; down: V3; off: number; free: number; lit: number; air: number; slip: number; t: number; threat: boolean }
  const all: Seen[][] = []; let ends: { won: boolean; secs: number; blows: number }[] = [];
  beforeAll(() => { for (const [seed, skill] of [[1, 1], [2, 1], [3, 0.45], [4, 0.45]]) {
    const s = new GuardedSim(L, seed), g = of(s), b = new GuardianBot(s, skill < 1 ? { skill, aggression: 0.6 } : undefined, seed), out: Seen[] = []; let on = 0, was: V3 | null = null, mark: V3 | null = null;
    while (!s.done && !g.won && s.time < 400) {
      s.step(b.think()); if (g.phase !== 'sphere' && g.phase !== 'rise' || g.ride) continue; const P = g.mine(s.player.p), B = g.ball, eye = g.mine(s.guardians.camera!.shot!.eye); if (g.phase === 'sphere') on++;
      // A piece of ice under his foot: where it was a tick ago, and where it is now.
      const foot = { x: B.up.x * B.r, y: B.up.y * B.r, z: B.up.z * B.r }, slip = was && mark ? Math.hypot(turned(B.q, mark).x + B.c.x - was.x, turned(B.q, mark).z + B.c.z - was.z) : 0; was = { ...B.c }; mark = foot;
      out.push({ phase: g.phase, down: { ...s.player.down }, off: len(unit({ x: B.c.x - P.x, y: B.c.y - P.y, z: B.c.z - P.z }), s.player.down), free: room(B, eye), lit: len(eye, B.c) - B.r, air: len(eye, P), slip, t: B.t, threat: B.act !== null && B.act.u > 0.3 || B.slabs.some(s => s.t > s.due * 0.5) || B.waves.length > 0 });
    } all.push(out); ends.push({ won: g.won, secs: on / 60, blows: g.ball.blows });
  } }, 120000);

  it('is come through by the expert and by the novice, and goes on for twenty seconds or so', () => { for (const e of ends) { expect(e.won).toBe(true); expect(e.secs).toBeGreaterThan(14); expect(e.secs).toBeLessThan(45); expect(e.blows).toBeGreaterThanOrEqual(3); } });
  it('draws him to its middle, wherever he stands on it', () => { for (const f of all) for (const s of f) if (s.phase === 'sphere') expect(s.off).toBeLessThan(0.02); });
  it('rolls without slipping: the ice he has trodden on stays where it is', () => { for (const f of all) for (const s of f) if (s.phase === 'sphere') expect(s.slip).toBeLessThan(0.03); });
  it('has down for up while he falls to the stars feet first, and gives him his head back before he is out', () => { for (const f of all) { const r = f.filter(s => s.phase === 'rise'); expect(r.some(s => s.down.y > 0.99)).toBe(true); expect(r.at(-1)!.down.y).toBeLessThan(-0.99); let n = 0, most = 0; for (let i = 1; i < r.length; i++) { const a = r[i - 1].down, b = r[i].down; expect(Math.abs(len(b, { x: 0, y: 0, z: 0 }) - 1)).toBeLessThan(1e-6); most = Math.max(most, len(a, b)); if (a.y > 0 !== b.y > 0) n++; } expect(n).toBe(2); /* Half a turn takes him half a second, and never less. */ expect(most).toBeLessThan(Math.PI / 30 + 0.005); } });
  it('has its lens in the air: never in the ice, in the hand or in a slab', () => { for (const f of all) for (const s of f) if (s.phase === 'sphere') { expect(s.lit).toBeGreaterThan(1); expect(s.free).toBeGreaterThan(0); if (s.t > 2) expect(s.air).toBeLessThan(26); /* the one wide, from outside: only while nothing is on its way to him */ else if (s.air > 26) { expect(s.air).toBeLessThan(42); expect(s.threat).toBe(false); } } });
  it('keeps nobody who stands still, and nobody who runs one way', () => {
    const ways: Record<string, (k: number) => Partial<Input>> = { still: () => ({}), north: () => ({ mz: -1, sprint: true }), south: () => ({ mz: 1, sprint: true }), east: () => ({ mx: 1, sprint: true }), west: () => ({ mx: -1, sprint: true }), walks: () => ({ mx: 0.5 }), leaps: k => ({ jump: k % 40 < 4 }), rolls: k => ({ mx: 1, dodge: k % 30 < 3 }), round: k => ({ mx: Math.cos(k / 40), mz: Math.sin(k / 40) }) };
    for (const [name, how] of Object.entries(ways)) for (const seed of [1, 2]) { const r = only('sphere', seed, how); expect(r.died, `${name} ${seed}`).toBe(true); expect(r.cracks, `${name} ${seed}`).toBeLessThan(0.5); }
  }, 120000);
  it('is broken only by the blows that miss him', () => { const { s, g } = at('sphere'); let c = 0, n = 0; for (let k = 0; k < 60 * 8 && s.deaths === 0; k++) { s.player.hp = 100; s.step(NO_INPUT); if (g.ball.act?.kind === 'slam' && g.ball.act.hit && g.ball.act.got) n++; c = g.ball.cracks; } expect(n).toBeGreaterThan(0); expect(c).toBeLessThan(0.05); });
  it('hurts whoever hangs still on the way up, and closes on him', () => { const r = only('rise', 1, () => ({})); expect(r.hits).toBeGreaterThan(1); expect(r.died || r.hp < 60).toBe(true); });
  it('is begun again on the sphere by whoever dies on it, and on the way up by whoever dies there', () => { for (const p of ['sphere', 'rise'] as Phase[]) { const { s, g } = at(p); for (let k = 0; k < 150; k++) s.step(NO_INPUT); const d = s.deaths; s.kill('blow'); for (let k = 0; k < 400 && !(s.player.state !== 'dead' && k > 60); k++) s.step(NO_INPUT); expect(s.deaths, p).toBe(d + 1); expect(g.phase, p).toBe(p); for (let k = 0; k < 40; k++) s.step(NO_INPUT); expect(s.player.state, p).not.toBe('dead'); if (p === 'sphere') { expect(g.ball.cracks).toBe(0); expect(dot(s.player.down, { x: 0, y: -1, z: 0 })).toBeGreaterThan(0.99); } } }, 60000);
  it('can be taken up on another day', () => {
    const s = new GuardedSim(L, 1), b = new GuardianBot(s, undefined, 1); let kept: unknown = null; while (!kept && s.time < 400) { s.step(b.think()); if (of(s).phase === 'sphere' && of(s).pt > 0.5) kept = s.keep(); }
    const t = new GuardedSim(L, 9); expect(t.resume(JSON.parse(JSON.stringify(kept)))).toBe(true); expect(of(t).phase).toBe('sphere'); const c = new GuardianBot(t, undefined, 9); while (!of(t).won && t.time < 200) t.step(c.think()); expect(of(t).won).toBe(true); expect(t.time).toBeLessThan(90);
  }, 60000);
});
