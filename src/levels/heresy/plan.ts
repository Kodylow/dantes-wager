import type { Mover, V3, Wind } from '../../sim/types.ts';
import { Kit, at, zone } from '../kit.ts';
import { CHEST, CRYPTS, PIT } from './court.ts';

/** The ground plan of the sixth circle, shared by the level (which plays it) and the props (which draw it).
 *  Every solid is hidden and drawn by `heresy.city` from its look, kept here in `LOOK`; `skin` is only for footsteps. */
export type Look = 'road' | 'iron' | 'house' | 'lid' | 'tomb' | 'stack' | 'ash' | 'crag' | 'grave' | 'great' | 'plinth' | 'unseen' | 'court';
export const LOOK = new Map<string, Look>();
/** Vertical extent of the sea of fire the city stands in. */
export const FIRE_Y = -13;

const k = new Kit(); let n = 0;
type O = { climb?: boolean; yaw?: number; id?: string };
const put = (look: Look, x: number, top: number, z: number, w: number, d: number, h: number, o: O = {}) => { const id = o.id ?? `${look}${n++}`; LOOK.set(id, look); const s = k.slab(x, top, z, w, d, h, { ...o, id, skin: look === 'iron' || look === 'crag' ? look.replace('crag', 'rock') : look === 'ash' ? 'earth' : 'masonry' }); s.hidden = true; return s; };
/** Lids that travel, by the solid they carry: `heresy.lids` draws these, and `heresy.city` leaves them out. */
export const MOVING = new Set<string>();
const ride = (x: number, top: number, z: number, w: number, d: number, to: V3 | V3[], o: Partial<Mover>, h = top - FIRE_Y + 1): Mover => { const s = put('lid', x, top, z, w, d, h); MOVING.add(s.id); return k.mover(s, [at(0, 0, 0), ...[to].flat()], o); };
/** Fire across a lid. The strip where a leap lands stays cold, so watching is safe and dawdling further in is not. */
const burn = (x: number, top: number, z: number, w: number, d: number, rest: number, warn: number, on: number, phase: number) => k.jet(zone(x, top + 1.7, z, w, 3.6, d), { rest, warn, on, phase, dps: 80 });
/** The tune: four beats to the bar, and every timed lid of the circle keeps it. At a sprint you cross one lid of the first run to a beat. */
export const BEAT = 1.2, BAR = 4 * BEAT;
/** Fire on a lid from `beat` for `long` beats of every bar, with cold stone left all round it. */
const note = (x: number, top: number, z: number, w: number, d: number, beat: number, long = 1) => { const on = long * BEAT, warn = 0.8, at = BAR - on - beat * BEAT; burn(x, top, z, w, d, BAR - warn - on, warn, on, ((at % BAR) + BAR) % BAR); };
/** A tomb standing in the fire with its lid as the walkable top. */
const lid = (x: number, top: number, z: number, w: number, d: number, o: O = {}) => put('lid', x, top, z, w, d, top - FIRE_Y + 1, o);
const winds: Wind[] = [];
/** One breath of the tombs. Outward it carries a leap along dir; inward (against the route) it is stronger and forbids even a blind jump. */
const breath = (x: number, y: number, z: number, w: number, d: number, dx: number, dz: number, period: number, on: number, phase = 0, strength = dx > 0 ? 20 : 12) => winds.push({ zone: zone(x, y, z, w, 12, d), dir: at(dx, 0, dz), strength, period, on, phase });

// 1. The road "between the torments and the city wall" (10.1-2). Safe ground: vault, mantle, leap, climb.
put('road', 0, 0, 6, 9, 20, 3);
put('iron', -7, 15, 9, 5, 14, 30); put('iron', 7, 15, 9, 5, 14, 30); put('iron', 0, 15, 9, 9, 12, 5);
put('iron', 9.5, 27, -66, 8, 136, 42);
put('road', 0, 0, -24, 9, 40, 16); k.go('run', 0, 0, -8);
put('grave', -0.4, 1, -14, 8, 0.8, 1); k.go('run', 0, 0, -18);
put('grave', 0, 1.1, -24, 7.4, 1.2, 1.1); k.go('run', 0, 0, -29);
put('tomb', 0, 2.1, -35, 9, 5, 2.1); k.go('run', 0, 2.1, -35); k.go('run', 0, 0, -41.5);
put('road', 0, 0, -55, 9, 14, 14); k.go('run', 0, 0, -51); k.go('run', 0, 0, -59);
put('stack', 0, 9, -66, 9, 8, 22, { climb: true }); k.go('climb', 0, 9, -65);

