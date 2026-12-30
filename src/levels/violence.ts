// NEEDS: broken arch 6 m; bridge quay in two pieces, 9 m each, 3.4 m over the water; colossal drowned heads, half sunk, 3.4 m across (3 kinds); a horn on a post;
// leaning rock with a 7 x 5 m hollow under it (4); sluice gate with a wheel, dry and running; thorn trees without leaves (5) and a torn bush; a centaur to ride, wading;
// flames in a standing wall 6 m high; naked runners (3) and a seated one with a purse; hounds; stone margin of a canal, whole and broken.
import type { GuardianSpec } from '../sim/guardians/types.ts';
import type { Mood, Mover, Strikes } from '../sim/types.ts';
import { at, Kit, level, zone } from './kit.ts';
import { NOW_AND_THEN } from '../sim/rivals/rivals.ts';
import type { Mouth, Prop, PropKind } from '../sim/horde/horde.ts';
import { BANK, CENTAURS, FALL, FIELD, FORD, HEDGES, KINDLE, KINGS, LEES, P, PURSES, QUAY, RING, TRUNKS, WALLS, WEEPERS, Y } from './violence/places.ts';
import { IDA } from '../story/violence/crete.ts';
import { edge } from './violence/brink.ts';
import { HERE, stands } from './springs.ts';

/** Three lands, three laws (Inferno 12-17). The river burns whoever enters, the wood is not to be broken, the sand punishes whoever stops.
 *  Solids are hidden: `violence.land` in render/props draws every one of them, merged. Their skin is for footsteps. */
const k = new Kit();
/** What each solid is made of, for the dressing. */
export const MATTER = new Map<string, string>();
const FOOT: Record<string, string> = { masonry: 'masonry', margin: 'masonry', marble: 'marble', earth: 'earth', loam: 'earth', sand: 'sand', trunk: 'bark', thicket: 'bark', hedge: 'bark' };
type Extra = { climb?: boolean; yaw?: number; round?: boolean };
const rock = (m: string, x: number, top: number, z: number, w: number, d: number, h: number, o: Extra = {}) => { const s = k.slab(x, top, z, w, d, h, { climb: o.climb, yaw: o.yaw, skin: FOOT[m] ?? 'rock' }); s.hidden = true; if (o.round) s.round = true; MATTER.set(s.id, m); return s; };

// --- I. The ruin (12.1-45) ---------------------------------------------------
rock('rock', 0, 0, 0, 14, 16, 22);
rock('rock', -1, 0.4, -14.5, 5, 4, 22); k.go('run', 0, 0, -4); k.go('run', -1, 0.4, -14.5);
rock('rock', 3, -1, -22.5, 5, 5, 21); k.go('run', 3, -1, -22.5);
rock('masonry', 3, 9, -30.5, 12, 4, 31, { climb: true }); k.go('climb', 3, 9, -30.5);     // the labyrinth's last wall, and the first sight of all three lands
rock('rock', 3, Y.brow - 0.9, -34.8, 13, 4.6, 14);                                          // fallen stone under the wall: whoever misses the leap can walk on
rock('void', 0, -22, -12, 60, 60, 2);                                                        // the chasm: a fall here is final
rock('rock', 0, Y.brow, -52, 46, 30, 18);                                                    // the Minotaur's brow: 30 x 30 m left bare for him, by docs/GUARDIANS.md
for (const s of [-1, 1]) { rock('masonry', s * 19.5, Y.brow + 4.2, -44, 1.6, 9, 5, { climb: true }); rock('masonry', s * 20, Y.brow + 3, -58, 1.6, 7, 4, { climb: true }); }
rock('masonry', -9.5, Y.brow + 3.4, -67.6, 24, 1.8, 5, { climb: true }); rock('masonry', 14.5, Y.brow + 5, -67.6, 14, 1.8, 7, { climb: true });   // the labyrinth's end, and one way through it
k.go('run', 2, Y.brow, -42); k.go('run', 5, Y.brow - 3.5, -70.5, 1.6);
const GUARDIANS: GuardianSpec[] = [
  { kind: 'minotaur', id: 'minotaur', wake: 'violence.minotaur', p: at(5, Y.brow, -61), yaw: Math.PI, arena: zone(0, Y.brow + 2, -51.5, 30, 6, 29),
    bars: [{ p: at(-14.4, Y.brow, -52), yaw: Math.PI / 2, w: 5, h: 4, d: 0.8 }, { p: at(14.4, Y.brow, -50), yaw: -Math.PI / 2, w: 5, h: 4, d: 0.8 }, { p: at(5, Y.brow, -67.2), yaw: 0, w: 5, h: 4.4, d: 1.5 }], passage: zone(5, Y.brow + 1.5, -70, 5, 4, 3.4) },
  { kind: 'geryon', id: 'geryon', wake: 'violence.mount', mount: zone(40, Y.ledge + 1, -596.5, 5, 3, 5), p: P.mooring, yaw: Math.PI, centre: P.well, radius: 28, turns: 5.4, land: P.land },
];

