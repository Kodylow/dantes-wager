import { BufferAttribute, DoubleSide, Matrix4, Mesh, MeshStandardNodeMaterial, RepeatWrapping, Vector3, Vector4, type BufferGeometry, type Texture } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { STAGED } from '../../camera.ts';
import { mx_noise_float } from '../../noise.ts';
import type { King } from './body-rig.ts';
import type { Told } from './body-skin.ts';
import { heap } from './place-ruin.ts';
import { Shed, snap } from './snap.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const { abs, attribute, cos, cross, dot, float, Fn, length, max, mix, normalGeometry, normalMap, positionGeometry, pow, sin, smoothstep, texture, transformNormalToView, uniform, uniformArray, uv, varying, vec3, vec4 } = TSL as unknown as Record<keyof typeof TSL, N>; void cross;

/** His head, grown as one stone crying out (tools/assets/nimrod-grown.py), in the rest frame of the sculpture. `S`: metres to one length of it; `Y`, `Z`: its middle. */
export const HEAD = { S: 19, Y: 23.3, Z: 2.3, hinge: [23.1, 2.4], shut: 0.42 } as const;
export interface Grown { geometry: BufferGeometry; map: Texture; normal: Texture; orm: Texture }
let asked: Promise<{ head: Grown; horn: Grown } | null> | null = null;
/** With this off he keeps the head and the horn of nimrod-king.glb. */
export const GROWN: boolean = true;
const mesh = async (name: string): Promise<Mesh> => {
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL(`assets/body/${name}.glb`, new URL(import.meta.env.BASE_URL, document.baseURI)).href); g.scene.updateMatrixWorld(true); let o: Mesh | null = null; g.scene.traverse(q => { if ((q as Mesh).isMesh) o = q as Mesh; }); const { geometry, matrixWorld } = o! as Mesh;
  for (const k of ['position', 'normal', 'uv']) { const a = geometry.getAttribute(k); if (!a) continue; const n = a.itemSize, f = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) f[i * n + c] = a.getComponent(i, c); geometry.setAttribute(k, new BufferAttribute(f, n)); }
  geometry.applyMatrix4(matrixWorld); geometry.deleteAttribute('tangent'); return o!;
};
const stone = async (name: string): Promise<Grown> => { const o = await mesh(name), m = o.material as MeshStandardNodeMaterial; for (const t of [m.map, m.normalMap, m.roughnessMap]) { t!.anisotropy = 8; t!.wrapS = t!.wrapT = RepeatWrapping; } return { geometry: o.geometry, map: m.map!, normal: m.normalMap!, orm: m.roughnessMap! }; };
/** The same face without crown or colour, in 7,000 triangles: for his brother, far off. */
export const fetchFar = () => mesh('nimrod-brother').then(o => o.geometry);
/** His head and his horn, or nothing: then he keeps those he was modelled with. */
export const fetchHead = (): Promise<{ head: Grown; horn: Grown } | null> => asked ??= (GROWN ? Promise.all([stone('nimrod-head'), stone('nimrod-horn')]).then(([head, horn]) => { horn.geometry.applyMatrix4(HORN.to); return { head, horn }; }) : Promise.resolve(null)).catch(e => { console.error('Nimrod’s head could not be fetched', e); return null; });

