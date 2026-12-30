import { BufferAttribute, BufferGeometry, CubeRenderTarget, DoubleSide, DynamicDrawUsage, Euler, Group, HalfFloatType, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshLambertNodeMaterial, MeshStandardNodeMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2, Vector3, type Material, type Texture } from 'three/webgpu';
import { spare } from '../../spare.ts';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
// @ts-expect-error three ships no types for this one
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as TSL from 'three/tsl';
import { readScan } from '../../skins/scans.ts';
import { mx_fractal_noise_float, mx_noise_float } from '../../noise.ts';

/*
 * The scanned matter of the Dark Wood: great trees, crowns, ferns, stones, fallen wood, and the pictures they and the ground are dressed in.
 * Made from CC0 scans by tools/places/wood.py. Everything here may be built at once; it stays plain until the files arrive.
 */
// TSL's published types do not follow long chains; see post/nodes.ts.
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { attribute, cameraPosition, cameraViewMatrix, clamp, dot, exp, faceDirection, float, fract, Fn, If, luminance, mat3, max, mix, normalize, normalMap, normalWorldGeometry, positionWorld, pmremTexture, pow, reflect, smoothstep, sqrt, texture, time, uniform, uv, vec2, vec3, vec4 } = T;
const DIR = 'assets/places/wood/';

