import type { EnemyKind, EnemySpawn, Trigger, V3 } from '../../sim/types.ts';
import { at, zone } from '../kit.ts';
import { BREATH, local, type Ring, SLEEPER, yawAt } from './plan.ts';

type Foe = (id: string, kind: EnemyKind, p: V3, yaw: number, group: string, o?: Partial<EnemySpawn>) => void;
/** The sleepers. The margin is gone, so the way goes out behind it, past a giant asleep. The road on is under three
 *  sheets of ice, and three stopped vents would melt them, in any order: one on the open floor, one behind him, and one that only
 *  his own breath can lift you to. */
export function sleepers(k: Ring, foe: Foe): { triggers: Trigger[]; leaps: { zone: ReturnType<typeof zone>; to: V3 }[] } {
  const B = SLEEPER.a, y0 = yawAt(B), p = (x: number, r: number, y = 0) => local(B, x, r, y), box = (x: number, r: number, y: number, w: number, h = 4) => { const q = p(x, r); return zone(q.x, y + h / 2 - 1, q.z, w, h, w); };
  const go = (mode: Parameters<Ring['go']>[0], x: number, r: number, y = 0, rr?: number) => { const q = p(x, r); k.go(mode, q.x, y, q.z, rr); };
  const rise = (y: number) => [at(0, 0, 0), at(0, y, 0)], rock = (x0: number, x1: number, r0: number, r1: number, top: number) => k.part(B, x0, x1, r0, r1, -44, top, { m: 'rock' });

  // The hollow: floor, the neck you come in by, the neck you leave by, and walls that lean over both.
  rock(-34, 27, 130, 176, 0); rock(13, 25, 109, 130, 0); rock(-34, -25, 118, 130, 0);
  rock(-25, 13, 127, 131, 10); rock(25, 34, 120, 184, 13); rock(-44, -34, 127, 184, 14); rock(-44, 34, 176, 186, 17);
  k.part(B, -23, 12, 111, 127, -44, -39, { m: 'rock' }); // the broken margin, far below

  // The sleeper. Heels, shins, thighs; then what breathes.
  const F = { climb: true };
  for (const [r0, r1] of [[150.4, 154.6], [157.4, 161.6]]) { k.part(B, 16.4, 20.4, r0, r1, -1, 6, F); k.part(B, 7.6, 16.6, r0 + 0.5, r1 - 0.5, -1, 3.6, F); k.part(B, -1.2, 8, r0 - 0.3, r1 + 0.3, -1, 4.6, F); }
  const belly = k.part(B, -9, -1, 150, 162, 0, 5, F), breast = k.part(B, -18.6, -9, 148.6, 163.4, 0, 6.8, F);
  k.mover(belly, rise(BREATH.belly), { id: 'belly', speed: BREATH.belly / BREATH.secs, pause: BREATH.hold, phase: 0.4 }); k.mover(breast, rise(BREATH.breast), { id: 'breast', speed: BREATH.breast / BREATH.secs, pause: BREATH.hold });
  k.part(B, -28, -22, 152, 160, -1, 7.4, F); k.part(B, -22.2, -18.6, 153.4, 158.6, -1, 5.6, F);
  // In his sleep he brushes at whatever walks on him.
  const palm = k.part(B, 0.6, 5, 142.6, 146.6, 4.75, 7.4), away = p(3, 144.6), over = p(3, 167.4);
  k.mover(palm, [at(0, 0, 0), at(over.x - away.x, 0, over.z - away.z)], { id: 'brush', speed: 7, pause: 3.4, hit: { damage: 18, knock: 8 } });

  // The crag beside his heart. Its sides are ice: the breath is the only way up.
  k.part(B, -17, -10.5, 167, 174, -1, 9.2, { m: 'rock' });
  k.part(B, -17, -10.5, 163.9, 167.4, 3.4, 6, { m: 'rock' }); // a shelf that forgives a short leap
  k.part(B, 12.4, 15.4, 137, 140, -1, 2.6, { m: 'masonry', climb: true }); k.part(B, -8.6, -4.6, 137.6, 140.6, -1, 1.1, { m: 'masonry' }); k.part(B, 8, 12, 172, 176, -1, 3.6, { m: 'masonry', climb: true });
  k.part(B, -4.2, 1.2, 169.4, 174.4, 0, 0.4, { m: 'drift' });

  // Fire under the stone.
  const jet = (id: string, x: number, r: number, w: number, d: number, phase: number, off = false, dps = 160) => { const q = p(x, r); k.jet(zone(q.x, 2, q.z, w, 5, d), { id, rest: 2, warn: 1, on: 1.3, phase, off, dps }); };
  // He fights among these four, held to a blow he has begun: one burst takes nearly all he has, never all.
  const open = 72; jet('t1', -2, 143, 4, 4, 0, false, open); jet('t2', -14, 141, 4, 4, 1.4, false, open); jet('t3', 21, 164, 4, 4, 2.4, false, open); jet('t4', -30, 164, 4, 4, 0.8, false, open);
  jet('v1', 5, 134.2, 2.4, 2.4, 0, true); jet('v2', 4.6, 173.6, 2.4, 2.4, 1, true); jet('v3', -15.6, 172.6, 1.6, 1.6, 2, true);
  const ice = [0, 1, 2].map(i => { const s = k.part(B, -34.4, -24.6, 125.4 + i * 1.7, 126.6 + i * 1.7, -1, 8.4); s.hidden = false; s.skin = 'ice'; s.id = `sheet${i}`; return s.id; });

  foe('h1', 'hound', p(0, 137), y0, 'pack', { patrol: [p(4, 137), p(-14, 137)] }); foe('h2', 'hound', p(-10, 145), y0, 'pack');
  foe('q1', 'archer', p(10, 174, 3.6), y0 + 1.57, 'watch'); foe('q2', 'umbra', p(3, 167.6), y0 - 1.57, 'watch');

  go('run', 19, 124); go('run', 17, 135);
  go('fight', 6, 137.5); go('interact', 5, 137);                                                            // the open floor
  go('run', 15, 145); go('run', 22.4, 152.4); go('climb', 18.4, 152.5, 6); go('run', 12, 152.5, 3.6); go('run', 7, 152.5, 4.6);  // up his leg
  k.ride(k.movers.find(m => m.id === 'belly')!, 1, 3.4); k.ride(k.movers.find(m => m.id === 'breast')!, 1, 5.4);
  go('run', -13.6, 169, 9.2); go('interact', -13.6, 170.6, 9.2);
  const snow = p(-1.5, 171.9, 0.4); k.go('leap', snow.x, snow.y, snow.z); go('fight', 3, 170); go('interact', 4.4, 171);        // behind him
  go('run', -4, 166.4); go('run', -20, 165.4); go('run', -31, 157); go('run', -30, 134); go('run', -29.5, 121.5);
  return {
    leaps: [{ zone: box(-13.6, 170.8, 9.2, 6.6), to: snow }],
    triggers: [
      { id: 'hollow', zone: box(19, 125, 0, 12), actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Open the three vents. The way on is under ice' }, { do: 'hint', text: 'He is asleep. Something hotter is buried beneath him.' }] },
      ...([['vent1', 5, 135.6, 0, 'v1'], ['vent2', 4.6, 172, 0, 'v2'], ['vent3', -14.6, 171.6, 9.2, 'v3']] as const).map(([id, x, r, y, fire], i): Trigger => ({ id, zone: box(x, r, y, 5), interact: 'Break the ice from the vent', actions: [{ do: 'switch', id: fire, on: true }, { do: 'switch', id: ice[i], on: false }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'hint', text: 'A sheet of the ice comes down.' }] })),
      { id: 'heel', zone: box(18.4, 152.5, 6, 5), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'He breathes. Let him lift you.' }] },
    ],
  };
}
