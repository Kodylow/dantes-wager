import type { Mood } from '../sim/types.ts';
import { at, level, zone } from './kit.ts';
import { BREATHS, PLAN } from './heresy/plan.ts';

/** One pale, dead light from above and fire from below: the stone stays stone, and orange belongs to the fire alone. */
const FURNACE: Mood = { sky: 0x0b0608, fog: 0x2b0f0a, fogDensity: 0.0085, key: 0xc9c2bd, keyDir: at(-0.5, 0.72, 0.42), ambient: 0x23262e, accent: 0xff4a12, weather: 'ash' };
const umbra = (id: string, x: number, y: number, z: number, yaw: number, group: string, o: object = {}) => ({ id, kind: 'umbra' as const, p: at(x, y, z), yaw, group, ...o });

// NEEDS: timed fire (tombs that burn while their lids are open) and moving solids (lids that rise and fall) on the
// same clocks as BREATHS. Until then the breath alone carries the rhythm and every lid stands still.
// NEEDS: hounds or chase for section 7, so that the closing of the lids hunts the player as well as the strikes.
export default level(PLAN, {
  id: 'heresy', title: 'The Burning Tombs', canto: 'Cantos IX–XI', mood: FURNACE, spawn: at(0, 0, 12), yaw: 0, killY: -12,
  winds: BREATHS,
  leaps: [
    { zone: zone(-10, 30, -243.6, 4, 3, 8.6), to: at(-10, 2, -262) },
    { zone: zone(-10, 22, -304.5, 18, 3, 3), to: at(-10, 2, -262) },
    { zone: zone(-134, 25.6, -300.6, 7, 3, 3.4), to: at(-115.5, 10, -283) },
  ],
  strikes: [
    { id: 'closing', every: 2.1, warn: 0.9, radius: 2.4, damage: 12, zone: zone(-163, 6, -282, 92, 24, 24) },
    // Lids over open fire do not let you wait: standing at a gap costs you, so arriving on the breath is worth learning.
    { id: 'lids', every: 2.4, warn: 1, radius: 2, damage: 10, zone: zone(-1, 18, -196, 30, 8, 40) },
    // Until lids can move, this is the gate of the court: fire shuts the way left while he has more to say.
    { id: 'gate', every: 0.45, warn: 0.4, radius: 3.4, damage: 45, zone: zone(-49, 5, -283, 32, 14, 24) },
    // His bed is a fire, not a floor.
    { id: 'bed', every: 0.35, warn: 0.3, radius: 3, damage: 40, zone: zone(-10, 7.8, -299, 17, 4, 6.4) },
  ],
  enemies: [
    umbra('w1', -10, 3, -94, 1.57, 'watch', { patrol: [at(-11, 3, -94), at(-1, 3, -94)] }),
    umbra('w2', -3, 3, -100, 0, 'watch', { patrol: [at(-1, 3, -100), at(-11, 3, -100)] }),
    umbra('h1', -13, 2.5, -143, Math.PI, 'house'), umbra('h2', 1, 2.5, -145, Math.PI, 'house'), umbra('h3', 2, 2.5, -154, Math.PI, 'house'),
    { id: 'h4', kind: 'brute', p: at(-13, 2.5, -156), yaw: Math.PI, group: 'house2', dormant: true },
    umbra('l1', -13, 17, -214, -1.57, 'lids'), umbra('l2', -13, 17, -220, -1.57, 'lids'),
    // "Two several times I scattered them" / "they returned on all sides" (10.48-49).
    umbra('f1', -22, 2, -285, -1.57, 'first', { dormant: true }), umbra('f2', 2, 2, -285, 1.57, 'first', { dormant: true }), umbra('f3', -10, 2, -278, 0, 'first', { dormant: true }),
    umbra('s1', -22, 2, -288, -1.57, 'second', { dormant: true }), umbra('s2', 2, 2, -288, 1.57, 'second', { dormant: true }), umbra('s3', -17, 2, -279, 0, 'second', { dormant: true }),
    { id: 's4', kind: 'brute', p: at(-3, 2, -279), yaw: 0, group: 'second', dormant: true },
    umbra('t1', -141, 24.6, -302, -1.57, 'sects'), umbra('t2', -142, 24.6, -306, -1.57, 'sects'), umbra('t3', -141, 24.6, -310, -1.57, 'sects'),
    // Throw the name at him and one more shadow answers it. Never needed to go on.
    { id: 'p1', kind: 'brute', p: at(-10, 2, -276), yaw: 0, group: 'pride', dormant: true },
    umbra('b1', -77, 3, -279, -1.57, 'blind'), umbra('b2', -77, 3, -288, -1.57, 'blind'),
  ],
  triggers: [
    { id: 'open', actions: [{ do: 'cutscene', id: 'heresy.plain' }] },
    { id: 'road', after: 'heresy.plain', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Follow the road between the tombs and the wall' }] },
    { id: 'cp-climb', zone: zone(0, 1, -52, 9, 5, 8), actions: [{ do: 'checkpoint' }] },
    { id: 'roofs', zone: zone(0, 10, -66, 9, 4, 8), actions: [{ do: 'objective', text: 'Cross the roofs of the tombs' }, { do: 'hint', text: 'Strike from above and they never see you' }] },
    { id: 'cp-breath', zone: zone(-6, 4, -106, 16, 4, 5), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'The tombs breathe. Leap while the breath is behind you' }] },
    { id: 'house', zone: zone(-6, 4, -130, 10, 5, 4), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Pass through the house of Epicurus' }] },
    { id: 'house2', cleared: 'house', actions: [{ do: 'spawn', group: 'house2' }] },
    { id: 'house-out', cleared: 'house2', actions: [{ do: 'objective', text: 'Climb out through the broken roof' }, { do: 'heal' }, { do: 'checkpoint' }] },
    { id: 'cp-lids', zone: zone(-10, 21, -161, 16, 4, 6), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'The lids are your road' }, { do: 'hint', text: 'The stone is hot. Arrive with the breath, do not wait for it' }, { do: 'strikes', id: 'lids', on: true }] },
    { id: 'cp-lids2', zone: zone(-2, 17, -199, 9, 4, 10), actions: [{ do: 'checkpoint' }] },
    { id: 'cp-lids3', zone: zone(-10, 18, -217, 14, 4, 12), cleared: 'lids', actions: [{ do: 'checkpoint' }] },
    { id: 'height', zone: zone(-10, 30, -230, 6, 4, 5), actions: [{ do: 'strikes', id: 'lids', on: false }, { do: 'checkpoint' }, { do: 'objective', text: 'Leap' }, { do: 'hint', text: 'Jump from the end of the beam' }] },
    { id: 'court', zone: zone(-10, 3, -264, 20, 6, 8), actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'bed', on: true }, { do: 'objective', text: 'Cross the great court' }] },
    // "Upon a sudden issued forth this sound" (10.28): nobody asks to meet him.
    { id: 'farinata', zone: zone(-10, 7, -290, 44, 12, 32), actions: [{ do: 'strikes', id: 'gate', on: true }, { do: 'cutscene', id: 'heresy.farinata' }] },
    { id: 'first', after: 'heresy.farinata', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'The shades of the old quarrel rise. Hold your ground' }, { do: 'spawn', group: 'first' }] },
    { id: 'proud', after: 'heresy.farinata', chose: { scene: 'heresy.farinata', option: 'proud' }, actions: [{ do: 'spawn', group: 'pride' }, { do: 'hint', text: 'Pride answers pride' }] },
    { id: 'all', after: 'heresy.farinata', chose: { scene: 'heresy.farinata', option: 'all' }, actions: [{ do: 'hint', text: '“Whereat he raised his brows a little upward”' }] },
    { id: 'second', cleared: 'first', actions: [{ do: 'objective', text: 'They return on every side' }, { do: 'heal' }, { do: 'spawn', group: 'second' }] },
    { id: 'stand', cleared: 'second', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'He has not moved. Go back to him' }] },
    { id: 'cavalcante', zone: zone(-10, 3, -291.5, 10, 4, 6), after: 'stand', interact: 'Answer him', actions: [{ do: 'strikes', id: 'gate', on: false }, { do: 'cutscene', id: 'heresy.cavalcante' }] },
    { id: 'left', after: 'heresy.cavalcante', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Turn left, away from the wall' }, { do: 'hint', text: 'What is far burns clear. What is near goes dark' }] },
    { id: 'tell', zone: zone(-10, 22, -304.5, 18, 4, 3), after: 'heresy.cavalcante', interact: 'Lean down and tell him', actions: [{ do: 'cutscene', id: 'heresy.guido' }] },
    { id: 'cp-blind', zone: zone(-74, 4, -283, 14, 4, 16), actions: [{ do: 'checkpoint' }] },
    { id: 'sects', zone: zone(-111, 14, -295.5, 7, 4, 6), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Climb the tower of the sects' }] },
    { id: 'cp-sects', zone: zone(-111, 27, -305.5, 6, 4, 5), actions: [{ do: 'checkpoint' }] },
    { id: 'sects-out', cleared: 'sects', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Leap down to the ash' }] },
    { id: 'closing', zone: zone(-118, 11, -283, 12, 4, 9), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'The lids are closing. Run' }, { do: 'hint', text: 'Now they breathe in. Leap when the wind dies' }, { do: 'strikes', id: 'closing', on: true }] },
    { id: 'cp-close', zone: zone(-171, 6, -279, 6, 4, 6), actions: [{ do: 'checkpoint' }, { do: 'heal' }] },
    { id: 'bank', zone: zone(-236, 2, -279, 23, 5, 28), actions: [{ do: 'strikes', id: 'closing', on: false }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Shelter behind the great tomb' }] },
    { id: 'order', zone: zone(-235, 2, -274, 9, 4, 6), interact: 'Wait, and grow used to the air', actions: [{ do: 'cutscene', id: 'heresy.order' }] },
    { id: 'descend', after: 'heresy.order', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Descend the crag' }] },
    { id: 'exit', zone: zone(-270.5, -8.6, -280, 6, 2, 8), after: 'heresy.order', interact: 'Descend', actions: [{ do: 'next', level: 'violence' }] },
  ],
});
