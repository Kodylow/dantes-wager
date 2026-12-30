import type { Mood, Solid, Trigger, V3 } from '../sim/types.ts';
import type { GuardianSpec } from '../sim/guardians/types.ts';
import { at, Kit, level, zone } from './kit.ts';
import { World } from '../sim/world.ts';
import { ARM, armAt, CENTRE, CHASM, HAUNCH_Z, TOMB, tombR, trunk } from './dis/shape.ts';
import { HERE } from './springs.ts';

/** Canto 34. No enemies: Lucifer is the ground. He is crossed, climbed down, and at his hip down becomes up.
 *
 *  Every solid is hidden here and drawn by src/render/props/dis, because the visible world has to turn over around fixed collision.
 *  Solid ids say how: `a:` belongs to the world before the centre, `b:` to the world after it; then the matter; then a number.
 *   `c:` belongs to both. `a` and `b` never overlap where the player can reach both. */
const k = new Kit(); let n = 0;
type Side = 'a' | 'b' | 'c'; type Matter = 'ice' | 'fell' | 'rock' | 'hide' | 'void' | 'sand';
const UNDERFOOT: Record<Matter, string> = { ice: 'ice', fell: 'earth', rock: 'rock', hide: 'flesh', void: 'rock', sand: 'sand' };
const put = (side: Side, m: Matter, x: number, top: number, z: number, w: number, d: number, h: number, o: { climb?: boolean; yaw?: number } = {}) => Object.assign(k.slab(x, top, z, w, d, h, { ...o, skin: UNDERFOOT[m], id: `${side}:${m}:${n++}` }), { hidden: true });
/** Ground near the centre: the same half turn that carries the world over carries each piece onto its twin, so what is seen is what is solid both before and after. */
const twin: typeof put = (_, m, x, top, z, w, d, h, o = {}) => { put('c', m, -x, 2 * CENTRE - top + h, z, w, d, h, { ...o, yaw: -(o.yaw ?? 0) }); return put('c', m, x, top, z, w, d, h, o); };
/** Ground that is not there until he has turned round, so that it cannot catch anyone on the way down. */
const later: string[] = [], unborn: typeof put = (...a) => { const s = Object.assign(put(...a), { off: true }); later.push(s.id); return s; };
const triggers: Trigger[] = [];
const save = (id: string, x: number, y: number, z: number, w: number, h: number, d: number, hint?: string, objective?: string) => triggers.push({ id, zone: zone(x, y, z, w, h, d), actions: [{ do: 'checkpoint' }, ...(hint ? [{ do: 'hint' as const, text: hint }] : []), ...(objective ? [{ do: 'objective' as const, text: objective }] : [])] });
const scene = (id: string, x: number, y: number, z: number, w: number, h: number, d: number, objective?: string) => triggers.push({ id: `t-${id}`, zone: zone(x, y, z, w, h, d), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id }, ...(objective ? [{ do: 'objective' as const, text: objective }] : [])] });

/** A fin of ice to stand behind: "I drew myself behind / My Guide, because there was no other shelter" (34.8-9). The route waits in its lee. */
const fin = (x: number, y: number, z: number, w = 5, h = 3.1, wait = true) => { put('a', 'ice', x, y + h, z, w, 1.3, h + 1, { climb: true, yaw: ((n % 5) - 2) * 0.05 }); if (wait) k.go('run', x + (n % 2 ? 0.6 : -0.6), y, z + 2.2); };

// ---- 1. The mill in the fog: a plain of ice, and the wind that comes in threes ------------------------------------------
// The sword does not come with him: there is nothing here to strike.
triggers.push({ id: 'begin', actions: [{ do: 'verb', verb: 'attack', on: false }, { do: 'cutscene', id: 'dis-mill' }, { do: 'objective', text: 'Go toward the thing that turns in the fog' }] });
/** The near shore of the lake, the floor of the rift, and the wall that turns the wind. */
export const SHORE = 392, RIFT = -11, WALL = { x: 30, z: 205, top: 9 };
const plain = (z0: number, z1: number) => put('a', 'ice', 0, 0, (z0 + z1) / 2, 84, Math.abs(z1 - z0), 26);
/** "Then, on account of the wind, I drew myself / Behind my Guide, because there was no other shelter" (34.8-9). On the bare ice the only lee is his. He goes on to the next post when the last is passed. */
export const POSTS: { id: string; x: number; z: number }[] = [];
const guide = (x: number, z: number) => { const s = put('a', 'void', x, 1.95, z, 1.9, 0.6, 2); POSTS.push({ id: s.id, x, z }); triggers.push({ id: `past-${POSTS.length}`, zone: zone(0, 1, z - 10, 84, 6, 6), actions: [{ do: 'switch', id: s.id, on: false }] }); k.go('run', x, 0, z + 2); k.go('run', x + 1.7, 0, z + 0.4); };
plain(SHORE, 300); guide(3, 366); guide(-1, 334); k.go('run', 1, 0, 322); fin(3, 0, 318); k.go('run', -2, 0, 316);
put('a', 'ice', -17, 3.4, 312, 9, 5, 5, { climb: true, yaw: 0.4 }); put('a', 'ice', 19, 5, 318, 8, 7, 7, { climb: true, yaw: -0.3 });
triggers.push({ id: 'teach', zone: zone(0, 1, 372, 84, 6, 10), actions: [{ do: 'hint', text: 'His wings make the wind. There is no shelter here but your guide.' }] });
triggers.push({ id: 'lift', zone: zone(0, 1, 350, 84, 6, 8), actions: [{ do: 'hint', text: 'Or make your own. Hold {hand} to lift ice from the lake till it is heavy, set it down with {parry}, and stand behind it' }] });
fin(-4, 0, 305); save('cp-near', 0, 1, 309, 84, 6, 5); guide(-0.4, 301.9);
plain(295.6, 262); k.go('run', 0, 0, 292); fin(3, 0, 289.4); k.go('run', 0, 0, 287.4);                                                   // first crevasse: 4.4 m, in the lull
put('a', 'ice', 0, 2.1, 283, 34, 4, 4); k.go('run', 0, 2.1, 283); k.go('run', -4, 0, 276);   // a pressure ridge to mantle
put('a', 'ice', -4, 1, 270, 12, 0.9, 1.2, { yaw: 0.1 }); put('a', 'ice', 15, 4, 272, 9, 6, 6, { climb: true, yaw: 0.6 }); fin(-15, 0, 266.6); k.go('run', -19, 0, 264);

