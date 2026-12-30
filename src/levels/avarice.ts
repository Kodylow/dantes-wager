import type { EnemyKind, EnemySpawn, RoutePoint, Strikes, Trigger, V3, Zone } from '../sim/types.ts';
import { at, Kit, level, zone } from './kit.ts';
import { NOW_AND_THEN } from '../sim/rivals/rivals.ts';
import { arc, BOWL, course, crosser, face, goArc, Path, polar, roller, shell } from './avarice/layout.ts';

// Stone, wood, gold, chests and Plutus are scanned or modelled:
// tools/places/avarice*.py builds them round the boxes below. After moving a still box, run them again (docs/PLACES.md).

/** The fourth circle (7.1-108). Down the crag, past Plutus, into the bowl, up its inside between the two crowds,
 *  and over the far bank to the boiling spring. Every fall inside the bowl is a death, so nobody is ever stranded low. */
const k = new Kit(), D = Math.PI / 180;
const enemies: EnemySpawn[] = [], triggers: Trigger[] = [], strikes: Strikes[] = [];
const foe = (group: string, kind: EnemyKind, p: V3, yaw = 0, o: Partial<EnemySpawn> = {}) => enemies.push({ id: `${group}${enemies.filter(e => e.group === group).length + 1}`, kind, p, yaw, group, ...o });
/** A box over one piece of the road, as wide as the road where something must not be missed. */
const around = (r: number, a: number, y: number, s: number): Zone => { const p = polar(r, a); return zone(p.x, y + 1, p.z, s, 2.4, s); };
let cps = 0; const checkpoint = (z: Zone, ...more: Trigger['actions']) => triggers.push({ id: `cp${++cps}`, zone: z, actions: [{ do: 'checkpoint' }, ...more] });

shell(k);

// --- 1. The crag: still air, no enemies, a long way down. ---------------------------------------------------------
const START = 196;
k.slab(0, 64, START - 3, 12, 14, 30); k.wall(0, 64, START - 5, 12, 0.6); k.go('run', 0, 64, START - 8);
k.slab(-1, 63, START - 16.5, 5, 5, 30); k.go('run', -1, 63, START - 16.5);
k.slab(-5, 61, START - 24.5, 4, 4, 30); k.go('run', -5, 61, START - 24.5);
k.slab(-6, 57, START - 33, 6, 5, 30); k.go('run', -6, 57, START - 33);
k.tower(1.5, 40, START - 34.5, 4.5, 6, 23); k.go('climb', 1.5, 63, START - 34.5);           // up again, for the first sight of the bowl
k.slab(8, 60, START - 37, 3, 3, 40); k.go('run', 8, 60, START - 37);
k.slab(8, 55, START - 44.5, 1.6, 8, 1.2, { skin: 'bark' }); k.go('run', 8, 55, START - 47.5); // a fallen beam
k.slab(6, 51, START - 54, 6, 5, 30); k.go('run', 6, 51, START - 54);
k.slab(-1, 47, START - 56, 5, 5, 30); k.go('run', -1, 47, START - 56);
k.slab(-4, 42, START - 64, 6, 5, 20); k.go('run', -4, 42, START - 64);
k.slab(-1, 38, START - 71.5, 7, 5, 10); k.go('run', -1, 38, START - 71.5);

for (const x of [-20, 20]) k.slab(x, 100, 168, 3, 92, 90, { skin: 'none' });

// --- 2. Plutus. He sits across the gate. Killing for his hoard gets you nowhere; climb to his face. ---------------
const PY = 34;
k.slab(0, PY, 102, 36, 36, 6); k.go('run', 0, PY, 114);
for (const s of [-1, 1]) { k.slab(s * 19.5, PY + 26, 102, 3, 42, 34, { skin: 'none' }); k.slab(s * 13, PY + 26, 121.5, 11, 3, 34, { skin: 'none' }); }
k.slab(0, PY + 9, 88.5, 27, 6, 10, { skin: 'none', id: 'plutus' });                             // his hoard and the grilles fill the sill, before and after
for (const s of [-1, 1]) k.slab(s * 17, PY + 20, 84, 8, 6, 20, { skin: 'none' });                  // the gate's jambs
k.wall(-11, PY, 108, 5, 2, 1.1); k.wall(9, PY, 110, 4, 2, 1.1); k.tower(-12, PY, 98, 3.5, 3.5, 5);
foe('hoard', 'umbra', at(-2, PY, 99), Math.PI, { dormant: true });
for (const x of [-8, 6]) foe('wolves', 'hound', at(x, PY, 97), Math.PI, { dormant: true });                       // "thou accursed wolf" (7.8)
foe('guard', 'brute', at(-5, PY, 97), Math.PI, { dormant: true });
k.go('fight', 0, PY, 106);
k.tower(13, PY, 100, 5, 5, 5); k.go('climb', 13, PY + 5, 100);
k.tower(13, PY, 95.2, 5, 4.6, 10); k.go('climb', 13, PY + 10, 95.2);
const GY = PY + 10;
k.slab(9.5, GY, 91, 5, 3.6, 1.4, { skin: 'bark' }); k.go('run', 9.7, GY, 91);                  // the pulpit, level with his jaw
strikes.push({ id: 'plutus', what: 'weight', every: 5.5, warn: 1.2, radius: 2.4, damage: 10, zone: zone(0, PY + 5, 102, 36, 16, 36) });
triggers.push(
  { id: 'start', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Go down to the fourth circle' }] },
  { id: 'meet', zone: zone(0, PY + 2, 112, 34, 6, 12), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'avarice-plutus' }] },
  { id: 'hoard', after: 'avarice-plutus', actions: [{ do: 'spawn', group: 'hoard' }, { do: 'objective', text: 'His hoard has no end. Climb to his face' }, { do: 'hint', text: 'It turns your cuts. Parry its blow, then answer' }] },
  { id: 'wolves', cleared: 'hoard', delay: 1, actions: [{ do: 'heal' }, { do: 'checkpoint' }] },
  // A breath before each wave, so that whoever rises here finds his feet before the teeth do.
  { id: 'wolves-come', after: 'wolves', delay: 3, actions: [{ do: 'spawn', group: 'wolves' }, { do: 'strikes', id: 'plutus', on: true }, { do: 'hint', text: 'His gold falls where you are about to be. Keep moving' }] },
  { id: 'guard', cleared: 'wolves', delay: 1, actions: [{ do: 'heal' }, { do: 'strikes', id: 'plutus', on: false }, { do: 'checkpoint' }] },
  { id: 'guard-comes', after: 'guard', delay: 3, actions: [{ do: 'spawn', group: 'guard' }, { do: 'hint', text: 'This blow cannot be turned. Step aside late, then cut' }] },
  // He holds his gold back while his guard fights, and throws it again at whoever climbs.
  { id: 'spite', cleared: 'guard', delay: 1, actions: [{ do: 'strikes', id: 'plutus', on: true }] },
  { id: 'fall', zone: zone(0.75, GY + 1, 90, 30, 5, 7.5), after: 'avarice-plutus', actions: [{ do: 'strikes', id: 'plutus', on: false }, { do: 'cutscene', id: 'avarice-plutus-falls' }] },
  { id: 'fallen', after: 'avarice-plutus-falls', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Follow the gallery through the gate' }] },
);

