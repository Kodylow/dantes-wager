import { nearest, ROOM } from '../../src/render/props/heresy/room.ts';
import { rng } from '../../src/sim/math.ts';
import { ledger } from '../../src/render/props/heresy/geo.ts';
import { describe, expect, it } from 'vitest';
import heresy from '../../src/levels/heresy.ts';
import { Bot, EXPERT, play } from '../../src/bot/bot.ts';
import { Sim } from '../../src/sim/sim.ts';
import { NO_INPUT, type Level, type RoutePoint } from '../../src/sim/types.ts';
import { at } from '../../src/levels/kit.ts';
import { CHEST, CRYPTS } from '../../src/levels/heresy/court.ts';

const run = (l: Level, seed: number, limit = 420) => play(new Sim(l, seed), EXPERT, seed, limit);
const outward = heresy.winds.filter(w => w.strength <= 12), inward = heresy.winds.filter(w => w.strength > 12);

describe('the burning tombs', () => {
  it('is finished by the bot on 20 seeds', () => { for (let s = 1; s <= 20; s++) { const r = run(heresy, s); expect(r.ok, JSON.stringify(r)).toBe(true); } }, 60000);
  it('needs the outward breath: over the fire, take one away and its gap cannot be crossed', () => {
    const [first, ...rest] = outward, low = (l: Level) => { // jump from the brink as the breath comes; how far down does it take you?
      const s = new Sim(l, 1); s.step(NO_INPUT); s.endCutscene(); while (!s.blowing(first)) s.step(NO_INPUT); s.player.p = at(-6, 3, -106.5); s.enemies = []; let y = 3;
      for (let i = 0; i < 150; i++) { s.step({ ...NO_INPUT, mz: -1, sprint: true, jump: i % 10 === 5 && s.player.p.z < -106.8 }); y = Math.min(y, s.player.p.y); } return y;
    };
    expect(low(heresy)).toBeGreaterThan(2); expect(low({ ...heresy, winds: heresy.winds.filter(x => x !== first) })).toBeLessThan(-2); // the first is taught over a pit you climb out of
    for (const w of rest) { const r = run({ ...heresy, winds: heresy.winds.filter(x => x !== w) }, 1); expect(r.ok, JSON.stringify(w)).toBe(false); }
  }, 60000);
  it('turns the rule on its head: a leap against the inward breath falls short', () => {
    const [first, ...rest] = inward, held = (w: typeof first) => ({ ...heresy, winds: heresy.winds.map(x => x === w ? { ...x, on: x.period } : x) });
    expect(run(held(first), 1).states.climb).toBeGreaterThan(run(heresy, 1).states.climb + 0.8); // taught over a pit you climb out of
    for (const w of rest) { const r = run(held(w), 1); expect(r.ok, JSON.stringify(w)).toBe(false); }
  }, 60000);
  it('lets the climb to the great lid be made, and the message be given', () => {
    const i = heresy.route.findLastIndex(w => w.mode === 'interact' && w.p.z === -291), up: RoutePoint[] = [{ p: at(-26.5, 15.5, -304.5), mode: 'climb' }, { p: at(-17, 21, -304.5), mode: 'climb' }, { p: at(-10, 21, -304.5), mode: 'interact' }, { p: at(-10, 2, -262), mode: 'leap' }];
    const route = [...heresy.route.slice(0, i + 1), ...up, ...heresy.route.slice(i + 1)], sim = new Sim({ ...heresy, route }, 1), r = play(sim, EXPERT, 1, 420);
    expect(r.ok, JSON.stringify(r)).toBe(true); expect(sim.seenScenes.has('heresy.guido')).toBe(true);
  }, 30000);
  const until = (scene: string) => { const s = new Sim(heresy, 1), b = new Bot(s, EXPERT, 1); while (!s.seenScenes.has(scene) && s.time < 400) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); } return s; };
  const walk = (s: Sim, mx: number, mz: number, secs: number, stop: () => boolean) => { for (let i = 0; i < secs * 60 && !stop(); i++) { if (s.cutscene) s.endCutscene(); s.step({ ...NO_INPUT, mx, mz, sprint: true }); } };
  it('does not leave a hound shut in between the tombs of the court', () => {
    const s = new Sim(heresy, 1), b = s.enemies.find(e => e.id === 'b2')!, P = s.player; for (const e of s.enemies) if (e !== b) e.state = 'dead';
    // Where one was thrown once: a tomb before it, a taller one behind, and the wall. It paced there, and the gate stayed shut.
    P.p = { x: -80.35, y: -1, z: -250 }; b.p = { x: -83.35, y: -1, z: -250.7 }; b.state = 'chase'; b.seen = 1; let out = false;
    for (let i = 0; i < 60 * 15 && !out; i++) { if (s.cutscene) { s.endCutscene(); continue; } P.hp = 100; P.p = { x: -80.35, y: -1, z: -250 }; s.step({ ...NO_INPUT }); out = b.p.x > -82.5; } expect(out, JSON.stringify({ ...b, spawn: 0 })).toBe(true);
  });
  it('does not let anyone walk out on Farinata: there is no road yet', () => { const s = until('heresy.farinata'); s.player.p = at(-30, 2, -282); walk(s, -1, 0, 3, () => s.player.p.x < -33); expect(s.player.p.x).toBeGreaterThan(-33); });
  it('opens the way left once he has finished', () => { const s = until('heresy.cavalcante'), was = s.deaths; s.player.p = at(-30, 2, -282); walk(s, -1, 0, 9, () => s.player.p.x < -37 && s.player.state === 'ground'); expect(s.player.p.x).toBeLessThan(-37); expect(s.deaths).toBe(was); });
  it('lets you climb back from the crag', () => { for (const [x, y, z] of [[-252.5, -3, -281], [-261, -6.5, -277], [-269, -9.5, -280]]) { const s = new Sim(heresy, 1); s.endCutscene(); s.player.p = at(x, y, z); walk(s, 1, 0, 20, () => s.player.p.y >= 1 && s.player.state === 'ground'); expect(s.player.p.y).toBeGreaterThanOrEqual(1); } });
  it('answers each answer', () => { for (const [option, trigger] of [['proud', 'proud'], ['all', 'all']]) { const s = until('heresy.farinata'); s.choices['heresy.farinata'] = option; s.step(NO_INPUT); s.step(NO_INPUT); expect(s.fired.has(trigger), trigger).toBe(true); } });
  it('closes the portal on whoever stops, and on nobody who runs', () => {
    const s = new Sim(heresy, 1), b = new Bot(s, EXPERT, 1); let lead = Infinity;
    while (!s.fired.has('portal') && s.time < 400) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); const c = s.chases[0]; if (c.on) lead = Math.min(lead, c.u - c.s); }
    expect(s.fired.has('portal')).toBe(true); expect(s.deaths).toBe(0); expect(lead).toBeLessThan(9); // close enough to feel
    const t = new Sim(heresy, 1), d = new Bot(t, EXPERT, 1); while (!t.chases[0].on && t.time < 400) { if (t.cutscene) t.endCutscene(); else t.step(d.think()); }
    for (let i = 0; i < 600 && !t.deaths; i++) t.step(NO_INPUT); expect(t.deaths).toBe(1); expect(t.cause).toBe('caught');
  }, 30000);
  it('burns, goes out, then breathes: each breath begins as the fire before it dies', () => {
    for (const [x, z] of [[-2, -182], [8, -217]]) {
      const s = new Sim(heresy, 1), h = s.hazards.find(q => Math.abs(q.hazard.zone.c.x - x) < 1 && Math.abs(q.hazard.zone.c.z - z) < 1.5)!, w = heresy.winds.find(q => q.zone.c.y > 15 && Math.hypot(q.zone.c.x - x, q.zone.c.z - z) < 9)!;
      s.endCutscene(); let was = h.phase, burning = 0, both = 0; const waits: number[] = []; let out = -1;
      for (let i = 0; i < 1200; i++) { if (s.cutscene) s.endCutscene(); s.step(NO_INPUT); if (h.phase === 'on') { burning++; if (s.blowing(w)) both++; } if (was === 'on' && h.phase !== 'on') out = s.time; if (out >= 0 && s.blowing(w)) { waits.push(s.time - out); out = -1; } was = h.phase; }
      expect(burning).toBeGreaterThan(100); expect(both).toBe(0); expect(waits.length).toBeGreaterThan(2); for (const q of waits) { expect(q).toBeGreaterThan(0.6); expect(q).toBeLessThan(1.2); }
    }
  });
  it('plays in time: run in behind the fire and it never touches you, run in on it and it does', () => {
    const R = heresy.route.filter(w => w.p.x > 5 && w.p.x < 62.5 && w.p.z > -204 && w.p.z < -195), left: number[] = [];
    for (let q = 0; q < 16; q++) {
      const s = new Sim(heresy, 1); s.step(NO_INPUT); s.endCutscene(); s.enemies = []; s.player.p = at(-1, 16, -198); for (let i = 0; i < q * 18; i++) { if (s.cutscene) s.endCutscene(); s.step(NO_INPUT); }
      let low = 100; for (let i = 0, k = 0; i < 900 && k < R.length && !s.deaths; i++) { const w = R[k].p, x = w.x - s.player.p.x, z = w.z - s.player.p.z, l = Math.hypot(x, z); if (l < 1.2 && s.player.state === 'ground') { k++; continue; } s.step({ ...NO_INPUT, mx: x / l, mz: z / l, sprint: true }); low = Math.min(low, s.player.hp); }
      left.push(s.deaths ? 0 : low);
    }
    expect(left.filter(h => h === 100).length, left.join(' ')).toBeGreaterThanOrEqual(8); expect(left.filter(h => h === 0).length, left.join(' ')).toBeGreaterThanOrEqual(2);
  });
  it('makes the two rows cost whoever ignores them, and the loft give its light back in the middle of the floor', () => {
    const R = heresy.route.filter(w => w.p.x > 5 && w.p.x < 52 && w.p.z <= -205.9 && w.p.z >= -214.1); expect(R.length).toBe(6);
    for (let q = 0; q < 8; q++) {
      const s = new Sim(heresy, 1); s.step(NO_INPUT); s.endCutscene(); s.enemies = []; s.player.p = at(61, 19.5, -206); const row = s.movers.find(m => m.id === 'row')!; row.on = true; for (let i = 0; i < 288 * 2; i++) { if (s.cutscene) s.endCutscene(); s.step(NO_INPUT); } for (let i = 0; i < q * 36; i++) { if (s.cutscene) s.endCutscene(); s.step(NO_INPUT); }
      for (let i = 0, k = 0; i < 900 && k < R.length && !s.deaths; i++) { const w = R[k].p, x = w.x - s.player.p.x, z = w.z - s.player.p.z, l = Math.hypot(x, z); if (l < 0.8 && s.player.state === 'ground') { k++; continue; } s.step({ ...NO_INPUT, mx: x / l, mz: z / l, sprint: true }); }
      expect(s.deaths ? 0 : s.player.hp, `start ${q}`).toBeLessThan(70);
    }
    const s = new Sim(heresy, 1), b = new Bot(s, EXPERT, 1); while (!s.fired.has('loft') && s.time < 400) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); } s.step(NO_INPUT); expect(s.checkpoint.x).toBeGreaterThan(62);
  });
  const named = ['frederick', 'cardinal', 'nameless'];
  it('needs all three stones: with one unread there is no road out of the field', () => {
    for (const id of named) { const triggers = heresy.triggers.map(t => ({ ...t, actions: t.actions.filter(a => !(a.do === 'switch' && a.id === 'lid-' + id)) })), r = run({ ...heresy, triggers }, 1, 500); expect(r.ok, id).toBe(false); expect(r.why).not.toBe('finished'); }
  }, 60000);
  it('lets the stones be read in any order', () => {
    // The route visits them one after another; swap whole visits and it still ends.
    const R = heresy.route, at0 = (f: (w: RoutePoint) => boolean) => R.findIndex(f), a = at0(w => w.p.x === -74 && w.p.z === -247.6), b = at0(w => w.p.x === -63.8), c = at0(w => w.p.x === -92 && w.p.z === -262), d = at0(w => w.p.x === -87.6);
    expect(a > 0 && b > a && c > b && d > c).toBe(true); const [F, N, C] = [R.slice(a, b), R.slice(b, c), R.slice(c, d)], hub: RoutePoint = { p: at(-87, 3, -246.6), mode: 'run' }, west: RoutePoint = { p: at(-90, 3, -262), mode: 'run' };
    for (const order of [[N, F, C], [C, N, F], [N, C, F]]) { const r = run({ ...heresy, route: [...R.slice(0, a), ...order.flatMap(v => [hub, ...v]), hub, west, ...R.slice(d)] }, 2, 600); expect(r.ok, JSON.stringify(r)).toBe(true); }
  }, 60000);
  it('has eight open tombs in the emperor’s court, each with room for a man to climb out, and lets no fall into the pit kill', () => {
    const s = new Sim(heresy, 1); expect(CRYPTS.length).toBe(8);
    for (const c of CRYPTS) {
      expect(s.world.ground(c.c.x, c.c.z, c.c.y + 2, 0)!.y, c.id).toBeCloseTo(c.c.y + CHEST.h); expect(s.world.ground(c.out.x, c.out.z, c.c.y + 2, 0.4)!.y, c.id).toBeCloseTo(c.c.y);
      const p = { ...c.out }; s.world.push(p, 0.5, 1.8, 0.1); expect(Math.hypot(p.x - c.out.x, p.z - c.out.z), c.id).toBeLessThan(0.01);
      if (c.rim) expect(s.world.ground(c.rim.x, c.rim.z, c.rim.y + 0.3, 0)!.y, `above ${c.id}`).toBeCloseTo(c.rim.y, 0);
    }
    s.step(NO_INPUT); s.endCutscene(); s.enemies = []; s.player.p = at(-74, 3, -248.2); walk(s, 0, -1, 3, () => s.player.p.y < -0.9 && s.player.state === 'ground'); expect(s.player.p.y).toBeCloseTo(-1); expect(s.player.hp).toBe(100);
  });
  it('lets nobody leap from the first row past the loft: until it is empty, one lid of the way back is down', () => {
    const tops = heresy.solids.filter(q => q.id !== heresy.movers.find(m => m.id === 'row')!.solid && q.c.y + q.h.y > 15 && q.c.y + q.h.y < 22 && q.c.z < -190 && q.c.z > -225 && q.c.x > -25 && !q.id.startsWith('grave')), key = (x: number, z: number) => tops.find(q => Math.abs(q.c.x - x) < 0.5 && Math.abs(q.c.z - z) < 1.5)!;
    const from = [key(-2, -197.5)], goal = key(-11.5, -217), last = key(8, -217); expect(from[0] && goal && last).toBeTruthy();
    for (const a of from) for (const b of tops) if (!from.includes(b) && Math.hypot(Math.max(0, Math.abs(a.c.x - b.c.x) - a.h.x - b.h.x), Math.max(0, Math.abs(a.c.z - b.c.z) - a.h.z - b.h.z)) < 9) from.push(b);
    expect(from.includes(goal)).toBe(false); expect(from.includes(last)).toBe(false);
  });
  it('raises the emperor’s lid only when his dead are shut in, and wakes them on the rim as well as in the pit', () => {
    expect(heresy.triggers.filter(t => t.actions.some(a => a.do === 'switch' && a.id === 'lid-frederick')).map(t => t.id)).toEqual(['crown-out']);
    const s = new Sim(heresy, 1), b = new Bot(s, EXPERT, 1); while (!s.fired.has('frederick') && s.time < 400) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); } if (s.cutscene) s.endCutscene(); s.player.p = at(-92, 3, -250); for (let i = 0; i < 30; i++) { if (s.cutscene) s.endCutscene(); s.step(NO_INPUT); } expect(s.fired.has('crown')).toBe(true);
  });
  it('drops whoever trusts a dark lid, and sense is no help there', () => {
    const s = new Sim(heresy, 1), b = new Bot(s, EXPERT, 1); while (!s.fired.has('sight') && s.time < 400) { if (s.cutscene) s.endCutscene(); else s.step(b.think()); } expect(s.fired.has('sight')).toBe(true);
    s.step({ ...NO_INPUT, sense: true }); expect(s.sensing).toBe(false); const was = s.deaths; s.player.p = at(-45, 3.2, -234); for (let i = 0; i < 180 && s.deaths === was; i++) s.step(NO_INPUT); expect(s.deaths).toBe(was + 1);
  }, 30000);
  it('lets nobody through the dark lids by speed: hold sprint down any column, jumping or not', () => {
    for (const x of [-62, -53.5, -45, -36.5]) for (const tap of [0, 1, 7]) for (let k = 0; k < 4; k++) {
      const s = new Sim(heresy, 1), was = s.deaths; s.step(NO_INPUT); s.endCutscene(); s.enemies = []; s.player.p = at(x + (k - 1.5) * 0.6, 3, x === -62 ? -243 : -243.5 + k); let z = -300;
      for (let i = 0; i < 900 && s.deaths === was; i++) { if (s.cutscene) s.endCutscene(); s.step({ ...NO_INPUT, mz: 1, sprint: true, jump: tap > 0 && i % (tap * 2) < tap }); if (s.player.state === 'ground') z = Math.max(z, s.player.p.z); }
      expect(z, `${x} ${tap} ${k}`).toBeLessThan(-199);
    }
  }, 30000);
  it('gives sense back on the road out, whatever was done in the field', () => {
    const s = new Sim(heresy, 1), b = new Bot(s, EXPERT, 1), step = () => { if (s.cutscene) s.endCutscene(); else s.step(b.think()); };
    while (!s.fired.has('cp-field') && s.time < 400) step(); expect(s.can('sense')).toBe(false); while (!s.fired.has('cp-road') && s.time < 500) step(); step(); expect(s.can('sense')).toBe(true);
  }, 30000);
  it('hides the first of them where only the far sight shows the way', () => {
    const i = heresy.route.findIndex(w => w.p.x === -36.5 && w.p.z === -208.5), side: RoutePoint[] = [{ p: at(-36.5, 3.6, -200), mode: 'run' }, { p: at(-27, 3.8, -197), mode: 'interact' }, { p: at(-36.5, 3.6, -200), mode: 'run' }, { p: at(-36.5, 3.5, -208.5), mode: 'run' }];
    const sim = new Sim({ ...heresy, route: [...heresy.route.slice(0, i + 1), ...side, ...heresy.route.slice(i + 1)] }, 1), r = play(sim, EXPERT, 1, 500); expect(r.ok, JSON.stringify(r)).toBe(true); expect(sim.seenScenes.has('heresy.epicurus')).toBe(true);
  }, 30000);
  it('leaves room among the flames for his braziers, his powers and the fire Farinata rises in', () => {
    const lit = Array.from({ length: 1500 }, (_, i) => ({ at: { x: (i % 40) * 3 - 60, y: -12, z: Math.floor(i / 40) * -3 }, f: { power: 0, great: false }, full: 0.9, great: i % 8 === 0, d: 0 }));
    for (const P of [{ x: 0, y: 2, z: -50 }, { x: -60, y: -12, z: 0 }]) { nearest(lit, P); const on = lit.filter(q => q.f.power > 0); expect(on.length).toBeGreaterThan(80); expect(on.reduce((n, q) => n + (q.f.great ? 4 : 1), 0)).toBeLessThanOrEqual(ROOM); }
  });
});
describe('a slab broken into plates', () => {
  it('has its top where he stands, keeps within its edges, and leaves no hole a foot could go through', () => {
    for (let k = 0; k < 40; k++) {
      const w = 2 + (k % 8) * 1.4, d = 2 + (k % 5) * 2.1, h = 0.4, g = ledger(w, h, d, rng(k * 31 + 1)), p = g.getAttribute('position'), n = g.getAttribute('normal'), ix = g.index!; let flat = 0, low = 0;
      for (let i = 0; i < p.count; i++) { expect(p.getY(i)).toBeLessThanOrEqual(h / 2 + 1e-6); expect(Math.abs(p.getX(i))).toBeLessThanOrEqual(w / 2 + 1e-4); expect(Math.abs(p.getZ(i))).toBeLessThanOrEqual(d / 2 + 1e-4); expect(Number.isFinite(n.getX(i) + n.getY(i) + n.getZ(i))).toBe(true); }
      for (let i = 0; i < ix.count; i += 3) { const [a, b, c] = [0, 1, 2].map(q => ix.getX(i + q)); if ([a, b, c].some(q => n.getY(q) < 0.99)) continue; const up = (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a)); expect(up).toBeGreaterThan(-1e-6); flat += up / 2; low = Math.min(low, p.getY(a) - h / 2); }
      expect(flat / (w * d)).toBeGreaterThan(0.72); expect(low).toBeGreaterThan(-0.05);
    }
  });
});
