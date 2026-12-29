import type { Mood, RoutePoint, Wind } from '../sim/types.ts';
import { v } from '../sim/math.ts';
import { at, Kit, level, zone } from './kit.ts';

/** Canto III. Forward is -Z. Three places: the cliff-high Gate, the ring road of the neutrals, Charon's barge.
 *  Every solid is hidden and drawn, merged, by `render/props/gate.ts`; the look is the first part of its id. */
type Look = 'ward' | 'rock' | 'masonry' | 'iron' | 'road' | 'bone' | 'hull' | 'gate';
const UNDERFOOT: Partial<Record<Look, string>> = { road: 'earth', hull: 'bark', bone: 'masonry', gate: 'masonry' };
const k = new Kit(); let n = 0;
/** Solid by its extents, which is how neighbouring pieces are easiest to keep in reach of each other. */
const box = (look: Look, x0: number, x1: number, z0: number, z1: number, top: number, h: number, climb = false) =>
  k.slab((x0 + x1) / 2, top, (z0 + z1) / 2, x1 - x0, z1 - z0, h, { skin: UNDERFOOT[look] ?? look, hidden: true, climb, id: `${look}.${n++}` });

/** Shared with the set dressing, so what is seen and what is stood on cannot drift apart. */
export const PLAN = {
  gate: { face: 4, back: -8, half: 26, door: 8, lintel: 34, crown: 60 },
  road: -50, pit: -62, water: -54,
  /** The two straights of the ring the neutrals run. `gaps` are leapt by the crowd, `pits` are run through. */
  lanes: [
    { z0: -122, z1: -102, dir: 1, gaps: [[22, 30], [52, 61]], pits: [[-75, -40], [104, 134]] },
    { z0: -192, z1: -172, dir: -1, gaps: [[35, 44], [-32.5, -24], [-59.5, -50], [-84, -74], [-101, -92]], pits: [[-154, -124], [90, 122]] },
  ],
  /** A narrow side road for those who cannot keep up. Its current runs -X; the player goes +X, from the lee of one stone to the next. */
  stragglers: { x0: -124, x1: -8, z0: -227, z1: -214, y: -41, lee: 2.4, stones: [[-99, -219], [-84, -222.5], [-69, -218.5], [-53, -222], [-37, -219], [-23, -222.5]] },
  bend: 150, bank: { x0: -170, x1: 40, z0: -302, z1: -256, y: -44 },
  boat: { x: -60, z0: -372, z1: -328, half: 13, deck: -50, castle: -39 },
  refusal: at(-50.5, -10, -137),
} as const;

// --- 1. The broken road: every verb once, over nothing, with the Gate ahead ---------------------------------------
box('masonry', -8, 8, 135, 168, 0, 9); box('masonry', -5, 5, 147, 147.6, 1, 1.2); k.go('run', 0, 0, 141);
box('masonry', -5, 5, 117, 131, 0, 8); k.go('run', 0, 0, 124);
box('rock', -7.5, -0.5, 102.5, 111.5, 0.6, 14); k.go('run', -4, 0.6, 107);
box('rock', 0, 6, 90, 98, 1.2, 16); k.go('run', 3, 1.2, 93);
box('masonry', -4, 6, 76.5, 86.5, 9, 30, true); k.go('climb', 2, 9, 83); k.go('run', 0, 9, 78.5);
box('rock', -7, 1, 64, 72, 5, 24); k.go('run', -3, 5, 68);
box('masonry', -7, 7, 45, 59, 0, 12); k.go('run', 0, 0, 52);
box('masonry', -26, 26, 4, 40, 0, 14); k.go('run', 0, 0, 34);
for (const s of [-1, 1]) { box('masonry', s * 13 - 1.6, s * 13 + 1.6, 27, 30.2, 7, 8, true); box('rock', s > 0 ? 26 : -96, s > 0 ? 96 : -26, -16, 9, 74, 138); }

