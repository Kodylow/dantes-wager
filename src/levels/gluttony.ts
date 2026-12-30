import type {} from '../sim/guardians/types.ts';
import type { EnemyKind, EnemySpawn, Mood, Solid, Trigger, V3 } from '../sim/types.ts';
import type { Prop, PropKind } from '../sim/horde/horde.ts';
import { at, Kit, level, zone } from './kit.ts';
import { G } from './gluttony/plan.ts';
import { HERE } from './springs.ts';

/**
 * Inferno 6. A feast drowned: long tables, ovens and a granary sunk in filth under rain that never stops.
 * Rule: the mire drags at you, and hail finds whoever stands still. Taught on the tables, used on the three roads of the hall,
 * tested on the aqueduct,
 * turned round in the torrent, where the same filth throws you forward and stopping is what carries you off.

 *
 * NEEDS: long feast table with rotted cloth, 3 lengths; iron spit-wheel 9 m; great hearth arch 13 m with hood; wine tun 4 m and rolling cask 2.4 m;
 * candle-ring 4 m; butcher's block 4 x 3 x 3 m on chains; hook with a tray; oven mouth; broken aqueduct span; standing wave of filth; table afloat 5 x 9 m; millstone 3 m with its arm and king-post; loose grain that slides, falls and takes a footprint; portcullis 9 x 4 m; sacks;
 * the prone dead, 4 poses.
 */
const k = new Kit();
const RAIN: Mood = { sky: 0x3d4b4d, fog: 0x35423f, fogDensity: 0.0118, key: 0xb9d2d6, keyDir: at(-0.42, 0.62, -0.66), ambient: 0x7d9094, accent: 0x343824, weather: 'none', sun: 3.4 };

// Solids are drawn by render/props/gluttony, which picks the stonework from the first word of the id.
type Look = 'rock' | 'wall' | 'table' | 'mire' | 'pier' | 'timber' | 'stone';
const SKIN: Record<Look, string> = { rock: 'rock', wall: 'masonry', table: 'marble', mire: 'earth', pier: 'masonry', timber: 'bark', stone: 'masonry' };
let n = 0;
const put = (look: Look, x: number, top: number, z: number, w: number, d: number, h: number, climb = false, yaw = 0): Solid =>
  k.slab(x, top, z, w, d, h, { id: `${look}:${n++}`, skin: SKIN[look], hidden: true, climb, yaw });
/** Climbable masonry, always drawn pale and broken so it reads as a way up. */
const pier = (x: number, base: number, z: number, w: number, d: number, h: number) => put('pier', x, base + h, z, w, d, h, true);
const run = (x: number, y: number, z: number, r?: number) => k.go('run', x, y, z, r);

// 1. The shelter under the cliff: the last of the storm above, and the first of the rain, which nothing here keeps off (6.7-12).
put('rock', 0, 12, 3, 15, 22, 14);
put('rock', -10.5, 21, 4, 7, 26, 24); put('rock', 10.5, 23, 3, 7, 24, 26); put('rock', 0, 24, 17, 28, 7, 27); put('rock', 0, 27, 5.5, 30, 20, 7);
put('wall', 0, 13, -1.5, 9, 0.7, 1); run(0, 12, -5);
put('rock', -3, 10.6, -14, 6, 7, 12); run(-3, 10.6, -14);
put('rock', 2, 9, -23, 5, 6, 11); run(2, 9, -23);
put('rock', -2.5, 7, -32.5, 6, 6, 9); run(-2.5, 7, -32.5);
put('rock', 0, 4.4, -42, 8, 5, 6); run(0, 4.4, -42);

// 2. The drowned hall. Three butcher's blocks hang above its end wall; loosed, they make the only stair over it. Each has its
// own lever and its own road, in any order: up the wine-race in the east, along the candle-rings, round the spit-wheel in the west.
// The high table is still laid. Whoever eats drops one block by weight alone, and is heavy in the mire from there to Cerberus.
const F = G.field, H = G.hall, mid = (F.near + F.far) / 2, len = F.near - F.far;
put('mire', 0, 0, mid, F.half * 2, len, 3);
for (const s of [-1, 1]) { put('rock', s * (F.half + 5), 26, mid + 46, 12, len / 2 + 6, 30); put('rock', s * (F.half + 5), 20, mid - 46, 12, len / 2 + 6, 24); }
for (const s of [-1, 1]) { put('rock', s * 22, 22, F.near + 3, 30, 8, 26); put('rock', s * 40, 24, -44, 9, 16, 28); }
run(0, 0, -51); run(0, 1.8, -58);
put('table', 0, 1.8, -61.5, 3.4, 12, 2.4); put('table', 0.6, 1.8, -77.5, 3.4, 12, 2.4); put('table', H.high.x, H.high.y, H.high.z, 3.4, 10, 2.8);
put('table', -11, 1.8, -64, 3.4, 16, 2.4); put('table', -11.5, 1.8, -84, 3.4, 13, 2.4); put('table', 11, 1.8, -66, 3.4, 14, 2.4);
put('table', -23, 1.6, -62, 3.4, 12, 2.2, false, 0.16);
// The wine-race: knee deep and against you, with casks coming down it. Pillars to stand behind.
{ const [x0, x1] = H.race, w = x1 - x0, x = (x0 + x1) / 2, lane = w / 3;
  put('wall', x0 - 0.5, 4.6, -77, 1, 40, 5.6); put('stone', x, 2.6, -94.5, w, 5, 3); put('stone', x0 + 1.4, 3.4, -95.5, 2.8, 3, 1.6);
  for (const [px, pz] of [[x0 + lane, -66], [x0 + lane * 2, -73], [x0 + lane, -80], [x0 + lane * 2, -86]]) { put('wall', px, 5, pz, 1.8, 1.8, 6); put('stone', px, 1.1, pz + 2, 1.8, 2.2, 1.6); }   // a dry step behind each: stand there as long as you like
  put('wall', x + 0.4, 10.2, -76, w + 1.4, 38, 1.2);                                  // a cellar: its roof stops the great hail and leaks like a sieve, and there is no light but the lamps
  put('stone', x, 0.44, -74.5, w, 35, 2);                                                   // paved: wine drags and never closes over you
  k.river(zone(x, 0.5, -74.5, w, 0.8, 35), at(0, 0, 1.5), { id: 'race', slow: 0.8 });
  for (let i = 0; i < 3; i++) k.mover(k.slab(x0 + lane * (i + 0.5), 2.52, -94.5, 2.4, 2.1, 2.1, { id: `cask-${i}`, skin: 'weight', hidden: true }), [at(0, 0, 0), at(0, 0, 38)], { id: `cask-run-${i}`, mode: 'reset', speed: 5.4, phase: i * 2.8, hit: { damage: 18, knock: 7 } });
  run(11, 1.8, -62); k.go('fight', 16, 0, -55.5); run(x0 + 2.6, 0, -55.5); run(x0 + lane, 1.1, -64); run(x0 + lane * 2, 1.1, -71); run(x0 + lane, 1.1, -78); run(x0 + lane * 2, 1.1, -84); run(x, 2.6, -93.5); k.go('fight', x, 2.6, -94.5);
  k.go('interact', H.levers.race.x, H.levers.race.y, H.levers.race.z); run(x0 + 1.4, 3.4, -95.5); run(x0 - 0.5, 4.6, -92, 0.8); }
