import type { EnemySpawn, Trigger, Peril } from '../sim/types.ts';
import { at, level, zone } from './kit.ts';
import { WoodKit } from './wood/build.ts';

/** The Dark Wood. One rule: the bright hill is always in sight and never reached.
 *  Three honest attempts, each turned back by a beast, then the flight that ends where the level began.
 *  Going out is -Z along x = 0, over to x = 86, up the cliff at x = 4; the flight comes home down x = -50.
 *
 *  NEEDS
 *  Beasts: leopard 2.3 m long (crouch, prowl, spring, walk a log), lion 4 m (stand, roar, charge, skid into a wall), she-wolf 4.5 m (prowl, run, come on slowly).
 *  Trees: ancient oak trunks 3 to 7 m through and 40 m tall, broken climbable boles with flat crowns, fallen trunks 10 to 25 m, buttress roots a man can walk on, dead pale boughs that fall.
 *  Ground and rock: leaf litter, thorn wall 15 m high in panels that can die or be smashed, layered cliff with handholds, boulder 2.6 m that rolls.
 *  Figures: Greyhound in stone on a plinth, four shades of the war for Italy.
 *  Effect: a `strike` here is a leopard landing, eye1 to eye4: torn leaves and claw marks, not a burst of light.
 *  Element, the star of this level: WIND YOU CAN SEE, in the ravine (x 75 to 97, z -339 to -404) and out of the lion's court. It is his breath. For 1.8 s in every 6 it must
 *  tear leaves and dust down the trench at knee height, bend cloak and thorns before it arrives, break round the stones, and leave dead still air behind it.
 *  Light: a shaft let in by hand in the glade that is seen to reach the thorns and burn them back. */
const k = new WoodKit(), enemies: EnemySpawn[] = [], triggers: Trigger[] = [];
const umbra = (id: string, group: string, x: number, y: number, z: number, yaw = 0, o: Partial<EnemySpawn> = {}) => enemies.push({ id, kind: 'umbra', p: at(x, y, z), yaw, group, ...o });
const hound = (id: string, group: string, x: number, y: number, z: number, yaw = 0, o: Partial<EnemySpawn> = {}) => enemies.push({ id, kind: 'hound', p: at(x, y, z), yaw, group, ...o });
const archer = (id: string, group: string, x: number, y: number, z: number, yaw = 0, o: Partial<EnemySpawn> = {}) => enemies.push({ id, kind: 'archer', p: at(x, y, z), yaw, group, ...o });

// --- I. Midway: the clearing where Dante wakes, and the first verbs ----------------------------
k.put('ground', 0, 0, 1, 64, 54, 5);                                   // z 28 .. -26
k.put('water', 0, -2.2, -27.75, 64, 3.6, 2);                           // the cut
k.put('ground', 0, 0, -34.75, 64, 10.5, 5);                            // z -29.5 .. -40
k.put('water', 0, -2.2, -47.95, 64, 16.1, 2);                          // the black pool
k.put('ground', 0, 0, -70.4, 64, 29.2, 5);                             // z -55.8 .. -85
k.thicket(31.5, 0, -28, 3, 113, 12); k.thicket(-31.5, 0, -40.5, 3, 89, 12); k.thicket(-31.5, 0, 25.5, 3, 5, 12);
k.thicket(-19, 0, 28.5, 26, 3, 12); k.thicket(19, 0, 28.5, 26, 3, 12);
k.put('hidden', 2.2, 3, 13.7, 0.24, 0.24, 3);                           // the sapling whose branch he broke
k.go('run', 0, 0, 6);
k.go('run', 0, 0, -6);                                                  // the clearing: open floor, for a fight stands here
k.put('log', 2, 1.9, -13, 18, 2.8, 2.5, { yaw: 0.12 }); k.go('run', 1, 1.9, -13); k.go('run', 0, 0, -21);
k.go('run', 0, 0, -32); k.root(0, 0, -34.6, 14); k.go('run', 0, 0, -38);  // over the cut, and a root to vault
k.put('stump', 0.5, 0.6, -43.4, 2.6, 2.6, 3.4); k.go('run', 0.5, 0.6, -43.4);
k.put('stump', 2.5, 1.2, -47.8, 2.4, 2.4, 4); k.go('run', 2.5, 1.2, -47.8);
// The last of it is 6.8 m: a leap alone falls short, a dash in the air is over. The water below costs a climb and nothing else.
k.route.push({ p: at(2.5, 0, -57.2), mode: 'run', dash: true });
// The canopy: a wall of thorn shuts the ground, so the way is up.
k.tree(0, 0, 9, -62.5, 5); k.go('climb', 0, 9, -62.5);
k.thicket(0, 0, -72, 64, 2.4, 8);
k.tree(4.5, 0, 9.7, -70.5, 3.6); k.go('run', 4.5, 9.7, -70.5);
k.tree(0, 0, 9.1, -78, 3.6); k.go('run', 0, 9.1, -78);
k.tree(-5, -2, 8.4, -85, 4.4); k.go('run', -5, 8.4, -85); k.go('leap', -6, -2, -100, 1.6);
// Giants off the line: cover, scale, and other ways up.
for (const [x, z, w] of [[23.5, 2.5, 4], [-19, -9, 4.4], [20, -17, 3.4], [-15, -35, 3.2], [13, -36, 3.8], [-22, -61, 4], [14, -59, 3.4], [-15, -78, 3.6], [22, -76, 4.2]]) k.giant(x, 0, z, w);
// A fallen trunk shuts the clearing on the east: a man thrown that way breaks on it, and the fight does not wander off among the roots.
k.put('log', 15.6, 1.8, 0.5, 2.8, 23, 2.4, { yaw: -0.05 });
// Their roots spread well past the trunk. Nobody fights, falls or looks out from inside them.
for (const [x, z, w] of [[23.5, 2.5, 4], [-19, -9, 4.4]]) k.put('hidden', x, 5, z, w * 1.45, w * 1.45, 6);
k.twisted(-10.5, 0, -20.5); k.twisted(21, 0, -5, 0.8); k.snag(13.6, 0, -11.5); k.snag(-15.5, 0, 0.5, 0.8);
for (const [x, z, s] of [[-9.6, -12.2, 1.1], [12.2, 9.8, 0.9], [-11.8, 11.8, 0.7], [15.2, -8.4, 0.6]]) k.boulder(x, 0, z, s);
// The edge of the first clearing: the wood closes in on it by degrees, not at a hedge. All of it stands outside the fight's floor and off the road home.
for (const [x, z, w] of [[-27, -4, 3], [27.5, 9.5, 3.6], [-24, 23.5, 3.2], [24, 20.5, 3.8], [10.5, 24.5, 2.8], [-11.5, 24.8, 2.6], [27, -9, 2.8]]) k.giant(x, 0, z, w);
k.twisted(18.5, 0, 14.5, 0.9); k.snag(-24.5, 0, 4, 0.9); k.snag(20.5, 0, 9, 0.7); k.boulder(-21.5, 0, -1.5, 1.2); k.boulder(22.5, 0, 14, 1.3); k.boulder(17, 0, 24, 1);
k.tree(-9, 0, 7, -57.5, 3.2); k.tree(11, 0, 8.6, -80, 3.4);
umbra('a0', 'z', 9, 0, -80, 1.6, { patrol: [at(-10, 0, -81), at(16, 0, -80)] });   // can be taken from above; the route never needs it

