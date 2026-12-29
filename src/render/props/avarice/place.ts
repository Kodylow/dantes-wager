import { BoxGeometry, DirectionalLight, DoubleSide, Group, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PointLight, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3, type Light, type Object3D, type Texture } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as TSL from 'three/tsl';
import level, { STONE } from '../../../levels/avarice.ts';
import type { Tick } from '../types.ts';
import { join } from './geo.ts';

/*
 * The fourth circle in scanned stone: tools/places/avarice.py builds it round the level's own boxes and bakes its light. Near the player the
 * cold shaft is cast live, so that everything that moves throws a shadow; farther off the baked answer to the same question takes over.
 */
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { attribute, clamp, cross, dot, float, length, lights, luminance, max, mix, mx_fractal_noise_float, normalGeometry, normalMap, normalWorldGeometry, positionGeometry, positionWorld, sin, smoothstep, sqrt, texture, time, transformNormalToView, uniform, uv, vec3 } = T;

const DIR = 'assets/places/avarice/', COLD = 2, FIRE = 0.55;
type RGB = [number, number, number];
interface Look { scale: number; tint: RGB; bump: number; metal?: number; /** How much of the wet that runs down these walls it takes. */ wet?: number }
/** Sizes and tints as in tools/places/avarice.py. */
const LOOKS: Record<string, Look> = {
  cliff: { scale: 7, tint: [1.7, 1.6, 1.55], bump: 1.5, wet: 1 }, block: { scale: 3.2, tint: [0.8, 0.76, 0.72], bump: 1.5, wet: 0.6 }, holds: { scale: 2.6, tint: [0.9, 0.82, 0.74], bump: 1.5, wet: 0.2 }, pale: { scale: 4, tint: [0.85, 0.8, 0.74], bump: 1.5, wet: 0.7 },
  floor: { scale: 5, tint: [0.85, 0.8, 0.76], bump: 1.4, wet: 1 }, timber: { scale: 2.4, tint: [0.7, 0.64, 0.58], bump: 1.2 }, gold: { scale: 2, tint: [1.15, 0.95, 0.7], bump: 1, metal: 0.8 }, scan: { scale: 1, tint: [0.8, 0.76, 0.76], bump: 1.2, wet: 0.6 }, iron: { scale: 1.6, tint: [0.5, 0.42, 0.38], bump: 1.2, metal: 0.7 },
};
const loader = new TextureLoader(), cache = new Map<string, Promise<Texture>>(), waiting: Promise<unknown>[] = [];
function picture(name: string, srgb: boolean): Promise<Texture> {
  let p = cache.get(name); if (!p) { cache.set(name, p = loader.loadAsync(`${DIR}${name}.webp`).then(t => { t.flipY = false; if (srgb) t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 8; return t; })); } return p;
}
const maps = (k: string) => Promise.all([picture(`${k}-c`, true), picture(`${k}-n`, false)]);

/** Where the live shadows end: the player, and the way the cold light comes. */
const me = uniform(new Vector3()), key = uniform(new Vector3(level.mood.keyDir.x, level.mood.keyDir.y, level.mood.keyDir.z).normalize());

function dress(m: MeshStandardNodeMaterial, L: Look, c: Texture, n: Texture, live: Light[]) {
  const p = uv().div(L.scale), w = positionWorld, nr = texture(n, p).toVar(), up = normalWorldGeometry.y, B = attribute('color', 'vec4'), cold = B.r.mul(B.r).toVar(), fire = B.a.mul(B.a).toVar();
  let base = texture(c, p).rgb.mul(vec3(...L.tint)), slope = nr.xy.mul(2).sub(1).mul(L.bump), rough = nr.z;
  // Slow change over tens of metres breaks the tile. Water has run down the walls in streaks, and left them darker and shining.
  const slow = mx_fractal_noise_float(w.mul(vec3(0.075, 0.11, 0.075)), 3).toVar(); base = base.mul(slow.mul(0.75).add(0.95)).mul(mix(vec3(1.06, 1, 0.92), vec3(0.9, 1, 1.08), smoothstep(-0.3, 0.3, slow)));
  if (L.wet) {
    const run = mx_fractal_noise_float(w.mul(vec3(0.42, 0.035, 0.42)), 3), lie = mx_fractal_noise_float(w.mul(vec3(0.16, 0.3, 0.16)).add(7), 3), damp = mix(smoothstep(-0.02, 0.32, run), smoothstep(0, 0.3, lie), smoothstep(0.5, 0.85, up)).mul(L.wet).toVar();
    const flat = smoothstep(0.8, 0.95, up).mul(smoothstep(0.55, 1, damp)); base = base.mul(mix(1, 0.52, damp)); rough = mix(rough, rough.mul(0.5), damp); rough = mix(rough, 0.08, flat); slope = slope.mul(mix(1, 0.15, flat));
  }
  m.colorNode = base; m.normalNode = normalMap(vec3(slope, sqrt(float(1).sub(dot(slope, slope).min(0.95)))).normalize().mul(0.5).add(0.5)); m.roughnessNode = clamp(rough, 0.06, 1); m.metalnessNode = float(L.metal ?? 0);
  // Baked light: cold with its own blueness, warm with a slow breath in it.
  const beat = sin(time.mul(7.3).add(w.x.mul(0.05))).mul(0.04).add(sin(time.mul(3.1).add(w.z.mul(0.05))).mul(0.05)).add(1), b = B.b.mul(B.b), chill = vec3(float(1).sub(b).mul(0.44), float(1).sub(b).mul(0.56), b).mul(3).mul(cold).mul(COLD), glow = vec3(1, 0.4, 0.11).mul(fire).mul(2.1 * FIRE).mul(beat), sum = chill.add(glow);
  let own = base.mul(sum).mul(1 - (L.metal ?? 0) * 0.35);
  // Struck coin answers a fire with sparks: a few faces at a time, changing as you move.
  if (L.metal && L.scale === 2) { const g = nr.xy.mul(2).sub(1), V = T.normalize(T.cameraPosition.sub(w)), spark = max(0, dot(T.normalize(vec3(g.x.mul(1.6), 1, g.y.mul(1.6))), T.normalize(V.add(vec3(0.3, 0.9, 0.2))))).pow(60); own = own.add(base.mul(sum).mul(spark).mul(9)); }
  m.emissiveNode = own; m.aoNode = clamp(luminance(sum).mul(1.8), 0.04, 0.8); m.lightsNode = lights(live); m.shadowSide = DoubleSide;
  const off = length(cross(w.sub(me), key)), far = smoothstep(26, 33, off), baked = B.g.mul(B.g); m.receivedShadowNode = T.Fn(([s]: N[]) => mix(s, baked, far)); m.needsUpdate = true;
}

