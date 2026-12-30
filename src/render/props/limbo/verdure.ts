/** "A meadow of fresh verdure" (4.111): the only living colour in the first circle. Every blade stands on its own, bows to the air and to whoever wades through, and lets the fire shine through it. */
import { BufferAttribute, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshSSSNodeMaterial, Sphere, Vector2, Vector3 } from 'three/webgpu';
import { breeze, clock, tread } from '../../elements/ground.ts';
import { tsl, type N } from '../../post/nodes.ts';
import { mx_noise_float } from '../../noise.ts';
import { ramp } from '../../elements/gpu.ts';
import { DAIS, EMPTY, H, inMeadow, LAST, looks, pol, SEAT } from '../../../levels/limbo/castle.ts';
import type { Tick } from '../types.ts';
import { baked, byFire, flicker, groundAt, LAMP, place, tex } from './place.ts';
import type { Rand } from './mass.ts';
const { attribute, cameraViewMatrix, Fn, float, mix, normalize, positionGeometry, smoothstep, uniform, varying, vec2, vec3, vec4 } = tsl;

/** Where the grass is looked at from: Dante in play, the camera in a scene. */
const focus = uniform(new Vector2()), eye = new Vector2();
const TILE = 4, R = 25, MOST = 5000;
/** Three weights of the same tile: segments in a blade, share of the blades drawn, how much broader each is to fill the gaps, and between which distances from the player it is seen. */
const WEIGHTS: [number, number, number, number, number][] = [[3, 1, 1, -1, 6], [2, 0.36, 1.9, 6, 13], [1, 0.16, 3.6, 13, 99]];

