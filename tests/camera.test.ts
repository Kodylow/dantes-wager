import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type PerspectiveCamera, Vector3 } from 'three/webgpu';
import { LEVELS } from '../src/levels/index.ts';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { Bot, EXPERT } from '../src/bot/bot.ts';
import { Sim, type Enemy } from '../src/sim/sim.ts';
import { HERO } from '../src/sim/combat/moves.ts';
import { angDiff, clamp, DT, rng } from '../src/sim/math.ts';
import { NO_INPUT, type Input, type Level, type Solid, type V3 } from '../src/sim/types.ts';
import { along, cameraOptions, Rail } from '../src/render/camera.ts';
import { ARENAS } from '../src/sim/guardians/arenas.ts';
import { codeName, Controls, DEFAULT_BINDINGS, DEFAULT_OPTIONS, Flick, parseControls, stick } from '../src/ui/input.ts';

/** Independent of the camera's own collision code, so a bug there cannot hide itself. */
const depth = (sim: Sim, p: V3) => Math.min(...sim.level.solids.filter(s => sim.world.present(s.id)).map(a => { const s: Solid = sim.world.solid(a.id) ?? a, dx = p.x - s.c.x, dz = p.z - s.c.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw); return Math.hypot(Math.max(0, Math.abs(dx * c - dz * n) - s.h.x), Math.max(0, Math.abs(p.y - s.c.y) - s.h.y), Math.max(0, Math.abs(dx * n + dz * c) - s.h.z)); }));
interface View { p: V3; yaw: number; pitch: number }
interface Report { frames: number; gap: number; gapAt: string; blocked: number; pops: number; jerk: number; jerkAt: string; turn: number; lost: number; lostAt: string; dt: number; hot: number; hotSeen: number; states: Set<string>; minFov: number; maxFov: number }
/** Plays `sim` and films it the way src/game.ts does, measuring every frame. */
function film(sim: Sim, think: () => Input, o: { rail?: Rail; dt?: number; seconds?: number; look?: (t: number) => [number, number]; view?: (rail: Rail, p: V3, dt: number) => View } = {}): Report {
  const rail = o.rail ?? new Rail(), dt = o.dt ?? DT, r: Report = { frames: 0, gap: 99, gapAt: '', blocked: 0, pops: 0, jerk: 0, jerkAt: '', turn: 0, lost: 0, lostAt: '', dt, hot: 0, hotSeen: 0, states: new Set(), minFov: 99, maxFov: 0 };
  rail.cam.aspect = 16 / 9; rail.cam.updateProjectionMatrix(); rail.snap(sim.player.p, sim.level.yaw);
  let acc = 0, prev = { ...sim.player.p }, hist: View[] = [], cut = false;
  for (let time = 0; time < (o.seconds ?? 240) && !sim.done; time += dt) {
    while (sim.cutscene) sim.endCutscene();
    const l = o.look?.(time) ?? [0, 0]; rail.look(l[0], l[1]); acc += dt;
    while (acc >= DT - 1e-9 && !sim.done) { acc -= DT; prev = { ...sim.player.p }; for (const e of sim.step(think())) { rail.feel(e, sim); if (e.t === 'respawn') { rail.snap(sim.player.p, sim.player.yaw); prev = { ...sim.player.p }; cut = true; } } }
    const k = clamp(acc / DT, 0, 1), P = sim.player.p, p = { x: prev.x + (P.x - prev.x) * k, y: prev.y + (P.y - prev.y) * k, z: prev.z + (P.z - prev.z) * k };
    rail.follow(sim, new Vector3(p.x, p.y, p.z), dt); const cam = rail.cam, v = o.view?.(rail, p, dt) ?? { p: { ...cam.position }, yaw: rail.yaw, pitch: cam.rotation.x };
    if (![v.p.x, v.p.y, v.p.z, cam.rotation.x, cam.rotation.y, cam.fov].every(Number.isFinite)) throw new Error('camera is not finite');
    r.frames++; r.states.add(sim.player.state); r.minFov = Math.min(r.minFov, cam.fov); r.maxFov = Math.max(r.maxFov, cam.fov);
    const gp = depth(sim, v.p); if (gp < r.gap) { r.gap = gp; r.gapAt = `${sim.player.state} t=${time.toFixed(2)} p=${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`; } if (sim.world.ray({ x: p.x, y: p.y + 1.45, z: p.z }, v.p) < 0.999) r.blocked++;
    cam.updateMatrixWorld(); const seen = (x: V3, h: number) => { const n = new Vector3(x.x, x.y + h, x.z).project(cam); return Math.abs(n.x) < 1 && Math.abs(n.y) < 1 && n.z < 1; };
    if (!seen(p, 1.1)) { r.lost++; r.lostAt = `${sim.player.state} t=${time.toFixed(2)} p=${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`; }
    if (sim.inCombat) for (const e of sim.enemies) if ((e.state === 'windup' || e.state === 'strike') && Math.hypot(e.p.x - p.x, e.p.z - p.z) < 7) { r.hot++; if (seen(e.p, 1.2)) r.hotSeen++; }
    if (cut) { hist = []; cut = false; } hist.push(v); if (hist.length > 3) hist.shift();
    if (hist.length === 3) {
      // A pop is a sudden change of camera velocity; steady speed, however fast, is not one.
      const [a, b, c] = hist, j = Math.hypot(c.p.x - 2 * b.p.x + a.p.x, c.p.y - 2 * b.p.y + a.p.y, c.p.z - 2 * b.p.z + a.p.z) / (dt / DT);
      if (j > 0.5) r.pops++; if (j > r.jerk) { r.jerk = j; r.jerkAt = `${sim.player.state} t=${time.toFixed(2)} p=${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)} fade=${rail.fade.toFixed(2)}`; }
      r.turn = Math.max(r.turn, Math.abs(angDiff(c.yaw, b.yaw)) / dt);
    }
  }
  return r;
}
/** `wait` ticks before setting off shift every mover against the player. */
const gym = (seed = 1, o: Parameters<typeof film>[2] = {}, wait = 0) => { const s = new Sim(LEVELS.gym, seed), b = new Bot(s, EXPERT, seed), r = film(s, () => wait-- > 0 ? NO_INPUT : b.think(), o); expect(s.done, 'bot finishes while filmed').toBe(true); return r; };
const POP = 0.14, CLEAR = 0.12;
/** For blind running: the lens must still never touch stone, but for the odd frame a corner may cross the line from lens to head, because the boom hangs from the shoulder. */
const clear = (r: Report) => { const why = JSON.stringify(r); expect(r.gap, why).toBeGreaterThan(CLEAR); expect(r.blocked / r.frames, why).toBeLessThan(0.005); return r; };
const plain = (s: Sim) => (rail: Rail, p: V3): View => { const a = { x: p.x, y: p.y + 1.5, z: p.z }, c = Math.cos(rail.pitch), d = { x: Math.sin(rail.yaw) * c, y: -Math.sin(rail.pitch), z: Math.cos(rail.yaw) * c }, l = 4.5 * s.world.ray(a, { x: a.x + d.x * 4.5, y: a.y + d.y * 4.5, z: a.z + d.z * 4.5 }, 0.15); return { p: { x: a.x + d.x * l, y: a.y + d.y * l, z: a.z + d.z * l }, yaw: rail.yaw, pitch: rail.pitch }; };
const clean = (r: Report) => { const why = JSON.stringify(r); expect(r.gap, why).toBeGreaterThan(CLEAR); expect(r.blocked, why).toBe(0); };
const steady = (r: Report) => { const why = JSON.stringify(r); expect(r.jerk, why).toBeLessThan(POP); expect(r.turn, why).toBeLessThan(2.6); expect(r.lost, why).toBe(0); };

