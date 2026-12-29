import { Group, Vector4, type Mesh } from 'three/webgpu';
import type { Nimrod } from '../../../sim/guardians/nimrod.ts';
import { K } from '../../../sim/guardians/nimrod.ts';
import type { GuardianEvent } from '../../../sim/guardians/types.ts';
import { N, PUNCHES, RAMP, STRIDE } from '../../../sim/guardians/nimrod/plan.ts';
import { rng } from '../../../sim/math.ts';
import { BRICK, burnt, CORE, FIRE, GLAZE, h11, Mason, type Moved, MUD, NICHE, now, put, RELIEF, STONE, T, turn, wob, WOOD, type Q } from './place-stuff.ts';
import type { Spray } from './place-spray.ts';
const { attribute, clamp, cos, float, floor, length, max, min, mix, normalize, select, sin, smoothstep, uniform, uniformArray, vec3 } = T, W = N.tower, DA = RAMP[1].a - RAMP[0].a, FACE = 27, OUT = 34.4, IN_W = 3 * DA * FACE, OUT_W = 3 * DA * OUT, HIGH = 9, UP = 7, LOW = 8, CORES = 6.3, LAST = 95;

// ---- the stones, cut once ----
interface Arcade { w: number; h: number; n: number; sill: number; /** Half the width of an opening. */ r: number; deep: number; /** Blind: how far back its wall stands. */ blind?: number; relief?: number; y0?: number; cornice?: number; /** Seen only from afar. */ far?: boolean; /** Seen through. */ open?: boolean; step?: number }
/** One bay of wall: a dado, a string course, round arches in two orders, a cornice on dentils. Each part is a piece that can fly. */
function arcade(M: Mason, o: Arcade) {
  const { w, h, n, sill, r, deep, y0 = 0, cornice = 0.24, far = false } = o, half = w / 2, c = w / n, top = h - 0.45, spring = Math.min(top - r - 0.9, sill + 0.4 + (h - sill) * 0.42), R2 = r + 0.62, bv = far ? 0 : 0.05, step = far ? 9 : o.step ?? 1.3, back = !far || !!o.open;
  for (let i = 0; i < 3; i++) { const a = -half + i * w / 3, b = a + w / 3; M.box(a, b, y0, sill, -deep, -0.03, { mat: o.relief ?? BRICK, side: CORE, bevel: 0.03, worn: o.relief ? 0 : 0.03, step, back }); M.end(); M.box(a, b, sill, sill + 0.38, -deep - 0.06, 0.09, { mat: STONE, bevel: 0.06, step, back }); M.end(); }
  for (let k = 0; k < n; k++) {
    const x = -half + c * (k + 0.5), l = x - c / 2, rr = x + c / 2, b = sill + 0.38;
    for (const s of [-1, 1]) { const e = s < 0 ? l : rr, i1 = x + s * r; M.box(Math.min(e, i1), Math.max(e, i1), b, spring, -deep, -0.04, { side: BRICK, bevel: bv, step, back }); if (!far) M.box(Math.min(i1, i1 - s * 0.26), Math.max(i1, i1 - s * 0.26), b, spring, -deep + 0.1, -0.36, { mat: STONE, bevel: 0.04 }); M.box(Math.min(i1 + s * 0.45, i1 - s * 0.3), Math.max(i1 + s * 0.45, i1 - s * 0.3), spring - 0.26, spring, -deep, 0.06, { mat: STONE, bevel: far ? 0 : 0.04, step, back }); M.end(); }
    const S = far ? 6 : 9, G = S / 3, at = (t: number, q: number) => [x - Math.cos(t) * q, spring + Math.sin(t) * q];
    for (let g = 0; g < 3; g++) { for (let j = g * G; j < g * G + G; j++) {
      const t0 = j / S * Math.PI, t1 = (j + 1) / S * Math.PI, key = j === 4 && !far; M.cut([at(t0, r), at(t0, R2 + (key ? 0.16 : 0)), at(t1, R2 + (key ? 0.16 : 0)), at(t1, r)], -deep, key ? 0.12 : 0.05, { mat: j % 2 ? BRICK : STONE, side: STONE, bevel: far ? 0 : 0.035, worn: 0.012, step, back }); if (!far) M.cut([at(t0, r - 0.26), at(t0, r), at(t1, r), at(t1, r - 0.26)], -deep + 0.1, -0.36, { mat: BRICK, side: BRICK, bevel: 0, worn: 0.01, step: 9 });
      const p = at(t0, R2), q = at(t1, R2); if (q[0] - p[0] > 0.02) M.cut([p, q, [q[0], top], [p[0], top]], -deep, -0.04, { bevel: 0, worn: 0, back, step: 9 });
    } if (g !== 1) { const s = g ? 1 : -1, a = x + s * R2, e = s < 0 ? l : rr; if (Math.abs(e - a) > 0.05) M.box(Math.min(a, e), Math.max(a, e), spring, top, -deep, -0.04, { side: BRICK, bevel: bv, step, back }); } M.end(); }
    if (o.blind) { M.cut([[x - r, b], [x + r, b], [x + r, spring], ...Array.from({ length: 5 }, (_, i) => at(Math.PI - (i + 1) / 6 * Math.PI, r)), [x - r, spring]], -deep - 0.1, -o.blind, { mat: NICHE, bevel: 0, worn: 0, back: false, step: 9 }); M.end(); }
  }
  for (let i = 0; i < 3; i++) { const a = -half + i * w / 3, b = a + w / 3; if (!far) for (let j = 0; j < 4; j++) { const x = a + (j + 0.25) * w / 12; M.box(x, x + w / 24, top - 0.28, top, -0.1, cornice * 0.6, { mat: STONE, bevel: 0, worn: 0.015, back: false, step: 9 }); } M.box(a, b, top, h, -deep - 0.1, cornice, { mat: STONE, bevel: 0.08, worn: 0.05, step, back }); M.end(); }
  if (far && !o.open) for (const s of [-1, 1]) { M.box(Math.min(0, s * half), Math.max(0, s * half), y0, h, -deep - 0.3, -deep, { bevel: 0, worn: 0.05, step: 3 }); M.end(); }
}
const inner = (relief: number) => { const M = new Mason(101); arcade(M, { w: IN_W, h: HIGH, n: 1, sill: 2.35, r: 2.15, deep: 1.5, relief, y0: -2 }); return M; };
/** Which of the three stretches of the climb a stone is on: the finished gate, the works, the open top. */
const reach = (i: number) => i < 31 ? 0 : i < 61 ? 1 : 2;
/** Low on the climb: a wall of the Ishtar gate, blue from foot to battlement, four rows of beasts one over the other. */
const gate = () => {
  const M = new Mason(115), h = IN_W / 2, w = IN_W / 3, o = { bevel: 0.03, worn: 0, step: 9, side: CORE }; for (let i = 0; i < 3; i++) { const a = -h + i * w, b = a + w; M.box(a, b, -2, 0.25, -1.5, 0.08, { ...o, mat: STONE, bevel: 0.07 }); M.end(); for (let j = 0; j < 4; j++) { M.box(a, b, 0.25 + j * 2.1, 2.35 + j * 2.1, -1.5, -0.04, { ...o, mat: GLAZE, bevel: 0 }); M.end(); } M.box(a, b, 8.65, 9, -1.6, 0.22, { ...o, mat: STONE, bevel: 0.07 }); M.end(); }
  for (const s of [-1, 1]) for (let j = 0; j < 3; j++) { const x = s * (h - 0.42); M.box(x - 0.42, x + 0.42, -2 + j * 3.75, 1.75 + j * 3.75, -0.2, 0.16, { ...o, mat: j === 2 ? STONE : BRICK, bevel: 0.05, worn: 0.02, step: 1.3, back: false }); M.end(); }
  for (let i = 0; i < 3; i++) { const x = -h + (i + 0.5) * w; M.cut([[x - 0.8, 9], [x + 0.8, 9], [x + 0.8, 9.5], [x + 0.5, 9.5], [x + 0.5, 10], [x + 0.2, 10], [x + 0.2, 10.4], [x - 0.2, 10.4], [x - 0.2, 10], [x - 0.5, 10], [x - 0.5, 9.5], [x - 0.8, 9.5]], -0.7, 0, { mat: BRICK, side: STONE, bevel: 0.05, worn: 0.02, step: 9 }); M.end(); } return M;
};
/** Half way: the same arch still in its scaffold, poles and planks over the road, and hods of brick left swinging from their beams. */
const scaffold = () => {
  const M = inner(RELIEF), bar = beams(M), h = IN_W / 2, r = rng(61); for (let i = 0; i < 3; i++) { const x = -h + 0.35 + i * 2.95; bar(x, -1.8, 0.38, x + (r() - 0.5) * 0.25, 10.6 + r() * 1.4, 0.42, 0.075); M.end(); for (const y of [4.25, 7.35]) { bar(x, y, -0.3, x + 0.05, y + 0.05, 2.1, 0.065); M.end(); } }
  for (const [y, n] of [[4.36, 3], [7.46, 2]]) for (let i = 0; i < n; i++) { M.tread(-h - 0.1 + r() * 0.7, h - r() * 1.3, 0.5 + i * 0.42, 0.87 + i * 0.42, y, y + 0.07, { mat: WOOD, bevel: 0, worn: 0.03, step: 4 }); M.end(); } bar(-h, 4.4, 0.5, 0, 7.4, 0.5, 0.055); bar(0.1, 7.4, 0.5, h, 4.4, 0.5, 0.055); M.end(); for (let i = 0; i < 5; i++) { M.box(-2.6 + i * 0.36, -2.28 + i * 0.36, 4.43, 4.62 + (i % 3) * 0.19, 0.55, 1, { bevel: 0.02, worn: 0.02, step: 9 }); } M.end();
  bar(-1.1, 8.5, -0.8, -1, 8.9, 3.3, 0.1); M.end(); for (const [x, z, y] of [[-1.03, 3.05, 4.7], [-1.05, 2.2, 5.9]]) { bar(x, 8.8, z, x, y + 0.75, z, 0.025); for (const s of [-1, 1]) bar(x, y + 0.75, z, x + s * 0.4, y + 0.1, z, 0.02); M.box(x - 0.45, x + 0.45, y, y + 0.12, z - 0.34, z + 0.34, { mat: WOOD, bevel: 0.02, worn: 0.02, step: 9 }); for (let i = 0; i < 7; i++) { const u = x - 0.4 + (i % 3) * 0.27, v = y + 0.12 + Math.floor(i / 3) * 0.16; M.box(u, u + 0.25, v, v + 0.15, z - 0.26, z + 0.26, { bevel: 0.02, worn: 0.01, step: 9 }); } M.end(); } return M;
};
/** Near the top: courses laid in steps and left, a wooden former still waiting for its arch, and nothing above but the sky. */
const undone = () => {
  const M = new Mason(116), bar = beams(M), h = IN_W / 2, r = rng(77), n = 9, w = IN_W / n; for (let i = 0; i < 3; i++) { const a = -h + i * IN_W / 3; M.box(a, a + IN_W / 3, -2, 0.33, -1.5, 0.05, { mat: STONE, bevel: 0.06 }); M.end(); }
  const tall = [9, 8, 5, 3, 2, 2, 3, 6, 9]; for (let i = 0; i < n; i++) for (let j = 0; j < tall[i]; j++) { const a = -h + (i + (j % 2 && i ? -0.16 : 0)) * w, b = -h + (i + 1 + (j % 2 && i < n - 1 ? -0.16 : 0)) * w; M.box(a + 0.01, b - 0.01, 0.33 + j * 0.495, 0.33 + (j + 1) * 0.495 - 0.01, -1.4 + r() * 0.1, -0.02 - r() * 0.07, { mat: j === 4 ? STONE : BRICK, bevel: 0.018, worn: 0.02, step: 9 }); M.end(); }
  const at = (t: number, q: number) => [Math.cos(t) * q, 2.5 + Math.sin(t) * q]; for (const z of [-1.1, -0.3]) for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI, b = (i + 1) / 7 * Math.PI; M.cut([at(a, 1.55), at(a, 1.8), at(b, 1.8), at(b, 1.55)], z - 0.06, z + 0.06, { mat: WOOD, bevel: 0, worn: 0.01, step: 9 }); } M.end(); bar(-1.7, 2.45, -0.7, 1.7, 2.45, -0.7, 0.08); bar(0, 1.3, -0.7, 0, 4.2, -0.7, 0.07); bar(-1.2, 1.3, -0.7, 0, 3.6, -0.7, 0.05); bar(1.2, 1.3, -0.7, 0, 3.6, -0.7, 0.05); M.end();
  bar(-h + 0.5, -1, 0.35, -h + 0.7, 7.4, 0.35, 0.08); bar(h - 0.4, -1, 0.35, h - 0.6, 6.2, 0.35, 0.08); bar(-h + 0.3, 5.6, 0.4, h, 5.1, 0.4, 0.06); M.end(); for (let i = 0; i < 8; i++) { const x = 0.4 + (i % 4) * 0.4, y = 1.33 + Math.floor(i / 4) * 0.22; M.box(x, x + 0.36, y, y + 0.21, -1.1, -0.35, { bevel: 0.03, worn: 0.02, step: 9 }); } M.end(); return M;
};
const high = () => { const M = new Mason(109); arcade(M, { w: IN_W, h: UP, n: 2, sill: 0.9, r: 1.1, deep: 1.3, y0: -1.2, far: true, open: true }); return M; };
const lower = () => { const M = new Mason(103); arcade(M, { w: OUT_W, h: LOW, n: 2, sill: 1.5, r: 1.35, deep: 2.4, blind: 1.25, y0: -1.2, cornice: 0.55, far: true }); // buttresses, stepped back twice
  for (const s of [-1, 1]) { let y = -1.2; for (const [h, d] of [[4, 1.7], [2.4, 1.2], [1.6, 0.8]]) { M.box(s * OUT_W / 2 - 0.75, s * OUT_W / 2 + 0.75, y, y + h, -0.3, d, { bevel: 0, worn: 0.05, step: 9, back: false }); M.end(); y += h; } } return M; };
