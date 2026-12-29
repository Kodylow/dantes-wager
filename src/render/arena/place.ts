import { Color, CubeCamera, DoubleSide, Group, HalfFloatType, Mesh, MeshStandardNodeMaterial, MeshBasicNodeMaterial, PlaneGeometry, PointLight, RepeatWrapping, SRGBColorSpace, TextureLoader, CubeRenderTarget, type BufferGeometry, type DirectionalLight, type Light, type Scene, type Texture, type WebGPURenderer } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as TSL from 'three/tsl';

/*
 * The court of Dis. Geometry and textures are CC0 scans from Poly Haven, assembled by tools/places/arena.py, which also bakes every
 * bounce of light after the first. The first strike of the sun and of the fires is cast live, so whoever moves through it throws a shadow.
 */
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { attribute, cameraPosition, clamp, color, dot, float, lights, luminance, max, mix, mx_fractal_noise_float, mx_noise_float, normalize, normalMap, normalView, pmremTexture, positionWorld, pow, reflect, smoothstep, sqrt, texture, time, uniform, uv, vec3, vec4, cameraViewMatrix } = T;

const DIR = 'assets/places/arena/', COLD = 1, FIRE = 0.5;
/** Fires in metres: x, y of the bowl's mouth, z, size, strength. Must agree with FIRES in tools/places/arena.py. */
const FIRES = [[-4.9, 1.2, -9.9, 1.15, 1], [4.9, 1.2, -9.9, 1.15, 1], [-12.6, 0, 9.5, 0.95, 0.5], [11.6, 0, 12.2, 0.95, 0.5]] as const;
const WARM = new Color(1, 0.36, 0.09);
interface Look { map: string; scale: number; tint?: [number, number, number]; bump?: number; metal?: number; atlas?: string; floor?: boolean; gloss?: number }
const LOOKS: Record<string, Look> = {
  floor: { map: 'floor', scale: 3, tint: [0.62, 0.6, 0.62], bump: 1.4, atlas: 'floor', floor: true },
  modular_fort_01_wall_1: { map: 'wall', scale: 1, tint: [0.78, 0.74, 0.76], bump: 1.3, atlas: 'walls' }, modular_fort_01_trim_1: { map: 'trim', scale: 1, tint: [0.78, 0.74, 0.76], bump: 1.3, atlas: 'walls' },
  stone: { map: 'stone', scale: 2.2, tint: [0.66, 0.63, 0.62], bump: 1.5, atlas: 'stone' }, rock_moss_set_01: { map: 'rubble', scale: 1, tint: [0.6, 0.56, 0.58] }, drone_rock_02: { map: 'cliff', scale: 1, tint: [0.62, 0.6, 0.64], bump: 1.2 },
  gothic_statue: { map: 'queen', scale: 1, bump: 1.2 }, iron: { map: 'iron', scale: 1.2, tint: [0.45, 0.4, 0.4], metal: 0.75 }, large_iron_gate: { map: 'gate', scale: 1, metal: 0.7 },
};