// --- II. The first attempt ---------------------------------------------------------------------
k.put('ground', 0, -2, -117.5, 64, 65, 5);                             // z -85 .. -150
k.thicket(31.5, -2, -117.5, 3, 65, 12); k.thicket(-31.5, -2, -117.5, 3, 65, 12);
k.thicket(-22, -2, -149, 20, 3, 10); k.thicket(22, -2, -149, 20, 3, 10);
k.put('stone', -11, 1.4, -116, 3, 2.4, 4, { yaw: 0.4 }); k.put('log', 12, -0.9, -124, 9, 1.1, 1.4, { yaw: -0.5 });
for (const [x, z, w] of [[-20, -96, 4], [17, -98, 3.6], [23, -117, 4.4], [-24, -128, 3.8], [-14, -139, 3.2], [15, -138, 4]]) k.giant(x, -2, z, w);
hound('a1', 'a', -1, -2, -125, 3.1);                                     // one lean thing alone: the first blade to turn is a low leap
k.go('fight', 0, -2, -124);
k.go('run', 0, -2, -145);
k.slope(0, -2, -147, 0, 6, -181, 22);
k.root(-3, 1.4, -161.5, 15, 1); k.go('run', 0, 2.9, -167);
k.put('slope', 0, 6, -187.5, 36, 14, 8);                               // the shelf, z -180.5 .. -194.5
k.put('stone', -12, 8.6, -187, 2.6, 2.6, 4, { climb: true });
umbra('b1', 'b', 2, 6, -190, 3.1);
k.go('fight', 0, 6, -187);
k.put('cliff', 0, 13, -201.5, 36, 14, 12, { climb: true }); k.go('climb', 0, 13, -197.5);
k.put('rock', 0, 17.5, -214, 22, 11, 16); k.put('rock', -14, 27, -216, 14, 15, 26); k.put('rock', 14, 25, -217, 14, 15, 24); // her ledge, and the cleft she keeps
k.go('run', 0, 13, -203);
k.go('run', 15, 13, -202);
// Her game: she sees whoever stands in the open, and she is one spring away. Trunks hide you. The last log she walks herself.
k.put('rock', 36, 17.4, -215, 30, 9, 26);                              // she keeps pace along this, always before your face
k.log(17.5, -200.5, 27, -188.5, 13, 1.8); k.go('run', 18.5, 13, -199.4, 1); k.go('run', 26, 13, -189.6, 1);
k.put('rock', 29, 13, -186, 5, 5, 20); k.put('giant', 28.6, 40, -192, 5, 5, 48); k.go('run', 29, 13, -185.4);
k.log(31.2, -185.6, 41.2, -184.4, 13, 0.9); k.put('giant', 36.4, 40, -189, 2.6, 2.6, 48); k.go('run', 32, 13, -185.5, 0.7); k.go('run', 40.6, 13, -184.5, 0.7);
k.put('rock', 43.4, 13, -184, 5, 5, 20); k.put('giant', 41.8, 40, -190, 4, 4, 48); k.go('run', 43.6, 13, -184);
k.log(45.6, -185.8, 49.2, -201.4, 12.7, 1.8); k.put('stump', 51.2, 12.9, -192.6, 2.8, 2.8, 20);
k.mover(k.put('hidden', 49.1, 16.2, -200.6, 1.7, 1.7, 3.5, { id: 'leopard-body' }), [at(0, 0, 0), at(-3, 0, 13)], { id: 'leopard-walk', mode: 'pingpong', speed: 5.2, pause: 0.9, off: true, hit: { damage: 14, knock: 3 } });
k.go('run', 45.9, 13, -185.2, 0.8); k.go('run', 51.2, 12.9, -192.6, 0.8); k.go('run', 48.9, 12.7, -200.2, 1);
k.put('rock', 49.5, 12.2, -204, 5, 6, 20); k.go('run', 49, 12.2, -204);
k.go('leap', 63, -8, -207, 7);

// --- III. The sunken wood ----------------------------------------------------------------------
k.put('ground', 86, -8, -248.5, 64, 113, 5);                           // z -192 .. -305
k.thicket(55, -8, -207, 3, 30, 7); k.thicket(55, -8, -263.5, 3, 83, 15); k.thicket(117.5, -8, -248.5, 3, 113, 15);
k.put('hidden', 55, 24, -263.5, 3, 83, 18); k.put('hidden', 117.5, 24, -248.5, 3, 113, 18); // above the thorns the leaves are shut: nobody walks round the glade on its walls k.thicket(86, -8, -193, 64, 3, 12);
k.root(71, -8, -215, 10, 1, -0.7); k.go('run', 77, -8, -221);
k.put('log', 95, -6.9, -224, 10, 1.1, 1.4, { yaw: 0.6 });
for (const [x, z, w] of [[66, -226, 4.4], [78, -246, 3.6], [105, -254, 3.4], [111, -272, 4], [60, -282, 3.6], [98, -281, 3.4], [72, -297, 3.6], [102, -298, 3.8]]) k.giant(x, -8, z, w);
hound('c1', 'c', 83, -8, -229, 0.6); hound('c2', 'c', 90, -8, -234, 0.4);
k.go('fight', 86, -8, -231);
// The glade. Thorns shut the far side, three deep. Light kills them, and the light is above the leaves: one dead bough to break in each of
// three crowns, in any order. Each tree is a different climb.
k.thicket(67, -8, -290, 26, 4, 15); k.thicket(105, -8, -290, 24, 4, 15);
for (const [i, id] of ['light-stair', 'light-king', 'light-breath'].entries()) k.thicket(86.5, -8, -291.4 + i * 1.4, 13.5, 1.2, 13, id);
// The Stair: three trunks grown close, climbed by hand.
k.tree(90, -8, 5, -246, 6); k.go('climb', 90, 5, -246);
k.tree(90, -8, 5.5, -254.6, 4.4); k.go('run', 90, 5.5, -254.6);
k.tree(88, -8, 15, -264.6, 7); k.go('climb', 88, 15, -264.6); k.go('interact', 90, 15, -266); k.go('run', 86, 15, -264.6); k.go('leap', 77, -8, -262, 1.8);
// The King: the oldest tree. No hand can hold his bark, but his roots go up round him like a road.
k.put('giant', 68, 40, -270, 7, 7, 50);
{ const w = 3.4, L = 62.2, R = 73.8, S = -264.2, N = -275.8, pad = (x: number, y: number, z: number, q = 3.6) => k.put('stump', x, y, z, q, q, 1.6), up = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => k.slope(x0, y0, z0, x1, y1, z1, w, 1.4, 'ground');
  k.go('run', 77, -8, -261); k.go('run', R + 1.4, -8, S);
  up(R, -7.7, S, L + 1.6, -4.4, S); pad(L, -4.2, S); k.go('run', L, -4.2, S);
  up(L, -4, S - 1.6, L, -0.62, N + 3.55); pad(L, -0.6, N, 7);
  k.slope(L - 1.95, -3, S - 1.6, L - 1.95, 0.2, N + 3.5, 0.7, 2.4, 'ground');
  // Roots curl up round this landing, so a blow does not send you down with nowhere to stand.
  k.root(L, -0.6, N - 3.2, 7, 1); k.put('root', L - 3.2, 0.4, N, 0.7, 7, 1.4); k.root(60, -0.6, N + 3.2, 2.6, 1); k.root(65, -0.6, N - 2.6, 1.6, 1, 1.57);
  umbra('k1', 'k', L, -0.6, N, 3.1); k.go('fight', L, -0.6, N + 0.6);
  pad(67.5, 0.2, N, 4); k.go('run', 68.4, 0.2, N); pad(R, 1, N); k.go('run', R, 1, N);                          // the road is broken here: leap
  up(R, 1.2, N + 1.6, R, 5, S - 1.6); pad(R, 5.2, S); k.go('run', R, 5.2, S);
  up(R - 1.6, 5.4, S, L + 1.6, 10.4, S); pad(L, 10.6, S); k.go('run', L, 10.6, S);
  k.put('bough', L, 14.2, N + 3, 6, 6, 2.2, { climb: true }); k.go('run', L, 10.6, S - 1); k.go('climb', L, 14.2, N + 3); k.go('interact', L, 14.2, N + 2); k.go('run', 61.4, 14.2, N + 3); k.go('leap', 60, -8, -256, 2.4); }
