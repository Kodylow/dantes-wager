import { BufferAttribute, BufferGeometry, Group, LatheGeometry, Mesh, MeshStandardNodeMaterial, Vector2 } from 'three/webgpu';
import { float, mix, positionLocal, smoothstep, vec3 } from 'three/tsl';
import { mx_noise_float } from '../noise.ts';
import { forged } from './forged.ts';

/** The spear of Achilles: Chiron cut the ash on Pelion. Origin at the grip, the point along -Z. 2.55 m, butt 0.95 m behind the hand. */
export const SPEAR = { tip: 1.6, butt: 0.95 } as const;
let made: Group | null = null, blade: Mesh | null = null;
export function spear(): Group {
  if (made) return whole(made);
  const g = new Group(), rod = (pts: [number, number][], n = 20) => { const q = new LatheGeometry(pts.map(([r, z]) => new Vector2(r, z)), n); q.rotateX(-Math.PI / 2); return q; };
  const p = positionLocal, ash = new MeshStandardNodeMaterial(), grain = mx_noise_float(vec3(p.x.mul(210), p.y.mul(210), p.z.mul(5))).mul(0.5).add(0.5), ring = mx_noise_float(vec3(p.x.mul(60), p.y.mul(60), p.z.mul(1.6))).mul(0.5).add(0.5), grip = smoothstep(0.34, 0.1, p.z.abs());
  ash.colorNode = mix(vec3(0.055, 0.028, 0.013), vec3(0.27, 0.165, 0.085), grain.mul(0.65).add(ring.mul(0.45))).mul(mix(float(1), float(0.45), grip)); ash.roughnessNode = mix(float(0.72), float(0.4), grip).add(grain.mul(0.12));
  // Old bronze: bright where hands and whetstone have been, green-black in the hollows.
  const bronze = new MeshStandardNodeMaterial(), patina = smoothstep(0.38, 0.95, mx_noise_float(p.mul(vec3(90, 90, 26))).mul(0.5).add(0.5).add(mx_noise_float(p.mul(260)).mul(0.22))).mul(0.8), scratch = mx_noise_float(vec3(p.x.mul(400), p.y.mul(400), p.z.mul(24))).mul(0.5).add(0.5);
  bronze.colorNode = mix(vec3(0.5, 0.3, 0.13).mul(mix(float(0.75), float(1.15), scratch)), vec3(0.075, 0.08, 0.055), patina); bronze.metalnessNode = mix(float(0.96), float(0.15), patina); bronze.roughnessNode = mix(float(0.24), float(0.85), patina).add(scratch.mul(0.1));
  // Hand-cut, so never quite straight or round.
  const shaft: [number, number][] = []; for (let i = 0; i <= 40; i++) { const z = -0.86 + i / 40 * 2.06; shaft.push([0.0165 + 0.0025 * Math.sin(i * 0.31) * Math.cos(i * 0.17) - Math.abs(z) * 0.0018, z]); }
  const wood = rod(shaft), wp = wood.attributes.position; for (let i = 0; i < wp.count; i++) { const z = wp.getZ(i); wp.setX(i, wp.getX(i) + Math.sin(z * 2.3 + 0.6) * 0.004); wp.setY(i, wp.getY(i) + Math.cos(z * 1.7) * 0.003); } wood.computeVertexNormals();
  const add = (q: BufferGeometry, m: MeshStandardNodeMaterial) => { const o = new Mesh(q, m); o.castShadow = o.receiveShadow = true; g.add(o); };
  add(wood, ash);
  add(rod([[0.0165, 1.06], [0.0255, 1.065], [0.0265, 1.08], [0.022, 1.088], [0.0215, 1.12], [0.0245, 1.126], [0.0245, 1.138], [0.02, 1.146], [0.0165, 1.24], [0.013, 1.3]]), bronze);
  add(rod([[0.0, -0.95], [0.004, -0.945], [0.014, -0.86], [0.02, -0.83], [0.0235, -0.82], [0.0235, -0.8], [0.0175, -0.79], [0.017, -0.76]]), bronze);
  // Cord binding under the socket.
  for (let i = 0; i < 9; i++) add(rod([[0.0165, 0.965 + i * 0.0095], [0.0212, 0.9685 + i * 0.0095], [0.0212, 0.971 + i * 0.0095], [0.0165, 0.9745 + i * 0.0095]], 14), ash);
  made = g; blade = new Mesh(leaf(), bronze); blade.castShadow = blade.receiveShadow = true; return whole(g);
}
const whole = (g: Group) => { const o = g.clone(); o.add(forged('spearhead', blade!.clone())); return o; };
/** A leaf blade with a raised midrib and hollow-ground faces: crisp edges, so facets are split. */
function leaf() {
  const N = 28, v: number[] = [], prof = (u: number) => { const w = 0.05 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.85) * (1 - 0.15 * u) + 0.0015; return { z: -(1.2 + u * 0.4), w: u >= 1 ? 0.0004 : w, rib: 0.0125 * (1 - u * 0.8) + 0.0004, mid: 0.0042 * (1 - u * 0.75) }; };
  const quad = (a: number[], b: number[], c: number[], d: number[]) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < N; i++) { const a = prof(i / N), b = prof((i + 1) / N); for (const sx of [1, -1]) for (const sy of [1, -1]) {
    const lane = (q: ReturnType<typeof prof>) => [[0, sy * q.rib, q.z], [sx * q.w * 0.22, sy * q.mid * 1.35, q.z], [sx * q.w * 0.72, sy * q.mid * 0.72, q.z], [sx * q.w, 0, q.z]], A = lane(a), B = lane(b);
    for (let k = 0; k < 3; k++) sx * sy > 0 ? quad(A[k], A[k + 1], B[k + 1], B[k]) : quad(A[k], B[k], B[k + 1], A[k + 1]); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); return g;
}
