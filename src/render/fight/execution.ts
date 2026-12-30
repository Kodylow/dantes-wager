/** Plays a long finisher on the screen: the lens, the cuts, the slowing, what flies and what bleeds, and the hands that hold. Any row of `sim/combat/executions.ts` will do, so the end of a great foe is one more row there and one more set of keys.
 *  Reads the sim, writes nothing in it. Three calls a frame, in this order: `rate` before the sim is stepped, `film` when the bodies have been posed, `play` with the other effects. */
import { type Color, type Mesh, Object3D, Quaternion, Sphere, Vector3, type PerspectiveCamera, type Scene } from 'three/webgpu';
import { executionOf, pace, type Beat, type Execution, type ExecutionId, type P3, type Shot } from '../../sim/combat/executions.ts';
import type { Enemy, Sim } from '../../sim/sim.ts';
import type { V3 } from '../../sim/types.ts';
import { Binder } from '../body/bind.ts';
import { Cord } from './cord.ts';
import { CUTS } from '../body/executions/index.ts';
import type { Carnage } from './carnage.ts';
import type { Globe } from './globe.ts';
import type { Plume } from './plume.ts';
import type { Vise } from './vise.ts';
import type { Coils } from './coils.ts';
import type { Weight } from './weight.ts';
import type { Shaft } from './shaft.ts';
import type { Coin } from './coin.ts';
import type { Shock } from './shock.ts';
import type { RGB, Spray } from './spray.ts';

