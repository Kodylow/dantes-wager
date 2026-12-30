/** Writes the boxes of Limbo's meadow for tools/places/limbo.py, so that what is drawn stands where the sim says. Run: node tools/places/limbo_boxes.ts <out.json> */
import { writeFileSync } from 'node:fs';
import '../../src/levels/limbo.ts';
import { EMPTY, LAST, looks, MARK, PORTALS, inMeadow } from '../../src/levels/limbo/castle.ts';
const r = (n: number) => +n.toFixed(3);
writeFileSync(process.argv[2], JSON.stringify({ L: looks.filter(inMeadow).map(l => ({ id: l.s.id, st: l.style, c: [l.s.c.x, l.s.c.y, l.s.c.z].map(r), h: [l.s.h.x, l.s.h.y, l.s.h.z].map(r), yaw: r(l.s.yaw), climb: !!l.s.climb })), gate: PORTALS.find(p => p[0] === 7), LAST, MARK, EMPTY }));
