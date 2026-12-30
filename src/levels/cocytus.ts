// NEEDS: clear ice wall 13 m, ice block 4 to 7 m with a climbable face, standing ice shard 10 m, iron lock wheel in ice, frozen shade in 3 poses, sleeping giant 45 m, cleft in rock stopped with ice.
import { NOW_AND_THEN } from '../sim/rivals/rivals.ts';
import type { Action, EnemyKind, EnemySpawn, Mood, V3, Zone } from '../sim/types.ts';
import { at, level, zone } from './kit.ts';
import { bridges, fangs, lane, oaths, yard } from './cocytus/lake.ts';
import { FIRM, risen, SHOAL, SHOAL_ENDS, THIN } from './cocytus/yard.ts';
import { wings } from './cocytus/wings.ts';
import { sleepers } from './cocytus/sleepers.ts';
import { ANTAEUS, BOCCA, BROTHERS, CAUSE, EPHIALTES, EXIT, HOLE, KEY, LAKE, LOCKS, local, NIMROD, PALM, polar, RIM, Ring, SET_DOWN, STOOP_PATH, yawAt } from './cocytus/plan.ts';
import { HERE } from './springs.ts';

const L = LAKE, k = new Ring(), E = EPHIALTES.a, MID = 114.6;
/** Upright box zone centred on a ring point. */
const near = (a: number, r: number, y: number, w: number, h = 2.4): Zone => { const p = polar(a, r); return zone(p.x, y + h / 2 - 1, p.z, w, h, w); };
const spot = (p: V3, w: number, h = 6): Zone => zone(p.x, p.y + h / 2 - 1, p.z, w, h, w);
const enemies: EnemySpawn[] = [];
const foe = (id: string, kind: EnemyKind, p: V3, yaw: number, group: string, o: Partial<EnemySpawn> = {}) => enemies.push({ id, kind, p, yaw, group, ...o });

// ---- 1. Less than night, and less than day (31.10): the broken bank ----------------------------------------------
k.box(0, 2.4, 190, 24, 26, 30); k.box(-2, 3.4, 186, 13, 0.7, 1.4, { m: 'masonry' }); k.go('run', -2, 2.4, 183);      // vault
k.box(1, 1.6, 164, 22, 17.5, 30); k.go('run', 0, 1.6, 170);                                                           // 4 m crevice
k.box(-4, 2.6, 165, 7, 0.7, 1.4, { m: 'masonry' }); k.box(6, 4.6, 162, 4, 4, 3.4, { m: 'masonry', climb: true }); k.go('run', -2, 1.6, 158);
k.box(-3, 1.2, 147.5, 24, 13.5, 30); k.go('run', -3, 1.2, 152);
// The rampart. From its walk the towers turn out to be shoulders.
k.box(0, 8.4, 138.4, 44, 5, 40, { m: 'masonry', climb: true }); k.go('climb', -3, 8.4, 138.6);
for (const x of [-18, -12, -6.5, 0.5, 6, 12, 18]) k.box(x, 9.4, 136.3, 2.6, 0.7, 1.2, { m: 'masonry' });
for (const x of [-16, 16]) k.box(x * 1.06, 14, 150, 8, 32, 44);
for (const x of [-19, 19]) k.box(x, 16, 185, 8, 50, 46); k.box(0, 16, 206, 44, 8, 46);

// ---- 2. Nimrod's court --------------------------------------------------------------------------------------------
k.box(0, 0, 123, 32, 26, 44); k.box(20, 13, 122, 9, 36, 60); k.box(-21, 11, 130.5, 11, 12, 55);
k.box(-3, 0.9, 131, 7, 5, 0.9, { m: 'drift' }); k.go('leap', -3, 0.9, 130.6);
k.box(10, 5.2, 128, 5, 5, 5.2, { m: 'masonry', climb: true }); k.box(-8, 1, 121, 5, 0.7, 1, { m: 'masonry' }); k.box(7, 1, 117, 0.7, 5, 1, { m: 'masonry' });
k.go('fight', 0, 0, 121);
foe('n1', 'umbra', at(-6, 0, 117), 0, 'court'); foe('n2', 'umbra', at(3, 0, 114), 2.6, 'court2', { dormant: true }); 
k.go('run', 0, 0, 114.5);
// The margin breaks. His horn is the only wind, and it blows the way you must go.
k.arc(10, 116.5, 0, 12.4, 13); k.to('run', 11.5, MID, 0);
k.arc(10, 126, 12, 17, 6);
k.arc(19.4, 115.5, 0.2, 7, 11); k.to('gust', 18.6, MID, 0.2); k.to('run', 20.3, MID, 0.2);
k.arc(27.2, 115, 0, 6.4, 10); k.to('gust', 26.5, MID, 0); k.to('run', 28, MID, 0);

