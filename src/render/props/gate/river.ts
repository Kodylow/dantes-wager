import { Copies, has, stood } from '../pieces.ts';
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, type Object3D, PointLight, Quaternion, TorusGeometry, Vector2, Vector3, type BufferGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import gate, { PLAN } from '../../../levels/gate.ts';
import { BRIDGE } from '../../../levels/gate/barge.ts';
import { acheron, lie, lies, round, type Foot } from './acheron.ts';
import { waiting } from './crowd.ts';
import { matter } from './matter.ts';
import { finish, merge, noise, sheet, tube } from './shape.ts';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { abs, exp, float, length, max, min, smoothstep, uniform, vec2, vec3 } = TSL as unknown as Record<string, N>;
const H = PLAN.boat, W = PLAN.water;
export const RU = { /** Where the barge is drawn, which in a scene is not where it lies; and what the water is centred on. */ hull: uniform(0), eye: uniform(new Vector2()), /** How far along -Z the barge lies, and how hard it is moving, 0 to 1. */ ship: uniform(0), way: uniform(0), time: uniform(0), flash: uniform(0) };

/** Where the water lies, and what stands in it: the shore, the lamps, the drowned bridge, the teeth. */
const MAP = { x0: -250, z0: -970, w: 340, h: 676 };
export function water(teeth: Foot[]): Mesh {
  const carried = new Set(gate.movers.map(m => m.solid)), feet: Foot[] = gate.solids.filter(s => !carried.has(s.id) && !s.id.startsWith('hull') && s.c.z - s.h.z < -285 && s.c.y + s.h.y > W && s.c.y - s.h.y < W).map(s => ({ x: s.c.x, z: s.c.z, r: s.h.x, rz: s.h.z })), map = lie(MAP.x0, MAP.z0, MAP.w, MAP.h, [...feet, ...teeth]);
  // The barge is not on the map, for it moves: the current heaps against her weather side and tears behind her, and she drags her own wake into it.
  const hull = (q: N): { side: N; lee: N; wake: N } => {
    const X: N = q.x.sub(H.x), Z: N = q.y.sub(RU.hull), taper: N = smoothstep(H.z0 - 22, H.z0 - 4, Z).mul(0.35).add(0.65), dx: N = abs(X).sub(taper.mul(H.half + 1.3)), dz: N = max(float(H.z0 - 17).sub(Z), Z.sub(H.z1 + 4)), side: N = length(max(vec2(dx, dz), 0)).add(min(max(dx, dz), 0));
    const down: N = X.sub(H.half).div(46), lee: N = exp(max(dz, 0).mul(-0.5)).mul(smoothstep(0, 0.03, down)).mul(smoothstep(1, 0.05, down)).mul(0.62), aft: N = Z.sub(H.z1), wide: N = abs(X.sub(max(0, aft).mul(0.25))).sub(max(0, aft).mul(0.12).add(H.half - 1)), wake: N = smoothstep(4.5, 0, abs(wide)).mul(smoothstep(-34, 6, aft)).mul(smoothstep(130, 10, aft)).mul(RU.way);
    return { side, lee, wake };
  };
  const bay = (q: N): N => smoothstep(-118, -100, q.x).mul(0.7).add(0.3), m = acheron({
    time: RU.time, level: W, about: RU.eye, heave: bay, hold: p => vec3(p.x, p.y, min(p.z, -299)),
    near: q => { const l = lies(map, q), h = hull(q); return { near: min(l.near, h.side.max(0)), torn: max(l.torn, max(h.lee, h.wake)) }; },
    lift: q => { const h = hull(q); return exp(h.side.max(0).mul(-0.42)).mul(smoothstep(6, -14, q.x.sub(H.x))).mul(0.45).add(h.wake.mul(0.3)); },
    glow: (q, n) => { const lit: N = smoothstep(-0.05, 0.25, n.x.add(n.z)), path: N = smoothstep(90, 0, abs(q.x.sub(H.x).add(n.x.mul(160)))).mul(smoothstep(-400, -700, q.y.sub(RU.ship))).mul(lit); return vec3(0.35, 0.025, 0.008).mul(RU.flash).mul(lit).add(vec3(0.13, 0.027, 0.009).mul(path)); },
  });
  const o = new Mesh(round(), m); o.name = 'acheron'; o.frustumCulled = false; o.receiveShadow = true; return o;
}
/** Those he has beaten overboard (3.111): they go by on the current, and hold on to whatever stands in it. */
export function swimmers(rand: () => number): { o: Mesh[]; tick: (eye: Vector3, dir: Vector3) => void } {
  const spots: [number, number, number, number, number][] = [], B = BRIDGE, hold = (x: number, z: number, yaw: number, dip = 0) => spots.push([x, W - 0.75 - dip - rand() * 0.6, z, yaw + (rand() - 0.5) * 0.7, 0]);
  for (const [x0, x1] of [[B.west[0], B.west[1]], [B.east[0], B.east[1]], [B.pillar[0], B.pillar[1]]] as const) { for (let i = 0; i < 9; i++) { hold(x0 + rand() * (x1 - x0), B.z1 + 0.35, 0); hold(x0 + rand() * (x1 - x0), B.z0 - 0.35, Math.PI); } }
  for (let i = 0; i < 30; i++) hold(-44 + rand() * 80, -302.4, 0);
  for (let i = 0; i < 420; i++) { let z = -308 - rand() ** 1.3 * 320; if (z < B.z1 + 4 && z > B.z0 - 4) z -= 20; spots.push([-160 + rand() * 200, W - 0.55 - rand() * 0.75, z, rand() * 6.28, 0.7 + rand() * 0.45]); }
  return waiting(spots, rand, { x0: -160, x1: 40 });
}
/** Teeth of rock and drowned pillars that come out of the dark as the barge goes by. */
export function drift(rand: () => number): { o: Object3D; feet: Foot[] } {
  const feet: Foot[] = [];
  const geo = merge([tube([[0, -8, 0, 3.6], [0.5, 2, 0.3, 2.7], [-0.3, 9, 0, 1.9], [0.6, 17, 0.4, 1.0], [0.2, 23, 0, 0.12]], 9), tube([[3, -8, 1.5, 2.2], [3.4, 1, 1.7, 1.3], [3.9, 7, 1.4, 0.15]], 7)]);
  { const p = geo.getAttribute('position'), v = new Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = noise(v.x * 0.8, v.y * 0.5, v.z * 0.8) * 0.9; p.setXYZ(i, v.x + n, v.y, v.z - n); } geo.computeVertexNormals(); }
  const n = 44, o = new InstancedMesh(geo, matter('rock'), n), M = new Matrix4(), Q = new Quaternion(), up = new Vector3(0, 1, 0);
  // Close enough to feel the crossing by, never in the barge's lane, and none where the drowned bridge stands.
  for (let i = 0; i < n; i++) { const s = i % 2 ? -1 : 1, z = -412 - i / n * 520, k = 0.5 + rand() * 1.1, x = H.x + s * (24 + 5 * k + rand() ** 1.6 * 90); Q.setFromAxisAngle(up, rand() * 6); M.compose(new Vector3(x, W - (Math.abs(z + 447) < 22 ? 40 : rand() * 5), z), Q, new Vector3(k, k * 1.1, k)); o.setMatrixAt(i, M); if (Math.abs(z + 447) >= 22) feet.push({ x, z, r: 3.1 * k }); }
  if (has('tooth-a', 'tooth-b')) { const g = new Group(), p = new Vector3(), s = new Vector3(), q = new Quaternion(), at: [Matrix4[], Matrix4[]] = [[], []]; for (let i = 0; i < n; i++) { o.getMatrixAt(i, M); M.decompose(p, q, s); at[i % 3 ? 0 : 1].push(stood(i % 3 ? 'tooth-a' : 'tooth-b', [p.x, p.y - 8, p.z], [9 * s.x, 30 * s.y, 7.5 * s.z], i * 1.7, true, [Math.PI + ((i * 7) % 5 - 2) * 0.04, ((i * 3) % 5 - 2) * 0.05])); } at.forEach((l, i) => g.add(new Copies(i ? 'tooth-b' : 'tooth-a', l, { tint: [0.5, 0.54, 0.58], grey: 0.85, rough: 0.7 }, 14, false))); return { o: g, feet }; }
  o.frustumCulled = false; o.castShadow = false; return { o, feet };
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
