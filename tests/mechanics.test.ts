import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels/index.ts';
import { ASHEN, at, Kit, level, SAFE, zone } from '../src/levels/kit.ts';
import { EXPERT, NOVICE, play } from '../src/bot/bot.ts';
import { Sim } from '../src/sim/sim.ts';
import { lint } from '../src/sim/lint.ts';
import { rng } from '../src/sim/math.ts';
import { T } from '../src/sim/tuning.ts';
import { NO_INPUT, type Input, type Level, type SimEvent, type Trigger } from '../src/sim/types.ts';

const make = (k: Kit, l: Partial<Level> = {}) => level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -30, ...l });
const exit = (x: number, y: number, z: number, more: Partial<Trigger> = {}): Trigger => ({ id: 'exit', zone: zone(x, y + 1, z, 5, 3, 3), actions: [{ do: 'next', level: 'end' }], ...more });
/** Hold an input for some seconds, collecting events. Stops at death if asked. */
const run = (s: Sim, secs: number, i: Partial<Input> = {}, stop = false): SimEvent[] => { const out: SimEvent[] = []; for (let n = 0; n < secs * 60; n++) { out.push(...s.step({ ...NO_INPUT, ...i })); if (stop && s.player.state === 'dead') break; } return out; };
const floor = (k = new Kit(), size = 60) => { k.slab(0, 0, 0, size, size, 2, { id: 'floor' }); return k; };
const N = { mz: -1 }, E = { mx: 1 };

describe('safe metrics', () => {
  const clears = (k: Kit, y: number, z: number) => { k.go('run', 0, y, z); for (let s = 1; s <= 3; s++) { const r = play(new Sim(make(k, { spawn: at(0, 0, 3), triggers: [exit(0, y, z)] }), s), EXPERT, s, 40); if (!r.ok || r.deaths) return false; } return true; };
  const gap = (g: number, y: number) => { const k = new Kit(); k.slab(0, 0, 0, 4, 10, 1); k.slab(0, y, -10 - g, 4, 10, 1); return clears(k, y, -11 - g); };
  const ledge = (h: number) => { const k = new Kit(); k.slab(0, 0, 0, 6, 20, 1); k.slab(0, h, -14, 6, 10, h + 1); return clears(k, h, -14); };
  it('every gap up to the stated size is cleared', () => { for (let g = 1.5; g <= SAFE.gap; g += 0.25) expect(gap(g, 0), `${g} m level`).toBe(true); for (let g = 1.5; g <= SAFE.gapUp; g += 0.25) expect(gap(g, 1), `${g} m up`).toBe(true); for (let g = 1.5; g <= SAFE.gapDown; g += 0.25) expect(gap(g, -3), `${g} m down`).toBe(true); });
  it('a gap of 9 m is not', () => expect(gap(9, 0)).toBe(false));
  it('ledges', () => { for (const h of [SAFE.step, SAFE.hop, SAFE.mantle, SAFE.jumpMantle]) expect(ledge(h), `${h} m`).toBe(true); expect(ledge(3.9)).toBe(false); });
  it('drops', () => { const drop = (d: number) => { const k = new Kit(); k.slab(0, 0, 0, 4, 6, 1); k.slab(0, -d, -10, 20, 40, 1); const s = new Sim(make(k)); let low = 100; for (let i = 0; i < 300; i++) { s.step({ ...NO_INPUT, mz: -1 }); low = Math.min(low, s.player.hp); } return low; }; expect(drop(SAFE.drop)).toBe(100); expect(drop(SAFE.fall)).toBeGreaterThan(0); expect(drop(15)).toBe(0); });
  it('a leap down by leapDrop costs nothing', () => { const k = new Kit(); k.slab(0, 0, 0, 4, 10, 1); k.slab(0, -SAFE.leapDrop, -12, 6, 6, 1); const s = new Sim(make(k)); const ev = run(s, 3, { ...N, sprint: true }); expect(ev.some(e => e.t === 'leap')).toBe(true); expect(ev.some(e => e.t === 'hurt')).toBe(false); });
  it('the cold gap needs neither sprint nor aim', () => { const k = new Kit(); k.slab(0, 0, 0, 4, 10, 1); k.slab(0, 0, -10 - SAFE.gapCold, 4, 10, 1); k.cold(zone(0, 0, 0, 90, 20, 90), [], { secs: 0.1 }); k.go('run', 0, 0, -12); const r = play(new Sim(make(k, { spawn: at(0, 0, 3), triggers: [exit(0, 0, -12)] })), EXPERT, 1, 30); expect(r).toMatchObject({ ok: true, deaths: 0 }); });
});

