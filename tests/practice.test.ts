import { describe, expect, it } from 'vitest';
import { ASHEN, at, Kit, level, zone } from '../src/levels/kit.ts';
import { Sim } from '../src/sim/sim.ts';
import { DT } from '../src/sim/math.ts';
import { heroMove } from '../src/sim/combat/moves.ts';
import { T } from '../src/sim/tuning.ts';
import { NO_INPUT, type EnemyKind, type Input, type SimEvent } from '../src/sim/types.ts';

/** How the game treats whoever plays it: docs/PRACTICE.md. */
const north = { mz: -1, sprint: true };
const make = (o: { gap?: number; kind?: EnemyKind; d?: number; low?: number; rank?: 'common' } = {}) => {
  const k = new Kit(), gap = o.gap ?? 0; k.slab(0, 0, 0, 30, 40, 1); if (gap) k.slab(0, -(o.low ?? 0), -20 - gap - 10, 30, 20, 1);
  if (o.kind) k.enemy('e', o.kind, 0, 0, -(o.d ?? 1.6), 'g', { dormant: true, ...(o.rank ? { rank: o.rank } : {}) });
  return new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, killY: -30, ire: false, triggers: [{ id: 'cp', zone: zone(0, 1, 0, 30, 4, 40), actions: [{ do: 'checkpoint' }] }, ...(o.kind ? [{ id: 'go', actions: [{ do: 'spawn' as const, group: 'g' }] }] : [])] }));
};
const run = (s: Sim, secs: number, inp: (i: number) => Partial<Input> = () => ({})): SimEvent[] => { const out: SimEvent[] = []; for (let i = 0; i < Math.round(secs / DT); i++) out.push(...s.step({ ...NO_INPUT, ...inp(i) })); return out; };
const top = (s: Sim, hold: number) => { let y = 0, n = 0; s.step({ ...NO_INPUT, jump: true }); while (s.player.state === 'air' && n < 200) { s.step({ ...NO_INPUT, jump: ++n < hold / DT }); y = Math.max(y, s.player.p.y); } return { y, secs: n * DT }; };

describe('a jump', () => {
  const ready = () => { const s = make(); run(s, 0.5); return s; };
  it('goes as high as the button is held, and leaves at once either way', () => {
    const tap = top(ready(), 0.03), hold = top(ready(), 1); expect(hold.y).toBeGreaterThan(1.25); expect(tap.y).toBeLessThan(hold.y - 0.3);
    // A hop still clears a hound.
    expect(tap.y).toBeGreaterThan(T.hound.low);
  });
  it('comes down faster than it went up', () => { const s = ready(); s.step({ ...NO_INPUT, jump: true }); let up = 0, down = 0; while (s.player.state === 'air') { s.step({ ...NO_INPUT, jump: true }); if (s.player.vel.y > 0) up++; else down++; } expect(down).toBeLessThan(up); });
  it('still counts just after the edge, and not long after it', () => {
    for (const [late, ok] of [[0.08, true], [0.25, false]] as const) { const s = make({ gap: 30 }); run(s, 0.4); s.player.p.z = -19; let off = 0, jumped = false; for (let i = 0; i < 120 && !jumped; i++) { if (s.player.state === 'air') off += DT; jumped = s.step({ ...NO_INPUT, mz: -1, jump: off >= late }).some(e => e.t === 'jump'); } expect(jumped, `${late}`).toBe(ok); }
  });
  it('falling fast from it hurts no more than falling did', () => { const s = make({ gap: 1, low: 6 }); run(s, 0.4); s.player.p.z = -19.6; run(s, 2.5, () => ({ mz: -1, jump: true })); expect(s.player.p.y).toBeCloseTo(-6); const drop = s.player.hp; expect(drop).toBeGreaterThan(88); });
});

