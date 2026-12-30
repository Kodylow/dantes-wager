import { describe, expect, it } from 'vitest';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { ICE } from '../src/sim/ice.ts';
import { hdist, v } from '../src/sim/math.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type EnemyKind, type Input, type SimEvent } from '../src/sim/types.ts';

/** A lake, a block that stands in it, and a crowd before him. */
const lake = (n = 12, kind: EnemyKind = 'umbra', wrath: 'earth' | 'fire' | 'ice' | false = false) => {
  const k = new Kit(); k.slab(0, 0, 0, 80, 80, 6, { id: 'sheet', skin: 'ice' }); k.slab(9, 3, 0, 3, 3, 4, { id: 'berg' }); for (let i = 0; i < n; i++) k.enemy(`e${i}`, kind, (i % 5 - 2) * 1.3, 0, -3 - Math.floor(i / 5) * 1.4, 'g'); k.go('fight', 0, 0, 0);
  const s = new Sim(level(k, { id: 'lake', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -8, triggers: [], foes: 'common', gifts: { wrath }, lake: { sheet: ['sheet'], y: 0, deep: 5, thin: [{ x: 0, z: 0, r: 20 }] } })); for (let i = 0; i < 30; i++) s.step(NO_INPUT);
  s.enemies.forEach((e, i) => Object.assign(e, { p: v((i % 5 - 2) * 1.3, 0, -3 - Math.floor(i / 5) * 1.4), state: 'chase', act: null })); return s;
};
const run = (s: Sim, n: number, i: Partial<Input> = {}, each?: () => void) => { const out: SimEvent[] = []; for (let k = 0; k < n; k++) { s.fight.token = 99; out.push(...s.step({ ...NO_INPUT, look: 0, ...i })); each?.(); } return out; };
const ice = (e: SimEvent[], phase: string) => e.filter(x => x.t === 'ice' && x.phase === phase);

