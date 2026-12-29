import type { EnemyKind, EnemySpawn, Mood, V3, Zone } from '../sim/types.ts';
import { at, level, zone } from './kit.ts';
import { ALBERIGO, ANTAEUS, BOCCA, BROTHERS, CAUSE, EPHIALTES, HOLE, LAKE, local, NIMROD, PALM, polar, RIM, Ring, SET_DOWN, yawAt } from './cocytus/plan.ts';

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
foe('n1', 'umbra', at(-6, 0, 117), 0, 'court'); foe('n2', 'umbra', at(3, 0, 114), 2.6, 'court', { patrol: [at(9, 0, 114), at(-9, 0, 114)] }); foe('n3', 'umbra', at(9, 0, 120), 1.2, 'court');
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
foe('b1', 'umbra', polar(37, 121), yawAt(38) + 1.4, 'bastion'); foe('b2', 'umbra', polar(41, 117), yawAt(38) - 0.6, 'bastion'); foe('b3', 'umbra', polar(40, 127), yawAt(38) + 3, 'bastion', { patrol: [polar(43, 126), polar(36, 127)] });
foe('b4', 'brute', polar(42.5, 126), yawAt(42) + 1.6, 'warden', { dormant: true }); foe('b5', 'umbra', polar(35, 126), yawAt(35) - 1.5, 'warden', { dormant: true });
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
eph(0, 107, 13.2); eph(-6.2, 105.4, 13.2);
k.part(E, -1.7, 1.7, 102, 105.9, 13, 19.4, { climb: true }); k.part(E, -1.25, 1.25, 102.4, 104.9, 19, 20.5);                                   // his head: the hard climb
k.arc(55, 126, L - 5, 40, 26, { h: 8 }); k.arc(55, 137, 11, 44, 8); k.arc(23, 128, L - 5, 46, 20, { h: 8 }); k.arc(22, 135, 11, 44, 8);
const drift2 = local(E, -23.6, MID, 0.9);
k.arc(67.6, 117, 0, 13, 14); k.part(E, -27, -20.4, 111.6, 117.6, 0, 0.9, { m: 'drift' }); k.go('leap', drift2.x, 0.9, drift2.z);

// ---- 5. The margin beyond ------------------------------------------------------------------------------------------
k.arc(68, 128, 12, 20, 8); k.to('run', 70, MID, 0);
k.arc(73, MID, 1, 3.4, 4); k.to('run', 73, MID, 1);
k.arc(76.6, MID + 0.6, 2, 3.2, 3.4); k.to('run', 76.6, MID + 0.6, 2);
k.arc(80.4, MID, 7.6, 4, 5, { m: 'masonry', climb: true }); k.to('climb', 80.4, MID, 7.6);
k.arc(84.6, MID, 6, 3, 3.6, { m: 'masonry' }); k.to('run', 84.6, MID, 6);
k.arc(88.6, MID, 4.6, 3.6, 3.6, { m: 'masonry' }); k.to('run', 88.6, MID, 4.6);
k.arc(92, MID, 3, 4.4, 4.4, { m: 'masonry' }); k.to('run', 92, MID, 3);
k.arc(98.6, 117, 0, 21, 14); k.arc(79, 126, L - 5, 48, 22, { h: 8 }); k.arc(80, 135, 12, 50, 8); k.arc(98.6, 128, 12, 28, 8); k.arc(106.8, 117, 10, 8, 20);
foe('t1', 'umbra', polar(94.6, MID), yawAt(94) + 1.57, 'terrace'); foe('t2', 'umbra', polar(100, 117), yawAt(98) + 1.57, 'terrace', { patrol: [polar(101, 113), polar(101, 121)] });
k.to('fight', 95, MID, 0); k.to('run', 98, 112, 0);

// ---- 6. Antaeus ----------------------------------------------------------------------------------------------------
k.arc(PALM.a, PALM.r, PALM.y, 6.4, 6.6, { m: 'unseen', h: 1.6 }); k.to('run', PALM.a, PALM.r, PALM.y);
const down = polar(SET_DOWN.a, SET_DOWN.r, L);
k.go('leap', down.x, L, down.z); // NEEDS: moving solid. The hand itself should carry you from PALM to SET_DOWN.
for (const g of [NIMROD, EPHIALTES, ANTAEUS]) k.arc(g.a, g.r, L + 7, 17, 15, { h: 9 });
// The rim's far side: only its foot is ever reached.
for (let a = 112; a < 356; a += 8) k.arc(a, 118, a % 24 ? 0 : 3, 18, 16);

