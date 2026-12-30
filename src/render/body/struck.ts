/** Men who are struck, from takes of a filmed stuntman (`man/...`, tools/swordsman). They were laid down at half speed, so they run at twice their own clock. Which one it is, is the blade's to say. */
import type { Enemy } from '../../sim/sim.ts';
import type { Pain } from '../../sim/combat/fight.ts';
import type { Side, Way } from '../../sim/combat/moves.ts';
import type { Act } from './takes.ts';

/** `at`: the second of the take at which it goes into him. `mirror`: the same man seen in a glass, for the other side. */
interface Shot { clip: string; at: number; mirror?: boolean; pace?: number }
/** He is let into the take where the stuntman has begun to give way. Sooner, and a man struck as he crouches would first stand up. */
const IN = 0.26, PACE = 2.2;
const act = (s: Shot): Act => ({ takes: [{ at: 0, clip: s.clip, map: [[0, s.at + IN], [0.1, s.at + IN + 0.1 * (s.pace ?? PACE)]], rate: s.pace ?? PACE, span: 0.16, loose: true, mirror: s.mirror }], go: [[0, 0], [1, 0]] });
const reel = (s: Shot): Act => { const a = act(s); return { ...a, takes: a.takes.map(t => ({ ...t, loose: false })) }; };
const S = (clip: string, at: number, mirror = false, pace = PACE): Shot => ({ clip: `man/${clip}`, at, mirror, pace });
/** Sides are his own: a blade that goes to its holder's left comes in on the left of whoever faces him. */
const FALLS: Record<'down' | 'thrust' | 'left' | 'right' | 'up', readonly Shot[]> = {
  down: [S('drop', 0.24), S('drop2', 0.24)],
  thrust: [S('fold', 0.2), S('sink', 0.24)],
  right: [S('spin', 0.4), S('fold', 0.2), S('spin2', 0.5)],
  left: [S('spin', 0.4, true), S('fold', 0.2, true), S('spin2', 0.5, true)],
  up: [S('sink', 0.24), S('drop', 0.24, true)],
};
/** From behind, away from the blow: thrown on his face by one that comes down or goes in between the shoulders, and his hips taken from under him by one across the small of the back. */
const BEHIND: Record<'over' | 'across', readonly Shot[]> = { over: [S('fell', 0.22), S('fell2', 0.22)], across: [S('reap', 0.22, false, 2.8), S('reap2', 0.22), S('reap', 0.22, true, 2.8), S('reap2', 0.22, true)] };
const REELS: Record<'front' | 'left' | 'right' | 'open', readonly Shot[]> = {
  front: [S('chest', 0.24), S('chest', 0.24, true)], left: [S('ribsL', 0.24), S('ribsL2', 0.4)], right: [S('ribsR', 0.4), S('ribsR2', 0.5)], open: [S('wide', 0.3), S('wide2', 0.5)],
};
export const STRUCK_ACTS: Record<string, Act> = {
  ...Object.fromEntries(Object.entries(FALLS).flatMap(([k, v]) => v.map((s, i) => [`struck/fall/${k}/${i}`, act(s)]))),
  ...Object.fromEntries(Object.entries(BEHIND).flatMap(([k, v]) => v.map((s, i) => [`struck/fall/${k}/${i}`, act(s)]))),
  ...Object.fromEntries(Object.entries(REELS).flatMap(([k, v]) => v.map((s, i) => [`struck/stagger/${k}/${i}`, reel(s)]))),
};
const next: Record<string, number> = {}, one = (kind: string, n: number) => { const i = next[kind] = ((next[kind] ?? -1) + 1) % n; return `struck/${kind}/${i}`; };
const across = (way: Way) => way === 'left' || way === 'right' || way === 'up' || way === 'down' || way === 'thrust' ? way : 'right';
/** How he dies on his feet, or null where no take fits: with nothing left to stand on, his own weight has him at once. */
export function fallOf(e: Pick<Enemy, 'lost' | 'blow'>, side: Side): string | null {
  if (!e.blow || e.lost.some(l => l === 'half' || l === 'legL' || l === 'legR')) return null;
  const w = e.blow.way; if (side === 'back') { const b = w === 'left' || w === 'right' || w === 'round' ? 'across' : 'over'; return one(`fall/${b}`, BEHIND[b].length); }
  const k = across(w); return one(`fall/${k}`, FALLS[k].length);
}
/** How he reels and lives. `open`: his blade was beaten aside. */
export function reelOf(p: Pick<Pain, 'way' | 'side'>, open: boolean): string | null {
  if (p.side === 'back') return null; const k = open ? 'open' : p.side !== 'front' ? p.side : p.way === 'left' || p.way === 'right' ? p.way : 'front'; return one(`stagger/${k}`, REELS[k].length);
}
/** Seconds after which he is let go whatever he is doing, and how high his hips may still be, in lengths of what they stand at, when his own weight takes over from the take. */
export const LET_GO = { most: 1.1, hips: 0.42 } as const;