// 2. First roofs. Height is safety: the sentries on the great slab can be taken from above.
lid(-2, 7.5, -76, 7, 6); k.go('run', -2, 7.5, -76);
lid(-6, 6.5, -85.5, 8, 7); k.go('run', -6, 6.5, -86);
put('tomb', -6, 3, -100, 16, 16, 18, { climb: true }); k.go('fight', -6, 3, -98); k.go('run', -6, 3, -106.5);
// The first breath is taught over a pit that hurts but does not kill, with both sides climbable.
put('ash', -6, -5.5, -112.5, 16, 9, 10);
put('tomb', -6, 2.5, -122.5, 14, 11, 18, { climb: true }); breath(-6, 6, -111.5, 18, 15, 0, -1, 5, 2.4); k.go('gust', -6, 2.5, -120);

// 3. The house of Epicurus (10.13-15): fight among his followers, then climb out through the broken roof.
put('house', -6, 2.5, -146, 28, 36, 18); k.go('run', -6, 2.5, -132);
put('house', -14.25, 20, -135, 11.5, 2, 17.5); put('house', 2.25, 20, -135, 11.5, 2, 17.5); put('house', -6, 20, -135, 5, 2, 11);
put('house', -19, 20, -148, 2, 24, 17.5); put('house', 7, 20, -148, 2, 24, 17.5); put('house', -6, 20, -161, 28, 6, 17.5);
put('tomb', -6, 4.7, -147, 9, 9, 2.2); k.go('fight', -6, 2.5, -139.5); k.go('run', -6, 4.7, -145.5);
put('stack', -6, 13, -150, 3, 3, 8.3, { climb: true }); k.go('climb', -6, 13, -150);
put('lid', -15.2, 13.6, -150, 5.6, 5, 1.2); k.go('run', -14.4, 13.6, -150);
put('stack', -17.5, 20, -150, 1, 3.4, 6.4, { climb: true }); k.go('climb', -18.6, 20, -150);
k.go('run', -18.6, 20, -160); k.go('run', -7, 20, -161);

// 4. The lids: the city's roof, over open fire. Now the breath is the only way, and it has a rhythm:
// a tomb burns, goes out, and then breathes. Leave on the dying fire and you arrive with the wind behind you.
lid(-6, 18.5, -171, 5, 7); k.go('run', -6, 18.5, -171);
lid(-2, 17, -182, 6, 6); note(-2, 17, -182.8, 6, 4.4, 1); k.go('run', -2, 17, -182);
lid(-2, 16, -197.5, 9, 7); /* it ends 9 m short of the lids to the south: nobody leaps past the run */ breath(-2, 20, -190, 10, 18, 0, -1, BAR, 2.2, BAR - 2.8 * BEAT); k.go('gust', -2, 16, -197); k.go('run', -1, 16, -198);
// The run: fire goes down the row at the pace of a sprint. Set off as the first lid dies and it clears the way in front of you.
for (let i = 0; i < 6; i++) { const x = 9.4 + i * 8.6, z = -198 + [0, 1.4, 0, -1.6, -2.4, -1][i], top = 16.3 + i * 0.45; lid(x, top, z, 5, 5.6); note(x + 0.3, top, z, 3.4, 5.6, i - 1, 1.4); k.go('run', x, top, z); }
// The loft: the top of the row, and somebody to share it with.
put('tomb', 66, 19.5, -205, 14, 20, 34); for (const [x, z, w, d] of [[72.5, -205, 1, 20], [66, -195.5, 12, 1], [66, -214.5, 12, 1]]) put('grave', x, 20.5, z, w, d, 1); k.go('run', 62, 19.5, -200); k.go('fight', 66, 19.5, -204); k.go('run', 61, 19.5, -206);
// The answer: two rows that burn by turns. The last but one heaves up only when the loft is empty, so there is no going across to it from the first row. Cross from the one about to speak to the one that has just finished.
[[50.6, -206], [43.6, -214], [36.6, -206], [29.6, -214], [22.6, -206], [15.1, -213.5]].forEach(([x, z], i) => { const top = 18.7 - i * 0.2; if (i === 4) ride(x, -14, z, 5.4, 5.4, at(0, top + 14, 0), { id: 'row', mode: 'once', speed: 9, off: true }, 17); else lid(x, top, z, 5.4, 5.4); if (i !== 4) note(x + 0.2, top, z, 3.6, 5.4, i % 2 * 2, 1.7); k.go('run', x - 2.1, top, z, 0.5); });
lid(8, 17.8, -217, 5, 6); note(8, 17.8, -217, 3, 6, 1); k.go('run', 8, 17.8, -217);
lid(-11.5, 17, -217, 17, 14); breath(1.5, 21, -217, 15, 12, -1, 0, BAR, 1.9, BAR - 2.8 * BEAT); k.go('gust', -5, 17, -217); k.go('fight', -10, 17, -217); k.go('run', -10, 17, -221.5);
put('stack', -10, 29, -230, 6, 5, 43, { climb: true }); k.go('climb', -10, 29, -230);
put('lid', -10, 29, -240, 2.2, 15, 1.4); k.go('run', -10, 29, -240.6); k.go('leap', -10, 2, -262);

