import { Bone, BufferAttribute, BufferGeometry, Float32BufferAttribute, Matrix4, Mesh, MeshStandardMaterial, Quaternion, RepeatWrapping, Skeleton, SkinnedMesh, Texture, TextureLoader, Uint16BufferAttribute, Vector3, type Material } from 'three/webgpu';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** The sculptures of Cacus and of his dragon (tools/assets/cacus.py), and the bones laid in them here. Their own frame: metres, Y up, +Z ahead, the left at +X; the ground at 0 under the man's middle. */
export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (u: number) => { u = cl(u); return u * u * (3 - 2 * u); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** `[parent, x, y, z, how thick it is there, the end if nothing hangs on it]`. */
export type Tree = Record<string, readonly [parent: string | null, at: Vector3, thick: number, end?: Vector3]>;
const S = 6.95, B = (x: number, y: number, z: number) => V(x * S, (y + 0.5) * S, z * S + 0.24);
/** The man and the horse. It is grown a finger's breadth to his right: `MID`. */
export const MID = -0.01 * S;
const leg = (l: string, on: string, p: Vector3[], thick: number[]): Tree => ({ [`${l}0`]: [on, p[0], thick[0]], [`${l}1`]: [`${l}0`, p[1], thick[1]], [`${l}2`]: [`${l}1`, p[2], thick[2]], [`${l}3`]: [`${l}2`, p[3], thick[3], p[4]] });
const chain = (n: string, on: string, p: Vector3[], thick: number[]): Tree => Object.fromEntries(p.slice(0, -1).map((q, i) => [`${n}${i}`, [i ? `${n}${i - 1}` : on, q, thick[i], i === p.length - 2 ? p[i + 1] : undefined] as const]));
export const BODY: Tree = {
  Croup: [null, B(-0.01, 0.075, -0.235), 1.05], Barrel: ['Croup', B(-0.01, 0.055, -0.07), 1.05], Withers: ['Barrel', B(-0.01, 0.04, 0.115), 1.02, B(-0.01, 0.03, 0.25)],
  Waist: ['Withers', B(-0.01, 0.165, 0.165), 0.8], Chest: ['Waist', B(-0.01, 0.27, 0.15), 0.85], Yoke: ['Chest', B(-0.01, 0.375, 0.13), 0.8, B(-0.01, 0.42, 0.2)], Neck: ['Yoke', B(-0.01, 0.425, 0.23), 0.36], Head: ['Neck', B(-0.01, 0.425, 0.32), 0.52, B(-0.01, 0.4, 0.4)],
  ...chain('Hair', 'Head', [B(-0.01, 0.44, 0.45), B(-0.01, 0.345, 0.455), B(-0.01, 0.25, 0.43), B(-0.01, 0.13, 0.385)], [0.25, 0.3, 0.3]),
  ...chain('Tail', 'Croup', [B(-0.01, 0.11, -0.365), B(-0.01, 0.0, -0.41), B(-0.01, -0.13, -0.415), B(-0.01, -0.27, -0.415), B(-0.01, -0.44, -0.425)], [0.25, 0.4, 0.45, 0.45]),
  ArmL: ['Yoke', B(0.158, 0.395, 0.115), 0.42], ElbowL: ['ArmL', B(0.213, 0.2, 0.12), 0.33], HandL: ['ElbowL', B(0.25, 0.005, 0.195), 0.24], GripL: ['HandL', B(0.25, -0.058, 0.215), 0.24, B(0.235, -0.115, 0.215)],
  ArmR: ['Yoke', B(-0.178, 0.395, 0.115), 0.42], ElbowR: ['ArmR', B(-0.233, 0.2, 0.12), 0.33], HandR: ['ElbowR', B(-0.26, 0.005, 0.18), 0.24], GripR: ['HandR', B(-0.255, -0.058, 0.2), 0.24, B(-0.24, -0.115, 0.2)],
  /* The point of the elbow: it turns half as far as the forearm does, so the arm keeps its thickness there. */ KnobL: ['ArmL', B(0.213, 0.2, 0.12), 0.1], KnobR: ['ArmR', B(-0.233, 0.2, 0.12), 0.1],
  ...leg('HL', 'Croup', [B(0.07, 0.03, -0.265), B(0.09, -0.09, -0.235), B(0.076, -0.235, -0.345), B(0.07, -0.41, -0.345), B(0.082, -0.49, -0.3)], [0.72, 0.48, 0.22, 0.3]), ...leg('HR', 'Croup', [B(-0.09, 0.03, -0.265), B(-0.105, -0.09, -0.24), B(-0.092, -0.235, -0.342), B(-0.093, -0.41, -0.335), B(-0.102, -0.49, -0.29)], [0.72, 0.48, 0.22, 0.3]),
  ...leg('FL', 'Withers', [B(0.085, 0.045, 0.2), B(0.083, -0.08, 0.175), B(0.08, -0.255, 0.203), B(0.087, -0.41, 0.21), B(0.096, -0.49, 0.265)], [0.6, 0.36, 0.22, 0.32]), ...leg('FR', 'Withers', [B(-0.105, 0.045, 0.19), B(-0.1, -0.08, 0.155), B(-0.096, -0.255, 0.178), B(-0.105, -0.41, 0.188), B(-0.112, -0.49, 0.24)], [0.6, 0.36, 0.22, 0.32]),
};
/** The dragon was grown small; so big it sits on him. */ const GREAT = 1.4, L = 4.7 * GREAT, D = (x: number, y: number, z: number) => V(x * L, y * L, z * L), limb = (n: string, on: string, p: Vector3[], t: number[]): Tree => chain(n, on, p, t);
export const DRAGON: Tree = {
  Hip: [null, D(-0.005, -0.05, -0.02), 0.36], Rib: ['Hip', D(-0.005, -0.035, 0.1), 0.4], ...chain('Neck', 'Rib', [D(-0.005, -0.03, 0.2), D(-0.005, 0.05, 0.255), D(-0.005, 0.125, 0.3), D(-0.005, 0.175, 0.335)], [0.4, 0.27, 0.22]), Skull: ['Neck2', D(-0.005, 0.185, 0.35), 0.3, D(-0.005, 0.21, 0.48)], Jaw: ['Skull', D(-0.005, 0.17, 0.37), 0.14, D(-0.005, 0.135, 0.49)],
  ...chain('Tail', 'Hip', [D(-0.005, -0.09, -0.09), D(-0.008, -0.145, -0.17), D(-0.01, -0.195, -0.26), D(-0.01, -0.23, -0.35), D(-0.01, -0.235, -0.43), D(-0.01, -0.22, -0.5)], [0.3, 0.2, 0.15, 0.1, 0.06]),
  ...limb('AL', 'Rib', [D(0.055, -0.05, 0.195), D(0.075, -0.115, 0.18), D(0.085, -0.215, 0.225), D(0.095, -0.24, 0.3)], [0.22, 0.14, 0.13]), ...limb('AR', 'Rib', [D(-0.065, -0.05, 0.195), D(-0.085, -0.115, 0.18), D(-0.09, -0.215, 0.225), D(-0.115, -0.24, 0.28)], [0.22, 0.14, 0.13]),
  ...limb('BL', 'Hip', [D(0.06, -0.09, -0.02), D(0.09, -0.15, -0.0), D(0.1, -0.2, -0.065), D(0.1, -0.24, 0.0)], [0.25, 0.16, 0.14]), ...limb('BR', 'Hip', [D(-0.07, -0.09, -0.02), D(-0.1, -0.15, -0.0), D(-0.105, -0.2, -0.065), D(-0.11, -0.24, 0.0)], [0.25, 0.16, 0.14]),
};

/** Bones without a tree in the scene: each is told where it is and how it is turned from how it was grown. */
export class Frame {
  readonly names: string[]; readonly rest: Vector3[]; readonly bones: Bone[]; readonly skeleton: Skeleton; readonly tree: Tree; private ix = new Map<string, number>();
  constructor(tree: Tree) { this.tree = tree; this.names = Object.keys(tree); this.names.forEach((n, i) => this.ix.set(n, i)); this.rest = this.names.map(n => tree[n][1].clone()); this.bones = this.names.map((n, i) => { const b = new Bone(); b.name = n; b.position.copy(this.rest[i]); b.updateMatrixWorld(true); return b; }); this.skeleton = new Skeleton(this.bones, this.rest.map(r => new Matrix4().makeTranslation(-r.x, -r.y, -r.z))); }
  at(n: string) { const i = this.ix.get(n); if (i === undefined) throw new Error(n); return i; }
  bone(n: string) { return this.bones[this.at(n)]; }
  /** Where a place on the sculpture is now, going with that bone; in the frame of the skeleton. */
  on(n: string, p: Vector3, out: Vector3) { const b = this.bone(n), r = this.rest[this.at(n)]; return out.copy(p).sub(r).applyQuaternion(b.quaternion).add(b.position); }
  end(n: string) { return this.tree[n][3]!; }
}
const ab = V(), ap = V();
const from = (p: Vector3, a: Vector3, b: Vector3) => { ab.subVectors(b, a); ap.subVectors(p, a); const t = cl(ap.dot(ab) / Math.max(1e-9, ab.lengthSq())); return Math.hypot(ap.x - ab.x * t, ap.y - ab.y * t, ap.z - ab.z * t); };
/** Which bones hold each point of the skin: the one it lies nearest to for its thickness, and those that hang on it or that it hangs on; and then the pull is spread along the skin. `own`: names that a place may belong to at all. */
export function weigh(g: BufferGeometry, F: Frame, own?: (p: Vector3, n: string) => boolean, soft = 5) {
  const P = g.getAttribute('position'), n = P.count, N = F.names, k = N.length, kids = N.map((m, i) => N.flatMap((q, j) => F.tree[q][0] === m && j !== i ? [j] : [])), up = N.map(m => F.tree[m][0] ? F.at(F.tree[m][0]!) : -1), ends = N.map((m, i) => F.tree[m][3] ? [F.tree[m][3]!] : kids[i].map(j => F.rest[j])), near = N.map((_, i) => new Set([i, up[i], ...kids[i]].filter(j => j >= 0)));
  // One point for every place: the seams of the paint are none in the flesh.
  const of = new Map<string, number>(), id = new Int32Array(n), first: number[] = []; for (let i = 0; i < n; i++) { const key = `${Math.round(P.getX(i) * 2000)},${Math.round(P.getY(i) * 2000)},${Math.round(P.getZ(i) * 2000)}`; let q = of.get(key); if (q === undefined) { of.set(key, q = first.length); first.push(i); } id[i] = q; }
  const m = first.length, of1 = new Int16Array(m); let W = new Float32Array(m * k); const p = V(), d = new Float32Array(k);
  for (let q = 0; q < m; q++) {
    p.fromBufferAttribute(P, first[q]); let best = 0, b = 1e9; for (let i = 0; i < k; i++) { d[i] = 1e9; if (own && !own(p, N[i])) continue; for (const e of ends[i]) d[i] = Math.min(d[i], from(p, F.rest[i], e) / F.tree[N[i]][2]); if (d[i] < b) { b = d[i]; best = i; } } of1[q] = best;
    let t = 0; for (const i of near[best]) { const w = d[i] > 1e8 ? 0 : (b / Math.max(d[i], 1e-3)) ** 7; W[q * k + i] = w; t += w; } for (const i of near[best]) W[q * k + i] /= t;
  }
  // Where the sculptor's clay has run together what is none of each other's, a tail and a heel, a hand and a hip, it is cut apart.
  const line = (i: number) => { const o = [i]; while (up[o[o.length - 1]] >= 0) o.push(up[o[o.length - 1]]); return o; }, apart = N.map((_, i) => N.map((_, j) => { const a = line(i), b = line(j), c = a.findIndex(x => b.includes(x)); return c < 0 ? 9 : c + b.indexOf(a[c]); })), loose = N.map(q => /^(Tail|Hair|Hand|Grip|Elbow)/.test(q)), alien = (a: number, b: number) => apart[a][b] > (loose[a] || loose[b] ? 2 : 3);
  { const I = g.index!, keep: number[] = []; for (let t = 0; t < I.count; t += 3) { const [a, b, c] = [0, 1, 2].map(k => of1[id[I.getX(t + k)]]); if (!alien(a, b) && !alien(b, c) && !alien(a, c)) keep.push(I.getX(t), I.getX(t + 1), I.getX(t + 2)); } g.setIndex(new BufferAttribute(new Uint32Array(keep), 1)); }
  const ix = g.index!, near2: Set<number>[] = Array.from({ length: m }, () => new Set()); for (let t = 0; t < ix.count; t += 3) for (let a = 0; a < 3; a++) { const u = id[ix.getX(t + a)], v = id[ix.getX(t + (a + 1) % 3)]; if (u !== v) { near2[u].add(v); near2[v].add(u); } }
  for (let r = 0; r < soft; r++) { const C = new Float32Array(W.length); for (let q = 0; q < m; q++) { const s = near2[q], h = s.size ? 0.5 / s.size : 0; for (let i = 0; i < k; i++) { let o = W[q * k + i] * (s.size ? 0.5 : 1); for (const v of s) o += W[v * k + i] * h; C[q * k + i] = o; } } W = C; }
  const J = new Uint16Array(n * 4), X = new Float32Array(n * 4), top = new Int32Array(m * 4), wt = new Float32Array(m * 4);
  for (let q = 0; q < m; q++) { let t = 0; for (let c = 0; c < 4; c++) { let b = -1, w = 1e-4; for (let i = 0; i < k; i++) if (W[q * k + i] > w) { w = W[q * k + i]; b = i; } if (b < 0) break; top[q * 4 + c] = b; wt[q * 4 + c] = w; t += w; W[q * k + b] = 0; } for (let c = 0; c < 4; c++) wt[q * 4 + c] /= t || 1; }
  for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) { J[i * 4 + c] = top[id[i] * 4 + c]; X[i * 4 + c] = wt[id[i] * 4 + c]; } g.setAttribute('skinIndex', new Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new Float32BufferAttribute(X, 4));
}
/** An elbow is a joint and no bend in a hose: above it all is the upper arm's, below it the forearm's, and the hand's breadth between goes with the point. */
function jointed(g: BufferGeometry, F: Frame) {
  const P = g.getAttribute('position'), J = g.getAttribute('skinIndex'), X = g.getAttribute('skinWeight'), p = V(); for (const s of ['L', 'R']) {
    const a = F.at(`Arm${s}`), e = F.at(`Elbow${s}`), k = F.at(`Knob${s}`), o = F.rest[e], d = V().subVectors(F.rest[F.at(`Hand${s}`)], F.rest[a]).normalize();
    for (let i = 0; i < P.count; i++) { let t = 0, w = 0, other = 0; for (let c = 0; c < 4; c++) { const j = J.getComponent(i, c), x = X.getComponent(i, c); if (j === a || j === e || j === k) t += x; else if (x > other) { other = x; w = j; } } if (t < 0.02) continue; const u = p.fromBufferAttribute(P, i).sub(o).dot(d), n = 1 - sm(Math.abs(u) / 0.3), r = 1 - t; J.setXYZW(i, u < 0 ? a : e, k, w, 0); X.setXYZW(i, t * (1 - n), t * n, r, 0); }
  }
}
/** A man's arm lies along a horse's shoulder and is none of it; a tail hangs between two legs; hair before a breast. */
const mine = (p: Vector3, n: string) => {
  const x = (p.x - MID) / S, y = p.y / S - 0.5, z = (p.z - 0.24) / S, ax = Math.abs(x), arm = /^(Arm|Elbow|Hand|Grip)/.test(n), left = x > 0;
  if (arm) return n.endsWith('L') === left && (y > 0.3 ? ax > 0.115 : ax > mix(0.178, 0.128, cl((y - 0.04) / 0.26))) ; if (ax > 0.215 && y < 0.25) return false;
  if (n.startsWith('Tail')) return z < -0.362 && ax < 0.075 || z < -0.375 && y > -0.2; if (n.startsWith('Hair')) return z > 0.335 && y < 0.46 && (z > 0.4 || y < 0.33) && (y > 0.3 || z > 0.32 + (0.3 - y) * 0.1);
  if (/^[HF][LR]/.test(n)) return n[1] === 'L' === left && (n[0] === 'H' ? z < -0.1 : z > 0.06 && z < 0.34) && y < (n[0] === 'H' ? 0.1 : 0.02);
  if (/^(Waist|Chest|Yoke|Neck|Head)$/.test(n)) return y > 0.12; return y < 0.24;
};
const lizard = (p: Vector3, n: string) => { const x = p.x / L + 0.005, z = p.z / L, y = p.y / L; if (/^[AB][LR]/.test(n)) return n[1] === 'L' === x > 0 && y < 0 && Math.abs(x) > 0.02 && (n[0] === 'A' ? z > 0.1 : z < 0.08); if (n === 'Jaw') return z > 0.345 && y < 0.178 + (z - 0.37) * 0.12 && y < 0.2; if (n === 'Skull') return z > 0.31; return true; };

