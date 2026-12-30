import type { EnemyKind, EnemySpawn, Strikes, Trigger, V3, Zone } from '../../sim/types.ts';
import { at, zone } from '../kit.ts';
import { BRANCA, FALL, FALLS, FANGS, LAKE as L, local, LOCKS, OATHS, polar, type Ring, ROLL, yawAt } from './plan.ts';
import { crack } from './wings.ts';

type Foe = (id: string, kind: EnemyKind, p: V3, yaw: number, group: string, o?: Partial<EnemySpawn>) => void;
const near = (a: number, r: number, y: number, w: number, h = 2.4): Zone => { const p = polar(a, r); return zone(p.x, y + h / 2 - 1, p.z, w, h, w); };
/** A sheet of clear ice that can be taken away: drawn by the stage, because the merged terrain cannot move. */
const pane = (k: Ring, id: string, a: number, r: number, w: number, d: number, h: number) => { const s = k.arc(a, r, L + h, w, d, { m: 'unseen', h: h + 1, id }); s.hidden = false; s.skin = 'ice'; return id; };

/** Caina without the sprint. A block of ice rocks along a lane in the wind; you cannot outrun it, so you go from niche to niche behind it. */
export function lane(k: Ring): Trigger[] {
  const a = ROLL.a, r = ROLL.r, wall = (x0: number, x1: number, r0: number, r1: number, h: number) => k.part(a, x0, x1, r0, r1, L - 1, L + h, { m: 'ice' });
  k.spoke(133.4, 78, 102); wall(-15, 15, 101.4, 103, 11);
  // Slabs thrust up on edge, a corner to the lane: whoever the block has shoved past his niche slides off them to one side or the other, and is not pinned flat behind a wall.
  for (const [x0, x1] of [[10.6, 15], [2.8, 7.2], [-5, -0.6]]) { const s = k.part(a, x0 + 0.65, x1 - 0.65, 108.1, 111.2, L - 1, L + 6, { m: 'ice' }); s.yaw = (s.yaw ?? 0) + Math.PI / 4; }
  const p = local(a, 11.5, r), q = local(a, -12.5, r), s = k.part(a, 9.4, 13.6, r - 2.1, r + 2.1, L + 0.06, L + 0.06 + ROLL.size); s.id = 'roller';
  k.mover(s, [at(0, 0, 0), at(q.x - p.x, 0, q.z - p.z)], { id: 'roll', speed: 7, pause: 1.1, hit: { damage: 22, knock: 6 } });
  const go = (x: number, rr: number, e?: number) => { const g = local(a, x, rr); k.go('run', g.x, L, g.z, e); /* the block may sweep him on into the next niche: then he goes round the wall and not at it */ k.route.at(-1)!.past = true; };
  go(15.6, 105.3); for (const x of [8.9, 1.1, -6.7]) { go(x, 105.3, 1.2); go(x, 108.8, 1.1); } go(-15.4, 105.3, 1.2); go(-18, 104);
  return [{ id: 'lane', zone: near(131, 105, L, 9), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Cross the ice toward the middle' }, { do: 'hint', text: 'You cannot outrun it. Follow it, and step aside.' }] }];
}

/** Antenora without the sword. Down on the lake the arm dies in seconds; up on the blocks it comes back. So: warm, drop, strike, climb. */
export function yard(k: Ring, foe: Foe): Trigger[] {
  k.spoke(234.6, 51, 63.4); k.spoke(234.6, 68.6, 80); LOCKS.forEach((_, i) => pane(k, `yoke${i}`, 234.6 + i * 2, 66, 1.4, 5.4, 12)); k.spoke(236.6, 51, 63.4); k.spoke(236.6, 68.6, 80);
  foe('d1', 'brute', polar(196, 60, L), 0, 'warder0', { patrol: [polar(192, 60, L), polar(206, 60, L)] }); foe('d2', 'brute', polar(214, 74, L), 0, 'warder1', { patrol: [polar(222, 73.5, L), polar(209, 74, L)] });
  return [
    { id: 'high', zone: near(186, 66, L + 5.6, 7, 5), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Two locks hold the way. Up here your arm comes back: drop on the brutes from above.' }] },
    { id: 'mid', zone: near(215, 68, L + 5.6, 5, 5), actions: [{ do: 'checkpoint' }] },
// The brute is the lock: while he stands, he stands on it.
    ...LOCKS.flatMap((q, i): Trigger[] => [{ id: `fell${i}`, cleared: `warder${i}`, actions: [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'hint', text: 'He was the guard of the lock. Break it now.' }] }, { id: `lock${i}`, zone: near(q.a, q.r, L, 4), after: `fell${i}`, interact: 'Break the ice from the lock', actions: [{ do: 'switch', id: `yoke${i}`, on: false }, { do: 'checkpoint' }] }]),
    { id: 'quiet', zone: near(243, 66, L, 9), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Go on into the quiet' }] },
  ];
}

/** Beyond Ugolino, without the great leap. Walls cut the ring into chambers; the only road is the one you push over. */
export function bridges(k: Ring): Trigger[] {
  const mid = (f: { a: number; to?: number }) => (f.a + f.to!) / 2, out: Trigger[] = [], blocks = [274, 285, 296, 307];
  for (const a of blocks) k.arc(a, 65.5, L + FALL.top, 4, 4.4, { m: 'ice', climb: true, h: FALL.top + 1 });
  for (const f of FALLS) if (f.to) {
    const m = mid(f), len = f.road ?? FALL.length, b = k.arc(m - (FALL.length - len) / 2 / 65.4 * 57.3, 65.4, L + FALL.top, len, 2.4, { m: 'unseen', h: 0.9, id: `${f.id}-road` }); b.off = true; b.skin = 'ice';
    k.spoke(m, 51, 63.4); k.spoke(m, 67.4, 80); k.arc(m, 65.4, L + 4.6, 1.8, 5, { m: 'ice', h: 5.6 });
    const lid = k.arc(m, 65.4, L + 13, 1.2, 4.6, { m: 'unseen', h: 8.4, id: `${f.id}-lid` }); lid.hidden = false; lid.skin = 'ice';
  }
  // One more shard, and it does not point at the road.
  { const b = k.arc(BRANCA.a, 73, L + FALL.top, 2.4, 11, { m: 'unseen', h: 0.9, id: 'fallb-road' }); b.off = true; b.skin = 'ice'; k.arc(BRANCA.a, 81.6, L + FALL.top, 7, 7.6, { m: 'ice', h: FALL.top + 1 }); }
  k.to('run', 268, 65.5, L);
  for (const f of FALLS) {
    const toward = f.to ? polar(f.a + 1.1, f.r, L + FALL.top) : polar(f.a, f.r + 1.4, L + FALL.top);
    out.push({ id: f.id, zone: { c: { ...toward, y: L + FALL.top + 0.8 }, h: at(1.5, 1.4, 1.5) }, interact: f.to ? 'Push the shard over' : 'Push this one toward the wall', actions: [{ do: 'checkpoint' }] }, { id: `${f.id}-down`, after: f.id, delay: 1.1, actions: [{ do: 'switch', id: `${f.id}-road`, on: true }, ...(f.to ? [{ do: 'switch' as const, id: `${f.id}-lid`, on: false }] : [])] });
    if (f.to) { if (f.id === 'fall0') k.to('climb', f.a, f.r, L + FALL.top); k.go('interact', toward.x, toward.y, toward.z); k.wait(toward.x, toward.y, toward.z, `${f.id}-down`, 1.6); if (!f.road) k.to('run', mid(f), 65.4, L + FALL.top); k.to('run', f.to, 65.5, L + FALL.top); }
    if (f.id === 'fall0') crack(k);
  }
  out.push({ id: 'chamber', zone: near(271, 65.5, L, 10), after: 'ugolino', actions: [{ do: 'checkpoint' }, { do: 'verb', verb: 'assist', on: false }, { do: 'objective', text: 'Find a way between the walls' }, { do: 'hint', text: 'The great leap is gone. Something here will have to fall for you.' }] });
  out.push({ id: 'split', zone: near(285, 65.5, L + FALL.top, 4), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'Wind, where there should be none. Stand behind the ice when it breathes.' }] }, { id: 'branca', zone: near(BRANCA.a, 80.2, L + FALL.top, 4, 4), interact: 'Look at the one behind the wall', actions: [{ do: 'cutscene', id: 'cocytus-branca' }, { do: 'checkpoint' }] });
  return out;
}

/** Under the hanging ice. They come up out of the floor, more than one sword wants; but every step he takes brings the roof down where he is going, and it does not care who stands there. While he fights the cold gets no further with him. */
export function fangs(k: Ring, foe: Foe): { triggers: Trigger[]; strikes: Strikes[] } {
  const { gate, mid } = FANGS, p = polar(mid.a, mid.r, L); k.spoke(gate, 51, 62.4); k.spoke(gate, 68.6, 80); pane(k, 'gate0', gate, 65.5, 1.4, 6.6, 12); k.solids.find(q => q.id === 'gate0')!.hidden = true; // drawn as a curtain of icicles in props/cocytus/fangs.ts
  // Columns up into the roof: cover, and nowhere for him to stand out of their reach. The Ruled go up their flat sides.
  FANGS.posts.forEach(([a, r, w], i) => k.arc(a, r, L + 13, w, w, { m: 'ice', h: 14, id: `post${i}` }));
  // They come up all round him, more each time.
  const rise = (id: string, group: string, n: number) => { for (let i = 0; i < n; i++) { const a = 315.5 + (i * 7.7) % 23, r = 58.5 + (i * 5.3) % 14.5; foe(`${id}${i}`, 'umbra', polar(a, r, L), yawAt(a) + 1.57, group, { dormant: true, rank: 'common' }); } };
  rise('hang-a', 'fangs', 12); rise('hang-b', 'fangs2', 16); rise('hang-c', 'fangs3', 18);
  // And with the many, bodies that "a demon ... thereafter rules" (33.130-132): up the ice, and down on him.
  for (const [id, a, r, group] of [['hung1', 336, 63, 'fangs2'], ['hung2', 337, 68, 'fangs3'], ['hung3', 317, 62, 'fangs3']] as const) foe(id, 'umbra', polar(a, r, L), yawAt(a) + 1.57, group, { dormant: true, breed: 'ruled' });
  k.to('run', 314, 65.5, L); k.to('fight', 324, 65.5, L); { const w = polar(326, 65.5, L); k.wait(w.x, w.y, w.z, 'fanged', 6); } k.to('run', 334, 65.5, L); k.to('run', 340, 65.5, L); k.to('run', 347, 65.5, L);
  const over = zone(p.x, L + 5, p.z, 42, 14, 44);
  return {
    strikes: [{ id: 'fangs', what: 'weight', every: 2.4, warn: 1.1, radius: 3, damage: 9, all: true, zone: over }, { id: 'fangs-stray', what: 'weight', every: 5.5, warn: 1.1, radius: 2.8, damage: 9, all: true, hunts: true, zone: over }],
    triggers: [
      { id: 'hanging', zone: near(320.5, 65.5, L, 14), after: 'chamber', actions: [{ do: 'cutscene', id: 'cocytus-fangs' }] },
      { id: 'fangs', after: 'cocytus-fangs', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'fangs' }, { do: 'switch', id: 'antenora', on: false }, { do: 'strikes', id: 'fangs', on: true }, { do: 'strikes', id: 'fangs-stray', on: true }, { do: 'objective', text: 'Bring the ice down on them' }, { do: 'hint', text: 'It falls where you are going. Lead them under it.' }] },
      { id: 'fangs2', cleared: 'fangs', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'fangs2' }] },
      { id: 'fangs3', cleared: 'fangs2', actions: [{ do: 'checkpoint' }, { do: 'heal' }, { do: 'spawn', group: 'fangs3' }] },
      { id: 'fanged', cleared: 'fangs3', actions: [{ do: 'heal' }, { do: 'switch', id: 'antenora', on: true }, { do: 'strikes', id: 'fangs', on: false }, { do: 'strikes', id: 'fangs-stray', on: false }, { do: 'switch', id: 'gate0', on: false }, { do: 'checkpoint' }, { do: 'objective', text: 'Go on toward the voices' }] },
    ],
  };
}