// --- 2. The Gate -----------------------------------------------------------------------------------------------------
box('gate', -26, -8, -8, 4, 34, 96); box('gate', 8, 26, -8, 4, 34, 96);
box('masonry', -20, -13.5, 4, 9, 12, 14, true); k.go('climb', -17, 12, 6.8);          // left buttress
box('masonry', -13.5, -9, 6, 9, 22, 14, true); k.go('climb', -11.5, 22, 7.5);          // its upper stage
// What is left of the doors, swinging on chains in the breath of the place, one against the other.
k.mover(box('iron', -4, -0.5, 5.6, 9, 22.4, 0.7), [at(-0.9, 0, 0), at(0.9, 0, 0)], { id: 'leaf1', speed: 0.9 }); k.go('run', -2.2, 22.4, 7.4);
k.mover(box('iron', 3.4, 6.5, 5.6, 9, 23, 0.7), [at(0.7, 0, 0), at(-0.7, 0, 0)], { id: 'leaf2', speed: 0.9 }); k.go('run', 5, 23, 7.4);
box('masonry', 9, 14.5, 6, 8.4, 32, 12.5, true); box('gate', 9.4, 14.1, 4, 8, 19.5, 24); k.go('climb', 11.5, 32, 7.3);
box('masonry', -25, 25, 4, 6, 34, 0.8); k.go('run', 11, 34, 5);                        // cornice under the words
box('gate', -26, 26, -8, 4, 60, 26, true); k.go('climb', 4, 60, 2.6);                  // the inscription is the wall you climb
for (const s of [-1, 1]) { box('gate', s * 9.5 - 2.5, s * 9.5 + 2.5, -6, 2, 80, 20); box('masonry', s > 0 ? 14 : -22, s > 0 ? 22 : -14, -6, 2, 62.2, 2.2); }
k.go('run', 0, 60, -2); k.go('leap', 0, -46, -80, 3);

// --- 3. The ring road ------------------------------------------------------------------------------------------------
const R = PLAN.road;
box('rock', -13, 13, -94, -70, -46, 18); k.go('run', 0, -46, -90);
box('rock', -7, 7, -101.5, -93, -48, 16); k.go('run', 2, -48, -98); k.go('run', 6, R, -109);
box('road', -40, 22, -122, -102, R, 5); box('bone', 12, 12.6, -118, -106, R + 1, 1.2); k.go('run', 18, R, -112);
box('road', 30, 52, -122, -102, R, 5); k.go('gust', 35, R, -112); k.go('run', 48, R, -113);
box('road', 61, 104, -122, -102, R, 5); k.go('gust', 66, R, -113); k.go('run', 86, R, -118);

box('rock', 78, 100, -142, -122, -42, 24, true); k.go('climb', 89, -42, -124); k.go('fight', 88, -42, -131);
box('masonry', 78, 78.7, -142, -139, -40.9, 1.6); box('masonry', 78, 78.7, -133, -122, -40.9, 1.6); box('masonry', 78, 100, -142, -141.3, -40.9, 1.6); box('masonry', 99.3, 100, -142, -122, -40.9, 1.6);
box('rock', 66.5, 73.5, -140, -132, -41, 24); k.go('run', 70, -41, -136);
box('rock', 54, 63, -144.5, -135.5, -30, 34, true); k.go('climb', 60.5, -30, -139); k.go('run', 56, -30, -141);
box('masonry', 45.5, 50.5, -143.5, -140.5, -30, 34); k.go('run', 48, -30, -142);
box('masonry', 36.5, 41.5, -146.5, -143.5, -31, 33); k.go('run', 39, -31, -145);
box('masonry', 20, 34, -147.4, -144.6, -31, 33); k.go('run', 22, -31, -146);
box('masonry', 9.5, 14.5, -148.5, -143.5, -38, 26, true); k.go('run', 11.4, -38, -146); // a perch over the arena: strike from here
box('rock', -14, 16, -162, -128, -44, 20); k.go('fight', 0, -44, -146);
box('masonry', -8, -5.5, -158, -155.5, -39, 5.2, true); box('bone', -2, 6, -137, -136.4, -43, 1.2);
// The wasp tower: up out of the pit between the two straights, then a dive into the thick of the running.
k.go('run', 13, -44, -157); box('rock', 21, 26, -161, -150, -43.5, 20); k.go('run', 23.5, -43.5, -158);
box('rock', 31, 36.5, -162, -156, -43, 20); k.go('run', 34, -43, -159);
box('masonry', 40, 53, -167, -155, -34, 30, true); k.go('climb', 42, -34, -159.5); k.go('fight', 46, -34, -160.5);
box('masonry', 56, 63.5, -164, -155, -16, 48, true); k.go('climb', 58, -16, -159); k.go('run', 61.5, -16, -157);
box('masonry', 67, 70, -155, -152, -15.5, 1.5); k.go('run', 68.5, -15.5, -153.5);
box('masonry', 74, 77.5, -157, -153.5, -15, 1.5); k.go('run', 76, -15, -156);
box('masonry', 70, 80, -169, -160, -4, 60, true); k.go('climb', 76, -4, -162); k.go('leap', 72, R, -182, 3);
// The current is two things: a steady wind, which carries a leap, and a `river` of bodies, which carries off whoever stands, over any edge.
box('road', 44, 90, -192, -172, R, 5); k.go('run', 49, R, -182);
box('road', -24, 35, -192, -172, R, 5); k.go('gust', 30, R, -182); box('bone', 8, 8.6, -188, -176, R + 1, 1.2); k.go('run', -20, R, -182);
box('road', -50, -32.5, -192, -172, R, 5); k.go('gust', -37, R, -182); k.go('run', -46, R, -182);
box('road', -74, -59.5, -192, -172, R, 5); box('bone', -68.6, -68, -187, -177, R + 1, 1.2); k.go('gust', -64, R, -182); k.go('run', -72, R, -183);
box('road', -92, -84, -192, -172, R, 5); k.go('gust', -88, R, -183);
box('road', -124, -101, -192, -172, R, 5); k.go('gust', -106, R, -184); k.go('run', -110, R, -188);
box('rock', -122, -102, -210, -192, -40, 24, true); k.go('climb', -111, -40, -194);

