/** The one fire in the first circle, and what it falls on: the meadow, the stream, the air. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Object3D, PlaneGeometry, PointLight, RingGeometry, type Scene } from 'three/webgpu';
import { abs, acos, cameraPosition, clamp, dot, exp, float, instanceIndex, length, mix, mx_noise_float, normalWorld, normalWorldGeometry, normalize, positionGeometry, positionLocal, positionWorld, pow, sin, smoothstep, time, uniform, vec3 } from 'three/tsl';
import { H, pol } from '../../../levels/limbo/castle.ts';
import { Mass, rgb, shade, type Rand } from './mass.ts';
import { stoneMat } from './stone.ts';

/** 0 in play, 1 when a scene has drawn back above the castle. Read from the camera, so it is right for any shot. */
const open = uniform(0);
const watch = (o: Mesh) => { o.onBeforeRender = (_r, _s, cam) => { if ((cam as { isPerspectiveCamera?: boolean }).isPerspectiveCamera) { const u = Math.max(0, Math.min(1, (cam.position.y - 88) / 90)); open.value = u * u * (3 - 2 * u); } }; };

export function fire(rand: Rand) {
  const g = new Group(), y = H[7], flick = uniform(1);
  // Decays with distance rather than its square: a painter's light, able to reach the first wall and still not reach past it.
  const lamp = new PointLight(0xffb96e, 95, 0, 1); lamp.position.set(0, y + 9, 0); g.add(lamp);
  const m = new Mass(), P = rgb(0xc9bda6); m.at(0, y, 0).lathe(0, 0, [[4.6, 0], [4.6, 0.35], [3.9, 0.35], [3.9, 0.7], [3.2, 0.7], [3.2, 1.05], [1.5, 1.05], [1.1, 1.5], [0.95, 2.6], [1.5, 3.1], [2.5, 3.5], [2.6, 3.8], [2.2, 3.7], [0, 3.4]], 24, i => shade(P, 0.6 + rand() * 0.2 + (i % 2) * 0.1));
  // The Master's seat (4.131) and low benches about it.
  const c = pol(315, 15.5); m.at(c.x, y, c.z, 315 * Math.PI / 180); m.box(0, 0.25, 0, 1.5, 0.25, 1.4, shade(P, 0.7), 'y'); m.box(0, 0.72, 0.15, 0.55, 0.36, 0.5, P, 'y'); m.box(0, 1.5, 0.62, 0.55, 1.1, 0.1, shade(P, 0.85), 'y'); for (const q of [-1, 1]) m.box(q * 0.55, 1.25, 0.15, 0.08, 0.2, 0.5, P, 'y');
  for (let i = 0; i < 13; i++) if (i % 3 !== 1 && i !== 5 && i !== 6 && i !== 7) { const q = i / 12 * Math.PI * 1.25 - Math.PI * 0.625, f = pol(315, 15.5 - Math.cos(q) * 4.2, Math.sin(q) * 5); m.at(f.x, y, f.z, Math.atan2(-(c.x - f.x), -(c.z - f.z))); m.box(0, 0.2, 0.1, 0.55, 0.2, 0.3, shade(P, 0.65), 'y'); }
  // A place left empty: a wide seat, worn, nobody on it, and the grass has not grown back (4.55-61).
  const e = pol(256, 19); m.at(e.x, y, e.z, 256 * Math.PI / 180); for (let i = -3; i <= 3; i++) m.box(i * 0.86, 0.3 + rand() * 0.03, Math.abs(i) * -0.12, 0.41, 0.3, 0.42, shade(P, 0.55 + rand() * 0.2), 'y');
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
  g.userData.tick = (t: number) => { const f = 1 + Math.sin(t * 7.3) * 0.025 + Math.sin(t * 13.1 + 1) * 0.02 + Math.sin(t * 2.1) * 0.03; lamp.intensity = 95 * f * (1 + open.value * 3.2); lamp.position.y = y + 9 + open.value * 62; flick.value = f; };
  return g;
}