// The rift: too wide to leap, so the way is down into it, out of the wind and in among them. The one quiet place on the lake.
put('a', 'ice', 0, RIFT, 254.5, 84, 15, 9); for (const x of [-40.5, 40.5]) put('a', 'ice', x, 8, 254.5, 4, 17, 24);
for (const [x, y, z, w, d] of [[-20, -4.4, 259.4, 6, 5], [-26.6, -8.8, 257.6, 5, 5]]) { put('a', 'ice', x, y, z, w, d, 12); k.go('run', x, y, z); }
save('cp-rift', -21, RIFT + 1, 254.5, 6, 5, 15, undefined, 'Find the way up, on the far side'); k.go('run', -21.4, RIFT, 253);
for (const [x, z, h] of [[-13, 257, 6], [-2, 251.6, 7], [20, 257, 4.6]]) put('a', 'ice', x, RIFT + h, z, 2.6, 10.4, h + 1);   // curtains of ice, by turns from either wall
k.go('run', -13, RIFT, 249.4); k.go('run', -7.4, RIFT, 254); k.go('run', -2, RIFT, 259.4);
put('a', 'ice', 9, RIFT + 4.6, 254.5, 3, 15, 6, { climb: true }); k.go('climb', 9, RIFT + 4.6, 254.6); k.go('run', 14, RIFT, 253);   // one that shuts the rift from wall to wall
k.go('run', 20, RIFT, 249.4); k.go('run', 22.9, RIFT, 254); k.go('run', 29, RIFT, 258.6);
put('a', 'ice', 35, RIFT + 4.4, 251, 7, 7, 6, { climb: true }); k.go('climb', 35, RIFT + 4.4, 252); put('a', 'ice', 28, RIFT + 7.6, 251, 6, 7, 10, { climb: true }); k.go('climb', 28, RIFT + 7.6, 251); put('a', 'ice', 20.6, -0.2, 247.8, 9, 3.4, 3.1, { climb: true }); k.go('climb', 21.4, -0.2, 247.4);
put('a', 'void', 0, -0.02, 261.6, 84, 0.8, 11.5, { climb: true });   // whoever turns back can climb out the way he came
// Secret: behind the last curtain at the shut end, one of them kept a hand free.
put('a', 'ice', -31.4, RIFT + 5.4, 254.5, 2.4, 15, 7, { climb: true }); triggers.push({ id: 'brink', zone: zone(0, 1, 264.5, 84, 5, 5), actions: [{ do: 'objective', text: 'Go down into the rift, out of the wind' }] }); scene('dis-hand', -36, RIFT + 1, 254.5, 5, 4, 14);

plain(247, 240); save('cp-floes', 0, 3, 242.6, 84, 10, 5, undefined, 'Go toward the thing that turns in the fog'); fin(20.8, 0, 243.4, 8); k.go('run', 15.4, 0, 245.2); k.go('run', 15, 0, 243);
for (const [x, w, h] of [[9, 15.6, 1.5], [-6, 13, 1.7], [-20, 14, 1.4], [-34, 13, 1.8]]) put('a', 'ice', x, h, 246.5, w, 0.9, h + 1);   // rubble along the brink, or his wind would sweep everyone back down
fin(-2, 0, 243); k.go('run', -5, 0, 241.6);
// The bold road: behind the great wall his wind turns back on itself. What drove you off now carries you on, over a gap no leap can cross.
put('a', 'ice', 31, 5, 242.4, 9, 5, 7, { climb: true }); put('a', 'ice', 31, 7.4, 245.5, 9, 1.2, 9, { climb: true }); put('a', 'ice', WALL.x, 0, WALL.z + 13.5, 13, 10, 24, { climb: true }); put('a', 'ice', WALL.x, WALL.top, WALL.z, 14, 7, 34, { climb: true });
put('a', 'ice', 27, 10, 193.4, 5, 5.6, 14, { climb: true });
triggers.push({ id: 'eddy', zone: zone(31, 6.5, 242.4, 9, 4, 5), actions: [{ do: 'hint', text: 'Behind the wall his wind turns back. Leap as it rises.' }] });
for (const [x, y, z, w, d] of [[-7, 0.5, 232.6, 6, 6], [-1, -0.6, 223.4, 6, 5.4], [6, 0.7, 214.4, 6, 5.6]]) { put('a', 'ice', x, y, z, w, d, 24, { climb: true }); k.go('run', x === -7 ? -8.4 : x, y, z); }
put('a', 'ice', -8.6, 2.6, 230.5, 2.6, 1.1, 4, { climb: true });
put('a', 'ice', 1, 2.4, 221.6, 1.8, 1.2, 4, { climb: true });
plain(207.4, 37); k.go('run', 5, 0, 206); fin(4, 0, 203.4); k.go('run', 7.6, 0, 203);
put('a', 'void', 0, -22, 252, 84, 100, 3);   // the crevasses have a floor, and it is not kind
for (const x of [-45, 45]) put('a', 'ice', x, 9, 216, 7, 360, 12); put('a', 'ice', 0, 9, SHORE + 3, 90, 6, 12);   // pressure ridges shut in the plain
// The lake goes on past the ridges and past the arm: whoever jumps down there can walk, and climb back.
// On the right the ice stops sooner, because the tomb stands in that part of the dark.
for (const [x0, x1, wall] of [[-132, -42, -136], [42, 94, 96]]) { put('a', 'void', (x0 + x1) / 2, -0.1, 218, x1 - x0, 362, 6); put('a', 'void', (x0 + x1) / 2 + Math.sign(x0) * 9, -0.1, -40, x1 - x0 - 18, 154, 6); put('a', 'void', wall, 30, 140, 4, 520, 34); }
// Whoever leaps over a ridge can climb back; on this side nothing gives a hold.
for (const x of [-48.9, 48.9]) put('a', 'void', x, 8.9, 216, 1, 360, 10, { climb: true });
// His other arm goes down through the ice there, and its hand has broken out again.
put('a', 'void', 67, 9, 92, 16, 22, 12); put('a', 'void', 72, 16, 22, 26, 44, 20, { yaw: 0.6 });
// The crest, where the fog opens. Heaped ice joins it to the ridges on either hand, so that nobody goes by without seeing him.
put('a', 'ice', -25.4, 9, 195.5, 33, 6, 11); put('a', 'ice', 18, 8, 199, 10.4, 4, 10); put('a', 'ice', 39.6, 8, 203.4, 5.4, 5, 10);
put('a', 'ice', 2, 5.5, 196, 22, 8, 7, { climb: true }); k.go('climb', 4, 5.5, 197.5);
put('a', 'ice', -4, 12, 188.5, 26, 7, 14, { climb: true }); k.go('climb', 0, 12, 189); k.go('run', -6, 12, 188);
scene('dis-behold', 0, 11, 188.5, 104, 25, 7.4, 'Climb his arm. It is the only road');
// Secret: the spire of straws. Three hard leaps and two climbs to the souls no one names.
put('a', 'ice', 15.4, 12.6, 187, 4, 4, 14, { climb: true }); put('a', 'ice', 23.6, 13.4, 184, 3.4, 3.4, 15, { climb: true }); put('a', 'ice', 31, 21, 180, 5, 5, 23, { climb: true }); put('a', 'ice', 34, 30, 172.5, 7, 7, 32, { climb: true });
triggers.push({ id: 't-dis-straws', zone: zone(34, 31, 172.5, 8, 4, 8), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'dis-straws' }] });
put('a', 'ice', -14, 7.5, 181.5, 11, 6, 9, { climb: true }); k.go('run', -14, 7.5, 181.5); put('a', 'ice', -18, 3.4, 175.8, 9, 5, 4, { climb: true }); k.go('run', -18, 3.4, 175.6);

