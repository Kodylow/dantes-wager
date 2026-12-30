import { BufferAttribute, BufferGeometry, CatmullRomCurve3, DoubleSide, Matrix4, MeshPhysicalNodeMaterial, type MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mx_noise_float as noise } from '../../../noise.ts';
import type { Told } from './body-skin.ts';
type N = any; const { abs, attribute, float, max, mix, smoothstep, varying, vec3 } = TSL as unknown as Record<string, N>, mx = noise as unknown as (p: N) => N;

// His horns, drawn as horns grow: thick and grey with old layers at the brow, bent, and thin and black to a point. All in metres on the sculpture, the right one; `t` runs from the brow, 0, to the point, 1.
const V = (x: number, y: number, z: number) => new Vector3(x, y, z), SPINE = new CatmullRomCurve3([V(0.115, 1.732, -0.172), V(0.2, 1.733, -0.2), V(0.29, 1.72, -0.219), V(0.375, 1.713, -0.257), V(0.444, 1.727, -0.322), V(0.482, 1.77, -0.396), V(0.489, 1.827, -0.452)], false, 'centripetal');
const lift = (h: number, i: number) => { const s = Math.sin(h * 127.1 + i * 311.7) * 43758.5453; return s - Math.floor(s); }, ease = (x: number) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const cell = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Soft grain, -1 to 1. */
const soft = (x: number, y: number, z: number) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = ease(x - i), b = ease(y - j), c = ease(z - k); let s = 0; for (let n = 0; n < 8; n++) s += cell(i + (n & 1), j + (n >> 1 & 1), k + (n >> 2)) * (n & 1 ? a : 1 - a) * (n >> 1 & 1 ? b : 1 - b) * (n >> 2 ? c : 1 - c); return s * 2 - 1; };
const thick = (t: number) => 0.0015 + 0.061 * (1 - Math.max(0, t) ** 2.1) + 0.012 * Math.exp(-Math.max(0, t) / 0.07);
/** How far a splinter stands out of the break, 0 to 1, going round it: long and short, none like its neighbour, and all of them longer on one side. */
const splinters = (seed: number) => {
  const n = 11, at: number[] = []; let sum = 0; for (let i = 0; i < n; i++) at.push(sum += 0.45 + lift(seed, i)); return (o: number) => {
    const u = ((o / (Math.PI * 2)) % 1 + 1) % 1 * sum; let i = 0; while (i < n - 1 && at[i] < u) i++; const a = i ? at[i - 1] : 0, x = (u - a) / (at[i] - a), p = 0.25 + 0.5 * lift(seed, i + 40), saw = x < p ? x / p : (1 - x) / (1 - p), high = 0.3 + 0.7 * lift(seed, i + 80);
    return 0.4 * (0.5 + 0.5 * Math.cos(o - 1.1)) + 0.6 * high * saw ** 1.35 + 0.035 * soft(Math.cos(o) * 13, Math.sin(o) * 13, seed);
  };
};
/** `whole`: as he grew it. `stub`: what stays on his head. `piece`: what comes away, its root torn, hollow, with the bone that filled it. `slim`: how much of its thickness it keeps. */
export function hornShape(kind: 'whole' | 'stub' | 'piece', seed = 1, slim = 1): BufferGeometry {
  const round = kind === 'whole' ? 72 : 112, long = kind === 'stub' ? 40 : 110, jag = splinters(kind === 'whole' ? seed : 3), P: number[] = [], G: number[] = [], K: number[] = [], F: number[] = [], up = V(0, 1, 0), c = V(0, 0, 0), T = V(0, 0, 0), side = V(0, 0, 0), top = V(0, 0, 0), broken = kind !== 'whole', way = kind === 'stub' ? -1 : 1;
  const place = (t: number, o: number, r: number) => { const u = Math.min(1, Math.max(0, t)); SPINE.getPointAt(u, c); SPINE.getTangentAt(u, T); if (t < 0) c.addScaledVector(T, t * 0.5); side.crossVectors(T, up).normalize(); top.crossVectors(side, T); const x = Math.cos(o), y = Math.sin(o); c.addScaledVector(side, x * r).addScaledVector(top, y * r * 0.86); P.push(c.x, c.y, c.z); };
  // Layers that have split along the grain, and lifted here and there; at the brow a few worn swellings, none of them a ring.
  const rough = (t: number, o: number) => { const x = Math.cos(o + t * 1.1), y = Math.sin(o + t * 1.1), s = soft(x * 3.1 + 9, y * 3.1 + seed * 5, t * 3.4), a = 1 - Math.min(1, Math.abs(s) / 0.13), s2 = soft(x * 7 + 31, y * 7 + seed, t * 6), b = 1 - Math.min(1, Math.abs(s2) / 0.16), f = soft(x * 4.2 + 3, y * 4.2, t * 9 + seed), leaf = f > 0.12 ? Math.min(1, (f - 0.12) / 0.05) : 0; return 1 - 0.12 * a * ease((1 - t) * 3) - 0.05 * b + 0.045 * leaf * ease((1.05 - t) * 2.5) + 0.05 * soft(x * 1.3, y * 1.3 + seed, t * 11) * ease((0.6 - t) * 2.5); };
  const row = (f: (o: number) => { t: number; r: number; k: number; x?: number }) => { const at = P.length / 3; for (let i = 0; i < round; i++) { const o = i / round * Math.PI * 2, q = f(o); place(q.t, o, q.r * slim); G.push(Math.cos(o + q.t * 1.1) * (q.x ?? 1), Math.sin(o + q.t * 1.1) * (q.x ?? 1)); K.push(q.t, q.k); } return at; };
  const sew = (a: number, b: number, flip = false) => { for (let i = 0; i < round; i++) { const j = (i + 1) % round, q = [a + i, b + i, a + j, a + j, b + i, b + j]; if (flip) q.reverse(); F.push(...q); } };
  const edge = (o: number) => kind === 'stub' ? 0.16 + 0.17 * jag(o) : 0.29 - 0.19 * jag(o), start = kind === 'stub' ? 0.02 : 0.2, end = kind === 'stub' ? -0.12 : 1, knee = 0.3, line = (v: number) => start + (end - start) * v;
  let last = -1; for (let i = 0; i <= long; i++) { const v = i / long, now = row(o => { let t = kind === 'whole' ? -0.12 + 1.12 * v : v < knee ? edge(o) + (line(knee) - edge(o)) * v / knee : line(v); const e = edge(o), d = broken ? Math.abs(t - e) : 1; t = Math.min(t, 1); /* A splinter's own end is bent out or in. */ const bent = broken ? (soft(Math.cos(o) * 2.3, Math.sin(o) * 2.3, 7) * 0.26 + 0.05) * (1 - ease(d / 0.1)) : 0; return { t, r: thick(t) * rough(t, o) * (1 + bent), k: Math.min(0.99, d) }; }); if (last >= 0) sew(last, now, way > 0); last = now; }
  if (broken) {
    const deep = kind === 'stub' ? 0.17 : 0.275, rim = 7, core = 9; last = -1;
    for (let i = 0; i <= rim + core; i++) {
      const now = row(o => { const e = edge(o), far = deep - way * 0.02 * soft(Math.cos(o) * 5, Math.sin(o) * 5, 3);
        if (i <= rim) { const u = i / rim, t = e + (far - e) * u, d = Math.abs(t - e), bent = (soft(Math.cos(o) * 2.3, Math.sin(o) * 2.3, 7) * 0.26 + 0.05) * (1 - ease(d / 0.1)); return { t, r: thick(t) * rough(t, o) * (1 + bent) * (1 - 0.34 * Math.min(1, d / 0.05 + u * 0.12)), k: 2 + 0.3 * u }; }
        const u = (i - rim) / core, x = 0.64 * (1 - u), pit = soft(Math.cos(o) * x * 14, Math.sin(o) * x * 14, 5); return { t: far + way * (0.1 * ease(u * 1.5 - 0.35) - 0.035 * Math.max(0, pit) - 0.05 * (1 - Math.abs(u * 5 - 1) > 0 ? 1 - Math.abs(u * 5 - 1) : 0) * (0.4 + 0.6 * Math.max(0, soft(Math.cos(o) * 4, Math.sin(o) * 4, 21)))), r: thick(far) * Math.max(0.01, x) * (1 + 0.1 * pit), k: 3, x: x / 0.64 }; });
      if (last >= 0) sew(last, now, way < 0); last = now;
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(G), 2)); g.setAttribute('uv1', new BufferAttribute(new Float32Array(K), 2)); g.setIndex(F); g.computeVertexNormals(); return g;
}
/** Carries a shape through a matrix, and turns it inside right again where that is a looking-glass. */
export function carried(g: BufferGeometry, m: Matrix4): BufferGeometry { g.applyMatrix4(m); if (m.determinant() < 0) { const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } g.computeVertexNormals(); } return g; }
/** For Dante's hand: his fist at the origin, the point up, bent towards -Z, one metre long. */
export function carriedPiece(): BufferGeometry {
  const a = SPINE.getPointAt(0.12), b = SPINE.getPointAt(1), y = b.clone().sub(a), l = y.length(), mid = SPINE.getPointAt(0.55).sub(a.clone().add(b).multiplyScalar(0.5)); y.divideScalar(l); const z = mid.addScaledVector(y, -mid.dot(y)).normalize(), x = new Vector3().crossVectors(y, z), at = SPINE.getPointAt(0.42);
  return carried(hornShape('piece', 2, 0.72), new Matrix4().makeBasis(x, y, z).setPosition(at).invert().premultiply(new Matrix4().makeScale(1 / l, 1 / l, 1 / l)));
}

