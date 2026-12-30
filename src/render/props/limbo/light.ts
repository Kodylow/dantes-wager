/** The one fire in the first circle, and what it falls on: the meadow, the stream, the air. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Object3D, PlaneGeometry, RingGeometry, type SkinnedMesh, Sprite, SpriteNodeMaterial, type Scene } from 'three/webgpu';
import { abs, attribute, cameraPosition, cameraViewMatrix, max, reflect, vec4, dot, exp, float, instanceIndex, length, mix, normalWorld, normalize, positionGeometry, positionLocal, positionWorld, pow, sin, smoothstep, time, uniform, uv, vec3 } from 'three/tsl';
import { H, pol } from '../../../levels/limbo/castle.ts';
import { ORPHEUS } from '../../../levels/limbo/descent.ts';
import type { Tick } from '../types.ts';
import { Mass, rgb, shade, type Rand } from './mass.ts';
import { CASTS, flicker, kindle, LAMP, POWER } from './place.ts';
import { cavern, reach } from './cavern.ts';
import { stoneMat } from './stone.ts';
import { open, watch } from './view.ts';
import { GREEN } from '../../../story/limbo.ts';
import { mx_noise_float } from '../../noise.ts';
import { ramp } from '../../elements/gpu.ts';

export function fire(_rand: Rand) {
  const g = new Group(), y = H[7], flick = uniform(1);
  // Decays with distance rather than its square: a painter's light, able to reach the first wall and still not reach past it.
  const lamp = kindle(); g.add(lamp);
  let glow: Sprite; const m = new Mass(), B = rgb(0x7d5c34);
  // Orpheus: a lyre with its strings gone, and one arm of it.
  { const p = pol(ORPHEUS.a, ORPHEUS.r, 1.1); m.at(p.x, ORPHEUS.y, p.z, 0.7).lathe(0, 0, [[0.34, 0], [0.38, 0.12], [0.2, 0.24], [0, 0.26]], 14, B); m.tube([[0.2, 0.16, 0], [0.52, 0.4, 0], [0.46, 0.9, 0], [0.62, 1.15, 0]], 0.045, 0.03, 6, B); m.tube([[-0.2, 0.16, 0], [-0.42, 0.32, 0], [-0.44, 0.46, 0]], 0.045, 0.04, 6, B); }
  const lyre = new Mesh(m.build(), stoneMat()); lyre.receiveShadow = true; lyre.frustumCulled = false; watch(lyre); g.add(lyre);
  // Close by it is a real fire, that boils and throws (see render/elements). From far off, a drawing of one.
  const hearth = new Object3D(); hearth.position.set(0, y + 4.55, 0); hearth.userData.fire = { size: 2.7, power: 1, great: true }; g.add(hearth); const drawn = new Group(); g.add(drawn);

  const flame = (r: number, h: number, lift: number, hot: number, k: number) => {
    const mat = new MeshBasicNodeMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }), up = positionGeometry.y.mul(0.5).add(0.5), p = positionGeometry, n = mx_noise_float(vec3(p.x.mul(1.9), p.y.mul(1.5).sub(time.mul(1.7 + k)), p.z.mul(1.9))).mul(0.5), taper = mix(float(1), float(0.08), pow(up.max(0.0001), 0.8));
    mat.positionNode = vec3(p.x.mul(taper).mul(r).add(n.mul(up).mul(r * 0.9)), up.mul(h).mul(float(1).add(n.mul(0.5))), p.z.mul(taper).mul(r).add(n.mul(up).mul(r * 0.5)));
    const edge = pow(abs(dot(normalize(cameraPosition.sub(positionWorld)), normalWorld)).max(0.0001), 1.4); mat.colorNode = mix(vec3(1, 0.78, 0.42), vec3(1, 0.3, 0.06), pow(up.max(0.0001), 0.9)).mul(hot).mul(flick); mat.opacityNode = edge.mul(float(1).sub(smoothstep(0.35, 1, up))).mul(0.85);
    const o = new Mesh(new IcosahedronGeometry(1, 5), mat); o.position.set(0, y + lift, 0); o.frustumCulled = false; drawn.add(o);
  };
  flame(2.3, 9, 3.4, 1.4, 0); flame(1.5, 7, 3.5, 2.4, 0.5); flame(0.8, 4.2, 3.6, 5, 1);
  // Embers. They rise a little way and go out.
  { const n = 160, im = new InstancedMesh(new PlaneGeometry(0.07, 0.07), new MeshBasicNodeMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false }), n), mat = im.material as MeshBasicNodeMaterial, i = float(instanceIndex), life = time.mul(0.11).add(i.mul(0.618)).fract(), q = i.mul(2.4); mat.positionNode = positionLocal.add(vec3(sin(q.add(life.mul(5))).mul(life.mul(6).add(0.8)), life.mul(24).add(y + 5), sin(q.mul(1.7).add(life.mul(4))).mul(life.mul(6).add(0.8)))); mat.colorNode = vec3(1, 0.5, 0.16).mul(3); mat.opacityNode = float(1).sub(life).mul(smoothstep(0, 0.06, life)); im.frustumCulled = false; const o = new Object3D(); for (let j = 0; j < n; j++) { o.updateMatrix(); im.setMatrixAt(j, o.matrix); } g.add(im); }
  // "A fire that overcame a hemisphere of darkness" (4.69): the air itself is lit, a dome of it, densest at the flames and gone before the wall.
  { const mat = new SpriteNodeMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false }), p = uv().sub(0.5).mul(2), m = length(p), n = mx_noise_float(vec3(p.x.mul(2.4), p.y.mul(2.4).sub(time.mul(0.09)), time.mul(0.06))).mul(0.3).add(0.92);
    mat.colorNode = mix(vec3(1, 0.33, 0.08), vec3(1, 0.55, 0.22), exp(m.mul(-6))).mul(flicker); mat.opacityNode = exp(m.mul(-9)).mul(0.45).add(exp(m.mul(-3.6)).mul(0.075)).mul(ramp(1, 0.4, m)).mul(n).mul(smoothstep(3, 12, length(vec3(0, y + 6, 0).sub(cameraPosition))));
    const dome = new Sprite(mat); dome.position.set(0, y + 6, 0); dome.scale.setScalar(46); dome.onBeforeRender = (_r, _s, cam) => { const v = cam.position, k = Math.hypot(v.x, v.z) || 1; dome.position.set(-v.x / k * 5, y + 6, -v.z / k * 5); }; // behind the flames, so that it is not cut in two by what holds them
    g.add(dome); glow = dome; }
  let far = 0, odd = false, age = 9; const tick: Tick = (t, dt, sim, scene) => {
    // Once you have turned to go, the light does not follow: what reaches you fails wall by wall, until it is one small fire a long way up.
    const r = Math.hypot(sim.player.p.x, sim.player.p.z), want = sim.fired.has('lofty') ? Math.min(1, Math.max(0, (r - 48) / 95)) * 0.72 : 0; far += (want - far) * Math.min(1, dt * 0.8);
    const f = 1 + Math.sin(t * 7.3) * 0.025 + Math.sin(t * 13.1 + 1) * 0.02 + Math.sin(t * 2.1) * 0.03; lamp.intensity = POWER * f * (1 - far) * (1 + open.value * 3.2); lamp.position.y = LAMP.y + open.value * 62; flick.value = f; flicker.value = f * (1 - far);
    // The shadows it throws matter only to someone up there, and thirty of them a second are enough.
    const near = r < 34 && sim.player.p.y > y - 3 || !!scene; glow.visible = near; drawn.visible = (r > 62 || !!scene && open.value > 0.02); odd = !odd; if (near && odd) lamp.shadow.needsUpdate = true;
    if (near && (age += dt) > 1) { age = 0; let q: Object3D = g; while (q.parent) q = q.parent; q.traverse(o => { if ((o as SkinnedMesh).isSkinnedMesh || o.userData.look) o.layers.enable(CASTS); }); } };
  g.userData.tick = tick; return g;
}

/** One patch down in the grey field, no wider than a woman's gown and the light round it, that never lost the green it took from her (Canto 2). */
function gown(rand: Rand) {
  const blade = new BufferGeometry(), P: number[] = [];
  for (const [x, z, b, h, w] of [[0, 0, 0.1, 0.36, 0.028], [0.09, 0.05, -0.07, 0.27, 0.025], [-0.08, 0.06, 0.05, 0.31, 0.024]]) { const m = h * 0.55, k = w * 0.75; P.push(x - w, 0, z, x + w, 0, z, x + k, m, z + b * 0.35, x - w, 0, z, x + k, m, z + b * 0.35, x - k, m, z + b * 0.35, x - k, m, z + b * 0.35, x + k, m, z + b * 0.35, x, h, z + b); }
  blade.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); blade.setAttribute('normal', new BufferAttribute(new Float32Array(P.map((_, i) => i % 3 === 1 ? 1 : 0)), 3));
  const mat = new MeshStandardNodeMaterial({ roughness: 0.8, side: DoubleSide }), up = positionGeometry.y.mul(2.5), i = float(instanceIndex); mat.positionNode = positionLocal.add(vec3(sin(time.mul(1.05).add(i.mul(0.01))).mul(0.05).mul(up), 0, sin(time.mul(0.7).add(i.mul(0.013))).mul(0.04).mul(up)));
  const o = new Object3D(), m = 520, live = mat.clone(); live.colorNode = mix(vec3(0.03, 0.06, 0.02), vec3(0.15, 0.26, 0.08), up); live.emissiveNode = vec3(0.022, 0.034, 0.01).mul(up); const patch = new InstancedMesh(blade, live, m); for (let k = 0; k < m; k++) { const a = rand() * 6.2832, r = 1.15 * Math.sqrt(rand()); o.position.set(GREEN.x + Math.sin(a) * r, 0, GREEN.z + Math.cos(a) * r * 0.85); o.rotation.y = rand() * 6.28; o.scale.setScalar((0.5 + rand() * 0.4) * (1.15 - r * 0.45)); o.updateMatrix(); patch.setMatrixAt(k, o.matrix); }
  patch.computeBoundingSphere(); patch.receiveShadow = true; return patch;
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
    mat.colorNode = vec3(0.75, 0.72, 0.7); const thin = float(1).sub(abs(p.y).mul(9)).max(0); mat.opacityNode = power.mul(0.17).mul(thin.mul(thin)).mul(float(1).sub(abs(p.x).mul(2)).max(0)).mul(smoothstep(1.5, 6, length(positionWorld.sub(cameraPosition)))).mul(i.mul(0.443).fract().mul(0.8).add(0.4)).mul(float(1).sub(smoothstep(L / 2 - L / 7, L / 2, abs(x))));
    const o = new InstancedMesh(new PlaneGeometry(1, 0.22, 6, 2), mat, n), d = new Object3D(); for (let j = 0; j < n; j++) o.setMatrixAt(j, d.matrix); o.frustumCulled = false; g.add(o);
    return (dt: number, sim: Parameters<Tick>[2]) => {
      const w = sim.level.winds[index]; if (!w) return; const c = w.zone.c; o.position.set(c.x, c.y, c.z); o.rotation.y = Math.atan2(-w.dir.z, w.dir.x);
      const q = (sim.time + w.phase) % w.period, want = q < w.on ? 1 : q > w.period - 1 ? (q - w.period + 1) * 0.3 : 0; power.value += (want - power.value) * Math.min(1, dt * 7); run.value += dt * (0.6 + power.value * 13); o.visible = Math.hypot(sim.player.p.x - c.x, sim.player.p.z - c.z) < 75;
    };
  };
  const all = [blow(0, 130, 56, 11, 13), blow(1, 60, 24, 9, 12), blow(2, 70, 34, 20, 8)]; const tick: Tick = (_t, dt, sim) => { for (const f of all) f(dt, sim); };
  g.userData.tick = tick; return g;
}