// The Breathing Tree: its boughs rise and sink as if the wood were asleep, and dreaming badly: nobody stands long and waits.
const WAKES = { speed: 4.6, pause: 0.9 };
k.go('run', 78, -8, -238); k.go('run', 95, -8, -237);
k.put('trunk', 109, 15, -236, 7, 7, 25);
k.put('stump', 96.3, -5.6, -236, 2.8, 2.8, 3); k.go('run', 96.3, -5.6, -236, 0.9);
k.ride(k.bough('breath-1', 100, -4.8, -236, 4.4, 4.4, [at(0, 0, 0), at(0, 5.6, 0)], WAKES), 1);   // it never comes low enough to crush
k.put('trunk', 100, 0.8, -228.6, 3.6, 3.6, 9); k.go('run', 100, 0.8, -228.6);
k.ride(k.bough('breath-2', 104.6, 0.8, -228.6, 3.6, 3.6, [at(0, 0, 0), at(6, 5.4, 0)], { phase: 2, ...WAKES }), 1);
k.put('trunk', 112.4, 6.4, -222.6, 3.6, 3.6, 15); k.go('run', 112.4, 6.4, -222.6);
k.ride(k.bough('breath-3', 107, 6.4, -222.6, 3.6, 3.6, [at(0, 0, 0), at(0, 8.8, -4.6)], { phase: 1, ...WAKES }), 1);
k.go('run', 109, 15, -235); k.go('interact', 110, 15, -236); k.go('run', 109, 15, -238.4); k.go('leap', 97, -8, -246, 2.4);
// Out, where the thorns were.
k.go('run', 92, -8, -262, 1.6); k.go('run', 87, -8, -276, 1.6); k.go('run', 86.5, -8, -286); k.go('run', 86.5, -8, -298);
k.tree(86.5, -8, 2, -302.6, 4); k.go('climb', 86.5, 2, -302.6); k.go('climb', 87, 10, -307);
// The secret: the one tree in the wood that clears the canopy.
k.put('trunk', 99.5, 11, -266, 6, 6, 19); k.put('trunk', 99.5, 40, -266, 4.6, 4.6, 29, { climb: true });

// --- IV. The second attempt: the ravine that breathes, and the lion's court ----------------------
k.put('cliff', 86, 10, -322, 48, 34, 20, { climb: true });              // z -305 .. -339
k.put('stone', 75, 13, -322, 3, 3, 4, { climb: true, yaw: 0.3 }); k.put('stone', 99, 12.4, -328, 2.6, 4, 4, { climb: true, yaw: -0.4 });
archer('d1', 'd', 90, 10, -336, 3.1); umbra('d2', 'dd', 82, 10, -330, 3.1, { dormant: true });
k.go('fight', 86, 10, -326); k.go('run', 86, 10, -336);
k.put('floor', 86, 7, -371.5, 22, 66, 3);
k.put('bank', 75, 24, -348.5, 4, 19, 20); k.put('bank', 75, 24, -371, 4, 17, 20); k.put('bank', 75, 24, -394.7, 4, 18.6, 20); k.put('bank', 97, 24, -371.5, 4, 65, 20);
k.put('bank', 75, 17, -360.2, 3.6, 5, 13); k.put('bank', 75, 17, -382.4, 3.6, 6.4, 13);
// The high road: up a dead tree to the rim, out of his breath and quick, but a leap wide in places and watched from across the way.
k.tree(79.3, 7, 23.8, -342.6, 4.4); k.log(75.4, -376.5, 97, -383, 24.3, 1.5); k.thicket(75, 24, -388, 4, 5, 6);
archer('r1', 'r', 97, 24, -358, 1.57);
// Off the far side of the high road, over nothing: the way to those Italy was bought with.
k.put('rock', 103, 24.2, -370, 3, 3, 26); k.put('rock', 107.5, 24.6, -376, 3, 3, 28);
k.bough('swing', 109.5, 24.8, -382.4, 3.4, 3.4, [at(0, 0, 0), at(0, 0, -6)], { speed: 2.2, pause: 1.4 });
k.put('cliff', 110, 25, -399, 11, 11, 24); k.put('stone', 111, 26, -401.6, 2.2, 3.4, 1.6, { id: 'plinth' }); k.put('rock', 113, 34, -406, 12, 4, 30); k.put('rock', 117, 34, -398, 4, 13, 30);
// The low road: down into the trench, against his breath, and up out of it again.
for (const [z, y] of [[-348, 10.9], [-366, 12.2], [-384, 13.4], [-400, 14.5]] as const) { k.put('cliff', 86, y, z, 18, 8, 8, { climb: true }); if (z < -348) k.go('run', 86, 7, z + 8.6, 1.4); k.go(z < -348 ? 'climb' : 'run', 86, y, z); }
k.put('cliff', 86, 20, -420, 34, 32, 16, { climb: true }); k.go('climb', 86, 20, -406); // z -404 .. -436
k.put('rock', 86, 27, -443, 40, 14, 24);                                // the lion's rock
k.put('stone', 101, 23, -423, 2.4, 2.4, 5, { climb: true, yaw: -0.3 });
// The duel. Nothing cuts him and he shuts the way west; but he comes straight at whoever stands before him, and he cannot turn.
k.put('cliff', 61.5, 20, -420, 15, 32, 16, { climb: true });            // the second court, x 54 .. 69
k.put('rock', 61.5, 26, -441, 17, 10, 24); k.put('rock', 61.5, 26, -399, 17, 10, 24);
k.put('bank', 70.5, 26, -411.5, 3, 15, 8); k.put('bank', 70.5, 26, -431.7, 3, 9.4, 8);
k.thicket(70.5, 20, -423, 2.2, 8.6, 5, 'wall-1');
k.thicket(55, 20, -408, 1.8, 8, 6); k.thicket(55, 20, -430.5, 1.8, 11, 6); k.thicket(55.7, 20, -418.5, 1.2, 14, 5.4, 'wall-2'); k.thicket(54.5, 20, -418.5, 1.2, 14, 5.4, 'wall-3');
const LION: string[] = [];
/** One charge: from his rock, down, through the spot where you stand, into what is behind you, and up onto the next rock. */
const charge = (n: number, wall: string, path: [number, number, number][], extra: Trigger['actions'] = []) => {
  const [o, , spot] = path as [[number, number, number], unknown, [number, number, number]], speed = 13, pause = 0.75, id = `charge-${n}`; let t = pause;
  k.mover(k.put('hidden', o[0], o[1] + 3, o[2], 3.4, 3.4, 3, { id: `lion-${n}` }), path.map(p => at(p[0] - o[0], p[1] - o[1], p[2] - o[2])), { id, mode: 'once', speed, pause, off: true, hit: { damage: 26, knock: 9 } }); LION.push(id);
  for (let i = 1; i < 4; i++) t += Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1], path[i]![2] - path[i - 1]![2]) / speed + (i < 3 ? pause : 0);
  k.put('stone', spot[0], spot[1] + 0.14, spot[2], 3.4, 3.4, 0.8, { yaw: n });   // a pale worn slab: this is where he looks
  triggers.push({ id: `bait-${n}`, zone: zone(spot[0], spot[1] + 1.5, spot[2], 3, 4, 3), after: n > 1 ? `down-${n - 1}` : 'wood.lion', interact: 'Stand before him', actions: [{ do: 'switch', id, on: true }, { do: 'hint', text: 'He cannot turn. Step to the side, not back.' }] });
  triggers.push({ id: `broke-${n}`, after: `bait-${n}`, delay: t, actions: [{ do: 'switch', id: wall, on: false }] });
  triggers.push({ id: `down-${n}`, after: `broke-${n}`, delay: 2.6, actions: [{ do: 'checkpoint' }, ...extra] });
};
hound('e1', 'e', 66, 20, -408, 3.1, { dormant: true });
charge(1, 'wall-1', [[86, 27, -438.6], [84.5, 20, -431.5], [78, 20, -426.6], [74.8, 20, -424.2], [65, 20, -424], [65, 26, -439]]);
charge(2, 'wall-2', [[65, 26, -439], [65, 20, -432.6], [60.4, 20, -425], [59.6, 20, -422], [60, 20, -410], [63, 26, -401]], [{ do: 'spawn', group: 'e' }]);
charge(3, 'wall-3', [[63, 26, -401], [64.5, 20, -406.4], [60.4, 20, -413.6], [59.6, 20, -416.2], [62, 20, -409], [63, 26, -401]], [{ do: 'switch', id: 'lion', on: true }, { do: 'objective', text: 'Go where he cannot follow' }, { do: 'hint', text: 'When he roars, the wind goes with you. Leap.' }]);
k.mover(k.put('hidden', 63, 29, -401, 2.6, 2.6, 3, { id: 'lion-body' }), [at(0, 0, 0), at(-1, -6, -8), at(-4.6, -6, -17), at(-1.5, -6, -30), at(3, -6, -24), at(-4.2, -6, -14), at(0.5, -6, -7)], { id: 'lion', mode: 'loop', speed: 12, pause: 1.3, off: true, hit: { damage: 26, knock: 9 } });
k.go('run', 84, 20, -417); k.go('interact', 78, 20, -426.6); k.go('run', 81, 20, -418, 1.6); k.wait(81, 20, -418, 'down-1');
k.go('run', 70.5, 20, -423, 1.6); k.go('run', 66, 20, -422, 1.4); k.go('interact', 60.4, 20, -425); k.go('run', 66, 20, -419, 1.4); k.wait(66, 20, -419, 'down-2');
k.go('interact', 60.4, 20, -413.6); k.go('run', 66, 20, -421, 1.4); k.wait(66, 20, -421, 'down-3');
k.put('cliff', 48.5, 13, -418.5, 45, 12, 20, { climb: true });          // the sill below: a missed leap costs a climb, not a life
k.go('gust', 55.6, 20, -418.5);
k.put('rock', 41.5, 18.8, -419, 7, 6, 26, { climb: true }); k.go('gust', 41.5, 18.8, -419);