// ---- 3. The bastion -----------------------------------------------------------------------------------------------
k.arc(38, 123, 0, 28, 26); k.to('run', 33.5, MID, 0);
k.arc(34, 130, 6, 5, 5, { m: 'masonry', climb: true, h: 6 }); k.arc(42, 131, 3.4, 6, 4, { m: 'masonry', climb: true, h: 3.4 }); k.arc(38.5, 119, 1, 5, 0.7, { m: 'masonry', h: 1 }); k.arc(40.5, 124, 1, 0.7, 5, { m: 'masonry', h: 1 });
k.arc(38, 139, 13, 34, 6); k.arc(29.6, 131, 12, 6, 18); k.arc(46.6, 131, 12, 6, 18);
foe('b1', 'umbra', polar(37, 121), yawAt(38) + 1.4, 'bastion'); foe('b2', 'umbra', polar(41, 117), yawAt(38) - 0.6, 'bastion'); foe('b3', 'archer', polar(42, 131, 3.4), yawAt(38) + 1.4, 'bow');
foe('b4', 'brute', polar(42.5, 126), yawAt(42) + 1.6, 'warden', { dormant: true });
k.to('fight', 38, 121.5, 0); k.to('run', 44, 113, 0);

// ---- 4. Ephialtes: the rim is gone, and the way on is over him -----------------------------------------------------
k.part(E, 14, 17, 111, 113.6, -0.9, 0.3); k.part(E, 9, 11.8, 111, 113.6, -0.4, 0.8);
const eph = (x: number, r: number, y: number, mode: 'run' | 'climb' | 'leap' = 'run') => { const p = local(E, x, r); k.go(mode, p.x, y, p.z); };
eph(15.5, 112.4, 0.3); eph(10.4, 112.4, 0.8);
k.part(E, 0.5, 7, 109, 114, -1, 1); eph(4.6, 112.7, 1);                       // the apron of the margin
k.part(E, -6.4, 6.4, 106, 110.9, -30, 1); k.part(E, -6.4, 6.4, 106, 111.2, 1, 5.6, { climb: true }); eph(4.4, 110.4, 5.6, 'climb');   // the arm pinioned in front (31.87)
eph(-3.6, 110.4, 5.6);
k.part(E, -6, 6, 103, 109.4, 0, 9.4, { climb: true }); eph(-3.8, 108.7, 9.4, 'climb');        // the chain's upper gyres
eph(4.2, 108.7, 9.4);
k.part(E, -7.5, 7.5, 102, 107.8, 4, 13.2, { climb: true }); eph(4.6, 107, 13.2, 'climb');       // his shoulders
eph(0, 107.3, 13.2); eph(-6.6, 107, 13.2); k.route.at(-1)!.r = 2.6;
k.part(E, -2.3, 2.3, 102, 106.2, 13, 19.4, { climb: true }); k.part(E, -1.25, 1.25, 102.4, 104.9, 19, 20.5);                                   // his head: the hard climb
k.arc(55, 126, L - 5, 40, 26, { h: 8 }); k.arc(55, 137, 11, 44, 8); k.arc(23, 128, L - 5, 46, 20, { h: 8 }); k.arc(22, 135, 11, 44, 8);
const drift2 = local(E, -23.6, MID, 0.9);
k.arc(67.6, 117, 0, 13, 14); k.part(E, -27, -20.4, 111.6, 117.6, 0, 0.9, { m: 'drift' }); k.go('leap', drift2.x, 0.9, drift2.z);