/** Mist that lies on the plain, knee deep and drifting, so that the crowd stands in something. Warmed where it is nearer the castle. */
function mist(rand: Rand) {
  const mat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }), at = attribute<'vec4'>('bank', 'vec4'), p = positionGeometry, away = cameraPosition.xz.sub(at.xy), d = length(away), side = vec3(away.y.div(d.max(0.01)), 0, away.x.div(d.max(0.01)).negate()), drift = sin(time.mul(0.05).add(at.w.mul(40))).mul(3);
  mat.positionNode = vec3(at.x.add(drift), 0, at.y).add(side.mul(p.x.mul(at.z))).add(vec3(0, p.y.add(0.42).mul(at.z.mul(0.17)), 0));
  const w = positionWorld, n = mx_noise_float(vec3(w.x.mul(0.16).add(time.mul(0.03)), w.y.mul(0.5).add(at.w.mul(9)), w.z.mul(0.16))).mul(0.6).add(0.5), q = uv().sub(0.5).mul(2), body = smoothstep(1, 0.1, length(q));
  mat.colorNode = mix(vec3(0.05, 0.068, 0.105), vec3(0.13, 0.085, 0.055), smoothstep(215, 165, length(w.xz)).mul(0.55)); mat.opacityNode = body.mul(n).mul(smoothstep(4, 16, d)).mul(smoothstep(0, 0.5, w.y)).mul(0.42);
  const N = 90, geo = new InstancedBufferGeometry(), flat = new PlaneGeometry(1, 1), A = new Float32Array(N * 4); geo.setIndex(flat.index); for (const k of ['position', 'uv']) geo.setAttribute(k, flat.getAttribute(k)); for (let i = 0; i < N; i++) A.set([(rand() + rand() - 1) * 85, 176 + rand() * 78, 13 + rand() * 13, rand()], i * 4); geo.setAttribute('bank', new InstancedBufferAttribute(A, 4)); geo.instanceCount = N;
  const o = new Mesh(geo, mat); o.name = 'limbo:mist'; o.frustumCulled = false; o.renderOrder = 2; return o;
}

