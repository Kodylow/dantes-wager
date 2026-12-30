import { describe, expect, it } from 'vitest';
import violence from '../src/levels/violence.ts';
import { BANK, CENTAURS, Y } from '../src/levels/violence/places.ts';
import { Bot, EXPERT } from '../src/bot/bot.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type SimEvent } from '../src/sim/types.ts';

/** On the bank, at the moment they begin to climb out of the blood. */
const bank = (seed = 1) => { const s = new Sim({ ...violence, spawn: { x: 0, y: Y.bank, z: -181 }, guardians: [] }, seed); s.step(NO_INPUT); return s; };
const wait = (s: Sim, secs: number, each?: (e: SimEvent) => void) => { for (let i = 0; i < secs * 60; i++) { s.player.hp = 100; for (const e of s.step(NO_INPUT)) each?.(e); } return s; };
const many = (s: Sim) => s.enemies.filter(e => e.spawn.group === 'risen' && e.state !== 'dead' && e.state !== 'dormant');

describe('the bank of the river of blood (12.73-75)', () => {
  it('has nobody on it until they climb out, every one of them by the water', () => {
    const s = bank(), from: number[] = []; for (let i = 0; i < 240; i++) { s.player.hp = 100; for (const e of s.step(NO_INPUT)) if (e.t === 'pounce' && e.p.y < Y.blood) from.push(e.p.z); if (i < 5) expect(many(s).filter(e => e.p.y > Y.bank - 0.2 && e.state !== 'vault')).toEqual([]); }
    expect(from.length).toBeGreaterThanOrEqual(BANK.start); for (const z of from) expect(z).toBeLessThan(-200);
  });
  it('gives every one of them ground to land on', () => {
    const s = bank(), h = violence.horde!; for (const m of h.mouths) for (const w of [-1, -0.5, 0, 0.5, 1]) { const x = m.to.x + m.along.x * m.wide * w, z = m.to.z; expect(s.world.ground(x, z, Y.bank + 1, 0.3)?.y, `${x}`).toBeCloseTo(Y.bank); expect(s.world.blocked(x, Y.bank + 0.05, z, 0.35, 1.6), `${x}`).toBeFalsy(); expect(Math.abs(z - h.within!.c!.z)).toBeLessThan(h.within!.z); }
  });
  it('keeps what is thrown back into the blood', () => {
    const s = wait(bank(), 5), e = many(s).find(q => q.state === 'chase' || q.state === 'circle')!, seen: SimEvent[] = []; e.p = { x: 5, y: Y.bank, z: -199.2 }; e.act = null; e.state = 'launch'; e.vy = 3; e.t = 9; e.from = Y.bank; e.push = { ...e.push, x: 0, z: -13 }; e.hurled = 1;
    wait(s, 2.5, q => { if ((q.t === 'plunge' || q.t === 'kill') && (q as { by?: string; target?: string }).by === e.id || (q as { target?: string }).target === e.id) seen.push(q); }); expect(seen.some(q => q.t === 'plunge' && Math.abs(q.p.y - Y.blood) < 0.01)).toBe(true); expect(e.state).toBe('dead');
  });
  it('drowns a tyrant as well', () => { const s = wait(bank(), 3), t = s.enemies.find(q => q.id === 'tyrant1')!; s.summon('tyrant'); t.p = { x: 5, y: Y.bank, z: -202 }; wait(s, 1.5); expect(t.state).toBe('dead'); });
  it('has the centaurs shoot them, which earns him nothing', () => {
    const s = wait(bank(), 4), n = s.player.streak.n, e = many(s).find(q => q.state !== 'vault')!, grace = s.rites.arsenal.grace.have; s.fight.pierce(e.p, 0.4); expect(e.state).toBe('dead'); expect(s.player.streak.n).toBe(n); expect(s.rites.arsenal.grace.have).toBe(grace);
    let shot = 0; const t = bank(2); wait(t, 20, q => { if (q.t === 'kill' && q.streak === 0) shot++; }); expect(shot).toBeGreaterThan(5);
  });
  it('sends the tyrants up out of the blood and straight at him', () => {
    for (const seed of [1, 2, 3]) { const s = bank(seed), b = new Bot(s, EXPERT, seed); let idle = 0; for (let i = 0; i < 60 * 60 && !s.fired.has('bank4'); i++) { s.step(b.think()); for (const e of s.enemies) if (e.spawn.group.startsWith('tyrant') && e.state === 'idle') idle++; } expect(s.horde.dead).toBeGreaterThan(BANK.first); expect(idle).toBeLessThan(5); }
  });
  it('has no tyrant lose sight of him from the far end of the bank', () => { const s = wait(bank(), 3), t = s.enemies.find(q => q.id === 'tyrant1')!; s.player.p = { x: -28, y: Y.bank, z: -178 }; s.horde.dead = 0; (s.horde as unknown as { called: Set<string> }).called.add('tyrant'); s.summon('tyrant'); t.p = { x: 26, y: Y.bank, z: -190 }; for (let i = 0; i < 240; i++) { s.player.hp = 100; s.step(NO_INPUT); expect(t.state).not.toBe('idle'); } expect(t.p.x).toBeLessThan(22); });
  it('ends when Chiron lifts his hand: nobody more comes, and the rest go back in', () => {
    const s = wait(bank(), 12); expect(many(s).length).toBeGreaterThan(8); s.fired.add('bank4').add('bankClear'); let dived = 0, hurt = 0; wait(s, 9, q => { if (q.t === 'plunge') dived++; if (q.t === 'hurt') hurt++; }); expect(many(s)).toEqual([]); expect(dived).toBeGreaterThan(4); expect(s.inCombat).toBe(false);
  });
  it('leaves the archer on the isle his bow', () => { const s = bank(); s.fired.add('bank4').add('bankClear'); s.step(NO_INPUT); const [a, r] = ['i4', 'r0'].map(id => s.enemies.find(e => e.id === id)!); expect(a!.common).toBe(true); expect(s.horde.yields(a!)).toBe(false); expect(s.horde.yields(r!)).toBe(true); });
  it('lets nobody leave over the first crown while they fight', () => { expect(violence.hazards.some(h => h.id === 'swell' && h.on > 0)).toBe(true); expect(violence.triggers.find(t => t.id === 'bankClear')!.actions).toContainEqual({ do: 'switch', id: 'swell', on: false }); });
  it('lets the dead fall into the blood at the speed of falling, and nobody through a centaur', () => {
    const s = bank(); wait(s, 3); const e = many(s).find(q => q.state !== 'vault')!; e.p = { x: 0, y: Y.bank + 1.5, z: -203 }; s.fight.slay(e, 'light1', 1); e.hurled = 2; e.push = { ...e.push, x: 0, z: 0 }; e.vy = 0; let t = 0; while (e.p.y > Y.blood && t < 240) { s.player.hp = 100; s.step(NO_INPUT); t++; } expect(t).toBeLessThan(50);
    for (const c of CENTAURS) expect(s.world.blocked(c.x, c.y + 0.1, c.z, 0.2, 1.6)).toBeTruthy();
  });
});
