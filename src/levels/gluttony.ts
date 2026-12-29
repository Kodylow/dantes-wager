import type { Mood, Solid } from '../sim/types.ts';
import { at, Kit, level, zone } from './kit.ts';
import { G } from './gluttony/plan.ts';

/**
 * Inferno 6. A feast drowned: long tables, ovens and a granary sunk in filth under rain that never stops.
 * Rule: the mire drags at you, and hail finds whoever stands still. Taught on the tables, tested on the aqueduct,
 * turned round in the torrent, where the same filth throws you forward and stopping is what carries you off.
 */
const k = new Kit();
const RAIN: Mood = { sky: 0x3d4b4d, fog: 0x35423f, fogDensity: 0.0118, key: 0xb9d2d6, keyDir: at(-0.42, 0.62, -0.66), ambient: 0x7d9094, accent: 0x343824, weather: 'none', sun: 3.4 };

// Solids are drawn by render/props/gluttony, which picks the stonework from the first word of the id.
type Look = 'rock' | 'wall' | 'table' | 'mire' | 'pier' | 'timber' | 'stone' | 'rib' | 'hide';
const SKIN: Record<Look, string> = { rock: 'rock', wall: 'masonry', table: 'marble', mire: 'earth', pier: 'masonry', timber: 'bark', stone: 'masonry', rib: 'marble', hide: 'flesh' };
let n = 0;
const put = (look: Look, x: number, top: number, z: number, w: number, d: number, h: number, climb = false, yaw = 0): Solid =>
  k.slab(x, top, z, w, d, h, { id: `${look}:${n++}`, skin: SKIN[look], hidden: true, climb, yaw });
/** Climbable masonry, always drawn pale and broken so it reads as a way up. */
const pier = (x: number, base: number, z: number, w: number, d: number, h: number) => put('pier', x, base + h, z, w, d, h, true);
const run = (x: number, y: number, z: number, r?: number) => k.go('run', x, y, z, r);

// 1. The shelter under the cliff: still, dry, the last of the storm above.
put('rock', 0, 12, 3, 15, 22, 14);
put('rock', -10.5, 21, 4, 7, 26, 24); put('rock', 10.5, 23, 3, 7, 24, 26); put('rock', 0, 24, 17, 28, 7, 27); put('rock', 0, 27, 5.5, 30, 20, 7);
put('wall', 0, 13, -1.5, 9, 0.7, 1); run(0, 12, -5);
put('rock', -3, 10.6, -14, 6, 7, 12); run(-3, 10.6, -14);
put('rock', 2, 9, -23, 5, 6, 11); run(2, 9, -23);
put('rock', -2.5, 7, -32.5, 6, 6, 9); run(-2.5, 7, -32.5);
put('rock', 0, 4.4, -42, 8, 5, 6); run(0, 4.4, -42);

// 2. The drowned tables. NEEDS: mire. Until it lands the filth is a constant current that shoves the player back.
const F = G.field, mid = (F.near + F.far) / 2, len = F.near - F.far;
put('mire', 0, 0, mid, F.half * 2, len, 3);
for (const s of [-1, 1]) { put('rock', s * (F.half + 5), 26, mid + 46, 12, len / 2 + 6, 30); put('rock', s * (F.half + 5), 20, mid - 46, 12, len / 2 + 6, 24); }
for (const s of [-1, 1]) put('rock', s * 22, 22, F.near + 3, 30, 8, 26);
run(0, 0, -51); run(0, 1.8, -58);
put('table', 0, 1.8, -61.5, 3.4, 12, 2.4); run(0, 1.8, -65);
put('table', 0.6, 1.8, -77.5, 3.4, 12, 2.4); run(0.6, 1.8, -80);
put('table', 2.6, 2.2, -92, 3.4, 10, 2.8); run(2.6, 2.2, -92);
// Tables off the path: a second line for those who look for one.
put('table', -11, 1.8, -64, 3.4, 16, 2.4); put('table', -11.5, 1.8, -84, 3.4, 13, 2.4); put('table', 13, 1.8, -70, 3.4, 18, 2.4); put('table', 15, 1.8, -90, 3.4, 11, 2.4);
put('table', -24, 1.6, -72, 3.4, 14, 2.2, false, 0.16); put('table', 26, 1.5, -78, 3.4, 13, 2.1, false, -0.2);
// The hall's end wall. Its breach is the only way up; the way on is along its top.
put('wall', 0, 6.6, -103, F.half * 2, 2.4, 8); pier(5, 0, -100.6, 3.2, 2.4, 6.6);
pier(-6.6, 0, -100.6, 3.2, 2.4, 6.6);                                                     // a second breach, for whoever is knocked off the wall
k.go('climb', 5, 6.6, -101.4); run(-6, 6.6, -103);