// --- 3. The brink, and the first sight of the wheel. ---------------------------------------------------------------
k.slab(9, GY, 82.5, 4, 9, 1.6); k.go('run', 9, GY, 81);
k.slab(6, GY, 73.4, 5, 5, 1.6); k.go('run', 6, GY, 73.4);
k.slab(0, GY, 65.5, 9, 9, 1.6); k.go('run', 0, GY, 66);
triggers.push({ id: 'brink', zone: zone(0, GY + 1, 65.5, 9, 4, 8), after: 'avarice-plutus-falls', actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'avarice-dance' }] },
  { id: 'dive', after: 'avarice-dance', actions: [{ do: 'objective', text: 'Dive' }, { do: 'hint', text: 'Leap from the brink into the gold' }] });
const LAND = at(0, 0, 25);
k.go('leap', LAND.x, LAND.y, LAND.z, 6);

// --- 4. The floor: eight low walls run in to a hub. Down here they are only something to vault. --------------------
for (let i = 0; i < 4; i++) k.slab(0, 0, 0, 2 * BOWL.floor, 2 * BOWL.floor * Math.tan(22.5 * D), 16, { yaw: i * 45 * D });
// The spoke beside the landing stands taller than the rest, so the way out is the long way round, or over the hub.
// The others are cut through where the two weights roll: one keeps the west half, one the east, and they meet at the far side.
arc(k, 21, 22.5, 9, 1.6, 33.6, 9, { skin: 'masonry' });
for (let i = 1; i < 8; i++) for (const [r, d] of [[13, 8], [29.6, 5]]) if (i > 1 || r < 20) arc(k, r, 22.5 + i * 45, 1, 0.8, d, 1, { skin: 'masonry' });
k.slab(0, 5, 0, 9, 9, 5, { climb: true, skin: 'masonry' });                                          // one block: a neighbour's corner would stop a climb
const LAP = 13;                                                                                    // seconds out, and as many back
roller(k, 22, 334, 190, 0, 4, { speed: 144 * D * 22 / LAP, id: 'miser' }); roller(k, 22, 42, 170, 0, 4, { speed: 128 * D * 22 / LAP, id: 'waster' });
// The foot of the lit tower is walled up twice over, and no hand here can break it. Two weights stand wedged above the
// slope of the floor. Let both go, in either order, and each takes one wall with it.
arc(k, 31, 32, 9, 9.4, 1.2, 9, { skin: 'iron', id: 'seal-a' }); arc(k, 32.3, 32, 8.6, 9.4, 1.2, 8.6, { skin: 'marble', id: 'seal-b' });
for (const s of [-1, 1]) arc(k, 34, 32 + s * 9.4, 6.3, 1.2, 7.4, 22.3, { skin: 'masonry' });
const free = (id: string, r: number, a: number, path: V3[], speed: number) => { const p = polar(r, a); k.mover(k.slab(p.x, 3.6, p.z, 3.3, 3.3, 3.6, { yaw: a * D, skin: 'weight', hidden: true, id: `${id}-stone` }), path, { id, mode: 'once', speed, off: true, ease: false, hit: { damage: 45, knock: 10 } }); };
const runs = { rim: 8, hub: 7 }, rimPath = course(29.6, 95, 39), hubPath = [at(0, 0, 0), at(polar(29, 28).x - polar(9.4, 48).x, 0, polar(29, 28).z - polar(9.4, 48).z)];
{ const e = polar(28.6, 36), o = polar(29.6, 95); rimPath.push(at(e.x - o.x, 0, e.z - o.z)); }
free('ram-rim', 29.6, 95, rimPath, runs.rim); free('ram-hub', 9.4, 48, hubPath, runs.hub);
const long = (p: V3[]) => p.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - p[i].x, q.z - p[i].z), 0);
for (const [id, z, seal, secs, wall] of [['ram-rim', around(29.6, 104, 0, 5), 'seal-a', long(rimPath) / runs.rim, 'iron'], ['ram-hub', zone(polar(3.4, 48).x, 6, polar(3.4, 48).z, 5, 3, 5), 'seal-b', long(hubPath) / runs.hub, 'marble']] as const) triggers.push(
  { id: `wedge-${id}`, zone: z, interact: 'Knock out the wedge', actions: [{ do: 'switch', id, on: true }] },
  { id: `burst-${id}`, after: `wedge-${id}`, delay: secs + 0.05, actions: [{ do: 'switch', id: `${id}-stone`, on: false }, { do: 'switch', id: seal, on: false }, { do: 'checkpoint' }, { do: 'hint', text: `The ${wall} wall is down` }] });
