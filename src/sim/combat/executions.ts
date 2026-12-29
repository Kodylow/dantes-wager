/** Long finishers, as data: what happens when, what stops, what slows, what comes off, and where the lens stands. The sim takes `dur`, `kill`, `gap`, `stops` and `end` from here;
 *  `render/fight/execution.ts` plays the rest for any entry, so the end of a great foe can be one more row. Pure: no three.js, no clock, no dice of its own.
 *
 *  Places are on a stage: the hero begins at the origin and looks along -Z, his right is +X, and the foe stands `gap` metres before him looking back. */
import type { Lost } from '../types.ts';
import type { FoeKind } from './moves.ts';

export type P3 = readonly [number, number, number];
/** What a beat is, which says how it looks and sounds. */
export type BeatKind = 'start' | 'catch' | 'crack' | 'take' | 'stab' | 'pierce' | 'knee' | 'step' | 'tear' | 'lay' | 'hold' | 'cut' | 'slice' | 'boot' | 'fall' | 'slide' | 'climb' | 'wrench' | 'leap' | 'land' | 'lift' | 'slam' | 'press' | 'jaw' | 'pour' | 'rise' | 'burst';
export interface Beat {
  at: number; kind: BeatKind; /** Sim ticks for which both are held. */ ticks: number;
  /** Share of full speed, and for how many of the game's own seconds from here. */ slow?: readonly [number, number];
  /** What is taken off at this moment. The sim gives the body these when `at` is `kill`. */ lost?: readonly Lost[];
  /** Where it happens: a bone of one of them, or the point of a sword. */ on?: string;
  /** Which way the blood goes, on the stage. */ way?: P3;
}
export interface Shot {
  from: number; to: number;
  /** What `eye` and `look` are measured from, in stage axes: `stage` itself, or a bone (`foe.Neck1`), taken as it was when the shot began, or followed if `ride` is set. */ on: string; ride?: boolean;
  /** One point, or a move from the first to the second. */ eye: P3 | readonly [P3, P3]; look: P3 | readonly [P3, P3]; fov: number | readonly [number, number];
  /** 0 to 1: how the hand holds the camera. */ shake?: number; /** Radians the horizon leans. */ roll?: number; /** How soft the picture is before and behind what is looked at. */ blur?: number;
}
export interface Execution {
  id: ExecutionId; dur: number; kill: number; gap: number; stops: readonly { at: number; ticks: number }[]; beats: readonly Beat[]; shots: readonly Shot[];
  /** Where the hero has got to, on the stage, and degrees he has turned to his left. */ end: P3;
  on: readonly FoeKind[]; /** Clear floor needed about the foe, in metres. */ room: number;
}
export type ExecutionId = 'scissors' | 'colossus' | 'furnace';
const make = (e: Omit<Execution, 'stops'>): Execution => ({ ...e, stops: e.beats.filter(b => b.ticks > 0).map(b => ({ at: b.at, ticks: b.ticks })) });