function blade(segs: number) {
  const p: number[] = [], ix: number[] = []; for (let i = 0; i < segs; i++) { const y = i / segs, w = 1 - y * y * 0.8; p.push(-w, y, 0, w, y, 0); } p.push(0, 1, 0);
  for (let i = 0; i < segs - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } ix.push(2 * segs - 2, 2 * segs - 1, 2 * segs); return { p: new BufferAttribute(new Float32Array(p), 3), ix };
}
export function verdure(rand: Rand) {
  const g = new Group(), y = H[7], boxes = looks.filter(l => inMeadow(l) && !['wall', 'terrace', 'balcony', 'raised', 'heaven', 'pan', 'false', 'ray', 'unseen'].includes(l.style)).map(l => ({ ...l.s, c0: Math.cos(l.s.yaw), s0: Math.sin(l.s.yaw) }));
  const bare = (x: number, z: number, m: number) => boxes.some(b => { const X = x - b.c.x, Z = z - b.c.z; return Math.abs(X * b.c0 - Z * b.s0) < b.h.x + m && Math.abs(X * b.s0 + Z * b.c0) < b.h.z + m; });
  // Thick in some places and thin in others; trodden down in a ring round the fire, before each company and on the way in.
  const noise = (() => { const G = Array.from({ length: 64 * 64 }, rand), at = (i: number, j: number) => G[(i & 63) * 64 + (j & 63)]; return (x: number, z: number) => { const a = Math.floor(x), b = Math.floor(z), u = x - a, v = z - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return (at(a, b) * (1 - s) + at(a + 1, b) * s) * (1 - t) + (at(a, b + 1) * (1 - s) + at(a + 1, b + 1) * s) * t; }; })();
  const e = pol(EMPTY.a, EMPTY.r), gate = pol(LAST.a, 25), feet = Object.values(DAIS).map(a => pol(a, SEAT.r - 4.2));
  const lush = (x: number, z: number) => { const r = Math.hypot(x, z), n = noise(x * 0.35 + 9, z * 0.35 + 9), m = noise(x * 1.1, z * 1.1); if (r > R - 0.15 || bare(x, z, 0.03)) return 0; const ring = Math.abs(r - 7.4 + (n - 0.5) * 1.6), u = (x * gate.x + z * gate.z) / R, side = Math.abs(x * gate.z - z * gate.x) / R; let k = 0.35 + 0.65 * n + 0.25 * (m - 0.5); if (ring < 1.1) k *= 0.12 + 0.88 * (ring / 1.1) ** 2; if (u > 7 && side < 1.1 + n * 0.5) k *= 0.3 + 0.7 * (side / 1.6) ** 2; if (Math.hypot(x - e.x, z - e.z) < 2.4) k *= 0.25; for (const f of feet) if (Math.hypot(x - f.x, z - f.z) < 1.8) k *= 0.45; return Math.max(0, Math.min(1, k)); };
  const forms = WEIGHTS.map(([s]) => blade(s)), mats = WEIGHTS.map(([, , w, a, b]) => grassMat(w, a, b)), wide: number[] = [], wideSeed: number[] = [], tiles: { x: number; z: number; q: Mesh[] }[] = [];
  const field = (w: number, A: InstancedBufferAttribute, B: InstancedBufferAttribute, n: number) => { const geo = new InstancedBufferGeometry(); geo.setAttribute('position', forms[w].p); geo.setIndex(forms[w].ix); geo.setAttribute('gRoot', A); geo.setAttribute('gSeed', B); geo.instanceCount = n; const q = new Mesh(geo, mats[w]); q.matrixAutoUpdate = false; q.receiveShadow = true; g.add(q); return q; };
  for (let i = -7; i < 7; i++) for (let j = -7; j < 7; j++) {
    const x0 = i * TILE, z0 = j * TILE, cx = x0 + TILE / 2, cz = z0 + TILE / 2; if (Math.hypot(cx, cz) > R + TILE * 0.7) continue; const root: number[] = [], seed: number[] = [];
    // Blades come up in tufts, a few leaning out from each.
    for (let t = 0; t < MOST / 6; t++) { const tx = x0 + rand() * TILE, tz = z0 + rand() * TILE, k = lush(tx, tz); if (rand() > k * 1.15 + 0.02 || k <= 0) continue; const tall = 0.45 + 0.75 * k * (0.6 + rand() * 0.6), hue = rand(); for (let b = 0; b < 6; b++) { const a = rand() * 6.2832, d = Math.sqrt(rand()) * 0.13; if (bare(tx + Math.sin(a) * d, tz + Math.cos(a) * d, 0.02)) continue; root.push(tx + Math.sin(a) * d, tz + Math.cos(a) * d); seed.push(a / 6.2832, tall * (0.65 + rand() * 0.5), hue * 0.7 + rand() * 0.3, rand()); } }
    const n = root.length / 2; if (n < 12) continue; const order = Array.from({ length: n }, (_, k) => k); for (let k = n - 1; k > 0; k--) { const q = Math.floor(rand() * (k + 1)); [order[k], order[q]] = [order[q], order[k]]; }
    const A = new InstancedBufferAttribute(new Float32Array(order.flatMap(k => [root[k * 2], root[k * 2 + 1]])), 2), B = new InstancedBufferAttribute(new Float32Array(order.flatMap(k => seed.slice(k * 4, k * 4 + 4))), 4);
    for (const k of order.slice(0, Math.ceil(n * WEIGHTS[2][1]))) { wide.push(root[k * 2], root[k * 2 + 1]); wideSeed.push(...seed.slice(k * 4, k * 4 + 4)); }
    tiles.push({ x: cx, z: cz, q: [0, 1].map(w => { const q = field(w, A, B, Math.ceil(n * WEIGHTS[w][1])); q.geometry.boundingSphere = new Sphere(new Vector3(cx, y + 0.3, cz), TILE * 0.75); q.visible = false; return q; }) });
  }
  { const q = field(2, new InstancedBufferAttribute(new Float32Array(wide), 2), new InstancedBufferAttribute(new Float32Array(wideSeed), 4), wide.length / 2); q.frustumCulled = false; q.onBeforeRender = (_r, _s, cam) => { eye.set(cam.position.x, cam.position.z); }; }
  // Small pale flowers, in drifts.
  { const p: number[] = [], up = 5; for (let k = 0; k < up; k++) { const a = k / up * 6.2832, c = (r: number, q: number, h: number) => [Math.sin(a + q) * r, h, Math.cos(a + q) * r]; p.push(0, 0, 0, ...c(0.7, -0.42, 0.18), ...c(1, 0, 0.3), 0, 0, 0, ...c(1, 0, 0.3), ...c(0.7, 0.42, 0.18)); }
    const geo = new InstancedBufferGeometry(), root: number[] = [], seed: number[] = []; for (let t = 0; t < 4000 && root.length < 2 * 900; t++) { const a = rand() * 6.28, r = Math.sqrt(rand()) * R, x = Math.sin(a) * r, z = Math.cos(a) * r; if (noise(x * 0.5 + 30, z * 0.5) < 0.62 || lush(x, z) < 0.45) continue; for (let b = 0; b < 3; b++) { root.push(x + (rand() - 0.5) * 0.7, z + (rand() - 0.5) * 0.7); seed.push(rand(), 0.75 + rand() * 0.5, rand(), rand()); } }
    geo.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); geo.setAttribute('gRoot', new InstancedBufferAttribute(new Float32Array(root), 2)); geo.setAttribute('gSeed', new InstancedBufferAttribute(new Float32Array(seed), 4)); geo.instanceCount = root.length / 2; const q = new Mesh(geo, flowerMat()); q.frustumCulled = false; q.matrixAutoUpdate = false; g.add(q); }
  const lm = tex(`${place}ground-lm.webp`, { wrap: false }); g.userData.ready = lm.then(t => { for (const m of [...mats, ...(g.children.filter(o => (o as Mesh).material && !mats.includes((o as Mesh).material as MeshSSSNodeMaterial)) as Mesh[]).map(o => o.material as MeshSSSNodeMaterial)]) (m.userData.lit as (t: unknown) => void)(t); });
  const tick: Tick = (_t, _dt, sim, scene) => { const P = sim.player.p, on = Math.hypot(P.x, P.z) < 60 && P.y > y - 6; g.visible = on || !!sim.cutscene; if (!g.visible) return; if (scene) focus.value.copy(eye); else focus.value.set(P.x, P.z); const f = focus.value; for (const t of tiles) { const d = Math.hypot(f.x - t.x, f.y - t.z), e = TILE * 0.72; t.q[0].visible = d < WEIGHTS[0][4] + e; t.q[1].visible = d > WEIGHTS[1][3] - e && d < WEIGHTS[1][4] + e; } };
  g.userData.tick = tick; return g;
}
/** Where a blade stands and how it leans: `y` runs from root to tip. */
function stem(root: N, seed: N, y: N, tall: N): { at: N; lean: N } {
  const w = breeze, gust = mx_noise_float(vec3(root.mul(0.16).sub(w.mul(clock).mul(0.13)), clock.mul(0.12))), a = seed.x.mul(6.2832), out = vec2(a.sin(), a.cos());
  // A great fire drinks the air round it, so the whole meadow leans a little inward, and more when it flares.
  const pull = root.negate().div(root.length().add(3)).mul(float(0.16).add(flicker.sub(1).mul(1.4))), lean = w.mul(gust.mul(0.16).add(0.05)).add(out.mul(seed.w.mul(0.5).add(0.16))).add(pull).add(vec2(clock.mul(1.9).add(root.x.mul(3)).sin(), clock.mul(1.6).add(root.y.mul(3)).cos()).mul(0.035)).toVar();
  const o = root.sub(tread.xz), d = o.length().add(tread.y.sub(H[7]).abs().mul(2)); lean.addAssign(o.div(o.length().add(0.05)).mul(ramp(0.75, 0.15, d)).mul(1.5)); const bend = lean.mul(y.mul(y)).mul(tall), fall = lean.length().mul(y).mul(y).mul(tall).mul(0.32);
  return { at: vec3(root.x.add(bend.x), y.mul(tall).sub(fall).max(0.004).add(H[7] - 0.02), root.y.add(bend.y)), lean };
}
function grassMat(broad: number, from: number, to: number) {
  const m = new MeshSSSNodeMaterial(), root = attribute('gRoot', 'vec2'), seed = attribute('gSeed', 'vec4'), y = positionGeometry.y, vs = varying(seed), vy = varying(positionGeometry.y), vr = varying(root), vl = varying(vec3(0), 'vLean'); m.side = DoubleSide; m.name = 'limbo:grass';
  m.positionNode = Fn(() => { const off = root.sub(focus).length().add(seed.w.sub(0.5).mul(1.5)), tall = seed.y.mul(0.46).mul(off.greaterThanEqual(from).and(off.lessThan(to)).select(1, 0)), s = stem(root, seed, y, tall), a = seed.x.mul(6.2832).add(seed.w.mul(1.3)), side = vec2(a.cos(), a.sin().negate()).mul(positionGeometry.x).mul(seed.z.mul(0.0035).add(0.005)).mul(broad).mul(tall.greaterThan(0).select(1, 0)); vl.assign(vec3(s.lean.x, a.sin(), a.cos())); return vec3(s.at.x.add(side.x), s.at.y, s.at.z.add(side.y)); })();
  const face = vec3(vl.y, 0.55, vl.z), n = normalize(vec3(face.x.mul(0.45), 1, face.z.mul(0.45))); m.normalNode = normalize(cameraViewMatrix.mul(vec4(n, 0)).xyz);
  // Deep green at the root and paler at the tip, some blades gone to straw.
  const slow = mx_noise_float(vr.mul(0.33)).mul(0.5).add(0.5), green = mix(vec3(0.012, 0.04, 0.014), vec3(0.05, 0.135, 0.035), vy.max(0.001).pow(0.9)), straw = mix(vec3(0.07, 0.06, 0.02), vec3(0.2, 0.16, 0.07), vy), c = mix(green, straw, smoothstep(0.86, 1, vs.z).mul(0.6).add(smoothstep(0.65, 1, slow).mul(0.2))).mul(vs.w.mul(0.5).add(0.7)).mul(mx_noise_float(vr.mul(0.55).add(7)).mul(0.55).add(0.95)).mul(mix(0.32, 1, smoothstep(0, 0.55, vy)));
  m.colorNode = c; m.roughnessNode = float(0.62); m.metalnessNode = float(0); m.lightsNode = byFire(); m.envNode = vec3(0); m.thicknessColorNode = c.mul(vec3(1.6, 2, 0.7)); m.thicknessDistortionNode = float(0.15); m.thicknessAmbientNode = float(0.03); m.thicknessAttenuationNode = float(1); m.thicknessPowerNode = float(4); m.thicknessScaleNode = float(1.5).mul(vy);
  m.userData.lit = (t: never) => { m.emissiveNode = c.mul(baked(t, groundAt(vr))).mul(1.15); m.needsUpdate = true; }; return m;
}
function flowerMat() {
  const m = new MeshSSSNodeMaterial(), root = attribute('gRoot', 'vec2'), seed = attribute('gSeed', 'vec4'), vr = varying(root), r = varying(positionGeometry.xz.length()), vs = varying(seed); m.side = DoubleSide; m.name = 'limbo:flowers';
  m.positionNode = Fn(() => { const s = stem(root, seed, float(1), seed.y.mul(0.3)); return s.at.add(positionGeometry.mul(seed.z.mul(0.009).add(0.016))); })(); m.normalNode = normalize(cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz);
  const c = mix(vec3(0.75, 0.55, 0.12), mix(vec3(0.82, 0.8, 0.74), vec3(0.6, 0.55, 0.78), smoothstep(0.7, 0.75, vs.w)), smoothstep(0.2, 0.4, r)); m.colorNode = c; m.roughnessNode = float(0.7); m.lightsNode = byFire(); m.envNode = vec3(0); m.thicknessColorNode = c; m.thicknessDistortionNode = float(0.2); m.thicknessAmbientNode = float(0.05); m.thicknessAttenuationNode = float(0.6); m.thicknessPowerNode = float(3); m.thicknessScaleNode = float(1);
  m.userData.lit = (t: never) => { m.emissiveNode = c.mul(baked(t, groundAt(vr))); m.needsUpdate = true; }; return m;
}
void LAMP;
