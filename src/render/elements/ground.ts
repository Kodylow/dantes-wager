import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, Vector2, Vector3, type Object3D } from 'three/webgpu';
import { rng } from '../../sim/math.ts';
import { noiseTexture } from '../fx/noise.ts';
import { bounded, metresAt, solidAt } from './screen.ts';
import { tsl, type N } from '../post/nodes.ts';
import { ashen, field, liquidAt, surfaceAt, texel } from './field.ts';
import { chance, ramp } from './gpu.ts';
const { abs, attribute, cameraPosition, cameraViewMatrix, dot, exp, float, floor, Fn, length, max, mix, normalize, positionGeometry, positionWorld, screenUV, texture, transformNormalToView, uniform, varying, vec2, vec3, vec4 } = tsl;

const noise = (p: N): N => texture(noiseTexture(), p);
export const clock = uniform(0);
/** A sheet of ground laid over a rectangle: middle, half sizes, top. */
export interface Rect { x: number; z: number; w: number; d: number; y: number }

let sheet: BufferGeometry | null = null;
/** A square net in -1..1, shared by every sheet. Its lines are drawn close together in the middle, where the player is. */
function net() {
  if (sheet) return sheet; const n = 200, p = new Float32Array((n + 1) ** 2 * 3), ix: number[] = [], bend = (i: number) => { const t = i / n * 2 - 1; /* The last rings run far out, so that a field seen across a valley does not end at the player's feet. */ const far = Math.max(0, Math.abs(t) - 0.86) / 0.14; return t * (0.16 + 0.84 * t * t) + Math.sign(t) * far * far * 5; };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.set([bend(i), 0, bend(j)], (j * (n + 1) + i) * 3);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  sheet = new BufferGeometry(); sheet.setAttribute('position', new BufferAttribute(p, 3)); sheet.setAttribute('normal', new BufferAttribute(new Float32Array(p.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); sheet.setIndex(ix); return sheet;
}
/** Net position in the world: it follows the player and folds flat against the edges of its rectangle. */
const spread = (q: Rect, reach = 30): N => { const at = field.nodes.u.at.xz, p = positionGeometry.xz.mul(reach).add(at); return p.clamp(vec2(q.x - q.w / 2, q.z - q.d / 2), vec2(q.x + q.w / 2, q.z + q.d / 2)); };
/** How far in from the edge of the rectangle, 0 to 1 over `soft` metres. */
const inland = (q: Rect, p: N, soft: number): N => { const d = vec2(q.w / 2, q.d / 2).sub(abs(p.sub(vec2(q.x, q.z)))); return ramp(0, soft, d.x.min(d.y).add(noise(p.mul(0.09)).r.sub(0.5).mul(soft))); };
const sheeted = (q0: Rect, m: MeshStandardNodeMaterial, name: string) => { const q = new Mesh(net(), m); q.name = `el:${name}`; m.name = q.name; q.matrixAutoUpdate = false; q.receiveShadow = true; bounded(q, q0.x, q0.y, q0.z, q0.w / 2, 3, q0.d / 2); return q; };

/** Deep snow that keeps every track, slumps, fills again and melts. `depth` in metres. */
export function snowfield(q: Rect, depth = 0.4): Object3D {
  const m = new MeshStandardNodeMaterial(), dunes = (p: N) => noise(p.mul(0.031)).r.mul(0.6).add(noise(p.mul(0.011)).g.mul(0.6)).sub(0.35).mul(depth * 0.9);
  const ridge = (p: N) => noise(vec2(p.x.mul(0.11).add(p.y.mul(0.05)), p.y.mul(0.42).sub(p.x.mul(0.18)))).b.mul(0.03 * Math.min(1, depth * 2.5));
  const full = (p: N) => surfaceAt(p).y.mul(inland(q, p, 1.6)), height = (p: N) => { const f = full(p); return f.mul(depth).add(dunes(p).add(ridge(p)).mul(f.clamp(0, 1))).sub(0.03); };
  m.positionNode = Fn(() => { const p = spread(q).toVar(); return vec3(p.x, height(p).add(q.y), p.y); })();
  const look = Fn(() => {
    const p = positionWorld.xz.toVar(), far = positionWorld.distance(cameraPosition), e = max(float(texel() * 1.6), far.mul(0.004)).toVar(), h = height(p).toVar();
    // The slow swell is read over a stride and the tracks over a cell: read finely, the swell would show the steps of the picture it comes from.
    const slope = (fn: (p: N) => N, e: N) => vec2(fn(p.add(vec2(e, 0))).sub(fn(p.sub(vec2(e, 0)))), fn(p.add(vec2(0, e))).sub(fn(p.sub(vec2(0, e))))).div(e.mul(2)), f0 = full(p).clamp(0, 1), g = slope(q => full(q), e).mul(depth).add(slope(q => dunes(q).add(ridge(q)), max(float(0.45), e)).mul(f0)).toVar(), gx = g.x, gz = g.y, near = ramp(18, 3, far), /* Turned and stretched unlike each other, or the picture's own repeat shows as a weave. */ a = noise(vec2(p.x.mul(0.35).add(p.y.mul(0.21)), p.y.mul(0.33).sub(p.x.mul(0.19)))), b = noise(vec2(p.x.mul(0.71).sub(p.y.mul(0.47)), p.y.mul(0.79).add(p.x.mul(0.53))));
    const n = vec3(gx.negate().add(a.r.sub(0.5).mul(0.24).add(b.g.sub(0.5).mul(0.34).mul(near)).mul(0.55)), 1, gz.negate().add(a.g.sub(0.5).mul(0.24).add(b.r.sub(0.5).mul(0.34).mul(near)).mul(0.55)));
    // Snow sunk below its neighbours lies in their shade.
    const lap = height(p.add(vec2(0.35, 0))).add(height(p.sub(vec2(0.35, 0)))).add(height(p.add(vec2(0, 0.35)))).add(height(p.sub(vec2(0, 0.35)))).div(4).sub(h); return vec4(normalize(n), lap);
  })().toVar();
  const p = positionWorld.xz, s = surfaceAt(p).toVar(), hollow = ramp(0, 0.16, look.w), thin = ramp(0.35, 0.02, full(p)), wet = ramp(0.05, 0.5, s.w.add(s.x.mul(0.6)));
  const eye = normalize(cameraPosition.sub(positionWorld)), grain = noise(p.mul(9)).a;
  m.colorNode = Fn(() => { const c = mix(vec3(0.8, 0.85, 0.92), vec3(0.3, 0.46, 0.68), hollow.mul(0.75)).toVar(); c.mulAssign(noise(p.mul(0.4)).r.mul(0.16).add(0.86)); c.assign(mix(c, vec3(0.34, 0.38, 0.42), wet.mul(0.7))); return vec4(c, 1); })();
  m.normalNode = normalize(transformNormalToView(look.xyz)); m.roughnessNode = mix(float(0.82), float(0.25), wet.max(s.z.mul(0.4)));
  // Light gets into snow and comes out blue; and here and there one crystal faces you.
  m.emissiveNode = Fn(() => { const spot = floor(p.mul(170)), r = chance(spot), facet = normalize(vec3(chance(spot, 1).sub(0.5), 0.7, chance(spot, 2).sub(0.5))), glint = dot(facet, normalize(eye.add(vec3(0.3, 1, 0.2)))).max(0).pow(90).mul(ramp(0.9, 0.99, r)).mul(ramp(7, 1, positionWorld.distance(cameraPosition))); return vec3(0.02, 0.045, 0.09).mul(hollow.mul(1.6).add(0.25)).add(vec3(0.8, 0.9, 1).mul(glint).mul(2.4)).mul(thin.oneMinus()); })();
  /* Snow gives way to the ground a finger's breadth before the two would lie in one another and fight. */ m.maskNode = height(p).greaterThan(grain.mul(0.03).add(0.014)); const mesh = sheeted(q, m, 'snow'); mesh.userData.bed = [q.x, q.z, q.w / 2, q.d / 2]; return mesh;
}

/** Standing water or blood. It ripples round whatever wades in it, bends what lies beneath, and drinks the light with depth. */
export function pool(q: Rect, kind: 'water' | 'blood' | 'mire' = 'water', swell = 0.03): Object3D {
  const L = { water: { deep: [0.004, 0.018, 0.022], gone: [1.1, 0.42, 0.34], rough: 0.06 }, blood: { deep: [0.05, 0.0015, 0.001], gone: [1.6, 14, 15], rough: 0.1 }, mire: { deep: [0.014, 0.013, 0.006], gone: [3.2, 3.6, 5], rough: 0.16 } }[kind], m = new MeshPhysicalNodeMaterial(); m.transparent = true; m.depthWrite = true;
  const wave = (p: N) => noise(p.mul(0.043).add(vec2(clock.mul(0.011), clock.mul(0.007)))).r.add(noise(p.mul(0.13).sub(vec2(clock.mul(0.019), clock.mul(-0.013)))).g.mul(0.35)).sub(0.67).mul(swell * 2), height = (p: N) => wave(p).add(liquidAt(p).x);
  m.positionNode = Fn(() => { const p = spread(q).toVar(); return vec3(p.x, height(p).add(q.y), p.y); })();
  const slope = Fn(() => {
    const p = positionWorld.xz.toVar(), far = positionWorld.distance(cameraPosition), e = max(float(texel()), far.mul(0.006)).toVar(), k = ramp(40, 4, far);
    const over = (fn: (p: N) => N, e: N) => vec2(fn(p.add(vec2(e, 0))).sub(fn(p.sub(vec2(e, 0)))), fn(p.add(vec2(0, e))).sub(fn(p.sub(vec2(0, e))))).div(e.mul(2)), g = over(q => liquidAt(q).x, e).add(over(wave, max(float(0.4), e))), a = noise(p.mul(0.31).add(vec2(clock.mul(0.05), clock.mul(0.031)))), b = noise(p.mul(0.83).sub(vec2(clock.mul(0.07), clock.mul(-0.05))));
    return g.add(vec2(a.r.sub(0.5), a.g.sub(0.5)).mul(0.11).add(vec2(b.g.sub(0.5), b.r.sub(0.5)).mul(0.09)).mul(k.mul(0.8).add(0.2)).mul(swell * 28 * (kind === 'water' ? 1 : 0.6)));
  })().toVar();
  const n = normalize(vec3(slope.x.negate(), 1, slope.y.negate()));
  const under = Fn(() => {
    const here = positionWorld.distance(cameraPosition).toVar(), bent = screenUV.add(slope.mul(vec2(0.045, -0.045)).div(here.mul(0.22).add(0.6))).clamp(0.002, 0.998).toVar(), d = metresAt(bent).sub(here).toVar(), at = d.greaterThan(0).select(bent, screenUV).toVar(), depth = metresAt(at).sub(here).max(0).toVar();
    const gone = exp(vec3(...L.gone).mul(depth).negate()), bed = solidAt(at).mul(gone).mul(0.75), p = positionWorld.xz;
    // Foam and light gather where the water is thrown up or thins against the shore.
    const churn = liquidAt(p), foam = ramp(0.02, 0.14, abs(churn.y).mul(3).add(abs(churn.x).mul(0.5))).max(ramp(0.13, 0.02, depth).mul(0.6)).mul(ramp(0.4, 0.75, noise(p.mul(0.9).add(slope.mul(0.4))).b)).toVar();
    return vec4(bed.add(vec3(...L.deep)), foam.mul(kind === 'water' ? 0.7 : 0.3));
  })().toVar();
  const film = under.w; m.colorNode = vec4(mix(vec3(...L.deep), kind === 'water' ? vec3(0.55, 0.62, 0.64) : kind === 'blood' ? vec3(0.4, 0.05, 0.03) : vec3(0.2, 0.18, 0.11), film), 1); m.emissiveNode = under.xyz.mul(film.oneMinus()); m.normalNode = normalize(transformNormalToView(n)); m.roughnessNode = mix(float(L.rough), float(0.6), film); m.metalnessNode = float(0); m.ior = 1.34; m.envMapIntensity = 1.6;
  const mesh = sheeted(q, m, kind); mesh.renderOrder = 6; return mesh;
}

/** A frozen lake to look down into: cracks at several depths, trapped air, and whatever `beneath` holds. Weight opens fresh cracks in it. */
export function icesheet(q: Rect, clear = 0.75, beneath = true): Object3D {
  const m = new MeshPhysicalNodeMaterial(), eye = varying(positionWorld.sub(cameraPosition)), p0 = positionWorld.xz;
  m.positionNode = Fn(() => { const p = spread(q).toVar(); return vec3(p.x, q.y, p.y); })();
  /** Broken lines: the border of a warped ridge, thin at the surface and wide below. */
  const crack = (p: N, k: number, thin: N): N => { const w = p.add(vec2(noise(p.mul(0.21)).r, noise(p.mul(0.19)).g).sub(0.5).mul(1.3)), a = noise(w.mul(k)).r.sub(noise(w.mul(k * 1.37).add(3.1)).g), b = noise(w.mul(k * 2.3).add(1.7)).r.sub(noise(w.mul(k * 1.9)).g); return ramp(thin, 0, abs(a)).add(ramp(thin.mul(0.8), 0, abs(b)).mul(0.55)); };
  const look = Fn(() => {
    const d = normalize(eye).toVar(), into = d.xz.div(d.y.negate().add(0.28)).toVar(), s = surfaceAt(p0).toVar(), hurt = liquidAt(p0).w.toVar(), blue = vec3(0.012, 0.07, 0.105), light = vec3(0).toVar(), left = float(1).toVar();
    // Each layer is seen through the ice above it, slid along the line of sight.
    for (let i = 0; i < 4; i++) { const z = 0.03 + i * i * 0.15, p = p0.add(into.mul(z)), c = crack(p.add(i * 7.3), 0.055 + 0.02 * i, float(0.02 + i * 0.02)).clamp(0, 1).mul(ramp(0.25, 0.7, noise(p.mul(0.047).add(i * 0.37)).g)), air = ramp(0.84, 0.95, noise(p.mul(0.5).add(i * 0.19)).r).mul(0.5), a = c.mul(0.56 - i * 0.08).add(air.mul(i % 2 ? 0.55 : 0.2)).clamp(0, 0.85); light.addAssign(mix(vec3(0.5, 0.72, 0.8), vec3(0.06, 0.24, 0.32), i / 4).mul(a).mul(left)); left.mulAssign(a.mul(0.8).oneMinus().mul(0.84)); }
    const deep = noise(p0.add(into.mul(3.2)).mul(0.035)).r, body = blue.mul(deep.mul(1.7).add(0.25)); light.addAssign(body.mul(left));
    if (beneath) { // Shades of things held fast, too far down to be sure of.
      const p = p0.add(into.mul(1.9)).toVar(), cell = floor(p.div(2.3)).toVar(), r = chance(cell), a = r.mul(6.28), o = p.div(2.3).sub(cell).sub(vec2(chance(cell, 1).mul(0.3).add(0.35), 0.5)).mul(2.3).toVar(), u = o.x.mul(a.cos()).add(o.y.mul(a.sin())).toVar(), v = o.y.mul(a.cos()).sub(o.x.mul(a.sin())).add(u.mul(2.4).add(r.mul(9)).sin().mul(0.09)).toVar();
      const head = ramp(0.17, 0.1, length(vec2(u.sub(0.78), v))), trunk = ramp(0.06, -0.03, abs(v).sub(ramp(-0.9, 0.5, u).mul(0.19).add(0.05))).mul(ramp(0.64, 0.56, u)).mul(ramp(-1, -0.7, u)), arm = ramp(0.07, 0.02, abs(v.sub(u.sub(0.45).mul(0.9)).sub(0.12))).mul(ramp(0.4, 0.5, u)).mul(ramp(1.05, 0.9, u)); light.mulAssign(head.max(trunk).max(arm).mul(ramp(0.45, 0.6, chance(cell, 2))).mul(0.72).oneMinus());
    }
    // New cracks: white, where weight or cold iron has been.
    const fresh = crack(p0.mul(3.1), 0.16, float(0.07)).add(ramp(0.5, 0.95, hurt).mul(0.35)).clamp(0, 1).mul(ramp(0.04, 0.35, hurt)).toVar(), rime = ramp(0.35, 0.8, s.z.mul(1.1).add(noise(p0.mul(0.35)).r.mul(0.35)).add(noise(p0.mul(2.7)).g.mul(0.2)).sub(0.12 + clear * 0.35)).toVar();
    light.assign(mix(light, vec3(0.75, 0.87, 0.92), fresh.mul(0.8))); return vec4(light, rime.max(fresh.mul(0.6)));
  })().toVar();
  const s = surfaceAt(p0), bump = vec2(noise(p0.mul(0.37)).r.sub(0.5), noise(p0.mul(0.31)).g.sub(0.5)).mul(0.1).add(vec2(noise(p0.mul(3.3)).r.sub(0.5), noise(p0.mul(3.7)).g.sub(0.5)).mul(look.w.mul(0.7).add(0.05)));
  m.colorNode = vec4(mix(look.xyz, vec3(0.7, 0.8, 0.86), look.w.mul(0.85)), 1); m.emissiveNode = look.xyz.mul(look.w.oneMinus()).mul(0.32); m.normalNode = normalize(transformNormalToView(normalize(vec3(bump.x, 1, bump.y)))); m.roughnessNode = mix(mix(float(0.09), float(0.03), s.x), float(0.75), look.w); m.metalnessNode = float(0); m.ior = 1.31; m.clearcoat = 0.6; m.clearcoatRoughness = 0.04; m.envMapIntensity = 1.5;
  return sheeted(q, m, 'ice');
}

/** Dry grass over a rectangle. It bends with the wind and round the player, catches from its neighbours, curls black and falls to ash. */
export function grass(q: Rect, density = 26, tall = 0.75, tint = 0x8a7444): Object3D {
  const n = Math.min(60000, Math.round(q.w * q.d * density)), r = rng(Math.round(q.x * 31 + q.z * 17) + 5), segs = 4, p: number[] = [], ix: number[] = [];
  for (let i = 0; i <= segs; i++) for (const s of [-1, 1]) p.push(s * (1 - i / segs * 0.86), i / segs, 0); for (let i = 0; i < segs; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const blade = new BufferAttribute(new Float32Array(p), 3), index = new BufferAttribute(new Uint16Array(ix), 1), seed = new Float32Array(n * 4), root = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const c = r() < 0.7, x = r(), z = r(); root[i * 2] = q.x + (x - 0.5) * q.w; root[i * 2 + 1] = q.z + (z - 0.5) * q.d; seed.set([r(), r(), r(), r()], i * 4); if (c && i) { const j = Math.floor(r() * i); root[i * 2] = root[j * 2] + (r() - 0.5) * 0.34; root[i * 2 + 1] = root[j * 2 + 1] + (r() - 0.5) * 0.34; } }
  const m = new MeshStandardNodeMaterial(); m.side = DoubleSide; const R = attribute('gRoot', 'vec2'), S = attribute('gSeed', 'vec4'), y = positionGeometry.y, burnt = varying(float(0), 'vBurnt'), hot = varying(float(0), 'vHot'), up = varying(positionGeometry.y), base = uniform(new Color(tint)), vs = varying(S);
  m.positionNode = Fn(() => {
    const l = liquidAt(R).toVar(), sf = surfaceAt(R), dead = l.w.toVar(), h = S.x.mul(0.6).add(0.55).mul(tall).mul(mix(1, S.y.mul(0.22).add(0.05), ramp(0.35, 0.95, dead))).mul(sf.y.mul(ashen.select(0, 0.6)).oneMinus().max(0.2)).toVar(), a = S.y.mul(6.283), w = breeze, gust = noise(R.mul(0.021).sub(w.mul(clock).mul(0.016))).r.sub(0.25);
    const lean = w.mul(gust.mul(0.085).add(0.012)).add(vec2(a.cos(), a.sin()).mul(S.z.mul(0.5).add(0.1))).add(vec2(clock.mul(S.w.mul(2).add(2)).add(R.x).sin(), clock.mul(2.3).add(R.y).cos()).mul(0.05)).toVar(), o = R.sub(tread.xz), d = length(o); lean.addAssign(o.div(d.add(0.05)).mul(ramp(1, 0.25, d)).mul(1.3)); lean.addAssign(vec2(S.w.sub(0.5), S.x.sub(0.5)).mul(dead).mul(1.6));
    burnt.assign(dead); hot.assign(l.z); const bend = lean.mul(y.mul(y)).mul(h), fall = length(lean).mul(y).mul(y).mul(0.35).mul(h), side = vec2(a.sin().negate(), a.cos()).mul(positionGeometry.x).mul(S.z.mul(0.008).add(0.008)); return vec3(R.x.add(bend.x).add(side.x), y.mul(h).sub(fall).max(0.01).add(q.y), R.y.add(bend.y).add(side.y));
  })();
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(normalize(vec3(vs.y.sub(0.5).mul(0.7), 1, vs.z.sub(0.5).mul(0.7))), 0)).xyz); m.roughnessNode = float(0.85);
  m.colorNode = Fn(() => { const c = base.mul(vs.x.mul(0.7).add(0.5)).mul(up.mul(0.95).add(0.12)).toVar(); return vec4(mix(c, vec3(0.012, 0.01, 0.009), ramp(0.15, 0.7, burnt)), 1); })();
  // The burning edge creeps down each blade.
  m.emissiveNode = Fn(() => { const line = ramp(0.35, 0, abs(up.sub(ramp(0.1, 0.85, burnt).oneMinus()))).mul(hot.mul(1.4).min(1)); return vec3(5, 1.1, 0.12).mul(line).add(vec3(1.6, 0.25, 0.02).mul(hot).mul(up.oneMinus()).mul(0.35)); })();
  // In squares of a dozen metres or so: those out of sight are left out, and a far one is drawn with fewer blades. A square's blades stand in no order, so any first few of them cover it.
  m.name = 'el:grass'; const field = new Group(), nx = Math.max(1, Math.round(q.w / 12)), nz = Math.max(1, Math.round(q.d / 12)), w = q.w / nx, d = q.d / nz, bin: number[][] = Array.from({ length: nx * nz }, () => []);
  for (let i = 0; i < n; i++) bin[Math.min(nz - 1, Math.max(0, Math.floor((root[i * 2 + 1] - q.z + q.d / 2) / d))) * nx + Math.min(nx - 1, Math.max(0, Math.floor((root[i * 2] - q.x + q.w / 2) / w)))].push(i);
  bin.forEach((l, k) => {
    if (!l.length) return; const g = new InstancedBufferGeometry(), x = q.x - q.w / 2 + (k % nx + 0.5) * w, z = q.z - q.d / 2 + (Math.floor(k / nx) + 0.5) * d; g.setAttribute('position', blade); g.setIndex(index); g.instanceCount = l.length;
    g.setAttribute('gRoot', new InstancedBufferAttribute(Float32Array.from(l.flatMap(i => [root[i * 2], root[i * 2 + 1]])), 2)); g.setAttribute('gSeed', new InstancedBufferAttribute(Float32Array.from(l.flatMap(i => [seed[i * 4], seed[i * 4 + 1], seed[i * 4 + 2], seed[i * 4 + 3]])), 4));
    const mesh = new Mesh(g, m); mesh.name = m.name; mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; bounded(mesh, x, q.y + tall / 2, z, w / 2 + 1, tall, d / 2 + 1); mesh.userData.thin = { n: l.length, x, z, r: Math.hypot(w, d) / 2 }; field.add(mesh);
  }); return field;
}
/** Set every frame: the wind over the ground, m/s, and where the player treads. */
export const breeze = uniform(new Vector2(1.5, 0.4)), tread = uniform(new Vector3());