/** The fair rivulet (4.108): black water that takes the light in long threads and does not wet you. */
export function stream(rand: Rand) {
  const mat = new MeshStandardNodeMaterial({ roughness: 0.13, metalness: 0 }), w = positionWorld, wave = (k: number, v: number, z: number) => mx_noise_float(vec3(w.x.mul(k).add(time.mul(v)), time.mul(v * 0.8).add(z), w.z.mul(k)));
  // Ripples in three sizes, flattened with distance, for there they are smaller than a dot of the picture.
  const near = smoothstep(90, 8, length(w.sub(cameraPosition))).mul(0.75).add(0.25), lean = (z: number) => wave(0.42, 0.1, z).mul(0.05).add(wave(1.6, 0.22, z).mul(0.05)).add(wave(5.2, 0.4, z).mul(0.035).mul(near)), up = normalize(vec3(lean(0), 1, lean(7)));
  // What it gives back is the one light there is, the glow over the summit, drawn out by the ripples into a road.
  const seen = reflect(normalize(w.sub(cameraPosition)), up), glow = max(dot(seen, normalize(vec3(0, H[7] + 6, 0).sub(w))), 0);
  mat.colorNode = vec3(0.008, 0.013, 0.018); mat.emissiveNode = vec3(1, 0.5, 0.18).mul(pow(glow, 220).mul(1.5).add(pow(glow, 24).mul(0.1))); mat.normalNode = normalize(cameraViewMatrix.mul(vec4(up, 0)).xyz); mat.positionNode = positionLocal.add(vec3(0, 0, open.mul(0.6))); // from high up the bed would come through
  const o = new Mesh(new RingGeometry(156, 170, 160, 1), mat); o.rotation.x = -Math.PI / 2; o.position.y = 0.045; o.receiveShadow = true; o.frustumCulled = false; const g = new Group(); g.add(o, gown(rand));
  // Kerb stones on both banks, broken by the ford.
  const m = new Mass(); for (const r of [155.6, 170.4]) for (let a = 0; a < 360; a += 1.1) { if (Math.min(a, 360 - a) < 1.7) continue; const p = pol(a, r); m.at(p.x, 0, p.z, a * Math.PI / 180); m.box(0, 0.09, 0, 1.4, 0.09 + (a % 3) * 0.02, 0.34, shade(rgb(0x6b655e), 0.6 + ((a * 7.3) % 1) * 0.5), 'y'); } const k = new Mesh(m.build(), stoneMat()); k.receiveShadow = true; k.frustumCulled = false; g.add(k, mist(rand)); return g;
}