describe('the lake', () => {
  it('bears whoever stands on it, and cracks before it goes', () => { const s = lake(3); run(s, 60); expect(s.player.p.y).toBe(0); s.ice!.strike(v(0, 0, -6), 2, 0.5); expect(s.ice!.openNow).toBe(0); s.ice!.strike(v(0, 0, -6), 2, 0.8); expect(s.ice!.openNow).toBeGreaterThan(0); expect(s.ice!.isOpen(0, -6)).toBe(true); expect(s.world.ground(0, -6, 0.5)).toBeNull(); });
  it('his plunge breaks it about him, takes them down, and leaves him standing', () => {
    const s = lake(12); s.enemies.forEach((e, i) => { const a = i / 12 * 6.283; e.p = v(Math.sin(a) * 2.3, 0, Math.cos(a) * 2.3); }); run(s, 14, { jump: true }); run(s, 40, { attack: true }); const ev = run(s, 90);
    expect(s.ice!.openNow).toBeGreaterThanOrEqual(4); expect(s.player.p.y).toBeGreaterThan(-0.05); expect(s.enemies.filter(e => e.state === 'dead').length).toBeGreaterThanOrEqual(6); expect(ev.every(e => e.t !== 'ice' || e.by !== 'hero')).toBe(true);
  });
  it('whoever stands where it opens goes under, and it is told', () => { const s = lake(10); s.ice!.open(v(0, 0, -3.6), 3.2); const ev = run(s, 50); expect(ice(ev, 'in').length).toBeGreaterThanOrEqual(6); expect(ev.filter(e => e.t === 'kill' && e.move === 'ledge').length).toBeGreaterThanOrEqual(6); });
  it('the wrath of the ground opens half the floor under a crowd', () => { const s = lake(20, 'umbra', 'earth'); run(s, 3, { judge: true }); run(s, 200); expect(s.enemies.filter(e => e.state === 'dead').length).toBeGreaterThanOrEqual(16); expect(s.player.state).not.toBe('dead'); expect(s.player.p.y).toBeGreaterThan(-0.05); });
  it('a wall of fire leaves it so thin that a tread breaks it', () => { const s = lake(5, 'umbra', 'fire'); s.matter.spawn('fire', 1.5, v(0, 0.1, -1.2)); run(s, 5); run(s, 3, { judge: true }); run(s, 80); let worst = 0; for (let z = -4; z > -14; z--) worst = Math.max(worst, s.ice!.hurt[s.ice!.at(0, z)]!); expect(worst).toBeGreaterThan(0.5); });
  it('freezes over again, weaker than before, and bears', () => {
    const s = lake(1); s.enemies[0]!.state = 'dormant'; const k = s.ice!.at(0, -6); s.ice!.open(v(0, 0, -6), 1); const ev = run(s, Math.ceil((ICE.open + ICE.knit) * 60) + 5); expect(ice(ev, 'shut').length).toBeGreaterThan(0); expect(s.ice!.openNow).toBe(0); expect(s.world.ground(0, -6, 0.5)?.y).toBe(0); expect(s.ice!.hurt[k]).toBeGreaterThan(0.2);
  });
  it('never opens under what stands in it, at its rim, or where the level says it is firm', () => { const s = lake(1); s.ice!.open(v(9, 0, 0), 4); for (const [x, z] of [[9, 0], [10.4, 1.4], [7.6, -1.4]]) expect(s.ice!.isOpen(x!, z!)).toBe(false); s.ice!.open(v(0, 0, 30), 5); expect(s.ice!.isOpen(0, 30)).toBe(false); });
  it('Dante goes in, loses little, and is out again on firm ice', () => {
    const s = lake(1); s.enemies[0]!.state = 'dormant'; const hp = s.player.hp; s.ice!.open(v(0, 0, 0), 2.6); let low = 0; const ev = run(s, 200, {}, () => { low = Math.min(low, s.player.p.y); }); expect(low).toBeLessThan(-1); expect(ice(ev, 'in').some(e => e.t === 'ice' && e.by === 'hero')).toBe(true); expect(s.player.p.y).toBe(0); expect(s.player.state).toBe('ground'); expect(s.player.hp).toBeGreaterThanOrEqual(hp - ICE.hero.dmg - 1); expect(s.ice!.isOpen(s.player.p.x, s.player.p.z)).toBe(false);
  });
  it('is left alone while his own way holds him under, and let go when he dies', () => { const s = lake(1); s.enemies[0]!.state = 'dormant'; s.ice!.open(v(0, 0, 0), 2.6); s.ice!.holds = true; expect(ice(run(s, 20), 'in')).toHaveLength(0); s.kill('fall'); run(s, 300, { jump: true }); expect(s.ice!.holds).toBe(false); expect(s.ice!.openNow).toBe(0); });
  it('a giant sticks in it to the waist, can be cut there, and climbs out', () => {
    const s = lake(1, 'brute'), e = s.enemies[0]!; e.p = v(0, 0, -5); s.ice!.open(v(0, 0, -5), 1.6); const ev: SimEvent[] = []; for (let i = 0; i < 60; i++) ev.push(...run(s, 1)); expect(ice(ev, 'in')).toHaveLength(1); expect(e.p.y).toBeCloseTo(-ICE.waist, 1); expect(e.state).toBe('stagger'); expect(s.fight.foe(e.id)).toBeTruthy(); const at0 = { ...e.p };
    run(s, 300); expect(e.state).not.toBe('dead'); expect(e.p.y).toBeGreaterThan(-0.05); expect(hdist(at0, e.p)).toBeGreaterThan(0.5);
  });
  it('they do not walk into the water of themselves', () => { const s = lake(8); s.player.p = v(0, 0, 6); s.enemies.forEach((e, i) => { e.p = v((i - 4) * 0.9, 0, -4); }); s.ice!.open(v(0, 0, 1), 2); const ev = run(s, 200); expect(ice(ev, 'in').length).toBeLessThanOrEqual(1); });
  it('is the same twice, and the picture can find the same plates', () => { const go = () => { const s = lake(12, 'umbra', 'earth'); run(s, 3, { judge: true }); run(s, 200); return [...s.ice!.age, ...s.enemies.map(e => e.p.y)]; }; expect(go()).toEqual(go()); const I = lake(1).ice!; for (let i = 0; i < 200; i++) { const x = Math.sin(i * 3.1) * 15, z = Math.cos(i * 5.7) * 15, k = I.at(x, z); for (let q = 0; q < I.px.length; q++) expect(Math.hypot(I.px[q]! - x, I.pz[q]! - z)).toBeGreaterThanOrEqual(Math.hypot(I.px[k]! - x, I.pz[k]! - z) - 1e-4); } });
});