// The landslide: drops of at most 5 m, taken at a run, with stones coming after you.
const DROPS = [3.5, 4.5, 4, 5, 3.5, 4.5, 4, 5, 4, 4.5, 3.5], SWAY = [5, 1, -4, -9, -4, 2, 8, 5, -1, -7, -3];
let y: number = Y.brow, z = -72;
DROPS.forEach((d, i) => {
  y -= d; const wide = i % 4 === 3 ? 18 : 12, deep = i % 4 === 3 ? 9 : 6.4;
  rock('scree', SWAY[i], y, z - (deep - 6.4) / 2, wide, deep, 14); k.go('run', SWAY[i], y, z - (deep - 6.4) / 2 - 0.6, 1.6);
  if (i === 5 || i === 8) rock('scree', SWAY[i], y + 0.9, z - 1.4, 5, 0.9, 1.6);              // boulders to vault without breaking stride
  z -= deep + (i % 3 === 1 ? 3 : 2.1);
});
rock('scree', 5, Y.brow - 3.5, -67.9, 12, 1.9, 14);                                            // no slot between the passage and the first stone
export const SLIDE = { end: z };

// --- II. The river of blood (12.46-139) ----------------------------------------
rock('earth', 0, Y.bank, (z + 3 - 200) / 2, 64, Math.abs(z + 3 + 200), 24);
rock('rock', 20, Y.bank + 2.4, -183, 14, 7, 5); rock('rock', -26, Y.bank + 2, -181, 9, 8, 4); rock('rock', 6, Y.bank + 1.1, -186, 5, 1, 2);
k.go('run', -2, Y.bank, -181); k.wait(0, Y.bank, -185, 'bankClear', 12); k.go('interact', P.chiron.x + 2.5, Y.bank, P.chiron.z);
// A horse and a man's breast above it: nobody runs or falls through them.
CENTAURS.forEach((c, i) => { k.slab(c.x, c.y + 1.9, c.z, 1.1, 2.6, 1.9, { id: `centaur${i}`, yaw: c.yaw, skin: 'none', hidden: true }); });
rock('void', 0, -64, -246, 140, 92, 2);                                                      // the bed: far enough down that the blood keeps what it takes
KINGS.forEach(([x, kz, r, top], i) => { rock('king', x, top, kz, r * 2, r * 2, top + 64, { climb: i === 2, round: true }); if (i < 3) k.go(i === 2 ? 'climb' : 'run', x, top, kz); if (i !== 2) return;
  rock('king', -1.5, -41.8, -235.5, 7, 5, 22, { round: true }); k.go('run', -1.5, -41.8, -235.5);             // the drowned king's shoulder
  rock('masonry', 4, -46, -251.5, 28, 25, 18); rock('masonry', -4, -42.4, -249, 3, 5, 5, { climb: true }); rock('masonry', 11, -43, -254, 5, 3, 4, { climb: true }); rock('masonry', 4, -45, -258, 5, 0.8, 1.4);
  k.go('fight', 4, -46, -251); k.go('climb', -4, -42.4, -249); });
// While they fight on the bank the blood heaves over the nearest crown, so that nobody leaves by the river.
k.jet(zone(KINGS[0][0], KINGS[0][3] + 0.9, KINGS[0][1], 6, 3.4, 6), { id: 'swell', rest: 0, warn: 0, on: 1, dps: 60 });
// He must be called. Drowned heads heave up and down between the isle and a watch-stone in the open river; from its top a horn carries to the ford, and one long leap brings you home.
export const HEADS: Mover[] = [[21.4, -258], [26.6, -262.6], [32.2, -258.8]].map(([x, hz], i) => k.mover(rock('king', x, -47.75, hz, 3.4, 3.4, 9), [at(0, 0, 0), at(0, 3, 0)], { id: `head${i}`, speed: 2.2, pause: 0.4, phase: 7 - i }));
k.go('run', 16, -46, -257); for (const h of HEADS) k.ride(h, 1, 1.2);
rock('masonry', P.horn.x, P.horn.y, P.horn.z, 5, 5, 24, { climb: true }); rock('masonry', 30.5, -40.6, -249, 3, 3, 24, { climb: true }); rock('masonry', 23.4, -42.4, -250, 3, 3, 24);
k.go('climb', P.horn.x, P.horn.y, P.horn.z); k.go('interact', P.horn.x, P.horn.y, P.horn.z); k.go('run', 30.5, -40.6, -249); k.go('run', 23.4, -42.4, -250); k.go('run', 14, -46, -252); k.go('run', -8, -46, -261.5);
// The river takes whoever is in it, swimming or clinging to a wall (12.101).
k.sand(zone(0, -56, -246, 140, 16.7, 91), { id: 'blood', dps: 60, ground: false });
// The last reach is carried: "Give us some one of thine ... who may carry this one on his back" (12.93-95). He goes over and comes back, so no one is left behind.
const back = k.slab(P.nessus.x, P.nessus.y, P.nessus.z, 2.6, 3.4, 1.4, { id: 'nessus', skin: 'none' });
// The river heaves over the second crown. The first stays dry: that is the place to watch from.
{ const [x, kz, r, top] = KINGS[1]; k.jet(zone(x, top + 0.9, kz, r * 2, 3.4, r * 2), { id: 'heave', rest: 3.6, warn: 1.1, on: 1.1, dps: 60 }); }
// Half way over a quay stands across the ford. He wades round by the end where it boils; whoever is on his back must go over the top and meet him.
const off = (x: number, y: number, z: number) => at(x - P.nessus.x, y, z - P.nessus.z);
const ford = k.mover(back, [at(0, 0, 0), off(-21, 0, QUAY.z + 3.4), off(-29.3, 0.1, QUAY.z + 3.4), off(-29.3, 0.1, QUAY.z - 3.4), off(-5, 0, QUAY.z - 3.4)], { id: 'ford', mode: 'once', speed: 6, pause: 0.6, off: true });
// He waits behind the quay as long as it takes; the last reach is a second block in the same place, so that he starts only with you on his back; and he comes back for whoever slips off.
const on = k.slab(-5, P.nessus.y, QUAY.z - 3.4, 2.6, 3.4, 1.4, { id: 'nessus2', skin: 'none', off: true });
const reach = k.mover(on, [at(0, 0, 0), at(2, 0.2, -4.6), at(2, 0.3, FORD - QUAY.z + 3.4)], { id: 'reach', speed: 3, pause: 2, off: true });
rock('masonry', -21.5, QUAY.top, QUAY.z, 9, 3, 20, { climb: true }); rock('masonry', -6.7, QUAY.top, QUAY.z, 9.4, 3, 20, { climb: true });   // broken in the middle: a leap of 5.6 m
k.jet(zone(-31, -45, QUAY.z, 9.4, 4.6, 13), { id: 'boil', rest: 0, warn: 0, on: 1, dps: 60 });
k.ride(ford, 1, 1.2); k.go('climb', -21, QUAY.top, QUAY.z); k.go('run', -9, QUAY.top, QUAY.z); k.wait(-6, QUAY.top, QUAY.z, 'round', 1.2); k.ride(ford, 4, 1.4); k.ride(reach, 2, 1.2);
// The hard secret: along the quay, over the boil by one stump, to the shade who stands alone (12.118-120).
rock('masonry', -33.2, QUAY.top - 0.2, QUAY.z, 3.2, 3.2, 20, { climb: true }); rock('masonry', P.guy.x, P.guy.y, P.guy.z, 5, 5, 20, { climb: true });

