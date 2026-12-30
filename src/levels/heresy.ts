import type { Mood } from '../sim/types.ts';
import { at, level, zone } from './kit.ts';
import { BREATHS, PLAN } from './heresy/plan.ts';
import { CRYPTS } from './heresy/court.ts';
import { HERE, stands } from './springs.ts';

/** The Burning Tombs. One rule: the lids keep time. Burn, go dark, breathe, on one clock of four beats.
 *
 *  NEEDS
 *  Figures: Farinata from the belt up, arms folded, stone at rest and living when he turns; Cavalcante to the chin; a hooded seer about 2.8 m tall; colossal mourners 20 to 27 m, seen from any side.
 *  Tombs: open sarcophagi in four states (heaved, slid, fallen, upright), lids 5 x 5.6 m that a man runs across, columbarium walls to climb, all in soot-black and ash-pale stone that glows only from inside.
 *  Ground: cracked ash for Farinata's field (44 x 34 m) and his court, not flat, with bone and broken slab at its edges.
 *  Element, the star of this level: FIRE IN TIME. A wall of flame across a lid that gathers, stands taller than a man for one beat and is gone, lighting its neighbours as it stands.
 *  The portal of the future: a front of dark that puts out every fire as it passes, felt from ahead, since the player runs with their back to it.
 *  Light: a light on each burning lid for as long as it burns. */
/** One pale, dead light from above and fire from below: the stone stays stone, and orange belongs to the fire alone. */
const FURNACE: Mood = { sky: 0x07060a, fog: 0x1c0c0a, fogDensity: 0.0075, key: 0x6d83a6, sun: 6.2, keyDir: at(-0.5, 0.72, 0.42), ambient: 0x23262e, accent: 0x9a3a18, weather: 'ash' };
const entombed = (n: number, group: string) => { const q = CRYPTS[n]!; return { id: `lie${n}`, kind: 'umbra' as const, breed: 'entombed' as const, tomb: q.id, p: q.out, yaw: q.yaw, group, dormant: true }; };
const umbra = (id: string, x: number, y: number, z: number, yaw: number, group: string, o: object = {}) => ({ id, kind: 'umbra' as const, p: at(x, y, z), yaw, group, ...o });

/** One of the parties that fought over Florence, facing the middle of Farinata's court. */
const foe = (id: string, x: number, z: number, group: string, rank: 'common' | 'elite' = 'common') => umbra(id, x, 2, z, Math.atan2(x + 10, z + 283), group, { dormant: true, rank });

