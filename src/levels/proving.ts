import { level, at, zone } from './kit.ts';
import { court } from './arena.ts';
import { BOWLS, ICE, KERB, MORE_STONES, PITCH, POOL, STONES } from './proving/plan.ts';
/**
 * The proving ground: the Court of Dis, with everything Hell uses to punish set within reach of Dante's hand. Four fights, each asking for a different element.
 * Not part of the story order. Open it with ?level=proving.
 */
const k = court();
// A shallow basin, walked straight into, with a kerb to hold it.
for (const [x, z, w, d] of [[0, -1, POOL.w + 0.8, 0.4], [0, 1, POOL.w + 0.8, 0.4], [-1, 0, 0.4, POOL.d], [1, 0, 0.4, POOL.d]]) k.slab(POOL.x + x * (POOL.w / 2 + 0.2), KERB, POOL.z + z * (POOL.d / 2 + 0.2), w, d, KERB, { skin: 'masonry' });
k.slab(ICE.x - 0.7, 1.5, ICE.z, 1.6, 2.6, 1.5, { skin: 'ice', hidden: true, id: 'ice' });
k.prop('proving-court', 0, 0, 0);
k.go('fight', 0, 0, 1); k.go('fight', 0, 0, 0); k.go('fight', 0, 0, 1); k.go('fight', 0, 0, 0); k.go('fight', 0, 0, 1); k.go('interact', 0, 1.2, -9.8);

k.enemy('a1', 'umbra', -3, 0, -4, 'fire'); k.enemy('a2', 'umbra', 3, 0, -4.6, 'fire');
k.enemy('b1', 'ember', 0, 0, -5, 'water', { dormant: true }); k.enemy('b2', 'umbra', -6, 0, -4, 'water', { dormant: true }); k.enemy('b3', 'archer', 2.6, 0.8, -8.4, 'water', { dormant: true });
k.enemy('c1', 'umbra', -4, 0, -5, 'ice', { dormant: true, guise: 'drenched' }); k.enemy('c2', 'umbra', 3, 0, -5.5, 'ice', { dormant: true, guise: 'drenched' }); k.enemy('c3', 'umbra', 9, 0, 3, 'ice', { dormant: true });
k.enemy('d1', 'scourger', 0, 0, -6, 'all', { dormant: true }); k.enemy('d2', 'ember', -8, 0, 0.4, 'all', { dormant: true }); k.enemy('d3', 'umbra', 7, 0, 4, 'all', { dormant: true, guise: 'gilded' });
// Last, the one who answers whatever is done to him (27.112-123).
k.enemy('e1', 'cherub', 0, 0, -6, 'cherub', { dormant: true });

export default level(k, {
  id: 'proving', place: 'arena', title: 'The Proving Ground', canto: '', spawn: at(0, 0, 10), yaw: 0, ire: true, turners: true,
  mood: { sky: 0x0b0e16, fog: 0x1a1c26, fogDensity: 0.016, key: 0xb9cdf0, keyDir: at(0.78, 0.62, -0.12), ambient: 0x39415a, accent: 0xff5a1f, weather: 'ash', sun: 3 },
  gifts: { powers: ['lucia', 'hand', 'bulwark', 'fire'], weapons: ['blade', 'spear', 'chain'], forms: { blade: 3, spear: 3, chain: 3 }, grace: 60 },
  springs: [
    ...BOWLS.map(([x, y, z], i) => ({ id: `bowl${i}`, kind: 'fire' as const, p: at(x, y - 0.3, z) })),
    { id: 'pool', kind: 'water', zone: zone(POOL.x, POOL.y / 2, POOL.z, POOL.w, POOL.y, POOL.d), full: 6 },
    { id: 'stones', kind: 'earth', p: at(STONES.x, 0.4, STONES.z), full: 5 }, { id: 'more-stones', kind: 'earth', p: at(MORE_STONES.x, 0.4, MORE_STONES.z), full: 5 },
    { id: 'ice-bank', kind: 'ice', p: at(ICE.x + 0.4, 0.7, ICE.z), full: 5 },
  ],
  tinder: [{ id: 'pitch', kind: 'pitch', zone: zone(PITCH.x, 0, PITCH.z, PITCH.w, 2, PITCH.d), burns: 9 }],
  triggers: [
    { id: 'start', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Turn what is here' }, { do: 'hint', text: 'Hold {hand} near a fire to take it up. Let go to throw it. Strike while you hold it and it leaves the blade.' }] },
    { id: 'w-water', cleared: 'fire', delay: 1.5, actions: [{ do: 'heal' }, { do: 'spawn', group: 'water' }, { do: 'hint', text: 'Water puts fire out. Hold {hand} as a brand flies at you and you catch it.' }] },
    { id: 'w-ice', cleared: 'water', after: 'w-water', delay: 1.5, actions: [{ do: 'heal' }, { do: 'spawn', group: 'ice' }, { do: 'hint', text: 'What is soaked freezes. What is frozen breaks under stone, or a strong blow.' }] },
    { id: 'w-all', cleared: 'ice', after: 'w-ice', delay: 1.5, actions: [{ do: 'heal' }, { do: 'spawn', group: 'all' }, { do: 'hint', text: 'Stone brings down what is heavy. Fire runs through pitch. Tap {hand} with it empty and the wind carries both.' }] },
    { id: 'w-cherub', cleared: 'all', after: 'w-all', delay: 2, actions: [{ do: 'heal' }, { do: 'spawn', group: 'cherub' }, { do: 'hint', text: 'He reasons from whatever you did last. Never give him the same thing twice.' }] },
    { id: 'again', zone: zone(0, 2.2, -9.6, 8, 3, 3), cleared: 'cherub', after: 'w-cherub', interact: 'Fight again', actions: [{ do: 'next', level: 'proving' }] },
  ],
});