export class Place {
  readonly root = new Group(); /** Settles when the court stands. */ readonly ready: Promise<void>;
  private flicker = FIRES.map(() => uniform(1)); private lamps: PointLight[] = []; private env: CubeRenderTarget; private cube: CubeCamera; loading = true; private seen = false; private turn = 0; private bin: { dispose(): void }[] = []; private dead = false; private scene: Scene;
  constructor(scene: Scene, sun: DirectionalLight) {
    this.scene = scene; scene.add(this.root); this.env = new CubeRenderTarget(128, { type: HalfFloatType, generateMipmaps: true }); this.cube = new CubeCamera(0.3, 200, this.env); this.cube.position.set(0, 2.6, 1);
    FIRES.forEach(([x, y, z, s, e], i) => {
      const l = new PointLight(WARM, 72 * e, 26, 2); l.position.set(x, y + 1.75 * s, z); if (i < 2) { l.castShadow = true; l.shadow.autoUpdate = false; l.shadow.mapSize.set(512, 512); l.shadow.camera.near = 0.35; l.shadow.camera.far = 26; l.shadow.bias = -0.004; l.shadow.normalBias = 0.05; l.shadow.radius = 3; } this.lamps.push(l); this.root.add(l);
    });
    this.flames(); this.ready = this.load(sun).catch(e => console.error('The court could not be loaded', e)).then(() => { this.loading = false; });
  }
  private async load(sun: DirectionalLight) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new TextureLoader(), cache = new Map<string, Promise<Texture>>();
    const tex = (n: string, srgb = false, wrap = true) => { let p = cache.get(n); if (!p) cache.set(n, p = tl.loadAsync(`${DIR}${n}.webp`).then(t => { t.flipY = false; if (srgb) t.colorSpace = SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = wrap ? 8 : 1; this.bin.push(t); return t; })); return p; };
    const [g] = await Promise.all([loader.loadAsync(`${DIR}arena.glb`)]), live: Light[] = [sun, ...this.lamps], mats = new Map<string, MeshStandardNodeMaterial>(), jobs: Promise<void>[] = [], ghost = new MeshBasicNodeMaterial(); ghost.colorWrite = ghost.depthWrite = ghost.depthTest = false; ghost.shadowSide = DoubleSide; this.bin.push(ghost);
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => {
      const m = o as Mesh; if (!m.isMesh) return; const name = (Array.isArray(m.material) ? m.material[0] : m.material).name, far = m.name.startsWith('far') || m.parent?.name === 'far', key = far ? `far:${name}` : name, L = LOOKS[name] ?? LOOKS.stone;
      this.bin.push(m.geometry as BufferGeometry); m.castShadow = false; m.receiveShadow = !far;
      if (m.name.startsWith('shade') || m.parent?.name === 'shade') { m.castShadow = true; m.receiveShadow = false; m.material = ghost; return; }
      const lit = L.atlas && !far && m.geometry.getAttribute('uv1') ? L.atlas : undefined, id = `${key}:${lit ?? 'v'}`; let mat = mats.get(id);
      if (!mat) { mats.set(id, mat = new MeshStandardNodeMaterial()); const q = mat; q.name = `arena:${id}`; this.bin.push(q); jobs.push(this.dress(q, L, lit, live, tex)); }
      m.material = mat;
    });
    await Promise.all(jobs); if (this.dead) return; this.root.add(g.scene);
  }
  /** One material: scanned colour, slopes and roughness, the baked light, and a reflection of the court that the baked light dims where little reaches. */
  private async dress(m: MeshStandardNodeMaterial, L: Look, atlas: string | undefined, live: Light[], tex: (n: string, srgb?: boolean, wrap?: boolean) => Promise<Texture>) {
    const [c, n] = await Promise.all([tex(`${L.map}-c`, true), tex(`${L.map}-n`)]), [cold, fire] = atlas ? await Promise.all([tex(`${atlas}-lm`, false, false), tex(`${atlas}-fire`, false, false)]) : [null, null], [ac, an] = L.floor ? await Promise.all([tex('ash-c', true), tex('ash-n')]) : [null, null];
    const p = uv().div(L.scale), tint = vec3(...(L.tint ?? [1, 1, 1])), nr = texture(n, p), w = positionWorld;
    let base = texture(c, p).rgb.mul(tint), slope = nr.xy.mul(2).sub(1).mul(L.bump ?? 1), rough = nr.z;
    // Large, slow change across every surface breaks the repeat of the tile: soot climbing from below, paler where weather has washed it.
    const slow = mx_fractal_noise_float(w.mul(vec3(0.23, 0.35, 0.23)), 3);
    base = base.mul(slow.mul(0.45).add(0.95)); 
    if (L.floor) {
      const q = w.xz, heap = mx_fractal_noise_float(vec3(q.mul(0.28), 3), 4), edge = smoothstep(9.5, 14.5, max(q.x.abs(), q.y.abs())), dust = smoothstep(0.02, 0.42, heap.add(edge.mul(0.55)).add(luminance(texture(c, p).rgb).oneMinus().sub(0.72).mul(1.1))), t = q.div(2.4), a = texture(an, t);
      base = mix(base, texture(ac, t).rgb.mul(vec3(0.5, 0.47, 0.48)), dust.mul(0.92)); slope = mix(slope, a.xy.mul(2).sub(1).mul(1.3), dust); rough = mix(rough, a.z, dust);
      // Standing water, black as the marsh it seeped from, lies where the floor sinks and the joints drain to it.
      const pool = smoothstep(0.1, 0.24, mx_fractal_noise_float(vec3(q.mul(0.17).add(5.3), 9), 3).sub(edge.mul(0.5)).sub(dust.mul(0.12))), damp = smoothstep(-0.12, 0.2, mx_fractal_noise_float(vec3(q.mul(0.17).add(5.3), 9), 3));
      base = base.mul(mix(1, 0.5, damp)).mul(mix(1, 0.55, pool)); slope = slope.mul(mix(1, 0.05, pool)); rough = mix(rough.mul(mix(1, 0.62, damp)), 0.05, pool);
    }
    const bn = vec3(slope, sqrt(float(1).sub(dot(slope, slope).min(0.95)))).normalize(), N0 = normalMap(bn.mul(0.5).add(0.5));
    m.colorNode = base; m.normalNode = N0; m.roughnessNode = clamp(rough, 0.05, 1); m.metalnessNode = float(L.metal ?? 0); m.lightsNode = lights(live); m.side = L.map === 'gate' ? DoubleSide : 0; m.shadowSide = DoubleSide;
    const B = atlas ? null : attribute('color', 'vec4'), lc = cold ? texture(cold, uv(1)).rgb : B.rgb, lf = fire ? texture(fire, uv(1)).r : B.a;
    const flick = this.flicker[0].add(this.flicker[1]).mul(0.5), chill = lc.mul(lc).mul(COLD), glow = color(WARM).mul(lf.mul(lf).mul(FIRE)).mul(flick), sum = chill.add(glow);
    // Reflections come from one capture at the middle of the court, corrected for where the walls stand.
    const V = normalize(w.sub(cameraPosition)), Nw = normalize(cameraViewMatrix.transpose().mul(vec4(normalView, 0)).xyz), Rr = reflect(V, Nw), box = vec3(14.6, 9, 14.6), k1 = box.mul(Rr.sign()).sub(w.sub(vec3(0, 2.6, 1))).div(Rr), hit = k1.x.min(k1.y).min(k1.z).max(0), dirn = w.add(Rr.mul(hit)).sub(vec3(0, 2.6, 1));
    const f0 = mix(vec3(0.04), base, L.metal ?? 0), fres = f0.add(vec3(1).sub(f0).max(0).mul(pow(float(1).sub(dot(Nw, V.negate()).max(0)), 5)).mul(float(1).sub(rough.mul(0.85)))), open = clamp(luminance(sum).mul(9), 0.15, 1);
    m.emissiveNode = (base.mul(float(1).sub(L.metal ?? 0)).mul(sum).add(pmremTexture(this.env.texture, dirn, rough).mul(fres).mul(open))); m.needsUpdate = true;
  }
  /** Fire in the bowls: crossed cards whose shape is cut out of rising noise. A stand-in until the simulated fire is ready. */
  private flames() {
    const m = new MeshBasicNodeMaterial(); m.transparent = true; m.depthWrite = false; m.side = DoubleSide; m.blending = 2; m.fog = false; const u = uv(), t = time, id = T.modelWorldMatrix.element(3).x;
    const rise = vec3(u.x.mul(2.2), u.y.mul(1.5).sub(t.mul(1.7)), t.mul(0.45).add(id)), sway = mx_noise_float(vec3(u.y.mul(1.4).sub(t.mul(1.2)), id, t.mul(0.3))).mul(u.y).mul(0.22), x = u.x.sub(0.5).add(sway).abs().mul(2), body = float(1).sub(x.div(mix(0.62, 0.12, u.y.pow(0.8)))), n = mx_fractal_noise_float(rise, 3), d = smoothstep(0, 0.5, body.add(n.mul(0.75)).sub(u.y.mul(0.55))).mul(smoothstep(0, 0.07, u.y)).mul(smoothstep(1, 0.7, u.y));
    const heat = d.mul(float(1.15).sub(u.y.mul(0.75))); m.colorNode = mix(vec3(1.2, 0.12, 0.01), mix(vec3(5, 1.3, 0.16), vec3(9, 4.6, 1.3), smoothstep(0.6, 1, heat)), smoothstep(0.15, 0.7, heat)).mul(d); m.opacityNode = d;
    const g = new PlaneGeometry(1.5, 2.3); g.translate(0, 1.05, 0); this.bin.push(m, g); for (const [x, y, z, s] of FIRES) for (const a of [0, 1.05, 2.1]) { const q = new Mesh(g, m); q.position.set(x, y + 0.98 * s, z); q.rotation.y = a; q.scale.setScalar(s); q.renderOrder = 5; this.root.add(q); }
  }
  /** Called each frame. The reflections are taken once, when everything stands. */
  update(t: number, r?: WebGPURenderer) {
    FIRES.forEach(([, , , , e], i) => { const f = 1 + 0.13 * Math.sin(t * 9.1 + i * 2.1) + 0.1 * Math.sin(t * 14.7 + i * 4.3) + 0.09 * Math.sin(t * 23.3 + i); this.flicker[i].value = f; this.lamps[i].intensity = 72 * e * f; });
    // The two great fires redraw their shadows by turns: six faces a frame in place of twelve.
    this.turn ^= 1; this.lamps[this.turn].shadow.needsUpdate = true;
    if (!this.seen && r && this.root.children.some(o => o.type === 'Group')) { this.seen = true; this.cube.update(r as never, this.scene); this.scene.environment = this.env.texture; }
  }
  dispose() { this.dead = true; for (const b of this.bin) b.dispose(); this.env.dispose(); }
}