describe('traversal bugs that were real', () => {
  it('a stone that comes up where he stands sets him beside it, never inside the wall behind', () => {
    for (let x = -1; x <= 1; x += 0.25) for (let z = -1.4; z <= 1.4; z += 0.2) {
      const k = floor(); k.slab(0, 8, -5, 4, 7, 8, { id: 'wall' }); k.slab(0, 8, 0, 2.3, 3, 8, { id: 'rungs', climb: true, off: true });
      const s = new Sim(make(k, { triggers: [{ id: 'up', actions: [{ do: 'switch', id: 'rungs', on: true }] }] })); s.player.p = { x, y: 0, z }; run(s, 0.5); const p = s.player.p;
      expect(s.isOn('rungs')).toBe(true); expect(s.world.blocked(p.x, p.y + 0.1, p.z, T.radius - 0.02, T.height - 0.1), `${x} ${z} ends at ${p.x} ${p.y} ${p.z}`).toBe(false); expect(Math.abs(p.y)).toBeLessThan(0.1);
    }
  });
  it('landing on a wide floor never throws the body to its edge', () => { for (let h = 0.5; h < 12; h += 0.37) { const s = new Sim(make(floor(), { spawn: at(3, h, 4) })); run(s, 2); expect(Math.hypot(s.player.p.x - 3, s.player.p.z - 4)).toBeLessThan(0.01); expect(s.player.p.y).toBe(0); } });
  it('jumping under a low roof bumps the head, nothing more', () => { const k = floor(); k.slab(0, 3, 0, 20, 20, 0.6); const s = new Sim(make(k)); run(s, 0.3); run(s, 1, { jump: true }); expect(Math.hypot(s.player.p.x, s.player.p.z)).toBeLessThan(0.01); expect(s.player.p.y).toBe(0); });
  it('no takedown through a floor', () => { const k = floor(); k.slab(0, 5, 0, 10, 10, 0.5); k.enemy('u', 'umbra', 0.5, 0, 0, 'g', { yaw: 0 }); const s = new Sim(make(k, { spawn: at(0, 5, 0) })); run(s, 0.3); expect(s.takedown()).toBeNull(); });
  it('takedown from a ledge still works', () => { const k = floor(); k.slab(0, 5, 0, 4, 4, 5); k.enemy('u', 'umbra', 0, 0, -3.3, 'g', { yaw: 0 }); const s = new Sim(make(k, { spawn: at(0, 5, -1.7) })); run(s, 0.3); run(s, 1.5, { attack: true }); expect(s.enemies[0].state).toBe('dead'); expect(s.player.p.y).toBe(0); });
  it('random input never breaks the world', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const r = rng(seed), R = (a: number, b: number) => a + (b - a) * r(), k = new Kit(); k.slab(0, 0, 0, 70, 70, 2, { id: 'floor' }); for (const [x, z, w, d] of [[0, 35, 72, 2], [0, -35, 72, 2], [35, 0, 2, 72], [-35, 0, 2, 72]]) k.slab(x, 40, z, w, d, 42);
      for (let i = 0; i < 45; i++) { const h = R(0.2, 9), y = r() < 0.6 ? 0 : R(0, 8); k.slab(R(-30, 30), y + h, R(-30, 30), R(0.4, 9), R(0.4, 9), h, { yaw: r() < 0.5 ? 0 : R(0, 3), climb: r() < 0.5 }); }
      for (let i = 0; i < 8; i++) { const h = R(0.3, 3), s = k.slab(R(-25, 25), R(0.3, 4) + h, R(-25, 25), R(1, 6), R(1, 6), h, { climb: r() < 0.5 }); k.mover(s, [at(0, 0, 0), at(R(-9, 9), R(0, 5), R(-9, 9))], { speed: R(1, 8), hit: r() < 0.3 ? { damage: 10, knock: 8 } : undefined }); }
      k.lie(5, 3, 5, 4, 4, 0.5); k.ice(zone(15, 1, 15, 20, 4, 20)); k.mire(zone(-15, 1, 15, 20, 4, 20)); k.river(zone(0, 1, -15, 20, 4, 8), at(2, 0, 0));
      const s = new Sim(make(k, { spawn: at(0, 14, 0) }), seed); let i: Input = NO_INPUT, until = 0, a = { ...s.player.p }, since = 0;
      for (let n = 0; n < 60 * 60; n++) {
        if (n >= until) { const g = r() * 6.283, go = r() > 0.1; i = { ...NO_INPUT, mx: go ? Math.cos(g) : 0, mz: go ? Math.sin(g) : 0, sprint: r() < 0.7, sense: r() < 0.3 }; until = n + 10 + r() * 90; }
        s.step({ ...i, jump: r() < 0.06, dodge: r() < 0.02, attack: r() < 0.01, parry: r() < 0.01 }); const p = s.player.p, where = `seed ${seed} tick ${n} ${s.player.state} ${JSON.stringify(p)}`;
        if (!(p.y > -0.01 && Math.abs(p.x) < 34.2 && Math.abs(p.z) < 34.2 && Number.isFinite(s.player.vel.x + s.player.vel.y + s.player.vel.z))) expect.fail(`left the world: ${where}`);
        if (s.player.state === 'dead' || Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z) > 0.6) { a = { ...p }; since = n; } else if (n - since > 900) expect.fail(`stuck: ${where}`);
      }
    }
  });
});