// The candle-rings, swinging over the tables from the minstrels' tower to the bell-ringer's.
pier(H.loft.x, 0, H.loft.z, 6, 6, H.loft.y); k.go('climb', H.loft.x, H.loft.y, H.loft.z);
H.rings.forEach(([x, z], i) => { const m = k.mover(k.slab(x, H.loft.y, z, 3.4, 3.4, 0.6, { id: `ring-${i}`, skin: 'iron', hidden: true }), [at(0, 0, -2.4), at(0, 0, 2.4)], { id: `ring-swing-${i}`, speed: 1.7, phase: i * 0.9 }); k.route.push({ p: at(x, H.loft.y, z), mode: 'ride', on: m.solid, r: 6 }); });
put('wall', H.ringer.x, H.ringer.y, H.ringer.z, 4, 4, 11); k.go('interact', H.ringer.x, H.ringer.y, H.ringer.z);
put('stone', H.ringer.x - 4.6, 5, H.ringer.z + 1, 3.4, 4, 6); run(H.ringer.x - 4.6, 5, H.ringer.z + 1);
// The spit-wheel, that still turns with nothing on it.
{ const { x, y, z } = H.wheel, R = H.radius, path = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return at(Math.sin(a) * R, R - Math.cos(a) * R, 0); }), T = 8 * 2 * R * Math.sin(Math.PI / 8) / 2.6;
  put('table', x + 9, 2.2, z, 5, 3.4, 2.8); run(x + 9, 2.2, z);
  const seats = [0, 1, 2, 3].map(i => k.mover(k.slab(x, y - R, z, 3, 3, 0.6, { id: `spit-${i}`, skin: 'iron', hidden: true }), path, { id: `spit-turn-${i}`, mode: 'loop', speed: 2.6, phase: i * T / 4 }));
  k.ride(seats[0], 4, 1.2); put('wall', x, y + R, z - 6, 4, 5, y + R + 1); k.go('interact', x, y + R, z - 6);
  put('stone', x + 1, 6.4, z - 11.6, 4, 4, 7.4); run(x + 1, 6.4, z - 11.6); put('stone', x + 6.4, 2.4, z - 14, 4, 5, 3.4); run(x + 6.4, 2.4, z - 14); }
put('wall', -27, 20, -78, 19, 17, 1.6);                                                   // the hood of the great hearth: out of the great hail but never dry, and a paved floor, so a fall from the wheel costs only the climb
put('stone', -26.6, 0.44, -78, 17.6, 17, 2);
// The end wall, the blocks, and a walk along the far side for whoever gets over.
put('wall', 0, 12.6, -103, F.half * 2, 2.4, 14); put('wall', 0, 6.6, -105.2, F.half * 2, 2, 8);
put('stone', -20, 1.6, -98.4, 3.4, 3.4, 2.4); run(-20, 1.6, -98.4);
// They hang in the corner no other road comes near: from the rings or the wheel a lone block is out of reach.
H.blocks.forEach(([x, y], i) => { k.mover(k.slab(x, y, -100.3, 4, 2.8, 3, { id: `block-${i}`, skin: 'bark', hidden: true }), [at(0, 7, 0), at(0, 0, 0)], { id: `block-drop-${i}`, mode: 'once', speed: 4, off: true }); k.go('run', x, y, -100.3); });
run(-31, 12.6, -103); run(-26, 6.6, -105.2); run(-6, 6.6, -105.2);
// Beside the high table: the pan that only a full belly sinks, and the spout to stand under.
k.mover(k.slab(H.pan.x, H.pan.y, H.pan.z, 3, 3, 0.7, { id: 'pan', skin: 'iron', hidden: true }), [at(0, 0, 0), at(0, -0.7, 0)], { id: 'pan-sink', mode: 'once', speed: 0.6, off: true });
put('stone', H.spout.x, H.spout.y, H.spout.z, 2.6, 2.6, 3);

// 3. The kitchens: a paved yard above the filth. One shadow, back turned under the wall: a lesson in falling on people. Then a dog.
put('stone', G.yard.x, G.yard.y, G.yard.z - 1, 28, 26, 3); put('stone', G.yard.x, G.yard.y, -109.55, 28, 10.9, 3);   // dry footing: nobody should have to fight in the mire
put('timber', -6, 5.2, -110.2, 0.9, 4.4, 0.6); run(-6, 5.2, -110.5); pier(-10, 0.5, -106.4, 27, 0.6, 6.1);   // the wall's whole foot is rough enough to climb: a second go at falling on him
for (const x of [-20.3, 8.3]) put('wall', x, 1.4, -122.7, 0.6, 37.2, 1.4); put('wall', -13.95, 1.4, -141.3, 12.1, 0.6, 1.4); put('wall', 2.15, 1.4, -141.3, 12.1, 0.6, 1.4);   // breast-high all round: nobody is thrown out of the fight by one bad step
put('wall', -13, 1.5, -119, 6, 0.7, 1); put('wall', 1, 1.5, -121, 6, 0.7, 1); put('wall', -9, 1.5, -133, 6, 0.7, 1);
put('stone', -16, 4.6, -128, 5, 6, 4.4); put('stone', 4, 4.6, -132, 5, 6, 4.4);        // ovens
put('stone', -11, 2.4, -129.6, 3, 3, 2.4); put('stone', 4, 2.4, -127.4, 3.4, 3.2, 2.4);
k.go('fight', -6, 0.5, -125);
// The damper: open it and the kitchen wakes. The ovens spit across the yard, and the draught turns the meat-rail in the larder.
run(-11, 2.4, -129.6); run(-15, 4.6, -128.6); k.go('interact', G.damper.x, G.damper.y, G.damper.z);
// The other oven's has stuck, and the smell of fat goes out over the mire. They come for it: "submerged" (6.15), out of the filth on every side. The yard fills with mud, which holds them longer than him, and
// the ovens breathe across it and bake them where they stand. It is over when he throws that one wide, from above, with all of them under it.
k.wait(-6, 0.5, -126, 'feast-hot', 15);
for (const [x, y, z] of [[4, 0.5, -124.4], [4, 2.4, -127.4], [4, 4.6, -130.6]]) k.route.push({ p: at(x, y, z), mode: 'run', past: true }); k.route.push({ p: G.flue, mode: 'interact', past: true }, { p: G.flue, mode: 'wait', until: 'feast-over', past: true });
k.jet(zone(-6, 2, -123, 28, 3, 37), { id: 'oven-wide', off: true, rest: 0, warn: 0, on: 1, foes: true });
k.mire(zone(-6, 0.5, -122.6, 28, 0.7, 37), { id: 'yard-mud', slow: 0.84, sink: 0, foes: 0.45, off: true });
k.jet(zone(-6, 1.9, -131, 14.6, 2.8, 2.2), { id: 'oven-a', off: true, rest: 2.2, warn: 0.9, on: 1.1, foes: true });
k.jet(zone(-6, 1.9, -136.2, 14.6, 2.8, 2.2), { id: 'oven-b', off: true, rest: 2.2, warn: 0.9, on: 1.1, phase: 2, foes: true });
run(-6, 0.5, -127.5); run(-6, 0.5, -133.6); run(-6, 0.5, -138.6);
// The great chimney: the hard way up, to two who shelter one another.
{ const c = G.chimney;
  put('stone', 12.5, 1.6, -124, 5, 5, 3); put('stone', 19, 2.6, -121, 3.4, 3.4, 5);
  put('wall', c.x, 26, c.z, 7, 7, 27); pier(c.x - 4.1, 0, c.z, 1.2, 3.4, 11);
  put('timber', c.x - 4.6, 11, c.z + 4.6, 2.2, 3, 0.6); pier(c.x, 11, c.z + 4.1, 3, 1.2, 8);
  put('timber', c.x + 4.9, 19, c.z + 3.8, 2.6, 4, 0.6); pier(c.x + 4.1, 19, c.z - 1, 1.2, 3, 7);
}