triggers.push({ id: 'unwalled', after: ['burst-ram-rim', 'burst-ram-hub'], actions: [{ do: 'objective', text: 'Climb the tower' }] }, { id: 'walled', zone: zone(17, 1.5, -14, 34, 3, 38), actions: [{ do: 'hint', text: 'The tower is walled up twice over. Two weights here stand wedged' }] });
// The first two of the hoarders. He comes down between them: "They clashed together" (7.28).
// Past the low walls on either side a stone could not be rolled at him, so they stand inside them.
for (const [x, z, yaw] of [[-10, 26, -Math.PI / 2], [9, 25, Math.PI / 2]]) foe('spent', 'brute', at(x, 0, z), yaw, { dormant: true, breed: 'roller' });
/* `miser`: he stoops for a coin (`executions/coin.ts`). */ foe('watch', 'umbra', polar(14, 172), 0.6, { name: 'miser', patrol: [polar(13, 165), polar(13, 195)] }); foe('watch', 'umbra', polar(29, 184), 1.6, { name: 'miser' });
foe('gleaner', 'hound', polar(28, 88), 2.5); foe('gleaner', 'hound', polar(14, 84), 1);
checkpoint(zone(LAND.x, 2, LAND.z, 12, 6, 10), { do: 'spawn', group: 'spent' }, { do: 'objective', text: 'Break into the tower under the high flame' });
k.go('fight', -3, 0, 14); goArc(k, 'run', 15, 327, 0);
triggers.push({ id: 'lap', zone: around(15, 327, 0, 9), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'A weight goes out, strikes, and comes back. Stand off its road' }] });
for (const a of [305, 260, 215]) goArc(k, 'run', 27, a, 0);
goArc(k, 'fight', 28, 184, 0); checkpoint(around(28, 184, 0, 9)); goArc(k, 'run', 28, 135, 0); goArc(k, 'fight', 25, 100, 0); goArc(k, 'interact', 29.6, 104, 0); goArc(k, 'run', 14, 100, 0); goArc(k, 'climb', 3.5, 90, 5); goArc(k, 'interact', 3.4, 48, 5); k.wait(polar(3.4, 48).x, 5, polar(3.4, 48).z, 'burst-ram-hub'); goArc(k, 'run', 14, 46, 0); goArc(k, 'run', 27, 42, 0); goArc(k, 'run', 30, 33, 0);
// Up the east side, over the moat where the lowest crowds roll.
arc(k, 34.5, 32, 6.5, 6, 5, 22, { climb: true, skin: 'masonry' }); goArc(k, 'climb', 34.5, 32, 6.5); arc(k, 36.6, 28.5, 17, 0.9, 0.9, 10.5, { skin: 'masonry' }); // the mast, to be seen over the tall spoke
arc(k, 37.5, 42, 7, 4, 4, 23); goArc(k, 'run', 37.5, 42, 7);
face(k, 43.5, 48, 15, 6, 5, 9); goArc(k, 'climb', 43.5, 48, 15);

// --- 5. The squanderers' side: everything thrown away, so the road itself is in pieces. ---------------------------
// Some gaps can only be crossed on what the crowd itself is moving.
const east = new Path(k, BOWL.ring[0], 52);
checkpoint(around(43.5, 48, 15, 6), { do: 'objective', text: 'Cross the squanderers’ side' });
const e1 = east.seg(3, 5, 14.6);
checkpoint(around(48, e1.mid, 14.4, 6), { do: 'hint', text: 'Too wide to leap. Step onto the weight and let them carry you' });
east.ferry(15, 14.2);
const t1 = east.seg(0, 18, 14, { d: 15 });                                                         // terrace: first fight on the ring
arc(k, 41.1, t1.mid, 15, 17, 0.8, 1, { skin: 'masonry' });
arc(k, 53.6, t1.mid + 5, 17, 3, 3, 3, { skin: 'masonry' }); foe('waste', 'archer', polar(53.6, t1.mid + 5, 17), t1.mid * D - Math.PI / 2, { dormant: true });
foe('waste', 'umbra', polar(46, t1.mid + 2, 14), t1.mid * D - Math.PI / 2, { dormant: true });
checkpoint(around(48, t1.a0 + 9, 14, 15), { do: 'heal' }, { do: 'spawn', group: 'waste' });
triggers.push({ id: 'wasted', cleared: 'waste', delay: 0.5, actions: [{ do: 'heal' }, { do: 'checkpoint' }] });
goArc(k, 'fight', 48, t1.a1 - 4, 14);
// The lane: three weights thrown from side to side.
const lane = east.seg(4, 22, 14, { d: 17 });
for (const r of [39.9, 56.1]) arc(k, r, lane.mid, 15.6, r / 48 * 22, 0.7, 1.6, { skin: 'masonry' });     // parapets, so a blow does not also mean a fall
checkpoint(around(48, lane.a0 + 2, 14, 5), { do: 'heal' }, { do: 'hint', text: 'Watch one go past, then go' });
[6.5, 12.5, 18.5].forEach((m, i) => crosser(k, lane.a0 + m / 48 / D, i % 2 ? 52.6 : 43.4, i % 2 ? 43.4 : 52.6, 14, 3, { phase: i * 0.7, pause: 0.6 + i * 0.17 /* never in step for ever: whichever of them bars the way, an opening comes round */ }));
east.seg(0, 4, 18.5, { climb: true, d: 9, mode: 'climb' });
checkpoint(around(48, east.a - 2, 18.5, 5));
// A wreck of beams, thrown from one side of the ring to the other.
east.seg(4, 8, 17, { d: 1.5, h: 1.2, skin: 'bark', r: 46, tip: true });
east.seg(2.8, 4, 23, { climb: true, d: 5, mode: 'climb' });
checkpoint(around(48, east.a - 2, 23, 5));
east.ferry(15, 20, { speed: 6, pause: 1.2, phase: 3 });
// The far point, where the lower crowds clash.
const t2 = east.seg(0, 20, 17, { d: 17 });
arc(k, 40, t2.mid, 18, 18, 0.8, 1, { skin: 'masonry' });
([['umbra', 44, -8], ['hound', 53, 8], ['umbra', 53, -6], ['hound', 44, 9], ['umbra', 49, 10], ['hound', 45, 0]] as const).forEach(([kind, r, da]) => foe('press', kind, polar(r, t2.mid + da, 17), t2.mid * D - Math.PI / 2, { dormant: true }));
k.siege('press', 'press', 36, { every: 9, size: 1, max: 2 });
triggers.push({ id: 'held', after: 'press', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'switch', id: 'jam', on: true }, { do: 'objective', text: 'Climb out of the crush' }] });
checkpoint(around(48, t2.a0 + 12, 17, 19), { do: 'heal' }, { do: 'switch', id: 'press', on: true }, { do: 'objective', text: 'Hold until they turn back' });
{ const p = polar(48, t2.mid, 17); k.wait(p.x, p.y, p.z, 'press', 3); }