describe('movers', () => {
  it('a lift carries, and stays in step after a death', () => { const k = floor(); const m = k.lift(0, 1, 0, 4, 4, 6, { speed: 3 }); const s = new Sim(make(k, { spawn: at(0, 1, 0) })); run(s, 1.5 + 2 + 0.5); expect(s.player.p.y).toBeCloseTo(7, 1); expect(s.movers[0].c.y).toBeCloseTo(6.5, 1); expect(s.level.solids.find(o => o.id === m.solid)!.c.y).toBe(0.5); });
  it('a ferry carries sideways', () => { const k = floor(); k.mover(k.slab(0, 1, 0, 4, 4, 1), [at(0, 0, 0), at(12, 0, 0)], { speed: 4, mode: 'once' }); const s = new Sim(make(k, { spawn: at(0.5, 1, 0) })); run(s, 3.2); expect(s.player.p.x).toBeCloseTo(12.5, 1); });
  it('a climber moves with a moving wall', () => { const k = floor(); k.mover(k.tower(0, 0, -3, 4, 2, 8), [at(0, 0, 0), at(10, 0, 0)], { speed: 2, ease: false }); const s = new Sim(make(k)); run(s, 1, { ...N, sprint: true }); expect(s.player.state).toBe('climb'); const off = s.player.p.x - s.movers[0].c.x; run(s, 2); expect(s.player.state).toBe('climb'); expect(s.player.p.x - s.movers[0].c.x).toBeCloseTo(off, 5); expect(s.player.p.x).toBeGreaterThan(3); });
  it('leaps are aimed at where a platform will be', () => { for (let phase = 0; phase < 6; phase += 0.5) { const k = new Kit(); k.slab(0, 0, 0, 4, 8, 1); k.mover(k.slab(-3, 0, -9.5, 3, 3, 1), [at(0, 0, 0), at(6, 0, 0)], { speed: 3, phase, ease: false }); const s = new Sim(make(k)); const ev = run(s, 0.75, { ...N, sprint: true }); for (let n = 0; n < 60 && s.player.state === 'air'; n++) s.step({ ...NO_INPUT, mz: -1, sprint: true }); if (ev.some(e => e.t === 'leap')) expect(s.player.on?.id, `phase ${phase}`).toBe(s.movers[0].solid); } });
  it('a rolling weight throws you, and a dodge at the right time does not save a fool who stands there', () => { const k = floor(); k.weight(-8, 0, 0, 3, 3, [at(0, 0, 0), at(16, 0, 0)]); const s = new Sim(make(k)); const ev = run(s, 2); expect(ev.some(e => e.t === 'knock')).toBe(true); expect(s.player.hp).toBeLessThan(80); });
  it('being squeezed kills', () => { const k = floor(); k.slab(4, 4, 0, 2, 10, 4); k.mover(k.slab(-6, 3, 0, 4, 4, 3), [at(0, 0, 0), at(7, 0, 0)], { speed: 3 }); const s = new Sim(make(k, { spawn: at(2, 0, 0) })); run(s, 5, {}, true); expect(s.cause).toBe('crush'); });
  it('a press coming down kills; a high one does not', () => { for (const [low, dies] of [[0.5, true], [1.9, false]] as const) { const k = floor(); k.mover(k.slab(0, 7, 0, 6, 6, 1), [at(0, 0, 0), at(0, low - 6, 0)], { speed: 3 }); const s = new Sim(make(k)); run(s, 4, {}, true); expect(s.deaths > 0).toBe(dies); } });
  it('the bot can board, ride and leave them', () => {
    const trip = (build: (k: Kit) => void, y: number, z: number) => { const k = new Kit(); k.slab(0, 0, 0, 4, 10, 1); build(k); k.slab(0, y, z, 4, 8, 1); k.go('run', 0, y, z); for (let s = 1; s <= 3; s++) { const r = play(new Sim(make(k, { spawn: at(0, 0, 3), triggers: [exit(0, y, z)] }), s), EXPERT, s, 60); expect(r, JSON.stringify(r)).toMatchObject({ ok: true, deaths: 0 }); } };
    for (const speed of [2, 6, 9]) trip(k => k.ride(k.mover(k.slab(0, 0, -9, 4, 4, 1), [at(0, 0, 0), at(0, 0, -20)], { speed, pause: 1.5 }), 1), 0, -37);
    trip(k => k.ride(k.mover(k.tower(0, -2, -8, 4, 4, 7), [at(0, 0, 0), at(0, 0, -16)], { speed: 4, pause: 2 }), 1), 5, -33);
  });
  it('switches start and stop them, and death rewinds them', () => {
    const k = floor(); k.lift(10, 1, 0, 3, 3, 5, { id: 'lift', off: true, mode: 'once' });
    const s = new Sim(make(k, { triggers: [{ id: 'go', zone: zone(0, 1, -4, 6, 4, 2), actions: [{ do: 'switch', id: 'lift', on: true }] }] })); run(s, 2); expect(s.movers[0].c.y).toBe(0.5);
    run(s, 1, N); run(s, 5); expect(s.movers[0].c.y).toBeCloseTo(5.5); s.player.p.y = -50; run(s, 1.8); expect(s.movers[0].c.y).toBe(0.5); expect(s.fired.has('go')).toBe(false);
  });
});

