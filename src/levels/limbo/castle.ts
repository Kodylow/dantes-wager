/**
 * The noble castle: seven rings on a hill, seven gates, each gate one of the seven liberal arts
 * (an old reading of 4.106-111) and each art a different way of moving.
 * Everything here is laid out in polar form: `a` is the bearing in degrees (0 = south, +Z; growing = +X side first),
 * `r` metres from the centre, `t` metres sideways along the ring, `y` height of the top surface.
 */
import { at, Kit } from '../kit.ts';
import type { RouteMode, Solid, V3, Zone } from '../../sim/types.ts';

export type Style = 'ground' | 'verge' | 'wall' | 'terrace' | 'letter' | 'panel' | 'plinth' | 'low' | 'tree' | 'dead' | 'prow' | 'rostral' | 'number' | 'prism' | 'ray' | 'pipe' | 'planet' | 'stone' | 'apart' | 'balcony' | 'dais' | 'heaven' | 'pan' | 'raised' | 'cap' | 'bench' | 'voice' | 'lid' | 'under' | 'dark' | 'last' | 'stair' | 'relic' | 'spur' | 'line' | 'true' | 'false' | 'stump' | 'bead' | 'solid' | 'step' | 'altar' | 'unseen';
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
/** What stands on the summit, inside the seventh wall and over it: drawn from scans (tools/places/limbo.py), not by code. */
export const inMeadow = (l: Look) => l.ring === 7 && Math.hypot(l.s.c.x, l.s.c.z) < 34 && l.s.c.y + l.s.h.y > 69 && !['planet', 'stone', 'cap'].includes(l.style);
type Opt = { climb?: boolean; id?: string; yaw?: number; off?: boolean };
/** What it sounds like underfoot. The level draws its own stone, so every solid is hidden. */
const SKIN: Partial<Record<Style, string>> = { ground: 'earth', verge: 'rock', apart: 'rock', tree: 'bark', dead: 'bark', prow: 'bark', letter: 'marble', panel: 'marble', prism: 'marble', ray: 'iron', number: 'marble', planet: 'iron', stone: 'iron', pipe: 'iron' };
/** Block whose top is `y`, `w` along the ring by `d` across it, reaching down `h`. */
export function block(style: Style, a: number, r: number, t: number, y: number, w: number, d: number, h: number, o: Opt = {}): Solid {
  const p = pol(a, r, t, y), s = k.slab(p.x, y, p.z, w, d, h, { climb: o.climb, id: o.id, off: o.off, yaw: rad(a) + (o.yaw ?? 0), skin: SKIN[style] ?? 'masonry' });
  s.hidden = true; looks.push({ s, style, ring }); return s;
}
export const go = (mode: RouteMode, a: number, r: number, t: number, y: number, rr?: number) => { const p = pol(a, r, t, y); k.go(mode, p.x, y, p.z, rr); };
/** The floor just inside gate `i`: where you come down, and where a stray goes back to. */
const landing = (i: number, t: number) => go('run', G[i], R[i] - THICK - 4, t, H[i], 2);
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
export const GLYPH: Record<string, [number, number, number, number][]> = {
  L: [[0, 2, 0, 8.6], [2, 3.9, 0, 2.6]],
  I: [[0, 2.2, 0, 7.6]],
  T: [[0, 6, 6.6, 8.6], [2, 4, 0, 6.6]],
  t: [[0, 6, 5.8, 7.8], [2, 4, 0, 5.8]],
  E: [[0, 2, 0, 9.2], [2, 5.6, 7.4, 9.2], [2, 5, 3.8, 5.4], [2, 5.6, 0, 1.5]],
  R: [[0, 2, 0, 10], [2, 4.9, 8.4, 10], [4, 5.7, 5.9, 8.8], [2, 4.9, 4.5, 6.1], [2.9, 4.6, 2.3, 4.5], [4, 6.2, 0, 2.4]],
  A: [[0, 1.8, 0, 5], [0.9, 2.6, 5, 8.6], [1.9, 4.5, 8.4, 10.5], [3.8, 5.5, 5, 8.6], [4.6, 6.4, 0, 5], [1.8, 4.6, 3.1, 4.7]],
};
/** [glyph, left edge t]. Together: LITTERA, "a letter". */
/** Where the abacus of the fourth court is strung. */
export const BEADS: { a: number; r: number; y: number }[] = [];
export const LETTERS: [string, number][] = [['L', -29], ['I', -21.6], ['T', -15.6], ['t', -6], ['E', 4], ['R', 13], ['A', 20.4]];
ring = 1;
block('wall', 0, 148.25, 0, wallTop(1), 66, 3.5, wallTop(1));
/** A dark ground behind each letter, a little lower and shallower: a slip lands on it, and there is no pocket under an arm to be caught in. */
for (const [g, x] of LETTERS) { const G = GLYPH[g], top = Math.max(...G.map(s => s[3])), right = Math.max(...G.map(s => s[1])); block('panel', 0, 151.3, x + right / 2, g === 'L' ? 1.5 : top - 1.4, right - 0.5, 2.6, g === 'L' ? 1.5 : top - 1.4, { climb: g !== 'L' }); }
for (const [g, x] of LETTERS) for (const [l, r, b, t] of GLYPH[g]) block('letter', 0, 151.6, x + (l + r) / 2, t, r - l, 3.2, t - b, { climb: t > 1.6 });
go('run', 0, 157, -28, 0); go('climb', 0, 151.6, -28, 8.6);
go('run', 0, 151.6, -20.5, 7.6); go('run', 0, 151.6, -14.6, 8.6); go('run', 0, 151.6, -10.6, 8.6); go('run', 0, 151.6, -5, 7.8); go('run', 0, 151.6, -1, 7.8);
go('run', 0, 151.6, 5, 9.2); go('run', 0, 151.6, 8.6, 9.2); go('run', 0, 151.6, 14, 10); go('run', 0, 151.6, 17, 10); go('run', 0, 151.6, 23.6, 10.5);
go('run', 0, 148.2, 23.6, wallTop(1)); landing(1, 23.6);