// 3. The kitchens: a paved yard above the filth. Two shadows, best met from the wall.
put('stone', G.yard.x, G.yard.y, G.yard.z, 26, 24, 3);
put('timber', -6, 5.2, -108.6, 0.9, 7.4, 0.6); run(-6, 5.2, -110.5);
put('wall', -13, 1.5, -119, 6, 0.7, 1); put('wall', 1, 1.5, -121, 6, 0.7, 1); put('wall', -9, 1.5, -133, 6, 0.7, 1);
put('stone', -16, 4.6, -128, 5, 6, 4.4); put('stone', 4, 4.6, -132, 5, 6, 4.4);        // ovens
k.go('fight', -6, 0.5, -125); run(-6, 0.5, -136);
// The great chimney: the hard way up, to two who shelter one another.
{ const c = G.chimney;
  put('stone', 12.5, 1.6, -124, 5, 5, 3); put('stone', 19, 2.6, -121, 3.4, 3.4, 5);
  put('wall', c.x, 26, c.z, 7, 7, 27); pier(c.x - 4.1, 0, c.z, 1.2, 3.4, 11);
  put('timber', c.x - 4.6, 11, c.z + 4.6, 2.2, 3, 0.6); pier(c.x, 11, c.z + 4.1, 3, 1.2, 8);
  put('timber', c.x + 4.9, 19, c.z + 3.8, 2.6, 4, 0.6); pier(c.x + 4.1, 19, c.z - 1, 1.2, 3, 7);
}

// 4a. The larder: no floor left, only rafters and hooks, and the one who carved here still at his block.
const L = G.larder;
const beam = (x: number, y: number, z: number, w: number, d: number) => { put('timber', x, y, z, w, d, 0.7); if (d > w) { run(x, y, z + d / 2 - 1); run(x, y, z - d / 2 + 1); } else run(x, y, z); };
pier(-6, 0, -141, 3.6, 3, 8); k.go('climb', -6, 8, -141);
beam(-6, 8, -148, 1.1, 7); beam(-9.5, 8.5, -155.4, 9, 1.1); beam(-12, 8.9, -162, 1.1, 7);
pier(-14.2, 0, -161, 2.4, 3, 8.9);                                                       // back up, for whoever falls
put('wall', L.x, L.y, L.z, 20, 12, 1.6); put('wall', L.x, L.y - 1.6, L.z, 3, 3, 7);
for (const [x, z, w, d] of [[L.x - 9.7, L.z, 0.6, 12], [L.x + 9.7, L.z, 0.6, 12], [L.x + 3, L.z + 5.7, 13, 0.6], [L.x + 4, L.z - 5.7, 11, 0.6]] as const) put('wall', x, L.y + 0.9, z, w, d, 1);
k.go('fight', L.x, L.y, L.z + 1);
pier(-8.5, 0, -180.8, 3.4, 2.6, 14.6); k.go('climb', -8.5, 14.6, -180.8);
beam(-8.5, 14.6, -188.5, 1.1, 7); beam(-6.6, 13.8, -198, 1.1, 6);
for (const [x, z, h] of [[-19, -160, 17], [-19, -182, 13], [9, -166, 19], [9, -190, 15]] as const) put('wall', x, h, z, 2, 16, h + 1);