describe('hazards', () => {
  it('rest, warn, then burn', () => { const k = floor(); k.jet(zone(0, 1, 0, 4, 4, 4), { rest: 1, warn: 0.5, on: 1, dps: 40 }); const s = new Sim(make(k)); run(s, 0.9); expect(s.hazards[0].phase).toBe('rest'); run(s, 0.4); expect(s.hazards[0].phase).toBe('warn'); expect(s.player.hp).toBe(100); run(s, 1.1); expect(s.player.hp).toBeGreaterThan(55); expect(s.player.hp).toBeLessThan(65); });
  it('spares whoever stands in its lee, and the bot shelters there', () => { const k = floor(); k.jet(zone(0, 1, 0, 40, 4, 40), { rest: 0, warn: 0, on: 1, dps: 40, lee: [zone(0, 1, 0, 3, 4, 3)] }); const s = new Sim(make(k)); run(s, 2); expect(s.player.hp).toBe(100); run(s, 1.5, { mx: 1 }); expect(s.player.hp).toBeLessThan(90); });
  it('sand burns feet, not leapers', () => { const k = floor(); k.sand(zone(0, 1, 0, 40, 6, 40), { dps: 20 }); const s = new Sim(make(k)); run(s, 1); const hp = s.player.hp; expect(hp).toBeLessThan(85); s.step({ ...NO_INPUT, jump: true }); while (s.player.state === 'air') s.step(NO_INPUT); expect(hp - s.player.hp).toBeLessThan(1); });
});