// 4a. The larder: no floor left, only rafters and hooks, and the one who carved here still at his block.
const L = G.larder;
const beam = (x: number, y: number, z: number, w: number, d: number) => { put('timber', x, y, z, w, d, 0.7); if (d > w) { run(x, y, z + d / 2 - 1); run(x, y, z - d / 2 + 1); } else run(x, y, z); };
pier(-6, 0, -141, 3.6, 3, 8); k.go('climb', -6, 8, -141);
beam(-6, 9.1, -146.5, 1.6, 6); put('timber', -9.6, 10.1, -149.4, 2.8, 3, 0.7); run(-9.6, 10.1, -149.6);
// The meat-rail: six carcasses on hooks, going round for ever once the draught turns them. It passes over the carver's back. Stay on and it
// carries you past him, to the far pier: fall on him, face him, or let him work.
{ const path = [at(0, 0, 0), at(0, 0, -21), at(10, 0, -21), at(10, 0, 0)], T = 62 / 3.2;
  const hooks = Array.from({ length: 6 }, (_, i) => k.mover(k.slab(-9.6, 10.8, -153.6, 2.6, 2.6, 0.6, { id: `hook-${i}`, skin: 'iron', hidden: true }), path, { id: `rail-${i}`, mode: 'loop', speed: 3.2, phase: i * T / 6, off: true }));
  k.route.push({ p: at(-9.6, 10.8, -165), mode: 'ride', on: hooks[0].solid, r: 1.4 }); }
pier(-13.6, 0, -156, 2.4, 3, 9.6);                                                       // back up, for whoever falls
put('wall', L.x, L.y, L.z, 20, 12, 1.6); put('wall', L.x, L.y - 1.6, L.z, 3, 3, 7); put('stone', L.x + 6, L.y + 1.2, L.z + 3.4, 5, 3, 1.4); put('timber', L.x - 6.4, L.y + 0.9, L.z + 1.6, 2.4, 1.6, 1);   // the block he works at
for (const [x, z, w, d] of [[L.x - 9.7, L.z, 0.6, 12], [L.x + 9.7, L.z, 0.6, 12], [L.x, L.z + 5.7, 20, 0.6], [L.x + 4, L.z - 5.7, 11, 0.6]] as const) put('wall', x, L.y + 0.95, z, w, d, 1);
k.go('fight', L.x, L.y, L.z + 1);
// Hooks and chain let down once you have stood on his floor: the way back up for whoever is knocked off it, and no use to anyone before.
k.slab(-8.5, 14.6, -180.1, 3.4, 0.3, 14.6, { id: 'ladder', skin: 'iron', hidden: true, climb: true, off: true });
k.slab(-6.6, 13.8, -201.2, 3.4, 0.4, 13.8, { id: 'ladder-end', skin: 'iron', hidden: true, climb: true, off: true });   // and one at the last rafter, for the last leap
put('wall', -8.5, 7.6, -181.5, 3.4, 2.6, 8.6); pier(-8.5, 7.6, -181.5, 3.4, 2.6, 7); k.go('climb', -8.5, 14.6, -181.5);   // only from the carver's floor: there is no wading past him
beam(-8.5, 14.6, -188.5, 1.1, 7); beam(-6.6, 13.8, -198, 1.1, 6);
for (const [x, z, h] of [[-19, -160, 17], [-19, -182, 13], [9, -166, 19], [9, -190, 15]] as const) put('wall', x, h, z, 2, 16, h + 1);

put('wall', 0, 8, -202.2, F.half * 2, 1.6, 9);                                           // the larder's far wall: the filth is no short cut

// 4b. The broken aqueduct, and the dam behind it. The circle's whole weight of filth comes down it after you: the rule that waited now hunts.
const aq: [number, number, number, number, number][] = [[-5, 9, -207, 3.4, 7], [-5, 9.4, -217, 3.4, 5], [-12.5, 9.4, -222, 5, 3.4], [-20.5, 9, -226, 4, 4], [-21, 8.6, -234.5, 3.4, 5.4], [-13, 9, -239, 5, 3.4], [-4.5, 9.4, -237, 4.6, 3.4], [4, 9, -233.5, 4.4, 3.4], [12.4, 8.6, -236, 4.6, 4], [14.5, 8.2, -245, 3.4, 5.4], [9.5, 8, -251.6, 4.6, 3.4]];
for (const [x, y, z, w, d] of aq) { put('wall', x, y, z, w, d, 2); put('wall', x, y - 2, z, 2.2, 2.2, y); run(x, y, z); }
k.chase('flood', [at(-6.6, 11, -196), ...aq.map(([x, y, z]) => at(x, y, z)), at(6, 8, -254), at(-7, 8, -254.2), at(-7, 8, -258.6)], { kind: 'wall', speed: 4.8, lead: 12, slack: 20, width: 14 });   // a clean run earns four seconds to look where the next stone is
pier(-1.6, 0, -243, 2.4, 3.4, 9.2);                                                        // back up, for the few who fall and outrun it

