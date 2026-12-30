import type { V3 } from '../sim/types.ts';
/** `offer` holds out the right forearm to be taken; `level` has the sword out, its point at somebody's breast; `sink` lets it fall; `beg` is on his knees with his face lifted; `hands` looks at his own two hands; `crawl` is on hands and knees.
 *  `fallen` lies face down and stays down; `wake` lies the same and pushes himself up on his forearms. */
export type Pose = 'stand' | 'kneel' | 'weep' | 'point' | 'reach' | 'fallen' | 'wake' | 'sit' | 'embrace' | 'frozen' | 'offer' | 'level' | 'sink' | 'beg' | 'hands' | 'crawl';
/** What is on somebody's mind: the face shows it, where the figure has one that lives (src/render/face). Left out, it follows from the pose. */
export type Mood = 'calm' | 'fear' | 'grief' | 'wrath' | 'awe' | 'scorn' | 'pain' | 'tender' | 'love' | 'sorrow';
/** Somebody in a shot. More of one kind are told apart by a number: `shade#2`. `eyes`: whom, by name, or what point he looks at. `hand`: the point his left hand is put to. `then`: what he does after that, in the order it happens. */
export interface Cast { who: string; p: V3; yaw: number; pose?: Pose; to?: V3; eyes?: string | V3; hand?: V3; mood?: Mood; then?: Act[] }
/** `at` and `by` are how far through the shot, 0 to 1. He walks to `to` between them, facing the way he goes unless `yaw` says otherwise. What is left out stays as it was; null lets the eyes or the hand go. With `by`, a hand already put somewhere moves on to the new point by then. */
export interface Act { at: number; by?: number; to?: V3; pose?: Pose; yaw?: number; eyes?: string | V3 | null; hand?: V3 | null; mood?: Mood }
/** `ref` = [canto, first line, last line] in content/poem/longfellow.json: the text must appear there verbatim (a test enforces it).
 *  A line without `ref` is our own writing and must set `ours`.
 *  `plain` is what the screen shows while the Italian is spoken: our own plain English for the same verses, copied from no translator. Older lines have theirs in plain.json. */
export interface Line { who: string; text: string; ref?: [number, number, number]; ours?: true; plain?: string }
export interface Shot { dur: number; from: V3; to?: V3; look: V3; lookTo?: V3; fov?: number; line?: Line; cast?: Cast[];
  /** The line that an earlier shot began is still being said over this one: speaker, listener, speaker again, on one breath. */ on?: true;
  /** What the props take this shot for, as a number of a shot and a share of it: [3, 3.5] is the first half of their fourth. So one thing that they do, such as a leap, can be seen in several pictures. Left out: the shot itself. */ cue?: [number, number];
  /** Set by `fit` on the shot that begins such a line: the shots together are long enough for it, so none is held for the reading. */ runs?: true }
export interface Choice { prompt: string; options: { id: string; text: string; ire: number; note: string }[] }
/** `teach`: what the scene should leave the player understanding, and where that reading comes from. */
export interface Scene { id: string; canto: string; teach: { point: string; source: string }; shots: Shot[]; choice?: Choice; /** Nothing stops for it: its lines are said over play, one after another (the action `talk`), and its shots are only the time they take. */ talk?: true }
