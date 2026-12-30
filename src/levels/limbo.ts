import { at, level, zone } from './kit.ts';
import type { Mood, Trigger } from '../sim/types.ts';
import { BREATH, CAPS, FALL, LIDS, NIGHT, ORPHEUS, PERCH, SCALE, STONE } from './limbo/descent.ts';
import './limbo/ruins.ts';
import { APART, BALCONY, COMPANIES, DAIS, DOWN, MARK, SEAT, H, k, ORBIT, ORGAN, POINTS, pol, R, RAYS, ROSTRA, STAIR, STAR, wallTop, zoneAt, LAST } from './limbo/castle.ts';

/**
 * NEEDS (for the roll-out of real assets): weathered ashlar wall 12 m with blind arches; ruined battlement; gate arch 7 m; carved marble letters, 2 m wide and 8 to 10 m high;
 * an old dead tree with four platforms; bronze ship's ram; fluted column drums; organ pipes 9 to 28 m, bronze; armillary ring; five planets as worn globes with a flat top;
 * hooded robed figures, standing, bowed and seated, seen from behind; grass; a stone seat; spears, a round shield, a bow; a balance pan 3 m across; black shallow water.
 */
/** Cold and nearly lightless. All the warmth in this level comes from the fire on the summit (4.68-69). */
const mood: Mood = { sky: 0x04060a, fog: 0x070b12, fogDensity: 0.005, key: 0x7089ad, keyDir: at(0.35, 0.85, 0.55), ambient: 0x2a3650, accent: 0x0a0d14, weather: 'none' };

const cp = (id: string, z: Trigger['zone'], objective?: string, hint?: string): Trigger => ({ id, zone: z, actions: [{ do: 'checkpoint' }, ...(objective ? [{ do: 'objective' as const, text: objective }] : []), ...(hint ? [{ do: 'hint' as const, text: hint }] : [])] });
for (const kind of ['castle', 'souls', 'fire', 'meadow', 'stream', 'sigh', 'air', 'shades']) k.prop(`limbo.${kind}`, 0, 0, 0);
const wind = pol(ORGAN.a, 0, 1), mid = pol(ORGAN.a, ORGAN.r, -3.5, H[5] + 12.5);

const SEEN = { heroes: 'You have seen the heroes. A stone is set toward the lookout.', others: 'You have seen the queens and the old king. A stone is set.', makers: 'You have seen the measurers and the healers. A stone is set.', family: 'You have seen the family of those who know. A stone is set.' };

