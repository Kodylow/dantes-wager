import { at, zone } from '../kit.ts';
import { dikeTop, dikeZ, ditch, SHIFT, SHIP } from './layout.ts';
import type { Solid } from '../../sim/types.ts';
import type { Build } from './parts.ts';

/** Metres each half of the ninth floor draws back. Twice this must stay within a leap. */
export const CLEFT = 2.7;
/** 28.41, checked against the poem in tests/levels/malebolge.test.ts. */
export const CLOSED = '“By reason that our wounds are closed again”';
/** 27.122-123. */
export const LOGICIAN = '“Peradventure thou didst not think that I was a logician!”';
/** 24.103-105. */
export const ASHES = '“The ashes drew together, and of themselves into himself they instantly returned.”';
/** 26.138, as the ship begins to turn, and 26.142, as she goes under. */
export const WHIRL = '“Three times it made her whirl with all the waters”', DROWNED = '“Until the sea above us closed again.”';
/** The top of a dike, less its edges. A checkpoint won by a fight is only taken here: one taken in the middle of a fall would drop him again for ever. */
const firm = (n: number) => zone(-292, dikeTop(n) + 1.2, dikeZ(n), 130, 2.6, 12.6);
/** Ditches 6 to 10, near x = -300, and the brink of the well. */
export function west(k: Build) {
  // --- 6. Hypocrites: quiet, slow, golden. One fight, with the weight that Catalano has just spoken of (23.100-102). ---
  const f = ditch(6), g = f.floor; k.bed(f, null);
  k.slab(-292, dikeTop(5), f.za + 1, 132, 2, 24);                                                                    // the bank they slid down
  k.go('run', -300, g, -243); k.go('run', -314, g, -241); k.scene('malebolge-friars', -317, g, -241, 10, 30);
  // One of them turns out of the procession with another before him, and whoever he falls on is crushed. Nothing may stand within 8 m of (-307, -244).
  k.foe('leaden1', 'umbra', -302, g, -247, 'leaden', { dormant: true, yaw: Math.PI / 2, breed: 'leaden' }); k.foe('friar1', 'umbra', -305, g, -243, 'leaden', { dormant: true, yaw: Math.PI / 2, guise: 'gilded' });
  k.triggers.push({ id: 'leaden', after: 'malebolge-friars', delay: 0.4, actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'leaden' }] }, { id: 'leaden-down', after: 'leaden', cleared: 'leaden', actions: [{ do: 'heal' }] });
  k.go('fight', -309, g, -243); k.wait(-311, g, -242, 'leaden-down');
  // "The ruin, that sidelong slopes and at the bottom rises" (23.137-138).
  // It is still coming down. Two courses of rock cross the slope from corner to corner, one after the other, so no side is safe for long.
  for (let i = 0; i < 20; i++) k.slab(-322 - i * 1.2 - 0.6, g + 0.4 * (i + 1), -241.5, 1.2, 10, 0.4 * (i + 1) + 0.5);
  k.go('run', -319, g, -241.5); for (const i of [4, 9, 14]) k.go('run', -322 - i * 1.2, g + 0.4 * i, -241.5, 2.6);
  for (const [i, z, o] of [[0, -244.4, 5.8], [1, -238.6, -5.8]]) k.weight(-346, g + 8, z, 2.2, 3.2, [at(0, 0, 0), at(24, -7.8, o * 0.8), at(31, -8, o)], { id: `ruin${i}`, mode: 'reset', speed: 6.5, pause: 1.1, phase: i * 0.5, hit: { damage: 24, knock: 8 } });
  k.slab(-360, g + 26, -229, 8, 9, 28);                                                                               // shuts the corner behind the ruin
  k.slab(-350, g + 8, -242, 8, 11, 9); k.go('run', -350, g + 8, -243);
  k.up(-350, g + 12.6, -250.4, 6, 4.4, 5, 'rock'); k.step(-343, g + 12, -251, 3.4, 3.4, 1.8); k.step(-337, g + 11.4, -250.6, 3, 3, 1.4);
  k.slab(-330.4, g + 11, -251, 5.4, 5, 2.6); k.go('run', -330, g + 11, -251);
  k.step(-322.6, g + 11.6, -251, 4, 4, 1.8); k.up(-316, dikeTop(6), -254.4, 5, 3.2, 7, 'rock');
  k.dike(6, dikeZ(6), -358, -226);
  k.scene('malebolge-rise', -316, dikeTop(6), -258, 30, 4); k.go('run', -314, dikeTop(6), -262);

  // --- 7. Thieves: down into the dark, and what you stood on is taken. ---
  const h = ditch(7), q = h.floor; k.go('run', -314, dikeTop(6), -263); k.street(6, -314, 1, 'l', 'way'); k.enemies.at(-1)!.guise = 'gilded'; k.enemies.at(-1)!.name = 'miser';
  k.dx = SHIFT[7]; k.bed({ ...h, x0: h.x0 - k.dx, x1: h.x1 - k.dx }, [-293]);
  k.go('run', -300, dikeTop(6), -266);
  k.step(-300, -29, -273.5, 4, 4, 18); k.step(-306, -34, -277, 4, 4, 14); k.step(-302, -39, -282, 4, 4, 8);
  k.go('run', -296, q, -286); k.triggers.push({ id: 't-canto25', zone: zone(-292, q + 4, -278, 132, 14, 16), actions: [] });
  for (const [x, z, hh] of [[-288, -279, 5], [-284, -276, 7], [-308, -278, 6], [-276, -284, 4], [-314, -284, 8]]) k.slab(x, q + hh, z, 2.4, 2.4, hh + 1, { climb: x > -300, skin: 'marble' });
  k.foe('thief1', 'hound', -290, q, -287, 'thieves'); k.foe('thief2', 'hound', -281, q, -288, 'thieves'); k.foe('thief3', 'hound', -293, q, -294, 'thieves2', { dormant: true }); k.foe('thief4', 'umbra', -280, q, -281, 'thieves2', { dormant: true });
  k.triggers.push({ id: 'thieves2', cleared: 'thieves', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'thieves2' }] }, { id: 't-thieves', zone: zone(-292, dikeTop(7) + 2, -302, 132, 6, 5), actions: [{ do: 'cutscene', id: 'malebolge-thieves' }] });
  k.go('fight', -289, q, -286); k.go('run', -272, q, -287);
  k.up(-270, q + 6.5, -294, 6, 5, 8, 'rock'); 
  // The thieves' causeway. Each row is two stones with one face, and one of them is not there. They are moved while you cross:
  // what sense showed you from the bank is no longer so, and what you need is to look again from every stone.
  k.dx = 0; const N = -293.7, S = -289.3, X = (i: number) => -249.5 - 6.5 * i, H = (i: number) => q + 6.5 + [0.3, 0.7, 0.2, 0.9, 0.5, 1.1, 0.6][i];
  // Row by row: the side that is true when you come, and the side that is true when you get there.
  const seen = [N, S, N, N, S, S, N], got = [N, S, S, N, N, S, S], other = (z: number) => z === N ? S : N;
  k.hint('h-stolen', -242, q + 6.5, -294, 'Two stones, one face. Hold sense, and do not trust it for long: this is a ditch of thieves.');
  got.forEach((z, i) => { for (const s of [N, S]) k.stolen(X(i), H(i), s, s === seen[i], i < 4); k.go('run', X(i), H(i), z, 1.1); });
  const theft = (id: string, at: number, rows: number[], text?: string) => k.triggers.push({ id, zone: zone(X(at), H(at) + 1.5, (N + S) / 2, 3, 5, 7.4), actions: [...rows.flatMap(r => [...k.steal(X(r), got[r], true), ...k.steal(X(r), other(got[r]), false)]), ...(text ? [{ do: 'hint', text } as const] : [])] });
  theft('theft1', 1, [2], 'The stones have changed places. Look again.'); theft('theft2', 3, [4, 6]);
  k.up(-296, q + 8, -291.5, 5, 6, 3.4, 'rock'); k.up(-303, q + 14, -297, 5, 5, 8, 'rock'); k.up(-303, dikeTop(7), -299.6, 5, 1, 7);
  // Whoever falls finds what has been following underneath.
  k.foe('under1', 'hound', -288, q, -283, 'under', { dormant: true }); k.foe('under2', 'hound', -252, q, -282, 'under', { dormant: true });
  k.triggers.push({ id: 'under', zone: zone(X(3), q + 1.2, -291.5, 40, 2.4, 9), after: 'theft1', actions: [{ do: 'spawn', group: 'under' }] });
  k.dike(7, dikeZ(7), -358, -226); k.go('run', -303, dikeTop(7), -305);

  // --- 8. Evil counsellors: a valley of flames under broken spires. The city at its tallest. ---
  const e = ditch(8), r = dikeTop(7); k.bed(e, [-294]); const spire = (x: number, top: number, z: number, s: number) => { k.slab(x, top, z, s, s, top - e.floor); k.go('run', x, top, z); };
  // A spar of the ruined town still swings across it. Ride it under two archers.
  // Vanni Fucci has followed out of the seventh. Cut down he burns to ash, and the ash stands up: before you, behind you, and at last with a serpent at his side (24.100-105).
  const thief = (n: number, x: number, z: number, yaw: number) => k.foe(`fucci${n}`, 'umbra', x, r, z, `fucci${n}`, { dormant: true, yaw });
  thief(1, -316, -307, Math.PI / 2); thief(2, -305, -304, -Math.PI / 2); thief(3, -318, -310, Math.PI / 2); k.foe('fucci3b', 'hound', -318, r, -303, 'fucci3', { dormant: true, yaw: Math.PI / 2 });
  k.triggers.push({ id: 'fucci', zone: zone(-309, r + 1.5, -307, 7, 4, 14), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Put down the thief' }, { do: 'spawn', group: 'fucci1' }] },
    { id: 'ash1', cleared: 'fucci1', after: 'fucci', delay: 1.6, actions: [{ do: 'cutscene', id: 'malebolge-ashes' }, { do: 'heal' }, { do: 'spawn', group: 'fucci2' }] },
    { id: 'ash2', cleared: 'fucci2', after: 'ash1', delay: 1.6, actions: [{ do: 'heal' }, { do: 'hint', text: ASHES }, { do: 'spawn', group: 'fucci3' }] }, { id: 'cp-ash2', zone: firm(7), after: 'ash2', actions: [{ do: 'checkpoint' }] },
    { id: 'cp-ash3', zone: firm(7), after: 'ash3', actions: [{ do: 'checkpoint' }] }, { id: 'ash3', cleared: 'fucci3', after: 'ash2', delay: 1.6, actions: [{ do: 'cutscene', id: 'malebolge-fucci' }, { do: 'heal' }, { do: 'objective', text: 'Three flames know the way. Two of them lie' }] },
    // What hunts him comes along the ridge (25.17-33). His boss fight will begin from this one trigger.
    { id: 't-malebolge-cacus', zone: firm(7), after: 'ash3', delay: 1.4, actions: [{ do: 'cutscene', id: 'malebolge-cacus' }] });
  k.go('run', -310, r, -307); k.wait(-310, r, -307, 'ash1', 3); k.go('fight', -307, r, -305); k.wait(-309, r, -306, 'ash2', 3); k.go('fight', -315, r, -307); k.wait(-315, r, -307, 'ash3', 3);
  // Three flames, one question. Sense puts out the two false prompts; the true one brings up the step to the tower. The road is not there until it has been asked.
  k.go('run', -330, r, -307); k.go('interact', -337, r, -311.4, 1.2);
  k.mover(k.slab(-340, r + 0.8, -317.5, 4, 4, 3, { skin: 'masonry', id: 'told-step' }), [at(0, -16, 0), at(0, 0, 0)], { id: 'told-up', mode: 'once', speed: 10, off: true });
  k.foe('liar1', 'hound', -350, r, -303, 'liars', { dormant: true }); k.foe('liar2', 'hound', -351, r, -311, 'liars', { dormant: true });
  k.triggers.push({ id: 'told', zone: zone(-337, r + 1.5, -311.4, 4, 4, 4), after: 'ash3', interact: 'Ask the flame the way', actions: [{ do: 'checkpoint' }, { do: 'switch', id: 'told-up', on: true }, { do: 'objective', text: 'Climb above the valley of flames' }] }, { id: 'told-rose', after: 'told', delay: 1.9, actions: [] },
    { id: 'liars', zone: zone(-347, r + 1.5, -308, 6, 4, 6), after: 'ash3', interact: 'Ask the flame the way', lie: true, actions: [{ do: 'hint', text: '“Wait here. Someone is coming for you.”' }, { do: 'spawn', group: 'liars' }] });
  k.wait(-339, r, -311.6, 'told-rose', 2); k.go('run', -340, r + 0.8, -317.5); k.up(-341, r + 6.5, -324.8, 5, 6, 7); k.slab(-341, r - 0.5, -324.8, 4.6, 5.6, 19.5);
  k.rest('cp7a', -341, r + 6.5, -324, 'Cross over the flames', 5, 5);
  const spar = k.mover(k.slab(-336, r + 6.4, -323.5, 3.8, 3.8, 0.9, { skin: 'masonry' }), [at(0, 0, 0), at(22.4, 0, 0)], { speed: 3.2, pause: 1.6 });
  k.foe('spire1', 'archer', -327, r + 9, -338, 'spires'); k.slab(-327, r + 9, -338, 4, 4, 29, { skin: 'masonry' });
  k.foe('spire2', 'archer', -319, r + 5, -314.5, 'spires'); k.slab(-319, r + 5, -314.5, 3.4, 3.4, 26, { skin: 'masonry' });
  k.ride(spar, 1); spire(-309, r + 8.4, -323.5, 3); spire(-313, r + 7, -329, 3);
  k.up(-306, r + 13, -331, 6, 5, 8); k.step(-299, r + 12.4, -332, 4, 4, 1.4);
  k.slab(-296, r + 12, -338.6, 4, 6.4, 1.6); k.go('run', -296, r + 12, -339, 3);                                         // the prow
  k.scene('malebolge-ulysses', -296, r + 12, -339, 5, 7);
  // A curtain wall shuts the far bank: there is no way over but his.
  for (const [x, w, t] of [[-332, 12, 18], [-320.5, 11, 21], [-309, 12, 17.5], [-297.5, 11, 20], [-286, 12, 18.5], [-275.5, 9, 22]]) k.slab(x, r + t, -343, w, 1.6, 20 + t, { skin: 'masonry' });
  // The mad flight. His ship comes up out of the flames, and he sails her once more. She stops for whoever climbs aboard, and the way he told it is the way she goes:
  // three times round, lower at every turn, and then the prow goes down. Whoever is not off her by then goes too.
  const V = 4.8, dock = at(-282, r + 10, -333), path = [at(0, -24, 0), at(0, 0, 0)], stops: number[] = [1], to = (x: number, y: number, z: number) => path.push(at(x - dock.x, y, z - dock.z));
  to(-275, -0.5, -331); to(-266, -1, -330.4); stops.push(path.length - 1);
  const turn = (n: number, r0: number) => { for (let i = 1; i <= 16; i++) { const a = Math.PI + i * Math.PI / 8; to(-253 + Math.cos(a) * r0, -1.4 - (n + i / 16) * 1.6, -330.4 + Math.sin(a) * r0); } };
  to(-258.6, -1.4, -330.4); turn(0, 5.6); stops.push(path.length - 1); turn(1, 5.6); turn(2, 5.6); to(-250, -10.5, -336); to(-246, -12.3, -338.2); stops.push(path.length - 1); to(-243, -13.5, -338); to(-241, -32, -336);
  const ship = k.mover(k.slab(dock.x, dock.y, dock.z, SHIP.long, SHIP.wide, 1, { id: SHIP.id }), path, { id: 'mad-flight', mode: 'once', speed: V, off: true, ease: false });
  const legs = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y, p.z - path[i].z) / V), secs = (i: number) => legs.slice(i ? stops[i - 1] : 0, stops[i]).reduce((n, t) => n + t, 0);
  const deck = (i: number, x = 0, z = 0) => at(dock.x + path[stops[i]].x + x, dock.y + path[stops[i]].y, dock.z + path[stops[i]].z + z), sail = { do: 'switch', id: 'mad-flight', on: true } as const, moor = { do: 'switch', id: 'mad-flight', on: false } as const;
  const crew = (id: string, kind: 'umbra' | 'hound', i: number, x: number, z: number) => { const p = deck(i, x, z); k.foe(id, kind, p.x, p.y, p.z, `crew${i}`, { dormant: true, yaw: x > 0 ? Math.PI / 2 : -Math.PI / 2 }); };
  crew('crew1a', 'umbra', 1, 5, 0.6); crew('crew1b', 'umbra', 1, -5, -0.6); crew('crew2a', 'hound', 2, 5.2, -1); crew('crew2b', 'hound', 2, -5.2, 1); crew('crew2c', 'umbra', 2, 5.6, 1.4);
  // She sails only with him well inside her rails, and half a second after his checkpoint: so nobody is left behind, and nobody wakes from a death with the deck sliding out from under him.
  const on = (i: number) => { const p = deck(i); return zone(p.x, p.y + 0.6, p.z, 11, 1.6, 4.6); };
  // Archers on the far bank have the range of her as she turns, and show where the bank is.
  k.foe('bank1', 'archer', -259, dikeTop(8), -346.2, 'bank', { dormant: true, yaw: Math.PI }); k.foe('bank2', 'archer', -240, dikeTop(8), -346.2, 'bank', { dormant: true, yaw: Math.PI });
  k.view(zone(-296, r + 13.4, -338.6, 5, 3.4, 7.4), at(dock.x + 1, dock.y + 1.5, dock.z), 'mad');
  const sea = { ...zone(-292, r - 13, -329, 132, 12, 30) };
  k.triggers.push({ id: 'mad', after: 'malebolge-ulysses', delay: 0.4, actions: [sail, { do: 'objective', text: 'Go aboard his ship' }] }, { id: 'moored', after: 'mad', delay: secs(0), actions: [moor] },
    { id: 'on-deck', zone: on(0), after: 'moored', actions: [{ do: 'checkpoint' }, { do: 'heal' }] }, { id: 'aboard', zone: on(0), after: 'on-deck', delay: 0.5, actions: [sail, { do: 'objective', text: 'Sail with him' }] },
    { id: 'berth1', after: 'aboard', delay: secs(1), actions: [moor, { do: 'objective', text: 'His crew still want the oars' }, { do: 'spawn', group: 'crew1' }] },
    { id: 'won1', cleared: 'crew1', after: 'berth1', delay: 0.8, actions: [{ do: 'heal' }] }, { id: 'held1', zone: on(1), after: 'won1', actions: [{ do: 'checkpoint' }] }, { id: 'cast1', zone: on(1), after: 'held1', delay: 0.5, actions: [sail, { do: 'hint', text: WHIRL }] },
    { id: 'berth2', after: 'cast1', delay: secs(2), actions: [moor, { do: 'spawn', group: 'crew2' }] },
    { id: 'won2', cleared: 'crew2', after: 'berth2', delay: 0.8, actions: [{ do: 'heal' }] }, { id: 'held2', zone: on(2), after: 'won2', actions: [{ do: 'checkpoint' }, { do: 'spawn', group: 'bank' }] }, { id: 'cast2', zone: on(2), after: 'held2', delay: 0.5, actions: [sail, { do: 'objective', text: 'Leap for the bank when she comes to it' }] },
    { id: 'berth3', after: 'cast2', delay: secs(3), actions: [moor] }, { id: 'founders', after: 'berth3', delay: 4, actions: [sail, { do: 'hint', text: DROWNED }] },
    // Once she has sailed the valley burns: under her, along the bank he came from, and at the prow. There is no way on from there, so nobody may be left standing on it.
    ...[sea, zone(-292, r - 3, -316.6, 132, 32, 4.6), zone(-296, r + 13.4, -338.6, 5, 3.4, 7.4)].flatMap((z, i) => [0, 1].map(n => ({ id: `sea${i}${n}`, zone: z, after: n ? `sea${i}0` : 'aboard', delay: n ? 0.5 : undefined, actions: [{ do: 'hurt', damage: 999 } as const] }))));
  k.wait(-296, r + 12, -337, 'moored', 2); k.ride(ship, stops[3], 1);
  k.go('run', -246, dikeTop(8), -348); k.go('run', -264, dikeTop(8), -351);
  // False counsel: a flame that gives bad directions, politely.
  k.slab(-330, r - 1, -319, 3, 3, 18); k.slab(-333, r - 5, -325, 7, 7, 14); k.falseStone(-330, r - 1.4, -331.5);
  k.foe('counsel1', 'cherub', -333, r - 5, -326, 'counsel', { dormant: true });
  k.triggers.push({ id: 'counsel', zone: zone(-330, r + 1.5, -309, 7, 4, 8), interact: 'Ask the flame the way', lie: true, actions: [{ do: 'hint', text: '“This way is shortest. Trust me.”' }, { do: 'spawn', group: 'counsel' }] });
  // The secret: Guido of Montefeltro keeps to the highest spire, where he thinks nobody can carry word back (27.61-66).
  k.slab(-318.6, r + 13, -334, 2.4, 2.4, 8, { climb: true }); k.slab(-324, r + 14, -330, 2, 2, 34); k.slab(-329.4, r + 24, -329, 5, 5, 14, { climb: true, skin: 'masonry' });
  k.triggers.push({ id: 'secret', zone: zone(-329.4, r + 25.5, -329, 6, 4, 6), interact: 'Listen to the lonely flame', actions: [{ do: 'cutscene', id: 'malebolge-guido' }] });
  k.dike(8, dikeZ(8), -358, -226);

  // --- 9. Sowers of discord: one floor, one swordsman, everything in two. ---
  const s = ditch(9), u = dikeTop(8) - 2; 
  // The one who came for Guido, and won him by argument (27.112-123). He answers whatever was done last.
  k.foe('cherub', 'cherub', -288, dikeTop(8), -351, 'cherub', { yaw: -Math.PI / 2 }); k.go('fight', -283, dikeTop(8), -351); k.go('run', -298, dikeTop(8), -352); k.parapet(8, -304, -278);
  k.triggers.push({ id: 'won-cherub', zone: firm(8), cleared: 'cherub', after: 'cp8', actions: [{ do: 'checkpoint' }, { do: 'heal' }] });
  k.scene('malebolge-logician', -262, dikeTop(8), -351, 6, 14); k.hint('h-cherub', -272, dikeTop(8), -351, LOGICIAN, 14, 13); k.street(8, -304, -1, 's', 'way');
  k.dx = SHIFT[9]; k.bed({ ...s, x0: s.x0 - k.dx, x1: s.x1 - k.dx }, [-319]);
  k.go('run', -300, dikeTop(8), -355);
  // The floor itself is divided. One man falls, and it comes apart under you as he did.
  const cleft = (o: number, ...solids: Solid[]) => solids.forEach((q, i) => k.mover(q, [at(0, 0, 0), at(o * CLEFT, 0, 0)], { id: `cleft${o}:${i}`, mode: 'once', speed: 1.1, off: true }));
  const sides = [-1, 1].map(o => {
    const list = [k.slab(-300 + o * 8, u, -373, 16, 24, 5, { climb: true, skin: 'masonry', id: `floor${o}` }), k.wall(-300 + o * 15.7, u, -373, 0.6, 24, 1.1)];
    for (const [x, z, hh] of o < 0 ? [[-311, -367, 5], [-311.5, -380, 3]] : [[-289, -379, 5], [-288.5, -366, 3]]) list.push(k.slab(x, u + hh, z, 3, 3, hh, { climb: true, skin: 'masonry' }));
    cleft(o, ...list); return list.map((_, i) => ({ do: 'switch', id: `cleft${o}:${i}`, on: true } as const));
  }).flat();
  // Under the seam runs the old footing. Whoever goes down the crack lands there and climbs either side.
  k.slab(-300, u - 5.2, -374.5, 7, 27, 5, { skin: 'masonry' });
  // The far side is shut until the round is done, down to the old footing. Sunk, the wall is the way over.
  k.mover(k.slab(-300, u + 8.6, -386.5, 60, 2.8, 13.8, { skin: 'masonry', id: 'bar-wall' }), [at(0, 0, 0), at(0, -9.4, 0)], { id: 'bar', mode: 'once', speed: 6, off: true });
  k.go('run', -306, u, -364);                                                                                          // on one half, not on the seam: nobody can come back to a point in the air
  k.foe('sword', 'umbra', -300, u, -380, 'discord', { breed: 'cloven' }); k.foe('sword2', 'umbra', -304, u, -383, 'discord', { breed: 'cloven' });
  k.foe('half1', 'umbra', -309, u, -376, 'halves', { dormant: true, breed: 'cloven' }); k.foe('half2', 'umbra', -291, u, -376, 'half2', { dormant: true, breed: 'cloven' });
  k.triggers.push({ id: 'halves', cleared: 'discord', actions: [{ do: 'checkpoint' }, { do: 'heal' }, ...sides, { do: 'objective', text: 'What was one is two' }] });
  k.triggers.push({ id: 't-bertran', zone: zone(-292, dikeTop(9) + 2, -390, 132, 6, 5), actions: [{ do: 'cutscene', id: 'malebolge-bertran' }] });
  k.go('fight', -307, u, -371); k.go('fight', -293, u, -371);
  // "By reason that our wounds are closed again, ere any one in front of him repass" (28.41-42). They get up. Hold one half until the round is done.
  for (const [i, x, z] of [[0, -286, -368], [1, -285.6, -375], [2, -290, -382], [3, -287, -383]]) k.foe(`ream${i}`, i % 2 ? 'hound' : 'umbra', x, u, z, 'ream', { dormant: true });
  k.siege('ream', 'ream', 10, { every: 6, size: 1, max: 2 });
  k.triggers.push({ id: 'closed', cleared: 'half2', after: 'parted', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'hint', text: CLOSED }, { do: 'objective', text: 'They will not stay cut down. Hold your half' }, { do: 'switch', id: 'ream', on: true }] },
    // Only once the floor has parted, or one of them walks over and stands on the wrong side.
    { id: 'parted', after: 'halves', delay: 2.7, actions: [{ do: 'spawn', group: 'halves' }, { do: 'spawn', group: 'half2' }] },
    { id: 'round', after: 'ream', actions: [{ do: 'heal' }, { do: 'switch', id: 'bar', on: true }, { do: 'objective', text: 'Leave before the next round' }] });
  k.wait(-293, u, -372, 'ream', 3); k.scene('malebolge-mosca', -293, u, -379, 14, 8, { after: 'round' }); k.go('run', -293, u, -383);
  k.dx = 0; k.dike(9, dikeZ(9), -358, -226);
  k.go('run', -326, dikeTop(9), -395); k.street(9, -326, 1, 'Lw', 'way');

  // --- 10. Falsifiers: everything has a counterfeit, and now the plain one is the lie. ---
  const p = ditch(10), w = p.floor; // Its floor has fallen through in the middle, and the well shows below.
  k.bed({ ...p, x0: -249 }, null); k.slab(-256, w, -411.5, 14, 19, 3, { skin: 'earth' }); k.bed({ ...p, x1: -291 }, null); k.slab(-277, w, -406.5, 28, 9, 3, { skin: 'earth' }); k.spans.push({ c: at((p.x0 + p.x1) / 2, w - 1.5, (p.za + p.zb) / 2), h: at((p.x1 - p.x0) / 2, 1.5, 15) }); k.wall(-262.6, w, -416, 0.7, 10, 1.2); k.wall(-256, w, -420.6, 14, 0.7, 1.2); k.wall(-291.4, w, -421.5, 0.7, 21, 1.2); k.dx = SHIFT[10];
  k.slab(-294, p.outer, p.za - 0.5, 4, 1, 20, { climb: true });
  for (const [x, wd, t] of [[-288, 4, 24.6], [-283.6, 4.8, 26.4], [-278.7, 5, 25.1], [-273.6, 5.2, 27], [-269.5, 3, 25.4]]) k.slab(x - k.dx, w + t, -414, wd, 0.9, t, { skin: 'masonry' });   // the stump of a wall, so that nobody leaps onto the coins from above
  k.scene('malebolge-geri', -308, dikeTop(9), -398, 18, 8); k.go('run', -306, dikeTop(9), -399);
  k.step(-306, -41, -405.5, 4, 4, 18, 'marble'); k.falseStone(-312, -41, -406.5, 4, 4, true); k.slab(-311, -46, -406.5, 9, 5, 14); k.step(-300, -46, -409, 4, 4, 14, 'marble'); k.step(-294.5, -51, -410.5, 4, 4, 8, 'marble');
  k.go('run', -288, w, -415);
  for (const [x, z] of [[-324, -414], [-289, -425], [-326, -424], [-280, -411]]) k.slab(x, w + 1.2, z, 4, 3, 2, { skin: 'earth' });
  k.foe('false1', 'umbra', -288, w, -417, 'falsifiers'); k.foe('false2', 'umbra', -280, w, -416, 'falsifiers');
  k.triggers.push({ id: 'listen', zone: zone(-283 + k.dx, w + 1.5, -412, 7, 4, 7), interact: 'Stay and hear them quarrel', lie: true, actions: [{ do: 'cutscene', id: 'malebolge-shame' }] });
  k.foe('false3', 'archer', -276, w + 6, -427.5, 'false3');
  // Two who run and bite like boars let out of the sty (30.22-45). They come once the counterfeit men are down, on the open floor at the east end: nothing may stand within 9 m of (-268, -417).
  // She counterfeited another's form (30.41): three of her stand there, and two are nothing.
  k.foe('schicchi1', 'umbra', -266, w, -414, 'biters', { dormant: true, yaw: Math.PI / 2, breed: 'schicchi' }); for (const [i, x, z] of [[1, -264, -420], [2, -270, -423], [3, -272, -411.5]] as const) k.foe(`myrrha${i}`, 'umbra', x, w, z, 'biters', { dormant: true, yaw: Math.PI / 2, breed: 'myrrha', pair: 'myrrha' });
  k.triggers.push({ id: 't-malebolge-biters', cleared: 'falsifiers', zone: zone(-284 + k.dx, w + 1.5, -412, 34, 4, 19), delay: 1.2, actions: [{ do: 'cutscene', id: 'malebolge-biters' }, { do: 'checkpoint' }, { do: 'heal' }] }, { id: 'biters', after: 't-malebolge-biters', delay: 0.3, actions: [{ do: 'spawn', group: 'biters' }] });
  k.go('fight', -290, w, -416); k.wait(-288, w, -414, 't-malebolge-biters', 2); k.go('fight', -268, w, -417); k.go('run', -276, w, -419.4);
  k.up(-276, w + 6, -427, 6, 5, 8, 'marble'); k.go('fight', -276, w + 6, -427); 
  k.rest('cp9b', -296 - k.dx, dikeTop(9), -395, undefined, 6, 12); k.rest('cp9c', -288, w, -415, undefined, 8, 8);
  // Master Adam's coin: a road struck from bad gold, and no other road. Every piece is false, sense says so, and you must run on it all the same.
  k.dx = 0; const coin = (x: number, z: number) => { k.falseStone(x, w + 6, z, 4, 4, false, 0.8); k.go('run', x, w + 6, z, 1.6); };
  k.hint('h-coin', -246, w + 6, -427, 'All of it is false, and there is no other way. Each piece holds for one breath. Run.');
  for (const x of [-251, -255, -259, -263]) coin(x, -427);
  k.slab(-267.5, w + 6, -426, 5, 6, 34, { climb: true, skin: 'marble' }); k.go('run', -267.5, w + 6, -426);
  for (const [x, z] of [[-272, -425], [-276, -425], [-276, -421], [-276, -417], [-280, -417], [-284, -417], [-284, -421], [-284, -425], [-288, -425]]) coin(x, z);
  k.rest('cp10a', -246, w + 6, -427, 'Run on what is false', 6, 5); k.rest('cp10b', -267.5, w + 6, -426, undefined, 5, 6);
  // The hard secret: a stone under the coins, reached only by standing still on a false one and letting it take you.
  k.slab(-280, w, -417, 5, 5, 2, { skin: 'marble' }); k.slab(-285.5, w - 5, -414.5, 3, 3, 2); k.slab(-279, w - 9.5, -406.5, 11, 8, 2);
  k.slab(-274, w - 9.5, -412.9, 6, 4.8, 2); k.slab(-272.6, w, -411.3, 3, 0.8, 9.6, { climb: true });                                                            // and the way back up
  k.triggers.push({ id: 'ape', zone: zone(-279, w - 8, -405.5, 6, 4, 5), interact: 'Turn the face to the light', actions: [{ do: 'cutscene', id: 'malebolge-capocchio' }] });
  k.up(-292.5, w + 7, -426, 5, 6, 3, 'marble'); k.up(-292.5, w + 13, -430, 5, 2, 7, 'marble'); k.up(-292.5, dikeTop(10), -431.6, 5, 1, 5);

  // --- The brink. "Less than night, and less than day" (31.10). ---
  k.slab(-292, dikeTop(10), -446, 132, 28, 30); k.slab(-300, dikeTop(10) - 0.4, -463, 14, 6, 30);
  // "The blare of a loud horn, so loud it would have made each thunder faint" (31.12-13). Nimrod blows, and the breath of it carries whoever leaps with it.
  k.slab(-300, dikeTop(10) - 0.6, -478.2, 9, 7.6, 30); k.slab(-304, dikeTop(10) - 1, -494, 9, 7, 30); k.slab(-300, dikeTop(10) - 1.4, -512, 16, 12, 30);
  k.winds.push({ zone: zone(-301, dikeTop(10) + 5, -482, 24, 16, 46), dir: at(0, 0, -1), strength: 10.5, period: 6.4, on: 2.8, phase: 1 });
  k.rest('cp-horn', -300, dikeTop(10), -457, 'Leap with the horn', 14, 8); k.rest('cp-horn2', -300, dikeTop(10) - 0.6, -479, undefined, 9, 7);

  k.go('run', -288, dikeTop(10), -441);
  k.triggers.push(
    { id: 'false-exit', zone: zone(-300, dikeTop(10) + 1.5, -446, 8, 4, 8), interact: 'Descend', lie: true, actions: [{ do: 'spawn', group: 'last' }, { do: 'hint', text: 'Even the way out can be counterfeited' }, { do: 'objective', text: 'Go toward the horn' }] },
    { id: 'exit', zone: zone(-300, dikeTop(10) + 1.5, -512, 12, 6, 8), interact: 'Go down toward the towers', actions: [{ do: 'next', level: 'cocytus' }] },
  );
  k.go('run', -290, dikeTop(10), -447);
  k.foe('last1', 'umbra', -306, dikeTop(10), -452, 'last', { dormant: true }); k.foe('last2', 'umbra', -294, dikeTop(10), -452, 'last', { dormant: true }); k.foe('last3', 'umbra', -300, dikeTop(10), -455, 'last', { dormant: true });
  k.go('run', -297, dikeTop(10), -456); k.go('run', -300, dikeTop(10) - 0.4, -462); k.go('gust', -300, dikeTop(10) - 0.6, -478.5); k.go('gust', -304, dikeTop(10) - 1, -493.5); k.go('gust', -300, dikeTop(10) - 1.4, -509); k.go('interact', -300, dikeTop(10) - 1.4, -512);

  k.rest('cp7b', -266, ditch(7).floor, -286, undefined, 14, 12);
  k.rest('cp6', -300, dikeTop(6), dikeZ(6), 'Down among the thieves', 132); k.rest('cp7', -300, dikeTop(7), dikeZ(7), 'Put down the thief', 132);
  k.rest('cp8', -300, dikeTop(8), dikeZ(8), 'Cross the ninth ditch', 132); k.rest('cp9', -300, dikeTop(9), dikeZ(9), 'The last ditch', 132); k.rest('cp10', -300, dikeTop(10), -438, 'Find the way down to the well', 120, 8);
  k.hint('h-ten', -324, dikeTop(9), -395, 'Here the honest-looking stone is the false coin. Trust nothing for its looks.', 14, 10);
}
