import { describe, expect, it } from 'vitest';
import { arena } from '../tools/combat.ts';
import { Sim, type Enemy } from '../src/sim/sim.ts';
import { DT, hdist } from '../src/sim/math.ts';
import { T } from '../src/sim/tuning.ts';
import { NO_INPUT, type EnemyKind, type Input, type SimEvent } from '../src/sim/types.ts';

/** Foes before him, the first at arm's length and open. */
const face = (kinds: EnemyKind[], common = false) => {
  const s = new Sim(arena(kinds)); for (let i = 0; i < 40; i++) s.step(NO_INPUT); Object.assign(s.player, { yaw: 0, ire: 20 }); const P = s.player.p;
  s.enemies.forEach((e, i) => { Object.assign(e, { p: { x: P.x + (i ? (i % 2 ? 1.6 : -1.6) : 0), y: 0, z: P.z - 1.5 - (i ? 0.8 : 0) }, yaw: Math.PI, state: 'stagger', t: 9, act: null, common }); if (common) e.hp = 36; }); s.fight.token = 99; return { s, e: s.enemies[0]! };
};
const run = (s: Sim, n: number, i: Partial<Input> = {}) => { const out: SimEvent[] = []; for (let k = 0; k < n; k++) { s.fight.token = 99; out.push(...s.step({ ...NO_INPUT, ...i })); } return out; };
/** Throws the foe up; `hold`: and keeps the button down. */
const rise = (s: Sim, e: Enemy, hold: boolean) => { s.fight.play('rise', e); return hold ? run(s, 34, { heavy: true }) : run(s, 34); };
const until = (s: Sim, ok: () => boolean, n = 200, i: Partial<Input> = {}) => { const out: SimEvent[] = []; while (n-- && !ok()) out.push(...run(s, 1, i)); return out; };

describe('the fight in the air', () => {
  it('a rising cut throws the foe up and leaves him on the ground, unless the button is held', () => { for (const hold of [false, true]) { const { s, e } = face(['umbra']); rise(s, e, hold); expect(e.state).toBe('launch'); expect(s.player.state).toBe(hold ? 'air' : 'attack'); } });
  it('they go up together', () => { const { s, e } = face(['umbra']); rise(s, e, true); let top = 0, gap = 0; until(s, () => { top = Math.max(top, s.player.p.y); if (s.player.p.y > 1) gap = Math.max(gap, Math.abs(e.p.y - s.player.p.y)); return s.player.vel.y < 0; }); expect(top).toBeGreaterThan(2.2); expect(gap).toBeLessThan(0.8); });
  it('three cuts hold them both up, and the last sends the foe off', () => {
    const { s, e } = face(['umbra']); e.hp = 999; e.poise = 999; rise(s, e, true); run(s, 12); const hits: SimEvent[] = []; let low = 9;
    for (let i = 0; i < 80; i++) { hits.push(...run(s, 1, { attack: i % 6 < 2 }).filter(x => x.t === 'hit')); if (i < 60) low = Math.min(low, e.p.y); } expect(hits.map(h => (h as { move: string }).move)).toEqual(['sky1', 'sky2', 'sky3']); expect(low).toBeGreaterThan(1.2); expect(hdist(e.p, s.player.p)).toBeGreaterThan(2);
  });
  it('a heavy blow drives him into the ground and throws those who stand about', () => {
    const { s, e } = face(['umbra', 'umbra', 'umbra'], true); rise(s, e, true); run(s, 14); run(s, 1, { heavy: true }); const up = new Set<string>(); let fast = 0; until(s, () => { fast = Math.min(fast, e.vy); for (const o of s.enemies) if (o !== e && o.state === 'launch' && !fast) up.add(o.id); return e.state === 'dead'; }); expect(e.state).toBe('dead'); expect(fast).toBeLessThan(-20);
    expect(s.enemies.slice(1).every(o => o.state === 'launch' && o.vy > 3)).toBe(true); until(s, () => s.player.state !== 'air'); expect([s.player.state, s.player.act?.id]).toEqual(['attack', 'plunge']); expect(s.player.hp).toBe(T.hp);
  });
  it('he leaps from one to the next', () => { const { s, e } = face(['umbra', 'umbra']); const o = s.enemies[1]!; rise(s, e, true); o.p.x = s.player.p.x + 4.5; o.state = 'launch'; o.p.y = 2; o.vy = 5; run(s, 1, { attack: true, mx: 1 }); expect(s.player.sky?.foe).toBe(o.id); const ev = until(s, () => o.pain?.way === 'left', 40); expect(o.pain?.way).toBe('left'); expect(ev.length).toBeGreaterThan(0); expect(hdist(o.p, s.player.p)).toBeLessThan(2.2); });
  it('a jump and a cut reach a foe already thrown up', () => { const { s, e } = face(['umbra']); rise(s, e, false); Object.assign(s.player, { act: null }); s.set('ground'); run(s, 8, { jump: true }); run(s, 1, { attack: true }); expect(s.player.act?.id).toBe('sky1'); });
  it('with nobody up there a cut is still the blow from above', () => { const { s } = face(['umbra']); run(s, 14, { jump: true }); run(s, 1, { attack: true }); expect(s.player.plunge).toBe(true); });
  it('a dash breaks off any cut up there', () => { const { s, e } = face(['umbra']); rise(s, e, true); run(s, 6); run(s, 3, { attack: true }); expect(s.player.act?.id).toBe('sky1'); run(s, 2, { dodge: true }); expect(s.player.act).toBeNull(); expect(s.player.air.dash).toBeGreaterThan(0); });
  it('nobody hangs there for ever', () => { const { s, e } = face(['umbra']); e.hp = 9999; e.poise = 9999; rise(s, e, true); let t = 0; until(s, () => (t += DT, s.player.state !== 'air'), 900, {}); for (let i = 0; i < 0; i++); expect(t).toBeLessThan(2);
    const q = face(['umbra', 'umbra', 'umbra']); for (const o of q.s.enemies) { o.hp = 9999; o.poise = 9999; } rise(q.s, q.e, true); let u = 0; for (let i = 0; i < 900 && q.s.player.state === 'air'; i++, u += DT) run(q.s, 1, { attack: i % 6 < 2 }); expect(u).toBeLessThan(8); });
});
