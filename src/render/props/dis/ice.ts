/** Broken lake ice, sculpted once and set many times: plates that the pressure has thrown up along the shores, driven up his arm, and heaped at the feet of whatever stands; and standing blocks far out where nobody goes. They dress the level's boxes and never widen them by more than a boot's length. */
import { Box3, BufferAttribute, BufferGeometry, Group, InstancedMesh, Matrix4, type Mesh, MeshStandardNodeMaterial, Quaternion, Vector3 } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Solid } from '../../../sim/types.ts';
import DIS, { BAY_WALLS, BROKEN } from '../../../levels/dis.ts';
import { fog, pic, ramp, relief, sides, tri, tsl, type N } from '../../guardians/emperor/body-kit.ts';
import { calm } from './carved.ts';

const { cameraPosition, dot, float, mix, normalize, normalWorld, positionWorld, varying, vec3, vec4 } = tsl;
/** Snow lies where it can. Elsewhere the light goes in, meets cracks at two depths, and comes out blue; the broken edges are white with frost. */
function plates(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), C = varying(tsl.attribute('color', 'vec4')) as N, P = positionWorld as N, n0 = normalize(normalWorld) as N, I = pic('ice'), S = pic('snow-n'), eye = normalize(cameraPosition.sub(P)) as N, w = sides(n0, 6);
  const look = tsl.Fn(() => {
    const face = dot(eye, n0).max(0.28), into = eye.negate().add(n0.mul(dot(eye, n0))).div(face), a = tri(I, P.div(2.9), w), b = tri(I, P.add(into.mul(0.3)).div(4.7), w), c = tri(I, P.add(into.mul(1.1)).div(7.9).add(0.37), w), grit = fog(P.xz.mul(0.7).add(P.yy.mul(0.43)));
    const veins = b.g.pow(2.2).mul(0.5).add(c.r.pow(2).mul(0.4)), white = ramp(0.5, 0.82, C.r), body = mix(vec3(0.006, 0.03, 0.045), vec3(0.03, 0.15, 0.19), C.b.sub(C.r).mul(2.2).clamp(0, 1)), light = body.add(vec3(0.2, 0.36, 0.42).mul(veins)).mul(C.a.mul(0.8).add(0.25));
    const snow = ramp(0.52, 0.86, n0.y.mul(0.95).add(grit.r.sub(0.5).mul(0.55)).add(a.b.sub(0.5).mul(0.15))), rime = white.mul(0.55).add(ramp(0.62, 0.95, a.g.mul(0.6).add(grit.g.mul(0.5))).mul(0.3));
    return vec4(light, snow.max(rime).clamp(0, 1));
  })().toVar();
  m.colorNode = vec4(mix(look.xyz.mul(0.4), vec3(0.5, 0.58, 0.66), look.w), 1); m.emissiveNode = look.xyz.mul(look.w.oneMinus()).mul(dot(eye, n0).abs().oneMinus().pow(2).mul(0.8).add(0.8)); m.roughnessNode = mix(float(0.2), float(0.92), look.w); m.metalnessNode = float(0); m.aoNode = C.a.mul(0.6).add(0.4);
  m.normalNode = normalize(tsl.cameraViewMatrix.transformDirection(normalize(n0.add(relief(S, P.div(1.7), w).mul(mix(0.35, 1.1, look.w)))))); return calm(m);
}
/** Sculpted once (tools/places/judecca_ice.py), its plates kept sharp. */
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export async function shape(name: string, crease = 0.6): Promise<BufferGeometry> {
  const g = await loader.loadAsync(`assets/places/dis/ice/${name}.glb`); g.scene.updateMatrixWorld(true); let o: Mesh | null = null; g.scene.traverse(q => { if ((q as Mesh).isMesh) o = q as Mesh; }); const { geometry, matrixWorld } = o! as Mesh, out = new BufferGeometry();
  for (const [k, n] of [['position', 3], ['color', 4]] as const) { const a = geometry.getAttribute(k), f = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) f[i * n + c] = a.getComponent(i, c); out.setAttribute(k, new BufferAttribute(f, n)); }
  out.setIndex(geometry.index); out.applyMatrix4(matrixWorld); return sound(toCreasedNormals(out, crease));
}
/** A sliver of a triangle has no normal, and one point without a normal is a black hole on the card. */
function sound(g: BufferGeometry): BufferGeometry { const n = g.getAttribute('normal'); for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) n.setXYZ(i, 0, 1, 0); return g; }
type Set = { at: [number, number, number]; yaw: number; tilt?: number; size: [number, number, number] };
const NAMES = ['ridge1', 'ridge2', 'ridge3', 'berg2', 'berg3'] as const;
/** `standing`: the boxes of ice whose faces want breaking up. */
export function broken(standing: Solid[], rand: () => number): { ice: Group; arm: Group; ready: Promise<void> } {
  const ice = new Group(), arm = new Group(), lots: Set[][] = NAMES.map(() => []), up: Set[][] = NAMES.map(() => []), pick = () => Math.floor(rand() * 3), S = (a: number, b: number) => a + rand() * (b - a);
  for (const id of BROKEN) { const s = DIS.solids.find(q => q.id === id)!, n = 2, w = s.h.x * 2 / n, c = Math.cos(s.yaw), q = Math.sin(s.yaw); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * w; up[(i + up.flat().length) % 3].push({ at: [s.c.x + c * x, s.c.y - s.h.y + 0.1, s.c.z - q * x], yaw: s.yaw + (rand() < 0.5 ? Math.PI : 0) + S(-0.08, 0.08), size: [w * 1.12, s.h.y * 2 - 0.1, s.h.z * 2.5] }); } }
  for (const id of BAY_WALLS) {
    const s = DIS.solids.find(q => q.id === id)!, long = s.h.x > s.h.z, half = long ? s.h.x : s.h.z, deep = (long ? s.h.z : s.h.x) * 2, tall = s.c.y + s.h.y + 0.4, n = Math.max(2, Math.round(half * 2 / (tall * 0.55))), w = half * 2 / n, turn = s.yaw + (long ? 0 : Math.PI / 2), c = Math.cos(turn), q = Math.sin(turn);
    for (let i = 0; i <= n; i++) { const u = i * w - half; lots[pick()].push({ at: [s.c.x + c * u, -0.4, s.c.z - q * u], yaw: turn + (rand() < 0.5 ? Math.PI : 0) + S(-0.12, 0.12), size: [w * S(1.9, 2.3), tall * S(0.92, 1.3), deep * S(1, 1.2)] }); }
  }
  for (const s of standing) {
    const top = s.c.y + s.h.y, foot = Math.max(-0.35, top - s.h.y * 2), tall = top - foot; if (tall < 1.2 || BROKEN.includes(s.id) || BAY_WALLS.includes(s.id)) continue;
    const c = Math.cos(s.yaw), q = Math.sin(s.yaw), shore = s.h.z > 100; for (const [half, deep, turn] of shore ? [[s.h.z, s.h.x, Math.PI / 2]] : [[s.h.x, s.h.z, 0], [s.h.z, s.h.x, Math.PI / 2]]) for (const e of [-1, 1]) {
      if (shore && e === Math.sign(s.c.x)) continue; const step = shore ? 8.5 : Math.min(half * 2, Math.max(2.4, tall * 2)), n = Math.max(1, Math.round(half * 2 / step)); for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n * 2 - 1) * half + (n > 1 ? S(-1, 1) : 0) * (shore ? 1 : 0.3), v = e * (deep - (shore ? 0.7 : 0.35)), lx = turn ? v : u, lz = turn ? u : v, x = s.c.x + c * lx + q * lz, z = s.c.z - q * lx + c * lz; if (shore && x < 0 && z < 182) continue;
        if (!shore && rand() < 0.2) continue; const l = half * 2 / n * S(0.95, 1.35), h = Math.min(tall * S(0.45, 0.95), shore ? 6 : 99);
        lots[pick()].push({ at: [x, foot, z], yaw: s.yaw + turn + (rand() < 0.5 ? Math.PI : 0) + S(-0.1, 0.1), size: [l, h, shore ? S(2.4, 3.6) : Math.min(2.2, deep * 1.6)] });
        if (shore && rand() < 0.8) lots[pick()].push({ at: [x - e * S(0.6, 3), top - 0.5, z + S(-3, 3)], yaw: turn + S(-0.5, 0.5), tilt: S(-0.12, 0.12), size: [S(5, 11), S(1.4, 3.6), S(3.5, 6)] });
      } } }
  // Out past where anyone can go, blocks as high as houses, frozen in where they stopped.
  for (let i = 0; i < 26; i++) { const e = i % 2 ? 1 : -1, h = S(7, 24); lots[3 + (i >> 1) % 2].push({ at: [e > 0 ? S(104, 230) : -S(146, 270), -h * 0.12, S(40, 420)], yaw: S(0, 6.28), tilt: S(-0.2, 0.2), size: [h * S(0.6, 1.1), h, h * S(0.6, 1.1)] }); }
  const Q = new Quaternion(), T = new Quaternion(), M = new Matrix4(), P = new Vector3(), Z = new Vector3(), b = new Box3();
  const ready = Promise.all(NAMES.map(n => shape(n))).then(all => { const m = plates(); all.forEach((g, k) => {
    b.setFromBufferAttribute(g.getAttribute('position') as never); const d = b.getSize(new Vector3());
    const lay = (list: Set[], into: Group) => { if (!list.length) return; const o = new InstancedMesh(g, m, list.length); list.forEach((s, i) => { Q.setFromAxisAngle(P.set(0, 1, 0), s.yaw).multiply(T.setFromAxisAngle(P.set(0, 0, 1), s.tilt ?? 0)); o.setMatrixAt(i, M.compose(P.set(...s.at), Q, Z.set(s.size[0] / d.x, s.size[1] / d.y, s.size[2] / d.z))); }); o.computeBoundingSphere(); o.castShadow = false; o.receiveShadow = true; o.name = `broken-${k}`; into.add(o); };
    // By stretches of the lake, so that what lies behind the lens is not drawn.
    for (let z = 0; z < 5; z++) lay(lots[k].filter(s => Math.min(4, Math.max(0, Math.floor(s.at[2] / 90))) === z), ice); lay(up[k], arm);
  }); });
  return { ice, arm, ready };
}
