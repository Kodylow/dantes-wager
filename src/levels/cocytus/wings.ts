import type { Trigger, V3, Zone } from '../../sim/types.ts';
import { zone } from '../kit.ts';
import { EXIT, LAKE as L, polar, type Ring, SAILS, yawAt, WIND_KILLS } from './plan.ts';

const near = (a: number, r: number, y: number, w: number, h = 4): Zone => { const p = polar(a, r); return zone(p.x, L + y + h / 2 - 0.5, p.z, w, h, w); };
/** What the wings do here is in the prop: the kit's `gaze` only knows who stands in the open, seen from where the wind comes. */
const breath = (k: Ring, id: string, z: Zone, from: V3, lee: Zone[], o: { rest: number; warn: number; on: number; dps: number; off?: boolean }) => k.gaze(z, from, { id, lee, words: WIND_KILLS, ...o });

/** The crack: a chamber wall has split, and his wind comes through it in breaths. Small stones, and behind each a fin of ice to stand in. Shown here with a fall for the penalty. */
export function crack(k: Ring): void {
  k.spoke(290.5, 51, 69, 4.6); k.spoke(290.5, 68, 80); const lee: Zone[] = [];
  for (const a of [288.5, 292.5]) { k.arc(a, 65.8, L + 6, 2.5, 3.4, { m: 'ice', h: 7 }); k.arc(a, 64.5, L + 8.6, 2, 0.5, { m: 'ice', h: 2.8 }); lee.push(near(a, 66.1, 6, 1.9)); }
  const p = polar(290.5, 65.6); breath(k, 'crack', zone(p.x, L + 7.5, p.z, 9, 5, 8), polar(290.5, 54.6, L + 9.5), lee, { rest: 1.4, warn: 0.9, on: 2.1, dps: 60 });
  for (const a of [288.5, 292.5]) k.to('run', a, 66.1, L + 6); k.to('run', 296, 65.6, L + 6);
}

/** The last walk. The wings beat, and nothing upright lasts long in front of them but ice. A slab with a sail of ice standing on it slides off on the wind when you step up: ride in its lee. Then on foot, from fin to fin, between the beats. */
export function wings(k: Ring): Trigger[] {
  const lees = [near(277, 38.4, 0, 4.4), near(219.7, 34.4, 0, 3.4), near(228, 28.6, 0, 2.6), near(239, 23.4, 0, 2.2), near(EXIT.a, EXIT.r, 0, 2.6), near(250, 42, 0, 2.6)];
  k.arc(276.6, 35.4, L + 4.2, 5, 1.2, { m: 'ice', h: 5 }); k.arc(220.6, 32.3, L + 4.2, 3, 1.2, { m: 'ice', h: 5 }); k.arc(228.6, 26.4, L + 3.6, 3, 0.8, { m: 'ice', h: 4.6 }); k.arc(239.4, 21.7, L + 4, 3.4, 0.8, { m: 'ice', h: 5 }); k.arc(EXIT.a + 0.4, EXIT.r - 1.9, L + 4, 3.6, 0.8, { m: 'ice', h: 5 });
  k.arc(250, 40.2, L + 4, 3.6, 0.8, { m: 'ice', h: 5 }); // for whoever falls off
  // The only way in is round the outside: a ridge keeps Alberigo's side from the feet of the thing.
  k.spoke(257, 8, 32, 4.4); for (let a = 237; a < 257; a += 6) k.arc(a, 31.4, L + 4.4, 4.6, 1.2, { m: 'ice', h: 5.4 });
  const c = polar(250, 28); breath(k, 'blast', zone(c.x + 1.4, L + 3, c.z - 0.6, 30, 8, 33), polar(250, 11.5, L + 22), lees, { rest: 1.4, warn: 1, on: 3, dps: 40, off: true });
  const go = (a: number, r: number, e?: number) => { const p = polar(a, r); k.go('run', p.x, L, p.z, e); };
  go(281.5, 38.6); go(277, 38.6);
  SAILS.forEach((s, i) => {
    const p = polar(s.from[0], s.from[1]), q = polar(s.to[0], s.to[1]), path = [{ x: 0, y: 0, z: 0 }, { x: q.x - p.x, y: 0, z: q.z - p.z }], o = { speed: s.speed, pause: 3, off: true };
    const deck = k.arc(s.from[0], s.from[1], L + 0.4, s.w, 3.6, { m: 'unseen', h: 0.38, id: `deck${i}` }), sail = k.arc(s.from[0], s.from[1], L + 3.8, s.w, 0.6, { m: 'unseen', h: 3.4, id: `sail${i}` }), n = polar(s.face, 1.5); deck.yaw = sail.yaw = yawAt(s.face); sail.c.x -= n.x; sail.c.z -= n.z; deck.skin = sail.skin = 'ice';
    const m = k.mover(deck, path, { id: `sled${i}`, ...o }); k.mover(sail, path, { id: `sledsail${i}`, ...o }); k.go('run', p.x, L + 0.4, p.z, 0.9); k.ride(m, 1, 1.2);
    if (!i) go(219.7, 34.4, 1.2);
  });
  for (const [a, r] of [[228, 28.6], [239, 23.4]]) go(a, r, 1); k.to('interact', EXIT.a, EXIT.r, L);
  k.spoke(206, 9, 52); for (const a of [212, 226]) k.arc(a, 14.4, L + 3, 4.6, 1.2, { m: 'ice', h: 4 }); const aboard = polar(SAILS[0].from[0], SAILS[0].from[1]);
  return [
    { id: 'parted', after: 'cocytus-unkept', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Walk into the wind' }, { do: 'hint', text: 'A sail of ice stands on the lake, and the wind is about to rise.' }] },
    { id: 'wings', after: 'cocytus-unkept', zone: near(277.4, 38.4, 0, 4.4), actions: [{ do: 'switch', id: 'blast', on: true }, { do: 'checkpoint' }, { do: 'heal' }, { do: 'objective', text: 'Walk into the wind' }, { do: 'hint', text: 'Step up behind the sail of ice. The wind will do the rest.' }] },
    { id: 'aboard', zone: { c: { x: aboard.x, y: L + 1.2, z: aboard.z }, h: { x: 2.3, y: 0.95, z: 3 } }, after: 'wings', delay: 0.3, actions: [{ do: 'switch', id: 'sled0', on: true }, { do: 'switch', id: 'sledsail0', on: true }, { do: 'hint', text: 'The wind has the sail. Hold on.' }] },
    { id: 'between', zone: near(219.7, 34.4, 0, 4), after: 'wings', actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'From ice to ice, while he draws breath.' }] },
    { id: 'under', zone: near(239, 23.4, 0, 3), after: 'between', actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Between two beats. Now.' }] },
  ];
}
