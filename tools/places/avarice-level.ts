/** Prints Avarice's still stones and fires for tools/places/avarice.py. Run: node tools/places/avarice-level.ts > level.json */
import avarice, { STONE } from '../../src/levels/avarice.ts';
import { BOWL } from '../../src/levels/avarice/layout.ts';
const n = (x: number) => Math.round(x * 1e4) / 1e4, p = (v: { x: number; y: number; z: number }) => [n(v.x), n(v.y), n(v.z)];
console.log(JSON.stringify({ bowl: BOWL, sun: p(avarice.mood.keyDir), solids: STONE.map(s => ({ id: s.id, c: p(s.c), h: p(s.h), yaw: n(s.yaw), climb: !!s.climb, skin: s.skin })), route: avarice.route.map(r => p(r.p)), props: avarice.props.map(q => ({ kind: q.kind, p: p(q.p), yaw: q.yaw ?? 0, s: q.s ?? 1 })) }));
