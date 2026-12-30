import { describe, expect, it } from 'vitest';
import { arena } from '../tools/combat.ts';
import { Sim } from '../src/sim/sim.ts';
import type { Spring } from '../src/sim/elements/matter.ts';
import { TURNER } from '../src/sim/arsenal/turners.ts';
import { v } from '../src/sim/math.ts';
import { NO_INPUT, type SimEvent } from '../src/sim/types.ts';

/** One shade far off with a spring beside it, and another near the first. */
const place = (kind: Spring['kind'], n = 1) => {
  const L = arena(Array(n).fill('umbra')); L.foes = 'common'; L.turners = true; L.springs = [{ id: 'spring', kind, p: v(1.5, 0.5, -9) }]; const s = new Sim(L); for (let i = 0; i < 40; i++) s.step(NO_INPUT);
  Object.assign(s.player, { yaw: 0 }); s.player.p = v(0, 0, 0); s.enemies.forEach((e, i) => Object.assign(e, { p: v(i * 1.1, 0, -9), yaw: Math.PI, state: 'chase', t: 0, act: null })); return s;
};
const run = (s: Sim, secs: number, until?: () => boolean) => { const out: SimEvent[] = []; for (let i = 0; i < secs * 60; i++) { s.fight.token = 99; s.enemies.forEach((e, k) => { if (!e.act && (e.state === 'chase' || e.state === 'circle')) e.p = v(k * 1.1, 0, -9); }); out.push(...s.step({ ...NO_INPUT, look: 0 })); if (until?.()) break; } return out; };
describe('demons that turn the elements', () => {
  it.each(['fire', 'water', 'ice', 'earth'] as const)('%s: drawn from its place, held up, thrown, and it reaches him', kind => {
    const s = place(kind), hp = s.player.hp, was = s.matter.wells[0].m; run(s, 8, () => (s.matter.held(s.enemies[0].id)?.m ?? 0) > 1); expect(s.matter.held(s.enemies[0].id)?.kind).toBe(kind); expect(s.matter.wells[0].m).toBeLessThan(was);
    const ev = run(s, 3); expect(ev.some(x => x.t === 'matter' && x.m.t === 'thrown')).toBe(true); expect(ev.some(x => x.t === 'matter' && x.m.t === 'hit' && x.m.target === 'hero')).toBe(true); expect(s.player.hp).toBeLessThan(hp);
  });
  it('struck down with its hands full, it goes off among its friends', () => {
    const s = place('fire', 3); let id = ''; run(s, 8, () => { id = s.rites.turners.at[0] ?? ''; return !!id && (s.matter.held(id)?.m ?? 0) > 1; }); const o = s.enemies.filter(e => e.id !== id), e = s.enemies.find(q => q.id === id)!;
    s.fight.smite(e, { dmg: 999, poise: 99, react: 'down', push: 0 }, { x: 0, z: -1 }); run(s, 0.1); expect(s.matter.held(id)).toBeNull(); expect(o.every(q => ['dead', 'launch', 'down', 'fall'].includes(q.state))).toBe(true);
  });
  it('no more than two at once, and none in a level that does not ask for it', () => {
    const s = place('fire', 6); let most = 0; run(s, 20, () => { most = Math.max(most, s.rites.turners.at.length); return false; }); expect(most).toBeGreaterThan(0); expect(most).toBeLessThanOrEqual(TURNER.most);
    const q = place('fire'); q.level.turners = false; run(q, 8); expect(q.rites.turners.at.length).toBe(0);
  });
});