// ---- 2. The arm: "better with a giant I compare / Than do the giants with those arms of his" (34.30-31) ------------------
for (const [x, z, y, yaw] of [[-21, 171, 3, 0.2], [-27.5, 175, 3.6, 0], [-34, 174.5, 3.4, -0.1], [-40, 170, 3, -0.3]]) put('a', 'hide', x, y, z, 4.6, 14, 6, { climb: true, yaw });
k.go('run', -27, 3.6, 174);
const strip = (u0: number, u1: number, wide = 0.86) => { const a = armAt(u0), b = armAt(u1), dx = b.p.x - a.p.x, dz = b.p.z - a.p.z; put('a', 'hide', (a.p.x + b.p.x) / 2, Math.max(a.p.y, b.p.y), (a.p.z + b.p.z) / 2, (a.w + b.w) * wide, Math.hypot(dx, dz) + 0.35, 20, { yaw: Math.atan2(dx, dz), climb: true }); };
/** Length-true walk down the arm, leaving `rents`: places where the flesh has split and the wind blows through. */
export const rents: [number, number][] = [[0.2, 0.235], [0.335, 0.375]];
let total = 0; const acc = [0]; for (let i = 1; i <= 400; i++) { const a = armAt((i - 1) / 400).p, b = armAt(i / 400).p; total += Math.hypot(a.x - b.x, a.z - b.z); acc.push(total); }
export const armU = (f: number) => { const L = f * total; let i = 0; while (i < 399 && acc[i + 1] < L) i++; return (i + (L - acc[i]) / Math.max(1e-6, acc[i + 1] - acc[i])) / 400; };
for (let f = 0; f < 0.9999;) { const u = armU(f), rise = Math.abs(armAt(Math.min(1, u + 0.02)).p.y - armAt(u).p.y) / Math.max(0.5, hyp(armAt(u).p, armAt(Math.min(1, u + 0.02)).p)); const step = Math.min(3, 0.36 / Math.max(0.05, rise)) / total, g = Math.min(1, f + step); if (!rents.some(([a, b]) => g > a && f < b)) strip(u, armU(g)); f = g; }
function hyp(a: V3, b: V3) { return Math.hypot(a.x - b.x, a.z - b.z); }
const floorAt = (p: V3) => new World(k.solids).ground(p.x, p.z, p.y + 1)?.y ?? p.y;
const arm = (mode: 'run' | 'climb', f: number, r?: number) => { const p = armAt(armU(f)).p; k.go(mode, p.x, floorAt(p), p.z, r ?? 1.6); };
{ const h = ARM[0].p; k.go('climb', h.x, floorAt({ ...h, z: h.z - 2 }), h.z - 2); }
for (const f of [0.115, 0.15, 0.18, 0.25, 0.272, 0.325, 0.4, 0.427, 0.5, 0.547, 0.62, 0.667, 0.74, 0.787, 0.85, 0.887, 0.96]) arm('run', f);
/** What lies across the arm, to vault without breaking stride or to crouch behind when the wings open: rolls of matted hide, and ice that his wind has driven up it and broken there. No two alike. How far up the arm; how much of its breadth and which way it is moved off the crest; how thick, how high, how askew. */
const LEE: [number, 'fell' | 'ice', number, number, number, number, number][] = [[0.13, 'fell', 0.96, -0.6, 1.5, 1.12, 0.3], [0.285, 'ice', 0.78, 1.4, 2, 1.3, -0.34], [0.44, 'fell', 1.02, 0.3, 2.3, 1.2, -0.2], [0.56, 'ice', 0.7, -1.6, 1.8, 1.25, 0.42], [0.68, 'fell', 0.84, 1.1, 1.4, 1.1, 0.24], [0.8, 'ice', 0.92, 0, 2.2, 1.35, -0.12], [0.9, 'fell', 0.9, -1, 1.9, 1.15, -0.36]];
/** The ice among them, which is drawn apart from him. */
export const BROKEN: string[] = [];
for (const [f, m, wide, aside, d, h, skew] of LEE) { const u = armU(f), a = armAt(u), b = armAt(u + 0.01), yaw = Math.atan2(b.p.x - a.p.x, b.p.z - a.p.z), s = put('a', m, a.p.x + Math.cos(yaw) * aside, a.p.y + h, a.p.z - Math.sin(yaw) * aside, a.w * 1.05 * wide, d, h + 0.55, { yaw: yaw + skew }); if (m === 'ice') BROKEN.push(s.id); }
{ const a = armAt(armU(0.05)).p, b = armAt(armU(0.6)).p; save('cp-hand', a.x, a.y + 1, a.z, 14, 5, 10, 'He does not know you are here. He only labours.'); save('cp-elbow', b.x, b.y + 1, b.z, 20, 6, 8); }
put('a', 'hide', -50, 40, -1, 27, 20, 14, { climb: true }); k.go('run', -50, 40, 7);
scene('dis-mouths', -50, 42, 5, 26, 6, 12, 'Leap when the wings stand open');

