import type { CastMove } from '../arsenal/types.ts';
import type { Hit } from '../combat/moves.ts';

/** What each circle has that no other has. See docs/CIRCLES.md. */
export type BreedId = 'carried' | 'clasped' | 'hurler' | 'claw' | 'harpy' | 'entombed' | 'seer' | 'schicchi' | 'myrrha' | 'roller' | 'squanderer' | 'ram' | 'gorged' | 'tearer' | 'cur' | 'leaden' | 'cloven' | 'stung' | 'sullen' | 'ruled' | 'thief' | 'locked' | 'neutral';
/** Whoever has no blade in his hand: he turns nobody's with it, and never answers with one. */
export const UNARMED: readonly (BreedId | undefined)[] = ['schicchi', 'myrrha', 'squanderer', 'ram', 'gorged', 'tearer', 'cur', 'leaden', 'stung', 'sullen', 'ruled', 'thief', 'locked'];
const hit = (from: number, to: number, way: Hit['way'], dmg: number, poise: number, react: Hit['react'], push: number, stop: number, reach: number, arc: number): Hit => ({ from, to, way, dmg, poise, react, push, stop, reach, arc });
const still = { from: 0, to: 0, m: 0 }, own = { near: 0, far: 0, go: still, warp: 0, weight: 0 };
/** Weight 0: the ring on the ground never picks these. The breed begins them itself and moves the body through them. */
export const BREED_MOVES: Record<BreedId, Record<string, CastMove>> = {
  carried: {
    /** Hangs, turns, comes down through him and climbs away. */
    swoop: { ...own, tell: 'white', dur: 1.62, hits: [hit(0.96, 1.08, 'thrust', 22, 26, 'stagger', 2.2, 5, 1.7, 1.3)], track: 0.78, open: 1.1 },
    /** Thrown by the giant: he did not choose it. */
    missile: { ...own, tell: 'white', dur: 1.02, hits: [hit(0.52, 0.66, 'thrust', 40, 60, 'down', 4, 8, 1.7, 1.4)], track: 0.3, open: 0.68 },
  },
  clasped: { whirl: { ...own, tell: 'red', dur: 2.5, hits: [hit(1.06, 1.22, 'left', 22, 60, 'down', 3.4, 8, 2.1, Math.PI)], track: 0.82, open: 1.34 } },
  claw: {
    /** Down with the grappling hook out before him. */
    gaff: { ...own, tell: 'white', dur: 1.7, hits: [hit(0.98, 1.1, 'thrust', 26, 34, 'stagger', 3.4, 6, 1.9, 1.3)], track: 0.8, open: 1.14 },
    /** Two at once from two sides, and no blade stops both. If he is not there they have each other: "And grappled with him right above the moat" (22.138). */
    pincer: { ...own, tell: 'red', dur: 1.9, hits: [hit(1.12, 1.24, 'thrust', 30, 60, 'down', 4, 8, 1.8, Math.PI)], track: 0.86, open: 1.3 },
  },
  harpy: {
    /** Both feet out before her, and on past him. */
    rake: { ...own, tell: 'white', dur: 1.58, hits: [hit(0.92, 1.04, 'right', 17, 24, 'stagger', 2.4, 5, 1.8, 1.4)], track: 0.74, open: 1.06 },
    /** She comes lower and slower, claws open. Whoever is still there goes with her. */
    snatch: { ...own, tell: 'red', dur: 1.9, hits: [hit(1.16, 1.3, 'thrust', 6, 40, 'stagger', 0, 4, 1.7, Math.PI)], track: 0.94, open: 1.32 },
  },
  /** At a run, teeth first, "and by the nape / Seized with its teeth his neck, so that in dragging / It made his belly grate the solid bottom" (30.28-30). */
  schicchi: { maul: { ...own, tell: 'white', dur: 1.35, hits: [hit(0.72, 0.86, 'thrust', 28, 40, 'down', 1.5, 6, 1.5, 0.9)], track: 0.56, open: 0.88 } },
  myrrha: { maul: { ...own, tell: 'white', dur: 1.3, hits: [hit(0.68, 0.82, 'thrust', 16, 26, 'stagger', 2, 5, 1.5, 0.9)], track: 0.54, open: 0.84 } },
  /** He fights as any man of rank does, and what he touches burns. */
  entombed: { scorch: { tell: 'red', near: 0, far: 3, dur: 2.2, hits: [hit(1.02, 1.14, 'round', 20, 50, 'down', 3, 7, 2.5, Math.PI)], go: { from: 0.7, to: 0.95, m: 0.8 }, warp: 0.6, track: 0.8, open: 1.35, weight: 0.8 } },
  seer: {
    /** Three, one behind the other, each to where he will be by then. */
    foretold: { ...own, tell: 'white', dur: 3, hits: [], track: 1.7, open: 1.75 },
    /** Dante is within arm's length and so not to be seen: he strikes all about him, slowly. */
    grope: { ...own, tell: 'red', dur: 2.1, hits: [hit(0.98, 1.1, 'round', 18, 50, 'down', 3, 6, 2.4, Math.PI)], track: 0, open: 1.2 },
  },
  /** His chest to it, two steps back, and then all of him behind it. It has left his hands when it strikes. */
  roller: { shove: { ...own, tell: 'white', dur: 2.7, hits: [hit(1.36, 1.6, 'thrust', 32, 45, 'down', 4, 8, 1.6, 0.6)], track: 0.85, open: 1.7 } },
  /** One purse after another, over his head; and with none left, his hands. */
  squanderer: {
    fling: { ...own, tell: 'white', dur: 1.25, hits: [], track: 0.55, open: 0.7 },
    snatch: { tell: 'white', near: 0, far: 0, dur: 1.25, hits: [hit(0.52, 0.64, 'thrust', 16, 24, 'stagger', 1.6, 5, 1.7, 0.9)], go: { from: 0.34, to: 0.58, m: 1.4 }, warp: 0.8, track: 0.4, open: 0.66, weight: 0 },
  },
  /** Breast to breast, one behind the other: a step back, and through him. Alone: forehead first. */
  ram: {
    ram: { ...own, tell: 'red', dur: 2.3, hits: [hit(0.86, 1.4, 'thrust', 30, 60, 'down', 5, 8, 1.35, 1.1)], track: 0.62, open: 1.45 },
    /** Whoever has got to the side of them: once round, the two of them, with all they weigh in both backs. */
    whirl: { ...own, tell: 'red', dur: 1.6, hits: [hit(0.78, 1.16, 'round', 22, 50, 'down', 4, 7, 2.1, Math.PI)], track: 0, open: 1.2 },
    gore: { tell: 'white', near: 0, far: 0, dur: 1.3, hits: [hit(0.56, 0.7, 'thrust', 20, 32, 'stagger', 3, 6, 1.6, 0.9)], go: { from: 0.42, to: 0.64, m: 1.9 }, warp: 0.8, track: 0.4, open: 0.76, weight: 0 },
  },
  /** All that he is, from the hips; and both fists from over his head. */
  gorged: {
    bump: { tell: 'white', near: 0, far: 0, dur: 1.4, hits: [hit(0.54, 0.7, 'thrust', 24, 46, 'down', 5, 7, 1.7, 1)], go: { from: 0.46, to: 0.66, m: 1.1 }, warp: 0.6, track: 0.42, open: 0.78, weight: 0 },
    slam: { ...own, tell: 'red', dur: 2.2, hits: [hit(1.0, 1.14, 'thrust', 34, 70, 'down', 3, 9, 2.4, 0.8)], track: 0.8, open: 1.25 },
  },
  /** A hand to take hold and a hand to have it off; and both arms, and the teeth. */
  tearer: {
    rend: { tell: 'white', near: 0, far: 0, dur: 1.15, hits: [hit(0.42, 0.56, 'left', 17, 26, 'stagger', 1.6, 5, 1.7, 1)], go: { from: 0.32, to: 0.52, m: 1.35 }, warp: 0.8, track: 0.32, open: 0.62, weight: 0 },
    maul: { tell: 'red', near: 0, far: 0, dur: 1.7, hits: [hit(0.7, 0.84, 'thrust', 28, 50, 'down', 1.5, 8, 1.5, 0.9)], go: { from: 0.5, to: 0.76, m: 1.75 }, warp: 0.8, track: 0.48, open: 0.92, weight: 0 },
  },
  cur: { leap: { tell: 'white', near: 0, far: 0, dur: 1.25, hits: [hit(0.54, 0.72, 'thrust', 14, 24, 'stagger', 2.4, 5, 1.5, 1.1)], go: { from: 0.38, to: 0.82, m: 2.75 }, warp: 0.9, track: 0.36, open: 0.76, weight: 0 } },
  /** All of the lead at once: round him, or down with him under it. */
  leaden: {
    sweep: { ...own, tell: 'white', dur: 2.4, hits: [hit(0.92, 1.14, 'round', 24, 50, 'down', 3.5, 7, 2.3, 2)], track: 0.7, open: 1.3 },
    drop: { ...own, tell: 'red', dur: 1.6, hits: [hit(0.94, 1.08, 'down', 38, 70, 'down', 2, 10, 2.2, 0.7)], go: { from: 0.8, to: 1.06, m: 0.86 }, track: 0.7, open: 1.1 },
  },
  cloven: {},
  sullen: {},
  /** One arm, with the icicles of the sleeve before it; and all of him, from above. */
  ruled: {
    rake: { tell: 'white', near: 0, far: 0, dur: 1.4, hits: [hit(0.5, 0.64, 'left', 16, 28, 'stagger', 2, 5, 1.7, 1.1)], go: { from: 0.38, to: 0.6, m: 1.3 }, warp: 0.7, track: 0.4, open: 0.72, weight: 0 },
    drop: { ...own, tell: 'red', dur: 2.2, hits: [hit(0.98, 1.1, 'down', 26, 60, 'down', 3, 10, 1.5, 2)], track: 0.6, open: 1.12 },
  },
  /** Off the ground and "in that part whereat is first received / Our aliment" (25.84-85). In the shape he has stolen: Dante's third cut, and Dante's strong one. */
  thief: {
    dart: { tell: 'white', near: 0, far: 0, dur: 1.9, hits: [hit(0.74, 0.92, 'thrust', 8, 24, 'stagger', 0.6, 5, 1.2, 0.8)], go: { from: 0.6, to: 0.88, m: 2.9 }, warp: 0.7, track: 0.56, open: 0.98, weight: 0 },
    cuts: { tell: 'white', near: 0, far: 0, dur: 2.1, hits: [hit(0.66, 0.76, 'right', 13, 22, 'flinch', 0.8, 4, 2, 1), hit(1.14, 1.24, 'left', 15, 26, 'stagger', 1.4, 5, 2, 1)], go: { from: 0.4, to: 1.16, m: 1.5 }, warp: 0.7, track: 1, open: 1.34, weight: 0 },
    fell: { tell: 'red', near: 0, far: 0, dur: 2.4, hits: [hit(1.06, 1.18, 'down', 28, 56, 'down', 2.6, 8, 2.1, 0.7)], go: { from: 0.7, to: 1.06, m: 1.5 }, warp: 0.7, track: 0.84, open: 1.3, weight: 0 },
  },
  /** "Setting their teeth unto the note of storks" (32.35): that is heard first. */
  locked: { bite: { tell: 'white', near: 0, far: 0, dur: 1.6, hits: [hit(0.8, 0.9, 'thrust', 11, 30, 'stagger', 0, 5, 0.95, Math.PI)], go: still, warp: 0, track: 0.66, open: 0.94, weight: 0 } },
  /** On Dante, and on one of Dante's foes: no ring on the ground gives warning of the second. */
  neutral: {
    stoop: { ...own, tell: 'white', dur: 1.9, hits: [hit(1.06, 1.18, 'thrust', 18, 28, 'stagger', 2.6, 5, 1.8, 1.4)], track: 0.86, open: 1.24 },
    help: { ...own, tell: 'white', dur: 1.9, hits: [hit(1.06, 1.18, 'thrust', 0, 0, 'flinch', 0, 0, 0, 0)], track: 0.98, open: 1.24 },
  },
  /** Both arms, at whatever is before him. */
  stung: { lash: { tell: 'white', near: 0, far: 0, dur: 1.2, hits: [hit(0.44, 0.58, 'left', 15, 22, 'stagger', 1.6, 4, 1.7, 1)], go: { from: 0.24, to: 0.7, m: 2.1 }, warp: 0.6, track: 0.32, open: 0.66, weight: 0 } },
  hurler: { heave: { ...own, tell: 'white', dur: 2.2, hits: [], track: 1.1, open: 1.3 } },
};
export const BREED = {
  /** The Carried. `r`, `h`: how far from him and how high they ride. `v`: metres a second. `gap`: seconds between two dives, by how many ride. `foot`: seconds on foot before the wind has him again. */
  carried: { r: [7.5, 11], h: [2.5, 4.4], turn: 1.05, v: 12, pull: 30, gap: [2.4, 1.9, 1.5, 1.25, 1.1], foot: [5, 8], far: 14, warn: 0.5, lift: 9 },
  clasped: { r: 6.5, h: 2.7, spin: 7.5, half: 0.62, v: 10, every: [3.4, 5], foot: 9, heal: 9, whole: 0.25, meet: 2.1, /** Up on their stone: metres above it, how much faster they mend, how long they stay if nobody comes, and how near is near. */ hover: 1.5, brood: 2.2, stay: 26, found: 8 },
  /** The Malebranche. `pair`: seconds between two times that they come two at once. `apart`: how far round him two must be from each other. */
  claw: { r: [8.5, 11.5], h: [3, 5], v: 13.5, warn: 0.56, foot: [4, 6], every: [6.5, 9.5], apart: 1.7, dmg: 34, stun: 2.2 },
  /** The Harpies, "broad wings have they" (13.13): they wheel wide, out over the edge. `first`, `again`: seconds before one may carry him off, the first time and after that. `hang`: metres her feet are over his. `cut`, `cuts`, `rest`: what one cut takes from her, how many she can bear, seconds between them. `drop`: what the fall costs him. `glide`, `sink`, `bank`: how he brings her down; `drive`: straight down. `lost`: metres under the place he was taken from, where nothing can help him. `lip`: how far over them an edge may be that they still come down on. */
  harpy: { gap: [2.8, 2.4, 2, 1.75, 1.55], r: [10, 14], h: [3.4, 6.2], v: 12.5, warn: 0.5, foot: [3.5, 5], first: 5, again: 11, rise: 8.5, speed: 10, most: 7, hang: 1.5, cut: 14, cuts: 3, rest: 0.26, drop: 10, spare: 3, alone: 1.3, glide: 9.5, sink: 2.3, drive: 17, bank: 2.6, lost: 12, lip: 2.4, crush: 3.4, dmg: 46 },
  /** `wall`: he goes up a wall as high as this after Dante, as he does out of his tomb. `again`, `scald`: thrown up a second time within so many seconds, he is burnt, and thrown clear of it. `ash`: seconds he burns where he fell. `stir`: his fire rises. `climb`: he comes over the edge. `back`: the share of his life he has again. `reach`: how near the chest a blow meets the lid. `close`: seconds it takes to fall. `blast`: how fast the fire throws up whoever steps on it (4.6 m). */
  entombed: { ash: 2.2, stir: 1.6, climb: 1.9, back: 0.6, reach: 1.5, close: 0.3, blast: 14.2, again: 4, scald: 14, wall: 4.6 },
  /** `near`: closer than this he sees nothing. `step`: how he leaves the place where the thing will strike. `every`: seconds between his blind blows. */
  seer: { near: 3.8, step: 9, every: [1.1, 2] },
  /** The mad of the tenth ditch. `v`, `rush`: metres a second at a run, and at most as they bite. `turn`: how fast they come about. `by`, `wide`: how long and how far they go on past him. `from`, `to`: from how far they begin to bite. `every`: seconds between two bites, whoever's. `dazed`: after a wall. `hold`, `drags`: how long he has him by the neck, and how fast. `sheds`: how much of her life she loses before she is another; `lone`: how long she goes about without the other two; `ring`: where they stand up again. */
  mad: { hp: 230, v: 8.2, rush: 11, turn: 3, by: 0.85, wide: 10, from: 4.2, to: 8, every: [1.1, 1.9], dazed: 1.7, hold: 0.55, drags: 7, sheds: 56, lone: 4, ring: 8.5 },
  /** The hoarders. `r`: of the weight. `v`, `turn`: how he comes with it before him; `run`: how he goes after it. `from`, `to`: metres from which he sends it; `stand`: how far he draws back first; `loose`: when it leaves him; `speed`: least and most, `drag`: what the floor takes of it, `harm`: slower than this it hurts nobody. `cover`: how far to each side it hides him. `reach`, `aim`: how near a blow of Dante's sends it, and how far round he may look; `back`: how fast. `foot`, `spring`, `leap`: over the top. `dmg`, `own`, `poise`, `flat`: what it does to others, to him, and how long he lies open. `hurt`, `guard`: what it does to Dante. `fists`: seconds he fights without it; `tires`: how long he tries to come at it. `apart`, `stun`: two that send theirs from two sides. `sways`: how long a strong blow upon it stops him; `shoves`, `off`: how long and how fast he puts Dante off with it after that. `jams`: how long he leans against what will not give. `gives`: how fast one that lies about rolls aside before Dante. `sick`: how long he holds it without a way to send it. `feels`: how far before and behind it a weight feels the floor fall; `eases`: how much of the drag is left on a slope. */
  roller: { r: 0.8, v: 2.3, turn: 1.5, run: 5, from: 2.2, to: 9, stand: 4.4, every: [2.2, 3.4], loose: 1.05, speed: [6, 16], drag: 4.5, harm: 3, cover: 1.15, reach: 1.9, aim: 0.75, back: 13, foot: 0.3, spring: 6.6, leap: 6, dmg: 70, own: 62, poise: 120, flat: 2.6, hurt: 30, guard: 40, round: 3, fists: 3.5, tires: 6, apart: 1.9, stun: 2.4, sways: 0.5, shoves: 0.22, off: 7.5, jams: 0.7, gives: 2.4, sick: 5, blind: 1.4, feels: 1.5, eases: 0.2 },
  /** The squanderers. `purses`: how many he has. `v`: metres a second with all of them and with none. `near`, `far`: how close he lets Dante, how far he keeps. `from`, `to`: he throws from so far. `every`: seconds between two throws. `loose`: when it leaves his hand. `speed`, `falls`: over the ground, and what pulls it down. `r`: of a purse. `hurt`, `guard`: what it does to Dante. `home`, `own`, `poise`, `dazed`: sent back, how fast, and what it does. `lies`, `most`: seconds the gold lies there, how many heaps at once. `smells`: how near a hoarder sees it; `greed`: how fast he goes to it; `kneels`: how near; `eats`: seconds he is at it; `sated`: before he looks at more. `gone`: how long he keeps away after he has struck. */
  squanderer: { purses: 5, v: [3.4, 7.8], near: 5, far: 9, from: 3, to: 14, every: [1.7, 2.7], loose: 0.6, speed: 13, falls: 12, r: 0.3, hurt: 14, guard: 18, home: 20, own: 34, poise: 90, dazed: 1.6, lies: 9, most: 6, smells: 10, greed: 5.6, kneels: 0.75, eats: 2.6, sated: 5, gone: 2 },
  /** The Rams. `half`: metres from the seam to the middle of each. `v`, `turn`: how they walk and come round, bound. `near`: how close they come. `from`, `to`, `every`: how far off they ram, and how often. `goes`, `ends`, `rush`: when they go, when they stop, metres a second. `whirls`: when they go round. `butts`: seconds they are at each other's foreheads. `seam`: how far round to their side a blow has to come from (the sine); `ice`: what of it goes through a back; `cracks`: strong blows between them until they part; `thaws`: so much harm from fire; `gives`: with less than this share of life left in either, too. `tears`: what the parting costs each; `reels`: seconds they are out of it. `spite`: seconds until they next go for each other; `hates`: how fast; `dashed`, `stuns`: what that does to both; `between`: and to Dante, if he is there. `run`, `gores`: alone. */
  /** The Gorged. `v`, `hastes`, `runs`: his pace after Dante, after food, and with no room left. `smells`: how far off he knows of a body. `kneels`, `eats`, `swells`: seconds over each. `heals`: what one gives him. `most`: how many go into him. `holds`: seconds before he bursts by himself; `nigh`: how near Dante is when he lets go; `shakes`: seconds from then; `after`: seconds, if he is killed first. `wide`, `wider`: how far it goes, and how much more for each. `blast`: harm to Dante and to anyone else; `each`: more to Dante for each. */
  gorged: { v: 1.5, hastes: 2.3, runs: 3.6, turn: 2.6, smells: 11, cold: 38, balks: 2.5, kneels: 0.7, eats: 3.2, swells: 1.3, heals: 90, most: 3, holds: 6, nigh: 1.9, shakes: 0.95, after: 1.0, wide: 2.6, wider: 0.55, blast: [18, 80], each: 7, every: [1.4, 2.4] },
  /** The Tearers. `every`: seconds between two of their quarrels; `near`: how near two must be; `holds`: how long they have each other; `apart`: metres between them; `bite`, `astray`: what teeth and a stray hand cost; `spares`: life they leave one another. `run`, `again`: with Dante. */
  tearer: { every: [5, 8], near: 7, holds: [2.6, 4.2], apart: 0.92, bite: 9, astray: 14, spares: 14, run: 5.6, again: [1.2, 2.2] },
  /** The Curs. `hp`; `r`, `v`, `turn`: how they go round him; `leaps`: from how far; `every`: seconds between two. `deep`: metres under; `swims`, `up`: how fast and to how near he comes there; `wakes`: how far off he feels Dante; `rises`, `dives`, `stays`, `howls`: seconds; `mourns`: seconds before they howl again. */
  cur: { hp: 90, r: 4.6, v: 6.6, turn: 6, leaps: [2.4, 5.6], every: [1.1, 2], deep: 1.7, swims: 4.4, up: 3.2, wakes: 13, rises: 1.2, dives: 0.8, stays: 0.6, howls: 1.9, mourns: 6 },
  /** The Leaden. `sways`: seconds into a blow of his from which it can be turned against him; `behind`: how far round he can't see. `heavy`, `light`: what blows do to him as he lies; `splits`: the share of a man's life at which the cloak goes. `crush`: whoever he falls on. `falls`, `topples`, `lies`, `rises`: seconds. `drops`: how often he throws himself down. */
  leaden: { v: 1.15, turn: 1.5, reach: 2.3, every: [1.3, 2.3], sways: 0.5, behind: 1.9, heavy: 1.5, light: 0.8, splits: 0.28, crush: 60, falls: 1.1, topples: 0.9, lies: 3.4, rises: 1.8, drops: 0.45 },
  /** The Cloven. `least`: life that must stand open before he goes; `waits`: seconds since the last cut. `v`, `round`, `wide`: how he walks. `shuts`, `closes`: when it closes, and when he is about again. `torn`: seconds it stays open; `more`: what a cut on his walk costs him over again. */
  cloven: { least: 30, waits: 1.7, v: 1.75, round: 2.9, wide: 6.5, shuts: 0.7, closes: 1.1, torn: 7, more: 0.8 },
  /** The Stung. `v`, `turn`, `by`, `wide`: how he runs, and past; `eased`: slower without them. `lash`, `again`: from how far he strikes and how often anybody does. The hornets: `lives`, `flies`, `smells`; `keeps`: metres nearer another must be; `loses`: seconds before they find one again who has got away; `every`, `dmg`, `bites`, `flinch`: their sting, in him and in the dead; `sweeps`, `beats`: a stroke through them. */
  stung: { v: 5.6, turn: 3, by: 0.9, wide: 8, eased: 0.72, lash: [1.6, 3.8], again: [1.1, 1.9], lives: 9, flies: 5, smells: 16, keeps: 0.8, loses: 2.2, every: 0.75, dmg: 4, bites: 11, flinch: 0.55, sweeps: 2.3, beats: 5, dry: 5, mad: 1.45 },
  /** The Ruled. `up`, `climbs`, `hangs`: how high he goes, where the stone lets him, how fast, and how long he looks. `far`, `nigh`, `off`: how far from Dante the stone may stand and must, and how far off it he hangs. `leaps`, `goes`: from how far he falls on him, and when he lets go. `shaken`: what a blow up there costs him. `bears`: how much he takes on the floor before he breaks away. `lives`, `lies`, `again`: how often he is pulled up again, after how long, and with how much of him. `every`, `each`: before he climbs again; before his arm. */
  ruled: { hp: 170, sees: 22, r: 4.2, runs: 4.2, creeps: 1.5, up: [3.6, 2.7], climbs: 3.2, hangs: 1.1, far: 10, nigh: 2.4, off: 0.12, leaps: 11, goes: 0.5, shaken: 24, bears: 55, lives: 1, lies: 2.6, again: 0.45, every: [3.5, 6.5], each: [2.2, 4], rakes: 2.9 },
  /** The Thief. `r`, `v`, `runs`, `turn`, `bends`, `sways`: how the serpent goes round him. `darts`, `every`: from how far, how often. `slick`: what of a light blow goes through his hide; `parts`: harm that parts them before he stands. `takes`: the life he has of Dante's by one bite; `melts`: seconds until he stands up in it; `shape`: how much it bears; `holds`: seconds until what he took is his own. `reach`, `again`: how he strikes in it. `writhes`: how long he lies open. */
  thief: { hp: 110, sees: 20, r: 4.6, v: 4.8, runs: 7.5, turn: 6, bends: 1.9, sways: 0.75, darts: [1.3, 4.2], every: [1.2, 2.4], slick: 0.4, takes: 16, melts: 1.5, parts: 30, shape: 120, holds: 20, reach: 3.2, again: [0.9, 1.8], writhes: 2.2 },
  /** The Locked. `deep`: metres his feet are under the ice. `wakes`, `from`, `every`, `again`: from how far he looks up, from how far he bites, seconds between two of any, and of one. `reach`, `bites`, `gnaws`: his own side, how near, what it costs, how long he has him. `tread`, `foot`, `numb`: Dante comes down on him, how near, what it costs, how long he is dazed. */
  locked: { hp: 60, deep: 1.42, wakes: 7, from: 1.15, every: 1.6, again: 2.6, reach: 1.25, bites: 24, gnaws: 2.6, tread: 0.75, foot: 34, numb: 4 },
  /** The Neutral. `h`, `v`, `turn`, `far`: how they hang over it. `kill`, `common`, `wound`, `fades`, `plain`: what a death and a point of Dante's blood weigh, how fast it is forgotten, and how much makes it plain who is winning. `every`, `each`: seconds between two of any, and of one. `helps`: what one does to a demon. */
  neutral: { hp: 120, h: 5.2, v: 6, turn: 0.35, far: 18, kill: 1, common: 0.25, wound: 0.045, fades: 14, plain: 0.6, warn: 0.56, every: 3.2, each: 6, helps: 46 },
  /** The Sullen, metres and seconds. `deep`, `up`, `out`: his feet under the floor of the mire while he lies in wait, while an arm is out, and hauled up to the waist. `wakes`, `swims`, `near`: how he comes. `reach`, `shuts`, `grips`: from where a hand comes up, how long it takes, and how near Dante must still be. `arm`: how far before him his hand is. `holds`, `dmg`: and then. `cut`: a stroke of his that meets the hand. `lies`: in the air. `rests`, `every`: before that one, and before any, tries again. */
  sullen: { hp: 90, deep: 2.6, up: 1.62, arm: 0.46, out: 0.85, wakes: 8, swims: 1.5, near: 0.55, reach: 0.95, shuts: 0.62, grips: 1.05, holds: 1.9, dmg: 6, cut: 1.7, lies: 3.2, rests: 4, every: 3.5 },
  ram: { half: 0.27, v: 1.5, turn: 1.9, near: 2.4, from: 0.9, to: 8, every: [1.8, 3], goes: 0.8, ends: 1.4, rush: 13, whirls: [0.74, 1.2], butts: 1.6, seam: 0.62, ice: 0.2, cracks: 4, thaws: 26, gives: 0.3, tears: 14, reels: 1.5, spite: 3, hates: 8.5, dashed: 26, stuns: 1.9, between: 24, run: 5.4, gores: [0.7, 1.5] },
  /** `hand`: his own blows against a brute's: he is a thrower. */
  hurler: { hand: 0.5, /** So much longer between two dives while the giant is about: he is enough to watch. */ awe: 1.3, every: [4.2, 6], near: 5, far: 24, reach: 16, take: 0.4, loose: 1.15 },
  /** What the storm does to a body thrown up into it: taken after so many metres. */
  storm: { side: 0.8, up: 0.95, top: 12, take: 8 },
} as const;
