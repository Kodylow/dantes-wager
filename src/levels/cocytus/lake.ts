import type { EnemyKind, EnemySpawn, Trigger, V3, Zone } from '../../sim/types.ts';
import { at, zone } from '../kit.ts';
import { BRANCA, FALL, FALLS, LAKE as L, local, LOCKS, OATHS, polar, type Ring, ROLL } from './plan.ts';

type Foe = (id: string, kind: EnemyKind, p: V3, yaw: number, group: string, o?: Partial<EnemySpawn>) => void;
const near = (a: number, r: number, y: number, w: number, h = 2.4): Zone => { const p = polar(a, r); return zone(p.x, y + h / 2 - 1, p.z, w, h, w); };
/** A sheet of clear ice that can be taken away: drawn by the stage, because the merged terrain cannot move. */
const pane = (k: Ring, id: string, a: number, r: number, w: number, d: number, h: number) => { const s = k.arc(a, r, L + h, w, d, { m: 'unseen', h: h + 1, id }); s.hidden = false; s.skin = 'ice'; return id; };

/** Caina without the sprint. A block of ice rocks along a lane in the wind; you cannot outrun it, so you go from niche to niche behind it. */
export function lane(k: Ring): Trigger[] {
  const a = ROLL.a, r = ROLL.r, wall = (x0: number, x1: number, r0: number, r1: number, h: number) => k.part(a, x0, x1, r0, r1, L - 1, L + h, { m: 'ice' });
  k.spoke(133.4, 78, 102, 9); wall(-15, 15, 101.4, 103, 6.5);
  for (const [x0, x1] of [[10.6, 15], [2.8, 7.2], [-5, -0.6], [-13, -8.4]]) wall(x0, x1, 107.6, 111.6, 6);
  const p = local(a, 11.5, r), q = local(a, -12.5, r), s = k.part(a, 9.4, 13.6, r - 2.1, r + 2.1, L + 0.06, L + 0.06 + ROLL.size); s.id = 'roller';
  k.mover(s, [at(0, 0, 0), at(q.x - p.x, 0, q.z - p.z)], { id: 'roll', speed: 7, pause: 1.1, hit: { damage: 30, knock: 8 } });
  const go = (x: number, rr: number, e?: number) => { const g = local(a, x, rr); k.go('run', g.x, L, g.z, e); };
  go(15.6, 105.3); for (const x of [8.9, 1.1, -6.7]) { go(x, 105.3, 1.2); go(x, 108.8, 1.1); } go(-15.4, 105.3, 1.2); go(-18, 104);
  return [{ id: 'lane', zone: near(131, 105, L, 9), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'You cannot outrun it. Follow it, and step aside.' }] }];
}