// --- V. The third attempt: the great wall ------------------------------------------------------
k.put('cliff', 10, 18, -430, 38, 30, 14, { climb: true });                               // x -9 .. 29, z -415 .. -445
k.go('gust', 26, 18, -421, 1.6); k.go('run', 16, 18, -432);
k.put('cliff', 10, 30, -450, 40, 10.2, 26, { climb: true }); k.go('climb', 16, 30, -447.5);
k.go('run', 0, 30, -449);
k.put('rock', 4, 41, -461, 46, 12, 36); k.tree(-6, 30, 41.3, -453.2, 3.4); k.go('climb', -6, 41.3, -453.2); k.go('run', -4, 41, -459);
umbra('f1', 'f', 15, 41, -462, -1.57);
k.go('fight', 14, 41, -462);
k.put('rock', 4, 52, -474, 46, 14.2, 40); k.tree(20, 41, 52.3, -465.2, 3.4); k.go('climb', 20, 52.3, -465.2); k.go('run', 18, 52, -471);
// The hill sheds. Stones come down the shelves by the same two channels, one after another: cross while they are past.
for (const [i, x] of [10, 1].entries()) for (const n of [0, 1]) k.mover(k.put('hidden', x, 67.2, -492, 2.6, 2.6, 2.6, { id: `stone-${i}${n}` }), [at(0, 0, 0), at(0, 0, 10.5), at(0, -12, 13), at(0, -12, 24), at(0, -23, 27), at(0, -23, 36), at(0, -34, 39), at(0, -34, 45), at(0, -48, 50), at(0, -62, 78)], { id: `shed-${i}${n}`, mode: 'reset', speed: 10, phase: i * 3.3 + n * 7.2, passes: true, hit: { damage: 18, knock: 7 } });
k.go('run', 6, 52, -477);
k.put('cliff', 4, 64, -506, 48, 50, 50, { climb: true }); k.go('climb', 6, 64, -484); // the shoulder, z -481 .. -531
k.put('bank', -18.6, 70, -506, 4, 50, 12);                               // shuts the shoulder off from the way down
k.put('stone', -9, 68, -500, 3.4, 3.4, 6, { climb: true, yaw: 0.3 }); k.put('stone', 18, 67.2, -506, 3, 4, 5, { climb: true, yaw: -0.5 }); k.put('stone', 7, 65.1, -516, 6, 1, 2, { yaw: 0.2 });
umbra('g1', 'g', 4, 64, -512, 3.1, { dormant: true });
hound('h1', 'h', -6, 64, -524, 3.1, { dormant: true }); hound('h2', 'h', 13, 64, -525, 3.1, { dormant: true });
k.thicket(4, 65, -540, 10, 2, 9, 'gate-hill');
k.go('fight', 4, 64, -505); k.go('fight', 4, 64, -522);
k.slope(4, 64, -530.6, 4, 72, -562, 9); k.put('slope', 4, 72, -569, 14, 14.4, 8); // the short ascent
k.put('rock', 4, 76, -583, 30, 14, 20);
k.go('run', 4, 64, -529); k.go('run', 4, 72, -565.5, 1.6);