// ---- 3. "From fell to fell descended downward then / Between the thick hair and the frozen crust" (34.74-75) -------------
// Some of the ledges lift and settle with his breath.
for (let y = 38; y > CENTRE + 2; y -= 8) { const { a, b } = trunk(y - 4); twin('c', 'void', 0, y, 0, a * 1.86, b * 1.2, 8); twin('c', 'void', 0, y, 0, a * 1.36, b * 1.82, 8); }
{ const { a, b } = trunk(CENTRE); put('c', 'void', 0, CENTRE + 4, 0, a * 1.86, b * 1.2, 8); put('c', 'void', 0, CENTRE + 4, 0, a * 1.36, b * 1.82, 8); }   // his middle, whole
const crust = (() => { const { a, b } = trunk(-4); return [put('a', 'void', -a - 16.7, 0, 4, 8, 66, 40), put('a', 'void', -22, 0, b + 16.9, 60, 8, 40)]; })();   // the frozen crust
/** A tuft of matted hair to stand on, `out` metres proud of the trunk, facing left (-X) or front (+Z). */
const tuft = (face: 'left' | 'front', along: number, y: number, w = 5, out = 4, h = 3, make = put) => { const { a, b } = trunk(y); return face === 'left' ? make('a', 'fell', -a - out / 2 + 1.6, y, along, out + 3, w, h, { climb: true })   : make('a', 'fell', along, y, b + out / 2 - 1.6, w, out + 3, h, { climb: true }); };
const on = (s: { c: V3; h: V3 }, r?: number, mode: 'run' | 'leap' = 'run') => k.go(mode, s.c.x, s.c.y + s.h.y, s.c.z, r ?? 1.2);
k.go('run', -58, 40, 6);
// Straight below his shoulder the lake comes up to his side. Ice has shut in a small bay there: what he leaps into can be seen from the brink, and nobody who fell off the arm walks in. From its lip the way goes on down, where the hair has kept the crust off him.
const BAY = { x: -71, z: 6, lip: 10 };
/** The walls of the bay, which are drawn without a gap, since there is no way through. */
export const BAY_WALLS = [put('a', 'ice', -81.5, 10, 10, 5, 40, 10.4), put('a', 'ice', -68.5, 9.6, -8.6, 29, 5, 10), put('a', 'ice', -69, 10.4, 28.6, 29, 5, 10.8), put('a', 'ice', -58.6, 2.6, -0.4, 3.4, 11, 3, { yaw: 0.05 }), put('a', 'ice', -58.4, 3, 20.6, 3.4, 11, 3.4, { yaw: -0.06 })].map(q => q.id);
k.go('leap', BAY.x, 0, BAY.z, 1.6); k.go('run', -58, 0, BAY.lip);
triggers.push({ id: 't-dis-lip', zone: zone(-60, 1, BAY.lip, 6, 4, 9), actions: [{ do: 'hint', text: 'Down, “Between the thick hair and the frozen crust.” (34.75)' }] });
{ const s = tuft('left', 10, -14, 9, 6, 4); on(s, 1.4, 'leap'); save('cp-fell', s.c.x, -13, 10, 9, 5, 9, 'Down, from fell to fell.', 'Go down between the hair and the ice'); }
/** A ledge that rides his breath: down, a rest, up, a rest. The bot boards it and waits for it to settle. */
const breath = (q: Solid, rise: number, phase: number) => { k.ride(k.mover(q, [at(0, 0, 0), at(0, -rise, 0)], { speed: 0.9, pause: 1.3, phase }), 0, 1.3); };
const corner = (y: number) => put('a', 'fell', -37, y, 26, 7, 7, 3.2, { climb: true }), shelfOfIce = (x: number, y: number, z: number, w = 5, d = 5) => put('a', 'ice', x, y, z, w, d, 2.8, { climb: true });
// Round the corner of him, across the front, and back beneath the way he came.
on(tuft('left', 17.4, -14.9, 4.6)); on(corner(-15.8)); on(tuft('front', -28, -16.4, 5)); breath(tuft('front', -20.4, -17.6, 5), 1.5, 0); on(shelfOfIce(-13.4, -17.9, 35.4, 4.6, 4)); on(tuft('front', -9.4, -18.8, 5, 4, 1.4));
save('cp-breast', -9.4, -17.8, 28, 7, 5, 9, 'The hair lifts and settles. He is breathing.');
on(shelfOfIce(-8, -23, 35)); on(tuft('front', -15, -25.4, 5)); breath(tuft('front', -22.4, -26.6, 5), 1.5, 1.4); on(tuft('front', -29.4, -27.6, 5)); on(corner(-28.6));
on(tuft('left', 17.4, -29.4, 4.6)); breath(tuft('left', 10, -30.4, 4.6), 1.5, 2.2); save('cp-under', -44, -28.8, 17.4, 9, 5, 6);
on(tuft('left', 2.8, -31, 4.4, 6.4)); on(shelfOfIce(-49.6, -32.2, -3.4)); on(tuft('left', -12, -33.4, 4.6)); breath(tuft('left', -5.4, -36, 4.6), 1.4, 0.6); on(shelfOfIce(-49.5, -37.6, 1));
{ const s = tuft('left', 8.5, -40.4, 7, 5, 4); on(s); save('cp-crust', s.c.x, -39, 8.5, 9, 5, 8, 'The crust ends. Under it there is nothing at all.'); k.go('run', s.c.x - 2, -40.4, 9.6); }
const deep = tuft('left', 18, -73.5, 8, 7, 4); on(deep, 1.4, 'leap'); save('cp-deep', deep.c.x, -72.5, 18, 10, 5, 9);
{ const s = twin('c', 'fell', -35, -77, 26, 5.4, 6, 4, { climb: true }); on(s); }
for (const [x, y] of [[-28, -79.4], [-21.2, -80.6], [-14, -81.6]]) on(tuft('front', x, y, 4.8, 4, 2.4, twin));