/** Antenora without the sword. Down on the lake the arm dies in seconds; up on the blocks it comes back. So: warm, drop, strike, climb. */
export function yard(k: Ring, foe: Foe): Trigger[] {
  k.spoke(237, 51, 63.4, 9); k.spoke(237, 68.6, 80, 9); LOCKS.forEach((q, i) => pane(k, `yoke${i}`, 237 + i * 2, 66, 1.4, 5.4, 7.6)); k.spoke(239, 51, 63.4, 9); k.spoke(239, 68.6, 80, 9);
  foe('d1', 'brute', polar(196, 60, L), 0, 'antenora', { patrol: [polar(192, 60, L), polar(208, 60, L)] }); foe('d2', 'brute', polar(210, 74, L), 0, 'antenora', { patrol: [polar(222, 73.5, L), polar(196, 74, L)] });
  return [
    { id: 'high', zone: near(186, 66, L + 5.6, 7, 5), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Two locks hold the way. Up here your arm comes back: drop on the brutes from above.' }] },
    { id: 'mid', zone: near(215, 68, L + 5.6, 5, 5), actions: [{ do: 'checkpoint' }] },
...LOCKS.map((q, i): Trigger => ({ id: `lock${i}`, zone: near(q.a, q.r, L, 4), interact: 'Break the ice from the lock', actions: [{ do: 'switch', id: `yoke${i}`, on: false }, { do: 'heal' }, { do: 'checkpoint' }] })),
    { id: 'quiet', zone: near(243, 66, L, 9), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Go on into the quiet' }] },
  ];
}

/** Beyond Ugolino, without the great leap. Walls cut the ring into chambers; the only road is the one you push over. */
export function bridges(k: Ring): Trigger[] {
  const mid = (f: { a: number; to?: number }) => (f.a + f.to!) / 2, out: Trigger[] = [], blocks = [...new Set(FALLS.map(f => f.a)), 307];
  for (const a of blocks) k.arc(a, 65.5, L + FALL.top, 4, 4.4, { m: 'ice', climb: true, h: FALL.top + 1 });
  for (const f of FALLS) if (f.to) {
    const m = mid(f), b = k.arc(m, 65.4, L + FALL.top, FALL.length, 2.4, { m: 'unseen', h: 0.9, id: `${f.id}-road` }); b.off = true; b.skin = 'ice';
    k.spoke(m, 51, 63.4, 9); k.spoke(m, 67.4, 80, 9); k.arc(m, 65.4, L + 4.6, 1.8, 5, { m: 'ice', h: 5.6 });
    const lid = k.arc(m, 65.4, L + 9, 1.2, 4.6, { m: 'unseen', h: 4.4, id: `${f.id}-lid` }); lid.hidden = false; lid.skin = 'ice';
  }
  // One more shard, and it does not point at the road.
  { const b = k.arc(BRANCA.a, 73, L + FALL.top, 2.4, 11, { m: 'unseen', h: 0.9, id: 'fallb-road' }); b.off = true; b.skin = 'ice'; k.arc(BRANCA.a, 81.6, L + FALL.top, 6, 6.6, { m: 'ice', h: FALL.top + 1 }); }
  k.to('run', 268, 65.5, L);
  for (const f of FALLS) {
    const toward = f.to ? polar(f.a + 1.1, f.r, L + FALL.top) : polar(f.a, f.r + 1.4, L + FALL.top);
    out.push({ id: f.id, zone: { c: { ...toward, y: L + FALL.top + 0.8 }, h: at(1.5, 1.4, 1.5) }, interact: f.to ? 'Push the shard over' : 'Push this one toward the wall', actions: [{ do: 'checkpoint' }] }, { id: `${f.id}-down`, after: f.id, delay: 1.1, actions: [{ do: 'switch', id: `${f.id}-road`, on: true }, ...(f.to ? [{ do: 'switch' as const, id: `${f.id}-lid`, on: false }] : [])] });
    if (f.to) { if (f.id === 'fall0') k.to('climb', f.a, f.r, L + FALL.top); k.go('interact', toward.x, toward.y, toward.z); k.wait(toward.x, toward.y, toward.z, `${f.id}-down`, 1.6); k.to('run', mid(f), 65.4, L + FALL.top); k.to('run', f.to, 65.5, L + FALL.top); }
  }
  k.to('run', 316, 65.5, L); k.to('run', 326, 65.5, L); k.to('run', 340, 65, L);
  out.push({ id: 'chamber', zone: near(271, 65.5, L, 10), after: 'ugolino', actions: [{ do: 'checkpoint' }, { do: 'verb', verb: 'assist', on: false }, { do: 'objective', text: 'Find a way between the walls' }, { do: 'hint', text: 'The great leap is gone. Something here will have to fall for you.' }] });
  out.push({ id: 'branca', zone: near(BRANCA.a, 80.2, L + FALL.top, 4, 4), interact: 'Look at the one behind the wall', actions: [{ do: 'cutscene', id: 'cocytus-branca' }, { do: 'checkpoint' }] });
  return out;
}

/** Ptolomea. The first voice tells the truth and the second lies; then two of three lie; then all of them do, and the way is one nobody mentions. */
export function oaths(k: Ring): Trigger[] {
  const wall = (a: number, r0: number, r1: number, h = 9) => k.spoke(a, r0, r1, h);
  wall(336, 8, 35.4); wall(336, 40.6, 52); pane(k, 'gate1', 336, 38, 1.4, 5.4, 7.6);
  wall(313, 8, 25.4); wall(313, 30.6, 52); pane(k, 'gate2', 313, 28, 1.4, 5.4, 7.6);
  wall(291, 8, 24.4); wall(291, 30.6, 52); k.arc(291, 27.5, L + 5.4, 3, 6.6, { m: 'ice', h: 6.4 }); k.arc(296.8, 27.5, L + 5.2, 3.4, 4, { m: 'ice', climb: true, h: 6.2 });
  k.to('run', 350, 60, L); k.to('run', 353, 49, L);
  const say = OATHS.map((o): Trigger => ({ id: o.id, zone: near(o.a, o.r, L, 4.4), interact: 'Swear to open his eyes', ...(o.door ? {} : { lie: true }), actions: o.door
    ? [{ do: 'switch', id: o.door, on: false }, { do: 'checkpoint' }, { do: 'hint', text: 'He kept his word. You have not kept yours.' }]
    : [{ do: 'hurt', damage: 20 }, { do: 'hint', text: 'He lied. Hold your sense: a false offer goes silent.' }] }));
  const [o1, , , , o5] = OATHS; k.to('interact', o1.a, o1.r - 1.2, L); k.to('run', 339, 38, L); k.to('run', 332, 38, L); k.to('run', 326, 30, L); k.to('interact', o5.a, o5.r + 1.2, L); k.to('run', 318, 28, L); k.to('run', 308, 28, L); k.to('climb', 296.8, 27.5, L + 5.2); k.to('run', 291, 27.5, L + 5.4); k.to('run', 284, 29, L);
  return [
    { id: 'plain', zone: near(353, 47, L, 11), after: 'chamber', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Voices on the ice offer a way for a promise' }, { do: 'hint', text: 'Not all of them mean it.' }] },
    { id: 'voices2', zone: near(330, 38, L, 8), actions: [{ do: 'checkpoint' }] },
    { id: 'voices3', zone: near(308, 28, L, 8), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Listen with your sense. Then look for yourself.' }] },
    { id: 'over', zone: near(287, 28, L, 6, 5), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Someone is crying out on the ice' }] },
    ...say,
  ];
}
