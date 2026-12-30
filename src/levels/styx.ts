import { v } from '../sim/math.ts';
import type { EnemyKind, EnemySpawn, Mood, RouteMode } from '../sim/types.ts';
import type { Prop, PropKind } from '../sim/horde/horde.ts';
import { at, Kit, level, zone } from './kit.ts';
import { HERE, stands } from './springs.ts';

/** The Styx (7.100 to 9.106). Ire is the level: rage above the water, sullenness beneath it, and at the gate of Dis
 *  an enemy no anger can beat. Water stands at y = 0. The road runs towards -Z.
 *
 *  Fire is the star, in the burning under the wall (7b): it pours from the seams, runs over the scum, and has to be outrun.
 *
 *  NEEDS, for the roll-out of real assets:
 *  fire that pours down a wall 20 m high, spreads over water along a front the simulation gives in metres, throws light on what it passes, and burns down;
 *  black water with scum that parts round a wading body, a hull and a sinking deck; flat drifts of reek that part too; heat that bends the view over the grate.
 *  Wreck kit, sodden oak: hull side 8 m with ribs, broken bow, sterncastle 12 by 8 m, deck 16 by 14 m that can tilt as one piece, hatch 3 m, windlass, fallen mast 26 m, rags of sail.
 *  Chain in links as long as a forearm, 12 m and 25 m, with a post to cut it from; signal cresset; stone pier 4 m, wet; round watch-tower 34 m with a climbable face.
 *  Phlegyas's boat, 18 by 9 m, with a stand and a low foredeck; his pole. Red-hot iron: plate wall 14 m with glowing joints, tower 5 to 7 m square with rungs, furnace grate 12 by 17 m, gate leaves 5 by 16 m.
 *  Bodies: wrathful shade tearing another, 3 poses; sullen shade upright in mire; a singer sunk to the chest; Furies 3 m, faces hidden; the messenger, back and hands only.
 *
 *  Every solid is drawn by `src/render/props/styx/world.ts` from the kind in its id ("stone:12"), so it is hidden here. */
export type Kind = 'rock' | 'mud' | 'stone' | 'wood' | 'iron' | 'wall' | 'boat' | 'door' | 'ghost' | 'bars' | 'hulk' | 'rise';
/** Underfoot, for the sound of steps. */
const SKIN: Record<Kind, string> = { rock: 'rock', mud: 'earth', stone: 'masonry', wood: 'bark', iron: 'iron', wall: 'iron', boat: 'bark', door: 'iron', ghost: 'masonry', bars: 'iron', hulk: 'bark', rise: 'masonry' };
/** The far shore was laid out against the tower, then moved this many metres down the lake so that the boat has water to cross.
 *  Everything past the boat is written in the old numbers and shifted by `down`. The dressing and the story shift by it too. */
export const SEA = 150;
/** The gate stands this many metres further west than it was laid out, so that the road there runs under the wall. Same idea, on x. */
export const WEST = 100;
/** How far the boat has run when Filippo Argenti rises. */
export const MID = 50;
/** The massed fight before the gate. `many`: how many stand on the list; there is no end to them. `dead`: how many he has killed when the Furies rise. `host`: how many are there when the one from Heaven comes. */
export const THRONG = { many: 150, start: 26, most: 54, grow: 5, dead: 520, host: 54 } as const;
const k = new Kit(); let n = 0, down = 0, west = 0;
/** Block described by its top, as in Kit.slab. */
const put = (kind: Kind, x: number, top: number, z: number, w: number, d: number, h: number, climb = false) => k.slab(x - west, top, z - down, w, d, h, { id: `${kind}:${n++}`, skin: SKIN[kind], hidden: true, climb });
const go = (mode: RouteMode, x: number, y: number, z: number, r?: number) => k.go(mode, x - west, y, z - down, r), far = (x: number, y: number, z: number, w: number, h: number, d: number) => zone(x, y, z - SEA, w, h, d), gate = (x: number, y: number, z: number, w: number, h: number, d: number) => far(x - WEST, y, z, w, h, d);
const enemies: EnemySpawn[] = [];
const foe = (group: string, x: number, y: number, z: number, o: { kind?: EnemyKind; yaw?: number; dormant?: boolean; patrol?: [number, number][]; /** One of the many: falls to one, two or three blows. They come in packs; whoever is met alone stands and guards. */ many?: boolean; breed?: EnemySpawn['breed'] } = {}) =>
  enemies.push({ id: `${group}${enemies.length}`, kind: o.kind ?? 'umbra', p: v(x - west, y, z - down), yaw: o.yaw ?? Math.PI, group, dormant: o.dormant, rank: o.many ? 'common' : undefined, breed: o.breed, patrol: o.patrol?.map(([a, b]) => v(a - west, y, b - down)) });

/** Places the story and the dressing need to agree on. */
export const PLACE = {
  brow: v(4, 38, -8), landing: v(4, 0.6, -30), hold: v(30, -5.2, -119), crown: v(12, 34, -206), boat: v(12, 1.2, -236),
  quay: v(12, 1, -260 - SEA), gate: v(-84 - WEST, 3, -322 - SEA), virgil: v(-92 - WEST, 3, -262 - SEA), throne: v(-5, 27, -99), bow: v(121.5, 4.4, -157.5), wallZ: -322 - SEA,
} as const;

// --- 1. The gully of the boiling fount (7.100–108): high, no enemies, straight down ------------------------------
put('rock', 0, 42, 52, 14, 24, 30);
put('rock', 0, 43, 49, 12, 0.7, 1.5);
go('run', 0, 42, 46);
put('rock', 3, 40, 31, 8, 8, 34); go('run', 3, 40, 31);
put('rock', -4, 37, 20, 8, 7, 34); go('run', -4, 37, 20);
put('rock', 4, 35, 11, 3, 5, 34); go('run', 4, 35, 11);
put('rock', 4, 31, 1.5, 10, 11, 34); go('run', 4, 31, 0);
put('rock', 4, 38, -8, 9, 8, 42, true); go('climb', 4, 38, -7);
go('leap', 4, 0.6, -30);                                               // first leap of faith, into the fen