// The secret: a hard climb out of the arena to the one who made the great refusal. The route does not go here.
box('rock', -25.5, -17.5, -142, -134, -30, 34, true); box('rock', -34, -31.5, -139.2, -136.8, -29.5, 34);
box('rock', -43.5, -37.5, -141, -133, -18, 46, true); box('masonry', -54, -48.5, -140, -134, -10, 54, true);
export const SECRET: RoutePoint[] = [
  { p: at(-20, -30, -138), mode: 'climb' }, { p: at(-32.7, -29.5, -138), mode: 'run' }, { p: at(-39, -18, -138), mode: 'climb' },
  { p: at(-42, -18, -137), mode: 'run' }, { p: at(-50, -10, -137), mode: 'climb' },
];

// --- 4. The stragglers' road: the rule turned over. The way on is upstream, and only stillness, behind a stone, is safe ---
const S = PLAN.stragglers;
box('road', S.x0, S.x1, S.z0, S.z1, S.y, 21); k.go('run', -112, S.y, -216.5);
for (let i = 0; i < 5; i++) box('rock', -102 + i * 17.6, -85 + i * 17.6, -214.4 - (i % 2) * 0.5, -212, S.y + 3.8 + (i * 7 % 5) * 0.5, 9); // a broken bank on the ring side, so that nobody is swept back into the pit
for (const [i, [x, z]] of S.stones.entries()) { box('rock', x, x + 1.8, z - S.lee, z + S.lee, S.y + 3.6, 4.4); const side = i % 2 ? 1 : -1; k.go('run', x - 1.6, S.y, z); k.go('run', x + 0.9, S.y, z + side * (S.lee + 1.5), 1.4); }

// --- 5. The dismal shore: nothing hunts you here -----------------------------------------------------------------------
box('rock', -26, -6, -250, -231, -42.5, 20); k.go('run', -16, -42.5, -246);
const B = PLAN.bank; box('rock', B.x0, B.x1, B.z0, B.z1, B.y, 18); k.go('run', -22, B.y, -262);
box('bone', -36, -35.4, -274, -258, B.y + 1, 1.2); k.go('run', -44, B.y, -268); k.go('run', -60, B.y, -266);
box('rock', -72, -48, -294, -274, -32, 14, true); k.go('climb', -60, -32, -276); k.go('run', -60, -32, -281);
box('masonry', -67, -53, -304, -286, -20, 13, true); k.go('climb', -60, -20, -288);
k.go('run', -60, -20, -297); k.go('leap', -60, -50, -334, 3);