export default level(k, {
  id: 'limbo', title: 'The Noble Castle', canto: 'Canto IV', mood, spawn: at(0, 12, 312), yaw: 0, ire: false, killY: -30,
  // The sighs of 4.26-27, given a rhythm. Three seconds of breath, then just long enough a silence to doubt it.
  winds: [{ zone: { c: mid, h: at(26, 5, 20) }, dir: wind, strength: 12, period: 4.4, on: 3, phase: 0 }, { ...NIGHT, dir: pol(DOWN, 1), strength: 12 }, { ...BREATH, dir: pol(ORPHEUS.a + 8, 0, 1), strength: 12 }],
  leaps: [
    { zone: zoneAt(ORPHEUS.a, ORPHEUS.r, 0, ORPHEUS.y, 5, 4), to: pol(DOWN, R[5] - 1.5, 0, wallTop(5)) },
    { zone: zoneAt(0, BALCONY.r + 2.5, 0, BALCONY.y, 8, 4), to: pol(SCALE.a, SCALE.r, 0, SCALE.y) },
    { zone: zoneAt(ROSTRA.a, ROSTRA.r, ROSTRA.t, ROSTRA.y, 6, 4), to: pol(ROSTRA.a, 94, ROSTRA.t - 4, H[3]) },
    { zone: zoneAt(DOWN, STONE.r, 0, STONE.y, 5, 4), to: FALL },
    // Anywhere along the last wall on this side will do: a leap from it always finds the stream.
    ...Array.from({ length: 16 }, (_, i) => 314 + i * 2).map(a => ({ zone: zoneAt(a, R[1], 0, wallTop(1), 6, 4), to: pol(a, 166) })),
    { zone: zoneAt(APART.a, APART.r + 1, 0, APART.y, 5, 4), to: pol(APART.a, 95, 21, H[3]) },
  ],
  triggers: [
    { id: 'wake', actions: [{ do: 'cutscene', id: 'limbo.wake' }, { do: 'objective', text: 'Go down into the first circle' }] },
    { id: 'wake-after', after: 'limbo.wake', delay: 3, actions: [{ do: 'talk', id: 'limbo.air' }] },
    { id: 'sighs', zone: zone(0, 1, 243, 460, 9, 6), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'limbo.sighs' }, { do: 'objective', text: 'Walk toward the fire' }] },
    { id: 'stair-seen', zone: zone(-14, 1, 200, 44, 7, 14), actions: [{ do: 'hint', text: 'To the left, between two bare posts: a stair going down, with no light on it.' }] },
    { id: 'poets', after: 'sighs', zone: zone(0, 1, 180, 460, 9, 6), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'limbo.poets' }, { do: 'objective', text: 'The first gate: Grammar' }, { do: 'hint', text: 'The stream bears you like firm ground. Climb the letters.' }] },
    { id: 'poets-after', after: 'limbo.poets', delay: 1.5, actions: [{ do: 'talk', id: 'limbo.silent' }] },
    cp('g1', zoneAt(0, R[1] - 1.8, 23.6, wallTop(1), 5, 3)),
    cp('c1', zoneAt(14, 139, 0, H[1], 12, 4), 'The second gate: Logic'),
    cp('g2a', zoneAt(60, 143, 0, H[1], 8, 4), undefined, 'Each limb divides in two. One bears you, one is cut.'),
    cp('c2', zoneAt(70, 117, 0, H[2], 12, 4), 'The third gate: Rhetoric'),
    cp('g3a', zoneAt(135, 115, -23, H[2], 8, 4)),
    cp('g3b', zoneAt(ROSTRA.a, ROSTRA.r, ROSTRA.t, ROSTRA.y, 4, 3), undefined, 'You cannot see where you will land. Jump.'),
    cp('c3', zoneAt(ROSTRA.a, 94, ROSTRA.t - 4, H[3], 6, 4), 'The fourth gate: Arithmetic'),
    cp('g4a', zoneAt(210, 98, -21.5, H[3], 7, 4), undefined, 'Two, three, four, five, six. Then back.'),
    cp('c4', zoneAt(212, 76, 0, H[4], 12, 4), 'The fifth gate: Geometry'),
    cp('g5a', zoneAt(285, STAR.r + 4, 5, H[4], 9, 4), undefined, 'A point is where a line begins.'),
    // Each point draws the line to the next but one.
    ...POINTS.map((p, i) => ({ id: `point${i}`, zone: zoneAt(STAR.a, p.r, p.t, p.y, 2.4, 2.4), actions: [{ do: 'checkpoint' as const }, { do: 'switch' as const, id: RAYS[i].id, on: true }] })),
    cp('c5', zoneAt(291, 56, 0, H[5], 10, 4), 'The sixth gate: Music'),
    cp('g6a', zoneAt(ORGAN.a, ORGAN.r + 5, ORGAN.t[0] - 0.5, H[5], 5, 4), undefined, 'The air sighs and is still. Leap while it breathes.'),
    ...[1, 2].map(i => cp(`g6b${i}`, zoneAt(ORGAN.a, ORGAN.r, ORGAN.t[i], ORGAN.y[i], 2, 2))),
    cp('c6', zoneAt(376, 37, 0, H[6], 10, 4), 'The seventh gate: Astronomy'),
    ...[0, 2, 3, 5].map(i => cp(`planet-${i}`, zoneAt(ORBIT[i].a, ORBIT[i].r, 0, ORBIT[i].y, 5, 3))),
    cp('g7', zoneAt(LAST.a, R[7] - 1.5, 0, wallTop(7), 4, 3), 'Go in to the light'),
    { id: 'summit', zone: { c: at(0, H[7] + 3.7, 0), h: at(24, 4, 24) }, actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'limbo.summit' }, { do: 'objective', text: 'Four companies of the great, in any order' }, { do: 'hint', text: 'A small heaven turns about the fire, past every one of them. Or climb to each from the grass.' }] },
    { id: 'summit-after', after: 'limbo.summit', delay: 1.5, actions: [{ do: 'talk', id: 'limbo.people' }] },
    { id: 'mark', zone: zoneAt(MARK.a, MARK.r, 0, SEAT.y, 2.4, 2.4), actions: [{ do: 'switch', id: 'ray5', on: true }] },
    // To have seen them lifts you (4.120): each company sets one stone of the lookout, so it needs all four and no order.
    ...COMPANIES.map(c => ({ id: c, after: 'limbo.summit', zone: zoneAt(DAIS[c], SEAT.r, 0, SEAT.y, c === 'family' ? 6.4 : 4.6, 3), actions: [{ do: 'checkpoint' as const }, { do: 'talk' as const, id: `limbo.${c}` }, { do: 'switch' as const, id: `stone-${c}`, on: true }, { do: 'hint' as const, text: SEEN[c] }] })),
    { id: 'lofty', after: 'limbo.summit', zone: zoneAt(0, 27, 0, BALCONY.y, 5, 4), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'limbo.lofty' }, ...CAPS.map(id => ({ do: 'switch' as const, id, on: true })), { do: 'objective', text: 'The way on is not here. Leave the light' }] },
    { id: 'edge', after: 'limbo.lofty', zone: zoneAt(0, BALCONY.r + 1, 0, BALCONY.y, 9, 4), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Seven walls down, on the side no gate opens on. Jump.' }] },
    { ...cp('d6', zoneAt(SCALE.a, SCALE.r, 0, SCALE.y, 5, 4), 'Down, away from the light', 'The scale runs downward. So do you.'), after: 'edge' },
    { ...cp('d5', zoneAt(DOWN, R[5] - 1.5, 0, wallTop(5), 6, 4), undefined, 'Here the sighs are at your back.'), after: 'edge' },
    { ...cp('d5b', zoneAt(DOWN, PERCH.r, 0, PERCH.y, 3, 3)), after: 'edge' },
    { ...cp('d4', zoneAt(DOWN, R[4] - 1.5, 0, wallTop(4), 6, 4), undefined, 'The floor out there is false. That is why you want it.'), after: 'edge' },
    { ...cp('d4b', zoneAt(DOWN, LIDS[1].r, 0, LIDS[1].to, 4, 3)), after: 'edge' },
    { ...cp('d3', zoneAt(DOWN, R[3] - 1.5, 0, wallTop(3), 6, 4), undefined, 'One heaven more, and it only sinks. Or climb down.'), after: 'edge' },
    { ...cp('d2', zoneAt(DOWN, R[2] - 1.5, 0, wallTop(2), 6, 4), undefined, 'The line will not wait for you. Run.'), after: 'edge' },
    { ...cp('d1', zoneAt(DOWN, R[1] - 1.5, 0, wallTop(1), 6, 4), undefined, 'Climb the stone. Look back once. Then jump.'), after: 'edge' },
    { id: 'look', after: 'edge', zone: zoneAt(DOWN, STONE.r, 0, STONE.y, 3, 3), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'limbo.small' }] },
    { id: 'fallen', after: 'edge', zone: zone(0, 1, 50, 460, 5, 560), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'The unlit stair, between two bare posts by the road in' }] },
    { id: 'saladin', zone: zoneAt(APART.a, APART.r + 1, 0, APART.y, 6, 4), interact: 'Sit a while', actions: [{ do: 'cutscene', id: 'limbo.apart' }, { do: 'hint', text: 'Jump, and let go.' }] },
    { id: 'orpheus', zone: zoneAt(ORPHEUS.a, ORPHEUS.r, 0, ORPHEUS.y, 5, 4), interact: 'Sit with him', actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'limbo.orpheus' }, { do: 'hint', text: 'Do not look back. Jump.' }] },
    { id: 'leave', after: 'fallen', zone: zone(STAIR.x, -3, 187, 6, 4, 8), actions: [{ do: 'cutscene', id: 'limbo.leave' }] },
    { id: 'exit', after: 'limbo.leave', zone: zone(STAIR.x, -3, 187, 6, 4, 8), interact: 'Descend', actions: [{ do: 'next', level: 'lust' }] },
  ],
});
