import { Vector3, type InstancedBufferGeometry, type Mesh, type Object3D, type PerspectiveCamera, type Scene, type WebGPURenderer } from 'three/webgpu';
import type { Sim } from '../../sim/sim.ts';
import type { Ail, Status } from '../../sim/combat/elements.ts';
import type { SimEvent, V3 } from '../../sim/types.ts';
import { fwd } from '../../sim/math.ts';
import { CELL } from '../../sim/elements/ground.ts';
import { readQuality } from '../post/quality.ts';
import { field, type Stamp } from './field.ts';
import { CastArt, view, type Hands, type Shown } from './casts.ts';
import { Blaze } from './fire.ts';
import { breeze, clock, tread } from './ground.ts';
import { offscreen } from './gpu.ts';
import { Floes } from './floes.ts';
import { Haze, type Shimmer } from './haze.ts';
import { type Hearth, Hearths } from './hearth.ts';
import { SHOW } from '../fight/execution.ts';
import { MatterArt } from './matter.ts';
import { Embers, Spindrift } from './motes.ts';
export { grass, icesheet, pool, scorch, snowfield, type Rect } from './ground.ts';
export { surfaceAt, liquidAt } from './field.ts';

/** Put this on any object with `userData.fire` and it burns: width of its bed in metres, and strength 0 to 1. `great`: near enough, it is simulated in full. */
/** A lamp a hand's breadth from a chest turns the whole body one flat red. Keep it as far off as a torch at arm's length. */
function clearOf(sim: Sim, p: Vector3): Vector3 {
  const off = (q: { x: number; y: number; z: number }, yaw: number) => { const dy = p.y - q.y; if (dy < -0.3 || dy > 2.6) return; let x = p.x - q.x, z = p.z - q.z, d = Math.hypot(x, z); if (d >= 1.3) return; if (d < 0.15) { x = -Math.sin(yaw); z = -Math.cos(yaw); d = 1; } p.x = q.x + x / d * 1.3; p.z = q.z + z / d * 1.3; };
  for (const e of sim.enemies) if (e.state !== 'dormant' && e.state !== 'dead') off(e.p, e.yaw); off(sim.player.p, sim.player.yaw); return p;
}
import { DoomArt } from './doom.ts';
import { Rapids } from './rapids.ts';
export interface FireMark { size: number; power: number; great?: boolean; /** Whoever placed it lights the scene with it too. */ unlit?: boolean; /** The spring it shows: it sinks as fire is taken from it, and dies when put out. */ spring?: string }
/** For the renderer: fires that light the scene and shake the air. */
export interface Fire { p: Vector3; colour: number; power: number; radius: number; flicker: number; /** The place lights itself with it: no lamp of ours. */ own?: boolean }
type Ailing = { status?: Partial<Record<Status, Ail>> };
const LAMPS = 4, HOT = 0xff7a2c;

