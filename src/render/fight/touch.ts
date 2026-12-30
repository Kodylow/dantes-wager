import type { Sim } from '../../sim/sim.ts';
import type { V3 } from '../../sim/types.ts';
import { field } from '../elements/field.ts';
import type { Knock } from '../horde/limp.ts';
import type { Edge } from './path.ts';
import { MARK, type Scuffs } from './scuffs.ts';
import { STEEL, type RGB, type Spray } from './spray.ts';

const UP: V3 = { x: 0, y: 1, z: 0 }, ASH: RGB = [0.1, 0.094, 0.09], WATER: RGB = [0.2, 0.22, 0.25], SNOW: RGB = [0.5, 0.57, 0.68], MUD: RGB = [0.055, 0.045, 0.03], /** Steel torn off by stone. */ SHED: RGB = [2.6, 1.75, 0.85];
/** Where a blade was, and where it last touched. */
interface Was { /** It was held still where it is. */ rest: boolean; e: Edge; at: V3 | null; on: V3; t: number; owed: number; struck: number }
/** Metres a second below which steel rests on stone and does not strike it. */
const BITES = 5;

/**
 * What the world does when something really touches it. Nothing here is told that a blow was struck: it is given where the steel is, where the
 * bodies fell and where the feet came down, and looks what is there: stone, ash or water. Reads only.
 */
export class Touch {
  private sim: Sim; private spray: Spray; private scuffs: Scuffs; private was = new Map<string, Was>(); private feet = new Map<string, { x: number; z: number; far: number; side: number }>(); private spent = 0;
  /** Where steel met stone in this frame, and how hard, 0 to 1. For the ear and the lamp. */ readonly rang: (V3 & { k: number; on: V3 })[] = [];
  constructor(sim: Sim, spray: Spray, scuffs: Scuffs) { this.sim = sim; this.spray = spray; this.scuffs = scuffs; }
  /** Soft ground, where there is any: what it does when it is struck. */ earth: { burst(p: V3, d: V3, speed: number, k: number, spread?: number): void; tear(a: V3, b: V3, wide: number, k: number): void } | null = null;
  begin() { this.rang.length = 0; this.spent = 0; }