// ---- 4. The centre: "where the thigh revolves / Exactly on the thickness of the haunch" (34.76-77) ------------------------
// The shelf is a half metre above the centre and a half metre below it, so the half turn leaves it exactly where it was.
const FACE = CENTRE + 0.5;
put('c', 'fell', 0, FACE, HAUNCH_Z + 1, 12, 7.4, 1, { climb: true }); k.go('run', -3, FACE, HAUNCH_Z + 2);
save('cp-haunch', 0, FACE + 1, HAUNCH_Z + 1, 12, 5, 9, '“Keep fast thy hold, for by such stairs as these” (34.82)', 'There is no further down');
const SHELF = zone(0, FACE + 1, HAUNCH_Z + 1.6, 8, 3, 6); k.go('run', 0, FACE, HAUNCH_Z + 2, 1.2);
// Matted hair hangs across the way on until he has turned: there is no leaping past the centre.
put('b', 'void', 6.7, FACE + 11, HAUNCH_Z - 7, 1.2, 40, 31).id = 'bar';
const turned: Trigger = { id: 'turned', after: 'lucifer.turned', actions: [{ do: 'switch', id: 'bar', on: false }, { do: 'checkpoint' }, { do: 'cutscene', id: 'dis-turn' }, { do: 'objective', text: 'Climb while you weigh so little' }] };
triggers.push(turned);

// ---- 5. Up the thigh, through "the opening of a rock" (34.85) ------------------------------------------------------------
for (const [x, y] of [[9.6, 0.7], [16.6, 1.2], [23.6, 0.8]]) { twin('c', 'fell', x, FACE + y, HAUNCH_Z + 1.5, 4.6, 6, 2.4, { climb: true }); k.go('run', x, FACE + y, HAUNCH_Z + 1.8); }
const thigh = (x: number, top: number, h: number, w = 5) => { twin('c', 'fell', x, top, HAUNCH_Z - 0.4, w, 5, h, { climb: true }); };
// The slow road, a hand at a time up the thigh.
twin('c', 'fell', 30.4, FACE + 1.6, HAUNCH_Z + 1.4, 5, 6.4, 3, { climb: true });
thigh(30.4, FACE + 10, 9);
thigh(23.4, FACE + 10.6, 3); twin('c', 'fell', 17, FACE + 11.2, HAUNCH_Z + 1, 4.6, 6.4, 3, { climb: true });
thigh(17, FACE + 20, 9.4); save('cp-hands', 17, FACE + 21, HAUNCH_Z, 5, 4, 5);
thigh(23.6, FACE + 20.8, 3); twin('c', 'fell', 30, FACE + 21.4, HAUNCH_Z + 1, 4.8, 6.4, 3, { climb: true });
thigh(30, FACE + 31, 10);
/** Weight. "The point to which things heavy draw from every side" (34.110-111): there is almost none at the centre, and it comes back with every metre climbed.
 *  Shown on the steps of the haunch, used on the stones that hang in the hollow, and gone by the time the rock closes in: the leap that was easy below is out of reach above, and hands must do it. */
export const WEIGHT: [y: number, g: number][] = [[-76, 0.3], [-67, 0.42], [-58, 0.6], [-50, 0.8]];
WEIGHT.forEach(([y, g], i) => { const y0 = i ? WEIGHT[i - 1][0] : CENTRE - 60; later.push(k.gravity(zone(-20, (y + y0) / 2, 10, 160, y - y0, 200), g, { id: `weight-${i}`, off: true }).id); });
// The quick road: rock that fell to the middle of the earth and has nowhere further to fall. Two of the stones still rise and sink, looking for the place.
const hung = (x: number, y: number, z: number, w = 6, d = 6, h = 3.4) => { const s = unborn('b', 'rock', x, y, z, w, d, h, { climb: true }); return s; };
k.go('run', 30.4, FACE + 1.6, HAUNCH_Z + 3);
on(hung(38.4, -79.6, 42)); { const q = hung(33.4, -76.2, 51.8, 6.4, 6.4); breath(q, 2.7, 0); } on(hung(20.4, -74.4, 59)); save('cp-hung', 20.4, -73.4, 59, 6, 5, 6, 'Weight is coming back.');
on(hung(24, -72.6, 72)); on(hung(37, -70.6, 73, 5, 5)); { const q = hung(42.4, -67.8, 65.8, 5.4, 5.4); breath(q, 2.2, 1.2); } on(hung(46.4, -66.2, 52, 5, 5));
// Off the road, a long leap out: what the stones are, and what they fled from. Only those who trust the lightness hear it.
hung(27, -68.4, 85, 7, 6); triggers.push({ id: 't-dis-fall', zone: zone(27, -67.4, 85, 7, 4, 6), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'dis-fall' }] });
{ hung(43, -57.4, 41, 6, 5, 12); k.go('climb', 43, -57.4, 41); save('cp-thigh', 43, -56.4, 41, 6, 4, 5); }
on(hung(40, -56.4, 32.4, 4.6, 4.6)); k.go('climb', 30, FACE + 31, HAUNCH_Z - 0.2);
// The rock closes round the thigh. Leap away from him, for the first time, onto stone.
const FLOOR = TOMB.foot;
put('b', 'rock', 30, FLOOR, 41, 22, 11, 12, { climb: true }); k.go('climb', 30, FLOOR, 38.5); k.go('run', 31, FLOOR, 43);
scene('dis-legs', 28, FLOOR + 1, 51.2, 60, 7, 30, 'Follow the sound of water'); triggers.at(-1)!.after = 'turned';