// --- 6. The crossing ---------------------------------------------------------------------------------------------------
// The barge stands still in the sim and the dressing moves river, rocks and shore past it, so that fights, zones and strikes hold still. Its yard is a real mover.
const H = PLAN.boat;
box('hull', H.x - H.half, H.x + H.half, H.z0, H.z1, H.deck, 6);
// The bulwark: chains lashed from rib to rib, drawn by the barge. Too high to vault, so a step back in the fight is not a death.
for (const s of [-1, 1]) box('ward', H.x + s * (H.half + 0.3) - 0.3, H.x + s * (H.half + 0.3) + 0.3, H.z0, H.z1 + 0.6, H.deck + 4.4, 5);
box('ward', H.x - H.half, H.x + H.half, H.z1, H.z1 + 0.6, H.deck + 4.4, 5);
for (const s of [-1, 1]) { box('ward', H.x + s * (H.half - 0.3) - 0.3, H.x + s * (H.half - 0.3) + 0.3, -384, -372, H.castle + 4.4, 4.4); box('ward', H.x + s * 8.75 - 4.25, H.x + s * 8.75 + 4.25, -372.5, -372, H.castle + 4.4, 4.4); }
box('ward', H.x - H.half, H.x + H.half, -384.6, -384, H.castle + 4.4, 4.4);
box('hull', H.x - 6, H.x + 4, -344, -343.4, -49, 1); box('hull', H.x - 12, H.x - 4, -365, -364.4, -49, 1);
k.go('fight', -60, -50, -340); k.go('fight', -62, -50, -350); k.go('run', -66, -50, -347);
box('hull', -69.5, -66.5, -353, -350, -42, 8.5, true); k.go('climb', -68, -42, -351.5);
// A loose yard swings from mast to mast as the barge heaves. Board it, and be carried across.
k.ride(k.mover(box('hull', -65, -61.4, -353.8, -350, -41.6, 0.8), [at(0, 0, 0), at(8.4, 0, 0)], { id: 'yard', speed: 1.9, pause: 2.2 }), 1);
box('hull', -51.4, -48.4, -353.4, -350.4, -34, 16.5, true); k.go('climb', -50, -34, -351.9);
box('hull', -56, -52, -361, -357.6, -35, 0.8); k.go('run', -54, -35, -359.6);
box('hull', -60.5, -56.5, -368, -364.6, -36.6, 0.8); k.go('run', -58.5, -36.6, -366.4);
box('hull', H.x - H.half, H.x + H.half, -384, -372, H.castle, 17); k.go('run', -58, H.castle, -374.6); k.go('fight', -60, H.castle, -378); k.go('interact', -60, H.castle, -378);

k.prop('gate.world', 0, 0, 0);
const LIVID: Mood = { sky: 0x2b343b, fog: 0x2b343b, fogDensity: 0.0048, key: 0xffffff, keyDir: v(-0.62, 0.62, 0.48), sun: 3.6, ambient: 0x3d4952, accent: 0x1d1512, weather: 'ash' };
const flow = (x0: number, x1: number, z0: number, z1: number, dir: number, y: number = R): Wind =>
  ({ zone: zone((x0 + x1) / 2, y + 4, (z0 + z1) / 2, x1 - x0, 10, z1 - z0), dir: v(dir, 0, 0), strength: 18, period: 1, on: 1, phase: 0 });

/** The stragglers' road, less the lee of each stone. */
const open: { x0: number; x1: number; z0: number; z1: number }[] = [], exposed: typeof open = [], LEE = 4.6;
S.stones.forEach(([x, z], i) => {
  const from = i ? S.stones[i - 1][0] : S.x0 + 8, a = { x0: from, x1: x - LEE, z0: S.z0, z1: S.z1 }; open.push(a);
  exposed.push(a, { x0: x - LEE, x1: x, z0: S.z0, z1: z - S.lee }, { x0: x - LEE, x1: x, z0: z + S.lee, z1: S.z1 });
});
{ const a = { x0: S.stones[S.stones.length - 1][0], x1: S.x1 - 9, z0: S.z0, z1: S.z1 }; open.push(a); exposed.push(a); }

k.river(zone(32, R + 1, -112, 144, 3, 18), at(0.4, 0, 0), { slow: 1 }); k.river(zone(-17, R + 1, -182, 214, 3, 18), at(-0.4, 0, 0), { slow: 1 });