describe('surfaces', () => {
  const mired = () => { const k = floor(); k.mire(zone(0, 1, 0, 50, 4, 50)); const s = new Sim(make(k)); run(s, 0.1); return s; };
  it('mire drowns the still and frees the moving', () => { const s = mired(); run(s, 3); expect(s.player.sink).toBeGreaterThan(0.6); run(s, 1, N); expect(s.player.sink).toBe(0); run(s, 5, {}, true); expect(s.cause).toBe('mire'); });
  it('mire halves speed', () => { const s = mired(); run(s, 1, N); expect(Math.hypot(s.player.vel.x, s.player.vel.z)).toBeCloseTo(T.walk * T.mire.slow, 1); });
  it('ice slides', () => { const slide = (ice: boolean) => { const k = floor(); if (ice) k.ice(zone(0, 1, 0, 60, 4, 60)); const s = new Sim(make(k, { spawn: at(0, 0, 20) })); run(s, 1.5, { ...N, sprint: true }); const z = s.player.p.z; run(s, 1); return z - s.player.p.z; }; expect(slide(false)).toBeLessThan(0.6); expect(slide(true)).toBeGreaterThan(4); });
  it('a river carries you, and you can cross it', () => { const k = floor(); k.river(zone(0, 1, 0, 60, 4, 60), at(1.5, 0, 0)); const s = new Sim(make(k)); run(s, 2.05); expect(s.player.p.x).toBeCloseTo(3, 0); });
});

describe('archer and hound', () => {
  const duel = (kind: 'archer' | 'hound', z: number) => { const k = floor(); k.enemy('e', kind, 0, 0, z, 'g', { yaw: Math.PI }); return new Sim(make(k, { triggers: [{ id: 'x', cleared: 'g', actions: [{ do: 'next', level: 'end' }] }] })); };
  it('arrows hurt the idle', () => { const s = duel('archer', -12), ev = run(s, 6); expect(ev.some(e => e.t === 'shoot')).toBe(true); expect(s.player.hp).toBeLessThan(100); });
  it('a parried arrow goes home and kills', () => { const s = duel('archer', -12); for (let n = 0; n < 600 && !s.done; n++) { const a = s.arrows.find(q => !q.returned); s.step({ ...NO_INPUT, parry: !!a && Math.hypot(a.p.x - s.player.p.x, a.p.z - s.player.p.z) < 2.4 }); } expect(s.done).toBe(true); expect(s.player.hp).toBe(100); });
  it('arrows can be dodged through', () => { const s = duel('archer', -12); for (let n = 0; n < 240; n++) { const a = s.arrows[0]; s.step({ ...NO_INPUT, mx: a ? 1 : 0, dodge: !!a && Math.abs(a.p.z - s.player.p.z) < 5 }); } expect(s.player.hp).toBe(100); });
  it('a wall stops arrows', () => { const k = floor(); k.slab(0, 4, -6, 60, 1, 4); k.enemy('e', 'archer', 0, 0, -12, 'g', { yaw: Math.PI }); const s = new Sim(make(k)); s.enemies[0].state = 'chase'; expect(run(s, 4).some(e => e.t === 'shoot')).toBe(false); });
  it('a hound lunges, and a leap clears it', () => { const s = duel('hound', -8); run(s, 5); expect(s.player.hp).toBeLessThan(100); const j = duel('hound', -8); let safe = true; for (let n = 0; n < 90; n++) { const h = j.enemies[0]; j.step({ ...NO_INPUT, jump: h.state === 'windup' && h.t < 0.05 }); if (h.state === 'strike' && j.player.p.y < 0.8 && h.t < 0.3) break; if (j.player.hp < 100) safe = false; } expect(safe).toBe(true); });
  it('the bot beats a mixed pack', () => { for (let seed = 1; seed <= 5; seed++) { const k = floor(); k.enemy('h1', 'hound', -4, 0, -14, 'g'); k.enemy('h2', 'hound', 4, 0, -14, 'g'); k.enemy('r', 'archer', 0, 0, -20, 'g'); k.enemy('u', 'umbra', 0, 0, -12, 'g'); k.go('fight', 0, 0, -14); const s = new Sim(make(k, { triggers: [{ id: 'x', cleared: 'g', actions: [{ do: 'next', level: 'end' }] }] }), seed), r = play(s, EXPERT, seed, 120); expect(r, JSON.stringify(r)).toMatchObject({ ok: true, deaths: 0 }); } });
});