// 5. The granary. Outside, a wall; inside, two rooms under a roof that has fallen in. In the mill a stone still goes round on nothing:
// it breaks whoever is in front of it and carries whoever is on it: step across from the block, or take hold as it goes by. Behind it is the silo, whose only stair is the grain. Each gate you
// open lets more in and lifts the floor; and the floor is grain, so stand still on it and it takes you as the mire would.
const g = G.granary, M = G.mill, P = G.silo, [Y0, Y1, Y2, Y3] = P.levels, TOP = 29.5;
put('wall', 0, 8, -253.9, 26, 3, 10); for (const x of [-10.6, 2.4]) pier(x, 0, -252.2, 3.4, 1, 8);  // the porch, and two ways back up to it
for (const s of [-1, 1]) put('wall', s * 27.5, 14, g.z + 8.8, 19, 2.4, 15);                      // no wading round: the road is over
put('wall', -13, TOP, -256.2, 8, 2, TOP + 1); put('wall', 7.6, TOP, -256.2, 25.2, 2, TOP + 1); put('wall', -7, TOP, -256.2, 4, 2, TOP - 12.5);
put('wall', -17, TOP, -266.8, 2, 19.2, TOP + 1); put('wall', -11.4, TOP, -277.4, 13.2, 1.8, TOP + 1); put('wall', 12.5, TOP, -277.4, 15.2, 1.8, TOP + 1); put('wall', -2.3, 22.5, -277.4, 5.2, 1.8, 23.5);
put('stone', -8.4, 8, -265.8, 15.2, 21.4, 9);                                              // the mill floor
put('wall', -0.4, 12.5, -266.85, 1.2, 19.3, 13); put('wall', -0.4, 16.8, -259.35, 1.2, 4.3, 4.3); put('wall', -0.4, 16.8, -272, 1.2, 9, 4.3); put('wall', -0.4, Y3, -266.85, 1.2, 19.3, 7.8); put('wall', -0.4, TOP, -269.35, 1.2, 14.3, 4.9);
{ put('stone', M.x, 8.7, M.z, 3.4, 3.4, 1); put('timber', M.x, 26, M.z, 0.8, 0.8, 18);           // the king-post, on a step where the stone cannot reach
  pier(-13.4, 8, -259.3, 2.6, 2.6, 2.6);
  const round = Array.from({ length: 12 }, (_, i) => { const a = i / 6 * Math.PI; return at(Math.sin(a) * M.r, 0, (Math.cos(a) - 1) * M.r); });
  const stone = k.mover(k.slab(M.x, 11, M.z + M.r, 2.4, 2.4, 3, { id: 'millstone', skin: 'weight', hidden: true, climb: true }), round, { id: 'mill-turn', mode: 'loop', speed: 2.6, hit: { damage: 24, knock: 8 } });
  run(-7, 8, -254.2); run(-7, 8, -258.4, 0.8); k.go('climb', -13.4, 10.6, -259.3); k.ride(stone, 3, 1.6);
  put('timber', -1.8, 12.5, -264.5, 1.6, 6, 0.6); run(-1.7, 12.5, -264.5, 0.8); }
// The silo: walls, three gates each in its own recess, and the floor that climbs to them.
{ const w = 15.6, d = 13.4, sheaf = (id: string, top: number, from?: number) => { const s = k.slab(P.x, top, P.z, w, d, 4.2, { id, skin: 'earth', hidden: true, off: from !== undefined }); if (from !== undefined) k.mover(s, [at(0, from - top, 0), at(0, 0, 0)], { id: `${id}-rise`, mode: 'once', speed: 1.8, off: true }); };
  sheaf('grain-0', Y0); sheaf('grain-1', Y1, Y0 - 0.1); sheaf('grain-2', Y2, Y1 - 0.1); sheaf('grain-3', Y3, Y2 - 0.1);
  P.levels.forEach((y, i) => k.mire(zone(P.x, y, P.z, w, 0.8, d), { id: `sift-${i}`, slow: 0.62, sink: [5, 4, 4, 4][i], off: i > 0 }));
  put('wall', 8.2, 13, -273.55, 16, 5.9, 14); put('wall', 0, 25, -274.4, 9.8, 7.6, 2.6); put('wall', 2.55, 25, -273.55, 4.7, 5.9, 12.2); put('wall', 12.9, TOP, -273.55, 6.6, 5.9, 16.6); put('wall', 7.25, TOP, -273.55, 4.7, 5.9, 12); put('wall', -4.6, TOP, -274, 0.5, 6.6, 4.9); put('wall', -2.7, TOP, -273.55, 3.4, 6, 4.9); put('wall', -2.4, TOP, -270.8, 4.4, 0.5, 4.9);   // solid: a blind corner here held whoever strayed round the end of the wall
  k.mover(k.slab(0.2, 29.4, -273.4, 9.4, 0.4, 4.4, { id: 'crown-bars', skin: 'iron', hidden: true }), [at(0, 0, 0), at(0, 4.6, 0)], { id: 'crown-lift', mode: 'once', speed: 2.4, off: true });   // shut until the hounds are dead: the leap is their price
  put('wall', 17.8, Y2, -266.9, 3.2, 19.4, 19); put('wall', 19.8, TOP, -266.9, 1, 19.4, 12); put('wall', 17.6, TOP, -258.1, 3.2, 1.8, 11.6); put('wall', 17.6, TOP, -270.3, 3.2, 12.6, 11.6); put('wall', 17.6, TOP, -261.5, 3.2, 5, 7);
  put('wall', -1.6, Y3, -259.7, 3.4, 5, 1); put('wall', -3.6, TOP, -259.7, 0.7, 5, 6); put('wall', -2.2, TOP, -262.4, 3.2, 0.7, 6);
  pier(7.2, 8, -271.1, 3.4, 1.2, 5); pier(16.9, 12.8, -261.5, 1.5, 3.4, 5.2); pier(-0.35, 17.8, -259.7, 1.3, 3.4, 6.8);
  for (const [x, z] of [[4.6, -262.6], [11.6, -266]]) put('timber', x, 30, z, 1.2, 1.2, 32);  // king-posts: something to put between you and an arrow
  const gate = (i: number, p: V3) => { k.go('interact', p.x, p.y, p.z); k.wait(p.x, p.y, p.z, `poured-${i}`); };
  run(2.4, Y0, -264.5); run(7.2, Y0, -269.4); k.go('climb', 7.2, Y1, -271.4); gate(1, P.gates[0]);
  run(7.6, Y1, -268.6); run(14.6, Y1, -261.6); k.go('climb', 17, Y2, -261.5); gate(2, P.gates[1]);
  k.go('fight', 10, Y2, -262);  run(14.6, Y2, -260.4); run(8, Y2, -259.6); run(2, Y2, -259.7); k.go('climb', -0.4, Y3, -259.7); gate(3, P.gates[2]);
  run(3, Y3, -262); k.go('fight', 8, Y3, -265); run(2, Y3, -269); run(0, 25, -272.4); }
k.go('leap', 0, -6, G.nave.z + 21);

// 6. The basilica: his room, and nothing in it but him, five broken columns and the dirt he will be fed.
// The way out is a stair shaft behind a grate in the apse, and the grate lifts when he is quiet.
const c = G.nave, W = 26, D = 28;
put('stone', 0, c.y, c.z, W * 2 + 6, D * 2 + 4, 4);
for (const s of [-1, 1]) put('wall', s * (W + 1.5), 9.5, c.z, 3, D * 2 + 4, 17.5);        // too high to reach from the front wall: no walking round him
put('wall', 0, 5, c.z + D + 1.4, W * 2 + 24, 2, 13); put('wall', 0, 6, c.z - D - 1, W * 2, 2.4, 14);
for (const [x, z] of G.stubs) put('wall', c.x + x, c.y + 4, c.z + z, 2.4, 2.4, 5);          // to hide from his eye and his howl
for (const x of [-6.2, 0.2]) put('wall', x, 6, c.z - 25.3, 1, 5, 12);
for (const x of [-7.6, 1.6]) put('wall', x, 6, c.z - 25.7, 1.8, 4.4, 12);   // no pocket behind the kennel's feet, where he could neither be got at nor get out
put('wall', -3, 6, c.z - 24.1, 5.4, 0.7, 7.2);
pier(-3, c.y, c.z - D + 0.5, 3.4, 1.6, 12); run(-3, c.y, c.z - 19.4); run(-3, c.y, c.z - 25.8, 0.6); k.go('climb', -3, 6, c.z - D - 1);
for (const s of [-1, 1]) k.slab(G.kennel.x + s * (G.kennel.wide - G.kennel.foot) / 2, -1.4, G.kennel.z, G.kennel.foot, G.kennel.deep, 5, { id: `kennel${s}`, hidden: true });
const grate = k.slab(-3, -1, c.z - 23.3, 5.4, 0.4, 5, { id: 'grate', skin: 'iron', hidden: true });
k.mover(grate, [at(0, 0, 0), at(0, 4.6, 0)], { id: 'grate-lift', mode: 'once', speed: 1.6, off: true });

