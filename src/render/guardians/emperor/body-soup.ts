/** Small shapes built by hand into one mesh, each with numbers of its own that tell the picture what it is and what moves it. */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three/webgpu';
import { V } from './body-kit.ts';
export type At = (u: number, v: number, to: Vector3) => void;
export class Soup {
  private X: number[] = []; private O: number[] = []; private I: number[] = []; private more: Record<string, { n: number; d: number[] }> = {}; private a = V(); private b = V(); private c = V();
  constructor(more: Record<string, number>) { for (const [k, n] of Object.entries(more)) this.more[k] = { n, d: [] }; }
  /** A surface over a grid; `say` gives the other numbers at each place. Its outside is where u to the right and v downward would have it; `flip` turns it over. */
  sheet(nu: number, nv: number, at: At, say: Record<string, number[] | ((u: number, v: number, p: Vector3) => number[])>, flip = false) {
    const base = this.X.length / 3, { a, b, c } = this, e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv; at(u, v, a); this.X.push(a.x, a.y, a.z); const u2 = u > 0.5 ? u - e : u + e, v2 = v > 0.5 ? v - e : v + e; at(u2, v, b); b.sub(a).multiplyScalar(u > 0.5 ? -1 : 1); at(u, v2, c); c.sub(a).multiplyScalar(v > 0.5 ? -1 : 1);
      if (b.lengthSq() < 1e-14) { at(u2, v > 0.5 ? v - 0.05 : v + 0.05, b); const d = V(); at(u, v > 0.5 ? v - 0.05 : v + 0.05, d); b.sub(d).multiplyScalar(u > 0.5 ? -1 : 1); } b.cross(c).normalize(); const s = flip ? 1 : -1; this.O.push(b.x * s, b.y * s, b.z * s); for (const [k, m] of Object.entries(this.more)) { const f = say[k]; m.d.push(...(typeof f === 'function' ? f(u, v, a) : f ?? new Array<number>(m.n).fill(0))); }
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = base + j * (nu + 1) + i, q = p + nu + 1; if (flip) this.I.push(p, p + 1, q, p + 1, q + 1, q); else this.I.push(p, q, p + 1, p + 1, q, q + 1); } return this;
  }
  /** A tube along a way. */
  tube(way: (v: number, to: Vector3) => void, r: (v: number, a: number) => number, nu: number, nv: number, say: Parameters<Soup['sheet']>[3]) {
    const p = V(), t = V(), q = V(), x = V(), y = V(); return this.sheet(nu, nv, (u, v, to) => { way(v, p); way(Math.min(1, v + 0.01), q); way(Math.max(0, v - 0.01), t); t.subVectors(q, t).normalize(); x.set(0, 0, 1); if (Math.abs(t.z) > 0.9) x.set(1, 0, 0); y.crossVectors(t, x).normalize(); x.crossVectors(y, t); const a = u * Math.PI * 2, k = r(v, a); to.copy(p).addScaledVector(x, Math.cos(a) * k).addScaledVector(y, Math.sin(a) * k); }, say, true);
  }
  /** Something made elsewhere, laid where `move` puts it. */
  add(g: BufferGeometry, move: (p: Vector3, isNormal: boolean) => void, say: Parameters<Soup['sheet']>[3]) { const base = this.X.length / 3, p = g.getAttribute('position'), n = g.getAttribute('normal'), { a, b } = this; for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); const l = a.clone(); move(a, false); this.X.push(a.x, a.y, a.z); b.fromBufferAttribute(n, i); move(b, true); b.normalize(); this.O.push(b.x, b.y, b.z); for (const [k, m] of Object.entries(this.more)) { const f = say[k]; m.d.push(...(typeof f === 'function' ? f(0, 0, l) : f)); } } const ix = g.index; for (let i = 0; i < (ix?.count ?? p.count); i++) this.I.push(base + (ix ? ix.getX(i) : i)); return this; }
  /** Length of the index so far. */ get size() { return this.I.length; }
  done() { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.X), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.O), 3)); for (const [k, m] of Object.entries(this.more)) g.setAttribute(k, new BufferAttribute(new Float32Array(m.d), m.n)); g.setIndex(this.I); return g; }
}