// ---- 7. Caina: look how thou steppest (32.19) -----------------------------------------------------------------------
const sheet = [k.box(0, L, 0, 118, 118, 6, { m: 'unseen' })]; for (let a = 0; a < 360; a += 12) sheet.push(k.arc(a, 83, L, 24, 58, { m: 'unseen', h: 6 }));
for (const s of sheet) s.skin = 'ice';
k.ridge(-92, 168, 79); k.spoke(184, 77, 112, 9);
export const heads: { a: number; r: number }[] = [];
const head = (a: number, r: number) => { heads.push({ a, r }); k.arc(a, r, L + 0.8, 0.55, 0.55, { m: 'unseen', h: 1 }); };
for (const [a, r] of [[112, 87], [113.4, 95], [115, 89.5], [116.2, 97.5], [117.2, 86], [118, 94], [119.6, 89], [120.4, 99], [121.4, 94.6], [122.6, 86.4], [123.4, 91], [124.6, 97]]) head(a, r);
k.to('run', 114.4, 92.4, L); k.to('run', 118.8, 91.4, L); k.to('run', 124.6, 93.6, L);
k.arc(129, 95.5, L + 4.6, 7, 31, { m: 'ice', climb: true, h: 6 }); k.to('climb', 128.4, 93, L + 4.6); k.to('run', 130.4, 92, L + 4.6);
// The spire: up through the frozen fall, to see the whole of the lake and what stands in the middle of it.
k.arc(134.2, 91, L + 4.2, 3.4, 4, { m: 'ice', h: 6 }); k.to('run', 134.2, 91, L + 4.2);
k.arc(138.6, 93.4, L + 11, 5, 6, { m: 'ice', climb: true, h: 13 }); k.to('climb', 138.2, 92.6, L + 11);
k.arc(141.9, 88.6, L + 10.2, 3, 3.4, { m: 'ice', h: 12 }); k.to('run', 141.9, 88.6, L + 10.2);
k.arc(145.6, 91.4, L + 18.5, 5, 6, { m: 'ice', climb: true, h: 20 }); k.to('climb', 145.2, 90.8, L + 18.5); k.to('run', 145.9, 89.8, L + 18.5);
const drift3 = polar(152, 88, L + 0.9); k.arc(152, 88, L + 0.9, 6, 6, { m: 'drift', h: 0.9 }); k.go('leap', drift3.x, L + 0.9, drift3.z);
for (const [a, r] of [[134, 98], [135.4, 85.6], [136.4, 98.6], [138.6, 102], [139.4, 85], [142.4, 97.6], [147, 100]]) head(a, r);
k.arc(154, 105, L + 5, 6, 6, { m: 'ice', climb: true, h: 6 }); k.arc(166.5, 98, L + 3, 5, 4, { m: 'ice', climb: true, h: 4 });
foe('c1', 'umbra', polar(158, 90, L), yawAt(158) - 1.57, 'mirror', { dormant: true }); foe('c2', 'umbra', polar(160, 97, L), yawAt(158) - 1.57, 'mirror', { dormant: true }); foe('c3', 'umbra', polar(153, 98, L), yawAt(152) + 1.57, 'mirror', { dormant: true }); foe('c4', 'umbra', polar(164, 93, L), yawAt(164) - 1.57, 'mirror2', { dormant: true }); foe('c5', 'umbra', polar(163, 86, L), yawAt(150) + 1.57, 'mirror2', { dormant: true });
k.to('fight', 156, 94, L); k.to('run', 170, 90, L); k.to('run', 175, 79, L);

// ---- 8. Antenora: no hand to raise ----------------------------------------------------------------------------------
k.spoke(162, 52, 80, 9); k.ridge(181, 264, 79); k.ridge(162, 251, 52.5); k.spoke(266, 52, 80, 9);
k.to('run', 178.5, 69, L);
k.arc(186, 66, L + 5.6, 6, 9, { m: 'ice', climb: true, h: 7 }); k.to('climb', 186, 66, L + 5.6);
for (const [a, r, y] of [[193.6, 68, 5.2], [200.4, 64.6, 5.8], [207.4, 67.4, 5]]) { k.arc(a, r, L + y, 3.6, 4, { m: 'ice', h: y + 1 }); k.to('run', a, r, L + y); }
k.arc(215, 68, L + 5.6, 5, 5, { m: 'ice', climb: true, h: 7 }); k.to('run', 215, 68, L + 5.6);
k.arc(222.6, 65, L + 5, 3.6, 4, { m: 'ice', h: 6 }); k.to('run', 222.6, 65, L + 5);
k.arc(231, 66, L + 5.4, 5, 26, { m: 'ice', climb: true, h: 7 }); k.to('run', 231, 66, L + 5.4);
foe('d1', 'brute', polar(196, 60, L), 0, 'antenora', { patrol: [polar(192, 60, L), polar(208, 60, L)] }); foe('d2', 'brute', polar(210, 74, L), 0, 'antenora', { patrol: [polar(222, 73.5, L), polar(196, 74, L)] }); foe('d3', 'umbra', polar(204, 71.5, L), 0, 'antenora', { patrol: [polar(203, 60, L), polar(204, 73, L)] });
for (const [a, r] of [[190, 73], [198, 57], [202, 76], [206, 58], [211, 62.5], [217, 74.6], [219, 58.5], [225, 71], [226, 60], [237, 58], [238.6, 73], [249, 74], [252, 60.5]]) head(a, r);
k.to('run', 235.4, 66, L);
k.to('run', HOLE.a - 2.6, HOLE.r, L); k.to('run', 252, 66, L); k.to('run', 257, 54, L);