// --- III. The wood (13.1-14.3). No foes, no strikes, nothing to win --------------
rock('loam', 0, Y.bank, -316, 64, 48, 20); rock('loam', 0, Y.bank - 1.1, -343, 64, 6, 20); rock('loam', 0, Y.bank, -369, 64, 46, 20);
for (const s of [-1, 1]) rock('thicket', s * 30, Y.bank + 9, -342, 8, 100, 12);
for (const [x, tz, s] of TRUNKS) rock('trunk', x, Y.bank + 7, tz, 0.9 * s, 0.9 * s, 8);
for (const [x, hz, w] of HEDGES) rock('hedge', x, Y.bank + 4, hz, w, 1.4, 5);
k.go('run', 0, Y.bank, -297); for (const i of WEEPERS) k.go('interact', TRUNKS[i][0] + 1.3, Y.bank, TRUNKS[i][1] + 1); k.go('run', 5, Y.bank, -328);
k.go('run', 6.6, Y.bank, -331); k.go('run', 6, Y.bank, -337); k.go('run', 0, Y.bank - 1.1, -343, 1.4); k.go('run', -9, Y.bank, -349);
k.go('run', P.chase.x, Y.bank, P.chase.z - 1);
for (const [x, tz] of LEAVES()) k.go('interact', x, Y.bank, tz);
k.go('interact', P.bush.x + 1.4, Y.bank, P.bush.z + 1.2);
// The she-mastiffs (13.124-129) hunt two shades past you, never you. That stays a scene: nothing in this wood is fought or fled from by the player.
rock('rock', 0, -41, -396, 66, 8, 20, { climb: true }); k.go('climb', 0, -41, -396);          // the confine: a stone lip, and the whole burning plain beyond it