/** Each court is closed by three: behind where you come in, before the gate it leads to, and just past that gate. A slip never costs a walk round the ring. */
/** A wall across a court from ring to ring, as high as the outer wall: the only way on is up what stands before it. Its tower closes the wall walk too. */
export const SPURS: [number, number][] = [];
/** A spur stands this much over the wall walk, further than a leap will lift you, so walking the wall does not go round what the court teaches. */
const OVER = 1.4;
const spur = (i: number, a: number) => {
  SPURS.push([i, a]);
  const r0 = R[i + 1] - 0.5, r1 = R[i] - THICK + 0.4; block('spur', a, (r0 + r1) / 2, 0, wallTop(i) + OVER, 2.4, r1 - r0, LIP + OVER + 0.5); block('spur', a, R[i] - THICK / 2 - 1.2, 0, wallTop(i) + 6.4, 2.6, THICK + 4, 6.4);
};
const gap = (r: number, m: number) => m / r / Math.PI * 180;
/** Up onto something `up` metres above court i, and over the spur beyond it. */
const over = (i: number, a: number, r: number) => { go('run', a, r, 0, wallTop(i) + OVER, 2); block('step', a + gap(r, 3.2), r, 0, H[i] + 3, 3.4, 4, 3); go('run', a + gap(r, 3.2), r, 0, H[i] + 3, 2); go('run', a + gap(r, 7), r, 0, H[i]); };
{
  // Lines of writing, each a little higher on the page, with the spaces between the words left open
  const r = 139; let a = 21; go('run', 14, r, 0, H[1]);
  for (const [up, w, d] of [[1.1, 6, 1.8], [2.1, 9, 1.6], [3.1, 4, 1.6], [4.1, 11, 1.5], [5.1, 5, 1.8]]) { a += gap(r, w / 2); block('line', a, r, 0, H[1] + up, w, d, up, { climb: up > 2.6 }); go('run', a - gap(r, w / 2 - 1), r, 0, H[1] + up); go('run', a + gap(r, w / 2 - 1), r, 0, H[1] + up); a += gap(r, w / 2 + 3.6); }
  spur(1, a + 0.4); over(1, a + 0.4, r); spur(1, 345); spur(1, 72);
}

