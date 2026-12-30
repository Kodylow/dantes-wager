import type { EnemyKind, EnemySpawn, Trigger, V3 } from '../../sim/types.ts';
import { at, zone } from '../kit.ts';
import { BREATH, local, type Ring, SLEEPER, yawAt, WIND_KILLS } from './plan.ts';

type Foe = (id: string, kind: EnemyKind, p: V3, yaw: number, group: string, o?: Partial<EnemySpawn>) => void;
/** The three clefts, in his frame: `x`, `r` and `y` of the mouth, which way it blows along r, what it sweeps, and where a man stands to break the ice out of it: beside the mouth, never before it. */
export const CLEFTS = [
  { id: 'gale1', x: 5, r: 131.7, y: 1.9, out: 1, sweep: [-12, 24, 131, 150, 0, 4], stand: [7.4, 133], phase: 0 },
  { id: 'gale2', x: 4.6, r: 175.3, y: 1.9, out: -1, sweep: [-9.5, 14, 162.5, 176, 0, 4], stand: [2.4, 174], phase: 1.7 },
  { id: 'gale3', x: -14.6, r: 175.6, y: 11.4, out: -1, sweep: [-20, -4, 148, 176, 7.5, 14], stand: [-12, 172.9], phase: 3.4 },
] as const;
/** The sleepers. The margin is gone, so the way goes out behind it, past a giant asleep. "Three winds proceeded forth therefrom. / Thereby Cocytus wholly was congealed" (34.51-52): the ice they made has stopped the three clefts they came by,
 *  and hung three sheets across the road. Each cleft that is broken open lets one wind through again; it takes one sheet with it, and from then on it sweeps a part of the hollow in breaths. In any order, and the order is the choice. */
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

  // The winds. Whoever stands beside a mouth, behind a stone or behind him is out of them.
  const span = (x0: number, x1: number, r0: number, r1: number, y0: number, y1: number) => { const q = p((x0 + x1) / 2, (r0 + r1) / 2); return zone(q.x, (y0 + y1) / 2, q.z, r1 - r0, y1 - y0 + 0.4, x1 - x0); }; // his frame lies all but square to the world's
  for (const c of CLEFTS) { const [x0, x1, r0, r1, y0, y1] = c.sweep, m = c.r + c.out * 1.2; k.gaze(span(x0, x1, r0, r1, y0, y1), p(c.x, c.r, c.y), { id: c.id, rest: 2.4, warn: 1, on: 1.5, phase: c.phase, dps: 30, off: true, words: WIND_KILLS, lee: [-1, 1].map(d => span(c.x + d * 2.7 - 1.5, c.x + d * 2.7 + 1.5, m - 1.7, m + 1.7, c.y - 3, c.y + 2)) }); }
  const ice = [0, 1, 2].map(i => { const s = k.part(B, -34.4, -24.6, 125.4 + i * 1.7, 126.6 + i * 1.7, -1, 8.4); s.hidden = false; s.skin = 'ice'; s.id = `sheet${i}`; return s.id; });

  foe('h1', 'hound', p(0, 137), y0, 'pack', { patrol: [p(4, 137), p(-14, 137)] }); foe('h2', 'hound', p(-10, 145), y0, 'pack');
  foe('q1', 'archer', p(10, 174, 3.6), y0 + 1.57, 'watch-bow'); foe('q2', 'umbra', p(3, 167.6), y0 - 1.57, 'watch', { dormant: true });

  go('run', 19, 124); go('run', 17, 135);
  go('fight', 6, 137.5); go('interact', 7.4, 133);                                                          // the open floor
  go('run', 11, 134.6); go('run', 17, 141.6, 0, 1); go('run', 22.4, 152.4); go('climb', 18.4, 152.5, 6); go('run', 12, 152.5, 3.6); go('run', 7, 152.5, 4.6);  // up his leg
  k.ride(k.movers.find(m => m.id === 'belly')!, 1, 3.4); k.ride(k.movers.find(m => m.id === 'breast')!, 1, 5.4);
  go('run', -13.6, 169, 9.2); go('interact', -12, 172.6, 9.2);
  const snow = p(-1.5, 171.9); k.go('leap', snow.x, snow.y, snow.z); go('fight', 3, 170); go('interact', 2.4, 173.6);        // behind him
  go('run', -4, 166.4); go('run', -20, 165.4); go('run', -31, 157); go('run', -30, 134); go('run', -29.5, 121.5);
  return {
    leaps: [{ zone: box(-13.6, 170.8, 9.2, 6.6), to: snow }],
    triggers: [
      { id: 'hollow', zone: box(19, 125, 0, 12), actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Open the three clefts. The way on is under ice' }, { do: 'hint', text: 'Three winds made this ice. Let them through and it will break.' }] },
      // Nobody works at a wall with a blade at his back: the one who keeps the second goes first.
      ...CLEFTS.map((c, i): Trigger => ({ id: `cleft${i + 1}`, ...(i === 1 ? { cleared: 'watch' } : {}), zone: box(c.stand[0], c.stand[1], i === 2 ? 9.2 : 0, 1.6), interact: 'Break the ice from the cleft', actions: [{ do: 'switch', id: c.id, on: true }, { do: 'switch', id: ice[i], on: false }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'hint', text: 'It takes a sheet of the ice with it. Now it blows here: keep behind stone.' }] })),
      { id: 'thawed', after: CLEFTS.map((_, i) => `cleft${i + 1}`), actions: [{ do: 'objective', text: 'The ice is off the road. Go on past his feet' }, { do: 'hint', text: 'Three winds, and the last sheet is gone. The road is open.' }] },
      { id: 'keeper', zone: box(1, 171, 0, 11), actions: [{ do: 'spawn', group: 'watch' }] },
      { id: 'heel', zone: box(18.4, 152.5, 6, 5), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'He breathes. Let him lift you.' }] },
    ],
  };
}
