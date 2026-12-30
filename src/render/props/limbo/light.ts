/** The one fire in the first circle, and what it falls on: the meadow, the stream, the air. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Object3D, PlaneGeometry, PointLight, RingGeometry, Sprite, SpriteNodeMaterial, type Scene } from 'three/webgpu';
import { abs, cameraPosition, dot, exp, float, instanceIndex, length, mix, normalWorld, normalize, positionGeometry, positionLocal, positionWorld, pow, sin, smoothstep, time, uniform, uv, vec3 } from 'three/tsl';
import { DAIS, EMPTY, H, pol, SEAT } from '../../../levels/limbo/castle.ts';
import { ORPHEUS } from '../../../levels/limbo/descent.ts';
import type { Tick } from '../types.ts';
import { Mass, rgb, shade, type Rand } from './mass.ts';
import { stoneMat } from './stone.ts';
import { open, watch } from './view.ts';
import { GREEN } from '../../../story/limbo.ts';
import { mx_noise_float } from '../../noise.ts';

export function fire(rand: Rand) {
  const g = new Group(), y = H[7], flick = uniform(1);
  // Decays with distance rather than its square: a painter's light, able to reach the first wall and still not reach past it.
  const lamp = new PointLight(0xffb96e, 95, 0, 1); lamp.position.set(0, y + 9, 0); g.add(lamp);
  const m = new Mass(), P = rgb(0xc9bda6); m.at(0, y, 0).lathe(0, 0, [[4.6, 0], [4.6, 0.35], [3.9, 0.35], [3.9, 0.7], [3.2, 0.7], [3.2, 1.05], [1.5, 1.05], [1.1, 1.5], [0.95, 2.6], [1.5, 3.1], [2.5, 3.5], [2.6, 3.8], [2.2, 3.7], [0, 3.4]], 24, i => shade(P, 0.6 + rand() * 0.2 + (i % 2) * 0.1));
  // What each company has about it. The heroes: spears stacked, shields leaning. The others: a bow, and one bench for a father and his daughter. The makers: a sphere of rings. The Master: a seat (4.131).
  const top = SEAT.y, on = (c: keyof typeof DAIS, out: number, t: number, turn = 0) => { const p = pol(DAIS[c], SEAT.r + out, t); return m.at(p.x, top, p.z, DAIS[c] * Math.PI / 180 + turn); }, B = rgb(0x7d5c34);
  on('heroes', 1.9, 0); for (const q of [-1, 0, 1]) m.tube([[q * 0.5, 0, 0], [q * -0.12, 2.9, 0.1]], 0.035, 0.02, 5, B); for (const q of [-1.9, 1.9]) { on('heroes', 2.1, q); m.lathe(0, 0, [[0.55, 0], [0.6, 0.1], [0.3, 0.2], [0, 0.26]], 14, B); }
  on('others', 1.6, 0.5); m.box(0, 0.24, 0, 1.15, 0.24, 0.34, shade(P, 0.9), 'y'); on('others', 2.2, -1.9); m.tube([[0, 0, 0], [0.32, 0.7, 0], [0.3, 1.1, 0], [0, 1.8, 0]], 0.03, 0.03, 5, B);
  on('makers', 1.5, 0); m.lathe(0, 0, [[0.4, 0], [0.4, 0.15], [0.14, 0.25], [0.12, 1]], 12, shade(P, 0.9)); for (const e of [0, 1, 2]) { const q: number[][] = []; for (let i = 0; i <= 28; i++) { const u = i / 28 * Math.PI * 2, x = Math.cos(u) * 0.62, v = Math.sin(u) * 0.62; q.push(e === 0 ? [x, 1.62, v] : e === 1 ? [x, 1.62 + v, 0] : [x * 0.5, 1.62 + v, x * 0.86]); } m.tube(q, 0.028, 0.028, 5, B); }
  on('family', 1.4, 0); m.box(0, 0.12, 0, 1.3, 0.12, 0.9, shade(P, 0.8), 'y'); m.box(0, 0.42, 0.1, 0.55, 0.3, 0.45, P, 'y'); m.box(0, 1.15, 0.52, 0.55, 1.05, 0.1, shade(P, 0.9), 'y'); for (const q of [-1, 1]) m.box(q * 0.55, 0.86, 0.1, 0.08, 0.16, 0.45, P, 'y');
  // Orpheus: a lyre with its strings gone, and one arm of it.
  { const p = pol(ORPHEUS.a, ORPHEUS.r, 1.1); m.at(p.x, ORPHEUS.y, p.z, 0.7).lathe(0, 0, [[0.34, 0], [0.38, 0.12], [0.2, 0.24], [0, 0.26]], 14, B); m.tube([[0.2, 0.16, 0], [0.52, 0.4, 0], [0.46, 0.9, 0], [0.62, 1.15, 0]], 0.045, 0.03, 6, B); m.tube([[-0.2, 0.16, 0], [-0.42, 0.32, 0], [-0.44, 0.46, 0]], 0.045, 0.04, 6, B); }
  // The post the balance hangs from.
  { const p = pol(DAIS.makers - 5.2 / SEAT.r * 180 / Math.PI, SEAT.r), o = pol(DAIS.makers - 5.2 / SEAT.r * 180 / Math.PI, SEAT.r + 4); m.at(0, 0, 0).tube([[o.x, y, o.z], [o.x, y + 10, o.z], [o.x + (p.x - o.x) * 0.3, y + 11.4, o.z + (p.z - o.z) * 0.3], [p.x, y + 11.6, p.z]], 0.24, 0.12, 7, B); }
  // A place left empty: a wide seat, worn, nobody on it, and the grass has not grown back (4.55-61).
  const e = pol(EMPTY.a, EMPTY.r); m.at(e.x, y, e.z, EMPTY.a * Math.PI / 180); for (let i = -3; i <= 3; i++) m.box(i * 0.86, 0.3 + rand() * 0.03, Math.abs(i) * -0.12, 0.41, 0.3, 0.42, shade(P, 0.55 + rand() * 0.2), 'y');
  const bowl = new Mesh(m.build(), stoneMat()); bowl.castShadow = bowl.receiveShadow = true; bowl.frustumCulled = false; watch(bowl); g.add(bowl);

  const flame = (r: number, h: number, lift: number, hot: number, k: number) => {
    const mat = new MeshBasicNodeMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }), up = positionGeometry.y.mul(0.5).add(0.5), p = positionGeometry, n = mx_noise_float(vec3(p.x.mul(1.9), p.y.mul(1.5).sub(time.mul(1.7 + k)), p.z.mul(1.9))).mul(0.5), taper = mix(float(1), float(0.08), pow(up, 0.8));
    mat.positionNode = vec3(p.x.mul(taper).mul(r).add(n.mul(up).mul(r * 0.9)), up.mul(h).mul(float(1).add(n.mul(0.5))), p.z.mul(taper).mul(r).add(n.mul(up).mul(r * 0.5)));
    const edge = pow(abs(dot(normalize(cameraPosition.sub(positionWorld)), normalWorld)), 1.4); mat.colorNode = mix(vec3(1, 0.78, 0.42), vec3(1, 0.3, 0.06), pow(up, 0.9)).mul(hot).mul(flick); mat.opacityNode = edge.mul(float(1).sub(smoothstep(0.35, 1, up))).mul(0.85);
    const o = new Mesh(new IcosahedronGeometry(1, 5), mat); o.position.set(0, y + lift, 0); o.frustumCulled = false; g.add(o);
  };
  flame(2.3, 9, 3.4, 1.4, 0); flame(1.5, 7, 3.5, 2.4, 0.5); flame(0.8, 4.2, 3.6, 5, 1);
  // Embers. They rise a little way and go out.
  { const n = 160, im = new InstancedMesh(new PlaneGeometry(0.07, 0.07), new MeshBasicNodeMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false }), n), mat = im.material as MeshBasicNodeMaterial, i = float(instanceIndex), life = time.mul(0.11).add(i.mul(0.618)).fract(), q = i.mul(2.4); mat.positionNode = positionLocal.add(vec3(sin(q.add(life.mul(5))).mul(life.mul(6).add(0.8)), life.mul(24).add(y + 5), sin(q.mul(1.7).add(life.mul(4))).mul(life.mul(6).add(0.8)))); mat.colorNode = vec3(1, 0.5, 0.16).mul(3); mat.opacityNode = float(1).sub(life).mul(smoothstep(0, 0.06, life)); im.frustumCulled = false; const o = new Object3D(); for (let j = 0; j < n; j++) { o.updateMatrix(); im.setMatrixAt(j, o.matrix); } g.add(im); }
  let far = 0; const tick: Tick = (t, dt, sim) => {
    // Once you have turned to go, the light does not follow: what reaches you fails wall by wall, until it is one small fire a long way up.
    const r = Math.hypot(sim.player.p.x, sim.player.p.z), want = sim.fired.has('lofty') ? Math.min(1, Math.max(0, (r - 48) / 95)) * 0.72 : 0; far += (want - far) * Math.min(1, dt * 0.8);
    const f = 1 + Math.sin(t * 7.3) * 0.025 + Math.sin(t * 13.1 + 1) * 0.02 + Math.sin(t * 2.1) * 0.03; lamp.intensity = 95 * f * (1 - far) * (1 + open.value * 3.2); lamp.position.y = y + 9 + open.value * 62; flick.value = f; };
  g.userData.tick = tick; return g;
}

/** "A meadow of fresh verdure": the only living colour in the first circle. */
export function meadow(rand: Rand) {
  const g = new Group(), y = H[7], n = 9500, blade = new BufferGeometry(), P: number[] = [];
  // Each tuft is three bent blades.
  for (const [x, z, b, h, w] of [[0, 0, 0.1, 0.36, 0.028], [0.09, 0.05, -0.07, 0.27, 0.025], [-0.08, 0.06, 0.05, 0.31, 0.024]]) { const m = h * 0.55, k = w * 0.75; P.push(x - w, 0, z, x + w, 0, z, x + k, m, z + b * 0.35, x - w, 0, z, x + k, m, z + b * 0.35, x - k, m, z + b * 0.35, x - k, m, z + b * 0.35, x + k, m, z + b * 0.35, x, h, z + b); }
  blade.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); blade.setAttribute('normal', new BufferAttribute(new Float32Array(P.map((_, i) => i % 3 === 1 ? 1 : 0)), 3));
  const mat = new MeshStandardNodeMaterial({ roughness: 0.8, side: DoubleSide }), up = positionGeometry.y.mul(2.5), i = float(instanceIndex); mat.positionNode = positionLocal.add(vec3(sin(time.mul(1.05).add(i.mul(0.01))).mul(0.05).mul(up), 0, sin(time.mul(0.7).add(i.mul(0.013))).mul(0.04).mul(up)));
  mat.colorNode = mix(vec3(0.03, 0.075, 0.03), vec3(0.2, 0.36, 0.1), up).mul(mx_noise_float(positionWorld.mul(0.5)).mul(0.5).add(0.9));
  const im = new InstancedMesh(blade, mat, n), o = new Object3D(), e = pol(EMPTY.a, EMPTY.r); let c = 0; while (c < n) { const a = rand() * 6.2832, r = 4.8 + Math.sqrt(rand()) * 19.6; if (r > 24.4) continue; const x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.hypot(x - e.x, z - e.z) < 2.6 * rand() + 0.8) continue; o.position.set(x, y, z); o.rotation.y = rand() * 6.28; o.scale.setScalar(0.55 + rand() * 0.75); o.updateMatrix(); im.setMatrixAt(c++, o.matrix); }
  im.frustumCulled = false; im.receiveShadow = true; g.add(im);
  // One patch down in the grey field, no wider than a woman's gown and the light round it, that never lost the green it took from her (Canto 2).
  const m = 520, live = mat.clone(); live.colorNode = mix(vec3(0.03, 0.06, 0.02), vec3(0.15, 0.26, 0.08), up); live.emissiveNode = vec3(0.022, 0.034, 0.01).mul(up); const patch = new InstancedMesh(blade, live, m); for (let k = 0; k < m; k++) { const a = rand() * 6.2832, r = 1.15 * Math.sqrt(rand()); o.position.set(GREEN.x + Math.sin(a) * r, 0, GREEN.z + Math.cos(a) * r * 0.85); o.rotation.y = rand() * 6.28; o.scale.setScalar((0.5 + rand() * 0.4) * (1.15 - r * 0.45)); o.updateMatrix(); patch.setMatrixAt(k, o.matrix); }
  patch.computeBoundingSphere(); patch.receiveShadow = true; g.add(patch); return g;
}

