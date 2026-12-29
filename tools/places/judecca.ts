/** Writes what tools/places/judecca.py must agree with: the level's boxes above the ice, the line of the arm he is climbed by, and his girth. Run: node tools/places/judecca.ts out.json */
import { writeFileSync } from 'node:fs';
import DIS from '../../src/levels/dis.ts';
import { ARM, section, trunk } from '../../src/levels/dis/shape.ts';
const moving = new Set(DIS.movers.map(m => m.solid)), A = Array.from({ length: 96 }, (_, i) => i / 96 * Math.PI * 2);
writeFileSync(process.argv[2], JSON.stringify({
  solids: DIS.solids.filter(s => s.id.startsWith('a:') && s.c.y + s.h.y > -14 && !moving.has(s.id)).map(s => ({ m: s.id.split(':')[1], c: [s.c.x, s.c.y, s.c.z], h: [s.h.x, s.h.y, s.h.z], yaw: s.yaw })),
  arm: ARM.map(({ p, w }) => [p.x, p.y, p.z, w]),
  girth: Array.from({ length: 13 }, (_, i) => { const y = -6 + i * 5, { a, b } = trunk(y); return { y, r: A.map(t => section(a, b, t)) }; }),
}));