/**
 * The air, and the vault of rock over it. In play the air is close enough to hide how small the circle is.
 * When the scene on the lookout draws back it thins and the fire is let out, so that the whole castle can be seen at once: a candle, and dark all round it.
 */
/** Index of that shot in `limbo.lofty`; a test keeps it the last. */
export const FAR = 3;
export function air(rand: Rand) {
  let rock: Mesh | undefined;
  const g = new Group(), haze = new Color(); let base = -1, bare = false;
  // The hemisphere the fire overcomes (4.69): lit air round the summit, seen from everywhere below and gone once you stand in it.
  const mat = new SpriteNodeMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false }), p = uv().sub(0.5).mul(2), m = length(p), n = mx_noise_float(vec3(p.mul(2.2), time.mul(0.05))).mul(0.25).add(0.9), gone = smoothstep(30, 120, length(vec3(0, H[7] + 8, 0).sub(cameraPosition)));
  mat.colorNode = vec3(1, 0.5, 0.17); mat.opacityNode = exp(m.mul(-5)).mul(0.55).add(exp(m.mul(-2.2)).mul(0.16)).mul(float(1).sub(smoothstep(0.35, 1, m))).mul(n).mul(gone).mul(float(1).sub(smoothstep(66, 90, cameraPosition.y)));
  const halo = new Sprite(mat); halo.position.set(0, H[7] + 8, 0); halo.scale.setScalar(260); halo.frustumCulled = false; g.add(halo);
  g.userData.ready = cavern(rand).then(o => { rock = o; g.add(o); });
  const tick: Tick = (_t, _dt, sim, scene) => {
    const r0 = Math.hypot(sim.player.p.x, sim.player.p.z), gone = sim.fired.has('lofty') ? Math.min(1, Math.max(0, (r0 - 48) / 95)) : 0; halo.scale.setScalar(260 * (1 - 0.72 * gone)); reach.value = 1 - gone * 0.85;
    let r: Object3D = g; while (r.parent) r = r.parent; const s = r as Scene, fog = s.fog as { density?: number; color?: Color } | null; if (!s.isScene) return;
    // The last shot of the summit is taken from further off than the cliffs of the shared sky stand, and is meant to have nothing round it. Nor has the summit in play: past the wall there is only the dark the fire has not overcome.
    const alone = scene?.id === 'limbo.lofty' && scene.shot === FAR || sim.player.p.y > H[7] - 2 && r0 < 60; if (alone !== bare) { bare = alone; for (const o of s.children) if (o.renderOrder < 0 || o.userData.common) o.visible = !alone; } if (rock) { rock.visible = !alone; for (const o of s.children) if (o.userData.common && o.renderOrder === 50) o.visible = false; }
    if (!fog || fog.density === undefined || !fog.color) return; if (base < 0) { base = fog.density; haze.copy(fog.color); }
    fog.density = base * (1 - open.value * 0.72); fog.color.copy(haze).multiplyScalar(1 - open.value);
  };
  g.userData.tick = tick;
  return g;
}