/**
 * The sigh, made visible. Dust lifts a full second before the air moves, runs with it, and settles.
 * Driven by the sim's own wind, so what you see is exactly what will carry you.
 */
export function sigh(rand: Rand) {
  const g = new Group(); void rand;
  const blow = (index: number, n: number, L: number, H0: number, W: number) => {
    const power = uniform(0), run = uniform(0), mat = new MeshBasicNodeMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }), i = float(instanceIndex), seat = i.mul(0.618).fract(), x = seat.mul(L).add(run.mul(i.mul(0.377).fract().mul(0.5).add(0.75))).mod(L).sub(L / 2);
    const p = positionGeometry; mat.positionNode = vec3(x.add(p.x.mul(power.mul(4).add(0.15))), i.mul(0.733).fract().sub(0.5).mul(H0).add(sin(x.mul(0.22).add(i)).mul(0.5)).add(p.y), i.mul(0.271).fract().sub(0.5).mul(W).add(sin(x.mul(0.15).add(i.mul(2))).mul(0.6)));
    mat.colorNode = vec3(0.75, 0.72, 0.7); mat.opacityNode = power.mul(0.42).mul(float(1).sub(abs(p.x).mul(2))).mul(float(1).sub(smoothstep(L / 2 - L / 7, L / 2, abs(x))));
    const o = new InstancedMesh(new PlaneGeometry(1, 0.035, 4, 1), mat, n), d = new Object3D(); for (let j = 0; j < n; j++) o.setMatrixAt(j, d.matrix); o.frustumCulled = false; g.add(o);
    return (dt: number, sim: Parameters<Tick>[2]) => {
      const w = sim.level.winds[index]; if (!w) return; const c = w.zone.c; o.position.set(c.x, c.y, c.z); o.rotation.y = Math.atan2(-w.dir.z, w.dir.x);
      const q = (sim.time + w.phase) % w.period, want = q < w.on ? 1 : q > w.period - 1 ? (q - w.period + 1) * 0.3 : 0; power.value += (want - power.value) * Math.min(1, dt * 7); run.value += dt * (0.6 + power.value * 13); o.visible = Math.hypot(sim.player.p.x - c.x, sim.player.p.z - c.z) < 75;
    };
  };
  const all = [blow(0, 130, 56, 11, 13), blow(1, 60, 24, 9, 12), blow(2, 70, 34, 20, 8)]; const tick: Tick = (_t, dt, sim) => { for (const f of all) f(dt, sim); };
  g.userData.tick = tick; return g;
}

