import { v } from '../sim/math.ts';
import type { EnemyKind, EnemySpawn, Mood, RouteMode } from '../sim/types.ts';
import { at, Kit, level, zone } from './kit.ts';

/** The Styx (7.100 to 9.106). Ire is the level: rage above the water, sullenness beneath it, and at the gate of Dis
 *  an enemy no anger can beat. Water stands at y = 0. The road runs towards -Z.
 *
 *  Every solid is drawn by `src/render/props/styx/world.ts` from the kind in its id ("stone:12"), so it is hidden here. */
export type Kind = 'rock' | 'mud' | 'stone' | 'wood' | 'iron' | 'wall' | 'boat' | 'door' | 'ghost' | 'bars';
/** Underfoot, for the sound of steps. */
const SKIN: Record<Kind, string> = { rock: 'rock', mud: 'earth', stone: 'masonry', wood: 'bark', iron: 'iron', wall: 'iron', boat: 'bark', door: 'iron', ghost: 'masonry', bars: 'iron' };
/** The far shore was laid out against the tower, then moved this many metres down the lake so that the boat has water to cross.
 *  Everything past the boat is written in the old numbers and shifted by `down`. The dressing and the story shift by it too. */
export const SEA = 110;
/** How far the boat has run when Filippo Argenti rises. */
export const MID = 50;
const k = new Kit(); let n = 0, down = 0;
/** Block described by its top, as in Kit.slab. */
const put = (kind: Kind, x: number, top: number, z: number, w: number, d: number, h: number, climb = false) => k.slab(x, top, z - down, w, d, h, { id: `${kind}:${n++}`, skin: SKIN[kind], hidden: true, climb });
const go = (mode: RouteMode, x: number, y: number, z: number, r?: number) => k.go(mode, x, y, z - down, r), far = (x: number, y: number, z: number, w: number, h: number, d: number) => zone(x, y, z - SEA, w, h, d);
const enemies: EnemySpawn[] = [];
const foe = (group: string, x: number, y: number, z: number, o: { kind?: EnemyKind; yaw?: number; dormant?: boolean; patrol?: [number, number][] } = {}) =>
  enemies.push({ id: `${group}${enemies.length}`, kind: o.kind ?? 'umbra', p: v(x, y, z - down), yaw: o.yaw ?? Math.PI, group, dormant: o.dormant, patrol: o.patrol?.map(([a, b]) => v(a, y, b - down)) });