/** Ptolomea. The first voice tells the truth and the second lies; then two of three lie; then all of them do, and the way is one nobody mentions. */
export function oaths(k: Ring): Trigger[] {
  const wall = (a: number, r0: number, r1: number, h = 13) => k.spoke(a, r0, r1, h);
  wall(6, 8, 52); wall(336, 8, 35.4); wall(336, 40.6, 52); pane(k, 'gate1', 336, 38, 1.4, 5.4, 12);
  wall(313, 8, 25.4); wall(313, 30.6, 52); pane(k, 'gate2', 313, 28, 1.4, 5.4, 12);
  wall(291, 8, 24.4); wall(291, 30.6, 52); k.arc(291, 27.5, L + 5.4, 3, 6.6, { m: 'ice', h: 6.4 }); k.arc(296.8, 27.5, L + 5.2, 3.4, 4, { m: 'ice', climb: true, h: 6.2 });
  k.to('run', 350, 60, L); k.to('run', 353, 49, L);
  // The rule nobody states until it has cost something: here only the ones who own what they did can be trusted.
  const OFFER: Record<string, string> = { o1: 'I killed my guest. Open my eyes and I open the wall', o2: 'I am here by mistake. Open my eyes', o3: 'I never hurt a guest. Swear, and you pass', o4: 'You are a good man. Swear, and you see the stars', o5: 'I sold them at my own table. Swear, and you pass', o6: 'I did nothing. Swear, and the wall falls', o7: 'It was the others, not me. Swear', o8: 'I can carry you out. Only swear' };
  const say = OATHS.map((o): Trigger => ({ id: o.id, zone: near(o.a, o.r, L, 4.4), interact: `“${OFFER[o.id]}”`, ...(o.door ? {} : { lie: true }), actions: o.door
    ? [{ do: 'switch', id: o.door, on: false }, { do: 'checkpoint' }, { do: 'hint', text: 'He owned what he did, and kept his word. You have not kept yours.' }]
    : [{ do: 'hurt', damage: 45 }, { do: 'hint', text: 'He lied. Nobody is here by mistake.' }] }));
  const [o1, , , , o5] = OATHS; k.to('interact', o1.a, o1.r - 1.2, L); k.to('run', 339, 38, L); k.to('run', 332, 38, L); k.to('run', 326, 30, L); k.to('interact', o5.a, o5.r + 1.2, L); k.to('run', 318, 28, L); k.to('run', 308, 28, L); k.to('climb', 296.8, 27.5, L + 5.2); k.to('run', 291, 27.5, L + 5.4); k.to('run', 284, 29, L);
  return [
    { id: 'plain', zone: near(353, 47, L, 11), after: 'chamber', actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Voices on the ice offer a way for a promise' }, { do: 'hint', text: 'Hold your sense: it strikes out a false offer.' }] },
    { id: 'voices2', zone: near(330, 38, L, 8), actions: [{ do: 'checkpoint' }] },
    { id: 'voices3', zone: near(308, 28, L, 8), actions: [{ do: 'checkpoint' }, { do: 'hint', text: 'If every voice lies, look for yourself.' }] },
    { id: 'over', zone: near(287, 28, L, 6, 5), actions: [{ do: 'checkpoint' }, { do: 'objective', text: 'Someone is crying out on the ice' }] },
    ...say,
  ];
}
