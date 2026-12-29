import { describe, expect, it } from 'vitest';
import arena from './arenas/geryon.ts';
import { EXPERT, NOVICE } from '../../bot/bot.ts';
import type { Input } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { clamp, fwd } from '../math.ts';
import { G, strikes, WAY, type Geryon, type Way } from './geryon.ts';
import { GuardedSim } from './index.ts';
import { GuardianBot, trial } from './trial.ts';

const him = (s: GuardedSim) => s.guardians.all[0] as Geryon;
/** Stick for a wish in his own frame: x outward, y up. */
const stick = (g: Geryon, x: number, y: number, parry = false): Input => { const f = fwd(g.look), k = Math.cos(g.look), l = -Math.sin(g.look); return { ...NO_INPUT, mx: k * x + f.x * y, mz: l * x + f.z * y, parry }; };
const goTo = (g: Geryon, x: number, y: number) => stick(g, clamp((x - g.x) * 0.9 - g.dx * 0.28, -1, 1), clamp((y - g.y) - g.dy * 0.28, -1, 1));
/** Ride until `stop`, the bot flying. */
function ride(stop: (g: Geryon, s: GuardedSim) => boolean, seed = 1) { const s = new GuardedSim(arena, seed), b = new GuardianBot(s, EXPERT, seed); while (!stop(him(s), s) && s.time < 200) s.step(b.think()); return s; }
/** A rider with one habit at the forks; the bot does the rest. */
function habit(seed: number, choose: (g: Geryon) => Way | null, hard = false) {
  const s0 = { bot: null as GuardianBot | null }; let met = 0, hurt = 0;
  const r = trial(arena, seed, EXPERT, 300, s => { s0.bot ??= new GuardianBot(s, EXPERT, seed); const i = s0.bot.think(), g = him(s), w = g.state === 'fly' && g.obstacles[g.next]?.fork && g.signing ? choose(g) : null; return !w ? i : hard ? stick(g, WAY[w].x && Math.abs(g.x) > 5 && Math.sign(g.x) === WAY[w].x ? 0 : WAY[w].x || clamp(-g.x, -1, 1), Math.abs(g.y) > 3 && Math.sign(g.y) === WAY[w].y ? 0 : WAY[w].y || clamp(-g.y, -1, 1)) : goTo(g, WAY[w].x * 4.6, WAY[w].y * 3.2); }, s => { for (const e of s.guardians.events) { if (e.what === 'sign') met++; if (e.what.startsWith('hit')) hurt++; } });
  return { r, met, hurt };
}
const toWay = (v: { x: number; y: number }): Way => Math.abs(v.x) > Math.abs(v.y) ? (v.x < 0 ? 'L' : 'R') : (v.y > 0 ? 'U' : 'D');

