import { describe, expect, it } from 'vitest';
import arena from './arenas/minotaur.ts';
import { GuardedSim } from './index.ts';
import type { Minotaur } from './minotaur.ts';
import { GuardianBot, trial } from './trial.ts';
import { EXPERT, NOVICE } from '../../bot/bot.ts';
import { DT, fwd, hdist, inZone, rng, yawOf } from '../math.ts';
import { NO_INPUT, type Input, type Level, type V3 } from '../types.ts';

const seeds = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const me = (s: GuardedSim) => s.guardians.all[0] as Minotaur;
/** Awake, standing off, with the player set down at `p`. */
function fight(p: V3, seed = 1) {
  const s = new GuardedSim(arena, seed), g = me(s); s.fired.add('enter'); s.player.p = { ...p }; s.player.state = 'ground'; s.step(NO_INPUT);
  const put = (state: Minotaur['state'], at: V3, dur = 0) => { g.state = state; g.t = 0; g.dur = dur; g.p = { ...at }; g.yaw = yawOf(s.player.p.x - at.x, s.player.p.z - at.z); };
  const run = (secs: number, f: (t: number) => Partial<Input> = () => ({}), until: () => boolean = () => false) => { for (let t = 0; t < secs && !until(); t += DT) s.step({ ...NO_INPUT, ...f(t) }); };
  return { s, g, put, run };
}
const chase = (s: GuardedSim, extra: Partial<Input>): Input => { const P = s.player.p, q = me(s).p, d = hdist(P, q) || 1; return { ...NO_INPUT, mx: (q.x - P.x) / d, mz: (q.z - P.z) / d, sprint: d > 5, ...extra }; };
const clear = (g: Minotaur, ...which: number[]) => { for (const i of which) g.slabs[i].broken = true; };

