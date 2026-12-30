import { ASHEN, at, Kit, level, zone } from './kit.ts';
import type { Trigger } from '../sim/types.ts';
/** Traversal and combat test course: one example of every verb and every mechanic. The reference for level authors, next to docs/MECHANICS.md. */
const k = new Kit(), more: Trigger[] = [];
/** Checkpoint across the path at depth z. */
const save = (id: string, y: number, z: number) => more.push({ id, zone: zone(2, y + 1, z, 16, 4, 3), actions: [{ do: 'checkpoint' }] });
k.slab(0, 0, 0, 12, 24, 2);
k.wall(0, 0, -4, 8, 0.6, 1); k.go('run', 0, 0, -8);                 // vault
k.slab(0, 1.1, -14, 8, 4, 3); k.go('run', 0, 1.1, -14);             // hop up after a gap-free edge
k.slab(0, 1.1, -21, 4, 3, 3); k.go('run', 0, 1.1, -21);             // freerun leap
k.slab(2, 0.2, -27, 3, 3, 3); k.go('run', 2, 0.2, -27);             // leap down and aside
k.tower(2, -3, -34, 6, 4, 13); k.go('climb', 2, 10, -34);           // leap to a face, climb 10 m
k.slab(2, 10, -41.6, 5, 5, 1, { skin: 'masonry' }); k.go('run', 2, 10, -41.6);
k.slab(2, -8, -70, 40, 34, 2); k.go('leap', 2, -8, -56);            // leap of faith
k.go('fight', 2, -8, -68); k.go('interact', 2, -8, -82);            // opens the door below (switch)
k.slab(2, -3, -86.5, 40, 1, 5, { id: 'door', skin: 'masonry' });

// False things: the near slab falls away and one prompt bites. Hold sense to see it. The bot does.
k.lie(2, -8, -91.5, 3, 3, 1, { id: 'false-slab' }); k.slab(6, -8, -91.5, 3, 3, 1); k.go('run', 6, -8, -91.5);
k.slab(2, -8, -97, 10, 4, 1); k.go('run', 2, -8, -97); save('cp-lift', -8, -97);
more.push({ id: 'false-rest', lie: true, zone: zone(5, -7, -97, 3, 3, 3), interact: 'Rest', actions: [{ do: 'hurt', damage: 20 }] });

// Movers: a lift, a ferry, a climbable tower that slides.
k.ride(k.lift(2, -8, -101.5, 4, 4, 8, { id: 'lift', speed: 3 }), 1);
k.slab(2, 0, -106, 8, 4, 1); k.go('run', 2, 0, -106);
k.ride(k.mover(k.slab(2, 0, -111, 4, 4, 1, { skin: 'masonry' }), [at(0, 0, 0), at(0, 0, -14)], { id: 'ferry', speed: 5, pause: 1.5 }), 1);
k.slab(2, 0, -132, 10, 8, 1); k.go('run', 2, 0, -132); save('cp-tower', 0, -131);
k.mover(k.tower(2, 0, -138.5, 5, 3, 6), [at(-1.5, 0, 0), at(1.5, 0, 0)], { id: 'sliding-tower', speed: 1 }); k.go('climb', 2, 6, -138.5, 2.4);

// Rolling weights, in opposed half-courses.
k.slab(2, 6, -165, 18, 48, 2); k.go('run', 2, 6, -144); save('cp-weights', 6, -144);
k.weight(-4.5, 6, -150, 3, 3, [at(0, 0, 0), at(13, 0, 0)], { id: 'weight-a' }); k.weight(8.5, 6, -157, 3, 3, [at(0, 0, 0), at(-13, 0, 0)], { id: 'weight-b' });
k.go('run', 2, 6, -162);

// Fire: two jets out of step, then burning sand with one stone to stand on.
k.jet(zone(2, 8, -167, 18, 4, 2), { id: 'jet-a' }); k.jet(zone(2, 8, -172, 18, 4, 2), { id: 'jet-b', phase: 1.8 });
k.go('run', 2, 6, -176); save('cp-sand', 6, -176);
k.sand(zone(2, 6.5, -183, 18, 1.4, 9), { id: 'sand' }); k.slab(2, 7.2, -183, 3, 3, 1.2); k.go('run', 2, 7.2, -183); k.go('run', 2, 6, -188.4);