// 5. Farinata's court.
put('ash', -10, 2, -282, 44, 48, 16); put('iron', -10, 7, -258.6, 44, 1.2, 21); // you land inside his walls
put('great', -10, 6.6, -299, 18, 8, 4.6); k.sand(zone(-10, 7.6, -299, 17, 3, 6.4), { id: 'bed', dps: 45 }); // his bed is a fire, not a floor
put('iron', -10, 12, -304.5, 18, 2, 10); put('stack', -10, 21, -304.5, 18, 2, 9, { climb: true });
put('stack', -26.5, 15.5, -304.5, 5, 6, 28.5, { climb: true });
put('stack', -27, 9, -270, 5, 5, 7, { climb: true }); put('stack', 7, 11, -271, 5, 5, 9, { climb: true });
burn(-26.5, 15.5, -304.5, 5, 6, 6, 1, 1, 0); burn(-27, 9, -270, 5, 5, 6, 1, 1, 3); burn(7, 11, -271, 5, 5, 6, 1, 1, 5.5); // a perch to drop from, not one to sit on
put('tomb', -27, 3.8, -262, 6, 3, 1.8); put('tomb', 6, 3.8, -262, 6, 3, 1.8); put('tomb', 6, 3.8, -301, 7, 3, 1.8);
for (const x of [-21.4, 1.4]) { put('plinth', x, 4, -298.4, 3.8, 3.8, 2); put('unseen', x, 10.5, -298.4, 2.6, 2.6, 6.5); }
k.go('run', -10, 2, -274); for (const next of ['second', 'third', 'quiet']) { k.go('fight', -10, 2, -281); k.wait(-10, 2, -281, next); } k.go('interact', -10, 2, -291);

// 6. "Unto the left hand then he turned his feet; we left the wall" (10.133-134). The blind lids: far ones burn, near ones go dark (10.100-104).
// There is no road out of the court until he has finished: then the first lid heaves up out of the fire.
k.go('run', -29, 2, -282);
k.ride(ride(-38.5, -14, -282, 6, 6, at(0, 16.5, 0), { id: 'road-left', mode: 'once', speed: 4, off: true }, 17), 1);
k.ride(ride(-49, 3.4, -285, 6, 5, at(0, -4.4, 0), { speed: 2.2, pause: 1.3 }), 0);
k.ride(ride(-58.5, 3.8, -282.5, 6, 5, at(0, -4.4, 0), { speed: 2.2, pause: 1.3, phase: 3.3 }), 0);
lid(-74, 3, -283, 14, 16); k.go('run', -74, 3, -280);

