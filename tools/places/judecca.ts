/** Writes what tools/places/judecca.py must agree with: the level's boxes above the ice, the line of the arm he is climbed by, and his girth. Run: node tools/places/judecca.ts out.json */
import { writeFileSync } from 'node:fs';
import DIS from '../../src/levels/dis.ts';
import { ARM, CENTRE, section, TOMB, tombR, trunk } from '../../src/levels/dis/shape.ts';
const moving = new Set(DIS.movers.map(m => m.solid)), A = Array.from({ length: 96 }, (_, i) => i / 96 * Math.PI * 2);
writeFileSync(process.argv[2], JSON.stringify({
  solids: DIS.solids.filter(s => s.id.startsWith('a:') && s.c.y + s.h.y > -14 && !moving.has(s.id)).map(s => ({ m: s.id.split(':')[1], c: [s.c.x, s.c.y, s.c.z], h: [s.h.x, s.h.y, s.h.z], yaw: s.yaw })),
  /** What stands and hangs beyond the centre, in the axes he finds it in. */
  rock: DIS.solids.filter(s => s.id.startsWith('b:rock') && !moving.has(s.id)).map(s => ({ c: [s.c.x, s.c.y, s.c.z], h: [s.h.x, s.h.y, s.h.z], yaw: s.yaw })),
  /** Rolls of hide he is climbed by below the ice, in the axes they are found in before the world turns. The shelf at the centre is `axle`. */
  fell: DIS.solids.filter(s => /^[ac]:fell/.test(s.id) && s.c.y < 0 && !moving.has(s.id)).map(s => ({ axle: s.c.x === 0, c: [s.c.x, s.c.y, s.c.z], h: [s.h.x, s.h.y, s.h.z], yaw: s.yaw })),
  /** Ledges of the crust, out from him. */
  crust: DIS.solids.filter(s => s.id.startsWith('a:ice') && s.c.y + s.h.y <= -14 && s.c.z < 200 && !moving.has(s.id)).map(s => ({ c: [s.c.x, s.c.y, s.c.z], h: [s.h.x, s.h.y, s.h.z], yaw: s.yaw })),
  /** Stones that rise and sink in the hollow, and rolls of hide that slide. */
  moving: DIS.solids.filter(s => moving.has(s.id) && s.c.y < -14 && s.c.x < 60 && s.c.z < 100).map(s => ({ id: s.id, c: [s.c.x, s.c.y, s.c.z], h: [s.h.x, s.h.y, s.h.z], yaw: s.yaw })),
  tomb: Array.from({ length: 121 }, (_, i) => tombR(TOMB.foot - 4 + i)),
  arm: ARM.map(({ p, w }) => [p.x, p.y, p.z, w]),
  /** The wall of ice round him, from the crust down to the hollow and out along its roof, as the level draws it before it is broken. */
  pit: Array.from({ length: 60 }, (_, i) => { const v = i / 59, k = v < 0.45 ? 0 : (v - 0.45) / 0.55, y = v < 0.45 ? 0.1 - 42.1 * v / 0.45 : CENTRE + 42 * Math.cos(k * Math.PI / 2), { a, b } = trunk(Math.max(y, -46)), pad = 9 + 4.8 * Math.min(1, v * 6); return A.map(t => { const s = section(a + pad, b + pad, t), q = s + (118 - s) * Math.sin(k * Math.PI / 2) ** 0.8; return [Math.cos(t) * q, y, Math.sin(t) * q]; }); }),
  /** Height, half width, half depth, from the haunch to the collar. */
  trunk: Array.from({ length: 75 }, (_, i) => { const y = -98 + i * 2, { a, b } = trunk(y); return [y, a, b]; }),
  girth: Array.from({ length: 13 }, (_, i) => { const y = -6 + i * 5, { a, b } = trunk(y); return { y, r: A.map(t => section(a, b, t)) }; }),
}));
