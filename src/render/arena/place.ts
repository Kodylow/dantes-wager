import type { FireMark } from '../elements/index.ts';
import { BufferAttribute, Object3D, MirroredRepeatWrapping, NodeMaterial, QuadMesh, RenderTarget, Color, CubeCamera, DirectionalLight, DoubleSide, Group, FloatType, HalfFloatType, Mesh, MeshStandardNodeMaterial, MeshBasicNodeMaterial, PointLight, RepeatWrapping, SRGBColorSpace, TextureLoader, CubeRenderTarget, type Light, type Material, type Scene, type Texture, type WebGPURenderer } from 'three/webgpu';
import { stepCubeFace } from '../stage/cube.ts';
import { spare } from '../spare.ts';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as TSL from 'three/tsl';

import { split } from '../split.ts';
import { wearing } from '../without.ts';
import { fetchScratches, marked, scratches, worn } from '../skins/wear.ts';
import { shatterTexture } from '../fx/shatter.ts';
import { byLamp } from '../fight/lamp.ts';
import { field, liquidAt, surfaceAt } from '../elements/field.ts';
/*
 * The court of Dis. Geometry and textures are CC0 scans from Poly Haven, assembled by tools/places/arena.py, which also bakes every
 * bounce of light after the first. The first strike of the sun and of the fires is cast live, so whoever moves through it throws a shadow.
 */
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { attribute, cameraPosition, clamp, color, dot, float, lights, luminance, max, mix, mx_fractal_noise_float, normalize, normalMap, normalView, pmremTexture, positionWorld, pow, reflect, smoothstep, sqrt, texture, uniform, uv, vec2, vec3, vec4, cameraViewMatrix } = T;

/** Only what is on this layer throws a shadow from the two great fires. Each fire draws it six times over, so it is for the court itself, Dante and whoever stands near him: never for the many, the dead or the wreckage. */
export const BY_FIRE = 3;
/** What only throws a shadow. The sun's shadow sees this layer and the eye does not: drawn unseen across the whole screen, it cost a third of a frame. */
export const UNSEEN = 4;
const DIR = 'assets/places/arena/', COLD = 1, FIRE = 0.5;
/** Fires in metres: x, y of the bowl's mouth, z, size, strength. Must agree with FIRES in tools/places/arena.py. */
const FIRES = [[-4.9, 1.2, -9.9, 1.15, 1], [4.9, 1.2, -9.9, 1.15, 1], [-12.6, 0, 9.5, 0.95, 0.5], [11.6, 0, 12.2, 0.95, 0.5]] as const;
/** Where chains and hinges are let into the walls: x, y, z. Must agree with the chains in tools/places/arena.py. */
const IRONS = [[-14.2, 8.5, -9], [-14.2, 7.6, -14.2], [12, 6.8, -14.4], [-14.4, 7.7, 3], [-14.4, 7.3, -4.6]] as const;
const WARM = new Color(1, 0.36, 0.09); /** Half the width in metres of the picture that holds the court's slow noises. */ const WIDE = 20;
interface Look { map: string; scale: number; tint?: [number, number, number]; bump?: number; metal?: number; atlas?: string; floor?: boolean; gloss?: number }
const LOOKS: Record<string, Look> = {
  floor: { map: 'floor', scale: 3, tint: [0.62, 0.6, 0.62], bump: 1.4, atlas: 'floor', floor: true },
  modular_fort_01_wall_1: { map: 'wall', scale: 1, tint: [0.78, 0.74, 0.76], bump: 1.3, atlas: 'walls' }, modular_fort_01_trim_1: { map: 'trim', scale: 1, tint: [0.78, 0.74, 0.76], bump: 1.3, atlas: 'walls' },
  stone: { map: 'stone', scale: 2.2, tint: [0.66, 0.63, 0.62], bump: 1.5, atlas: 'stone' }, rock_moss_set_01: { map: 'rubble', scale: 1, tint: [0.6, 0.56, 0.58] }, drone_rock_02: { map: 'cliff', scale: 1, tint: [0.62, 0.6, 0.64], bump: 1.2 },
  gothic_statue: { map: 'queen', scale: 1, bump: 1.2 }, iron: { map: 'iron', scale: 1.2, tint: [0.45, 0.4, 0.4], metal: 0.75 }, large_iron_gate: { map: 'gate', scale: 1, metal: 0.7 },
};