// --- 2. The fen: rage above the water -----------------------------------------------------------------------------
put('mud', 4, 0.6, -32, 14, 14, 4);
go('run', 6, 0.6, -36);
put('stone', 10, 0.8, -45, 5, 6, 5); go('run', 10, 0.8, -45);
put('stone', 18, 0.8, -51, 6, 6, 5); go('run', 18, 0.8, -51);
put('wood', 30, 1.7, -54, 14, 10, 5); go('run', 26, 1.7, -54);          // wreck A: the lesson
put('wood', 29, 2.5, -57.4, 3, 1, 0.8);
foe('a', 33, 1.7, -53, { yaw: Math.PI / 2 });                             // one alone: the parry is the lesson
for (const [x, z] of [[24.6, -56.6], [26.6, -52], [29.4, -54.6]]) foe('a2', x, 1.7, z, { yaw: Math.PI / 2, dormant: true, breed: 'tearer' });   // then those who were tearing each other in the bilge (7.112-114)
go('fight', 33, 1.7, -54);
put('wood', 40, 6.7, -54, 6, 10, 11, true); go('climb', 40, 6.7, -54);
put('wood', 41, 6.2, -66, 1.6, 10, 0.9); go('run', 41, 6.2, -63); go('run', 41, 6.2, -70);
put('stone', 38, 5.6, -78, 5, 5, 11, true); go('run', 38, 5.6, -78);
put('mud', 30, 0.8, -88, 16, 14, 4);                                     // islet B: a shadow walks below the pillar
foe('b0', 36.6, 0.8, -82.4, { yaw: Math.PI / 2, patrol: [[37, -82.4], [31, -82.4]] }); foe('b', 26, 0.8, -92, { yaw: 0 });
go('run', 34, 0.8, -84.5); go('fight', 30, 0.8, -89);
// The secret: a drowned king on a leaning spire. Off the road, higher and harder than anything near it.
put('stone', 17, 1.6, -88, 2, 2, 5); put('stone', 11, 2.4, -89, 2, 2, 5);
put('stone', 3, 12, -88, 5, 5, 17, true); put('stone', -4.5, 13, -90, 2.2, 2.6, 18);
put('stone', -5, 27, -98, 5, 6, 32, true);

// --- 3. The drowned hull: sullenness beneath the water. No enemies; the quiet is the point -------------------------
put('wood', 30, 1.6, -100, 14, 4, 11);
put('wood', 23.5, 5.6, -117.5, 1, 31, 15); put('wood', 36.5, 5.6, -117.5, 1, 31, 15);   // too high to walk round: the road goes under
put('wood', 30, -1.8, -104.5, 12, 5, 5); put('wood', 30, -5.2, -120, 12, 26, 1.5);
put('wood', 30, 1.6, -119, 12, 12, 0.4);
put('wood', 27, -4.2, -112, 6, 0.8, 1); put('wood', 33.4, -4.2, -127, 5, 0.8, 1);
go('run', 30, 1.6, -100); go('run', 30, -1.8, -105); go('run', 31.5, -5.2, -110); go('run', 30, -5.2, -119); go('run', 29, -5.2, -129);
put('wood', 30, 4, -136, 14, 6, 14, true); go('climb', 30, 4, -136);
k.mire(zone(30, -4.4, -119.8, 12, 3, 22.4), { id: 'reek' });                // the fault itself: whoever stands still goes under
for (const [x, z] of [[32, -115.4], [28, -121], [31.5, -124]]) foe('sullen', x, -5.2, z, { breed: 'sullen' });   // "beneath the water people are who sigh" (7.118): only bubbles, until he stops. Nothing waits for them

// --- 4. The island of the tearing: the first real test -------------------------------------------------------------
put('mud', 30, 0.8, -152, 24, 18, 4); put('mud', 30, 0.8, -141.3, 13, 4.4, 4);
put('stone', 36, 1.8, -150, 5, 0.8, 1); put('stone', 25, 4.2, -157, 3, 3, 4, true); put('stone', 23, 1.7, -148, 0.8, 4, 1);
foe('c0', 33, 0.8, -142, { yaw: Math.PI / 2, patrol: [[35, -142], [25, -142]] });         // under the stern: a second chance to fall on someone
foe('c', 29, 0.8, -155);
foe('c2', 31, 0.8, -158, { kind: 'brute', dormant: true });
go('run', 30, 0.8, -147); go('fight', 30, 0.8, -153);