/** What the fight's effects lend it. */
export interface Tools { scene: Scene; spray: Spray; gore: Carnage; shock: Shock; crack(p: V3, size: number, life: number): void; /** Ground gone to mud, at this height, struck so hard. */ mire(p: V3, y: number, k: number): void; wave(p: V3, size: number): void; /** A wing in his fist. */ plume: Plume; vise: Vise; globe: Globe; coin: Coin; coils: Coils; weight: Weight; shaft: Shaft; flash(p: V3, c: RGB, power: number, secs: number): void }
/** What it needs of the camera. */
interface Lens { cam: PerspectiveCamera; fade: number; opts: { reducedMotion: boolean; shake: number }; film(eye: V3, look: V3, fov: number, t: number, seed: number, tilt?: number, hand?: number): void; snap(p: V3, yaw: number, close?: boolean): void; glide(from: { p: Vector3; q: Quaternion; fov: number }, secs: number): void }
interface Now { /** The finisher's second when the wound was last looked at. */ ripped?: number; edge?: { h: V3; t: V3 }; /** The how manieth this is. */ nth: number; id: ExecutionId; x: Execution; foe: Enemy; bind: Binder; t: number; fired: number; shot: number; from: Vector3; jolt: number; clock: number; over: boolean; after: number; lit: number; /** The lens as it is shown, how fast each part of that goes, and what is left of its way to where it should be. */ seen: number[] | null; speed: number[]; off: number[]; gone: number[]; since: number; span: number; bias: number; free: number; goal?: Vector3; /** How far round it has gone to be clear of stone: where to, and where it is. */ side?: { to: number; a: number }; /** How far the lens has been drawn back and turned, across and up, to keep both in the picture. */ keep?: number[]; /** Who was left out once stays out. */ outs: Set<string>; size?: number; size2?: number; eye?: Vector3; /** What of the foe can be lit from within. */ skins?: { fire?: number }[]; foe2: Enemy | null }
/** No nearer the lens than this stands anybody who has no part in it. */ const NEAR = 2.6;
/** What a lens is made of: the point looked at, then the way round it, how far off and how high the eye is, the field of view, the lean and the soft focus. */
const LX = 0, AZ = 3, OUT = 4, HIGH = 5, FOV = 6, ROLL = 7, BLUR = 8, PARTS = 9, Z = () => new Array<number>(PARTS).fill(0);
/** From one shot to the next the lens never goes further round the two than this, in radians: a cut to their other side became a quarter turn. */ const ROUND = 1.15;
/** It is on its way so long before a shot begins, in seconds of the finisher. */ const LEAD = 0.12;
/** Seconds in which it comes home. In less, a quarter turn is a jerk. */ const HOME = 1.15;
const wrap = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const smooth = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, two = (e: P3 | readonly [P3, P3]): [P3, P3] => typeof e[0] === 'number' ? [e as P3, e as P3] : e as [P3, P3], BONE: RGB = [0.5, 0.45, 0.36], STEEL: RGB = [2.4, 1.5, 0.62], EMBER: RGB = [2.5, 0.8, 0.2], BOLT: RGB = [1.7, 2.1, 2.9], FROST: RGB = [0.62, 0.78, 0.9], RIME: RGB = [0.9, 1.6, 2.2], MUD: RGB = [0.045, 0.031, 0.02], UP: V3 = { x: 0, y: 1, z: 0 };
export class Show {
  private count = 0; private cord = new Cord();
  /** Every beat as it lands, for the ear: what it is, where, and how long the world is held for it. */ beat: (b: Beat, p: V3, id: ExecutionId) => void = () => {};
  /** Ice breaking where a body stood. */ ice: (p: V3) => void = () => {};
  tools: Tools | null = null; /** What is sharp, for the image, or null. */ focus: { dist: number; amount: number } | null = null; private now: Now | null = null; private left: Now[] = []; private a = new Vector3(); private b = new Vector3();
  get on() { return !!this.now && !this.now.over; } /** By how much each bind missed, for whoever writes the keys. */ get miss() { return this.now?.bind.miss ?? []; } get second() { return this.now?.t ?? 0; }
  private of(sim: Sim) { const X = sim.player.fin; return X ? executionOf(X.id) : null; }
  rows(sim: Sim) { return !!this.of(sim); }
  /** Whether what happens to this foe is told here and not by the common finisher. */
  owns(sim: Sim, id: string) { return !!this.of(sim) && (sim.player.fin!.foe === id || this.now?.foe2?.id === id); }
  /** Which way what is struck off should fly, in the world. */
  way(sim: Sim, id?: string): V3 { const x = this.of(sim), n = this.now, two = !!id && n?.foe2?.id === id, b = x?.beats.find(q => q.at === (two ? x.second!.dies : x.kill)); if (!b?.way || !n) return UP; n.bind.dir(b.way, this.a); /* Its length counts: 1 is a common blow. */ return { x: this.a.x, y: this.a.y, z: this.a.z }; }
  /** Share of full speed. The game multiplies its own by it. */
  rate(sim: Sim) { const x = this.of(sim); return x && sim.hitstop <= 0 ? pace(x, sim.player.t) : 1; }
  private find(x: number, y: number, z: number, ...but: (Object3D | null)[]): Object3D | null { let best: Object3D | null = null, d = 1.2; for (const o of this.tools!.scene.children) { if (but.includes(o) || !(o.userData.blade || o.userData.beast || o.userData.lashed)) continue; const q = Math.hypot(o.position.x - x, o.position.y - y, o.position.z - z); if (q < d) { d = q; best = o; } } return best; }
  private begin(sim: Sim, x: Execution) {
    const X = sim.player.fin!, foe = sim.enemies.find(e => e.id === X.foe), P = sim.player.p; if (!foe || !this.tools) return; const b = this.find(foe.p.x, foe.p.y, foe.p.z), h = this.find(P.x, P.y, P.z, b); if (!b || !h) return;
    const e2 = X.also ? sim.enemies.find(e => e.id === X.also) ?? null : null, b2 = e2 && x.second ? this.find(e2.p.x, e2.p.y, e2.p.z, b, h) : null, bind = new Binder(h, b, X.to, sim.player.yaw, b2); bind.keep = (who, part, k) => { const o = who === 'foe2' ? e2 : foe; return !!o && !!this.tools?.gore.keep(o.id, part, k); };
    this.now = { nth: ++this.count, id: X.id as unknown as ExecutionId, x, foe, foe2: e2, bind, t: 0, fired: 0, shot: -1, from: new Vector3(), jolt: 0, clock: 0, over: false, after: 0, lit: 0, seen: null, speed: Z(), off: Z(), gone: Z(), since: 0, span: 0.5, bias: 0, free: 1, outs: new Set() }; this.tools.gore.adopt(foe.id, b); if (e2 && b2) this.tools.gore.adopt(e2.id, b2);
    /* A recording may walk a body metres away from its own root, and it lies there afterwards: it must not be left out of the picture because the root is out of it. */ for (const r of [h, b, b2]) r?.traverse(o => { const m = o as Mesh & { boundingSphere?: Sphere }; if (m.isMesh) m.boundingSphere = new Sphere(new Vector3(0, 1, 0), 10); });
  }
  /** Joins the bodies, then points the camera. True while the picture is ours. */
  film(rail: Lens, sim: Sim, dt: number, sub = 0): boolean {
    const x = this.of(sim), N = this.now; for (const l of this.left) l.bind.rest(); if (x && (!N || N.over || N.x !== x || N.foe.id !== sim.player.fin!.foe)) this.begin(sim, x); const n = this.now; if (!n) return false;
    if (!x) { if (!n.over) { n.over = true; this.focus = null; n.bind.foe.root.userData.pinion = undefined; if (CUTS[n.id].taken) this.tools?.gore.swallow(n.foe.id); const C = rail.cam, w = C.getWorldDirection(this.a); /* The play camera takes over from this side of him, so that the way home is short. */ if (rail.opts.reducedMotion || !n.seen) rail.snap(sim.player.p, sim.player.yaw, true); else { const from = { p: C.position.clone(), q: C.quaternion.clone(), fov: C.fov }; rail.snap(sim.player.p, Math.atan2(-w.x, -w.z), true); rail.glide(from, HOME); } if (n.foe2) this.tools?.gore.release(n.foe2.id); if (this.tools?.gore.release(n.foe.id)) { /* One of the many: his body was lent. */ for (const l of n.skins ?? []) l.fire = 0; } else this.left.push(n); if (this.left.length > 4) this.left.shift(); this.now = null; } return false; }
    n.t = sim.player.t + sub; n.clock += dt; if (CUTS[n.id].takes && n.foe.spawn.kind !== 'brute' && n.foe.spawn.kind !== 'cherub' && !CUTS[n.id].prey) this.fit(n); const Z = CUTS[n.id].weight; if (Z) this.press(n, Z); n.bind.run(CUTS[n.id].binds, n.t); const M = CUTS[n.id].maw; if (M) this.maw(n, M); const W = CUTS[n.id].wings; if (W) this.tools?.plume.hold(W, n.t, n.bind.foe.root, s => n.bind.point(`hero.${s === 'L' ? 'Left' : 'Right'}Grip`, new Vector3()), n.bind.turn(new Quaternion())); const V = CUTS[n.id].vise; if (V) this.tools?.vise.hold(V, n.t, n.bind.point('stage', new Vector3()), n.bind.turn(new Quaternion()), n.foe.p.y); const O = CUTS[n.id].globe; if (O) this.tools?.globe.hold(O, n.t, n.bind.point('hero.LeftHand', new Vector3()), n.bind.point('foe.Chest', new Vector3()), n.bind.point('foe.Head', new Vector3()), n.foe.p.y); const C = CUTS[n.id].coin; if (C) this.tools?.coin.hold(C, n.t, n.bind.point('hero.LeftGrip', new Vector3()), n.bind.point('stage', new Vector3()), n.bind.turn(new Quaternion()), n.foe.p.y); const B = CUTS[n.id].brand; if (B) this.brand(n, B); const Y = CUTS[n.id].weight; if (Y) this.tools?.weight.hold(Y, n.t, n.bind.point('stage', new Vector3()), n.bind.turn(new Quaternion()), n.foe.p.y); const J = CUTS[n.id].shaft; if (J) this.tools?.shaft.hold(J, n.t, n.bind, n.foe.p.y); const R = CUTS[n.id].cord; if (R) this.cord.hold(n.foe.id, R, n.t, n.bind, (px, pz) => sim.world.ground(px, pz, n.foe.p.y + 0.6, 0)?.y ?? n.foe.p.y, sim.player.yaw + Math.PI); const L = CUTS[n.id].rip; if (L) this.unseam(n, L); const F = CUTS[n.id].frost; if (F) { let i = 0; while (i < F.length - 2 && n.t > F[i + 1][0]) i++; const [a, b] = [F[i], F[i + 1]], u = Math.min(1, Math.max(0, (n.t - a[0]) / (b[0] - a[0] || 1))); this.tools?.gore.rime(n.foe.id, a[1] + (b[1] - a[1]) * u); } /* No light stays in the eyes of a head that is off. */ if (n.t >= n.x.kill && n.foe.spawn.kind !== 'brute') { const g = n.bind.foe.root.userData.glow as Color | undefined; g?.setScalar(0); } this.aim(rail, n, dt); return true;
  }
  /** Which finisher this is, a number of its own for each; where it is cut, which shot of it. */
  get shot() { const n = this.now; return n && !n.over ? n.nth * 100 + (n.seen ? 0 : n.shot) : -1; }
  /** One who was once left out does not come back while it lasts: the lens moves, and he would flicker. */
  away(id: string, now: boolean) { const o = this.now?.outs; if (now) o?.add(id); return now || !!o?.has(id); }
  /** In a crowd there is always somebody before the lens. Says who must not be drawn: whoever stands by it, between it and the two, or on top of them, where it is now and where it is going. Where a man is swung through them they are what there is to see: only those straight before the two are left out. */
  crowd(sim: Sim): ((p: V3) => boolean) | null {
    const x = this.of(sim), n = this.now; if (!x || !n || n.over || n.x !== x) return null; const P = sim.player.fin!.to, F = n.foe.p, men = [P, F, n.bind.point('hero.Chest', new Vector3()).clone(), n.bind.point('foe.Chest', new Vector3()).clone()], eyes = this.eyes(n);
    const [by, beside] = x.swing && n.t > x.swing.turns[0][0] - 0.3 ? [0.6, 0.55] : [1.5, 1.1];
    return p => men.some(m => Math.hypot(p.x - m.x, p.z - m.z) < by) || eyes.some(e => Math.hypot(p.x - e.x, p.z - e.z) < NEAR || men.some(m => { const dx = m.x - e.x, dz = m.z - e.z, l = Math.hypot(dx, dz) || 1, u = ((p.x - e.x) * dx + (p.z - e.z) * dz) / l, off = Math.abs((p.x - e.x) * dz - (p.z - e.z) * dx) / l; return u > -0.5 && u < l && off < beside; }));
  }
  /** The same for what lies about: a heap of stones, a burning bowl. Says whether one so wide at `p` would crowd the shot. What the two have in hand is part of it. */
  glass(sim: Sim): ((x: number, y: number, z: number, r: number) => boolean) | null {
    const n = this.now, x = this.of(sim); if (!n || n.over || n.x !== x) return null; const eyes = this.eyes(n), men = ['hero.Chest', 'foe.Chest'].map(b => n.bind.point(b, new Vector3()).clone());
    return (px, py, pz, r) => !men.some(m => Math.hypot(px - m.x, py - m.y, pz - m.z) < 1.3) && eyes.some(e => Math.hypot(px - e.x, py - e.y, pz - e.z) < 1.3 + r || men.some(m => { const d = [m.x - e.x, m.y - e.y, m.z - e.z], l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, u = ((px - e.x) * d[0] + (py - e.y) * d[1] + (pz - e.z) * d[2]) / l2; return u > 0 && u < 0.9 && Math.hypot(e.x + d[0] * u - px, e.y + d[1] * u - py, e.z + d[2] * u - pz) < 0.45 + r; }));
  }
  /** Foes are of several sizes, and a recording of two fits only one: it is brought to that size as the blow is caught, when nobody can see it. */
  private fit(n: Now) { const r = n.bind.foe.root; n.size ??= r.scale.x; r.scale.setScalar(n.size + (1 - n.size) * smooth(n.t / 0.3)); const r2 = n.bind.foe2?.root; if (r2) { n.size2 ??= r2.scale.x; r2.scale.setScalar(n.size2 + (1 - n.size2) * smooth(n.t / 0.3)); } }
  private eyes(n: Now) { return [...n.eye ? [n.eye] : [], ...n.goal ? [n.goal] : []]; }
  /** Where the lens should be at this moment, put down in `out`. True when that is another place than a moment ago: a new shot. */
  private wish(n: Now, calm: boolean, out: number[]): boolean {
    const L = n.x.lens; let eye: P3, look: P3, fov: number, roll = 0, blur = 0, fresh = n.shot < 0, i = 0;
    if (L) {
      const K = L.keys, m = K.length - 1; while (i < m - 1 && n.t > K[i + 1][0]) i++; const a = K[i], b = K[Math.min(m, i + 1)], h = b[0] - a[0] || 1, u = Math.min(1, Math.max(0, (n.t - a[0]) / h)), u2 = u * u, u3 = u2 * u, val = (k: typeof a, c: number) => c < 3 ? k[1][c] : c < 6 ? k[2][c - 3] : k[3], slope = (j: number, c: number) => j <= 0 || j >= m ? 0 : (val(K[j + 1], c) - val(K[j - 1], c)) / (K[j + 1][0] - K[j - 1][0]);
      const q = [0, 1, 2, 3, 4, 5, 6].map(c => (2 * u3 - 3 * u2 + 1) * val(a, c) + (u3 - 2 * u2 + u) * h * slope(i, c) + (3 * u2 - 2 * u3) * val(b, c) + (u3 - u2) * h * slope(Math.min(m, i + 1), c)); eye = [q[0], q[1], q[2]]; look = [q[3], q[4], q[5]]; fov = q[6]; blur = L.blur ?? 0; n.shot = 0;
      const p = n.bind.point(L.on, this.a); if (fresh) n.from.copy(p); else n.from.lerp(p, 0.35);
    } else {
      const S = n.x.shots, t = n.t + (calm ? 0 : LEAD); while (i < S.length - 1 && t >= S[i + 1].from) i++;
      // For those whom cuts make ill there are fewer, and between them the lens is still.
      if (calm && n.shot >= 0 && i !== n.shot && S[i].to - S[i].from < 0.42 && i < S.length - 1) i = n.shot; const s: Shot = S[i]; fresh = i !== n.shot; if (fresh || s.ride) n.bind.point(s.on, n.from); n.shot = i;
      const u = calm ? 0.7 : smooth((n.t - s.from) / (s.to - s.from)), mix = ([a, b]: [P3, P3]): P3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; eye = mix(two(s.eye)); look = mix(two(s.look)); fov = typeof s.fov === 'number' ? s.fov : s.fov[0] + (s.fov[1] - s.fov[0]) * u; roll = s.roll ?? 0; blur = s.blur ?? 0;
    }
    const e = n.bind.dir(eye, this.a).add(n.from), x = e.x, y = e.y, z = e.z, l = n.bind.dir(look, this.a).add(n.from); out[LX] = l.x; out[LX + 1] = l.y; out[LX + 2] = l.z; out[AZ] = Math.atan2(x - l.x, z - l.z); out[OUT] = Math.hypot(x - l.x, z - l.z); out[HIGH] = y - l.y; out[FOV] = fov; out[ROLL] = roll; out[BLUR] = blur; return fresh;
  }
  /** One lens for the whole of it. When it is wanted elsewhere it does not cut: what lies between dies away, and it keeps the speed it had. It begins where the play camera is. */
  private aim(rail: Lens, n: Now, dt: number) {
    const calm = rail.opts.reducedMotion, w = Z(), fresh = this.wish(n, calm, w), s = n.x.lens ?? n.x.shots[n.shot]; let v = w;
    if (!calm) {
      const first = !n.seen, was = n.seen ??= this.here(rail, n), cap = n.x.lens ? Math.PI : first ? 1.5 : ROUND; if (fresh) { const round = wrap(w[AZ] - was[AZ]); n.bias = Math.max(-cap, Math.min(cap, round)) - round; } w[AZ] += n.bias;
      if (fresh) { const S = n.x.shots[n.shot], long = S ? S.to - S.from : 0.7; /* The further round, the longer it takes: a lens that races is as bad as one that cuts. */ n.span = Math.max(first ? 0.55 : Math.min(0.9, Math.max(0.5, long)), 0.4 + 0.32 * Math.abs(wrap(was[AZ] - w[AZ]))); n.since = 0; n.off = was.map((x, i) => i === AZ ? wrap(x - w[i]) : x - w[i]); n.gone = n.speed.slice(); } n.since += dt;
      const k = 4.8 / n.span, e = Math.exp(-k * n.since); v = w.map((x, i) => x + (n.off[i] + (n.gone[i] + n.off[i] * k) * n.since) * e); if (dt > 0) n.speed = v.map((x, i) => Math.max(-9, Math.min(9, (i === AZ ? wrap(x - was[i]) : x - was[i]) / dt))); v[AZ] = wrap(v[AZ]); n.seen = v;
    } else if (fresh) n.jolt = Math.max(n.jolt, 0.25);
    const put = (q: number[]) => new Vector3(q[LX] + Math.sin(q[AZ]) * q[OUT], q[LX + 1] + q[HIGH], q[LX + 2] + Math.cos(q[AZ]) * q[OUT]), eye = put(v), look = new Vector3(v[LX], v[LX + 1], v[LX + 2]); n.goal = put(w);
    // Never in the stone: it comes in along its own line until it is clear, at once, and goes out again slowly.
    if (!calm) { this.round(n, eye, look, dt); this.both(n, eye, look, v[FOV], rail.cam.aspect, dt); }
    const k = this.clear(look, eye); n.free = k < n.free ? k : Math.min(k, n.free + dt * 1.2); if (n.free < 1) eye.lerp(look, 1 - n.free); rail.fade = 0; rail.film(eye, look, v[FOV], n.clock, n.nth * 1.7, 0, calm ? 0 : 0.6);
    if (!calm) { const a = (0.12 * (s?.shake ?? 0) * 0.02 + n.jolt * n.jolt * 0.05) * rail.opts.shake, t = n.clock * 31, c = rail.cam; c.rotateX((Math.sin(t) + Math.sin(t * 1.73 + 1)) * a * 0.5); c.rotateY((Math.sin(t * 1.21 + 2) + Math.sin(t * 0.83)) * a * 0.5); c.rotateZ(v[ROLL] + Math.sin(t * 0.91 + 4) * a * 0.6); } n.jolt = Math.max(0, n.jolt - dt * 4.5);
    n.eye = eye; this.focus = v[BLUR] > 0.02 && !calm ? { dist: eye.distanceTo(look), amount: v[BLUR] } : null;
  }
  /** With stone where the lens should stand it goes round the two to the nearest side that is open, and stays there: pressed against a wall it would see a shoulder and nothing else. */
  private round(n: Now, eye: Vector3, look: Vector3, dt: number) {
    const d = eye.clone().sub(look), at = (a: number) => this.b.set(d.x * Math.cos(a) + d.z * Math.sin(a), d.y, d.z * Math.cos(a) - d.x * Math.sin(a)).add(look), S = n.side ??= { to: 0, a: 0 };
    if (this.clear(look, at(S.to)) < 0.8) { let best = S.to, top = this.clear(look, at(S.to)) + 0.1; for (const a of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6]) { const k = this.clear(look, at(a)) - Math.abs(a - S.to) * 0.08; if (k > top) { top = k; best = a; } } S.to = best; }
    S.a += (S.to - S.a) * (1 - Math.exp(-dt * 7)); if (Math.abs(S.a) > 1e-3) eye.copy(at(S.a));
  }
  /** Whatever a finisher asks of the lens, he who kills and he who is killed stay in the picture: it turns to them as far as it must, and draws back where they are too far apart. */
  private both(n: Now, eye: Vector3, look: Vector3, fov: number, aspect: number, dt: number) {
    const H = n.bind.point('hero.Chest', new Vector3()), F = n.bind.point('foe.Chest', new Vector3()), men = H.distanceTo(F) < 7 && F.y > n.bind.stage.p.y - 0.05 ? [H, F] : [H], f = look.clone().sub(eye), far = Math.max(0.6, f.length()); f.normalize(); const r = f.clone().cross(this.a.set(0, 1, 0)); if (r.lengthSq() < 1e-4) return; r.normalize(); const u = r.clone().cross(f), ty = Math.tan(fov * Math.PI / 360) * 0.7, tx = ty * aspect; let back = 0, sx = 0, sy = 0;
    const span = (b: number) => { const q = men.map(m => { const d = m.clone().sub(eye).addScaledVector(f, b), z = Math.max(0.35, d.dot(f)); return [d.dot(r) / z, d.dot(u) / z, d.dot(f)]; }); return { x0: Math.min(...q.map(k => k[0])), x1: Math.max(...q.map(k => k[0])), y0: Math.min(...q.map(k => k[1])), y1: Math.max(...q.map(k => k[1])), z: Math.min(...q.map(k => k[2])) }; };
    let s = span(0); while (back < 3.5 && (back < 0.2 || this.clear(eye, this.b.copy(eye).addScaledVector(f, -back - 0.3)) >= 1) && (s.z < 0.7 || s.x1 - s.x0 > 2 * tx || s.y1 - s.y0 > 2 * ty)) s = span(back += 0.05); const by = (lo: number, hi: number, t: number) => hi - lo > 2 * t ? (hi + lo) / 2 : hi > t ? hi - t : lo < -t ? lo + t : 0; sx = by(s.x0, s.x1, tx); sy = by(s.y0, s.y1, ty);
    const K = n.keep ??= [0, 0, 0], want = [back, sx, sy]; for (let i = 0; i < 3; i++) K[i] += (want[i] - K[i]) * (1 - Math.exp(-dt * (Math.abs(want[i]) > Math.abs(K[i]) ? 14 : 4))); eye.addScaledVector(f, -K[0]); look.addScaledVector(r, K[1] * (far + K[0])).addScaledVector(u, K[2] * (far + K[0]));
  }
  /** The play camera as it stands, said in the same way: what it looks at is where its line passes the two. */
  private here(rail: Lens, n: Now): number[] {
    const c = rail.cam, d = c.getWorldDirection(new Vector3()), m = n.bind.point('foe.Chest', new Vector3()).sub(c.position), l = d.clone().multiplyScalar(Math.max(1.4, m.dot(d))).add(c.position), e = c.position, o = Z(); o[LX] = l.x; o[LX + 1] = l.y; o[LX + 2] = l.z; o[AZ] = Math.atan2(e.x - l.x, e.z - l.z); o[OUT] = Math.hypot(e.x - l.x, e.z - l.z); o[HIGH] = e.y - l.y; o[FOV] = c.fov; return o;
  }
  private clear(a: Vector3, b: Vector3) { const w = this.world; if (!w) return 1; const k = w.ray(a, b); return k < 1 ? Math.max(0.2, k - 0.12) : 1; } private world: { ray(a: V3, b: V3): number } | null = null;
  /** What the beats throw about. Call after the bodies are joined. */
  play(sim: Sim) {
    this.world = sim.world; const n = this.now; if (!n || !this.tools) return;
    // A lamp of their own, on the side of the lens, or the two are lost in a crowd as dark as they are.
    if (n.eye) { const p = this.at(n, 'foe.Chest'), l = Math.hypot(n.eye.x - p.x, n.eye.z - p.z) || 1; this.tools.flash({ x: p.x + (n.eye.x - p.x) / l * 1.5, y: p.y + 1.1, z: p.z + (n.eye.z - p.z) / l * 1.5 }, [1, 0.72, 0.46], n.foe.spawn.kind === 'brute' ? 7 : 5, 0.25); }
    const B = n.x.beats; while (n.fired < B.length && n.t >= B[n.fired].at) this.fire(n, B[n.fired++]); this.pour(n); if (n.id === 'colossus' && n.t > 2.56 && n.t < 2.82) this.gleam(n); if (n.id === 'lightning' && n.t > 1.88 && n.t < 2.72) this.gleam(n, BOLT);
  }
  /** Firelight runs along his blade while it is behind the neck and in it: dark steel against a dark giant would not be seen. */
  private gleam(n: Now, c = STEEL) { if (n.clock - n.lit < 0.03) return; n.lit = n.clock; const h = this.at(n, 'hero.hilt'), t = this.at(n, 'hero.tip'), l = Math.hypot(t.x - h.x, t.y - h.y, t.z - h.z) || 1; this.tools!.spray.slash(h, { x: (t.x - h.x) / l, y: (t.y - h.y) / l, z: (t.z - h.z) / l }, l, 0.022, 0.05, c, 0.9); }
  /** Fire on the edge of his sword: tongues all along what has caught, laid over the whole way the steel went since the last picture, so that a stroke leaves a sheet of flame and no row of dots. */
  private brand(n: Now, B: { from: number; all: number; out: number }) {
    if (n.t < B.from || n.t > B.out) { n.edge = undefined; return; } const { spray: S, flash } = this.tools!, k = Math.min(1, (n.t - B.from) / (B.all - B.from)), left = Math.min(1, (B.out - n.t) / 0.4), h = this.at(n, 'hero.hilt'), t = this.at(n, 'hero.tip'), was = n.edge ?? { h, t }; n.edge = { h, t };
    const on = (o: { h: V3; t: V3 }, u: number): V3 => ({ x: o.h.x + (o.t.x - o.h.x) * u, y: o.h.y + (o.t.y - o.h.y) * u, z: o.h.z + (o.t.z - o.h.z) * u }), far = Math.hypot(t.x - was.t.x, t.y - was.t.y, t.z - was.t.z), steps = Math.min(9, 1 + Math.floor(far / 0.09));
    const fast = far > 0.1, R = S.rand; for (let i = 0; i < steps; i++) for (let u = 0.14; u <= 0.1 + 0.9 * k; u += 0.09) { const v = (i + R()) / steps, a = on(was, u + 0.05 * R()), b = on({ h, t }, u + 0.05 * R()); S.flames({ x: a.x + (b.x - a.x) * v, y: a.y + (b.y - a.y) * v, z: a.z + (b.z - a.z) * v }, 1, 0.03, fast ? 0.35 + 0.9 * R() : 1.2, (fast ? 0.12 + 0.2 * u : 0.13) * left, fast ? 0.26 : 0.22); }
    const m = on({ h, t }, 0.1 + 0.45 * k); flash({ x: m.x, y: m.y + 0.35, z: m.z }, [1, 0.48, 0.14], (8 + 9 * k + 2 * Math.sin(n.clock * 41)) * left, 0.12); if (n.clock - n.lit > 0.05) { n.lit = n.clock; S.coals(on({ h, t }, 0.1 + 0.9 * k), 2, 0.04, 0.04, 0.6, EMBER, 1); }
  }
  /** What a great weight leaves of a man, from the head down. */
  private press(n: Now, W: { over: readonly [number, number]; flat: number }) {
    const u = smooth((n.t - W.over[0]) / (W.over[1] - W.over[0])), r = n.bind.foe.root; r.scale.y *= 1 + (W.flat - 1) * u; const h = n.bind.foe.bone('Head'); h?.scale.setScalar(1 - 0.985 * smooth((n.t - W.over[0]) / 0.07)); if (u <= 0 || u >= 1 || n.clock < n.lit) return; n.lit = n.clock + 0.03;
    const B = this.tools!.gore.blood, y = n.foe.p.y, p = this.at(n, u < 0.3 ? 'foe.Neck1' : u < 0.55 ? 'foe.Chest' : u < 0.8 ? 'foe.Spine1' : 'foe.Hips'); for (const s of [-1, 1]) { const o = n.bind.dir([s, 0.25, -0.2], new Vector3()); B.spray(p, o, 9, 4.6, 0.3, y, 1.4, 0.35); B.gush(p, o, 1.2, y); } B.pool({ x: p.x, y: y + 0.05, z: p.z }, 0.8, 3); n.jolt = Math.max(n.jolt, 0.4);
  }
  /** A belly laid open: where it is on the wound, 0 at the breast and 1 at the loins, in the world. */
  private slit(n: Now, u: number, out: Vector3) { const q = new Quaternion(), a = new Vector3(), d = n.bind.foe; n.bind.frame('foe.Chest', a, q); out.set(0, -0.36, 0.05).multiplyScalar(d.s).applyQuaternion(q).add(a); n.bind.frame('foe.Spine1', a, q); return out.lerp(new Vector3(0, -0.20, 0.18).multiplyScalar(d.s).applyQuaternion(q).add(a), u); }
  /** While the steel runs along it, it pours over whoever is beneath; then it drips, and what was inside hangs out. */
  private unseam(n: Now, K: readonly (readonly [number, number])[]) {
    const T = this.tools!, B = T.gore.blood, y = n.foe.p.y, was = n.ripped ?? n.t, dt = Math.max(0, n.t - was); n.ripped = n.t; let i = 0; while (i < K.length - 2 && n.t > K[i + 1][0]) i++; const u = K[i][1] + (K[i + 1][1] - K[i][1]) * Math.min(1, Math.max(0, (n.t - K[i][0]) / (K[i + 1][0] - K[i][0]))); if (u <= 0) return;
    const p = this.slit(n, u, new Vector3()), side = n.bind.dir([1, 0, 0], new Vector3()).clone(), on = n.bind.dir([0, 0, 1], new Vector3()).clone();
    if (u < 1 && n.clock > n.lit) { n.lit = n.clock + 0.02; for (const s of [-1, 1]) { B.sheet(p, { x: side.x * s * 0.6 + on.x * 0.3, y: -0.7, z: side.z * s * 0.6 + on.z * 0.3 }, on, 3.4, 0.16, y); B.splash(p, { x: side.x * s * 0.7 + on.x * 0.5, y: -0.3, z: side.z * s * 0.7 + on.z * 0.5 }, 5, 3.8, 0.6, y, 1.1); } B.gush(p, { x: on.x * 0.3, y: -1, z: on.z * 0.3 }, 1.1, y); n.jolt = Math.max(n.jolt, 0.3); }
    else if (u >= 1 && n.t < n.x.kill + 0.8 && n.clock > n.lit) { n.lit = n.clock + (n.t < 1.6 ? 0.03 : 0.12); this.slit(n, (n.clock * 7.3) % 1, p); B.spray(p, { x: 0, y: -1, z: 0 }, n.t < 1.6 ? 7 : 3, 1.4, 0.35, y, 1.3, 0.3); if (n.t > 1.6 && p.y < y + 0.7) B.pool({ x: p.x, y: y + 0.05, z: p.z }, 0.42, 1.2); }
    T.coils.hold((k, out) => this.slit(n, k, out), u, dt, y);
  }
  /** Jaws pulled apart: they run while they strain, burst as they give, and pour for as long as the head is held up. */
  private maw(n: Now, [from, gives, to]: readonly [number, number, number]) {
    if (n.t < from || n.t > to || n.clock < n.lit) return; const B = this.tools!.gore.blood, y = n.foe.p.y, p = this.at(n, 'foe.Jaw'), dir = (x: number, u: number, z: number) => { const v = n.bind.dir([x, u, z], this.b); return { x: v.x, y: v.y, z: v.z }; };
    if (n.t < gives) { n.lit = n.clock + 0.05; const k = (n.t - from) / (gives - from); for (const s of [-1, 1]) B.spray(p, dir(s * 0.8, 0.2, 0.5), 2 + Math.round(4 * k), 1.2 + 1.6 * k, 0.5, y, 1.1, 0.25); return; }
    n.lit = n.clock + 0.03; const k = 1 - (n.t - gives) / (to - gives); for (const s of [-1, 1]) B.gush(p, dir(s * 0.75, 0.45 * k, 0.55), 0.5 + 1.5 * k, y, 0.08); B.spray(p, dir(0, 0.7, 0.8), 5 + Math.round(9 * k), 2 + 3.4 * k, 0.45, y, 1.3, 0.35); if (k > 0.5) B.pool({ x: p.x, y: y + 0.05, z: p.z }, 0.6, 2.4);
  }
  /** Fire going down inside a body: from its `pour` until it bursts. It is lit from within, it lights whoever kneels on it, and coals come out of the hood. */
  private pour(n: Now) {
    const from = n.x.beats.find(b => b.kind === 'pour')?.at, out = n.x.beats.find(b => b.kind === 'burst')?.at ?? n.x.dur; if (from === undefined || n.t < from) return; const { spray: S, flash } = this.tools!;
    if (!n.skins) { n.skins = []; n.bind.foe.root.traverse(o => { const l = (o as { isSkinnedMesh?: boolean }).isSkinnedMesh && o.userData.look as { fire?: number }; if (l) n.skins!.push(l); }); }
    const k = n.t < out ? smooth((n.t - from) / 0.75) : Math.max(0, 1 - (n.t - out) / 0.4); for (const l of n.skins) l.fire = n.t >= out ? -1 : k; if (n.t >= out) {
      // What was shut in comes out all at once, and goes on coming for half a second.
      const c = this.at(n, 'foe.Hips'), u = 1 - (n.t - out) / 0.45; if (u <= 0) return; flash({ x: c.x, y: c.y + 0.9, z: c.z }, [1, 0.45, 0.12], 12 + 60 * u, 0.4); if (n.t < n.lit) return; n.lit = n.t + 0.02;
S.flames({ x: c.x, y: c.y + 0.1, z: c.z }, 7, 0.2, 2.5 + 5 * u, 0.34 * (0.5 + u), 0.5); S.sparks(c, UP, 6, 4 + 6 * u, 0.8, 0.9, EMBER, n.foe.p.y); return;
    }
    const p = this.at(n, 'foe.Chest'), h = this.at(n, 'foe.Head'); flash({ x: p.x, y: p.y + 0.35, z: p.z }, [1, 0.42, 0.1], 5 + 13 * k + 2 * Math.sin(n.clock * 47), 0.35); if (n.t >= n.lit) { n.lit = n.t + 0.045; S.coals(h, 3, 0.12, 0.1, 0.8, EMBER, 1.9); if (k > 0.4) S.coals(p, 2, 0.2, 0.1, 0.7, EMBER, 1.2); }
  }
  private at(n: Now, f: string | undefined): V3 { const p = n.bind.point(f ?? 'foe.Chest', this.a); return { x: p.x, y: p.y, z: p.z }; }
  private fire(n: Now, b: Beat) {
    const { spray: S, gore: G, shock, crack, flash } = this.tools!, p = this.at(n, b.on), y = n.foe.p.y, g = { x: p.x, y: y + 0.05, z: p.z }, dir = (d: P3): V3 => { const v = n.bind.dir(d, this.b).normalize(); return { x: v.x, y: v.y, z: v.z }; }, way = b.way ? dir(b.way) : UP, blood = G.blood, dir2 = (d: P3, v: number): V3 => { const q = dir(d); return { x: q.x * v, y: q.y * v, z: q.z * v }; }, jolt = (k: number) => { n.jolt = Math.min(1, Math.max(n.jolt, k)); }; this.beat(b, p, n.id);
    if (b.lost?.length && b.at !== n.x.kill) { const d = dir(b.way ?? [0.7, 0.4, 0]); G.sever(n.foe, b.lost, { x: d.x * 3.2, y: d.y * 3.2, z: d.z * 3.2 }); };
    switch (b.kind) {
      case 'catch': S.puff(p, UP, 5, 1.6, 1, 0.22, 0.4, 0.25, y); shock.hit(p, 0.2, 0.14); jolt(0.45); break;
      case 'crack': S.chips(p, UP, 9, 3.2, 0.9, y, 0.032, BONE); blood.spray(p, dir([-0.7, 0.4, 0.4]), 11, 4.2, 0.7, y, 0.9, 0.3); blood.spray(p, UP, 6, 3, 0.8, y, 0.8, 0.2); shock.hit(p, 0.55, 0.2); jolt(0.85); break;
      case 'stab': case 'pierce': {
        const tip = this.at(n, b.kind === 'stab' && n.id === 'scissors' ? 'foe.tip' : 'hero.tip'), f = { x: tip.x, y: y + 0.03, z: tip.z }, low = tip.y < y + 0.35; if (low) { crack(f, 0.9, 12); S.sparks(f, UP, 22, 7, 0.8, 0.35, STEEL, y); S.chips(f, UP, 12, 4.5, 0.8, y, 0.05); S.skirt(f, UP, 9, 2.4, 0.3, 0.6, 0.35, y); }
        blood.spray(p, UP, 16, 4.6, 0.55, y, 1.2, 0.35); blood.spray(p, dir([-0.6, 0.5, 0.7]), 14, 5.4, 0.5, y, 1.2, 0.35); blood.spray({ x: p.x, y: y + 0.3, z: p.z }, { x: 0, y: -1, z: 0 }, 8, 2.4, 0.5, y, 1.2, 0.8); blood.pool(g, 0.7, 2.4); shock.hit(p, 0.6, 0.2); jolt(1); break; }
      case 'knee': S.skirt(g, UP, 13, 2.8, 0.4 * (n.foe.spawn.kind === 'brute' ? 2 : 1), 0.8, 0.42, y); if (n.foe.spawn.kind === 'brute') { crack(g, 2, 10); jolt(1); } else jolt(0.5); break;
      case 'flail': S.puff(g, UP, 14, 3.4, 1.4, 0.5, 0.9, 0.3, y); break;
      case 'pluck': blood.gush(p, way, 2.2, y);
      case 'tear': if (CUTS[n.id].maw) { for (const q of [1, -1]) { blood.sheet(p, dir([q, 0.7, 0.2]), dir([0, 0.3, 1]), 5.8, 0.24, y); blood.sheet(p, dir([q * 0.4, 1, 0.3]), dir([q, 0, 0.6]), 4.6, 0.18, y, 0.03); blood.gush(p, dir([q * 0.9, 0.6, 0.4]), 2.4, y); } blood.spray(p, dir([0, 0.9, 0.7]), 40, 6.4, 0.6, y, 1.7, 0.4); S.chips(p, UP, 8, 3.4, 0.9, y, 0.03, BONE); shock.hit(p, 0.6, 0.22); jolt(1); break; }
      // falls through
      case 'slide': case 'slice': /* The blade is in the neck, and that is what is to be seen. */ if (n.id === 'colossus' && b.kind === 'tear') { blood.spray(p, way, 9, 3.6, 0.35, y, 0.9, 0.3); shock.hit(p, 0.3, 0.16); jolt(0.7); break; } blood.sheet(p, b.way ? way : dir([0.3, 1, -0.2]), dir([0, 0, 1]), 5.6, 0.2, y); blood.spray(p, UP, 18, 5.6, 0.4, y, 1.3, 0.35); blood.spray(p, dir([-0.5, 0.4, 0.9]), 9, 4, 0.5, y, 1, 0.3); shock.hit(p, 0.3, 0.16); jolt(0.6); break;
      case 'cut': { if (n.id === 'scissors') { /* We look it in the face: what flies goes to the sides and behind, and the head is seen to slide. */ blood.sheet(p, dir([1, 0.05, -0.7]), dir([0, 0, 1]), 5.5, 0.12, y); blood.sheet(p, dir([-1, 0.05, -0.7]), dir([0, 0, 1]), 5.5, 0.12, y); } else { G.wound(n.foe, p, dir([-1, 0.15, 0.5]), 1, 'down', true, true); blood.sheet(p, dir([1, 0.2, 0.5]), dir([0, 0, 1]), 7.5, 0.28, y); blood.sheet(p, dir([-1, 0.2, 0.5]), dir([0, 0, 1]), 7.5, 0.28, y); blood.spray(p, dir([0, 0.8, 0.6]), 30, 6.5, 0.6, y, 1.7, 0.4); for (const d of [[0.15, 1, 0.1], [-0.3, 0.9, 0.35], [0.5, 0.8, 0.3]] as const) blood.gush(p, dir([d[0], d[1], d[2]]), 1.5, y); } flash({ x: p.x, y: p.y + 0.6, z: p.z }, STEEL, n.id === 'scissors' ? 4 : 1.5, 0.2); shock.hit(p, 0.8, 0.24); jolt(1); break; }
      case 'lay': S.sparks(p, dir([0, 0.5, 1]), 12, 4, 0.8, 0.3, STEEL, y); shock.hit(p, 0.15, 0.14); jolt(0.35); break;
      // Light runs along both edges.
      case 'hold': if (n.id === 'scissors') for (const w of ['foe', 'hero'] as const) { const t = this.at(n, `${w}.tip`), h = this.at(n, `${w}.hilt`), l = Math.hypot(t.x - h.x, t.y - h.y, t.z - h.z) || 1; S.slash(h, { x: (t.x - h.x) / l, y: (t.y - h.y) / l, z: (t.z - h.z) / l }, l, 0.012, 0.5, STEEL, 0.8); if (w === 'foe') S.flare(t, 0.16, 0.3, STEEL, 0.7); } break;
      case 'boot': S.puff(p, dir([0, 0.2, 1]), 7, 2.6, 0.7, 0.3, 0.5, 0.32, y); blood.spray(p, dir([0, 0.5, 1]), 8, 4, 0.6, y, 1.1, 0.3); shock.hit(p, 0.35, 0.16); jolt(0.7); break;
      case 'fall': case 'slam': case 'land': { if (n.x.ring && b.at === n.x.kill) this.tools!.wave(g, n.x.ring.r); const big = n.foe.spawn.kind === 'brute' ? 2 : 1, hard = b.kind === 'slam' ? 1.5 : 1, k = big * hard; S.skirt(g, UP, Math.round(14 * k), 3.4 * Math.sqrt(k), 0.5 * big, 0.95, 0.44, y, 0.4 * big); S.chips(g, UP, Math.round(8 * k), 4 * Math.sqrt(k), 0.8, y, 0.06); if (k > 1) { crack(g, 1.4 * k, 14); shock.hit(p, 0.35 * k, 0.24); } jolt(0.45 * k); blood.spray(p, UP, 8, 3, 0.8, y, 1, 0.3); break; }
      case 'climb': S.puff(p, UP, 6, 1.6, 0.8, 0.25, 0.5, 0.3, y); jolt(0.4); break;
      // The blade works in the wound.
      case 'wrench': blood.gush(p, dir([0.35, 0.8, 0.7]), 1.3, y); blood.spray(p, dir([-0.5, 0.7, 0.6]), 12, 4.4, 0.6, y, 1.2, 0.3); jolt(0.55); break;
      case 'leap': S.puff(p, UP, 6, 1.4, 0.8, 0.25, 0.4, 0.2, y); blood.spray(p, dir([0, 1, 0.4]), 14, 5, 0.5, y, 1.2, 0.3); break;
      case 'lift': S.puff(g, UP, 8, 1.8, 0.8, 0.28, 0.5, 0.3, y); jolt(0.3); break;
      case 'press': S.flare(p, 0.7, 0.16, EMBER, 1.1); S.sparks(p, UP, 16, 4.5, 0.9, 0.4, EMBER, y); flash(p, [1, 0.45, 0.12], 14, 0.3); shock.hit(p, 0.25, 0.16); jolt(0.5); break;
      case 'pour': S.flare(p, 1.1, 0.25, EMBER, 0.7); jolt(0.4); break;
      case 'freeze': S.puff(p, UP, 9, 0.9, 1.3, 0.3, 1.1, 0.35, y, FROST, 0.35); S.sparks(p, UP, 14, 2.2, 1.4, 0.7, RIME, y); flash(p, [0.45, 0.8, 1], 16, 0.35); shock.hit(p, 0.12, 0.2); jolt(0.25); break;
      case 'shatter': flash(p, [0.5, 0.85, 1], 34, 0.22); for (let i = 0; i < 4; i++) S.chips({ x: p.x, y: y + 0.35 + i * 0.4, z: p.z }, way, 26, 7.5, 1.1, y, 0.05 + i * 0.012, i & 1 ? FROST : RIME); S.sparks(p, way, 40, 8, 1.2, 0.6, RIME, y); S.puff(p, way, 14, 4.2, 1.1, 0.42, 0.9, 0.4, y, FROST, 0.3); this.ice(n.foe.p); shock.hit(p, 1, 0.3); jolt(1); break;
      case 'raise': S.flare(p, 0.3, 0.4, STEEL, 0.5); break;
      case 'mire': { // Mud is heavy: it goes up in clots and sheets, and comes straight down.
        const k = b.ticks / 9; this.tools!.mire(g, y, k); S.chips(g, UP, Math.round(34 * k), 4.6 * k, 0.75, y, 0.055, MUD); S.chips(g, UP, Math.round(24 * k), 3.2, 1.1, y, 0.03, MUD); S.puff(g, UP, 9, 2.6 * k, 0.7, 0.3, 0.5, 0.5, y, MUD, 0.25); if (b.at === n.x.kill) blood.spray(p, UP, 12, 4, 0.6, y, 1, 0.3); shock.hit(p, 0.3 * k, 0.2); jolt(0.7 * k); break; }
      case 'claw': this.tools!.mire(g, y, 0.35); S.chips(g, UP, 16, 3, 0.5, y, 0.035, MUD); jolt(0.25); break;
      // The floor comes up. It is thrown wide of them, on both sides.
      case 'quake': if (CUTS[n.id].weight) { /* One stone comes up, before whoever calls it. */ const q = this.at(n, 'stage'), d = dir([0, 0, 1]), z = CUTS[n.id].weight!.keys[0][3], f = { x: q.x + d.x * z, y: y + 0.05, z: q.z + d.z * z }; crack(f, 1.5, 14); S.skirt(f, UP, 24, 4, 0.7, 1.2, 0.5, y); S.chips(f, UP, 36, 5, 0.8, y, 0.06); S.puff(f, UP, 10, 2.6, 0.7, 0.5, 0.9, 0.35, y); shock.hit(p, 0.4, 0.25); jolt(0.8); break; }
        for (const s of [-1, 1]) { const q = this.at(n, 'stage'), d = dir([s * 0.85, 0, -2.3]), l = Math.hypot(0.85, 2.3), f = { x: q.x + d.x * l, y: y + 0.05, z: q.z + d.z * l }; crack(f, 1.7, 14); S.skirt(f, UP, 22, 4.4, 0.6, 1.3, 0.55, y); S.chips(f, UP, 34, 6.5, 0.7, y, 0.075); S.chips(f, UP, 24, 4, 0.9, y, 0.04); S.puff(f, UP, 14, 3.4, 0.7, 0.6, 1.1, 0.4, y); } crack(g, 1.2, 10); S.skirt(g, UP, 12, 3.4, 0.4, 0.9, 0.4, y); shock.hit(p, 0.7, 0.3); jolt(1.5); break;
      case 'swing': S.skirt(g, UP, 12, 3.2, 0.5, 0.7, 0.3, y); blood.spray(p, UP, 10, 3.5, 0.9, y, 1.1, 0.3); jolt(0.35); break;
      case 'splash': S.puff(p, way, 6, 2.4, 0.8, 0.25, 0.4, 0.2, y, [0.6, 0.7, 0.75], 0.2); shock.hit(p, 0.35, 0.18); jolt(0.6); break;
      case 'drown': jolt(0.2); break;
      case 'thunder': /* The sky is behind him, and he is the bolt. */ flash({ x: p.x + way.x, y: p.y + 1.2, z: p.z + way.z }, [0.7, 0.82, 1], 90, 0.5); S.flare(p, 1.6, 0.14, [1.6, 1.9, 2.4], 1); jolt(0.6); break;
      case 'kindle': S.flare(p, 0.8, 0.16, EMBER, 0.8); S.sparks(p, UP, 14, 3, 0.9, 0.5, EMBER, y); jolt(0.3); break;
      case 'spill': S.skirt(g, UP, 10, 2.4, 0.4, 0.5, 0.25, y); blood.pool(g, 1.3, 1.2); for (let i = 0; i < 6; i++) { const u = i * 1.047; blood.spray({ x: p.x + Math.cos(u) * 0.2, y: p.y - 0.05, z: p.z + Math.sin(u) * 0.2 }, { x: Math.cos(u) * 0.5, y: -0.6, z: Math.sin(u) * 0.5 }, 12, 2.6, 0.5, y, 1.5, 0.4); } blood.sheet(p, { x: 0, y: -1, z: 0 }, { x: 1, y: 0, z: 0 }, 2.6, 0.5, y); jolt(0.6); break;
      case 'grind': case 'sink': S.chips({ x: p.x, y: y + 2.1, z: p.z }, UP, 12, 1.4, 1, y, 0.035); S.skirt(g, UP, 12, 1.8, 0.6, 1, 0.45, y); jolt(0.5); break;
      case 'clap': { const top = { x: p.x, y: y + 2.05, z: p.z }, out = dir([0, 0.1, 1]), f = { x: p.x + out.x * 0.55, y: p.y, z: p.z + out.z * 0.55 }, side = dir([0, 0, 1]); // All of it goes out by the seam.
        blood.sheet(top, UP, side, 6.5, 0.1, y); blood.sheet(f, way, UP, 6.5, 0.1, y); blood.spray(top, UP, 34, 7, 0.4, y, 1.7, 0.4); blood.spray(f, way, 34, 7, 0.4, y, 1.6, 0.4); for (const h of [0.5, 0.9, 1.3, 1.7]) blood.gush({ x: f.x, y: y + h, z: f.z }, dir([0, 0.3, 1]), 1.5, y); blood.pool({ x: f.x, y: y + 0.05, z: f.z }, 1.2, 3.5);
        S.chips(top, UP, 40, 5.5, 1.1, y, 0.05); S.puff(top, UP, 16, 3.6, 0.9, 0.5, 0.9, 0.4, y); S.skirt(g, UP, 22, 4.4, 0.7, 1.2, 0.5, y); shock.hit(p, 1, 0.3); jolt(1.8); break; }
      case 'roll': S.skirt(g, UP, 12, 2.4, 0.5, 0.8, 0.35, y); S.chips(g, UP, 10, 1.8, 0.9, y, 0.035); jolt(0.3); break;
      case 'crush': { for (const d of [[1, 0.35, -0.1], [-1, 0.35, -0.1], [0.7, 0.8, -0.5], [-0.7, 0.8, -0.5]] as const) blood.gush(p, dir(d), 2.2, y); blood.sheet(p, dir([1, 0.2, 0]), dir([0, 0, 1]), 5, 0.12, y); blood.sheet(p, dir([-1, 0.2, 0]), dir([0, 0, 1]), 5, 0.12, y); blood.spray(p, UP, 26, 4.5, 0.9, y, 1.5, 0.4); blood.pool({ x: p.x, y: y + 0.05, z: p.z }, 0.9, 3); S.chips(p, UP, 18, 4.4, 0.9, y, 0.032, BONE); S.skirt(g, UP, 14, 3.2, 0.5, 0.9, 0.4, y); shock.hit(p, 0.8, 0.26); jolt(1.3); break; }
      case 'gale': S.skirt(g, UP, 18, 4.2, 0.5, 1.1, 0.5, y); for (let i = 0; i < 5; i++) { const a = i * 1.257 + n.t * 3, q = { x: g.x + Math.cos(a) * 0.7, y: y + 0.2 + i * 0.28, z: g.z + Math.sin(a) * 0.7 }; S.puff(q, { x: -Math.sin(a) * 0.9, y: 0.6, z: Math.cos(a) * 0.9 }, 5, 3.4, 0.35, 0.26, 0.7, 0.3, y); } S.chips(g, UP, 12, 3.6, 0.8, y, 0.03); shock.hit(p, 0.4, 0.24); jolt(0.5); break;
      case 'ring': break; // a coin on stone: heard, and seen for itself
      case 'toss': S.puff(p, way, 4, 2, 0.6, 0.2, 0.4, 0.2, y); break;
      case 'burst': /* It goes all ways at once. */ G.sever(n.foe, ['head'], dir2([0.9, 0.5, -0.9], 5)); G.sever(n.foe, ['armL'], dir2([-0.8, 0.5, 0.7], 4)); flash({ x: p.x, y: p.y + 0.9, z: p.z }, [1, 0.5, 0.16], 80, 0.6); S.flare({ x: p.x, y: p.y + 0.5, z: p.z }, 5, 0.28, EMBER, 1.6); S.ash(p, UP, 26, 7, 0.9, 1.6, 1, y); for (const d of [[0.5, 1, 0.2], [-0.5, 1, 0], [0, 1, -0.6]] as const) blood.gush(p, dir(d), 1.6, y); S.coals(p, 46, 0.4, 0.8, 1.5, EMBER, 4); S.sparks(p, UP, 60, 11, 1.1, 0.8, EMBER, y); crack(g, 2.6, 14); S.skirt(g, UP, 34, 6.5, 0.7, 1.1, 0.5, y, 0.4); S.puff(p, UP, 12, 3.4, 1, 0.5, 1.3, 0.5, y); S.chips(p, UP, 34, 9, 1, y, 0.05, BONE); shock.hit(p, 1, 0.34); blood.spray(p, UP, 30, 7, 1, y, 1.5, 0.4); jolt(1); break;
    }
  }
}
export const SHOW = new Show();
