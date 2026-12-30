import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, MeshStandardNodeMaterial, SkinnedMesh, Vector3, type Skeleton } from 'three/webgpu';
import { attribute, cameraPosition, cameraProjectionMatrix, float, mix, modelWorldMatrix, modelWorldMatrixInverse, normalLocal, normalViewGeometry, positionLocal, smoothstep, uniform, varying, vec3, vec4 } from 'three/tsl';
import { rng } from '../../../sim/math.ts';

type N = any; // TSL's published types do not follow long chains.
/** Long hair, strand by strand. The file holds only the locks it was combed into (graphics-cards/hf/beatrice/second/hguide.py in the project files): for each, 36 points from the parting to the tip and which way is out. The strands are sown round them here, at load.
 *  A strand is a ribbon as wide as a hair looks, turned to the lens on the card, and never thinner than the pixel can hold. They lie in no order, so drawing only the first part of them thins the whole head evenly for a lens far off. */
const HAIRS = 17000, put = (a: Float32Array | Int8Array | Uint8Array | Uint32Array, i: number, x: number, y: number, z: number, w?: number, q?: number, r?: number) => { a[i] = x; a[i + 1] = y; a[i + 2] = z; if (w !== undefined) a[i + 3] = w; if (q !== undefined) { a[i + 4] = q; a[i + 5] = r!; } };
/** From where the lamp that shines on her stands, in the world. */
export const LAMP = uniform(new Vector3(0, 1, 0));

export function sow(file: ArrayBuffer, held: (y: number) => number, top: number, low: number): BufferGeometry {
  const [G, K] = new Int16Array(file, 0, 2) as unknown as [number, number], X = new Int16Array(file, 4, G * K * 3), M = new Int8Array(file, 4 + G * K * 6, G * K * 3), layer = new Uint8Array(file, 4 + G * K * 9, G), rand = rng(7), bell = () => (rand() + rand() + rand() + rand() - 2) * 1.73;
  const n = HAIRS * K * 2, pos = new Float32Array(n * 3), out = new Int8Array(n * 4), along = new Int8Array(n * 4), look = new Uint8Array(n * 4), bones = new Uint8Array(n * 4), share = new Uint8Array(n * 4), index = new Uint32Array(HAIRS * (K - 1) * 6), outer: number[] = [], inner: number[] = []; for (let g = 0; g < G; g++) (layer[g] ? outer : inner).push(g);
  const lock = Array.from({ length: G }, () => bell() * 0.09), p = new Float32Array(K * 3); let v = 0, f = 0;
  for (let i = 0; i < HAIRS; i++) {
    const from = rand() < 0.1 ? inner : outer, g = from[Math.floor(rand() * from.length)]!, a = rand() * 6.283, twist = bell() * 0.9, stray = rand() < 0.07 ? 0.004 + rand() * 0.016 : 0, r = Math.sqrt(rand()) * 0.0092, reach = 1 - rand() * rand() * 0.22, wave = 0.0011 * bell(), beat = 14 + rand() * 22, at = rand() * 6.283, tone = Math.min(1, Math.max(0, 0.5 + lock[g]! + bell() * 0.11 + (rand() < 0.06 ? 0.16 : 0))), wide = 0.55 + rand() * 0.45, deep = layer[g] ? 0.55 + 0.45 * Math.abs(Math.sin(a)) * r / 0.0092 : 0.3;
    for (let k = 0; k < K; k++) {
      const u = k / (K - 1), q = u * reach * (K - 1), j = Math.min(K - 2, Math.floor(q)), t = q - j, c = (g * K + j) * 3, P = (d: number) => (X[c + d]! * (1 - t) + X[c + 3 + d]! * t) / 16384, O = (d: number) => (M[c + d]! * (1 - t) + M[c + 3 + d]! * t) / 127;
      const dx = X[c + 3]! - X[c]!, dy = X[c + 4]! - X[c + 1]!, dz = X[c + 5]! - X[c + 2]!, l = Math.hypot(dx, dy, dz) || 1, mx = O(0), my = O(1), mz = O(2), bx = (my * dz - mz * dy) / l, by = (mz * dx - mx * dz) / l, bz = (mx * dy - my * dx) / l;
      /* A lock is tight at the parting, fullest by the jaw and drawn together at its end. */ const e = Math.min(1, u * 9), full = r * (0.45 + 0.55 * e) * (1 - 0.55 * Math.max(0, (u - 0.4) / 0.6) ** 1.4), w = a + twist * u, s = Math.cos(w) * full + wave * Math.sin(u * beat + at) * e, o = 0.0008 + Math.abs(Math.sin(w)) * full * 0.75 * e + stray * u * u;
      p[k * 3] = P(0) + bx * s + mx * o; p[k * 3 + 1] = P(1) + by * s + my * o; p[k * 3 + 2] = P(2) + bz * s + mz * o; const h = held(p[k * 3 + 1]!), round = Math.cos(w) * 0.55;
      for (let side = -1; side < 2; side += 2) { const y = v + k * 2 + (side + 1) / 2; put(pos, y * 3, p[k * 3]!, p[k * 3 + 1]!, p[k * 3 + 2]!); const nx = mx + bx * round, ny = my + by * round, nz = mz + bz * round, nl = Math.hypot(nx, ny, nz) || 1; put(out, y * 4, nx / nl * 127, ny / nl * 127, nz / nl * 127, 0); put(look, y * 4, tone * 255, u * 255, wide * Math.min(1, (1 - u) * 5 + 0.25) * 255, deep * 255); put(bones, y * 4, top, low, 0, 0); const b = Math.round(h * 255); put(share, y * 4, b, 255 - b, 0, 0); }
    }
    for (let k = 0; k < K; k++) { const A = Math.max(0, k - 1) * 3, B = Math.min(K - 1, k + 1) * 3, x = p[B]! - p[A]!, y = p[B + 1]! - p[A + 1]!, z = p[B + 2]! - p[A + 2]!, l = Math.hypot(x, y, z) || 1; for (let side = 0; side < 2; side++) put(along, (v + k * 2 + side) * 4, x / l * 127, y / l * 127, z / l * 127, side ? 127 : -127); if (k < K - 1) { const c = v + k * 2; put(index, f, c, c + 1, c + 2, c + 1, c + 3, c + 2); f += 6; } }
    v += K * 2;
  }
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(pos, 3)); geo.setAttribute('normal', new BufferAttribute(out, 4, true)); geo.setAttribute('along', new BufferAttribute(along, 4, true)); geo.setAttribute('look', new BufferAttribute(look, 4, true)); geo.setAttribute('skinIndex', new BufferAttribute(bones, 4)); geo.setAttribute('skinWeight', new BufferAttribute(share, 4, true)); geo.setIndex(new BufferAttribute(index, 1)); return geo;
}

