import { beforeAll, describe, expect, it } from 'vitest';
import type { V3 } from '../../src/sim/types.ts';
import { ARENAS } from '../../src/sim/guardians/arenas.ts';
import { GuardedSim } from '../../src/sim/guardians/index.ts';
import type { CameraHint } from '../../src/sim/guardians/types.ts';
import { GuardianBot } from '../../src/sim/guardians/trial.ts';
import type { Emperor } from '../../src/sim/guardians/emperor.ts';
import { Rail } from '../../src/render/camera.ts';

interface Look { t: number; phase: string; ride: string; step: string; d: V3; shot: NonNullable<CameraHint['shot']> }
const len = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), unit = (a: V3, b: V3) => { const l = len(a, b) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l, z: (b.z - a.z) / l }; };
/** Everything the lens asks for in a whole fight. */
function film(seed: number, skill?: { skill: number; aggression: number }) { const s = new GuardedSim(ARENAS.emperor, seed), g = s.guardians.all[0] as Emperor, b = new GuardianBot(s, skill, seed), out: Look[] = []; while (!s.done && !g.won && s.time < 400) { s.step(b.think()); const c = s.guardians.camera?.shot; if (c && s.time > (out.at(-1)?.t ?? 0)) /* and not while a blow holds the clock */ out.push({ t: s.time, phase: g.phase, ride: g.ride?.id ?? '', step: g.ride ? `${g.ride.id}${g.ride.step}${g.ride.go ? '' : '?'}` : g.phase, d: { ...s.player.p }, shot: c }); } return { out, deaths: s.deaths, won: g.won }; }

describe('the lens on Lucifer', () => {
  let films: ReturnType<typeof film>[] = []; beforeAll(() => { films = [1, 2, 3, 4].map(s => film(s)); films.push(film(5, { skill: 0.45, aggression: 0.6 })); }, 120000);
  const pairs = (f: (a: Look, b: Look) => void) => { for (const { out } of films) for (let i = 1; i < out.length; i++) if (out[i].t - out[i - 1].t < 0.02) f(out[i - 1], out[i]); };
  const from = (l: Look) => ({ x: l.shot.eye.x - l.d.x, y: l.shot.eye.y - l.d.y, z: l.shot.eye.z - l.d.z });
  it('is one take from the leap on to the hand to the crest, and is cut only where the rules set him down elsewhere', () => {
    let whole = 0;
    for (const { out, deaths, won } of films) {
      const seen: string[] = []; expect(won).toBe(true);
      for (let i = 2; i < out.length; i++) {
        const o = out[i - 2], a = out[i - 1], b = out[i]; if (b.t - o.t > 0.04 || a.shot.cut === b.shot.cut) continue; const now = len(a.d, b.d), before = len(o.d, a.d), by = `${a.step} to ${b.step} at ${b.t.toFixed(2)}`;
        // A new number is given where he is moved further than anyone can go in a tick, and in the tick after, when that is drawn. While he is moved the lens goes with him, and there is nothing to be seen of it.
        expect(Math.max(now, before), by).toBeGreaterThan(2); if (now > 2) expect(len(from(a), from(b)), by).toBeLessThan(0.5);
        else if (len(from(a), from(b)) > 0.5) { expect(before, by).toBeGreaterThan(5); if (b.ride || b.phase === 'wound' || b.phase === 'descent') seen.push(b.step); }
      }
      if (!deaths) { whole++; expect(seen).toEqual(['descent']); }
    }
    expect(whole).toBeGreaterThan(0);
  });
  it('never leaps, neither from its place about him nor in what it looks at', () => pairs((a, b) => { if (a.shot.cut !== b.shot.cut) return;
    const p = from(a), q = from(b), u = unit(a.shot.eye, a.shot.at), w = unit(b.shot.eye, b.shot.at), turn = Math.acos(Math.min(1, u.x * w.x + u.y * w.y + u.z * w.z)) * 180 / Math.PI;
    expect(len(p, q), `${b.step} at ${b.t.toFixed(2)}`).toBeLessThan(2.4); expect(turn, `${b.step} at ${b.t.toFixed(2)}`).toBeLessThan(6); }));
  it('has him large enough to read, but for the wides', () => { for (const { out } of films) { const on = out.filter(l => l.ride), small = on.filter(l => 1.8 / (2 * len(l.shot.eye, { ...l.d, y: l.d.y + 1.1 }) * Math.tan(l.shot.fov * Math.PI / 360)) < 0.15); expect(small.length / on.length).toBeLessThan(0.1); } });
  it('never stands so on his side that left and right would change places', () => { for (const { out } of films) for (const [i, l] of out.entries()) if (l.phase === 'descent' && !l.ride && out[i - 2]?.step === 'descent') { const u = unit(l.shot.eye, l.shot.at), h = Math.hypot(u.x, u.z); expect(-u.x / h, l.t.toFixed(2)).toBeGreaterThan(0.5); } });
  it('turns until one of the fallen that gets up near him is in the picture with him', () => {
    let near = 0, met = 0;
    for (const seed of [1, 2, 3]) {
      const s = new GuardedSim(ARENAS.emperor, seed), g = s.guardians.all[0] as Emperor, b = new GuardianBot(s, undefined, seed), r = new Rail(), due = new Map<string, number>(), seen = new Set<string>(); r.cam.aspect = 16 / 9; r.snap(s.player.p, s.player.yaw);
      while (!s.done && !g.won && s.time < 400 && g.phase !== 'beast') {
        s.step(b.think()); r.follow(s, s.player.p, 1 / 60); if (g.phase !== 'eyes' || g.ride) continue; r.cam.updateMatrixWorld();
        const inside = (p: V3) => { const q = r.cam.position.clone().set(p.x, p.y + 1, p.z).project(r.cam); return q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1.1; }, P = g.mine(s.player.p);
        // The first of each volley; it has until a breath after it stands.
        for (const e of g.embers) if (e.up > 0 && e.up < 0.3 && !due.has(e.id) && Math.hypot(e.p.x - P.x, e.p.z - P.z) < 25 && ![...due.values()].some(t => s.time < t + 6)) due.set(e.id, s.time + 1.9);
        for (const e of g.embers) if (due.has(e.id) && s.time < due.get(e.id)! && inside(g.world(e.p)) && inside(s.player.p)) seen.add(e.id);
      }
      near += due.size; met += seen.size;
    }
    expect(near).toBeGreaterThan(2); expect(met).toBe(near);
  }, 60000);
});