/** The grown horn, ten metres long about its own middle, brought into the frame of `Horn_0`: the mouthpiece at the origin, the bow of it down and to his right, the bell before him. `x`, `y`: which way its length and its bow lie there; `bell`: the middle of its mouth, `out`: where that looks. */
export const HORN = (() => {
  const k = 1.3, x = new Vector3(-0.35, -0.36, 0.865).normalize(), y = new Vector3(0.7, 0.7, 0); y.addScaledVector(x, -y.dot(x)).normalize(); const z = new Vector3().crossVectors(x, y), tip = new Vector3(-4.95, 0.85, 0), to = new Matrix4().makeBasis(x, y, z).scale(new Vector3(k, k, k)); to.setPosition(new Vector3(0, 0, 0.1).sub(tip.applyMatrix4(to)));
  return { to, x, y, z, bell: new Vector3(4, 1.8, 0).applyMatrix4(to), out: new Vector3().addScaledVector(x, 0.574).addScaledVector(y, 0.82) };
})();
export class Horn {
  readonly mesh: Mesh;
  constructor(G: Grown, T: Told) {
    const m = new MeshStandardNodeMaterial({ side: DoubleSide }), u = T as unknown as Record<keyof Told, N>, t = texture(G.map, uv()), orm = texture(G.orm, uv()), P = varying(positionGeometry) as N, d = P.sub(vec3(HORN.bell.x, HORN.bell.y, HORN.bell.z)).toVar(), along = dot(d, vec3(HORN.out.x, HORN.out.y, HORN.out.z)), wide = length(d.sub(vec3(HORN.out.x, HORN.out.y, HORN.out.z).mul(along)));
    // Down the throat: the inside of the bell faces the way out.
    const throat = smoothstep(1.5, 0.9, wide).mul(smoothstep(-0.25, -0.9, along)).mul(smoothstep(-3.2, -1.6, along)), face = max(dot(varying(normalGeometry) as N, vec3(HORN.out.x, HORN.out.y, HORN.out.z)), 0), hole = throat.mul(smoothstep(0.02, 0.3, face));
    m.colorNode = mix(t.rgb.mul(vec3(0.86, 0.8, 0.72)), vec3(0.01), hole.mul(0.9)); m.emissiveNode = fire(hole.mul(u.blast)); m.roughnessNode = orm.g.mul(0.75).add(0.2); m.metalnessNode = orm.b.mul(0.5); m.normalNode = normalMap(texture(G.normal, uv()));
    this.mesh = new Mesh(G.geometry, m); this.mesh.name = 'nimrod-horn-grown'; this.mesh.matrixAutoUpdate = false; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
}

/** Takes the old head off: every triangle that hangs on these bones. */
export function behead(g: BufferGeometry, bones: Set<number>) {
  const J = g.getAttribute('kJoint') as BufferAttribute, W = g.getAttribute('kWeight') as BufferAttribute, ix = g.index!, out: number[] = [], on = (v: number) => { let w = 0; for (let q = 0; q < 4; q++) if (bones.has(J.getComponent(v, q))) w += W.getComponent(v, q); return w > 0.5; };
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (!(on(a) && on(b) && on(c))) out.push(a, b, c); } if (out.length < ix.count) g.setIndex(out);
}