// --- 4b. The fleet: "a great arc 'twixt the dry bank and the swamp" (7.128). One open harbour, solved in any order -------
// Three chains hold the road to the tower under water. Each hangs on a different fight: wading, on a ship going down, on a mast.
// High road: over the spars, quick and dry. Low road: through the mire, slow, and out of the archer's line behind the hatches.
put('wood', 51, 1.7, -152, 10, 8, 5); go('run', 51, 1.7, -152);
put('wood', 60, 12, -153, 2.4, 2.4, 17, true); put('wood', 69, 11.6, -154, 10, 1.4, 0.9); put('wood', 79.5, 12.4, -156, 3, 3, 17); put('stone', 86, 9, -162, 4, 4, 14, true);   // the spars
put('wood', 60.5, 0.5, -160.5, 5, 5, 3); go('run', 60.5, 0.5, -160.5);
// I. The drowned deck: waist deep. Whoever stands still to fight goes under; the hatches are dry, and small.
const DEEP = -0.8; put('wood', 77, DEEP, -170, 22, 14, 3); for (const [x, z] of [[74.5, -166.8], [80.5, -173.6]]) { put('wood', x, -0.36, z, 4.6, 4.6, 0.6); put('wood', x, 0.08, z, 3, 3, 0.6); }
for (const z of [-163.2, -176.8]) put('wood', 77, 0.25, z, 22, 0.4, 2); for (const x of [66.2, 87.8]) put('wood', x, 0.25, -170, 0.4, 13.2, 2);   // her bulwarks stand out of the water, so the edge can be seen
put('wood', 68.5, 3.4, -174, 5, 6, 7, true); put('wood', 86.8, 3.8, -169, 2.4, 2.4, 7, true);                                // her forecastle, with the first chain, and the stump of a mast to leap from
foe('ua', 68, 3.4, -174, { yaw: -Math.PI / 2, kind: 'archer' });
for (const [x, z] of [[79, -169], [77, -173], [83.5, -171]]) foe('u', x, DEEP, z, { yaw: Math.PI / 2, dormant: true, many: true });
for (const [x, z] of [[84.5, -165.5], [70, -168], [72, -175.4], [85.4, -174.6]]) foe('u2', x, DEEP, z, { yaw: Math.PI / 2, dormant: true, breed: 'tearer' });   // then the naked and the angry, out of the mud on every side
for (const [x, z] of [[75.5, -170.6], [82, -168.6]]) foe('sullen2', x, DEEP, z, { breed: 'sullen' });                      // and under them all, the ones who will not come up
k.mire(zone(86, -1.7, -172.5, 46, 2.9, 25), { id: 'marsh' });
go('run', 69, DEEP, -166); go('fight', 78, DEEP, -170.5); go('climb', 69.5, 3.4, -174); go('interact', 68, 3.4, -174); go('run', 76, DEEP, -171); go('climb', 86.8, 3.8, -169);
// II. The ship that goes down. Her deck is cut into strakes, each sinking its own distance in the same time, so she lists as she settles.
/** Seconds she takes to settle, and how far the deck has gone at `z` by then: she goes down by the head. */
export const LIST = { secs: 20, x: 99, z: -168, w: 16, d: 14, top: 4.5, drop: (z: number) => 6.1 - 2.6 * (-161.78 - z) / 12.44 } as const;
const list = (s: ReturnType<typeof put>, z: number) => k.mover(s, [at(0, 0, 0), at(0, -LIST.drop(z), 0)], { id: `list:${s.id}`, mode: 'once', speed: LIST.drop(z) / LIST.secs, ease: false, off: true });
const strakes = Array.from({ length: 9 }, (_, i) => { const z = -161 - (i + 0.5) * LIST.d / 9; return list(put('hulk', LIST.x, LIST.top, z, LIST.w, LIST.d / 9, 1), z); });
strakes.push(list(put('hulk', 104, 6.9, -171, 3, 4, 2.4), -171), list(put('hulk', 97.4, 12, -167, 0.5, 0.5, 7.4), -167));    // the block the archer stands on, and her mast
put('wood', 98, 8, -179, 12, 8, 13, true);                                 // her sterncastle has already found the bottom
foe('g', 100, 4.5, -167, { yaw: Math.PI / 2 }); foe('g0', 104, 6.9, -171, { yaw: Math.PI / 2, kind: 'archer' });
for (const [x, z] of [[102.2, -164], [99.8, -173], [105, -166.6]]) foe('g2', x, 4.5, z, { dormant: true, many: true });
const LATE = 15; for (const x of [94.5, 98, 101.5]) foe('g3', x, 8, -181.6, { dormant: true, many: true, yaw: 0 });   // over her taffrail, on the one part of her that will not move again
k.ride(strakes[6], 1); go('climb', 98, 8, -176.5); k.wait(98, 8, -177.2, 'list2'); go('fight', 98, 8, -179); go('interact', 98, 8, -179);
// III. The mast: three metres of footing over open water. No side to step to, so the parry is all there is.
/* Low enough under her stern that none of them steps up there and stands out of the fight. */ put('wood', 81.9, 7.1, -180, 20.2, 3, 0.9); for (const z of [-178.6, -181.4]) put('wood', 81, 7.7, z, 18.4, 0.25, 0.9); put('wood', 92.3, 9.2, -179, 0.5, 8, 1.2);   // her taffrail: whoever is thrown at it falls back into the fight or into the marsh
put('wood', 64, 6.6, -184, 12, 9, 11, true);
foe('m', 80, 7.1, -180, { yaw: -Math.PI / 2 });
for (const x of [73.2, 74.8, 87.6, 89.2]) foe(x < 80 ? 'm2' : 'm3', x, 7.1, -180, { dormant: true, many: true, yaw: x > 80 ? Math.PI / 2 : -Math.PI / 2 });         // then from both ends; the chain asks only for the two who stand between him and it
go('run', 93, 8, -180); go('fight', 81, 7.1, -180); go('climb', 69, 6.6, -181); go('interact', 62, 6.6, -185);
/** Where each chain is made fast, and the stone of the road it holds down. */
export const CHAINS = [{ id: 'chain1', post: v(67.4, 3.4, -174), stone: v(45, 1.9, -181) }, { id: 'chain2', post: v(98, 8, -181), stone: v(37, 1.6, -182) }, { id: 'chain3', post: v(60.6, 6.6, -186), stone: v(53, 2.8, -183) }] as const;
// Another secret: out along the broken stumps to the east, the bow of a ship that is only a bow, and one who sings in it.
for (const [x, y, z] of [[109, 6.8, -177], [114.6, 6.2, -171.5], [118.6, 6.8, -165]]) put('wood', x, y, z, 1.9, 1.9, 11);
put('wood', 121.5, 4.4, -157.5, 5, 6, 8);
const raised = CHAINS.map(({ stone: q }) => k.mover(put('rise', q.x, q.y, q.z, 4, 4, 6), [at(0, -q.y - 14, 0), at(0, 0, 0)], { mode: 'once', speed: 5, off: true }));
put('stone', 30.5, 1.4, -181, 4, 4, 6); for (const [x, y, z] of [[53, 2.8, -183], [45, 1.9, -181], [37, 1.6, -182], [30.5, 1.4, -181]]) go('run', x, y, z);

// --- 5. The tower of the two flames (8.1–6) ------------------------------------------------------------------------
put('mud', 12, 1.2, -181.5, 26, 7, 5); go('run', 12, 1.2, -181);
put('stone', 12, 10.2, -193, 20, 18, 15, true); go('climb', 12, 10.2, -186);
for (const z of [-187, -189]) foe('d', 6, 10.2, z, { many: true, yaw: -Math.PI / 2 }); foe('d', 18, 10.2, -188, { yaw: Math.PI / 2 });
go('fight', 12, 10.2, -188);
put('stone', 12, 21, -196, 8, 8, 11, true); go('climb', 12, 21, -195);
put('stone', 22.5, 20.5, -196, 4, 4, 26, true); go('run', 22.5, 20.5, -196);
put('stone', 22.25, 27, -205.5, 6.5, 11, 32, true); go('climb', 22.5, 27, -205);
put('stone', 12, 34, -205.5, 14, 11, 39, true); go('climb', 15, 34, -206);
for (const [x, z] of [[8, -204], [6.6, -206], [9.4, -202.4]]) foe('d2', x, 34, z, { yaw: -Math.PI / 2, many: true });
foe('d2', 10, 34, -208, { kind: 'brute', yaw: -Math.PI / 2 });
for (const x of [7.75, 16.25]) put('stone', x, 34.9, -211, 5.5, 0.9, 40); put('stone', 12, 34, -213, 3, 4, 38);   // parapet, and the spur you leap from
go('fight', 12, 34, -206); go('run', 12, 34, -211.5);
go('leap', 12, 1.2, -233);                                              // onto Phlegyas's boat