// ---- 5. The margin beyond ------------------------------------------------------------------------------------------
k.to('run', 69, MID, 0);
const asleep = sleepers(k, foe);
k.arc(98.6, 117, 0, 21, 14); k.arc(101, 128, 12, 22, 8); k.arc(106.8, 117, 10, 8, 20);
foe('t1', 'umbra', polar(94.6, MID), yawAt(94) + 1.57, 'terrace'); foe('t2', 'umbra', polar(101, 117), yawAt(98) + 1.57, 'terrace2', { dormant: true });
for (const [a, w] of [[94.4, 5], [101.8, 4.4]]) k.arc(a, 110.7, 1.1, w, 0.8, { m: 'masonry', h: 1.4 }); // what is left of a parapet
k.to('fight', 96, MID, 0); k.to('run', 98, 112, 0);

// ---- 6. Antaeus ----------------------------------------------------------------------------------------------------
const palm = k.arc(PALM.a, PALM.r, PALM.y, 6.4, 6.6, { m: 'unseen', h: 1.6, id: 'antaeus-hand' });
const from = polar(PALM.a, PALM.r, PALM.y), off = (p: V3) => at(p.x - from.x, p.y - from.y, p.z - from.z);
// He stoops with you in his palm (31.136-143).
const stoop = [at(0, 0, 0), ...STOOP_PATH.map(([x, y, r]) => off(local(ANTAEUS.a, x, r, y))), off(polar(SET_DOWN.a, SET_DOWN.r, L + 0.4))], hand = k.mover(palm, stoop, { id: 'stoop-hand', speed: 3.2, mode: 'once', off: true });
// The fingers close round you: nobody strolls off the edge halfway down.
const grip = [[-2.95, 0, 0.5, 6.4], [2.95, 0, 0.5, 6.4], [0, -3.05, 6.4, 0.5], [0, 3.05, 6.4, 0.5]].flatMap(([x, r, w, d], i) => {
  const s = k.part(PALM.a, x - w / 2, x + w / 2, PALM.r + r - d / 2, PALM.r + r + d / 2, PALM.y, PALM.y + 1.5); s.off = true; k.mover(s, stoop, { id: `finger${i}`, speed: 3.2, mode: 'once', off: true }); return [s.id, `finger${i}`];
});
const held = (on: boolean): Action[] => [...grip.map(id => ({ do: 'switch', id, on }) as Action), ...(['jump', 'dodge', 'sprint'] as const).map(verb => ({ do: 'verb', verb, on: !on }) as Action)];
k.arc(SET_DOWN.a, SET_DOWN.r, L + 0.36, 9, 9, { m: 'drift', h: 0.4 }); // the snow he sets you down on
k.ride(hand, 3, 1.4); k.to('run', 111.5, 90, L);
for (const g of [NIMROD, EPHIALTES, ANTAEUS]) k.arc(g.a, g.r, L + 7, 13, 10, { h: 9 });
// The foot of the near side, unbroken even where the margin above has fallen: nothing on the ice leads out of the world.
k.spoke(36, 77.5, 112); k.spoke(76, 77.5, 112); for (let a = 41; a < 112; a += 7) k.arc(a, 113.4, L + 7, 15, 5, { h: 14 });
// The rim's far side: only its foot is ever reached.
for (let a = 112; a < 356; a += 8) k.arc(a, 118, a % 24 ? 0 : 3, 18, 16);