export const EXECUTIONS: Record<ExecutionId, Execution> = {
  /** It strikes; he takes the arm, the sword, the leg and the head, in that order, and with its own steel. */
  scissors: make({
    id: 'scissors', dur: 4.4, kill: 3.4, gap: 1.2, end: [0.1, -1.95, 180], on: ['umbra'], room: 2.2,
    beats: [
      { at: 0, kind: 'start', ticks: 0 }, { at: 0.3, kind: 'catch', ticks: 4, on: 'foe.RightHand' }, { at: 0.7, kind: 'crack', ticks: 7, slow: [0.45, 0.12], on: 'foe.RightForeArm' }, { at: 1.1, kind: 'take', ticks: 0 },
      { at: 1.5, kind: 'stab', ticks: 7, slow: [0.5, 0.1], on: 'foe.LeftShin' }, { at: 1.74, kind: 'knee', ticks: 0, on: 'foe.RightShin' }, { at: 2.1, kind: 'step', ticks: 0 }, { at: 2.32, kind: 'tear', ticks: 3, on: 'foe.LeftShin' }, { at: 2.6, kind: 'lay', ticks: 0 },
      { at: 3.1, kind: 'hold', ticks: 0, slow: [0.25, 0.27] }, { at: 3.4, kind: 'cut', ticks: 6, slow: [0.5, 0.16], lost: ['head'], on: 'foe.Neck2', way: [0.75, 0.6, 0.4] }, { at: 3.9, kind: 'boot', ticks: 4, on: 'foe.Chest' }, { at: 4.22, kind: 'fall', ticks: 0, on: 'foe.Chest' },
    ],
    shots: [
      { from: 0, to: 0.3, on: 'stage', eye: [[-1.9, 1.2, 0.35], [-1.6, 1.3, 0.1]], look: [[0, 1.3, -0.65], [-0.05, 1.42, -0.65]], fov: 46 },
      { from: 0.3, to: 0.62, on: 'stage', eye: [[-1.05, 1.42, -0.85], [-0.95, 1.4, -0.75]], look: [-0.05, 1.5, -0.6], fov: 46, shake: 0.5, roll: 0.05, blur: 0.4 },
      { from: 0.62, to: 1.08, on: 'stage', eye: [[-0.95, 1.2, 0.3], [-0.85, 1.1, 0.24]], look: [0.02, 1.22, -0.72], fov: 48, shake: 0.8 },
      { from: 1.08, to: 1.46, on: 'stage', eye: [[-0.95, 0.42, -1.7], [-0.85, 0.36, -1.6]], look: [[-0.05, 1.45, -0.4], [0, 1.2, -0.6]], fov: 56, shake: 0.4 },
      { from: 1.46, to: 1.9, on: 'stage', eye: [[1.0, 0.34, -1.15], [1.05, 0.3, -1.1]], look: [[0.1, 0.62, -0.92], [0.1, 0.55, -0.95]], fov: 48, shake: 1, roll: 0.06, blur: 0.3 },
      { from: 1.9, to: 2.56, on: 'stage', eye: [[0.95, 0.85, 0.3], [0.55, 1.0, 0.3]], look: [[0.05, 0.95, -1.2], [0.02, 1.15, -1.3]], fov: 42, shake: 0.4 },
      { from: 2.56, to: 3.4, on: 'stage', eye: [[-0.4, 1.3, 0.35], [-0.26, 1.42, -0.12]], look: [[0, 1.25, -1.3], [0, 1.32, -1.3]], fov: [42, 40], shake: 0.25, blur: 0.5 },
      { from: 3.4, to: 3.86, on: 'stage', eye: [[-0.62, 0.5, 0.0], [-0.8, 0.5, 0.35]], look: [[0.1, 1.62, -1.35], [0.05, 1.2, -1.35]], fov: 60, shake: 1, roll: 0.05 },
      { from: 3.86, to: 4.4, on: 'stage', eye: [[-1.7, 0.4, 0.05], [-1.85, 0.5, 0.35]], look: [[0, 0.9, -1.25], [0, 0.75, -1.2]], fov: 46, shake: 0.7 },
    ],
  }),
  /** The great one, from the ground up and over the top. */
  colossus: make({
    id: 'colossus', dur: 5.2, kill: 3.4, gap: 2.2, end: [0, -0.2, 180], on: ['brute'], room: 3.4,
    beats: [
      { at: 0, kind: 'start', ticks: 0 }, { at: 0.4, kind: 'slide', ticks: 5, slow: [0.35, 0.12], on: 'foe.RightShin', way: [-0.6, 0.3, 0.4] }, { at: 0.9, kind: 'knee', ticks: 3, on: 'foe.RightShin' }, { at: 1.2, kind: 'climb', ticks: 0 },
      { at: 1.6, kind: 'stab', ticks: 8, slow: [0.4, 0.1], on: 'hero.tip', way: [0, 0.7, -1] }, { at: 2.6, kind: 'hold', ticks: 0, slow: [0.25, 0.25] }, { at: 3.0, kind: 'wrench', ticks: 6, on: 'hero.tip' },
      { at: 3.4, kind: 'land', ticks: 8, slow: [0.4, 0.16], on: 'foe.Chest', way: [0.3, 0.5, 1] }, { at: 4.5, kind: 'fall', ticks: 0, on: 'foe.Chest' },
    ], shots: [],
  }),
  /** Fire goes in and has to come out. */
  furnace: make({
    id: 'furnace', dur: 4.6, kill: 4.1, gap: 1.2, end: [0, 0.5, 180], on: ['umbra'], room: 2.6,
    beats: [
      { at: 0, kind: 'start', ticks: 0 }, { at: 0.3, kind: 'catch', ticks: 4, on: 'foe.Neck1' }, { at: 0.8, kind: 'lift', ticks: 0 }, { at: 1.4, kind: 'slam', ticks: 8, on: 'foe.Chest' }, { at: 1.6, kind: 'press', ticks: 2, on: 'foe.Chest' },
      { at: 1.9, kind: 'pierce', ticks: 6, on: 'foe.RightHand' }, { at: 2.4, kind: 'jaw', ticks: 0, on: 'foe.Head' }, { at: 2.8, kind: 'pour', ticks: 0, slow: [0.45, 0.4], on: 'foe.Head' }, { at: 3.2, kind: 'hold', ticks: 0, slow: [0.25, 0.3], on: 'foe.Chest' },
      { at: 3.8, kind: 'rise', ticks: 0 }, { at: 4.1, kind: 'burst', ticks: 6, slow: [0.35, 0.3], lost: ['half'], on: 'foe.Chest', way: [0, 1, 0] },
    ], shots: [],
  }),
};
/** What the moment offers. `last`: the one before, so that none comes twice running. `chance`: the sim's own seeded number. */
export interface Moment { kind: FoeKind; /** One of the many: they are never worth so long. */ common: boolean; lying: boolean; /** Metres of clear floor about the foe. */ room: number; /** 0 to 3. */ tier: number; /** A bowl, a pool, or fire in his hand. */ fire: boolean; /** Foes still standing near, this one not counted. */ others: number; last: string | null; /** Seconds since the last one. */ since: number; chance: () => number }
/** Which one fits, or null for a short finisher. The last of a crowd always gets one; in the thick of it they are rare, for nobody wants the fight taken from him. */
export function pick(m: Moment): ExecutionId | null {
  if (m.common || m.lying) return null; const fit = (Object.values(EXECUTIONS) as Execution[]).filter(e => e.on.includes(m.kind) && e.room <= m.room && (e.id !== 'furnace' || m.fire || m.tier >= 2)); if (!fit.length) return null;
  const only = fit.length === 1 && fit[0].id === m.last, fresh = fit.filter(e => e.id !== m.last); if (only && m.since < 40 || !fresh.length && !only) return null;
  const want = m.others === 0 ? 1 : m.since < 12 ? 0 : Math.min(0.85, 0.3 + m.tier * 0.15 + (m.kind === 'brute' ? 0.3 : 0) - Math.min(0.2, m.others * 0.04)); if (m.chance() >= want) return null;
  const from = fresh.length ? fresh : fit, hot = from.find(e => e.id === 'furnace' && m.fire); return hot && m.chance() < 0.6 ? hot.id : from[Math.min(from.length - 1, Math.floor(m.chance() * from.length))].id;
}
/** Share of full speed at second `t` of an execution. In over a fiftieth of a second, out at once: a kill snaps. */
export function pace(e: Execution, t: number): number {
  let r = 1; for (const b of e.beats) if (b.slow && t >= b.at && t < b.at + b.slow[1]) { const into = Math.min(1, (t - b.at) / 0.02 + 0.25), out = Math.min(1, (b.at + b.slow[1] - t) / 0.02 + 0.25); r = Math.min(r, 1 - (1 - b.slow[0]) * Math.min(into, out)); } return r;
}