/** Pillars and a tight corridor: the worst place for a boom camera. */
const maze = (): Level => {
  const k = new Kit(); k.slab(0, 0, 0, 60, 60, 1);
  for (let x = -20; x <= 20; x += 5) for (let z = -20; z <= 20; z += 5) k.slab(x + (z % 2 ? 1.5 : 0), 6, z, 1.2, 1.2, 6, { yaw: x * 0.3 + z });
  k.slab(-26, 5, 0, 1, 40, 5); k.slab(-23.6, 5, 0, 1, 40, 5); k.slab(0, 3, 27, 40, 5, 0.5);
  return level(k, { id: 'maze', title: '', canto: '', mood: ASHEN, spawn: at(2.5, 0, 2.5), yaw: 0, triggers: [] });
};
const wander = (seed: number) => { const r = rng(seed); let i = { ...NO_INPUT }, n = 0; return () => { if (n-- <= 0) { const a = r() * 6.283; i = { ...NO_INPUT, mx: Math.sin(a), mz: Math.cos(a), sprint: r() < 0.7 }; n = 20 + r() * 80; } return { ...i, jump: r() < 0.01 }; }; };

describe('camera across the gym', () => {
  it('goes round to the side of him as he runs up a wall and kicks off it, with stone behind him to come down on', () => {
    const k = new Kit(); k.slab(0, 0, 0, 40, 60, 2); k.slab(0, 14, -13, 10, 6, 14); k.slab(0, 9.5, -3.7, 10, 4, 3); const s = new Sim(level(k, { id: 't', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 2), yaw: 0, triggers: [], gifts: { ways: ['leap', 'walls'] } }));
    const rail = new Rail(), P = s.player; let ran = 0, off = false, aside = 0, near = 99, n = 0; const r = film(s, () => { n++; const W = P.air.wall; if (W) ran++; if (P.air.soar === 'kick') off = true; if (off && P.state === 'air') { aside = Math.max(aside, Math.abs(rail.yaw)); near = Math.min(near, rail.cam.position.distanceTo(new Vector3(P.p.x, P.p.y + 1.5, P.p.z))); }
      return { ...NO_INPUT, mz: off ? 1 : -1, sprint: true, jump: W ? ran > 20 && n % 6 < 2 : !off && P.p.z < -5.5 && n % 6 < 2 }; }, { rail, seconds: 4 });
    const why = JSON.stringify({ ...r, ran, off, aside, near }); expect(ran, why).toBeGreaterThan(15); expect(off, why).toBe(true); expect(aside, why).toBeGreaterThan(0.8); expect(near, why).toBeGreaterThan(1.2); expect(r.gap, why).toBeGreaterThan(CLEAR); expect(r.lost, why).toBe(0); expect(r.turn, why).toBeLessThan(2.6);
  });
  it('never clips, pops or loses the player, on 3 seeds', () => { for (let s = 1; s <= 3; s++) { const r = gym(s); clean(r); steady(r); for (const st of ['climb', 'dive', 'move', 'attack']) expect(r.states, 'the run covers it').toContain(st); } });
  it('holds however the rolling weights and lifts happen to be timed', () => { for (let w = 25; w <= 200; w += 25) { const r = gym(1, {}, w); clean(r); steady(r); } }, 30000);
  it('holds at 30, 90 and 144 frames a second', () => { for (const f of [30, 90, 144]) { const r = gym(1, { dt: 1 / f }); clean(r); expect(r.lost, JSON.stringify(r)).toBe(0); expect(r.jerk, JSON.stringify(r)).toBeLessThan(POP * Math.max(1, 60 / f) * 1.2); } });
  it('holds still when frames are of uneven length, as they are on every screen', () => {
    const s = yard([['umbra', 0, -5], ['umbra', 3, -6]], 12), b = new Bot(s, EXPERT, 1), r = new Rail(), f = rng(5); r.cam.aspect = 16 / 9; r.snap(s.player.p, 0); let prev = { ...s.player.p }, acc = 0, lost = 0, was: V3 | null = null, fast = 0;
    for (let i = 0; i < 2000 && !s.done; i++) {
      const dt = [0.0002, 0.004, 0.0167, 0.031][Math.floor(f() * 4)]; acc += dt; while (acc >= DT) { acc -= DT; prev = { ...s.player.p }; for (const e of s.step(b.think())) r.feel(e, s); } const P = s.player.p, k = acc / DT, p = new Vector3(prev.x + (P.x - prev.x) * k, prev.y + (P.y - prev.y) * k, prev.z + (P.z - prev.z) * k);
      r.follow(s, p, dt); r.cam.updateMatrixWorld(); const n = p.clone().setY(p.y + 1.1).project(r.cam); if (Math.abs(n.x) > 1 || Math.abs(n.y) > 1 || n.z > 1) lost++; const c = r.cam.position; if (was) fast = Math.max(fast, Math.hypot(c.x - was.x, c.y - was.y, c.z - was.z) - dt * 26); was = { x: c.x, y: c.y, z: c.z };
    }
    expect(lost).toBe(0); expect(fast).toBeLessThan(0.05);
  });
  it('keeps whoever is about to strike in view', () => { let hot = 0, seen = 0; for (let s = 1; s <= 5; s++) { const r = gym(s); hot += r.hot; seen += r.hotSeen; } expect(hot).toBeGreaterThan(100); expect(seen / hot).toBeGreaterThan(0.95); });
  it('opens the lens for speed and the dive, and not with reduced motion', () => {
    const a = gym(); expect(a.maxFov - a.minFov).toBeGreaterThan(14);
    const rail = new Rail(); rail.opts.reducedMotion = true; const b = gym(1, { rail }); expect(b.maxFov - b.minFov).toBeLessThan(0.01); clean(b); steady(b);
  });
});
/** A walled yard with pillars in it, and foes who come at once. */
const yard = (foes: ['umbra' | 'brute' | 'hound', number, number][], w = 9): Sim => {
  const k = new Kit(); k.slab(0, 0, 0, 40, 40, 1); for (const [x, z, a, b] of [[0, -w, 2 * w, 1], [0, w, 2 * w, 1], [-w, 0, 1, 2 * w], [w, 0, 1, 2 * w]]) k.slab(x, 5, z, a, b, 5); k.slab(-4, 5, -3, 1.2, 1.2, 5); k.slab(4.5, 5, 3, 1.2, 1.2, 5);
  foes.forEach(([kind, x, z], i) => k.enemy(`e${i}`, kind, x, 0, z, 'g', { dormant: true })); k.go('fight', 0, 0, 0);
  const s = new Sim(level(k, { id: 'yard', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, triggers: [{ id: 'go', actions: [{ do: 'spawn', group: 'g' }] }] })); for (const [kind] of foes) s.known.slay(kind); /* ordinary fights: the first of each sort is staged */ return s;
};
/** Share of a foe's silhouette, hood to knee, hidden from the lens by the hero. Both are upright shapes as wide as a cloaked body is. */
function covered(cam: PerspectiveCamera, hero: V3, e: Enemy): number {
  const c = cam.position, big = e.spawn.kind === 'brute', w = big ? 0.7 : e.spawn.kind === 'hound' ? 0.5 : 0.36, top = big ? 2.6 : e.spawn.kind === 'hound' ? 1 : e.state === 'down' ? 0.7 : e.state === 'broken' ? 1.3 : 1.85, low = Math.min(0.5, top * 0.3);
  const dx = e.p.x - c.x, dz = e.p.z - c.z, l = Math.hypot(dx, dz) || 1, rx = -dz / l, rz = dx / l; let hid = 0, n = 0;
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
    const o = ((i + 0.5) / 9 * 2 - 1) * w, y = e.p.y + low + (top - low) * (j + 0.5) / 9, tx = e.p.x + rx * o - c.x, tz = e.p.z + rz * o - c.z, ty = y - c.y, a = tx * tx + tz * tz, u = ((hero.x - c.x) * tx + (hero.z - c.z) * tz) / a;
    n++; if (u <= 0 || u >= 1) continue; const h = c.y + ty * u - hero.y, r = h < 0 || h > 1.85 ? 0 : h > 1.5 ? 0.17 : 0.4; if (Math.hypot(c.x + tx * u - hero.x, c.z + tz * u - hero.z) < r) hid++;
  }
  return hid / n;
}
describe('camera in fights', () => {
  it('sees the blow land: the hero does not stand in front of the foe he strikes, however the player had been looking', () => {
    const PACKS: Parameters<typeof yard>[0][] = [[['umbra', 0, -5]], [['umbra', -3, -5], ['umbra', 3, -5], ['hound', 0, 6]], [['brute', 0, -6], ['umbra', 5, -4]], [['brute', 1, -5]]], hid: number[] = [], after: number[] = [], heroX: number[] = [];
    for (const p of PACKS) for (let seed = 1; seed <= 6; seed++) {
      const s = yard(p, 12), b = new Bot(s, EXPERT, seed), r = new Rail(); r.cam.aspect = 16 / 9; r.snap(s.player.p, 0); let last = -99, struck: string | null = null;
      for (let i = 0; i < 2400 && !s.done && (i < 200 || s.inCombat); i++) {
        let hit: string | null = null; for (const e of s.step(b.think())) { r.feel(e, s); if (e.t === 'respawn') r.snap(s.player.p, s.player.yaw); if ((e.t === 'hit' || e.t === 'kill') && s.player.act && e.move && e.move in HERO) hit = e.target; }
        // Like a person, he looks straight at the nearest foe until he is upon it: the worst line there is.
        const P = s.player.p, [n] = s.enemies.filter(e => e.state !== 'dead' && e.state !== 'dormant').sort((a, c) => Math.hypot(a.p.x - P.x, a.p.z - P.z) - Math.hypot(c.p.x - P.x, c.p.z - P.z));
        if (n && Math.hypot(n.p.x - P.x, n.p.z - P.z) > 3.2) { const o = angDiff(Math.atan2(P.x - n.p.x, P.z - n.p.z), r.yaw); if (Math.abs(o) > 0.12) r.look(-Math.sign(o) * Math.min(Math.abs(o), 3 * DT), 0); }
        r.follow(s, new Vector3(P.x, P.y, P.z), DT); r.cam.updateMatrixWorld();
        if (hit) { const e = s.enemies.find(o => o.id === hit)!; if (i - last > 50) hid.push(covered(r.cam, P, e)); last = i; struck = hit; heroX.push(new Vector3(P.x, P.y + 1.1, P.z).project(r.cam).x); } else if (struck && i - last < 30) after.push(covered(r.cam, P, s.enemies.find(o => o.id === struck)!));
      }
    }
    const at = (a: number[], q: number) => a.sort((x, y) => x - y)[Math.floor((a.length - 1) * q)]; expect(hid.length).toBeGreaterThan(50); expect(at(hid, 0.5)).toBeLessThan(0.25); expect(at(hid, 0.75)).toBeLessThan(0.45); expect(at(after, 0.75)).toBeLessThan(0.25); expect(at(heroX, 0.5)).toBeLessThan(-0.2);
  }, 30000);
  /** The bot fights with a foe fixed whenever there is one to fix. */
  const duel = (s: Sim, seed: number) => { const b = new Bot(s, EXPERT, seed); let n = 0; return () => { const i = b.think(), P = s.player; n++; return { ...i, lock: !P.lock && s.inCombat && n % 20 < 3, swap: P.lock && n % 170 === 0 ? 1 : 0 }; }; };
  const PACKS: Parameters<typeof yard>[0][] = [[['umbra', 0, -5]], [['umbra', -3, -5], ['umbra', 3, -5], ['hound', 0, 6]], [['brute', 0, -6], ['umbra', 5, -4]]];
  it('holds a fixed foe and the hero together, off centre, and is as steady as ever', () => {
    let locked = 0, seen = 0, aside = 0, finishes = 0;
    for (const pack of PACKS) for (let seed = 1; seed <= 2; seed++) {
      const s = yard(pack), rail = new Rail(); let since = 0, was: string | null = null;
      const r = film(s, duel(s, seed), { rail, seconds: 45, view: (q, p) => {
        const L = s.player.lock; since = L === was ? since + 1 : 0; was = L; if (s.player.state === 'finish') finishes++;
        if (L && since > 45 && s.player.state !== 'finish') { const e = s.enemies.find(o => o.id === L)!, d = Math.hypot(e.p.x - p.x, e.p.z - p.z); q.cam.updateMatrixWorld(); const n = new Vector3(e.p.x, e.p.y + 1, e.p.z).project(q.cam), h = new Vector3(p.x, p.y + 1.1, p.z).project(q.cam); if (d > 1) { locked++; if (Math.abs(n.x) < 0.9 && Math.abs(n.y) < 1 && n.z < 1) seen++; if (n.x - h.x > 0.12) aside++; } }
        return { p: { ...q.cam.position }, yaw: q.yaw, pitch: q.cam.rotation.x };
      } });
      const why = JSON.stringify(r); clean(r); expect(r.lost, why).toBe(0); expect(r.jerk, why).toBeLessThan(POP); expect(r.turn, why).toBeLessThan(4);
    }
    expect(locked).toBeGreaterThan(600); expect(finishes).toBeGreaterThan(60); expect(seen / locked).toBeGreaterThan(0.97); expect(aside / locked).toBeGreaterThan(0.8);
  }, 40000);
  it('cannot lose the hero, whatever course the fight takes', () => {
    for (const pack of PACKS) for (let seed = 1; seed <= 30; seed++) { const s = yard(pack), r = film(s, duel(s, seed), { rail: new Rail(), seconds: 45 }), why = `${PACKS.indexOf(pack)} ${seed} ${JSON.stringify(r)}`; expect(r.lost, why).toBe(0); expect(r.pops, why).toBe(0); expect(r.blocked, why).toBe(0); expect(r.gap, why).toBeGreaterThan(CLEAR); }
  }, 60000);
  it('pushes in for a finisher and comes back, even against a wall', () => {
    for (const w of [9, 3.4]) { const s = yard([['umbra', 0, -2]], w), rail = new Rail(); let shut = 99, n = 0; const r = film(s, () => { n++; if (n === 30) s.fight.shatter(s.enemies[0]); return { ...NO_INPUT, look: rail.yaw, attack: n > 34 && n < 38 }; }, { rail, seconds: 9 /* a long finisher takes nearly five */, view: q => { if (s.player.state === 'finish') shut = Math.min(shut, q.cam.fov); return { p: { ...q.cam.position }, yaw: q.yaw, pitch: 0 }; } }); clean(r); steady(r); expect(r.states).toContain('finish'); expect(shut).toBeLessThan(52); expect(rail.cam.fov).toBeGreaterThan(60); }
  });
  it('feels each blow as large as it is, along its line, and nothing at all for a miss', () => {
    const s = yard([['umbra', 0, -2]]), rail = new Rail(), p = s.player.p, hit = (move: 'light1' | 'heavy' | 'gathered', o = {}) => rail.feel({ t: 'hit', p, target: 'e0', heavy: false, move, n: 0, ...o }, s), a = hit('light1'), b = hit('heavy'), c = hit('gathered');
    expect(a).toBeGreaterThan(0.05); expect(a).toBeLessThan(0.2); expect(b).toBeGreaterThan(a * 2); expect(c).toBeGreaterThan(b); expect(rail.feel({ t: 'swing', p, move: 'heavy' }, s)).toBe(0); expect(rail.feel({ t: 'guardbreak', p }, s)).toBeGreaterThan(b); expect(rail.feel({ t: 'hit', p: { x: 40, y: 0, z: 0 }, target: 'e0', heavy: true, move: 'gathered', n: 0 }, s)).toBe(0);
    const right = along('right', 0), left = along('left', 0); expect(right.x).toBeGreaterThan(0.9); expect(left.x).toBeLessThan(-0.9); expect(along('thrust', 0).z).toBeCloseTo(-1);
  });
});
describe('camera among pillars', () => {
  it('stays out of the stone while running blind, and pops far less than a plain ray', () => {
    let ours = 0, ray = 0; for (let s = 1; s <= 4; s++) { ours += clear(film(new Sim(maze(), s), wander(s), { seconds: 40 })).pops; const q = new Sim(maze(), s); ray += film(q, wander(s), { seconds: 40, view: plain(q) }).pops; }
    expect(ray).toBeGreaterThan(40); expect(ours, `${ours} against ${ray}`).toBeLessThan(ray / 4);
  }, 30000);
  it('stays out of the stone while the view is thrown about', () => { for (let s = 1; s <= 4; s++) { const r = rng(s + 50); let v: [number, number] = [0, 0]; clear(film(new Sim(maze(), s), wander(s), { seconds: 40, look: () => { if (r() < 0.05) v = [(r() - 0.5) * 0.3, (r() - 0.5) * 0.12]; return v; } })); } }, 30000);
});
describe('the test itself', () => {
  it('catches a camera with a plain ray and no smoothing', () => {
    const s = new Sim(maze(), 1), r = film(s, wander(1), { seconds: 20, view: plain(s) });
    expect(r.jerk).toBeGreaterThan(POP * 3);
  });
  it('catches a camera that ignores walls', () => { const s = new Sim(maze(), 1), r = film(s, wander(1), { seconds: 20, view: (rail, p) => ({ p: { x: p.x + Math.sin(rail.yaw) * 4.5, y: p.y + 2, z: p.z + Math.cos(rail.yaw) * 4.5 }, yaw: 0, pitch: 0 }) }); expect(r.gap).toBeLessThan(CLEAR); expect(r.blocked).toBeGreaterThan(0); });
});
describe('camera with guardians', () => {
  /** Plays an arena and hands over every frame. */
  const face = (kind: keyof typeof ARENAS, each: (s: Sim, rail: Rail, frame: number) => boolean | void, rail = new Rail()) => {
    const s = new Sim(ARENAS[kind], 1), b = new Bot(s, EXPERT, 1); rail.cam.aspect = 16 / 9; rail.cam.updateProjectionMatrix(); rail.snap(s.player.p, s.level.yaw);
    for (let n = 0; n < 60 * 400 && !s.done; n++) { if (s.cutscene) { s.endCutscene(); continue; } for (const e of s.step(b.think())) if (e.t === 'respawn') rail.snap(s.player.p, s.player.yaw); rail.follow(s, new Vector3(s.player.p.x, s.player.p.y, s.player.p.z), DT); rail.cam.updateMatrixWorld(); if (each(s, rail, n)) return s; } return s;
  };
  const turn = (rail = new Rail()) => {
    const seen: { roll: number; asked: number; p: V3; eye: number; mid: Vector3; ahead: Vector3 }[] = [];
    face('lucifer', (s, r) => { const h = s.guardians.camera; if (h?.roll === undefined) return seen.length > 0; const p = s.player.p; seen.push({ roll: r.cam.rotation.z, asked: h.roll, p: { ...p }, eye: r.cam.position.distanceTo(new Vector3(p.x, p.y + 0.95, p.z)), mid: new Vector3(p.x, p.y + 0.95, p.z).project(r.cam), ahead: r.cam.getWorldDirection(new Vector3()) }); }, rail);
    const at = seen.findIndex((x, i) => i > 0 && Math.hypot(x.p.x - seen[i - 1].p.x, x.p.y - seen[i - 1].p.y, x.p.z - seen[i - 1].p.z) > 4); expect(at).toBeGreaterThan(60); return { seen, a: seen[at - 1], b: seen[at] };
  };
  it("rolls half over for Lucifer's turn, and the change of place cannot be seen", () => {
    const { seen, a, b } = turn(); for (const x of seen) expect(Math.abs(x.roll - x.asked)).toBeLessThan(0.02);
    expect(a.roll).toBeGreaterThan(3.1); expect(Math.abs(b.roll)).toBeLessThan(0.02);
    // Both pictures look level and square into the wall, from as far off, with the body's middle in the same place.
    expect(Math.abs(a.ahead.y)).toBeLessThan(0.02); expect(Math.abs(b.ahead.y)).toBeLessThan(0.02); expect(Math.abs(a.eye - b.eye), `${a.eye} ${b.eye}`).toBeLessThan(0.25); expect(Math.hypot(a.mid.x - b.mid.x, a.mid.y - b.mid.y)).toBeLessThan(0.05); expect(Math.hypot(b.mid.x, b.mid.y)).toBeLessThan(0.05);
  });
  it('keeps the horizon level through the turn with reduced motion', () => { const r = new Rail(); r.opts.reducedMotion = true; for (const x of turn(r).seen) expect(Math.abs(x.roll)).toBeLessThan(1e-6); });
  it('draws back when asked, lifts, and comes home when it is over', () => {
    let far = 0, asked = 0, after = 0; const rail = new Rail(), s = face('cerberus', (s, r) => { const p = s.player.p, d = r.cam.position.distanceTo(new Vector3(p.x, p.y + 1.45, p.z)), h = s.guardians.camera; if (h?.dist) { asked = Math.max(asked, h.dist); far = Math.max(far, d); } }, rail);
    expect(s.done).toBe(true); expect(asked).toBeGreaterThan(7); expect(far).toBeGreaterThan(asked - 0.6); expect(far).toBeLessThan(asked + 2);
    s.player.vel = { x: 0, y: 0, z: 0 }; s.guardians.all.length = 0; for (let i = 0; i < 180; i++) rail.follow(s, new Vector3(s.player.p.x, s.player.p.y, s.player.p.z), DT); after = rail.cam.position.distanceTo(new Vector3(s.player.p.x, s.player.p.y + 1.45, s.player.p.z)); expect(after).toBeLessThan(5.5);
  });
  it('finds room to see the whole world turn, when it is the world that turns', () => {
    const k = new Kit(); k.slab(0, 0, 0, 14, 8, 1, { yaw: 0 }); k.slab(0, 60, -12, 60, 16, 90, { yaw: 0 }); k.slab(-9, 3, 0, 4, 8, 6); const z = { c: at(0, 1, 0), h: at(4, 2, 4) };
    const l = { ...level(k, { id: 'w', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 1.4, triggers: [] }), guardians: [{ kind: 'lucifer' as const, id: 'l', clock: { still: 9, opening: 2, wind: 2 }, gusts: [], turn: { zone: z, to: at(0, 0, 0), yaw: 0, world: true as const, seconds: 7, dist: 45 }, end: { c: at(0, -99, 0), h: at(1, 1, 1) } }] };
    const s = new Sim(l), rail = new Rail(); rail.snap(s.player.p, 1.4); let far = 0, z1 = 0, last = 0, jerk = 0, was = 0; for (let i = 0; i < 60 * 9; i++) { s.step({ ...NO_INPUT, interact: i > 20 && i < 26 }); rail.follow(s, new Vector3(s.player.p.x, s.player.p.y, s.player.p.z), DT); const d = rail.cam.position.length(); if (i > 25) jerk = Math.max(jerk, Math.abs(d - last - was)); was = d - last; last = d; if (d > far) { far = d; z1 = rail.cam.position.z; } }
    expect(far).toBeGreaterThan(40); expect(z1).toBeGreaterThan(35); expect(last).toBeLessThan(6); expect(jerk).toBeLessThan(0.1);
  });
  it('never puts the lens inside a guardian', () => { for (const k of ['cerberus', 'minotaur'] as const) { let inside = 0, n = 0; face(k, (s, r) => { const c = r.cam.position; n++; for (const g of s.guardians.all) for (const b of g.solids) if (s.world.present(b.id)) { const dx = c.x - b.c.x, dz = c.z - b.c.z, q = Math.cos(b.yaw), w = Math.sin(b.yaw); if (Math.abs(dx * q - dz * w) < b.h.x && Math.abs(c.y - b.c.y) < b.h.y && Math.abs(dx * w + dz * q) < b.h.z) { inside++; break; } } }); expect(inside / n, `${k}: ${inside} of ${n}`).toBeLessThan(0.002); } }, 30000);
});
describe('camera manners', () => {
  const flat = () => { const k = new Kit(); k.slab(0, 0, 0, 400, 400, 1); return new Sim(level(k, { id: 'f', title: '', canto: '', mood: ASHEN, spawn: at(0, 0, 0), yaw: 0, triggers: [] })); };
  const run = (look?: (t: number) => [number, number], seconds = 4) => { const rail = new Rail(); film(flat(), () => ({ ...NO_INPUT, mx: 1, sprint: true }), { rail, look, seconds }); return Math.abs(angDiff(rail.yaw, -Math.PI / 2)); };
  it('swings behind a sprinting player', () => expect(run()).toBeLessThan(0.1));
  it('leaves the view alone while the player steers it', () => expect(run(t => [Math.floor(t * 60) % 2 ? 0.002 : -0.002, 0])).toBeGreaterThan(1.4));
  /** He sets off ahead, turns right, turns about and stops, with the hand off the view or on it. */
  const lap = (rail: Rail, look = 0) => { const s = flat(), out: { t: number; roll: number; pitch: number; dist: number }[] = []; rail.cam.aspect = 16 / 9; rail.snap(s.player.p, 0); for (let i = 0; i < 420; i++) { const t = i * DT; s.step({ ...NO_INPUT, mx: t >= 2 && t < 3 ? 1 : 0, mz: t >= 0.5 && t < 2 ? -1 : t >= 3 && t < 4 ? 1 : 0, sprint: true }); rail.look(look || 1e-6, 0); rail.follow(s, new Vector3().copy(s.player.p as Vector3), DT); const c = rail.cam.rotation, P = s.player.p; out.push({ t, roll: c.z, pitch: c.x, dist: Math.hypot(rail.cam.position.x - P.x, rail.cam.position.z - P.z) }); } return out; };
  it('has weight: thrown back as he sets off, leaning into a turn, past level once as he stops, and then still', () => {
    const r = lap(new Rail()), at0 = r[20], most = (a: number, b: number, f: (x: typeof at0) => number) => Math.max(...r.filter(x => x.t >= a && x.t < b).map(f));
    expect(most(0.5, 1, x => x.pitch - at0.pitch)).toBeGreaterThan(0.008); expect(most(0.5, 1, x => x.dist - at0.dist)).toBeGreaterThan(0.12); expect(most(2, 2.8, x => -x.roll)).toBeGreaterThan(0.03); expect(most(0, 7, x => Math.abs(x.roll))).toBeLessThan(0.06); expect(most(4, 5, x => at0.pitch - x.pitch)).toBeGreaterThan(0.008);
    const last = r[r.length - 1]; expect(Math.abs(last.roll)).toBeLessThan(0.001); expect(Math.abs(last.pitch - at0.pitch)).toBeLessThan(0.002);
  });
  it('takes the hand at once and never leans for it, and has no weight at all with reduced motion', () => {
    const s = flat(), rail = new Rail(); rail.snap(s.player.p, 0); for (let i = 0; i < 90; i++) { const y = rail.cam.rotation.y; rail.look(0.03, 0); rail.follow(s, new Vector3().copy(s.player.p as Vector3), DT); if (i) expect(Math.abs(angDiff(rail.cam.rotation.y, y))).toBeCloseTo(0.03, 5); expect(Math.abs(rail.cam.rotation.z)).toBeLessThan(1e-6); }
    const calm = new Rail(); calm.opts.reducedMotion = true; for (const x of lap(calm)) expect(Math.abs(x.roll)).toBeLessThan(1e-9);
  });
  it('says when the picture was cut, and only then', () => {
    const s = flat(), rail = new Rail(), p = new Vector3(), step = () => { rail.follow(s, p, DT); return rail.jumped; }; rail.snap(p, 0); expect(step()).toBe(true); expect(step()).toBe(false); const a = { dur: 5, from: at(0, 2, 0), to: at(3, 2, 0), look: at(0, 1, -5) }, b = { ...a, from: at(9, 2, 4) };
    rail.shot(a, 0); expect(rail.jumped).toBe(true); rail.shot(a, 0.1); expect(rail.jumped).toBe(false); rail.shot(b, 0); expect(rail.jumped).toBe(true); rail.snap(p, 0); expect(step()).toBe(true); expect(step()).toBe(false);
  });
  it('shakes away from the blow, then settles', () => {
    const s = flat(), rail = new Rail(), p = new Vector3(0, 0, 0), go = (n: number) => { for (let i = 0; i < n; i++) rail.follow(s, p, DT); }; rail.snap(p, 0); go(60); const y0 = rail.cam.rotation.y;
    rail.kick(0.6, { x: 1, y: 0, z: 0 }); go(4); const right = rail.cam.rotation.y - y0; expect(right).toBeLessThan(-0.004); go(90); expect(Math.abs(rail.cam.rotation.y - y0)).toBeLessThan(0.001);
    rail.kick(0.6, { x: -1, y: 0, z: 0 }); go(4); expect(rail.cam.rotation.y - y0).toBeGreaterThan(0.004);
    go(90); rail.opts.reducedMotion = true; rail.kick(1, { x: 1, y: 0, z: 0 }); go(4); expect(Math.abs(rail.cam.rotation.y - y0)).toBeLessThan(1e-6);
  });
  it('starts and ends a cutscene move where the author said, within a breath', () => { const r = new Rail(), s = { dur: 5, from: at(0, 2, 0), to: at(3, 2, 0), look: at(0, 1, -5) }; r.shot(s, 0); expect(r.cam.position.distanceTo(new Vector3(0, 2, 0))).toBeLessThan(0.05); r.shot(s, 1); expect(r.cam.position.distanceTo(new Vector3(3, 2, 0))).toBeLessThan(0.05); });
  it('survives corrupt saved options', () => { expect(cameraOptions({ fov: 'x', shake: 9, reducedMotion: 1 })).toEqual({ reducedMotion: false, fov: 62, shake: 1, autoAlign: true }); expect(cameraOptions(null, true).reducedMotion).toBe(true); });
});