// ---------------------------------------------------------------- II. Logic: the tree that divides by two. One limb bears; one is cut
ring = 2;
{
  const a = G[2], b = H[1], r = 138;
  go('run', a, 144, 0, b);
  block('tree', a, r, 0, b + 5, 3, 3, 5, { climb: true }); go('climb', a, r, 0, b + 5);
  block('tree', a, r, 7, b + 8.4, 2.8, 2.8, 6.6, { climb: true }); block('dead', a, r, -7, b + 8, 2.8, 2.8, 4.2);
  go('climb', a, r, 7, b + 8.4);
  block('tree', a, r - 5.4, 0.4, b + 11.6, 2.8, 2.8, 6.6, { climb: true }); block('dead', a, r - 1, 14, b + 11.4, 2.8, 2.8, 4.2);
  go('climb', a, r - 5.4, 0.4, b + 11.6);
  block('tree', a, r - 5.6, -6.8, wallTop(2) + 0.3, 2.8, 2.8, 6.6, { climb: true }); block('dead', a, r - 5.2, 7.6, b + 14.6, 2.6, 2.6, 3);
  go('climb', a, r - 5.6, -6.8, wallTop(2) + 0.3);
  go('run', a, R[2] - 1.5, -6.8, wallTop(2)); landing(2, -6.8);
}
{
  // Propositions, in pairs: the true one stands on its ground, the false one on a pillar that has been cut through. Its stump will not take you on.
  const r = 117; let a = 78, y = H[2] + 2.3; go('run', 70, r, 0, H[2]);
  block('plinth', a, r, 0, y, 5, 5, 2.3); go('run', a, r, 0, y);
  [1, -1, -1, 1].forEach((side, i) => {
    a += gap(r, i ? 6.3 : 7.2); y += 0.9; const w = 3.2;
    block('true', a, r + side * 2.3, 0, y, w, w, y - H[2]);
    const lie = block('false', a, r - side * 2.3, 0, y, w, w, 0.9, { id: `false${i}` }); lie.lie = { delay: 0.55, back: 5 }; block('stump', a, r - side * 2.3, 0, y - 1.7, w * 0.8, w * 0.8, y - 1.7 - H[2]);
    go('run', a, r + side * 2.3, 0, y);
  });
  a += gap(r, 6.4); spur(2, a); over(2, a, r); spur(2, 50); spur(2, 149);
}

// ---------------------------------------------------------------- III. Rhetoric: ships' beaks from the speakers' platform, then a leap on trust
ring = 3;
export const ROSTRA = { a: G[3], r: 112.5, t: 14, y: H[2] + 23 };
{
  const a = G[3], b = H[2], r = 109;
  go('run', a, r + 6, -23, b);
  block('plinth', a, r, -23, b + 9, 4, 5, 9, { climb: true }); go('climb', a, r, -23, b + 9);
  for (const [t, up] of [[-14.6, 8.7], [-6, 9.6], [3.2, 8.6]] as const) { block('prow', a, r + 0.5, t, b + up, 3.4, 6.4, 1.6); go('run', a, r + 1.6, t, b + up); }
  block('rostral', a, ROSTRA.r, ROSTRA.t, ROSTRA.y, 4.4, 4.4, 16.5, { climb: true }); block('plinth', a, ROSTRA.r, ROSTRA.t, ROSTRA.y - 16.5, 4.4, 4.4, 6.5); go('climb', a, ROSTRA.r, ROSTRA.t, ROSTRA.y);
  go('leap', a, 94, ROSTRA.t - 4, H[3], 2);
}
{
  // The benches of an assembly, empty. They rise one after another, as a house rises for a speaker, and sit down again: go up with them.
  const r = 95, a = 160; go('run', 143, r, 0, H[3]);
  for (let i = 0; i < 5; i++) {
    const h = 1.1 + i * 0.95, t = -15.4 + i * 3.1, s = block('bench', a, r, t, H[3] + 0.3, 3, 9, 0.9 + h, { id: `bench${i}` });
    k.ride(k.mover(s, [at(0, 0, 0), at(0, h, 0)], { id: `rise${i}`, speed: h / 1.9, pause: 0.9, phase: 5.6 - i * 0.95 }), 1, 1.6);
  }
  spur(3, a); over(3, a, r); spur(3, 132); spur(3, 226); go('run', 186, 97.5, 0, H[3]); go('run', 194, 97, 0, H[3]);
}