  /** A drawn edge, once a frame. `live`: it is being swung. */
  blade(id: string, e: Edge, dt: number, live: boolean) {
    let w = this.was.get(id); if (!w) this.was.set(id, w = { e: [...e] as Edge, at: null, on: UP, t: 0, owed: 0, struck: -9, rest: false }); const o = w.e, now = this.sim.time;
    const far = Math.hypot(e[3] - o[3], e[4] - o[4], e[5] - o[5]), speed = dt > 1e-4 ? far / dt : 0;
    if (!live || speed < BITES || far > 3) { if (!live || dt > 1e-4) { w.at = null; w.e = [...e] as Edge; w.rest = live; } return; }
    const stood = w.rest && !!this.meets(o); w.rest = false;
    // A fast cut goes half a metre between two frames, so it is looked at on the way too.
    const n = Math.min(6, Math.ceil(far / 0.12)); for (let i = 1; i <= n; i++) {
      const k = i / n, q = e.map((v, j) => o[j] + (v - o[j]) * k), hit = this.meets(q as Edge); if (!hit) { w.at = null; continue; }
      const last = w.at && now - w.t < 0.08 && w.on === hit.on ? w.at : null, hard = Math.min(1, speed / 24);
      if (!last) { /* A stroke that loses the wall for an instant and finds it again has not struck twice. */ if ((i > 1 || !stood /* steel that stood in the ground is drawn out of it, not struck on it */) && now - w.struck > 0.2) this.strike(hit.p, hit.on, e, o, hard); w.struck = now; w.owed = 0; }
      else {
        const dx = hit.p.x - last.x, dy = hit.p.y - last.y, dz = hit.p.z - last.z, l = Math.hypot(dx, dy, dz); if (l < 0.04) continue; /* An edge almost level with the floor meets it now here, now two metres off: that is no drag, and leaves no line. */ if (l > far / n * 2 + 0.15) { w.at = null; continue; }
        const d = { x: dx / l, y: dy / l, z: dz / l }; this.score(last, hit.p, d, l, hit.on); w.owed += l * 26; const m = Math.min(8, Math.floor(w.owed)); w.owed -= m;
        if (m && this.bare(hit.p, hit.on)) this.spray.sparks(hit.p, { x: d.x + hit.on.x * 0.5, y: d.y + hit.on.y * 0.5, z: d.z + hit.on.z * 0.5 }, m, 5 + hard * 6, 0.35, 0.42, SHED, this.under(hit.p, hit.on));
        else if (m && this.soil(hit.p, hit.on)) this.earth!.burst(hit.p, { x: d.x * 0.8, y: 0.35, z: d.z * 0.8 }, 1.6 + hard * 2.6, 0.05 + 0.12 * hard, 0.4);
        else if (m) this.spray.puff(hit.p, { x: d.x, y: 0.5, z: d.z }, Math.min(3, m), 1.6 + hard * 2, 0.5, 0.35, 0.8, 0.3, hit.p.y, field.lies(hit.p.x, hit.p.z)?.of === 'snow' ? SNOW : ASH);
      }
      w.at = hit.p; w.on = hit.on; w.t = now;
    }
    w.e = [...e] as Edge;
  }
  /** Where this edge goes into the floor or a wall. */
  private meets(q: Edge): { p: V3; on: V3 } | null {
    const W = this.sim.world, tip = { x: q[3], y: q[4], z: q[5] }, hilt = { x: q[0], y: q[1], z: q[2] }, g = W.ground(tip.x, tip.z, Math.max(tip.y, hilt.y) + 0.1, 0.02);
    if (g && tip.y < g.y + 0.025 && hilt.y > g.y - 0.1) { const k = hilt.y - tip.y > 0.02 ? Math.min(1, Math.max(0, (hilt.y - g.y) / (hilt.y - tip.y))) : 1; return { p: { x: hilt.x + (tip.x - hilt.x) * k, y: g.y, z: hilt.z + (tip.z - hilt.z) * k }, on: UP }; }
    const u = W.ray(hilt, tip); if (u >= 1 || u < 0.03) return null; const at = { x: hilt.x + (tip.x - hilt.x) * u, y: hilt.y + (tip.y - hilt.y) * u, z: hilt.z + (tip.z - hilt.z) * u }, n = this.face(hilt, tip, at); return n && { p: at, on: n };
  }
  private faces = new Map<string, V3>();
  /** Which way the stone at `at` looks: two more rays beside the first. The same face is always the same object, so that a scratch can be followed along it. */
  private face(a: V3, b: V3, at: V3): V3 | null {
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); if (l < 0.12) return null; const sx = -dz / l * 0.12, sz = dx / l * 0.12, more = (s: number) => { const p = { x: a.x + sx * s, y: at.y, z: a.z + sz * s }, q = { x: p.x + dx * 1.6, y: at.y, z: p.z + dz * 1.6 }, u = this.sim.world.ray(p, q); return u < 1 ? { x: p.x + (q.x - p.x) * u, z: p.z + (q.z - p.z) * u } : null; };
    const p = more(-1), q = more(1); let nx = -dx / l, nz = -dz / l; if (p && q) { const x = q.z - p.z, z = p.x - q.x, m = Math.hypot(x, z) || 1, s = x * nx + z * nz > 0 ? 1 : -1; nx = x / m * s; nz = z / m * s; } if (nx * dx + nz * dz > -0.05) return null;
    const c = Math.round(Math.atan2(nz, nx) * 6), id = String(c); let f = this.faces.get(id); if (!f) this.faces.set(id, f = { x: nx, y: 0, z: nz }); return f;
  }
  /** Whether steel would find stone here: not under deep ash or standing water. */
  private bare(p: V3, on: V3) { if (on !== UP) return true; const g = field.lies(p.x, p.z); return !g || g.ash < 0.45 && g.water < 0.4; }
  private soil(p: V3, on: V3) { return on === UP && !!this.earth && field.lies(p.x, p.z)?.of === 'earth'; }
  /** The floor that what flies off here will fall on. */
  private under(p: V3, on: V3) { return on === UP ? p.y : this.sim.world.ground(p.x + on.x * 0.5, p.z + on.z * 0.5, p.y, 0.05)?.y ?? p.y - 1.4; }
  private strike(p: V3, on: V3, e: Edge, o: Edge, hard: number) {
    const v = { x: e[3] - o[3], y: e[4] - o[4], z: e[5] - o[5] }, l = Math.hypot(v.x, v.y, v.z) || 1, into = (v.x * on.x + v.y * on.y + v.z * on.z) * 1.7, d = { x: (v.x - on.x * into) / l, y: (v.y - on.y * into) / l + 0.15, z: (v.z - on.z * into) / l }, S = this.spray, y = this.under(p, on);
    if (this.bare(p, on)) { S.sparks(p, d, Math.round(8 + 18 * hard), 6 + 8 * hard, 0.45, 0.5, SHED, y); S.sparks(p, d, Math.round(4 + 8 * hard), 3 + 4 * hard, 0.8, 0.7, STEEL, y); S.flare(p, 0.16 + 0.16 * hard, 0.05, SHED, 1); S.chips(p, { x: on.x + d.x * 0.4, y: on.y + 0.4, z: on.z + d.z * 0.4 }, Math.round(2 + 5 * hard), 2.5 + 3 * hard, 0.6, y, 0.035); this.rang.push({ ...p, k: hard, on }); }
    else this.throwUp(p, 0.4 + 0.4 * hard, d);
  }
  /** On a thrown stone, which may roll away or break the next moment: a scratch left there would hang in the air. */
  private loose(p: V3) { return this.sim.matter.blocks.some(b => p.y > b.p.y + 0.06 && p.y < b.top + 0.3 && Math.hypot(p.x - b.p.x, p.z - b.p.z) < b.r + 0.3); }
  private score(a: V3, b: V3, d: V3, l: number, on: V3) {
    if (this.loose(b)) return; if (this.soil(b, on)) { this.earth!.tear(a, b, 0.07, 0.9); return; } if (this.bare(b, on)) this.scuffs.put(MARK.score, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }, d.x, d.y, d.z, on.x, on.y, on.z, l * 1.12 + 0.01, 0.045, 50);
    if (on === UP) field.stamp({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, r: 0.09, long: Math.max(1, l * 6), yaw: Math.atan2(d.x, d.z), press: 0.9, ripple: -0.04 });
  }

  /** Water thrown up by whatever strikes a pool. */
  splash(p: V3, k: number, d: V3) { if (this.spent > 60) return; const S = this.spray, n = Math.round(12 * k); this.spent += n; for (let i = 0; i < n; i++) { const a = i / n * 6.283; S.puff({ x: p.x + Math.cos(a) * 0.14 * k, y: p.y + 0.04, z: p.z + Math.sin(a) * 0.14 * k }, { x: Math.cos(a) * 0.5 + d.x * 0.5, y: 1, z: Math.sin(a) * 0.5 + d.z * 0.5 }, 1, 1.6 + 1.5 * k, 0.4, 0.022, 0.4, 0.16, p.y, WATER, 0.05); } }
  /** Ash or water thrown up from where something came down. `k` about 1 for a man's body. */
  private throwUp(p: V3, k: number, d: V3) {
    const g = field.lies(p.x, p.z); if (!g || this.spent > 60) return; if (g.of === 'earth') { this.earth?.burst(p, { x: d.x * 0.7, y: 0.3 + Math.max(0, d.y) * 0.4, z: d.z * 0.7 }, 1.4 + 1.8 * k, Math.min(1.1, k * 0.7), 0.8); return; } const S = this.spray, at = { x: p.x, y: p.y + 0.06, z: p.z };
    if (g.water > 0.35) { const n = Math.round(10 * k); this.spent += n; for (let i = 0; i < n; i++) { const a = i / n * 6.283; S.puff({ x: p.x + Math.cos(a) * 0.2 * k, y: p.y + 0.05, z: p.z + Math.sin(a) * 0.2 * k }, { x: Math.cos(a) * 0.5 + d.x * 0.4, y: 1.1, z: Math.sin(a) * 0.5 + d.z * 0.4 }, 1, 2.4 + 1.6 * k, 0.25, 0.06, 0.42, 0.5, p.y, WATER, 0.05); } return; }
    if (g.ash < 0.12) return;
    if (g.of === 'mud') { /* Heavy: clots of it, thrown up and straight down again. */ const m = Math.round(3 + 9 * k); this.spent += m; for (let i = 0; i < m; i++) { const a = i * 2.4 + p.x * 7; S.puff({ x: p.x + Math.cos(a) * 0.18 * k, y: p.y + 0.05, z: p.z + Math.sin(a) * 0.18 * k }, { x: Math.cos(a) * 0.6 + d.x * 0.6, y: 0.9 + (i % 3) * 0.35, z: Math.sin(a) * 0.6 + d.z * 0.6 }, 1, 1.8 + 1.9 * k, 0.2, 0.05 + 0.05 * k, 0.5, 0.8, p.y, MUD, 0.04); } return; }
    const snow = g.of === 'snow', n = Math.round((4 + 9 * k) * Math.min(1, g.ash * 1.4)); this.spent += n;
    for (let i = 0; i < n; i++) { const a = i * 2.4 + p.x * 7; S.puff(at, { x: Math.cos(a) * 0.8 + d.x * 0.7, y: 0.35 + (i % 3) * 0.3, z: Math.sin(a) * 0.8 + d.z * 0.7 }, 1, 1.2 + 2 * k, 0.3, 0.3 + 0.3 * k, 1 + 0.5 * k, snow ? 0.42 : 0.26, p.y, snow ? SNOW : ASH, 0.15 * k); }
  }
  /** The dead, and what is broken, striking the floor. */
  knock(k: Knock) {
    if (k.on !== 'world') return; const g = this.sim.world.ground(k.x, k.z, k.y + 0.3, 0.05), body = k.handle >= 0; if (!g || k.y - g.y > 0.45) return; const p = { x: k.x, y: g.y, z: k.z }, h = Math.min(1.6, k.speed / 7) * (body ? 1 : 0.5);
    field.stamp({ x: k.x, z: k.z, r: (body ? 0.3 : 0.14) + 0.16 * h, press: Math.min(1, 0.55 + h * 0.4), ripple: -0.12 * h, mark: 0.1 * h }); this.throwUp(p, h, UP);
    if (body && k.speed > 7 && this.bare(p, UP)) this.spray.chips(p, UP, Math.round(k.speed * 0.5), 1.5 + k.speed * 0.2, 0.8, p.y, 0.035);
  }
  /** A body that slides ploughs the ash before it. */
  drag(p: V3, x: number, z: number) { const l = Math.hypot(x, z) || 1; field.stamp({ x: p.x - x / 2, z: p.z - z / 2, r: 0.26, long: Math.max(1, l * 2.2), yaw: Math.atan2(x, z), press: 0.85, ripple: -0.05, mark: 0.12 }); this.throwUp(p, 0.3, { x: x / l, y: 0, z: z / l }); }
  /** Whoever walks. Each foot comes down by itself; a great one's breaks the stone. True when it has. */
  step(id: string, p: V3, yaw: number, size: number, dt: number): boolean {
    let f = this.feet.get(id); if (!f) { this.feet.set(id, { x: p.x, z: p.z, far: Math.random() * 0.4, side: 1 }); return false; } const dx = p.x - f.x, dz = p.z - f.z, l = Math.hypot(dx, dz); f.x = p.x; f.z = p.z; if (l > 1.5 || l < 1e-5) return false; f.far += l; if (f.far < 0.78 * size) return false;
    f.far = 0; f.side *= -1; const c = Math.cos(yaw), s = Math.sin(yaw), at = { x: p.x + c * 0.15 * size * f.side, y: p.y, z: p.z - s * 0.15 * size * f.side }, run = dt > 0 ? Math.min(1, l / dt / 6) : 0;
    field.stamp({ x: at.x, z: at.z, r: 0.15 * size, long: 1.8, yaw, press: 0.7 + 0.25 * run, ripple: -0.04 * size, mark: 0.07 }); if (size > 1.3) this.throwUp(at, 0.75, { x: 0, y: 0.4, z: 0 }); else if (run > 0.55 && f.side > 0) this.throwUp(at, 0.12, { x: dx / l, y: 0, z: dz / l }); return size > 1.3;
  }
  /** The floor is broken by something great: a hollow of splinters, and cracks that run out of it as far as it was hard. */
  shatter(p: V3, size: number) {
    // Under snow or filth there is no stone to break: it is blown out to a pit with a rim, and furrows run from it.
    const of = field.lies(p.x, p.z)?.of; if (of === 'earth') { for (let i = 0; i < 6; i++) { const a = p.x * 9.1 + i * 1.047, sx = Math.sin(a), sz = Math.cos(a), q = { x: p.x + sx * size * 0.13, y: p.y, z: p.z + sz * size * 0.13 }; this.earth?.tear(p, { x: p.x + sx * size * (0.16 + 0.08 * Math.sin(i * 4.1)), y: p.y, z: p.z + sz * size * (0.16 + 0.08 * Math.sin(i * 4.1)) }, 0.12 + size * 0.03, 0.9); this.earth?.burst(q, { x: sx, y: 0.7, z: sz }, 1.4 + size * 0.7, 0.16 + size * 0.07); } return; } if (of === 'snow' || of === 'mud') { field.stamp({ x: p.x, z: p.z, r: size * 0.42, press: 1, ripple: -0.35, mark: 0.15 }); for (let i = 0; i < 6; i++) { const a = p.x * 9.1 + i * 1.047, l = size * 0.55, sx = Math.sin(a), sz = Math.cos(a); field.stamp({ x: p.x + sx * l, z: p.z + sz * l, r: 0.16 + size * 0.03, long: 2.6, yaw: a, press: 0.7 }); this.throwUp({ x: p.x + sx * size * 0.3, y: p.y, z: p.z + sz * size * 0.3 }, 0.8 + size * 0.2, { x: sx, y: 0.6, z: sz }); } return; }
    const hard = Math.min(1, 0.35 + size * 0.17), r = size * 0.3; field.stamp({ x: p.x, z: p.z, r, crack: hard, press: 0.6, ripple: -0.2 }); const n = 3 + Math.min(4, Math.round(size)), a0 = p.x * 9.1 + p.z * 5.3;
    for (let i = 0; i < n; i++) { const a = a0 + (i + 0.35 * Math.sin(i * 7.3 + a0)) * 6.283 / n, long = size * (0.34 + 0.2 * Math.sin(i * 4.1 + a0)), sx = Math.sin(a), sz = Math.cos(a); field.stamp({ x: p.x + sx * (r * 0.6 + long / 2), z: p.z + sz * (r * 0.6 + long / 2), r: 0.18 + size * 0.03, long: long / 2 / (0.18 + size * 0.03) + 1, yaw: a, crack: hard * 0.75 }); }
  }
  forget() { this.was.clear(); this.feet.clear(); }
}