// --- 6. The boat (8.13–81) -----------------------------------------------------------------------------------------
const aboard = k.solids.length;
put('boat', 12, 1.2, -236, 9, 18, 2.2);
put('boat', 7.3, 1.95, -236, 0.5, 18, 2); put('boat', 16.7, 1.95, -236, 0.5, 18, 2); put('boat', 12, 1.55, -227, 9.8, 0.7, 2);   // low enough that a hound can reach whoever stands on them
put('boat', 12, 1.9, -224.8, 9.8, 3.7, 3); put('boat', 12, 1.9, -246.4, 7.2, 2.8, 3); put('boat', 12, 1.55, -244.7, 7.2, 0.7, 2);   // Phlegyas's stand, the foredeck and its step
for (const x of [7.9, 16.1]) put('boat', x, 1.95, -246, 1, 2, 2);                                     // the bows close in
/** Her course, as offsets from the tower: she stops for Argenti, swings east round a wreck to a chain that shuts the channel, runs on
 *  without Dante once it is let go, lies off for him to leap back in, and swings home to the quay. Then Phlegyas shoves off: he waits for nobody. */
export const COURSE = [at(0, 0, 0), at(0, 0, -MID), at(8, 0, -88), at(8, 0, -122), at(0, 0, -SEA - 3.5), at(0, 0, -SEA + 22)];
const PULL = 5.5, REST = 1.2;
const hull = k.solids.slice(aboard).map(s => k.mover(s, COURSE, { id: `run:${s.id}`, mode: 'once', speed: PULL, pause: REST, off: true })), run = (on: boolean) => hull.map(m => ({ do: 'switch' as const, id: m.id, on }));
/** Seconds from the middle of one rest to the middle of the next, so that she can be switched off lying still. */
const pull = (leg: number) => REST + Math.hypot(COURSE[leg].x - COURSE[leg - 1].x, COURSE[leg].z - COURSE[leg - 1].z) / PULL, TO_MID = pull(1) + REST / 2;
down = MID;
for (const [x, z] of [[9.4, -242], [14.6, -242]]) foe('e', x, 1.2, z, { dormant: true, kind: 'hound' });      // "Away there with the other dogs!" (8.42)
k.ride(hull[0], 1); k.ride(hull[0], 2);
// The chain across the channel. He has to leave the boat for it, and she does not wait where he left her.
down = 0;
put('wood', 8, 2.3, -335, 10, 20, 7); put('wood', 5, 4.7, -338, 3.4, 3.4, 3); put('wood', 31, 5, -341, 8, 9, 12); put('wood', 12.8, 3.2, -336.5, 0.4, 7, 1.2);   // a bulwark by the windlass, so that a dodge there is not a drowning
foe('e3', 8.7, 2.3, -338.4, { kind: 'brute', yaw: 0 });   // at the windlass with his back turned: whoever climbs the cabin can fall on him
foe('e3a', 5, 4.7, -338, { kind: 'archer', yaw: -Math.PI / 2, dormant: true });   // he rises once Dante is across, never while he is in the air
put('wood', 8, 2.3, -345.5, 2.2, 9, 0.9); put('wood', 7.3, 2.9, -355, 7.8, 10, 6); put('wood', 7, 3.8, -352, 3.4, 0.7, 1);   // a fallen yard, and the last of the wreck, level with where she lies off
for (const x of [5.4, 9.6]) foe('e4', x, 2.3, -327, { dormant: true, kind: 'hound' });
go('fight', 9, 2.3, -333); go('interact', 10, 2.3, -339.4); go('run', 8, 2.3, -347); go('run', 9, 2.9, -356);
down = 122; for (const [x, z] of [[17.5, -229.5], [22.5, -230], [20, -229.5]]) foe('e2', x, 1.2, z, { dormant: true, many: true });      // over the stern, and they ride with you
k.ride(hull[0], 4);
down = SEA; go('run', 12, 1, -259.5);              // an ordinary jump from her prow: a leap of faith is always a fall, and marked

// --- 7. The outworks (8.76–81): "not without making first a circuit wide" ------------------------------------------
put('iron', 12, 1, -262, 20, 12, 6); go('run', 4, 1, -264);
put('iron', -5, 1.6, -266, 4, 4, 7); go('run', -5, 1.6, -266);
put('iron', -13, 9, -268, 6, 6, 15, true); go('climb', -13, 9, -268);
put('iron', -24, 8.6, -268, 10, 1.6, 0.9); go('run', -21, 8.6, -268); go('run', -27, 8.6, -268);
put('iron', -35, 9.6, -270, 6, 6, 16); go('run', -35, 9.6, -270);
put('iron', -45, 19, -272, 7, 7, 26, true); go('climb', -45, 19, -272);
put('iron', -55, 15, -272, 5, 5, 22); go('run', -55, 15, -272);
// "The fire eternal That kindles them within makes them look red" (8.73–75): it breathes out through the seams, in time. Watch it once, then climb between.
k.jet(far(-9.4, 4.6, -268, 1.6, 2.2, 6), { id: 'breath1', rest: 2.4, warn: 0.9, on: 1.1, dps: 70 });
k.jet(far(-40.9, 12.4, -272, 1.6, 1.8, 7), { id: 'breath2', rest: 2.6, warn: 0.9, on: 1.1, dps: 70 }); k.jet(far(-40.9, 16, -272, 1.6, 1.8, 7), { id: 'breath3', rest: 2.6, warn: 0.9, on: 1.1, phase: 2.3, dps: 70 });
// The grate: a furnace lid, breathing one half at a time. The ground that is safe keeps changing sides, and they fight for it too.
put('iron', -65.5, 11, -270, 12, 17, 18, true); go('run', -61.5, 11, -270);
for (const z of [-261.75, -278.25]) put('iron', -65.5, 11.9, z, 12, 0.5, 1.4); for (const z of [-264.7, -275.3]) put('iron', -59.75, 11.9, z, 0.5, 5.4, 1.4);   // a kerb, so that a dodge is not a drowning
foe('v', -67, 11, -268); foe('v2', -69, 11, -264, { dormant: true }); foe('v2', -69, 11, -276, { dormant: true, kind: 'hound' });
for (const [i, z] of [[4, -265.8], [5, -274.2]]) k.jet(far(-65.5, 12, z, 11.4, 2, 7.6), { id: `breath${i}`, rest: 4.6, warn: 1.8, on: 1.2, phase: i === 4 ? 0 : 3.8, dps: 26 });
go('fight', -65.5, 11, -270); go('run', -70, 11, -269);
put('iron', -74, 6.8, -270.5, 5, 17, 14, true); go('run', -74, 6.8, -268);