/** The fair rivulet (4.108): black water that takes the light in long threads and does not wet you. */
export function stream(_rand: Rand) {
  const mat = new MeshStandardNodeMaterial({ roughness: 0.16, metalness: 0.1 }), w = positionWorld, n1 = mx_noise_float(vec3(w.x.mul(0.5), time.mul(0.25), w.z.mul(0.5))), n2 = mx_noise_float(vec3(w.x.mul(1.7).add(time.mul(0.3)), time.mul(0.4), w.z.mul(1.7)));
  const h = n1.mul(0.6).add(n2.mul(0.3)), thread = smoothstep(0.42, 0.5, h).mul(float(1).sub(smoothstep(0.5, 0.62, h))); mat.colorNode = vec3(0.012, 0.018, 0.026).add(vec3(0.02, 0.03, 0.045).mul(h)); mat.emissiveNode = vec3(0.5, 0.3, 0.14).mul(thread).mul(0.35); mat.normalNode = normalize(normalWorld.add(vec3(n1.mul(0.16), 0, n2.mul(0.12))));
  const o = new Mesh(new RingGeometry(156, 170, 160, 1), mat); o.rotation.x = -Math.PI / 2; o.position.y = 0.045; o.receiveShadow = true; o.frustumCulled = false; const g = new Group(); g.add(o);
  // Kerb stones on both banks, broken by the ford.
  const m = new Mass(); for (const r of [155.6, 170.4]) for (let a = 0; a < 360; a += 1.1) { if (Math.min(a, 360 - a) < 1.7) continue; const p = pol(a, r); m.at(p.x, 0, p.z, a * Math.PI / 180); m.box(0, 0.09, 0, 1.4, 0.09 + (a % 3) * 0.02, 0.34, shade(rgb(0x6b655e), 0.6 + ((a * 7.3) % 1) * 0.5), 'y'); } const k = new Mesh(m.build(), stoneMat()); k.receiveShadow = true; k.frustumCulled = false; g.add(k); return g;
}