interface Fetched { scene: Group | null; /** Shorter lists of triangles for the stones that only throw shadows (tools/horde/thin.mjs). */ shade: Uint16Array[]; /** The same for the scanned stones, by name. */ thin: Map<string, Uint32Array>; tex: (n: string) => Texture; all: Texture[] }
/** In the order tools/horde/thin.mjs writes them: a mesh, and the material that tells its parts apart. */ const THIN = ['cliff:drone_rock_02', 'iron:iron', 'queen:gothic_statue', 'rubble:rock_moss_set_01', 'stone:stone', 'floor:floor', 'walls:modular_fort_01_trim_1'];
let fetched: Promise<Fetched> | null = null;
const SRGB = ['floor', 'ash', 'stone', 'wall', 'trim', 'rubble', 'cliff', 'queen', 'iron', 'gate'], BAKED = ['floor', 'walls', 'stone'];
/** Fetches the court once, behind the loading screen. One picture that cannot be had is replaced by plain grey; nothing waits longer than a minute. */
export function fetchPlace(progress: (share: number) => void = () => {}): Promise<Fetched> {
  return fetched ??= (async () => {
    const tl = new TextureLoader(), got = new Map<string, Texture>(), late = <T>(p: Promise<T>) => Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error('took too long')), 60000))]), jobs: Promise<void>[] = []; let done = 0, scene: Group | null = null;
    const step = () => progress(++done / jobs.length);
    const get = (n: string, srgb: boolean, wrap: boolean, hue: [number, number, number]) => jobs.push(late(tl.loadAsync(`${DIR}${n}.webp`)).then(t => { t.flipY = false; if (srgb) t.colorSpace = SRGBColorSpace; if (wrap) { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; } got.set(n, t); }, e => { console.error(`${n} could not be fetched`, e); got.set(n, spare(...hue)); }).then(step));
    const shade: Uint16Array[] = []; jobs.push(late(fetch(`${DIR}shade.bin`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then(b => { const d = new Uint16Array(b); for (let o = 0; o < d.length;) { const n = d[o] + d[o + 1] * 65536; shade.push(d.slice(o + 2, o + 2 + n)); o += 2 + n; } }, e => console.error('the simpler shadows could not be fetched', e)).then(step));
    const thin = new Map<string, Uint32Array>(); jobs.push(late(fetch(`${DIR}thin.bin`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then(async b => { await MeshoptDecoder.ready; for (let o = 0, k = 0; o < b.byteLength; k++) { const [n, size] = new Uint32Array(b, o, 2) as unknown as [number, number], to = new Uint32Array(n); MeshoptDecoder.decodeGltfBuffer(new Uint8Array(to.buffer), n, 4, new Uint8Array(b, o + 8, size), 'TRIANGLES'); thin.set(THIN[k]!, to); o += 8 + Math.ceil(size / 4) * 4; } }, e => console.error('the thinner stones could not be fetched', e)).then(step));
    jobs.push(late(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}arena.glb`)).then(g => { scene = g.scene; }, e => console.error('the court could not be fetched', e)).then(step));
    for (const n of SRGB) { get(`${n}-c`, true, true, [110, 105, 105]); get(`${n}-n`, false, true, [128, 128, 217]); } for (const n of BAKED) { get(`${n}-lm`, false, false, [60, 60, 70]); get(`${n}-fire`, false, false, [60, 60, 60]); }
    await Promise.all([...jobs, fetchScratches()]); if (!scene) fetched = null; return { scene, shade, thin, tex: (n: string) => got.get(n)!, all: [...got.values()] };
  })();
}
export class Place {
  readonly root = new Group(); /** Settles when the court stands. */ readonly ready: Promise<void>;
  private flicker = FIRES.map(() => uniform(1)); private lamps: PointLight[] = []; private env: CubeRenderTarget; private cube: CubeCamera; loading = true; /** The scans are up. If they could not be had, the boxes have to be drawn. */ stands = false; private cubeFace = 0; private turn = 0; private bin: { dispose(): void }[] = []; private dead = false; private scene: Scene;
  /** `spare`: further lamps that must light this stone, such as those of `stage.fires`. */
  constructor(scene: Scene, sun: DirectionalLight, spare: Light[] = []) {
    this.scene = scene; scene.add(this.root); this.env = new CubeRenderTarget(128, { type: HalfFloatType, generateMipmaps: true }); this.cube = new CubeCamera(0.3, 200, this.env); this.cube.position.set(0, 2.6, 1);
    FIRES.forEach(([x, y, z, s, e], i) => {
      const l = new PointLight(WARM, 72 * e, 26, 2); l.position.set(x, y + 1.75 * s, z); if (i < 2) { l.castShadow = true; l.userData.calm = true; l.shadow.autoUpdate = false; l.shadow.mapSize.set(512, 512); l.shadow.camera.layers.set(BY_FIRE); l.shadow.camera.near = 0.35; l.shadow.camera.far = 26; l.shadow.bias = -0.004; l.shadow.normalBias = 0.05; l.shadow.radius = 3; } this.lamps.push(l); this.root.add(l);
    });
    this.flames(); this.ready = this.load(sun, spare).catch(e => { console.error('The court could not be loaded; its boxes stand in', e); }).then(() => { this.loading = false; });
    // The stone keeps its own list of lights, so these fall on figures alone: they part a dark foe from a dark wall, whichever way the eye looks.
    for (const [x, y, z, hex, k] of [[0.3, 0.7, 1, 0x9fb4d8, 1.5], [-0.4, 0.5, -1, 0xff9a5a, 2.4]]) { const l = new DirectionalLight(hex, k); l.position.set(x, y, z); this.root.add(l); }
  }
  private async load(sun: DirectionalLight, spare: Light[]) {
    const F = await fetchPlace(); if (!F.scene) throw new Error('no geometry'); if (this.dead) return;
    const near: Light[] = [sun, ...this.lamps, ...spare], beyond: Light[] = [sun], /* No fire of the court reaches past its walls. */ mats = new Map<string, MeshStandardNodeMaterial>(), ghost = new MeshBasicNodeMaterial(); ghost.colorWrite = ghost.depthWrite = ghost.depthTest = false; ghost.shadowSide = DoubleSide; sun.shadow.camera.layers.enable(UNSEEN); this.bin.push(ghost);
    F.scene.updateMatrixWorld(true);
    F.scene.traverse(o => {
      const m = o as Mesh; if (!m.isMesh) return; const name = m.userData.skin ??= (m.material as Material).name, far = m.name.startsWith('far') || m.parent?.name === 'far', L = LOOKS[name] ?? LOOKS.stone;
      this.bin.push(m.geometry); m.castShadow = false; m.receiveShadow = !far;
      if (m.name.startsWith('shade') || m.parent?.name === 'shade') { m.castShadow = true; m.userData.still = true; m.receiveShadow = false; m.material = ghost; m.layers.set(UNSEEN); m.layers.enable(BY_FIRE); const l = F.shade[m.name.endsWith('_2') ? 1 : 0]; if (l) m.geometry.setIndex(new BufferAttribute(l, 1)); return; }
      const few = F.thin.get(`${m.name.replace(/[._]?\d+$/, '')}:${name}`) ?? F.thin.get(`${m.parent?.name}:${name}`); if (few && m.geometry.index!.count > few.length) m.geometry.setIndex(new BufferAttribute(few, 1));
      const lit = L.atlas && !far && m.geometry.getAttribute('uv1') ? L.atlas : undefined, id = `${far ? 'far:' : ''}${name}:${lit ?? 'v'}`;
      let mat = mats.get(id); if (!mat) { mats.set(id, mat = new MeshStandardNodeMaterial()); mat.name = `arena:${id}`; this.bin.push(mat); this.dress(mat, L, lit, far ? beyond : near, F.tex, far); } m.material = mat;
      // Every piece has its middle at the court's, so three.js cannot tell near from far and would shade much that is then covered. Figures first, then what stands in front of what.
      m.renderOrder = far ? 40 : L.map === 'cliff' ? 30 : L.floor ? 20 : lit === 'walls' ? 15 : 10;
    });
    // The rubble, the crag, the ironwork and the stones lie all round the court, so they are cut into a few lumps and those out of sight are left out. No more than a few: every lump is one more thing to hand to
    // the card, and that costs a frame more than some thousands of triangles do. The plain forms that throw its shadows are so light that they are handed over whole.
    const heaps: [Mesh, number][] = []; F.scene.traverse(o => { const m = o as Mesh, n = m.isMesh ? (m.geometry.index ?? m.geometry.getAttribute('position')).count / 3 : 0; if (/^(rubble|cliff|stone|iron)/.test(m.name) && n > 12000) heaps.push([m, n > 50000 ? 22000 : 11000]); });
    for (const [m, few] of heaps) split(m, few, 1);
    for (const t of F.all) this.bin.push(t); this.root.add(F.scene); this.stands = true;
  }
  /** One material: scanned colour, slopes and roughness, the baked light, and a reflection of the court that the baked light dims where little reaches. */
  private dress(m: MeshStandardNodeMaterial, L: Look, atlas: string | undefined, live: Light[], tex: (n: string) => Texture, beyond = false) {
    const c = tex(`${L.map}-c`), n = tex(`${L.map}-n`), cold = atlas ? tex(`${atlas}-lm`) : null, fire = atlas ? tex(`${atlas}-fire`) : null, ac = tex('ash-c'), an = tex('ash-n');
    const p = uv().div(L.scale), hue = texture(c, p), tint = vec3(...(L.tint ?? [1, 1, 1])), nr = texture(n, p), w = positionWorld;
    let ember: N = null, base = hue.rgb.mul(tint), slope = nr.xy.mul(2).sub(1).mul(L.bump ?? 1), rough = nr.z;
    // Large, slow change across every surface breaks the repeat of the tile: soot climbing from below, paler where weather has washed it.
    const slow = texture(this.clouds.texture, w.xz.add(w.y.mul(vec2(1.1, 0.7))).div(2 * WIDE).add(0.5)).z;
    base = base.mul(slow.mul(0.45).add(0.95)); 
    // Feet rub the floor along the way from the gate to the seat and where the fighting goes round; under a fire it is scorched instead.
    const feet = L.floor ? texture(this.clouds.texture, w.xz.div(2 * WIDE).add(0.5)).w.mul(wearing).toVar() : float(0);
    // Wear first, then what has since fallen on it: ash and water lie over rubbed stone as over any other.
    // The floor goes without fine scratches: a material may read sixteen pictures and no more, and with its shadows, ash and scars it reads all sixteen.
    const fresh = L.floor ? { slope: vec2(0), rough: float(0) } : scratches(uv()), used = worn(base, rough, float(L.metal ?? 0), { mark: hue.a, slow: slow.mul(0.5).add(0.5), metal: !!L.metal, rubbed: L.floor ? feet.max(0).mul(0.75).add(0.3) : L.map === 'queen' ? 0.45 : 0.85, dirt: 0.8 }); base = used.base; rough = used.rough.add(fresh.rough.mul(L.metal ? 0.3 : 0.14)); slope = slope.add(fresh.slope.mul(L.metal ? 0.4 : 0.1)); let open = used.open;
    if (!L.floor && !L.metal && !beyond) { const run = texture(this.clouds.texture, vec2(w.x.add(w.z).div(5), w.y.div(46))).x, m = marked(base, rough, { fires: FIRES, irons: L.atlas === 'walls' ? IRONS : [], ground: L.atlas === 'walls' ? 0 : undefined, runs: run }); base = m.base; rough = m.rough; }
    if (L.floor) {
      const q = w.xz, cloud = texture(this.clouds.texture, q.div(2 * WIDE).add(0.5)), heap = cloud.x, edge = smoothstep(9.5, 14.5, max(q.x.abs(), q.y.abs())), lain = smoothstep(0.02, 0.42, heap.add(edge.mul(0.55)).add(luminance(hue.rgb).oneMinus().sub(0.72).mul(1.1)).sub(feet.max(0).mul(0.34))).toVar(), S = surfaceAt(q).toVar(), Q = liquidAt(q).toVar(), e = 0.07,
        // Ash is as deep as it lay, less what feet, bodies and blasts have pressed and thrown aside. What was thrown aside stands round the hole.
        dust = lain.mul(S.y.clamp(0, 1)).toVar(), lean = vec2(S.y.sub(surfaceAt(q.add(vec2(e, 0))).y), S.y.sub(surfaceAt(q.add(vec2(0, e))).y)).mul(lain).mul(2.2).toVar(), hole = S.y.oneMinus().clamp(0, 1).mul(lain).toVar(), t = q.div(2.4), a = texture(an, t);
      const scorch = feet.negate().max(0), fluff = texture(this.clouds.texture, q.div(3.1)).z;
      // Ash: pale, soft, and nearly even. Pressed down it goes dark and close.
      base = mix(base, mix(vec3(luminance(texture(ac, t).rgb)).mul(0.5), vec3(0.128, 0.117, 0.108), 0.55).mul(fluff.mul(0.35).add(0.95)), dust.mul(0.94)); slope = mix(slope, a.xy.mul(2).sub(1).mul(0.8), dust); rough = mix(rough, a.z, dust);
      base = base.mul(mix(1, 0.2, scorch)); rough = mix(rough, 0.95, scorch);
      // Standing water, black as the marsh it seeped from, lies where the floor sinks and the joints drain to it.
      base = base.mul(hole.mul(0.5).oneMinus()); slope = slope.add(lean);
      // Where something great came down the slabs are broken: they lean each its own way, the cracks between stand open, and at the heart it is all splinters and pale dust.
      const torn = S.z.negate().max(0).toVar(), G = texture(shatterTexture(), q.div(4.2)).toVar(), big = smoothstep(torn.mul(0.2).add(0.001), torn.mul(0.05), G.x.add(smoothstep(0.02, 0.3, torn).oneMinus())), fine = smoothstep(torn.sub(0.4).max(0).mul(0.6).add(0.001), 0, G.y.add(smoothstep(0.45, 0.6, torn).oneMinus())), gap = max(big, fine.mul(0.8)).toVar(), dusty = smoothstep(0.25, 0.9, torn).mul(gap.oneMinus()).mul(0.3);
      base = mix(base, vec3(0.11, 0.1, 0.095), dusty).mul(gap.mul(0.93).oneMinus()); slope = slope.add(G.zw.sub(0.5).mul(smoothstep(0.1, 0.6, torn)).mul(1.3)); rough = mix(rough, 0.92, max(gap, smoothstep(0.1, 0.5, torn).mul(0.8)));
      const wetted = smoothstep(0.1, 0.7, S.x), wave = vec2(Q.x.sub(liquidAt(q.add(vec2(e, 0))).x), Q.x.sub(liquidAt(q.add(vec2(0, e))).x)).mul(6);
      const pool = smoothstep(0.1, 0.24, cloud.y.sub(edge.mul(0.5)).sub(dust.mul(0.12))), damp = smoothstep(-0.12, 0.2, cloud.y).max(wetted);
      base = base.mul(mix(1, 0.5, damp)).mul(mix(1, 0.55, pool)); slope = slope.mul(mix(1, 0.05, pool)); slope = slope.add(wave.mul(pool)); rough = mix(rough.mul(mix(1, 0.62, damp)), 0.05, pool.max(wetted.mul(0.7))); open = mix(open, 1, max(dust, pool));
      ember = smoothstep(0.45, 1.5, S.w).mul(smoothstep(0.45, 0.8, a.z)).mul(lain.mul(0.7).add(0.3));
    }
    const bn = vec3(slope, sqrt(float(1).sub(dot(slope, slope).min(0.95)))).normalize(), N0 = normalMap(bn.mul(0.5).add(0.5));
    m.colorNode = base; m.normalNode = N0; m.roughnessNode = clamp(rough, 0.2, 1); /* Still water mirrors the court sharply below, but not the lamps, which would stand in it as white discs. */ m.envNode = vec3(0); m.metalnessNode = used.metal; m.lightsNode = lights(live); m.side = L.map === 'gate' ? DoubleSide : 0; m.shadowSide = DoubleSide;
    const B = atlas ? null : attribute('color', 'vec4'), lc = cold ? texture(cold, uv(1)).rgb : B.rgb, lf = fire ? texture(fire, uv(1)).r : B.a;
    const flick = this.flicker[0].add(this.flicker[1]).mul(0.5), chill = lc.mul(lc).mul(COLD), glow = color(WARM).mul(lf.mul(lf).mul(FIRE)).mul(flick), sum = chill.add(glow).mul(open);
    // Reflections come from one capture at the middle of the court, corrected for where the walls stand.
    const V = normalize(w.sub(cameraPosition)), Nw = normalize(cameraViewMatrix.transpose().mul(vec4(normalView, 0)).xyz), Rr = reflect(V, Nw), box = vec3(14.6, 9, 14.6), k1 = box.mul(Rr.sign()).sub(w.sub(vec3(0, 2.6, 1))).div(Rr), hit = k1.x.min(k1.y).min(k1.z).max(0), dirn = w.add(Rr.mul(hit)).sub(vec3(0, 2.6, 1));
    const f0 = mix(vec3(0.04), base, used.metal), fres = f0.add(vec3(1).sub(f0).max(0).mul(pow(float(1).sub(dot(Nw, V.negate()).max(0)), 5)).mul(float(1).sub(rough.mul(0.85)))), seen = clamp(luminance(sum).mul(9), 0.15, 1).mul(open);
    m.emissiveNode = (base.mul(used.metal.oneMinus()).mul(sum.add(byLamp(Nw as never))).add(pmremTexture(this.env.texture, dirn, rough).mul(fres).mul(seen))); if (ember) m.emissiveNode = (m.emissiveNode as N).add(vec3(2.6, 0.62, 0.1).mul(ember)); m.needsUpdate = true;
  }
  /** Fire in the bowls: crossed cards whose shape is cut out of rising noise. A stand-in until the simulated fire is ready. */
  /** What burns in the bowls. The elements draw it, and in a level where the bowls are springs it sinks as fire is taken and dies when put out. */
  private burn: FireMark[] = FIRES.map(([, , , s], i) => ({ size: 1.05 * s, power: 1, great: i < 2, unlit: true, spring: `bowl${i}` }));
  private flames() { FIRES.forEach(([x, y, z, s], i) => { const o = new Object3D(); o.position.set(x, y + 1.02 * s, z); o.userData.fire = this.burn[i]; this.root.add(o); }); }
  /** Called each frame. The reflections are taken once, when everything stands. */
  update(t: number, r?: WebGPURenderer) {
    FIRES.forEach(([, , , , e], i) => { const f = 1 + 0.13 * Math.sin(t * 9.1 + i * 2.1) + 0.1 * Math.sin(t * 14.7 + i * 4.3) + 0.09 * Math.sin(t * 23.3 + i); this.flicker[i].value = f; this.lamps[i].intensity = 72 * e * f * this.burn[i].power; });
    // The two great fires redraw their shadows by turns: six faces a frame in place of twelve.
    this.turn ^= 1; this.lamps[this.turn].shadow.needsUpdate = true;
    if (this.cubeFace < 6 && r && this.stands) {
      if (this.cubeFace === 0) this.gather(r);
      if (stepCubeFace(this.cube, r, this.scene, this.cubeFace++)) this.scene.environment = this.env.texture;
    }
  }
  /** The slow noises of the court, worked out once: heaps of ash, standing water, and the soot on all of it. Reckoned for every pixel they took a third of the frame. */
  private clouds = new RenderTarget(1024, 1024, { type: HalfFloatType, depthBuffer: false, wrapS: MirroredRepeatWrapping, wrapT: MirroredRepeatWrapping });
  private gather(r: WebGPURenderer) {
    const q = uv().sub(0.5).mul(2 * WIDE), m = new NodeMaterial(), quad = new QuadMesh(m), was = r.getRenderTarget();
    const stray = mx_fractal_noise_float(vec3(q.mul(0.5), 21), 3), way = max(smoothstep(2.6, 0.7, q.x.abs().add(stray.mul(1.4))).mul(smoothstep(-8, -6.5, q.y)), smoothstep(3.4, 0.8, q.length().sub(5.2).abs().add(stray.mul(1.8))).mul(0.75));
    let burnt: N = float(0); for (const [x, y, z, s] of FIRES) if (y === 0) burnt = max(burnt, smoothstep(2.6 * s, 0.9 * s, q.sub(vec2(x, z)).length().add(stray.mul(1.2))));
    m.fragmentNode = vec4(mx_fractal_noise_float(vec3(q.mul(0.28), 3), 4), mx_fractal_noise_float(vec3(q.mul(0.17).add(5.3), 9), 3), mx_fractal_noise_float(vec3(q.mul(0.23), 0), 3), way.sub(burnt.mul(2)).clamp(-1, 1));
    r.setRenderTarget(this.clouds); quad.render(r as never); r.setRenderTarget(was);
    void this.survey(r, quad, q).finally(() => m.dispose());
  }
  /** The same noises, small, for whatever comes down on the floor and must know what it lands in. Which end the rows begin at differs between machines, so each says where it is. */
  private async survey(r: WebGPURenderer, quad: QuadMesh, q: N) {
    const n = 96, t = new RenderTarget(n, n, { type: FloatType, depthBuffer: false }), m = new NodeMaterial(), was = r.getRenderTarget(); m.fragmentNode = vec4(mx_fractal_noise_float(vec3(q.mul(0.28), 3), 4), mx_fractal_noise_float(vec3(q.mul(0.17).add(5.3), 9), 3), uv());
    quad.material = m; r.setRenderTarget(t); quad.render(r as never); r.setRenderTarget(was); const d = await r.readRenderTargetPixelsAsync(t, 0, 0, n, n) as Float32Array, wide = d.length / n / 4 >= n ? Math.floor(d.length / n / 4) : n; t.dispose(); m.dispose(); if (this.dead) return;
    const up = d[3] < d[(n - 1) * wide * 4 + 3], step = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    field.lie = (x, z) => { const i = Math.min(n - 1, Math.max(0, Math.floor((x / (2 * WIDE) + 0.5) * n))), k = Math.min(n - 1, Math.max(0, Math.floor((z / (2 * WIDE) + 0.5) * n))), o = ((up ? k : n - 1 - k) * wide + i) * 4, edge = step(9.5, 14.5, Math.max(Math.abs(x), Math.abs(z))), ash = step(0.02, 0.42, d[o] + edge * 0.55); return { ash, water: step(0.1, 0.24, d[o + 1] - edge * 0.5 - ash * 0.12) }; };
  }
  dispose() { this.dead = true; field.lie = null; this.clouds.dispose(); for (const l of this.lamps) l.dispose(); for (const b of this.bin) b.dispose(); this.env.dispose(); }
}