// --- VI. The flight. Down is home: every metre climbed is lost --------------------------------
// It leaves from the crest itself, so nobody can start down before she has come.
const W = 14;
k.run(-9.5, 68.6, -567, -30, 63, -535, W); k.go('run', -10.5, 68.6, -565.5, 2.3); k.go('run', -28.6, 63.3, -537, 2.3);
k.run(-33, 59.4, -529.5, -41, 57, -490, W); k.go('run', -33.8, 59.2, -526, 2.3); k.go('run', -40.5, 57, -491, 2.3);
k.run(-43, 53, -485, -51, 47.5, -445, W); k.go('run', -43.6, 52.8, -482, 2.3); k.go('run', -50.6, 47.5, -447, 2.3);
k.rotten(-50.8, -447.5, -53.8, -424, 47.7, 3, 34, 'fall1'); k.go('run', -51.3, 47.7, -443.5, 1.2); k.go('run', -53.4, 47.7, -427, 1.2);
k.run(-54, 47.5, -427, -52, 42, -385, W); k.root(-53.5, 45.8, -412, 13); k.root(-52.8, 43.6, -397, 13); k.go('run', -54, 46.5, -419, 2.3); k.go('run', -53, 44.4, -404, 2.3); k.go('run', -52.1, 42, -386.5, 2.3);
k.run(-51, 37.6, -379.5, -60, 32, -340, W); k.go('run', -51.6, 37.4, -376.5, 2.3); k.go('run', -59.7, 32, -341.3, 2.3);
k.run(-61, 31.2, -334.5, -62, 29, -310, W); k.go('run', -61.1, 31.1, -331.5, 2.3); k.go('run', -62, 29, -312, 2.3);
k.rotten(-62, -312.5, -62, -290, 29.2, 3, 34, 'fall2'); k.go('run', -62, 29.2, -309, 1.2); k.go('run', -62, 29.2, -293, 1.2);
// She cannot cross behind you: the log goes down. Then there is quiet, and then she is in front.
k.run(-62, 29, -293.5, -57, 26, -271, W); k.go('run', -60.2, 27.9, -284, 2.3); k.go('run', -57.6, 26.2, -274, 2);
k.put('slope', -54.5, 25.7, -262.6, 17, 17.6, 8); k.put('bank', -43.8, 33, -262.6, 4, 20, 16); k.put('bank', -65.4, 33, -270.6, 5, 5, 16); k.put('bank', -64.6, 33, -253.6, 5, 6, 16);
k.slope(-53.5, 25.4, -254, -47, 17, -212, 9); k.put('bank', -56, 30, -232, 4, 40, 18, { yaw: 0.15 }); k.put('bank', -44.4, 30, -234, 4, 40, 18, { yaw: 0.15 }); k.put('rock', -46, 28, -206, 18, 10, 24); // her road
k.log(-61.5, -263, -73.5, -260.5, 25.6, 1.9); k.go('run', -61.8, 25.7, -263, 1); k.go('run', -72.6, 25.6, -260.7, 1);
k.put('slope', -78, 25.2, -258.6, 11, 11, 8); k.put('bank', -86, 33, -262, 5, 18, 16); k.put('bank', -79, 33, -266, 14, 4, 16); k.go('run', -78.4, 25.2, -257.4, 2);
k.run(-78.5, 25, -253, -86, 18.5, -214, W); k.root(-82, 23, -236, 13, 0.9, 0.2); k.go('run', -82.2, 21.4, -230, 2.3); k.go('run', -85.8, 18.6, -215.4, 2.3);
k.run(-86.4, 14.6, -208.6, -82, 12, -172, W); k.root(-84.6, 13.6, -191, 13); k.go('run', -86, 14.4, -205.6, 2.3); k.go('run', -82.2, 12, -173.4, 2.3);
k.put('stump', -81, 11.9, -166.4, 2.8, 2.8, 12); k.go('run', -81, 11.9, -166.4, 1.2); k.put('stump', -77.6, 11.5, -161.6, 2.8, 2.8, 12); k.go('run', -77.6, 11.5, -161.6, 1.2); k.put('stump', -75.6, 11.1, -155.8, 2.8, 2.8, 12); k.go('run', -75.6, 11.1, -155.8, 1.2);
k.run(-73.6, 10.8, -150.4, -63.5, 9, -138, W); k.go('run', -72, 10.6, -148.4, 2); k.go('run', -64.6, 9.2, -139.3, 2);
k.run(-58.5, 7, -134.5, -62, 6.4, -100, W); k.go('run', -58.8, 7, -131, 2.3); k.go('run', -61.8, 6.4, -102, 2.3);
k.rotten(-61.9, -102.5, -61, -79, 6.6, 3, 34, 'fall3'); k.go('run', -61.8, 6.6, -98.6, 1.2); k.go('run', -61.1, 6.6, -82, 1.2);
for (const x of [-70.3, -52.7]) k.put('bank', x, 10.5, -91, 4, 23, 22);   // the split he crosses on it has walls of its own, and no hill cut off square
k.run(-61, 6.4, -82, -55, 5.6, -40, W); k.root(-58.5, 6, -64, 13, 0.9, 0.14); k.go('run', -57.3, 5.8, -55, 2.3); k.go('run', -55.2, 5.6, -41, 2.3);
k.run(-55, 5.6, -40, -45, 5.2, 4, W);
k.put('slope', -41, 5, 12, 17.6, 18, 8); k.put('bank', -41, 13, 22.6, 20, 4, 14); k.put('bank', -51.5, 13, 12, 4, 20, 14);  // the lip above the clearing
k.go('run', -45, 5.2, 4, 2.3); k.go('run', -35, 5, 12, 2.3); k.go('run', -24, 0, 13, 2.3);

// She runs the middle of the same way, and what she reaches she has.
const LANE = ([[17, 76, -592], [7, 72, -570], [-9.5, 68.6, -567], [-30, 63, -535], [-33, 59.4, -529], [-41, 57, -490], [-51, 47.5, -445], [-54, 47.5, -426], [-52, 42, -385], [-60, 32, -340], [-62, 29, -310], [-62, 29, -293], [-57, 26, -271], [-56, 25.7, -263], [-73, 25.4, -260.6], [-78.5, 25.2, -256], [-86, 18.5, -214], [-86.4, 14.6, -208.6], [-82, 12, -172], [-75.6, 11, -156], [-63.5, 9, -138], [-58.5, 7, -134.5], [-62, 6.4, -100], [-61, 6.4, -80], [-55, 5.6, -40], [-45, 5.2, 4], [-35, 5, 12]] as [number, number, number][]).map(p => at(...p));
const TURN = LANE.findIndex(p => p.x === -57 && p.z === -271);
k.chase('wolf', LANE.slice(0, TURN), { speed: 5.4, lead: 21, slack: 23, reach: 3.6 });
// In front, by degrees: she walks, and whoever waits for her is hers. The only way is aside.
k.chase('wolf-ahead', [at(-49.3, 21.8, -236), at(-53.5, 25.4, -254), at(-55.5, 25.7, -262.6), at(-73, 25.4, -260.6), at(-80, 25.2, -256)], { speed: 2.6, lead: 30, slack: 60, reach: 3.6 });
k.chase('wolf-up', [at(-56, 25.7, -262.6), at(-57, 26, -271), at(-60.4, 28.2, -285), at(-62, 29.2, -297)], { speed: 3.4, lead: 40, slack: 60, reach: 3.6 });   // for whoever hangs back
k.chase('wolf-again', LANE.slice(TURN + 1), { speed: 5.1, lead: 26, slack: 26, reach: 3.6 });