/** The elements as the player meets them. Reads the sim, never writes it. */
const BARE = { ash: 0, water: 0 } as const;
export class Elements {
  /** Flames and lamps lent for a moment by a cutscene (cine/flames.ts). */ guests: readonly Hearth[] = []; lamps: readonly Fire[] = [];
  readonly fires: Fire[] = []; private scene: Scene; private r: WebGPURenderer; private hearths: Hearths; private art = new CastArt(); private loose = new MatterArt(this.art); private dooms: DoomArt; private none: Shown[] = [];
  /** The camera that will take the picture. */ eye: PerspectiveCamera | null = null;
  /** Casts to draw when the sim has none of its own yet: for previews. */ show: Shown[] | null = null;
  private hands: Hands; private blaze: Blaze | null; private turf: Mesh[] = []; private marks: { o: Object3D; f: FireMark; at: Vector3; seed: number }[] = []; /** The strongest fires near the player, flickering: the stage lights them. */ readonly glow = Array.from({ length: LAMPS }, () => ({ p: { x: 0, y: -50, z: 0 }, colour: HOT, power: 0, radius: 1 })); private haze = new Haze(); private rapids: Rapids[] = []; /** A lake that breaks. */ private floes: Floes | null = null; private embers = new Embers(); private spindrift: Spindrift | null = null; private hot: Shimmer[] = []; private time = 0; private wind = new Vector3(); private stride = 1; private first = true; private burning = false; private trailed = 0; private ashen = false; private great: Object3D | null = null; private was = new Map<string, V3>();
  constructor(scene: Scene, sim: Sim, r: WebGPURenderer) {
    this.scene = scene; this.r = r; this.hearths = new Hearths(r);
    /* The floor itself, and not a thrown stone that lies on it: that may be gone the next moment, and what lay on it would hang. */ const bare = (x: number, z: number, y: number) => { let top = y + 1.2; for (let n = 0; n < 6; n++) { const g = sim.world.ground(x, z, top, 0.05); if (!g) return null; if (!g.s.id.startsWith('matter-')) return g.y; top = g.s.c.y - g.s.h.y + 0.05; } return null; };
    this.hands = { flame: h => this.hearths.put(h), stamp: q => field.stamp(q), lamp: (p, colour, power, radius) => this.fires.push({ p: clearOf(sim, new Vector3(p.x, p.y, p.z)), colour, power, radius, flicker: colour === 0xffdf9a ? -1 : p.x }), floor: (x, z, y) => bare(x, z, y) ?? y, under: bare };
    const q = readQuality(); this.blaze = q === 'low' ? null : new Blaze(q === 'high'); const beds: [number, number, number, number][] = [], mires = new Set<unknown>(); scene.updateMatrixWorld(true);
    scene.traverse(o => { const f = o.userData.fire as FireMark | undefined; if (f) this.marks.push({ o, f, at: o.getWorldPosition(new Vector3()), seed: (Math.sin(this.marks.length * 12.9 + 1) * 43758.5) % 1 + 1 }); if (o.userData.bed) { beds.push(o.userData.bed); if (o.userData.mire) mires.add(o.userData.bed); } if (o.userData.thin) this.turf.push(o as Mesh); });
    const w = sim.level.mood.weather, snow = beds.length > 0; this.ashen = sim.level.place === 'arena'; /* The court's ash is kept as a second snow: it is pressed and blown off in the same way, burns away in great heat, and sifts down again over some minutes. */ if (this.ashen) field.reset({ snow: 1, snowing: 0.004, steep: 0.4 }); else if (sim.ice) field.reset({ snow: 1, snowing: 0.006, steep: 0.3, cold: 0.8, frost: 0.35 }); /* what lies on the lake is hard-blown snow a finger deep: it keeps every print and scrape */ else field.reset({ beds: w === 'snow' ? undefined : beds, snow: snow || w === 'snow' ? 1 : 0, snowing: snow || w === 'snow' ? 0.012 : 0, cold: sim.level.colds.length || w === 'snow' ? 0.8 : 0, frost: sim.level.colds.length || w === 'snow' ? 0.35 : 0, wet: w === 'storm' ? 0.6 : 0, rain: w === 'storm' ? 0.5 : 0 });
    /* Where nothing else has said so, whatever comes down there comes down in snow, or in filth. */ if (beds.length && !this.ashen) field.lie = (x, z) => { const b = beds.find(q => Math.abs(x - q[0]) < q[2] && Math.abs(z - q[1]) < q[3]); return b ? { ash: 1, water: 0, of: mires.has(b) ? 'mud' : 'snow' } : BARE; };
    if (sim.ice) {
      const I = sim.ice, y = I.spec.y, low = y - 0.28; field.lie = (x, z) => { const k = I.isOpen(x, z); return sim.player.p.y > y + 6 ? BARE : { ash: k ? 0 : 0.3, water: k ? 1 : 0, of: 'snow' }; };
      this.floes = new Floes(sim, { water: (p, n, r, v, d) => this.loose.gush(p, n, r, v, low, d), mist: (p, n, r, v, k, d) => this.loose.mist(p, n, r, v, k, d), chips: (p, n, s, v) => this.art.ice.fling(p, n, s, v, y, 0.4), ripple: (p, r, k) => field.stamp({ x: p.x, z: p.z, r, ripple: k }) }); scene.add(...this.floes.objects);
    }
    if (snow || w === 'snow') { this.spindrift = new Spindrift(); scene.add(this.spindrift.mesh); }
    this.dooms = new DoomArt(this.art, p => sim.world.ground(p.x, p.z, p.y + 0.6, 0.05)?.s.skin ?? 'rock', sim.player.p); scene.add(...this.dooms.objects);
    this.rapids = sim.matter.courses.map(c => new Rapids(c)); for (const r of this.rapids) scene.add(r.mesh);
    scene.add(this.embers.mesh, ...this.hearths.meshes, ...this.art.objects, ...this.loose.objects); if (this.blaze) { this.blaze.mesh.visible = false; scene.add(this.blaze.mesh); }
  }
  stamp(s: Stamp) { field.stamp(s); }
  event(e: SimEvent, sim: Sim) {
    const p = e.p, P = sim.player; this.floes?.event(e);
    if (e.t === 'matter') { this.loose.event(e.m, this.hands); return; }
    switch (e.t) {
      case 'end': case 'break': case 'join': case 'quell': if ('id' in e) this.castEvent(e.t, e.id as number); break;
      case 'shatter': this.shatter(p); break;
      case 'step': { const f = fwd(P.yaw), s = this.stride *= -1; field.stamp({ x: p.x - f.z * 0.15 * s + f.x * 0.1, z: p.z + f.x * 0.15 * s + f.z * 0.1, r: 0.17, long: 1.7, yaw: P.yaw, press: 0.9, ripple: -0.05, mark: 0.1 }); break; }
      case 'land': { const k = Math.min(1, e.speed / 16); field.stamp({ x: p.x, z: p.z, r: 0.45 + k * 0.7, press: 0.75 + k * 0.2, ripple: -0.1 - k * 0.3, mark: 0.25 + k * 0.6 }); break; }
      case 'dodge': { const f = fwd(P.yaw); field.stamp({ x: p.x + f.x * 0.8, z: p.z + f.z * 0.8, r: 0.38, long: 3, yaw: P.yaw, press: 0.8, ripple: -0.1 }); break; }
      case 'spill': this.spilt.push({ p: { ...p }, f: e.f, t: 0 }); for (let i = 1; i < 4; i++) field.stamp({ x: p.x + e.f.x * i, z: p.z + e.f.z * i, r: 0.5 + i * 0.25, heat: 1, mark: 0.6 }); break;
      case 'splash': field.stamp({ x: p.x, z: p.z, r: 1.2, press: 0.95, ripple: -0.45, wet: 0.5 }); break;
      case 'knock': field.stamp({ x: p.x, z: p.z, r: 0.8, press: 0.9, ripple: -0.2, mark: 0.4 }); break;
      case 'strike': if (e.what !== 'shaft') field.stamp({ x: p.x, z: p.z, r: e.r, press: 0.95, heat: 1.2, ripple: -0.35, mark: 0.8 }); break;
      case 'hit': field.stamp({ x: p.x, z: p.z, r: 0.3, ripple: -0.06, press: 0.3 }); break;
      case 'kill': field.stamp({ x: p.x, z: p.z, r: 0.8, long: 1.5, yaw: P.yaw, press: 0.85, ripple: -0.2 }); break;
    }
  }
  /** What the powers report: a cast broken, quelled, joined or spent; a frozen body shattered. */
  /** Bowls of fire thrown over: where, which way, and for how long now. */ private spilt: { p: V3; f: { x: number; z: number }; t: number }[] = [];
  /** A sheet of flame: it leaves the bowl as one tongue, opens into a fan, falls, and burns out on the floor. */
  private sheet(o: { p: V3; f: { x: number; z: number }; t: number }) {
    const go = 1 - Math.exp(-o.t * 5), out = Math.min(1, (1.5 - o.t) * 1.1), fy = this.hands.floor(o.p.x + o.f.x, o.p.z + o.f.z, o.p.y);
    for (let i = 0; i < 15; i++) { const u = (i % 5) / 2 - 1, r = (0.45 + (i / 5 | 0) * 0.32) * (1 + 0.2 * Math.sin(i * 2.4)), a = u * 0.62 * go, c = Math.cos(a), s = Math.sin(a), d = 0.3 + go * r * 3.6, y = Math.max(fy, o.p.y + 0.35 + o.t * 1.6 * r - 5.5 * o.t * o.t); this.hearths.put({ x: o.p.x + (o.f.x * c - o.f.z * s) * d, y, z: o.p.z + (o.f.z * c + o.f.x * s) * d, size: (0.6 + 0.8 * go * (1 - r * 0.35)) * out, power: out, seed: 1 + i * 0.173, high: y > fy + 0.05 }); }
    this.hands.lamp({ x: o.p.x + o.f.x * go * 2, y: fy + 1, z: o.p.z + o.f.z * go * 2 }, 0xff7a2a, 60 * out, 10);
  }
  /** The dead who burn, as the horde tells it. */ burnt: readonly (V3 & { k: number })[] = [];
  /** Where the dead struck water. */
  fell(knocks: readonly { x: number; y: number; z: number; speed: number; handle: number; on: string }[]) { if (this.floes) for (const k of knocks) if (k.on === 'water') this.floes.fell(k, k.speed, k.handle < 0 ? 0.35 : 1, k.handle >= 0); }
  /** The states of a body, as the arsenal keeps them. */
  private ails(sim: Sim, id: string): Ailing['status'] { const a = sim.arsenal.ails.get(id); if (!a) return undefined; const out: Ailing['status'] = {}; for (const k of Object.keys({ ...a.gather, ...a.left }) as Status[]) { const n = a.amount(k); if (n > 0.01) out[k] = { k: n, t: a.left[k] ?? 0 }; } return out; }
  castEvent(t: string, id: number) { this.art.event(t, id, this.hands); }
  shatter(p: V3, h = 1.8) { this.art.shatter(p, h, this.hands.floor(p.x, p.z, p.y)); }
  /** Before the picture is drawn. */
  update(sim: Sim, dt: number) {
    this.art.rocks.veto = this.art.ice.veto = this.hearths.veto = SHOW.glass(sim); const P = sim.player, p = P.p; this.time += dt; clock.value = this.time % 1000; const w = sim.windAt(p); this.wind.lerp(new Vector3(w.x + 1.1, 0, w.z + 0.35), 1 - Math.exp(-dt * 2.5)); breeze.value.set(this.wind.x, this.wind.z); tread.value.set(p.x, p.y, p.z);
    if (sim.cutscene === null && dt > 0) this.wade(sim, dt); if (dt > 0) for (const r of this.rapids) r.update(dt, p);
    for (const o of this.turf) { const t = o.userData.thin as { n: number; x: number; z: number; r: number }, far = Math.max(0, Math.hypot(p.x - t.x, p.z - t.z) - t.r); (o.geometry as InstancedBufferGeometry).instanceCount = Math.ceil(t.n * Math.min(1, Math.max(0.3, 1.25 - far / 40))); }
    this.fires.length = 0; this.hearths.begin(); for (const m of this.marks) if (m.f.spring) { const w = sim.matter.wells.find(q => q.s.id === m.f.spring); if (w) { m.f.power = w.lit ? Math.min(1, 0.45 + 0.55 * w.m / (w.s.full ?? 3)) * /* a bowl that holds little burns low */ Math.min(1, (w.s.full ?? 5) / 5) : 0; this.loose.shown.add(w.s.id); } } const near = this.marks.map(m => ({ m, d: m.at.distanceToSquared(tread.value) })).filter(x => x.d < (75 + x.m.f.size * 45) ** 2 && x.m.f.power > 0).sort((a, b) => a.d - b.d);
    const star = this.blaze ? near.find(x => x.m.f.great && x.d < 32 * 32)?.m ?? null : null; if (this.blaze) this.kindle(star, sim, dt);
    for (const { m } of near) { if (m !== star) for (let i = 0, n = m.f.great ? 4 : 1, z = n > 1 ? 0.24 * m.f.size : 0; i < n; i++) this.hearths.put({ x: m.at.x + Math.cos(i * 2.1 + m.seed) * z * (i ? 1 : 0), y: m.at.y, z: m.at.z + Math.sin(i * 2.1 + m.seed) * z * (i ? 1 : 0), size: m.f.size * (1 - i * 0.13), power: m.f.power, seed: m.seed + i * 0.31 }); this.fires.push({ own: m.f.unlit, p: m.at.clone().add(new Vector3(0, m.f.size * 0.9, 0)), colour: HOT, power: m.f.power * m.f.size ** 1.5 * 34, radius: 14 + m.f.size * 8, flicker: m.seed }); }
    for (const h of this.guests) this.hearths.put(h); this.fires.push(...this.lamps);
    const live = this.show ?? (sim as { casts?: Shown[] }).casts ?? (sim as { arsenal?: { live: readonly Shown[] } }).arsenal?.live ?? this.none, ids = new Set<number>(); view.from(this.eye); this.art.begin(); for (const o of live) { ids.add(o.id); this.art.cast(o, this.hands, dt); }
    for (const e of [{ id: 'hero', p, status: this.ails(sim, 'hero'), h: 1.8 }, ...sim.enemies.filter(e => e.state !== 'dormant').map(e => ({ id: e.id, p: e.p, status: this.ails(sim, e.id), h: e.spawn.kind === 'brute' ? 2.6 : 1.85 }))]) if (e.status) for (const [k, a] of Object.entries(e.status)) if (a && a.k > 0.01) this.art.status(e.id, e.p, e.h, k as Status, a.k, this.hands);
    this.burnt.forEach((b, i) => { this.hearths.put({ x: b.x, y: b.y, z: b.z, size: 0.95 * b.k, power: b.k, seed: 1 + (i * 0.37) % 1, high: true }); if (i % 3 === 0 && i < 9) this.hands.lamp(b, 0xff7a2a, 12 * b.k, 6); });
    this.spilt = this.spilt.filter(o => (o.t += dt) < 1.5); for (const o of this.spilt) this.sheet(o);
    if (this.floes) { this.floes.update(sim, dt); for (const g of sim.ice!.grooves.splice(0)) { const dx = g.b.x - g.a.x, dz = g.b.z - g.a.z, l = Math.hypot(dx, dz); field.stamp({ x: (g.a.x + g.b.x) / 2, z: (g.a.z + g.b.z) / 2, r: 0.09, long: Math.max(1, l * 6), yaw: Math.atan2(dx, dz), press: 0.9, mark: 0.5 * g.deep }); } }
    this.loose.draw(sim.matter, this.hands, dt, this.wind); this.dooms.draw(sim.rites.dooms.live, sim.rites.dooms.meets.live, this.hands, dt, this.wind); this.art.end(ids, dt); this.wildfire(sim); this.hearths.end(this.burning); this.light();
    offscreen(this.r, () => { field.step(this.r, sim, Math.max(dt, 1e-4)); this.hearths.step(dt, this.wind); if (this.first) this.hearths.shoot(this.r); if (this.blaze && (star || this.first)) this.blaze.step(this.r, this.first ? 1 / 30 : dt); /* Once at the start whether or not anything burns, so that no shader is built in a fight. */ this.first = false; });
  }
  /** Legs plough snow and push water aside as they go. */
  private wade(sim: Sim, dt: number) {
    if (this.ashen || this.floes && sim.player.p.y < sim.ice!.spec.y + 6) return; /* there each foot leaves its own print: fight/touch.ts */ this.trailed += dt; if (this.trailed < 0.05) return; const k = this.trailed; this.trailed = 0;
    for (const e of [{ id: '', p: sim.player.p, on: sim.player.state !== 'air' && sim.player.state !== 'dive' && sim.player.state !== 'climb' }, ...sim.enemies.filter(e => e.state !== 'dormant' && e.state !== 'dead').map(e => ({ id: e.id, p: e.p, on: true }))]) {
      const q = this.was.get(e.id), v = q ? Math.hypot(e.p.x - q.x, e.p.z - q.z) / k : 0; if (e.on && v > 0.4 && v < 30) field.stamp({ x: e.p.x, z: e.p.z, r: 0.27, long: 1 + v * k, yaw: Math.atan2(-(e.p.x - q!.x), -(e.p.z - q!.z)), press: 0.3, ripple: -0.012 * Math.min(8, v) }); this.was.set(e.id, { ...e.p });
    }
  }
  /** The great fire nearest the player is worked out in full, and feels everyone who passes. */
  private kindle(m: Elements['marks'][number] | null, sim: Sim, dt: number) {
    const b = this.blaze!, f = b.fluid; b.mesh.visible = !!m; if (!m) { this.great = null; return; } const s = m.f.size;
    if (this.great !== m.o) { this.great = m.o; f.at.value.copy(m.at); f.size.value.set(s * 2.6, s * 4.1, s * 2.6); [[0, 0, 0.48], [0.33, 0.14, 0.3], [-0.34, -0.08, 0.3], [0.05, -0.35, 0.27], [-0.1, 0.33, 0.26]].forEach(([x, z, r], i) => f.sources[i].set(m.at.x + x * s, m.at.y + 0.05 * s, m.at.z + z * s, r * s)); }
    for (let i = 0; i < 5; i++) f.power[i].set(1.1 * m.f.power, 1.2, i, 0); f.wind.value.copy(this.wind).multiplyScalar(0.55);
    const who = [{ id: '@', p: sim.player.p }, ...sim.enemies.filter(e => e.state !== 'dormant' && e.state !== 'dead')].filter(e => Math.hypot(e.p.x - m.at.x, e.p.z - m.at.z) < s * 2.2).slice(0, 5);
    for (let i = 0; i < 5; i++) { const e = who[i]; if (!e) { f.bodies[i].w = 0; continue; } const o = this.was.get(e.id + '~') ?? e.p; f.bodies[i].set(e.p.x, e.p.y + 0.95, e.p.z, 0.45); f.motion[i].set((e.p.x - o.x) / Math.max(dt, 0.004), 0, (e.p.z - o.z) / Math.max(dt, 0.004), 0.5); f.motion[i].x = Math.max(-12, Math.min(12, f.motion[i].x)); f.motion[i].z = Math.max(-12, Math.min(12, f.motion[i].z)); }
    for (const e of who) this.was.set(e.id + '~', { ...e.p });
  }
  /** Finds the middle and strength of the burning ground near the player, for its light. */
  private wildfire(sim: Sim) {
    this.burning = false; const p = sim.player.p, now = sim.ground.now; const bins = new Map<string, { x: number; z: number; y: number; n: number }>();
    for (const q of sim.ground.patches) { if (Math.abs(p.x - q.t.zone.c.x) > q.t.zone.h.x + 34 || Math.abs(p.z - q.t.zone.c.z) > q.t.zone.h.z + 34) continue; for (let i = 0; i < q.lit.length; i += 3) if (q.burning(i, now)) { const x = q.x0 + (i % q.w + 0.5) * CELL, z = q.z0 + (Math.floor(i / q.w) + 0.5) * CELL, k = `${Math.floor(x / 9)},${Math.floor(z / 9)}`, b = bins.get(k) ?? { x: 0, z: 0, y: q.y, n: 0 }; b.x += x; b.z += z; b.n++; bins.set(k, b); this.burning = true; } }
    for (const [k, b] of bins) this.fires.push({ p: new Vector3(b.x / b.n, b.y + 1.1, b.z / b.n), colour: HOT, power: Math.min(110, 14 + b.n * 2.4), radius: 26, flicker: k.length * 0.37 + b.y });
  }
  /** How hot air and gusts bend the picture this frame, for `post.warp`. */
  shimmer(cam: PerspectiveCamera, sim: Sim) { const e = cam.position; return this.haze.draw(this.r, cam, this.hot, p => sim.world.ray({ x: e.x, y: e.y, z: e.z }, { x: p.x, y: p.y + 0.5, z: p.z }) > 0.93); }
  private light() {
    this.hot = this.fires.filter(f => /* A lamp of a scene only throws light: nothing burns there. */ !(f.flicker === -1 && this.lamps.includes(f)) && f.colour !== 0xffdf9a && f.colour !== 0x4a5fa8 && f.power > 8).map(f => ({ p: f.p, size: Math.min(2.6, 0.45 + Math.sqrt(f.power) * 0.13), power: Math.min(1, f.power / 40), lift: 1.9 })); this.embers.update(this.hot); this.hot.push(...this.loose.shimmer(), ...this.dooms.shimmer());
    const eye = tread.value, lit = new Set(this.lamps), best = this.fires.filter(f => !f.own).map(f => ({ f, k: /* What a scene lights is lit, wherever the player was left standing. */ lit.has(f) ? Infinity : f.power / (6 + f.p.distanceToSquared(eye)) })).sort((a, b) => a.k === b.k ? 0 : b.k - a.k);
    this.glow.forEach((l, i) => { const f = best[i]?.f; if (!f) { l.power = 0; return; } const t = this.time * 9 + f.flicker * 50, wob = f.flicker < 0 ? 0 : Math.sin(t) * 0.09 + Math.sin(t * 2.3 + 1) * 0.07 + Math.sin(t * 0.41) * 0.1; l.p.x = f.p.x + Math.sin(t * 0.7) * 0.09; l.p.y = f.p.y + wob * 0.5; l.p.z = f.p.z + Math.cos(t * 0.9) * 0.09; l.colour = f.colour; /* However great the fire, it gives him no more than a brazier two steps off, or his whole robe burns out to one flat red. */ l.power = Math.min(f.power, lit.has(f) ? f.power : 13 * Math.max(1, f.p.distanceToSquared(eye) - 0.6)) * (1 + wob); l.radius = f.radius; });
  }
  dispose() { for (const r of this.rapids) r.dispose(); this.floes?.dispose(); for (const o of [...(this.floes?.objects ?? []), this.embers.mesh, ...this.rapids.map(r => r.mesh), ...(this.spindrift ? [this.spindrift.mesh] : []), ...this.hearths.meshes, ...this.art.objects, ...this.loose.objects, ...this.dooms.objects, ...(this.blaze ? [this.blaze.mesh] : [])]) this.scene.remove(o); this.dooms.dispose();  this.art.dispose(); this.loose.dispose(); this.blaze?.dispose(); this.haze.dispose(); }
}
