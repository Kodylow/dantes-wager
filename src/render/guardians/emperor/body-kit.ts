/** What all of Lucifer's body is made with: his skin, a way to bend stone, and the pieces carved for the Dis level. Metres, his own frame: the ice is y 0, he faces +Z, his right hand is on -X. */
import { BufferAttribute, BufferGeometry, Color, Matrix4, Mesh, MeshStandardNodeMaterial, NoColorSpace, Quaternion, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3, Vector4, type Material, type Object3D, type Texture } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { noiseTexture } from '../../fx/noise.ts';
import { ramp } from '../../elements/gpu.ts';
import { tsl, type N } from '../../post/nodes.ts';
import { KEY } from '../../props/dis/carved.ts';
export { ramp, tsl, type N };
const { abs, attribute, cameraPosition, cross, dot, exp, float, Fn, length, max, mix, normalize, normalGeometry, normalLocal, normalWorld, output, positionGeometry, positionLocal, positionWorld, property, texture, transformNormalToView, uniform, uniformArray, varying, vec2, vec3, vec4 } = tsl;

export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (x: number) => { x = cl(x); return x * x * (3 - 2 * x); }, mixn = (a: number, b: number, k: number) => a + (b - a) * k, near = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
/** A steady stream of numbers from a seed. */
export const dice = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
export const UP = V(0, 1, 0);

/** Told to every part each frame. */
export const told = { time: uniform(0), /** His strength going through him, -1 to 1. */ strain: uniform(0), /** The air between him and the lens is his own, for he is the one thing in it that must be seen from far. */ air: uniform(new Color(0x1b2229)), thick: uniform(0.004) };
const DIR = 'assets/places/dis/', pics = new Map<string, Texture>();
/** One more use of a picture the Dis level is drawn with. */
export const pic = (name: string): Texture => { let t = pics.get(name); if (!t) { t = new TextureLoader().load(/^(pelt|membrane)/.test(name) ? `assets/body/lucifer/${name}.webp` : `${DIR}${name}.webp`); t.colorSpace = name === 'membrane' ? SRGBColorSpace : NoColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; pics.set(name, t); } return t; };
export const fog = (p: N): N => texture(noiseTexture(), p);
export const sides = (n: N, k = 6): N => { const w = abs(n).pow(k).toVar(); return w.div(w.x.add(w.y).add(w.z)).toVar(); };
export const tri = (t: Texture, p: N, w: N): N => texture(t, p.zy).mul(w.x).add(texture(t, p.xz).mul(w.y)).add(texture(t, p.xy).mul(w.z));
export const relief = (t: Texture, p: N, w: N): N => { const a = texture(t, p.zy).xy.sub(0.5), b = texture(t, p.xz).xy.sub(0.5), c = texture(t, p.xy).xy.sub(0.5); return vec3(0, a.y, a.x).mul(w.x).add(vec3(b.x, 0, b.y).mul(w.y)).add(vec3(c.x, c.y, 0).mul(w.z)); };
export const grit = (p: N, w: N, k: number): N => fog(p.zy.mul(k)).mul(w.x).add(fog(p.xz.mul(k)).mul(w.y)).add(fog(p.xy.mul(k)).mul(w.z));
export const calm = <M extends MeshStandardNodeMaterial>(m: M): M => { const far = length(cameraPosition.sub(positionWorld)).mul(told.thick); m.fog = false; m.outputNode = vec4(mix(told.air, output.rgb.clamp(0, 3.2), exp(far.mul(far).negate())), output.a); return m; };
export const spin = (q: N, v: N): N => { const t = cross(q.xyz, v).mul(2); return v.add(t.mul(q.w)).add(cross(q.xyz, t)); };
const COLD = vec3(0.5, 0.78, 1), L = normalize(vec3(...KEY));

