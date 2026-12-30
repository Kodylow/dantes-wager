import { FOES } from './arsenal/foes.ts';
import type { FoeId } from './arsenal/types.ts';
/** The demons keep their numbers with their moves. */
const kind = (id: FoeId) => { const f = FOES[id], first = Object.values(f.moves)[0]; return { hp: f.hp, poise: f.poise, r: f.r, speed: f.speed, reach: first.hits[0]?.reach ?? 14, dmg: first.hits[0]?.dmg ?? 9, windup: first.track, recover: first.dur - first.open, unblockable: false, sight: 18 }; };
/** Every gameplay number lives here, in metres and seconds. Tune feel here and nowhere else. */
export const T = {
  radius: 0.35, height: 1.8, step: 0.45, gravity: 22,
  walk: 4.6, sprint: 7.6, accel: 60, airAccel: 12, turn: 14,
  jumpV: 7.6, coyote: 0.12, buffer: 0.16, /** A cut pressed during another waits this long for its turn. */ queue: 0.34,
  /** A jump judged by hand. Let go early and what is left of its rise is cut to `cut` metres a second, but not before `least` seconds. Past the top he falls `fall` times as fast, as far as the height he left from, and only where a floor lies within `floor` metres below that: over a gap a jump keeps all its reach. Leaps that aim themselves keep their arc. */
  hop: { cut: 4.2, least: 0.07, fall: 1.5, floor: 1 },
  /** A dash in the air, once until his feet or his hands find something. `safe`: seconds for which nothing touches him. `after`: speed kept. */
  dash: { v: 14, secs: 0.16, safe: 0.15, after: 3, from: 0.06 },
  /** Height. `leap`: how hard the second leap in the air throws him up. `near`: this close above a floor a press waits for the floor. `lost`: falling faster than this, nothing helps. On a wall within `reach` he runs `along` it for `time` seconds, rising at first by `lift`, or straight up from `up` for `climb` seconds; a jump throws him `off` it (or, from a run up, `kick`) and `rise` up. `spring`: a leap up a wall he climbs. */
  soar: { leap: 8.4, lost: 17, reach: 1, along: 7.4, time: 0.95, lift: 2.6, up: 7.6, climb: 0.5, off: 6.6, kick: 6.6, rise: 7.8, /** `hitch`: what that was before he learned to. */ hitch: 6.5, /** So long after a leap off a wall he can't steer. */ free: 0.72, spring: 9, /** So far on, a wall that faces the same way is another wall. */ again: 2.5, /** The widest gap in a wall that his run carries him over. */ gap: 1.4 },
  /** Seconds after the last hit of a cut that landed before a dodge or a parry may cut in: long enough to see it land. */ landed: 0.05,
  /** Half his breadth where a blow or an arrow is concerned: what brushes the cloak has missed. */
  hurtR: 0.3, arrowR: 0.35, /** What a proper foe's blow does now, as a share of what its move says: the slimmer mark and the last chance are paid for here. */ elite: 1.12,
  /** A killing blow leaves him at 1, once in a fight, if he had `least` before it; for `safe` seconds nothing else lands. It comes back after `quiet` seconds of peace, at a checkpoint, or after `kills` more dead in a fight that has no end. */
  last: { least: 25, safe: 1.5, quiet: 2, kills: 30 },
  /** After a death: seconds until any press brings him back, until he comes back by himself, and for which no foe can hurt him then. */
  /** A peril of the flight: for how long before it lands he can answer, how long it is seen after, how much she gains by a hit, and how near that can bring her. */
  peril: { ask: 0.42, after: 0.9, gain: 5, near: 4 },
  again: { press: 0.6, wait: 1.6, safe: 1.2 },
/** Before a leap of faith he runs up to the brink, for `most` seconds at the most. The press may come so many metres outside the place (`near`), so many seconds before he is there (`soon`) or after he has walked off (`late`). From `see` metres off he knows of it. An edge over `deep` metres is a deadly one. */ faith: { most: 1.6, near: 0.7, soon: 0.22, late: 0.35, see: 4, deep: 5, /** The last `turn` seconds of the fall he goes over. Still steering, he comes out of the heap at `out` metres a second, rolling for `tumble` seconds; otherwise he lies in it for `still` seconds at least and `lie` at most, and is up in `rise`, a step of so many metres away. */ turn: 0.55, out: 6.4, tumble: 0.5, still: 0.2, lie: 2.5, rise: 0.62, step: 0.95 },
  leapMin: 1.8, leapMax: 7.4, leapCone: 0.6, leapUp: 1.1, leapDown: 8,
  vaultMax: 1.25, mantleMax: 2.6, wallrunMax: 3.5,
  climbUp: 2.9, climbSide: 2.3, climbDown: 3.2, grabReach: 0.7, regrab: 0.35,
  hurtFall: 17, deathFall: 25,
  dodgeDur: 0.42, dodgeV: 10, iFrom: 0.03, iTo: 0.34,
  /** A dodge begun this late before a blow opens the foe. One begun within `dodgeRest` of the last protects only until `iStale`. */
  fine: 0.15, dodgeRest: 0.55, iStale: 0.14,
  parryDur: 0.42, parryWin: 0.2, parryWinRight: 0.27,
  /** A parry begun this soon after one that met nothing has only `parryStale` of window: guess once, not constantly. */
  parryRest: 0.4, parryStale: 0.07,
  /** For this long after a parry that met its blow, one that meets nothing is forgiven: the blows of a pair can be answered in rhythm. */
  sure: 0.6,
  /** After this many deaths, each further one takes `per` off every enemy blow and all falling fire, down to `least`. Once no more than `guard` of a blow lands, foes no longer turn cuts aside. Each checkpoint reached forgives one death. */
  pity: { after: 1, per: 0.18, least: 0.25, guard: 0.65 },
  /** A jump pressed this long before a following gust waits for it. */
  gather: 0.4,
  /** Metres kept between bodies when a blow carries the hero in; seconds after a chain could go on until walking may break it off; when a dodge may turn into a cut. */
  stand: 0.7, /** He goes this much further in than the reaches in moves.ts were set for, so each blow ends where it did and does not go deeper into the crowd. */ nearer: 0.3, leave: 0.1, dodgeCut: 0.24,
  /** A held heavy waits at `at`, is gathered after `full` more seconds, and goes of itself after `max`. */
  gather2: { at: 0.24, full: 0.5, max: 1.3 },
  /** Holding the parry blocks. `chip`: share of a blow that comes through. `most`: guard, worn by each blow's poise. */
  block: { chip: 0.15, most: 100, back: 30, rest: 1.2, arc: 1.3, walk: 2 },
  /** Poise a parry takes, and seconds for which a foe parried or evaded lies open to a riposte. */
  parryPoise: 42, edge: 0.9,
  /** Poise comes back this long after the last blow, at this share a second. */
  poise: { rest: 3.5, back: 0.12 }, broken: 4.5, down: 1.0, rise: 0.55,
  first: { /** How near the first of its sort must be to be held for its own end. */ reach: 3, /** How long, after it, nobody comes at him: he did not choose to be so long about it. */ hush: 1.5 },
  finish: { range: 3.2, heal: 8, rest: 1.5, weak: 0.35, /** Seconds after the death from which he may break off a long one. */ leave: 0.5 },
  lift: { v: 6.6, again: 4.2, g: 17, most: 4 }, plunge: 14, /** A man this near to where a plunge lands breaks his fall. */ under: 2.2,
  /** The fight in the air. `high`: metres he goes up with the foe he has thrown, if he asks within `after` seconds of the cut. `pop`: each cut lifts them both a little, and for `hang` seconds both fall at `g`. `leap`: metres to the next one, at `fast` metres a second, at most `leaps` times. `down`: the speed at which he sends one into the ground. */
  sky: { high: 2.7, apart: 2.6, after: 0.2, pop: 1.5, hang: 0.42, g: 5, gap: 1.05, leap: 6.5, leaps: 4, fast: 19, down: 25 },
  /** One driven into the ground from above: whoever stands within `r` is thrown, the many upward at `up`. */
  crash: { r: 3.6, dmg: 40, many: 16, great: 14, poise: 50, push: 4.5, up: 7 },
  /** How far down a foe on the hunt will step. */
  stepDown: 1.3,
  /** Metres a second at which a rolling weight sheds a man it is pushing off its side. */ shoulder: 4, /** Metres of foot in front of the ankle: how far from a brink a foe stops that is shoved toward it. */ foot: 0.12,
  /** A foe goes up or down after him: how high, how far, how long the leap takes, how long it looks at the ledge first. */
  vault: { /** Seconds without a way to him before it leaps a gap, and how wide. */ maroon: 2, gap: 9, up: 3.2, down: 5, /** Those born of the storm come down from anywhere. */ storm: 14, reach: 2.6, secs: 0.62, wait: 0.55, kinds: ['umbra', 'hound'] as string[] },
  /** Driven into stone or a friend faster than `speed`. */
  /** What falls on the many when others shoot at them. */ shaft: { many: { dmg: 60, poise: 50, push: 2 }, great: { dmg: 50, poise: 30, push: 0 } },
  slam: { speed: 9, dmg: 16, poise: 45, fall: 9, abyss: 7, lost: 5, below: 2.5, /** Further off than this, and one who is lost below his post no longer holds a gate shut. */ gone: 20 },
  lock: { range: 18, next: 11, walk: 3.9, /** A fixed foe who lies on the floor further off than this lets go of him as he strikes another. */ lost: 6 },
  /** The hand. `take`: seconds to draw a thing in; `more`: until the next measure of it; `burns`: until it turns on him; `foe`: until a body slips from it. */
  hand: { take: 0.18, more: 0.55, after: 0.28, burns: 6, foe: 1.6, ire: 2.2, burst: 9, far: 18, arrow: 6, body: 4.2, hurl: 7.5, toss: 3.2, pace: 0.8, /** A strong blow sends three, and together they are this much more than what was held. */ split: 1.35 },
  /** A foe broken with less than `weak` of its health left kneels, for `secs`. Naming its sin takes `spare` seconds beside it. */
  kneel: { weak: 0.4, secs: 6, spare: 1, range: 2.4 },
  hurtLong: 0.6, hurtDown: 1.05, recoverEarly: 0.6,
  hurtDur: 0.32, hurtGuard: 0.2, mercy: 0.35, /** A blow that costs him so much gives him so long: whoever else is there may not land the next one before he can answer it. */ grave: { dmg: 40, mercy: 0.8 },
  /** Ticks the world holds still for. */
  stop: { last: 8, parry: 7, evade: 3, hurt: 4 },
  /** Metres a foe is driven back off its guard, and how fast any push dies away. */
  push: { block: 0.25, fade: 9 },
  /** Damage by band, and what a wrathful player suffers. */
  band: { sullen: 0.7, calm: 1, righteous: 1.4, wrath: 1.6, wrathHurt: 1.5 },
  /** An umbra facing you turns cuts aside and a hound slips them (by `slip` metres); after `hits` of them they answer at once. `poise`: share of poise lost through a guard. `breaks`: a blow of this much poise goes through, and stops a blow already begun. `armour`: share taken from lesser ones once their own blow has begun. */
  guard: { chip: 0.15, hits: 2, slip: 1.5, poise: 0.6, breaks: 34, armour: 0.5 },
  /** Seconds a foe reels from a cut and from a strong blow; after `max` cuts in one opening it springs away. */
  reel: { cut: 0.5, stagger: 0.85, max: 4 },
  /** How much further out those wait who do not press. */
/** Walking into a living foe: how near the two bodies come (share of its width), how much of the overlap it yields, and how fast it can be shoved. */ jostle: { close: 0.7, give: 0.75, pace: 5 },
  ring: { back: 1.9, /** Those who wait are never still: metres in and out, radians from side to side. */ breathe: 0.35, sway: 0.24, /** One left alone goes round him: pace, then the quick step of one who stands wrong. */ lone: 0.87, swift: 4, /** Further round him than this he is behind him, before the lens. */ seen: 1.75 },
  /** How often a ready umbra steps back out of a heavy swing, when in the swing, and how far. */
  shy: { odds: 0.8, at: 0.27, back: 2.2 },
  /** Share of damage a brute takes when it is not open; what its blow does to its own side; poise it loses by charging into stone, and seconds it is dazed. */
  /** A jet that burns foes too: seconds between two bites, what each does, and how much of a burn it leaves. */ bake: { every: 0.36, dmg: 15, /** On the great ones, before their hide. */ great: 60, poise: 18, charge: 0.35 },
  brute: { hide: 0.35, bystander: 40, dash: 110, dazed: 2.4 },
  archer: { loose: 0.95 },
  lunge: 4.4, takedownRange: 2.3,
  hp: 100, regenDelay: 5, regen: 9, senseR: 40,
  ire: { clean: 2, swing: 9, whiff: 8, blocked: 14, hurt: 12, parry: 55, evade: 0.35, idle: 5, sullen: 15, low: 35, high: 78, wrathDur: 5 },
  enemy: {
    umbra: { hp: 194, poise: 150, r: 0.4, speed: 4.4, reach: 2.0, dmg: 14, windup: 0.62, recover: 0.7, unblockable: false, sight: 15 },
    brute: { hp: 300, poise: 230, r: 0.65, speed: 3.1, reach: 2.9, dmg: 26, windup: 0.95, recover: 1.1, unblockable: true, sight: 15 },
    archer: { hp: 44, poise: 40, r: 0.4, speed: 3, reach: 18, dmg: 16, windup: 0.95, recover: 1.5, unblockable: false, sight: 26 },
    hound: { hp: 84, poise: 60, r: 0.45, speed: 8.2, reach: 1.3, dmg: 11, windup: 0.42, recover: 0.95, unblockable: false, sight: 20 },
    ember: kind('ember'), scourger: kind('scourger'), cherub: kind('cherub'),
  },
  /** The crowd. `hp`: a common body's health, by kind; it never guards, and any blow interrupts it. `dmg`: share of an elite's blow. `strong`: how much more a strong blow does to one. `reel`: seconds it staggers from a cut. */
  common: { hp: { umbra: 36, hound: 22, archer: 20 } as Partial<Record<string, number>>, dmg: 0.42, strong: 1.6, /** With no more life than this, coming down kills him. */ weak: 9, reel: 0.75, shot: 0.5, /** How many may strike at once, by how many are there, and seconds between. */ press: [1, 1, 2, 2, 3, 3, 4], lull: 0.3, vary: 0.35, apart: 0.14, ring: 2.5 },
  /** From body to body. `range`: how far a press reaches for the next. `warp`: further a blow travels to it. `dash`: beyond this the approach is a rush. `free`: seconds after a killing contact when the next press may cut in. */
  flow: { range: 7.5, warp: 2.2, dash: 3.3, rush: 4, free: 0.07, /** Metres a second at most, within the blow's own step. */ top: 13 },
  /** The way to a man further off than the blow's own step, run on his feet before it begins. `v`, `accel`: how fast. `from`: what the first push gives him. `share`: how much of `v` the step inside a blow keeps up. `least`: nearer than this he never runs. `back`: leaning this far away from the man breaks it off. `most`: seconds. */
  close: { v: 9, /** How fast he still is when the blow begins, and how hard he slows to that. */ into: 8.5, ease: 45, accel: 60, from: 4, share: 0.85, least: 0.7, back: -0.4, turn: 18, /** How hard he slows while he lifts the blade. */ brake: 30, most: 1.1, /** The first stroke of a blow he has run into has his whole weight behind it. */ weight: 1.6 },
  /** Kills without a pause. `tiers`: kills for each step. `hold`: seconds allowed between them. `bite`: damage by step. `reach`: metres added. `heal`: health for a kill. `wave`: radius of the shock off a strong blow at the third step. */
  streak: { tiers: [5, 12, 25], hold: 5.5, bite: [1, 1.3, 1.6, 2.2], reach: [0, 0.15, 0.4, 0.7], heal: [0, 1, 2.5, 4], range: [0, 0.5, 1.5, 2.5], wave: 3.6, awe: 5.5 },
  /** Finishers on common bodies: how much faster, how soon after the kill the next press may cut in, and how near another must stand to die on the same blade. */
  quick: { rate: 1.9, brisk: 1.25, free: 0.06, range: 4, also: 2.3, run: 1.4, /** By tier: after so many other kills the next cut at one of the many takes him apart, whatever it was going to be. */ every: [7, 6, 5, 4], /** After how many the end of a chain, or a strong blow, does it sooner. Most of a slaughter is swinging; each of these is earned. */ ends: 3 },
  /** A body in the hand: seconds before it slips, blows it stops, and what it does to whoever it is thrown at. */
  shield: { reach: 2.1, secs: 8, dmg: 40, bowl: 1 },
  /** The open hand: how far, how wide (cosine), and seconds before it can be done again. */
  rebuke: { far: 7.5, cone: 0.55, rest: 4, dmg: 10, push: 6.5, lift: 5.5 },
  /** What he sends from him. `guard`: seconds the guard must have been held, so that no riposte is ever taken for a throw. `cone`: cosine of how far off his look he may mean. `high`: where it leaves the hand. The chain's reach is eleven, as many metres as the ninth ditch has miles across (30.86); the spear's twice that, as the eighth has round (29.9). */
  far: { /** A throw held back. `at`: the point of the move he waits in. `most`: how long, in the game's own seconds. `slow`: how fast the world goes meanwhile. `full`: held this long, `dmg` times the harm. */ aim: { at: 0.2, most: 0.7, slow: 0.22, full: 0.08, dmg: 1.5 }, guard: 0.12, high: 1.35, cone: 0.86, follow: 48, hand: 1.6, spear: { v: 34, back: 38, far: 22, dip: 17, fall: 1.6, r: 0.34, dmg: 40, home: 26, poise: 38, heal: 3, leash: 34 }, chain: { v: 44, far: 11, r: 0.42, dmg: 9, poise: 40, hold: 0.55, gather: 0.35, /** How near one blow of it comes to setting a man alight. */ fire: 0.5 } },
  /** The measure of his blows. `hold`: seconds a line waits for its rhyme. `r`: how far each of the three triangles reaches; `whole`: the circle about them. `dmg`, `end`: for each different sound in it. */
  canto: { hold: 4, r: [3, 4, 5], whole: 9, dmg: 6, end: 9, poise: 14, heal: 9 },
  arrow: { speed: 21, r: 0.45, life: 2.5, returned: 40 },
  hound: { hold: 4.6, leap: 12.5, dur: 0.42, low: 0.8 },
  mire: { slow: 0.5, sink: 4, free: 0.9, held: 0.35 },
  river: { slow: 0.65 }, ice: { accel: 9, brake: 3 },
  cold: { sprint: 0.3, attack: 0.55, assist: 0.8, slow: 0.4, thaw: 0.25, fade: 0.1 },
  /** Below this headroom under something closing on you, you are crushed. */
  crush: 1.1,
  /** Riding a stream of air. `reach`: how far beyond its edge a press on the ground takes hold. `lean`: speed across it. `sticky`: how much nearer another stream must be to take you. `head`: cosine beyond which stone is met head on. */
  fly: { /** Share of the speed across a stream that is kept on entering it. */ carry: 0.4, radius: 3, speed: 11, reach: 1.5, gain: 14, lean: 7, accel: 24, settle: 1.2, sticky: 0.5, rest: 0.6, head: 0.7, /** Seconds of leaning on the edge before it lets go. */ shove: 0.4, crash: 18, burst: { speed: 10, secs: 0.25, every: 0.8 }, leap: { far: 11, up: 3, down: 10, cone: 0.785, v: 7 },
    /** Sprinting, he folds his arms and falls down the wind: so much faster, and so much slower across it. */ tuck: { more: 1.5, lean: 0.6, gain: 9 },
    /** Thrown out of it he keeps what speed he had for so long, and can only bend his way: radians a second. The wind bears part of his weight till then. */ fling: { secs: 1.3, bend: 1.9, up: 5, more: 1.12, weight: 0.55 },
    /** From the wind, or flung from it, blade first on to a man: how far off, how far to the side of where he goes, how fast, how far below him they must stand at the least, and after how many seconds he has missed. */ stoop: { far: 20, up: 1.5, cone: 1.25, speed: 25, least: 0.4, secs: 1.6 } },
  /** Swinging from a ring. `reach`: metres from his fist to it; `above`: how much higher it must hang; `cone`: how far to the side of where he goes. `start`: the least speed a swing begins with, `most`: the most it reaches, `pump`: what leaning adds. `least`, `reel`, `clear`: the shortest chain, how fast it draws in, and how far his feet stay off the floor. Let go, he has `more` of his speed, `lift` on top if he is still below the ring, and keeps it for `fling` seconds. `pull`: how fast he is drawn up from the floor, let go at `near`, and thrown `over` and `up`. `again`: seconds before the same ring will have him back. `alone`: nearer than this, a foe has his hand before a ring has. */
  /** Springing off a man. His feet must be between `chest` of the man's height and `over` metres above his head, and within `r` metres of where he will be in `soon` seconds. `up` metres and on at `on` to `most`; `free`: seconds he can't steer. `again`: before the same man will do. Another man within `cone` of the way he leans, not nearer than `near`: he is thrown to come down on that one, and bends his way at `bend` a second as that one walks. */
  force: { chest: 0.5, over: 0.75, r: 1.25, soon: 0.08, up: 3.5, on: 6.6, most: 9, free: 0.15, dmg: 14, poise: 40, push: 9, again: 0.6, near: 2.5, cone: 0.7, bend: 9 },
  /** Down a slope: `steep` metres down for each on is enough to begin (15 degrees), seen `look` metres ahead, with no step of it over `ledge`, from where he stands or `brow` further on. `least` and `most` metres a second; `pull` of the slope, less `drag`, less `brake` when he leans back; under `stop` he stands up. `round`, `roll`: how he steers. He lies `tall` high and `rides` the stone, the more the closer; the stone may fall `leaves` away from him before he flies. Over `cuts` a man within `reach` and `wide` loses his legs. `up`: what a leap out of it gives, and for `flies` seconds nothing slows him. */
  slide: { steep: 0.27, look: 3.2, brow: 1.6, ledge: 2.1, least: 7, most: 14, pull: 24, drag: 4, brake: 14, stop: 3.5, round: 1.7, roll: 5, tall: 1, rides: 9, leaves: 1.7, cuts: 5, reach: 1.5, wide: 0.95, dmg: 16, poise: 40, push: 2.4, up: 8.6, flies: 0.7 },
  /** On the ice. A sprint of `from` begins a glide, with `room` metres of open ice ahead and unless he is slowed below `numb`, that grows by `gain` to `fast`; carving, `round` and `roll`, costs `lost`; the sword stops him by `stop`. He looks `sees` seconds ahead for the end of it. A leap gives `up`, and nothing slows it for `flies`. Over `dives` the dodge goes through the ice: `under` metres a second, `turns`, for `far` metres; he comes up `high` (`low` where the air is heavy, and there a leap is only a leap), and all within `r` with him. */
  glass: { from: 4.5, room: 12, sees: 0.35, numb: 0.55, fast: 12.5, gain: 9, round: 2.6, roll: 5, lost: 2.2, stop: 19, up: 8.4, flies: 0.6, dives: 6, under: 16, turns: 2.4, far: 15, high: 4, low: 2.4, r: 2.6, dmg: 26 },
  /** Through fire at a dash: on for `secs` more at `v`, `proof` seconds untouched by any, his steel lit for `lit`, and for `sheds` seconds a small fire of `mass` every `every` metres behind him. `after`: what he keeps of it. `rest`: before another fire will do it again, and `apart` metres from any that did in the same flight. Fire of over `most` damage a second is a wall, and nobody goes through it. */
  flame: { secs: 0.34, v: 15, proof: 0.75, lit: 4, sheds: 0.9, every: 1.6, mass: 0.4, rest: 0.3, apart: 5, after: 7, most: 400 },
  /** Out of a fall of more than `after` metres he comes down at `v` at least. All within `r` metres are thrown when he came `full` metres or more, and within `least` of that at the least. `bound`: seconds in which a jump takes him up again, `up` metres and on at `on`. */
  hail: { after: 4, v: 30, r: 5, least: 0.6, full: 12, dmg: 34, poise: 55, push: 10, bound: 0.4, up: 3, on: 7 },
  /** The cloak spread, with jump held for `press` seconds in a true fall: after `after` metres of it, and with `room` metres under him. Speeds along: `cruise`, `fast` with sprint, `slow` leaning back; down: `sink`, `dive`, `flat`. `round`: radians a second at full bank, taken up at `roll`, at a price of `lost` metres a second. What a fall had in it goes forward by `turn`, dies at `drag`, and holds him up by `hold` a metre a second. A wind that goes up lifts by `wind` of its strength, `lift` at most. `catches`, `gives`: how hard the cloak stops a fall, and lets one begin. `again`: seconds before it will open again. */
  wheel: { press: 0.12, after: 2.4, room: 2.6, least: 6, most: 17, cruise: 9.6, fast: 14, slow: 6.2, sink: 2.4, dive: 6.5, flat: 1.9, round: 1.7, roll: 4.5, lost: 1.1, turn: 0.45, drag: 3.2, gain: 6, hold: 0.42, wind: 0.62, lift: 7.5, catches: 34, gives: 14, again: 0.25 },
  chain: { /** Swinging into men at `v` metres a second or more: those within `r` of him and less than `high` under his feet are kicked off theirs. */ kick: { v: 7, r: 1.25, high: 1.9, dmg: 30, poise: 45, push: 0.9 }, alone: 6, reach: 14, above: 1.2, cone: 1.15, hand: 1.95, start: 8.5, most: 17, pump: 8, least: 3, reel: 10, clear: 0.6, more: 1.12, lift: 4.6, fling: 1, pull: 21, near: 1.5, over: 8, up: 8.6, again: 0.7 },
  /** A press this long after a gust has died still counts as made on it. */
  lateGust: 0.2,
  sight: 15, fov: 1.0, hearing: 5, stagger: 1.7,
  /** The rhythm of a group: one blow or a pair `beat` apart, then a lull. Foes behind the player hold back for `behind` seconds. */
  rhythm: { first: 1.1, beat: 0.5, lull: 1.2, vary: 1, apart: 0.36, pairOf3: 0.6, pairOf2: 0.4, behind: 3, view: 1.9, wrath: 0.5, omen: 0.45, /** After a finisher no blow begun during it lands for so long. */ answer: 0.4, /** In a mob, how far the great ones are put ahead of the common for the next blow. */ great: 6 },
} as const;
