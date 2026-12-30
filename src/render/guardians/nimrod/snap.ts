import { BufferAttribute, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three/webgpu';

/** Where the horn on the left of his crown gives way: `up` runs along it, `from` its tip, metres. Farther down it is one stone with the crown. */
const UP = new Vector3(0.6, 0.8, 0.05).normalize(), FROM = 2.8;
const hash = (i: number) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
/** Parts that horn from the head it was grown with, and gives both a broken face. Every vertex gets `snap`: x is 1 on what comes away, y how raw the stone is there. Returns the middle of the break. */
export function snap(g: BufferGeometry): Vector3 {
  const P = g.getAttribute('position'), Nm = g.getAttribute('normal'), Uv = g.getAttribute('uv'), ix = g.index!, n = P.count, at = (i: number) => new Vector3().fromBufferAttribute(P, i), same = new Map<string, number>(), w = new Int32Array(n);
  let tip = 0, high = -Infinity; for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 2000)},${Math.round(P.getY(i) * 2000)},${Math.round(P.getZ(i) * 2000)}`; w[i] = same.get(k) ?? i; if (w[i] === i) same.set(k, i); if (P.getX(i) > 5 && P.getY(i) > high) { high = P.getY(i); tip = i; } }
  const base = at(tip).addScaledVector(UP, -FROM), above = (i: number) => (P.getX(i) - base.x) * UP.x + (P.getY(i) - base.y) * UP.y + (P.getZ(i) - base.z) * UP.z > 0;
  const by = new Map<number, number[]>(); for (let t = 0; t < ix.count; t += 3) { const v = [0, 1, 2].map(k => w[ix.getX(t + k)]); if (v.every(above)) for (const i of v) (by.get(i) ?? by.set(i, []).get(i)!).push(t); }
  // The sculpture has more than one skin there, one within the other: all of them go.
  const todo: number[] = [], o = new Vector3(); for (const i of by.keys()) { o.copy(at(i)).sub(base); const l = o.dot(UP); if (l > 1.2 && o.addScaledVector(UP, -l).length() < 0.9 && P.getX(i) > 4.9) todo.push(i); }
  const seen = new Set<number>(), off = new Set<number>(); while (todo.length) { const i = todo.pop()!; if (seen.has(i)) continue; seen.add(i); for (const t of by.get(i) ?? []) { off.add(t); for (let k = 0; k < 3; k++) todo.push(w[ix.getX(t + k)]); } }
  const pos = Array.from(P.array as Float32Array), nor = Array.from(Nm.array as Float32Array), tex = Array.from(Uv.array as Float32Array), mark = new Array<number>(n * 2).fill(0), I = Array.from(ix.array as Uint16Array), twin = new Map<number, number>(), edges = new Map<string, [number, number]>();
  const add = (p: Vector3, q: Vector3, u: number, v: number, away: number, raw: number) => { pos.push(p.x, p.y, p.z); nor.push(q.x, q.y, q.z); tex.push(u, v); mark.push(away, raw); return pos.length / 3 - 1; };
  for (const t of off) for (let k = 0; k < 3; k++) { const i = ix.getX(t + k); if (!twin.has(i)) twin.set(i, add(at(i), new Vector3().fromBufferAttribute(Nm, i), Uv.getX(i), Uv.getY(i), 1, 0)); I[t + k] = twin.get(i)!; edges.set(`${w[i]},${w[ix.getX(t + (k + 1) % 3)]}`, [w[i], w[ix.getX(t + (k + 1) % 3)]]); }
  // Round the break, and a jagged face over it on either side.
  const next = new Map<number, number>(); for (const [a, b] of edges.values()) if (!edges.has(`${b},${a}`)) next.set(a, b);
  const mid = new Vector3(); let count = 0; const left = new Set(next.keys()), u0 = Uv.getX(tip), v0 = Uv.getY(tip), X = new Vector3(0, 0, 1).cross(UP).normalize(), Y = new Vector3().crossVectors(UP, X);
  while (left.size) {
    const ring: number[] = []; let i = left.values().next().value as number; while (left.has(i)) { left.delete(i); ring.push(i); i = next.get(i)!; } if (ring.length < 3) continue; const R = ring.map(at), c = R.reduce((s, p) => s.add(p), new Vector3()).divideScalar(R.length); mid.addScaledVector(c, R.length); count += R.length;
    const inner = R.map((p, j) => p.clone().lerp(c, 0.42 + 0.2 * hash(j * 3)).addScaledVector(UP, 0.5 * hash(j) - 0.12)), top = c.clone().addScaledVector(UP, 0.42), face = (a: Vector3, b: Vector3, d: Vector3, ra: number, rb: number, rd: number) => { const q = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(d, a)).normalize(); if (q.dot(UP) < 0) q.negate(); for (const s of [0, 1]) { const m = q.clone().multiplyScalar(s ? -1 : 1), v = [[a, ra], [b, rb], [d, rd]].map(([p, r]) => { const o = (p as Vector3).clone().sub(c); return add(p as Vector3, m, u0 + o.dot(X) * 0.006, v0 + o.dot(Y) * 0.006, s, r as number); }); I.push(...v); } };
    R.forEach((p, j) => { const k = (j + 1) % R.length; face(p, R[k], inner[j], 0.35, 0.35, 1); face(R[k], inner[k], inner[j], 0.35, 1, 1); face(inner[j], inner[k], top, 1, 1, 1); });
  }
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(tex), 2)); g.setAttribute('snap', new BufferAttribute(new Float32Array(mark), 2)); g.setIndex(I); return mid.divideScalar(Math.max(1, count));
}

/** That horn, from the crack to where it comes to rest: it goes with the head until it breaks, then falls by itself, in Nimrod's own frame. */
export class Shed {
  readonly m = new Matrix4(); private p = new Vector3(); private was = new Vector3(); private v = new Vector3(); private q = new Quaternion(); private turn = new Vector3(); private s = new Vector3(); private a = new Vector3(); private n = new Vector3(); private d = new Quaternion(); private still = new Quaternion(); private back = new Matrix4(); private loose = false; /** Whether it has already been seen falling: come back to later, it has long lain there. */ private old = false; private c: Vector3;
  constructor(c: Vector3) { this.c = c; }
  /** `broken`: seconds since it broke, or 0. `floor`: how high the ground is at a place. */
  update(head: Matrix4, broken: number, floor: (x: number, z: number) => number, dt: number) {
    if (broken <= 0 || !this.loose) { this.p.copy(this.c).applyMatrix4(head); if (dt > 0) this.v.subVectors(this.p, this.was).divideScalar(dt).clampLength(0, 4); this.was.copy(this.p); this.m.copy(head); this.old = false; if (broken <= 0) { this.loose = false; return; } this.loose = true; head.decompose(this.a, this.q, this.s); this.v.add(this.a.set(2.6, 1.6, 3)); this.turn.set(0.7, 0.3, -1.3); }
    const late = broken > 3 && !this.old, steps = late ? 420 : Math.min(8, Math.ceil(dt / 0.017)), e = late ? 1 / 60 : steps ? dt / steps : 0, { p, v } = this; this.old = true;
    for (let i = 0; i < steps; i++) {
      v.y -= 9.8 * e; p.addScaledVector(v, e); this.q.premultiply(this.d.setFromAxisAngle(this.a.copy(this.turn).normalize(), this.turn.length() * e)); const y = floor(p.x, p.z) + 0.45; if (p.y > y) continue;
      // Down the heap it tumbles, stone on stone; on the flat it lies along the ground, not on its point.
      p.y = y; const n = this.n.set(floor(p.x - 0.6, p.z) - floor(p.x + 0.6, p.z), 1.2, floor(p.x, p.z - 0.6) - floor(p.x, p.z + 0.6)).normalize(), into = v.dot(n), hit = -into > 2.5, drag = Math.exp(-(hit ? 14 : 2.4) * e); if (into < 0) v.addScaledVector(n, -into * (hit ? 1.28 : 1)); v.multiplyScalar(drag); const fast = Math.hypot(v.x, v.z); if (fast < 0.8) v.multiplyScalar(0.75);
      this.turn.lerp(this.s.set(v.z, 0, -v.x).multiplyScalar(0.8), Math.min(1, 6 * e)); const up = this.a.copy(UP).applyQuaternion(this.q), flat = this.s.set(up.x, -(up.x * n.x + up.z * n.z) / n.y, up.z).normalize(); this.q.premultiply(this.d.setFromUnitVectors(up, flat).slerp(this.still, 1 - Math.min(1, 7 * e / (1 + fast * 0.6))));
    }
    this.m.makeRotationFromQuaternion(this.q).setPosition(this.p).multiply(this.back.makeTranslation(-this.c.x, -this.c.y, -this.c.z));
  }
}