// --- IV. The sand (14.4-16.90) -------------------------------------------------
rock('sand', 0, Y.sand, -476, 120, 152, 12);
const dike = (from: number, to: number) => { for (const s of [-3.2, 3.2]) rock('margin', P.brook + s, Y.dike, (from + to) / 2, 3, from - to, 4); rock('channel', P.brook, Y.dike - 0.9, (from + to) / 2, 3.4, from - to, 3); };
dike(-400, -428);
k.go('run', -11.5, -41, -397.5); k.go('run', -12.8, Y.dike, -404); k.go('run', -12.8, Y.dike, -426);
rock('margin', 13, Y.dike, -462, 26, 24, 4); rock('masonry', 22.5, Y.dike + 3.4, -451.2, 6, 1.8, 6, { climb: true }); rock('masonry', 9, Y.dike + 1, -458, 5, 0.8, 1.6);  // a stranded pier of the old works
// The field. Here the fire comes down all at once, then the sand under the rocks takes light: neither the open nor the shelter can be kept (14.37-39).
// Two old sluices still hold the stream back. Open them in either order, and the water puts out the fire that bars the plain (14.90).
for (const [x, lz, w, d] of LEES) { rock('butte', x, Y.sand + 5, lz, w + 1.6, d + 1.6, 1.3); rock('butte', x, Y.sand + 4, lz - d / 2 - 0.5, w + 1, 1, 4.5); k.sand(zone(x, Y.sand + 0.7, lz, w, 1.8, d), { ...KINDLE, id: `kindle${x}`, dps: 40 }); }
k.jet(zone(0, Y.sand + 1.5, (FIELD.z0 + FIELD.z1) / 2, FIELD.x1 - FIELD.x0, 3.4, FIELD.z1 - FIELD.z0), { ...FALL, id: 'fall', dps: 55, lee: [...LEES, [13, -462, 26, 24] as const, [P.sluiceW.x, P.sluiceW.z, 8, 7] as const, [P.sluiceE.x, P.sluiceE.z, 8, 7] as const].map(([x, lz, w, d]) => zone(x, Y.sand + 2, lz, w, 6, d)) });
WALLS.forEach((w, i) => k.jet(zone(0, Y.sand + 3.5, w, 124, 8, 4.4), { id: `wall${i}`, rest: 0, warn: 0, on: 1, dps: 1500 }));
for (const q of [P.sluiceW, P.sluiceE]) { rock('masonry', q.x, q.y, q.z, 8, 7, 4); rock('masonry', q.x, q.y + 3.2, q.z - 2.6, 5, 1.2, 4); }
k.go('run', LEES[0][0], Y.sand, LEES[0][1], 1.6); k.go('interact', P.sluiceW.x, Y.dike, P.sluiceW.z); for (const l of [LEES[1], LEES[3]]) k.go('run', l[0], Y.sand, l[1], 1.6);
k.go('run', 3, Y.dike, -465); k.go('fight', 13, Y.dike, -462); k.go('run', 24, Y.dike, -468);
k.go('run', LEES[2][0], Y.sand, LEES[2][1], 1.6); k.go('interact', P.sluiceE.x, Y.dike, P.sluiceE.z); k.go('run', LEES[2][0], Y.sand, LEES[2][1], 1.6); k.go('run', 24, Y.dike, -468); k.go('run', 2, Y.dike, -470);
dike(-484, -512);
k.go('run', -12.8, Y.dike, -488); k.go('run', -19.2, Y.dike, P.brunetto.z);
k.go('run', -19.2, Y.dike, -510.5); k.go('run', -14, Y.sand, -522, 1.6);
// "Formed of themselves a wheel, all three of them" (16.21): they may not stop, so whoever would hear them must run the ring with them.
const TREAD = [0, 1, 2, 3].map(i => { const a = Math.PI + i * Math.PI / 2; return at(P.wheel.x + Math.cos(a) * RING, Y.sand, P.wheel.z - Math.sin(a) * RING); });
for (let i = 0; i < 6.5; i += 0.5) { const a = Math.PI + i * Math.PI / 2; k.go('run', P.wheel.x + Math.cos(a) * RING, Y.sand, P.wheel.z - Math.sin(a) * RING, 1.8); }
// The secret: a black butte in the open sand, and one who will not lie still under the fire (14.46-72).
rock('butte', 36, -39, -446, 6, 6, 9, { climb: true }); rock('butte', 44, P.capaneus.y, -456, 12, 9, 20, { climb: true }); rock('body', 43.6, P.capaneus.y + 1.2, -458.6, 9.4, 1.8, 1.2);

// --- V. The verge and the pit (16.91-17.136) -----------------------------------
rock('marble', 0, Y.verge, -562, 70, 20, 112); k.go('run', -2, Y.verge, -556); const BRINK = edge(k); k.go('fight', -10, Y.verge, -561); k.go('run', P.cord.x, Y.verge, P.cord.z);
// "Now go and see their state ... till thou returnest I will speak with him" (17.38-42). He goes alone, along the very edge, among those who sit there; the last of the fire is blown over them in gusts.
[[9.3, 0], [14, 1.7]].forEach(([x, phase], i) => k.jet(zone(x, Y.verge + 1, -565.5, 3, 3, 13), { id: `gleed${i}`, off: true, rest: 2.4, warn: 0.9, on: 1, phase, dps: 45 }));
for (const x of PURSES) k.go('interact', x, Y.verge, -567.4); k.go('run', 24, Y.verge, -564);
rock('marble', 48, Y.sand + 6.5, -553.4, 26, 2.4, 14); rock('marble', 40, Y.verge - 2, -563, 10, 14, 110); k.go('run', 40, Y.verge - 2, -564); rock('marble', 40, Y.ledge, -577, 10, 14, 108); rock('marble', 40, Y.ledge, -592, 6, 16, 4); k.go('run', 40, Y.ledge, -588); k.go('run', 40, Y.ledge, -596.5); k.go('run', P.land.x, Y.floor, P.land.z, 2);
// The spur reaches 14 m into the pit, so that he lies on his circle of 28 m. All else within 42 m of P.well is empty air for his flight.
rock('floor', P.well.x, Y.floor, P.well.z, 92, 92, 6); k.go('interact', 18, Y.floor, -664);