// --- VII. Dusk: the clearing again, and the deep and savage way ----------------------------------
// All that the wood taught him, asked for at once, where he woke. They are what she has left of men: "many a one she forces to live wretched" (1.51), and they stand between him and the only way he knows.
// Two of them are weak and fall to a blow or two, so that he wades in; two must be fought; and the last is alone.
const FIVE: [string, number, number, string][] = [['x1', 0.4, 5, 'x'], ['x2', -3.6, 3, 'x'], ['x3', 3.4, 2, 'x'], ['x4', -7.5, 9, 'x'], ['x5', 0.6, -1.5, 'xl']];
for (const [id, x, z, group] of FIVE) umbra(id, group, x, 0, z, 1.57, { dormant: true, ...(id === 'x2' || id === 'x4') && { rank: 'common' as const } });
k.go('run', -18, 0, 11, 2.3); k.go('fight', -4, 0, 6); k.go('fight', -3, 0, 5); k.go('run', -8, 0, 13); k.wait(-8, 0, 13, 'virgil');
k.thicket(0, 0, 41, 14, 2, 9, 'gate-mouth'); k.put('ground', 0, 0, 35, 14, 15, 5); k.slope(0, 0, 42.4, 0, -5.4, 77.4, 12, 5, 'ground');
// Where he walks, the way holds. Boughs lie across a drop, three abreast, and only one in each row will bear a man.
k.put('cliff', 0, -5.4, 78.4, 13, 2.4, 9, { climb: true }); k.put('floor', 0, -12.6, 88, 13, 20, 3);
export const TRUST = [[81.8, -5.8, 0], [86.2, -6.6, 1], [90.6, -7.4, 0], [95, -8.2, -1]] as const;
for (const [n, [z, y, good]] of TRUST.entries()) for (const c of [-1, 0, 1]) { const s = k.put('bough', c * 3.9, y, z, 3.4, 3.2, 1.2, { id: `step-${n}-${c + 1}` }); if (c !== good) s.lie = { delay: 0.55, back: 5 }; } k.put('ground', 0, -9, 108, 16, 16.4, 5);
for (const s of [-1, 1]) { k.put('bank', s * 8.6, 9, 38, 4, 22, 14); k.put('bank', s * 8, 5, 73, 4.4, 56, 22); k.put('rock', s * 9.6, 5, 108, 5, 20, 20); }
k.put('rock', 0, 5, 119.5, 24, 5, 20);
k.go('run', 0, 0, 32, 1.4); k.go('run', 0, -4.3, 70, 1.4); k.go('run', 0, -5.4, 78.2, 0.9); for (const [z, y, c] of TRUST) k.go('run', c * 3.9, y, z, 0.8); k.go('run', 0, -9, 101, 1.2); k.go('interact', 0, -9, 110);

const cp = (id: string, x: number, y: number, z: number, w: number, d: number, after?: string, extra: Trigger['actions'] = []) => triggers.push({ id, zone: zone(x, y + 1.5, z, w, 4, d), after, actions: [{ do: 'checkpoint' }, ...extra] });
const say = (id: string, x: number, y: number, z: number, w: number, d: number, text: string) => triggers.push({ id, zone: zone(x, y + 1.5, z, w, 4, d), actions: [{ do: 'hint', text }] });

