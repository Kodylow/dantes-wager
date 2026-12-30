import type { Kit } from '../kit.ts';
import { at, zone } from '../kit.ts';
import type { Action, EnemySpawn, Solid, Strikes, Trigger, Wind } from '../../sim/types.ts';

/** Charon's barge as built, at its berth under the margin. It sails north by `legs`, each from rest to rest, and everything on it goes with it:
 *  berth, the drowned bridge where it fouls, the dark where its lantern dies, and mid-river, where he can be answered. */
export const BARGE = { x: -60, z0: -372, z1: -328, half: 13, deck: -50, castle: -39, /** Just too high over the deck for a leap to aim down at it. */ mast: -41.7, legs: [95, 80, 120], speed: 5 } as const;
const H = BARGE, D1 = -H.legs[0], D2 = D1 - H.legs[1], D3 = D2 - H.legs[2];
/** How far along -Z the barge lies at each of its four stops. */
export const STOPS = [0, D1, D2, D3] as const;
/** What the chains of the drowned bridge hang from; x extents, top. */
export const BRIDGE = { z0: -357 + D1, z1: -346 + D1, west: [-84, -74.6, -42], tower: [-92, -84, -33], east: [-45.2, -37, -38], pillar: [-33.4, -28, -36.6] } as const;
type Look = 'hull' | 'ward' | 'masonry';
type Box = (look: Look, x0: number, x1: number, z0: number, z1: number, top: number, h: number, climb?: boolean) => Solid;