// The piles can be gathered in any order. The last, by the edge of the wood, is what opens the giving back: whoever finds only that one has still done enough.
function LEAVES(): [number, number][] { return [[-5, -357.5], [-7.5, -367.5], [-18.5, -365]]; }
export const LEAF_PILES = LEAVES();

const DRESS = ['air', 'land', 'rubble', 'walls', 'river', 'boiled', 'centaurs', 'wood', 'harpies', 'hounds', 'brook', 'brink', 'snow', 'herds', 'race', 'usurers', 'cord', 'geryon', 'fires', 'shaft', 'wheel', 'guy', 'horn', 'purses'];
for (const d of DRESS) k.prop(`violence.${d}`, 0, 0, 0);
k.prop('violence.nessus', 0, 0, 0); k.prop('violence.crete', IDA.x, IDA.y, IDA.z);
k.prop('violence.capaneus', P.capaneus.x + 0.6, P.capaneus.y, P.capaneus.z - 2.6);
[...LEAF_PILES, [P.bush.x + 0.4, P.bush.z + 0.6]].forEach(([x, lz], i) => k.prop(`violence.leaves${i}`, x, Y.bank, lz));
k.prop('violence.wound', TRUNKS[9][0] - 0.35, Y.bank + 1.62, TRUNKS[9][1] + 0.25, -0.5);

/** "Whatever soul emerges out of the blood, more than his crime allots" (12.74-75): they climb out along the brink, and what is thrown back stays in. */
const X1 = { x: 1, z: 0 }, brink = (x: number, wide: number): Mouth => ({ from: at(x, Y.blood - 1.6, -204), to: at(x, Y.bank, -196.5), wide, along: X1 }), T = (kind: PropKind, x: number, z: number, yaw = 0, size = 1): Prop => ({ kind, x, y: Y.bank, z, yaw, size });
const RISEN = Array.from({ length: BANK.many }, (_, i) => ({ id: `r${i}`, kind: 'umbra' as const, p: at(0, Y.bank, -196.5), yaw: Math.PI, group: 'risen', dormant: true, rank: 'common' as const }));
const MOOD: Mood = { sky: 0x0b0607, fog: 0x1c0d0d, fogDensity: 0.009, key: 0xffa36b, keyDir: at(-0.6, 0.6, 0.42), ambient: 0x4b4452, accent: 0x5a160c, weather: 'none' };
/** Fire falls where you were going to be half a second from now. Sprint and it lands behind you; walk or stand and it does not (14.28-39, 15.37-39). */
const fire = (id: string, every: number, warn: number, radius: number, z0: number, z1: number): Strikes => ({ id, every, warn, radius, damage: 14, zone: zone(0, Y.sand - 0.2, (z0 + z1) / 2, 120, 2.4, z1 - z0) });

