import { crest, type Cliff } from '../../../levels/malebolge/dress-stone.ts';
import { hash, noise, smooth, Soup } from './stone-geo.ts';

/** The cliffs that shut the sides of each strip, as one leaning, ledged, ragged wall that falls away behind into the far rings. */
export function cliff(o: Soup, c: Cliff) {
  const z0 = c.floor[0].z0, z1 = c.floor[c.floor.length - 1].z1, nu = Math.round((z0 - z1) / 3.1), rows = 17, back = 4, seed = Math.round(c.x) + c.e * 7;
  /** Ground under the wall: a dike shoulders out of the cliff where it meets it. */
  const under = (z: number) => { let y = 1e9, m = 0; for (const f of c.floor) if (z <= f.z0 + 0.01 && z >= f.z1 - 0.01) y = Math.min(y, f.y); for (const f of c.floor) if (z < f.z0 + 2.5 && z > f.z1 - 2.5 && f.y < 1e8) m = Math.max(m, f.y > y ? f.y : -1e9); return { y, near: m }; };
  // Broad buttresses with clefts between, never two alike: this is what breaks the skyline as well as the face.
  const mass = (z: number) => { const t = z / 21 + seed * 0.37 + noise(z / 33, seed, 1) * 1.6, i = Math.floor(t), u = t - i; return { h: hash(i, seed, 3), body: Math.pow(Math.sin(u * Math.PI), 1.1), lean: hash(i, seed, 4) }; };
  o.grid(nu, rows + back, (i, j) => {
    const end = i === 0 || i === nu, z = z0 + (z1 - z0) * i / nu + (end ? 0 : (hash(i, j >> 1, seed) - 0.5) * 1.7), g = under(z), m = mass(z), low = Math.min(g.y, g.near > -1e8 ? g.near - 20 : g.y) - 4;
    const top = crest(z - 8) + 4 + m.h * 13 * m.body + noise(z / 7, seed, 8) * 5 + (hash(i, seed, 11) - 0.5) * 2.2, v = Math.min(1, j / rows), y = low + (top - low) * v + (j && j < rows ? (hash(i, j, seed + 2) - 0.5) * 1.5 : 0);
    const h = Math.max(0, y - Math.max(g.y, g.near) - 0.6), bed = Math.floor((y + noise(z / 14, 2, seed) * 5) / 5.2), ledge = hash(bed, seed, Math.floor(z / 26)) * 3.8;
    let out = -0.1 + smooth(0, 5, h) * ((1 - m.body) * 8.5 + ledge + (noise(z / 5, y / 6, seed) - 0.5) * 3 + (hash(i, j, seed + 5) - 0.5) * 1.1) + h * (0.1 + m.lean * 0.16);
    let Y = y; if (j > rows) { const b = j - rows; out += [0, 3.5, 9, 17, 27][b] + hash(i, j, seed) * 2.5; Y = top - [0, 1.2, 7, 17, 44][b] + (hash(i, j, seed + 9) - 0.5) * 3; }
    if (end) out = Math.max(out, 0) + (j > rows ? 0 : 15);                                                             // turn the corner
    return o.vert(c.x + c.e * out, Y, z, [0.112, 0.115, 0.128], j === rows ? 0.35 : 0, 0, 0, Math.max(0, Math.max(g.y, g.near) - y) * 0.5);
  }, c.e > 0);
}