PLAN.solids.push(...stands('heresy')); PLAN.prop('braziers:heresy', 0, 0, 0);
export default level(PLAN, {
  springs: HERE.heresy,
  id: 'heresy', heavy: [...BREATHS.map(b => ({ c: b.zone.c, h: at(b.zone.h.x + 3, b.zone.h.y + 2, b.zone.h.z + 4) })), { c: at(-49, 4, -222), h: at(20, 12, 26) }], title: 'The Burning Tombs', canto: 'Cantos IX–XI', mood: FURNACE, spawn: at(0, 0, 12), yaw: 0, killY: -12,
  winds: BREATHS,
  leaps: [
    { zone: zone(-10, 30, -244.6, 4, 3, 6.6), to: at(-10, 2, -262), into: 'ash' },
    { zone: zone(-74, 28, -242.8, 10, 3, 2.6), to: at(-74, -1, -258), into: 'ash' },
    { zone: zone(-10, 22, -304.5, 18, 3, 3), to: at(-10, 2, -262), into: 'ash' },
    { zone: zone(-99, 39, -313, 4, 3, 6), to: at(-115.5, 10, -283), into: 'ash' },
  ],
  tombs: CRYPTS,
  enemies: [
    // One alone, with a ledge above him: here the parry is taught, or not needed at all.
    umbra('w1', -3, 3, -99, 0, 'watch', { patrol: [at(-1, 3, -99), at(-11, 3, -99)] }),
    umbra('h1', -11, 2.5, -142.5, Math.PI, 'house'), { id: 'h4', kind: 'brute', p: at(-1, 2.5, -144.5), yaw: Math.PI, group: 'house' },
    umbra('l2', 69, 19.5, -210, 1.57, 'loft', { dormant: true }), umbra('l3', 69, 19.5, -200, 1.57, 'loft', { dormant: true }),
    umbra('l1', -14, 17, -217, -1.57, 'lids'),
    // "Two several times I scattered them" / "If they were banished, they returned on all sides, the first time and the second" (10.48-50).
    // Two captains with their men through the gate; then from both flanks, with a bow behind them; then from every side at once, hounds first.
    foe('f0', -10, -264, 'first', 'elite'), foe('f1', -14, -263, 'first', 'elite'), foe('f2', -6, -263, 'first'), foe('f3', -17, -265, 'first'), foe('f4', -3, -265, 'first'),
    foe('s1', -27, -276, 'second'), foe('s2', -28, -279, 'second'), foe('s3', -27, -282, 'second'), foe('s4', 6, -276, 'second'), foe('s5', 7, -279, 'second'), foe('s6', 6, -282, 'second'), { id: 's7', kind: 'archer', p: at(-20, 2, -267), yaw: -2.3, group: 'second', dormant: true },
    { id: 'r1', kind: 'hound', p: at(-27, 2, -284), yaw: -1.9, group: 'third', dormant: true, rank: 'common' }, { id: 'r2', kind: 'hound', p: at(6, 2, -284), yaw: 1.9, group: 'third', dormant: true, rank: 'common' },
    foe('r3', -30, -276, 'third'), foe('r4', 10, -276, 'third'), foe('r5', -15, -263, 'third'), foe('r6', -5, -263, 'third'), foe('r7', -22, -264, 'third'), foe('r8', 2, -264, 'third'), foe('r0', -10, -263, 'third', 'elite'),
    umbra('t1', -141, 24.6, -302, -1.57, 'sects'), umbra('t2', -141, 24.6, -310, -1.57, 'sects', { rank: 'common' }),
    { id: 'u1', kind: 'archer', p: at(-94.5, 26, -347.5), yaw: 1.57, group: 'thousand', dormant: true }, umbra('u2', -98, 26, -343, 1.57, 'thousand', { dormant: true }),
    { id: 'u3', kind: 'hound', p: at(-96, 26, -339), yaw: 1.57, group: 'thousand', dormant: true }, 
    // Throw the name at him and one more shadow answers it. Never needed to go on.
    { id: 'p1', kind: 'brute', p: at(-10, 2, -276), yaw: 0, group: 'pride', dormant: true },
    // Out of the dark, where what is near cannot be seen.
    { id: 'b1', kind: 'hound', p: at(-79, -1, -255), yaw: Math.PI, group: 'blind' }, { id: 'b2', kind: 'hound', p: at(-69, -1, -254), yaw: Math.PI, group: 'blind' }, { id: 'b3', kind: 'archer', p: at(-93, 7.5, -244.2), yaw: Math.PI, group: 'blind' },
    // They lie each in his own tomb, and climb out of it until his lid is shut on him: "They all will be closed up" (10.10). From the roof one who sees only what is far (10.100-104).
    ...[2, 3].map(n => entombed(n, 'crown')), ...[0, 1].map(n => entombed(n, 'crown2')), { id: 'c0', kind: 'archer', breed: 'seer', p: at(-57, 7.5, -257), yaw: 1.57, group: 'eye', dormant: true },
    umbra('d1', -143, -4.4, -255, -1.57, 'cardinal'), { id: 'd2', kind: 'hound', p: at(-142, -4.4, -262), yaw: -1.57, group: 'cardinal' },
  ],
  triggers: [
    { id: 'open', actions: [{ do: 'cutscene', id: 'heresy.plain' }] },
    { id: 'road', after: 'heresy.plain', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Follow the road between the tombs and the wall' }] },
    { id: 'cp-climb', zone: zone(0, 1, -52, 9, 5, 8), actions: [{ do: 'checkpoint' }] },
    { id: 'roofs', zone: zone(0, 10, -66, 9, 4, 8), actions: [{ do: 'objective', text: 'Cross the roofs of the tombs' }, { do: 'hint', text: '{parry} his cut and answer, or fall on him from above' }] },
    { id: 'cp-breath', zone: zone(-6, 4, -106, 16, 4, 5), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'The tombs breathe. {jump} at the edge with the breath behind you' }] },
    { id: 'house', zone: zone(-6, 4, -130, 10, 5, 4), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Pass through the house of Epicurus' }] },
    { id: 'house-out', cleared: 'house', actions: [{ do: 'objective', text: 'Climb out through the broken roof' }, { do: 'heal' }, { do: 'checkpoint' }] },
    { id: 'cp-lids', zone: zone(-10, 21, -161, 16, 4, 6), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'The lids are your road' }, { do: 'hint', text: 'It burns, goes dark, breathes. Go as it dies, {jump} on the breath' }] },
    { id: 'cp-lids2', zone: zone(-2, 17, -199, 9, 4, 10), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Run with the fire' }, { do: 'hint', text: 'It goes down the row as fast as you can run. Follow it' }] },
    { id: 'loft', zone: zone(65, 20.5, -205, 5, 4, 18), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'The loft is not empty' }, { do: 'spawn', group: 'loft' }] },
    { id: 'loft-out', cleared: 'loft', actions: [{ do: 'switch', id: 'row', on: true }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Go back by the two rows' }] },
    { id: 'rows', zone: zone(50.6, 20, -206, 5.4, 4, 5.4), actions: [{ do: 'objective', text: 'Cross between the two rows' }, { do: 'hint', text: 'Fire runs round the rim. When it closes the ring, the lid burns' }] },
    { id: 'cp-rows', zone: zone(22.6, 18.7, -206, 5.4, 4, 5.4), actions: [{ do: 'checkpoint' }] },
    { id: 'cp-lids3', zone: zone(-10, 18, -221.5, 7, 4, 3), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Climb the tower' }] },
    { id: 'height', zone: zone(-10, 30, -230, 6, 4, 5), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Leap' }, { do: 'hint', text: '{jump} at the end of the beam, and the ash takes you' }] },
    { id: 'court', zone: zone(-10, 3, -264, 20, 6, 8), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Cross the great court' }] },
    // "Upon a sudden issued forth this sound" (10.28): nobody asks to meet him.
    { id: 'farinata', zone: zone(-10, 7, -290, 44, 12, 32), actions: [{ do: 'cutscene', id: 'heresy.farinata' }] },
    { id: 'first', after: 'heresy.farinata', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'The old quarrel comes in at the gate. Break it' }, { do: 'spawn', group: 'first' }] },
    { id: 'proud', after: 'heresy.farinata', chose: { scene: 'heresy.farinata', option: 'proud' }, actions: [{ do: 'spawn', group: 'pride' }, { do: 'hint', text: 'Pride answers pride' }] },
    { id: 'all', after: 'heresy.farinata', chose: { scene: 'heresy.farinata', option: 'all' }, actions: [{ do: 'hint', text: '“Whereat he raised his brows a little upward”' }] },
    // Between the waves the court is empty and still, just long enough to believe in it.
    { id: 'once', cleared: 'first', actions: [{ do: 'heal' }, { do: 'objective', text: 'Scattered, once' }] },
    { id: 'second', after: 'once', delay: 1.9, actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'They return. Both flanks' }, { do: 'hint', text: 'Hold {hand} by a brazier to take its fire. Let go to throw it' }, { do: 'spawn', group: 'second' }] },
    { id: 'twice', cleared: 'second', actions: [{ do: 'heal' }, { do: 'objective', text: 'Scattered, twice' }] },
    { id: 'third', after: 'twice', delay: 2.3, actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'They return on every side' }, { do: 'spawn', group: 'third' }] },
    // The loud part is over: a breath of nothing before anyone speaks.
    { id: 'quiet', cleared: 'third', actions: [{ do: 'heal' }, { do: 'objective', text: '' }] },
    { id: 'stand', after: 'quiet', delay: 1.8, actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'He has not moved. Go back to him' }] },
    { id: 'cavalcante', zone: zone(-10, 3, -291.5, 10, 4, 6), after: 'stand', interact: 'Answer him', actions: [{ do: 'cutscene', id: 'heresy.cavalcante' }] },
    { id: 'left', after: 'heresy.cavalcante', actions: [{ do: 'switch', id: 'road-left', on: true }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Turn left, away from the wall' }, { do: 'hint', text: 'What is far burns clear. What is near goes dark' }] },
    { id: 'finger', zone: zone(-27, 4, -283, 6, 5, 22), after: 'heresy.cavalcante', actions: [{ do: 'cutscene', id: 'heresy.finger' }] },
    { id: 'tell', zone: zone(-10, 22, -304.5, 18, 4, 3), after: 'heresy.cavalcante', interact: 'Lean down and tell him', actions: [{ do: 'cutscene', id: 'heresy.guido' }] },
    { id: 'cp-blind', zone: zone(-74, 4, -283, 14, 4, 16), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Find the three stones he named. Each one raises a lid of the road' }, { do: 'verb', verb: 'sense', on: false }] },
    { id: 'cp-field', zone: zone(-74, 4, -258, 44, 4, 34), actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'hint', text: 'You see as they do: what is far. One lies high, one low, one far' }] },
    { id: 'frederick', zone: zone(-74, 28, -240, 10, 3, 8), interact: 'Read the emperor’s stone', actions: [{ do: 'cutscene', id: 'heresy.frederick' }, { do: 'checkpoint' }, { do: 'objective', text: 'His court wakes below. Close the tombs on them' }, { do: 'hint', text: '{jump} from the edge, down into his court' }] },
    { id: 'crown', after: 'frederick', zone: zone(-74, 3, -258, 44, 12, 34), actions: [{ do: 'spawn', group: 'crown' }] },
    { id: 'crown2', cleared: 'crown', actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'crown2' }, { do: 'spawn', group: 'eye' }] },
    // Whoever comes for the seer's stone without having read the emperor's finds him at his post all the same.
    { id: 'eye', zone: zone(-61, 6, -246, 9, 5, 7), actions: [{ do: 'spawn', group: 'eye' }] },
    { id: 'crown-out', cleared: 'crown2', actions: [{ do: 'switch', id: 'lid-frederick', on: true }, { do: 'objective', text: 'The first lid of the road west has risen' }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'hint', text: 'He on the roof sees only what is far. Go up, and stand close' }] },
    // It is his sight that is borrowed, so he has to be dealt with first.
    { id: 'sight', cleared: 'eye', zone: zone(-59, 10, -243.5, 5, 3, 5), interact: 'Borrow his sight', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'The true lids burn far off, and go dark as you come near' }, { do: 'hint', text: 'Look ahead and remember. A dark lid gives way the moment you land' }] },
    { id: 'nameless', after: 'sight', zone: zone(-47, 5, -186, 10, 3, 6), interact: 'Read the last stone', actions: [{ do: 'switch', id: 'lid-nameless', on: true }, { do: 'cutscene', id: 'heresy.nameless' }, { do: 'checkpoint' }, { do: 'objective', text: 'The second lid of the road has risen. Ride home over the field' }] },
    { id: 'epicurus', zone: zone(-26, 5, -197, 6, 3, 8), interact: 'Sit with the first of them', actions: [{ do: 'cutscene', id: 'heresy.epicurus' }, { do: 'heal' }, { do: 'checkpoint' }] },
    { id: 'aboard', after: 'nameless', zone: zone(-60.5, 4.6, -186, 3.4, 2, 4), actions: [{ do: 'switch', id: 'home', on: true }] },
    { id: 'home-over', after: 'nameless', zone: zone(-62, 4, -253, 30, 4, 24), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Three stones, three lids: the road west starts beyond the graves' }] },
    { id: 'home-low', after: 'cardinal', zone: zone(-88, 4, -256, 16, 4, 28), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Three stones, three lids: the road west starts beyond the graves' }] },
    { id: 'cp-low', zone: zone(-98.5, -0.5, -262, 5, 3, 12), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'The ground burns. Keep to the graves' }] },
    { id: 'cp-cell', zone: zone(-136, -3.4, -258, 6, 3, 14), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'His keepers first. Then his stone' }] },
    { id: 'cardinal', zone: zone(-141.5, -3.4, -258, 5, 3, 7), cleared: 'cardinal', interact: 'Read the Cardinal’s stone', actions: [{ do: 'switch', id: 'lid-cardinal', on: true }, { do: 'cutscene', id: 'heresy.cardinal' }, { do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'The last lid of the road has risen. Climb out, and home along the roofs' }] },
    { id: 'road-open', after: ['crown-out', 'nameless', 'cardinal'], zone: zone(-74, 4, -266, 44, 6, 50), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'All three stones are read. The road west stands' }] },
    { id: 'road-1', zone: zone(-88, 5, -287, 6, 3, 5), actions: [{ do: 'objective', text: 'The next lid answers to the nameless man, far over the field' }] },
    { id: 'road-2', zone: zone(-97.5, 6, -283, 7, 3, 5), actions: [{ do: 'objective', text: 'Climb the tower to the last lid. It answers to the Cardinal, low in the trench' }] },
    { id: 'cp-road', zone: zone(-109, 15, -283, 6, 4, 8), actions: [{ do: 'checkpoint' }, { do: 'verb', verb: 'sense', on: true }] },
    { id: 'sects', zone: zone(-111, 14, -293.5, 7, 4, 8), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Climb the tower of the sects' }] },
    { id: 'cp-sects', zone: zone(-111, 27, -305.5, 6, 4, 5), actions: [{ do: 'checkpoint' }] },
    { id: 'sects-out', cleared: 'sects', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Ride the drifting lid' }] },
    { id: 'cast-off', zone: zone(-138.5, 25.6, -315.7, 5, 2, 3.6), actions: [{ do: 'switch', id: 'adrift', on: true }] },
    { id: 'cp-adrift', zone: zone(-138.5, 26, -343, 9, 4, 9), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Two lids burn by turns. Go as the near one dies' }] },
    { id: 'cp-thousand', zone: zone(-106, 27, -343, 4, 4, 15), actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'The last of the thousand' }] },
    // They wait until there is floor on every side of you: nobody is shot out of the air.
    { id: 'thousand', zone: zone(-98, 28, -343, 11, 4, 15), actions: [{ do: 'spawn', group: 'thousand' }] },
    { id: 'thousand-out', cleared: 'thousand', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Climb, and leap down to the ash' }] },
    { id: 'closing', zone: zone(-118, 11, -283, 12, 4, 9), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Now they breathe in. Go when the wind dies' }] },
    { id: 'gate', zone: zone(-132, 10, -283, 5, 4, 6), actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Let the fire go first. Jump on the breath behind it, and do not stop' }] },
    { id: 'portal-go', zone: zone(-145.2, 9.6, -283, 5, 3, 6), actions: [{ do: 'objective', text: 'The portal is closing. Sprint, and do not stop' }, { do: 'switch', id: 'portal', on: true }] },
    { id: 'cp-half', zone: zone(-161, 8.2, -283.4, 5, 3, 5.6), actions: [{ do: 'checkpoint' }] },
    { id: 'cp-close', zone: zone(-176, 6, -279, 5, 4, 6), actions: [{ do: 'checkpoint' }, { do: 'heal' }] },
    { id: 'cp-last', zone: zone(-205, 3.5, -279, 2.6, 4, 5), actions: [{ do: 'checkpoint' }] },
    { id: 'bank', zone: zone(-236, 2, -279, 23, 5, 28), actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Shelter behind the great tomb' }] },
    { id: 'order', zone: zone(-235, 2, -274, 9, 4, 6), interact: 'Wait, and grow used to the air', actions: [{ do: 'cutscene', id: 'heresy.order' }] },
    { id: 'descend', after: 'heresy.order', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Descend the crag' }] },
    { id: 'exit', zone: zone(-270.5, -8.6, -280, 6, 2, 8), after: 'heresy.order', interact: 'Descend', actions: [{ do: 'next', level: 'violence' }] },
  ],
});