// ---------------------------------------------------------------- IV. Arithmetic: gaps of two, three, four, five, six; then back again
ring = 4;
{
  const a = G[4], b = H[3], w = 2.4; let t = -16.5, y = b + 4;
  go('run', a, 98, t - 5, b);
  for (let n = 1; n <= 6; n++) { block('number', a, 97.5, t, y, w, w, y - b, { climb: n === 1 }); go(n === 1 ? 'climb' : 'run', a, 97.5, t, y); t += w + n + 1; y += 0.85; }
  t -= w + 7;
  y += 0.1; block('number', a, 91, t, y, w, w, y - b); go('run', a, 91, t, y);
  for (let n = 6; n >= 2; n--) { t -= w + n; y += n > 3 ? 0.85 : 1; block('number', a, 91, t, y, w, w, y - b); go('run', a, 91, t, y); }
  go('run', a, R[4] - 1.5, t, wallTop(4)); landing(4, t);
}
{
  // An abacus: three beads that never stop being counted across.
  const r = 76; let a = 221, y = H[4] + 4; go('run', 212, r, 0, H[4]);
  block('plinth', a - gap(r, 4), r, 0, y - 1.7, 3, 4, 2.3); go('run', a - gap(r, 4), r, 0, y - 1.7);
  block('plinth', a, r, 0, y, 5, 4, 4); go('run', a, r, 0, y);
  for (let i = 0; i < 3; i++) {
    a += gap(r, 7.6); y += 0.4; const s = block('bead', a, r, 0, y, 4, 6.4, 1.2, { id: `bead${i}` }), c = pol(a, r), p = (q: number) => { const e = pol(a, r + q); return at(e.x - c.x, 0, e.z - c.z); };
    BEADS.push({ a, r, y }); k.ride(k.mover(s, i % 2 ? [p(-2), p(2)] : [p(2), p(-2)], { id: `count${i}`, speed: 0.7 + i * 0.1, pause: 0.5 }), i === 1 ? 0 : 1, 2.2);
  }
  a += gap(r, 6.6); block('plinth', a - gap(r, 2.8), 69.5, 0, H[4] + 5, 2.4, 3, 5, { climb: true }); spur(4, a); over(4, a, r); spur(4, 191); spur(4, 294);
}