/**
 * The air, and the vault of rock over it. In play the air is close enough to hide how small the circle is.
 * When the scene on the lookout draws back it thins and the fire is let out, so that the whole castle can be seen at once: a candle, and dark all round it.
 */
/** Index of that shot in `limbo.lofty`; a test keeps it the last. */
export const FAR = 3;
export function air(_rand: Rand) {
  const g = new Group(), haze = new Color(); let base = -1, bare = false;
  // The hemisphere the fire overcomes (4.69): lit air round the summit, seen from everywhere below and gone once you stand in it.
  const mat = new SpriteNodeMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false }), p = uv().sub(0.5).mul(2), m = length(p), n = mx_noise_float(vec3(p.mul(2.2), time.mul(0.05))).mul(0.25).add(0.9), gone = smoothstep(30, 120, length(vec3(0, H[7] + 8, 0).sub(cameraPosition)));
  mat.colorNode = vec3(1, 0.5, 0.17); mat.opacityNode = exp(m.mul(-5)).mul(0.55).add(exp(m.mul(-2.2)).mul(0.16)).mul(float(1).sub(smoothstep(0.35, 1, m))).mul(n).mul(gone).mul(float(1).sub(smoothstep(66, 90, cameraPosition.y)));
  const halo = new Sprite(mat); halo.position.set(0, H[7] + 8, 0); halo.scale.setScalar(260); halo.frustumCulled = false; g.add(halo);
  const tick: Tick = (_t, _dt, sim, scene) => {
    const r0 = Math.hypot(sim.player.p.x, sim.player.p.z), gone = sim.fired.has('lofty') ? Math.min(1, Math.max(0, (r0 - 48) / 95)) : 0; halo.scale.setScalar(260 * (1 - 0.72 * gone));
    let r: Object3D = g; while (r.parent) r = r.parent; const s = r as Scene, fog = s.fog as { density?: number; color?: Color } | null; if (!s.isScene) return;
    // The last shot of the summit is taken from further off than the cliffs of the shared sky stand, and is meant to have nothing round it.
    const alone = scene?.id === 'limbo.lofty' && scene.shot === FAR; if (alone !== bare) { bare = alone; for (const o of s.children) if (o.renderOrder < 0 || o.userData.common) o.visible = !alone; }
    if (!fog || fog.density === undefined || !fog.color) return; if (base < 0) { base = fog.density; haze.copy(fog.color); }
    fog.density = base * (1 - open.value * 0.72); fog.color.copy(haze).multiplyScalar(1 - open.value);
  };
  g.userData.tick = tick;
  return g;
}