/** Burnt and glowing earth under a fire: lay it over any flat ground that can burn. */
export function scorch(q: Rect, base = 0x3b3026): Object3D {
  const m = new MeshStandardNodeMaterial(), p = positionWorld.xz, col = uniform(new Color(base)); m.positionNode = Fn(() => { const w = spread(q).toVar(); return vec3(w.x, float(q.y + 0.012).add(noise(w.mul(0.21)).r.sub(0.5).mul(0.03)), w.y); })();
  const l = liquidAt(p).toVar(), s = surfaceAt(p), n = noise(p.mul(0.43)), f = noise(p.mul(1.9)), veins = ramp(0.55, 0.9, noise(p.mul(0.77)).b.add(f.r.mul(0.25))), relief = n.r.mul(0.6).add(f.g.mul(0.4));
  m.colorNode = vec4(mix(mix(col, col.mul(0.45), relief).mul(s.x.mul(0.5).oneMinus()), mix(vec3(0.008, 0.007, 0.007), vec3(0.16, 0.15, 0.145), ramp(0.55, 0.85, f.r)), l.w.mul(0.94)), 1);
  m.roughnessNode = mix(float(0.95), float(0.25), s.x.mul(0.8)); m.normalNode = normalize(transformNormalToView(normalize(vec3(n.r.sub(0.5).add(f.g.sub(0.5).mul(0.8)).mul(0.7), 1, n.g.sub(0.5).add(f.r.sub(0.5).mul(0.8)).mul(0.7)))));
  m.emissiveNode = Fn(() => { const ember = ramp(0.05, 1, s.w).mul(l.w).mul(noise(p.mul(0.3).add(clock.mul(0.03))).r.add(0.2)); return vec3(4.2, 0.62, 0.05).mul(ember).mul(veins.mul(1.1).add(0.05)); })();
  return sheeted(q, m, 'scorch');
}
