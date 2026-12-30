import { describe, expect, it } from 'vitest';
import { LEVELS } from '../levels/index.ts';
import { across, brink, faith, offered, outward } from './offer.ts';
import { Sim } from './sim.ts';
import { yawOf } from './math.ts';
import { Bot, EXPERT } from '../bot/bot.ts';
import { NO_INPUT, type Level, type V3 } from './types.ts';

const bare = (l: Level) => new Sim({ ...l, enemies: [], triggers: [], strikes: [], winds: [], hazards: [] }, 1);
/** Stands him `back` metres from the brink of leap `n`, looking out or away, and presses jump. */
function leap(l: Level, n: number, back: number, away = false) {
  const s = bare(l), q = l.leaps[n], b = brink((x, z, y) => s.world.ground(x, z, y), q); if (!b) return null; const x = b.p.x - b.dir.x * back, z = b.p.z - b.dir.z * back, g = s.world.ground(x, z, b.p.y + 0.6), k = away ? -1 : 1;
  if (!g || Math.abs(g.y - b.p.y) > 1 || s.world.blocked(x, g.y, z, 0.3, 1.6)) return null;
  Object.assign(s.player, { p: { x, y: g.y + 0.02, z }, yaw: yawOf(b.dir.x * k, b.dir.z * k), state: 'ground' }); s.step(NO_INPUT); s.step(NO_INPUT); const ready = offered(s); let dived = false, stone = 0;
  for (let i = 0; i < 480; i++) { for (const e of s.step({ ...NO_INPUT, mx: i < 2 ? b.dir.x * k : 0, mz: i < 2 ? b.dir.z * k : 0, jump: i === 0 })) if (e.t === 'dive') dived = true; const P = s.player; if (P.state === 'dive' && P.move && P.t > 0.12 && P.t < P.move.dur - 0.1 && s.world.blocked(P.p.x, P.p.y + 0.3, P.p.z, 0.2, 1.2)) stone++; if (dived && !P.move) break; }
  return { s, ready, dived, stone, off: Math.hypot(s.player.p.x - q.to.x, s.player.p.z - q.to.z) };
}
describe('leaps of faith', () => {
  for (const [id, l] of Object.entries(LEVELS)) if (l!.leaps.length) it(`${id}: whoever is shown a leap can make it, from the very lip and from behind it, and falls through nothing`, () => {
    let tried = 0; l!.leaps.forEach((_, n) => { for (const back of [-0.12, 0, 1.2]) { const r = leap(l!, n, back); if (!r?.ready) continue; tried++; const said = `leap ${n}, ${back} m back`; expect(r.dived, said).toBe(true); expect(r.s.player.nest, `${said}: he lies in what caught him`).toBeGreaterThan(0); expect(r.stone, said).toBeLessThanOrEqual(3); const to = r.ready.to; expect(Math.hypot(r.s.player.p.x - to.x, r.s.player.p.z - to.z), said).toBeLessThan(1); } });
    expect(tried).toBeGreaterThanOrEqual(l!.leaps.length);
  });
  it('is still offered at the very edge: every brink lies in its zone', () => {
    const out: string[] = []; for (const [id, l] of Object.entries(LEVELS)) { if (!l!.leaps.length) continue; const w = bare(l!).world; l!.leaps.forEach((q, n) => { const b = brink((x, z, y) => w.ground(x, z, y), q), { c, h } = q.zone; if (b && (Math.abs(b.p.x - c.x) > h.x + 0.01 || Math.abs(b.p.z - c.z) > h.z + 0.01)) out.push(`${id} ${n}`); }); }
    expect(out).toEqual([]);
  });
  it('is not offered to one who looks away, and he does not dive backwards', () => { const r = leap(LEVELS.wood!, 0, 0.4, true)!; expect(r.ready).toBeNull(); expect(r.dived).toBe(false); });
  it('of two leaps takes the one he faces', () => {
    const z = { c: { x: 0, y: 1, z: 0 }, h: { x: 2, y: 2, z: 2 } }, a = { zone: z, to: { x: 9, y: -9, z: 0 } }, b = { zone: z, to: { x: -9, y: -9, z: 0 } }, p = { x: 0, y: 0, z: 0 };
    expect(faith([a, b], p, { x: -1, z: 0 })).toBe(b); expect(faith([a, b], p, { x: 1, z: 0 })).toBe(a); expect(outward({ ...a, by: p })).toBe(p);
  });
  it('shows the far side of a gap where he in truth comes down', () => {
    const s = bare(LEVELS.limbo!), b = new Bot(s, EXPERT, 1); const at: { was: V3 | null; aim: V3 | null } = { was: null, aim: null }; let seen = 0; const off: number[] = [];
    while (!s.done && s.time < 240) { if (s.cutscene) { s.endCutscene(); continue; } at.was = across(s); for (const e of s.step(b.think())) { if (e.t === 'leap') at.aim = at.was; if (e.t === 'land' && at.aim) { seen++; off.push(Math.hypot(e.p.x - at.aim.x, e.p.z - at.aim.z)); at.aim = null; } } }
    expect(seen).toBeGreaterThan(4); expect(off.sort((x, y) => x - y)[Math.floor(off.length / 2)]).toBeLessThan(1);
  });
});
