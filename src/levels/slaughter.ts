import { at, level, zone } from './kit.ts';
import type { Prop, PropKind } from '../sim/horde/horde.ts';
import { BOWLS } from './proving/plan.ts';
import arena, { court } from './arena.ts';
/** The court of Dis with a horde in it. They stand before him when it opens, and come over the walls as fast as he can kill them, until the walls are empty. Not part of the story order. Open it with ?level=slaughter. */
const k = court(), MANY = 360, FIRST = 32;
for (let i = 0; i < MANY; i++) {
  // The first of them stand in four bows about the way in, with room to swing; the rest wait beyond the walls.
  let row = 0, n = i; const rows = [6, 8, 9, 9]; while (row < 3 && n >= rows[row]!) n -= rows[row++]!; const first = i < FIRST, rough = (k: number) => { const q = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return q - Math.floor(q) - 0.5; }, a = (n / (rows[row]! - 1) - 0.5) * 1.75 + rough(1) * 0.1, r = 5.6 + row * 1.75 + rough(2) * 0.7;
  k.enemy(`h${i}`, 'umbra', first ? Math.sin(a) * r : 0, 0, first ? 8.5 - Math.cos(a) * r : -3, 'horde', { dormant: true });
}
k.enemy('big1', 'brute', 0, 0, -5.6, 'first-giant', { dormant: true }); k.enemy('captain', 'umbra', -9, 0, 1, 'captain', { dormant: true, rank: 'elite' });
k.enemy('big2', 'brute', -9, 0, -8, 'giants', { dormant: true }); k.enemy('big3', 'brute', 10, 0, -8, 'giants', { dormant: true });
// The horned ones with great scourges, who drive the rest before them (18.35-36).
k.enemy('driver1', 'scourger', 9.5, 0, -7, 'drivers', { dormant: true }); k.enemy('driver2', 'scourger', -9.5, 0, 6, 'drivers', { dormant: true });
k.go('fight', 0, 0, 1); k.go('fight', 0, 0, 0); k.go('interact', 0, 0, 0);
/** What stands about to be broken: round the edge and in the corners of the fight, so that the middle stays open and whoever is thrown out of it lands in something. */
const P = Math.PI, T = (kind: PropKind, x: number, z: number, yaw = 0, size = 1): Prop => ({ kind, x, y: 0, z, yaw, size }), things: Prop[] = [
  T('rack', -5.6, -6, 0.25), T('rack', 6.2, -6.4, -0.2), T('rack', -12.3, -2.6, P / 2), T('rack', 12.5, 3.2, -P / 2),
  T('barrel', 6.6, 2.1), T('barrel', 7.3, 2.9, 1, 1.08), T('barrel', 6.3, 3, 2, 0.94), T('barrel', -6.1, 3.2), T('barrel', -6.8, 2.5, 2),
  T('cart', 7.4, -1.8, 0.7), T('cart', -4.6, 9.6, -0.35), T('barricade', -6.4, -0.6, 1.2), T('barricade', 4.9, 8.6, 0.4),
  T('slab', 4.6, -4.4, 0.5), T('slab', -9.8, 4.2, 1.1), T('urn', -3.9, -6.6), T('urn', 4.1, -6.7, 1), T('urn', 8.6, 7.6, 2),
  T('stake', 9.3, 0.6), T('stake', 9.7, 1.3, 1),
  T('pier', -4.2, -3.6, 0.15), T('pier', 5.4, -1.2, -0.2), T('pier', -5.6, 5.4, 0.5), T('pier', 4.4, 5.6, -0.35),
];
const z1 = { x: 0, z: 1 }, x1 = { x: 1, z: 0 };
export default level(k, {
  id: 'slaughter', place: 'arena', title: 'The Slaughter', canto: 'Cantos VIII–IX', spawn: at(0, 0, 8.5), yaw: 0, foes: 'common', mood: arena.mood, rivals: { first: 14, back: 24, most: 4 }, turners: true, gifts: { weapons: ['blade', 'spear', 'chain'], forms: { blade: 3, spear: 3, chain: 3 } }, /* When it is thickest, in at the iron gate and up through the midst of them to the steps. */ sent: { id: 'sent', dead: 200, path: [at(0, 0, 14), at(0.8, 0, 7), at(-0.6, 0, 0), at(0, 0, -5.4), at(0, 0, -6)], rod: { at: 19.3, secs: 3.4 } },
  // The four bowls burn for whoever takes the fire first, and the fallen tower gives stone.
  springs: [...BOWLS.map(([x, y, z], i) => ({ id: `bowl${i}`, kind: 'fire' as const, p: at(x, y - 0.3, z) })), { id: 'fallen-stone', kind: 'earth', p: at(-10.6, 0.4, -7.4), full: 5 }],
  horde: { group: 'horde', start: FIRST, most: 64, grow: 0.8, things, within: { x: 14.6, z: 15 }, beats: [{ at: 40, group: 'first-giant' }, { at: 90, group: 'captain' }, { at: 150, group: 'giants' }, { at: 240, group: 'drivers' }], mouths: [
    { from: at(15, 5, -6.5), to: at(10.5, 0, -5.5), wide: 5, along: z1 }, { from: at(-14.8, 8.5, 1), to: at(-11.2, 0, 1), wide: 5, along: z1 },
    { from: at(9.8, 8.5, -14.8), to: at(9.6, 0, -10.2), wide: 1.8, along: x1 }, { from: at(-8.6, 8.5, -14.8), to: at(-8.6, 0, -10), wide: 1.2, along: x1 }, { from: at(14.8, 8.5, 8), to: at(11.4, 0, 8), wide: 2, along: z1 },
  ] },
  triggers: [
    { id: 'start', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Wade in' }, { do: 'hint', text: 'Press {judge} to call down the wrath of God. Killing earns the next' }] },
    { id: 'throat', after: 'start', delay: 16, actions: [{ do: 'hint', text: 'Hold {hand} beside a demon to take it by the throat, or near a fire to take that up' }] },
    { id: 'again', zone: zone(0, 1, 0, 20, 4, 20), cleared: 'horde', interact: 'Fight again', actions: [{ do: 'next', level: 'slaughter' }] },
  ],
});