/** Moves stone. `put` gives a vertex its place and `turn` the way its normals go, both from the place where it was carved, by which all patterns are laid, so that nothing swims on him when he moves. */
let made = 0;
export interface Warp { put(p: N): N; turn: N | null }
export interface Look { warp?: Warp; /** An attribute with other places to lay the pattern by than where the carving stood; beside it, with an N to its name, which way the hide faces there. */ laid?: string; /** Light baked at the carving: r sky, g key, b hollow. */ baked?: boolean; /** His skin's colour; given the place, returns vec3. */ hue?: (p: N, w: N) => N; /** 0 to 1: how much snow and rime lies on him. */ white?: number; /** Laid over all: takes the colour so far and gives the last word. */ over?: (o: { c: N; rough: N; glow: N; p: N; white: N; w: N }) => void; mask?: (p: N) => N; /** Pattern size. */ size?: number; /** How much of the ice's own light comes up at him from below and before. */ bounce?: number }
/** Frozen hide: cracked like old stone, black with cold blood, rimed on top. From afar it is what `hideStuff` paints; from a few metres pores, cracks filled with ice and frost crystals come out. */
export function hide(o: Look = {}): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), P = varying(o.laid ? attribute(o.laid, 'vec3') : positionGeometry) as N, n0 = normalize(varying(normalGeometry)) as N, B = o.baked ? attribute('color', 'vec4') as N : vec4(0.8, 0.85, 0.5, 1), H = pic('hide'), R = pic('pelt'), I = pic('ice'), k = o.size ?? 1, q = o.warp?.turn ? varying(o.warp.turn) as N : null, out = (v: N): N => q ? spin(normalize(q), v) : v;
  if (o.warp) m.positionNode = Fn(() => { if (o.warp!.turn) normalLocal.assign(normalize(spin(o.warp!.turn, normalGeometry))); return o.warp!.put(positionGeometry); })();
  const far = length(cameraPosition.sub(positionWorld)).toVar(), close = ramp(26, 5, far).toVar(), w = sides(o.laid ? normalize(varying(attribute(`${o.laid}N`, 'vec3'))) : n0).toVar();
  const look = Fn(() => {
    const a = tri(H, P.div(13 * k), w).b, b = tri(R, P.div(4.3 * k), w).b, big = fog(P.xz.add(P.y.mul(0.7)).mul(0.021)).r, hollow = B.b.sub(0.5).mul(2), pore = tri(R, P.div(1.15), w).b;
    const hue = o.hue ? o.hue(P, w) : mix(vec3(0.07, 0.064, 0.068), vec3(0.23, 0.205, 0.195), big), c = hue.mul(a.mul(0.85).add(0.35)).mul(b.mul(0.8).add(0.5)).mul(ramp(0.9, -0.1, hollow).mul(0.6).add(0.4)).mul(mix(float(1), pore.mul(1.15).add(0.42), close)).toVar();
    // The noise repeats; bent by a slower noise, it does not show.
    const stray = P.add(vec3(fog(P.xy.mul(0.0137)).r, fog(P.zy.mul(0.0171)).g, fog(P.xy.mul(0.0119).add(0.4)).b).sub(0.5).mul(o.laid ? 9 : 34)).toVar(), up = out(n0).y, grain = grit(stray, w, 0.073).g.mul(0.6).add(grit(stray, w, 0.191).r.mul(0.4)), fine = grit(stray, w, 0.67).r, dust = grit(stray, w, 2.7).g, snow = ramp(0.55, 0.82, up.mul(0.95).add(grain.sub(0.5).mul(0.6)).add(fine.sub(0.5).mul(0.35)).add(dust.sub(0.5).mul(close.mul(0.3)))), rime = ramp(0.38, 0.92, grain.mul(0.7).add(hollow.mul(-0.5)).add(b.mul(0.3)).add(up.mul(0.25))).mul(0.32);
    return vec4(c, max(snow, rime).mul(o.white ?? 1));
  })().toVar();
  // Cracks in the skin, with ice in them that has pushed them open.
  const crack = Fn(() => { const t = tri(I, P.div(5.7 * k), w); return ramp(0.55, 0.95, t.g).mul(ramp(0.4, 0.62, grit(P, w, 0.05).g)); })().toVar(), rough = property('float', `eRough${++made}`), glow = property('vec3', `eGlow${made}`);
  m.colorNode = Fn(() => { const c = mix(mix(look.xyz, vec3(0.62, 0.7, 0.78), look.w.mul(0.92)), vec3(0.2, 0.33, 0.39), crack.mul(0.55)).toVar(); rough.assign(mix(mix(float(0.6), float(0.9), look.w), float(0.22), crack.mul(0.8))); glow.assign(vec3(0)); o.over?.({ c, rough, glow, p: P, white: look.w, w }); return vec4(c, 1); })();
  const bump = Fn(() => { const g = grit(P.add(grit(P, w, 0.043).xyz.sub(0.5).mul(17)), w, 0.171), drift = vec3(g.r.sub(0.5), 0, g.g.sub(0.5)); return relief(H, P.div(13 * k), w).mul(1.7).add(relief(R, P.div(4.3 * k), w).mul(1.5)).add(relief(R, P.div(1.15), w).mul(close.mul(1.3))).add(relief(H, P.div(0.62), w).mul(ramp(12, 3, far).mul(0.9))).mul(look.w.mul(0.94).oneMinus()).add(drift.mul(look.w.mul(0.6))); })();
  m.normalNode = normalize(transformNormalToView(normalize(out(n0.add(bump))))); m.roughnessNode = rough; m.metalnessNode = float(0); m.aoNode = B.r.mul(B.r.mul(0.4).add(0.6));
  if (o.baked) (m as unknown as { receivedShadowNode: N }).receivedShadowNode = Fn(([s]: N[]) => s.mul(B.g));
  if (o.mask) m.maskNode = o.mask(P);
  // The light behind him catches in the frost along his outline; frost crystals wink from near.
  const eye = normalize(cameraPosition.sub(positionWorld)), edge = dot(normalize(normalWorld), eye).abs().oneMinus().pow(4), stray = P.xz.add(P.yy.mul(vec2(0.83, 0.37))), wink = /* strewn, or the tile of the noise is seen as rows of dots */ fog(stray.mul(2.3).add(fog(stray.mul(0.19)).rg.mul(3.1)).add(fog(stray.mul(0.71).add(0.4)).gr.mul(0.9)).add(eye.xy.mul(0.6))).r.pow(9).mul(ramp(0.48, 0.66, fog(stray.mul(0.53)).g)).mul(look.w).mul(close).mul(ramp(0.5, 0.62, grit(P, w, 0.29).g)); m.emissiveNode = COLD.mul(edge).mul(B.g).mul(dot(eye, L).negate().mul(0.5).add(0.5)).mul(0.5).add(COLD.mul(wink).mul(1.6)).add(glow).add(look.xyz.mul(normalize(normalWorld).z.mul(0.6).add(0.4).max(0).pow(2)).mul(normalize(normalWorld).y.mul(-0.45).add(0.6)).mul(vec3(0.8, 0.95, 1.1)).mul(o.bounce ?? 0.2)); return calm(m);
}