// --- 6. The shaft, then the hoarders' side: strongroom behind strongroom, everything walled. ----------------------
const sh = t2.a1 - 6;
face(k, 57.5, sh, 22, 6, 5, 9); goArc(k, 'climb', 57.5, sh, 22);
// While the crowd presses, the foot of the shaft is walled up by what they have piled against it. They drag it aside when they turn.
{ const p = polar(57.5, sh); k.mover(k.slab(p.x, 26.5, p.z, 8, 7.4, 11, { yaw: sh * D, skin: 'iron' }), course(57.5, sh, sh - 11), { mode: 'once', speed: 4, off: true, id: 'jam' }); }
arc(k, 50.5, t2.a1 - 0.5, 21.8, 0.8, 22.4, 4.8, { skin: 'masonry' });                              // and no way round it
face(k, 57.5, sh + 9, 28, 6, 5, 9); goArc(k, 'climb', 57.5, sh + 9, 28);
face(k, 57.5, sh + 18, 34, 6, 5, 9, 'marble'); goArc(k, 'climb', 57.5, sh + 18, 34);
const west = new Path(k, BOWL.ring[1], sh + 21); west.skin = 'marble';
checkpoint(around(57.5, sh + 18, 34, 6), { do: 'heal' }, { do: 'spawn', group: 'keep' }, { do: 'objective', text: 'Break through the hoarders’ vaults' });
west.seg(3.5, 5, 34); west.seg(0, 3, 39, { climb: true, d: 13, mode: 'climb' });
// First strongroom: one long floor that falls away before him in shallow worn steps, straight, so that a weight sent down it
// keeps its road, goes off the end of it, and takes with it whoever stands in the way. He comes in above them (7.27).
export const SLOPE = (() => { const len = 28, r = 56.3, half = Math.atan(len / 2 / r) / D, mid = west.a + half; return { len, mid, r, half, from: 35, fall: 0.14, n: 20, d: 13 }; })();
/** A place on it: `s` metres down from its head, `x` metres out from its middle. */
export const onSlope = (s: number, x = 0, up = 0): V3 => { const S = SLOPE, p = polar(S.r + x, S.mid), l = s - S.len / 2; return at(p.x + Math.cos(S.mid * D) * l, S.from - S.fall * Math.min(S.n - 1, Math.max(0, Math.floor(s / S.len * S.n))) + up, p.z - Math.sin(S.mid * D) * l); };
for (let i = 0, w = SLOPE.len / SLOPE.n; i < SLOPE.n; i++) {
  const p = onSlope((i + 0.5) * w), yaw = SLOPE.mid * D; k.slab(p.x, p.y, p.z, w, SLOPE.d, p.y - BOWL.shelf, { yaw, skin: 'marble' });
  if (i % 4) continue; for (const x of [-1, 1]) { const q = onSlope((i + 2) * w, x * (SLOPE.d / 2 - 0.4)); k.slab(q.x, p.y + 1, q.z, 4 * w, 0.8, 1.4, { yaw, skin: 'masonry' }); }
}
// Two who will not let go of theirs, one below the other, and both of them below him.
foe('keep', 'brute', onSlope(12, -2), SLOPE.mid * D + Math.PI / 2, { dormant: true, breed: 'roller' }); foe('keep', 'brute', onSlope(20, 3), SLOPE.mid * D + Math.PI / 2, { dormant: true, breed: 'roller' });
for (const s of [4, 14, 26.4]) { const p = onSlope(s); k.go('run', p.x, p.y, p.z); }
west.a = SLOPE.mid + SLOPE.half;
// Past its end hangs a floor on a rope, with one of their weights at the other end. Cut it, and the weight goes down and he
// goes up. They haul it up again, and it falls again, "for evermore" (7.55-56): so nobody is ever left below.
export const HOIST = { a: west.a + 5.6 / 57 / D, r: 57, low: 32.4, rise: 14.6, w: 5, d: 7, out: 66.5, size: 3.3, beam: 54 };
{
  const H = HOIST, p = polar(H.r, H.a), q = polar(H.out, H.a), how = { mode: 'pingpong', speed: 7, pause: 3.5, phase: 3.2, off: true } as const;
  const lift = k.mover(k.slab(p.x, H.low, p.z, H.w, H.d, 0.8, { yaw: H.a * D, skin: 'bark', hidden: true, id: 'hoist-floor' }), [at(0, 0, 0), at(0, H.rise, 0)], { ...how, id: 'hoist' });
  k.mover(k.slab(q.x, H.low + H.rise + H.size, q.z, H.size, H.size, H.size, { yaw: H.a * D, skin: 'weight', hidden: true, id: 'hoist-stone' }), [at(0, 0, 0), at(0, -H.rise, 0)], { ...how, id: 'ram-hoist' });
  arc(k, 62.6, H.a, H.beam - 0.9, 2, 2, H.beam - 0.9 - BOWL.shelf, { skin: 'masonry' }); arc(k, 61.8, H.a, H.beam, 1, 12.4, 0.9, { skin: 'bark' }); // the mast and the arm it hangs from
  triggers.push({ id: 'cut', zone: zone(p.x, H.low + 1, p.z, 3.4, 2, 3.4), interact: 'Cut the rope', actions: [{ do: 'switch', id: 'hoist', on: true }, { do: 'switch', id: 'ram-hoist', on: true }] });
  k.go('interact', p.x, H.low, p.z); k.ride(lift, 1); west.a = H.a + (H.w / 2) / 57 / D;
}
// The deep vault: from the head of the rope down through the open roof into what they saved.
west.seg(0.5, 4, 47, { climb: true, d: 5, mode: 'run' });
checkpoint(around(57, west.a - 2, 47, 5));
const lip = west.a, pit = west.seg(0, 20, 27, { d: 13, route: false }), inPit = polar(57, pit.a0 + 9, 27);
arc(k, 51.1, pit.mid, 30, 19, 0.8, 3, { skin: 'marble' });
export const PIT = inPit; k.go('leap', inPit.x, inPit.y, inPit.z, 5);
foe('deep', 'umbra', polar(54, pit.a0 + 12, 27), pit.mid * D - Math.PI / 2, { dormant: true }); foe('deep', 'umbra', polar(59, pit.a0 + 14, 27), pit.mid * D - Math.PI / 2, { dormant: true });
// Gold to the knee over the outer half. The bare strip along the inner wall is the quick way.
export const DEEP = { r: 60.4, a0: pit.a0 + 2.5, a1: pit.a1 - 2, y: 27 };
for (let i = 0; i < 5; i++) { const q = polar(DEEP.r, DEEP.a0 + (DEEP.a1 - DEEP.a0) * (i + 0.5) / 5, 27.6); k.mire(zone(q.x, q.y, q.z, 4.6, 3, 4.6), { slow: 0.5, sink: 0 }); }
goArc(k, 'fight', 57, pit.a1 - 3, 27); west.seg(0, 4, 39, { climb: true, d: 13, mode: 'climb' });
triggers.push({ id: 'deep', zone: zone(polar(57, pit.mid).x, 28, polar(57, pit.mid).z, 26, 2.4, 26), actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'deep' }, { do: 'hint', text: 'Their gold drags at your knees. Fight on the bare stone' }, { do: 'objective', text: 'Climb out of the deep vault' }] });
checkpoint(around(57, west.a - 2, 39, 6), { do: 'objective', text: 'Break through the hoarders’ vaults' });
// Two locked chests hauled in and out across the road, never together.
for (const [i, y] of [[0, 39.6], [1, 40.2]] as const) {
  const m = west.a + (3 + 2) / 57 / D, a = polar(i ? 60.5 : 53.5, m, y), q = polar(i ? 53.5 : 60.5, m, y), c = polar(57, m, y), box = k.slab(a.x, y, a.z, 4, 4, 2.4, { yaw: m * D, skin: 'iron' });
  arc(k, 57, m, y - 2.4, 1.4, 13, 1.6, { skin: 'bark' });
  k.ride(k.mover(box, [at(0, 0, 0), at(c.x - a.x, 0, c.z - a.z), at(q.x - a.x, 0, q.z - a.z)], { speed: 3, phase: 0.5, pause: 0.5 }), 1, 2.2); west.a += 7 / 57 / D;
}
west.seg(3, 3, 41);
const c2 = west.seg(4, 21.5, 40, { d: 13 });                                                        // second strongroom
arc(k, 51.1, c2.mid, 41, 20.5, 0.8, 1, { skin: 'masonry' });
foe('vault', 'brute', polar(57, c2.mid + 5, 40), c2.mid * D - Math.PI / 2, { dormant: true });
// One from the other side has got in to the hoard, and throws it about: what a hoarder hates most (7.30).
foe('vault', 'umbra', polar(60, c2.mid + 8.5, 40), c2.mid * D - Math.PI / 2, { dormant: true, breed: 'squanderer' });
checkpoint(around(57, c2.a0 + 7.6, 40, 15), { do: 'heal' }, { do: 'spawn', group: 'vault' }, { do: 'objective', text: 'Bring down the keeper. The last weight waits on him' });
// The rule turned over: no hold on this wall, and the weight that has been trying to kill you is the only step up.
{                                                                                                 // it stops a stride short, so nobody is pinned
  const a0 = c2.a1 - 14 / 57 / D, a1 = c2.a1 - 3.9 / 57 / D, p = polar(59.6, a0), path = course(59.6, a0, a1);
  goArc(k, 'run', 54, c2.mid - 1, 40);
  k.ride(k.mover(k.slab(p.x, 45.4, p.z, 4.6, 4.6, 5.4, { yaw: a1 * D, skin: 'iron', climb: true }), path, { speed: 2.2, pause: 3, off: true, id: 'step' }), path.length - 1, 0.3);
}
triggers.push({ id: 'last-room', cleared: 'vault', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'switch', id: 'step', on: true }, { do: 'objective', text: 'Ride the weight and climb the last wall' }, { do: 'hint', text: 'There is no hold on that wall. Use what they are pushing' }] });
{ const m = west.a + 2.5 / 57 / D; arc(k, 57, m, 48, 5.2, 13, 3.6, { climb: true, skin: 'marble' }); arc(k, 57, m, 44.4, 5, 13, 60.4, { skin: 'marble' }); goArc(k, 'climb', 57, m, 48); west.a += 5 / 57 / D; }