// ---- 9. Ptolomea: the open plain -------------------------------------------------------------------------------------
k.ridge(263, 520, 52.5, 9);
for (const [a, r] of [[247, 44], [292, 41], [300, 27], [238, 30], [316, 38]]) k.arc(a, r, L + 3.4, 5, 1.6, { m: 'ice', h: 5 });
k.to('run', 260, 47, L); k.to('run', ALBERIGO.a - 4, ALBERIGO.r, L); k.to('run', 266, 23, L); k.to('interact', 262, 17, L);
k.part(CAUSE.a, -10, 10, -8, 9.5, L - 2, L + 40); for (const s of [-1, 1]) k.part(CAUSE.a, s * 15 - 5, s * 15 + 5, -4.5, 5, L - 2, L + 14);

const out = polar(275, 1), gust = polar(262, 24);
const MOOD: Mood = { sky: 0x202b34, fog: 0x25313b, fogDensity: 0.0115, key: 0xc9dcec, keyDir: at(-0.62, 0.62, 0.48), ambient: 0x5f7488, accent: 0x141d26, weather: 'snow' };
const bocca = polar(BOCCA.a, BOCCA.r, L), bros = polar(BROTHERS.a, BROTHERS.r, L), crown = local(E, 0, 103.8, 20.5), hole = polar(HOLE.a - 2.6, HOLE.r, L);
for (const kind of ['heaven', 'terrain', 'giants', 'souls', 'cause', 'famine']) k.prop(`cocytus:${kind}`, 0, 0, 0);
export default level(k, {
  id: 'cocytus', title: 'Cocytus', canto: 'Cantos XXXI–XXXIII', mood: MOOD, spawn: at(0, 2.4, 198), yaw: 0, killY: L - 8, enemies,
  winds: [
    { zone: zone(-38, 2, 110, 46, 14, 30), dir: at(-0.945, 0, -0.326), strength: 12, period: 6, on: 2.6, phase: 0 },
    { zone: zone(gust.x, L + 3, gust.z, 58, 10, 58), dir: at(out.x, 0, out.z), strength: 20, period: 7, on: 3.4, phase: 2 },
  ],
  leaps: [
    { zone: zone(0, 9.4, 137.6, 40, 3, 4), to: at(-3, 0.9, 131) },
    { zone: spot(local(E, -6.2, 105.4, 13.2), 4.6, 4), to: drift2 },
    { zone: spot(polar(145.9, 89.8, L + 18.5), 6, 4), to: drift3 },
    { zone: spot(polar(PALM.a, PALM.r, PALM.y), 9, 4), to: down },
  ],
  strikes: [
    { id: 'nimrod', every: 4.5, warn: 1.3, radius: 2, damage: 14, zone: zone(0, 1, 121, 40, 8, 30) },
    { id: 'shake', every: 5.5, warn: 1.4, radius: 1.3, damage: 8, zone: spot(local(E, 0, 108, 0), 26, 44) },
  ],
  triggers: [
    { id: 'start', actions: [{ do: 'objective', text: 'Follow the horn' }] },
    { id: 'towers', zone: zone(0, 3, 154, 30, 8, 12), actions: [{ do: 'cutscene', id: 'cocytus-towers' }, { do: 'checkpoint' }] },
    { id: 'rampart', zone: zone(0, 9.4, 138.4, 44, 4, 6), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'They are not towers. Dive to the snow below.' }] },
    { id: 'court', zone: zone(-3, 2, 129, 30, 6, 10), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Clear the margin of the well' }] },
    { id: 'babel', zone: zone(-10.5, 1, 115, 9, 6, 11), actions: [{ do: 'cutscene', id: 'cocytus-nimrod' }, { do: 'checkpoint' }, { do: 'strikes', id: 'nimrod', on: true }, { do: 'objective', text: 'Go left along the rim' }, { do: 'hint', text: 'He can only blow his horn. Leap when it carries you.' }] },
    { id: 'gap1', zone: near(11, MID, 0, 9), after: 'babel', actions: [{ do: 'checkpoint' }] },
    { id: 'gap2', zone: near(19.4, MID, 0, 7), actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'nimrod', on: false }] },
    { id: 'gap3', zone: near(27.2, MID, 0, 6), actions: [{ do: 'checkpoint' }] },
    { id: 'bastion', zone: near(34, MID, 0, 9), actions: [{ do: 'checkpoint' }, { do: 'heal' }] },
    { id: 'warden', cleared: 'bastion', actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'warden' }] },
    { id: 'bound', cleared: 'warden', actions: [{ do: 'heal' }] },
    { id: 'links', zone: near(44, 114, 0, 8), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'The rim is broken. Climb over the giant' }] },
    { id: 'quake', zone: spot(local(E, 0, 110, 5.6), 16, 5), actions: [{ do: 'strikes', id: 'shake', on: true }, { do: 'hint', text: 'Ephialtes shakes his chain. Keep moving.' }] },
    { id: 'crown', zone: spot(crown, 6, 4), interact: 'Look for Briareus', actions: [{ do: 'cutscene', id: 'cocytus-briareus' }, { do: 'checkpoint' }] },
    { id: 'past', zone: spot(drift2, 10), actions: [{ do: 'strikes', id: 'shake', on: false }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Find the giant who is unbound' }] },
    { id: 'pillar', zone: near(80.4, MID, 7.6, 6), actions: [{ do: 'checkpoint' }] },
    { id: 'terrace', zone: near(92, MID, 3, 6), actions: [{ do: 'checkpoint' }] },
    { id: 'antaeus', zone: near(98, 111, 0, 14), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Step into his hand' }] },
    { id: 'stoop', zone: near(PALM.a, PALM.r, PALM.y, 6.4, 4), actions: [{ do: 'cutscene', id: 'cocytus-antaeus' }, { do: 'hint', text: 'Let go' }] },
    { id: 'down', zone: near(SET_DOWN.a, SET_DOWN.r, L, 16), actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Cross the ice toward the middle' }, { do: 'hint', text: 'Look how thou steppest.' }] }, // NEEDS: cold takes the sprint here
    { id: 'brothers', zone: spot(bros, 7), interact: 'Look closer', actions: [{ do: 'cutscene', id: 'cocytus-brothers' }] },
    { id: 'shelf', zone: near(129, 93, L + 4.6, 10, 5), actions: [{ do: 'checkpoint' }] },
    { id: 'spire', zone: near(138.6, 93.4, L + 11, 6, 4), actions: [{ do: 'checkpoint' }] },
    { id: 'summit', zone: near(145.6, 91.4, L + 18.5, 6, 4), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'A thousand faces, made purple with cold.' }] },
    { id: 'mirror', zone: near(156, 94, L, 17), actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'mirror' }, { do: 'hint', text: 'Your own shapes come up out of the ice.' }] },
    { id: 'mirror2', cleared: 'mirror', actions: [{ do: 'spawn', group: 'mirror2' }] },
    { id: 'numb', zone: near(175, 79, L, 14), actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Keep above them' }] }, // NEEDS: cold takes the attack here
    { id: 'high', zone: near(186, 66, L + 5.6, 7, 5), actions: [{ do: 'checkpoint' }] },
    { id: 'mid', zone: near(215, 68, L + 5.6, 5, 5), actions: [{ do: 'checkpoint' }] },
    { id: 'bocca', zone: spot(bocca, 2.6), actions: [{ do: 'cutscene', id: 'cocytus-bocca' }] },
    { id: 'ugolino', zone: spot(hole, 27), actions: [{ do: 'cutscene', id: 'cocytus-ugolino' }, { do: 'checkpoint' }, { do: 'objective', text: 'Go on' }] },
    { id: 'plain', zone: near(259, 50, L, 12), after: 'ugolino', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Someone is crying out on the ice' }, { do: 'hint', text: 'Something is moving the air.' }] }, // NEEDS: cold takes the great leap here
    { id: 'alberigo', zone: spot(polar(266, 32, L), 35), actions: [{ do: 'cutscene', id: 'cocytus-alberigo' }, { do: 'checkpoint' }, { do: 'objective', text: 'Walk into the wind' }] },
    { id: 'unkept', after: 'cocytus-alberigo', actions: [{ do: 'cutscene', id: 'cocytus-unkept' }] },
    { id: 'exit', zone: near(262, 17, L, 9), after: 'cocytus-unkept', interact: 'Go on', actions: [{ do: 'next', level: 'dis' }] },
  ],
});
export { RIM };