/** The wall his fist will come through: laid dry, in single great bricks, over fire. */
const weak = (kind: number) => {
  const M = new Mason(104), body = [GLAZE, BRICK, MUD][kind], h = IN_W / 2, C = 8, Rw = 10, w = 2 * (h - 0.35) / C, hh = 0.56;
  for (let j = 0; j < Rw; j++) for (let i = -1; i < C; i++) { if (kind === 2 && j > 5 + (i * 5 + 9) % 4) continue; const s = j % 2 ? 0.5 : 0, a = Math.max(-h + 0.35, -h + 0.35 + (i + s) * w), b = Math.min(h - 0.35, -h + 0.35 + (i + 1 + s) * w); if (b - a < 0.05) continue; M.box(a + 0.012, b - 0.012, -0.2 + j * hh + 0.012, -0.2 + (j + 1) * hh - 0.012, -0.95, -0.02 - hashy(i, j) * 0.1, { mat: kind && (i * 3 + j) % 7 === 0 ? STONE : body, side: kind === 2 ? MUD : CORE, bevel: j > 1 && j < 7 && i > 1 && i < 6 ? 0.02 : 0, worn: 0.02, step: 9, back: false }); M.end(); }
  for (let i = 0; i < 4; i++) { M.box(-h + 0.2, h - 0.2, -0.3 + i * 1.45, 1.15 + i * 1.45, -1.4, -1.15, { mat: FIRE, bevel: 0, worn: 0, back: false }); M.end(); }
  for (const s of [-1, 1]) { M.box(Math.min(s * h, s * (h - 0.35)), Math.max(s * h, s * (h - 0.35)), -2, 5.4, -1.5, 0.05, { mat: STONE }); M.end(); } M.box(-h, h, -2, -0.2, -1.5, 0); M.end(); if (kind === 1) { const bar = beams(M); for (const x of [-h + 0.5, 0.2, h - 0.5]) { bar(x, -1.8, 0.4, x + 0.15, 10.5, 0.42, 0.075); M.end(); } bar(-h, 4.3, 0.45, 0, 7.6, 0.45, 0.055); M.end(); M.tread(-h, h, 0.5, 1.3, 7.4, 7.48, { mat: WOOD, bevel: 0, worn: 0.03, step: 9 }); M.end(); }
  if (kind < 2) for (let i = 0; i < 3; i++) { const a = -h + i * IN_W / 3, b = a + IN_W / 3; M.box(a, b, 5.4, 5.85, -1.5, 0.1, { mat: STONE }); M.box(a, b, 5.85, 8.4, -1.5, -0.03, { mat: body, side: BRICK, bevel: kind ? 0.05 : 0 }); M.end(); M.box(a, b, 8.4, 9, -1.6, 0.24, { mat: STONE, bevel: 0.08 }); M.end(); } return M;
};
/** A stone of the ramp and what carries it. Its top is the box Dante runs on. */
const tread = (kind: number) => {
  const M = new Mason(105 + kind * 20), x = STRIDE / 2 + 0.25, z = W.wide / 2, r = rng(12);
  if (kind === 2) { M.tread(-x, x, -z, z, -1.35, -0.13, { bevel: 0.05, worn: 0.03, step: 9 }); M.end(); for (let i = 0; i < 8; i++) { const a = -z + i * z / 4; M.tread(-x - r() * 0.12, x + r() * 0.12, a + 0.03, a + z / 4 - 0.02 - r() * 0.05, -0.13, -r() * 0.035, { mat: WOOD, bevel: 0.02, worn: 0.02, step: 9, back: false }); M.end(); } } // planks laid over the raw brick
  else for (const [a, b, mat] of kind ? [[-z, -z + 0.7, STONE], [-z + 0.7, 0.2, BRICK], [0.2, z - 0.7, BRICK], [z - 0.7, z, STONE]] : [[-z, -z + 0.75, GLAZE], [-z + 0.75, 0, STONE], [0, z - 0.75, STONE], [z - 0.75, z, GLAZE]]) { M.tread(-x, x, a + 0.015, b - 0.015, -1.35, 0, { mat, side: mat === GLAZE ? BRICK : mat, bevel: 0.055, worn: 0.02, step: 9, back: false }); M.end(); }
  M.box(-1.46, 1.46, -CORES, -1.3, 1.9, 3.32, { bevel: 0.05 }); for (let i = 0; i < 3; i++) M.box(-1.3 + i * 0.96, -0.72 + i * 0.96, -2.3, -1.34, 3.1, 3.68, { mat: STONE, bevel: 0.09, back: false }); M.end(); M.lump(-1.5, 1.5, -5.6, -1.25, -3.8, 2.2, CORE, 0.3, 2); M.end(); return M;
};
const E = RAMP[RAMP.length - 1], ZB = W.wide / 2;
/** Thrown across the way: a brick-cart on its side, still burning beneath; and a field kiln. One metre high, as wide as the ramp. */
const cart = () => {
  const M = new Mason(106); for (const s of [-1, 1]) { M.yawed(s * Math.PI / 2, 0, 0, () => M.cut([[-ZB, 0.05], [ZB, 0.05], [ZB, 0.42], [-ZB, 0.42]], 0.1, 0.3, { mat: FIRE, bevel: 0, worn: 0, back: false })); for (const y of [0.4, 0.62]) M.yawed(s * Math.PI / 2, 0, 0, () => M.box(-ZB, ZB, y, y + 0.17, 0.3, 0.42, { mat: WOOD, bevel: 0.03, worn: 0.03 })); }
  M.tread(-0.42, 0.42, -ZB, ZB, 0.72, 0.84, { mat: WOOD }); M.end(); for (let i = 0; i < 12; i++) { const z = -ZB + 0.05 + i * 0.622; M.tread(-0.44, 0.44, z, z + 0.58, 0.84, 0.92 + (i * 7 % 4) * 0.026, { mat: i % 3 ? BRICK : STONE, bevel: 0.05 }); } M.end();
  for (const z of [-2.9, -0.2, 2.5]) for (const s of [-1, 1]) M.yawed(s * Math.PI / 2, 0, 0, () => { const p = s * z, ring = (a: number, r: number) => [p + Math.cos(a) * r, 0.5 + Math.sin(a) * r]; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, b = (i + 1) / 10 * 6.283; M.cut([ring(a, 0.36), ring(a, 0.49), ring(b, 0.49), ring(b, 0.36)], 0.4, 0.5, { mat: WOOD, bevel: 0, worn: 0 }); } for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI + 0.3, u = Math.cos(a), v = Math.sin(a); M.cut([[p + u * 0.4 + v * 0.04, 0.5 + v * 0.4 - u * 0.04], [p + u * 0.4 - v * 0.04, 0.5 + v * 0.4 + u * 0.04], [p - u * 0.4 - v * 0.04, 0.5 - v * 0.4 + u * 0.04], [p - u * 0.4 + v * 0.04, 0.5 - v * 0.4 - u * 0.04]], 0.42, 0.48, { mat: WOOD, bevel: 0, worn: 0 }); } }); M.end(); return M;
};
const oven = () => {
  const M = new Mason(107), n = 6, w = 2 * ZB / n; for (const s of [-1, 1]) M.yawed(s * Math.PI / 2, 0, 0, () => { for (let i = 0; i < n; i++) { const x = -ZB + (i + 0.5) * w, r = 0.36; M.cut([[x - r, 0], [x + r, 0], [x + r, 0.4], [x + 0.2, 0.68], [x - 0.2, 0.68], [x - r, 0.4]], 0.05, 0.22, { mat: FIRE, bevel: 0, worn: 0, back: false }); for (const q of [-1, 1]) M.box(Math.min(x + q * r, x + q * w / 2), Math.max(x + q * r, x + q * w / 2), 0, 0.44, 0, 0.42, { bevel: 0.04 }); M.cut([[x - w / 2, 0.42], [x - r, 0.42], [x - 0.2, 0.68], [x + 0.2, 0.68], [x + r, 0.42], [x + w / 2, 0.42], [x + w / 2, 0.84], [x - w / 2, 0.84]], 0, 0.42, { bevel: 0.03, worn: 0.01 }); } });
  M.end(); for (let i = 0; i < 9; i++) M.tread(-0.45, 0.45, -ZB + i * ZB * 2 / 9, -ZB + (i + 1) * ZB * 2 / 9 - 0.02, 0.8, 0.985, { mat: STONE, bevel: 0.06 }); M.end(); return M;
};
/** Timber from one point to another. */
const beams = (M: Mason) => (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t: number) => { const l = Math.hypot(x1 - x0, y1 - y0, z1 - z0), at = M.p.length; M.box(-t, t, 0, l, -t, t, { mat: WOOD, bevel: 0, worn: 0.03, step: 4 }); const u = [(x1 - x0) / l, (y1 - y0) / l, (z1 - z0) / l], c = u[1], ax = [u[2], 0, -u[0]], s = Math.hypot(ax[0], ax[2]) || 1, kx = ax[0] / s, kz = ax[2] / s, S = Math.hypot(u[0], u[2]); for (let i = at; i < M.p.length; i += 3) for (const [q, o] of [[M.p, 1], [M.n, 0]] as const) { const X = q[i], Y = q[i + 1], Z = q[i + 2], D = (kx * X + kz * Z) * (1 - c); q[i] = X * c + (-kz * Y) * S + kx * D + o * x0; q[i + 1] = Y * c + (kz * X - kx * Z) * S + o * y0; q[i + 2] = Z * c + (kx * Y) * S + kz * D + o * z0; } };
/** Two storeys of the upper tower, seven metres wide and nine high: small windows on both its faces, some with a kiln behind them. Its size is told by how small they are. */
const storeys = () => {
  const M = new Mason(110), h = IN_W / 2, o = { bevel: 0, worn: 0.05, step: 9, front: false }, D0 = -3.2; for (let k = 0; k < 2; k++) { const y = k * 4.5, n = 3, w = IN_W / n;
    for (let i = 0; i < n; i++) { const x = -h + (i + 0.5) * w, l = x - w / 2, rr = x + w / 2, a = x - 0.48, b = x + 0.48; M.box(l, rr, y - 0.05, y + 1.1, D0, 0, o); M.box(l, a, y + 1.1, y + 3.4, D0, i === 0 ? 0.35 : 0, o); M.box(b, rr, y + 1.1, y + 3.4, D0, 0, o); M.end(); M.box(a, b, y + 1.1, y + 3.4, -2, -1.2, { ...o, mat: NICHE, side: BRICK }); M.end(); }
    M.box(-h, h, y + 3.4, y + 4.1, D0, 0, { ...o, step: 3 }); M.box(-h, h, y + 4.1, y + 4.5, D0 - 0.45, 0.45, { ...o, mat: STONE }); M.end(); }
  return M;
};
/** What stands under them, seen across the chasm: plain wall between buttresses. */
const footing = () => { const M = new Mason(111), h = IN_W / 2, o = { bevel: 0, worn: 0.12, step: 9, front: false }; for (let i = 0; i < 2; i++) { M.box(-h + i * h, i * h, -0.1, 4.6, -1.4, 0, o); M.end(); M.box(-h + i * h, i * h, 4.6, 9, -1.4, -0.12, o); M.end(); } M.box(-h - 0.8, -h + 0.8, -0.1, 9, -2.6, 0, { ...o, step: 9 }); M.box(-h, h, 8.5, 9, -1.9, 0.3, { ...o, mat: STONE, step: 9 }); M.end(); return M; };
/** Scaffold and a crane on the torn top, both a good deal taller than a man would like. */
const works = () => {
  const M = new Mason(112), bar = beams(M), r = rng(44); for (let i = 0; i < 4; i++) { const x = -4.5 + i * 3; bar(x, -11, -4.2, x + 0.2, 3 + r() * 6, -4.2, 0.16); if (i < 3) { for (const y of [-8, -4, 0, 3.4]) bar(x - 0.5, y, -4.3, x + 3.4, y + (r() - 0.5) * 0.5, -4.3, 0.13); bar(x, -8, -4.4, x + 3, -4, -4.4, 0.1); } } M.end();
  bar(0, -2, -1.5, 0.4, 13, -1.5, 0.42); bar(0.3, 6, -1.5, -8.5, 17, -4.5, 0.32); bar(0.4, 13, -1.5, -4.6, 14, -3.2, 0.12); bar(0.4, 13, -1.5, 4.5, 0, -1.5, 0.14); bar(-8.4, 17, -4.5, -8.4, 5.5, -4.5, 0.06); M.box(-9.3, -7.5, 3.9, 5.5, -5.2, -3.8, { mat: STONE, bevel: 0 }); for (let i = 0; i < 8; i++) { const a = i * 0.785, b = a + 0.785, p = (q: number, R: number) => [2 + Math.cos(q) * R, 2.4 + Math.sin(q) * R]; M.cut([p(a, 1.9), p(a, 2.3), p(b, 2.3), p(b, 1.9)], -1.9, -0.9, { mat: WOOD, bevel: 0, worn: 0, step: 9 }); } M.end(); return M;
};
/** The unfinished top: a deck of stone on a pier that goes down into the dark, two merlons, and on its far side the scaffold and the crane nobody will work again. */
const summit = () => {
  const M = new Mason(108), cx = 0, cz = 0, H = 6.5; let r = rng(9);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const a = cx - H + i * 2.6, b = cz - H + j * 3.25; M.tread(a + 0.02, a + 2.58, b + 0.02, b + 3.23, -1.5, -r() * 0.03, { mat: (i + j * 2) % 4 === 1 ? BRICK : STONE, side: STONE, bevel: 0.07 }); M.end(); }
  for (let l = 0; l < 3; l++) { const y1 = -1.5 - (l ? 1.2 + (l - 1) * 5 : 0), g = l === 0 ? 0.35 : -0.5 - l * 0.4, zm = l < 2 ? cz : cz - H * 0.55; // corbelled out from the wall: the first turn of the ramp runs beneath
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x0 = sx < 0 ? cx - H - g : cx, z0 = sz < 0 ? cz - H - g : zm, z1 = sz < 0 ? zm : l < 2 ? cz + H + g - l * 2.6 : cz - H * 0.1; M.box(x0, x0 + H + g, y1 - (l ? 5 : 1.2), y1, z0, z1, { mat: l ? BRICK : STONE, bevel: 0.2, worn: 0.18 }); M.end(); } }
  r = rng(10); const bar = beams(M);
  const zo = cz + H + 0.7; for (let i = 0; i < 5; i++) { const x = cx - H + i * 3.2; bar(x, -12, zo, x + (r() - 0.5) * 0.3, 2 + r() * 5, zo, 0.13); if (i < 4) { for (const y of [-8, -4, -0.4, 2.6]) if (r() > 0.2) bar(x - 0.4, y, zo + 0.15, x + 3.6, y + (r() - 0.5) * 0.4, zo + 0.15, 0.1); bar(x, -8, zo + 0.2, x + 3.2, -4, zo + 0.2, 0.08); } M.end(); }
  bar(cx + 4.8, -1, zo + 0.8, cx + 4.6, 9, zo + 0.5, 0.28); bar(cx + 4.6, 5, zo + 0.6, cx - 4, 12.5, zo - 0.5, 0.22); bar(cx + 4.6, 9, zo + 0.5, cx - 1, 9.9, zo - 0.2, 0.08); bar(cx - 4, 12.4, zo - 0.5, cx - 4, 5.6, zo - 0.5, 0.035); M.box(cx - 4.6, cx - 3.4, 4.7, 5.6, zo - 1, zo, { mat: STONE }); M.end(); return M;
};
/** One of the two stones that shelter on the crown, laid in the pieces it will burst into. */
const merlon = () => {
  const M = new Mason(113), r = rng(31); let y = 0; for (let j = 0; j < 6; j++) { const h = [0.55, 0.75, 0.7, 0.72, 0.68, 0.5][j], n = j % 2 ? 3 : 2, cap = j === 0 || j === 4, w = cap ? 1.3 : 1.24; if (j === 5) { M.box(-0.75, 0.15, y, y + h, -0.5, 0.5, { bevel: 0.1, worn: 0.07 }); M.end(); M.box(0.17, 0.8, y, y + h * 0.7, -0.5, 0.45, { bevel: 0.1, worn: 0.07 }); M.end(); break; }
    let x = -w; for (let i = 0; i < n; i++) { const e = i === n - 1 ? w : x + 2 * w / n * (0.8 + r() * 0.4), d = cap ? 0.6 : 0.55; for (const z of n === 2 ? [[-d, d]] : [[-d, 0], [0, d]]) { M.box(x + 0.01, e - 0.01, y, y + h - 0.01, z[0], z[1], { mat: cap ? STONE : BRICK, bevel: 0.07, worn: 0.03, step: 9 }); M.end(); } x = e; } y += h; } return M;
};
/** The tower below the ramp where nobody looks for long: plain courses between two buttresses. */
const plain = () => { const M = new Mason(114), h = OUT_W / 2, o = { bevel: 0, worn: 0.08, step: 9, back: false }; for (const x of [-h, 0]) { M.box(x, x + h, -1.2, 3.4, -2.4, 0, { ...o }); M.end(); M.box(x, x + h, 3.4, 7.55, -2.4, -0.05, o); M.end(); M.box(x - 0.75, x + 0.75, -1.2, 6.4, -0.3, 1.5, { ...o, back: false }); M.end(); } M.box(-h, h, 7.55, 8, -2.5, 0.55, { ...o, mat: STONE }); M.end(); return M; };
const hashy = (i: number, j: number) => { const s = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return s - Math.floor(s); };