// 6a. The field he will not talk about: "Within here is the second Frederick, and the Cardinal, and of the rest I speak not"
// (10.119-120). Open ground, three stones, any order. Each stone read raises one lid of the road out.
// Its middle is the emperor's court, four metres down (see court.ts): fought in the pit, on the rim, and on the roofs above it.
for (const [x, z, w, d] of [[-74, -271, 44, 8], [-74, -245, 44, 8], [-91.5, -258, 9, 18], [-56.5, -258, 9, 18]]) put('court', x, PIT.rim, z, w, d, 17, { climb: true });
put('court', PIT.x, PIT.floor, PIT.z, PIT.w, PIT.d, 13);
for (const { id, c, yaw } of CRYPTS) { const long = Math.abs(Math.sin(yaw)) > 0.5; put('unseen', c.x, c.y + CHEST.h, c.z, long ? CHEST.l : CHEST.w, long ? CHEST.w : CHEST.l, CHEST.h, { id }); }
// Two ways up without climbing: fallen blocks, in opposite corners. They stand hard against the chests: a foe once hid in the crack.
for (const s of [-1, 1]) { put('grave', PIT.x + s * 12.2, 0.3, PIT.z + s * -4.9, 1.6, 2, 1.3); put('grave', PIT.x + s * 12.2, 1.6, PIT.z + s * -7.4, 1.6, 3.2, 2.6); }
// The roofs: a stand at each far corner, and to the east a walk from the one to the seer's stone.
put('stack', -93, 7.5, -244.2, 5, 5, 5, { climb: true }); put('stack', -93, 7.5, -271.5, 6, 6, 5, { climb: true }); put('stack', -55, 7.5, -271.5, 6, 6, 5, { climb: true });
put('lid', -57, 7.5, -257.2, 2.4, 22.6, 1.2); put('stack', -57, 6.3, -257.5, 1.8, 1.8, 3.6, { climb: true });
k.go('run', -74, 3, -269); k.go('fight', -74, -1, -259);
// Frederick, high. Fast road: up the face of his tower between two belts of fire. Slow road: the lid that rises beside it.
put('stack', -74, 27, -240, 10, 8, 41, { climb: true });
k.jet(zone(-74, 11, -245, 11, 3.6, 3), { rest: 1.8, warn: 0.8, on: 1.6, dps: 110 }); k.jet(zone(-74, 19, -245, 11, 3.6, 3), { rest: 1.8, warn: 0.8, on: 1.6, phase: 2.1, dps: 110 });
for (const [y, phase] of [[11, 0], [19, 2.1]]) for (const [x, z, w, d] of [[-79.6, -240, 1.2, 9], [-68.5, -240, 1, 9], [-74, -235.4, 12, 1.2]]) k.jet(zone(x, y, z, w, 3.6, d), { rest: 1.8, warn: 0.8, on: 1.6, phase, dps: 110 }); // and round the other three sides
ride(-65.6, 3.4, -238.4, 5, 5, at(0, 23.6, 0), { speed: 3.4, pause: 2 });
k.go('climb', -74, 3, -247.6); k.go('run', -74, 3, -246.4); put('plinth', -74, 29.4, -237.2, 3.4, 0.9, 2.4); k.go('climb', -74, 27, -241); k.go('interact', -74, 27, -240); k.go('run', -74, 27, -241); k.go('leap', -74, -1, -258); k.go('fight', -74, -1, -258); k.wait(-74, -1, -258, 'crown-out'); k.go('climb', -70, 3, -247.4);
// The nameless, far. "We see, like those who have imperfect sight, the things that distant are from us" (10.100-101).
// From the seer's stone the true lids burn. Come near and every lid is dark: look ahead, remember, and trust it.
put('stack', -59, 9, -243.5, 5, 5, 6, { climb: true }); k.go('run', -63.8, 3, -244); k.go('climb', -59, 9, -243.5); k.go('run', -57, 7.5, -250); k.go('fight', -57, 7.5, -259); k.go('run', -57, 7.5, -247.2); k.go('climb', -59, 9, -243.5); k.go('interact', -59, 9, -243.5);
const COL = [-62, -53.5, -45, -36.5], ROW = [-234, -225.5, -217, -208.5, -200], ROAD = [[1, 0], [1, 1], [2, 1], [2, 2], [3, 2], [3, 3], [2, 3], [2, 4]];
export const SIGHT: { id: string; x: number; z: number; top: number; sound: boolean }[] = [];
ROW.forEach((z, r) => COL.forEach((x, c) => {
  const sound = ROAD.some(([a, b]) => a === c && b === r) || c === 3 && r === 4, top = 3.2 + r * 0.1, s = put('lid', x, top, z, 4.4, 4.4, top - FIRE_Y + 1); MOVING.add(s.id); SIGHT.push({ id: s.id, x, z, top, sound }); if (!sound) s.lie = { delay: 0.05, back: 5 };
}));
k.go('run', -53.5, 3, -243.6, 1.6); for (const [c, r] of ROAD) k.go('run', COL[c], 3.2 + r * 0.1, ROW[r]);
// Off the road, one more true lid, and beyond it the man they all followed. Only the far sight shows it.
put('ash', -26, 3.8, -197, 9, 9, 18); put('tomb', -24, 5.2, -197, 2.4, 5, 1.4);
put('ash', -47, 3.6, -186, 22, 16, 18); k.go('run', -45, 3.6, -190); put('tomb', -47, 5.2, -183, 5, 2.4, 1.6); k.go('interact', -47, 3.6, -186.5);
// "Of the rest I speak not": the stone gives nothing back but a way home, over the whole field.
const HOME = ride(-60.5, 3.6, -186, 5, 5, [at(0, 3.5, 0), at(4.5, 3.5, -50)], { id: 'home', speed: 12, pause: 1, off: true }, 1.2);
k.ride(HOME, 2); k.go('run', -53.5, 3, -244); k.go('run', -66, 3, -246);
// The Cardinal, low. Down among the fires, from grave to grave, and home along the roofs on one kind breath.
put('tomb', -98.5, -1.5, -259, 5, 18, 12, { climb: true }); k.go('run', -87, 3, -246.6); k.go('run', -92, 3, -262); k.go('run', -98.5, -1.5, -262);
put('ash', -117, -6, -258, 32, 16, 8); k.sand(zone(-117, -6.1, -258, 32, 1.8, 16), { id: 'embers', dps: 26 });
// Two hops over nothing worse than the embers, then two more with fire between.
[[-105.5, -260], [-112.5, -256], [-119.5, -260], [-126.5, -256.5]].forEach(([x, z], i) => { put('grave', x, -4.6, z, 3.4, 3.4, 1.4); if (i > 1) k.jet(zone(x + 3.6, -3.6, z + (i > 2 ? -1.7 : 2), 1.6, 5, 8), { rest: 2, warn: 0.8, on: 1, phase: i, dps: 80 }); k.go('run', x, -4.6, z); });
put('ash', -140, -4.4, -258, 14, 14, 10); k.go('run', -136, -4.4, -258); k.go('fight', -140, -4.4, -258); put('iron', -147.6, 5, -258, 1.6, 14, 19); put('iron', -140, -1.6, -265.6, 14, 1.2, 12); put('tomb', -144.5, -2.8, -258, 2.4, 5, 1.6); k.go('interact', -142, -4.4, -258);
put('stack', -140, 13, -248.5, 6, 5, 27, { climb: true }); k.go('climb', -140, 13, -248.5);
lid(-129.5, 12.4, -248, 6, 5); k.go('run', -129.5, 12.4, -248); lid(-119, 11, -250, 6, 5); k.go('run', -119, 11, -250); lid(-108.5, 9, -253, 8, 7); k.go('run', -108.5, 9, -253);
breath(-101, 12, -254, 13, 14, 1, 0, 4.8, 2, 0, 12); k.go('gust', -92, 3, -255);
// The road out: three lids, one for each stone.
k.go('run', -89, 3, -263); k.go('run', -87.6, 3, -270); k.go('run', -74, 3, -272); k.go('run', -79, 3, -285);
const raise = (id: string, x: number, top: number, z: number, w: number, d: number) => ride(x, -14, z, w, d, at(0, top + 14, 0), { id, mode: 'once', speed: 8, off: true }, 17);
k.ride(raise('lid-frederick', -88, 3.8, -287, 6, 5), 1);
k.ride(raise('lid-nameless', -97.5, 4.6, -283, 7, 5), 1);
put('stack', -109, 14, -283, 6, 8, 28, { climb: true }); k.go('climb', -109, 14, -283);
// "With more than a thousand here I lie" (10.118): up the tower of the sects, across on the last kind breath, and down.
k.ride(raise('lid-cardinal', -111, 13.2, -293.5, 7, 8), 1);
put('stack', -111, 26, -305.5, 6, 5, 40, { climb: true }); k.go('climb', -111, 26, -305.5);
put('lid', -119.5, 25.4, -306, 7, 2.4, 1.4); k.go('run', -121, 25.4, -306);
lid(-138.5, 24.6, -306, 13, 13); breath(-127, 29, -306, 13, 12, -1, 0, 4.6, 2); k.go('gust', -134.5, 24.6, -306); k.go('fight', -138.5, 24.6, -306);
// The back of the tower: a lid adrift, two that burn turn about, and the last of the thousand.
k.go('run', -138.5, 24.6, -310.5); k.ride(ride(-138.5, 24.6, -315.5, 6, 6, at(0, 0, -18), { id: 'adrift', speed: 3.4, pause: 1.4, off: true }), 1);
lid(-138.5, 25, -343, 9, 9); k.go('run', -138.5, 25, -343);
lid(-127, 25.6, -344, 6, 7); burn(-126.2, 25.6, -344, 4.4, 7, 2.4, 0.8, 1.2, 0); k.go('run', -127, 25.6, -344);
lid(-116, 26.2, -341, 6, 7); burn(-115.2, 26.2, -341, 4.4, 7, 2.4, 0.8, 1.2, 1.4); k.go('run', -116, 26.2, -341);
lid(-100, 26, -343, 16, 15); k.go('run', -104, 26, -343); k.go('fight', -100, 26, -343); k.go('run', -99, 26, -337.5);
put('stack', -99, 38, -328, 6, 6, 52, { climb: true }); k.go('climb', -99, 38, -328);
put('lid', -99, 38, -318, 2.2, 14, 1.4); k.go('run', -99, 38, -317); k.go('leap', -115.5, 10, -283);
put('tomb', -118, 10, -283, 12, 9, 24, { climb: true });