// --- 7b. The burning (8.73–75): fire is the star. The wall opens seam by seam behind him, and the scum on the moat catches. -----
// One road, and halfway along it two: straight over the broken piers, or round by the lake, which is whole but longer.
put('iron', -82, 2, -276, 9, 12, 6); go('run', -82, 2, -276);
put('iron', -88, 1.6, -291, 13, 14, 6); go('leap', -84.5, 1.6, -286.5); go('run', -92, 1.6, -296);
put('iron', -103, 1.6, -299, 17, 9, 6); go('run', -109, 1.6, -299);
put('iron', -117, 1.4, -299, 5, 5, 6); go('leap', -117, 1.4, -299); put('iron', -125.5, 1.8, -300, 5, 5, 6); go('leap', -125.5, 1.8, -300);
put('iron', -109, 1.3, -292, 5, 6, 5); put('iron', -121, 0.9, -289, 26, 5, 5); put('iron', -133.5, 1.3, -292.5, 5, 6, 5);
put('iron', -141, 1.6, -299, 20, 9, 6); go('leap', -133.5, 1.6, -299); go('run', -148, 1.6, -297);
put('iron', -152.5, 1.9, -289, 8, 14, 6); go('run', -152.5, 1.9, -286);     // well short of the court before the gate: nobody leaps there from here
put('iron', -161.5, 2.2, -274, 10, 10, 6); go('run', -161.5, 2.2, -275);
put('iron', -171.25, 2.6, -273, 9.5, 10, 6); go('run', -171, 2.6, -272);
export const BURN = k.chase('burn', ([[-80, 2, -272], [-85, 1.6, -287], [-93, 1.6, -296], [-108, 1.6, -299], [-134, 1.6, -299], [-149, 1.6, -297], [-153, 1.9, -287], [-161, 2.2, -275], [-172, 2.6, -272]] as const).map(([x, y, z]) => at(x, y, z - SEA)), { kind: 'wall', speed: 5.3, lead: 17, slack: 22, width: 16 });

west = WEST;
put('iron', -85, 3, -268, 18, 18, 9);                                     // the outer yard
put('iron', -93.8, 3.8, -268, 0.4, 18, 1); put('iron', -85, 3.8, -259.2, 18, 0.4, 1); put('iron', -92, 3.8, -276.8, 4, 0.4, 1); put('iron', -76.2, 3.8, -262, 0.4, 6, 1);   // a kerb round the yard
put('iron', -89, 4, -271, 5, 0.8, 1); put('iron', -82, 6.4, -274.5, 3, 3, 4, true);
foe('f', -86, 3, -270, { yaw: -Math.PI / 2 }); for (const z of [-265, -267.4]) foe('f', -90, 3, z, { many: true, yaw: -Math.PI / 2 }); foe('fa', -82, 6.4, -274.5, { yaw: -Math.PI / 2, kind: 'archer' });
for (const [x, z] of [[-91, -266.4], [-90, -271.8], [-91.4, -269]]) foe('f2', x, 3, z, { dormant: true, many: true, yaw: -Math.PI / 2 }); foe('f3', -88, 3, -266, { dormant: true, kind: 'brute', yaw: -Math.PI / 2 });
go('run', -80, 3, -268); go('fight', -86, 3, -268);
put('iron', -86, 3, -282.5, 8, 11, 9); go('run', -86, 3, -282);

// --- 8. The gate of Dis (8.82–9.106) --------------------------------------------------------------------------------
put('iron', -84, 3, -305, 36, 34, 9); go('run', -86, 3, -291);
put('iron', -71, 9, -300, 3.5, 3.5, 6, true); put('iron', -97, 9, -308, 3.5, 3.5, 6, true);
put('iron', -79.5, 4, -299, 5, 0.9, 1); put('iron', -76, 4, -309, 0.9, 5, 1);
put('iron', -84, 3, -326, 10, 8, 9);
/* Rings over the court, a leap apart: he swings above the heads of the thousand, and comes down among them where he likes. */ for (const [x, z] of [[-91, -299], [-77, -299], [-77, -311], [-91, -311]] as const) k.ring(x - WEST, 11, z - SEA);
put('wall', -145.5, 48, -329, 113, 14, 60); put('wall', 83, 48, -329, 324, 14, 60);
put('wall', -84, 48, -329, 10, 14, 29); put('door', -84, 19, -325.4, 10, 2, 17);
// Iron holds the causeway until the yard is won. It comes up behind him when the siege begins, and goes down when the Furies have been seen: nobody waits it out beside Virgil.
k.slab(-86 - WEST, 9.5, -286.6 - SEA, 9.4, 0.5, 7.5, { id: 'bars:way', skin: 'iron', hidden: true });
// The thousand (8.82): over the galleries, out of the moat, and never fewer. What stands of them is in `THRONG`.
for (let i = 0; i < THRONG.many; i++) { const row = Math.floor(i / 10), rough = (k: number) => { const q = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return q - Math.floor(q) - 0.5; }, first = i < THRONG.start; enemies.push({ id: `t${i}`, kind: 'umbra', p: v(-184 + (first ? (i % 10 - 4.5) * 2.5 + rough(1) : 0), 3, -470 + (first ? row * 2.4 + rough(2) : 0)), yaw: Math.PI, group: 'throng', dormant: true, rank: 'common' }); }
foe('great1', -84, 3, -316, { kind: 'brute', dormant: true }); foe('great2', -96, 3, -316, { kind: 'brute', dormant: true }); foe('great2', -72, 3, -314, { kind: 'brute', dormant: true }); foe('great3', -90, 3, -315, { kind: 'brute', dormant: true }); foe('great3', -78, 3, -315, { kind: 'brute', dormant: true });
// The horned ones with great scourges, who drive the rest before them (18.35-36).
foe('drivers', -92, 3, -317, { kind: 'scourger', dormant: true }); foe('drivers', -76, 3, -317, { kind: 'scourger', dormant: true });
// Then it stops being a fight. After the Furies they never stop at all.
for (const [x, z] of [[-96, -319], [-91, -320], [-86, -320], [-82, -320], [-77, -320], [-72, -319]]) foe('w4', x, 3, z, { dormant: true, many: true });
k.siege('unending', 'w4', 3600, { every: 3.5, size: 2, max: 2 });
k.wait(-84 - WEST, 3, -302 - SEA, 'furies', 4);
go('run', -86, 3, -290.5); go('run', -86, 3, -282); go('run', -84.5, 3, -274); go('interact', -91, 3, -263.4);   // back to Virgil, under the fire
k.wait(-91 - WEST, 3, -263.4 - SEA, 'sent', 4);   // the one who is sent goes by, and Dante bows
go('run', -84.5, 3, -274); go('run', -86, 3, -282); go('run', -86, 3, -291); go('interact', -84, 3, -322.6);
down = 0; west = 0;

