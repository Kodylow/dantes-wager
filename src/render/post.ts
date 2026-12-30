import { DataTexture, HalfFloatType, NoToneMapping, RenderPipeline, RGBAFormat, Vector2, Vector3, Vector4, Matrix4, type Texture, type Camera, type PerspectiveCamera, type Scene, type WebGPURenderer } from 'three/webgpu';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import type { Sim } from '../sim/sim.ts';
import type { Mood } from '../sim/types.ts';
import { enlarged, small, smoothed } from './post/air.ts';
import { contact, occlusion } from './post/ao.ts';
import { Feel } from './post/feel.ts';
import { Grade, luma, MOOD } from './post/grade.ts';
import { blurAt, coc, swept } from './post/lens.ts';
import { Eye, makeMeter, Shafts } from './post/light.ts';
import { ENGRAVE, engrave, engraved, hatchPage } from './post/ink.ts';
import { Mist } from './post/mist.ts';
import { finer, marks, past, said, TURN, type Past } from './post/past.ts';
import { without } from './without.ts';
import { abs, pass, texture, uniform } from 'three/tsl';
import { tsl, type N } from './post/nodes.ts';
import { readQuality, saveQuality, SETTINGS, type Quality } from './post/quality.ts';
export type { Quality } from './post/quality.ts';
const { dot, exp, exp2, float, Fn, getViewPosition, hash, length, log2, max, min, mix, normalize, pow, screenCoordinate, screenSize, rtt, screenUV, smoothstep, sqrt, uniformArray, uv, vec2, vec3, vec4 } = tsl;
/** Figures kept clean of world-fixed ink: the player and the nearest foes. */
const BODIES = 6;
/** Printing depth: mean log2 brightness the frame is brought towards, how hard light parts from its surroundings, and from the frame as a whole. */
const METER = -4.25, DODGE = 0.26, CONTRAST = 0.16;
/**
 * Final image. One pipeline per level.
 * At the size the scene is drawn: scene -> occlusion -> abyss haze -> shafts, mist. Then, from past frames (post/past.ts), a steady picture the size of the screen.
 * At the size of the screen: lens -> bloom -> metering, dodge and burn -> filmic curve and mood grade -> engraving -> ire and injury -> vignette, grain.
 * `split` shows the untouched render on the left of that screen fraction, for judging the look: 0 off, 1 all raw. Also `?post=split` and `?post=off`.
 */
