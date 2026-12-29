/** The measures of the three faces, and how their jaws turn. */
import { BufferAttribute, Vector3, Vector4, type BufferGeometry } from 'three/webgpu';
import type { Face } from '../../../sim/guardians/emperor/plan.ts';
import { FACES } from '../../props/dis/lucifer.ts';
import { cl, mixn, sm, spin, tsl, UP, V, type N, type Warp } from './body-kit.ts';
const { attribute, cos, sin, uniformArray, vec4 } = tsl;

export const NAMES: Face[] = ['red', 'pale', 'black'], HEAD = V(0, 84, 5), HINGE = V(0, -3, -8), turnY = (p: Vector3, a: number) => p.applyAxisAngle(UP, a);
/** From a face's own measures, where it looks along +Z, to the carving. */
export const out = (i: number, p: Vector3, bare = false) => { const F = FACES[i]; turnY(p, F.yaw); return bare ? p : p.multiplyScalar(F.s).add(V(...F.at)); };
export const inn = (i: number, p: Vector3) => { const F = FACES[i]; return turnY(p.sub(V(...F.at)).divideScalar(F.s), -F.yaw); };
/** The mouth is shut at -0.27 rad from the carving and torn wide at 0.3. */ export const GAPE = [-0.27, 0.3];

/** What moves with a jaw: `aJaw` is which face, and how much of the jaw's turn it takes. */
export class Jaws implements Warp {
  readonly angle = [new Vector4(), new Vector4(), new Vector4()]; private A = uniformArray(this.angle, 'vec4') as N; private C = uniformArray(FACES.map((_, i) => { const p = out(i, HINGE.clone()); return new Vector4(p.x, p.y, p.z, 0); }), 'vec4') as N; private X = uniformArray(FACES.map((_, i) => { const p = out(i, V(1, 0, 0), true); return new Vector4(p.x, p.y, p.z, 0); }), 'vec4') as N; turn: N; private i: N;
  constructor() { const j = attribute('aJaw', 'vec2') as N; this.i = j.x.add(0.5).toInt(); const a = this.A.element(this.i).x.mul(j.y).mul(0.5); this.turn = vec4(this.X.element(this.i).xyz.mul(sin(a)), cos(a)); }
  put(p: N): N { const C = this.C.element(this.i).xyz; return C.add(spin(this.turn, p.sub(C))); }
}

/** Gives the carved head its jaws: everything below the line of the lips goes with them, less and less toward the neck and the next face. */
export function jawed(g: BufferGeometry) {
  const p = g.getAttribute('position'), J = new Float32Array(p.count * 2), v = V(); for (let n = 0; n < p.count; n++) { v.fromBufferAttribute(p, n); const a = Math.atan2(v.x, v.z + 1); let i = 0, best = 9; FACES.forEach((F, k) => { const d = Math.abs(Math.atan2(Math.sin(a - F.yaw), Math.cos(a - F.yaw))); if (d < best) { best = d; i = k; } }); inn(i, v); J[n * 2] = i; J[n * 2 + 1] = sm((-8.2 - v.y - Math.abs(v.x) * 0.1) / 2.8) * sm((v.z + 1) / 7) * sm((1.0 - best) / 0.3) * sm((v.y + 30) / 6); }
  g.setAttribute('aJaw', new BufferAttribute(J, 2)); return g;
}
/** How far forward his face is, by x and y on it. */
export function front(g: BufferGeometry) {
  const W = 26, H = 52, Z = new Float32Array((W + 1) * (H + 1)).fill(-9), p = g.getAttribute('position'), v = V(); for (let n = 0; n < p.count; n++) { v.fromBufferAttribute(p, n); if (v.z < 2) continue; inn(0, v); const i = Math.round(v.x + 13), j = Math.round(26 - v.y); if (i >= 0 && i <= W && j >= 0 && j <= H) Z[j * (W + 1) + i] = Math.max(Z[j * (W + 1) + i], v.z); }
  // Where the carving has no point in a square, its neighbours speak for it.
  for (let k = 0; k < 6; k++) { const O = Z.slice(); for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) if (O[j * (W + 1) + i] < -8) { let s = 0, c = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b; if (x < 0 || x > W || y < 0 || y > H) continue; const q = O[y * (W + 1) + x]; if (q > -8) { s += q; c++; } } if (c) Z[j * (W + 1) + i] = s / c; } }
  return (x: number, y: number) => { x = cl(x + 13, 0, W - 0.01); y = cl(26 - y, 0, H - 0.01); const i = Math.floor(x), j = Math.floor(y), f = x - i, k = y - j, q = (a: number, b: number) => Z[b * (W + 1) + a]; return mixn(mixn(q(i, j), q(i + 1, j), f), mixn(q(i, j + 1), q(i + 1, j + 1), f), k); };
}