triggers.push({ id: 'wake', actions: [{ do: 'cutscene', id: 'wood.waking' }] });
triggers.push({ id: 'begin', after: 'wood.waking', actions: [{ do: 'objective', text: 'Reach the bright hill' }, { do: 'hint', text: 'Hold {sprint} to run. You will vault what is low and leap what is wide.' }, { do: 'talk', id: 'wood.bitter' }] });
say('h-cut', 0, 0, -20, 60, 6, 'Keep running. Do not stop at the edge.');
say('h-dash', 0, 0, -35, 60, 6, 'Past the stumps the water is too wide for a leap. Leap, and in the air press {dodge}.');
say('h-short', 0, -4.9, -52.6, 60, 6, 'Short. No harm: climb out. In the air, {dodge} throws you further, once until you land.');
say('h-climb', 0, 0, -57, 60, 5, 'The thorns shut the way. Run at the great tree to climb it.');
say('h-dive', -5, 8.4, -85, 6, 6, 'Jump here to dive into the leaves far below.');
cp('cp-canopy', 0, 9, -62.5, 5, 5);
triggers.push({ id: 'hill', zone: zone(-5, 0, -99, 40, 8, 12), actions: [{ do: 'cutscene', id: 'wood.hill' }] });
triggers.push({ id: 'hill-after', after: 'wood.hill', actions: [{ do: 'talk', id: 'wood.sea' }] });
cp('cp-1', -5, -2, -102, 26, 12, undefined, [{ do: 'hint', text: 'Something lean has your scent.' }]);
cp('cp-shelf', 0, 6, -184, 34, 5, undefined, [{ do: 'hint', text: 'A shade stands on the shelf. It has seen you.' }]);
triggers.push({ id: 'leopard', zone: zone(0, 14.5, -202, 34, 4, 8), actions: [{ do: 'cutscene', id: 'wood.leopard' }] });
triggers.push({ id: 'leopard-after', after: 'wood.leopard', actions: [{ do: 'checkpoint' }, ...['eye1', 'eye2', 'eye3', 'eye4'].map(id => ({ do: 'strikes' as const, id, on: true })), { do: 'objective', text: 'Slip past her, to the right' }, { do: 'hint', text: 'She springs where she sees you. Keep moving in the open, and rest only behind a trunk.' }, { do: 'talk', id: 'wood.morning' }] });
cp('cp-hide1', 29, 13, -185, 5, 4); cp('cp-hide2', 43.4, 13, -183.6, 5, 4.4, undefined, [{ do: 'switch', id: 'leopard-walk', on: true }, { do: 'objective', text: 'Go behind her, over the log' }, { do: 'hint', text: 'She has the log. Let her come, and go behind her: there is a stump beside the way.' }]);
say('h-dive2', 49.5, 12.2, -204, 5, 6, 'The wood lies below. Jump.');
cp('cp-sunk', 64, -8, -208, 16, 14, undefined, [{ do: 'objective', text: 'Find another way to the hill' }]);
const LIGHT = 'Let the light down from three crowns, in any order';
triggers.push({ id: 'glade', cleared: 'c', zone: zone(86, -6, -240, 60, 8, 40), actions: [{ do: 'checkpoint' }, { do: 'objective', text: LIGHT }, { do: 'hint', text: 'Thorns shut the far side. They have never seen the sun. Look for the pale light in the trees.' }] });
triggers.push({ id: 'through', zone: zone(86.5, -5.5, -294.6, 14, 5, 3), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Climb out, to the ravine' }] });
const crown = (id: string, x: number, y: number, z: number, text: string) => triggers.push({ id: `break-${id}`, zone: zone(x, y + 1.5, z, 5.4, 4, 5.4), interact: 'Break the dead bough', actions: [{ do: 'objective', text: LIGHT }, { do: 'switch', id: `light-${id}`, on: false }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'hint', text }] });
crown('stair', 89.4, 15, -265.6, 'Light falls on the thorns, and a wall of them dies. One tree here stands above the rest.');
crown('king', 62.2, 14.2, -272.8, 'Light falls on the thorns, and a wall of them dies. Jump: the leaves are deep.');
crown('breath', 109.4, 15, -236, 'Light falls on the thorns, and a wall of them dies. Jump: the leaves are deep.');
triggers.push({ id: 'star', zone: zone(99.5, 41.5, -266, 6, 4, 6), actions: [{ do: 'talk', id: 'wood.star' }, { do: 'heal' }, { do: 'checkpoint' }, { do: 'hint', text: 'Jump, on the side of the hill. The leaves are deep.' }] });
cp('cp-ravine', 87, 10, -308, 30, 6, undefined, [{ do: 'objective', text: 'Up the ravine, to the hill' }]);
triggers.push({ id: 'hound', zone: zone(109, 26.5, -397, 9, 4, 6), actions: [{ do: 'talk', id: 'wood.hound' }, { do: 'heal' }, { do: 'checkpoint' }] });
say('h-high', 79.3, 23.8, -342.6, 5, 5, 'Up here his breath cannot reach you.');
say('h-breath', 86, 10, -336, 18, 6, 'Something breathes down the ravine. Leap when it draws in.');
triggers.push({ id: 'second-shade', cleared: 'd', actions: [{ do: 'spawn', group: 'dd' }] });
cp('cp-ravine2', 86, 12.2, -366, 18, 7);
triggers.push({ id: 'court', zone: zone(86, 21.5, -415, 34, 4, 14), actions: [{ do: 'cutscene', id: 'wood.lion' }] });
triggers.push({ id: 'lion-after', after: 'wood.lion', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Stand before the lion, with the thorns behind you' }, { do: 'hint', text: 'He cannot be fought. But he comes straight, and he cannot turn. Stand on the pale stone.' }] });
cp('cp-rest', 20, 18, -426, 18, 20, undefined, [{ do: 'switch', id: 'lion', on: false }, { do: 'heal' }, { do: 'objective', text: 'The hill. Once more' }]);
cp('cp-wall', -4, 41, -459, 10, 6); cp('cp-wall2', 17, 52, -472, 12, 8);
cp('cp-shoulder', 6, 64, -487, 40, 10);
triggers.push({ id: 'shoulder', zone: zone(4, 66, -508, 48, 6, 38), actions: [{ do: 'spawn', group: 'g' }] });
triggers.push({ id: 'hungry', cleared: 'g', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'spawn', group: 'h' }, { do: 'hint', text: 'After food it is hungrier than before.' }] });
triggers.push({ id: 'ascent', cleared: 'h', after: 'hungry', actions: [{ do: 'switch', id: 'gate-hill', on: false }, { do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'The short ascent' }] });
triggers.push({ id: 'crest', zone: zone(4, 73, -570.5, 16, 8, 15), actions: [{ do: 'cutscene', id: 'wood.wolf' }] });
triggers.push({ id: 'crest-side', zone: zone(-14, 72, -560, 16, 12, 34), actions: [{ do: 'cutscene', id: 'wood.wolf' }] }); // for whoever tries to go round her
triggers.push({ id: 'wolf-after', after: 'wood.wolf', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'switch', id: 'wolf', on: true }, { do: 'strikes', id: 'fall', on: true }, { do: 'objective', text: 'Run' }, { do: 'hint', text: 'Down. Back. Do not stop.' }] });
cp('cp-f0', -40, 57.2, -496, 14, 8, 'wood.wolf'); cp('cp-f1', -54, 46, -420, 12, 8, 'wood.wolf'); cp('cp-f2', -62, 29.5, -320, 12, 8, 'wood.wolf'); cp('cp-f3', -83, 21, -225, 14, 8, 'again'); cp('cp-f4', -86, 14.4, -204, 14, 8, 'wood.wolf');
for (const r of k.rot) for (const [end, delay] of [['', 2.3], ['-far', 4.1]] as const) triggers.push({ id: `crack-${r.id}${end}`, zone: zone(r.x, r.y + 1, r.z, 7, 4, 5), after: 'wood.wolf', delay, actions: [{ do: 'switch', id: r.id + end, on: false }] });
triggers.push({ id: 'cut-off', after: 'wolf', zone: zone(-61.2, 30.4, -288, 16, 6, 8), actions: [{ do: 'strikes', id: 'fall', on: false }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Home, while it is quiet' }] });
triggers.push({ id: 'ahead', after: 'cut-off', zone: zone(-59, 28, -277.5, 18, 7, 9), actions: [{ do: 'cutscene', id: 'wood.ahead' }] });
triggers.push({ id: 'ahead-after', after: 'wood.ahead', actions: [{ do: 'checkpoint' }, { do: 'switch', id: 'wolf-ahead', on: true }, { do: 'objective', text: 'She is before you. Turn aside' }, { do: 'hint', text: 'A log lies over the drop, to the right.' }, { do: 'talk', id: 'wood.silent' }] });
triggers.push({ id: 'hang-back', after: 'wolf-ahead', actions: [{ do: 'switch', id: 'wolf-up', on: true }] });
triggers.push({ id: 'again', after: 'ahead-after', zone: zone(-77, 27, -259, 9, 5, 12), actions: [{ do: 'switch', id: 'wolf-ahead', on: false }, { do: 'switch', id: 'wolf-up', on: false }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'switch', id: 'wolf-again', on: true }, { do: 'strikes', id: 'fall', on: true }, { do: 'objective', text: 'Run' }] }); cp('cp-f5', -58, 6, -58, 12, 6, 'wood.wolf');
// He comes out on the lip, and the clearing below him is not empty. The wolf stops there: she has driven him where she wanted him.
triggers.push({ id: 'home', zone: zone(-22, 2, 12, 17, 5, 30), after: 'wood.wolf', actions: [{ do: 'switch', id: 'wolf-again', on: false }, { do: 'strikes', id: 'fall', on: false }, { do: 'heal' }, { do: 'checkpoint' }, { do: 'spawn', group: 'x' }, { do: 'objective', text: 'They stand in the only way back' }] });
triggers.push({ id: 'one-left', cleared: 'x', after: 'home', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'spawn', group: 'xl' }] });
triggers.push({ id: 'alone', cleared: 'xl', after: 'one-left', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'She has come down' }] });
triggers.push({ id: 'virgil', after: 'alone', delay: 5, actions: [{ do: 'cutscene', id: 'wood.virgil' }] });
triggers.push({ id: 'road', after: 'wood.virgil', actions: [{ do: 'cutscene', id: 'wood.road' }] });
triggers.push({ id: 'virgil-after', after: 'wood.road', actions: [{ do: 'switch', id: 'gate-mouth', on: false }, { do: 'verb', verb: 'sprint', on: false }, { do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Follow him' }] });
// He answers whoever asks, as they walk. Nobody has to stop for it.
const ask = (id: string, z: number, y: number, d: number, after: string, text: string) => triggers.push({ id: `ask-${id}`, zone: zone(0, y + 1.5, z, 14, 5, d), after, interact: text, actions: [{ do: 'talk', id: `wood.${id}` }] });
ask('beast', 22, 0, 17, 'virgil-after', 'Ask him about the beast'); ask('mountain', 22, 0, 17, 'ask-beast', 'Ask him about the hill');
triggers.push({ id: 'dusk', zone: zone(0, 1.5, 36, 14, 5, 8), after: 'virgil-after', actions: [{ do: 'talk', id: 'wood.dusk' }] });
triggers.push({ id: 'refuse', zone: zone(0, -3, 66, 14, 8, 8), after: 'virgil-after', actions: [{ do: 'cutscene', id: 'wood.refusal' }] });
for (const a of ['afraid', 'unworthy', 'sent']) triggers.push({ id: `answer-${a}`, after: 'wood.refusal', chose: { scene: 'wood.refusal', option: a }, actions: [{ do: 'cutscene', id: `wood.answer-${a}` }] });
triggers.push({ id: 'errand', after: 'wood.refusal', actions: [{ do: 'cutscene', id: 'wood.errand' }] });
// She has sent for him, and that is enough to walk on by; the rest he hears at the far side of the boughs, with the drop behind him.
triggers.push({ id: 'errand-after', after: 'wood.errand', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Go after him, over the drop' }, { do: 'talk', id: 'wood.boughs' }] });
triggers.push({ id: 'ladies', zone: zone(0, -7.5, 102.6, 14, 6, 6), after: 'errand-after', actions: [{ do: 'cutscene', id: 'wood.ladies' }] });
triggers.push({ id: 'answer', after: 'wood.ladies', actions: [{ do: 'cutscene', id: 'wood.answer' }] });
say('h-trust', 0, -5.4, 77, 12, 4, 'Step where he steps.');
triggers.push({ id: 'answer-after', after: 'wood.answer', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Enter on the deep and savage way' }, { do: 'talk', id: 'wood.enter' }] });
ask('lady', 101, -9, 5, 'answer-after', 'Ask him who she is'); ask('places', 101, -9, 5, 'ask-lady', 'Ask him where the road goes');
triggers.push({ id: 'exit', zone: zone(0, -7.5, 109, 12, 4, 10), after: 'wood.answer', interact: 'Go down', actions: [{ do: 'verb', verb: 'sprint', on: true }, { do: 'next', level: 'gate' }] });

k.prop('wood.world', 0, 0, 0);

export const WOOD = { lane: LANE, lions: [...LION, 'lion'], gates: ['gate-hill', 'gate-mouth', 'wall-1', 'wall-2', 'wall-3', 'light-stair', 'light-king', 'light-breath'], crowns: [['light-stair', 91, 16, -267], ['light-king', 62.2, 15.4, -271.4], ['light-breath', 111, 16, -236]] as [string, number, number, number][], forms: k.forms, falls: k.falls, ramps: k.ramps, runs: k.runs, route: k.route.map(q => q.p) };
export default level(k, {
  id: 'wood', title: 'The Dark Wood', canto: 'Cantos I–II', spawn: at(0, 0, 14), yaw: 0, killY: -14, enemies, triggers,
  mood: { sky: 0x0b1218, fog: 0x1c2a30, fogDensity: 0.006, mist: 0.3, key: 0xcfdde8, keyDir: at(-0.34, 0.6, -0.72), ambient: 0x747d7c, accent: 0x63503c, weather: 'none' },
  leaps: [{ zone: zone(-5, 9.4, -85, 4.8, 3, 4.8), to: at(-6, -2, -100) }, { zone: zone(49.5, 13.2, -204, 5.4, 3, 6.4), to: at(63, -8, -207) },
    { zone: zone(85.6, 16, -264.6, 2.5, 3, 7), to: at(77, -8, -262) }, { zone: zone(60.6, 15.2, -272.8, 2.8, 3, 6.6), to: at(60, -8, -256) }, { zone: zone(109, 16, -238.8, 7, 3, 1.8), to: at(97, -8, -246) },
    { zone: zone(99.5, 41, -267.7, 4.4, 3, 1.8), to: at(92, -8, -277) }],
  winds: [
    { zone: zone(86, 13, -371, 22, 18, 66), dir: at(0, 0, 1), strength: 12, period: 6, on: 1.8, phase: 0 },
    { zone: zone(39.6, 24, -420, 35.2, 22, 34), dir: at(-1, 0, 0), strength: 12, period: 5.5, on: 3, phase: 0 },
  ],
  // On a wall the lens falls back, so that there is a man on a height and not a back against a stone: how far up it goes, and how far down.
  views: ([[0, 5.6, -59, 7, 7, 3], [0, 10.4, -193.6, 36, 5.6, 3], [87, -2, -299.8, 7, 8, 3], [86, 6.4, -304, 12, 6, 3], [16, 24.6, -444.5, 14, 10, 3], [-5, 36.4, -452, 8, 9, 3], [20, 47.4, -462.6, 6, 9, 3], [4, 58.8, -480, 48, 10, 3], [89, -1.4, -242.6, 10, 12, 3], [86, 10.4, -387.6, 10, 6, 11]] as const).map(([x, y, z, w, h, d], i) => ({ id: `height-${i}`, zone: zone(x, y, z, w, h, d), dist: 8.2, fov: 62 })),
  // One move to a foe, and none of it said before he can use it. The beasts teach what no blade is any good for.
  teaches: [
    { foes: 'a', only: ['strike', 'dodge'] }, { foes: 'z', only: ['strike', 'parry'] }, { foes: 'b', only: ['parry', 'riposte', 'finish'] }, { foes: 'c', only: ['wheel', 'lock', 'dodge'] }, { foes: 'k', only: ['break', 'finish'] },
    { foes: 'd', only: ['arrow'] }, { foes: 'r', only: ['arrow'] }, { foes: 'dd', only: ['riposte', 'finish', 'drive'] }, { foes: 'e', only: ['dodge'] }, { foes: 'f', only: ['rise'] }, { foes: 'g', only: ['drive', 'special'] },
  ],
  // Going up, the hill itself is thrown at him: a dead tree and a great stone, pushed off the shelf above by something he sees only as a shape. Going down, she leaps at his back, or a tree comes down across him.
  perils: ([['wolf', 0, 0.5, 'trunk', 1], ['wolf', 1, 0.42, 'spring', -1], ['wolf', 2, 0.45, 'spring', 1], ['wolf', 4, 0.4, 'trunk', -1], ['wolf', 5, 0.25, 'spring', 1], ['wolf-again', 7, 0.62, 'spring', -1], ['wolf-again', 8, 0.16, 'trunk', 1], ['wolf-again', 10, 0.35, 'spring', 1], ['wolf-again', 11, 0.58, 'trunk', -1], ['wolf-again', 12, 0.42, 'spring', -1]] as const).map(([chase, i, u, kind, side], n): Peril => {
    const { a, b } = k.runs[i], at = [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * u); return { id: `peril-${n + 1}`, chase, kind, side, ask: kind === 'spring' ? 'dodge' as const : 'jump' as const, secs: 1.05, damage: 34, zone: zone(at[0], at[1] + 1.5, at[2], 13, 5, 3) }; }).concat(
    // And the last: the hill ends, five metres over the place he woke in, and her jaws close on the air behind him.
    [{ id: 'peril-hill1', kind: 'trunk', side: 1, ask: 'jump', secs: 1.05, damage: 26, zone: zone(12.6, 31.5, -450, 1.4, 4, 9) },
    { id: 'peril-hill2', kind: 'boulder', side: 1, ask: 'dodge', secs: 1.05, damage: 26, zone: zone(17, 53.5, -473, 1.4, 4, 12) },
    { id: 'peril-brink', chase: 'wolf-again', kind: 'brink', side: 1, ask: 'jump', yaw: -Math.PI / 2, secs: 1.05, damage: 34, zone: zone(-39.6, 6.6, 12, 2.4, 5, 18) }]),
  strikes: [
    { id: 'eye1', what: 'weight', beast: true, lead: 0.95, every: 1.6, warn: 0.95, radius: 1.8, damage: 14, zone: zone(10.5, 14.5, -201, 11, 4, 9) },
    { id: 'eye2', what: 'weight', beast: true, every: 1.1, warn: 0.95, radius: 1.8, damage: 14, zone: zone(21.6, 14.5, -196, 9.6, 4, 12) },
    { id: 'eye3', what: 'weight', beast: true, every: 0.7, warn: 0.95, radius: 1.8, damage: 14, zone: zone(33.4, 14.5, -185.5, 3.2, 4, 4) },
    { id: 'eye4', what: 'weight', beast: true, every: 0.7, warn: 0.95, radius: 1.8, damage: 14, zone: zone(39.4, 14.5, -184.6, 3, 4, 4) },
    // Down the wide stretches of the flight she runs beside him and springs across his way. Never on a log or a leap, where there is no aside.
    ...k.runs.map(({ a, b }) => ({ id: 'fall', what: 'weight' as const, beast: true as const, lead: 1, every: 2.6, warn: 1.1, radius: 2.3, damage: 24, zone: zone((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 3, (a[2] + b[2]) / 2, Math.abs(a[0] - b[0]) + 13, Math.abs(a[1] - b[1]) + 10, Math.abs(a[2] - b[2]) * 0.66) })),
  ],
});