export default level(k, {
  id: 'gate', title: 'The Gate and Acheron', canto: 'Canto III', mood: LIVID, spawn: at(0, 0, 160), yaw: 0, killY: -58,
  leaps: [{ zone: zone(0, 62, -5.8, 12, 6, 4.6), to: at(0, -46, -80) }, { zone: zone(75, -2, -166.6, 10, 6, 4.8), to: at(72, R, -182) }, { zone: zone(-60, -18, -301.6, 14, 6, 4.8), to: at(-60, -50, -334) }],
  // Stops short of the climbable walls, so the flow never drags on a climb.
  winds: [flow(-40, 104, -121, -103, 1), flow(-124, 90, -191, -173, -1), ...exposed.map(e => flow(e.x0, e.x1, e.z0, e.z1, -1, S.y))],
  // The gadflies and hornets of 3.66: they land where you will be if you do not keep moving. The oar of 3.111 does the same.
  strikes: [
    // Radius over warning: wide enough to catch whoever only drifts, or fights the flow; whoever runs with it is long gone.
    { id: 'hornets', every: 2.4, warn: 0.95, radius: 2.6, damage: 10, zone: zone(32, R + 1, -112, 144, 5, 20) },
    // None over the two short hops at the end: a sting in mid-leap is a death nobody earned.
    { id: 'hornets2', every: 2, warn: 0.95, radius: 2.6, damage: 12, zone: zone(9, R + 1, -182, 162, 5, 20) },
    ...open.map((e, i) => ({ id: `lee${i}`, every: 1.5, warn: 0.95, radius: 2.6, damage: 12, zone: zone((e.x0 + e.x1) / 2, S.y + 1, (e.z0 + e.z1) / 2, e.x1 - e.x0, 5, e.z1 - e.z0) })),
    { id: 'oar', every: 5, warn: 1.4, radius: 3.4, damage: 16, zone: zone(H.x, H.deck + 1, -350, 26, 4, 44) },
  ],
  enemies: [
    { id: 'a1', kind: 'umbra', p: at(88, -42, -134), yaw: 0, group: 'first' },
    { id: 'a2', kind: 'umbra', p: at(84, -42, -137), yaw: 3, group: 'pair', dormant: true },
    { id: 'm1', kind: 'umbra', p: at(9, -44, -142), yaw: 1.5, group: 'watch', patrol: [at(9, -44, -141), at(7, -44, -151)] }, { id: 'm2', kind: 'umbra', p: at(-8, -44, -150), yaw: 1.5, group: 'hall', dormant: true }, { id: 'm3', kind: 'umbra', p: at(-4, -44, -134), yaw: 1.5, group: 'hall', dormant: true },
    { id: 'm4', kind: 'brute', p: at(-9, -44, -136), yaw: -1, group: 'hall2', dormant: true },
    { id: 't1', kind: 'umbra', p: at(50, -34, -163), yaw: 0, group: 'tower' },
    { id: 'c1', kind: 'umbra', p: at(-66, -50, -350), yaw: 3.1, group: 'crew1', dormant: true }, { id: 'c2', kind: 'umbra', p: at(-54, -50, -350), yaw: 3.1, group: 'crew1', dormant: true },
    { id: 'c3', kind: 'umbra', p: at(-70, -50, -362), yaw: 3.1, group: 'crew2', dormant: true },
    { id: 'c7', kind: 'brute', p: at(-60, H.castle, -379.6), yaw: 3.1, group: 'crew3', dormant: true },
  ],
  triggers: [
    { id: 'start', actions: [{ do: 'objective', text: 'Follow the broken road to the Gate' }, { do: 'hint', text: 'Hold sprint. Run at an edge and you will leap it' }] },
    { id: 'half', zone: zone(0, 10, 81, 12, 4, 12), actions: [{ do: 'checkpoint' }] },
    { id: 'plaza', zone: zone(0, 1, 30, 52, 4, 22), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'gate.inscription' }, { do: 'objective', text: 'Climb the Gate' }, { do: 'hint', text: 'There is no floor beyond the doors. The way in is over the words' }] },
    { id: 'doors', zone: zone(-11.2, 23, 7.5, 5, 3, 4), actions: [{ do: 'checkpoint' }] },
    { id: 'cornice', zone: zone(0, 35, 5, 52, 3, 4), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Climb the inscription' }] },
    { id: 'crown', zone: zone(0, 61, -2, 40, 3, 12), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Go through' }, { do: 'hint', text: 'Stand in the arch and jump' }] },
    { id: 'land', zone: zone(0, -45, -82, 26, 4, 24), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'gate.neutrals' }, { do: 'objective', text: 'Cross the ring of the neutrals' }] },
    { id: 'enter', zone: zone(-9, R + 1, -110, 62, 4, 18), actions: [{ do: 'strikes', id: 'hornets', on: true }, { do: 'hint', text: 'Run with them. The wasps settle on whoever stands still' }] },
    { id: 'ridge', zone: zone(89, -41, -132, 22, 4, 20), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Fight clear of the ridge' }, { do: 'hint', text: 'Parry as the blade falls, then strike' }] },
    { id: 'pair', cleared: 'first', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'pair' }] },
    { id: 'west', cleared: 'pair', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Go west along the ridge, above the running' }] },
    { id: 'perch', zone: zone(12, -37, -146, 5, 3, 5), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Take the hall below' }, { do: 'hint', text: 'Attack from above, before you are seen' }] },
    { id: 'hall', cleared: 'watch', actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'hall' }, { do: 'objective', text: 'Hold the floor' }] },
    { id: 'hall2', cleared: 'hall', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'hall2' }, { do: 'hint', text: 'You cannot parry the great ones. Dodge, then strike' }] },
    { id: 'hall3', cleared: 'hall2', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Climb the tower in the pit' }] },
    { id: 'east', zone: zone(29, -42, -158.5, 17, 4, 8), actions: [{ do: 'objective', text: 'Climb the tower in the pit' }] },
    { id: 'tower', cleared: 'tower', actions: [{ do: 'checkpoint' }, { do: 'heal' }] },
    { id: 'top', zone: zone(75, -3, -164, 10, 3, 9), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Dive into the running, and ride the ring west' }, { do: 'hint', text: 'These gaps are too wide to leap alone. Run with them and press jump at the edge' }] },
    { id: 'refusal', zone: zone(-51, -9, -137, 6, 4, 7), interact: 'Look', actions: [{ do: 'cutscene', id: 'gate.refusal' }, { do: 'checkpoint' }] },
    { id: 'ride', zone: zone(67, R + 1, -182, 46, 4, 20), actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'hornets2', on: true }] },
    { id: 'ride2', zone: zone(-67, R + 1, -182, 14, 4, 20), actions: [{ do: 'checkpoint' }] },
    { id: 'out', zone: zone(-112, -39, -201, 20, 4, 18), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Go against the stragglers, east to the river' }] },
    { id: 'against', zone: zone(-116, S.y + 1, -220.5, 16, 4, 13), actions: [{ do: 'checkpoint' }, ...open.map((_, i) => ({ do: 'strikes' as const, id: `lee${i}`, on: true })), { do: 'hint', text: 'Against them, only stillness saves you. Rest in the lee of the stones' }] },
    { id: 'against2', zone: zone(-71, S.y + 1, -218.5, 4, 4, 5), actions: [{ do: 'checkpoint' }] },
    { id: 'through', zone: zone(-13, S.y + 1, -220.5, 9, 4, 13), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Go down to the river' }] },
    { id: 'shore', zone: zone(-24, B.y + 1, -262, 40, 4, 12), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Climb the margin and look for the ferry' }] },
    { id: 'margin', zone: zone(-60, -19, -293, 14, 4, 12), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'gate.charon' }, { do: 'objective', text: 'Throw yourself from the margin' }, { do: 'hint', text: 'Stand at the end of the margin and jump' }] },
    { id: 'aboard', zone: zone(H.x, H.deck + 1, -335, 26, 4, 14), actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'crew1' }, { do: 'objective', text: 'Hold the deck' }] },
    { id: 'crew2', cleared: 'crew1', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'crew2' }, { do: 'strikes', id: 'oar', on: true }, { do: 'hint', text: 'He beats with his oar whoever lags behind. Keep moving' }] },
    { id: 'crew3', cleared: 'crew2', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Climb the mast to the ferryman' }] },
    { id: 'yards', after: 'crew3', zone: zone(-58.5, -35.6, -366.3, 4.4, 3, 4), actions: [{ do: 'checkpoint' }, { do: 'heal' }] },
    { id: 'crew4', zone: zone(H.x, H.castle + 1, -377, 24, 3, 9), actions: [{ do: 'spawn', group: 'crew3' }, { do: 'objective', text: 'Beat down his deckhand. He will not hear you while it stands' }] },
    { id: 'up', cleared: 'crew3', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Answer the ferryman' }, { do: 'hint', text: 'He cannot be beaten. He can be answered' }] },
    { id: 'answer', zone: zone(H.x, H.castle + 1, -378, 14, 4, 10), cleared: 'crew3', interact: 'Answer him', actions: [{ do: 'strikes', id: 'oar', on: false }, { do: 'cutscene', id: 'gate.swoon' }, { do: 'next', level: 'limbo' }] },
  ],
});
