/**
 * The way back. Down the side of the hill that no gate opens on, away from the light, wall by wall.
 * Every art that carried you up is met again with its sense reversed: the scale is run downward, the sigh is at your back,
 * the false floor is the one you want, the heaven sinks, and the line unmakes itself behind you.
 */
import { at, Kit } from '../kit.ts';
import { BALCONY, block, DOWN, go, H, k, pipe, PIPES, pipeAt, pol, R, STAIR, THICK, wallTop } from './castle.ts';

const inner = (i: number) => R[i] - THICK, a = DOWN;
/** The highest pipe on this side: a blind leap from the lookout ends on it. */
export const SCALE = { a: pipeAt(25), r: PIPES, y: H[5] + pipe(1) + 0.5 };
export const NIGHT = { period: 4.4, on: 3, phase: 2.2, zone: { c: pol(a, 73, 0, wallTop(5) - 1), h: at(9, 6, 9) } };

// VI. Down the scale: thirteen pipes, capped, each lower than the last, and each step shorter than the one before.
for (let i = 25; i >= 12; i--) block('cap', pipeAt(i), PIPES, 0, H[5] + pipe(i / 25) + 0.5, i === 25 ? 3 : 2, 2.4, 0.5, { id: `cap${i}`, off: true });
go('run', 0, BALCONY.r + 2, 0, BALCONY.y); go('leap', SCALE.a, SCALE.r, 0, SCALE.y, 2);
for (let i = 24; i >= 12; i -= 2) go('run', pipeAt(i), PIPES, 0, H[5] + pipe(i / 25) + 0.5);
go('run', pipeAt(12), R[5] - THICK / 2, 0, wallTop(5)); go('run', a, R[5] - THICK / 2, 0, wallTop(5));

// V. The sigh at your back.
export const PERCH = { r: 76, y: H[4] + 9.4 };
block('verge', a, 71, 0, H[4] + 1.4, 9, 9, 1.4);
block('apart', a, PERCH.r, 0, PERCH.y, 3.4, 3.4, 9.4, { climb: true }); go('gust', a, PERCH.r, 0, PERCH.y); go('run', a, R[4] - THICK / 2, 0, wallTop(4));

// IV. The false floor is the way down: stand on it, and wait.
export const LIDS = [{ r: 90.6, y: wallTop(4) - 1, to: H[3] + 9 }, { r: 97, y: H[3] + 8.8, to: H[3] + 4.2 }];
LIDS.forEach((l, i) => {
  block('lid', a, l.r, 0, l.y, 3.8, 3.8, 0.7, { id: `lid${i}` }).lie = { delay: 0.7, back: 4 };
  block('under', a, l.r, 0, l.to, 4, 4, l.to - H[3], { climb: true }); go('run', a, l.r, 0, l.y); go('run', a, l.r, 0, l.to);
});
go('run', a, R[3] - THICK / 2, 0, wallTop(3));

// III. A heaven that only sinks, and comes back up for nobody but the next.
{
  const y = wallTop(3) - 0.3, dark = (id: string, r: number, t: number, top: number, run: [number, number, number], phase: number) => { const s = block('dark', a, r, t, top, 3.4, 3.4, 1.2, { id }), p = pol(a, r, t), q = pol(a, r + run[0], t + run[1]); return k.mover(s, [at(0, 0, 0), at(q.x - p.x, run[2], q.z - p.z)], { id: `sinks-${id}`, speed: 2.6, pause: 1.8, phase }); };
  // Two of them, and they meet halfway down: change there, or be carried back up into the light.
  k.ride(dark('dark0', R[3] + 2.4, 0, y, [7, 0, -4], 0), 1, 1); k.ride(dark('dark1', R[3] + 9.4, 4.2, y - 4.4, [7, 0, -4], 5.2), 1, 1); go('run', a, R[2] - THICK / 2, 4, wallTop(2)); go('run', a, R[2] - THICK / 2, 0, wallTop(2));
  // On foot: down the face of a crag, over the floor, and up another.
  block('apart', a, R[3] + 1.6, -6, H[2] + 7, 3, 3, 7, { climb: true }); block('apart', a, inner(2) - 2, -6, wallTop(2), 3, 3, wallTop(2) - H[2], { climb: true });
}

// II. The line, unmade as you run it. Do not stop.
export const LAST_LINE: { r: number; t: number; y: number }[] = [];
for (let i = 0; i < 5; i++) {
  const r = R[2] + 2.4 + i * 3.5, t = i * 1.1, y = wallTop(2) - 1 - i * 1.7; LAST_LINE.push({ r, t, y });
  // Two stones hold, one half way and one at the end, and they are how you get out of the court if you fell.
  if (i % 2 === 0 && i) block('apart', a, r, t, y, i === 4 ? 3 : 2.6, i === 4 ? 3 : 2.6, y - H[1], { climb: true }); else block('last', a, r, t, y, 1.6, 3, 0.4, { id: `last${i}` }).lie = { delay: 0.6, back: 4 }; go(i % 2 === 0 && i ? 'climb' : 'run', a, r, t, y);
}
go('run', a, R[1] - THICK / 2, 4.4, wallTop(1));

// I. Into the stream you crossed to come in, and round to a stair with no light on it.
export const FALL = pol(a, 166);
/** You have to turn round to climb it, and there is the whole hill and the fire on it. */
export const STONE = { r: R[1] - 4.3, y: wallTop(1) + 8.4 };
block('apart', a, STONE.r, 0, STONE.y, 2.6, 2.6, STONE.y - H[1], { climb: true }); go('run', a, R[1] - 0.7, 0, wallTop(1), 0.5); go('climb', a, STONE.r, 0, STONE.y);
go('leap', a, 166, 0, 0, 2); go('run', 346, 186, 0, 0); { const x = STAIR.x; k.go('run', x - 1, 0, 199); k.go('run', x, 0, 197); k.go('interact', x, -4, 185.6); }

// ---------------------------------------------------------------- the hard secret: back up the other half of the scale, against the sighs. Orpheus (4.140) is at the top of it
export const ORPHEUS = { a: pipeAt(0), r: PIPES, y: H[5] + pipe(0) + 0.5 };
/** The sigh there runs down the scale, so this is the one place where you leap while the air is still. */
export const BREATH = { ...{ period: 4.4, on: 2.2, phase: 0 }, zone: { c: pol(pipeAt(4), PIPES, 0, H[5] + 22), h: at(18, 12, 18) } };
/** The stones over the pipes are laid only once you have been to the lookout: nobody gets down this way first. */
export const CAPS = [...Array.from({ length: 14 }, (_, i) => 25 - i), 10, 8, 6, 4, 2].map(i => `cap${i}`);
export const orpheus = new Kit();
{
  const up = (mode: 'run' | 'climb', i: number, y: number) => { const p = pol(pipeAt(i), PIPES, 0, y); orpheus.go(mode, p.x, y, p.z); };
  up('run', 12, H[5] + pipe(12 / 25) + 0.5);
  for (const i of [10, 8, 6, 4, 2]) { const y = H[5] + pipe(i / 25) + 0.5; block('cap', pipeAt(i), PIPES, 0, y, 1.8, 2.2, i > 8 ? 0.5 : 4.6, { climb: i <= 8, id: `cap${i}`, off: true }); up(i > 8 ? 'run' : 'climb', i, y); }
  block('apart', ORPHEUS.a, ORPHEUS.r, 0, ORPHEUS.y, 3.6, 4, 5.4, { climb: true, id: 'orpheus-seat' }); up('climb', 0, ORPHEUS.y);
}