/** Hair shines in two bands across it, not in a spot: a white one off its surface, and one its own colour, broader and nearer the tip, that went through it (after Kajiya, Kay and Marschner). All of it is worked out at the corners: a strand is about a pixel wide. */
export function strand(glow: N): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.62, metalness: 0 }), T = attribute('along', 'vec4') as N, L = attribute('look', 'vec4') as N, p = positionLocal as N, eye = (modelWorldMatrixInverse as N).mul(vec4(cameraPosition, 1)).xyz as N, to = eye.sub(p) as N, far = to.length() as N;
  const half = L.z.mul(0.00026).max(far.div((cameraProjectionMatrix as N).element(1).y).mul(0.00055)); m.positionNode = p.add(T.xyz.cross(to).normalize().mul(T.w).mul(half));
  const t = (modelWorldMatrix as N).mul(vec4(T.xyz, 0)).xyz.normalize() as N, w = (modelWorldMatrix as N).mul(vec4(p, 1)).xyz as N, V = (cameraPosition as N).sub(w).normalize() as N, S = (LAMP as N).normalize() as N, H = S.add(V).normalize() as N, nor = (modelWorldMatrix as N).mul(vec4(normalLocal, 0)).xyz.normalize() as N, lobe = (shift: N, n: number) => { const d = t.add(nor.mul(shift)).normalize().dot(H) as N; return d.mul(d).oneMinus().max(0).sqrt().pow(n); }, lit = smoothstep(-0.25, 0.6, nor.dot(S)) as N, own = L.x.sub(0.5).mul(0.16) as N;
  const root = smoothstep(0, 0.3, L.y).mul(0.45).add(0.55) as N, near = smoothstep(0.05, 0.125, p.xz.length()).mul(0.6).add(0.4) as N, tone = mix(vec3(0.20, 0.092, 0.026), vec3(0.86, 0.56, 0.22), L.x) as N, gold = tone.mul(root).mul(L.w).mul(near) as N;
  m.colorNode = varying(gold) as never; /* Turned to the lens, it must not be taken for the back of something. */ m.normalNode = normalViewGeometry as never; const edge = float(1).sub(nor.dot(V).abs()).pow(3) as N; m.emissiveNode = varying(vec3(1, 0.86, 0.62).mul(lobe(own.sub(0.06), 90)).mul(0.17).add(tone.mul(lobe(own.add(0.16), 18)).mul(0.40)).mul(lit).mul(L.w).mul(near).add(gold.mul(edge).mul(0.8)).mul(glow)) as never; return m;
}

/** How many of them a lens this far away (metres) is given. */
export function thin(o: SkinnedMesh, far: number) { const all = o.geometry.index!.count, one = all / HAIRS; o.geometry.setDrawRange(0, Math.max(0.12, Math.min(1, 3.6 / far)) * HAIRS >= HAIRS ? all : Math.floor(Math.max(0.12, 3.6 / far) * HAIRS) * one); }
export const wig = (geo: BufferGeometry, m: MeshStandardNodeMaterial, sk: Skeleton) => { const o = new SkinnedMesh(geo, m); o.name = 'beatrice-strands'; o.bind(sk, new Matrix4()); return o; };
