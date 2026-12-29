import { BufferAttribute, BufferGeometry } from 'three/webgpu';
import type { Air } from './stone-air.ts';
/** Deterministic noise and an indexed mesh builder shared by the stone, the rings and the sinks. */
export const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const hash = (x: number, y: number, z: number) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1440662683) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = x - X, b = y - Y, c = z - Z; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); c *= c * (3 - 2 * c);
  const m = (p: number, q: number, t: number) => p + (q - p) * t, r = (j: number, k: number) => m(hash(X, Y + j, Z + k), hash(X + 1, Y + j, Z + k), a);
  return m(m(r(0, 0), r(1, 0), b), m(r(0, 1), r(1, 1), b), c);
}
/** Vertices carry a colour and four masks: wear (1 at a lip), climbable, coursed masonry, depth below the top in metres. */
export class Soup {
  pos: number[] = []; col: number[] = []; aux: number[] = []; idx: number[] = [];
  get n() { return this.pos.length / 3; }
  vert(x: number, y: number, z: number, c: readonly number[], wear = 0, climb = 0, course = 0, deep = 0) { this.pos.push(x, y, z); this.col.push(c[0], c[1], c[2]); this.aux.push(wear, climb, course, deep); return this.n - 1; }
  quad(a: number, b: number, c: number, d: number) { this.idx.push(a, b, c, a, c, d); }
  /** Grid of (nu+1) x (nv+1) vertices, wound so that u cross v faces out; `flip` reverses it. */
  grid(nu: number, nv: number, fn: (i: number, j: number) => number, flip = false) {
    const g: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) g.push(fn(i, j));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = g[j * (nu + 1) + i], b = g[j * (nu + 1) + i + 1], c = g[(j + 1) * (nu + 1) + i + 1], d = g[(j + 1) * (nu + 1) + i]; if (flip) this.quad(a, d, c, b); else this.quad(a, b, c, d); }
  }
  /** `air`: what stands about it. Then every vertex also carries `wear` (src/render/skins/wear.ts): rubbed edges, how deep it lies, how much of the open air it sees. */
  build(air?: Air) {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3)); g.setAttribute('aux', new BufferAttribute(new Float32Array(this.aux), 4));
    g.setIndex(new BufferAttribute(new Uint32Array(this.idx), 1)); g.computeVertexNormals(); g.computeBoundingSphere();
    const n = g.getAttribute('normal'), w = new Uint8Array(this.n * 4), P = this.pos, seen: [number, number] = [0, 1];
    for (let i = 0; i < this.n; i++) { if (air) air(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], n.getX(i), n.getY(i), n.getZ(i), seen); w[i * 4] = Math.round(255 * clamp(this.aux[i * 4], 0, 1)); w[i * 4 + 1] = Math.round(255 * seen[0]); w[i * 4 + 2] = Math.round(255 * seen[1]); }
    g.setAttribute('wear', new BufferAttribute(w, 4, true)); return g;
  }
}