// 7. The field of shades. No enemies, no hail, nothing to do but cross them.
const S = G.shades;
put('mire', 0, S.y, (S.near + S.far) / 2, S.half * 2, S.near - S.far, 3);
for (const s of [-1, 1]) put('rock', s * (S.half + 5), 20, (S.near + S.far) / 2, 12, S.near - S.far + 20, 26);
run(-1, S.y, S.near - 11); run(0, S.y, G.ciacco.z + 7); run(-3, S.y, G.trumpet.z + 4); run(0, S.y, S.far + 4);

// 8. The torrent: every drain in the circle runs here. Gaps no still-air leap could cross.
const T0 = G.torrent;
const weir = (x: number, y: number, z: number, w: number, d: number) => { put('table', x, y, z, w, d, 1.2); run(x, y, z); };
weir(-2, -0.8, T0 - 11, 5, 6);            // 8 m of air behind it
weir(1.5, -2, T0 - 26, 4.6, 6);           // 9
weir(-2, -3.2, T0 - 41.5, 4.6, 6);        // 9.5
put('stone', 0, -5, T0 - 60, 20, 20, 5); run(0, -5, T0 - 53); k.go('fight', 0, -5, T0 - 61);
run(0, -5, T0 - 68);
// Two of the drowned tables, afloat. The first breaks on the sill, so change to the second while they run side by side: it is not empty.
{ const A = G.rafts.a, B = G.rafts.b, lie = (id: string, p: typeof A) => k.slab(p.x, p.y, p.z, 5, 9, 0.8, { id, skin: 'bark', hidden: true });
  // Each goes down past the sill, comes back under the water and rises where it lay, so nobody left ashore is stranded. Both rounds are the same length.
  const sway = (p: V3, metres: number) => Array.from({ length: Math.ceil(metres) }, (_, i) => at(p.x + (i % 2 ? 0 : 1), p.y, p.z)), far = (l: V3[]) => l.reduce((n, p, i) => { const q = l[(i + 1) % l.length]; return n + Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z); }, 0);
  const pa = [at(0, 0, 0), at(0, -0.6, -12), at(0.8, -1, -30), at(0.8, -1.4, -52), at(0.8, -20, -60), at(0, -20, 0), at(0, 0, 0), ...sway(at(0, 0, 0), 24)];
  const pb = [at(0, 0, 0), at(0, -0.4, -8), at(0, -0.8, -26), at(2.6, -0.8, -45), at(2.6, -0.8, -54), ...sway(at(2.6, -0.8, -54), 24), at(2.6, -0.8, -54), at(2.6, -0.8, -47), at(2.6, -20, -46), at(0, -20, 0), at(0, 0, 0)];
  const a = k.mover(lie('raft-a', A), pa, { id: 'raft-a-run', mode: 'loop', speed: 5 }), b = k.mover(lie('raft-b', B), pb, { id: 'raft-b-run', mode: 'loop', speed: 5 * far(pb) / far(pa) }); for (const m of [a, b]) m.off = true;
  k.ride(a, 2, 1.5); k.ride(b, 4, 1.5); put('stone', G.clinging.x, G.clinging.y, G.clinging.z, 5, 6, 4); }
put('stone', 0, -9, G.lip.z + 13, 24, 33, 6); run(0, -9, G.lip.z + 19); k.go('fight', 0, -9, G.lip.z + 10); 
pier(5, -9, G.lip.z + 0.4, 3.4, 2, 8); put('wall', 0, -1, G.lip.z - 2, 18, 2.8, 1.6); put('wall', -6, -2.6, G.lip.z - 1.6, 2.4, 2, 7); k.go('climb', 5, -1, G.lip.z);
for (const s of [-1, 1]) put('rock', s * 24, 16, T0 - 99, 14, 204, 62);
k.go('leap', 0, G.descent.y, G.descent.z);
put('stone', 0, G.descent.y, G.descent.z - 1, 30, 44, 5); put('rock', 0, -12, G.descent.z + 23, 48, 4, 40); for (const s of [-1, 1]) put('rock', s * 21, -16, G.descent.z - 1, 12, 44, 36); k.go('interact', 0, G.descent.y, G.descent.z - 15);

const z0 = (a: number, b: number) => ({ z: (a + b) / 2, d: Math.abs(a - b) });
const mire = z0(-45, F.far), r1 = z0(S.far + 3, T0 - 50);
const foe = (id: string, kind: EnemyKind, x: number, y: number, z: number, group: string, dormant = false) => ({ id, kind, p: at(x, y, z), yaw: Math.PI, group, dormant });
const shadow = (id: string, x: number, y: number, z: number, group: string, patrol?: [number, number, number][], dormant = false) =>
  ({ id, kind: 'umbra' as const, p: at(x, y, z), yaw: Math.PI, group, dormant, patrol: patrol?.map(p => at(...p)) });
