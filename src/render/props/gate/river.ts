import { Copies, has, stood } from '../pieces.ts';
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, type Object3D, PlaneGeometry, PointLight, Quaternion, TorusGeometry, Vector3, type BufferGeometry } from 'three/webgpu';
import { abs, float, max, mix, positionWorld, smoothstep, uniform, vec3 } from 'three/tsl';
import { PLAN } from '../../../levels/gate.ts';
import { bump, matter } from './matter.ts';
import { finish, merge, noise, sheet, tube } from './shape.ts';
import { mx_fractal_noise_float, mx_noise_float } from '../../noise.ts';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const H = PLAN.boat, W = PLAN.water;
export const RU = { /** How far along -Z the barge lies, and how hard it is moving, 0 to 1. */ ship: uniform(0), way: uniform(0), time: uniform(0), flash: uniform(0) };

/** Acheron, "the livid fen": thick black water, with a wash and a wake where the barge is under way. */
export function water(): Mesh {
  const g = new PlaneGeometry(760, 900, 1, 1); g.rotateX(-Math.PI / 2); g.translate(H.x, W, -300 - 450);
  const m = new MeshPhysicalNodeMaterial({ roughness: 0.18, metalness: 0, specularIntensity: 0.1 }), P: N = positionWorld, q: N = vec3(P.x, RU.time.mul(0.35), P.z), slow: N = mx_fractal_noise_float(q.mul(vec3(0.09, 0.5, 0.05)), 3), fine: N = mx_noise_float(q.mul(vec3(0.9, 1.4, 0.45)));
  // Wash along the hull, and a wake that widens behind it.
  const under: N = RU.way, dx: N = abs(P.x.sub(H.x)), aft: N = P.z.sub(RU.ship).sub(H.z0), wake: N = smoothstep(3.5, 0, abs(dx.sub(H.half + 1.4).sub(max(0, aft.sub(30)).mul(0.22)))).mul(smoothstep(-6, 8, aft)).mul(smoothstep(170, 40, aft)).mul(under), foam: N = wake.mul(smoothstep(-0.1, 0.5, mx_noise_float(q.mul(vec3(1.1, 1, 0.7))).add(0.15)));
  m.colorNode = mix(mix(vec3(0.006, 0.009, 0.010), vec3(0.028, 0.040, 0.034), smoothstep(-0.2, 0.6, slow)), vec3(0.30, 0.32, 0.29), foam.mul(0.55)) as N;
  m.normalNode = bump(slow.mul(1.1).add(fine.mul(0.16)).add(foam.mul(0.2)), 0.7) as N; m.roughnessNode = float(0.3).add(foam.mul(0.7)) as N;
  const lit: N = smoothstep(-0.1, 0.8, slow.add(fine.mul(0.4)));
  // The far fire lies along the water in a broken path.
  const path: N = smoothstep(150, 0, abs(P.x.sub(H.x).add(slow.mul(60)))).mul(smoothstep(-360, -640, P.z.sub(RU.ship))).mul(lit);
  m.emissiveNode = vec3(0.35, 0.025, 0.008).mul(RU.flash).mul(lit).add(vec3(0.13, 0.03, 0.011).mul(path)) as N;
  return new Mesh(g, m);
}
/** Teeth of rock and drowned pillars that come out of the dark as the barge goes by. */
export function drift(rand: () => number): Object3D {
  const geo = merge([tube([[0, -8, 0, 3.6], [0.5, 2, 0.3, 2.7], [-0.3, 9, 0, 1.9], [0.6, 17, 0.4, 1.0], [0.2, 23, 0, 0.12]], 9), tube([[3, -8, 1.5, 2.2], [3.4, 1, 1.7, 1.3], [3.9, 7, 1.4, 0.15]], 7)]);
  { const p = geo.getAttribute('position'), v = new Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = noise(v.x * 0.8, v.y * 0.5, v.z * 0.8) * 0.9; p.setXYZ(i, v.x + n, v.y, v.z - n); } geo.computeVertexNormals(); }
  const n = 44, o = new InstancedMesh(geo, matter('rock'), n), M = new Matrix4(), Q = new Quaternion(), up = new Vector3(0, 1, 0);
  // Close enough to feel the crossing by, never in the barge's lane, and none where the drowned bridge stands.
  for (let i = 0; i < n; i++) { const s = i % 2 ? -1 : 1, z = -412 - i / n * 520, k = 0.5 + rand() * 1.1, x = H.x + s * (24 + 5 * k + rand() ** 1.6 * 90); Q.setFromAxisAngle(up, rand() * 6); M.compose(new Vector3(x, W - (Math.abs(z + 447) < 22 ? 40 : rand() * 5), z), Q, new Vector3(k, k * 1.1, k)); o.setMatrixAt(i, M); }
  if (has('tooth-a', 'tooth-b')) { const g = new Group(), p = new Vector3(), s = new Vector3(), q = new Quaternion(), at: [Matrix4[], Matrix4[]] = [[], []]; for (let i = 0; i < n; i++) { o.getMatrixAt(i, M); M.decompose(p, q, s); at[i % 3 ? 0 : 1].push(stood(i % 3 ? 'tooth-a' : 'tooth-b', [p.x, p.y - 8, p.z], [9 * s.x, 30 * s.y, 7.5 * s.z], i * 1.7, true, [Math.PI + ((i * 7) % 5 - 2) * 0.04, ((i * 3) % 5 - 2) * 0.05])); } at.forEach((l, i) => g.add(new Copies(i ? 'tooth-b' : 'tooth-a', l, { tint: [0.5, 0.54, 0.58], grey: 0.85, rough: 0.7 }, 14, false))); return g; }
  o.frustumCulled = false; o.castShadow = false; return o;
}
/** The barge below and around the deck the player stands on: ribbed like something that was once alive. */
export function barge(rand: () => number): Group {
  const g = new Group(), hull: BufferGeometry[] = [], iron: BufferGeometry[] = [], len = H.z1 - H.z0 + 24, z0 = H.z1 + 3;
  for (const s of [-1, 1]) {
    hull.push(sheet(44, 10, (u, v) => { const e = Math.abs(u * 2 - 1) ** 3, bx = H.half * (1 - e * 0.35) + Math.sin(v * Math.PI) * 1.1, lip = noise(u * 30, v * 4, s) * 0.12; return [H.x + s * (bx * (1 - v * v * 0.45) + 0.35 + lip), H.deck + 0.55 + e * 2.6 - v * 7.5, z0 - u * len]; }, s < 0));
    hull.push(tube(Array.from({ length: 23 }, (_, i) => { const u = i / 22, e = Math.abs(u * 2 - 1) ** 3; return [H.x + s * (H.half * (1 - e * 0.35) + 0.4), H.deck + 0.6 + e * 2.6, z0 - u * len, 0.24] as [number, number, number, number]; }), 6));
    for (let i = 0; i < 12; i++) { const z = H.z1 - 1.5 - i * 4.2, h = 3.4 + rand() * 2.6 + (i > 9 ? 3 : 0), x = H.x + s * (H.half + 0.5); hull.push(tube([[x - s * 0.4, H.deck - 5, z, 0.3], [x + s * 0.7, H.deck - 1, z, 0.36], [x + s * 0.9, H.deck + 1.4, z, 0.3], [x + s * 0.4, H.deck + h * 0.75, z + 0.2, 0.22], [x - s * 0.9, H.deck + h, z + 0.5 * rand(), 0.07]], 7)); }
  }
  // The bulwark the sim's 'ward' solids stand for.
  const lash = (ax: number, az: number, bx: number, bz: number) => { for (const y of [1.35, 2.2, 3.05]) iron.push(...chain(new Vector3(ax, H.deck + y, az), new Vector3(bx, H.deck + y - 0.12, bz), 0.13)); };
  for (const s of [-1, 1]) { for (let i = 0; i < 10; i++) lash(H.x + s * (H.half + 0.8), H.z1 - 1.5 - i * 4.2, H.x + s * (H.half + 0.8), H.z1 - 5.7 - i * 4.2); lash(H.x + s * (H.half + 0.8), H.z1 - 1.5, H.x + s * 7, H.z1 + 0.5); lash(H.x + s * 7, H.z1 + 0.5, H.x, H.z1 + 0.5); hull.push(tube([[H.x + s * 7, H.deck - 1, H.z1 + 0.5, 0.26], [H.x + s * 7, H.deck + 3.6, H.z1 + 0.5, 0.14]], 6)); }
  hull.push(tube([[H.x, H.deck - 1, H.z1 + 0.5, 0.26], [H.x, H.deck + 3.8, H.z1 + 0.5, 0.14]], 6));
  // Stem post, curling back over the ferryman; chains from it to the ribs.
  hull.push(tube([[H.x, -57, -388, 1.5], [H.x, -48, -393, 1.3], [H.x, -36, -396, 1.0], [H.x, -26, -394, 0.75], [H.x, -20, -389, 0.5], [H.x, -19, -385, 0.3], [H.x, -21, -383, 0.12]], 9));
  hull.push(tube([[H.x, -57, -326, 1.2], [H.x, -50, -323.5, 1.0], [H.x, -48.6, -322.6, 0.7], [H.x, -47.6, -323.6, 0.3]], 9));
  // Mast and shrouds.
  hull.push(tube([[-69.15, -43, -352.65, 0.46], [-69.2, -36, -352.7, 0.4], [-69, -29, -352.4, 0.3], [-69.4, -25, -352.2, 0.1]], 8), tube([[-75, -34.5, -351.5, 0.16], [-69.1, -33.6, -352.6, 0.28], [-60, -34.6, -354, 0.12]], 6));
  // The yards the climb uses hang from chains.
  for (const [x, y, z] of [[-58.6, -40, -363.4], [-55.4, -40, -365.6]]) iron.push(...chain(new Vector3(x, y, z), new Vector3(x * 0.35 + -60 * 0.65, y + 17, z * 0.4 + -384 * 0.6 + 22), 0.12));
  const h = new Mesh(merge(hull), matter('hull')), c = new Mesh(merge(iron), matter('iron')); h.castShadow = true; g.add(h, c); return g;
}
/** The one honest light on the river, on the after mast. */
export function lantern(): { g: Group; tick: (t: number, lit: number) => void } {
  const g = new Group(), x = -49.9, y = -31.4, z = -351.9, iron: BufferGeometry[] = [tube([[x + 1, H.castle + 4, z, 0.14], [x + 1, y + 1.2, z, 0.12], [x, y + 1.5, z, 0.08]], 6)]; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; iron.push(tube([[x, y + 1.1, z, 0.04], [x + Math.cos(a) * 0.42, y + 0.6, z + Math.sin(a) * 0.42, 0.035], [x + Math.cos(a) * 0.34, y - 0.4, z + Math.sin(a) * 0.34, 0.03]], 4)); }
  const m = new MeshStandardNodeMaterial({ color: 0 }), lit = uniform(1); m.emissiveNode = vec3(1, 0.62, 0.26).mul(lit).mul(5) as N; const flame = new Mesh(new BoxGeometry(0.3, 0.55, 0.3, 1, 1, 1), m), light = new PointLight(0xffb066, 420, 60, 1.6); flame.position.set(x, y + 0.2, z); flame.rotation.y = 0.8; light.position.set(x, y + 0.6, z);
  g.add(new Mesh(merge(iron), matter('iron')), flame, light); return { g, tick: (t, k) => { const f = k * (0.86 + 0.14 * Math.sin(t * 9.1) * Math.sin(t * 4.3)); lit.value = f; light.intensity = 420 * f; } };
}
export function chain(a: Vector3, b: Vector3, r: number): BufferGeometry[] {
  const out: BufferGeometry[] = [], d = new Vector3().subVectors(b, a), n = Math.max(1, Math.round(d.length() / (r * 3.1))), q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.clone().normalize());
  for (let i = 0; i <= n; i++) { const t = new TorusGeometry(r, r * 0.3, 4, 8); t.scale(0.72, 1.45, 1); t.rotateY(i % 2 * Math.PI / 2); t.applyQuaternion(q); t.translate(a.x + d.x * i / n, a.y + d.y * i / n, a.z + d.z * i / n); out.push(finish(t, 0.9)); } return out;
}