describe('controls', () => {
  let win: EventTarget, doc: EventTarget & { pointerLockElement: unknown; hidden: boolean }, store: Map<string, string>, pads: unknown[];
  const el = {} as HTMLElement, fire = (type: string, o: object, t: EventTarget = win) => t.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), o)), key = (type: string, code: string, o = {}) => fire(type, { code, ...o });
  beforeEach(() => {
    win = new EventTarget(); doc = Object.assign(new EventTarget(), { pointerLockElement: el, hidden: false }); store = new Map(); pads = [];
    vi.stubGlobal('addEventListener', win.addEventListener.bind(win)); vi.stubGlobal('document', doc); vi.stubGlobal('navigator', { getGamepads: () => pads }); vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) }); vi.stubGlobal('requestAnimationFrame', () => 0);
  });
  afterEach(() => { vi.unstubAllGlobals(); });
  const F = 1 / 144;
  it('accepts another pause or map tap on the first frame back from a menu', () => {
    const c = new Controls(el);
    let pauses = 0, maps = 0;
    c.onPause = () => { pauses++; }; c.onMap = () => { maps++; };
    for (const code of ['KeyP', 'KeyM']) for (let i = 0; i < 2; i++) {
      key('keydown', code); c.read(0, DT); c.read(0, DT);
      key('keyup', code); c.release();
    }
    expect([pauses, maps]).toEqual([2, 2]);
  });
  it('turns keys into world directions', () => { const c = new Controls(el); key('keydown', 'KeyW'); const a = c.read(0, DT), b = c.read(Math.PI / 2, DT); expect(a.mz).toBeCloseTo(-1); expect(b.mx).toBeCloseTo(-1); key('keydown', 'KeyD'); const d = c.read(0, DT); expect(Math.hypot(d.mx, d.mz)).toBeCloseTo(1); });
  it('keeps a tap that falls between frames for a whole tick, then lets go', () => { const c = new Controls(el); key('keydown', 'Space'); key('keyup', 'Space'); let held = 0; for (let i = 0; i < 20; i++) if (c.read(0, F).jump) held++; expect(held * F).toBeGreaterThanOrEqual(DT); expect(held).toBeLessThan(6); });
  it('shows a gap when a key is released and pressed again within one frame', () => { const c = new Controls(el); key('keydown', 'KeyJ'); expect(c.read(0, DT).attack).toBe(true); key('keyup', 'KeyJ'); key('keydown', 'KeyJ'); const s = [0, 1, 2, 3].map(() => c.read(0, DT).attack); expect(s[0]).toBe(false); expect(s.at(-1)).toBe(true); });
  it('does not repeat on key repeat, and lets go on blur and when Command is released', () => { const c = new Controls(el); key('keydown', 'KeyW'); c.read(0, DT); fire('blur', {}); key('keydown', 'KeyW', { repeat: true }); expect(c.read(0, DT).mz).toBeCloseTo(0); key('keydown', 'KeyW'); c.read(0, DT); key('keyup', 'MetaLeft', { key: 'Meta' }); expect(c.read(0, DT).mz).toBeCloseTo(0); });
  it('scales and inverts look, and ignores the mouse in scenes', () => {
    const c = new Controls(el); c.read(0, DT); const go = () => { c.lookX = c.lookY = 0; fire('mousemove', { movementX: 100, movementY: 50 }); return [c.lookX, c.lookY]; }; const [x, y] = go(); expect(x).toBeGreaterThan(0); expect(y).toBeGreaterThan(0);
    c.setOptions({ mouseSensitivity: 2, invertY: true }); const [x2, y2] = go(); expect(x2).toBeCloseTo(2 * x); expect(y2).toBeCloseTo(-2 * y); expect(c.skip).toBe(false); expect(go()).toEqual([0, 0]);
  });
  it('rebinds, takes the key from its old action, and remembers', () => {
    const c = new Controls(el); c.bind('jump', 'KeyE'); expect(c.bindings.interact).not.toContain('KeyE'); const d = new Controls(el); key('keydown', 'KeyE'); const i = d.read(0, DT); expect(i.jump).toBe(true); expect(i.interact).toBe(false); d.reset(); expect(d.bindings).toEqual(DEFAULT_BINDINGS);
  });
  it('listens for the next press, and Escape cancels', async () => { const c = new Controls(el); let p = c.listen(); key('keydown', 'KeyZ'); expect(await p).toBe('KeyZ'); p = c.listen(); key('keydown', 'Escape'); expect(await p).toBeNull(); p = c.listen(); fire('mousedown', { button: 3 }); expect(await p).toBe('Mouse3'); });
  it('reads a gamepad, and skipping a scene does not also dodge', () => {
    const c = new Controls(el), b = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), g = { connected: true, timestamp: 1, axes: [0.05, -1, 0.5, 0], buttons: b }; pads = [g];
    let i = c.read(0, DT); expect(i.mz).toBeCloseTo(-1); expect(c.lookX).toBeGreaterThan(0); expect(c.device).toBe('pad'); expect(c.label('interact')).toBe('Y');
    b[1] = { pressed: true, value: 1 }; expect(c.skip).toBe(true); i = c.read(0, DT); expect(i.dodge).toBe(false); b[1] = { pressed: false, value: 0 }; c.read(0, DT); b[1] = { pressed: true, value: 1 }; expect(c.read(0, DT).dodge).toBe(true);
  });
  it('moves a scene on with Enter or a leap, knows how long it is held, and does not leap when the scene is over', () => {
    const c = new Controls(el); key('keydown', 'Space'); expect(c.skip).toBe(true); expect(c.sure).toBe(false); expect(c.passing()).toBe(true); c.skip = false; expect(c.skip).toBe(false); expect(c.read(0, DT).jump).toBe(false); expect(c.passing(true)).toBe(false); key('keyup', 'Space'); expect(c.passing()).toBe(false);
    key('keydown', 'Enter'); expect(c.skip).toBe(true); expect(c.sure).toBe(true); expect(c.passing(true)).toBe(true); fire('blur', {}); expect(c.passing()).toBe(false); key('keydown', 'Space'); expect(c.read(0, DT).jump).toBe(true);
  });
  it('moves a scene on with a click, or any button of the pad that does something, and gives none of them to play', () => {
    const c = new Controls(el); fire('mousedown', { button: 0 }); expect(c.next()).toBe(false); fire('mouseup', { button: 0 }); expect(c.skip).toBe(false); // in play it is a blow, and only when the mouse is taken
    fire('mousedown', { button: 0 }); expect(c.skip).toBe(true); expect(c.passing()).toBe(true); c.skip = false; fire('mouseup', { button: 0 }); expect(c.passing()).toBe(false); expect(c.read(0, DT).attack).toBe(false);
    for (const n of [0, 1, 2, 3]) { const p = new Controls(el), b = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })); pads = [{ connected: true, timestamp: 1, axes: [0, 0, 0, 0], buttons: b }]; expect(p.skip).toBe(false); b[n] = { pressed: true, value: 1 }; expect(p.skip, `${n}`).toBe(true); expect(p.device).toBe('pad'); const i = p.read(0, DT); expect([i.jump, i.dodge, i.attack, i.interact]).toEqual([false, false, false, false]); pads = []; }
  });
  it('moves the words said over play on with the skip key alone', () => { const c = new Controls(el); key('keydown', 'Space'); c.read(0, DT); expect(c.next()).toBe(false); key('keydown', 'Enter'); expect(c.next()).toBe(true); expect(c.next()).toBe(false); });
  it('survives anything in storage', () => {
    for (const t of [null, '', '{', '[]', '7', '{"bindings":7,"options":[]}', '{"bindings":{"jump":[1,{},"<b>"]},"options":{"mouseSensitivity":"9","deadzone":null}}']) expect(parseControls(t)).toEqual({ bindings: DEFAULT_BINDINGS, options: DEFAULT_OPTIONS });
    expect(parseControls('{"options":{"mouseSensitivity":99}}').options.mouseSensitivity).toBe(4); store.set('inferno.controls', '{"__proto__":{"x":1}}'); expect(() => new Controls(el)).not.toThrow(); vi.stubGlobal('localStorage', { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } }); expect(() => new Controls(el).setOptions({ invertX: true })).not.toThrow();
  });
  it('gives new actions their keys without taking any the player uses, and binds no pad button twice', () => {
    const pads = Object.entries(DEFAULT_BINDINGS).filter(([a]) => a !== 'skip').flatMap(([, c]) => c); expect(new Set(pads).size).toBe(pads.length);
    const { heavy: _h, lock: _l, hand: _t, judge: _j, arm: _a, armBack: _b, ask1: _1, ask2: _2, ask3: _3, ask4: _4, ...was } = structuredClone(DEFAULT_BINDINGS), old = { ...was, forward: ['KeyW', 'ArrowUp', 'Pad12'], back: ['KeyS', 'ArrowDown', 'Pad13'], left: ['KeyA', 'ArrowLeft', 'Pad14'], right: ['KeyD', 'ArrowRight', 'Pad15'], sense: ['KeyQ', 'Pad6'], sprint: ['ShiftLeft', 'ShiftRight', 'Pad5', 'Pad7', 'Pad10'] }; // as it was first saved
    expect(parseControls(JSON.stringify({ v: 1, bindings: old })).bindings).toEqual(DEFAULT_BINDINGS);
    const mine = parseControls(JSON.stringify({ v: 1, bindings: { ...old, sprint: ['ShiftLeft', 'Pad7'], jump: ['KeyF', 'KeyU', 'Pad0'], interact: ['KeyR', 'Pad11'] } })).bindings;
    expect(mine.sprint).toEqual(['ShiftLeft', 'Pad7']); expect(mine.jump).toContain('KeyF'); expect(mine.heavy).toEqual(['KeyT', 'Pad8']); expect(mine.lock).toContain('Mouse1'); expect(mine.lock).not.toContain('Pad11');
    const kept = parseControls(JSON.stringify({ v: 1, bindings: { ...DEFAULT_BINDINGS, heavy: ['KeyG'], lock: [] } })).bindings; expect(kept.heavy).toEqual(['KeyG']); expect(kept.lock).toEqual([]);
  });
  it('gives the hand the key the sight had, but only where the player had left it alone', () => {
    const { hand: _h, judge: _j, arm: _a, armBack: _b, ask1: _1, ask2: _2, ask3: _3, ask4: _4, ...now } = structuredClone(DEFAULT_BINDINGS), old = { ...now, sprint: ['ShiftLeft', 'ShiftRight', 'Pad5', 'Pad10'], sense: ['KeyQ', 'Pad6'], forward: ['KeyW', 'Pad12'], back: ['KeyS', 'Pad13'], left: ['KeyA', 'Pad14'], right: ['KeyD', 'Pad15'] }, read = (o: object) => parseControls(JSON.stringify({ v: 1, bindings: { ...old, ...o } })).bindings;
    const a = read({}); expect(a.hand).toEqual(DEFAULT_BINDINGS.hand); expect(a.sense).toEqual(['KeyV', 'Pad10']); expect(a.sprint).not.toContain('Pad10'); expect(a.forward).toEqual(['KeyW']); expect(a.ask1).toEqual(['Digit1', 'Pad12']);
    const b = read({ sense: ['KeyG', 'Pad6'], jump: ['KeyQ', 'Pad0'], dodge: ['KeyV', 'Pad1'] }); expect(b.sense).toEqual(['KeyG', 'Pad10']); expect(b.jump).toContain('KeyQ'); expect(b.hand).toEqual(['KeyI', 'Pad6']);
    const c = read({ sense: ['KeyQ', 'Pad8'], forward: ['KeyT', 'Pad13'], jump: ['KeyV', 'Digit1', 'Pad0'] }); expect(c.sense).toEqual(['KeyG', 'Pad8']); expect(c.forward).toEqual(['KeyT', 'Pad13']); expect(c.ask1).not.toContain('Digit1'); expect(c.arm).toEqual(['KeyX', 'Wheel1']);
    for (const m of [a, b, c]) { const all = Object.entries(m).filter(([k]) => k !== 'skip').flatMap(([k, v]) => v.map(x => [x, k])); for (const [x, k] of all) if (!['forward', 'back'].includes(k)) expect(all.filter(([y]) => y === x).map(q => q[1]), x).toEqual([k]); }
  });
  it('sends the hand, the prayers and the next weapon', () => { const c = new Controls(el); expect(c.read(0, DT).ask).toBeUndefined(); key('keydown', 'KeyQ'); key('keydown', 'Digit3'); key('keydown', 'KeyX'); const i = c.read(0, DT); expect(i.hand).toBe(true); expect(i.ask).toBe(3); expect(i.arm).toBe(true); expect(i.sense).toBe(false); });
  it('keeps a held stick going the way it was pushed while the view comes round by itself, and takes a new push from the picture', () => {
    const c = new Controls(el); key('keydown', 'KeyW'); let yaw = 0, turned = 0, i = c.read(yaw, DT, DT, turned); for (let n = 0; n < 30; n++) { yaw += 0.5 / 30; turned += 0.5 / 30; i = c.read(yaw, DT, DT, turned); } expect(Math.abs(i.mx)).toBeLessThan(0.12);
    yaw += 0.6; i = c.read(yaw, DT, DT, turned); expect(Math.abs(Math.atan2(-i.mx, -i.mz) - 0.6), 'his own turning is followed at once').toBeLessThan(0.12);
    key('keyup', 'KeyW'); c.read(yaw, DT, DT, turned); c.read(yaw, DT, DT, turned); key('keydown', 'KeyW'); i = c.read(yaw, DT, DT, turned); expect(Math.atan2(-i.mx, -i.mz)).toBeCloseTo(yaw, 3);
  });
  it('tells a flick from a slow turn, and asks for a new one each time', () => {
    const f = new Flick(); expect(f.stick(0.5)).toBe(0); expect(f.stick(0.9)).toBe(1); expect(f.stick(1)).toBe(0); expect(f.stick(0)).toBe(0); expect(f.stick(-1)).toBe(-1);
    let n = 0; for (let i = 0; i < 120; i++) n += Math.abs(f.hand(0.012, DT)); expect(n).toBe(0); for (let i = 0; i < 30; i++) f.hand(0, DT); for (let i = 0; i < 12; i++) n += f.hand(-0.07, DT); expect(n).toBe(-1);
  });
  it('holds a chosen swap until the game has taken it, and only while a foe is fixed', () => {
    const c = new Controls(el); c.read(0, DT); fire('mousemove', { movementX: 200, movementY: 0 }); expect(c.read(0, DT).swap).toBe(0); for (let i = 0; i < 30; i++) c.read(0, DT);
    c.fixed = true; fire('mousemove', { movementX: 200, movementY: 0 }); expect(c.read(0, DT).swap).toBe(1); expect(c.read(0, DT).swap).toBe(1); c.swap = 0; expect(c.read(0, DT).swap).toBe(0);
    key('keydown', 'KeyF'); expect(c.read(0, DT).heavy).toBe(true); key('keydown', 'KeyR'); expect(c.read(0, DT).lock).toBe(true);
  });
  it('does not lose a tap in slow motion', () => { const c = new Controls(el); key('keydown', 'Space'); key('keyup', 'Space'); let game = 0; for (let i = 0; i < 60; i++) if (c.read(0, DT * 0.2, DT).jump) game += DT * 0.2; expect(game).toBeGreaterThanOrEqual(DT); });
  it('names codes and shapes the stick', () => { expect(codeName('KeyE')).toBe('E'); expect(codeName('ShiftLeft')).toBe('Left Shift'); expect(codeName('Pad7')).toBe('RT'); expect(stick(0.1, 0, 0.14)).toEqual([0, 0]); expect(stick(1, 0, 0.14)[0]).toBe(1); });
});
describe('a crowd', () => {
  /** The bot wades in, filmed; every frame with four or more upon him is given to `see`. */
  const wade = (seed: number, see: (s: Sim, r: Rail, P: Vector3) => void, on: (e: ReturnType<Sim['step']>[number], s: Sim, r: Rail) => void = () => {}) => {
    const s = new Sim(LEVELS.slaughter, seed), b = new Bot(s, EXPERT, seed), r = new Rail(); r.cam.aspect = 16 / 9; r.cam.updateProjectionMatrix(); r.snap(s.player.p, s.level.yaw); let n = 0;
    for (let i = 0; i < 60 * 45 && !s.done; i++) {
      while (s.cutscene) s.endCutscene(); for (const e of s.step(b.think())) { r.feel(e, s); on(e, s, r); if (e.t === 'respawn') r.snap(s.player.p, s.player.yaw); }
      const p = s.player.p; r.follow(s, new Vector3(p.x, p.y, p.z), DT); r.cam.updateMatrixWorld(); if (s.fight.many() >= 4) { n++; see(s, r, new Vector3(p.x, p.y, p.z)); }
    }
    expect(n).toBeGreaterThan(300);
  };
  it('never lets a foe stand between the lens and the hero, keeps him in the picture and off its middle', () => {
    let bare = 0, between = 0, lost = 0, frames = 0; const feet: number[] = [];
    for (const seed of [1, 2]) wade(seed, (s, r, p) => {
      frames++; const c = r.cam.position, dx = p.x - c.x, dz = p.z - c.z, l = Math.hypot(dx, dz), a = p.clone().setY(p.y + 1.1).project(r.cam); if (Math.abs(a.x) > 1 || Math.abs(a.y) > 1) lost++; feet.push(p.clone().project(r.cam).y);
      for (const e of s.enemies) { if (e.state === 'dead' || e.state === 'dormant') continue; const x = e.p.x - c.x, z = e.p.z - c.z, t = (x * dx + z * dz) / l, off = Math.abs(x * dz - z * dx) / l; if (t > 0 && t < l - 0.8 && off < 0.4) { between++; if (r.veil(e.p.x, e.p.z) < 0.6) bare++; } }
    });
    expect(between).toBeGreaterThan(0); expect(bare).toBe(0); expect(lost / frames).toBeLessThan(0.005); expect(feet.sort((a, b) => a - b)[feet.length >> 1]).toBeLessThan(-0.5);
  });
  it('never looks out of a pier that stands, or through it', () => {
    let worst = 9, seen = 0; const o = new Sim(LEVELS.slaughter, 1).horde.piers; expect(o.length).toBe(4); for (const q of o) for (let a = 0; a < 6.28; a += 0.4) for (const d of [1, 2, 3]) {
      const s = new Sim(LEVELS.slaughter, 1), r = new Rail(), p = new Vector3(q.c.x - Math.sin(a) * d, 0, q.c.z - Math.cos(a) * d); while (s.cutscene) s.endCutscene(); if (s.world.blocked(p.x, 0.05, p.z, 0.4, 1.7)) continue; s.player.p = { x: p.x, y: 0, z: p.z };
      r.snap(s.player.p, a); for (let i = 0; i < 40; i++) r.follow(s, p, DT); const c = r.cam.position; for (let k = 0; k <= 20; k++) { const x = c.x + (p.x - c.x) * k / 20 - q.c.x, z = c.z + (p.z - c.z) * k / 20 - q.c.z; worst = Math.min(worst, Math.hypot(x, z)); } seen++;
    } expect(seen).toBeGreaterThan(80); expect(worst).toBeGreaterThan(0.4);
  });
  it('never puts the lens into the fire over a bowl', () => {
    let worst = 9; for (const q of LEVELS.slaughter.springs!) if (q.kind === 'fire' && q.p) for (let a = 0; a < 6.28; a += 0.4) for (const d of [1.8, 2.6]) {
      const s = new Sim(LEVELS.slaughter, 1), r = new Rail(), f = q.p, p = new Vector3(f.x - Math.sin(a) * d, 0, f.z - Math.cos(a) * d); while (s.cutscene) s.endCutscene(); const g = s.world.ground(p.x, p.z, 3, 0.3); if (!g || s.world.blocked(p.x, g.y + 0.05, p.z, 0.4, 1.7) || Math.abs(p.x) > 14 || Math.abs(p.z) > 14) continue; p.y = g.y; s.player.p = { x: p.x, y: p.y, z: p.z };
      r.snap(s.player.p, a); for (let i = 0; i < 40; i++) r.follow(s, p, DT); const c = r.cam.position; if (c.y > f.y && c.y < f.y + 2.4) worst = Math.min(worst, Math.max(Math.abs(c.x - f.x), Math.abs(c.z - f.z)));
    } expect(worst).toBeGreaterThan(0.8); expect(worst).toBeLessThan(9);
  });
  it('does not fade the hero, nor anyone beyond him', () => {
    const s = new Sim(LEVELS.slaughter, 1), r = new Rail(); r.snap(s.player.p, 0); const p = s.player.p; for (let i = 0; i < 60; i++) r.follow(s, new Vector3(p.x, p.y, p.z), DT); const c = r.cam.position, k = 1.5;
    expect(r.veil(p.x, p.z)).toBe(0); expect(r.veil(p.x + (p.x - c.x) * k, p.z + (p.z - c.z) * k)).toBe(0); expect(r.veil((p.x + c.x) / 2, (p.z + c.z) / 2)).toBeGreaterThan(0.9);
  });
  it('slows for a step of the streak and the last of a fight, not for each death', () => {
    let kills = 0, slow = 0, steps = 0; for (const seed of [1, 2]) wade(seed, () => {}, (e, s, r) => { const v = r.savour(e, s); if (e.t === 'kill') kills++; if (v) slow++; if (e.t === 'streak' && e.n > e.was && e.tier > 0) { steps++; expect(v).not.toBeNull(); } });
    expect(kills).toBeGreaterThan(30); expect(steps).toBeGreaterThan(0); expect(slow / kills).toBeLessThan(0.2);
  });
});