k.solids.push(...stands('violence')); k.prop('braziers:violence', 0, 0, 0);
export default level(k, {
  springs: HERE.violence,
  id: 'violence', heavy: [{ c: at(47, -44, -549), h: at(16, 14, 9) }], rivals: NOW_AND_THEN, title: 'Blood, Thorn and Fire', canto: 'Cantos XII–XVII', mood: MOOD, spawn: at(0, 0, 5), yaw: 0, killY: -190,
  guardians: GUARDIANS,
  turners: true, horde: { group: 'risen', start: BANK.start, most: BANK.most, grow: BANK.grow, after: 'bankWave', until: 'violence.chiron', ebb: 'bankClear', climb: true, endless: true, water: Y.blood, liquid: 'blood', within: { x: 31, z: 15.8, c: { x: 0, z: -184 } },
    // Those "who dealt in bloodshed and in pillaging" (12.105) are the great ones among them.
    beats: [{ at: BANK.first, group: 'tyrant' }, { at: BANK.second, group: 'tyrants', after: 'tyrant' }], mouths: [brink(-27.5, 2.5), brink(-6, 4), brink(5, 5), brink(17, 5)],
    things: [T('stake', -6, -194), T('stake', 9.5, -194.2), T('barricade', 0.5, -192.6, 0.1), T('barricade', -12, -186, 0.7), T('rack', -17, -179, 0.6), T('barrel', -14, -174), T('barrel', -14.8, -174.8, 1), T('cart', 4.6, -176.5, 0.5)] },
  // Down from Capaneus' rock, into the ash that has drifted against it. `into` is for the signs (docs/WAY.md); until they know it, leaves fall.
  leaps: [{ zone: zone(39.4, P.capaneus.y + 1, -454.2, 3.4, 3, 5), to: at(30.6, Y.sand, -454.6), into: 'ash' }],
  strikes: [
    { id: 'shafts', what: 'shaft', every: 3, warn: 0.95, radius: 2, damage: 7, all: true, zone: zone(0, Y.bank + 4, -184, 64, 16, 34) },
    // "Shooting with shafts whatever soul emerges" (12.74): all through the fight, and then all of them at once.
    { id: 'hunt', what: 'shaft', every: 1.4, warn: 0.6, radius: 1.2, damage: 4, all: true, hunts: true, zone: zone(0, Y.bank + 4, -184, 64, 16, 34) }, { id: 'volley', what: 'shaft', every: 0.12, warn: 0.5, radius: 1.5, damage: 0, all: true, hunts: true, zone: zone(0, Y.bank + 4, -184, 64, 16, 34) },
    { id: 'stones', what: 'weight', every: 1.3, warn: 1, radius: 2.1, damage: 15, zone: zone(0, -18, -118, 60, 50, 100) },
    { id: 'arrows', every: 1.9, warn: 0.9, radius: 1, damage: 9, zone: zone(0, Y.bank + 4, -186, 64, 16, 34) },
    fire('fire0', 0.95, 0.95, 1.8, -428, -400), fire('fire', 0.95, 0.95, 1.8, -551, -482), fire('fire2', 2.3, 1.15, 2.4, -551, -482),
  ],
  enemies: [
    /* Rinier Pazzo (12.136-137), who made upon the highways so much war, still watches a road. */ { id: 'pazzo', name: 'pazzi', ebbs: true, kind: 'umbra', p: at(-4, Y.bank, -176.5), yaw: 0, group: 'road' },
    ...RISEN, { id: 'tyrant1', kind: 'brute', p: at(4, Y.bank, -196), yaw: Math.PI, group: 'tyrant', dormant: true }, { id: 'tyrant2', kind: 'brute', p: at(-7, Y.bank, -196), yaw: Math.PI, group: 'tyrants', dormant: true }, { id: 'tyrant3', kind: 'brute', p: at(17, Y.bank, -196), yaw: Math.PI, group: 'tyrants', dormant: true },
    { id: 'i1', kind: 'umbra', p: at(2, -46, -254), yaw: Math.PI, group: 'isle' }, { id: 'i3', kind: 'umbra', p: at(6, -46, -260), yaw: Math.PI, group: 'isle2', dormant: true }, { id: 'i4', kind: 'archer', p: at(-4, -42.4, -249), yaw: Math.PI, group: 'isle2', dormant: true, rank: 'common' },
    { id: 's2', kind: 'umbra', p: at(17, Y.dike, -459), yaw: 1.6, group: 'pier' }, { id: 's3', kind: 'hound', p: at(20, Y.dike, -470), yaw: 1.6, group: 'pier2', dormant: true }, { id: 's4', kind: 'hound', p: at(19, Y.dike, -455), yaw: 1.6, group: 'pier2', dormant: true },
    ...BRINK.enemies,
  ],
  triggers: [
    { id: 'start', actions: [{ do: 'objective', text: 'Go down by the broken cliff' }] },
    { id: 'view', zone: zone(3, 10, -30.5, 12, 3, 4), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'River, wood and sand. Each has its own law' }] },
    { id: 'brow', zone: zone(0, Y.brow + 1, -44, 34, 4, 14), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'violence.minotaur' }, { do: 'objective', text: 'Run to the passage' }] },
    { id: 'passage', zone: zone(5, 2, -71, 12, 14, 7), after: 'minotaur.won', actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'stones', on: true }, { do: 'objective', text: 'Run. The mountain is moving' }, { do: 'hint', text: 'Hold sprint. The stones fall where you slow down' }] },
    { id: 'slide2', zone: zone(0, -21, -108, 60, 12, 14), actions: [{ do: 'checkpoint' }] },
    { id: 'foot', zone: zone(0, Y.bank + 5, -172, 64, 12, 12), actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'strikes', id: 'stones', on: false }, { do: 'strikes', id: 'arrows', on: true }, { do: 'objective', text: 'Get off the open slope. The archers have seen you' }, { do: 'hint', text: 'Rinier Pazzo made the highways a war, and he watches a road still. He has not heard you' }] },
    { id: 'bankWave', zone: zone(0, Y.bank + 1, -186, 64, 4, 16), actions: [{ do: 'strikes', id: 'arrows', on: false }, { do: 'strikes', id: 'shafts', on: true }, { do: 'strikes', id: 'hunt', on: true }, { do: 'checkpoint' }, { do: 'objective', text: 'They are climbing out of the blood. Throw them back' }, { do: 'hint', text: 'The centaurs shoot whatever leaves the blood. Draw them under the arrows, and step aside' }] },
    { id: 'bank2', slain: 30, after: 'bankWave', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'hint', text: 'What goes back into the blood stays there, and the great ones bleed under the arrows too' }] },
    { id: 'bank3', cleared: 'tyrant', after: 'bank2', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'hint', text: 'Hold {hand} by the fallen rock to lift it. Thrown stone brings down what is heavy' }] },
    { id: 'bank4', cleared: 'tyrants', after: 'bank3', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'The tyrants are down, and Chiron has seen it. Hold the brink' }] },
    { id: 'bankClear', after: 'bank4', delay: 14, actions: [{ do: 'strikes', id: 'shafts', on: false }, { do: 'strikes', id: 'hunt', on: false }, { do: 'strikes', id: 'volley', on: true }, { do: 'switch', id: 'swell', on: false }, { do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Speak to Chiron at the water' }, { do: 'hint', text: 'Chiron lifts his hand, and every bow is drawn. The rest go back to their measure' }] },
    { id: 'chiron', zone: zone(P.chiron.x + 3, Y.bank + 1, P.chiron.z + 1, 8, 4, 8), after: 'bankClear', interact: 'Answer Chiron', actions: [{ do: 'strikes', id: 'volley', on: false }, { do: 'cutscene', id: 'violence.chiron' }, { do: 'checkpoint' }, { do: 'objective', text: 'Cross on the crowns of the drowned kings' }, { do: 'hint', text: 'The blood gives nothing back' }] },
    { id: 'isle', zone: zone(4, -45, -246, 28, 4, 14), actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Nessus waits for a call. Reach the horn on the watch-stone' }] },
    { id: 'isleSecond', cleared: 'isle', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'spawn', group: 'isle2' }] },
    { id: 'isleClear', cleared: 'isle2', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'hint', text: 'The heads rise and sink. Leap when they are high' }] },
    { id: 'called', zone: zone(P.horn.x, P.horn.y + 1, P.horn.z, 5, 3, 5), interact: 'Blow the horn', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Nessus will carry you. Leap to his back' }] },
    { id: 'early', zone: zone(P.nessus.x, P.nessus.y + 0.8, P.nessus.z - 0.4, 2.4, 1.8, 2.4), after: 'isle', actions: [{ do: 'hint', text: 'He moves only for the horn on the watch-stone' }] },
    { id: 'carried', zone: zone(P.nessus.x, P.nessus.y + 0.8, P.nessus.z - 0.4, 2.4, 1.8, 2.4), after: 'called', delay: 0.6, actions: [{ do: 'switch', id: 'ford', on: true }, { do: 'hint', text: 'He goes round by the boiling end. Go over the quay, and meet him' }] },
    { id: 'quay', zone: zone(-14, QUAY.top + 1, QUAY.z, 24, 3, 3), after: 'carried', actions: [{ do: 'checkpoint' }] },
    { id: 'round', after: 'carried', delay: 10.6, actions: [{ do: 'hint', text: 'He is round. Drop to his back' }] },
    { id: 'met', zone: zone(-5, P.nessus.y + 0.4, QUAY.z - 3.6, 2.4, 1, 3), after: 'round', delay: 0.3, actions: [{ do: 'switch', id: 'nessus', on: false }, { do: 'switch', id: 'nessus2', on: true }, { do: 'switch', id: 'reach', on: true }, { do: 'hint', text: 'It grows shallower. The wood begins at the far bank' }] },
    { id: 'guy', zone: zone(P.guy.x, P.guy.y + 1, P.guy.z, 5, 3, 5), actions: [{ do: 'cutscene', id: 'violence.guy' }, { do: 'heal' }] },
    { id: 'wood', zone: zone(0, Y.bank + 1, -296, 64, 6, 8), actions: [{ do: 'checkpoint' }, { do: 'verb', verb: 'sprint', on: false }, { do: 'objective', text: 'Go gently. Someone is weeping' }, { do: 'hint', text: 'No one runs here, and nothing is to be broken. Look behind the trunks' }] },
    ...WEEPERS.map((t, i) => ({ id: `weeper${i}`, zone: zone(TRUNKS[t][0] + 1, Y.bank + 1, TRUNKS[t][1] + 0.8, 4, 4, 4), interact: 'Look behind it', actions: [{ do: 'hint' as const, text: ['No one. Yet the weeping is close', 'No one here either. The thorn itself is trembling', 'No one hides behind them. The voice is in the wood'][i] }] })),
    { id: 'pier', zone: zone(7.5, Y.bank + 1, -331.6, 10, 6, 4.6), actions: [{ do: 'cutscene', id: 'violence.pier' }, { do: 'checkpoint' }, { do: 'objective', text: 'Go on through the wood' }] },
    { id: 'hounds', zone: zone(P.chase.x, Y.bank + 1, P.chase.z - 1, 11, 6, 5), actions: [{ do: 'cutscene', id: 'violence.hounds' }, { do: 'checkpoint' }, { do: 'objective', text: 'Gather up the scattered leaves' }] },
    ...LEAF_PILES.map(([x, lz], i) => ({ id: `leaf${i}`, zone: zone(x, Y.bank + 1, lz, 3.4, 4, 3.4), after: 'hounds', interact: 'Gather the leaves', actions: [{ do: 'hint' as const, text: ['More lie along the way the chase went', 'More lie along the way the chase went', 'The torn bush is close. Give them back'][i] }] })),
    { id: 'leaves', zone: zone(P.bush.x + 1, Y.bank + 1, P.bush.z + 1, 4, 4, 4), after: 'leaf2', interact: 'Give them back', actions: [{ do: 'cutscene', id: 'violence.leaves' }, { do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Climb out at the confine' }] },
    { id: 'capaneus', zone: zone(P.brook, Y.dike + 1.5, -408, 14, 5, 6), after: 'confine', actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'violence.capaneus' }] },
    { id: 'confine', zone: zone(0, -40, -396, 66, 3, 8), actions: [{ do: 'checkpoint' }, { do: 'verb', verb: 'sprint', on: true }, { do: 'strikes', id: 'fire0', on: true }, { do: 'strikes', id: 'fire', on: true }, { do: 'strikes', id: 'fire2', on: true }, { do: 'objective', text: 'Follow the stone margins of the stream' }, { do: 'hint', text: 'Stone is safe. On the sand, never stop running' }] },
    { id: 'dike1', zone: zone(0, Y.sand + 3, -424, 120, 7, 9), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Open both sluices to drown the fire that bars the plain. The way on follows the stream' }, { do: 'hint', text: 'When it all falls, be under a rock. When the rock kindles, run' }] },
    { id: 'sluiceW', zone: zone(P.sluiceW.x, Y.dike + 1, P.sluiceW.z, 7, 3, 6), interact: 'Open the sluice', actions: [{ do: 'switch', id: 'wall0', on: false }, { do: 'checkpoint' }, { do: 'hint', text: 'The stream runs, and the nearer fire goes out' }] },
    { id: 'sluiceE', zone: zone(P.sluiceE.x, Y.dike + 1, P.sluiceE.z, 7, 3, 6), interact: 'Open the sluice', actions: [{ do: 'switch', id: 'wall1', on: false }, { do: 'checkpoint' }, { do: 'hint', text: 'The stream runs, and the farther fire goes out' }] },
    // "No thing has been discovered by thine eyes so notable as is the present river" (14.88-89): told where it runs again.
    { id: 'crete', after: 'sluiceE', delay: 1.6, actions: [{ do: 'cutscene', id: 'violence.crete' }] },
    { id: 'pierSand', zone: zone(13, Y.dike + 1, -462, 26, 3, 24), actions: [{ do: 'checkpoint' }] },
    { id: 'pierHounds', cleared: 'pier', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'spawn', group: 'pier2' }] },
    { id: 'pierClear', cleared: 'pier2', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Open both sluices to drown the fire that bars the plain. The way on follows the stream' }] },
    { id: 'dike2', zone: zone(P.brook, Y.dike + 1, -488, 12, 3, 8), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Someone below the margin knows you' }] },
    { id: 'brunetto', zone: zone(0, Y.sand + 3, P.brunetto.z, 120, 8, 5), actions: [{ do: 'cutscene', id: 'violence.brunetto' }, { do: 'objective', text: 'Run on. Three more have seen you' }] },
    { id: 'ring', zone: zone(P.wheel.x, Y.sand + 1, P.wheel.z, 23, 4, 19), after: 'brunetto', actions: [{ do: 'hint', text: 'They may not stop. Run the ring with them, the way they run' }] },
    // The wheel may be joined at any quarter: four chains, each a lap and a quarter from where it began.
    ...TREAD.flatMap((_, from) => [0, 1, 2, 3, 4, 5].map(i => { const q = TREAD[(from + i) % 4]; return { id: `tread${from}.${i}`, zone: zone(q.x, Y.sand + 1, q.z, 5, 4, 5), after: i ? `tread${from}.${i - 1}` : 'ring', actions: i === 5 ? [{ do: 'cutscene' as const, id: 'violence.wheel' }, { do: 'heal' as const }, { do: 'objective' as const, text: 'Run for the edge of the plain' }] : [] }; })),
    { id: 'thebes', zone: zone(44, P.capaneus.y + 1, -456, 12, 3, 9), actions: [{ do: 'cutscene', id: 'violence.thebes' }, { do: 'heal' }] },
    { id: 'verge', zone: zone(0, Y.verge + 1, -558, 70, 4, 11), actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'fire', on: false }, { do: 'strikes', id: 'fire2', on: false }, { do: 'objective', text: 'Something has followed you out of the wood. Hold the edge' }] },
    ...BRINK.triggers,
    { id: 'cord', /* as wide as this end of the edge: the last of the Harpies may fall anywhere on it */ zone: zone(25, Y.verge + 1, -562, 20, 4, 20), after: 'harpies-out', actions: [{ do: 'cutscene', id: 'violence.cord' }, { do: 'checkpoint' }, { do: 'objective', text: 'Virgil will speak with the beast. Go alone to those who sit at the edge' }] },
    ...PURSES.map((x, i) => ({ id: `purse${i}`, zone: zone(x, Y.verge + 1, -567.6, 3.4, 3, 3.6), after: 'cord', interact: 'Look at the purse', actions: i === 2 ? [{ do: 'cutscene' as const, id: 'violence.usurers' }, { do: 'checkpoint' as const }, { do: 'objective' as const, text: 'Go back, and down to the beast' }] : [{ do: 'hint' as const, text: ['A yellow purse, and on it a blue lion', 'A purse red as blood, and on it a goose whiter than butter'][i] }] })),
    { id: 'mount', zone: zone(40, Y.ledge + 1, -578, 10, 4, 14), after: 'purse2', actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'violence.mount' }, { do: 'objective', text: 'Mount him where he lies' }] },
    { id: 'flight', after: 'geryon.mounted', actions: [{ do: 'cutscene', id: 'violence.flight' }, { do: 'objective', text: 'Hold on. Trust the tail and not the face' }] },
    { id: 'down', after: 'geryon.won', delay: 0.5, actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'violence.landed' }, { do: 'objective', text: 'Go on to the ten ditches' }] },
    { id: 'exit', zone: zone(18, Y.floor + 1, -664, 9, 4, 7), interact: 'Go on', actions: [{ do: 'next', level: 'malebolge' }] },
  ],
});