// --- 7. Along the top, over the gate. Quiet, and the way up to the secret. -----------------------------------------
const j = west.a + 3;
face(k, 62, j, 52, 5, 5, 8); goArc(k, 'climb', 62, j, 52);
const top = new Path(k, BOWL.ring[2], 352.47 - 3.5 / 68 / D);
checkpoint(around(62, j, 52, 6), { do: 'heal' }, { do: 'objective', text: 'Follow the high road' });
const bridge = top.seg(3.5, 34, 52, { h: 2 });                                                     // straight over the brink you dived from
top.vault(bridge, 6); top.vault(bridge, 28);
top.seg(4.5, 5, 53); top.seg(5, 4, 52.2, { r: 66.5 }); top.seg(4.5, 6, 53);

// --- 8. The joust. Both crowds are coming and you are between them. ------------------------------------------------
const rest = top.seg(4, 8, 53, { d: 8 });
checkpoint(around(68, rest.mid, 53, 9), { do: 'heal' }, { do: 'switch', id: 'joust', on: true }, { do: 'objective', text: 'Run. They are going to meet' }, { do: 'hint', text: 'Do not stop between them' });
export const JOUST = { from: rest.mid - 360, r: BOWL.ring[2], y: 53 };
const run: [number, number, number, number?][] = [[4, 9, 53], [4.5, 5, 54], [5, 8, 53], [5, 4, 53.6, 66.5], [4.5, 9, 52.6], [5.5, 5, 53.2], [4.5, 4, 54, 69.5], [4.5, 10, 53], [5, 4, 53.8], [5, 5, 53], [4.5, 8, 53], [5, 5, 53.8, 67], [4.5, 9, 53]];
const togo = () => (540 - top.a) * D * 68;
run.forEach(([g, l, y, r], i) => { if (togo() < g + l + 21) return; const p = top.seg(g, l, y, { r: r ?? 68 }); if (l >= 8) top.vault(p, l * 0.6, 5, i % 2 ? 1.1 : 0.9); if (i === 5) checkpoint(around(68, p.mid, y, 6)); });
top.seg(4.5, togo() - 13.5, 53.4);                                                                 // whatever is left, so the wedge sits exactly north
const wedge = top.seg(4, 10, 54, { d: 8 });
k.chase('joust', Array.from({ length: 40 }, (_, i) => polar(68, rest.a0 - 8 + (wedge.a0 + 3 - rest.a0 + 8) * i / 39, 53.5)), { kind: 'wall', speed: 4.4, lead: 20, slack: 24, width: 14 });
triggers.push(
  { id: 'clash', zone: zone(0, 57, -69, 13, 8, 11), actions: [{ do: 'switch', id: 'joust', on: false }, { do: 'checkpoint' }, { do: 'cutscene', id: 'avarice-clash' }] },
  { id: 'up', after: 'avarice-clash', actions: [{ do: 'objective', text: 'Climb out between them' }] },
);
face(k, 74.3, wedge.mid, 61, 6, 4.6, 9); goArc(k, 'climb', 74.3, 180, 61);
face(k, 76.5, wedge.mid + 7, 67.5, 6, 5, 10); goArc(k, 'climb', 76.5, 187, 67.5);
face(k, 82.2, 181, 72, 7, 7, 9); goArc(k, 'climb', 82.2, 181, 72);
k.slab(0, 76, -94, 26, 17, 6, { climb: true }); k.go('climb', 0, 76, -89);

