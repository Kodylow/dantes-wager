import type { RouteMode, V3 } from '../../sim/types.ts';
import { at, zone } from '../kit.ts';
import { AXIS, type Plan } from './plan.ts';
const R0 = 62, R1 = 37, LEN = 272;
/** A path wound about the storm's axis. `s` is distance walked; the radius shrinks as the storm draws you in. */
class Rim {
  s = -6; th = 0; r = R0; edge: V3 = at(0, 0, 0); a: V3 = at(0, 0, 0);
  private p: Plan; constructor(p: Plan) { this.p = p; }
  private step(d: number) { this.s += d; this.r = R0 + (R1 - R0) * Math.max(0, this.s) / LEN; this.th += d / this.r; }
  point(y: number, out = 0) { return at(AXIS.x + Math.sin(this.th) * (this.r + out), y, AXIS.z + Math.cos(this.th) * (this.r + out)); }
  get dir() { return at(Math.cos(this.th), 0, -Math.sin(this.th)); }
  get outward() { return at(Math.sin(this.th), 0, Math.cos(this.th)); }
  /** A ledge of the given length. Leaves `edge` at its far end. Returns its centre. */
  ledge(len: number, w: number, y: number, h = 8, o: { climb?: boolean; skin?: string; id?: string } = {}) {
    this.step(len / 2); const c = this.point(y), d = this.dir;
    this.p.k.slab(c.x, y, c.z, w, len, h, { yaw: Math.atan2(d.x, d.z), ...o });
    this.a = at(c.x - d.x * len / 2, y, c.z - d.z * len / 2); this.edge = at(c.x + d.x * len / 2, y, c.z + d.z * len / 2); this.step(len / 2); return c;
  }
  /** A standing stone at the far end, outward side: something that does not move, and a rag that shows the wind. */
  stone(w: number) { const d = this.dir, o = this.outward, k = w / 2 - 0.8; this.p.k.slab(this.edge.x - d.x * 1.5 + o.x * k, this.edge.y + 2.9, this.edge.z - d.z * 1.5 + o.z * k, 1.1, 0.9, 3.4, { id: `menhir${this.n++}`, yaw: Math.atan2(d.x, d.z) }); }
  private n = 0;
  /** Low broken walls along both sides of the last ledge, `w` wide, so a blow or a dodge in a fight does not end in the abyss. */
  parapet(w: number, from: number, to: number) { const d = this.dir, o = this.outward, c = this.along((from + to) / 2); for (const s of [-1, 1]) this.p.k.slab(c.x + o.x * s * (w / 2 - 0.4), c.y + 1.3, c.z + o.z * s * (w / 2 - 0.4), 0.8, to - from, 1.6, { id: `parapet${this.n++}`, yaw: Math.atan2(d.x, d.z), skin: 'masonry' }); }
  gap(g: number) { this.step(g); }
  /** Point `d` metres along from the near end of the last ledge. */
  along(d: number): V3 { const l = Math.hypot(this.edge.x - this.a.x, this.edge.z - this.a.z); return at(this.a.x + (this.edge.x - this.a.x) * d / l, this.a.y, this.a.z + (this.edge.z - this.a.z) * d / l); }
}
const go = (p: Plan, mode: RouteMode, v: V3, r?: number) => p.k.go(mode, v.x, v.y, v.z, r);
/** 3. The precipice. Wait against stone, leap when it blows. Then the winds oppose, and the lull is the way. */
export function rim(p: Plan): V3 {
  const { k, triggers, enemies, winds, leaps } = p, r = new Rim(p); let from: V3, c: V3;
  // Taught safely: whoever misses the first gust lands on a shelf, and the storm throws them up to the far bank.
  r.ledge(12, 9, -23.4, 13, { climb: true }); go(p, 'run', r.along(8)); from = r.edge; r.stone(9);
  triggers.push({ id: 'storm', zone: zone(AXIS.x, -22, AXIS.z + 62.5, 22, 4, 7), actions: [{ do: 'cutscene', id: 'lust-storm' }, { do: 'objective', text: 'Reach the tower at the heart of the storm' }, { do: 'hint', text: 'The gap is too wide. Wait for the gust, then leap with it' }] });
  triggers.push({ id: 'storm-after', after: 'lust-storm', delay: 2.5, actions: [{ do: 'talk', id: 'lust-malefactors' }] });
  r.gap(9.2); c = r.ledge(9, 7, -24, 13); p.gust(from, r.a, { on: 2.4 }); go(p, 'gust', r.along(2)); p.check('cp-rim1', c.x, c.y, c.z);
  const sx = (from.x + r.a.x) / 2, sz = (from.z + r.a.z) / 2, fx = r.a.x - from.x, fz = r.a.z - from.z, fl = Math.hypot(fx, fz);
  k.slab(sx, -31.6, sz, 12, 12, 4, { id: 'shelf', yaw: Math.atan2(fx, fz) }); winds.push({ zone: zone(sx + fx * 0.1, -28.2, sz + fz * 0.1, 12, 7, 12), dir: at(fx / fl * 0.12, 1, fz / fl * 0.12), strength: 28, period: 4.5, on: 2.6, phase: 0 });
  from = r.edge; r.stone(7); r.gap(9.6); c = r.ledge(8, 9, -24.6, 12); p.gust(from, r.a); go(p, 'gust', r.along(2)); go(p, 'run', r.along(6)); p.check('cp-rim2', c.x, c.y, c.z);
  // Secret: a harder gust blows straight out over the abyss, to a spire and the queen who wrote desire into law.
  const o = r.outward, sh = at(c.x + o.x * 16.6, -24.6, c.z + o.z * 16.6), spire = at(c.x + o.x * 21.6, 0, c.z + o.z * 21.6), yaw = Math.atan2(o.x, o.z), home = { ...c };
  k.slab(sh.x, sh.y, sh.z, 5, 5, 9, { id: 'secret-shelf', yaw }); k.slab(spire.x, -8, spire.z, 6, 5, 40, { id: 'spire', climb: true, skin: 'masonry', yaw });
  p.gust(at(c.x + o.x * 4.5, -24.6, c.z + o.z * 4.5), at(sh.x - o.x * 2.5, -24.6, sh.z - o.z * 2.5), { phase: 2.2, on: 1.8, back: 2.3 });
  triggers.push({ id: 'secret', zone: zone(spire.x, -7, spire.z, 3.4, 3, 3.4), interact: 'Look upon the empress', actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'lust-semiramis' }, { do: 'hint', text: 'Jump from the inner edge to dive back' }] });
  leaps.push({ zone: zone(spire.x, -7, spire.z, 9, 3, 9), to: at(home.x - o.x * 2, home.y, home.z - o.z * 2) });
  SECRET.at = at(spire.x, -8, spire.z);
  // A crosswind over a rib of stone: lean into it.
  r.ledge(15, 2, -24.6, 2.5); c = r.along(7.5); winds.push({ zone: zone(c.x, c.y + 3, c.z, 12, 9, 12), dir: r.outward, strength: 7, period: 4, on: 1.8, phase: 1 }); go(p, 'run', r.along(13));
  c = r.ledge(7, 6, -24.6, 10); go(p, 'run', r.along(5)); p.check('cp-rim3', c.x, c.y, c.z, 4, 4, [{ do: 'hint', text: 'Hold to stone while it blows' }]);
  // Hold to stone. The wind rakes this shelf from the side; only the lee of each standing slab is still.
  const lee = 4, bay = 8; for (let i = 0; i < 3; i++) {
    r.ledge(bay, 4.6, -24.6, 9); const g = r.along(3), f = r.outward, d = r.dir; go(p, 'run', r.along(bay - 1.6));
    winds.push({ zone: zone(g.x, g.y + 3, g.z, Math.abs(d.x) * (bay - lee) + Math.abs(f.x) * 6, 9, Math.abs(d.z) * (bay - lee) + Math.abs(f.z) * 6), dir: f, strength: 15, period: 4.2, on: 2, phase: i * 1.4 });
    const w = r.along(bay - 1.6); k.slab(w.x - f.x * 2, w.y + 3.2, w.z - f.z * 2, 0.8, 2.8, 3.6, { id: `menhir-lee${i}`, yaw: Math.atan2(d.x, d.z) });
    if (i < 2) { const v = r.along(3); k.wall(v.x, v.y, v.z, 4.6, 0.6, 0.9, { yaw: Math.atan2(d.x, d.z) }); }
  }
  c = r.along(bay - 1.6); p.check('cp-lee', c.x, c.y, c.z, 2.4, 2.4, [{ do: 'hint', text: 'Now the wind opposes you. Leap in the lull' }]);
  r.ledge(3, 5, -24.6, 9); go(p, 'run', r.along(1.6));
  // Turned on its head: an ordinary leap, but only in still air.
  from = r.edge; r.stone(6); r.gap(5); r.ledge(8, 6, -24.8, 10);
  p.gust(from, r.a, { dir: at(-r.dir.x, 0, -r.dir.z), period: 3.6, on: 1.3 }); go(p, 'run', r.along(3));
  r.ledge(5, 7, -18.2, 17, { climb: true, skin: 'masonry' }); go(p, 'climb', r.along(2)); r.ledge(6, 6, -18.2, 10); go(p, 'run', r.along(3));
  from = r.edge; r.stone(6); r.gap(9.6); c = r.ledge(15, 13, -20.6, 9); p.gust(from, r.a); go(p, 'gust', r.along(3));
  p.check('cp-rim4', c.x, c.y, c.z, 5, 5, [{ do: 'heal' }, { do: 'hint', text: 'It turns your cuts aside. Parry its blow, then answer' }]);
  // The first fight he cannot climb over: one shade, alone, on ground that forgives.
  r.parapet(13, 1, 14); enemies.push({ id: 'rim1', kind: 'umbra', p: at(c.x + r.dir.x * 4, c.y, c.z + r.dir.z * 4), yaw: Math.atan2(r.dir.x, r.dir.z), group: 'rim' });
  go(p, 'fight', r.along(11));
  // Then what the wind itself bears down on him, two and no more, so that he learns their dive before the crown is full of them. And three who come up over the wall behind them.
  { const f = r.dir, o = r.outward, on = (d: number, side: number) => { const q = r.along(d); return at(q.x + o.x * side, q.y, q.z + o.z * side); }, yaw = Math.atan2(f.x, f.z);
    for (const [i, side] of [[1, -3.4], [2, 3.4]] as const) enemies.push({ id: `gale${i}`, kind: 'umbra', p: on(12, side), yaw, group: 'rim-gale', dormant: true, breed: 'carried', rank: 'common' });
    for (const [i, d, side] of [[1, 13.4, -2.6], [2, 13.8, 0.4], [3, 13.4, 3]] as const) enemies.push({ id: `drift${i}`, kind: 'umbra', p: on(d, side), yaw, group: 'rim-pack', dormant: true, rank: 'common' });
    triggers.push({ id: 'gale-in', cleared: 'rim', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'rim-gale' }, { do: 'hint', text: 'The storm throws its dead at you. {parry} them out of the air' }] }, { id: 'pack-in', cleared: 'rim-gale', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'rim-pack' }] }, { id: 'rim-won', cleared: 'rim-pack', actions: [{ do: 'switch', id: 'lift', on: true }, { do: 'hint', text: 'Now the wind rises. {jump} into it and lean to the ledge' }, { do: 'checkpoint' }, { do: 'heal' }] }); const w = on(8, 0); go(p, 'fight', w); k.wait(w.x, w.y, w.z, 'rim-won', 1.6); }
  // "Upward": smooth rock no hand can climb, and a wind that rises.
  r.ledge(5, 6, -20.6, 9); c = r.along(3.2); winds.push({ id: 'lift', off: true, zone: zone(c.x, c.y + 4.9, c.z, 7, 11, 7), dir: at(0, 1, 0), strength: 27, period: 4.5, on: 2.2, phase: 0 }); const foot = r.along(3.6);
  triggers.push({ id: 'up-hint', zone: zone(c.x, c.y + 1, c.z, 6, 3, 6), actions: [{ do: 'hint', text: 'Jump as the wind rises, and lean toward the ledge' }] }); go(p, 'run', foot);
  c = r.ledge(9, 6, -8.6, 22, { skin: 'ice' }); go(p, 'run', r.along(2.5), 1.6); go(p, 'run', r.along(6)); p.check('cp-rim5', c.x, c.y, c.z, 4, 4, [{ do: 'heal' }]);
  // A watcher in the wind: gust to a face, climb it in the breaths between, and come over the lip behind them.
  from = r.edge; r.stone(6); r.gap(9.2); r.ledge(5, 6, -11, 12); p.gust(from, r.a, { phase: 1.5 }); go(p, 'gust', r.along(2), 1.6); c = r.along(4);
  winds.push({ zone: zone(c.x, c.y + 5.5, c.z, 4.5, 7, 4.5), dir: r.outward, strength: 9, period: 4, on: 1.5, phase: 0 });
  r.ledge(4, 11, -2.6, 26, { climb: true, skin: 'masonry' }); r.parapet(11, 0.6, 4); go(p, 'climb', r.along(1.5)); c = r.ledge(14, 11, -2.6, 14); r.parapet(11, 0, 12.6); { const q = r.along(1.8); p.check('cp-watch', q.x, q.y, q.z, 3, 3); }
  enemies.push({ id: 'lone1', kind: 'umbra', p: r.along(7), yaw: Math.atan2(-r.dir.x, -r.dir.z), group: 'lone', patrol: [r.along(4.5), r.along(9.5)] }); { const o = r.outward; for (const [i, d, side] of [[2, 12, -2.2], [3, 11.5, 0.6], [4, 10.5, 3.2]] as const) { const q = r.along(d); enemies.push({ id: `lone${i}`, kind: 'umbra', p: at(q.x + o.x * side, q.y, q.z + o.z * side), yaw: Math.atan2(r.dir.x, r.dir.z), group: 'lone', rank: 'common' }); } } go(p, 'run', r.along(8)); go(p, 'fight', r.along(9));
  // Three in a row, timed so that whoever starts well is carried through without stopping.
  for (let i = 0; i < 3; i++) { from = r.edge; r.stone(i ? 5.5 : 7); r.gap(9.3); c = r.ledge(i < 2 ? 7.5 : 9, 5.5, -5.4 - i * 2.8, 10); p.gust(from, r.a, { phase: 4.5 - i * 1.9 % 4.5, on: 2.1 }); go(p, 'gust', r.along(2)); if (i < 2) go(p, 'run', r.along(4)); }
  p.check('cp-rim6', c.x, c.y, c.z, 4, 4); go(p, 'run', r.along(6)); return r.along(6);
}
export const SECRET = { at: at(0, 0, 0) };
