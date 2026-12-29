/**
 * The noble castle: seven rings on a hill, seven gates, each gate one of the seven liberal arts
 * (an old reading of 4.106-111) and each art a different way of moving.
 * Everything here is laid out in polar form: `a` is the bearing in degrees (0 = south, +Z; growing = +X side first),
 * `r` metres from the centre, `t` metres sideways along the ring, `y` height of the top surface.
 */
import { at, Kit } from '../kit.ts';
import type { RouteMode, Solid, V3, Zone } from '../../sim/types.ts';

export type Style = 'ground' | 'verge' | 'wall' | 'terrace' | 'letter' | 'plinth' | 'low' | 'tree' | 'dead' | 'prow' | 'rostral' | 'number' | 'prism' | 'pipe' | 'planet' | 'stone' | 'apart' | 'balcony' | 'stair' | 'relic';
export interface Look { s: Solid; style: Style; ring: number }

/** Outer radius of each wall, and the height of the court inside it. Index 0 is the ground outside. */
export const R = [0, 150, 128, 106, 86, 66, 46, 28];
export const H = [0, 8, 17, 26, 36, 46, 57, 70];
/** Walls stand this far above the court they enclose: a drop you can take at a sprint. */
export const LIP = 4.8, THICK = 3, SIDES = 24;
export const ARTS = ['', 'Grammar', 'Logic', 'Rhetoric', 'Arithmetic', 'Geometry', 'Music', 'Astronomy'];
const rad = (d: number) => d * Math.PI / 180;
/** World position from polar. */
export const pol = (a: number, r: number, t = 0, y = 0): V3 => { const s = Math.sin(rad(a)), c = Math.cos(rad(a)); return at(s * r + c * t, y, c * r - s * t); };
export const wallTop = (i: number) => H[i] + LIP;

export const k = new Kit();
export const looks: Look[] = [];
let ring = 0;
type Opt = { climb?: boolean; id?: string; yaw?: number };
/** What it sounds like underfoot. The level draws its own stone, so every solid is hidden. */
const SKIN: Partial<Record<Style, string>> = { ground: 'earth', verge: 'rock', apart: 'rock', tree: 'bark', dead: 'bark', prow: 'bark', letter: 'marble', prism: 'marble', number: 'marble', planet: 'iron', stone: 'iron', pipe: 'iron' };
/** Block whose top is `y`, `w` along the ring by `d` across it, reaching down `h`. */
export function block(style: Style, a: number, r: number, t: number, y: number, w: number, d: number, h: number, o: Opt = {}): Solid {
  const p = pol(a, r, t, y), s = k.slab(p.x, y, p.z, w, d, h, { climb: o.climb, id: o.id, yaw: rad(a) + (o.yaw ?? 0), skin: SKIN[style] ?? 'masonry' });
  s.hidden = true; looks.push({ s, style, ring }); return s;
}
const go = (mode: RouteMode, a: number, r: number, t: number, y: number, rr?: number) => { const p = pol(a, r, t, y); k.go(mode, p.x, y, p.z, rr); };
export const zoneAt = (a: number, r: number, t: number, y: number, w: number, h: number): Zone => ({ c: pol(a, r, t, y + h / 2 - 0.3), h: at(w / 2, h / 2, w / 2) });