describe('the Minotaur', () => {
  it('is won by an expert, 20 seeds of 20', () => { for (const n of seeds(20)) { const r = trial(arena, n, EXPERT); expect(r.ok, `seed ${n}: ${r.why} at ${r.time} s`).toBe(true); expect(r.deaths).toBeLessThanOrEqual(2); } }, 60000);
  it('is won by a novice, at least 8 seeds of 10', () => { expect(seeds(10).filter(n => trial(arena, n, NOVICE).ok).length).toBeGreaterThanOrEqual(8); }, 60000);
  it('works wherever a level puts it: turned a quarter, with every slab 0.8 m thick', () => {
    const q = (p: V3): V3 => ({ x: p.z, y: p.y, z: -p.x }), z = (o: { c: V3; h: V3 }) => ({ c: q(o.c), h: { x: o.h.z, y: o.h.y, z: o.h.x } }), T = Math.PI / 2, G = arena.guardians![0] as Minotaur['spec'];
    const turned: Level = { ...arena, spawn: q(arena.spawn), yaw: arena.yaw + T, solids: arena.solids.map(s => ({ ...s, c: q(s.c), yaw: s.yaw + T })), route: arena.route.map(r => ({ ...r, p: q(r.p) })), triggers: arena.triggers.map(t => t.zone ? { ...t, zone: z(t.zone) } : t),
      guardians: [{ ...G, p: q(G.p), yaw: G.yaw + T, arena: z(G.arena), passage: z(G.passage), bars: G.bars.map(b => ({ ...b, p: q(b.p), yaw: b.yaw + T, d: 0.8 })) }] };
    for (const n of seeds(5)) { const r = trial(turned, n, EXPERT); expect(r.ok, `seed ${n}: ${r.why}`).toBe(true); }
  }, 60000);
  it('replays exactly', () => {
    const inputs: Input[] = [], a = trial(arena, 3, NOVICE, 600, undefined, (_, i) => inputs.push({ ...i })); let n = 0;
    expect(trial(arena, 3, NOVICE, 600, () => inputs[n++] ?? NO_INPUT).hash).toBe(a.hash);
  });
  it('is not won by attacking: his fury never fills, and yours does', () => {
    for (const n of [1, 2, 3]) {
      let wrath = 0, flags = 0; const r = trial(arena, n, EXPERT, 120, s => chase(s, { attack: s.tick % 20 < 2 }), s => { wrath += s.events.filter(e => e.t === 'wrath').length; flags = me(s).broken; });
      expect(r.ok).toBe(false); expect(flags).toBe(0); expect(wrath).toBeGreaterThan(0);
    }
  });
  it('is not won by standing still', () => { const r = trial(arena, 1, EXPERT, 200, s => s.fired.has('enter') ? NO_INPUT : { ...NO_INPUT, mz: -1 }); expect(r.ok).toBe(false); expect(r.deaths).toBeGreaterThan(0); });
  it('leaves nowhere to live: not at his back, and not running rings round him', () => {
    const steer = (s: GuardedSim, x: number, z: number): Input => { const P = s.player.p, d = Math.hypot(x - P.x, z - P.z) || 1; return { ...NO_INPUT, mx: d > 0.4 ? (x - P.x) / d : 0, mz: d > 0.4 ? (z - P.z) / d : 0, sprint: d > 2 }; };
    const back = (s: GuardedSim) => { const g = me(s); return steer(s, g.p.x + Math.sin(g.yaw) * 1.8, g.p.z + Math.cos(g.yaw) * 1.8); }, ring = (s: GuardedSim) => { const a = s.time * 0.75; return steer(s, Math.cos(a) * 11, Math.sin(a) * 11); };
    for (const [f, least] of [[back, 10], [ring, 5]] as const) for (const n of [1, 2]) { const r = trial(arena, n, EXPERT, 120, s => s.fired.has('enter') ? f(s) : { ...NO_INPUT, mz: -1 }); expect(r.ok).toBe(false); expect(r.hurts).toBeGreaterThanOrEqual(least); }
  });
  it('explains himself again to whoever goes on striking, and to whoever baits him into bare rock', () => {
    const heard: string[] = []; trial(arena, 1, EXPERT, 180, s => chase(s, { attack: s.tick % 20 < 2 }), s => { for (const e of s.events) if (e.t === 'hint' && e.text) heard.push(e.text); }); expect(heard.filter(t => t.startsWith('Blows please him')).length).toBeGreaterThan(1);
    const { s, g, put, run } = fight({ x: 9, y: 0, z: 9 }); let told = ''; for (let i = 0; i < 2; i++) { put('charge', { x: 9, y: 0, z: -5 }, 2.6); g.dir = { x: 0, y: 0, z: -1 }; run(1.5, () => { for (const e of s.events) if (e.t === 'hint') told = e.text; return {}; }, () => g.state !== 'charge'); s.step(NO_INPUT); } for (const e of s.events) if (e.t === 'hint') told = e.text; expect(g.broken).toBe(0); expect(told || s.hint).toContain('charges straight');
  });
  it('spares anyone one mistake', () => { const { s, put, run } = fight({ x: 0, y: 0, z: 2 }); put('bite', { x: 0, y: 0, z: -9 }, 0.5); let low = 100; run(4, () => { low = Math.min(low, s.player.hp); return {}; }); expect(low).toBeLessThan(70); expect(low).toBeGreaterThan(35); });
  it('keeps what was won when the player dies, and can still be beaten', () => {
    let killed = false; const r = trial(arena, 2, EXPERT, 600, undefined, s => { if (!killed && me(s).broken === 2) { killed = true; s.guardians.kill(); } });
    expect(killed).toBe(true); expect(r.ok).toBe(true); expect(r.deaths).toBeGreaterThanOrEqual(1);
    const { s, g } = fight({ x: 0, y: 0, z: 5 }); clear(g, 0, 1); s.guardians.kill(); for (let i = 0; i < 130; i++) s.step(NO_INPUT); expect(g.broken).toBe(2);
  });

  describe('the mirror of ire', () => {
    it('rises at a name, less each time, until you face him', () => {
      const { s, g, put, run } = fight({ x: 0, y: 0, z: 9 }), rise = () => { put('stalk', { x: 0, y: 0, z: -4 }); g.fury = 0.2; run(5.5, () => { put(g.state, { x: 0, y: 0, z: -4 }); return {}; }); g.fury = 0.2; put('stalk', { x: 0, y: 0, z: -4 }); s.step({ ...NO_INPUT, interact: true }); return g.fury - 0.2; };
      expect(s.prompt()).toBeNull(); const a = rise(), b = rise(), c = rise(); expect(a).toBeGreaterThan(0.2); expect(b).toBeLessThan(a); expect(c).toBeLessThan(b);
    });
    it('cannot be named to his face', () => { const { s, put } = fight({ x: 0, y: 0, z: 0 }); put('stalk', { x: 0, y: 0, z: -4 }); s.step(NO_INPUT); expect(s.prompt()?.interact ?? null).toBeNull(); });
    it('rises when his horns are turned', () => { const { g, put, run } = fight({ x: 0, y: 0, z: 0 }); g.fury = 0.3; put('gore', { x: 0, y: 0, z: -3 }, 1.85); run(1.2, t => ({ parry: t > 0.82 && t < 0.9 }), () => g.state === 'turned'); expect(g.state).toBe('turned'); expect(g.fury).toBeGreaterThan(0.5); });
    it('rises when a sweep finds nobody', () => { const { s, g, put, run } = fight({ x: 0, y: 0, z: 0 }); g.fury = 0.3; put('sweep', { x: 0, y: 0, z: -3 }, 1.9); run(1.5, () => ({ mz: 1, sprint: true })); expect(s.player.hp).toBe(100); expect(g.fury).toBeGreaterThan(0.45); });
    it('falls at a blow, which angers you instead; and a blow while he bites himself calls off the charge', () => {
      const { s, g, put, run } = fight({ x: 0, y: 0, z: 0 }); put('bite', { x: 0, y: 0, z: -2.2 }, 1.5); g.fury = 1; g.charges = 0; const ire = s.player.ire; let charged = false;
      run(1.6, t => { charged ||= g.state === 'charge'; return { mz: -0.01, attack: t % 0.3 < 0.1 }; }); expect(g.fury).toBeLessThan(0.88); expect(charged).toBe(false); expect(s.player.ire).toBeGreaterThan(ire); expect(g.laugh).toBeGreaterThan(0);
    });
  });

  describe('the charge', () => {
    const aim = (bar: number, from: V3, broken: number[] = []) => { const b = arena.guardians![0] as Minotaur['spec'], q = b.bars[bar].p, f = fight({ x: 0, y: 0, z: 6 }); clear(f.g, ...broken); f.g.charges = 1; f.put('charge', from, 2.6); const d = hdist(from, q); f.g.dir = { x: (q.x - from.x) / d, y: 0, z: (q.z - from.z) / d }; f.g.yaw = yawOf(f.g.dir.x, f.g.dir.z); return f; };
    it('goes through a slab and leaves him reeling', () => { const { s, g, run } = aim(0, { x: 0, y: 0, z: 0 }), slab = g.slabs[0], here = () => g.solids.filter(q => q.id.endsWith('slab0')).map(q => s.world.present(q.id)); expect(slab.broken).toBe(false); expect(here()).toEqual([true]); const id = g.solids.find(q => q.id.endsWith('slab0'))!.id; run(1.5); expect(g.slabs[0].broken).toBe(true); expect(s.fired.has('minotaur.bar1')).toBe(true); expect(g.state).toBe('reel'); expect(s.world.present(id)).toBe(false); expect(g.solids.some(q => q.id.endsWith('slab0'))).toBe(false); });
    it('only cracks the great slab while another stands', () => { const { s, g, run } = aim(2, { x: 0, y: 0, z: 0 }, [0]); run(1.5); expect(g.slabs[2].broken).toBe(false); expect(g.slabs[2].cracks).toBeGreaterThan(0); expect(s.fired.has('minotaur.bar2')).toBe(false); });
    it('splits it when it is the last, and he plants himself in the gap', () => { const { s, g, run } = aim(2, { x: 0, y: 0, z: 0 }, [0, 1]); run(3.6); expect(s.fired.has('minotaur.bar3')).toBe(true); expect(s.guardians.all[0].won).toBe(false); expect(hdist(g.p, g.post)).toBeLessThan(1); });
    it('holds its line: a step aside is an answer without a dodge', () => { const { s, put, run } = fight({ x: 0, y: 0, z: 3 }); put('bite', { x: 0, y: 0, z: -9 }, 1.5); run(3, t => t > 1.2 && t < 2 ? { mx: 1, sprint: true } : {}); expect(s.player.hp).toBe(100); });
  });

  describe('the passage', () => {
    const gone = (state: Minotaur['state'], at: V3, dur: number) => { const f = fight({ x: 0, y: 0, z: 0 }); clear(f.g, 0, 1, 2); f.g.solids = f.g.solids.filter(q => !q.id.includes('slab')); f.s.guardians.rebuild(); f.put(state, at, dur); return f; };
    it('is shut while he is steady: he throws the runner back', () => { const { s, g, run } = gone('guard', { x: 0, y: 0, z: -13.7 }, 0); let far = 0; run(8, () => { far = Math.min(far, s.player.p.z); return { mz: -1, sprint: true }; }); expect(g.won).toBe(false); expect(far).toBeGreaterThan(-15); });
    it('is open while he reels', () => { const { s, g, run } = gone('reel', { x: 9, y: 0, z: 5 }, 5); run(4, () => ({ mz: -1, sprint: true }), () => g.won); expect(g.won).toBe(true); expect(s.fired.has('minotaur.won')).toBe(true); });
    it('is lost again if you stop to strike him', () => { const a = gone('reel', { x: 0, y: 0, z: -2.2 }, 5), left = a.g.dur; a.run(0.4, t => ({ mz: -0.01, attack: t < 0.1 })); expect(a.g.dur).toBeLessThan(left - 1); });
  });

  it('never leaves his ground, stands in a wall, sticks, or carries the player; and after any foolery can still be won', () => {
    for (const n of seeds(6)) {
      const s = new GuardedSim(arena, n), g = me(s), r = rng(n * 31), a = (arena.guardians![0] as Minotaur['spec']).arena; let i: Input = NO_INPUT; const spread = { minX: 0, maxX: 0 };
      for (let k = 0; k < 60 * 150 && !s.done; k++) {
        if (k % 25 === 0) { const w = r() * 6.3, f = fwd(w); i = s.fired.has('enter') ? { mx: f.x, mz: f.z, sprint: r() < 0.7, jump: r() < 0.3, attack: r() < 0.15, parry: r() < 0.1, dodge: r() < 0.2, interact: r() < 0.4, sense: false } : { ...NO_INPUT, mz: -1 }; }
        s.step(i); expect(Number.isFinite(g.p.x + g.p.z + g.yaw + g.fury)).toBe(true); expect(inZone({ ...g.p, y: a.c.y }, a), `seed ${n} at ${s.time} ${g.state}`).toBe(true); expect(Math.abs(g.p.y)).toBeLessThan(0.01);
        if (!['stalk', 'guard', 'rest', 'won'].includes(g.state)) expect(g.t, g.state).toBeLessThan(9.5);
        expect(g.solids.find(q => q.id.endsWith('body')) === s.guardians.support && s.player.state === 'ground').toBe(false); spread.minX = Math.min(spread.minX, g.p.x); spread.maxX = Math.max(spread.maxX, g.p.x);
      }
      expect(spread.maxX - spread.minX).toBeGreaterThan(4); if (s.done || g.won) continue;
      const bot = new GuardianBot(s, EXPERT, n), from = s.time; while (!g.won && s.time < from + 300) s.step(bot.think()); expect(g.won, `seed ${n}: ${g.state}, ${g.broken} broken, me ${JSON.stringify(s.player.p)}`).toBe(true);
    }
  }, 60000);
});