/** Returns what the level lists by hand. */
export function barge(k: Kit, box: Box) {
  const crew: string[] = [], path = STOPS.map(z => at(0, 0, z));
  const aboard = (s: Solid) => { const m = k.mover(s, path, { id: `sail${crew.length}`, mode: 'once', speed: H.speed, ease: true, off: true }); crew.push(m.id); return m; };
  const hull = (...a: [number, number, number, number, number, number, boolean?]) => aboard(box('hull', ...a)), ward = (...a: [number, number, number, number, number, number]) => aboard(box('ward', ...a));
  const sail = (on: boolean): Action[] => crew.map(id => ({ do: 'switch' as const, id, on }));

  // The deck first: it must carry whoever stands on it before anything else aboard moves against them.
  hull(H.x - H.half, H.x + H.half, H.z0, H.z1, H.deck, 6); hull(H.x - H.half, H.x + H.half, -384, -372, H.castle, 17);
  // The bulwark: chains lashed from rib to rib, drawn by the barge. Too high to vault, so a step back in the fight is not a death.
  for (const s of [-1, 1]) ward(H.x + s * (H.half + 0.3) - 0.3, H.x + s * (H.half + 0.3) + 0.3, H.z0, H.z1 + 0.6, H.deck + 4.4, 5);
  ward(H.x - H.half, H.x + H.half, H.z1, H.z1 + 0.6, H.deck + 4.4, 5);
  for (const s of [-1, 1]) { ward(H.x + s * (H.half - 0.3) - 0.3, H.x + s * (H.half - 0.3) + 0.3, -384, -372, H.castle + 4.4, 4.4); ward(H.x + s * 8.75 - 4.25, H.x + s * 8.75 + 4.25, -372.5, -372, H.castle + 4.4, 4.4); }
  ward(H.x - H.half, H.x + H.half, -384.6, -384, H.castle + 4.4, 4.4);
  hull(H.x - 6, H.x + 4, -344, -343.4, -49, 1); hull(H.x - 12, H.x - 4, -365, -364.4, -49, 1);
  hull(-69.5, -66.5, -353, -350, H.mast, 8.8, true); hull(-72.7, -69.7, -347, -344, -46, 4.4); // fore mast, and a crate to come down by
  ward(-69.5, -68.8, -353, -352.3, H.mast + 7, 7); // its topmast, stepped at the corner
  // The after mast is bare to twice a man's reach, or it would be climbed from the deck, past the yards and the wind.
  hull(-51.3, -48.5, -353.3, -350.5, -43, 7.5); hull(-51.4, -48.4, -353.4, -350.4, -34, 9, true); hull(-56, -52, -361, -357.6, -35, 0.8); hull(-60.5, -56.5, -368, -364.6, -36.6, 0.8);
  hull(-64.3, -61, -372, -368.4, -44.4, 6); // down from the castle, never up
  // Once the lantern is lit a ladder comes down: whoever falls from the last fight has no wind there to climb back by.
  const ladder = hull(-57.8, -55.6, -372, -371.4, H.castle, 11, true), Ladder = k.solids.find(s => s.id === ladder.solid)!; Ladder.off = true;
  const lashed = hull(-65, -61.4, -353.8, -350, -41.6, 0.8), stub = hull(-58.4, -53.2, -354.4, -349.4, -41.6, 0.8);
  const Lashed = k.solids.find(s => s.id === lashed.solid)!, Stub = k.solids.find(s => s.id === stub.solid)!; Stub.off = true;
  // Fouled, the barge heaves, and the yard breaks loose and swings from mast to mast.
  const loose = box('hull', -65, -61.4, -353.8 + D1, -350 + D1, -41.6, 0.8); loose.off = true; const yard = k.mover(loose, [at(0, 0, 0), at(8.4, 0, 0)], { id: 'yard', speed: 1.9, pause: 2.2, off: true });

  // The drowned bridge: what is left of a pier on each side, a hand's breadth from the bulwark, and the chains it has caught us with.
  const B = BRIDGE; box('masonry', B.west[0], B.west[1], B.z0, B.z1, B.west[2], 24); box('masonry', B.tower[0], B.tower[1], B.z0 + 1, B.z1 - 1, B.tower[2], 33, true);
  box('masonry', B.east[0], B.east[1], B.z0, B.z1, B.east[2], 28); box('masonry', B.pillar[0], B.pillar[1], B.z0 + 3, B.z1 - 3, B.pillar[2], 28);

  const go = k.go.bind(k), M = -351.5, fore = (d: number) => go('climb', -68, H.mast, M + d), aft = (d: number) => go('climb', -50, -34, -351.9 + d);
  const down = (d: number) => { go('run', -54, -35, -359.6 + d); go('run', -58.5, -36.6, -366.4 + d); };
  // Waiting for the barge to stop, wherever aboard the last fight ended.
  k.wait(-60, H.deck, -350 + D1, 'arrive', 150); go('fight', -62, H.deck, -348 + D1); go('fight', -58, H.deck, -362 + D1); k.wait(-60, H.deck, -350 + D1, 'fouled', 150);
  go('run', -64, -50, -347 + D1); fore(D1); go('run', -76.5, -42, M + D1); go('climb', -86, -33, M + D1); go('interact', -89, -33, M + D1); go('run', -76.5, -42, M + D1); go('run', -68, H.mast, M + D1); go('run', -71.2, -46, -345.5 + D1); go('fight', -64, -50, -340 + D1);
  fore(D1); k.ride(yard, 1); aft(D1); go('run', -43, -38, M + D1); go('interact', -30.6, -36.6, M + D1); go('run', -39, -38, M + D1); aft(D1); down(D1); go('run', -62.6, -39, -374 + D1); go('run', -62.6, -44.4, -370 + D1); go('run', -62.6, -50, -364 + D1, 8);
  k.wait(-60, H.deck, -346 + D1, 'held2', 9); k.wait(-60, H.deck, -350 + D2, 'dark', 150); go('run', -64, -50, -347 + D2); fore(D2); go('gust', -55.8, -41.6, -351.9 + D2); aft(D2); go('interact', -50, -34, -351.9 + D2);
  const finalLeg = k.route.length;
  down(D2); k.wait(-60, H.castle, -378 + D3, 'midriver', 150); go('interact', -60, -39, -378 + D3);
  for (const w of k.route.slice(finalLeg)) w.ladder = Ladder.id;

  const enemies: EnemySpawn[] = [
    { id: 'c1', kind: 'umbra', p: at(-66, -50, -350), yaw: 3.1, group: 'crew1', dormant: true }, { id: 'c2', kind: 'umbra', p: at(-54, -50, -350), yaw: 3.1, group: 'crew1', dormant: true },
    // Two bowmen in the stern while he rows: they never lose sight of a man at the masthead, as a swordsman would.
    { id: 'c3', kind: 'archer', p: at(-69, -50, -369), yaw: 3.1, group: 'crew2', dormant: true }, { id: 'c8', kind: 'archer', p: at(-54, -50, -367), yaw: 3.1, group: 'crew2', dormant: true },
    { id: 'c4', kind: 'umbra', p: at(-66, -50, -334 + D1), yaw: 0, group: 'board1', dormant: true }, { id: 'c5', kind: 'archer', p: at(-57, -50, -369 + D1), yaw: 3.1, group: 'board1', dormant: true },
    { id: 'c6', kind: 'brute', p: at(-60, -50, -342 + D1), yaw: 0, group: 'board2', dormant: true },
    { id: 'c7', kind: 'brute', p: at(-60, -39, -379.6 + D2), yaw: 3.1, group: 'crew3', dormant: true },
  ];
  const t = H.legs.map(l => l / H.speed + 0.05), W = B.tower, E = B.pillar, mid = (B.z0 + B.z1) / 2, onDeck = (d: number) => zone(H.x, H.deck + 1, -350 + d, 26, 5, 44), planks = (d: number) => zone(H.x, H.deck, -350 + d, 26, 0.3, 44);
  const triggers: Trigger[] = [
    { id: 'aboard', zone: zone(H.x, H.deck + 1, -335, 26, 4, 14), actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'crew1' }, { do: 'objective', text: 'Hold the deck' }] },
    { id: 'cast', zone: onDeck(0), cleared: 'crew1', actions: [{ do: 'heal' }, { do: 'spawn', group: 'crew2' }, ...sail(true), { do: 'objective', text: 'Hold the deck while he rows' }] },
    // It fouls on its own, but the bridge matters only once the deck is held: nobody waits out the leg at a masthead.
    { id: 'arrive', after: 'cast', delay: t[0], actions: [...sail(false), { do: 'objective', text: 'Clear the deck' }] },
    { id: 'fouled', after: 'arrive', cleared: 'crew2', actions: [{ do: 'switch', id: Lashed.id, on: false }, { do: 'switch', id: loose.id, on: true }, { do: 'switch', id: yard.id, on: true }, { do: 'strikes', id: 'oar', on: true }, { do: 'objective', text: 'Free the barge: two chains, one on each pier' }, { do: 'hint', text: 'He beats with his oar whoever lags behind. Get off the deck: the masts lead to the piers' }] },
    // Set down only with both feet on the planks: whoever wakes at a masthead has a long fall in front of them.
    { id: 'cast2', after: 'cast', zone: zone(H.x, H.deck, -400, 26, 0.3, 150), actions: [{ do: 'checkpoint' }] }, { id: 'fouled2', after: 'fouled', zone: planks(D1), actions: [{ do: 'checkpoint' }] }, { id: 'dark2', after: 'dark', zone: planks(D2), actions: [{ do: 'checkpoint' }] },
    { id: 'chainW', zone: zone((W[0] + W[1]) / 2, W[2] + 1, mid, 8, 4, 9), interact: 'Loose the chain', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'board1' }, { do: 'objective', text: 'They are boarding: clear the deck, and loose the other chain' }] },
    { id: 'chainE', zone: zone((E[0] + E[1]) / 2, E[2] + 1, mid, 6, 4, 6), interact: 'Loose the chain', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'strikes', id: 'oar', on: false }, { do: 'hint', text: 'He rests his oar. Something heavy has come aboard' }, { do: 'objective', text: 'They are boarding: clear the deck, and loose the other chain' }] },
    // The first of his kind in the game, so he is met alone: nothing falls from above, and the fight has a checkpoint at its foot.
    { id: 'heavy', after: 'chainE', zone: planks(D1), actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'board2' }] },
    { id: 'both', after: ['chainW', 'chainE'], actions: [{ do: 'objective', text: 'Both chains are off. Clear the deck' }] },
    { id: 'held', cleared: 'board1', actions: [{ do: 'checkpoint' }, { do: 'heal' }] }, { id: 'held2', cleared: 'board2', actions: [{ do: 'checkpoint' }, { do: 'heal' }] },
    // Both boardings beaten, and the player aboard: it never leaves without them.
    { id: 'free', after: ['held', 'held2', 'chainW', 'chainE'], zone: planks(D1), actions: [{ do: 'strikes', id: 'oar', on: false }, { do: 'switch', id: loose.id, on: false }, { do: 'switch', id: Stub.id, on: true }, ...sail(true), { do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Cross the river' }] },
    { id: 'dark', after: 'free', delay: t[1], actions: [...sail(false), { do: 'objective', text: 'He will not row blind. Light the lantern on the after mast' }, { do: 'hint', text: 'The yard is gone, and what is left is too far to leap. Wait for the wind' }] },
    { id: 'lantern', after: 'dark', zone: zone(-49.9, -33, -351.9 + D2, 4, 4, 4), interact: 'Light the lantern', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'switch', id: Ladder.id, on: true }, { do: 'objective', text: 'Go along the yards to the ferryman' }] },
    { id: 'crew4', after: 'lantern', zone: zone(H.x, H.castle + 1, -377 + D2, 24, 3, 9), actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'crew3' }, ...sail(true), { do: 'objective', text: 'Beat down his deckhand. He will not hear you while it stands' }] },
    { id: 'midriver', after: 'crew4', delay: t[2], actions: [...sail(false)] },
    { id: 'up', cleared: 'crew3', after: 'midriver', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Answer the ferryman' }, { do: 'hint', text: 'He cannot be beaten. He can be answered' }] },
    { id: 'answer', after: 'up', zone: zone(H.x, H.castle + 1, -378 + D3, 26, 4, 12), interact: 'Answer him', actions: [{ do: 'next', level: 'arena-charon' }] },
  ];
  const strikes: Strikes[] = [{ id: 'oar', every: 5, warn: 1.4, radius: 3.4, damage: 16, zone: zone(H.x, H.deck + 1, -350 + D1, 26, 4, 44) }];
  const winds: Wind[] = [{ zone: zone(-62, -38, -351.9 + D2, 17, 14, 8), dir: at(1, 0, 0), strength: 18, period: 6, on: 2.6, phase: 0 }];
  // Where to look, for whoever leaves the camera alone: the lantern across the gap, and at last the face of the one who rows.
  k.view(zone(-66, H.mast + 1.5, -351.9 + D2, 10, 5, 9), at(-51.5, -34, -351.9 + D2), 'dark'); k.view(zone(H.x, H.castle + 1.5, -378 + D3, 26, 5, 13), at(H.x, -31.5, -386.5 + D3), 'up');
  return { enemies, triggers, strikes, winds, /** The yards that come and go, for whoever draws them. */ yards: { lashed: Lashed.id, stub: Stub.id, loose: loose.id, ladder: Ladder.id } };
}
