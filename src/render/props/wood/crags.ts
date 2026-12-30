import { BufferAttribute, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Quaternion, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3, DataTexture, DoubleSide, type BufferGeometry, type Material, type Texture, type Vector2 } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as TSL from 'three/tsl';
import type { Solid } from '../../../sim/types.ts';
import { mx_fractal_noise_float, mx_noise_float } from '../../noise.ts';
import { AIRY, dull, mossOn, plain } from './kit.ts';

/*
 * The rock of the Dark Wood. A cliff is a box to the sim; what is seen is scanned rock laid over its faces, panel on panel, bent round its corners and
 * over its brink, so that no edge of the box is left to see. Panels are cut by tools/places/crags.py. The box itself is drawn a metre further in, dark, behind the gaps.
 */
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { attribute, clamp, cos, dot, exp, float, Fn, luminance, min, mix, normalLocal, normalMap, normalWorldGeometry, positionLocal, positionWorld, sign, sin, smoothstep, sqrt, texture, uv, vec2, vec3 } = T;
const DIR = 'assets/places/crags/';

// ---- matter ----
const one = (v: number[]) => { const t = new DataTexture(new Uint8Array(v), 1, 1); t.needsUpdate = true; return t; };
const SCANS = { fell: 'mountainside', scar: 'namaqualand_cliff_02', shale0: 'rock_face_02', shale1: 'rock_face_01', roots: 'root_cluster_01' } as const;
/** `faceA`: middle of the box's face (x, z) and which way it looks. `faceB`: half its width, its brink, how far rock may stand out of it, and 1 where hands and feet go. */
const A = attribute('faceA', 'vec4'), B = attribute('faceB', 'vec4');
/** Round the corner and over the brink. `faceB.w` 2: rock that shows through a floor; `faceA` is then the floor's height at the middle of the world and its slope along x and z. */
const bent = Fn(() => {
  const flat = B.w.greaterThan(1.5), lies = A.x.add(positionLocal.x.mul(A.y)).add(positionLocal.z.mul(A.z)), raw = attribute('position', 'vec3'), /* Its rim goes under, so that no cut edge stands in the air. */ face = vec3(A.y.negate(), 1, A.z.negate()).normalize(), stands = positionLocal.y.sub(lies).mul(face.y), rise = stands.sub(smoothstep(1.5, 2.5, T.max(raw.x.abs(), raw.y.abs())).mul(mix(0.8, 0.5, smoothstep(0.2, 0.5, B.z)))), shown = positionLocal.add(face.mul(mix(rise, B.z.mul(float(1).sub(exp(rise.max(0).div(B.z).negate()))), rise.greaterThan(0).select(1, 0)).sub(stands))).toVar(), was = normalLocal.toVar();
  const n = vec3(A.z, 0, A.w).toVar(), t = vec3(A.w, 0, A.z.negate()).toVar(), p = positionLocal.toVar(), o = vec3(p.x.sub(A.x), 0, p.z.sub(A.y)).toVar(), s = dot(o, t).toVar(), d0 = dot(o, n).toVar(), lim = B.z, H = Math.PI / 2;
  const d = mix(d0, lim.mul(float(1).sub(exp(d0.max(0).div(lim).negate()))), d0.greaterThan(0).select(1, 0)).toVar(), sg = sign(s).toVar();
  const rc = min(float(0.7), B.x.mul(0.6)).toVar(), x = s.abs().sub(B.x.sub(rc)).max(0).toVar(), a = min(x.div(rc), H).toVar(), past = x.sub(rc.mul(H)).max(0), S = mix(s.abs(), B.x.sub(rc).add(rc.add(d).mul(sin(a))), x.greaterThan(0).select(1, 0)), D = mix(d, rc.add(d).mul(cos(a)).sub(rc).sub(past), x.greaterThan(0).select(1, 0));
  // Over the brink it may not stand higher than a pebble, or feet would sink in it.
  const rt = float(0.4), z = p.y.sub(B.y.sub(rt)).max(0).toVar(), b = min(z.div(rt), H).toVar(), over = z.sub(rt.mul(H)).max(0), low = mix(d, min(d, 0.05), sin(b)), Y = mix(p.y, B.y.sub(rt).add(rt.add(low).mul(sin(b))), z.greaterThan(0).select(1, 0)), back = rt.add(d).mul(float(1).sub(cos(b))).add(over).mul(z.greaterThan(0).select(1, 0));
  const m = normalLocal.toVar(), ms = dot(m, t), md = dot(m, n), md1 = md.mul(cos(b)).sub(m.y.mul(sin(b))), my = m.y.mul(cos(b)).add(md.mul(sin(b)));
  const h = n.mul(cos(a)).add(t.mul(sg).mul(sin(a))).toVar(), ts = t.mul(cos(a)).sub(n.mul(sg).mul(sin(a)));
  normalLocal.assign(flat.select(was, h.mul(md1).add(ts.mul(ms)).add(vec3(0, my, 0))));
  return flat.select(shown, vec3(A.x, 0, A.y).add(t.mul(S.mul(sg))).add(n.mul(D)).sub(h.mul(back)).add(vec3(0, Y, 0)));
});
const pics = new Map<string, { c: N; n: N }>();
/** The same rock in another country: no moss and none of the wood's earth on it. `tint` multiplies its colour, `grey` takes its own hue out. `lit` (0 to 1): what the sun's far shadow leaves of the light at a point, beyond the reach of the live one. */
export interface Country { tint: [number, number, number]; grey: number; lit: N }
function matter(scan: string, earth: boolean, land?: Country) {
  const q = pics.get(scan) ?? { c: texture(one([90, 84, 76, 255])), n: texture(one([128, 128, 217, 255])) }; pics.set(scan, q);
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }), pw = positionWorld, u = uv(), c0 = q.c.sample(u).rgb, n0 = q.n.sample(u), u2 = u.mul(vec2(5.3, 5.3)).add(vec2(0.31, 0.17)), fine = q.c.sample(u2).rgb, n1 = q.n.sample(u2), ao = attribute('color', 'vec3').r, open = ao.mul(ao);
  const slow = mx_fractal_noise_float(pw.mul(0.17), 3), run = smoothstep(0.05, 0.42, mx_noise_float(pw.mul(vec3(0.8, 0.06, 0.8)))).mul(smoothstep(0.7, 0.3, normalWorldGeometry.y)), near = smoothstep(16, 5, pw.sub(T.cameraPosition).length());
  const s = n0.xy.mul(2).sub(1).mul(1.25).add(n1.xy.mul(2).sub(1).mul(near).mul(0.6)), grain = mix(float(1), luminance(fine).div(0.088).clamp(0.45, 1.7), near.mul(0.55));
  // Where hands go the rock is rubbed pale; where nobody climbs it is left to rain and moss.
  const held = B.w.greaterThan(1.5).select(0.25, B.w), worn = smoothstep(0.55, 0.95, ao).mul(held), foot = exp(pw.y.sub(AIRY.floor).max(0).mul(-0.5));
  let c = c0.mul(grain).mul(slow.mul(0.5).add(1)).mul(mix(1, earth ? 0.7 : 0.45, run)).mul(mix(vec3(1), vec3(1.34, 1.27, 1.16), worn)), r = n0.z.mul(mix(1, 0.72, run)).mul(mix(1, 0.92, worn));
  const ms = mossOn(normalWorldGeometry, slow.mul(0.55).add(foot.mul(0.3)).sub(held.mul(0.22)).add(earth ? 0.12 : 0.02), luminance(c0).mul(-3).add(0.5)); if (land) c = mix(c, vec3(luminance(c)), land.grey).mul(vec3(...land.tint)); else { c = mix(c, ms.c, ms.k); r = mix(r, 0.95, ms.k); }
  const flat = land ? s : mix(s, ms.n.mul(0.9), ms.k.mul(0.7));
  // The sun's shadows reach 36 m. Beyond, the wood's own shade is taken as given, or far rock would glow; the bare height at the top has none.
  const deep = smoothstep(22, 34, pw.sub(T.cameraPosition).length()).mul(land ? float(1).sub(land.lit) : smoothstep(58, 44, pw.y).mul(0.78)).toVar(); (m as unknown as { receivedShadowNode: N }).receivedShadowNode = Fn(([s]: N[]) => s.mul(deep.oneMinus()));
  m.positionNode = bent(); m.normalNode = normalMap(vec3(flat, sqrt(float(1).sub(dot(flat, flat).min(0.9)))).normalize().mul(0.5).add(0.5));
  m.colorNode = c.mul(open.mul(0.75).add(0.25)); m.aoNode = clamp(open, 0.05, 1); m.roughnessNode = clamp(r, 0.42, 1); dull(m, 0.5); return m;
}
const MATTER = Object.fromEntries(Object.entries(SCANS).map(([k, s]) => [k, matter(s, k === 'roots')])) as unknown as Record<keyof typeof SCANS, Material>;
const ghost = (() => { const m = new MeshBasicNodeMaterial(); m.positionNode = bent(); m.colorWrite = m.depthWrite = m.depthTest = false; m.shadowSide = DoubleSide; return m; })();