// Surfaces: mire, ice, river.
k.slab(2, 6, -212, 18, 46, 2);
k.mire(zone(2, 7, -196, 18, 3, 9), { id: 'mire' }); k.go('run', 2, 6, -203); save('cp-ice', 6, -203);
k.ice(zone(2, 7, -212, 18, 3, 12), { id: 'ice' }); k.go('run', 2, 6, -219);
k.river(zone(2, 7, -227, 18, 3, 8), at(1.6, 0, 0), { id: 'river' }); k.go('run', 2, 6, -233);

// Archer on a ledge and hounds below.
k.slab(2, 6, -252, 24, 34, 2); k.tower(2, 6, -264, 6, 3, 2); save('cp-hounds', 6, -237);
k.enemy('h1', 'hound', -2, 6, -254, 'pack'); k.enemy('h2', 'hound', 6, 6, -255, 'pack'); k.enemy('r1', 'archer', 2, 8, -264, 'pack');
k.go('fight', 2, 6, -248); k.go('run', 2, 8, -264); k.go('run', 2, 6, -267.4);

// Cold: loses sprint, attack, then the aimed leap, unless warmed at the brazier.
k.slab(2, 6, -285, 14, 28, 2); save('cp-cold', 6, -272);
k.cold(zone(2, 8, -286, 14, 6, 24), [zone(2, 7, -284, 4, 4, 4)], { id: 'cold', secs: 5 });
k.go('warm', 2, 6, -284); k.slab(2, 6, -310, 24, 18, 2); k.go('run', 2, 6, -304);

// Siege: endless until the time is up. Then the chase begins.
more.push({ id: 'siege-start', zone: zone(2, 7, -310, 20, 4, 6), actions: [{ do: 'checkpoint' }, { do: 'ire', to: 50 }, { do: 'switch', id: 'siege', on: true }, { do: 'objective', text: 'Hold' }] });
for (const [i, x, z] of [[1, -6, -304], [2, 10, -304], [3, -6, -316], [4, 10, -316]]) k.enemy(`s${i}`, 'umbra', x, 6, z, 'horde', { dormant: true });
k.siege('siege', 'horde', 20); k.wait(2, 6, -310, 'siege', 3);
more.push({ id: 'siege-end', after: 'siege', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'verb', verb: 'attack', on: false }, { do: 'hint', text: 'Run' }] });
more.push({ id: 'chase-start', after: 'siege-end', delay: 2.5 /* the man he is killing may still be in his hands */, actions: [{ do: 'switch', id: 'beast', on: true }] });
k.chase('beast', [at(2, 6, -302), at(2, 6, -360), at(12, 6, -372)], { lead: 8 });
k.slab(2, 6, -326, 6, 8, 1); k.wall(2, 6, -326, 6, 0.6, 1); k.slab(2, 6, -339, 6, 10, 1); k.slab(2, 5, -356, 8, 16, 1); k.slab(13, 5, -371, 12, 14, 1);
k.go('run', 2, 6, -339); k.go('run', 2, 5, -360); k.go('run', 11, 5, -371); k.go('interact', 14, 5, -374);
more.push({ id: 'escaped', after: 'beast', actions: [{ do: 'verb', verb: 'attack', on: true }] });

export default level(k, {
  id: 'gym', title: 'The Training Ground', canto: '', mood: ASHEN, spawn: at(0, 0, 6), yaw: 0, killY: -30,
  leaps: [{ zone: zone(2, 11, -43, 6, 3, 3), to: at(2, -8, -56) }],
  enemies: [
    { id: 'e1', kind: 'umbra', p: at(-1, -8, -72), yaw: 0, group: 'a' }, { id: 'e2', kind: 'umbra', p: at(4, -8, -73), yaw: 0, group: 'a' },
    { id: 'b1', kind: 'brute', p: at(2, -8, -78), yaw: 0, group: 'b', dormant: true },
  ],
  triggers: [
    { id: 'start', actions: [{ do: 'objective', text: 'Cross the course' }] },
    { id: 'cp', zone: zone(2, -7, -56, 10, 4, 8), actions: [{ do: 'checkpoint' }] },
    { id: 'wave2', cleared: 'a', actions: [{ do: 'spawn', group: 'b' }] },
    { id: 'open', zone: zone(2, -7, -82, 6, 4, 6), cleared: 'b', interact: 'Open the way', actions: [{ do: 'checkpoint' }, { do: 'switch', id: 'door', on: false }] },
    ...more,
    { id: 'exit', zone: zone(14, 6, -374, 6, 4, 6), after: 'beast', interact: 'Finish', actions: [{ do: 'next', level: 'wood' }] },
  ],
});