describe('a dash in the air', () => {
  it('comes once, and again only after landing', () => {
    const s = make(); run(s, 0.4); const hop = () => { s.step({ ...NO_INPUT, jump: true }); return run(s, 0.8, i => ({ jump: i < 20, dodge: i % 6 === 5 && s.player.state === 'air' })).filter(e => e.t === 'dash').length; };
    expect(hop()).toBe(1); run(s, 0.4); expect(hop()).toBe(1);
  });
  it('carries him two metres further than a jump, and no more', () => {
    const over = (gap: number, dash: boolean) => { const s = make({ gap }); s.taken.add('assist'); run(s, 0.4); s.player.p.z = -16; let gone = false; const ev = run(s, 2.5, () => { const air = s.player.state === 'air', j = !gone && s.player.p.z < -19.3; if (j) gone = true; return { ...north, jump: j || air, dodge: dash && air && s.player.vel.y < 0.5 }; }); return !ev.some(e => e.t === 'death') && s.player.p.y > -0.1 && s.player.p.z < -20 - gap; };
    expect(over(6, false)).toBe(true); expect(over(7.5, false)).toBe(false); expect(over(7.5, true)).toBe(true); expect(over(9, true)).toBe(false);
  });
  it('nothing touches him while it lasts', () => { const s = make(); run(s, 0.4); s.step({ ...NO_INPUT, jump: true }); run(s, 0.15, () => ({ jump: true })); s.step({ ...NO_INPUT, jump: true, dodge: true }); expect(s.hurt(20, at(0, 0, 3), 'blow', 'x')).toBe(false); run(s, 0.25); expect(s.hurt(20, at(0, 0, 3), 'blow', 'x')).toBe(true); });
});

describe('a fight', () => {
  it('a blow that landed lets him go sooner than one that missed', () => {
    const wait = (kind?: EnemyKind) => { const s = make({ kind, d: 1.6 }); run(s, 0.2); if (kind) s.enemies[0].state = 'stagger', s.enemies[0].t = 9; s.step({ ...NO_INPUT, heavy: true }); let t = 0; for (let i = 1; i < 90; i++) { t = s.player.act!.t; s.step({ ...NO_INPUT, dodge: i % 3 === 0 && t > heroMove('heavy').hits[0].from }); if (s.player.state === 'dodge') return t; } return 9; };
    expect(wait('umbra')).toBeLessThan(wait() - 0.02);
  });
  it('mashing dodge does not cost him a hit he had begun', () => {
    // Wherever in a cut the press falls, a cut that landed is on its last hit, at the least, before he rolls.
    for (let every = 2; every < 9; every++) { const s = make({ kind: 'brute', d: 1.8 }); run(s, 0.2); s.enemies[0].state = 'stagger'; s.enemies[0].t = 9; let seen = 0;
      for (let i = 0; i < 60; i++) { const a = s.player.act, n = a?.n ?? 0, met = a?.met, id = a?.id; s.step({ ...NO_INPUT, attack: i % 10 === 0, dodge: i > 3 && i % every === 0 }); if (met && (s.player.state as string) === 'dodge') { seen++; expect(n, `${id}`).toBeGreaterThanOrEqual(heroMove(id!).hits.length - 1); } }
      expect(seen).toBeGreaterThan(0); }
  });
  const near = () => { const s = make({ kind: 'umbra', d: 8 }); run(s, 0.4); return s; };
  it('spares him once, and says so', () => {
    const s = near(); s.player.hp = 42; s.hurt(50, at(0, 0, -2), 'blow', 'e'); expect(s.player.hp).toBe(1); expect(s.player.state).not.toBe('dead'); expect(s.events.some(e => e.t === 'last')).toBe(true);
    expect(s.hurt(50, at(0, 0, -2), 'blow', 'e')).toBe(false); // the rest of the same burst
    run(s, T.last.safe + 0.1); s.player.hp = 90; s.hurt(200, at(0, 0, -2), 'blow', 'e'); expect(s.player.state).toBe('dead'); // healing does not bring it back
  });
  it('does not spare one who was nearly gone, nor one who falls', () => { const s = near(); s.player.hp = T.last.least - 1; s.hurt(50, at(0, 0, -2), 'blow', 'e'); expect(s.player.state).toBe('dead'); const f = near(); f.hurt(500, null, 'fall'); expect(f.player.state).toBe('dead'); });
  it('will spare him again when the fight is over', () => { const s = near(); s.hurt(500, at(0, 0, -2), 'blow', 'e'); expect(s.player.last.spent).toBe(true); s.fight.slay(s.enemies[0], 'finish', 1); run(s, T.last.quiet + 0.5); expect(s.player.last.spent).toBe(false); });
});

describe('after a death', () => {
  it('any press brings him back at once, and nobody can strike him as he rises', () => {
    const back = (press: boolean) => { const s = make({ kind: 'umbra', d: 8 }); run(s, 0.4); s.kill('blow'); let n = 0; while (s.player.state === 'dead') s.step({ ...NO_INPUT, jump: press && n++ % 6 < 2 }); expect(s.player.hp).toBe(T.hp); expect(s.player.act).toBeNull(); expect(s.hurt(30, at(0, 0, -2), 'blow', 'e')).toBe(false); return s.time; };
    expect(back(true)).toBeLessThan(1.2); expect(back(false)).toBeGreaterThan(1.9);
  });
});