const HOT = vec3(1, 0.235, 0.035), WHITE = vec3(1, 0.62, 0.22), fire = (h: N): N => mix(vec3(0.55, 0.035, 0.004), HOT, smoothstep(0.1, 0.55, h)).add(WHITE.mul(smoothstep(0.55, 1.15, h)).mul(1.6)).mul(h.mul(h).mul(4.2));
const ground = (x: number, z: number) => Math.max(0, heap(x, z));
export class Head {
  readonly mesh: Mesh; /** x: how far the jaw is shut, radians; y, z: how far the ends of the beard swing, metres. */ private state = new Vector4(); private shed: Shed; private skull: Matrix4;
  constructor(G: Grown, k: King, skin: Matrix4[], T: Told, id: (n: string) => number) {
    this.shed = new Shed((G.geometry.userData.snap ??= snap(G.geometry)) as Vector3); this.skull = skin[id('Head')]; const horn = uniform(this.shed.m) as N, part = attribute('snap', 'vec2') as N, raw = varying(part.y) as N;
    const { S, Y, Z } = HEAD, m = new MeshStandardNodeMaterial({ side: DoubleSide }), B = uniformArray(skin, 'mat4') as N, st = uniform(this.state) as N, u = T as unknown as Record<keyof Told, N>, open = uniformArray(T.open, 'vec4') as N, head = B.element(id('Head')), chest = B.element(id('Chest')), vN = varying(vec3(0, 1, 0)) as N, P = varying(positionGeometry) as N, NN = varying(normalGeometry) as N;
    m.positionNode = Fn(() => {
      const p = (positionGeometry as N).toVar(), n = (normalGeometry as N).toVar(), y = p.y.sub(Y).div(S), jaw = smoothstep(-0.045, -0.12, y).mul(smoothstep(Z, Z + 0.13 * S, p.z)).mul(float(1).sub(smoothstep(-0.18, -0.46, y).mul(0.8))), a = st.x.mul(jaw).negate(), c = cos(a), s = sin(a), v = p.sub(vec3(0, HEAD.hinge[0], HEAD.hinge[1])).toVar(), turn = (q: N): N => vec3(q.x, q.y.mul(c).sub(q.z.mul(s)), q.y.mul(s).add(q.z.mul(c)));
      p.assign(turn(v).add(vec3(0, HEAD.hinge[0], HEAD.hinge[1]))); n.assign(turn(n)); const low = smoothstep(-0.2, -0.5, y).toVar(), w = low.mul(0.72); vN.assign(mix(mix(head.mul(vec4(n, 0)).xyz, chest.mul(vec4(n, 0)).xyz, w), horn.mul(vec4(n, 0)).xyz, part.x));
      return mix(mix(head.mul(vec4(p, 1)).xyz, chest.mul(vec4(p, 1)).xyz, w).add(vec3(st.y, 0, st.z).mul(low.mul(low))), horn.mul(vec4(p, 1)).xyz, part.x);
    })();
    const t = texture(G.map, uv()), lum = dot(t.rgb, vec3(0.3, 0.59, 0.11)), orm = texture(G.orm, uv()), y = P.y.sub(Y).div(S), brick = smoothstep(0.17, 0.24, y.sub(P.z.sub(Z).div(S).mul(0.33))), w3 = (() => { const q = pow(abs(NN), vec3(5)); return q.div(q.x.add(q.y).add(q.z).max(1e-4)); })(), Q = P.div(7), M = (texture(k.marks) as N).sample(Q.zy).mul(w3.x).add((texture(k.marks) as N).sample(Q.xz).mul(w3.y)).add((texture(k.marks) as N).sample(Q.xy).mul(w3.z)).toVar();
    const slow = mx_noise_float(P.mul(0.16)).mul(0.5).add(0.5).toVar(), soot = smoothstep(0.42, 0.85, slow.add(NN.y.negate().max(0).mul(0.3)).add(smoothstep(-0.15, -0.5, y).mul(0.16))), crack = smoothstep(0.34, 0.7, M.x);
    // The grey clay of the rest of him, with what the sculptor's colour says of brick, glaze and dirt kept in it.
    const clay = mix(t.rgb, vec3(1.02, 0.94, 0.83).mul(lum), mix(float(0.78), float(0.3), brick)).mul(mix(float(1), float(0.24), soot)).mul(mix(float(1.25), float(0.8), brick));
    const inside = smoothstep(1.15, 0.75, length(vec3(P.x.div(0.082 * S), y.add(0.085).div(0.07), 0))).mul(smoothstep(Z + 0.315 * S, Z + 0.25 * S, P.z)).mul(smoothstep(Z - 0.05 * S, Z + 0.02 * S, P.z));
    const grit = mx_noise_float(P.mul(3.1)).mul(0.5).add(0.5).toVar(); m.colorNode = mix(mix(clay, vec3(0.006), max(crack.mul(0.85), inside.mul(smoothstep(0.6, 0.35, lum)).mul(0.9))), vec3(0.36, 0.27, 0.2).mul(grit.mul(0.8).add(0.35)), raw);
    const eye = smoothstep(0.62, 0.3, length(vec3(abs(P.x).sub(0.085 * S), P.y.sub(Y + 0.108 * S).mul(1.35), 0))).mul(smoothstep(Z + 0.2 * S, Z + 0.24 * S, P.z)), torn = open.element(9), near = smoothstep(0.34, 0.1, length(vec3(P.x.div(S), y.add(0.09), 0))).mul(smoothstep(Z, Z + 0.15 * S, P.z)), pulse = sin(u.time.mul(1.1).add(slow.mul(9))).mul(0.5).add(0.5), flick = mx_noise_float(P.mul(0.9).add(vec3(0, u.time.mul(-1.6), 0))).mul(0.5).add(0.5);
    m.emissiveNode = fire(eye.mul(u.mouth.mul(0.22).add(0.52)).add(crack.mul(max(max(smoothstep(0.55, 0.85, slow).mul(pulse.mul(0.35).add(0.35)), u.burst.mul(1.1)), near.mul(max(torn.x, torn.z)))))).add(fire(inside.mul(smoothstep(0.15, 1.1, u.mouth)).mul(flick.mul(0.75).add(0.35)).min(0.95))).add(fire(raw.mul(raw).mul(smoothstep(0.35, 0.75, grit)).mul(TSL.exp(u.broken.mul(-0.35)) as N).mul(0.8)));
    m.roughnessNode = orm.g.mul(0.5).add(0.45).sub(crack.mul(0.2)); m.metalnessNode = float(0);
    // The relief in the sculpture's own picture, laid on the surface as it now stands.
    const flat = transformNormalToView(vN.normalize()).toVar(), nm = normalMap(texture(G.normal, uv())); m.normalNode = flat.add(nm.sub((TSL.normalViewGeometry as N) ?? flat).mul(1)).normalize();
    const staged = (uniform(0) as N).onRenderUpdate(() => STAGED.k) as N; m.maskNode = smoothstep(2.2, 5.5, (TSL.positionView as N).z.negate()).greaterThan((TSL.interleavedGradientNoise as N)((TSL.screenCoordinate as N).xy).mul(0.98).add(0.01)).or(staged.greaterThan(0.5));
    this.mesh = new Mesh(G.geometry, m); this.mesh.name = 'nimrod-head'; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; /* his shade (body-skin.ts) throws the shadow of this too */
  }
  /** `open`: 0 shut to 1 crying out, as he was grown. */
  update(open: number, x: number, z: number, broken = 0, dt = 0) { this.shed.update(this.skull, broken, ground, dt); this.state.set(HEAD.shut * (1 - Math.min(1.1, Math.max(0, open))), x, z, 0); }
}