// Things drawn by the dressing that ought to stop a body: masts and the drowned king's throne.
for (const [x, y, z] of [[27, 1.7, -58], [53, 1.7, -155], [60, 6.6, -187.4]]) put('ghost', x, y + 5, z, 0.45, 0.45, 5.4);
put('ghost', -6, 30.8, -100.2, 1.6, 0.9, 3.8);

// --- dressing ------------------------------------------------------------------------------------------------------
k.prop('styx.world', 0, 0, 0);

const MOOD: Mood = { sky: 0x121114, fog: 0x141316, fogDensity: 0.0095, key: 0x9a9aa4, sun: 8.6, keyDir: v(-0.55, 0.8, 0.2), ambient: 0x757a8c, accent: 0x4a2a24, weather: 'none' };
/** The court before the gate, and where they come into it: down from the two galleries and the ledge over the gate, and up out of the moat on both sides. */
const T = (kind: PropKind, x: number, z: number, yaw = 0, size = 1): Prop => ({ kind, x: C.x + x, y: 3, z: C.z + z, yaw, size });
const C = { x: -84 - WEST, z: -305 - SEA }, X1 = { x: 1, z: 0 }, Z1 = { x: 0, z: 1 }, mouth = (x: number, y: number, z: number, tx: number, tz: number, wide: number, along: typeof X1) => ({ from: at(C.x + x, y, C.z + z), to: at(C.x + tx, 3, C.z + tz), wide, along });
const say = (text: string) => ({ do: 'hint' as const, text }), goal = (text: string) => ({ do: 'objective' as const, text }), save = { do: 'checkpoint' as const };
k.solids.push(...stands('styx')); k.prop('braziers:styx', 0, 0, 0);
export default level(k, {
  springs: HERE.styx,
  id: 'styx', title: 'The Styx and the Walls of Dis', canto: 'Cantos VII–IX', mood: MOOD, spawn: at(0, 42, 60), yaw: 0, killY: -12, enemies,
  turners: true, horde: { group: 'throng', start: THRONG.start, most: THRONG.most, grow: THRONG.grow, after: 'styx.refused', until: 'furies', endless: true, host: { after: 'styx.messenger', many: THRONG.host }, within: { x: 18, z: 17, c: C },
    /* What they have dragged out to bar the way. It stands from the first. */ beats: [{ at: 40, group: 'great1' }, { at: 130, group: 'great2' }, { at: 240, group: 'great3', after: 'great2' }, { at: 340, group: 'drivers', after: 'great3' }],
    things: [T('barricade', -9, 6, 0.5), T('barricade', 8.6, 7.4, -0.4), T('barricade', 3.6, -5.6, 0.1), T('stake', -4.4, -8.2), T('stake', -5.2, -7.4, 1), T('stake', 5.4, -8.8, 2), T('stake', 6.1, -8, 1), T('rack', -14.4, 5.2, Math.PI / 2), T('rack', 14.6, -1.4, -Math.PI / 2), T('barrel', 11.4, 11.2), T('barrel', 12.2, 10.5, 1, 1.08), T('barrel', -11.6, 12), T('barrel', -12.4, 11.3, 2), T('cart', -7.8, -1.2, 0.7), T('cart', 10.4, 1.8, -0.9)],
    mouths: [mouth(-13, 21.8, -16, -10, -12, 5, X1), mouth(13, 21.8, -16, 9, -12, 3.5, X1), mouth(0, 20.4, -16, 0, -9.5, 3, X1), mouth(-21, -1.4, 3, -15.5, 3, 8, Z1), mouth(21, -1.4, 3, 15.5, 3, 8, Z1)] },
  /** "One who on foot was passing o'er the Styx with soles unwet" (9.80-81): up the causeway and through the midst of them. */
  sent: { id: 'sent', after: 'styx.messenger', speed: 2.1, path: [at(-86 - WEST, 3, -276 - SEA), at(-86 - WEST, 3, -289 - SEA), at(-83.4 - WEST, 3, -302 - SEA), at(-84 - WEST, 3, -319.4 - SEA)] },
  views: [{ id: 'sent', zone: gate(-85, 5, -272, 18, 6, 26), at: at(C.x, 5, C.z), after: 'styx.messenger' }],
  leaps: [
    { zone: zone(4, 39, -11.4, 9, 4, 1.8), to: at(4, 0.6, -30) },
    { zone: zone(12, 35, -214.4, 3, 4, 1.4), to: at(12, 1.2, -233) },
    { zone: zone(-3.6, 28, -98, 3, 4, 7), to: at(27, 0.8, -87) },
  ],
  strikes: [
    // Aimed where a straight run will be: swerve or burn.
    { id: 'wallfire', every: 1.8, warn: 0.7, radius: 2.1, damage: 16, zone: gate(-84, 6, -301, 40, 12, 41) },
    // Nobody sits out the siege on a pillar.
    { id: 'spite', every: 1.4, warn: 0.9, radius: 2.4, damage: 18, zone: gate(-84, 8.4, -305, 40, 6.2, 36) },
  ],
  triggers: [
    { id: 'start', actions: [goal('Follow the boiling stream down'), say('The water goes down by a path uncouth. Go with it.')] },
    { id: 'brow', zone: zone(4, 39, -8, 9, 4, 8), actions: [save, { do: 'cutscene', id: 'styx.fen' }] },
    { id: 'brow2', after: 'styx.fen', actions: [goal('Leap from the brow into the fen')] },
    { id: 'land', zone: zone(4, 2, -32, 14, 4, 14), actions: [save, goal('Cross the wrecks to the tower of two flames')] },
    { id: 'teach', zone: zone(26, 3, -54, 6, 4, 10), actions: [save, say('His guard turns every cut. Wait for the blow, turn it, then answer.')] },
    { id: 'teach2', cleared: 'a', actions: [save, { do: 'heal' }, { do: 'spawn', group: 'a2' }, say('They hate each other as well. Strike while two are locked.')] },
    { id: 'teach3', cleared: 'a2', actions: [save, say('Striking feeds your anger; a clean parry steadies it. Past the brim you cannot turn a blade.')] },
    { id: 'pillar', zone: zone(38, 7, -78, 5, 4, 5), actions: [save, say('One paces under this edge. Wait for him, then strike from above.')] },
    { id: 'isletB', cleared: 'b', actions: [save, say('West, a crooked spire. Someone sits on top of it.')] },
    { id: 'king', zone: zone(-5, 28, -98, 5, 3, 6), actions: [{ do: 'cutscene', id: 'styx.kings' }, { do: 'heal' }] },
    { id: 'hold', zone: zone(30, -0.5, -104.5, 12, 4, 5), actions: [save, goal('Go under'), say('Do not stand still down here. The mire keeps whoever stops.')] },
    { id: 'sullen', zone: zone(30, -4, -119, 12, 4, 6), actions: [{ do: 'cutscene', id: 'styx.sullen' }] },
    { id: 'stern', zone: zone(30, 5, -136, 14, 4, 6), actions: [save, { do: 'heal' }, goal('Reach the tower of two flames')] },
    { id: 'c2', cleared: 'c', actions: [save, { do: 'heal' }, { do: 'spawn', group: 'c2' }, say('The great ones cannot be parried. Slip aside, then answer.')] },
    { id: 'c3', cleared: 'c2', actions: [save, { do: 'heal' }] },
    { id: 'fleet', zone: zone(51, 3, -152, 10, 4, 8), actions: [save, goal('Three chains hold the road to the tower under water. Cut them'), say('High along the spars, or low through the mire. Take them in any order.')] },
    { id: 'wade', zone: zone(77, 1.9, -170.5, 22, 6.2, 15), actions: [save, { do: 'spawn', group: 'u' }, say('Keep your feet moving. What stands still here is kept.')] },
    { id: 'wade2', cleared: 'u', actions: [save, { do: 'heal' }, { do: 'spawn', group: 'u2' }] },
    { id: 'wade3', cleared: 'u2', actions: [save, { do: 'heal' }] },
    { id: 'hulk', zone: zone(99, 6, -168, 16, 4, 14), actions: [save] },
    { id: 'list', cleared: 'g', actions: [save, { do: 'heal' }, { do: 'spawn', group: 'g2' }, ...strakes.map(m => ({ do: 'switch' as const, id: m.id, on: true })), say('She is going down. Get up on her stern.')] },
    { id: 'list2', after: 'list', delay: LATE, actions: [{ do: 'spawn', group: 'g3' }, say('They have come over her stern.')] },
    { id: 'castle', zone: zone(98, 9, -179, 12, 3, 8), after: 'list', actions: [save, { do: 'heal' }] },
    { id: 'list3', cleared: 'g3', actions: [{ do: 'heal' }] },
    { id: 'mast', zone: zone(81, 8.6, -180, 25, 4, 3.4), actions: [save, say('No room to step aside. Turn the blow or take it.')] },
    { id: 'mast2', cleared: 'm', actions: [save, { do: 'heal' }, { do: 'spawn', group: 'm2' }, { do: 'spawn', group: 'm3' }] },
    { id: 'mast3', cleared: 'm2', actions: [save, { do: 'heal' }] },
    { id: 'hymn', zone: zone(121.5, 5.4, -157.5, 5, 3, 6), actions: [save, { do: 'cutscene', id: 'styx.hymn' }, { do: 'heal' }] },
    { id: 'chain1', zone: zone(68.5, 4.4, -174, 5, 3, 6), cleared: 'u2', interact: 'Cut the chain', actions: [save, { do: 'switch', id: raised[0].id, on: true }] },
    { id: 'chain2', zone: zone(98, 9, -179, 12, 3, 8), cleared: 'g3', interact: 'Cut the chain', actions: [save, { do: 'switch', id: raised[1].id, on: true }, say('East, someone is singing. Or trying to.')] },
    { id: 'chain3', zone: zone(63, 7.6, -185, 9, 3, 7), cleared: 'm2', interact: 'Cut the chain', actions: [save, { do: 'switch', id: raised[2].id, on: true }] },
    { id: 'risen', after: ['chain1', 'chain2', 'chain3'], actions: [goal('The road is up. Cross it to the tower'), say('West: three stones, and the shore.')] },
    { id: 'tower', zone: zone(12, 3, -181.5, 26, 4, 7), actions: [save, goal('Climb to the two flames')] },
    { id: 'terrace', cleared: 'd', actions: [save, { do: 'heal' }] },
    { id: 'pier', zone: zone(22.5, 28, -205, 6, 4, 6), actions: [save, say('The great one does not look where his hammer falls. Let it fall on the rest.')] },
    { id: 'crownwon', cleared: 'd2', actions: [save, { do: 'heal' }, goal('Look out from the spur')] },
    { id: 'crown', zone: zone(12, 35, -212.4, 3, 4, 2.6), actions: [save, { do: 'cutscene', id: 'styx.phlegyas' }] },
    { id: 'crown2', after: 'styx.phlegyas', actions: [goal('Leap down to the boat')] },
    { id: 'aboard', zone: zone(12, 2, -236, 9, 4, 18), actions: [save, ...run(true), goal('Let Phlegyas carry you')] },
    { id: 'midway', after: 'aboard', delay: TO_MID, actions: [save, ...run(false), { do: 'cutscene', id: 'styx.argenti' }] },
    { id: 'dogs', after: 'styx.argenti', actions: [{ do: 'spawn', group: 'e' }, goal('Hold the boat'), say('Dogs slip a cut from the front. Turn the lunge, or let it pass and strike.')] },
    { id: 'again', cleared: 'e', actions: [save, { do: 'heal' }, ...run(true)] },
    { id: 'boom', after: 'again', delay: pull(2), actions: [save, ...run(false), goal('A chain shuts the channel. Get up on the wreck and let it go'), say('He will not lift a hand for you.')] },
    { id: 'wreck', zone: zone(8, 3.3, -335, 10, 3, 20), after: 'boom', actions: [save, { do: 'spawn', group: 'e3a' }] },
    { id: 'boom2', cleared: 'e3', actions: [save, { do: 'heal' }] },
    { id: 'letgo', zone: zone(10, 3.3, -339, 5, 3, 4), cleared: 'e3', interact: 'Let the chain go', actions: [save, ...run(true), { do: 'spawn', group: 'e4' }, goal('He is leaving without you. Run'), say('Along the wreck, and leap for the deck.')] },
    { id: 'lieoff', after: 'letgo', delay: pull(3), actions: [...run(false)] },
    { id: 'aboard2', zone: zone(20, 1.6, -357.8, 9.2, 1.1, 23.6), after: 'lieoff', actions: [...run(true)] },
    { id: 'away', after: 'aboard2', zone: zone(16, 1.3, -374, 18, 0.5, 16), actions: [save] },   // saved only once she is clear of the wreck, and only down on her deck, never on the rail
    { id: 'gone', after: 'aboard2', delay: 6, actions: [] },
    { id: 'left', after: 'gone', zone: zone(19, 6, -342, 36, 14, 40), actions: [say('He does not turn back.'), { do: 'hurt', damage: 999 }] },   // whoever hops off again would be stranded for ever
    { id: 'stern2', after: 'aboard2', delay: 0.5, actions: [{ do: 'spawn', group: 'e2' }, goal('Ride her in, then jump ashore from the prow')] },
    { id: 'home', after: 'aboard2', delay: pull(4), actions: [...run(false)] },
    { id: 'shoved', after: ['quay', 'home'], delay: 0.6, actions: [...run(true)] },
    { id: 'astern', after: 'shoved', delay: 5, actions: [] },
    { id: 'left2', after: 'astern', zone: far(12, 4, -222, 14, 12, 40), actions: [say('He does not turn back.'), { do: 'hurt', damage: 999 }] },
    { id: 'quay', zone: far(12, 2, -262, 20, 4, 12), actions: [save, goal('Go round the moat to the gate of Dis'), say('The towers burn from within, and breathe. Climb between breaths.')] },
    { id: 'red', zone: far(-45, 20, -272, 7, 4, 7), actions: [save] },
    { id: 'grate', zone: far(-67.5, 13, -270, 8, 4, 12), actions: [save, say('Half the floor breathes, then the other half. Fight them where it has just gone out.')] },
    { id: 'grate2', cleared: 'v', actions: [save, { do: 'heal' }, { do: 'spawn', group: 'v2' }] },
    { id: 'grate3', cleared: 'v2', actions: [save, { do: 'heal' }] },
    { id: 'foot', zone: far(-82, 3, -276, 9, 4, 12), actions: [save, goal('Take the road under the wall'), say('It is quiet here. Look at the wall.')] },
    { id: 'kindle', zone: far(-88, 3, -291, 13, 4, 14), after: 'foot', actions: [{ do: 'switch', id: 'burn', on: true }, goal('The wall is opening. Outrun the fire'), say('Straight over the piers, or round by the lake.')] },
    { id: 'cooled', after: 'burn', actions: [save, { do: 'heal' }, goal('Go round the moat to the gate of Dis')] },
    { id: 'barred', zone: gate(-85, 5, -268, 18, 5, 18), actions: [say('Iron bars the way to the gate. They will not raise it while they stand.')] },
    { id: 'yard', cleared: 'f', actions: [save, { do: 'heal' }, { do: 'spawn', group: 'f2' }] },
    { id: 'yard1', cleared: 'f2', actions: [save, { do: 'heal' }, { do: 'spawn', group: 'f3' }] },
    { id: 'yard2', cleared: 'f3', actions: [save, { do: 'heal' }, { do: 'switch', id: 'bars:way', on: false }, say('The iron is up. Go on to the gate.')] },
    { id: 'gate', zone: gate(-84, 5, -300, 36, 6, 22), actions: [save, { do: 'heal' }, { do: 'cutscene', id: 'styx.refused' }] },
    { id: 'siege1', after: 'styx.refused', actions: [{ do: 'strikes', id: 'spite', on: true }, { do: 'switch', id: 'bars:way', on: true }, goal('Wade in'), say('Press {judge} to call down the wrath of God. Killing earns the next.')] },
    { id: 'siege2', slain: 30, after: 'siege1', actions: [save, say('Fire stands at the four corners. Hold {hand} beside it to take it up, or beside one of them to take him by the throat.')] },
    { id: 'siege3', slain: 160, after: 'siege2', actions: [save, { do: 'heal' }, goal('More than a thousand. Stand')] },
    { id: 'siege4', slain: 340, after: 'siege3', actions: [save, say('The horned ones drive the rest on. Break them, and the rest lose heart.')] },
    { id: 'furies', slain: THRONG.dead, cleared: 'drivers', after: 'siege4', actions: [save, { do: 'heal' }, { do: 'cutscene', id: 'styx.furies' }] },
    { id: 'flee', after: 'styx.furies', actions: [{ do: 'strikes', id: 'spite', on: false }, { do: 'strikes', id: 'wallfire', on: true }, { do: 'switch', id: 'bars:way', on: false }, goal('This cannot be won. Go back to Virgil in the outer yard'), say('The fire falls where you are going. Do not run straight.')] },
    { id: 'flood', after: 'flee', delay: 8, actions: [{ do: 'switch', id: 'unending', on: true }] },
    { id: 'eyes', zone: gate(-91, 4, -262.5, 6, 5, 7), after: 'styx.furies', interact: 'Turn round and shut your eyes', actions: [{ do: 'switch', id: 'unending', on: false }, { do: 'strikes', id: 'wallfire', on: false }, { do: 'strikes', id: 'spite', on: false }, { do: 'heal' }, save, { do: 'cutscene', id: 'styx.messenger' }] },
    /* He may be back with Virgil before the eight seconds are up: then they must not begin after all, for nothing would ever end them. */
    { id: 'ebb', after: ['eyes', 'flood'], actions: [{ do: 'switch', id: 'unending', on: false }] },
    { id: 'bow', after: 'styx.messenger', actions: [goal('Follow the one who is sent'), say('He asks for no help. They will not stand before him.')] },
    { id: 'opened', after: 'sent', actions: [{ do: 'cutscene', id: 'styx.opened' }] },
    { id: 'open', after: 'styx.opened', actions: [save, goal('Go in. Nothing bars the way')] },
    { id: 'exit', zone: gate(-84, 4, -323, 10, 5, 6), after: 'styx.opened', interact: 'Enter the city', actions: [{ do: 'next', level: 'heresy' }] },
  ],
});