// The whole floor of the cave is ground, with the hole he comes up through left open, and its walls are walls.
// None of it exists until the world has turned: before that, this height is where he descends between the hair and the ice.
// Behind him the floor is gone, from x -30 to 20: see CHASM.
unborn('b', 'void', 71, FLOOR - 2, 0, 50, 164, 4); unborn('b', 'void', -25, FLOOR - 2, 59, 142, 46, 4); unborn('b', 'void', -71, FLOOR - 2, 0, 50, 74, 4); unborn('b', 'void', (-96 + CHASM[0]) / 2, FLOOR - 2, -59, CHASM[0] + 96, 46, 4); unborn('b', 'void', (46 + CHASM[1]) / 2, FLOOR - 2, -59, 46 - CHASM[1], 46, 4);
for (let i = 0; i < 24; i++) { const a = (i + 0.5) / 24 * Math.PI * 2, x = 15 + Math.cos(a) * 81, z = Math.sin(a) * 81; if (Math.hypot(x - 79, z - 48) > 14) unborn('b', 'void', x, FLOOR + 14, z, 6, 22, 18, { yaw: -a }); }
for (const e of [-1, 1]) unborn('b', 'void', 89, FLOOR + 14, 48 + e * 11.5, 28, 5, 18);

// ---- 6. "Not any palace corridor ... with floor uneven and unease of light" (34.97-99) -----------------------------------
// "Which not by sight is known, but by the sound / Of a small rivulet" (34.129-130). The water is heard to the east, beyond a fall of rock he cannot climb. The way there is the long one, round behind the legs.
for (const [x, z, w, d, h, yaw] of [[48, 70, 7, 26, 9, 0.1], [47, 48, 6, 22, 5.2, -0.12], [48.5, 27, 7, 24, 7, 0.08], [49, 5, 6, 24, 6, -0.06], [48.6, -18, 7, 26, 8, 0.1], [49, -34, 6, 9, 5, 0]]) put('b', 'rock', x, FLOOR + h, z, w, d, h + 6, { yaw });
/** A spine of rock across the way, with a foot to spring from, and a drop beyond it broken by a step. */
const spine = (x: number, z: number, along: number, h: number, d: number, dir: number, walk = true) => { const c = Math.cos(along), sn = -Math.sin(along), go = (o: number) => [x + c * o * dir, z + sn * o * dir] as const, [fx, fz] = go(-4.6), [bx, bz] = go(4.6), [nx, nz] = go(8);
  put('b', 'rock', x, FLOOR - 2 + h, z, 5, d, h + 4, { climb: true, yaw: along }); put('b', 'rock', fx, FLOOR - 1.2, fz, 4.6, 8, 4, { climb: true, yaw: along }); put('b', 'rock', bx, FLOOR - 2 + h * 0.5, bz, 4.6, 7, h, { climb: true, yaw: along });
  if (walk) { k.go('run', fx, FLOOR - 1.2, fz); k.go('climb', x, FLOOR - 2 + h, z); k.go('run', bx, FLOOR - 2 + h * 0.5, bz); k.go('run', nx, FLOOR - 2, nz); } };
// Two roads round the knee: slow and safe over two spines, or quick along the broken rim, over the hole he came up through.
spine(4, 58, 0, 5, 46, -1, false); spine(-38, 47, -0.8, 7.5, 34, -1, false); k.go('run', 18, FLOOR - 2, 41);
for (const [x, y, z, w] of [[11.4, -1.4, 33, 4.6], [4.2, -0.6, 30.8, 4], [-3.4, -1.8, 32.6, 4.4], [-11, -0.4, 31, 4], [-18.6, -1.3, 33, 4.4], [-25.6, 0.2, 31, 4], [-32.4, -1, 30.4, 4.2], [-39.6, -1.5, 27.4, 4.6]]) { put('b', 'rock', x, FLOOR + y, z, w, w, 9, { climb: true, yaw: x * 0.07 }); k.go('run', x, FLOOR + y, z, 1.2); }
save('cp-knee', -53, FLOOR, 26, 12, 6, 14, 'Listen. Water is falling, somewhere past his legs.'); k.go('run', -49, FLOOR - 2, 23);
k.go('run', -55, FLOOR - 2, 16); spine(-55.5, 0, Math.PI / 2, 6.4, 24, 1); k.go('run', -54, FLOOR - 2, -20); k.go('run', -46, FLOOR - 2, -42); k.go('run', CHASM[0] - 3, FLOOR - 2, -52); save('cp-chasm', CHASM[0] - 3, FLOOR - 1, -52, 8, 6, 30);
// The floor has fallen in behind him: stacks of what is left of it.
for (const [x, y, z, w, d] of [[-25.4, -1.6, -53, 4.6, 5], [-17.4, -0.6, -49, 4.8, 4.6], [-9.2, -1.8, -53.5, 4.6, 5], [-3, 4.4, -58, 5, 6], [5, 3.2, -54, 4.8, 4.8], [13, 1, -50, 4.6, 5]]) { put('b', 'rock', x, FLOOR + y, z, w, d, 30, { climb: true, yaw: (x % 5) * 0.05 }); k.go(y > 4 ? 'climb' : 'run', x, FLOOR + y, z, 1.3); }
k.go('run', CHASM[1] + 3.4, FLOOR - 2, -50); save('cp-back', CHASM[1] + 6, FLOOR - 1, -50, 9, 6, 30, 'Nearer now.');
k.go('run', 40, FLOOR - 2, -50); k.go('run', 58, FLOOR - 2, -44); spine(70, -14, -Math.PI / 2, 5.6, 46, 1); k.go('run', 68, FLOOR - 2, 14); k.go('run', 62, FLOOR - 2, 36);
put('b', 'rock', 62, FLOOR - 0.4, 44, 6, 7, 5, { climb: true }); k.go('run', 62, FLOOR - 0.4, 44);
put('b', 'rock', 68.6, FLOOR + 1, 46, 7, 10, 8, { climb: true }); k.go('run', 68.6, FLOOR + 1, 46);
put('b', 'rock', 74, FLOOR + 4.6, 47, 5, 12, 12, { climb: true }); k.go('climb', 74, FLOOR + 4.6, 47);
put('b', 'rock', 82.6, FLOOR + 3, 48, 6, 9, 10, { climb: true }); k.go('run', 82.6, FLOOR + 3, 48);
put('b', 'rock', 97, FLOOR, 48, 16, 14, 8); k.go('run', 95, FLOOR, 48); save('cp-tomb', 95, FLOOR + 1, 48, 10, 5, 13, '“We mounted up, he first and I the second” (34.136)', 'Climb to the round light');

