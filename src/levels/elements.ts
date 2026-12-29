import { at, Kit, level, zone } from './kit.ts';
import { BED, BOWLS, CAMP, NOTCH, PIT, RACE, COURT, FIELD, FIRE, LAKE, POOL, SNOW, SPRINGS, TORCHES, TROUGH } from './elements/plan.ts';
/** A place to play with the elements: a court with all of them to hand, foes in dry grass, a fire that throws at you across a pool, snow where water freezes in the air, and a frozen lake to break. */
const k = new Kit(), dress = { skin: 'masonry' } as const;
k.slab(COURT.x, 0, COURT.z, COURT.w, COURT.d, 3, dress);
k.slab(FIRE.x, 0.4, FIRE.z, 4.6, 4.6, 0.4, { ...dress, yaw: 0.785 }); // a low plinth: walk up it and into the fire's edge
for (const [x, z, h] of [[-11, -10, 7], [11, -10, 6], [-11, 2, 5], [11, 2, 8], [-11, 11, 6.5], [11, 11, 4]]) k.tower(x, 0, z, 1.8, 1.8, h);
k.slab(-13.6, 3.4, 0, 1.2, 26, 6, dress); k.slab(13.6, 2.6, 0, 1.2, 26, 5, dress); k.slab(0, 4.5, 13.6, 28, 1.2, 7, dress);
k.go('run', 4.5, 0, -3); k.go('run', 0, 0, -11);
// Grass between low banks.
k.slab(FIELD.x, 0, FIELD.z, FIELD.w + 8, FIELD.d + 4, 3, { skin: 'earth' }); k.slab(-17, 2.2, FIELD.z, 4, FIELD.d, 5, { skin: 'rock', yaw: 0.04 }); k.slab(17, 2.6, FIELD.z, 4, FIELD.d, 5, { skin: 'rock', yaw: -0.05 });
k.slab(-4, 1.1, -30, 2.4, 1.8, 1.8, { skin: 'rock', yaw: 0.5 }); k.slab(5, 1.4, -41, 2.8, 2, 2.2, { skin: 'rock', yaw: -0.3 });
k.go('run', 0, 0, -26); k.go('fight', 0, 0, -36); k.go('run', 0, 0, -44); k.go('run', 0, 0, -55.6);
// The pool: a sunken floor, knee deep, and a broken causeway.
k.slab(POOL.x, BED, POOL.z, POOL.w, POOL.d, 3, dress); k.slab(-16.2, 1.4, POOL.z, 2.6, POOL.d + 4, 4, dress); k.slab(16.2, 1.4, POOL.z, 2.6, POOL.d + 4, 4, dress);
for (const s of [-1, 1]) { k.stairs(0, BED, POOL.z + s * 12.8, s > 0 ? 'z' : '-z', 2, 8, 0.55); k.slab(s * 9, 1.4, -57.4, 1, 1, 1.6, dress); k.slab(s * 9, 1.4, -82.6, 1, 1, 1.6, dress); }
for (const [x, z, y] of [[-3, -65, 0.1], [3.5, -70, 0.25], [-2, -75, 0]]) k.slab(x, y, z, 2.2, 2.2, 1.6, { ...dress, yaw: x * 0.2 });
k.go('run', 0, -1.05, -67); k.go('run', 0, -1.05, -76); k.go('run', 0, 0, -84.5);
// Snow, and a camp fire to stand by.
k.slab(SNOW.x, 0, SNOW.z, SNOW.w + 4, SNOW.d + 2, 3, { skin: 'rock' }); k.slab(-21, 3.2, SNOW.z, 4, SNOW.d, 6, { skin: 'rock', yaw: -0.05 }); k.slab(21, 4, SNOW.z, 4, SNOW.d, 7, { skin: 'rock', yaw: 0.04 });
k.slab(-9, 1.3, -98, 3, 2.2, 2, { skin: 'rock', yaw: 0.7 }); k.tower(10, 0, -112, 2.4, 2.4, 6);
k.enemy('u1', 'umbra', -4, 0, -112, 'camp'); k.enemy('u2', 'umbra', 5, 0, -114, 'camp', { dormant: false });
k.cold(zone(SNOW.x, 2, SNOW.z, SNOW.w, 6, SNOW.d), [zone(CAMP.x, 1, CAMP.z, 7, 4, 7)], { id: 'cold', secs: 60, max: 0.4 });
k.go('fight', 0, 0, -106); k.go('run', 0, 0, -121);
// The lake.
k.slab(LAKE.x, 0, LAKE.z, LAKE.w, LAKE.d, 3, { skin: 'ice', hidden: true }); k.ice(zone(LAKE.x, 1, LAKE.z, LAKE.w, 3, LAKE.d - 2), { id: 'ice' });
k.slab(0, 0, -172, 14, 8, 3, dress); k.tower(-4, 0, -169.5, 1.2, 1.2, 3); k.tower(4, 0, -169.5, 1.2, 1.2, 3); k.slab(-17, 7, -177, 20, 2, 7, dress); k.slab(17, 7, -177, 20, 2, 7, dress);
for (const [x, z, h, y] of [[-17, -138, 5, 0.3], [18, -150, 7, -0.4], [-14, -158, 4, 0.8], [12, -132, 3, 0.2]]) k.tower(x, 0, z, 3, 2.4, h, { skin: 'ice', yaw: y });
k.go('run', 0, 0, -140); k.go('fight', 0, 0, -148); k.go('run', 0, 0, -160); k.go('run', 0, 0, -172); k.go('run', -11, 0, -190);
// The race.
const R = RACE, bed = (x: number) => -0.55 - (x - R.x0) / (R.x1 - R.x0) * 1.1; k.slab(0, 0, -185.75, 40, 19.5, 3, dress);
for (let x = R.x0 + 1; x < R.x1; x += 2) k.slab(x, Math.abs(x + 11) < 1.5 ? -0.45 : bed(x), (R.z0 + R.z1) / 2, 2, R.z1 - R.z0, 2, { skin: 'rock' });
for (const z of [R.z1 - 0.75, R.z0 + 0.75]) k.slab(R.gap, 0.5, z, 1.3, 1.5, 2.4, dress);
const w0 = NOTCH.x - NOTCH.w / 2, w1 = NOTCH.x + NOTCH.w / 2, p0 = PIT.z - PIT.d / 2, p1 = PIT.z + PIT.d / 2, west = PIT.x - PIT.w / 2, east = PIT.x + PIT.w / 2;
k.slab((R.x0 + w0) / 2, 0, (R.z0 + p1) / 2, w0 - R.x0, R.z0 - p1, 3, dress); k.slab((w1 + R.x1) / 2, 0, (R.z0 + p1) / 2, R.x1 - w1, R.z0 - p1, 3, dress);
for (let i = 0; i < 4; i++) { const n = (R.z0 - p1) / 4; k.slab(NOTCH.x, NOTCH.y - i * 0.24, R.z0 - (i + 0.5) * n, NOTCH.w, n, 2, { skin: 'rock' }); }
k.slab((R.x0 + west) / 2, 0, PIT.z, west - R.x0, PIT.d, 3, dress); k.slab((east + R.x1) / 2, 0, PIT.z, R.x1 - east, PIT.d, 3, dress); k.slab(0, 0, p0 - 6, 40, 12, 3, dress); k.slab(PIT.x, PIT.y, PIT.z, PIT.w, PIT.d, 2, { skin: 'rock' });
k.slab(-19.4, 1.6, (R.z0 + R.z1) / 2, 1.6, R.z1 - R.z0, 4, dress); k.slab(-21, 5, -203, 2, 52, 8, dress); k.slab(0, 7, p0 - 13, 42, 2, 9, dress);
k.go('run', -11, -0.45, -197.8); k.go('run', -11, 0, -203); k.go('fight', -11, 0, -206); k.go('run', -11, 0, -218); k.go('interact', 0, 0, -221);
for (const [i, x, z] of [[1, -13, -207], [2, 10, -207], [3, 13, -210]]) k.enemy(`r${i}`, 'umbra', x, 0, z, 'race', { yaw: Math.PI });
for (const [x, , z] of TORCHES.slice(0, 2)) k.tower(x, 0, z, 1, 1, 3);