// 4b. The broken aqueduct: hail in earnest, a cross-wind, and no floor worth falling to.
const aq: [number, number, number, number][] = [[-5, 9, -207, 7], [-5, 9.4, -219.5, 8], [-1, 9.4, -231.5, 7], [3, 9, -245, 12]];
for (const [x, y, z, d] of aq) { put('wall', x, y, z, 3.4, d, 2.2); put('wall', x, y - 2.2, z, 2.2, 2.6, y); run(x, y, z); }

// 5. The granary: three tiers wound round by their ledges, 25 m of it, and then nothing but air.
const g = G.granary;
put('wall', 0, 8, g.z, 20, 20, 10); put('wall', 0, 16, g.z, 14, 14, 9); put('wall', 0, 25, g.z, 9, 9, 10);
for (const s of [-1, 1]) put('wall', s * 23.5, 7, g.z + 8.8, 27, 2.4, 8);                      // no wading round: the road is over
pier(-6, 0, g.z - 10.9, 3.4, 1.8, 8);                                                    // back up, for whoever drops off behind
run(3, 8, g.z + 8.4); run(8.8, 8, g.z + 8.4); run(9.1, 8, g.z, 0.7);
pier(7.5, 8, g.z, 1, 3.4, 8); k.go('climb', 6.6, 16, g.z);
run(5.9, 16, g.z - 5.8, 0.7); run(0, 16, g.z - 6.3, 0.7);
pier(0, 16, g.z - 5, 3.4, 1, 9); k.go('climb', 0, 25, g.z - 4);
k.go('leap', 0, -6, G.nave.z + 21);

// 6. The basilica. NEEDS: guardian cerberus (docs/GUARDIANS.md): p (0, -6, c.z - 7), wake 'nave', earth G.earth, stubs below.
// Until he comes his paws are ground strikes and his body is a fixed hill of hide, the only stair to the vault.
// NEEDS: moving solid. With him in, the way out is a portcullis in the apse, raised on cerberus.won.
const c = G.nave, W = 26, D = 28;
put('stone', 0, c.y, c.z, W * 2 + 6, D * 2 + 4, 4);
for (const s of [-1, 1]) put('wall', s * (W + 1.5), 6, c.z, 3, D * 2 + 4, 14);
put('wall', 0, 5, c.z + D + 1.4, W * 2 + 24, 2, 13); put('wall', 0, 6, c.z - D - 1, W * 2, 2.4, 14);
// The first throat, that hunts by sound: from the west gallery.
k.go('interact', -8, c.y, c.z + 19);
for (const [x, z] of G.stubs) put('wall', c.x + x, c.y + 4, c.z + z, 2.4, 2.4, 5);          // to hide from his eye and his howl
pier(-16.4, c.y, c.z + 15, 3, 3, 5); put('wall', -21, -1, c.z + 11, 6.4, 18, 1.4); put('wall', -21, -1, c.z - 9.5, 6.4, 14, 1.4);
for (const z of [18, 4, -5, -14]) put('wall', -21, -2.4, c.z + z, 2, 2, 4);
k.go('climb', -17.4, -1, c.z + 15); run(-20.5, -1, c.z + 4); run(-20.5, -1, c.z - 6); k.go('interact', -19, -1, c.z - 9);
// The second, that hunts by sight: up the broken columns of the east aisle.
k.go('interact', 8, c.y, c.z + 19);
for (const [x, y, z] of [[15.5, -4.4, 13], [18.4, -3.5, 8], [20.8, -2.6, 3], [21, -1.7, -2.6]] as const) { put('stone', x, y, c.z + z, 2.6, 2.6, y - c.y + 1); run(x, y, c.z + z); }
put('wall', 21, -0.8, c.z - 10.5, 7, 9, 1.4); put('wall', 21, -2.2, c.z - 10.5, 2.4, 2.4, 4); k.go('interact', 19, -0.8, c.z - 11);
// The third, that hunts by smell: earth from behind him, up his haunch, along his spine, down into the throat.
k.go('interact', 0, c.y, c.z - 25, 1.2);
export const HIDE = [put('hide', 0, 0.6, c.z - 16, 9, 10, 6.6, true), put('hide', 0, 1.4, c.z - 7, 7.4, 9, 7.4), put('hide', 0, 3, c.z - 0.6, 5, 4.4, 5)];
k.go('climb', 0, 0.6, c.z - 19.6); run(0, 1.4, c.z - 7); k.go('interact', 0, 3, c.z - 0.6);
// The vault's last ribs, over the sleeping dog, are the only way out of his house.
for (const [x, y, z] of [[-6.5, 3.6, -4], [-9.5, 4.4, -12.5], [-6.5, 5.2, -21]] as const) { put('rib', x, y, c.z + z, 2.8, 3.4, 1.4); run(x, y, c.z + z); }
run(-3, 6, c.z - D - 1);