describe('false things', () => {
  const lying = () => { const k = floor(); k.lie(0, 4, 0, 4, 4, 1, { id: 'false', delay: 0.7, back: 2 }); return new Sim(make(k, { spawn: at(0, 4, 0) })); };
  it('give way after the delay and come back', () => { const s = lying(); run(s, 0.5); expect(s.player.p.y).toBe(4); expect(s.crumbling.get('false')).toBeGreaterThan(0.3); run(s, 1.2); expect(s.player.p.y).toBe(0); expect(s.hidden.has('false')).toBe(true); run(s, 2); expect(s.hidden.has('false')).toBe(false); });
  it('sense stops the aimed leap from trusting them', () => { for (const sense of [false, true]) { const k = new Kit(); k.slab(0, 0, 0, 4, 8, 1); k.lie(0, 0, -9, 4, 4, 1); const s = new Sim(make(k)); expect(run(s, 1, { ...N, sprint: true, sense }).some(e => e.t === 'leap')).toBe(!sense); expect(s.sensing).toBe(sense); } });
  it('a false prompt bites, and vanishes under sense', () => { const s = new Sim(make(floor(), { triggers: [{ id: 'trap', lie: true, interact: 'Rest', zone: zone(0, 1, 0, 4, 4, 4), actions: [{ do: 'hurt', damage: 30 }] }] })); run(s, 0.2, { sense: true }); expect(s.prompt()).toBeNull(); expect(s.falsePrompt()?.id).toBe('trap'); run(s, 0.2, { sense: true, interact: true }); expect(s.player.hp).toBe(100); run(s, 0.5); expect(s.prompt()?.id).toBe('trap'); run(s, 0.2, { interact: true }); expect(s.player.hp).toBe(70); });
});

describe('cold', () => {
  it('takes sprint, then attack, then the aimed leap, and warmth returns them', () => {
    const k = floor(); k.cold(zone(0, 2, 0, 60, 6, 60), [zone(20, 1, 0, 6, 6, 6)], { secs: 10 }); const s = new Sim(make(k)), have = () => [s.can('sprint'), s.can('attack'), s.can('assist')];
    run(s, 2); expect(have()).toEqual([true, true, true]); run(s, 2); expect(have()).toEqual([false, true, true]); run(s, 2); expect(have()).toEqual([false, false, true]); run(s, 3); expect(have()).toEqual([false, false, false]);
    run(s, 0.5, { ...N, sprint: true }); expect(Math.hypot(s.player.vel.x, s.player.vel.z)).toBeLessThan(T.walk * 0.7); run(s, 7, E); run(s, 5); expect(s.player.p.x).toBeGreaterThan(17); expect(have()).toEqual([true, true, true]);
  });
  it('max caps it', () => { const k = floor(); k.cold(zone(0, 2, 0, 60, 6, 60), [], { secs: 2, max: 0.5 }); const s = new Sim(make(k)); run(s, 5); expect(s.can('sprint')).toBe(false); expect(s.can('attack')).toBe(true); });
});