// ---------------------------------------------------------------- V. Geometry: five points, and the lines between them, drawn as you reach each one
ring = 5;
export const STAR = { a: G[5], r: 74.7, rho: 6.4 };
/** The five points in the order that draws a star, and the line that each one draws. No leap is long enough to do without it. */
export const POINTS: { t: number; r: number; y: number }[] = [];
export const RAYS: { id: string; from: V3; to: V3 }[] = [];
{
  const { a, r, rho } = STAR, b = H[4];
  [8.6, 10.2, 11.8, 13.4, 15].forEach((up, i) => { const q = rad(54 + 144 * i); POINTS.push({ t: Math.cos(q) * rho, r: r + Math.sin(q) * rho, y: b + up }); });
  go('run', a, r - 0.4, -13, b); go('run', a, r + 1.7, 2, b); go('run', a, r + 5, 8.5, b);
  POINTS.forEach((p, i) => {
    const q = i ? POINTS[i - 1] : { t: 8.5, r: r + 5.18 }, n = POINTS[(i + 1) % 5], L = Math.hypot(n.t - p.t, n.r - p.r) - 2.4, id = `ray${i}`;
    block('prism', a, p.r, p.t, p.y, 2.6, 2.6, p.y - b, { climb: i === 0, yaw: Math.atan2(q.t - p.t, q.r - p.r) }); go(i ? 'run' : 'climb', a, p.r, p.t, p.y);
    block('ray', a, (p.r + n.r) / 2, (p.t + n.t) / 2, p.y, 0.8, L, 0.3, { id, off: true, yaw: Math.atan2(n.t - p.t, n.r - p.r) }); RAYS.push({ id, from: pol(a, p.r, p.t, p.y), to: pol(a, n.r, n.t, p.y) });
  });
  go('run', a, R[5] - 1.5, POINTS[4].t, wallTop(5)); landing(5, POINTS[4].t);
}
{
  // Music before the gate of it: two voices, one going up as the other comes down. They are level for a moment, and that is when you cross.
  const r = 56.5, a = 304; go('run', 292, r, 0, H[5]);
  const low = block('voice', a, r, -2.4, H[5] + 0.4, 3.4, 6, 3.6, { id: 'voice0' }), high = block('voice', a, r, 2.4, H[5] + 5.6, 3.4, 6, 5.8, { id: 'voice1' }), as = { speed: 1.5, pause: 0.7 };
  const up = k.mover(low, [at(0, 0, 0), at(0, 3, 0)], { id: 'rises', ...as }), down = k.mover(high, [at(0, 0, 0), at(0, -3, 0)], { id: 'falls', ...as });
  k.ride(up, 1, 1.4); k.ride(down, 0, 1.4);
  const b = a + gap(r, 6.6); spur(5, b); over(5, b, r); spur(5, 276); spur(5, 378);
}

// ---------------------------------------------------------------- VI. Music: the pipes, and the sighs that sound them
ring = 6;
export const ORGAN = { a: G[6], r: 51.5, t: [-20.6, -9.2, 2.2, 13.6], y: [8.6, 9.3, 10, 10.7].map(u => H[5] + u) };
{
  const { a, r, t, y } = ORGAN, b = H[5];
  go('run', a, r + 5, t[0] - 0.5, b);
  t.forEach((q, i) => { block('pipe', a, r, q, y[i], 3, 3, y[i] - b, { climb: i === 0 }); go(i ? 'gust' : 'climb', a, r, q, y[i]); });
  block('pipe', a, r - 2, 21.4, wallTop(6) + 0.2, 3.2, 3.2, 7.4, { climb: true }); block('plinth', a, r - 2, 21.4, wallTop(6) - 7.2, 3.2, 3.2, wallTop(6) - 7.2 - b); go('climb', a, r - 2, 21.4, wallTop(6) + 0.2);
  go('run', a + 26, R[6] - 1.5, 0, wallTop(6)); go('run', a + 32, R[6] - 1.5, 0, wallTop(6));
}
go('run', 375, 37, 0, H[6]);