// ---- 7. The tomb: the long dark climb, "without care of having any rest" (34.135) ----------------------------------------
/** Where the water comes down on the mill, and the height of its axle. */
export const MILL = { x: 0, z: 0, y: 0 };
/** A stair cut by water. Each entry is the rise to the next stone; over 1.1 m it is a wall climbed on the run. */
const RISE = [0.6, 0.8, 5.5, 0.5, 1, 0.6, 6.5, 0.8, 0, 2.3, 0.8, 7, 0.6, 1, 0.4, 6, 2.2, 0.9, 0.5, 7.5, 0.8, 1, 2.2, 0.5, 7, 0.9, 0.6, 2.4, 6.5, 0.7, 1, 6.5, 0.8, 2.3, 6, 0.9, 7, 0.8, 5.5, 2.2, 0.6, 4.4];
{ let a = Math.PI, y = FLOOR, i = 0; const put2 = (y: number, a: number, w: number, h: number) => { const r = tombR(y) - 3.4; put('b', 'rock', TOMB.x + Math.cos(a) * r, y, TOMB.z + Math.sin(a) * r, 6.4, w, h, { climb: true, yaw: -a }); return { x: TOMB.x + Math.cos(a) * (r - 0.4), z: TOMB.z + Math.sin(a) * (r - 0.4) }; };
  // The shaft itself, in rings that close with it. The doorway from the tunnel is left open.
  // It stands where the rock is drawn, and the pieces overlap, so there is no getting behind the picture.
  for (let y0 = FLOOR - 4; y0 < TOMB.lip - 7;) { const h = y0 < 30 ? 8 : 3, r0 = Math.min(...[0, 1, 2, 3, 4].map(q => tombR(y0 + h * q / 4))) + 2, N = 20; for (let i = 0; i < N; i++) { const b = (i + 0.5) / N * Math.PI * 2; if (y0 < FLOOR + 12 && Math.abs(b - Math.PI) < 0.33) continue; put('b', 'void', TOMB.x + Math.cos(b) * r0, y0 + h, TOMB.z + Math.sin(b) * r0, 4, (r0 + 2) * 0.33, h, { yaw: -b }); } y0 += h; }
  put2(y, a, 7, 8); put('b', 'void', TOMB.x, FLOOR - 3, TOMB.z, 56, 56, 6);   // the pool a fall ends in
  /** The little stream's own mill. The first one in this canto turns for ever and carries nobody (34.6); this one lifts whoever stands on it. */
  const mill = () => {
    const ux = Math.cos(a), uz = Math.sin(a), vx = -uz, vz = ux, yc = y + 10.4, R = 8, H = 14, r = tombR(y), out = 9.4, beam = (dx: number, dz: number, top: number, from: number, to: number) => { put('b', 'rock', TOMB.x + dx * (from + to) / 2, top, TOMB.z + dz * (from + to) / 2, to - from, 4, 2.4, { climb: true, yaw: -Math.atan2(dz, dx) }); };
    beam(ux, uz, y, out, r - 4); k.go('run', TOMB.x + ux * (r - 6), y, TOMB.z + uz * (r - 6)); k.go('run', TOMB.x + ux * (out + 1.4), y, TOMB.z + uz * (out + 1.4)); Object.assign(MILL, { x: TOMB.x - ux * R, z: TOMB.z - uz * R, y: yc }); save('cp-mill', TOMB.x + ux * 14, y + 1, TOMB.z + uz * 14, 6, 4, 6, 'The stream turns the stones. Step off where the beam meets them.', 'Ride the stones that the water turns');
    const path = Array.from({ length: 8 }, (_, i) => { const q = i / 8 * Math.PI * 2, d = R * Math.sin(q); return at(ux * d, H - H * Math.cos(q), uz * d); }), quarter = [0, 1].reduce((t, i) => t + Math.hypot(path[i + 1].x - path[i].x, path[i + 1].y - path[i].y, path[i + 1].z - path[i].z) / 3.4 + 1.1, 0);
    const cars = [0, 1, 2, 3].map(i => k.mover(put('b', 'rock', TOMB.x, yc - H, TOMB.z, 4.2, 4.2, 1.6, { yaw: -a }), path, { mode: 'loop', speed: 3.4, pause: 1.1, ease: true, phase: i * quarter }));
    k.ride(cars[0], 1, 1.4); k.ride(cars[0], 4, 1.2); y = yc + H; a += Math.PI / 2; const r2 = tombR(y); beam(vx, vz, y, 3.4, r2 - 4); k.go('run', TOMB.x + vx * 5.4, y, TOMB.z + vz * 5.4); k.go('run', TOMB.x + vx * (r2 - 6), y, TOMB.z + vz * (r2 - 6)); put2(y, a, 4.6, 5); save('cp-milled', TOMB.x + vx * 10, y + 1, TOMB.z + vz * 10, 6, 4, 6, undefined, 'Climb to the round light');
  };
  for (const dy of RISE) { if (i === 11) { mill(); i++; continue; } if (y + dy > TOMB.lip - 11) break; const r = tombR(y + dy) - 3.8, wall = dy > 1.1, gap = wall ? 0.3 : 3.1 + (i % 3) * 0.7, w = 4.6; a += (w + gap) / r; y += dy; const p = put2(y, a, w, wall ? dy + 2.5 : 2.6 + (i % 2)); k.go(wall ? 'climb' : 'run', p.x, y, p.z, 1.3);
    if (i % 6 === 5) save(`cp-tomb-${i}`, p.x, y + 1, p.z, 6, 4, 6); i++; }
}
// The last wall, up through "a round aperture" (34.137), onto the shore of the other hemisphere.
const { x: TX, z: TZ, lip: LIP } = TOMB, HOLE = 9;
put('b', 'rock', TX - 0.5, LIP - 9, TZ - 5.4, 6, 6, 4, { climb: true }); k.go('run', TX - 0.5, LIP - 9, TZ - 5);
put('b', 'sand', TX + HOLE + 24, LIP, TZ, 48, 44, 6.6, { climb: true }); put('b', 'sand', TX - HOLE - 8, LIP, TZ, 16, 44, 6.6, { climb: true });
put('b', 'sand', TX, LIP, TZ - HOLE - 6.5, 18, 13, 6.6, { climb: true }); put('b', 'sand', TX, LIP, TZ + HOLE + 6.5, 18, 13, 6.6, { climb: true });
for (const a of [0.25, 0.75, 1.25, 1.75]) put('b', 'void', TX + Math.cos(a * Math.PI) * 12.4, LIP, TZ + Math.sin(a * Math.PI) * 12.4, 7, 6, 6.6, { climb: true, yaw: -a * Math.PI });   // the corners, so the hole is round
k.go('climb', TX - 0.5, LIP, TZ - HOLE - 1.4, 1.4); save('cp-shore', TX, LIP + 1, TZ - HOLE - 4, 22, 5, 8, undefined, 'Look up'); k.go('run', TX + 24, LIP, TZ - 8); k.go('run', TX + 38, LIP, TZ - 2);
triggers.push({ id: 't-dis-stars', zone: zone(TX + 38, LIP + 1, TZ - 2, 8, 5, 26), actions: [{ do: 'cutscene', id: 'dis-stars' }] }, { id: 'exit', after: 'dis-stars', actions: [{ do: 'next', level: 'end' }] });

