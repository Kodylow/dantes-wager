import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Quaternion, Uint16BufferAttribute, Vector3, type SkinnedMesh } from 'three/webgpu';
import { cl, Frame, mix, sm, skinned, V, type Tree } from './bones.ts';
import { leather } from './skin.ts';

/** Two wings of leather on bones: an upper arm, a forearm and four fingers each. Grown flat, out to the side, as big as they are: some six metres from the shoulder. */
const BIG = 1.16, P = { S: V(0, 0), E: V(1.15, 0.95), W: V(2.45, 1.75), root: V(0.05, -1.7), F: [[V(3.75, 2.6), V(5.3, 2.35)], [V(3.75, 1.35), V(5.15, 0.15)], [V(3.3, 0.55), V(4.05, -1.45)], [V(2.7, 0.3), V(2.55, -2.05)]] }, SIDES = [1, -1] as const;
for (const v of [P.E, P.W, P.root, ...P.F.flat()]) v.multiplyScalar(BIG);
const mir = (p: Vector3, s: number) => V(p.x * s, p.y, p.z);
const TREE: Tree = Object.fromEntries(SIDES.flatMap(s => { const n = s > 0 ? 'L' : 'R', q = (p: Vector3) => mir(p, s); return [[`${n}Root`, [null, V(), 1, q(P.root)]], [`${n}A`, [null, q(P.S), 1]], [`${n}E`, [`${n}A`, q(P.E), 1, q(P.W)]], ...P.F.flatMap((f, i) => [[`${n}F${i}`, [`${n}E`, q(P.W), 1]], [`${n}G${i}`, [`${n}F${i}`, q(f[0]), 1, q(f[1])]]])]; })) as unknown as Tree;
function shape(F: Frame): BufferGeometry {
  const p: number[] = [], web: number[] = [], J: number[] = [], W: number[] = [], ix: number[] = []; type W4 = [number, number][];
  const add = (q: Vector3, w: W4, a: number, b: number, c: number) => { p.push(q.x, q.y, q.z); web.push(a, b, c); for (let i = 0; i < 4; i++) { J.push(w[i]?.[0] ?? 0); W.push(w[i]?.[1] ?? 0); } return p.length / 3 - 1; };
  for (const s of SIDES) {
    const n = s > 0 ? 'L' : 'R', b = (k: string) => F.at(n + k), tube = (a: Vector3, c: Vector3, r0: number, r1: number, w0: W4, w1: W4, w2: W4) => { const d = c.clone().sub(a).normalize(), u = V(0, 0, 1), v = d.clone().cross(u), N = 8, R = 6, o: number[][] = []; for (let i = 0; i <= R; i++) { const k = i / R, r = mix(r0, r1, k) * (1 + 0.35 * Math.max(0, 1 - Math.abs(k * 2 - 1) * -1 - 1.75)); o.push(Array.from({ length: N }, (_, j) => { const t = j / N * Math.PI * 2; return add(mir(a.clone().lerp(c, k).addScaledVector(u, Math.cos(t) * r).addScaledVector(v, Math.sin(t) * r), s), k < 0.12 ? w0 : k > 0.88 ? w2 : w1, 0, k, 0); })); } for (let i = 0; i < R; i++) for (let j = 0; j < N; j++) { const k = (j + 1) % N, [A, B, C, D] = [o[i][j], o[i][k], o[i + 1][k], o[i + 1][j]]; ix.push(A, B, C, A, C, D); } };
    const one = (k: string): W4 => [[b(k), 1]], two = (k: string, l: string): W4 => [[b(k), 0.5], [b(l), 0.5]]; tube(P.S, P.E, 0.2, 0.14, one('A'), one('A'), two('A', 'E')); tube(P.E, P.W, 0.15, 0.1, two('A', 'E'), one('E'), one('E'));
    P.F.forEach((f, i) => { tube(P.W, f[0], 0.075, 0.055, two('E', `F${i}`), one(`F${i}`), two(`F${i}`, `G${i}`)); tube(f[0], f[1], 0.055, 0.014, two(`F${i}`, `G${i}`), one(`G${i}`), one(`G${i}`)); }); /* The claw at the wrist. */ tube(P.W, V(2.6, 2.35, 0.25), 0.07, 0.006, one('E'), one('E'), one('E'));
    const ray = (i: number, v: number): [Vector3, W4] => { const f = P.F[i], h = 0.47; return v < h ? [P.W.clone().lerp(f[0], v / h), v < 0.06 ? two('E', `F${i}`) : v > h - 0.06 ? two(`F${i}`, `G${i}`) : one(`F${i}`)] : [f[0].clone().lerp(f[1], (v - h) / (1 - h)), v < h + 0.06 ? two(`F${i}`, `G${i}`) : one(`G${i}`)]; };
    const merge = (a: W4, c: W4, k: number): W4 => { const m = new Map<number, number>(); for (const [j, w] of a) m.set(j, (m.get(j) ?? 0) + w * (1 - k)); for (const [j, w] of c) m.set(j, (m.get(j) ?? 0) + w * k); return [...m].sort((x, y) => y[1] - x[1]).slice(0, 4); };
    const patch = (at: (u: number, v: number) => [Vector3, W4], id: number, U = 8, H = 14) => { const o: number[][] = []; for (let i = 0; i <= U; i++) o.push(Array.from({ length: H + 1 }, (_, j) => { const u = i / U, v = j / H, [q, w] = at(u, v); return add(mir(q, s), w, Math.min(1, u * (1 - u) * 4), v, id + u); })); for (let i = 0; i < U; i++) for (let j = 0; j < H; j++) { const [A, B, C, D] = [o[i][j], o[i + 1][j], o[i + 1][j + 1], o[i][j + 1]]; ix.push(...(s > 0 ? [A, B, C, A, C, D] : [A, C, B, A, D, C])); } };
    for (let i = 0; i < 3; i++) patch((u, v) => { const k = v * (1 - 0.2 * 4 * u * (1 - u)), [a, x] = ray(i, k), [c, y] = ray(i + 1, k); return [a.lerp(c, u), merge(x, y, u)]; }, i);
    patch((u, v) => { const k = v * (1 - 0.16 * 4 * u * (1 - u)), top: [Vector3, W4] = u < 0.55 ? [P.W.clone().lerp(P.E, u / 0.55), one('E')] : [P.E.clone().lerp(P.S, (u - 0.55) / 0.45), one('A')], tip = ray(3, k), low: [Vector3, W4] = [P.S.clone().lerp(P.root, k), one('Root')], bot = tip[0].clone().lerp(low[0], sm(u)); /* From the last finger round to his side. */ const e = 1 - (1 - k) ** 2; return [top[0].clone().lerp(bot, u === 0 ? 1 : e), merge(top[1], merge(tip[1], low[1], sm(u)), u === 0 ? 1 : e)]; }, 3, 12, 12);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('aWeb', new Float32BufferAttribute(web, 3)); g.setAttribute('skinIndex', new Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new Float32BufferAttribute(W, 4)); g.setIndex(new BufferAttribute(new Uint32Array(ix), 1)); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
const Z = V(0, 0, 1), Y = V(0, 1, 0), X = V(1, 0, 0);
export class Wings {
  readonly F = new Frame(TREE); readonly mesh: SkinnedMesh; private q = new Quaternion(); private q2 = new Quaternion(); private a = V(); private Q = new Quaternion(); private R = new Quaternion();
  constructor() { this.mesh = skinned({ geometry: shape(this.F), map: null as never }, this.F, leather()); }
  /** `at`: the shoulder; `body`: how what it hangs on is turned; `open` 0 folded to 1 as wide as they go; `beat` radians up; `sweep` back; `tilt` over. */
  pose(side: 1 | -1, at: Vector3, body: Quaternion, open: number, beat: number, sweep: number, tilt: number, lag: number) {
    const F = this.F, n = side > 0 ? 'L' : 'R', shut = 1 - open, r = F.bone(`${n}Root`); r.position.copy(at); r.quaternion.copy(body); this.Q.copy(body).multiply(this.q.setFromAxisAngle(Y, side * sweep)).multiply(this.q.setFromAxisAngle(X, tilt)).multiply(this.q.setFromAxisAngle(Z, side * beat));
    const set = (k: string, on: string | null, turn: number, bow: number) => { const b = F.bone(n + k); this.R.copy(on ? F.bone(n + on).quaternion : this.Q).multiply(this.q.setFromAxisAngle(Z, side * turn)); if (bow) this.R.multiply(this.q2.setFromAxisAngle(this.a.set(side * 0.3, 1, 0).normalize(), side * bow)); if (on) F.on(n + on, F.rest[F.at(n + k)], this.a); else this.a.copy(at); b.position.copy(this.a); b.quaternion.copy(this.R); b.updateMatrixWorld(true); };
    r.updateMatrixWorld(true); set('A', null, shut * 0.55, lag * 0.2); set('E', 'A', -shut * 1.5, lag * 0.3); for (let i = 0; i < 4; i++) { set(`F${i}`, 'E', -shut * (1.75 - i * 0.42) + cl(open - 0.8) * 0.12, lag * 0.35 + 0.08); set(`G${i}`, `F${i}`, -shut * 0.25 - 0.05 * i, lag * 0.5 + 0.1); }
  }
}