// ---------------------------------------------------------------- VII. Astronomy: seven planets round the last wall, and no stars above them
ring = 7;
export const PLANETS = ['Moon', 'Mercury', 'Venus', 'Sun', 'Mars', 'Jupiter', 'Saturn'];
/** Where each planet starts. They keep to a schedule: small circles upon the great circle, as Dante's astronomers had it. */
export const ORBIT: { name: string; a: number; r: number; y: number; size: number }[] = [];
/** Radius of the small circles, and the arc of the great one along which the Sun carries whoever stands on it. */
export const EPICYCLE = 1.2, SUN = { arc: 46, rise: 3, speed: 4.4 };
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
      // It stands a moment at each end and once on the way, as a planet does at its stations: time to step on, and to step off.
      const path = [0, 0.5, 1].map(u => { const p = pol(a + SUN.arc * u, r); return at(p.x - c.x, SUN.rise * u, p.z - c.z); }), m = k.mover(s, path, { id: 'sun', speed: SUN.speed, pause: 2.2 });
      a += SUN.arc + 1.6; y += SUN.rise; k.ride(m, 2, 1.2);
    } else {
      if (!i) go('climb', a, r, 0, y);
      // Mars and Saturn have to be climbed, so they only go forward and back again along the way you come, as the outer planets seem to.
      else if (up) { k.mover(s, [-0.9, 0.9].map(q => { const p = pol(a, r, q); return at(p.x - c.x, 0, p.z - c.z); }), { id: `turn${i}`, speed: 0.6, pause: 0.6, phase: i * 1.7 }); go('climb', a, r, 0, y, 1.8); }
      else k.ride(k.mover(s, turn(a, 0, 0), { id: `turn${i}`, mode: 'loop', speed: 0.9 + i * 0.05, phase: i * 1.7 }), 2, 1.5);
    }
    if (i < 6) for (let n = 1; n <= 2; n++) { a += n === 1 ? 10.4 : 9.4; y += 0.5; const q = r + (n === 1 ? 1.4 : -0.6); block('stone', a, q, 0, y, 2.4, 2.4, 1.1); go('run', a, q, 0, y); }
    a += i === 2 ? 11.7 : 10.6; y += i < 6 && i !== 3 && i !== 5 ? 0.5 : 0;
  });
}
export const LAST = ORBIT[6];
/** Bearing of the way back down: the side of the hill that no gate opens on. */
export const DOWN = 338;
/** Arch over each crossing: [wall, bearing, radius, metres along]. */
export const PORTALS: [number, number, number, number][] = [];
/** Height of the great pipe `u` of the way along the row: the length of each is a note. */
/** How high pipe `i` still stands. On the far half every second one is broken short, level with the one before: a narrow foot to spring from. */
export const stands = (i: number) => i < 10 && i % 2 ? pipe((i + 1) / 25) - 1.2 : pipe(i / 25);
export const PIPES = 61.2, pipeAt = (i: number) => ORGAN.a - 24 + i * 2;
export const pipe = (u: number) => 9 + 19 * Math.pow(Math.abs(u - 0.5) * 2, 1.6);
go('run', LAST.a, R[7] - 1.5, 0, wallTop(7));

// ---------------------------------------------------------------- what each art left standing in its court, along the outer wall
{
  const from = [0, 14, 74, 150, 224, 296], to = [0, 46, 121, 196, 271, 316], SIZE = [[1, 1, 1], [1.7, 0.6, 2.7], [0.7, 0.7, 3.4], [4.2, 1.7, 0.9], [1.5, 1.5, 3], [1.7, 1.7, 1.3]];
  for (ring = 1; ring <= 5; ring++) {
    const [w, d, h] = SIZE[ring], r = R[ring] - THICK - 1.7, step = [0, 5, 5.5, 6.5, 7, 9][ring]; let n = 0;
    for (let a = from[ring] - 360 + (to[ring] - from[ring]) + 26; a < to[ring]; a += step, n++) {
      const near = (g: number, m: number) => Math.abs(((a - g) % 360 + 540) % 360 - 180) < m;
      if (near(G[ring], 24) || near(G[ring + 1], 24) || SPURS.some(([i, q]) => i === ring && near(q, 4)) || near(DOWN, 12) || (ring === 3 && near(176, 19)) || (ring === 1 && near(12, 14))) continue;
      const up = ring === 4 ? 0.8 + (n % 5) * 0.9 : h; block('relic', a, r, 0, H[ring] + up, w, d, up, { id: `relic${ring}-${n}` });
    }
  }
}