/** Scanned stone, wood or iron for things that move or are made in code: laid on from three sides, lit by the scene's own lights. */
const made = new Map<string, MeshStandardNodeMaterial>();
export function scanned(kind: 'cliff' | 'block' | 'pale' | 'timber' | 'iron' | 'gold', size = 1, tint: RGB = [1, 1, 1]): MeshStandardNodeMaterial {
  const id = `${kind}:${size}:${tint}`, had = made.get(id); if (had) return had; const m = new MeshStandardNodeMaterial(), L = LOOKS[kind]; m.name = `avarice:${id}`; made.set(id, m);
  waiting.push(maps(kind).then(([c, n]) => {
    const p = positionGeometry.div(L.scale * size), g = normalGeometry, k0 = g.abs().pow(5), k = k0.div(k0.x.add(k0.y).add(k0.z)).toVar(), on = (t: Texture) => [p.zy, p.xz, p.xy].map(q => texture(t, q)), C = on(c), S = on(n), t = (q: N) => q.xy.mul(2).sub(1).mul(L.bump);
    m.colorNode = C[0].rgb.mul(k.x).add(C[1].rgb.mul(k.y)).add(C[2].rgb.mul(k.z)).mul(vec3(...L.tint)).mul(vec3(...tint)); m.roughnessNode = S[0].z.mul(k.x).add(S[1].z.mul(k.y)).add(S[2].z.mul(k.z)).mul(kind === 'gold' ? 0.8 : 1).clamp(0.08, 1); m.metalnessNode = float(L.metal ?? 0);
    const a = t(S[0]), b = t(S[1]), d = t(S[2]); m.normalNode = transformNormalToView(g.add(vec3(0, a.y, a.x).mul(k.x)).add(vec3(b.x, 0, b.y).mul(k.y)).add(vec3(d.x, d.y, 0).mul(k.z)).normalize()); m.needsUpdate = true;
  }).catch(e => console.error('A scan could not be loaded', kind, e))); return m;
}

/** Everything that stands still. */
export function place(): Object3D {
  const root = new Group(), ghost = new MeshBasicNodeMaterial(); ghost.colorWrite = ghost.depthWrite = ghost.depthTest = false; ghost.shadowSide = DoubleSide;
  // Dressed stones cast the shadow of their own boxes, a hand's breadth inside the drawn face.
  const boxes = STONE.map(s => new BoxGeometry(Math.max(0.1, s.h.x * 2 - 0.16), Math.max(0.1, s.h.y * 2 - 0.12), Math.max(0.1, s.h.z * 2 - 0.16)).applyMatrix4(new Matrix4().makeRotationY(s.yaw).setPosition(s.c.x, s.c.y, s.c.z)));
  const caster = new Mesh(join(boxes), ghost); caster.castShadow = true; caster.frustumCulled = false; root.add(caster);
  const build = async () => {
    const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}avarice.glb`), looks = new Map<string, MeshStandardNodeMaterial>(), jobs: Promise<void>[] = []; let top: Object3D = root; while (top.parent) top = top.parent;
    const live: Light[] = []; top.traverse(o => { if (o instanceof DirectionalLight && o.castShadow || o instanceof PointLight) live.push(o as Light); });
    g.scene.traverse(o => {
      const q = o as Mesh; if (!q.isMesh) return; const name = (q.material as { name: string }).name; if (name === 'shade') { q.material = ghost; q.castShadow = true; return; }
      let m = looks.get(name); if (!m) { const made = m = new MeshStandardNodeMaterial(); made.name = `avarice:${name}`; looks.set(name, m); jobs.push(maps(name).then(([c, n]) => dress(made, LOOKS[name], c, n, live))); } q.material = m; q.receiveShadow = true; q.castShadow = false;
    });
    await Promise.all([...jobs, ...waiting]); root.add(g.scene);
  };
  // The scene has to stand before its lights can be found.
  root.userData.ready = Promise.resolve().then(build); const tick: Tick = (_t, _dt, sim) => { const p = sim.player.p; me.value.set(p.x, p.y, p.z); }; root.userData.tick = tick; return root;
}
