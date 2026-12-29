import { describe, expect, it } from 'vitest';
import { ASHEN, at, Kit, level, zone } from '../src/levels/kit.ts';
import { EXPERT, play } from '../src/bot/bot.ts';
import { lint } from '../src/sim/lint.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type Input, type Level, type SimEvent } from '../src/sim/types.ts';

const make = (k: Kit, o: Partial<Level> = {}) => level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -40, ...o });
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
  it('leaning into a branch takes it', () => {
    for (const lean of [0, 1]) {
      const k = start(); k.stream([at(0, 1.5, 0), at(0, 4, -20), at(0, 4, -90)], { id: 'a' }); k.stream([at(2, 4, -18), at(6, 4, -35), at(30, 4, -70)], { id: 'b' });
      const s = new Sim(make(k)); run(s, 30, () => ({})); const seen = new Set<string>(); run(s, 60 * 6, i => { if (s.player.stream) seen.add(s.player.stream); return { jump: i === 0, mx: lean && s.player.stream === 'a' && s.player.p.z < -16 ? 1 : 0 }; }); expect(seen.has('b')).toBe(!!lean);
    }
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
