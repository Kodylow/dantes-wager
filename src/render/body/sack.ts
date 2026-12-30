import * as TSL from 'three/tsl';
import { LatheGeometry, Mesh, MeshStandardNodeMaterial, TorusGeometry, Vector2, type BufferGeometry } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type N = any; const { mix, mx_noise_float, normalView, positionGeometry, smoothstep, vec3, dFdx, dFdy, positionView, cross, dot, sign } = TSL as unknown as Record<keyof typeof TSL, N>;
let shape: BufferGeometry | null = null, hide: MeshStandardNodeMaterial | null = null;
/** A leather purse full of coin, tied at the neck: 24 cm high, its neck at the origin and the rest hanging under it. */
const purse = () => {
  const out = [[0.002, -0.235], [0.05, -0.232], [0.088, -0.212], [0.108, -0.175], [0.108, -0.135], [0.09, -0.09], [0.058, -0.045], [0.026, -0.012], [0.021, 0], [0.03, 0.012], [0.05, 0.034], [0.058, 0.05], [0.048, 0.046], [0.02, 0.012]].map(([x, y]) => new Vector2(x, y)), g = new LatheGeometry(out, 40), a = g.getAttribute('position');
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), t = Math.atan2(z, x), up = Math.min(1, Math.max(0, (y + 0.15) / 0.15)), pleat = 1 + 0.13 * up * Math.sin(t * 11 + Math.sin(t * 3) * 0.8), lump = 1 + (1 - up) * 0.07 * (Math.sin(t * 3 + y * 40) + Math.sin(t * 5 - y * 62 + 1.7)); a.setXYZ(i, x * pleat * lump, y, z * pleat * lump * 0.9); }
  const cord = new TorusGeometry(0.027, 0.0055, 6, 20).rotateX(Math.PI / 2), bag = [g, cord, cord.clone().translate(0, 0.009, 0)].map(q => { q.computeVertexNormals(); return q.toNonIndexed(); }), m = mergeGeometries(bag)!; return m;
};
/** Calf, dark with hands, scuffed pale where the coin inside presses. */
const leather = () => {
  const m = new MeshStandardNodeMaterial({ metalness: 0, side: 2 }), p = positionGeometry, big = mx_noise_float(p.mul(22)).mul(0.5).add(0.5), grain = mx_noise_float(p.mul(150)), coin = mx_noise_float(p.mul(46).add(3)), rub = smoothstep(0.1, 0.55, coin).mul(smoothstep(-0.05, -0.12, p.y));
  m.colorNode = mix(mix(vec3(0.055, 0.026, 0.012), vec3(0.15, 0.075, 0.033), big), vec3(0.27, 0.16, 0.08), rub.mul(0.7)).mul(grain.mul(0.25).add(0.9)); m.roughnessNode = mix(0.62, 0.42, rub).add(grain.mul(0.08));
  const h = coin.mul(0.004).mul(smoothstep(-0.02, -0.1, p.y)).add(grain.mul(0.0011)), x = dFdx(positionView), y = dFdy(positionView), n = normalView, a = cross(y, n), b = cross(n, x), d = dot(x, a); m.normalNode = n.mul(d.abs()).sub(a.mul(dFdx(h)).add(b.mul(dFdy(h))).mul(sign(d))).normalize(); return m;
};
export function sack(): Mesh { shape ??= purse(); hide ??= leather(); const o = new Mesh(shape, hide); o.castShadow = o.receiveShadow = true; return o; }