export interface Grown { geometry: BufferGeometry; map: MeshStandardMaterial }
const at = (p: string) => new URL(`assets/body/${p}`, new URL(import.meta.env.BASE_URL, document.baseURI)).href;
let asked: Promise<void> | null = null; const got: { body?: Grown; dragon?: Grown } = {};
/** Undoes the packing: positions in metres. */
function plain(m: Mesh): Grown {
  m.updateWorldMatrix(true, false); const G = m.geometry, g = new BufferGeometry(), p = G.getAttribute('position'), n = G.getAttribute('normal'), u = G.getAttribute('uv'), N = p.count, P = new Float32Array(N * 3), O = new Float32Array(N * 3), U = new Float32Array(N * 2), v = V(), R = m.matrixWorld, q = new Quaternion().setFromRotationMatrix(R);
  for (let i = 0; i < N; i++) { v.fromBufferAttribute(p, i).applyMatrix4(R).toArray(P, i * 3); v.fromBufferAttribute(n, i).normalize().applyQuaternion(q).toArray(O, i * 3); U[i * 2] = u.getX(i); U[i * 2 + 1] = u.getY(i); } g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('normal', new Float32BufferAttribute(O, 3)); g.setAttribute('uv', new Float32BufferAttribute(U, 2)); g.setIndex(new BufferAttribute(new Uint32Array(G.index!.array), 1)); g.computeBoundingSphere(); return { geometry: g, map: m.material as MeshStandardMaterial };
}
/** Two pictures of hide, seen near: red and green which way it leans there, blue how deep it lies. */
export const HIDES = { pelt: new Texture(), hide: new Texture() }; for (const t of Object.values(HIDES)) { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; }
/** Fetched once, behind the level's loading screen. */
export const fetchCacus = (): Promise<void> => asked ??= (async () => {
  for (const [t, f] of [[HIDES.pelt, 'lucifer/pelt.webp'], [HIDES.hide, '../places/dis/hide.webp']] as const) { t.image = (await new TextureLoader().loadAsync(at(f))).image; t.needsUpdate = true; }
  const l = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), [b, d] = await Promise.all(['cacus.glb', 'cacus-dragon.glb'].map(f => l.loadAsync(at(f)))), one = (s: typeof b.scene) => { let m: Mesh | null = null; s.traverse(o => { if ((o as Mesh).isMesh) m = o as Mesh; }); return plain(m!); }; got.body = one(b.scene); got.dragon = one(d.scene); got.dragon.geometry.scale(GREAT, GREAT, GREAT);
  { const F = new Frame(BODY); weigh(got.body.geometry, F, mine, 6); jointed(got.body.geometry, F); } weigh(got.dragon.geometry, new Frame(DRAGON), lizard, 4);
})();
export const grown = (n: 'body' | 'dragon') => got[n];
export function skinned(g: Grown, F: Frame, m: Material) { const s = new SkinnedMesh(g.geometry, m); s.bind(F.skeleton, new Matrix4()); s.bindMode = 'detached'; s.bindMatrixInverse.identity(); s.frustumCulled = false; s.castShadow = s.receiveShadow = true; return s; }