/** Places the story and the dressing need to agree on. */
export const PLACE = {
  brow: v(4, 38, -8), landing: v(4, 0.6, -30), hold: v(30, -5.2, -119), crown: v(12, 34, -206), boat: v(12, 1.2, -236),
  quay: v(12, 1, -260 - SEA), gate: v(-84, 3, -322 - SEA), virgil: v(-92, 3, -262 - SEA), throne: v(-5, 27, -99), wallZ: -322 - SEA,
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

// --- 4. The island of the tearing: the first real test -------------------------------------------------------------
put('mud', 30, 0.8, -152, 24, 18, 4); put('mud', 30, 0.8, -141.3, 13, 4.4, 4);
put('stone', 36, 1.8, -150, 5, 0.8, 1); put('stone', 25, 4.2, -157, 3, 3, 4, true); put('stone', 23, 1.7, -148, 0.8, 4, 1);
foe('c0', 33, 0.8, -142, { yaw: Math.PI / 2, patrol: [[35, -142], [25, -142]] });         // under the stern: a second chance to fall on someone
foe('c', 29, 0.8, -155);
foe('c2', 31, 0.8, -158, { kind: 'brute', dormant: true });
go('run', 30, 0.8, -147); go('fight', 30, 0.8, -153);

// --- 4b. The graveyard of wrecks: "a great arc 'twixt the dry bank and the swamp" (7.128). High road on the masts ----
put('wood', 51, 1.7, -152, 10, 8, 5); go('run', 51, 1.7, -152);
put('wood', 60, 12, -153, 2.4, 2.4, 17, true); go('climb', 60, 12, -153);
put('wood', 69, 11.6, -154, 10, 1.4, 0.9); go('run', 66, 11.6, -154); go('run', 72, 11.6, -154);
put('wood', 79.5, 12.4, -156, 3, 3, 17); go('run', 79.5, 12.4, -156);
put('stone', 86, 9, -162, 4, 4, 14); go('run', 86, 9, -162);
put('wood', 98, 4.5, -168, 16, 14, 9); go('run', 94, 4.5, -166);
put('wood', 101, 5.4, -165, 4, 0.8, 0.9); put('wood', 104, 7.5, -171, 3, 4, 3, true);
foe('g', 100, 4.5, -167, { yaw: Math.PI / 2 }); foe('g0', 104, 7.5, -171, { yaw: Math.PI / 2, kind: 'archer' });
foe('g2', 102, 4.5, -167, { dormant: true }); foe('g2', 97, 4.5, -173, { dormant: true });
go('fight', 98, 4.5, -168);
put('wood', 98, 11, -178, 12, 6, 15, true); go('climb', 98, 11, -178);
put('wood', 84.5, 10.4, -179, 9, 1.4, 0.9); go('run', 87, 10.4, -179); go('run', 81.5, 10.4, -179);
put('stone', 75, 9, -181, 3, 3, 14); go('run', 75, 9, -181);
put('wood', 64, 4.6, -184, 12, 9, 9);
foe('h', 66, 4.6, -182, { patrol: [[67, -182], [60, -186]] }); foe('h', 60, 4.6, -184, { yaw: Math.PI / 2 });
go('run', 67, 4.6, -183); go('fight', 63, 4.6, -184);
for (const [x, y, z] of [[53, 2.8, -183], [45, 1.9, -181], [37, 1.6, -182], [30.5, 1.4, -181]]) { put('stone', x, y, z, 4, 4, 6); go('run', x, y, z); }

// --- 5. The tower of the two flames (8.1–6) ------------------------------------------------------------------------
put('mud', 12, 1.2, -181.5, 26, 7, 5); go('run', 12, 1.2, -181);
put('stone', 12, 10.2, -193, 20, 18, 15, true); go('climb', 12, 10.2, -186);
foe('d', 6, 10.2, -187, { yaw: -Math.PI / 2 }); foe('d', 18, 10.2, -188, { yaw: Math.PI / 2 });
go('fight', 12, 10.2, -188);
put('stone', 12, 21, -196, 8, 8, 11, true); go('climb', 12, 21, -195);
put('stone', 22.5, 20.5, -196, 4, 4, 26, true); go('run', 22.5, 20.5, -196);
put('stone', 22.25, 27, -205.5, 6.5, 11, 32, true); go('climb', 22.5, 27, -205);
put('stone', 12, 34, -205.5, 14, 11, 39, true); go('climb', 15, 34, -206);
foe('d2', 8, 34, -204, { yaw: -Math.PI / 2 }); foe('d2', 10, 34, -208, { kind: 'brute', yaw: -Math.PI / 2 });
for (const x of [7.75, 16.25]) put('stone', x, 34.9, -211, 5.5, 0.9, 40); put('stone', 12, 34, -213, 3, 4, 38);   // parapet, and the spur you leap from
go('fight', 12, 34, -206); go('run', 12, 34, -211.5);
go('leap', 12, 1.2, -233);                                              // onto Phlegyas's boat

// --- 6. The boat (8.13–81) -----------------------------------------------------------------------------------------
const aboard = k.solids.length;
put('boat', 12, 1.2, -236, 9, 18, 2.2);
put('boat', 7.3, 1.95, -236, 0.5, 18, 2); put('boat', 16.7, 1.95, -236, 0.5, 18, 2); put('boat', 12, 1.55, -227, 9.8, 0.7, 2);   // low enough that a hound can reach whoever stands on them
put('boat', 12, 1.9, -224.8, 8.4, 3.7, 3); put('boat', 12, 1.9, -246.4, 7.2, 2.8, 3); put('boat', 12, 1.55, -244.7, 7.2, 0.7, 2);   // Phlegyas's stand, the foredeck and its step
for (const x of [7.9, 16.1]) put('boat', x, 1.95, -246, 1, 2, 2);                                     // the bows close in
const PULL = 5.5, REST = 1.2, course = [at(0, 0, 0), at(0, 0, -MID), at(0, 0, -SEA)];              // she runs, stops for Argenti, runs again
const hull = k.solids.slice(aboard).map(s => k.mover(s, course, { id: `run:${s.id}`, mode: 'once', speed: PULL, pause: REST, off: true })), run = (on: boolean) => hull.map(m => ({ do: 'switch' as const, id: m.id, on }));
/** Seconds from the first pull until she lies still at MID, inside her rest there. */
const TO_MID = REST + MID / PULL + REST / 2;
down = MID;
for (const [x, z] of [[9.4, -242], [14.6, -242]]) foe('e', x, 1.2, z, { dormant: true, kind: 'hound' });      // "Away there with the other dogs!" (8.42)
for (const [x, z] of [[9.5, -229.5], [14.5, -230]]) foe('e2', x, 1.2, z, { dormant: true });                  // over the stern, and they ride with you
// They wake where the deck will be, not where it was built. The level check only knows the second, so this names the first; it is never switched on.
k.slab(12, 1.2, -236 - MID, 9, 18, 0.5, { id: 'ghost:midway', skin: 'none', hidden: true, off: true });
k.ride(hull[0], 1); k.ride(hull[0], 2);
down = SEA; go('leap', 12, 1, -260);              // thrown ashore as she strikes

// --- 7. The outworks (8.76–81): "not without making first a circuit wide" ------------------------------------------
put('iron', 12, 1, -262, 20, 12, 6); go('run', 4, 1, -264);
put('iron', -5, 1.6, -266, 4, 4, 7); go('run', -5, 1.6, -266);
put('iron', -13, 9, -268, 6, 6, 15, true); go('climb', -13, 9, -268);
put('iron', -24, 8.6, -268, 10, 1.6, 0.9); go('run', -21, 8.6, -268); go('run', -27, 8.6, -268);
put('iron', -35, 9.6, -270, 6, 6, 16); go('run', -35, 9.6, -270);
put('iron', -45, 19, -272, 7, 7, 26, true); go('climb', -45, 19, -272);
put('iron', -55, 15, -272, 5, 5, 22); go('run', -55, 15, -272);
put('iron', -65, 11, -270, 5, 5, 18); go('run', -65, 11, -270);
put('iron', -74, 6.8, -268, 5, 5, 14); go('run', -74, 6.8, -268);
put('iron', -85, 3, -268, 18, 18, 9);                                     // the outer yard
put('iron', -89, 4, -271, 5, 0.8, 1); put('iron', -82, 6.4, -274.5, 3, 3, 4, true);
foe('f', -86, 3, -270, { yaw: -Math.PI / 2 }); foe('f', -90, 3, -266, { yaw: -Math.PI / 2 }); foe('f', -82, 6.4, -274.5, { yaw: -Math.PI / 2, kind: 'archer' });
go('run', -80, 3, -268); go('fight', -86, 3, -268);
put('iron', -86, 3, -282.5, 8, 11, 9); go('run', -86, 3, -282);

// --- 8. The gate of Dis (8.82–9.106) --------------------------------------------------------------------------------
put('iron', -84, 3, -305, 36, 34, 9); go('run', -86, 3, -291);
put('iron', -71, 9, -300, 3.5, 3.5, 6, true); put('iron', -97, 9, -308, 3.5, 3.5, 6, true);
put('iron', -79.5, 4, -299, 5, 0.9, 1); put('iron', -76, 4, -309, 0.9, 5, 1);
put('iron', -84, 3, -326, 10, 8, 9);
put('wall', -145.5, 48, -329, 113, 14, 60); put('wall', 38, 48, -329, 234, 14, 60);
put('wall', -84, 48, -329, 10, 14, 29); put('door', -84, 19, -325.4, 10, 2, 17);
// Iron comes up behind him when the siege begins, and goes down when the Furies have been seen: nobody waits it out beside Virgil.
k.slab(-86, 9.5, -286.6 - SEA, 9.4, 0.5, 7.5, { id: 'bars:way', skin: 'iron', hidden: true, off: true });
// If Dante falls, the wave that killed him comes looking: hence the patrols.
const hunt: [number, number][] = [[-84, -300], [-91, -296], [-76, -297]];
for (const [x, z] of [[-88, -314], [-80, -314]]) foe('w1', x, 3, z, { dormant: true, patrol: hunt });
foe('w2', -92, 3, -314, { dormant: true, patrol: hunt }); foe('w2', -84, 3, -313, { dormant: true, kind: 'brute', patrol: hunt });
// Then it stops being a fight. They come for as long as Dante stands there, and after the Furies they never stop at all.
const gateside: [number, number][] = [[-94, -311], [-88, -317], [-80, -317], [-74, -312], [-97, -302], [-72, -305]];
for (const [x, z] of gateside) foe('w3', x, 3, z, { dormant: true });
for (const [x, z] of [[-96, -319], [-91, -320], [-86, -320], [-82, -320], [-77, -320], [-72, -319]]) foe('w4', x, 3, z, { dormant: true });
k.siege('thousand', 'w3', 32, { every: 7, size: 2, max: 2 });
k.siege('unending', 'w4', 3600, { every: 3, size: 2, max: 5 });
go('fight', -84, 3, -304); k.wait(-84, 3, -302 - SEA, 'thousand', 4);
go('run', -86, 3, -290.5); go('run', -86, 3, -282); go('run', -84.5, 3, -274); go('interact', -91, 3, -263.4);   // back to Virgil, under the fire
go('run', -84.5, 3, -274); go('run', -86, 3, -282); go('run', -86, 3, -291); go('interact', -84, 3, -322.6);
down = 0;

// Things drawn by the dressing that ought to stop a body: masts and the drowned king's throne.
for (const [x, y, z] of [[27, 1.7, -58], [53, 1.7, -155], [92, 4.5, -174], [104.6, 4.5, -163], [60, 4.6, -187.4]]) put('ghost', x, y + 5, z, 0.45, 0.45, 5.4);
put('ghost', -6, 30.8, -100.2, 1.6, 0.9, 3.8);

// --- dressing ------------------------------------------------------------------------------------------------------
k.prop('styx.world', 0, 0, 0);

const MOOD: Mood = { sky: 0x131017, fog: 0x131017, fogDensity: 0.0095, key: 0x8a88a8, sun: 8.6, keyDir: v(-0.55, 0.8, 0.2), ambient: 0x7c80a6, accent: 0x4a2a24, weather: 'none' };
const say = (text: string) => ({ do: 'hint' as const, text }), goal = (text: string) => ({ do: 'objective' as const, text }), save = { do: 'checkpoint' as const };
export default level(k, {
  id: 'styx', title: 'The Styx and the Walls of Dis', canto: 'Cantos VII–IX', mood: MOOD, spawn: at(0, 42, 60), yaw: 0, killY: -12, enemies,
  leaps: [
    { zone: zone(4, 39, -11.4, 9, 4, 1.8), to: at(4, 0.6, -30) },
    { zone: zone(12, 35, -214.4, 3, 4, 1.4), to: at(12, 1.2, -233) },
    { zone: far(12, 3, -245.2, 9, 5, 5.4), to: at(12, 1, -260 - SEA) },
    { zone: zone(-3.6, 28, -98, 3, 4, 7), to: at(27, 0.8, -87) },
  ],
  strikes: [
    // Aimed where a straight run will be: swerve or burn.
    { id: 'wallfire', every: 1.3, warn: 0.62, radius: 2.1, damage: 22, zone: far(-84, 6, -301, 40, 12, 41) },
    // Nobody sits out the siege on a pillar.
    { id: 'spite', every: 1.4, warn: 0.9, radius: 2.4, damage: 18, zone: far(-84, 8.4, -305, 40, 6.2, 36) },
  ],
  triggers: [
    { id: 'start', actions: [goal('Follow the boiling stream down'), say('The water goes down by a path uncouth. Go with it.')] },
    { id: 'brow', zone: zone(4, 39, -8, 9, 4, 8), actions: [save, { do: 'cutscene', id: 'styx.fen' }] },
    { id: 'brow2', after: 'styx.fen', actions: [goal('Leap from the brow into the fen')] },
    { id: 'land', zone: zone(4, 2, -32, 14, 4, 14), actions: [save, goal('Cross the wrecks to the tower of two flames')] },
    { id: 'teach', zone: zone(26, 3, -54, 6, 4, 10), actions: [save, say('His guard turns every cut. Wait for the blow, turn it, then answer.')] },
    { id: 'teach2', cleared: 'a', actions: [save, say('Striking feeds your anger; a clean parry steadies it. Past the brim you cannot turn a blade.')] },
    { id: 'pillar', zone: zone(38, 7, -78, 5, 4, 5), actions: [save, say('One paces under this edge. Wait for him, then strike from above.')] },
    { id: 'isletB', cleared: 'b', actions: [save, say('West, a crooked spire. Someone sits on top of it.')] },
    { id: 'king', zone: zone(-5, 28, -98, 5, 3, 6), actions: [{ do: 'cutscene', id: 'styx.kings' }, { do: 'heal' }] },
    { id: 'hold', zone: zone(30, -0.5, -104.5, 12, 4, 5), actions: [save, goal('Go under'), say('Do not stand still down here. The mire keeps whoever stops.')] },
    { id: 'sullen', zone: zone(30, -4, -119, 12, 4, 6), actions: [{ do: 'cutscene', id: 'styx.sullen' }] },
    { id: 'stern', zone: zone(30, 5, -136, 14, 4, 6), actions: [save, { do: 'heal' }, goal('Reach the tower of two flames')] },
    { id: 'c2', cleared: 'c', actions: [save, { do: 'heal' }, { do: 'spawn', group: 'c2' }, say('The great ones cannot be parried. Slip aside, then answer.')] },
    { id: 'c3', cleared: 'c2', actions: [save, { do: 'heal' }] },
    { id: 'mast', zone: zone(79.5, 13, -156, 3, 3, 3), actions: [save, say('The mire has whole fleets under it.')] },
    { id: 'g2', cleared: 'g', actions: [{ do: 'spawn', group: 'g2' }] },
    { id: 'g3', cleared: 'g2', actions: [save, { do: 'heal' }] },
    { id: 'h2', cleared: 'h', actions: [save] },
    { id: 'tower', zone: zone(12, 3, -181.5, 26, 4, 7), actions: [save, goal('Climb to the two flames')] },
    { id: 'terrace', cleared: 'd', actions: [save] },
    { id: 'pier', zone: zone(22.5, 28, -205, 6, 4, 6), actions: [save] },
    { id: 'crownwon', cleared: 'd2', actions: [save, { do: 'heal' }, goal('Look out from the spur')] },
    { id: 'crown', zone: zone(12, 35, -212.4, 3, 4, 2.6), actions: [save, { do: 'cutscene', id: 'styx.phlegyas' }] },
    { id: 'crown2', after: 'styx.phlegyas', actions: [goal('Leap down to the boat')] },
    { id: 'aboard', zone: zone(12, 2, -236, 9, 4, 18), actions: [save, ...run(true), goal('Let Phlegyas carry you')] },
    { id: 'midway', after: 'aboard', delay: TO_MID, actions: [save, ...run(false), { do: 'cutscene', id: 'styx.argenti' }] },
    { id: 'dogs', after: 'styx.argenti', actions: [{ do: 'spawn', group: 'e' }, goal('Hold the boat'), say('Dogs slip a cut from the front. Turn the lunge, or let it pass and strike.')] },
    { id: 'again', cleared: 'e', actions: [save, ...run(true)] },
    { id: 'stern2', after: 'again', delay: 1.5, actions: [{ do: 'spawn', group: 'e2' }, goal('Ride her in, then leap ashore from the prow')] },
    { id: 'quay', zone: far(12, 2, -262, 20, 4, 12), actions: [save, goal('Go round the moat to the gate of Dis'), say('The walls are iron. The towers are hot from within.')] },
    { id: 'red', zone: far(-45, 20, -272, 7, 4, 7), actions: [save] },
    { id: 'yard', cleared: 'f', actions: [save, { do: 'heal' }] },
    { id: 'gate', zone: far(-84, 5, -300, 36, 6, 22), actions: [save, { do: 'heal' }, { do: 'cutscene', id: 'styx.refused' }] },
    { id: 'siege1', after: 'styx.refused', actions: [{ do: 'spawn', group: 'w1' }, { do: 'strikes', id: 'spite', on: true }, { do: 'switch', id: 'bars:way', on: true }, goal('Hold before the gate')] },
    { id: 'siege2', cleared: 'w1', actions: [save, { do: 'heal' }, { do: 'spawn', group: 'w2' }] },
    { id: 'siege3', cleared: 'w2', actions: [save, { do: 'heal' }, { do: 'switch', id: 'thousand', on: true }, goal('They do not end. Stand')] },
    { id: 'furies', after: 'thousand', actions: [save, { do: 'heal' }, { do: 'cutscene', id: 'styx.furies' }] },
    { id: 'flee', after: 'styx.furies', actions: [{ do: 'strikes', id: 'wallfire', on: true }, { do: 'switch', id: 'bars:way', on: false }, goal('This cannot be won. Go back to Virgil in the outer yard'), say('The fire falls where you are going. Do not run straight.')] },
    { id: 'flood', after: 'flee', delay: 3, actions: [{ do: 'switch', id: 'unending', on: true }] },
    { id: 'eyes', zone: far(-91, 4, -262.5, 6, 5, 7), after: 'styx.furies', interact: 'Turn round and shut your eyes', actions: [{ do: 'switch', id: 'unending', on: false }, { do: 'strikes', id: 'wallfire', on: false }, { do: 'strikes', id: 'spite', on: false }, { do: 'heal' }, save, { do: 'cutscene', id: 'styx.messenger' }] },
    { id: 'open', after: 'styx.messenger', actions: [goal('Go in. Nothing bars the way')] },
    { id: 'exit', zone: far(-84, 4, -323, 10, 5, 6), after: 'styx.messenger', interact: 'Enter the city', actions: [{ do: 'next', level: 'heresy' }] },
  ],
});