const mood: Mood = { sky: 0x30444f, fog: 0x30444f, fogDensity: 0.0046, key: 0xa9c4dc, keyDir: at(0.42, 0.46, -0.8), ambient: 0x3a4a5c, accent: 0x141c26, weather: 'snow' };
/** His rule, from docs/GUARDIANS.md: one clock, three winds, and the turn. The body is drawn by src/render/props/dis. Past the centre there is no wind at all. */
const S = Math.SQRT1_2;
const lucifer: GuardianSpec = { kind: 'lucifer', id: 'lucifer', clock: { still: 5.2, opening: 2, wind: 2.2 },
  gusts: [{ zone: zone(WALL.x, 3, 224.2, 17, 20, 31.4), dir: at(0, 0, -1), strength: 13 }, { zone: zone(31, 8, 242.4, 9, 7, 5), dir: at(0, 0, -1), strength: 13 }, { zone: zone(0, 6, 291, 84, 14, 204), dir: at(0, 0, 1), strength: 9 }, { zone: zone(-48, 20, 100, 60, 44, 120), dir: at(0, 0, 1), strength: 9 }, { zone: zone(-52, 46, 24, 60, 24, 32), dir: at(-S * 0.6, 0, 0.9), strength: 7 }],
  turn: { zone: SHELF, to: at(0, FACE, HAUNCH_Z + 2), yaw: 0, world: true, hold: true, seconds: 7.5, dist: 52 }, end: SHELF };

// Each side of the turn has its own ground: what he climbed down goes, and the cave comes.
for (const q of k.solids) if (q.id.startsWith('b:') && q.c.x < 62 && !q.off) { q.off = true; later.push(q.id); }
const left = k.solids.filter(q => q.id.startsWith('a:') && q.c.y + q.h.y < -10).map(q => q.id);
turned.actions.unshift(...[...crust.map(q => q.id), ...left].map(id => ({ do: 'switch' as const, id, on: false })), ...later.map(id => ({ do: 'switch' as const, id, on: true })));
k.prop('dis.world', 0, 0, 0); for (const x of [56, 80, TOMB.x - 22]) k.prop('dis.stream', x, FLOOR + 1, TOMB.z);
export default level(k, {
  id: 'dis', title: 'The Emperor of the Kingdom Dolorous', canto: 'Canto XXXIV', mood, spawn: at(0, 0, SHORE - 8), yaw: 0, ire: false, killY: CENTRE - 56, springs: HERE.dis,
  guardians: [lucifer], triggers, leaps: [{ zone: zone(-59, 41, 6, 10, 5, 18), to: at(BAY.x, 0, BAY.z), into: 'snow' }, { zone: zone(-58.3, 1, BAY.lip, 5, 3, 8), to: at(-45, -14, 10), into: 'snow' }, { zone: zone(-38, -39, 9.6, 9, 4, 5.4), to: at(deep.c.x, -73.5, 17), into: 'snow' }],
});