describe('Geryon', { timeout: 60000 }, () => {
  it('is won by an expert on 20 of 20 seeds, in 80 to 110 s of flight', () => {
    for (let seed = 1; seed <= 20; seed++) { let up = 0, down = 0; const r = trial(arena, seed, EXPERT, 600, undefined, s => { for (const e of s.guardians.events) { if (e.what === 'shove') up = s.time; if (e.what === 'setdown') down = s.time; } }); expect(r.ok, `seed ${seed}: ${r.why}`).toBe(true); expect(r.deaths).toBeLessThanOrEqual(2); expect(down - up).toBeGreaterThan(80); expect(down - up).toBeLessThan(110); }
  });
  it('is usually won by a novice, who suffers', () => {
    let won = 0, hurts = 0; for (let seed = 1; seed <= 10; seed++) { const r = trial(arena, seed, NOVICE); if (r.ok) won++; hurts += r.hurts; } expect(won).toBeGreaterThanOrEqual(8); expect(hurts).toBeGreaterThanOrEqual(15);
  });
  it('replays exactly', () => {
    const tape: Input[] = [], a = trial(arena, 5, NOVICE, 600, undefined, (_s, i) => tape.push({ ...i })); let n = 0; const b = trial(arena, 5, NOVICE, 600, () => tape[n++] ?? NO_INPUT); expect(b.hash).toBe(a.hash); expect(trial(arena, 6, NOVICE).hash).not.toBe(a.hash);
  });
  it('is not won by blows', () => { let n = 0; const r = trial(arena, 1, EXPERT, 120, s => ({ ...NO_INPUT, mx: -Math.sin(s.player.yaw), attack: n++ % 24 < 2 })); expect(r.ok).toBe(false); });
  it('is not won by sitting still, or by clinging on without a thought', () => {
    for (const parry of [false, true]) { const s = ride(g => g.state === 'fly'); while (s.time < 260) s.step({ ...NO_INPUT, parry }); expect(him(s).won, `parry ${parry}`).toBe(false); expect(s.deaths + him(s).lost).toBeGreaterThan(1); }
  });
  it('lets hands that never open tire, and closes no wounds on the way', () => {
    const s = ride(g => g.state === 'fly'), g = him(s); s.player.hp = 50; s.player.sinceHurt = 60; while (g.next === 0 && g.s < G.speed[0] * 3) s.step({ ...NO_INPUT }); expect(g.next).toBe(0); expect(s.player.hp).toBeLessThan(51);
    const o = ride(q => q.state === 'fly'); let low = 0; while (him(o).state === 'fly' && o.time < 100) { o.step({ ...NO_INPUT, parry: true }); low = Math.max(low, him(o).held); } expect(him(o).state).toBe('lost'); expect(low).toBeGreaterThan(G.tire);
  });
  it('after a death takes the rider up again at the last whole circle, and can still be won', () => {
    const s = ride(g => g.s > 176 * 2.4), g = him(s); expect(g.circle).toBe(2); expect(s.fired.has('geryon.circle2')).toBe(true); s.guardians.kill(); const b = new GuardianBot(s, EXPERT, 1); while (s.deaths && s.player.state === 'dead') s.step({ ...NO_INPUT });
    expect(g.state).toBe('fly'); expect(g.s / (Math.PI * 2 * 28)).toBeCloseTo(2, 1); expect(s.player.hp).toBe(100); expect(s.player.p.y).toBeLessThan(-30);
    while (!g.won && s.time < 300) s.step(b.think()); expect(g.won).toBe(true); expect(Math.hypot(s.player.p.x - 31.4, s.player.p.z + 9)).toBeLessThan(1); while (s.player.state !== 'ground') s.step({ ...NO_INPUT }); expect(s.player.p.y).toBeCloseTo(-118, 1);
  });
  it('lies with his face and tells the truth with his tail', () => {
    for (const seed of [1, 2, 3]) {
      const tail = habit(seed, g => g.quiver > 0.6 ? toWay(g.sting) : null), face = habit(seed, g => Math.hypot(g.face.x, g.face.y) > 0.5 ? toWay(g.face) : null);
      expect(tail.r.ok).toBe(true); expect(tail.hurt, 'the tail never costs you').toBe(0); expect(face.hurt, 'the face always does').toBeGreaterThanOrEqual(5);
      // Knowing only that the face lies is not enough once there are four ways: going where he does not look fails.
      const against = habit(seed, g => Math.hypot(g.face.x, g.face.y) > 0.5 ? toWay({ x: -g.face.x, y: -g.face.y }) : null); expect(against.hurt).toBeGreaterThan(0);
    }
  });
  it('shows the truth for 1.2 s before the last moment to turn, and that moment is truly enough from the far side', () => {
    for (let seed = 1; seed <= 20; seed++) { const s = ride(g => g.state === 'land', seed), w = him(s).warned; expect(w.length).toBe(him(s).obstacles.filter(o => o.fork).length); expect(w.length).toBeGreaterThanOrEqual(9); expect(Math.min(...w)).toBeGreaterThanOrEqual(1.2); }
    for (const seed of [1, 2, 3, 4]) { const late = habit(seed, g => { const o = g.obstacles[g.next]; return g.eta(o.s) > G.commit ? o.fork!.lie : o.fork!.truth; }, true); expect(late.hurt, `seed ${seed}`).toBe(0); }
  });
  it('throws a rider who does not hold fast in the stoop, and takes them up at the last circle without a death', () => {
    const s = ride(g => g.stall > 0.5), g = him(s), hold = ride(q => q.stoop > 0.9 && q.s > 176 * 1.8), before = s.deaths; expect(him(hold).grip).toBeGreaterThan(0.8);
    while (g.state !== 'lost' && s.time < 100) s.step(goTo(g, 0, 0)); expect(g.state).toBe('lost'); expect(g.s / 176).toBeGreaterThan(1.5); expect(g.s / 176).toBeLessThan(1.86);
    while (g.state === 'lost') s.step({ ...NO_INPUT }); expect(g.state).toBe('fly'); expect(g.circle).toBe(1); expect(g.s / 176).toBeLessThan(1.05); expect(s.deaths).toBe(before);
  });
  it('never kills a whole rider for one mistake, and always leaves a way through', () => {
    const g = him(new GuardedSim(arena, 1)); for (const o of g.obstacles) { expect(o.dmg).toBeLessThan(50); let room = 0; for (let x = -6.5; x <= 6.5; x += 0.5) for (let y = -3.5; y <= 3.5; y += 0.5) if (!strikes(o, x, y, 0.3)) room++; expect(room, `at ${o.s}`).toBeGreaterThan(8); }
  });
  it('carries the rider upon his back, not beside it', () => { const s = ride(g => g.state === 'fly'), b = new GuardianBot(s, EXPERT, 1); let worst = 0; while (him(s).state === 'fly') { s.step(b.think()); const q = him(s).spine(G.seat); if (him(s).state === 'fly') worst = Math.max(worst, Math.hypot(q.x - s.player.p.x, q.z - s.player.p.z)); } expect(worst).toBeLessThan(0.8); });
});
