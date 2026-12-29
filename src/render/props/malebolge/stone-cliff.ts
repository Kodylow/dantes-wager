import { crest, PENDENT, type Cliff } from '../../../levels/malebolge/dress-stone.ts';
import { clamp, hash, noise, smooth, Soup } from './stone-geo.ts';

/** Sharp-backed noise: 1 along winding ridges, 0 in the hollows between. */
const ridge = (x: number, y: number, z: number) => 1 - Math.abs(noise(x, y, z) * 2 - 1);
/** How far rock leans back from its foot at `u` along and `y` up, in metres: buttresses, the clefts between, and beds that break off in steps. `k` is the size of it all. */
export function face(u: number, y: number, seed: number, k: number) {
  const U = u / k, Y = y / k, w = noise(U / 9, Y / 15, seed) * 6, but = Math.pow(ridge((U + w) / 17, Y / 60, seed), 1.4) * 6.5 + ridge((U + w) / 6.3, Y / 24, seed + 3) * 2.2;
  const cleft = Math.pow(ridge((U + w * 0.6) / 8.5, Y / 40, seed + 9), 14) * 4, b = (Y + noise(U / 11, 0, seed) * 5 + noise(U / 3, Y / 3, seed) * 0.8) / 3.4, i = Math.floor(b), f = b - i, bed = hash(i, seed, Math.floor(U / 22 + hash(i, seed, 1))), step = bed * 2.2 * smooth(0, 0.16, f) * smooth(1, 0.55, f);
  return (9 - but - step + cleft - (ridge(U / 2.1, Y / 2.6, seed + 5) - 0.5) * 0.9) * k;
}
/** Where the rock ends against the sky: broken towers with gaps between them, never a smooth hill. */
export function sky(u: number, seed: number, k: number) {
  const U = u / k + noise(u / k / 19, seed, 4) * 26, t = U / 13, i = Math.floor(t), f = t - i, tower = (hash(i, seed, 3) * 13 + 3) * smooth(0, 0.1 + hash(i, seed, 6) * 0.2, f) * smooth(1, 0.8, f), q = Math.floor(U / 3.1 + hash(i, seed, 8));
  return (tower + hash(q, seed, 7) * 3.6 + noise(U / 1.3, seed, 8) * 1.6 + ridge(U / 31, seed, 2) * 7) * k;
}
/** The cliffs that shut the sides of each strip, as one leaning, ledged, ragged wall that falls away behind into the far rings. */
export function cliff(o: Soup, c: Cliff) {
  const z0 = c.floor[0].z0, z1 = c.floor[c.floor.length - 1].z1, nu = Math.round((z0 - z1) / 1.5), rows = 40, back = 5, seed = Math.round(c.x) + c.e * 7;
  /** Ground under the wall: a dike shoulders out of the cliff where it meets it. */
  const under = (z: number) => { let y = 1e9, m = -1e9; for (const f of c.floor) if (z <= f.z0 + 0.01 && z >= f.z1 - 0.01) y = Math.min(y, f.y); for (const f of c.floor) if (z < f.z0 + 2.5 && z > f.z1 - 2.5 && f.y < 1e8) m = Math.max(m, f.y > y ? f.y : -1e9); return { y, near: m }; };
  o.grid(nu, rows + back, (i, j) => {
    const end = i === 0 || i === nu, z = z0 + (z1 - z0) * i / nu, g = under(z), foot = Math.max(g.y, g.near), low = Math.min(g.y, g.near > -1e8 ? g.near - 20 : g.y) - 4;
    const top = crest(z - 8) + 4 + sky(z, seed, 1), v = Math.min(1, j / rows), y = low + (top - low) * v, h = Math.max(0, y - foot - 0.6);
    let out = -0.1 + smooth(0, 6, h) * clamp(face(z, y, seed, 1), 0, 14) + h * (0.08 + noise(z / 40, seed, 1) * 0.16), Y = y;
    if (j > rows) { const b = j - rows; out += [0, 1.5, 5, 11, 19, 30][b] + hash(i >> 1, j, seed) * 2; Y = top - [0, 0.4, 5, 13, 27, 50][b] + (noise(z / 4, j, seed) - 0.5) * 5; }
    if (end) out = Math.max(out, 0) + (j > rows ? 0 : 15);                                                             // turn the corner
    const t = 0.86 + noise(z / 19, y / 8, seed) * 0.34;
    return o.vert(c.x + c.e * out, Y, z, [0.112 * t, 0.115 * t, 0.128 * t], j === rows ? 0.35 : 0, 0, 0, Math.max(0, foot - y) * 0.5);
  }, c.e > 0);
}
/** The walls of Hell round the whole valley, far off in its smoke. */
export function crags(): Soup {
  const o = new Soup(), nu = 460, rows = 34, X = -140, Z = -200, around = 2700;
  o.grid(nu, rows + 2, (i, j) => {
    const a = i % nu / nu * Math.PI * 2, u = i % nu / nu * around, seam = smooth(0, 60, u) * smooth(around, around - 60, u), top = 62 + (sky(u, 71, 4.2) - 44) * (0.55 + noise(u / 170, 5, 5)) * seam, v = Math.min(1, j / rows), y = -150 + (top + 150) * Math.pow(v, 0.8);
    const out = (face(u, y, 71, 4.4) * seam + (y + 150) * 0.22) + (j > rows ? (j - rows) * 24 : 0), r = 1 + out / 420;
    return o.vert(X + Math.cos(a) * 415 * r, j > rows ? top - (j - rows) * 22 : y, Z + Math.sin(a) * 400 * r, [0.112, 0.115, 0.128], j === rows ? 0.3 : 0);
  });
  return o;
}
/** "the pendent rock" (23.44): a tongue of the dike's own rock. Dante goes down its back; below that it has fallen away, so that nobody climbs up it. */
export function pendent(o: Soup, far = false) {
  const nu = far ? 8 : 26, nv = far ? 10 : 34, tint = [0.125, 0.128, 0.142];
  o.grid(nu, nv, (i, j) => {
    const x = (i / nu * 2 - 1) * 5.4, v = j / nv, d = v * 21 - 0.1, bed = Math.floor((d + noise(x * 0.4, 3, d * 0.3)) / 1.3), slope = 2.3 + (d - 0.2) * 0.567, broke = smooth(9.6 + noise(x * 0.8, 1, 5) * 1.6, 11.2, d);
    // Out along the slope, broken off short, and back into the wall under it.
    const under = 7.4 - smooth(9.5, 19.5, d) * 7.6 + (hash(bed, 7, 3) - 0.5) * 0.9 + (noise(x * 1.1, d * 0.9, 9) - 0.5) * 1.3, out = d < 0.3 ? 2.2 : slope * (1 - broke) + Math.min(slope, under) * broke;
    const wide = 3.35 + (hash(bed, 5, x > 0 ? 1 : 2) - 0.5) * 0.7 + smooth(2, 9, d) * 0.5 - smooth(11, 20, d) * 1.6, side = smooth(wide + 1.1, wide - 0.15, Math.abs(x)), rough = (noise(x * 1.7, d * 1.3, 2) - 0.5) * (Math.abs(x) < 3 && d < 9.6 ? 0.16 : 0.6);
    return o.vert(PENDENT.x + x + (noise(x, d * 0.8, 4) - 0.5) * 0.3, PENDENT.y - d, PENDENT.z - Math.max(-0.4, (out + rough) * side - 0.35 * (1 - side)), tint, smooth(0.5, 0, Math.abs(Math.abs(x) - wide)) * (d < 11 ? 0.8 : 0.2), 0, 0, Math.max(0, d - 8));
  }, false);
}
