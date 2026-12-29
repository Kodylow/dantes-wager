import type { GuardianSpec } from '../sim/guardians/types.ts';
import type { Mood, Strikes } from '../sim/types.ts';
import { at, Kit, level, zone } from './kit.ts';
import { FORD, HEDGES, KINGS, P, TRUNKS, Y } from './violence/places.ts';

/** Three lands, three laws (Inferno 12-17). The river burns whoever enters, the wood is not to be broken, the sand punishes whoever stops.
 *  Solids are hidden: `violence.land` in render/props draws every one of them, merged. Their skin is for footsteps. */
const k = new Kit();
/** What each solid is made of, for the dressing. */
export const MATTER = new Map<string, string>();
const FOOT: Record<string, string> = { masonry: 'masonry', margin: 'masonry', marble: 'marble', earth: 'earth', loam: 'earth', sand: 'sand', trunk: 'bark', thicket: 'bark', hedge: 'bark' };
type Extra = { climb?: boolean; yaw?: number };
const rock = (m: string, x: number, top: number, z: number, w: number, d: number, h: number, o: Extra = {}) => { const s = k.slab(x, top, z, w, d, h, { ...o, skin: FOOT[m] ?? 'rock' }); s.hidden = true; MATTER.set(s.id, m); return s; };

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
/** Flip when Geryon's behaviour is on the branch: the ride then takes the place of the leap and its film. */
export const GUARDED: boolean = false;
const GUARDIANS: GuardianSpec[] = [
  { kind: 'minotaur', id: 'minotaur', wake: 'violence.minotaur', p: at(5, Y.brow, -61), yaw: Math.PI, arena: zone(0, Y.brow + 2, -51.5, 30, 6, 29),
    bars: [{ p: at(-14.4, Y.brow, -52), yaw: Math.PI / 2, w: 5, h: 4, d: 0.8 }, { p: at(14.4, Y.brow, -50), yaw: -Math.PI / 2, w: 5, h: 4, d: 0.8 }, { p: at(5, Y.brow, -67.2), yaw: 0, w: 5, h: 4.4, d: 1.5 }], passage: zone(5, Y.brow + 1.5, -70, 5, 4, 3.4) },
  ...(!GUARDED ? [] : [{ kind: 'geryon', id: 'geryon', wake: 'violence.cord', mount: zone(40, Y.ledge + 1, -596, 5, 3, 5), p: P.mooring, yaw: Math.PI, centre: P.well, radius: 28, turns: 4.5, land: P.land } satisfies GuardianSpec]),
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
k.go('fight', -4, Y.bank, -184); k.go('fight', -4, Y.bank, -190); k.go('interact', P.chiron.x + 2.5, Y.bank, P.chiron.z);
rock('void', 0, -64, -246, 140, 92, 2);                                                      // the bed: far enough down that the blood keeps what it takes
KINGS.forEach(([x, kz, r, top], i) => { rock('king', x, top, kz, r * 2, r * 2, top + 64, { climb: i === 2 }); if (i < 3) k.go(i === 2 ? 'climb' : 'run', x, top, kz); if (i !== 2) return;
  rock('king', -1.5, -41.8, -235.5, 7, 5, 22); k.go('run', -1.5, -41.8, -235.5);             // the drowned king's shoulder
  rock('masonry', 4, -46, -251.5, 28, 25, 18); rock('masonry', -4, -42.4, -249, 3, 5, 5, { climb: true }); rock('masonry', 11, -43, -254, 5, 3, 4, { climb: true }); rock('masonry', 4, -45, -258, 5, 0.8, 1.4);
  k.go('fight', 4, -46, -251); k.go('run', -8, -46, -261.5); });
// The last reach is carried: "Give us some one of thine ... who may carry this one on his back" (12.93-95). He goes over and comes back, so no one is left behind.
const back = k.slab(P.nessus.x, P.nessus.y, P.nessus.z, 2.6, 3.4, 1.4, { id: 'nessus', skin: 'none' });
const ford = k.mover(back, [at(0, 0, 0), at(1.5, 0.25, -8), at(-1, -0.1, -17), at(0, 0.3, FORD - P.nessus.z)], { id: 'ford', speed: 2.6, pause: 0, off: true });
k.ride(ford, 3, 1.2);

// --- III. The wood (13.1-14.3). No foes, no strikes, nothing to win --------------
rock('loam', 0, Y.bank, -316, 64, 48, 20); rock('loam', 0, Y.bank - 1.1, -343, 64, 6, 20); rock('loam', 0, Y.bank, -369, 64, 46, 20);
for (const s of [-1, 1]) rock('thicket', s * 30, Y.bank + 9, -342, 8, 100, 12);
for (const [x, tz, s] of TRUNKS) rock('trunk', x, Y.bank + 7, tz, 0.9 * s, 0.9 * s, 8);
for (const [x, hz, w] of HEDGES) rock('hedge', x, Y.bank + 4, hz, w, 1.4, 5);
k.go('run', 0, Y.bank, -297); k.go('run', -12, Y.bank, -313); k.go('run', -6, Y.bank, -322); k.go('run', 5, Y.bank, -328);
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
rock('margin', 13, Y.dike, -462, 26, 24, 4); rock('masonry', 20, Y.dike + 3.4, -466, 5, 3, 6, { climb: true }); rock('masonry', 9, Y.dike + 1, -458, 5, 0.8, 1.6);  // a stranded pier of the old works
k.go('run', 2, Y.dike, -454.5); k.go('fight', 13, Y.dike, -462); k.go('run', 2, Y.dike, -470);
dike(-484, -512);
k.go('run', -12.8, Y.dike, -488); k.go('run', -19.2, Y.dike, P.brunetto.z);
k.go('run', -19.2, Y.dike, -510.5); k.go('run', -14, Y.sand, -522, 1.6); k.go('run', 4, Y.sand, -540, 1.6);
// The secret: a black butte in the open sand, and one who will not lie still under the fire (14.46-72).
rock('butte', 36, -39, -446, 6, 6, 9, { climb: true }); rock('butte', 44, P.capaneus.y, -456, 12, 9, 20, { climb: true }); rock('body', 43.6, P.capaneus.y + 1.2, -458.6, 9.4, 1.8, 1.2);

// --- V. The verge and the pit (16.91-17.136) -----------------------------------
rock('marble', 0, Y.verge, -562, 70, 20, 112); k.go('run', 8, Y.verge, -555); k.go('run', P.cord.x, Y.verge, P.cord.z);
rock('marble', 48, Y.sand + 6.5, -553.4, 26, 2.4, 14); rock('marble', 40, Y.verge - 2, -563, 10, 14, 110); k.go('run', 40, Y.verge - 2, -564); rock('marble', 40, Y.ledge, -577, 10, 14, 108); rock('marble', 40, Y.ledge, -591, 6, 14, 4); k.go('run', 40, Y.ledge, -588); k.go('leap', P.land.x, Y.floor, P.land.z, 2);
// The spur reaches 14 m into the pit, so that he lies on his circle of 28 m. All else within 42 m of P.well is empty air for his flight.
rock('floor', P.well.x, Y.floor, P.well.z, 92, 92, 6); k.go('interact', 18, Y.floor, -664);

// NEEDS: triggers that wait on several others, so the leaves can be gathered in any order. Until then they lie in one line, along the way the chase went.
function LEAVES(): [number, number][] { return [[-5, -357.5], [-7.5, -367.5], [-18.5, -365]]; }
export const LEAF_PILES = LEAVES();

const DRESS = ['air', 'land', 'rubble', 'walls', 'river', 'boiled', 'kings', 'centaurs', 'wood', 'harpies', 'hounds', 'brook', 'snow', 'herds', 'race', 'usurers', 'cord', 'geryon', 'fires', 'shaft'];
for (const d of DRESS) k.prop(`violence.${d}`, 0, 0, 0);
k.prop('violence.nessus', 0, 0, 0);
k.prop('violence.capaneus', P.capaneus.x + 0.6, P.capaneus.y, P.capaneus.z - 2.6);
[...LEAF_PILES, [P.bush.x + 0.4, P.bush.z + 0.6]].forEach(([x, lz], i) => k.prop(`violence.leaves${i}`, x, Y.bank, lz));
k.prop('violence.wound', TRUNKS[9][0] - 0.35, Y.bank + 1.62, TRUNKS[9][1] + 0.25, -0.5);
k.prop('violence.bush', P.bush.x, Y.bank, P.bush.z);

const MOOD: Mood = { sky: 0x0b0607, fog: 0x1c0d0d, fogDensity: 0.009, key: 0xffa36b, keyDir: at(-0.6, 0.6, 0.42), ambient: 0x4b4452, accent: 0x5a160c, weather: 'none' };
/** Fire falls where you were going to be half a second from now. Sprint and it lands behind you; walk or stand and it does not (14.28-39, 15.37-39). */
const fire = (id: string, every: number, warn: number, radius: number): Strikes => ({ id, every, warn, radius, damage: 14, zone: zone(0, Y.sand - 0.2, -476, 120, 2.4, 151) });

export default level(k, {
  id: 'violence', title: 'Blood, Thorn and Fire', canto: 'Cantos XII–XVII', mood: MOOD, spawn: at(0, 0, 5), yaw: 0, killY: -190,
  guardians: GUARDIANS,
  leaps: [{ zone: zone(40, Y.ledge + 1, -595.5, 6, 3, 5), to: P.land }],
  strikes: [
    { id: 'stones', every: 1.3, warn: 1, radius: 2.1, damage: 15, zone: zone(0, -18, -118, 60, 50, 100) },
    { id: 'arrows', every: 1.9, warn: 0.9, radius: 1, damage: 9, zone: zone(0, Y.bank + 4, -186, 64, 16, 34) },
    fire('fire', 0.95, 0.95, 1.8), fire('fire2', 2.3, 1.15, 2.4),
  ],
  enemies: [
    { id: 'c1', kind: 'umbra', p: at(-4, Y.bank, -176), yaw: 0, group: 'bank' }, { id: 'c2', kind: 'hound', p: at(3, Y.bank, -190), yaw: Math.PI, group: 'bank', dormant: true }, { id: 'c4', kind: 'archer', p: at(1, Y.bank, -195), yaw: Math.PI, group: 'bank', dormant: true },
    { id: 'i1', kind: 'umbra', p: at(2, -46, -254), yaw: Math.PI, group: 'isle' }, { id: 'i3', kind: 'umbra', p: at(6, -46, -260), yaw: Math.PI, group: 'isle2', dormant: true },
    { id: 's2', kind: 'umbra', p: at(17, Y.dike, -459), yaw: 1.6, group: 'pier' }, { id: 's3', kind: 'hound', p: at(20, Y.dike, -470), yaw: 1.6, group: 'pier2', dormant: true }, { id: 's4', kind: 'hound', p: at(19, Y.dike, -455), yaw: 1.6, group: 'pier2', dormant: true },
  ],
  triggers: [
    { id: 'start', actions: [{ do: 'objective', text: 'Go down by the broken cliff' }] },
    { id: 'view', zone: zone(3, 10, -30.5, 12, 3, 4), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'River, wood and sand. Each has its own law' }] },
    { id: 'brow', zone: zone(0, Y.brow + 1, -44, 34, 4, 14), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'violence.minotaur' }, { do: 'objective', text: 'Run to the passage' }] },
    { id: 'passage', zone: zone(5, 2, -71, 12, 14, 7), after: 'minotaur.won', actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'stones', on: true }, { do: 'objective', text: 'Run. The mountain is moving' }, { do: 'hint', text: 'Hold sprint. The stones fall where you slow down' }] },
    { id: 'slide2', zone: zone(0, -21, -108, 60, 12, 14), actions: [{ do: 'checkpoint' }] },
    { id: 'foot', zone: zone(0, Y.bank + 5, -172, 64, 12, 12), actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'stones', on: false }, { do: 'strikes', id: 'arrows', on: true }, { do: 'objective', text: 'Get off the open slope. The archers have seen you' }] },
    { id: 'bankWave', zone: zone(0, Y.bank + 1, -186, 64, 4, 16), actions: [{ do: 'strikes', id: 'arrows', on: false }, { do: 'spawn', group: 'bank' }] },
    { id: 'bankClear', cleared: 'bank', actions: [{ do: 'strikes', id: 'arrows', on: false }, { do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Speak to Chiron at the water' }] },
    { id: 'chiron', zone: zone(P.chiron.x + 3, Y.bank + 1, P.chiron.z + 1, 8, 4, 8), cleared: 'bank', interact: 'Answer Chiron', actions: [{ do: 'cutscene', id: 'violence.chiron' }, { do: 'checkpoint' }, { do: 'objective', text: 'Cross on the crowns of the drowned kings' }, { do: 'hint', text: 'The blood gives nothing back' }] },
    { id: 'isle', zone: zone(4, -45, -246, 28, 4, 14), actions: [{ do: 'checkpoint' }] },
    { id: 'isleSecond', cleared: 'isle', actions: [{ do: 'spawn', group: 'isle2' }] },
    { id: 'isleClear', cleared: 'isle2', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Nessus will carry you. Leap to his back' }] },
    { id: 'carried', zone: zone(P.nessus.x, P.nessus.y + 0.8, P.nessus.z, 2.6, 1.8, 3.8), delay: 0.6, actions: [{ do: 'switch', id: 'ford', on: true }, { do: 'hint', text: 'Stand still. He knows the ford' }] },
    { id: 'wood', zone: zone(0, Y.bank + 1, -296, 64, 6, 8), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Go gently. Follow the voices' }] },
    { id: 'pier', zone: zone(7.5, Y.bank + 1, -331.6, 10, 6, 4.6), actions: [{ do: 'cutscene', id: 'violence.pier' }, { do: 'checkpoint' }, { do: 'objective', text: 'Go on through the wood' }] },
    { id: 'hounds', zone: zone(P.chase.x, Y.bank + 1, P.chase.z - 1, 11, 6, 5), actions: [{ do: 'cutscene', id: 'violence.hounds' }, { do: 'checkpoint' }, { do: 'objective', text: 'Gather up the scattered leaves' }] },
    ...LEAF_PILES.map(([x, lz], i) => ({ id: `leaf${i}`, zone: zone(x, Y.bank + 1, lz, 3.4, 4, 3.4), after: i ? `leaf${i - 1}` : 'hounds', interact: 'Gather the leaves', actions: [{ do: 'hint' as const, text: ['More lie along the way the chase went', 'One more, by the edge of the wood', 'Give them back to the bush'][i] }] })),
    { id: 'leaves', zone: zone(P.bush.x + 1, Y.bank + 1, P.bush.z + 1, 4, 4, 4), after: 'leaf2', interact: 'Give them back', actions: [{ do: 'cutscene', id: 'violence.leaves' }, { do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Climb out at the confine' }] },
    { id: 'confine', zone: zone(0, -40, -396, 66, 3, 8), actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'fire', on: true }, { do: 'strikes', id: 'fire2', on: true }, { do: 'objective', text: 'Follow the stone margins of the stream' }, { do: 'hint', text: 'Stone is safe. On the sand, never stop running' }] },
    { id: 'dike1', zone: zone(P.brook, Y.dike + 1, -424, 12, 3, 8), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'The margin is broken. Run to the stone' }] },
    { id: 'pierSand', zone: zone(13, Y.dike + 1, -462, 26, 3, 24), actions: [{ do: 'checkpoint' }] },
    { id: 'pierHounds', cleared: 'pier', actions: [{ do: 'spawn', group: 'pier2' }] },
    { id: 'pierClear', cleared: 'pier2', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Run back to the margin' }] },
    { id: 'dike2', zone: zone(P.brook, Y.dike + 1, -488, 12, 3, 8), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Someone below the margin knows you' }] },
    { id: 'brunetto', zone: zone(0, Y.sand + 3, P.brunetto.z, 120, 8, 5), actions: [{ do: 'cutscene', id: 'violence.brunetto' }, { do: 'objective', text: 'Run for the edge of the plain' }] },
    { id: 'capaneus', zone: zone(44, P.capaneus.y + 1, -456, 12, 3, 9), actions: [{ do: 'cutscene', id: 'violence.capaneus' }, { do: 'heal' }] },
    { id: 'verge', zone: zone(0, Y.verge + 1, -558, 70, 4, 11), actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'fire', on: false }, { do: 'strikes', id: 'fire2', on: false }, { do: 'objective', text: 'Follow the edge to the right' }] },
    { id: 'cord', zone: zone(28, Y.verge + 1, -562, 14, 4, 20), actions: [{ do: 'cutscene', id: 'violence.cord' }, { do: 'checkpoint' }, { do: 'objective', text: 'Go down to him' }] },
    { id: 'mount', zone: zone(40, Y.ledge + 1, -578, 10, 4, 14), after: 'cord', actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'violence.mount' }, { do: 'objective', text: 'Leap to his shoulders' }] },
    // Late in the leap, 30 m out from the brink, where no fall can reach: the film then ends a breath above the ground it carries you to.
    { id: 'flight', zone: zone(36.5, -130, -631, 7, 16, 9), actions: [{ do: 'cutscene', id: 'violence.flight' }] },
    { id: 'down', zone: zone(P.land.x, Y.floor + 0.5, P.land.z, 14, 1.2, 14), after: 'flight', actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'violence.landed' }, { do: 'objective', text: 'Go on to the ten ditches' }] },
    { id: 'exit', zone: zone(18, Y.floor + 1, -664, 9, 4, 7), interact: 'Go on', actions: [{ do: 'next', level: 'malebolge' }] },
  ],
});