// ---- 7. Caina: look how thou steppest (32.19) -----------------------------------------------------------------------
const sheet = [k.box(0, L, 0, 118, 118, 6, { m: 'unseen' })]; for (let a = 0; a < 360; a += 12) sheet.push(k.arc(a, 83, L, 24, 58, { m: 'unseen', h: 6 }));
for (const s of sheet) s.skin = 'ice';
k.ridge(-12, 168, 79); k.spoke(184, 77, 112);
export const heads: { a: number; r: number }[] = [];
const head = (a: number, r: number) => { heads.push({ a, r }); k.arc(a, r, L + 0.8, 0.55, 0.55, { m: 'unseen', h: 1 }); };
for (const [a, r] of [[111, 86.4], [112.4, 97], [113.2, 89], [113.8, 101.4], [116.4, 82.6], [118.6, 103], [120, 81.8], [122.4, 104], [123.6, 82.4], [104.5, 90], [103, 97], [106.4, 84]]) head(a, r);
// The two brothers of 32.41-51, breast to breast. Between the wall of blocks and the open ice they come out of the lake, still in one piece: there is a wall to run them into.
for (const i of [1, 2]) foe(`ram${i}`, 'umbra', polar(BROTHERS.a, BROTHERS.r, L), yawAt(BROTHERS.a) + 1.57, 'brothers', { breed: 'ram', dormant: true });
k.arc(113.6, 95.4, L + 3.2, 2.4, 2.4, { m: 'ice', h: 4.2 });
k.to('run', 114.4, 91.4, L); k.to('run', 117.6, 91.6, L); k.to('fight', 119, 92, L); k.to('run', 124.6, 93.6, L);
k.arc(129, 95.5, L + 4.6, 7, 31, { m: 'ice', climb: true, h: 6 }); k.to('climb', 128.4, 93, L + 4.6); k.to('run', 130.4, 92, L + 4.6);
const rolling = lane(k);
// The spire: up through the frozen fall, to see the whole of the lake and what stands in the middle of it.
k.arc(154, 105, L + 5, 6, 6, { m: 'ice', climb: true, h: 6 }); k.to('climb', 153.4, 104, L + 5);
k.arc(149.4, 99.4, L + 11.4, 5, 5, { m: 'ice', climb: true, h: 13 }); k.to('climb', 149.6, 99.6, L + 11.4);
k.arc(138.6, 93.4, L + 11, 5, 6, { m: 'ice', h: 13 }); k.arc(141.9, 88.6, L + 10.2, 3, 3.4, { m: 'ice', h: 12 });
k.arc(145.6, 91.4, L + 18.5, 5, 6, { m: 'ice', climb: true, h: 20 }); k.to('climb', 145.8, 92.4, L + 18.5); k.to('run', 145.9, 89.8, L + 18.5);
const drift3 = polar(152, 88, L + 0.4); k.arc(152, 88, L + 0.4, 6, 6, { m: 'drift', h: 0.4 }); k.go('leap', drift3.x, L + 0.4, drift3.z);
for (const [a, r] of [[135.4, 85.6], [136.4, 96.6], [139.4, 85], [142.4, 97.6]]) head(a, r);
// "Livid, as far down as where shame appears, were the disconsolate shades within the ice" (32.34-35): here they come out of it. The floor of the fight is a lake, and it breaks (cocytus/yard.ts).
k.arc(180.5, 108, L + 3, 5, 4, { m: 'ice', climb: true, h: 4 }); risen(foe);
k.to('run', 157, 92, L); k.to('fight', 167, 95, L); k.to('run', 170, 90, L); k.to('run', 175, 79, L);

// ---- 8. Antenora: no hand to raise ----------------------------------------------------------------------------------
k.spoke(136, 50, 80); k.ridge(181, 292.4, 79); k.ridge(299.6, 350, 79); k.ridge(292.4, 299.6, 86.5); k.spoke(291.8, 78, 88); k.spoke(300.2, 78, 88); k.ridge(162, 346, 52.5); k.spoke(357, 49.5, 80);
k.to('run', 178.5, 69, L);
k.arc(186, 66, L + 5.6, 6, 9, { m: 'ice', climb: true, h: 7 }); k.to('climb', 186, 66, L + 5.6);
for (const [a, r, y] of [[193.6, 68, 5.2], [200.4, 64.6, 5.8], [207.4, 67.4, 5], [222.6, 65, 5]]) k.arc(a, r, L + y, 3.6, 4, { m: 'ice', climb: true, h: y + 1 });
k.arc(215, 68, L + 5.6, 5, 5, { m: 'ice', climb: true, h: 7 }); k.arc(230, 66, L + 5.4, 5, 16, { m: 'ice', climb: true, h: 7 });
const yoke = yard(k, foe);
k.to('run', 193.6, 68, L + 5.2); k.to('interact', LOCKS[0].a, LOCKS[0].r + 1, L); k.to('climb', 200.4, 64.6, L + 5.8); k.to('run', 207.4, 67.4, L + 5); k.to('run', 215, 68, L + 5.6); k.to('interact', LOCKS[1].a, LOCKS[1].r - 1, L); k.to('climb', 222.6, 65, L + 5); k.to('run', 230, 66, L + 5.4);
for (const [a, r] of [[190, 73], [198, 57], [202, 76], [206, 58], [211, 62.5], [217, 74.6], [219, 58.5], [225, 71], [226, 60], [237, 58], [238.6, 73], [249, 74], [252, 60.5]]) head(a, r);
k.to('run', 235.4, 66, L);
k.to('run', HOLE.a - 2.6, HOLE.r, L); k.to('run', 252, 66, L); const falls = bridges(k), roof = fangs(k, foe);