let asked: Promise<Map<string, BufferGeometry>> | null = null;
export const loadCrags = () => asked ??= (async () => {
  const shapes = new Map<string, BufferGeometry>(), l = new TextureLoader(), get = async (f: string, srgb: boolean) => { const t: Texture = await l.loadAsync(DIR + f); t.flipY = false; if (srgb) t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; };
  await Promise.all([...[...pics].map(async ([s, q]) => { const [c, n] = await Promise.all([get(`${s}-c.webp`, true), get(`${s}-n.webp`, false)]); q.c.value = c; q.n.value = n; }),
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}crags.glb`).then(g => { g.scene.updateMatrixWorld(true); g.scene.traverse(o => { const m = o as Mesh; if (m.isMesh) shapes.set(m.geometry.name || m.name || m.parent!.name, plain(m)); }); })]).catch(e => console.error('the rock of the wood could not be fetched', e));
  return shapes;
})();

// ---- laying ----
/** Width and height of each panel, metres, as crags.py prints them. */
const SIZE: Record<string, [number, number]> = { fell0: [5.4, 5.7], fell1: [5.6, 5.3], fell2: [5, 5.6], fell3: [5.6, 5.1], scar0: [5.8, 6.6], scar1: [5.8, 7.3], scar2: [6.2, 7.5], shale0: [4.4, 4.7], shale1: [5.6, 5.8], roots0: [5.2, 3.8] };
const LEDGES = ['shale0', 'shale1', 'fell1', 'fell0', 'shale1', 'fell3'], SHEER = ['scar0', 'fell2', 'scar1', 'fell0', 'scar2', 'fell3'];
interface Panel { flat?: boolean; /** It makes the skyline, and is seen from as far as the box behind it. */ brink?: boolean; x: number; y: number; z: number; r: number; at: Matrix4; a: number[]; b: number[] }
/** A floor that rock breaks through: its middle, and the height and slope of the plane it lies in. */
export interface Slab { x: number; z: number; y: number; gx: number; gz: number; s: number; /** How far it may stand out of the plane; a hand's breadth unless told. */ out?: number; /** Seen from right across a floor. */ afar?: boolean }
export interface Dress { s: Solid; /** Hands and feet use it: ledges, and nothing that stands out of it. */ held: boolean; /** Earth and roots under its brink. */ earth: boolean }
/** Shares the panels of every dressed box over near, middle and far shapes. */
export class Crags {
  root = new Group(); private land?: Country; private panels = new Map<string, Panel[]>(); private beds: { list: Panel[]; m: InstancedMesh[]; dark: InstancedMesh }[] = [];
  constructor(dress: Dress[], solids: { s: Solid; form: string }[], ground: (x: number, z: number) => number, rand: () => number, land?: Country) {
    this.land = land;     const up = new Vector3(0, 1, 0), q = new Quaternion(), tilt = new Quaternion(), front = new Vector3(0, 0, 1);
    const inside = (x: number, y: number, z: number, not: Solid) => ground(x, z) > y || solids.some(({ s, form }) => { if (s === not || form === 'thicket' || form === 'water' || form === 'log') return false; const dx = x - s.c.x, dz = z - s.c.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw); return Math.abs(y - s.c.y) < s.h.y && Math.abs(dx * c - dz * n) < s.h.x && Math.abs(dx * n + dz * c) < s.h.z; });
    for (const { s, held, earth } of dress) for (const [ex, ez] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const c = Math.cos(s.yaw), n = Math.sin(s.yaw), nx = ex * c + ez * n, nz = -ex * n + ez * c, tx = nz, tz = -nx, W = ez ? s.h.x : s.h.z, out = ez ? s.h.z : s.h.x, top = s.c.y + s.h.y, foot = Math.max(top - 2 * s.h.y, top - 30), fx = s.c.x + nx * out, fz = s.c.z + nz * out, k = Math.max(0.42, Math.min(1, (2 * W + 1.6) / 5.2)), kinds = held ? LEDGES : SHEER; // Stacks side by side, each from the brink down, so that a short panel never leaves a hole under it.
      for (let l = -W - 0.6 + rand() * 0.8; l < W + 0.4; l += 5.3 * k * 0.66) for (let y = top, row = 0; y > foot; row++) {
        const kind = earth && !row && rand() < 0.75 ? 'roots0' : kinds[Math.floor(rand() * kinds.length)], [w0, h0] = SIZE[kind], g = k * (0.94 + rand() * 0.28), w = w0 * g, h = h0 * g, mid = l + 5.3 * k * 0.33 + (rand() - 0.5) * 0.8 * k, rise = held ? 0 : earth ? rand() * 0.9 : rand() ** 2 * 1.8, py = (row ? y + 0.8 * g : top + rise + 1.1) - h / 2, sink = held ? 0.02 + rand() * 0.12 : rand() * 0.45 - 0.1; y = py - h / 2 + 0.35 * g;
        const px = fx + tx * mid, pz = fz + tz * mid; let seen = false; for (const u of [-0.4, 0, 0.4]) for (const v of [-0.4, 0, 0.4]) { const L = Math.max(-W + 0.1, Math.min(W - 0.1, mid + u * w)), Y = Math.min(top - 0.1, py + v * h); if (!inside(fx + tx * L + nx * 0.7, Y, fz + tz * L + nz * 0.7, s)) seen = true; } if (!seen) continue;
        const at = new Matrix4().compose(new Vector3(px - nx * sink, py, pz - nz * sink), q.setFromAxisAngle(up, Math.atan2(nx, nz)).multiply(tilt.setFromAxisAngle(front, (rand() - 0.5) * (held ? 0.16 : 0.4))), new Vector3(g, g, g)), list = this.panels.get(kind) ?? []; this.panels.set(kind, list);
        list.push({ brink: !row, x: px, y: py, z: pz, r: Math.max(w, h) / 2, at, a: [fx, fz, nx, nz], b: [W, top + rise, held ? 0.1 : 0.4, held ? 1 : 0] });
      }
    }
  }
  /** Living rock through the floor. Only what stands proud of the plane is seen, a hand's breadth at most. */
  lay(slabs: Slab[], rand: () => number) {
    const q = new Quaternion(), spin = new Quaternion(), front = new Vector3(0, 0, 1), n = new Vector3(); for (const p of slabs) {
      const kind = ['scar1', 'scar2', 'shale1', 'fell2', 'scar0'][Math.floor(rand() * 5)], list = this.panels.get(kind) ?? []; this.panels.set(kind, list); q.setFromUnitVectors(front, n.set(-p.gx, 1, -p.gz).normalize()).multiply(spin.setFromAxisAngle(front, rand() * 6.283));
      list.push({ x: p.x, y: p.y, z: p.z, r: 3 * p.s, flat: true, brink: p.afar, at: new Matrix4().compose(new Vector3(p.x, p.y + 0.03, p.z).addScaledVector(n, p.out ? 0.3 : 0), q, new Vector3(p.s, p.s, p.s)), a: [p.y - p.gx * p.x - p.gz * p.z, p.gx, p.gz, 0], b: [1, 0, p.out ?? 0.1, 2] });
    }
  }
  /** How many there are. */
  get count() { return [...this.panels.values()].reduce((n, l) => n + l.length, 0); }
  fill(shapes: Map<string, BufferGeometry>) {
    const own = new Map<string, Material>(); for (const [kind, list] of this.panels) {
      const sort = (kind in SCANS ? kind : kind.slice(0, -1)) as keyof typeof SCANS; if (this.land && !own.has(sort)) own.set(sort, matter(SCANS[sort], sort === 'roots', this.land)); const mat = own.get(sort) ?? MATTER[sort], make = (tag: string, m: Material) => { const g = shapes.get(`${kind}-${tag}`); if (!g) throw new Error(`no ${kind}-${tag} among the crags`); const own = g.clone(); for (const n of ['faceA', 'faceB']) own.setAttribute(n, new InstancedBufferAttribute(new Float32Array(list.length * 4), 4).setUsage(DynamicDrawUsage)); const o = new InstancedMesh(own, m, list.length); o.instanceMatrix.setUsage(DynamicDrawUsage); o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = m === ghost; o.receiveShadow = m !== ghost; this.root.add(o); return o; };
      this.beds.push({ list, m: ['near', 'mid', 'far'].map(t => make(t, mat)), dark: make('mid', ghost) });
    }
  }
  share(x: number, z: number, look: Vector2, cos: number, far: number, near: number) {
    for (const { list, m, dark } of this.beds) {
      const n = [0, 0, 0]; let d = 0; const put = (o: InstancedMesh, i: number, p: Panel) => { o.setMatrixAt(i, p.at); (o.geometry.getAttribute('faceA') as BufferAttribute).setXYZW(i, p.a[0], p.a[1], p.a[2], p.a[3]); (o.geometry.getAttribute('faceB') as BufferAttribute).setXYZW(i, p.b[0], p.b[1], p.b[2], p.b[3]); };
      for (const p of list) { const dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz); if (l > Math.min(far, p.flat ? p.brink ? 75 : 32 : p.brink ? 170 : this.land ? 125 : 80)) continue; if (!p.flat && !this.land /* far-off walls of a chasm: their shade is `lit` */ && l < 13 * near) put(dark, d++, p); /* A face that looks away is not seen, except from hard by, where one stands on its brink. */ if (!p.flat && l > 9 && (x - p.a[0]) * p.a[2] + (z - p.a[1]) * p.a[3] < -2.5) continue; if (p.flat && l > 6 && Math.hypot(p.a[1], p.a[2]) > 1.2 && dx * p.a[1] + dz * p.a[2] < -2 * Math.hypot(p.a[1], p.a[2])) continue; if (!(l < 10 || dx * look.x + dz * look.y > l * Math.max(cos, 0.45) - 5)) continue; const i = l < 6.5 * near ? 0 : l < (p.flat ? 11 : 20) * near ? 1 : 2; put(m[i], n[i]++, p); }
      [...m, dark].forEach((o, i) => { o.count = i < 3 ? n[i] : d; o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; for (const k of ['faceA', 'faceB']) (o.geometry.getAttribute(k) as BufferAttribute).needsUpdate = true; });
    }
  }
}
