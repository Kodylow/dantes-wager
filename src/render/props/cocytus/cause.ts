import { BackSide, BufferAttribute, BufferGeometry, ConeGeometry, DoubleSide, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, SphereGeometry } from 'three/webgpu';
import { attribute, cameraPosition, color, cos, float, max, mix, normalWorld, positionLocal, positionWorld, sin, smoothstep, time as clock, vec3 } from 'three/tsl';
import { CAUSE, LAKE, polar, yawAt } from '../../../levels/cocytus/plan.ts';
import { add, cut, egg, fbm, join, limb, noise, skinField } from './sculpt.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { berg } from './matter.ts';
import type { Tick } from '../types.ts';
import { mx_fractal_noise_float, mx_noise_float } from '../../noise.ts';
type N = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const FOG = 0x20262c;
/** "Seeing the cause which raineth down the blast" (33.108). Only a mass in the murk and two sails that beat with the wind: his face belongs to the next level. */
export function cause(): Group {
  const root = new Group(), G = new Group(), p = polar(CAUSE.a, 0), S = 2.4; root.add(G); G.position.set(p.x, LAKE - 20, p.z); G.rotation.y = yawAt(CAUSE.a);
  const lost: N = smoothstep(LAKE + 15, LAKE + 30, (positionWorld as N).y.add(mx_noise_float((positionWorld as N).mul(0.12)).mul(5)));
  const coat = new MeshStandardNodeMaterial({ roughness: 1 }); const rough: N = mx_noise_float((positionWorld as N).mul(vec3(1.4, 0.3, 1.4))); coat.colorNode = mix(color(0x14181d), color(0x4a545e), rough.mul(0.5).add(0.5)).mul(attribute('color', 'vec3')).mul(lost.oneMinus()); coat.emissiveNode = color(FOG).mul(lost).add(color(0xb9c9d6).mul(smoothstep(0.55, 1, (normalWorld as N).y)).mul(lost.oneMinus()).mul(0.12)).add(color(0x6f8ba3).mul((normalWorld as N).dot((cameraPosition as N).sub(positionWorld).normalize()).max(0).oneMinus().pow(3)).mul(attribute('color', 'vec3')).mul(lost.oneMinus()).mul(0.5));
  const f = join([add(egg([0, 8, 0], [6.6, 5.6, 4.2]), 2), add(egg([2.6, 9.4, 2.8], [2.9, 2, 1.6]), 0.9), add(egg([-2.6, 9.4, 2.8], [2.9, 2, 1.6]), 0.9), add(egg([6.6, 11, 0], [2.7, 2.6, 2.6])), add(egg([-6.6, 11, 0], [2.7, 2.6, 2.6])), add(limb([5, 12.4, -0.4], [0.8, 15, -0.3], 1.5, 1.7), 1.4), add(limb([-5, 12.4, -0.4], [-0.8, 15, -0.3], 1.5, 1.7), 1.4), add(limb([0, 12, 0], [0, 17, 0.4], 2.2, 2), 1), add(egg([0, 18.4, 0.3], [2.3, 2.7, 2.6]), 0.8), add(egg([2.6, 17.8, -0.5], [1.9, 2.4, 2.2]), 0.9), add(egg([-2.6, 17.8, -0.5], [1.9, 2.4, 2.2]), 0.9), cut(limb([0, 11.5, 5.2], [0, 7, 5.6], 0.7, 0.5), 1.4), cut(limb([1, 12.6, 3.4], [5.6, 12.9, 2.2], 0.42), 0.8), cut(limb([-1, 12.6, 3.4], [-5.6, 12.9, 2.2], 0.42), 0.8), cut(limb([5, 9.6, 3.6], [6.4, 6, 2.4], 0.6, 0.4), 1), cut(limb([-5, 9.6, 3.6], [-6.4, 6, 2.4], 0.6, 0.4), 1)]);
  const m = new Mesh(skinField((x, y, z) => f(x, y, z) + 0.2 * fbm(x * 1.1, y * 0.35, z * 1.1, 3) + 0.07 * Math.abs(noise(x * 3.1, y * 0.5, z * 3.1)), [-10.5, 6, -5.5], [10.5, 22, 6.5], 0.36), coat); m.scale.setScalar(S); G.add(m);
  // Sails: ribs and scalloped membrane, "no feathers had they, but as of a bat" (34.49). They reach out over the whole plain.
  const skin = new MeshBasicNodeMaterial(); skin.side = DoubleSide; skin.colorNode = mix(color(0x0c1116), color(0x1a222a), mx_noise_float((positionLocal as N).mul(0.3)).mul(0.5).add(0.5));
  skin.transparent = true; skin.opacityNode = smoothstep(92, 48, (positionWorld as N).sub(cameraPosition).length()); // from the rim there is only the wind of them
  const RIB = 6, SEG = 14, wing = (s: number) => { const v = new Float32Array((RIB * 4 + 1) * (SEG + 1) * 3), id: number[] = [], C = RIB * 4 + 1; for (let r = 0; r <= RIB * 4; r++) for (let i = 0; i <= SEG; i++) { const a = -0.62 + r / (RIB * 4) * 1.5, scallop = Math.abs(Math.sin(r / 4 * Math.PI)) * 0.13, L = 52 * (1 - 0.4 * (r / (RIB * 4)) ** 1.5) * (1 - scallop), t = i / SEG, fold = Math.sin(r / 4 * Math.PI) ** 2; v.set([s * Math.cos(a) * L * t, -Math.sin(a) * L * t * 0.85 + Math.sin(t * Math.PI) * 6, -fold * 2.2 * t - t * t * 7], (r * (SEG + 1) + i) * 3); if (r < C - 1 && i < SEG) { const q = r * (SEG + 1) + i; id.push(q, q + 1, q + SEG + 1, q + 1, q + SEG + 2, q + SEG + 1); } } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(v, 3)); g.setIndex(id); const w = new Group(), o = new Mesh(g, skin); o.frustumCulled = false; w.add(o); w.position.set(s * 9, 12 * S + 6, -7); G.add(w); return w; };
  // The ice is broken where he stands in it.
  const shards: BufferGeometry[] = []; for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2, j = Math.abs(noise(i * 1.9, 4, 2)), h = 1.6 + j * 7, c = new ConeGeometry(0.7 + j * 1.7, h, 5, 3), out = 1 + 0.12 * (i % 3); c.translate(0, h * 0.36, 0); c.rotateY(i * 2.4); c.rotateZ(-Math.cos(a) * (0.3 + j * 0.5)); c.rotateX(Math.sin(a) * (0.3 + j * 0.5)); c.translate(Math.cos(a) * 17.5 * out, 20, Math.sin(a) * 11.5 * out); shards.push(c); }
  const ring = mergeGeometries(shards); ring.setAttribute('color', new BufferAttribute(new Float32Array(ring.attributes.position.count * 3).fill(0.8), 3)); const broken = new Mesh(ring, berg); broken.castShadow = broken.receiveShadow = true; G.add(broken);
  const R = wing(1), Lw = wing(-1);
  root.userData.tick = ((time, _dt, sim) => { const w = sim.level.winds[1], t = sim.cutscene ? time : sim.time, P = w?.period ?? 7, ph = ((t + (w?.phase ?? 0)) % P) / P, on = (w?.on ?? 3.4) / P, beat = ph < on ? Math.cos(ph / on * Math.PI) : -Math.cos((ph - on) / (1 - on) * Math.PI); for (const [o, s] of [[R, 1], [Lw, -1]] as const) { o.rotation.z = s * (beat * 0.3 + 0.06); o.rotation.y = s * (0.35 - beat * 0.22); } }) as Tick;
  return root;
}
/** "Less than night, and less than day" (31.10): a low pale band, and cloud that slides so a leaning tower seems to fall (31.137). */
export function heaven(): Mesh {
  const m = new MeshBasicNodeMaterial(); m.side = BackSide; m.fog = false; m.depthWrite = false; const d: N = (positionLocal as N).normalize(), t: N = (clock as N).mul(0.012), sp = d.xz.div(max(d.y.add(0.22), 0.08)), c: N = mx_fractal_noise_float(vec3(sp.x.mul(0.9).add(t.mul(3)), sp.y.mul(0.9), t), 4), low: N = smoothstep(0.5, -0.02, d.y), side: N = d.x.mul(cos(float(2.2))).add(d.z.mul(sin(float(2.2)))).mul(0.5).add(0.5);
  m.colorNode = mix(mix(color(0x0a0f14), color(0x46586a), smoothstep(-0.15, 0.55, c).mul(0.55)), color(FOG).mul(side.mul(0.7).add(0.85)), low);
  const o = new Mesh(new SphereGeometry(385, 48, 28), m); o.renderOrder = -10; o.frustumCulled = false; return o;
}
