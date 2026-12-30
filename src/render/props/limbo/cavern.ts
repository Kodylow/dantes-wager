/**
 * The rock the first circle lies in: "the brink of the abysmal valley dolorous" (4.7) from within. It stands in for the shared cliffs of the pit, which this level can see
 * from too far off to believe. One piece: a wall of buttresses going up into the dark, piers that hold the vault, and teeth hanging from it. What faces the castle has a little of its fire.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicNodeMaterial, Vector3 } from 'three/webgpu';
import { H } from '../../../levels/limbo/castle.ts';
import { ramp } from '../../elements/gpu.ts';
import { mx_fractal_noise_float } from '../../noise.ts';
import { tsl, type N } from '../../post/nodes.ts';
import { wander, type Rand } from './mass.ts';
import { tex } from './place.ts';
import { open } from './view.ts';
const { attribute, cameraPosition, float, luminance, max, mix, normalGeometry, positionGeometry, positionWorld, texture, uniform, varying, vec3 } = tsl;
/** It trails the eye by a tenth, as the shared cliffs do, so that it has parallax and is never reached. */
const FOLLOW = 0.9, KEY = vec3(0.327, 0.794, 0.513), HIGH = 300;
/** How much of the fire is left to see by: it fails as he goes down. */
export const reach = uniform(1);