k.mire(zone(0, 0, mire.z, F.half * 2, 0.8, mire.d), { id: 'glut', slow: 0.34, sink: 2, off: true });   // the same filth, to a full belly
k.mire(zone(0, 0, mire.z, F.half * 2, 0.8, mire.d), { id: 'mire', slow: 0.55 });
k.mire(zone(0, S.y, (S.near + S.far) / 2, S.half * 2, 0.8, S.near - S.far), { id: 'vanity', slow: 0.62, sink: 0 });  // shallow: only slow
/** "Howl the rain maketh them like unto dogs" (6.19): under the mire where there is mire, and on their hands where there is none. */
const cur = (id: string, x: number, y: number, z: number, group: string, dormant = true): EnemySpawn => ({ id, kind: 'umbra', breed: 'cur', p: at(x, y, z), yaw: Math.PI, group, dormant });
/** Those who come out of the mire when the fat begins to smell. */
export const FEAST = { many: 90, most: 34 } as const;
const mouth = (x: number, y: number, z: number, to: number, wide: number, onX: boolean, tz = z) => ({ from: at(x, y, z), to: at(to, 0.5, tz), wide, along: onX ? { x: 1, z: 0 } : { x: 0, z: 1 } });
const Y = (kind: PropKind, x: number, z: number, yaw = 0): Prop => ({ kind, x, y: 0.5, z, yaw });
export default level(k, {
  springs: HERE.gluttony, turners: true,
  horde: { group: 'starved', start: 10, most: FEAST.most, grow: 3, after: 'feast', until: 'feast-over', endless: true, within: { x: 14.4, z: 18.8, c: { x: -6, z: -122.7 } }, beats: [{ at: 60, group: 'carvers' }, { at: 140, group: 'carvers2', after: 'carvers' }],
    // Up out of the mire on both sides and before the larder, and over the wall he came by.
    mouths: [mouth(-21.4, 0.1, -120, -17.8, 3.4, false), mouth(-21.4, 0.1, -136.4, -17.8, 2.4, false), mouth(9.4, 0.1, -117.6, 6, 2.6, false), mouth(-13, 0.1, -142.4, -13, 3, true, -139), mouth(1.5, 0.1, -142.4, 1.5, 3, true, -139), mouth(4, 10.4, -103, 3, 4, true, -110)],
    things: [Y('barrel', -12.4, -117.4), Y('barrel', -13.2, -118.2, 1), Y('rack', 6.6, -122.4, 1.57), Y('cart', -1, -126.6, 0.5), Y('stake', -18.6, -123.6), Y('barrel', 5.4, -138.4), Y('barrel', 6.2, -137.6, 2)] },
  id: 'gluttony', title: 'The Cold Rain', canto: 'Canto VI', mood: RAIN, spawn: at(0, 12, 10), yaw: 0, killY: -62,
  views: [{ id: 'burning', zone: zone(G.flue.x, G.flue.y + 1, G.flue.z, 5, 3, 6), at: at(-8, 0.5, -122), after: 'damper-wide' }],
  winds: [
    { zone: zone(0, 0, r1.z, 40, 24, r1.d), dir: at(0, 0, -1), strength: 13, period: 60, on: 60, phase: 0 },
  ],
  leaps: [{ zone: zone(H.ringer.x, H.ringer.y + 1, H.ringer.z, 4.5, 3, 4.5), to: at(-20, 1.6, -98.4) }, { zone: zone(G.chimney.x - 1.5, 27, G.chimney.z, 4.5, 3, 7.1), to: at(4.6, 0.5, -117) }, { zone: zone(0, 26, -276.1, 9.4, 3, 4.4), to: at(0, -6, c.z + 21) }, { zone: zone(0, 0, G.lip.z - 2, 18, 3, 3.4), to: G.descent }],
  strikes: [
    { id: 'hail', every: 3.4, warn: 1.15, radius: 1.9, damage: 14, zone: zone(1.9, 6, -82.5, 35.2, 26, 41) },   // the first ten metres of mire are only mire
    { id: 'perch', every: 2.2, warn: 0.9, radius: 2.2, damage: 18, zone: zone(-6, 5, -127, 28, 6, 27) },   // no standing out of reach on the ovens while the yard fights
  ],
  enemies: [
    { ...shadow('y1', -6, 0.5, -114.3, 'yard'), yaw: 0 },
    cur('d1', 12.5, 0, -50.5, 'dogs'), cur('d2', 19, 0, -50, 'dogs'), cur('d3', 23, 0, -52, 'dogs'),
    foe('h1', 'hound', 33.4, 2.6, -95, 'race', true),
    foe('y3', 'hound', -14, 0.5, -136, 'yard2', true),
    ...Array.from({ length: FEAST.many }, (_, i): EnemySpawn => ({ id: `s${i}`, kind: 'umbra', p: at(-17 + (i % 10) * 2.4, 0.5, i % 20 < 10 ? -117.6 : -138.6), yaw: 0, group: 'starved', dormant: true, rank: 'common' })),
    { id: 'k1', kind: 'brute', p: at(-6, 0.5, -138.6), yaw: Math.PI, group: 'carvers', dormant: true }, { id: 'k2', kind: 'brute', p: at(-15, 0.5, -138), yaw: Math.PI, group: 'carvers2', dormant: true },
    // The larder's floor is theirs: only who falls from the rafters meets them.
    cur('d4', -12, 0, -150, 'drowned'), cur('d5', 4, 0, -156, 'drowned'), cur('d6', -14, 0, -186, 'drowned'), cur('d7', 3, 0, -190, 'drowned'),
    { id: 'l1', kind: 'brute', p: at(-11.6, L.y, -168.8), yaw: 0, group: 'larder' },
    { ...foe('a1', 'archer', 1, 25, -272.6, 'tier', true) }, foe('c1', 'hound', 9, Y2, -267, 'chaff', true), foe('c2', 'hound', 12, Y3, -262, 'crop', true), foe('c3', 'hound', 6, Y3, -266, 'crop', true),
    shadow('t1', -4, -5, T0 - 62, 'sluice'), cur('t2', 4, -5, T0 - 62, 'sluice', false), cur('t3', 6.5, -5, T0 - 65, 'sluice', false),
    foe('r1', 'hound', G.rafts.b.x, G.rafts.b.y, G.rafts.b.z - 3, 'raft', true),
    // He eats the fallen, swells and bursts; so he is not left alone with them.
    { id: 'b1', kind: 'brute', breed: 'gorged', p: at(-3, -9, G.lip.z + 4), yaw: 0, group: 'lip' }, { ...shadow('b2', -1.6, -9, G.lip.z + 25, 'lip'), yaw: 0 }, { ...shadow('b3', 4, -9, G.lip.z + 16, 'lip'), yaw: 0 },
  ],
  guardians: [{ kind: 'cerberus', id: 'cerberus', wake: 'gluttony-earth', p: at(c.x, c.y, c.z + G.beast), yaw: Math.PI, arena: zone(c.x, c.y + 2, c.z + 2.75, W * 2, 6, 50.5), earth: G.earth.map(([x, z]) => at(c.x + x, c.y, c.z + z)) }],
  triggers: [
    { id: 'wake', actions: [{ do: 'cutscene', id: 'gluttony-wake' }, { do: 'objective', text: 'Go down into the rain' }] },
    { id: 'wake-after', after: 'gluttony-wake', delay: 5, actions: [{ do: 'talk', id: 'gluttony-hail' }] },
    { id: 'edge', zone: zone(0, 5.6, -42, 8, 3, 5), actions: [{ do: 'checkpoint' }] },
    { id: 'wade', zone: zone(0, 1.5, -48, 40, 3.4, 7), actions: [{ do: 'hint', text: 'The mire slows you. Stand still in it and it closes over you.' }, { do: 'objective', text: 'Three blocks hang in the far corner, by the hearth. Loose their chains' }] },
    { id: 'dogs', zone: zone(16.5, 1, -56, 9, 3, 9), actions: [{ do: 'spawn', group: 'dogs' }] },
    { id: 'drowned', zone: zone(0, 1, -172, F.half * 2, 3, 57), actions: [{ do: 'spawn', group: 'drowned' }] },
    { id: 'hail-on', zone: zone(0, 3, -61, 72, 8, 14), actions: [{ do: 'strikes', id: 'hail', on: true }, { do: 'hint', text: 'Hail falls where you are. Be somewhere else.' }] },
    { id: 'wall', zone: zone(0, 10.4, -104, 70, 8.6, 4.4), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Through the kitchens. The damper on the great oven drives the hooks' }, { do: 'hint', text: 'A shadow below, by the beam, with its back to you. Fall on it.' }, { do: 'strikes', id: 'hail', on: false }] },
    { id: 'race-in', zone: zone(27.5, 1.5, -58.5, 15, 3, 3.4), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Casks come down the wine. Stand behind a pillar and they pass you by.' }] },
    { id: 'race-dog', zone: zone(27.5, 3.6, -94.4, 15, 2.4, 4.4), actions: [{ do: 'spawn', group: 'race' }] },
    { id: 'hearth', zone: zone(H.wheel.x + 9, 3.2, H.wheel.z, 5, 2.4, 3.4), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'The spit still turns, with nothing on it. Ride it up.' }] },
    ...(['race', 'rings', 'wheel'] as const).map((id, i): Trigger => ({ id: `lever-${id}`, zone: zone(H.levers[id].x, H.levers[id].y + 1, H.levers[id].z, 3.4, 2.6, 3.4), interact: 'Loose the chain', actions: [{ do: 'switch', id: `block-drop-${i}`, on: true }, { do: 'checkpoint' }, { do: 'objective', text: 'Loose the three chains, then climb the blocks in the corner by the hearth' }, { do: 'hint', text: 'The chain runs free.' }] })),
    { id: 'table', zone: zone(H.high.x, H.high.y + 1, H.high.z, 3.4, 2.4, 6), interact: 'Look at what is laid', actions: [{ do: 'cutscene', id: 'gluttony-table' }] },
    { id: 'ate', after: 'gluttony-table', chose: { scene: 'gluttony-table', option: 'eat' }, actions: [{ do: 'heal' }, { do: 'switch', id: 'glut', on: true }, { do: 'verb', verb: 'sprint', on: false }, { do: 'hint', text: 'It weighs, and you cannot run. Iron would sink under you now.' }, { do: 'checkpoint' }] },
    { id: 'left', after: 'gluttony-table', chose: { scene: 'gluttony-table', option: 'leave' }, actions: [{ do: 'checkpoint' }] },
    { id: 'weigh', after: 'ate', zone: zone(H.pan.x, H.pan.y + 1, H.pan.z, 3, 2.4, 3), actions: [{ do: 'switch', id: 'pan-sink', on: true }, { do: 'switch', id: 'block-drop-1', on: true }, { do: 'checkpoint' }, { do: 'hint', text: 'The pan goes down. Water would wash the weight out of your legs.' }] },
    { id: 'spout', after: 'ate', zone: zone(H.spout.x, H.spout.y + 1, H.spout.z, 2.8, 2.6, 2.8), interact: 'Stand under the spout', actions: [{ do: 'verb', verb: 'sprint', on: true }, { do: 'hint', text: 'You can run. But what you ate is in you, and the mire knows it.' }] },
    { id: 'yard-more', cleared: 'yard', actions: [{ do: 'spawn', group: 'yard2' }, { do: 'hint', text: 'Hail lies in heaps here. Hold {hand} beside one to take it up. Let go to throw it.' }] },
    { id: 'yard-done', cleared: 'yard2', actions: [{ do: 'heal' }, { do: 'checkpoint' }] },
    { id: 'damper', zone: zone(G.damper.x, G.damper.y + 1, G.damper.z, 4, 2.6, 4), interact: 'Open the damper', actions: [{ do: 'switch', id: 'oven-a', on: true }, { do: 'switch', id: 'oven-b', on: true }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'hint', text: 'The ovens wake, one and then the other. Whatever stands before them burns.' }] },
    { id: 'feast', after: 'damper', delay: 6, actions: [{ do: 'strikes', id: 'perch', on: true }, { do: 'objective', text: 'The second damper has stuck. Hold the yard until the heat frees it' }, { do: 'hint', text: 'They have smelled the fat. Go down among them.' }] },
    { id: 'feast-mud', slain: 40, after: 'feast', actions: [{ do: 'switch', id: 'yard-mud', on: true }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'hint', text: 'The mire is coming over the stones. It holds them longer than you. Where an oven breathes on it, it sets, and they are held fast.' }] },
    { id: 'feast-more', slain: 130, after: 'feast-mud', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'The iron is nearly hot enough. Stand' }] },
    { id: 'feast-hot', slain: 240, cleared: 'carvers2', after: 'feast-more', actions: [{ do: 'switch', id: 'oven-a', on: false }, { do: 'switch', id: 'oven-b', on: false }, { do: 'strikes', id: 'perch', on: false }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Climb the other oven and throw its damper wide' }, { do: 'hint', text: 'Leave them. Get up on the oven, above the yard.' }] },
    { id: 'damper-wide', after: 'feast-hot', zone: zone(G.flue.x, G.flue.y + 1, G.flue.z, 3.6, 2.6, 4.4), interact: 'Throw the damper wide', actions: [{ do: 'switch', id: 'oven-wide', on: true }, ...[0, 1, 2, 3, 4, 5].map(i => ({ do: 'switch' as const, id: `rail-${i}`, on: true }))] },
    { id: 'feast-over', after: 'damper-wide', delay: 2, actions: [{ do: 'cutscene', id: 'gluttony-rends' }] },
    { id: 'feast-done', after: 'gluttony-rends', actions: [{ do: 'switch', id: 'oven-wide', on: false }, { do: 'switch', id: 'yard-mud', on: false }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'hint', text: 'The draught turns the hooks. Cross behind the flame.' }, { do: 'objective', text: 'Ride the hooks through the larder' }] },
    { id: 'secret', zone: zone(G.chimney.x, 27, G.chimney.z, 6, 3, 6), actions: [{ do: 'cutscene', id: 'gluttony-shelter' }] },
    { id: 'larder', zone: zone(-6, 9, -141, 4, 3, 4), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'The hooks pass over the carver, who never looks up. Fall on him, or stay on and let him work.' }] },
    { id: 'larder-in', zone: zone(L.x, L.y + 1, L.z, 19, 2.6, 12), actions: [{ do: 'switch', id: 'ladder', on: true }, { do: 'switch', id: 'ladder-end', on: true }] },
    { id: 'larder-done', cleared: 'larder', actions: [{ do: 'heal' }, { do: 'checkpoint' }] },
    { id: 'dam', zone: zone(-6.6, 14.8, -198, 4, 3, 6), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'The dam behind you is groaning. When you drop, do not stop.' }] },
    { id: 'rinsed', after: 'ate', zone: zone(-6.6, 14.8, -198, 4, 3, 6), actions: [{ do: 'verb', verb: 'sprint', on: true }, { do: 'hint', text: 'The rain has washed the weight from your legs. The dam behind you is groaning: run.' }] },
    { id: 'aqueduct', zone: zone(0, 5, -207.4, F.half * 2, 13, 6.2), actions: [{ do: 'switch', id: 'flood', on: true }, { do: 'objective', text: 'Run' }, { do: 'hint', text: 'The dam has gone. It is coming down the aqueduct behind you.' }] },
    { id: 'aqueduct-half', after: 'aqueduct', zone: zone(aq[5][0], aq[5][1] + 1, aq[5][2], 5, 2.4, 3.4), actions: [{ do: 'checkpoint' }] },
    { id: 'granary', after: 'flood', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Find the way up through the mill' }, { do: 'hint', text: 'The filth breaks on the granary, and sinks back. The stone in here has not stopped. Get on it, not under it.' }] },
    { id: 'silo', zone: zone(P.x, 9, P.z, 15.6, 4, 13.4), actions: [{ do: 'objective', text: 'Three gates hold back the grain. Open them, and let it lift you' }, { do: 'hint', text: 'Grain gives like water. Keep moving on it.' }] },
    ...P.gates.flatMap((p, i): Trigger[] => [
      { id: `gate-${i + 1}`, zone: zone(p.x, p.y + 1, p.z, 3.6, 2.6, 3.6), interact: 'Open the gate', actions: [{ do: 'switch', id: `grain-${i + 1}`, on: true }, { do: 'switch', id: `grain-${i + 1}-rise`, on: true }, { do: 'switch', id: `sift-${i + 1}`, on: true }, { do: 'checkpoint' }, { do: 'hint', text: ['It pours. Wait, and the floor will come to you.', 'Higher. Something up there has seen you.', 'The last of it. It was not only grain in there.'][i] }] },
      { id: `poured-${i + 1}`, after: `gate-${i + 1}`, delay: (P.levels[i + 1] - P.levels[i] + 0.1) / 1.8 + 0.1, actions: [...(i === 1 ? [{ do: 'spawn' as const, group: 'tier' }, { do: 'spawn' as const, group: 'chaff' }] : i === 2 ? [{ do: 'spawn' as const, group: 'crop' }, { do: 'objective' as const, text: 'Quiet the hounds that were in the grain' }] : []), { do: 'hint', text: ['Across, to the gate in the east wall.', 'The posts will stop an arrow. The grain will not wait while you hide.', 'They were buried here with what they guarded.'][i] }] },
    ]),
    { id: 'bars', after: 'poured-3', cleared: 'crop', actions: [{ do: 'switch', id: 'sift-3', on: false }, { do: 'switch', id: 'crown-lift', on: true }, { do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Climb out. Something below is barking' }, { do: 'hint', text: 'The bars go up. Out over the edge.' }] },
    ...[2, 3].map((i): Trigger => ({ id: `shut-out-${i}`, after: `gate-${i}`, zone: zone(-8.4, 12, -266.8, 15, 8, 19), actions: [{ do: 'dive', to: at(3, P.levels[i], -266) }] })),   // the grain has closed the only door behind you: never leave anyone on the wrong side of it
    { id: 'crown', cleared: 'crop', zone: zone(0, 26, -276.1, 9.4, 3, 4.4), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'gluttony-cerberus' }, { do: 'objective', text: 'Leap' }] },
    { id: 'nave', zone: zone(0, -4.5, c.z - 4.5, W * 2, 4, D * 2 - 9), actions: [{ do: 'switch', id: 'glut', on: false }, { do: 'checkpoint' }, { do: 'cutscene', id: 'gluttony-earth' }] },
    { id: 'earth', after: 'cerberus.awake', delay: 4, actions: [{ do: 'hint', text: 'Heaps of earth lie about the floor. Fill your fists, and throw it down a throat when he has bitten and missed.' }] },
    { id: 'fed-1', after: 'cerberus.fed1', actions: [{ do: 'heal' }, { do: 'objective', text: 'One throat is quiet. Two still hunt you' }] },
    { id: 'fed-2', after: 'cerberus.fed2', actions: [{ do: 'heal' }, { do: 'objective', text: 'The last has learned. Climb him' }] },
    { id: 'quiet', after: 'cerberus.won', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'switch', id: 'grate-lift', on: true }, { do: 'objective', text: 'Leave him to his food. The grate in the apse is lifting' }] },
    { id: 'over', after: 'cerberus.won', zone: zone(0, 7, c.z - D - 1, W * 2, 3, 3), actions: [{ do: 'cutscene', id: 'gluttony-quiet' }, { do: 'checkpoint' }] },
    { id: 'shades', zone: zone(0, 2, S.near - 6, 60, 5, 12), actions: [{ do: 'checkpoint' }, { do: 'objective', text: '' }] },
    { id: 'ciacco', after: 'shades', zone: zone(0, 2, G.ciacco.z + 5, 68, 5, 6), actions: [{ do: 'cutscene', id: 'gluttony-ciacco' }] },
    { id: 'bows', after: 'gluttony-ciacco', actions: [{ do: 'cutscene', id: 'gluttony-wakes-no-more' }, { do: 'checkpoint' }] },
    { id: 'bows-after', after: 'gluttony-wakes-no-more', delay: 2, actions: [{ do: 'talk', id: 'gluttony-trumpet' }] },
    { id: 'trumpet', after: 'gluttony-wakes-no-more', zone: zone(0, 2, G.trumpet.z + 3, 68, 5, 6), actions: [{ do: 'talk', id: 'gluttony-science' }, { do: 'checkpoint' }, { do: 'objective', text: 'Find the way down' }] },
    { id: 'torrent', after: 'trumpet', zone: zone(0, 2, S.far + 5, 68, 5, 6), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'It ran against you. Now it runs with you. Leap with it.' }] },
    { id: 'sluice', zone: zone(0, -4, T0 - 54, 20, 3, 8), actions: [{ do: 'checkpoint' }] },
    { id: 'sluice-done', cleared: 'sluice', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Take the table that floats' }] },
    { id: 'raft', zone: zone(G.rafts.a.x, G.rafts.a.y + 1, G.rafts.a.z, 5, 2.4, 9), actions: [{ do: 'switch', id: 'raft-a-run', on: true }, { do: 'hint', text: 'It will not hold past the sill. Leap to the other when they draw level.' }] },
    { id: 'raft-go', after: 'raft', delay: 5.2, actions: [{ do: 'switch', id: 'raft-b-run', on: true }, { do: 'spawn', group: 'raft' }] },
    { id: 'raft-lost', zone: zone(0, -10.4, (T0 - 72 + G.lip.z + 31) / 2, 34, 5, T0 - 72 - G.lip.z - 31), actions: [{ do: 'hurt', damage: 999 }] },
    { id: 'clinging', zone: zone(G.clinging.x, G.clinging.y + 1, G.clinging.z, 6, 2.4, 7), actions: [{ do: 'cutscene', id: 'gluttony-like-sin' }] },
    { id: 'let-go', after: 'gluttony-like-sin', actions: [{ do: 'dive', to: at(3, -9, G.lip.z + 17) }] },
    { id: 'raft-end', zone: zone(G.rafts.b.x + 2.6, G.rafts.b.y + 0.4, G.lip.z + 31, 6, 3, 8), actions: [{ do: 'hint', text: 'This one eats the fallen. When he is full, get away from him.' }] },
    { id: 'lip', zone: zone(0, -8, G.lip.z + 20, 24, 3, 8), actions: [{ do: 'checkpoint' }] },
    { id: 'lip-done', cleared: 'lip', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Climb the sluice, and go over' }] },
    { id: 'plutus', zone: zone(0, G.descent.y + 1, G.descent.z - 4, 30, 3, 13), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'gluttony-descent' }] },
    { id: 'exit', zone: zone(0, G.descent.y + 1, G.descent.z - 15, 12, 3, 6), interact: 'Descend', actions: [{ do: 'next', level: 'avarice' }] },
  ],
});
k.prop('gluttony:world', 0, 0, 0);