// --- 9. The rim: the wheel, and Fortune. ---------------------------------------------------------------------------
triggers.push(
  { id: 'rim', zone: zone(0, 77, -90, 26, 4, 8), after: 'avarice-clash', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'cutscene', id: 'avarice-fortune' }] },
  { id: 'down', after: 'avarice-fortune', actions: [{ do: 'objective', text: 'Cross to the other bank' }] },
);

// --- 10. The other bank: a spring that boils, and a path uncouth beside it (7.100-108). ----------------------------
k.go('run', 0, 76, -100);
k.slab(0, 73, -109, 14, 10, 30); k.go('run', 3, 73, -108);
for (const [x, y, z, w, d] of [[4, 69, -118, 5, 5], [-1, 64.5, -125, 5, 4], [-3, 60, -132, 4, 4], [2, 55.4, -138, 6, 5], [-1, 50.9, -144, 5, 4]]) { k.slab(x, y, z, w, d, 40, { climb: true }); k.go('run', x, y, z); }
// Fortune's own wheel (7.67-96). Nothing here fights you. You are lifted, you are set down, and it goes on turning.
export const WHEEL = { x: 0, z: -170, y: 36, r: 16, cars: 8, w: 6 }, HIGH = { x: 9.5, z: -170, y: 62, r: 12, cars: 8, w: 5 };
k.slab(0, 46.55, -151.3, 9, 8.4, 1.4); k.go('run', 0, 46.55, -154.3, 0.6);
const STEP = 2 * WHEEL.r * Math.sin(Math.PI / 8) / 5, REST = 2;                                     // both wheels move and stop together
const turning = (W: typeof WHEEL, id: string) => {
  const spin = (i: number) => { const a = i * Math.PI / 4; return at(W.x, W.y + W.r * Math.sin(a), W.z + W.r * Math.cos(a)); }, seat = spin(0), path = Array.from({ length: 8 }, (_, i) => { const p = spin(i); return at(0, p.y - seat.y, p.z - seat.z); });
  return Array.from({ length: W.cars }, (_, i) => k.mover(k.slab(seat.x, seat.y, seat.z, W.w, 4, 0.7, { skin: 'marble' }), path, { id: `${id}${i}`, mode: 'loop', speed: 2 * W.r * Math.sin(Math.PI / 8) / STEP, pause: REST, ease: true, phase: i * (REST + STEP) }));
};
const cars = turning(WHEEL, 'seat'); turning(HIGH, 'high');
// From the top of the first wheel a second can be reached, and at the top of that, those who had most to answer for (7.46-48).
export const CLERKS = at(17, 73.6, -170); k.slab(CLERKS.x, CLERKS.y, CLERKS.z, 3.8, 7, 1.6);
triggers.push({ id: 'clerks', zone: zone(CLERKS.x, CLERKS.y + 1, CLERKS.z, 3.8, 4, 6), interact: 'Look under the hats', actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'avarice-clerks' }] }, { id: 'clerks-dive', after: 'avarice-clerks', actions: [{ do: 'hint', text: 'Leap from the lit end, and trust the shore' }] });
k.ride(cars[0], 5, 1.6);
for (const x of [-20.5, 20.5]) k.slab(x, 100, -202, 3, 192, 100, { skin: 'none' });
const SHORE = at(0, 20, -190); k.slab(0, 20, -213, 40, 57.4, 6, { skin: 'earth' }); k.go('run', SHORE.x, SHORE.y, SHORE.z);
// Whoever missed the seat, or would go up again, can climb here and step onto the next as it comes down.
for (const s of [-1, 1]) k.slab(s * 4.6, 24.7, -185.2, 2.4, 2.4, 9, { climb: true, skin: 'masonry' });
// What went over the edge of the bowl ended here, and dammed the spring. Three weights, freed in any order, clear it.
export const DAM = -236.6;
for (const s of [-1, 1]) { k.slab(s * 12.2, 38, DAM - 2, 15.4, 6, 20, { skin: 'masonry' }); k.slab(s * 12.2, 38, DAM - 23, 15.4, 36, 40); }
[4.6, 8.2, 12].forEach((h, i) => k.slab(0, 20 + h, DAM - i * 1.4, 9.4, 1.2, h, { skin: ['masonry', 'iron', 'marble'][i], id: `dam${i}` }));
const TO = DAM + 2.4, loose = (id: string, x: number, floor: number, z: number, path: V3[], speed: number) => { k.mover(k.slab(x, floor + 3.6, z, 3.3, 3.3, 3.6, { skin: 'weight', hidden: true, id: `${id}-stone` }), path, { id, mode: 'once', speed, off: true, ease: false, hit: { damage: 45, knock: 10 } }); return path.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - path[i].x, q.y - path[i].y, q.z - path[i].z), 0) / speed; };
const strike = (id: string, after: string, secs: number, wall: 'dam0' | 'dam1' | 'dam2') => triggers.push({ id: `burst-${id}`, after, delay: secs + 0.05, actions: [{ do: 'switch', id: `${id}-stone`, on: false }, { do: 'switch', id: wall, on: false }, { do: 'checkpoint' }, { do: 'hint', text: `The ${{ dam0: 'low', dam1: 'middle', dam2: 'high' }[wall]} course of the dam is down` }] });
const wedgeAt = (id: string, z: Zone) => triggers.push({ id: `wedge-${id}`, zone: z, interact: 'Knock out the wedge', actions: [{ do: 'switch', id, on: true }] });
// One is held by those who will not let it go.
strike('ram-east', 'wedge-ram-east', loose('ram-east', 13, 20, -214, [at(0, 0, 0), at(-13, 0, TO + 214)], 9), 'dam0'); wedgeAt('ram-east', zone(14, 21.5, -210.4, 5, 3, 4));
foe('east', 'brute', at(13, 20, -208), Math.PI, { dormant: true });
triggers.push({ id: 'east', zone: zone(12.5, 21.5, -203, 13, 4, 16), actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'east' }] });
for (const g of ['east', 'coffer']) triggers.push({ id: `${g}-won`, cleared: g, delay: 0.5, actions: [{ do: 'heal' }, { do: 'checkpoint' }] });
// One is on the height, and has to be dropped.
k.tower(-13, 20, -202, 5, 5, 5); k.tower(-13, 20, -209, 6, 9, 11); foe('height', 'archer', at(-10.7, 31, -209), Math.PI);
strike('ram-high', 'wedge-ram-high', loose('ram-high', -13, 31, -211.5, [at(0, 0, 0), at(0, 0, -5), at(0, -11, -6.5), at(13, -11, TO + 211.5)], 9), 'dam2'); wedgeAt('ram-high', zone(-13, 32.5, -207, 6, 3, 4));
// One is out of reach altogether. But there is another, locked in a vault behind it.
for (const s of [-1, 1]) k.slab(s * 5.5, 24.5, -202.7, 1, 12.6, 4.5, { climb: true, skin: 'marble' });
k.slab(0, 24.5, -196.9, 12, 1, 4.5, { climb: true, skin: 'marble' }); k.slab(0, 24.5, -208.5, 12, 1, 4.5, { climb: true, skin: 'marble', id: 'coffer' });
foe('coffer', 'hound', at(-3, 20, -201), Math.PI, { dormant: true }); foe('coffer', 'hound', at(3, 20, -202), Math.PI, { dormant: true });
const first = loose('ram-vault', 0, 20, -205, [at(0, 0, 0), at(0, 0, -9.7)], 9), second = loose('ram-struck', 0, 20, -218, [at(0, 0, 0), at(0, 0, TO + 218)], 9);
for (const x of [-1.9, 1.9]) k.slab(x, 21, -219, 0.4, 0.8, 1, { skin: 'bark', id: `chock${x > 0 ? 1 : 0}` });
wedgeAt('ram-vault', zone(0, 21.5, -201.5, 6, 3, 5));
triggers.push({ id: 'locked', zone: zone(0, 21.5, -202.5, 10, 3, 10.5), actions: [{ do: 'spawn', group: 'coffer' }] },
  { id: 'burst-ram-vault', after: 'wedge-ram-vault', delay: 1.8 / 9, actions: [{ do: 'switch', id: 'coffer', on: false }] },
  { id: 'struck', after: 'wedge-ram-vault', delay: first, actions: [{ do: 'switch', id: 'ram-struck', on: true }, { do: 'switch', id: 'ram-vault-stone', on: false }, { do: 'switch', id: 'chock0', on: false }, { do: 'switch', id: 'chock1', on: false }] });