/** Horn, and at a break the bone in it. It is dry: blood is only ever a few threads on it, that run with the grain. */
export function hornStuff(T: Told): MeshStandardNodeMaterial {
  const m = new MeshPhysicalNodeMaterial({ side: DoubleSide, /* Old horn has no gloss, and he is lit hard: with it the black of the point went white. */ specularIntensity: 0.25 }), u = T as unknown as Record<keyof Told, N>, g = varying(attribute('uv', 'vec2')) as N, h = varying(attribute('uv1', 'vec2')) as N, t = h.x, S = (a: number, b: number, x: N): N => smoothstep(a, b, x), n = (k: number, l: number, o = 0): N => mx(vec3(g.mul(k), t.mul(l).add(o)));
  const broad = n(2.2, 5).toVar(), split = abs(n(6, 3.2, 4)).toVar(), hair = abs(n(15, 6, 9)).toVar(), fibre = n(34, 9, 2).mul(0.5).add(0.5).toVar(), leaf = n(5, 13, 17).toVar(), inside = S(1.5, 2, h.y), core = S(2.2, 2.7, h.y);
  const crack = S(0.075, 0.0, split).mul(0.85).toVar(), line = S(0.07, 0.01, hair).mul(0.6).toVar(), dark = t.add(broad.mul(0.16)).add(fibre.sub(0.5).mul(0.1));
  let c: N = mix(vec3(0.17, 0.152, 0.13), vec3(0.052, 0.045, 0.039), S(0.1, 0.4, dark)); c = mix(c, vec3(0.0085, 0.008, 0.0085), S(0.36, 0.64, dark)); c = c.mul(fibre.mul(0.75).add(0.6)).mul(S(0.05, 0.2, leaf).mul(0.4).add(0.85)); c = c.mul(float(1).sub(max(crack, line).mul(0.82)));
  // What broke is pale and stringy; what was within is bone, full of holes.
  const strings = n(42, 3, 30).mul(0.5).add(0.5), hole = S(-0.05, 0.3, n(15, 40, 5)).max(S(0.1, 0.4, n(6, 20, 61))), bone = mix(vec3(0.33, 0.275, 0.2), vec3(0.05, 0.034, 0.026), hole.mul(0.85)); c = mix(c, mix(vec3(0.27, 0.215, 0.15).mul(strings.mul(1.1).add(0.2)).mul(S(2.32, 2, h.y).mul(0.7).add(0.3)), bone.mul(S(0.1, 0.9, g.length()).mul(0.62).add(0.2)), core), inside);
  // Threads of blood from the break, and what has dried in the cracks towards the point.
  const lane = n(11, 1.1, 50), far = n(5, 0.4, 70).mul(0.5).add(0.5).mul(0.42), thread = S(0.4, 0.47, lane).mul(S(0.02, -0.02, h.y.sub(far))).mul(float(1).sub(core)), old = S(0.045, 0.0, split).mul(S(0.35, 0.8, t)).mul(u.gore.min(1)).mul(S(0, 0.3, broad)).mul(0.7);
  c = mix(c, vec3(0.055, 0.004, 0.0035), thread.mul(0.92)); c = mix(c, vec3(0.028, 0.006, 0.005), old); m.colorNode = c;
  m.roughnessNode = mix(mix(float(0.9), float(0.7), S(0.45, 0.85, t)).add(fibre.sub(0.5).mul(0.16)), float(0.9), inside).sub(thread.mul(0.5)); m.metalnessNode = float(0); return m;
}
/** Which of it is drawn. `hide`: where his hide is; what is rooted in that goes with it. The rest stays whole, but for what comes close before the lens (`near`); and from within its shell is never seen. */
export function hornSeen(hide: N, near: N, stub: boolean): N { const h = varying(attribute('uv1', 'vec2')) as N; return (TSL.frontFacing as N).or(h.y.greaterThan(1.5)).and(stub ? hide : hide.or(h.x.greaterThan(0.16).and(near))); }