// 7. The portal of the future closes (10.106-108): the tombs draw breath *in*. Leap in the lull, not on the wind.
// The first inward breath, like the first outward one, is learned over a pit that only bruises.
put('ash', -126.75, 1.4, -283, 7, 12, 14); put('tomb', -132, 9, -283, 5, 6, 23, { climb: true }); breath(-127, 13, -283, 9, 9, 1, 0, 3.2, 1.2); k.go('run', -132, 9, -283);
// The run again, and this time something is behind you: fire ahead at your own pace, the dark after you, and one cold place between them.
// One breath behind the first fire gives the upbeat: whoever crosses on it lands in the cold place.
breath(-138, 13, -283, 12, 9, -1, 0, BAR, 1.3, BAR - 0.6 * BEAT);
[[-145.2, 8.6, -283], [-153.1, 7.9, -284.4], [-161, 7.2, -283.4], [-168.9, 6.2, -281.2]].forEach(([x, top, z], i) => { lid(x, top, z, 5, 5.6); note(x - 0.3, top, z, 3.2, 5.6, i); k.go(i ? 'run' : 'gust', x, top, z); });
lid(-176, 5, -279, 5, 6); k.go('run', -176, 5, -279);
lid(-187.6, 3.5, -279, 8, 6); breath(-180.5, 8, -279, 9.5, 9, 1, 0, BAR, 1.2, BAR - 2); k.go('run', -187.6, 3.5, -279);
lid(-204.5, 2, -279, 21, 5); k.go('run', -196.5, 2, -279);
put('grave', -200, 3, -279, 0.8, 5, 1); k.go('run', -203.5, 2, -279); put('grave', -207, 3.1, -279, 1.2, 5, 1.1); k.go('run', -211, 2, -279);
// The last breath is the great lids falling shut behind you: one gust, outward again.
breath(-218, 6, -279, 15, 12, -1, 0, 4.4, 2.2); k.go('gust', -227, 1, -279);