export async function cavern(rand: Rand): Promise<Mesh> {
  const pos: number[] = [], cave: number[] = [], ix: number[] = [], a = new Vector3(), b = new Vector3(), c = new Vector3();
  /** A sheet of (n + 1) by (m + 1) corners, turned to look at `eye(u, v)`. */
  const sheet = (n: number, m: number, f: (u: number, v: number) => [number, number, number, number], eye: (u: number, v: number) => Vector3) => {
    const o = pos.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const p = f(i / n, j / m); pos.push(p[0], p[1], p[2]); cave.push(p[3]); }
    const at = (v: Vector3, k: number) => v.fromArray(pos, k * 3), h = o + (m >> 1) * (n + 1) + (n >> 1); at(a, h); at(b, h + 1); at(c, h + n + 1); const flip = b.sub(a).cross(c.sub(a)).dot(eye(0.5, 0.5).sub(a)) < 0;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = o + j * (n + 1) + i, q = p + n + 1; if (flip) ix.push(p, q, p + 1, p + 1, q, q + 1); else ix.push(p, p + 1, q, p + 1, q + 1, q); }
  };
  const ridge = (x: number, y: number, z: number) => 1 - Math.abs(wander(x, y, z)) * 1.6;
  // The wall. Great bays between buttresses, each split by gullies that run from top to bottom, with beds of harder rock standing out of all of them.
  sheet(400, 64, (u, v) => {
    const q = u * Math.PI * 2, x = Math.sin(q), z = Math.cos(q), y = (v < 0.02 ? -190 : -30) + v ** 1.1 * (HIGH + 60), bow = wander(x * 2.1, 3, z * 2.1), butt = ridge(x * 5 + bow, 1, z * 5), rib = ridge(x * 13 + bow * 2, y * 0.004, z * 13), gully = ridge(x * 31, y * 0.009, z * 31), chip = ridge(x * 68, y * 0.05, z * 68);
    // Every buttress and every rib of it breaks off at a height of its own, and leaves a shelf there.
    const stop = (f: number, k: number, lo: number, hi: number) => { const t = lo + (hi - lo) * (wander(x * f, k, z * f) * 0.7 + 0.5), e = Math.min(1, Math.max(0, (t - y) / 9)); return e * e * (3 - 2 * e); }, b1 = Math.max(0, butt) * (0.45 * stop(7, 5, 70, 200) + 0.55 * stop(6, 8, 130, 330)), b2 = Math.max(0, rib) ** 1.4 * (0.5 * stop(18, 11, 20, 150) + 0.5 * stop(15, 14, 60, 280)), bed = Math.round((y + wander(x * 4, 2, z * 4) * 30) / 21), step = wander(bed * 5.3, x * 9, z * 9) * 9 * (0.4 + b1);
    const close = 1 - Math.min(1, Math.max(0, v - 0.62) / 0.38) ** 2 * 0.72, r = (430 + bow * 60 - b1 * 96 - b2 * 34 - gully * 9 - step - chip * 4) * close + (1 - v) ** 6 * -46;
    return [x * r, y + gully * 5 + chip * 3, z * r, Math.min(1, Math.max(0.04, 0.1 + b1 * 0.55 + b2 * 0.35 + gully * 0.1))];
  }, () => new Vector3(0, 60, 0));
  // Piers from floor to vault, thick where they meet either.
  for (const [deg, R, w] of [[148, 268, 17], [196, 300, 25], [213, 262, 12], [238, 292, 20], [118, 296, 22], [84, 275, 15], [20, 300, 24], [318, 282, 18], [350, 260, 13], [276, 300, 22], [52, 266, 14]]) {
    const q = deg * Math.PI / 180, bx = Math.sin(q) * R, bz = Math.cos(q) * R, s = deg * 1.7, lx = (rand() - 0.5) * 40, lz = (rand() - 0.5) * 40;
    sheet(32, 40, (u, v) => { const t = u * Math.PI * 2, x = Math.cos(t), z = Math.sin(t), y = (v ? -30 : -190) + v * (HIGH + 30), waist = 1 + 1.5 * (1 - v) ** 5 + 2.6 * v ** 4 + 0.35 * wander(s, Math.round(y / 17 + x) * 3.1, x * 2 + z), rib = ridge(x * 1.8 + s, y * 0.004, z * 1.8), gully = ridge(x * 4 + s, y * 0.03, z * 4), bed = wander(x + s, y * 0.06, z), r = w * waist * (0.78 + rib * 0.22 + gully * 0.1 + Math.max(0, bed) * 0.16); return [bx + lx * v + x * r, y, bz + lz * v + z * r, Math.min(1, Math.max(0.05, 0.25 + rib * 0.4 + gully * 0.3))]; }, () => new Vector3(bx * 3, HIGH / 2, bz * 3).setLength(0.001));
  }
  // Teeth of the vault, in crowds, the longest in the middle of each.
  for (let k = 0; k < 13; k++) { const q = (k + rand() * 0.7) / 15 * Math.PI * 2, R = 215 + rand() * 130, cx = Math.sin(q) * R, cz = Math.cos(q) * R; for (let i = 0; i < 7; i++) {
    const d = i ? 8 + rand() * 38 : 0, t = rand() * 6.28, x0 = cx + Math.cos(t) * d, z0 = cz + Math.sin(t) * d, L = (i ? 35 + rand() * 60 : 110 + rand() * 40), w = L * (0.1 + rand() * 0.05), s = k * 9 + i, top = HIGH - 20;
    sheet(9, 7, (u, v) => { const t = u * Math.PI * 2, x = Math.cos(t), z = Math.sin(t), rib = ridge(x * 2 + s, v * 1.2, z * 2), r = w * (1 - v) ** 0.8 * (0.7 + rib * 0.35) + 0.1; return [x0 + x * r + wander(s, v * 2, 1) * 4 * v, top - v * L, z0 + z * r + wander(1, v * 2, s) * 4 * v, Math.min(1, Math.max(0.1, 0.35 + rib * 0.5))]; }, () => new Vector3(0, 100, 0));
  } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('cave', new BufferAttribute(new Float32Array(cave), 1)); g.setIndex(ix); g.computeVertexNormals();
  const DIR = 'assets/places/crags/', [scan, tilt] = await Promise.all([tex(`${DIR}namaqualand_cliff_02-c.webp`, { srgb: true }), tex(`${DIR}namaqualand_cliff_02-n.webp`)]);
  const m = new MeshBasicNodeMaterial({ side: DoubleSide }), l = varying(positionGeometry), n0 = varying(normalGeometry).normalize().toVar(), hole = varying(attribute('cave', 'float')); m.fog = false; m.name = 'limbo:cavern';
  m.positionNode = positionGeometry.add(cameraPosition.mul(vec3(FOLLOW, 0, FOLLOW)));
  // The scan stands upright on whichever side the rock looks, at the size of a cliff and again at the size of what falls off one.
  const w3 = n0.abs().pow(4), wx = w3.x.div(w3.x.add(w3.z).add(1e-4)).toVar(), lay = (t: N, k: number, off: number) => ({ x: texture(t, l.zy.mul(vec3(1, -1, 0).xy).div(k).add(off)), z: texture(t, l.xy.mul(vec3(1, -1, 0).xy).div(k).add(off)) });
  const both = (t: N, k: number, off: number): N => { const q = lay(t, k, off); return mix(q.z, q.x, wx); }, slope = (k: number, off: number): N => { const q = lay(tilt, k, off), s = (v: N): N => v.xy.mul(2).sub(1); return mix(vec3(s(q.z), 0), vec3(0, s(q.x).yx), wx); };
  const col = both(scan, 96, 0), col2 = both(scan, 23, 0.37), dent = slope(96, 0).mul(0.8).add(slope(23, 0.37).mul(0.95)), n = n0.add(dent.sub(n0.mul(dent.dot(n0)))).normalize().toVar(), slow = mx_fractal_noise_float(l.mul(vec3(0.011, 0.006, 0.011)), 3);
  const grain = luminance(col.rgb).mul(2.2).add(0.45).mul(luminance(col2.rgb).mul(1.6).add(0.62)).clamp(0.3, 1.6), sun = max(n.dot(KEY), 0), fire = vec3(0, H[7] + 8, 0).sub(positionWorld).toVar(), far = fire.length(), warm = max(n.dot(fire.div(far)), 0).mul(ramp(520, 170, far)).mul(reach);
  const rock = vec3(0.046, 0.06, 0.088).mul(sun.mul(1.5).add(0.1)).add(vec3(0.1, 0.05, 0.021).mul(warm)).mul(grain).mul(hole.mul(0.95).add(0.12)).mul(slow.mul(0.6).add(1));
  // Air: it lies deep on the plain and parts one thing from the next; overhead there is only dark.
  const away = positionWorld.distance(cameraPosition), air = away.div(470).pow(2).negate().exp().oneMinus().mul(ramp(210, 0, l.y).mul(0.75).add(0.2)).mul(slow.mul(0.35).add(1)).clamp(0, 1), night = ramp(120, HIGH - 30, l.y);
  // Where it goes into the plain it stands in its own dark.
  const foot = ramp(-4, 42, l.y).mul(0.8).add(0.2);
  m.colorNode = mix(mix(rock.mul(foot), vec3(0.022, 0.031, 0.05), air), vec3(0.0022, 0.003, 0.005), night.mul(0.96)).mul(float(1).sub(open));
  const o = new Mesh(g, m); o.name = 'limbo:cavern'; o.frustumCulled = false; o.renderOrder = 50; return o;
}