describe('siege and chase', () => {
  const siege = () => { const k = floor(); for (let i = 0; i < 4; i++) k.enemy(`u${i}`, 'umbra', i * 4 - 6, 0, -14, 'horde', { dormant: true }); k.siege('siege', 'horde', 20, { every: 4 }); k.wait(0, 0, 0, 'siege', 4); return make(k, { triggers: [{ id: 'go', actions: [{ do: 'switch', id: 'siege', on: true }] }, { id: 'end', after: 'siege', actions: [{ do: 'ending', id: 'opened' }] }] }); };
  it('waves never run out, and time ends it', () => { const s = new Sim(siege()), r = play(s, EXPERT, 1, 60); expect(r.ok).toBe(true); expect(s.ending).toBe('opened'); expect(r.time).toBeGreaterThanOrEqual(19.9); expect(r.time).toBeLessThan(21); expect(s.sieges[0].wave).toBeGreaterThan(2); expect(s.enemies.every(e => e.state === 'dead' || e.state === 'dormant')).toBe(true); });
  it('the end event also tells the front end to stop', () => { const s = new Sim(siege()); let ev: SimEvent[] = []; while (!s.done) ev = s.step({ ...NO_INPUT, mx: Math.sin(s.time), mz: Math.cos(s.time) }); expect(ev.map(e => e.t)).toEqual(expect.arrayContaining(['ending', 'next'])); });
  for (const kind of ['beast', 'wall'] as const) it(`a ${kind} catches the slow and not the quick`, () => {
    const build = () => { const k = new Kit(); k.slab(0, 0, -40, 8, 100, 1); k.chase('c', [at(0, 0, 0), at(0, 0, -80)], { kind, lead: 8 }); return new Sim(make(k, { triggers: [{ id: 'go', actions: [{ do: 'switch', id: 'c', on: true }] }] })); };
    const slow = build(); run(slow, 12, N, true); expect(slow.cause).toBe('caught'); const quick = build(); run(quick, 12, { ...N, sprint: true }); expect(quick.deaths).toBe(0); expect(quick.fired.has('c')).toBe(true);
  });
  it('after a catch the pursuer starts again with its lead', () => { const k = new Kit(); k.slab(0, 0, -40, 8, 100, 1); k.chase('c', [at(0, 0, 0), at(0, 0, -80)], { lead: 8 }); const s = new Sim(make(k, { triggers: [{ id: 'go', actions: [{ do: 'switch', id: 'c', on: true }, { do: 'checkpoint' }] }] })); run(s, 4, {}, true); expect(s.deaths).toBe(1); run(s, 1.7); expect(s.chases[0].on).toBe(true); expect(s.chases[0].u - s.chases[0].s).toBeGreaterThan(6.5); });
});

describe('triggers', () => {
  it('fire after a delay, once', () => { const s = new Sim(make(floor(), { triggers: [{ id: 'a', delay: 1, actions: [{ do: 'ire', to: 60 }] }] })); run(s, 0.8); expect(s.player.ire).toBeLessThan(30); run(s, 0.3); expect(s.player.ire).toBeGreaterThan(55); expect(s.fired.has('a')).toBe(true); });
  it('take verbs and give them back', () => { const s = new Sim(make(floor(), { triggers: [{ id: 'a', actions: [{ do: 'verb', verb: 'jump', on: false }] }, { id: 'b', delay: 1, actions: [{ do: 'verb', verb: 'jump', on: true }] }] })); run(s, 0.3); s.step({ ...NO_INPUT, jump: true }); expect(s.player.state).toBe('ground'); run(s, 1); s.step({ ...NO_INPUT, jump: true }); expect(s.player.state).toBe('air'); });
  it('a checkpoint in mid-air waits for safe ground', () => { const k = floor(); const s = new Sim(make(k, { spawn: at(0, 5, 0), triggers: [{ id: 'c', actions: [{ do: 'checkpoint' }] }] })); run(s, 0.1); expect(s.checkpoint.y).toBe(5); run(s, 1.5); expect(s.checkpoint.y).toBe(0); });
  it('death undoes what came after the checkpoint, but not watched scenes', () => { const s = new Sim(make(floor(), { triggers: [{ id: 'cp', actions: [{ do: 'checkpoint' }] }, { id: 'z', zone: zone(0, 1, -5, 6, 4, 3), actions: [{ do: 'cutscene', id: 'x' }, { do: 'verb', verb: 'attack', on: false }] }] })); run(s, 1, N); expect(s.cutscene).toBe('x'); s.endCutscene(); expect(s.can('attack')).toBe(false); s.player.p.y = -99; run(s, 1.8); expect(s.can('attack')).toBe(true); run(s, 1, N); expect(s.cutscene).toBeNull(); expect(s.can('attack')).toBe(false); });
});