// ---------------------------------------------------------------- the meadow: four companies in a ring, to be met in any order, and one heaven that goes round past all of them
ring = 7;
/** Bearing of each company's dais, and which stone of the lookout is there once you have seen them: "whom to have seen I feel myself exalted" (4.120). */
export const DAIS = { heroes: 60, others: 140, makers: 190, family: 318 };
export const COMPANIES = ['heroes', 'others', 'makers', 'family'] as const;
export const SEAT = { r: 17, y: H[7] + 5 }, HEAVEN = { r: 11.5, speed: 4.5 };
/** "An opening luminous and lofty" (4.116), over the wall. Each stone is a step you can just pull yourself up, so there is no doing without one. */
export const BALCONY = { r: 31, y: wallTop(7) + 9.6 };
export const MARK = { a: 0, r: 0 };
/** The stretch of the route that goes to each company: [first point, one past the last]. They can be walked in any order. */
export const LEGS: Record<string, [number, number]> = {};
{
  const f = H[7], { r, y } = SEAT, mid = R[7] - THICK / 2;
  for (const c of COMPANIES) block('dais', DAIS[c], r, 0, y, c === 'family' ? 7 : 5, 5, 5, { id: `dais-${c}` });
  // Two small heavens on one round, half of it apart. They stand at every company, and once where you came in.
  let was = ''; const leg = (c: string) => { if (was) LEGS[was][1] = k.route.length; LEGS[c] = [k.route.length, 0]; was = c; };
  const stops = [DAIS.heroes, DAIS.others, DAIS.makers, 254, DAIS.family], o = pol(stops[0], HEAVEN.r), path = stops.map(q => { const p = pol(q, HEAVEN.r); return at(p.x - o.x, 0, p.z - o.z); });
  const len = path.reduce((n, p, i) => { const q = path[(i + 1) % 5]; return n + Math.hypot(q.x - p.x, q.z - p.z); }, 0), rest = 2, period = len / HEAVEN.speed + rest * 5;
  for (const i of [0, 1]) { const s = block('heaven', stops[0], HEAVEN.r, 0, y - 0.3, 3.6, 3.6, 1.1, { id: `heaven${i}`, yaw: -rad(stops[0]) }); k.mover(s, path, { id: `turns${i}`, mode: 'loop', speed: HEAVEN.speed, ease: true, pause: rest, phase: i * period / 2 }); }
  go('run', LAST.a, 22, 0, f); go('run', LAST.a, 12, 0, f, 1.4);
  leg('family');
  // The family of those who know: each thing said is said twice, and one of the two is true (as in the third court, but nobody tells you so here)
  {
    const q = 20; let a = DAIS.family - gap(q, 14.4); go('run', a - 5, q, 0, f);
    block('plinth', a, q, 0, f + 2.9, 2.6, 2.6, 2.9, { climb: true }); go('climb', a, q, 0, f + 2.9);
    [1, -1].forEach((side, i) => { a += gap(q, 4.4); const h = f + 3.6 + i * 0.7; block('true', a, q + side * 1.7, 0, h, 2.4, 2.4, h - f); const l = block('false', a, q - side * 1.7, 0, h, 2.4, 2.4, 0.9, { id: `false${4 + i}` }); l.lie = { delay: 0.55, back: 5 }; block('stump', a, q - side * 1.7, 0, f + 1.7, 1.9, 1.9, 1.7); go('run', a, q + side * 1.7, 0, h); });
    go('run', DAIS.family, r, 0, y);
  }
  leg('heroes');
  // The heroes: leaps that grow, as in the fourth court.
  {
    const q = 16.5, at3: [number, number][] = []; let a = DAIS.heroes - gap(q, 2.5); [5, 4, 3].forEach((m, i) => { a -= gap(q, m + 1.1); const h = y - 0.7 * (i + 1); block('number', a, q, 0, h, 2.2, 2.2, h - f, { climb: i === 2 }); at3.unshift([a, h]); a -= gap(q, 1.1); });
    go('run', a - 2, 13, 0, f); at3.forEach(([b, h], i) => go(i ? 'run' : 'climb', b, q, 0, h)); go('run', DAIS.heroes, r, 0, y);
  }
  leg('others');
  // On the other side: a line that will not be drawn until you stand at its beginning.
  {
    const a = DAIS.others - gap(r, 15.4), d = DAIS.others; Object.assign(MARK, { a, r }); go('run', a, 13, 0, f); block('prism', a, r, 0, y, 2.6, 2.6, 5, { climb: true }); go('climb', a, r, 0, y);
    const p = pol(a, r, 0, y), q = pol(d, r, 0, y), u = 1.2 / Math.hypot(q.x - p.x, q.z - p.z), L = Math.hypot(q.x - p.x, q.z - p.z) - 3.4, v = 0.5 - u * 0.5, id = 'ray5';
    const c = at(p.x + (q.x - p.x) * v, y, p.z + (q.z - p.z) * v), t = k.slab(c.x, y, c.z, 0.8, L, 0.3, { id, off: true, yaw: Math.atan2(q.x - p.x, q.z - p.z), skin: 'iron' }); t.hidden = true; looks.push({ s: t, style: 'ray', ring }); RAYS.push({ id, from: p, to: q });
    go('run', d, r, 0, y);
  }
  leg('makers');
  // Makers and healers: one pan of a balance, that sinks to the grass and rises again.
  {
    const a = DAIS.makers - gap(r, 5.2); go('run', a - 3, 12.6, 0, f); const pan = block('pan', a, r, 0, f + 0.4, 3, 3, 4.9, { id: 'pan' });
    const m = k.mover(pan, [at(0, 0, 0), at(0, 4.3, 0)], { id: 'balance', speed: 1.5, pause: 1.6 }); k.ride(m, 1, 1.2); go('run', DAIS.makers, r, 0, y);
  }
  leg('end');
  // Up to the wall, and by four stones to the place from which they can all be seen.
  go('run', 175, 12.5, 0, f); go('run', 100, 12.5, 0, f); go('run', 38, 18.6, 0, f);
  for (let i = 0; i < 6; i++) block('step', 38, 20.3 + i * 0.8, 0, f + 0.8 * (i + 1), 4, i === 5 ? 1.2 : 0.8, 0.8 * (i + 1));
  go('run', 38, mid, 0, wallTop(7));
  COMPANIES.forEach((c, i) => { const q = 28.2 - i * 6.5, h = wallTop(7) + 2.4 * (i + 1); block('raised', q, mid, 0, h, 3, 3, 2.4 * (i + 1), { id: `stone-${c}`, off: true }); go('climb', q, mid, 0, h); });
  block('step', 0, mid, 0, BALCONY.y - 1.2, 5, 3, 8.4); block('balcony', 0, BALCONY.r, 0, BALCONY.y, 5, 12, 1.2, { id: 'balcony' });
  go('run', 0, 27, 0, BALCONY.y); LEGS.end[1] = k.route.length;
  // The fire stands on three broad steps, under a bowl.
  for (const [up, w, h] of [[0.35, 9.2, 0.35], [0.7, 7.8, 0.7], [1.05, 6.4, 1.05], [3.8, 2.4, 3.8]]) block('altar', 0, 0, 0, f + up, w, w, h);
}
// ---------------------------------------------------------------- the secret: one soul "alone, apart" (4.129), off the critical path
ring = 3;
export const APART = { a: 176, r: 95.5, y: H[3] + 28 };
/** The bench of those who were led out: nobody sits near it. */
export const EMPTY = { a: 214, r: 19 };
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

// ---------------------------------------------------------------- the arches over the gates, and the great pipes: you cannot walk through them
{
  const last = (st: Style, g: number) => { const c = looks.filter(l => l.style === st && l.ring < 7).at(-1)!.s.c; return c.x * Math.cos(rad(g)) - c.z * Math.sin(rad(g)); };
  PORTALS.push([1, 0, R[1] - 2.1, 23], [2, 60, R[2] - 1.6, -6.8], [4, 210, R[4] - 1.6, last('number', 210)], [5, 285, R[5] - 1.6, last('prism', 285)], [6, 345, R[6] - 1.6, 20], [7, LAST.a, R[7] - 1.6, 0], [3, ROSTRA.a, R[3] - 1.6, ROSTRA.t - 1.8]);
  for (const [n, a, r, t] of PORTALS) for (const q of [-1, 1]) { ring = n; block('unseen', a, r, t + q * (n === 3 ? 5 : 3.1), wallTop(n) + 4.4, 1, 1.6, 4.4); }
  ring = 5; for (let i = 0; i < 26; i++) block('unseen', pipeAt(i), PIPES, 0, H[5] + stands(i), 1.3, 1.3, stands(i));
}