// 7. The field of shades. No enemies, no hail, nothing to do but cross them.
const S = G.shades;
put('mire', 0, S.y, (S.near + S.far) / 2, S.half * 2, S.near - S.far, 3);
for (const s of [-1, 1]) put('rock', s * (S.half + 5), 20, (S.near + S.far) / 2, 12, S.near - S.far + 20, 26);
run(-1, S.y, S.near - 11); run(0, S.y, G.ciacco.z + 7); run(-3, S.y, G.trumpet.z + 4); run(0, S.y, S.far + 4);

// 8. The torrent: every drain in the circle runs here. Gaps no still-air leap could cross.
const T0 = G.torrent;
const weir = (x: number, y: number, z: number, w: number, d: number) => { put('table', x, y, z, w, d, 1.2); run(x, y, z); };
weir(-2, -0.8, T0 - 11, 5, 6);            // 8 m of air behind it
weir(1.5, -2, T0 - 26, 4.6, 6);           // 9
weir(-2, -3.2, T0 - 41.5, 4.6, 6);        // 9.5
put('stone', 0, -5, T0 - 60, 20, 20, 5); run(0, -5, T0 - 53); k.go('fight', 0, -5, T0 - 61);
run(0, -5, T0 - 68); weir(2.4, -6, T0 - 81.5, 4.4, 5); weir(-2, -7.4, T0 - 96, 4.4, 5);
put('stone', 0, -9, G.lip.z + 10, 24, 27, 6); run(0, -9, T0 - 105); k.go('fight', 0, -9, G.lip.z + 10); 
pier(5, -9, G.lip.z + 0.4, 3.4, 2, 8); put('wall', 0, -1, G.lip.z - 2, 18, 2.8, 1.6); put('wall', -6, -2.6, G.lip.z - 1.6, 2.4, 2, 7); k.go('climb', 5, -1, G.lip.z);
for (const s of [-1, 1]) put('rock', s * 24, 16, T0 - 64, 14, 134, 62);
k.go('leap', 0, G.descent.y, G.descent.z);
put('stone', 0, G.descent.y, G.descent.z - 1, 30, 44, 5); put('rock', 0, -12, G.descent.z + 23, 48, 4, 40); for (const s of [-1, 1]) put('rock', s * 21, -16, G.descent.z - 1, 12, 44, 36); k.go('interact', 0, G.descent.y, G.descent.z - 15);

const z0 = (a: number, b: number) => ({ z: (a + b) / 2, d: Math.abs(a - b) });
const mire = z0(-45, F.far), hail = z0(-52, g.z + 9), nave = zone(0, 0, c.z, W * 2, 14, D * 2), r1 = z0(S.far + 3, T0 - 50), r2 = z0(T0 - 69, T0 - 98);
const shadow = (id: string, x: number, y: number, z: number, group: string, patrol?: [number, number, number][], dormant = false) =>
  ({ id, kind: 'umbra' as const, p: at(x, y, z), yaw: Math.PI, group, dormant, patrol: patrol?.map(p => at(...p)) });