export interface Frame { p: Vector3; q: Quaternion; /** Thickness against the carving. */ s: number }
/** Stone laid along a line, and the line can move: every vertex keeps its number `aOn` along it. The number may also run through several lines, one after another. */
export class Chain implements Warp {
  readonly rest: Frame[]; readonly now: Frame[]; private from: Vector4[]; private at: Vector4[]; private by: Vector4[]; private A: N; private F: N; private Q: N; private i: N; private f: N; turn: N;
  constructor(rest: Frame[]) {
    this.rest = rest; this.now = rest.map(f => ({ p: f.p.clone(), q: f.q.clone(), s: f.s })); this.from = rest.map(f => new Vector4(f.p.x, f.p.y, f.p.z, 0)); this.at = rest.map(() => new Vector4()); this.by = rest.map(() => new Vector4(0, 0, 0, 1)); this.F = uniformArray(this.from, 'vec4'); this.A = uniformArray(this.at, 'vec4'); this.Q = uniformArray(this.by, 'vec4');
    const on = attribute('aOn', 'float') as N; this.i = on.floor().min(rest.length - 2).toInt(); this.f = on.sub(on.floor().min(rest.length - 2)); this.turn = normalize(mix(this.Q.element(this.i), this.Q.element(this.i.add(1)), this.f)); this.push();
  }
  put(p: N): N { const { i, f } = this, A = mix(this.A.element(i), this.A.element(i.add(1)), f) as N, o = p.sub(mix(this.F.element(i), this.F.element(i.add(1)), f).xyz); return A.xyz.add(spin(this.turn, o.mul(A.w))); }
  private q = new Quaternion();
  /** Hands `now` to the picture. */
  push() { this.now.forEach((f, i) => { const s = f.s / this.rest[i].s; this.at[i].set(f.p.x, f.p.y, f.p.z, s); this.q.copy(this.rest[i].q).invert().premultiply(f.q); const o = this.by[Math.max(0, i - 1)], d = i && o.x * this.q.x + o.y * this.q.y + o.z * this.q.z + o.w * this.q.w < 0 ? -1 : 1; this.by[i].set(this.q.x * d, this.q.y * d, this.q.z * d, this.q.w * d); }); }
  /** Which number each vertex has, among the frames `a` to `b`: the nearest place on the line between them. */
  number(g: BufferGeometry, a = 0, b = this.rest.length - 1) {
    const p = g.getAttribute('position'), on = new Float32Array(p.count), v = V(), d = V(), e = V(); for (let n = 0; n < p.count; n++) { v.fromBufferAttribute(p, n); let best = 1e9; for (let i = a; i < b; i++) { const A = this.rest[i].p, B = this.rest[i + 1].p; d.subVectors(B, A); const f = cl(e.subVectors(v, A).dot(d) / d.lengthSq()), l = e.addScaledVector(d, -f).length(); if (l < best) { best = l; on[n] = i + f; } } } g.setAttribute('aOn', new BufferAttribute(on, 1)); return g;
  }
}
const X = V(), Y = V(), Z = V(), M = new Matrix4();
/** A turn whose +Z goes along `t` and whose +Y is as near to `up` as can be. */
export const facing = (t: Vector3, up = UP, out = new Quaternion()) => { Z.copy(t).normalize(); X.crossVectors(up, Z); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X); return out.setFromRotationMatrix(M.makeBasis(X, Y, Z)); };
/** Frames along points: each looks to the next. */
export const along = (P: Vector3[], s: number | ((i: number) => number) = 1, up = UP): Frame[] => P.map((p, i) => ({ p: p.clone(), q: facing(V().subVectors(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]), up), s: typeof s === 'number' ? s : s(i) }));

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** A carved piece of the Dis level, as plain numbers in his frame. */
export async function piece(name: 'him' | 'head' | 'dead'): Promise<BufferGeometry[]> {
  const g = await loader.loadAsync(`${DIR}${name}.glb`), all: Mesh[] = []; g.scene.updateMatrixWorld(true); g.scene.traverse((o: Object3D) => { if ((o as Mesh).isMesh) all.push(o as Mesh); });
  return all.sort((a, b) => a.name < b.name ? -1 : 1).map(o => { const q = o.geometry; for (const k of ['position', 'normal']) { const a = q.getAttribute(k), f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } q.setAttribute(k, new BufferAttribute(f, 3)); } q.applyMatrix4(o.matrixWorld); if (!q.getAttribute('color')) q.setAttribute('color', new BufferAttribute(new Float32Array(q.attributes.position.count * 4).fill(1), 4)); return q; });
}
/** Cuts a carving into pieces: `of` names the piece each triangle goes to, by its middle. */
export function part<K extends string>(g: BufferGeometry, of: (p: Vector3) => K): Record<K, BufferGeometry> {
  const p = g.getAttribute('position'), ix = g.index!, lists = new Map<K, number[]>(), v = V(), e = V(); for (let t = 0; t < ix.count; t += 3) { v.set(0, 0, 0); for (let c = 0; c < 3; c++) v.add(e.fromBufferAttribute(p, ix.getX(t + c))); const k = of(v.divideScalar(3)); let l = lists.get(k); if (!l) lists.set(k, l = []); l.push(ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)); }
  const out = {} as Record<K, BufferGeometry>; for (const [k, l] of lists) { const to = new Map<number, number>(), I = l.map(i => { let n = to.get(i); if (n === undefined) to.set(i, n = to.size); return n; }), h = new BufferGeometry(); for (const name of ['position', 'normal', 'color']) { const a = g.getAttribute(name), z = a.itemSize, f = new Float32Array(to.size * z); for (const [i, n] of to) for (let c = 0; c < z; c++) f[n * z + c] = a.getComponent(i, c); h.setAttribute(name, new BufferAttribute(f, z)); } h.setIndex(I); out[k] = h; } return out;
}
export const mesh = (g: BufferGeometry, m: Material, name: string, shadow = false) => { const o = new Mesh(g, m); o.name = `emperor-${name}`; o.castShadow = shadow; o.receiveShadow = true; o.frustumCulled = false; return o; };
export { positionLocal, vec2 };