// ---- 9. Ptolomea: the open plain -------------------------------------------------------------------------------------
k.ridge(357, 522, 52.5);
const sworn = oaths(k);
for (const [a, r] of [[247, 44], [238, 30]]) k.arc(a, r, L + 3.4, 5, 1.6, { m: 'ice', h: 5 });
k.to('run', 281, 34, L); const beat = wings(k);
k.part(CAUSE.a, -10, 10, -8, 9.5, L - 2, L + 40); for (const s of [-1, 1]) k.part(CAUSE.a, s * 15 - 5, s * 15 + 5, -4.5, 5, L - 2, L + 14);

// The cold lies in the bottom of the well like water: it takes the sprint in Caina and the sword arm in Antenora, and anywhere high enough gives them back.
const low = zone(0, L + 0.8, 0, 236, 3.6, 236);
k.cold(low, [], { id: 'caina', secs: 15, max: 0.5, off: true }); /* Fighting on the ice keeps it from taking anything, but he carries it on into Antenora. */ k.cold(low, [], { id: 'shoal', secs: 15, max: 0.28, off: true }); /* It goes deeper at the first lock, just through the gap in the wall: there it takes the sword arm of whoever is slow, but not before a fair fight with its keeper is over. */ k.cold(zone(-2, L + 0.8, -73, 24, 3.6, 24), [], { id: 'gap', secs: 50, max: 0.79, off: true });
k.cold(low, [], { id: 'antenora', secs: 50, max: 0.79, off: true });
const out = polar(275, 1), gust = polar(284, 33);
const MOOD: Mood = { sky: 0x070b10, fog: 0x121a22, fogDensity: 0.0105, key: 0xd6e6f8, keyDir: KEY, ambient: 0x4a5a6a, accent: 0x10202c, weather: 'snow', sun: 5 };
const bocca = polar(BOCCA.a, BOCCA.r, L), bros = polar(BROTHERS.a, BROTHERS.r, L), crown = local(E, 0, 103.8, 20.5), hole = polar(HOLE.a - 2.6, HOLE.r, L);
for (const kind of ['heaven', 'terrain', 'crags', 'fangs', 'giants', 'sleepers', 'souls', 'lake', 'wind', 'cause', 'famine']) k.prop(`cocytus:${kind}`, 0, 0, 0);
export default level(k, {
  springs: HERE.cocytus,
  id: 'cocytus', heavy: [{ c: at(0, L + 14, 0), h: at(116, 30, 116) }], rivals: { ...NOW_AND_THEN, alone: ['watch', 'watch-bow', 'brothers', 'fangs', 'fangs2', 'fangs3'] }, title: 'Cocytus', canto: 'Cantos XXXI–XXXIII', mood: MOOD, spawn: at(0, 2.4, 198), yaw: 0, killY: L - 8, enemies,
  winds: [
    { zone: zone(-38, 2, 110, 46, 14, 30), dir: at(-0.945, 0, -0.326), strength: 12, period: 6, on: 2.6, phase: 0 },
    // The breath that is only felt, on the way to Alberigo. The wings themselves keep its time, and so does the blast of the last walk (`cocytus/wings.ts`).
    { zone: zone(gust.x, L + 3, gust.z, 12, 10, 14), dir: at(out.x, 0, out.z), strength: 9, period: 5.4, on: 3, phase: 3 },
  ],
  lake: { sheet: sheet.map(s => s.id), y: L, deep: 5, thin: THIN, firm: FIRM }, horde: SHOAL,
  leaps: [
    ...asleep.leaps,
    { zone: zone(0, 9.4, 137.6, 40, 3, 4), to: at(-3, 0.9, 131), into: 'snow' },
    { zone: spot(local(E, -6.3, 106, 13.2), 5, 4), to: drift2, into: 'snow' },
    { zone: spot(polar(145.9, 89.8, L + 18.5), 6, 4), to: drift3, into: 'snow' },
  ],
  strikes: [
    { id: 'nimrod', every: 4.5, warn: 1.3, radius: 2, damage: 14, zone: zone(0, 1, 121, 40, 8, 30) },
    ...roof.strikes,
    { id: 'shake', every: 5.5, warn: 1.4, radius: 1.3, damage: 8, zone: spot(local(E, 0, 108, 0), 26, 44) },
  ],
  triggers: [
    { id: 'start', actions: [{ do: 'objective', text: 'Follow the horn' }] },
    { id: 'towers', zone: zone(0, 3, 154, 30, 8, 12), actions: [{ do: 'cutscene', id: 'cocytus-towers' }, { do: 'checkpoint' }] },
    { id: 'rampart', zone: zone(0, 9.4, 138.4, 44, 4, 6), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'They are not towers. Dive to the snow below.' }] },
    { id: 'court', zone: zone(-3, 2, 129, 30, 6, 10), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Clear the margin of the well' }, { do: 'hint', text: 'Everything here is ice. Hold {hand} to tear it up, and let go to throw it' }] },
    { id: 'babel', zone: zone(-10.5, 1, 115, 9, 6, 11), actions: [{ do: 'cutscene', id: 'cocytus-nimrod' }, { do: 'checkpoint' }, { do: 'objective', text: 'Go left along the rim' }, { do: 'hint', text: 'He can only blow his horn. Leap when it carries you.' }] },
    { id: 'court2', cleared: 'court', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'court2' }] },
    { id: 'rage', after: 'babel', cleared: 'court2', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'strikes', id: 'nimrod', on: true }] },
    { id: 'gap1', zone: near(11, MID, 0, 9), after: 'babel', actions: [{ do: 'checkpoint' }] },
    { id: 'gap2', zone: near(19.4, MID, 0, 7), actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'nimrod', on: false }] },
    { id: 'gap3', zone: near(27.2, MID, 0, 6), actions: [{ do: 'checkpoint' }] },
    { id: 'bastion', zone: near(34, MID, 0, 9), actions: [{ do: 'checkpoint' }, { do: 'heal' }] },
    { id: 'warden', cleared: 'bastion', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'spawn', group: 'warden' }, { do: 'hint', text: 'Let its blow fall, then cut.' }] },
    { id: 'bound', cleared: 'warden', actions: [{ do: 'heal' }] },
    { id: 'links', zone: near(44, 114, 0, 8), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'The rim is broken. Climb over the giant' }] },
    { id: 'quake', zone: spot(local(E, 0, 110, 5.6), 16, 5), actions: [{ do: 'strikes', id: 'shake', on: true }, { do: 'hint', text: 'Ephialtes shakes his chain. Keep moving.' }] },
    { id: 'crown', zone: spot(crown, 6, 4), interact: 'Look for Briareus', actions: [{ do: 'cutscene', id: 'cocytus-briareus' }, { do: 'checkpoint' }] },
    { id: 'past', zone: spot(drift2, 10), actions: [{ do: 'strikes', id: 'shake', on: false }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Find the giant who is unbound' }] },
    ...asleep.triggers,
    { id: 'terrace', zone: near(93, 119, 0, 9), actions: [{ do: 'heal' }, { do: 'checkpoint' }] },
    { id: 'terrace2', cleared: 'terrace', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'spawn', group: 'terrace2' }] },
    { id: 'antaeus', zone: near(98, 111, 0, 14), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Step into his hand' }] },
    { id: 'stoop', zone: near(PALM.a, PALM.r, PALM.y, 3.6, 4), actions: [{ do: 'cutscene', id: 'cocytus-antaeus' }, { do: 'switch', id: 'stoop-hand', on: true }, ...held(true)] },
    // Whoever catches a ledge on the way down, on the side of the ice that leads nowhere, is finished all the same.
    ...([[-79, 64, 66, 73], [-83, 25, 14, 6]] as const).map(([x, z, w, d], i) => ({ id: `abyss${i}`, zone: zone(x, L + 4, z, w, 11, d), actions: [{ do: 'hurt', damage: 999 } as Action] })),
    { id: 'down', zone: near(SET_DOWN.a, SET_DOWN.r, L, 10, 1.6), delay: 0.35, actions: [{ do: 'cutscene', id: 'cocytus-mast' }, ...held(false), { do: 'checkpoint' }, { do: 'heal' }, { do: 'switch', id: 'caina', on: true }, { do: 'objective', text: 'Cross the ice toward the middle' }] },
    { id: 'chill', after: 'down', delay: 9, actions: [{ do: 'hint', text: 'The cold lies on the lake. Climb out of it to feel your legs again.' }] },
    { id: 'brothers', zone: spot(bros, 9), after: 'down', actions: [{ do: 'cutscene', id: 'cocytus-brothers' }] },
    { id: 'rams', after: 'cocytus-brothers', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'brothers' }, { do: 'objective', text: 'Part the two brothers' }] },
    { id: 'parted-brothers', cleared: 'brothers', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Cross the ice toward the middle' }] },
    { id: 'shelf', zone: near(129, 93, L + 4.6, 10, 5), actions: [{ do: 'checkpoint' }] },
    { id: 'spire', zone: near(149.4, 99.4, L + 11.4, 6, 4), actions: [{ do: 'checkpoint' }] },
    ...rolling,
    { id: 'summit', zone: near(145.6, 91.4, L + 18.5, 6, 4), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'A thousand faces, made purple with cold.' }] },
    { id: 'mirror', zone: near(156, 94, L, 17), actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'switch', id: 'caina', on: false }, { do: 'switch', id: 'shoal', on: true }, { do: 'objective', text: 'They come up out of the ice' }, { do: 'hint', text: 'The ice bears you, but not a great blow. Leap, and strike down' }] },
    { id: 'mirror1', after: 'mirror', slain: 90, actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'hint', text: 'It freezes over again, and thinner' }] },
    // The first great one's fall buys him a breath.
    { id: 'mirror2', after: 'mirror1', cleared: 'mirror-great', actions: [{ do: 'checkpoint' }, { do: 'heal' }] },
    // Not before the great ones are down too: one that is left would follow him through the gap to the first lock.
    { id: 'mirrored', after: 'mirror2', cleared: 'mirror-last', slain: SHOAL_ENDS, actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Go on toward the middle' }] },
    { id: 'numb', zone: near(173, 73, L, 20), actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'switch', id: 'caina', on: false }, { do: 'switch', id: 'shoal', on: false }, { do: 'switch', id: 'gap', on: true }, { do: 'switch', id: 'antenora', on: true }, { do: 'objective', text: 'Break the two locks the brutes keep' }, { do: 'hint', text: 'Deeper, the cold takes your sword arm too.' }] },
    ...yoke,
    { id: 'bocca', zone: spot(bocca, 2.6), actions: [{ do: 'cutscene', id: 'cocytus-bocca' }] },
    { id: 'ugolino', zone: spot(hole, 13), after: 'quiet', actions: [{ do: 'cutscene', id: 'cocytus-ugolino' }, { do: 'checkpoint' }, { do: 'objective', text: 'Go on' }] },
    ...falls, ...roof.triggers, ...sworn, ...beat,
    { id: 'alberigo', zone: spot(polar(266, 32, L), 24), after: 'over', actions: [{ do: 'cutscene', id: 'cocytus-alberigo' }, { do: 'checkpoint' }] },
    { id: 'unkept', after: 'cocytus-alberigo', actions: [{ do: 'cutscene', id: 'cocytus-unkept' }] },
    { id: 'exit', zone: near(EXIT.a, EXIT.r, L, 5), after: 'under', interact: 'Go on', actions: [{ do: 'next', level: 'dis' }] },
  ],
});
export { RIM };