strike('ram-struck', 'struck', second, 'dam1');
/** The three ways to go, so that the tests can take them in every order. */
export const YARD: RoutePoint[][] = [
  [{ mode: 'run', p: at(9, 20, -198) }, { mode: 'fight', p: at(12, 20, -205) }, { mode: 'interact', p: at(14, 20, -210.4) }, { mode: 'wait', p: at(14, 20, -210.4), until: 'burst-ram-east' }, { mode: 'run', p: at(8.5, 20, -207) }, { mode: 'run', p: at(8, 20, -195) }], // back round the vault
  [{ mode: 'run', p: at(-3.6, 20, -194) }, { mode: 'climb', p: at(-3.6, 24.5, -196.9) }, { mode: 'fight', p: at(-3.6, 20, -200) }, { mode: 'interact', p: at(0, 20, -201.5) }, { mode: 'wait', p: at(0, 20, -200), until: 'burst-ram-struck' }, { mode: 'run', p: at(0, 20, -211) }, { mode: 'run', p: at(-8, 20, -211.5) }, { mode: 'run', p: at(-8, 20, -195) }], // out by the end that burst, and round the vault
  [{ mode: 'run', p: at(-10, 20, -196.5) }, { mode: 'climb', p: at(-13, 25, -202) }, { mode: 'climb', p: at(-13, 31, -206) }, { mode: 'fight', p: at(-13, 31, -206) }, { mode: 'interact', p: at(-13, 31, -206.6) }, { mode: 'wait', p: at(-13, 31, -206.6), until: 'burst-ram-high' }, { mode: 'run', p: at(-13, 25, -202) }, { mode: 'run', p: at(-13, 20, -196.5) }, { mode: 'run', p: at(-9, 20, -199) }, { mode: 'run', p: at(-9, 20, -216) }],
];
k.route.push(...YARD.flat());
for (let i = 0; i < 5; i++) k.slab(0, 18.6 - i * 1.4, -244.5 - i * 6, 9.6, 6.2, 8, { skin: 'earth' });    // and down with the dark water
k.go('run', 0, 20, -228); k.go('run', 0, 18.6, -244.5); k.go('run', 0, 15.8, -256.5); k.go('interact', 0, 13, -268);
triggers.push(
  { id: 'wheel', zone: zone(0, 47.8, -150, 9, 4, 6), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Let the wheel carry you down' }] },
  { id: 'sight', zone: zone(0, 33, -184, 9, 8, 8), actions: [{ do: 'hint', text: 'The spring is dammed. One weight is guarded, one is high, one is locked away' }] },
  { id: 'shore', zone: zone(0, 21, -192, 40, 5, 14), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Loose the three weights, and follow the water' }] },
  { id: 'undammed', after: ['burst-ram-east', 'burst-ram-high', 'burst-ram-struck'], actions: [{ do: 'objective', text: 'Follow the water down' }] },
  { id: 'clear', zone: zone(0, 20.5, -245, 9, 5, 6), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Follow the dark water' }] },
  { id: 'exit', zone: zone(0, 14.5, -268, 9.6, 5, 5), after: 'avarice-fortune', interact: 'Go down to the marsh', actions: [{ do: 'next', level: 'styx' }] },
);

// --- The secret: a hard climb on the gate's own mast, to a soul nobody can recognise (7.49-54). --------------------
const S = 66;
arc(k, 73.5, 3, 59, 4, 4, 9, { climb: true, skin: 'masonry' });                                  // leap out from the bridge
arc(k, 73.5, -2, 66, 3.4, 3.4, 9, { climb: true, skin: 'masonry' });
k.slab(-7.8, S + 1, 71.5, 2.2, 2.2, 1.4, { skin: 'bark' });
k.tower(-14.6, 62, 70, 5.8, 3, 15); k.slab(-13.7, 77, 64, 6, 5, 1.6); // both grow out of the cliff
k.slab(-20.5, 100, 68.5, 7, 10, 40, { skin: 'none' });                                             // the cliff itself, so that the eye stays out of it
export const BACK = polar(68, 355.5, 52), SECRET = at(-13.2, 77, 63);
triggers.push({ id: 'secret', zone: zone(SECRET.x, 78, 64.4, 5, 4, 5), interact: 'Look for a face you know', actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'avarice-secret' }] });

// The bowl, the cliffs and the floor under them are drawn by props; these boxes keep only their collision.
for (const s of k.solids) if (s.skin === 'none') { s.skin = 'rock'; s.hidden = true; }
export const STONE = k.solids.filter(s => !s.hidden && !k.movers.some(m => m.solid === s.id) && !/^(seal|dam|coffer|chock)/.test(s.id)).map(s => ({ ...s }));
// Those are drawn from scans, by src/render/props/avarice/place.ts.
for (const s of k.solids) if (STONE.some(q => q.id === s.id)) s.hidden = true;

// --- Set dressing anchors. The props build themselves round these. -------------------------------------------------
k.prop('avarice-bowl', 0, 0, 0); k.prop('avarice-rollers', 0, 0, 0); k.prop('avarice-hoist', 0, 0, 0); k.prop('avarice-hoarders', 0, 0, 0); k.prop('avarice-purses', 0, 0, 0); k.prop('avarice-wheel', 0, WHEEL.y, WHEEL.z); k.prop('avarice-crowds', 0, 0, 0); k.prop('avarice-gate', 0, PY, 84); k.prop('avarice-plutus', 0, PY, 88);
k.prop('avarice-heap', LAND.x, 0, LAND.z); k.prop('avarice-heap', PIT.x, PIT.y, PIT.z, 0, 0.6); k.prop('avarice-drift', 0, 0, 0); k.prop('avarice-beacon', polar(36.6, 28.5).x, 17, polar(36.6, 28.5).z); k.prop('avarice-beacon', -7.6, 57, 161.5); k.prop('avarice-beacon', 5.6, 73, -112.5); k.prop('avarice-litter', 0, 0, 0); k.prop('avarice-spring', 0, 73, -112); k.prop('avarice-shade', SECRET.x, SECRET.y, SECRET.z); k.prop('avarice-clerks', CLERKS.x + 0.9, CLERKS.y, CLERKS.z); k.prop('avarice-beacon', CLERKS.x + 1.4, CLERKS.y, CLERKS.z - 3); k.prop('avarice-high-wheel', HIGH.x, HIGH.y, HIGH.z); k.prop('avarice-wreck', 0, 0, 0);

// Pyres that nobody can reach: in the hoard round the floor, and along the ledge under the rim. They light the stone, and are baked into it.
for (let i = 0; i < 8; i++) { const q = polar(45, i * 45 + 14, -12), t = polar(78, 40 + i * 40, BOWL.terrace); k.prop('avarice-pyre', q.x, q.y, q.z, 0, 2); k.prop('avarice-pyre', t.x, t.y, t.z, 0, 1.6); }
export const MARKS = { t1: t1.mid, t2: t2.mid, shaft: sh, c1: SLOPE.mid, pit: pit.mid, c2: c2.mid, join: j, bridge: bridge.mid, rest: rest.mid, wedge: wedge.mid };
export default level(k, {
  id: 'avarice', rivals: NOW_AND_THEN, title: 'The Great Weights', canto: 'Canto VII', spawn: at(0, 64, START), yaw: 0, killY: -9,
  mood: { sky: 0x28303c, fog: 0x232a34, fogDensity: 0.0042, key: 0xb4ccff, sun: 5.2, keyDir: at(0.55, 0.72, -0.42), ambient: 0x4a5a72, accent: 0x94602f, weather: 'ash' },
  leaps: [{ zone: { ...around(57, lip - 1.5, 47, 5), h: at(2.6, 1.6, 2.6) }, to: PIT }, { zone: zone(-11.1, 78, 64, 1.6, 3, 5), to: BACK }, { zone: zone(0, GY + 1, 62.2, 9, 3, 3.6), to: LAND }, { zone: zone(CLERKS.x, CLERKS.y + 1, CLERKS.z - 2.8, 3.8, 3, 1.7), to: at(9, 20, -191) }],
  enemies, triggers, strikes,
});