/** "A meadow of fresh verdure": the only living colour in the first circle. */
export function meadow(rand: Rand) {
  const g = new Group(), y = H[7], n = 15000, blade = new BufferGeometry(); blade.setAttribute('position', new BufferAttribute(new Float32Array([-0.03, 0, 0, 0.03, 0, 0, 0.022, 0.2, 0.03, -0.03, 0, 0, 0.022, 0.2, 0.03, -0.022, 0.2, 0.03, -0.022, 0.2, 0.03, 0.022, 0.2, 0.03, 0, 0.4, 0.1]), 3)); blade.setAttribute('normal', new BufferAttribute(new Float32Array(Array.from({ length: 9 }, () => [0, 1, 0]).flat()), 3));
  const mat = new MeshStandardNodeMaterial({ roughness: 0.8, side: DoubleSide }), up = positionGeometry.y.mul(2.5), i = float(instanceIndex); mat.positionNode = positionLocal.add(vec3(sin(time.mul(1.05).add(i.mul(0.01))).mul(0.05).mul(up), 0, sin(time.mul(0.7).add(i.mul(0.013))).mul(0.04).mul(up)));
  mat.colorNode = mix(vec3(0.03, 0.075, 0.03), vec3(0.2, 0.36, 0.1), up).mul(mx_noise_float(positionWorld.mul(0.5)).mul(0.5).add(0.9));
  const im = new InstancedMesh(blade, mat, n), o = new Object3D(), e = pol(256, 19); let c = 0; while (c < n) { const a = rand() * 6.2832, r = 4.8 + Math.sqrt(rand()) * 19.6; if (r > 24.4) continue; const x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.hypot(x - e.x, z - e.z) < 2.6 * rand() + 0.8) continue; o.position.set(x, y, z); o.rotation.y = rand() * 6.28; o.scale.setScalar(0.55 + rand() * 0.75); o.updateMatrix(); im.setMatrixAt(c++, o.matrix); }
  im.frustumCulled = false; im.receiveShadow = true; g.add(im); return g;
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
 * When the summit scene draws back it thins and the fire is let out, so that the whole castle can be seen at once: a candle, and dark all round it.
 */
export function air(_rand: Rand) {
  const g = new Group(), haze = new Color(); let base = -1, ready = false;
  // The hemisphere the fire overcomes (4.69): lit air round the summit, with the roof of Hell just showing in it.
  const vault = () => { const d = normalize(normalWorldGeometry), to = vec3(0, H[7] + 10, 0).sub(cameraPosition), far = length(to), ang = acos(clamp(dot(d, normalize(to)), -1, 1)), m = ang.mul(far), rock = mx_noise_float(d.mul(vec3(5, 9, 5))).mul(0.5).add(0.5), cut = mx_noise_float(d.mul(vec3(23, 11, 23))).mul(0.5).add(0.5), r = rock.mul(0.7).add(cut.mul(0.45));
    const inside = smoothstep(20, 70, far).mul(0.6).add(0.4), halo = exp(m.div(-26)).mul(r.mul(0.6).add(0.5)).mul(0.42).mul(inside).mul(float(1).sub(open.mul(0.5))).add(exp(m.div(-95)).mul(r).mul(0.12).mul(float(1).sub(open.mul(0.9)))), mist = exp(abs(d.y.sub(0.02)).mul(-9)).mul(rock.mul(0.6).add(0.4)).mul(float(1).sub(open)); return vec3(1, 0.5, 0.17).mul(halo).add(vec3(0.03, 0.042, 0.065).mul(mist)).add(vec3(0.0025, 0.0035, 0.006).add(vec3(0.008, 0.01, 0.016).mul(r).mul(smoothstep(0, 0.7, d.y))).mul(float(1).sub(open))); };
  g.userData.tick = () => {
    let r: Object3D = g; while (r.parent) r = r.parent; const s = r as Scene, fog = s.fog as { density?: number; color?: Color } | null; if (!s.isScene) return;
    if (!ready) { ready = true; if (!s.backgroundNode) s.backgroundNode = vault(); }
    if (!fog || fog.density === undefined || !fog.color) return; if (base < 0) { base = fog.density; haze.copy(fog.color); }
    fog.density = base * (1 - open.value * 0.72); fog.color.copy(haze).multiplyScalar(1 - open.value);
  };
  return g;
}
