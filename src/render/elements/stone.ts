import { BufferAttribute, BufferGeometry, IcosahedronGeometry, MeshStandardNodeMaterial } from 'three/webgpu';
import { rng } from '../../sim/math.ts';
import { noiseTexture } from '../fx/noise.ts';
import { tsl, type N } from '../post/nodes.ts';
import { readScan } from '../skins/scans.ts';
import { ramp } from './gpu.ts';
const { abs, cross, dot, float, max, mix, normalGeometry, normalView, normalWorld, positionGeometry, positionView, texture, vec3 } = tsl;

export const STONES = 4;
/** A stone as it breaks: many flat faces, each split off along a plane, their edges worn a little, some long and some squat. One metre high, standing on its foot. `detail` is how finely it is cut: 5 takes 720 triangles, 2 takes 180, 1 takes 80. */
export function broken(seed: number, detail = 5): BufferGeometry {
  const r = rng(900 + seed * 37), ball = new IcosahedronGeometry(1, detail), p = ball.getAttribute('position'), out = new Float32Array(p.count * 3), nor = new Float32Array(p.count * 3), planes: number[][] = [];
  const long = [1, 1.35, 0.85, 1.15][seed % 4], cuts = 13 + seed * 2;
  // Spread evenly and then jostled, so that no side is left round.
  for (let i = 0; i < cuts; i++) { const y = 1 - 2 * (i + 0.5) / cuts, a = i * 2.39996 + r() * 1.1, h = Math.sqrt(1 - y * y), v = [Math.cos(a) * h + (r() - 0.5) * 0.5, y + (r() - 0.5) * 0.5, Math.sin(a) * h + (r() - 0.5) * 0.5], l = Math.hypot(...v); planes.push([v[0] / l, v[1] / l, v[2] / l, 0.36 + r() * 0.2]); }
  const wear = 26, lump = (x: number, y: number, z: number) => 0.022 * Math.sin(x * 5.1 + seed) * Math.sin(y * 4.3 + 1.7) * Math.sin(z * 4.7 + seed * 2) + 0.009 * Math.sin(x * 13 + y * 9 + seed) * Math.sin(z * 15 - y * 7);
  const reach = (x: number, y: number, z: number) => { let s = 0; for (const [a, b, c, d] of planes) { const q = a * x + b * y + c * z; if (q > 0.05) s += Math.exp(-wear * (d / q - 0.3)); } return 0.3 - Math.log(s) / wear + lump(x, y, z); };
  const at = (x: number, y: number, z: number) => { const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; const k = reach(x, y, z); return [x * k * long, y * k, z * k]; };
  let low = 1e9, high = -1e9;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), o = at(x, y, z), e = 0.02, u = Math.abs(y) < 0.9 ? [z, 0, -x] : [0, -z, y], ul = Math.hypot(...u), ux = u[0] / ul, uy = u[1] / ul, uz = u[2] / ul, vx = y * uz - z * uy, vy = z * ux - x * uz, vz = x * uy - y * ux;
    const a = at(x + ux * e, y + uy * e, z + uz * e), b = at(x + vx * e, y + vy * e, z + vz * e), A = a.map((q, j) => q - o[j]), B = b.map((q, j) => q - o[j]); let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const l = Math.hypot(...n) * (n[0] * x + n[1] * y + n[2] * z < 0 ? -1 : 1); n = n.map(q => q / l);
    out.set(o, i * 3); nor.set(n, i * 3); low = Math.min(low, o[1]); high = Math.max(high, o[1]);
  }
  const s = 1 / (high - low); for (let i = 0; i < p.count; i++) { out[i * 3] *= s; out[i * 3 + 1] = (out[i * 3 + 1] - low) * s; out[i * 3 + 2] *= s; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(out, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); ball.dispose(); return g;
}
let made: MeshStandardNodeMaterial | null = null;
/** Scanned rock laid on the stone itself, so that it turns with it; dust on what faces up, dark in the hollows. */
export function stoneSkin(): MeshStandardNodeMaterial {
  if (made) return made; const m = made = new MeshStandardNodeMaterial(); m.name = 'el:stone';
  const p = positionGeometry, n = normalGeometry, k = abs(n).pow(4), w = k.div(k.x.add(k.y).add(k.z).max(1e-4)), big = texture(noiseTexture(), p.xy.add(p.z.mul(0.6)).mul(0.35)), q = readScan('rock', p, w, big.r, 1.7);
  const lum = dot(q.c, vec3(0.3, 0.59, 0.11)).toVar(), base = mix(vec3(0.075, 0.07, 0.072), vec3(0.135, 0.12, 0.11), big.g), dust = ramp(0.35, 0.95, normalWorld.y).mul(ramp(0.35, 0.7, big.b)).mul(0.55);
  m.colorNode = mix(base.mul(mix(q.c, vec3(lum), 0.45)).mul(ramp(0.15, 0.8, lum).mul(0.5).add(0.5)), vec3(0.17, 0.16, 0.15).mul(lum.mul(0.5).add(0.5)), dust); m.metalnessNode = float(0); m.roughnessNode = mix(q.r, float(0.95), dust).clamp(0.45, 1);
  // The relief is known on the stone; what it does to the light is worked out on the screen, whichever way the stone has turned.
  const g = q.g.sub(n.mul(dot(q.g, n))).mul(1.15), sx = positionView.dFdx(), sy = positionView.dFdy(), r1 = cross(sy, normalView), r2 = cross(normalView, sx), det = dot(sx, r1), hx = dot(g, p.dFdx()), hy = dot(g, p.dFdy()), size = sx.length().div(p.dFdx().length().max(1e-6));
  m.normalNode = (normalView as N).mul(abs(det)).sub(r1.mul(hx).add(r2.mul(hy)).mul(det.sign()).mul(size)).normalize(); void max; return m;
}