export default level(k, {
  id: 'gluttony', title: 'The Cold Rain', canto: 'Canto VI', mood: RAIN, spawn: at(0, 12, 10), yaw: 0, killY: -62,
  winds: [
    { zone: zone(0, 0, mire.z, F.half * 2, 0.5, mire.d), dir: at(0, 0, 1), strength: 20, period: 60, on: 60, phase: 0 },
    { zone: zone(0, 11, g.z + 40, 14, 6, 44), dir: at(1, 0, 0), strength: 7, period: 5, on: 1.8, phase: 0 },
    { zone: zone(0, 0, r1.z, 40, 24, r1.d), dir: at(0, 0, -1), strength: 13, period: 60, on: 60, phase: 0 },
    { zone: zone(0, -4, r2.z, 40, 24, r2.d), dir: at(0, 0, -1), strength: 13, period: 60, on: 60, phase: 0 },
  ],
  leaps: [{ zone: zone(0, 26, g.z - 2.8, 9, 3, 6), to: at(0, -6, c.z + 21) }, { zone: zone(0, 0, G.lip.z - 2, 18, 3, 3.4), to: G.descent }],
  strikes: [
    { id: 'hail', every: 3.4, warn: 1.15, radius: 1.9, damage: 14, zone: zone(0, 6, hail.z, F.half * 2, 26, hail.d) },
    { id: 'paws', every: 2.3, warn: 1.05, radius: 3.2, damage: 26, zone: nave },
    { id: 'hail2', every: 5, warn: 1.1, radius: 2, damage: 14, zone: zone(0, -6, G.lip.z + 40, 24, 16, 100) },
  ],
  enemies: [
    shadow('y1', -9, 0.5, -124, 'yard', [[-9, 0.5, -124], [-2, 0.5, -124]]), shadow('y2', -4, 0.5, -130, 'yard'),
    shadow('y3', -14, 0.5, -136, 'yard2', undefined, true), shadow('y4', 2, 0.5, -137, 'yard2', undefined, true),
    { id: 'l1', kind: 'brute', p: at(L.x, L.y, L.z - 1.5), yaw: Math.PI, group: 'larder' }, shadow('l2', L.x + 5, L.y, L.z, 'larder'),
    shadow('a1', -1, 9.4, -232.5, 'aqueduct'),
    shadow('g1', 8.8, 8, g.z + 4, 'granary', [[8.8, 8, g.z + 6], [8.8, 8, g.z - 7]]),
    shadow('t1', -4, -5, T0 - 62, 'sluice'), shadow('t2', 4, -5, T0 - 62, 'sluice'), shadow('t3', 0, -5, T0 - 67, 'sluice'),
    { id: 'b1', kind: 'brute', p: at(0, -9, G.lip.z + 7), yaw: Math.PI, group: 'lip' }, shadow('b2', -6, -9, G.lip.z + 9, 'lip'),
  ],
  triggers: [
    { id: 'wake', actions: [{ do: 'cutscene', id: 'gluttony-wake' }, { do: 'objective', text: 'Go down into the rain' }] },
    { id: 'mire', zone: zone(0, 1.5, -48, 40, 3.4, 7), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'The mire drags. Keep moving, and get above it.' }, { do: 'objective', text: 'Cross the drowned hall by its tables' }] },
    { id: 'hail-on', zone: zone(0, 3, -61, 60, 4, 14), actions: [{ do: 'strikes', id: 'hail', on: true }, { do: 'hint', text: 'Hail falls where you are. Be somewhere else.' }] },
    { id: 'wall', zone: zone(0, 7.6, -103, 70, 3, 3), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Shadows below. Fall on them.' }, { do: 'strikes', id: 'hail', on: false }] },
    { id: 'yard-more', cleared: 'yard', actions: [{ do: 'spawn', group: 'yard2' }] },
    { id: 'yard-done', cleared: 'yard2', actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Cross the larder by its rafters' }] },
    { id: 'secret', zone: zone(G.chimney.x, 27, G.chimney.z, 6, 3, 6), actions: [{ do: 'cutscene', id: 'gluttony-shelter' }] },
    { id: 'larder', zone: zone(-6, 9, -141, 4, 3, 4), actions: [{ do: 'checkpoint' }] },
    { id: 'larder-done', cleared: 'larder', actions: [{ do: 'heal' }, { do: 'checkpoint' }] },
    { id: 'aqueduct', zone: zone(-5, 10, g.z + 59, 6, 3, 8), actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'hail', on: true }] },
    { id: 'granary', zone: zone(0, 9, g.z + 8.5, 20, 3, 3), actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'hail', on: false }, { do: 'objective', text: 'Climb. Something below is barking' }] },
    { id: 'crown', zone: zone(0, 26, g.z, 9, 3, 9), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'gluttony-cerberus' }, { do: 'objective', text: 'Leap' }] },
    { id: 'nave', zone: zone(0, -4.5, c.z, W * 2, 4, D * 2), actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'paws', on: true }, { do: 'objective', text: 'Three throats. Fill your fists with earth' }] },
    { id: 'earth-1', zone: zone(-8, -5, c.z + 19, 4, 3, 4), interact: 'Take up earth', actions: [{ do: 'objective', text: 'The first head listens. Cast from the west gallery' }] },
    { id: 'throat-1', after: 'earth-1', zone: zone(-19, 0, c.z - 9, 6, 3, 5), interact: 'Cast it into the throat', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Two throats. More earth, in the east aisle' }] },
    { id: 'earth-2', after: 'throat-1', zone: zone(8, -5, c.z + 19, 4, 3, 4), interact: 'Take up earth', actions: [{ do: 'objective', text: 'The second head watches. Climb the broken columns' }] },
    { id: 'throat-2', after: 'earth-2', zone: zone(19, 0.2, c.z - 11, 6, 3, 6), interact: 'Cast it into the throat', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'One throat. The last earth lies behind him' }] },
    { id: 'earth-3', after: 'throat-2', zone: zone(0, -5, c.z - 25, 6, 3, 4), interact: 'Take up earth', actions: [{ do: 'objective', text: 'The last head smells you. Climb his back' }] },
    { id: 'throat-3', after: 'earth-3', zone: zone(0, 4, c.z - 0.6, 5, 3, 4.4), interact: 'Cast it into the throat', actions: [{ do: 'strikes', id: 'paws', on: false }, { do: 'checkpoint' }, { do: 'cutscene', id: 'gluttony-earth' }, { do: 'objective', text: 'Leave him to his food' }] },
    { id: 'shades', zone: zone(0, 2, S.near - 6, 60, 5, 12), actions: [{ do: 'checkpoint' }, { do: 'objective', text: '' }] },
    { id: 'ciacco', zone: zone(0, 2, G.ciacco.z + 5, 68, 5, 6), actions: [{ do: 'cutscene', id: 'gluttony-ciacco' }] },
    { id: 'bows', after: 'gluttony-ciacco', actions: [{ do: 'cutscene', id: 'gluttony-wakes-no-more' }, { do: 'checkpoint' }] },
    { id: 'trumpet', after: 'gluttony-wakes-no-more', zone: zone(0, 2, G.trumpet.z + 3, 68, 5, 6), actions: [{ do: 'cutscene', id: 'gluttony-science' }, { do: 'checkpoint' }, { do: 'objective', text: 'Find the way down' }] },
    { id: 'torrent', zone: zone(0, 2, S.far + 5, 68, 5, 6), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'It ran against you. Now it runs with you. Leap with it.' }] },
    { id: 'sluice', zone: zone(0, -4, T0 - 54, 20, 3, 8), actions: [{ do: 'checkpoint' }] },
    { id: 'sluice-done', cleared: 'sluice', actions: [{ do: 'heal' }, { do: 'checkpoint' }] },
    { id: 'lip', zone: zone(0, -8, T0 - 104, 24, 3, 8), actions: [{ do: 'checkpoint' }, { do: 'strikes', id: 'hail2', on: true }] },
    { id: 'lip-done', cleared: 'lip', actions: [{ do: 'strikes', id: 'hail2', on: false }, { do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: 'Climb the sluice, and go over' }] },
    { id: 'plutus', zone: zone(0, G.descent.y + 1, G.descent.z - 4, 30, 3, 13), actions: [{ do: 'checkpoint' }, { do: 'cutscene', id: 'gluttony-descent' }] },
    { id: 'exit', zone: zone(0, G.descent.y + 1, G.descent.z - 15, 12, 3, 6), interact: 'Descend', actions: [{ do: 'next', level: 'avarice' }] },
  ],
});
k.prop('gluttony:world', 0, 0, 0);
