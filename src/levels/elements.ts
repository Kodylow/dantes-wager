import { at, Kit, level, zone } from './kit.ts';
import { BED, CAMP, COURT, FIELD, FIRE, LAKE, POOL, SNOW, TORCHES } from './elements/plan.ts';
/** A place to try the elements: a great fire, dry grass that burns, a dark pool, deep snow with a fire in it, and a frozen lake. */
const k = new Kit(), dress = { skin: 'masonry' } as const;
k.slab(COURT.x, 0, COURT.z, COURT.w, COURT.d, 3, dress);
k.slab(FIRE.x, 0.4, FIRE.z, 4.6, 4.6, 0.4, { ...dress, yaw: 0.785 }); // a low plinth: walk up it and into the fire's edge
for (const [x, z, h] of [[-11, -10, 7], [11, -10, 6], [-11, 2, 5], [11, 2, 8], [-11, 11, 6.5], [11, 11, 4]]) k.tower(x, 0, z, 1.8, 1.8, h);
k.slab(-13.6, 3.4, 0, 1.2, 26, 6, dress); k.slab(13.6, 2.6, 0, 1.2, 26, 5, dress); k.slab(0, 4.5, 13.6, 28, 1.2, 7, dress);
k.go('run', 4.5, 0, -3); k.go('run', 0, 0, -11);
// Grass between low banks.
k.slab(FIELD.x, 0, FIELD.z, FIELD.w + 8, FIELD.d + 4, 3, { skin: 'earth' }); k.slab(-17, 2.2, FIELD.z, 4, FIELD.d, 5, { skin: 'rock', yaw: 0.04 }); k.slab(17, 2.6, FIELD.z, 4, FIELD.d, 5, { skin: 'rock', yaw: -0.05 });
k.slab(-4, 1.1, -30, 2.4, 1.8, 1.8, { skin: 'rock', yaw: 0.5 }); k.slab(5, 1.4, -41, 2.8, 2, 2.2, { skin: 'rock', yaw: -0.3 });
k.go('run', 0, 0, -26); k.go('run', 0, 0, -44); k.go('run', 0, 0, -55.6);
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
k.slab(0, 0, -172, 14, 8, 3, dress); k.tower(-4, 0, -169.5, 1.2, 1.2, 3); k.tower(4, 0, -169.5, 1.2, 1.2, 3); k.slab(0, 7, -175, 14, 2, 7, dress);
for (const [x, z, h, y] of [[-17, -138, 5, 0.3], [18, -150, 7, -0.4], [-14, -158, 4, 0.8], [12, -132, 3, 0.2]]) k.tower(x, 0, z, 3, 2.4, h, { skin: 'ice', yaw: y });
k.go('run', 0, 0, -140); k.go('run', 0, 0, -160); k.go('interact', 0, 0, -172);
for (const [x, , z] of TORCHES.slice(0, 2)) k.tower(x, 0, z, 1, 1, 3);

for (const kind of ['fire', 'torches', 'grass', 'pool', 'snow', 'lake']) k.prop(`el-${kind}`, 0, 0, 0);
export default level(k, {
  id: 'elements', title: 'The Elements', canto: '', spawn: at(0, 0, 8), yaw: 0, killY: -20, ire: true,
  mood: { sky: 0x070a14, fog: 0x101624, fogDensity: 0.012, key: 0x9fb8e8, keyDir: at(-0.45, 0.7, -0.4), ambient: 0x2b3550, accent: 0xff7a2c, weather: 'none', sun: 1.5 },
  winds: [],
  tinder: [{ id: 'field', kind: 'grass', zone: zone(FIELD.x, 0, FIELD.z, FIELD.w, 3, FIELD.d), spark: at(-3, 0, -17.5), speed: 1.7 }],
  triggers: [
    { id: 'start', actions: [{ do: 'objective', text: 'Walk through the elements' }] },
    { id: 'cp-field', zone: zone(0, 1, -14, 24, 4, 3), actions: [{ do: 'checkpoint' }] },
    { id: 'catch', zone: zone(0, 1, -26, 28, 4, 6), actions: [{ do: 'switch', id: 'field', on: true }, { do: 'hint', text: 'Run' }] },
    { id: 'cp-pool', zone: zone(0, 1, -56, 24, 4, 3), actions: [{ do: 'checkpoint' }] },
    { id: 'cp-snow', zone: zone(0, 1, -86, 24, 4, 3), actions: [{ do: 'checkpoint' }] },
    { id: 'cp-lake', zone: zone(0, 1, -123, 24, 4, 3), actions: [{ do: 'checkpoint' }] },
    { id: 'again', zone: zone(0, 1, -172, 8, 4, 6), interact: 'Again', actions: [{ do: 'next', level: 'elements' }] },
  ],
});