// ---- pictures ----
interface Pic { c: N; n: N }
const pics = new Map<string, Pic>(), pic = (n: string): Pic => { let p = pics.get(n); if (!p) pics.set(n, p = { c: texture(spare(90, 84, 76)), n: texture(spare(128, 128, 217)) }); return p; };
/** The fallen leaves of the clearing, cut out. */
export const LITTER = pic('fall').c as unknown as { value: Texture };
/** What the wood mirrors: one capture, taken where the player wakes. */
export const mirror = new CubeRenderTarget(256, { type: HalfFloatType, generateMipmaps: true });
/** A real mountain: red the sun on it, green the sky it sees, blue its bare rock. */
export const MOUNT = texture(spare(90, 128, 90));
/** Its measured heights as a surface: x to the right, z towards the eye. Made by tools/places/mountain.py. */
function rise(b: ArrayBuffer) {
  const v = new DataView(b), C = v.getUint16(0, true), R = v.getUint16(2, true), top = v.getFloat32(4, true), p: number[] = [], t: number[] = [], i: number[] = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const a = c / (C - 1) * 2 - 1, x = 400 * (0.45 * a + 0.55 * a ** 3), z = -150 + 480 * (r / (R - 1)) ** 1.35; p.push(x, v.getUint16(8 + (r * C + c) * 2, true) / 65535 * top, z); t.push((x + 400) / 800, 1 - (z + 150) / 480); if (r && c) { const q = r * C + c; i.push(q - C - 1, q - 1, q, q - C - 1, q, q - C); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(t), 2)); g.setIndex(i); g.computeVertexNormals(); return g;
}
/** The land round the wood, the same colours: ridges measured in New Zealand, each in the shade of those that stand before it. */
export const RIDGES = texture(spare(20, 128, 90));
/** A ring of it in `n` pieces, so that only what is looked at is drawn. Made by tools/places/ridges.py: rows go outwards, columns round from -z towards +x. */
function ring(b: ArrayBuffer, n: number) {
  const v = new DataView(b), C = v.getUint16(0, true), R = v.getUint16(2, true), top = v.getFloat32(4, true), W = C / n;
  return Array.from({ length: n }, (_, k) => {
    const p: number[] = [], t: number[] = [], i: number[] = []; for (let r = 0; r < R; r++) for (let c = 0; c <= W; c++) { const q = k * W + c, a = q / C * Math.PI * 2, d = 300 + 155 * r / (R - 1); p.push(Math.sin(a) * d, v.getUint16(8 + (r * (C + 1) + q) * 2, true) / 65535 * top * d, -Math.cos(a) * d); t.push(q / C, r / (R - 1)); if (r && c) { const o = r * (W + 1) + c; i.push(o - W - 2, o, o - 1, o - W - 2, o - W - 1, o); } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(t), 2)); g.setIndex(i); g.computeBoundingSphere(); return g;
  });
}
interface Kit { shapes: Map<string, BufferGeometry> }
let asked: Promise<Kit> | null = null;
export function loadKit(): Promise<Kit> {
  return asked ??= (async () => {
    const l = new TextureLoader(), shapes = new Map<string, BufferGeometry>();
    const get = async (url: string, srgb: boolean, flip: boolean) => { const t: Texture = await l.loadAsync(url); t.flipY = flip; if (srgb) t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; };
    const FIGURES = MATTER.flatMap(([, , n]) => n ?? []), jobs = [...pics].map(async ([name, p]) => {
      const shared = name === 'bark', at = shared ? 'assets/skins/' : DIR, flip = !SCANS.includes(name);
      try { const [c, n] = await Promise.all([get(`${at}${name}-c.webp`, true, flip), ['crown', 'bare', 'edge'].includes(name) ? null : get(`${at}${name}-n.webp`, false, flip)]); p.c.value = c; if (n) p.n.value = n; } catch (e) { console.error(`the scan of ${name} could not be fetched`, e); }
    });
    jobs.push(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}kit.glb`).then(g => {
      g.scene.updateMatrixWorld(true); g.scene.traverse(o => { const m = o as Mesh; if (m.isMesh) shapes.set((m.geometry.name || m.name || m.parent!.name).replace(/\./g, ''), plain(m)); });
    }, e => console.error('the trees of the wood could not be fetched', e)));
    jobs.push(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}under.glb`).then(g => {
      g.scene.updateMatrixWorld(true); g.scene.traverse(o => { const m = o as Mesh; if (m.isMesh) shapes.set((m.geometry.name || m.name || m.parent!.name).replace(/\./g, ''), plain(m)); });
    }, e => console.error('what lies on the floor of the wood could not be fetched', e)));
    for (const f of FIGURES) jobs.push(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}${f}.glb`).then(g => { g.scene.updateMatrixWorld(true); g.scene.traverse(o => { const m = o as Mesh; if (m.isMesh) shapes.set((m.geometry.name || m.name || m.parent!.name).replace(/\./g, ''), plain(m)); }); }, e => console.error(`${f} could not be fetched`, e)));
    jobs.push((async () => { try { const [b, t] = await Promise.all([fetch(`${DIR}mountain.bin`).then(r => r.arrayBuffer()), get(`${DIR}mountain.webp`, false, true)]); shapes.set('mountain', rise(b)); MOUNT.value = t; } catch (e) { console.error('the mountain could not be fetched', e); } })());
    jobs.push((async () => { try { const [b, t] = await Promise.all([fetch(`${DIR}ridges.bin`).then(r => r.arrayBuffer()), get(`${DIR}ridges.webp`, false, true)]); ring(b, 6).forEach((g, i) => shapes.set(`ridge${i}`, g)); t.wrapS = RepeatWrapping; RIDGES.value = t; } catch (e) { console.error('the ridges could not be fetched', e); } })());
    jobs.push(new GLTFLoader().loadAsync(`${DIR}beatrice.glb`).then(g => { g.scene.traverse(o => { const m = o as Mesh; if (m.isMesh) shapes.set('lady', m.geometry); }); }, e => console.error('Beatrice could not be fetched', e)));
    await Promise.all(jobs);
    // A giant that stands on a sculpted foot gives up its own.
    for (const [n, g] of [...shapes]) if (/^tree[012]-/.test(n)) shapes.set(n.replace('-', 'c-'), above(g, 4.2)); return { shapes };
  })();
}
/** What of a shape reaches over a height. */
function above(g: BufferGeometry, y: number) { const p = g.getAttribute('position'), i = g.index!, keep: number[] = []; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k), b = i.getX(k + 1), c = i.getX(k + 2); if (Math.max(p.getY(a), p.getY(b), p.getY(c)) > y) keep.push(a, b, c); } const o = g.clone(); o.setIndex(keep); return o; }
/** Packed numbers back to floats, with the mesh's own place in them, so that shapes can be drawn by the hundred. */
export function plain(m: Mesh) {
  const g = new BufferGeometry(), q = m.geometry; for (const [n, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as const) { const a = q.getAttribute(n); if (!a) continue; const f = new Float32Array(a.count * size); for (let i = 0; i < a.count; i++) { f[i * size] = a.getX(i); f[i * size + 1] = a.getY(i); if (size > 2) f[i * size + 2] = a.getZ(i); } g.setAttribute(n, new BufferAttribute(f, size)); }
  // Where a thin fold leaves no direction, up will do: a normal of no length is a white glare on the card.
  const n = g.getAttribute('normal'); if (n) for (let i = 0; i < n.count; i++) if (Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) < 0.2 || !Number.isFinite(n.getX(i))) n.setXYZ(i, 0, 1, 0);
  g.setIndex(q.index); g.applyMatrix4(m.matrixWorld); g.computeBoundingSphere(); g.name = q.name || m.name; return g;
}

// ---- matter ----
/** What the air of the region is like; life.ts eases these. */
export const AIRY = { cold: uniform(new Vector3(0.05, 0.07, 0.08)), warm: uniform(new Vector3(0.6, 0.4, 0.2)), thin: uniform(0.012), low: uniform(0.05), floor: uniform(0), dawn: uniform(0.2), /** Which way the sun stands, and how far it is seen itself (0: only the glow of it, in the north). */ sun: uniform(new Vector3(0, 0.3, -1).normalize()), seen: uniform(0) };
const vc = attribute('color', 'vec3'), pw = positionWorld, slopes = (t: N, k = 1) => t.xy.mul(2).sub(1).mul(k), toView = (v: N) => cameraViewMatrix.mul(vec4(v, 0)).xyz;
/** Old wet moss, not lawn: olive, and dark. */
const MOSS = vec3(0.34, 0.2, 0.62);
/** The light that comes from all round, brighter from where the sky is open: the wood as Dante sees it on waking, blurred to nothing but light and dark. It is what gives a trunk its shape on the side the sun does not reach. */
/** How much of it: little where the bounced light is known point by point. */ export const ROUND = uniform(2.4);
const around = (W: N, k: N = float(2.4)) => pmremTexture(mirror.texture, W, float(1)).rgb.mul(k);
/** Slow patches over many metres. */
const patch = (at: number, scale: number, oct = 3) => mx_fractal_noise_float(vec3(pw.xz.mul(scale).add(at), at * 0.37), oct);
/** Moss over whatever lies open to the sky: colour, relief and roughness, and how much of it there is. */
export const mossOn = (nw: N, amount: N, grain: N) => { const m = pic('moss'), p = pw.xz.div(0.9), c = m.c.sample(p), n = m.n.sample(p), k = smoothstep(0.6, 0.92, nw.y.mul(0.55).add(amount).add(grain.mul(0.35)).add(c.a.mul(0.25))); return { c: c.rgb.mul(MOSS), n: slopes(n, 1.2), k }; };
/** With the low sun behind the lens, what gets past the trees of the other side falls on this one in long gold patches. The great light's shadow has no gaps small enough for that, so they are let in here, round the clearing and never in it. */
const gilt = () => smoothstep(-0.1, 0.2, mx_noise_float(pw.mul(vec3(0.42, 0.15, 0.14))));
const beyond = () => max(smoothstep(11, 19, pw.z), smoothstep(13, 20, T.abs(pw.x)).mul(smoothstep(-70, -40, pw.z)).mul(0.75)).mul(AIRY.seen);
function gilded<M extends MeshStandardNodeMaterial>(m: M, k = 2.2): M { m.receivedShadowNode = Fn(([s]: N) => max(s, gilt().mul(beyond()).mul(k))) as never; return m; }
/** Bark: the shared scan, its grain following each limb, darker where rain runs and green where it lies. `kit`: vertex colour is baked shadow; otherwise it is a tone. */
function barked(kit: boolean) {
  const m = new MeshStandardNodeMaterial({ side: kit ? 0 : DoubleSide }), b = pic('bark'), q = uv(), q2 = q.mul(vec2(1, 0.61)).add(vec2(0.37, 0.13)), part = smoothstep(-0.12, 0.12, mx_noise_float(pw.mul(0.8))), c = mix(b.c.sample(q).rgb, b.c.sample(q2).rgb, part).mul(4), n = mix(b.n.sample(q), b.n.sample(q2), part), f = b.n.sample(q.mul(3.7)), tone = kit ? vc.r.mul(vc.r) : clamp(luminance(vc).mul(17), 0.12, 1.5);
  const slow = mx_fractal_noise_float(pw.mul(vec3(0.5, 0.17, 0.5)), 3), run = smoothstep(0.05, 0.4, mx_noise_float(pw.mul(vec3(1.7, 0.13, 1.7)))), low = exp(max(pw.y.sub(AIRY.floor), 0).mul(-0.42)), s = slopes(n, 1.9).add(slopes(f, 0.6)), deep = smoothstep(0.35, 1.15, luminance(c)).mul(0.8).add(0.2);
  const nw = normalWorldGeometry, ms = mossOn(nw, slow.mul(0.62).add(low.mul(0.42)).sub(0.07), luminance(c).mul(-0.9).add(0.55)), base = mix(c, vec3(luminance(c)), 0.35).mul(deep).mul(vec3(0.066, 0.055, 0.044)).mul(slow.mul(0.6).add(1)).mul(mix(1, 0.55, run));
  m.colorNode = mix(base, ms.c, ms.k).mul(tone); const flat = mix(s, ms.n.mul(0.8), ms.k); m.normalNode = normalMap(vec3(flat, sqrt(float(1).sub(dot(flat, flat).min(0.9)))).normalize().mul(0.5).add(0.5));
  m.envNode = vec3(0); m.emissiveNode = m.colorNode!.mul(around(T.normalWorld, mix(vec3(2.4), vec3(4.6, 5.8, 7.4), beyond()))) as never;
  m.roughnessNode = clamp(mix(n.z.mul(mix(1, 0.75, run)), 0.95, ms.k), 0.5, 1); m.aoNode = clamp(tone, 0, 1).mul(mix(deep, 1, ms.k)); dull(m, 0.25); return m;
}
export const bark = barked(false), barkKit = gilded(barked(true));
/** Loose earth, leaves and bark throw no hard shine back at a low sun, however wet: the hollows between them swallow it. `k`: how much of the usual shine is left. */
export function dull(m: MeshStandardNodeMaterial, k: N, all: N = float(1)) { const was = m.setupSpecular.bind(m); m.setupSpecular = () => { was(); T.specularF90.assign(float(k).mul(all)); T.specularColor.mulAssign(float(k).mul(0.6).add(0.4).mul(all)); T.specularColorBlended.mulAssign(float(k).mul(0.6).add(0.4).mul(all)); }; }
/** The floor of the wood. Vertex colour carries shadow (r), wet (g) and moss (b). */
const lain = (wetIn: N, greenIn: N) => {
  // Each picture is read only where some of it shows: most of the floor is one thing or the other. `mat3` carries the three answers out together: colour; slope and roughness; height.
  const M = pic('mud'), L = pic('litter'), V = pic('leaves'), O = pic('moss'); // Asked for here and now, so that they are fetched with the rest.
  const laid = Fn(() => {
    const nw = normalWorldGeometry.toVar(), at = pw.toVar(), wet = float(wetIn).toVar(), green = float(greenIn).toVar(), p = vec2(at.x, at.z.negate()).toVar(), turn = vec2(p.x.mul(0.8).sub(p.y.mul(0.6)), p.x.mul(0.6).add(p.y.mul(0.8))).toVar();
    const vary = smoothstep(-0.15, 0.2, patch(3, 0.6, 2)).toVar(), dry = patch(11, 0.23, 3).mul(0.8).add(0.44).sub(wet.mul(0.5)).toVar(), high = patch(29, 0.31, 3).mul(0.9).add(0.17).sub(wet.mul(0.35)).toVar();
    // Two sizes and two directions of each, so that no repeat is seen.
    const two = (q: Pic, a: number, b: number, c: N, n: N) => { If(vary.lessThan(0.98), () => { c.assign(q.c.sample(p.div(a))); n.assign(q.n.sample(p.div(a)).xyz); }); If(vary.greaterThan(0.02), () => { const u = turn.div(b); c.assign(mix(c, q.c.sample(u), vary)); n.assign(mix(n, q.n.sample(u).xyz, vary)); }); };
    const c = vec3(0).toVar(), C = vec4(0).toVar(), G = vec3(0).toVar(), s = vec2(0).toVar(), r = float(0.9).toVar(), kL = float(0).toVar(), kV = float(0).toVar(), up = float(0).toVar();
    // Fallen leaves lie in drifts over black earth, thickest where nothing disturbs them, and the higher leaf shows first at each edge.
    If(dry.greaterThan(-0.06), () => { two(L, 1.6, 2.3, C, G); kL.assign(smoothstep(0.36, 0.6, dry.add(C.a.mul(0.42)))); c.assign(C.rgb.mul(vec3(1.0, 0.82, 0.64))); s.assign(slopes(G, 1.5)); r.assign(G.z); up.assign(C.a.mul(kL).mul(0.12)); });
    If(kL.lessThan(0.99), () => { two(M, 2.1, 2.9, C, G); c.assign(mix(C.rgb.mul(vec3(1.15, 1.05, 1)), c, kL)); s.assign(mix(slopes(G, 1.3), s, kL)); r.assign(mix(G.z, r, kL)); });
    If(high.greaterThan(-0.05), () => { two(V, 1.5, 2.2, C, G); kV.assign(smoothstep(0.4, 0.62, high.add(C.a.mul(0.45)))); c.assign(mix(c, C.rgb.mul(vec3(0.95, 0.72, 0.5)), kV)); s.assign(mix(s, slopes(G, 1.5), kV)); r.assign(mix(r, G.z, kV)); up.addAssign(C.a.mul(kV).mul(0.16)); });
    const damp = nw.y.mul(0.55).add(green).add(patch(47, 0.35, 3).mul(0.6)).add(up.mul(2)).toVar();
    If(damp.greaterThan(0.35), () => { const q = p.mul(vec2(1, -1)).div(0.9), t = O.c.sample(q).toVar(), k = smoothstep(0.6, 0.92, damp.add(t.a.mul(0.25))).toVar(); c.assign(mix(c, t.rgb.mul(MOSS), k)); s.assign(mix(s, slopes(O.n.sample(q), 1.2), k)); r.assign(mix(r, 0.95, k)); });
    // From a height the patches run together, as they do to the eye; left alone they look painted on.
    const off = smoothstep(18, 80, at.sub(cameraPosition).length()).mul(0.6); c.assign(mix(c, mix(luminance(c), float(0.028), 0.5).mul(vec3(1.35, 1, 0.68)), off));
    return mat3(c, vec3(s, r), vec3(up, 0, 0)); })().toVar();
  return { c: laid.element(0), s: laid.element(1).xy, r: laid.element(1).z, high: laid.element(2).x };
};
export const soil = (() => {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), nw = normalWorldGeometry, top = smoothstep(0.5, 0.8, nw.y), M = pic('mud'), wet = vc.g, l = lain(wet, vc.b.mul(0.62).sub(0.57)), side = M.c.sample(vec2(pw.x.add(pw.z), pw.y).div(1.7)), sideN = M.n.sample(vec2(pw.x.add(pw.z), pw.y).div(1.7)); let { c, s, r } = l;
  // Water stands where the ground sinks, black, and mirrors the light between the trees.
  const pool = smoothstep(0.62, 0.74, wet.add(patch(61, 0.9, 2).mul(0.05)).sub(l.high)).mul(top), damp = smoothstep(0.2, 0.62, wet), ring = mx_noise_float(vec3(pw.xz.mul(2.3), time.mul(0.25)));
  // The water is flat before it is bright: relief that still shows at the brink would throw the sky back at the eye as a white rim.
  const still = smoothstep(0, 0.45, pool), glass = smoothstep(0.45, 1, pool);
  c = c.mul(mix(1, 0.5, damp)).mul(mix(1, 0.3, pool)); s = mix(s, vec2(ring.mul(0.012), ring.mul(-0.01)), still); r = mix(mix(r.max(0.72), r.mul(0.85), damp), 0.05, still);
  c = mix(side.rgb.mul(vec3(0.55, 0.52, 0.5)), c, top); r = mix(sideN.z, r, top); const slow = patch(83, 0.07, 2).mul(0.5).add(1), shade = vc.r;
  const bump = vec3(s.x, 0, s.y.negate()).mul(top).add(vec3(sideN.x.sub(0.5), sideN.y.sub(0.5), 0).mul(top.oneMinus())), W = normalize(nw.add(bump));
  /* The sun is behind cloud and hill: standing water shows the sky, and never a hard white spot. */ dull(m, float(0.12), float(1).sub(damp).max(0.04)); m.colorNode = c.mul(slow).mul(shade); m.normalNode = normalize(toView(W)); m.roughnessNode = clamp(r, 0.34, 1); m.aoNode = shade; m.envNode = vec3(0);
  const E = normalize(pw.sub(cameraPosition)), f = pow(float(1).sub(max(dot(W, E.negate()), 0)), 5).mul(0.96).add(0.035); m.emissiveNode = pmremTexture(mirror.texture, reflect(E, W), r).rgb.mul(f).mul(mix(damp.mul(0.05).add(0.01), 0.5, glass)).mul(shade); return m;
})();
/** Living rock: a scanned face at two sizes, dark where rain runs down it, mossed on every shelf, and under leaves and earth wherever it lies flat. */
export const rock = (() => {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), nw = normalWorldGeometry, k = nw.abs().pow(4), w = k.div(k.x.add(k.y).add(k.z).max(1e-4)), slow = mx_fractal_noise_float(pw.mul(0.21), 3), q = readScan('rock', pw, w, slow.mul(0.8).add(0.5), 4.2), d = readScan('rock', pw.add(3.7), w, slow.oneMinus(), 1.15);
  const run = smoothstep(0.02, 0.4, mx_noise_float(pw.mul(vec3(0.9, 0.07, 0.9)))).mul(smoothstep(0.75, 0.4, nw.y)), lum = luminance(q.c), rel = q.g.add(d.g.mul(0.5)), W0 = normalize(nw.add(rel.sub(nw.mul(dot(rel, nw))).mul(1.15)));
  let c = vc.mul(mix(q.c, vec3(lum), 0.4)).mul(luminance(d.c).mul(0.5).add(0.5)).mul(slow.mul(0.45).add(0.95)).mul(mix(1, 0.42, run)), r = q.r.mul(mix(0.95, 0.8, run));
  const ms = mossOn(W0, slow.mul(0.5).sub(0.02), lum.oneMinus().mul(0.6)); c = mix(c, ms.c, ms.k); r = mix(r, 0.95, ms.k);
  const l = lain(float(0.15), float(-0.3)), lie = smoothstep(0.8, 0.95, nw.y).mul(smoothstep(-0.02, 0.2, patch(17, 0.16, 4).add(0.17).sub(lum.sub(0.8).mul(0.3)))), W1 = normalize(nw.add(vec3(l.s.x, 0, l.s.y.negate())));
  m.colorNode = mix(c, l.c.mul(0.8), lie); m.normalNode = normalize(toView(normalize(mix(W0, W1, lie)))); m.roughnessNode = clamp(mix(r, l.r, lie), 0.5, 1); dull(m, 0.2); return m;
})();
/** Still black water. */
export const water = (() => {
  const m = new MeshStandardNodeMaterial({ roughness: 0.05 }), a = mx_noise_float(vec3(pw.xz.mul(0.9), time.mul(0.12))), b = mx_noise_float(vec3(pw.zx.mul(0.8).add(9), time.mul(0.1))), W = normalize(vec3(a.mul(0.022), 1, b.mul(0.022))), E = normalize(pw.sub(cameraPosition));
  m.colorNode = vec3(0.006, 0.008, 0.008); m.normalNode = normalize(toView(W)); m.envNode = vec3(0); m.emissiveNode = pmremTexture(mirror.texture, reflect(E, W), float(0.05)).rgb.mul(pow(float(1).sub(max(dot(W, E.negate()), 0)), 4).mul(0.9).add(0.04)); return m;
})();
const SCANS = ['oakfoot', 'twisted', 'oakstump', 'snag', 'oaklog', 'boulder0', 'boulder1', 'boulder2', 'fall', 'grass', 'sprout', 'fern', 'weed', 'rock', 'stump', 'trunk', 'branch'];
/** A scan with its own picture. `leaf`: thin, so light comes through. */
const scanned = (name: string, tint: [number, number, number], o: { leaf?: boolean; moss?: number; /** Dead bark and stone: where relief turns a grain away from the eye, a hard shine would glint like glass. */ figure?: boolean; own?: (c: N) => N; glow?: number; /** Autumn: bracken that has turned, clump by clump, from green through gold to rust. */ turned?: boolean } = {}) => {
  const m = new MeshStandardNodeMaterial({ side: o.leaf ? DoubleSide : 0 }), p = pic(name), n = p.n.sample(uv()), ao = vc.r.mul(vc.r), slow = mx_noise_float(pw.mul(0.7)).mul(0.35).add(1); let c = p.c.sample(uv()).rgb.mul(vec3(...tint)).mul(slow), r = n.z;
  m.normalNode = normalMap(vec3(slopes(n), sqrt(float(1).sub(dot(slopes(n), slopes(n)).min(0.75)))).normalize().mul(0.5).add(0.5));
  if (o.turned) { const g = luminance(c), k = patch(31, 0.42, 2).mul(0.9).add(mx_noise_float(pw.mul(vec3(2.6, 1.2, 2.6))).mul(0.4)).add(0.62); c = mix(c, mix(vec3(1.9, 1.02, 0.3), vec3(1.55, 0.62, 0.22), smoothstep(0.55, 1.05, k)).mul(g), smoothstep(0.22, 0.6, k)); }
  if (o.moss) { const ms = mossOn(normalWorldGeometry, mx_noise_float(pw.mul(1.3)).mul(0.4).add(o.moss), luminance(c)); c = mix(c, ms.c, ms.k); r = mix(r, 0.95, ms.k); }
  if (o.own) { c = o.own(c); /* Lying flat among others, a leaf takes the floor's light more than its own. */ m.normalNode = normalize(mix(T.normalMap(vec3(slopes(n), sqrt(float(1).sub(dot(slopes(n), slopes(n)).min(0.9)))).normalize().mul(0.5).add(0.5)), toView(vec3(0, 1, 0)), 0.65)); }
  // A leaf is cut out of its picture, and is never a mirror: its shine is broad and faint.
  if (o.leaf) { m.opacityNode = p.c.sample(uv()).a; m.alphaTest = 0.45; m.alphaToCoverage = false; }
  m.colorNode = c.mul(ao); m.roughnessNode = o.leaf ? clamp(r.mul(0.5).add(0.45), 0.55, 1) : clamp(r.mul(0.85), o.figure ? 0.62 : 0.2, 1); m.aoNode = ao;
  // Light comes through a leaf from its other side: most when the eye looks towards the sun, some always.
  if (o.leaf) { const back = max(dot(normalWorldGeometry, KEY).mul(faceDirection).negate(), 0); m.emissiveNode = c.mul(ao).mul(LIT).mul(back.mul(0.3).add(pow(max(dot(normalize(pw.sub(cameraPosition)), KEY), 0), 3).mul(o.glow ?? 0.5))); } dull(m, o.leaf ? 0.3 : 0.5); return o.figure ? gilded(m, 1.1) : m;
};
/** The key light, for leaves the light shines through. */
export const KEY = uniform(new Vector3(0, 0.5, -0.8).normalize()), LIT = uniform(new Vector3(1, 1, 1));
const crown = (() => {
  const m = new MeshLambertNodeMaterial({ side: DoubleSide }), p = pic('crown'), t = p.c.sample(uv()), grey = luminance(t.rgb), slow = mx_noise_float(pw.mul(0.12)); m.colorNode = mix(t.rgb, vec3(grey), 0.55).mul(mix(vec3(0.15, 0.085, 0.045), vec3(0.075, 0.06, 0.04), slow.mul(0.5).add(0.5))).mul(vc.r);
  /* Edge on, a flat spray is a bright line in the air: it goes before it gets there. */ m.opacityNode = t.a.mul(smoothstep(2.2, 4.5, pw.sub(cameraPosition).length())).mul(smoothstep(0.12, 0.42, T.abs(dot(normalize(T.cross(T.dFdx(pw), T.dFdy(pw))), normalize(pw.sub(cameraPosition)))))); m.alphaTest = 0.6; m.emissiveNode = m.colorNode!.mul(LIT).mul(pow(max(dot(normalize(pw.sub(cameraPosition)), KEY), 0), 4).mul(5).add(0.3).add(gilt().mul(2.6).add(0.5).mul(beyond()))) as never; return m;
})();
/** Whole bare trees as pictures, for those nobody comes near. They turn to the eye. */
const card = (name: string, foot: number, tone = 1) => {
  const m = new MeshBasicNodeMaterial({ side: DoubleSide }), t = pic(name).c.sample(uv()), E = normalize(cameraPosition.sub(pw)), up = uv().y.mul(foot).fract();
  m.colorNode = t.rgb.mul(around(normalize(E.add(vec3(0, 0.4, 0)))).mul(mix(vec3(1.6), vec3(2.4, 3.1, 4.1), beyond())).add(LIT.mul(max(dot(E, KEY).mul(0.75).add(0.25), 0).mul(gilt().pow(3).mul(2.2).add(0.06)).add(0.03)))).mul(up.mul(0.5).add(0.6).mul(tone)).mul(mx_noise_float(pw.xz.mul(0.09)).mul(0.5).add(1)); m.opacityNode = t.a; m.alphaTest = 0.48; return m;
};
/** Each picture on its sheet, a metre high (brambles: two wide), foot at the origin. */
export const bares = () => ([['bare', 0, 0.5, 0.5, 0.5], ['bare', 0.5, 0.5, 0.5, 0.5], ['bare', 0, 0, 0.5, 0.5], ['bare', 0.5, 0, 0.5, 0.5], ...[0, 1, 2, 3].map(i => ['edge-b', i % 2 / 2, i < 2 ? 0.75 : 0.5, 0.5, 0.25] as const), ...[0, 1, 2, 3].map(i => ['edge-p', i / 4, 0, 0.25, 0.5] as const)] as const).map(([n, x, y, w, h], i) => { const g = new BufferGeometry(), e = w / h / 2; g.setAttribute('position', new BufferAttribute(new Float32Array([-e, 0, 0, e, 0, 0, e, 1, 0, -e, 1, 0]), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array([x + 0.002, y + 0.002, x + w - 0.002, y + 0.002, x + w - 0.002, y + h - 0.002, x + 0.002, y + h - 0.002]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return [`${n}${i % 4}`, g] as const; });
const crownGhost = (() => { const m = new MeshBasicNodeMaterial(); m.maskShadowNode = pic('crown').c.sample(uv()).a.greaterThan(0.42); /* a shadow heeds no opacityNode */ m.colorWrite = m.depthWrite = m.depthTest = false; m.shadowSide = DoubleSide; return m; })();
const ghost = (() => { const m = new MeshBasicNodeMaterial(); m.colorWrite = m.depthWrite = m.depthTest = false; m.shadowSide = DoubleSide; return m; })();
/** Fallen leaves: no two the same brown, the oldest nearly black. */
const fallen = (c: N) => { const k = vc.g, old = smoothstep(0.35, 0.95, k); return mix(c, vec3(luminance(c)), old.mul(0.35)).mul(mix(1, 0.5, old)).mul(fract(k.mul(7.3)).mul(0.5).add(0.72)); };
/** Sculpted on a rented card and baked down by tools/places/figure.py: each has a shape file and a picture of its own. */
const figure = (n: string, k: number, moss?: number): [RegExp, Material, string] => [new RegExp(`^${n}-`), scanned(n, [k, k * 0.9, k * 0.8], { moss, figure: true }), n];
const MATTER: [RegExp, Material, string?][] = [figure('oakfoot', 1), figure('twisted', 1), figure('oakstump', 1), figure('snag', 1), figure('oaklog', 1), figure('boulder0', 1), figure('boulder1', 1), figure('boulder2', 1), [/^fall/, scanned('fall', [0.36, 0.25, 0.155], { leaf: true, own: fallen, glow: 0.12 })], [/^grass/, scanned('grass', [0.36, 0.36, 0.22], { leaf: true })], [/^sprout/, scanned('sprout', [0.36, 0.42, 0.28], { leaf: true })], [/^bare/, card('bare', 2)], [/^edge-b/, card('edge', 4, 0.55)], [/^edge-p/, card('edge', 2)], [/^tree/, barkKit], [/^thorn/, bark], [/^bracken/, scanned('fern', [0.42, 0.44, 0.3], { leaf: true, turned: true, glow: 0.9 })], [/^fern/, scanned('fern', [0.34, 0.4, 0.26], { leaf: true })], [/^weed/, scanned('weed', [0.42, 0.4, 0.3], { leaf: true })], [/^rock/, scanned('rock', [0.27, 0.26, 0.245], { moss: 0.12 })], [/^trunk/, scanned('trunk', [0.4, 0.38, 0.35], { moss: 0.02 })], [/^branch/, scanned('branch', [0.42, 0.4, 0.38])]];

/** Whatever of the wood comes between the lens and him, or right up against the lens, steps aside: it thins to nothing round the line from the eye to his chest. `k` 0 lets it stand, as in a scene, where the picture is composed. */
export const ASIDE = { at: uniform(new Vector3()), k: uniform(0) };
const thin = Fn(() => {
  const to = ASIDE.at.sub(cameraPosition), far = to.length().toVar(), p = pw.sub(cameraPosition).toVar(), t = dot(p, to).div(far.max(0.01)).toVar(), off = sqrt(dot(p, p).sub(t.mul(t)).max(0));
  const line = smoothstep(1.35, 0.6, off).mul(smoothstep(0.7, 1.3, far.sub(t))), close = smoothstep(1.7, 0.8, p.length());
  return max(line, close).mul(ASIDE.k).lessThan(T.interleavedGradientNoise(T.screenCoordinate.xy).mul(0.98).add(0.01));
});
for (const m of new Set([bark, barkKit, ...MATTER.filter(q => /oak|twisted|snag|boulder|rock|trunk|branch/.test(q[0].source)).map(q => q[1])])) { (m as N).maskNode = thin(); /* The sun is not the eye: shade stays whole. */ (m as N).maskShadowNode = T.bool(true); }

/** What a thing of the kit is made of. */
export const matterOf = (name: string): Material => MATTER.find(q => q[0].test(name))![1];
/** One of its stones, brought to the origin and to a radius of 1, to be thrown and rolled. */
export function round(g: BufferGeometry) { const o = g.clone(), p = o.attributes.position, v = new Vector3(), at = new Float32Array(p.count * 3); o.computeBoundingBox(); const c = o.boundingBox!.getCenter(new Vector3()), r = o.boundingBox!.getSize(new Vector3()).length() / 2 / 1.25; for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).sub(c).divideScalar(r).toArray(at, i * 3); o.setAttribute('position', new BufferAttribute(at, 3)); /* the shade it had from lying on the ground does not go with it */ const c0 = o.attributes.color; if (c0) { const w = new Float32Array(p.count * 3); for (let i = 0; i < w.length; i++) w[i] = 0.72 + 0.28 * c0.getComponent(Math.floor(i / 3), i % 3); o.setAttribute('color', new BufferAttribute(w, 3)); } o.computeBoundingBox(); o.computeBoundingSphere(); return o; }

export const cutter = MeshoptSimplifier as { ready: Promise<void>; simplify(index: Uint32Array, at: Float32Array, stride: number, count: number, error: number, flags?: string[]): [Uint32Array, number] };
/** The same shape in a share `k` of its faces, for when it is far off. */
export function coarse(g: BufferGeometry, k: number) {
  const p = g.attributes.position, at = new Float32Array(p.count * 3), v = new Vector3(), was = Uint32Array.from(g.index!.array); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).toArray(at, i * 3);
  const o = g.clone(); o.setIndex([...cutter.simplify(was, at, 3, Math.round(was.length * k / 3) * 3, 1, ['Prune'])[0]]); return o;
}
/** The same shape without its loose splinters: what hangs together in fewer than `least` faces is dropped. */
export function sound(g: BufferGeometry, least = 100) {
  const p = g.attributes.position, idx = g.index!.array, seen = new Map<string, number>(), up: number[] = [], at = Array.from({ length: p.count }, (_, i) => { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(c => Math.round(c * 500)).join(), q = seen.get(k) ?? up.length; if (q === up.length) { up.push(q); seen.set(k, q); } return q; });
  const root = (a: number) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }, size = new Map<number, number>(), to: number[] = []; for (let i = 0; i < idx.length; i++) if (i % 3) up[root(at[idx[i]])] = root(at[idx[i - 1]]);
  for (let i = 0; i < idx.length; i += 3) { const q = root(at[idx[i]]); size.set(q, (size.get(q) ?? 0) + 1); } for (let i = 0; i < idx.length; i++) if (size.get(root(at[idx[i]]))! >= least) to.push(idx[i]); const o = g.clone(); o.setIndex(to); return o;
}
/** Every face cut in four and swelled to follow its corners' normals: a bough that is all flats from a metre away is round again. Corners that lie on one another stay so. */
export function rounded(g: BufferGeometry, k = 0.75) {
  const p = g.attributes.position, n = g.attributes.normal, idx = g.index!.array, names = Object.keys(g.attributes), was = p.count, mid = new Map<number, number>(), to: number[] = [], pairs: [number, number][] = [];
  const cut = (a: number, b: number) => { const q = a < b ? a * was + b : b * was + a; let i = mid.get(q); if (i === undefined) { mid.set(q, i = was + pairs.length); pairs.push(a < b ? [a, b] : [b, a]); } return i; };
  for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]], d = cut(a, b), e = cut(b, c), f = cut(c, a); to.push(a, d, f, d, b, e, f, e, c, d, e, f); }
  const o = new BufferGeometry(); for (const name of names) {
    const q = g.attributes[name], w = q.itemSize, v = new Float32Array((was + pairs.length) * w); for (let i = 0; i < was; i++) for (let j = 0; j < w; j++) v[i * w + j] = q.getComponent(i, j);
    pairs.forEach(([a, b], i) => { for (let j = 0; j < w; j++) v[(was + i) * w + j] = (v[a * w + j] + v[b * w + j]) / 2; }); o.setAttribute(name, new BufferAttribute(v, w));
  }
  const P = o.attributes.position.array as Float32Array, N = o.attributes.normal.array as Float32Array; pairs.forEach(([a, b], i) => {
    const m = (was + i) * 3, [x, y, z] = [P[m], P[m + 1], P[m + 2]], l = Math.hypot(N[m], N[m + 1], N[m + 2]) || 1; for (let j = 0; j < 3; j++) N[m + j] /= l;
    for (const c of [a, b]) { const h = (x - p.getX(c)) * n.getX(c) + (y - p.getY(c)) * n.getY(c) + (z - p.getZ(c)) * n.getZ(c); P[m] -= h * n.getX(c) * k / 2; P[m + 1] -= h * n.getY(c) * k / 2; P[m + 2] -= h * n.getZ(c) * k / 2; }
  });
  o.setIndex(to); o.computeBoundingSphere(); return o;
}
// ---- planting ----
/** One plant: where it stands, how large, which way. */
export interface Plant { /** Stands bare. */ bare?: boolean; x: number; y: number; z: number; s: number; yaw: number; tilt?: number; roll?: number; /** Drawn out taller than it is, so many times. */ tall?: number }
/** How far each thing is drawn, in metres, and whether it throws a shadow. */
interface Sort { near: string; far?: string; swap?: number; dim?: string; fade?: number; reach: number; shade?: 'self' | 'near' | 'far'; /** So small and so many that what lies behind the eye is never drawn. */ low?: boolean; /** The lesser it is, the sooner it is drawn simply, and not at all. `swap` and `reach` are for one a metre across. */ bySize?: boolean; /** A great carved thing: it keeps its shape however many fight before it. */ steady?: boolean; /** A picture: turned to the eye. */ face?: boolean }
const dir = new Vector3(), flat = new Vector2();
/** Many of one thing. Only those in front of the eye and near enough are drawn, the near ones in full. */
class Bed {
  private near: InstancedMesh; private far: InstancedMesh | null = null; private dim: InstancedMesh | null = null; private dark: InstancedMesh | null = null; private tops: InstancedMesh | null = null; /** What the crowns hold back of the sun: far less than one sees of them, or no light would reach the floor. */ private roof: InstancedMesh | null = null; private at: Matrix4[];
  private list: Plant[]; private sort: Sort;
  constructor(root: Group, list: Plant[], sort: Sort, shapes: Map<string, BufferGeometry>, leaves?: BufferGeometry, gaps?: BufferGeometry) {
    this.list = list; this.sort = sort; const mat = MATTER.find(q => q[0].test(sort.near))![1], make = (n: string, m: Material, cast: boolean, most = list.length) => { const g = shapes.get(n); if (!g) throw new Error(`no ${n} in the kit`); return this.mesh(root, g, m, cast, most); };
    this.near = make(sort.near, mat, sort.shade === 'self'); if (sort.far) this.far = make(sort.far, mat, false); if (sort.dim) this.dim = make(sort.dim, mat, false); if (sort.shade === 'far' || sort.shade === 'near') this.dark = make(sort.shade === 'near' ? sort.near : sort.far!, ghost, true); if (leaves) this.tops = this.mesh(root, leaves, crown, false, list.length); if (gaps) this.roof = this.mesh(root, gaps, crownGhost, true, list.length);
    this.at = list.map(p => new Matrix4().makeRotationFromEuler(new Euler(p.tilt ?? 0, p.yaw, p.roll ?? 0, 'YXZ')).scale(dir.set(p.s, p.s * (p.tall ?? 1), p.s)).setPosition(p.x, p.y, p.z));
  }
  private mesh(root: Group, g: BufferGeometry, m: Material, cast: boolean, most: number) { const o = new InstancedMesh(g, m, Math.max(1, most)); o.instanceMatrix.setUsage(DynamicDrawUsage); o.count = 0; o.frustumCulled = false; o.castShadow = cast; o.receiveShadow = !cast || m !== ghost && m !== crownGhost; root.add(o); return o; }
  /** Shares the list out by distance and by whether the eye could see it. */
  share(x: number, z: number, look: Vector2, cos: number, far: number, near: number) {
    const { sort } = this, /* What shuts the view, the far wood, stays however much is fought before it: it costs next to nothing, and to see it go is worse. */ reach = sort.reach * (sort.face || sort.dim ? 1 : near), swap = (sort.swap ?? 999) * (sort.steady ? 1 : near), fade = (sort.fade ?? 999) * near, most = Math.min(reach, far); let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0;
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i], dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz); if (l > most || sort.bySize && l > 7 + 60 * p.s) continue; /* What throws no shadow and stands no higher than a man is wanted only where the eye can meet it. */ const small = !sort.shade && !sort.face && !this.tops && sort.reach <= 45 && !p.tall, seen = l < (sort.low ? 2.5 : small ? 3 + 2 * p.s : 14) || dx * look.x + dz * look.y > l * cos - (sort.low ? 1.5 : small ? 2 + 1.5 * p.s : 9);
      if (this.dark && l < 34 * near) { this.dark.setMatrixAt(c++, this.at[i]); if (this.roof && !p.bare) this.roof.setMatrixAt(f++, this.at[i]); } if (this.tops && !p.bare && (seen || l < 30)) this.tops.setMatrixAt(d++, this.at[i]); if (!seen) continue; if (sort.face) this.at[i].makeRotationY(Math.atan2(-dx, -dz)).scale(dir.set(i % 2 ? p.s : -p.s, p.s, p.s)).setPosition(p.x, p.y, p.z); if (l < (sort.bySize ? Math.min(swap, 1.6 + swap * p.s) : swap) || !this.far) this.near.setMatrixAt(a++, this.at[i]); else if (l < fade || !this.dim) this.far.setMatrixAt(b++, this.at[i]); else this.dim.setMatrixAt(e++, this.at[i]);
    }
    for (const [o, n] of [[this.near, a], [this.far, b], [this.dim, e], [this.dark, c], [this.roof, f], [this.tops, d]] as const) if (o) { o.count = n; o.visible = n > 0; o.instanceMatrix.needsUpdate = true; }
  }
}
/** Everything the wood repeats. Filled once the kit is here; until then it is empty. */
interface Shares { share(x: number, z: number, look: Vector2, cos: number, far: number, near: number): void }
export class Beds {
  /** Whatever else shares itself out as the beds do. */ also: Shares[] = [];
  root = new Group(); private beds: Bed[] = []; private last = [1e9, 0, 0, 0];
  plant(list: Plant[], sort: Sort, shapes: Map<string, BufferGeometry>, leaves?: BufferGeometry, gaps?: BufferGeometry) { if (list.length) this.beds.push(new Bed(this.root, list, sort, shapes, leaves, gaps)); }
  /** `near` under 1 draws things in as from further off: for places where much else has to be drawn. */
  update(x: number, z: number, lx: number, lz: number, far: number, near = 1) {
    const L = this.last; flat.set(lx, lz); if (flat.lengthSq() < 0.01) flat.set(0, -1); flat.normalize(); if (Math.hypot(x - L[0], z - L[1]) < 1.5 && flat.x * L[2] + flat.y * L[3] > 0.995) return; this.last = [x, z, flat.x, flat.y];
    for (const b of [...this.beds, ...this.also]) b.share(x, z, flat, 0.35, far, near);
  }
  get empty() { return !this.beds.length; }
}
/** Sprays of leaves about the boughs of a great tree: broad, layered, open below. */
export function sprays(rand: () => number, count: number, H = 30) {
  const pos: number[] = [], nor: number[] = [], q: number[] = [], col: number[] = [], idx: number[] = [], a = new Vector3(), b = new Vector3(), n = new Vector3(), c = new Vector3();
  for (let i = 0; i < count; i++) {
    const y = 9.5 + rand() ** 0.8 * (H - 8), out = (3 + 6.5 * Math.sin(Math.min(1, (H + 3 - y) / 17) * 1.5)) * (0.45 + 0.55 * rand()), g = rand() * 6.283, s = 0.85 + rand() * 0.85; c.set(Math.cos(g) * out, y + (rand() - 0.5), Math.sin(g) * out);
    // A spray of twigs grows outwards and up from its bough.
    b.set(Math.cos(g) + (rand() - 0.5) * 0.9, 0.35 + rand() * 0.9, Math.sin(g) + (rand() - 0.5) * 0.9).normalize(); n.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(b).normalize(); a.crossVectors(b, n);
    const o = pos.length / 3, tx = i % 2 * 0.5, ty = (i >> 1) % 2 * 0.5, lit = 0.35 + 0.65 * Math.min(1, out / 8) * (0.6 + 0.4 * y / H);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(c.x + (a.x * u + b.x * v) * s, c.y + (a.y * u + b.y * v) * s - (u * u * v * v) * 0.25, c.z + (a.z * u + b.z * v) * s); const e = new Vector3(c.x, (y - 15) * 0.7 + 4, c.z).normalize(); nor.push(e.x, e.y, e.z); q.push(tx + (u + 1) / 4, ty + (v + 1) / 4); col.push(lit, lit, lit); }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(q), 2)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx); return g;
}

// ---- air ----
/** Colour of the far air along a level direction. The sky meets the ground in this. */
export const airColour = (d: N): N => { /* Mist throws light on, not back: it is brightest towards the sun itself. */ const s = T.vec2(AIRY.sun.x, AIRY.sun.z).normalize(), az = max(mix(d.z.negate(), dot(T.vec2(d.x, d.z), s), AIRY.seen.mul(0.75)), 0), k = pow(az, 11).add(pow(max(dot(d, AIRY.sun), 0), 40).mul(AIRY.seen).mul(0.9)).mul(AIRY.dawn).mul(smoothstep(-0.25, 0.12, d.y)); return mix(AIRY.cold.mul(pow(az, 2).mul(0.7).add(0.65).add(AIRY.seen.mul(float(0.95).sub(pow(az, 2).mul(0.35))))), AIRY.warm, clamp(k, 0, 1)); };
export const airNode = () => {
  const v = pw.sub(cameraPosition), l = v.length().max(0.01), d = v.div(l), H = float(2.6), y0 = clamp(cameraPosition.y.sub(AIRY.floor).div(H), 0, 9), y1 = clamp(pw.y.sub(AIRY.floor).div(H), 0, 9), dy = y1.sub(y0), e0 = exp(y0.negate()), e1 = exp(y1.negate());
  // Mist that lies: the exact sum of its thickness along the line of sight, heaped and torn by slow noise.
  const sum = mix(e0, e0.sub(e1).div(dy.abs().max(0.02).mul(dy.sign().add(0.001).sign())), smoothstep(0.02, 0.05, dy.abs())), heap = mx_fractal_noise_float(vec3(pw.x.mul(0.055).add(time.mul(0.02)), pw.y.mul(0.16), pw.z.mul(0.055).add(time.mul(0.012))), 2).mul(1.1).add(1).clamp(0.15, 2);
  /* Never quite whole: what stands far off stays a shade darker than the air, as trees in mist do, and does not become a hole cut in the hill. */ return T.fog(airColour(d), float(0.9).mul(float(1).sub(exp(l.mul(AIRY.thin).mul(/* thin on the fighters, thick behind them, so that the trees stand one behind the other and not as one wall */ smoothstep(14, 60, l).mul(AIRY.seen).mul(2.2).add(1)).add(/* pale air between the first row of trees south of the clearing and the next, or they are one black wall */ smoothstep(25, 37, pw.z).mul(smoothstep(24, 12, cameraPosition.z)).mul(AIRY.seen).mul(0.42)).add(smoothstep(17, 32, T.abs(pw.x)).mul(smoothstep(20, 13, T.abs(cameraPosition.x))).mul(AIRY.seen).mul(0.3)).add(l.mul(AIRY.low).mul(sum).mul(heap).mul(smoothstep(2, 22, l))).negate()))));
};
