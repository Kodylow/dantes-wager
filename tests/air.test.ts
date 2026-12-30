import { describe, expect, it } from 'vitest';
import { ASHEN, at, Kit, level, zone } from '../src/levels/kit.ts';
import { EXPERT, play } from '../src/bot/bot.ts';
import { lint } from '../src/sim/lint.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type Input, type Level, type SimEvent } from '../src/sim/types.ts';

const make = (k: Kit, o: Partial<Level> = {}) => level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -40, gifts: { ways: ['storm'] }, ...o });
const out = (x: number, y: number, z: number) => ({ id: 'out', zone: zone(x, y + 2, z, 6, 4, 6), actions: [{ do: 'next' as const, level: 'x' }] });
const run = (s: Sim, n: number, f: (i: number) => Partial<Input>) => { const ev: SimEvent[] = []; for (let i = 0; i < n; i++) ev.push(...s.step({ ...NO_INPUT, ...f(i) })); return ev; };

describe('riding the wind', () => {
  const start = () => { const k = new Kit(); k.slab(0, 0, 0, 6, 6, 1); return k; };
  const north = (k: Kit) => k.stream([at(0, 1.5, 0), at(0, 4, -20), at(0, 4, -60)], { id: 'a' });
  it('takes a press to get on, then carries you to the end on no input', () => {
    const k = start(); north(k); const s = new Sim(make(k)); run(s, 60, () => ({})); expect(s.player.state).toBe('ground');
    const ev = run(s, 60 * 7, i => ({ jump: i === 0 })); expect(ev.some(e => e.t === 'fly')).toBe(true); expect(Math.min(s.player.p.z)).toBeLessThan(-58); expect(s.player.state).not.toBe('fly');
  });
  it('is entered by falling into it, and left by leaning out', () => {
    const k = start(); k.stream([at(0, -10, 10), at(0, -10, -80)], { id: 'a' }); const s = new Sim(make(k, { spawn: at(0, -5, 0), solids: undefined })); let n = 0; while (s.player.state !== 'fly' && n++ < 200) s.step(NO_INPUT);
    expect(s.player.state).toBe('fly'); run(s, 30, () => ({})); expect(s.player.state).toBe('fly'); run(s, 60, () => ({ mx: 1 })); expect(s.player.state).toBe('air'); expect(s.player.p.x).toBeGreaterThan(3);
  });
  it('sprinting folds him up: faster down the wind, slower across it', () => {
    const go = (sprint: boolean, mx = 0) => { const k = start(); north(k); const s = new Sim(make(k)); run(s, 30, () => ({})); run(s, 110, i => ({ jump: i === 0, sprint, mx: i > 80 ? mx : 0 })); return { z: s.player.p.z, x: s.player.p.x, v: Math.hypot(s.player.vel.x, s.player.vel.z) }; };
    expect(go(true).v).toBeGreaterThan(go(false).v * 1.35); expect(go(true, 1).x).toBeLessThan(go(false, 1).x * 0.85);
  });
  it('the end of a stream flings him, further if folded, and he can bend his way but not turn it back', () => {
    const off = (sprint: boolean, mx = 0, mz = 0) => { const k = start(); k.stream([at(0, 1.5, 0), at(0, 4, -20), at(0, 4, -40)], { id: 'a' }); k.slab(0, 1, -85, 90, 80, 1); const s = new Sim(make(k)); run(s, 30, () => ({})); let end: { x: number; z: number } | null = null, rode = false; for (let i = 0; i < 60 * 9; i++) { const free = rode && s.player.state === 'air'; s.step({ ...NO_INPUT, jump: i === 0, sprint, mx: free ? mx : 0, mz: free ? mz : 0 }); if (s.player.state === 'fly') { rode = true; end = { ...s.player.p }; } if (rode && s.player.state === 'ground') break; } return { along: end!.z - s.player.p.z, side: s.player.p.x }; };
    const a = off(false), b = off(true), c = off(false, 1), d = off(false, 0, 1); expect(a.along).toBeGreaterThan(12); expect(b.along).toBeGreaterThan(16); expect(b.along).toBeLessThan(24); expect(c.side).toBeGreaterThan(3); expect(d.along).toBeGreaterThan(3); expect(d.along).toBeLessThan(a.along);
  });
  it('a blow asked for on the wind brings him down on the man below, and never through a floor', () => {
    for (const roof of [false, true]) {
      const k = start(); k.stream([at(0, 1.5, 0), at(0, 9, -20), at(0, 9, -80)], { id: 'a' }); k.slab(5, 0, -45, 12, 20, 1); if (roof) k.slab(5, 5, -45, 12, 20, 1); k.enemy('e', 'brute', 6, 0, -44, 'g'); const s = new Sim(make(k)); run(s, 30, () => ({})); const e = s.enemies[0], hp = e.hp;
      const ev = run(s, 60 * 4, i => ({ jump: i === 0, attack: s.player.state === 'fly' && s.player.p.z < -30 && i % 4 < 2 })); if (roof) { expect(e.hp).toBe(hp); continue; }
      expect(ev.some(q => q.t === 'dive')).toBe(true); expect(e.hp).toBeLessThan(hp); expect(Math.hypot(s.player.p.x - e.p.x, s.player.p.z - e.p.z)).toBeLessThan(5); expect(s.player.hp).toBeGreaterThan(60); expect(s.player.p.y).toBeCloseTo(0);
    }
  });
  it('a man who gets behind a wall is missed: the dive lets go, and he falls like anyone', () => {
    const k = start(); k.stream([at(0, 41.5, 0), at(0, 49, -20), at(0, 49, -80)], { id: 'a' }); k.slab(0, 40, 0, 6, 6, 1); k.slab(0, 40, -45, 20, 20, 1); k.enemy('e', 'brute', 6, 40, -44, 'g');
    const s = new Sim(make(k, { spawn: at(0, 40, 0) })); run(s, 30, () => ({})); let i = 0; while (s.player.air.stoop === null && i++ < 300) run(s, 1, () => ({ jump: i === 1, attack: s.player.state === 'fly' && s.player.p.z < -30 && i % 4 < 2 }));
    expect(s.player.air.stoop).toBe('e'); const P = s.player, e = s.enemies[0]; k.wall(0, 0, P.p.z - 1.5, 60, 1, 100); const w = new Sim(make(k, { spawn: at(0, 40, 0) })); s.world = w.world; e.p = { x: 0, y: 40, z: P.p.z - 6 };
    run(s, 2, () => ({})); expect(P.air.stoop).toBe(null); expect(P.plunge).toBe(false); const v = P.vel.y; run(s, 20, () => ({})); expect(P.vel.y).toBeLessThan(Math.min(v, -6) - 2);
  });
  it('leaning into a branch takes it', () => {
    for (const lean of [0, 1]) {
      const k = start(); k.stream([at(0, 1.5, 0), at(0, 4, -20), at(0, 4, -90)], { id: 'a' }); k.stream([at(2, 4, -18), at(6, 4, -35), at(30, 4, -70)], { id: 'b' });
      const s = new Sim(make(k)); run(s, 30, () => ({})); const seen = new Set<string>(); run(s, 60 * 6, i => { if (s.player.stream) seen.add(s.player.stream); return { jump: i === 0, mx: lean && s.player.stream === 'a' && s.player.p.z < -16 ? 1 : 0 }; }); expect(seen.has('b')).toBe(!!lean);
    }
  });
  it('before he has learnt it, the wind only carries him', () => {
    const k = start(); k.stream([at(0, 1.5, 0), at(0, 4, -20), at(0, 4, -40)], { id: 'a' }); k.enemy('e', 'brute', 0, 0, -20, 'g'); const s = new Sim(make(k, { gifts: {} })); run(s, 30, () => ({})); let top = 0; run(s, 60 * 5, i => { top = Math.max(top, Math.hypot(s.player.vel.x, s.player.vel.z)); return { jump: i === 0, sprint: true, attack: i % 30 === 9 }; }); expect(top).toBeLessThan(11.6); expect(s.player.air.fling).toBe(0);
  });
  it('a jump finds a ledge ten metres aside', () => {
    const k = start(); k.stream([at(0, 1.5, 0), at(0, 4, -20), at(0, 4, -90)], { id: 'a' }); k.slab(10, 3, -45, 5, 40, 1); const s = new Sim(make(k)); run(s, 30, () => ({}));
    run(s, 60 * 6, i => ({ jump: i === 0 || s.player.p.z < -38 && s.player.state === 'fly', mx: s.player.p.z < -38 && s.player.state === 'fly' ? 1 : 0 })); expect(s.player.state).toBe('ground'); expect(s.player.p.y).toBeCloseTo(3);
  });
  it('a wall met head on hurts once; one that can be climbed is caught', () => {
    for (const climb of [false, true]) {
      const k = start(); k.stream([at(0, 1.5, 0), at(0, 4, -20), at(0, 4, -90)], { id: 'a' }); k.slab(0, 20, -50, 20, 2, 40, { climb }); k.slab(0, -2, -30, 30, 40, 1); const s = new Sim(make(k)); run(s, 30, () => ({}));
      const ev = run(s, 60 * 6, i => ({ jump: i === 0 })); expect(ev.filter(e => e.t === 'knock').length).toBe(climb ? 0 : 1); if (climb) expect(s.player.state).toBe('climb'); else expect(s.player.hp).toBeGreaterThan(50);
    }
  });
  it('the bot flies: on, across to another stream, and out to a ledge', () => {
    const k = start(); k.stream([at(0, 1.5, -4), at(0, 5, -25), at(0, 6, -60), at(0, 6, -100)], { id: 'a' }); k.stream([at(9, 6, -50), at(14, 9, -90), at(14, 12, -130)], { id: 'b' }); k.slab(22, 11, -118, 8, 14, 1);
    k.go('run', 0, 0, -1); k.go('fly', 0, 5, -40); k.go('fly', 13, 8, -84); k.go('run', 21, 11, -118); const l = make(k, { triggers: [out(21, 11, -118)] }); expect(lint(l)).toEqual([]);
    const a = play(new Sim(l, 3), EXPERT, 3, 60), b = play(new Sim(l, 3), EXPERT, 3, 60); expect(a.ok, JSON.stringify(a)).toBe(true); expect(a.hash).toBe(b.hash);
  });
});
describe('light air', () => {
  const g = 0.35, clears = (gap: number, up: number) => { const k = new Kit(); k.slab(0, 0, 0, 6, 12, 1); k.slab(0, up, -11 - gap, 6, 10, 1); k.gravity(zone(0, 0, 0, 200, 200, 200), g); k.go('run', 0, up, -12 - gap); const r = play(new Sim(make(k, { spawn: at(0, 0, 4), triggers: [out(0, up, -13 - gap)] }), 1), EXPERT, 1, 30); return r.ok && !r.deaths; };
  it('carries a leap over ten metres, and up two and a half', () => { for (const d of [4, 6, 8, 10]) expect(clears(d, 0), `${d} m`).toBe(true); for (const d of [4, 6, 8]) expect(clears(d, 2.5), `${d} m, 2.5 up`).toBe(true); });
  it('softens a fall, and is switched like anything else', () => { for (const off of [false, true]) { const k = new Kit(); k.slab(0, 0, 0, 10, 10, 1); k.gravity(zone(0, 0, 0, 90, 90, 90), g, { id: 'w', off }); const s = new Sim(make(k, { spawn: at(0, 14, 0) })); let v = 0; for (const e of run(s, 300, () => ({}))) if (e.t === 'land') v = e.speed; if (off) expect(v).toBeGreaterThan(23); else expect(v).toBeLessThan(16); } });
});
describe('a gaze', () => {
  it('hurts in the open and not behind stone, and is no fire', () => {
    for (const hide of [false, true]) { const k = new Kit(); k.slab(0, 0, 0, 40, 40, 1); if (hide) k.slab(0, 4, -5, 6, 1, 4); k.gaze(zone(0, 2, 0, 30, 8, 30), at(0, 5, -40), { rest: 0, warn: 0, on: 1 }); const s = new Sim(make(k)); const ev = run(s, 90, () => ({})); expect(s.deaths).toBe(hide ? 0 : 1); expect(ev.some(e => e.t === 'burn')).toBe(false); if (!hide) expect(s.cause).toBe('gaze'); }
  });
});
it('a press just after the gust has died still counts', () => {
  const k = new Kit(); k.slab(0, 0, 0, 8, 20, 2); k.slab(0, 0, -25, 8, 10, 2); const s = new Sim(make(k, { spawn: at(0, 0, 5), winds: [{ zone: zone(0, 5, -10, 20, 20, 40), dir: at(0, 0, -1), strength: 12, period: 4, on: 2, phase: 0 }] })), north = { mz: -1, sprint: true };
  while (s.clock < 2.1) s.step({ ...NO_INPUT, ...north }); expect(s.windAt(s.player.p).z).toBeCloseTo(0); run(s, 120, i => ({ ...north, jump: i === 0 })); expect(s.player.p.z).toBeLessThan(-19); expect(s.deaths).toBe(0);
});
it('where the air is heavy a second leap is refused, and he is told why once; elsewhere it bears him', () => {
  const go = (heavy: boolean) => { const k = new Kit(); k.slab(0, 0, 0, 40, 40, 1); const s = new Sim(make(k, { gifts: { ways: ['leap'] }, ...(heavy ? { heavy: [zone(0, 0, 0, 40, 30, 40)] } : {}) })); run(s, 60, () => ({})); let top = 0; const ev: SimEvent[] = []; for (let i = 0; i < 240; i++) { ev.push(...s.step({ ...NO_INPUT, jump: i % 120 < 3 || i % 120 > 20 && i % 120 < 24 })); top = Math.max(top, s.player.p.y); } return { top, n: (t: string) => ev.filter(e => e.t === t).length }; };
  const free = go(false), held = go(true); expect(free.top).toBeGreaterThan(held.top + 0.8); expect(free.n('heavy')).toBe(0); expect(held.n('soar')).toBe(0); expect(held.n('heavy')).toBe(2); expect(held.n('hint')).toBe(1);
});
it('a plunge from ten metres onto a man strikes him and costs nothing; beside nobody it hurts', () => {
  const go = (x: number) => { const k = new Kit(); k.slab(0, 0, 0, 40, 40, 1); k.slab(0, 10, 4, 6, 6, 1); const s = new Sim(make(k, { spawn: at(0, 10, 2), enemies: [{ id: 'e', kind: 'umbra', p: at(x, 0, -1), yaw: 0, group: 'a' }] })); run(s, 20, () => ({})); s.enemies[0]!.state = 'chase'; run(s, 110, i => ({ mz: s.player.state === 'ground' && s.player.p.y > 9 ? -1 : 0, attack: s.player.state === 'air' && s.player.p.y < 8 && i % 6 < 2 })); return { hp: s.player.hp, foe: s.enemies[0]!.hp, y: s.player.p.y }; };
  const on = go(0), off = go(14); expect(on.y).toBeLessThan(0.2); expect(on.hp).toBeGreaterThan(off.hp + 20); expect(on.foe).toBeLessThan(off.foe);
});
