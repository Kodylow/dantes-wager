import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Vector3, type Mesh } from 'three/webgpu';
import { attribute, cameraPosition, float, Fn, mix, positionGeometry, positionWorld, screenUV, select, vec2, vec3, vec4, viewportTexture } from 'three/tsl';
import type { Hit } from '../../sim/combat/moves.ts';
import type { V3 } from '../../sim/types.ts';
import { drawn, Env, glaze, noise, ramp } from '../fx/env.ts';
import { bladeAt, LEAD, TAIL, through, type Edge } from './path.ts';

const SLOTS = 6, COLS = 72, STEP = 8, SUB = 7;
/** Tip speed, in metres a second and apart from the body's own travel, at which a drawn blade begins to leave a trail, and at which the trail is whole. */
const SLOW = 5, FAST = 13;
/** Seconds before a hit from which a drawn blade is watched: an animation may come down a little early, and its trail must still be its own. */
const WATCH = 0.2;
export interface Paint { r: number; g: number; b: number; gain: number; life: number; lean: number; size: number; /** What the blade carries, by `MATTER`; 0 is steel. */ kind: number; /** 0 to 1: how far it bends the picture behind it. */ air: number }
/** Everything a trail needs to know of the one who swings, this frame. `t`: seconds into the move. `held`: standing still at contact. */
export interface Swing { hit: Hit; t: number; p: V3; yaw: number; edge: Edge | null; /** The trail may not begin before this: the hit before it is still being drawn. */ since: number }
class Ribbon {
  key: object | null = null; n = -1; hit: Hit | null = null; clock = 0; paint: Paint = { r: 1, g: 1, b: 1, gain: 1, life: 0.12, lean: 0, size: 1, kind: 0, air: 0 }; seed = 0; done = true; alive = false; tid = 0;
  /** Two histories: 0 the drawn blade, 1 the blade the data asks for. Rows are base, tip, time, strength. */
  rows = [new Float32Array(COLS * STEP), new Float32Array(COLS * STEP)]; count = [0, 0]; use = -1; prev: Edge = [0, 0, 0, 0, 0, 0]; before: Edge = [0, 0, 0, 0, 0, 0]; first: Edge = [0, 0, 0, 0, 0, 0]; was = 0; span = 0; seen = 0; path = 0; lastT = 0; lastP = { x: 0, y: 0, z: 0 }; lastYaw = 0; strong = 0; touched = false;
}
const tmp: Edge = [0, 0, 0, 0, 0, 0];
/** Ribbons laid down by the edge itself. One draw for all. Each keeps its own clock, so it lingers in the air, thinning, while its owner is held at contact. */
export class Trails {
  mesh: Mesh; /** Bent air behind the heavy ones. Drawn only while there is one. */ warp: Mesh; private slots = Array.from({ length: SLOTS }, () => new Ribbon()); private pos: BufferAttribute; private info: BufferAttribute; private tint: BufferAttribute; private made: BufferAttribute; private eye = new Vector3(); private env: Env; private shown = false; private serial = 0;
  constructor(env: Env) {
    this.env = env; const g = new BufferGeometry(), n = SLOTS * COLS * 2, make = (k: number) => { const a = new BufferAttribute(new Float32Array(n * k), k); a.setUsage(DynamicDrawUsage); return a; }, ix: number[] = [];
    g.setAttribute('position', this.pos = make(3)); g.setAttribute('rInfo', this.info = make(4)); g.setAttribute('rTint', this.tint = make(4)); g.setAttribute('rMade', this.made = make(3));
    for (let s = 0; s < SLOTS; s++) for (let i = 0; i < COLS - 1; i++) { const a = (s * COLS + i) * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } g.setIndex(ix);
    this.mesh = drawn(g, this.material(), 22); this.mesh.visible = false; this.mesh.onBeforeRender = (_r, _s, cam) => { this.eye.setFromMatrixPosition(cam.matrixWorld); }; this.warp = drawn(g, this.bent(), 21); this.warp.visible = false;
  }
  /** Call every frame for each hit that may be in the air. `key` is the move in progress, so a new move is a new trail and a broken one stops where it was. */
  follow(key: object, n: number, s: Swing, paint: () => Paint) {
    const u = through(s.hit, s.t); let r = this.slots.find(q => q.key === key && q.n === n);
    if (!r) { if (s.t < Math.max(s.since, s.hit.from - (s.hit.way === 'thrust' ? LEAD : WATCH)) || u >= 1) return; r = this.slots.find(q => !q.alive) ?? this.slots.reduce((a, b) => a.tid < b.tid ? a : b); r.key = key; r.n = n; r.tid = ++this.serial; r.seed = (this.serial * 0.377) % 1; r.hit = s.hit; Object.assign(r.paint, paint()); r.clock = 0; r.count[0] = r.count[1] = 0; r.use = -1; r.seen = 0; r.path = 0; r.strong = 0; r.done = false; r.alive = true; r.lastT = s.t - 1e-4; Object.assign(r.lastP, s.p); r.lastYaw = s.yaw; }
    r.touched = true; if (r.done || s.t <= r.lastT) return; const h = s.hit, dt = s.t - r.lastT, C = r.clock, env = (t: number) => Math.min(1, Math.max(0, (t - h.from + LEAD) / LEAD)) * Math.min(1, Math.max(0, (h.to + TAIL - t) / TAIL)), ease = (t: number) => Math.min(1, Math.max(0, (h.to + TAIL * 1.6 - t) / TAIL));
    if (s.edge) {
      const e = s.edge, a = r.prev, z = r.before; let on2 = 0; if (!r.seen) { this.row(r, 0, e, C, 0); }
      else { const tx = e[3] - a[3] - s.p.x + r.lastP.x, ty = e[4] - a[4] - s.p.y + r.lastP.y, tz = e[5] - a[5] - s.p.z + r.lastP.z; const sp = Math.hypot(tx, ty, tz) / dt, on = Math.min(1, Math.max(0, (sp - SLOW) / (FAST - SLOW))); r.path = Math.max(r.path, on);
        // A curve through the places of the edge: a blade that turns 60 degrees in a frame must leave no corners. The last stretch was a guess at where it was going; now that is known, it is laid again.
        const g = r.first; if (r.seen > 2) { r.count[0] -= SUB; this.bend(r, g, z, a, e, C - dt - r.span, C - dt, r.was, r.strong); }
        this.bend(r, z, a, e, null, C - dt, C, r.strong, on * ease(s.t)); r.was = r.strong; r.span = dt; on2 = on * ease(s.t); }
      for (let j = 0; j < 6; j++) { r.first[j] = r.seen ? z[j] : e[j]; z[j] = r.seen ? a[j] : e[j]; a[j] = e[j]; } r.strong = on2; r.seen++;
    }
    for (let i = 1; i <= SUB; i++) { const w = i / SUB, t = r.lastT + dt * w, q = through(h, t); if (q < 0 || q > 1) continue; const p = { x: r.lastP.x + (s.p.x - r.lastP.x) * w, y: r.lastP.y + (s.p.y - r.lastP.y) * w, z: r.lastP.z + (s.p.z - r.lastP.z) * w }; this.row(r, 1, bladeAt(h, q, r.paint.lean, r.paint.size, p, s.yaw, tmp), C - dt * (1 - w), env(t)); }
    r.lastT = s.t; Object.assign(r.lastP, s.p); r.lastYaw = s.yaw;
    // The data draws the swing only for a hand whose blade has not stirred by the time it should bite.
    if (r.use < 0) { if (r.path > 0.25) r.use = 0; else if (s.t >= h.from - 0.02 && !(s.edge && r.seen < 4) /* one that follows close on another has only just begun to be watched */) r.use = 1; }
    if (s.t >= h.to + TAIL * (r.use ? 1 : 1.6)) r.done = true;
  }
  /** Lays one stretch from `b` to `c`, coming from `a` and going on to `d`. Without `d` it carries on as it was turning. */
  private bend(r: Ribbon, a: Edge, b: Edge, c: Edge, d: Edge | null, t0: number, t1: number, s0: number, s1: number) {
    for (let i = 1; i <= SUB; i++) { const w = i / SUB, w2 = w * w, w3 = w2 * w; for (let j = 0; j < 6; j++) { const run = c[j] - b[j], m = (c[j] - a[j]) / 2, n = d ? (d[j] - b[j]) / 2 : run * 1.5 - m * 0.5; tmp[j] = (2 * w3 - 3 * w2 + 1) * b[j] + (w3 - 2 * w2 + w) * m + (3 * w2 - 2 * w3) * c[j] + (w3 - w2) * n; } this.row(r, 0, tmp, t0 + (t1 - t0) * w, s0 + (s1 - s0) * w); }
  }
  private row(r: Ribbon, k: number, e: Edge, t: number, on: number) {
    const d = r.rows[k]; if (r.count[k] === COLS) { d.copyWithin(0, STEP); r.count[k]--; } const o = r.count[k]++ * STEP; for (let j = 0; j < 6; j++) d[o + j] = e[j]; d[o + 6] = t; d[o + 7] = on;
  }
  /** `held(key)`: whether the owner of this move stands still at contact. */
  update(dt: number, held: (key: object) => boolean) {
    let any = false, air = false;
    for (let s = 0; s < SLOTS; s++) { const r = this.slots[s]; if (!r.alive) continue; if (!r.touched) r.done = true; r.touched = false; r.clock += held(r.key!) ? dt * 0.8 : dt; const k = Math.max(0, r.use), last = r.count[k] ? r.rows[k][(r.count[k] - 1) * STEP + 6] : r.clock; if (r.done && (r.clock - last > r.paint.life || r.use < 0)) { r.alive = false; r.key = null; this.blank(s); continue; } any = true; air ||= r.paint.air > 0; if (r.use >= 0) this.lay(s, r); else this.blank(s); }
    if (any || this.shown) this.pos.needsUpdate = this.info.needsUpdate = this.tint.needsUpdate = this.made.needsUpdate = true; this.mesh.visible = any; this.warp.visible = air; this.shown = any;
  }
  private blank(s: number) { this.pos.array.fill(0, s * COLS * 6, (s + 1) * COLS * 6); }
  private lay(s: number, r: Ribbon) {
    const d = r.rows[r.use], n = r.count[r.use], P = this.pos.array as Float32Array, I = this.info.array as Float32Array, C = this.tint.array as Float32Array, M = this.made.array as Float32Array, W = r.paint, lance = r.hit!.way === 'thrust', E = this.eye; let far = 0;
    for (let i = 0; i < COLS; i++) {
      const o = Math.max(0, Math.min(i, n - 1)) * STEP, v = (s * COLS + i) * 2, back = Math.max(0, Math.min(i, n - 1) - 1) * STEP; far += Math.hypot(d[o + 3] - d[back + 3], d[o + 4] - d[back + 4], d[o + 5] - d[back + 5]) * +(i < n);
      let bx = d[o], by = d[o + 1], bz = d[o + 2], tx = d[o + 3], ty = d[o + 4], tz = d[o + 5];
      if (lance) { // A thrust leaves no arc: a thin lance of air along the travel of the point, turned to the eye.
        const q = Math.min(n - 1, Math.max(1, Math.min(i, n - 1))) * STEP, ax = d[q + 3] - d[q - STEP + 3], ay = d[q + 4] - d[q - STEP + 4], az = d[q + 5] - d[q - STEP + 5], ex = E.x - tx, ey = E.y - ty, ez = E.z - tz; let sx = ay * ez - az * ey, sy = az * ex - ax * ez, sz = ax * ey - ay * ex; const l = Math.hypot(sx, sy, sz) || 1, w = 0.13 * W.size; sx *= w / l; sy *= w / l; sz *= w / l; bx = tx - sx; by = ty - sy; bz = tz - sz; tx += sx; ty += sy; tz += sz;
      }
      const w = v * 3; P[w] = bx; P[w + 1] = by; P[w + 2] = bz; P[w + 3] = tx; P[w + 4] = ty; P[w + 5] = tz; const age = Math.min(1, Math.max(0, (r.clock - d[o + 6]) / W.life)), on = d[o + 7] * +(n > 1);
      for (let j = 0; j < 2; j++) { const a = (v + j) * 4; I[a] = age; I[a + 1] = j; I[a + 2] = d[o + 7] * +(n > 1); M[(v + j) * 3] = lance ? 1 : 0; M[(v + j) * 3 + 1] = W.kind; M[(v + j) * 3 + 2] = W.air; I[a + 3] = far + r.seed * 9; C[a] = W.r; C[a + 1] = W.g; C[a + 2] = W.b; C[a + 3] = W.gain * on; }
    }
  }
  /** How much of the smear there is at a point: nothing over the inner blade, broad and soft over the outer half, and drawn in to a thread at the tip as it ages, so that the old end of an arc is a point and never the square edge of a sheet. */
  private shape() {
    const info = attribute<'vec4'>('rInfo', 'vec4'), made = attribute<'vec3'>('rMade', 'vec3'), age = info.x.toVar(), v = info.y.toVar(), left = age.oneMinus().toVar(), inner = age.mul(0.68).add(0.24);
    const cut = ramp(inner, inner.add(age.mul(-0.36).add(0.48)), v).mul(ramp(1, 0.86, v)), mid = v.sub(0.5).abs().mul(2), air = ramp(left.mul(0.85).add(0.1), 0, mid);
    return { info, made, age, v, left, band: mix(cut, air, made.x).toVar() };
  }
  private bent() {
    const E = this.env, m = glaze(), view = viewportTexture(); m.positionNode = positionGeometry;
    m.colorNode = Fn(() => {
      const { info, made, left, v, band } = this.shape(), k = band.mul(left).mul(made.z).mul(info.z).mul(ramp(0.5, 1.6, positionWorld.distance(cameraPosition))).mul(E.clear()).toVar();
      const n = noise().sample(vec2(info.w.mul(0.06), v.mul(0.5))).toVar(), pull = n.rg.sub(0.5).mul(k).mul(0.085).toVar(), c = view.sample(screenUV.add(pull)).rgb.add(view.sample(screenUV.add(pull.mul(0.6))).rgb).add(view.sample(screenUV.add(pull.mul(1.4))).rgb).div(3).min(8), on = ramp(0, 0.2, k);
      return vec4(c.mul(on), on);
    })();
    return m;
  }
  private material() {
    const E = this.env, m = glaze(), tint = attribute<'vec4'>('rTint', 'vec4'); m.positionNode = positionGeometry;
    m.colorNode = Fn(() => {
      const { info, made, age, v, left, band } = this.shape(), kind = made.y, is = (n: number) => kind.sub(n).abs().lessThan(0.5);
      // Streaked along the travel, as film would streak it: fine across the blade, long along the cut. No line anywhere: the eye should get the arc and not a shape.
      const fine = noise().sample(vec2(info.w.mul(0.03), v.mul(0.55))).r, grain = noise().sample(vec2(info.w.mul(0.05).add(0.4), v.mul(1.5))).toVar(), streak = ramp(0.25, 0.8, fine.mul(0.6).add(grain.g.mul(0.4))).toVar();
      const head = ramp(0.3, 0, age).toVar(), fall = left.pow(3).mul(0.85), crest = ramp(0.62, 0.88, v).mul(ramp(1, 0.9, v)).mul(left.pow(3)), steel = band.mul(fall).mul(streak.mul(0.75).add(0.25)).mul(head.mul(0.75).add(0.4)).add(crest.mul(0.3)).toVar();
      // Fire is eaten into tongues, water into strings; frost glitters; earth covers and gives no light of its own.
      const lick = noise().sample(vec2(info.w.mul(0.11), v.mul(0.35).sub(E.clock.mul(0.9)))).r, tongue = ramp(age.mul(0.5).add(0.18), age.mul(0.5).add(0.6), lick.add(v.mul(0.15))).mul(1.5), glitter = ramp(0.72, 0.95, noise().sample(vec2(info.w.mul(0.7), v.mul(2.3))).a).mul(2.2).add(0.7), strings = ramp(0.45, 0.8, grain.b.add(grain.r.mul(0.3))).mul(1.4).add(0.3);
      const much = steel.mul(select(is(1), tongue, select(is(2), glitter, select(is(5), strings, float(1))))).toVar(), near = ramp(0.35, 1.3, positionWorld.distance(cameraPosition)), k = tint.w.mul(near).mul(E.clear());
      const hue = select(is(1), mix(vec3(1.7, 0.95, 0.34), vec3(1.5, 0.2, 0.03), age.mul(1.6).min(1)), mix(tint.rgb, vec3(tint.r.max(tint.g).max(tint.b)), head.mul(0.35))), cover = select(is(4), float(1.5), select(is(5), float(0.6), select(is(7), float(2), float(0.2))));
      return vec4(hue.mul(much).mul(k), much.mul(cover).mul(k.min(1)).min(0.92));
    })();
    return m;
  }
}