// ---------------------------------------------------------------- the hill, its courts and its walls
/** The black stair down lies outside the castle, beside the way in. */
export const STAIR = { x: -24, z0: 183, z1: 194.6, w: 6 };
{
  const g = (x0: number, x1: number, z0: number, z1: number) => { const s = k.slab((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, z1 - z0, 6, { skin: 'earth' }); s.hidden = true; looks.push({ s, style: 'ground', ring: 0 }); };
  const { x, z0, z1, w } = STAIR;
  g(-230, 230, -230, z0); g(-230, x - w / 2, z0, z1); g(x + w / 2, 230, z0, z1); g(-230, 230, z1, 330);
  const land = k.slab(x, -4, z0 + 2.8, w, 5.6, 2, { skin: 'rock' }); land.hidden = true; looks.push({ s: land, style: 'stair', ring: 0 });
  for (let i = 0; i < 10; i++) { const s = k.slab(x, -3.6 + i * 0.4, z0 + 5.9 + i * 0.6, w, 0.6, 2, { skin: 'rock' }); s.hidden = true; looks.push({ s, style: 'stair', ring: 0 }); }
}
for (ring = 1; ring <= 7; ring++) {
  const q = R[ring] - THICK / 2, step = 360 / SIDES, tan = Math.tan(rad(step / 2)), rise = H[ring] - H[ring - 1];
  for (let j = 0; j < SIDES / 2; j++) block('terrace', j * step, 0, 0, H[ring], 2 * q * tan, 2 * q, rise + 0.5);
  for (let j = 0; j < SIDES; j++) block('wall', j * step, q, 0, wallTop(ring), 2 * R[ring] * tan, THICK, rise + LIP + 0.5);
}

// ---------------------------------------------------------------- the verge: down out of the thunder
ring = 0;
block('verge', 0, 300, 0, 12, 60, 40, 14); go('run', 0, 282, 0, 12);
block('verge', 0, 274, 3, 9.4, 7, 5, 11); go('run', 0, 274, 3, 9.4);
block('verge', 0, 266.5, -2, 6.6, 6, 5, 8); go('run', 0, 266.5, -2, 6.6);
block('verge', 0, 258.5, 3, 3.6, 7, 5, 5); go('run', 0, 258.5, 3, 3.6);
go('run', 0, 248, 0, 0);
// Through the forest of ghosts: only a few fallen drums to go over.
block('low', 0, 232, 1, 0.9, 9, 0.9, 0.9); go('run', 0, 226, 0, 0);
block('low', 0, 214, -2, 1, 10, 0.9, 1); go('run', 0, 208, 0, 0);
go('run', 0, 190, 0, 0); go('run', 0, 176, 0, 0);

// ---------------------------------------------------------------- I. Grammar: climb and run the letters themselves
const G = [0, 0, 60, 135, 210, 285, 345, 390];
/** Letter strokes: [left, right, bottom, top] in metres from the letter's left edge. */
const GLYPH: Record<string, [number, number, number, number][]> = {
  L: [[0, 2, 0, 8.6], [2, 5, 0, 1.1]],
  I: [[0, 2.2, 0, 7.6]],
  T: [[0, 6, 6.6, 8.6], [2, 4, 0, 6.6]],
  t: [[0, 6, 5.8, 7.8], [2, 4, 0, 5.8]],
  E: [[0, 2, 0, 9.2], [2, 5.6, 7.4, 9.2], [2, 5, 3.8, 5.4], [2, 5.6, 0, 1.5]],
  R: [[0, 2, 0, 10], [2, 5.6, 8.2, 10], [3.8, 5.6, 5.6, 8.2], [2, 5.6, 4, 5.6], [3.6, 5.6, 0, 4]],
  A: [[0, 2, 0, 10.5], [2, 4.2, 8.7, 10.5], [4.2, 6.2, 0, 10.5], [2, 4.2, 4, 5.6]],
};
/** [glyph, left edge t]. Together: LITTERA, "a letter". */
export const LETTERS: [string, number][] = [['L', -28], ['I', -21.6], ['T', -15.6], ['t', -6], ['E', 4], ['R', 13], ['A', 22.8]];
ring = 1;
block('wall', 0, 148.25, 0, wallTop(1), 66, 3.5, wallTop(1));
for (const [g, x] of LETTERS) for (const [l, r, b, t] of GLYPH[g]) block('letter', 0, 151.6, x + (l + r) / 2, t, r - l, 3.2, t - b, { climb: true });
go('run', 0, 157, -27, 0); go('climb', 0, 151.6, -27, 8.6);
go('run', 0, 151.6, -20.5, 7.6); go('run', 0, 151.6, -14.6, 8.6); go('run', 0, 151.6, -10.6, 8.6); go('run', 0, 151.6, -5, 7.8); go('run', 0, 151.6, -1, 7.8);
go('run', 0, 151.6, 5, 9.2); go('run', 0, 151.6, 8.6, 9.2); go('run', 0, 151.6, 14, 10); go('run', 0, 151.6, 17.6, 10); go('run', 0, 151.6, 24, 10.5); go('run', 0, 151.6, 26, 10.5);
go('run', 0, 148.2, 26, wallTop(1));

/** A run of plinths and low walls along a court. Each step: [bearing, radius, height above the court, width, depth]. */
type Step = [number, number, number, number, number];
function court(i: number, steps: Step[]) {
  for (const [a, r, up, w, d] of steps) {
    if (up <= 0) { go('run', a, r, 0, H[i]); continue; }
    const thin = w <= 1; block(thin ? 'low' : 'plinth', a, r, 0, H[i] + up, w, d, up, { climb: up > 2.6 });
    if (!thin) go(up > 2.6 ? 'climb' : 'run', a, r, 0, H[i] + up);
  }
}
court(1, [[14, 139, 0, 0, 0], [18, 139, 1, 0.8, 8], [22, 139, 1.2, 5, 4], [25.6, 138, 2.2, 4, 4], [29.6, 140, 3.2, 4, 4], [33.6, 138, 2.4, 5, 3], [37, 138, 0, 0, 0], [41, 138, 1, 0.8, 9], [45, 138, 1, 0.8, 9], [49, 138, 0, 0, 0]]);

// ---------------------------------------------------------------- II. Logic: the tree that divides by two. One limb bears; one is cut
ring = 2;
{
  const a = G[2], b = H[1], r = 138;
  go('run', a, 144, 0, b);
  block('tree', a, r, 0, b + 5, 3, 3, 5, { climb: true }); go('climb', a, r, 0, b + 5);
  block('tree', a, r, 7, b + 8.4, 2.8, 2.8, 6.6, { climb: true }); block('dead', a, r, -7, b + 8, 2.8, 2.8, 4.2, { climb: true });
  go('climb', a, r, 7, b + 8.4);
  block('tree', a, r - 5.4, 0.4, b + 11.6, 2.8, 2.8, 6.6, { climb: true }); block('dead', a, r - 1, 14, b + 11.4, 2.8, 2.8, 4.2, { climb: true });
  go('climb', a, r - 5.4, 0.4, b + 11.6);
  block('tree', a, r - 5.6, -6.8, wallTop(2) + 0.3, 2.8, 2.8, 6.6, { climb: true }); block('dead', a, r - 5.2, 7.6, b + 14.6, 2.6, 2.6, 3, { climb: true });
  go('climb', a, r - 5.6, -6.8, wallTop(2) + 0.3);
  go('run', a, R[2] - 1.5, -6.8, wallTop(2));
}
court(2, [[70, 117, 0, 0, 0], [76, 117, 1, 0.8, 9], [81, 117, 2.2, 5, 4], [85.4, 116, 3.2, 4, 3], [89.6, 118, 4.2, 4, 3], [94, 116, 3, 4, 3], [98.6, 117, 1.6, 5, 4], [104, 117, 0, 0, 0], [108, 117, 1, 0.8, 9], [112, 117, 1, 0.8, 9], [116, 117, 0, 0, 0]]);

// ---------------------------------------------------------------- III. Rhetoric: ships' beaks from the speakers' platform, then a leap on trust
ring = 3;
export const ROSTRA = { a: G[3], r: 112.5, t: 14, y: H[2] + 23 };
{
  const a = G[3], b = H[2], r = 109;
  go('run', a, r + 6, -23, b);
  block('plinth', a, r, -23, b + 9, 4, 5, 9, { climb: true }); go('climb', a, r, -23, b + 9);
  for (const [t, up] of [[-14.6, 8.7], [-6, 9.6], [3.2, 8.6]] as const) { block('prow', a, r + 0.5, t, b + up, 3.4, 6.4, 1.6); go('run', a, r + 1.6, t, b + up); }
  block('rostral', a, ROSTRA.r, ROSTRA.t, ROSTRA.y, 4.4, 4.4, 23, { climb: true }); go('climb', a, ROSTRA.r, ROSTRA.t, ROSTRA.y);
  go('leap', a, 94, ROSTRA.t - 4, H[3], 2);
}
court(3, [[152, 95, 0, 0, 0], [157, 95, 1, 0.8, 9], [162, 95, 0, 0, 0], [186, 97.5, 0, 0, 0], [190, 97, 1, 0.8, 7], [194, 97, 0, 0, 0]]);

// ---------------------------------------------------------------- IV. Arithmetic: gaps of two, three, four, five, six; then back again
ring = 4;
{
  const a = G[4], b = H[3], w = 2.4; let t = -16.5, y = b + 4;
  go('run', a, 98, t - 5, b);
  for (let n = 1; n <= 6; n++) { block('number', a, 97.5, t, y, w, w, y - b, { climb: n === 1 }); go(n === 1 ? 'climb' : 'run', a, 97.5, t, y); t += w + n + 1; y += 0.85; }
  t -= w + 7;
  y += 0.1; block('number', a, 91, t, y, w, w, y - b); go('run', a, 91, t, y);
  for (let n = 6; n >= 2; n--) { t -= w + n; y += n > 3 ? 0.85 : 1; block('number', a, 91, t, y, w, w, y - b); go('run', a, 91, t, y); }
  go('run', a, R[4] - 1.5, t, wallTop(4));
}
court(4, [[212, 76, 0, 0, 0], [220, 76, 1, 0.8, 8], [227, 76, 2.2, 5, 4], [234, 75, 3.2, 4, 3], [241, 77, 4.2, 4, 3], [248, 75, 2.6, 4, 4], [255, 76, 0, 0, 0], [261, 76, 1, 0.8, 8], [267, 76, 1, 0.8, 8], [272, 76, 0, 0, 0]]);

// ---------------------------------------------------------------- V. Geometry: five pillars, visited in the order that draws a star
ring = 5;
export const STAR = { a: G[5], r: 75, rho: 4.4 };
{
  const { a, r, rho } = STAR, b = H[4], tops = [9, 10, 11, 12, 13], P = [0, 1, 2, 3, 4].map(i => { const q = rad(90 + 72 * ((i * 2) % 5) - 36); return { t: Math.cos(q) * rho, r: r + Math.sin(q) * rho }; });
  go('run', a, r + 6.5, -7, b);
  P.forEach((p, i) => {
    const q = i ? P[i - 1] : { t: -7, r: r + 6.5 }, yaw = Math.atan2(q.t - p.t, q.r - p.r);
    block('prism', a, p.r, p.t, b + tops[i], 2.6, 2.6, tops[i], { climb: true, yaw }); go(i ? 'run' : 'climb', a, p.r, p.t, b + tops[i]);
  });
  go('run', a, R[5] - 1.5, P[4].t, wallTop(5));
}
court(5, [[293, 56, 0, 0, 0], [301, 56, 1, 0.8, 8], [309, 56, 2.2, 4, 4], [317, 57, 0, 0, 0]]);

// ---------------------------------------------------------------- VI. Music: the pipes, and the sighs that sound them
ring = 6;
export const ORGAN = { a: G[6], r: 51.5, t: [-20.6, -9.2, 2.2, 13.6], y: [8.6, 9.3, 10, 10.7].map(u => H[5] + u) };
{
  const { a, r, t, y } = ORGAN, b = H[5];
  go('run', a, r + 5, t[0] - 0.5, b);
  t.forEach((q, i) => { block('pipe', a, r, q, y[i], 3, 3, y[i] - b, { climb: i === 0 }); go(i ? 'gust' : 'climb', a, r, q, y[i]); });
  block('pipe', a, r - 2, 21.4, wallTop(6) + 0.2, 3.2, 3.2, wallTop(6) + 0.2 - b, { climb: true }); go('climb', a, r - 2, 21.4, wallTop(6) + 0.2);
  go('run', a + 26, R[6] - 1.5, 0, wallTop(6)); go('run', a + 32, R[6] - 1.5, 0, wallTop(6));
}
court(6, [[375, 37, 0, 0, 0]]);

// ---------------------------------------------------------------- VII. Astronomy: seven planets round the last wall, and no stars above them
ring = 7;
export const PLANETS = ['Moon', 'Mercury', 'Venus', 'Sun', 'Mars', 'Jupiter', 'Saturn'];
/** Where each planet starts. They keep to a schedule: small circles upon the great circle, as Dante's astronomers had it. */
export const ORBIT: { name: string; a: number; r: number; y: number; size: number }[] = [];
/** Radius of the small circles, and the arc of the great one along which the Sun carries whoever stands on it. */
export const EPICYCLE = 1.2, SUN = { arc: 46, rise: 3, speed: 3.6 };
{
  let a = 392, y = H[6] + 4;
  go('run', 382, 36, 0, H[6]);
  PLANETS.forEach((name, i) => {
    const size = [3.4, 3, 3.4, 5, 3.4, 4.6, 4.2][i], r = i % 2 ? 37 : 35, up = i === 4 || i === 6 ? 3 : 0; y += up;
    const s = block('planet', a, r, 0, y, size, size, i === 0 ? 4 : up ? 4.4 : 1.6, { climb: i === 0 || !!up, id: `planet${i}` });
    ORBIT.push({ name, a, r, y, size });
    const c = pol(a, r, 0, 0), N = 12, turn = (a1: number, dy: number, from: number, n = N): V3[] => Array.from({ length: n }, (_, j) => { const q = rad(from + 360 * j / N), p = pol(a1, r + Math.cos(q) * EPICYCLE - EPICYCLE, Math.sin(q) * EPICYCLE); return at(p.x - c.x, dy, p.z - c.z); });
    if (i === 3) {
      // The fourth heaven, where he will meet Thomas and Solomon, is the only one here that takes you anywhere.
      const n = 23, arc = Array.from({ length: n - 1 }, (_, j) => { const u = (j + 1) / n, p = pol(a + SUN.arc * u, r); return at(p.x - c.x, SUN.rise * u, p.z - c.z); });
      const path = [...turn(a, 0, 0), at(0, 0, 0), ...arc, ...turn(a + SUN.arc, SUN.rise, 0, N + 1)], m = k.mover(s, path, { id: 'sun', speed: SUN.speed, ease: false });
      a += SUN.arc; y += SUN.rise; k.ride(m, path.length - 1, 1.2);
    } else {
      if (!i) go('climb', a, r, 0, y);
      // Mars and Saturn have to be climbed, so they only go forward and back again along the way you come, as the outer planets seem to.
      else if (up) { k.mover(s, [-0.9, 0.9].map(q => { const p = pol(a, r, q); return at(p.x - c.x, 0, p.z - c.z); }), { id: `turn${i}`, speed: 0.6, pause: 0.6, phase: i * 1.7 }); go('climb', a, r, 0, y, 1.8); }
      else k.ride(k.mover(s, turn(a, 0, 0), { id: `turn${i}`, mode: 'loop', speed: 0.9 + i * 0.05, phase: i * 1.7 }), 2, 1.5);
    }
    if (i < 6) for (let n = 1; n <= 2; n++) { a += n === 1 ? 10.4 : 9.4; y += 0.5; const q = r + (n === 1 ? 1.4 : -0.6); block('stone', a, q, 0, y, 2.4, 2.4, 1.1); go('run', a, q, 0, y); }
    a += 10.6; y += i < 6 && i !== 3 && i !== 5 ? 0.5 : 0;
  });
}
export const LAST = ORBIT[6];
go('run', LAST.a, R[7] - 1.5, 0, wallTop(7));

// ---------------------------------------------------------------- what each art left standing in its court, along the outer wall
{
  const from = [0, 14, 74, 150, 224, 296], to = [0, 46, 121, 196, 271, 316], SIZE = [[1, 1, 1], [1.7, 0.6, 2.7], [0.7, 0.7, 3.4], [4.2, 1.7, 0.9], [1.5, 1.5, 3], [1.7, 1.7, 1.3]];
  for (ring = 1; ring <= 5; ring++) {
    const [w, d, h] = SIZE[ring], r = R[ring] - THICK - 1.7, step = [0, 5, 5.5, 6.5, 7, 9][ring]; let n = 0;
    for (let a = from[ring] - 360 + (to[ring] - from[ring]) + 26; a < to[ring]; a += step, n++) {
      const near = (g: number, m: number) => Math.abs(((a - g) % 360 + 540) % 360 - 180) < m;
      if (near(G[ring], 24) || near(G[ring + 1], 24) || (ring === 3 && near(176, 19)) || (ring === 1 && near(12, 14))) continue;
      const up = ring === 4 ? 0.8 + (n % 5) * 0.9 : h; block('relic', a, r, 0, H[ring] + up, w, d, up, { id: `relic${ring}-${n}` });
    }
  }
}

// ---------------------------------------------------------------- the meadow, and the balcony that looks back
go('run', LAST.a, 22, 0, H[7]); go('run', LAST.a, 11, 0, H[7], 1.4);
go('run', 90, 11, 0, H[7], 1.6); go('run', 0, 19, 0, H[7]);
block('stair', 0, 23.4, 0, H[7] + 2.4, 5, 3.2, 2.4); go('run', 0, 23.4, 0, H[7] + 2.4);
export const BALCONY = { r: 32, y: wallTop(7) };
block('balcony', 0, BALCONY.r, 0, BALCONY.y, 5, 8, 1.4); go('run', 0, 27, 0, BALCONY.y);
/** Over all seven walls, into the stream you crossed to come in. */
export const FALL = pol(0, 166, 0, 0);
go('leap', 0, 166, 0, 0, 2);
go('run', 0, 198, 0, 0); go('run', 0, 198, STAIR.x, 0); go('interact', 0, 185.6, STAIR.x, -4);

// ---------------------------------------------------------------- the secret: one soul "alone, apart" (4.129), off the critical path
ring = 3;
export const APART = { a: 176, r: 95.5, y: H[3] + 28 };
/** Extra route for the test that proves the secret can be reached. */
export const secret = new Kit();
{
  const { a, r } = APART, b = H[3], add = (mode: RouteMode, t: number, dr: number, y: number) => { const p = pol(a, r + dr, t, y); secret.go(mode, p.x, y, p.z); };
  add('run', -21, 3, b);
  block('apart', a, r, -17, b + 9, 2.4, 2.4, 9, { climb: true }); add('climb', -17, 0, b + 9);
  block('apart', a, r, -8.4, b + 9.6, 2.2, 2.2, 1.6); add('run', -8.4, 0, b + 9.6);
  block('apart', a, r + 5, -1, b + 15, 2.2, 2.2, 6.4, { climb: true }); add('climb', -1, 5, b + 15);
  block('apart', a, r - 3, 3.2, b + 15.6, 2.2, 2.2, 1.6); add('run', 3.2, -3, b + 15.6);
  block('apart', a, r - 3, 11.6, b + 21.6, 2.2, 2.2, 7, { climb: true }); add('climb', 11.6, -3, b + 21.6);
  block('apart', a, r + 5, 9, b + 22.2, 2, 2, 1.4); add('run', 9, 5, b + 22.2);
  block('apart', a, r + 1, 0, APART.y, 4.6, 4.6, 7, { climb: true, id: 'apart' }); add('climb', 0, 1, APART.y);
}