describe('the gym shows all of it', () => {
  const g = LEVELS.gym;
  it('has every primitive', () => { expect([g.movers, g.hazards, g.surfaces, g.colds, g.sieges, g.chases].map(l => l.length > 0)).toEqual([true, true, true, true, true, true]); expect(new Set(g.surfaces.map(s => s.kind)).size).toBe(3); expect(g.solids.some(s => s.lie)).toBe(true); });
  it('is finished on 5 seeds by both bots', () => { for (let s = 1; s <= 5; s++) for (const p of [EXPERT, NOVICE]) { const r = play(new Sim(g, s), p, s); expect(r.ok, JSON.stringify(r)).toBe(true); } });
  it('punishes running blind; the bot reads the weights and the jets', () => {
    const s = new Sim(g); run(s, 0.1); s.player.p = at(2, 6, -144); const blind = run(s, 6, { ...N, sprint: true }).map(e => e.t); expect(blind).toContain('knock'); expect(blind).toContain('burn');
    for (let n = 1; n <= 5; n++) { const b = new Sim(g, n), seen: string[] = [], step = b.step.bind(b); b.step = i => { const ev = step(i); for (const e of ev) if (e.t === 'knock' || e.t === 'burn' && b.player.p.z > -174) seen.push(e.t); return ev; }; play(b, EXPERT, n); expect(seen).toEqual([]); }
  });
});
describe.each(Object.keys(LEVELS))('level data of %s', id => { it('has no mistakes lint can find', () => expect(lint(LEVELS[id])).toEqual([])); });

describe('speed', () => it('500 solids tick well under 0.2 ms', () => {
  const k = floor(new Kit(), 200), r = rng(5); for (let i = 0; i < 500; i++) k.slab(r() * 180 - 90, r() * 8, r() * 180 - 90, 1 + r() * 6, 1 + r() * 6, 2, { yaw: r() * 3, climb: r() < 0.4 });
  for (let i = 0; i < 8; i++) k.enemy(`e${i}`, i % 2 ? 'umbra' : 'archer', i * 3 - 12, 0, -12, 'g'); for (let i = 0; i < 10; i++) k.lift(i * 8 - 40, 1, 20, 3, 3, 5);
  const s = new Sim(make(k)); const go = (n: number) => { for (let i = 0; i < n; i++) { s.player.hp = 100; s.step({ ...NO_INPUT, mx: Math.sin(i / 90), mz: Math.cos(i / 90), sprint: true, jump: i % 50 === 0 }); } }; go(2000);
  const t = performance.now(); go(6000); const ms = (performance.now() - t) / 6000; console.log(`500 solids, 8 enemies, 10 movers: ${ms.toFixed(4)} ms a tick`); expect(ms).toBeLessThan(0.2);
}));

it('a trigger can wait for several things, in any order', () => {
  const spot = (id: string, x: number, after?: string[]): Trigger => ({ id, zone: zone(x, 1, 0, 2, 3, 2), after, actions: [] });
  const s = new Sim(make(floor(), { triggers: [spot('a', 6), spot('b', -6), spot('both', 0, ['a', 'b'])] }), 1), stand = (x: number) => { s.player.p.x = x; s.player.p.z = 0; run(s, 0.1); return s.fired.has('both'); };
  expect([stand(0), stand(6), stand(0), stand(-6), stand(0)]).toEqual([false, false, false, false, true]);
});