// "When the portal of the future shall be closed" (10.108): the dark that comes along behind, putting out the tombs.
k.chase('portal', [at(-120, 10, -283), at(-132, 9, -283), at(-145.2, 8.6, -283), at(-153.1, 7.9, -284.4), at(-161, 7.2, -283.4), at(-168.9, 6.2, -281.2), at(-176, 5, -279), at(-212, 2, -279)], { kind: 'wall', speed: 6.6, lead: 15, width: 40 });

// 8. "Upon the margin of a lofty bank which great rocks broken in a circle made" (11.1-2).
put('crag', -236, 1, -279, 23, 28, 18, { climb: true });
put('tomb', -235, 4.2, -270, 7, 3.4, 3.2);
k.go('interact', -235, 1, -273.5); k.go('run', -245, 1, -280);
put('crag', -252.5, -3, -281, 10, 14, 14, { climb: true }); k.go('run', -252.5, -3, -281);
put('crag', -261, -6.5, -277, 8, 12, 12, { climb: true }); k.go('run', -261, -6.5, -277);
put('crag', -269, -9.5, -280, 9, 12, 10, { climb: true }); k.go('interact', -270.5, -9.5, -280);

for (const kind of ['city', 'court', 'field', 'fire', 'breath', 'farinata', 'mourners', 'abyss', 'horizon', 'ruins', 'words', 'lids', 'portal', 'sight']) k.prop('heresy.' + kind, 0, 0, 0);

export const PLAN = k;
export const BREATHS = winds;
/** Where the great things stand, for scenes and props. */
export const FARINATA = at(-10, 6.6, -299), ANASTASIUS = at(-235, 4.2, -270);