/** Thirty looks laid over each other round off the finest detail. This gives it back, never beyond what stands next to it, so that no bright line is drawn round anything. */
const CRISP = 0.85;
export class Post {
  readonly feel: Feel; readonly mist = new Mist(); private rp: RenderPipeline; private grade = new Grade(); private mood: Mood | null = null; private parts: { dispose(): void }[] = [];
  /** Figures to keep clean of world-fixed ink in place of the player and foes: feet position and radius. Null: the sim's own. At most six are read. */
  figures: { x: number; y: number; z: number; r: number }[] | null = null;
  /** Sharp distance in metres and strength 0..1. Null, as in play, costs nothing. */
  focus: { dist: number; amount: number } | null = null;
  private still = Object.assign(new DataTexture(new Uint16Array(4), 1, 1, RGBAFormat, HalfFloatType), { needsUpdate: true }); private bend = texture(this.still) as N;
  /** Screen bending for heat and shock: a half-float texture whose red and green are offsets as a fraction of the screen, y down. Null: none. */
  get warp(): Texture | null { return this.bend.value === this.still ? null : this.bend.value; } set warp(t: Texture | null) { this.bend.value = t ?? this.still; }
  /** Depth of the scene as a node, for effects drawn after it. Changes when the quality does. */
  depth: N = null;
  private before: Past | null = null; private sized: [{ setResolutionScale(k: number): unknown }, number][] = []; private part = 1; private frame = 0; private drew = -1; private wide = 0; private tall = 0; private size = new Vector2();
  /** Whether past frames are laid over this one. Not with the engraving, whose lines are one pixel wide. */ static get steady() { return !ENGRAVE && !without('past'); }
  /** How large the scene is drawn, as a share of the screen's own width and height. */
  get share() { return this.part; } set share(k: number) { if (k === this.part) return; this.part = k; this.scale(); }
  private scale() { finer(this.part * SETTINGS[this.q].scale); for (const [o, k] of this.sized) o.setResolutionScale(k * this.part); }
  private shafts: Shafts | null = null; private pupil: Eye | null = null; private renderer: WebGPURenderer; private scene: Scene; private cam: PerspectiveCamera; private q: Quality; private time = 0; private eye: number | null = null;
  /** Off for whoever has asked for less motion. */
  sweep = true;
  private past = uniform(new Matrix4()) as N; private seen = new Matrix4(); private stood = new WeakMap<object, Vector3>(); private strides = Array.from({ length: BODIES }, () => new Vector4()); private from = new Vector3(); private faced = new Vector3();
  private bodies = Array.from({ length: BODIES }, () => new Vector4()); private u = { split: uniform(0), ink: engraved, seed: uniform(0), level: uniform(0), sullen: uniform(0), righteous: uniform(0), wrath: uniform(0), hurt: uniform(0), low: uniform(0), dead: uniform(0), shutter: uniform(0), near: uniform(26), far: uniform(0), pulse: uniform(0), focus: uniform(0), sharp: uniform(8) };
  constructor(r: WebGPURenderer, scene: Scene, cam: Camera, quality: Quality = readQuality()) {
    this.renderer = r; this.scene = scene; this.cam = cam as PerspectiveCamera; this.q = quality; r.toneMapping = NoToneMapping; // the curve is ours, below
    let still = false; try { still = matchMedia('(prefers-reduced-motion: reduce)').matches; const p = new URLSearchParams(location.search).get('post'); this.split = p === 'off' ? 1 : p === 'split' ? 0.5 : 0; } catch { /* no DOM */ }
    this.feel = new Feel(still); this.rp = new RenderPipeline(r); this.build();
  }
  get split() { return this.u.split.value; } set split(v: number) { this.u.split.value = v; }
  /** Strength of the engraved lines, 0 to 1. */
  get ink() { return this.u.ink.value; } set ink(v: number) { this.u.ink.value = v; }
  get quality() { return this.q; }
  /** Rebuilds the pipeline and remembers the choice. */
  setQuality(q: Quality) { saveQuality(q); if (q === this.q) return; this.q = q; this.free(); this.build(); this.rp.needsUpdate = true; }
  /** Builds the picture again, after parts of it were left out or let back in (without.ts). */
  redo() { this.free(); this.build(); this.rp.needsUpdate = true; }
  private build() {
    const s = SETTINGS[this.q], { u, grade: g, cam } = this, steady = Post.steady, sp = pass(this.scene, cam, steady ? { samples: 0 } : {}); this.sized = [[sp, s.scale]]; if (steady) sp.setMRT(marks()); this.parts.push(sp);
    const colour = sp.getTextureNode('output') as N, depth = this.depth = sp.getTextureNode('depth') as N;
    const inv = uniform(cam.projectionMatrixInverse), world = uniform(cam.matrixWorld) as N, proj = uniform(cam.projectionMatrix) as N, projY = uniform(1).onRenderUpdate(() => cam.projectionMatrix.elements[5]) as N, far = uniform(1).onRenderUpdate(() => cam.far) as N, aspect = screenSize.x.div(screenSize.y) as N;
    const viewAt = (p: N): N => getViewPosition(p, depth.sample(p).r, inv), zAt = (p: N): N => viewAt(p).z.negate(), eyeAt = (world.mul(vec4(0, 0, 0, 1))).xyz as N;
    // Half-size pixels lie on the corners between depth's own. Read one of the four, always the same one, or flat ground seen aslant comes out in bands.
    const grid = vec2(tsl.textureSize(depth) as N), still = (p: N): N => viewAt(tsl.floor(p.mul(grid).add(0.25)).add(0.5).div(grid));
    // Occlusion (r) and mist (b) are slow to change across a surface, so both are worked out at half size, side by side.
    const thin = s.ao || s.mist ? small(p => {
      const c = still(p).toVar(), d = world.mul(vec4(c, 1)).xyz.sub(eyeAt).toVar();
      const shade = s.ao ? occlusion(s.ao, p, c, still, far, projY, aspect, float(1.1), TURN).toVar() : float(1);
      if (s.contact && !without('contact')) shade.mulAssign(mix(1, contact(s.contact, c, normalize(vec4(g.sun, 0).mul(world).xyz), q => still(q).z.negate(), q => { const h = proj.mul(vec4(q, 1)).toVar(); return h.xy.div(h.w).mul(vec2(0.5, -0.5)).add(0.5); }, TURN), 0.7));
      return vec4(shade, c.z.negate(), s.mist ? this.mist.at(eyeAt, tsl.normalize(d), length(d).toVar(), s.mist) : 0, 1);
    }, 0.5) : null, veils = thin && smoothed(thin, 0.5, 40); if (thin && veils) { this.parts.push(thin, veils); this.sized.push([thin, 0.5 * s.scale], [veils, 0.5 * s.scale]); }
    const shafts = this.shafts = s.shafts ? new Shafts(this.scene, s.shafts, still, world, eyeAt) : null; if (shafts) { this.parts.push(shafts); for (const n of shafts.nodes) this.sized.push([n, 0.25 * s.scale]); }
    const bodies = uniformArray(this.bodies, 'vec4') as N, strides = uniformArray(this.strides, 'vec4') as N;
    const onBody = (w: N, i: number): N => { const b = bodies.element(i), d = w.sub(b.xyz); return (float(1).sub(smoothstep(b.w.mul(0.85), b.w, length(d.xz)))).mul(smoothstep(0.03, 0.1, d.y)).mul(float(1).sub(smoothstep(b.w.mul(2.9), b.w.mul(3.1), d.y))).mul(b.w.greaterThan(0).select(1, 0)); };
    // Everything that is read from the scene's own depth is laid on while the picture still has that size, so that what is grainy in it is smoothed by the frames to come.
    const lit = rtt(Fn(() => {
      const p = uv().toVar(), raw = colour.sample(p).toVar(), v = viewAt(p).toVar(), z = v.z.negate().toVar(), dist = length(v).toVar();
      const w = (world.mul(vec4(v, 1))).xyz.toVar(), ray = normalize(w.sub(eyeAt)).toVar(), solid = (float(1).sub(smoothstep(far.mul(0.6), far.mul(0.9), dist))).toVar(), body = float(0).toVar();
      for (let i = 0; i < BODIES; i++) body.assign(max(body, onBody(w, i)));
      const c = raw.rgb.max(0).toVar();
      // Occlusion touches only what is dim: flame and sky keep their light.
      const over = veils ? enlarged(veils, p, z, 40) : null;
      if (s.ao) c.mulAssign(mix(1, mix(over.x, 1, body.mul(0.5)), (float(1).sub(smoothstep(0.5, 1.5, luma(c)))).mul(solid).mul(0.85)));
      if (ENGRAVE && s.contour) {
        // 1/z is linear across any flat face, so its second difference is zero except at an edge. Positive means the world falls away behind.
        const iz = (q: N): N => float(1).div(zAt(q)), o = vec2(1).div(screenSize).mul(1.25), sum = iz(p.add(vec2(o.x, 0))).add(iz(p.sub(vec2(o.x, 0)))).add(iz(p.add(vec2(0, o.y)))).add(iz(p.sub(vec2(0, o.y))));
        // A body has folds and plates, not ledges: it is drawn by its own light, and keeps the least line where it stands clear of what is behind.
        const flesh = smoothstep(0.45, 0.2, abs(raw.a.sub(0.5))).toVar(), drop = (float(1).sub(sum.mul(z).mul(0.25))).toVar(), lip = mix(smoothstep(0.012, 0.12, drop), smoothstep(0.3, 0.7, drop).mul(0.1), flesh).mul(solid).mul(exp(dist.div(-70))).mul(engraved);
        c.addAssign(mix(g.haze.mul(2), g.light.mul(0.05), 0.7).mul(lip).mul(mix(0.6, 0.3, body)).add(c.mul(lip).mul(mix(0.5, 0.25, body))));
      }
      // Depth pools below the traveller, so a drop reads as a drop. Capped: a landing must stay visible through it.
      const sink = smoothstep(3, 45, u.level.sub(w.y)).mul(float(1).sub(exp(dist.mul(g.density).mul(-1.6).sub(dist.mul(0.004))))).mul(solid).mul(0.55);
      const toward = pow(dot(ray, g.sun).max(0), 10), air = (float(1).sub(exp(dist.mul(g.density).mul(-0.7)))).mul(solid);
      c.assign(mix(c, g.haze, sink)); c.addAssign(g.glow.mul(toward).mul(air));
      // Shafts are the key light seen on the air itself, brightest looking towards it.
      if (shafts) { const sh = enlarged(shafts.node, p, z, 14, 2).x; c.addAssign(g.beam.mul(sh.mul(pow(dot(ray, g.sun).mul(0.5).add(0.5), 3).mul(0.5).add(0.1)))); }
      if (s.mist) { const veil = over.y.mul(body.mul(0.55).oneMinus()).toVar(); c.assign(mix(c, this.mist.colour(g.haze, g.beam, ray, g.sun), veil)); }
      return vec4(c, body);
    })(), null, null, { depthBuffer: false } as never) as N; this.parts.push(lit); this.sized.push([lit, s.scale]);
    const before = this.before = steady ? past(lit, depth, sp.getTextureNode('moved') as N, cam) : null, seen = before ? before.node : lit, moved = steady ? sp.getTextureNode('moved') as N : null; if (before) this.parts.push(before);
    // A mirror glint of the moon on wet stone is thousands of times brighter than white: uncapped, one such point washed out the whole screen.
    const glow = bloom(vec4(seen.rgb.max(0).min(16), 1), 0.22, 0.55, 1.0) as N; glow.smoothWidth.value = 0.6; glow.setResolutionScale(s.bloomScale); this.parts.push(glow);
    const meter = makeMeter(seen), pupil = this.pupil = new Eye(meter.whole), held = pupil.level; this.parts.push(...meter.parts, pupil);
    this.rp.outputNode = Fn(() => {
      const p = screenUV.add(this.bend.sample(screenUV).xy).clamp(0.0005, 0.9995).toVar(), px = vec2(1).div(screenSize), whole = seen.sample(p).toVar(), v = viewAt(p).toVar(), z = v.z.negate().toVar(), dist = length(v).toVar();
      const w = (world.mul(vec4(v, 1))).xyz.toVar(), solid = (float(1).sub(smoothstep(far.mul(0.6), far.mul(0.9), dist))).toVar();
      const body = whole.a.clamp(0, 1).toVar();
      const c = whole.rgb.max(0).toVar(); if (before) { const o = px.toVar(), near = [vec2(o.x, 0), vec2(o.x.negate(), 0), vec2(0, o.y), vec2(0, o.y.negate())].map(d => seen.sample(p.add(d)).rgb.max(0).toVar()), lo = near.reduce((a, b) => min(a, b)).min(c).toVar(), hi = near.reduce((a, b) => max(a, b)).max(c).toVar(); c.assign(c.add(c.sub(near.reduce((a, b) => a.add(b)).mul(0.25)).mul(CRISP)).clamp(lo, hi)); }
      const soft = coc(dist, u.sharp).mul(u.focus).toVar(); c.assign(blurAt(seen, c, soft, (q: N): N => coc(length(viewAt(q)), u.sharp).mul(u.focus), p, u.focus, aspect));
      if (s.lens && !(without('blur') && without('depth'))) {
        // Where this point stood a moment ago: the world as the camera saw it then, a body carried along with its own stride.
        const gone = vec3(0).toVar(); if (!moved) { const most = float(0).toVar(); for (let i = 0; i < BODIES; i++) { const on = onBody(w, i).toVar(); gone.assign(on.greaterThan(most).select(strides.element(i).xyz, gone)); most.assign(max(most, on)); } }
        const was = this.past.mul(vec4(w.sub(gone), 1)).toVar(), told = moved ? moved.load(tsl.ivec2(p.mul(grid))).toVar() : null, far0 = p.sub(was.xy.div(was.w.max(0.01)).mul(vec2(0.5, -0.5)).add(0.5)), run = (told ? said(told).select(told.xy.mul(vec2(0.5, -0.5)), far0) : far0).mul(u.shutter).mul(solid).toVar(), long = length(run.mul(vec2(aspect, 1))).max(1e-5);
        c.assign(swept(seen, c, p, run.mul(min(1, float(0.02).div(long))), smoothstep(u.near, u.near.mul(3).add(12), dist).mul(u.far), z, zAt, aspect));
      }
      const crisp = float(1).sub(smoothstep(0.02, 0.35, soft)).toVar();
      c.addAssign(glow.rgb);
      // Meter, then dodge and burn: the frame is brought towards one printing depth, and light parts from dark within it.
      const wide = meter.around(p).toVar(), lum = log2(luma(c).max(0.0004)).toVar(), lift = float(METER).sub(held).mul(0.4).clamp(-0.7, 1.2).toVar();
      c.mulAssign(exp2(lift.add(lum.sub(wide).clamp(-2.5, 2.5).mul(DODGE)).add(lum.sub(held).clamp(-4, 3).mul(CONTRAST)).max(lift.sub(0.35).mul(body).sub(body.oneMinus().mul(9)))));

      const y = g.tone(c).toVar(), tone = sqrt(luma(y)).toVar(), near = sqrt(luma(g.tone(vec3(exp2(wide.add(lift)))))).max(0.06).toVar(), t = mix(tone, tone.div(near).mul(0.46), 0.6).clamp(0, 1).toVar(), r = length((p.sub(0.5)).mul(vec2(1.42, 1.3))).toVar();
      // The engraving. Ink minus its own average: lines model the shade without darkening it.
      const pitch = max(3.2, screenSize.y.mul(0.005)), least = dist.div(projY).mul(px.y).mul(0.6), cut = (ENGRAVE ? mix(engrave(w, least, t, pitch, s.cross), hatchPage(screenCoordinate.xy, t, pitch), body) : vec2(0.6)).toVar();
      const amount = u.ink.mul(crisp).mul(mix(mix(0.5, 0.78, smoothstep(0.5, 0.2, t)), 0.3, body)).mul(solid).mul(mix(1, 0.35, smoothstep(25, 120, dist))).mul(smoothstep(230, 140, dist)).toVar();
      const line = cut.x.sub(cut.y).mul(amount).toVar(); if (ENGRAVE) y.mulAssign(float(1).sub(line));
      // In true black there is nothing to darken, so the burin lifts light out of it.
      const pit = smoothstep(0.16, 0.0, tone).mul(solid).toVar(); if (ENGRAVE) y.addAssign(g.shadow.mul(0.006).mul(pit).mul(float(1).sub(cut.x)).mul(u.ink)); y.addAssign(g.shadow.mul(0.003).mul(body).mul(smoothstep(0.25, 0.0, tone)));

      const l = () => luma(y);
      // Sullen: the colour goes out of the world, less so on figures.
      y.assign(mix(y, vec3(0.93, 1.0, 1.08).mul(l()), u.sullen.mul(mix(0.26, 0.12, body)) /* a chill, not a grey picture: that read as a fault */)); y.mulAssign(float(1).sub(u.sullen.mul(0.06)));
      // Righteous: ember light catches the cut lines at the rim of the page.
      const rim = smoothstep(0.42, 1.0, r).toVar(); y.addAssign(vec3(1.0, 0.5, 0.16).mul(u.righteous).mul(rim).mul(float(0.008).add(float(1).sub(cut.x).mul(solid).mul(0.035)).add(l().mul(0.6))));
      // Wrath: the edges close to red-black. The middle, where the fight is, gains contrast; foes at the edge keep their shape.
      const shut = smoothstep(0.34, 0.86, r.add(u.pulse.mul(0.03))).mul(u.wrath).mul(mix(1, 0.6, body)).toVar();
      y.assign(mix(y, vec3(0.62, 0.035, 0.02).mul(l().mul(0.55).add(float(1).sub(cut.x).mul(solid).mul(0.02))), shut)); y.mulAssign(mix(vec3(1), vec3(1.18, 0.95, 0.9), u.wrath.mul(float(1).sub(shut))));
      // Injury: a red blow from the edges, then a heartbeat while health is low.
      const wound = u.hurt.mul(0.3).add(u.low.mul(float(0.3).add(u.pulse.mul(0.25)))).clamp(0, 1).mul(smoothstep(0.38, 1.0, r)).toVar();
      y.assign(mix(y, mix(y, vec3(l()), 0.5), u.low.mul(0.6))); y.assign(mix(y, vec3(0.42, 0.012, 0.01).mul(l().add(0.35)), wound));
      y.assign(mix(y, vec3(l().mul(0.35)), u.dead.mul(0.85)));
      y.mulAssign(float(1).sub(smoothstep(0.45, 1.1, r).mul(0.42)));
      // Grain in roughly perceptual space, which also dithers the long dark gradients.
      const n = hash(screenCoordinate.x.add(screenCoordinate.y.mul(4099)).add(u.seed)).sub(0.5).mul(mix(0.02, 0.01, tone)); const q = sqrt(y.max(0)).add(n).max(0); y.assign(q.mul(q));
      return vec4(mix(y, min(colour.sample(p).rgb, 1), p.x.lessThan(u.split).select(1, 0)), 1);
    })(); this.scale();
  }
  render(sim: Sim, dt: number) {
    const { u, feel: f, bodies: b } = this, P = sim.player; const mood = MOOD.now ?? sim.level.mood; if (this.mood !== mood || MOOD.moved) { MOOD.moved = false; this.grade.set(this.mood = mood); this.mist.set(mood); } this.mist.clock.value += dt; this.mist.here.value += (MOOD.mist - this.mist.here.value) * (1 - Math.exp(-dt * 1.5));
    f.update(sim, dt); for (const k of ['sullen', 'righteous', 'wrath', 'hurt', 'low', 'dead', 'pulse'] as const) u[k].value = f[k];
    // Haze follows the traveller's height slowly, so a jump does not pump the depths.
    this.eye = this.eye === null || Math.abs(this.eye - P.p.y) > 60 ? P.p.y : this.eye + (P.p.y - this.eye) * (1 - Math.exp(-dt * 0.8)); u.level.value = this.eye; this.mist.follow(P.p.y, P.state !== 'air' && P.state !== 'fly' && P.state !== 'dive', dt);
    this.time += dt; u.seed.value = Math.floor(this.time * 24) % 97 * 7919; // grain at 24 fps, like film
    for (const v of b) v.w = 0;
    // The shutter: the world as it was seen a frame ago, and how far each body has walked since. A cut is not a movement.
    const cam = this.cam; cam.updateMatrixWorld(); const E = cam.matrixWorld.elements, here = new Vector3(E[12], E[13], E[14]), ahead = new Vector3(-E[8]!, -E[9]!, -E[10]!), cut = here.distanceTo(this.from) > 1.6 || ahead.dot(this.faced) < 0.9;
    if (this.before) { this.renderer.getDrawingBufferSize(this.size); const B = this.before; B.cut = cut || !this.frame || this.size.x !== this.wide || this.size.y !== this.tall; this.wide = this.size.x; this.tall = this.size.y; B.follow(cam); TURN.value = this.frame++ % 32; }
    this.past.value.copy(cut ? this.seen.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse) : this.seen); this.seen.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.from.copy(here); this.faced.copy(ahead); u.shutter.value = this.sweep && !without('blur') && !cut ? 0.22 : 0;
    const stride = (i: number, o: object, p: { x: number; y: number; z: number }) => { const was = this.stood.get(o), v = this.strides[i]!; if (was) { v.set(p.x - was.x, p.y - was.y, p.z - was.z, 0); if (v.length() > 1.2) v.set(0, 0, 0, 0); was.set(p.x, p.y, p.z); } else { v.set(0, 0, 0, 0); this.stood.set(o, new Vector3(p.x, p.y, p.z)); } };
    for (const v of this.strides) v.set(0, 0, 0, 0); u.far.value = sim.cutscene || without('depth') ? 0 : 1;
    if (!sim.cutscene && !this.figures) { b[0].set(P.p.x, P.p.y, P.p.z, 0.75); const d = (e: Sim['enemies'][number]) => (e.p.x - P.p.x) ** 2 + (e.p.z - P.p.z) ** 2; sim.enemies.filter(e => e.state !== 'dormant' && e.state !== 'dead').sort((x, y) => d(x) - d(y)).slice(0, BODIES - 1).forEach((e, i) => { b[i + 1].set(e.p.x, e.p.y, e.p.z, e.spawn.kind === 'brute' ? 1.1 : 0.8); stride(i + 1, e, e.p); }); stride(0, P, P.p); }
    const F = this.focus; u.focus.value = F ? Math.min(1, Math.max(0, F.amount)) : 0; if (F) u.sharp.value = Math.max(0.1, F.dist);
    if (this.figures) this.figures.slice(0, BODIES).forEach((q, i) => b[i].set(q.x, q.y, q.z, q.r)); this.shafts?.update();
    // three.js draws the parts of a picture once for each tick of the page. Whoever asks for several between two ticks, as the tools do, means several.
    const count = (this.renderer as unknown as { _nodes: { nodeFrame: { frameId: number; update(): void } } })._nodes.nodeFrame; if (count.frameId === this.drew) count.update(); this.drew = count.frameId;
    this.pupil?.look(this.cam, dt); this.rp.render(); this.pupil?.adapt(this.renderer);
  }
  private free() { for (const p of this.parts) p.dispose(); this.parts = []; this.sized = []; this.before = null; this.frame = TURN.value = 0; }
  dispose() { this.free(); this.still.dispose(); this.rp.dispose(); }
}