// ---- how they fly ----
export class Tower {
  root = new Group(); /** For each stone of the ramp: seconds since it gave way (before that, minus the seconds left), how far his fist has bent the wall, seconds since it burst, seconds since it was knocked out. */ private st = Array.from({ length: LAST + 1 }, () => new Vector4(-9, 0, -1, -1)); private up = uniform(0) as Q; private blown = uniform(0) as Q; private meshes: Mesh[] = []; private casts: boolean[] = []; private gust = 0; private seen = 1e9; private of: Nimrod | null = null;
  constructor() {
    const U = uniformArray(this.st, 'vec4'), Y = vec3(0, 1, 0), polar = (a: Q, r: Q, y: Q) => vec3(sin(a).mul(r), y, cos(a).mul(r)), T0 = (a: Q) => vec3(cos(a), 0, sin(a).negate()), R0 = (a: Q) => vec3(sin(a), 0, cos(a)), pick = (s: Q, k: number) => h11(s.mul(k).add(k * 0.37));
    const move = (): Moved => {
      // iA: angle, radius, height, where it is broken off. iB: its stone, a number of its own, when it is born, radius it is bent to (0: straight). iC: angle of the fist, stands to the end, fire, heat it keeps.
      const A = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'), C = attribute('iC', 'vec4'), Dd = attribute('iD', 'vec4'), great = C.y.greaterThan(1.5), pos = attribute('position', 'vec3'), pc = attribute('aPc', 'vec4'), bentTo = max(B.w, 1), bent = B.w.greaterThan(0.5), s = h11(pc.w.mul(7.7).add(B.y.mul(3.1))).toVar(), s2 = pick(s, 5.3).toVar();
      const aside = select(great.or(bent), float(0), Dd.x), shelter = C.y.lessThan(-0.5);
      const av = select(bent, A.x.add(pos.x.div(bentTo)), A.x).toVar(), mid = select(bent, A.x.add(pc.x.div(bentTo)), A.x).toVar(), p0 = polar(av, A.y.add(pos.z), A.z.add(pos.y)).add(select(bent, vec3(0), T0(A.x).mul(pos.x.add(aside)))).toVar(), c0 = polar(mid, A.y.add(pc.z), A.z.add(pc.y)).add(select(bent, vec3(0), T0(A.x).mul(pc.x.add(aside)))).toVar(), ac = select(bent, mid, A.x.add(T.atan(pc.x.add(aside), A.y.add(pc.z)))).toVar(); // where the piece itself stands round him, not only the thing it belongs to
      const near = select(bent, floor(pc.x.div(bentTo.mul(DA)).add(0.5)), float(0)), S = U.element(select(C.y.greaterThan(0.5).and(s.lessThan(0.88).or(C.y.greaterThan(1.1))), float(LAST), clamp(B.x.add(near), 0, select(bent, float(91), float(94)))).toInt()).toVar();
      // Hods left hanging swing on their ropes.
      p0.addAssign(T0(A.x).mul(select(bent.and(great.not()).and(pc.z.greaterThan(1.9)), sin(now.mul(1.3).add(B.y.mul(40)).add(pc.z)).mul(float(8.8).sub(pos.y).max(0)).mul(0.075), float(0))));
      // Out of the well, winding round him, over its place and down into it.
      const b = clamp(this.up.sub(B.z).sub(s.mul(0.05)).div(0.24), 0, 1).toVar(), k = smoothstep(0, 0.72, b).toVar(), drop = smoothstep(0.55, 0.8, b).mul(float(1).sub(smoothstep(0.8, 1, b).pow(2))), a1 = ac.sub(k.oneMinus().mul(s.mul(1.2).add(1))), rad = length(c0.xz), c = polar(a1, rad.mul(mix(float(0.5), float(1), k)), mix(c0.y.sub(55).sub(s2.mul(25)), c0.y, k).add(drop.mul(s2.mul(3).add(1.2)))).toVar(), whirl = b.oneMinus().mul(s.mul(7).add(1.5)).mul(smoothstep(1, 0.86, b)).toVar();
      // It gives way: a shudder, then the drop.
      const straight = select(bent, float(1), float(0.12)), f = select(bent, float(0), max(0, S.x.sub(s.mul(0.05)))).toVar(), pre = smoothstep(-1.3, 0, S.x).mul(select(S.x.lessThan(0), float(1), float(0))); c.addAssign(vec3(sin(now.mul(47).add(s.mul(30))), sin(now.mul(59).add(s2.mul(30))), sin(now.mul(53).add(s.mul(70)))).mul(pre).mul(straight.mul(0.1).add(0.004)));
      c.addAssign(R0(ac).mul(f.mul(s2.mul(4).sub(0.6))).sub(Y.mul(f.mul(f).mul(7.4)))); whirl.addAssign(f.mul(s.mul(2.3).add(0.25)));
      // A stone of the ramp struck out from beneath, and the shelters of the crown blown off it.
      const out = select(bent, float(0), max(0, S.w)).toVar(), blow = select(shelter, max(0, S.z), float(0)).toVar(), hurl = out.max(blow).toVar(); c.addAssign(R0(ac).mul(out.mul(s.mul(9).add(5)).add(blow.mul(s.mul(17).add(12)))).add(T0(ac).mul(s2.sub(0.5).mul(hurl).mul(11))).add(Y.mul(hurl.mul(s2.mul(7).add(1.5)).sub(hurl.mul(hurl).mul(8.5))))); whirl.addAssign(hurl.mul(s.mul(7).add(2)));
      // His fist.
      const dx = ac.sub(C.x).mul(FACE), dy = pc.y.sub(1.9), hit = smoothstep(3, 1.1, length(vec3(dx, dy, 0)).add(s.mul(0.8))).toVar(), q = max(0, S.z).mul(select(hit.greaterThan(0.3), float(1), float(0))).toVar(); c.addAssign(R0(ac).mul(hit.mul(S.y.mul(S.y)).mul(0.6).add(q.mul(s.mul(10).add(7)))).add(T0(ac).mul(dx.mul(q).mul(2.4))).add(Y.mul(dy.mul(q).mul(2).add(q.mul(3)).sub(q.mul(q).mul(8.5))))); whirl.addAssign(q.mul(s.mul(9).add(3)).add(hit.mul(S.y).mul(0.12)));
      // The breath of the horn, spreading from his mouth.
      const from = c0.sub(vec3(0, 13, 4)), rr = select(great, float(0), max(0, this.blown.sub(length(from).sub(24).max(0).div(26)).sub(s.mul(0.5)))).toVar(), way = normalize(from.mul(vec3(1, 0.55, 1))); c.addAssign(way.mul(rr.mul(s2.mul(26).add(13))).add(T0(ac).mul(rr.mul(s.sub(0.5)).mul(12))).add(Y.mul(rr.mul(s.mul(13).add(3)).sub(rr.mul(rr).mul(7.4))))); whirl.addAssign(rr.mul(s2.mul(4).add(0.6)));
      // The bays beside the ramp go the same way when the stones under them do: each leans out as one, from its footing to its last tier, and bursts as it falls.
      // The masses behind him are too great to be blown: their feet go, they lean, and they come down whole before they come apart.
      const bay = bent.and(great.not()), gs = select(great, max(0, this.blown.sub(Dd.z)), select(bay, max(0, U.element(select(C.y.greaterThan(0.5), float(LAST), clamp(B.x, 0, 91)).toInt()).x), float(0))).toVar(), la = min(gs.mul(gs).mul(select(great, float(0.15), float(0.42))), 1.5).mul(Dd.w).toVar(), hinge = T0(Dd.x), foot = polar(Dd.x, A.y, Dd.y), apart = max(0, gs.sub(s.mul(1.1).add(select(great, float(1.75), float(0.7))))).toVar(), lean = (v: Q) => turn(v, hinge, la.negate()); c.assign(select(gs.greaterThan(0), foot.add(lean(c.sub(foot))).sub(Y.mul(gs.pow(3).mul(1.9).add(apart.mul(apart).mul(2)))).add(vec3(s.sub(0.5), s2.mul(0.5), pick(s2, 3.3).sub(0.5)).mul(apart.mul(9))), c)); whirl.addAssign(apart.mul(s2.mul(2).add(0.4)));
      const seen = select(b.lessThanEqual(0).or(c.y.lessThan(-80)).or(pc.y.add(s.sub(0.5).mul(1.6)).greaterThan(A.w)), float(0), float(1)), ax = normalize(vec3(s.sub(0.5), s2.sub(0.45).mul(0.6), pick(s2, 9.1).sub(0.5)).add(0.001)), Rt = (v: Q) => lean(turn(v, ax, whirl));
      const heat = max(max(smoothstep(0.62, 0.2, this.up.sub(B.z).sub(0.12)).mul(1.05), smoothstep(0, 0.25, f.max(hurl)).mul(0.8).max(smoothstep(0, 0.5, gs).mul(select(bay, float(0.8), float(0)))).max(select(S.w.greaterThan(-0.75).and(S.w.lessThan(-0.25)).and(bent.not()), float(0.75), float(0)))), max(hit.mul(S.y).mul(1.15), max(smoothstep(0, 0.2, rr).max(smoothstep(0, 0.6, apart).mul(0.7)), smoothstep(0, 0.05, q)).mul(0.95))).max(pre.mul(0.55)).max(C.w);
      return { pos: c.add(Rt(p0.sub(c0)).mul(seen)), X: Rt(T0(av)), Y: Rt(Y), P: pos, seed: B.y, heat, fire: C.z.mul(select(great, smoothstep(0.62, 0.66, s).mul(s2.mul(0.6).add(0.4)), float(1))).add(smoothstep(0, 0.06, S.z).mul(select(C.x.greaterThan(-5), float(0.75), float(0)))) };
    };
    this.lay(burnt(move, { name: 'tower', deep: -52, lift: true }), burnt(move, { name: 'beyond', deep: -30, far: true })); this.root.visible = false;
  }
  private lay(mat: ReturnType<typeof burnt>, beyond: typeof mat) {
    const r = rng(2024), bag = () => ({ a: [] as number[], b: [] as number[], c: [] as number[], d: [] as number[] }), I = [bag(), bag(), bag(), bag()], Hi = bag(), St = bag(), Fo = bag(), Wk = bag(), L = bag(), Pl = bag(), Me = bag(), X = [bag(), bag(), bag()], R = [bag(), bag(), bag()], Ca = bag(), O = bag(), S = bag();
    /** For a great section of wall that comes down as one: the angle and height it turns on, when it goes, how far it leans. */ let sect = [0, 0, 0, 0];
    const add = (q: ReturnType<typeof bag>, a: number, rad: number, y: number, cut: number, i: number, birth: number, to: number, fist = -9, stay = 0, fire = 0, hot = 0.02) => { q.a.push(a, rad, y, cut); q.b.push(i, r(), birth, to); q.c.push(fist, stay, fire, hot); q.d.push(...sect); };
    const turn2 = (a: number) => a > 6.6, born = (i: number) => (i - 16) / 92 * 0.7 - 0.3, front = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), last = RAMP.length;
    for (const s of RAMP) if (!s.gap) { const edge = RAMP[s.i + 1]?.gap || RAMP[s.i - 1]?.gap; add(R[reach(s.i)], s.a, W.r, s.p.y, 99, s.i, born(s.i), 0, -9, 0, 0, edge ? 0.75 : 0.02); if (s.bar) add(s.bar === 'cart' ? Ca : O, s.a, W.r, s.p.y, 99, s.i, born(s.i) + 0.03, 0, -9, 0, 0.85, 0.3); }
    for (let c = 1; c < last; c += 3) {
      const s = RAMP[c], a = s.a, f = front(a), fist = PUNCHES.find(p => Math.abs(p - c) <= 1), end = c > last - 7, rag = wob(c * 0.61, 3, 7), under = !turn2(a) && Math.abs(a - 2.1) < 0.36, far = !turn2(a) && a > 2.4 && a < 5.05, holds = under ? 1 : 0, tilt = hashy(c, 5) < 0.2 ? -0.5 : 0.75 + hashy(c, 2) * 0.35, ajar = f < 0.62; // where the court looks in
      // The wall beside the ramp.
      sect = [a, s.p.y - 2, 0, tilt];
      const cut = end ? 1.6 : fist !== undefined && c < 60 ? 99 : ajar ? 2.6 + r() * 2 : rag > 0.42 && !under && !far ? 3 + r() * 3 : 99; add(fist !== undefined ? X[reach(c)] : I[reach(c) || (!under && !ajar && c % 2 ? 3 : 0)], a, FACE, s.p.y, reach(c) === 2 && fist === undefined && !end ? 99 : cut, c, born(c) + 0.04, FACE, fist !== undefined ? RAMP[fist].a : -9, holds, fist !== undefined ? 0.3 : 0);
      // Tiers above it, up to the next turn or to where the builders stopped.
      const crownward = Math.abs(a - (E.a + 0.245 - Math.PI * 2)) < 0.62, stop = Math.min(turn2(a) ? 0 : 1e3, a < 2.4 ? s.p.y + 35 - 9.5 : 1e3, crownward ? 26 : 1e3, 16 + 36 * ((1 - Math.cos(a)) / 2) ** 1.3 + wob(a * 2.6, 2, 2) * 3);
      if (!ajar && !end && cut > 90 && reach(c) < 2) for (let t = 0, y = s.p.y + HIGH; y < stop - 1; t++, y += UP) { const room = stop - y; add(Hi, a, FACE - 0.5 * (t + 1), y, room < UP ? Math.max(1.6, room) : 99, c, Math.min(0.68, born(c) + 0.1 + t * 0.06), FACE, -9, holds, r() < 0.3 ? 0.6 : 0); }
      // And below it, stepping out as they go down.
      const deep = turn2(a) || ajar ? 0 : 9; for (let j = 0; j < deep; j++) { const y = s.p.y - CORES - LOW * (j + 1), rad = OUT + j * 0.75, z = Math.cos(a) * rad; sect = [a, y - 1, 0, tilt * 0.55]; if (y < -34) break; if (z > 11 && y < -LOW - 1) break; add(j > 1 || far ? Pl : L, a, rad, y, 99, c, Math.max(-0.3, born(c) - 0.03 * j), OUT, -9, j > 1 && (holds || wob(c * 0.4, j * 0.2, 5) > -0.1 - j * 0.12) ? 1 : 0, r() < 0.34 ? 0.45 + r() * 0.5 : 0); }
    }
    // Behind him, across a chasm from the ramp, the tower proper: two shells, the farther the higher, open towards the court and torn at the top.
    for (const [rad, a0, a1, foot, low, peak, z] of [[43, 2.36, 4.9, -13, 36, 70, 0], [54, 2.5, 4.62, 32, 46, 108, 1]]) {
      const n = Math.round((a1 - a0) * rad / IN_W), da = (a1 - a0) / n; for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, a = a0 + (i + 0.5) * da, ridge = Math.sin(Math.PI * Math.min(1, Math.max(0, z ? u * 0.92 + 0.1 : u))) ** 0.75, top = low + (peak - low) * (Math.floor((ridge + wob(i * 0.45, z * 5, 3) * 0.12) * 5) / 5 * 0.65 + ridge * 0.35) + wob(i * 1.7, z, 8) * 3.5, S = Math.floor(i / 3);
        for (let y = foot; y < top - 1; y += 9) { const V2 = Math.floor((y + 13) / 27), room = top - y; sect = [a0 + (S * 3 + 1.5) * da, y < 5 ? -8 : V2 * 27 - 13, 0.55 + hashy(S, V2 + z * 7) * 0.7 + (z ? 0.1 : 0.35) - V2 * 0.06, (z ? 0.75 : 0.5) * (hashy(S + 3, V2) < 0.3 ? -0.8 : 1)]; add(y < 31 ? Fo : St, a, rad - Math.floor(Math.max(0, y - 40) / 18) * 1.6, y, room < 9 ? Math.max(2, room) : 99, 0, Math.max(0, 0.16 + u * 0.22 + (y + 13) / 103 * 0.32), rad, -9, 2, 0.85, 0.02); }
        if ((i + z * 2) % 5 === 2 && top > low + 5) add(Wk, a, rad - Math.floor(Math.max(0, top - 40) / 18) * 1.6, top - 1.5, 99, 0, 0.7, 0, -9, 2, 0, 0);
      }
    } sect = [0, 0, 0, 0];
    sect = [0, 0, 0, 0];
    // Two great piers either side of the breach.
    for (const a of [-0.74]) for (let y = -8; y < (a > 0 ? 22 : 12); y += LOW) add(L, a, OUT - 1 - (y + 8) * 0.09, y, y > 12 ? 5 : 99, 0, 0.12 + y * 0.012, OUT, -9, 1, r() < 0.5 ? 0.7 : 0);
    const crown = E.a + 7.6 / W.r; add(S, crown, W.r, E.p.y, 99, 91, 0.45, 0, -9, 1.2, 0, 0.05); // as `crown()` and `onCrown()` in the rules
    for (const k of [0, 1]) { sect = [k ? 3.4 : -3.4, 0, 0, 0]; add(Me, crown, W.r - 0.4, E.p.y, 99, 93 + k, 0.5, 0, -9, -1, 0, 0.03); }
    const mesh = (M: Mason, q: ReturnType<typeof bag>, cast: boolean, on = mat) => { const m = put(M.geometry({ iA: { size: 4, data: q.a }, iB: { size: 4, data: q.b }, iC: { size: 4, data: q.c }, iD: { size: 4, data: q.d } }), on, cast); this.meshes.push(m); this.casts.push(cast); this.root.add(m); };
    [inner(GLAZE), scaffold(), undone(), gate()].forEach((M, i) => mesh(M, I[i], false)); mesh(high(), Hi, false); mesh(storeys(), St, false, beyond); mesh(footing(), Fo, false, beyond); mesh(works(), Wk, false, beyond); mesh(lower(), L, false); mesh(plain(), Pl, false); mesh(merlon(), Me, true); X.forEach((q, i) => mesh(weak(i), q, false)); R.forEach((q, i) => mesh(tread(i), q, false)); mesh(cart(), Ca, false); mesh(oven(), O, false); mesh(summit(), S, true);
  }
  event(e: GuardianEvent, sp: Spray) {
    const k = e.k ?? 0;
    if (e.what === 'stone-falls' && RAMP[k]) { const s = RAMP[k]; sp.burst(s.p.x, s.p.y - 1, s.p.z, { n: 14, up: 2, out: 3, size: 0.45, hot: 0.7, r: 3 }); sp.puff(s.p.x, s.p.y, s.p.z, 2, 2.5, 5); if (k % 3 === 1) { const x = Math.sin(s.a), z = Math.cos(s.a); for (const y of [5, 13]) { sp.burst(x * 27, s.p.y + y, z * 27, { n: 22, up: 3, out: 3, size: 0.6, hot: 0.6, r: 3, x: x * 6, z: z * 6 }); sp.puff(x * 28, s.p.y + y, z * 28, 3, 3, 8, x * 5, -2, z * 5); } } }
    if (e.what === 'merlon') { const q = this.of?.onCrown(k ? 3.4 : -3.4, 1.8, 0.4); if (q) { const x = Math.sin(E.a), z = Math.cos(E.a); sp.burst(q.x, q.y, q.z, { n: 80, up: 4, out: 4, size: 0.3, hot: 0.15, r: 1.1, x: x * 15, y: 1, z: z * 15 }); sp.puff(q.x, q.y, q.z, 9, 1.5, 3.2, x * 9, 1, z * 9); } }
  }
  update(g: Nimrod, dt: number, sp: Spray) {
    this.of = g; const on = g.phase === 'babel' || g.phase === 'horn'; this.root.visible = on; if (!on) return; this.up.value = g.tower; this.blown.value = g.ruin * 5; for (let i = 0; i < this.meshes.length; i++) this.meshes[i].castShadow = this.casts[i] && g.ruin === 0;
    const act = g.act?.kind === 'punch' ? g.act : null, anew = g.phase === 'babel' && g.pt < this.seen; this.seen = g.phase === 'babel' ? g.pt : 1e9; // he has begun again: every wound in the wall is whole
    for (let i = 0; i < RAMP.length; i++) {
      const s = this.st[i], was = s.z; s.x = i < g.fallen ? Math.max(0, s.x) + dt : (g.fallen - i) / (act?.mark === 'wall' ? K.fall.propped : K.fall.rate); const mine = act && act.tugs === i; if (mine && !act.hit) s.y = Math.min(1, act.t / K.punch.tell); else if (s.z < 0) s.y = Math.max(0, s.y - dt * 4);
      if (mine && act.hit && s.z < 0) s.z = 0; if (s.z >= 0) s.z += dt; if (anew) { s.z = -1; s.y = 0; }
      if (was < 0 && s.z >= 0) { const p = RAMP[i], x = Math.sin(p.a), z = Math.cos(p.a); sp.burst(x * 27, p.p.y + 1.9, z * 27, { n: 90, up: 4, out: 2.5, size: 0.4, hot: 1, r: 1.5, x: x * 13, y: 1, z: z * 13 }); sp.puff(x * 28, p.p.y + 1.6, z * 28, 7, 1.5, 3.2, x * 6, 1, z * 6); }
      s.w = g.holes.has(i) ? Math.max(0, s.w) + dt : g.holes.has(i - 1) || g.holes.has(i + 1) ? -0.5 : -1;
    }
    for (let k = 0; k < 2; k++) { const s = this.st[93 + k]; s.z = g.merlons[k] ? -1 : Math.max(0, s.z) + dt; }
    if (g.tower < 1 || g.ruin > 0 && g.ruin < 0.85) for (this.gust += dt * (g.ruin > 0 ? 34 : 26); this.gust > 1; this.gust--) { // what the great stones drag up with them
      const u = g.ruin > 0 ? sp.roll() : Math.min(1, g.tower * 1.1 + sp.roll() * 0.25), a = W.a0 + u * W.turns * 6.283, y = W.y0 + u * 35, x = Math.sin(a), z = Math.cos(a), w = g.ruin > 0; sp.burst(x * 29, w ? y + sp.roll() * 12 : y - 8, z * 29, w ? { n: 9, up: 9, out: 8, size: 0.8, hot: 0.8, r: 4, x: x * 22, y: 4, z: z * 22 } : { n: 6, up: 16, out: 3, size: 0.7, hot: 0.9, r: 4, x: Math.cos(a) * 9, y: 6, z: -Math.sin(a) * 9 }); if (w && sp.roll() < 0.4) { const q = 2.4 + sp.roll() * 2.3, R = 40 + sp.roll() * 14; sp.puff(Math.sin(q) * R, 4 + sp.roll() * 30, Math.cos(q) * R, 1, 4, 17, 0, -6, 7); } if (sp.roll() < 0.5) sp.puff(x * 30, y - 2, z * 30, 1, 3, 9, x * (w ? 16 : 2), w ? 3 : 6, z * (w ? 16 : 2)); }
  }
}