// Bowls, the trough, and foes to try things on.
for (const [, x, y, z] of BOWLS) k.tower(x, 0, z, 0.8, 0.8, y - 0.35);
for (const s of [-1, 1]) { k.slab(TROUGH.x, TROUGH.y + 0.12, TROUGH.z + s * (TROUGH.d / 2 + 0.15), TROUGH.w + 0.6, 0.3, TROUGH.y + 0.12, dress); k.slab(TROUGH.x + s * (TROUGH.w / 2 + 0.15), TROUGH.y + 0.12, TROUGH.z, 0.3, TROUGH.d, TROUGH.y + 0.12, dress); } k.slab(TROUGH.x, 0.18, TROUGH.z, TROUGH.w, TROUGH.d, 0.18, dress);
for (const [i, x, z] of [[1, -4, -7], [2, 0, -8.5], [3, 4, -7]]) k.enemy(`c${i}`, 'umbra', x, 0, z, 'court', { yaw: Math.PI, dormant: true });
for (const [i, x, z] of [[1, -3, -35], [2, 3.5, -37], [3, 0, -42]]) k.enemy(`f${i}`, 'umbra', x, 0, z, 'field', { yaw: Math.PI });
k.enemy('l1', 'brute', 0, 0, -150, 'lake', { yaw: Math.PI }); k.enemy('l2', 'umbra', -5, 0, -152, 'lake', { yaw: Math.PI });
for (const kind of ['bowls', 'fire', 'torches', 'grass', 'pool', 'snow', 'lake']) k.prop(`el-${kind}`, 0, 0, 0);
export default level(k, {
  id: 'elements', title: 'The Elements', canto: '', spawn: at(0, 0, 8), yaw: 0, killY: -20, ire: true,
  mood: { sky: 0x070a14, fog: 0x101624, fogDensity: 0.012, key: 0x9fb8e8, keyDir: at(-0.45, 0.7, -0.4), ambient: 0x2b3550, accent: 0xff7a2c, weather: 'none', sun: 1.5 },
  winds: [], springs: SPRINGS, water: [{ id: 'race', zone: zone(0, -0.8, -205, 40, 2.6, 24), from: [{ p: at(-17, 0, -197.75), rate: 6, r: 1.5 }] }],
  tinder: [{ id: 'field', kind: 'grass', zone: zone(FIELD.x, 0, FIELD.z, FIELD.w, 3, FIELD.d), spark: at(-3, 0, -17.5), speed: 1.7 }],
  triggers: [
    { id: 'start', actions: [{ do: 'objective', text: 'Take hold of the elements' }, { do: 'hint', text: 'Hold {hand} near fire, water, stone or ice to take it. Let go to throw. Tap {hand} to push the air' }] },
    { id: 'call', zone: zone(0, 1, 12, 8, 4, 3), interact: 'Call the shades', actions: [{ do: 'spawn', group: 'court' }] },
    { id: 'cp-field', zone: zone(0, 1, -14, 24, 4, 3), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Dry grass. Throw fire into it, then tap {hand} to drive the fire on' }] },
    { id: 'cp-pool', zone: zone(0, 1, -56, 24, 4, 3), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Hold {hand} as the fire comes to catch it. Ice thrown on the water floats' }] },
    { id: 'cp-snow', zone: zone(0, 1, -86, 24, 4, 3), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Water thrown in this cold is ice before it lands' }] },
    { id: 'cp-lake', zone: zone(0, 1, -123, 24, 4, 3), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Take ice from the lake. A heavy strike splits it in three' }] },
    { id: 'cp-race', zone: zone(0, 1, -181, 30, 4, 4), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Stop the gap with stone or ice, and the water finds another way. Take the stone back, and it all comes at once' }] },
    { id: 'again', zone: zone(0, 1, -221, 8, 4, 6), interact: 'Again', actions: [{ do: 'next', level: 'elements' }] },
  ],
});
