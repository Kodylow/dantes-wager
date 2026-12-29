import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Vector3 } from 'three/webgpu';
import { LEVELS } from '../src/levels/index.ts';
import { ASHEN, at, Kit, level } from '../src/levels/kit.ts';
import { Bot, EXPERT } from '../src/bot/bot.ts';
import { Sim } from '../src/sim/sim.ts';
import { angDiff, clamp, DT, rng } from '../src/sim/math.ts';
import { NO_INPUT, type Input, type Level, type Solid, type V3 } from '../src/sim/types.ts';
import { cameraOptions, Rail } from '../src/render/camera.ts';
import { ARENAS } from '../src/sim/guardians/arenas.ts';
import { codeName, Controls, DEFAULT_BINDINGS, DEFAULT_OPTIONS, parseControls, stick } from '../src/ui/input.ts';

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
    while (acc >= DT - 1e-9 && !sim.done) { acc -= DT; prev = { ...sim.player.p }; for (const e of sim.step(think())) { if (e.t === 'hit' || e.t === 'strike') rail.kick(0.35); if (e.t === 'hurt') rail.kick(0.6); if (e.t === 'respawn') { rail.snap(sim.player.p, sim.player.yaw); prev = { ...sim.player.p }; cut = true; } } }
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
  it('never clips, pops or loses the player, on 3 seeds', () => { for (let s = 1; s <= 3; s++) { const r = gym(s); clean(r); steady(r); for (const st of ['climb', 'dive', 'move', 'attack']) expect(r.states, 'the run covers it').toContain(st); } });
  it('holds however the rolling weights and lifts happen to be timed', () => { for (let w = 25; w <= 200; w += 25) { const r = gym(1, {}, w); clean(r); steady(r); } }, 30000);
  it('holds at 30, 90 and 144 frames a second', () => { for (const f of [30, 90, 144]) { const r = gym(1, { dt: 1 / f }); clean(r); expect(r.lost, JSON.stringify(r)).toBe(0); expect(r.jerk, JSON.stringify(r)).toBeLessThan(POP * Math.max(1, 60 / f) * 1.2); } });
  it('keeps whoever is about to strike in view', () => { let hot = 0, seen = 0; for (let s = 1; s <= 5; s++) { const r = gym(s); hot += r.hot; seen += r.hotSeen; } expect(hot).toBeGreaterThan(100); expect(seen / hot).toBeGreaterThan(0.95); });
  it('opens the lens for speed and the dive, and not with reduced motion', () => {
    const a = gym(); expect(a.maxFov - a.minFov).toBeGreaterThan(14);
    const rail = new Rail(); rail.opts.reducedMotion = true; const b = gym(1, { rail }); expect(b.maxFov - b.minFov).toBeLessThan(0.01); clean(b); steady(b);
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
  it('survives anything in storage', () => {
    for (const t of [null, '', '{', '[]', '7', '{"bindings":7,"options":[]}', '{"bindings":{"jump":[1,{},"<b>"]},"options":{"mouseSensitivity":"9","deadzone":null}}']) expect(parseControls(t)).toEqual({ bindings: DEFAULT_BINDINGS, options: DEFAULT_OPTIONS });
    expect(parseControls('{"options":{"mouseSensitivity":99}}').options.mouseSensitivity).toBe(4); store.set('inferno.controls', '{"__proto__":{"x":1}}'); expect(() => new Controls(el)).not.toThrow(); vi.stubGlobal('localStorage', { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } }); expect(() => new Controls(el).setOptions({ invertX: true })).not.toThrow();
  });
  it('names codes and shapes the stick', () => { expect(codeName('KeyE')).toBe('E'); expect(codeName('ShiftLeft')).toBe('Left Shift'); expect(codeName('Pad7')).toBe('RT'); expect(stick(0.1, 0, 0.14)).toEqual([0, 0]); expect(stick(1, 0, 0.14)[0]).toBe(1); });
});
