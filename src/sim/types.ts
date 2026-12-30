import type { WayId } from './ways.ts';
import type { SetId } from './warrior/sets.ts';
import type { Voice } from './warrior/canto.ts';
import type { HordeSpec } from './horde/horde.ts';
import type { LakeSpec } from './ice.ts';
import type { RivalEvent, RivalSpec } from './rivals/rivals.ts';
/** Shared contracts. Everything in src/sim is pure and deterministic: no DOM, three.js, Date or Math.random. */
import type { Element } from './combat/elements.ts';
import type { FinishId, HeroMoveId, React, Side, Tell, Way } from './combat/moves.ts';
import type { Brook } from './elements/flow.ts';
import type { MatterEvent, Spring } from './elements/matter.ts';
import type { Tinder } from './elements/ground.ts';
import type { Stream } from './flight.ts';
import type { DoomKind, DoomPhase } from './arsenal/doom.ts';
import type { MeetKind } from './arsenal/meet.ts';
import type { SpecialPhase } from './warrior/calling.ts';
import type { SpecialId } from './warrior/specials.ts';
import type { CastEvent, FoeId, PowerId, StatusEvent, WeaponId } from './arsenal/types.ts';
import type { Answer } from './arsenal/grace.ts';
import type { SinId } from './arsenal/sins.ts';
import type { Answer as Answered } from './combat/fight.ts';
import type { BreedId } from './breeds/moves.ts';
import type { Tomb } from './breeds/tomb.ts';
import type { GuiseId } from './arsenal/guises.ts';
import type { Passage, SentCue } from './arsenal/sent.ts';
import type { Well } from './arsenal/take.ts';
import type { Gifts } from './arsenal/keeper.ts';
export type { Stream };
export interface V3 { x: number; y: number; z: number }

/** A yaw-rotated box: the only collision primitive. `c` centre, `h` half extents. */
export interface Solid {
  id: string; c: V3; h: V3; yaw: number;
  /** Whole face can be climbed. Otherwise only its top lip can be grabbed. */
  climb?: boolean;
  /** Drawn round, so the dead slide off it as off a pillar. Only for them: the living walk on the box. */
  round?: boolean;
  /** Visual material key; no effect on simulation. */
  skin?: string;
  /** Collides and keeps its `skin` for footsteps, but the level draws it itself. */
  hidden?: boolean;
  /** A false thing: holds for `delay` seconds after it is first stood on or gripped, then falls away. Returns after `back` seconds (default 6). */
  lie?: { delay: number; back?: number };
  /** Off the road: a checkpoint asked for while he stands on it waits until he is back, so that he never wakes there. */
  astray?: boolean;
  /** Starts absent. A `switch` action brings it in. */
  off?: boolean;
}
export interface Zone { c: V3; h: V3 }

/** Moves a solid along `path`, given as offsets from where the solid was authored. Carries whoever stands on it or climbs it. */
export interface Mover {
  id: string; solid: string; path: V3[];
  /** pingpong: there and back. loop: closes the circuit. reset: jumps back to the start (a stream of boulders). once: stops at the end (doors, scripted lifts). */
  mode: 'pingpong' | 'loop' | 'reset' | 'once';
  /** Average metres per second along the path. */
  /** A stone that rolls by: the lens stands still and lets it pass, instead of being driven onto his neck. */ passes?: true;
  speed: number;
  /** Rest at each path point, seconds. */
  pause?: number;
  /** Seconds into the schedule at the start. */
  phase?: number;
  /** Slow in and out of each leg. Default true except for loop and reset. */
  ease?: boolean;
  /** Being run into by it hurts and throws you. Without this it only shoves. Being squeezed always kills. */
  hit?: { damage: number; knock: number };
  off?: boolean;
}
/** Timed damage: rest, then warn, then on, repeating. `rest: 0, warn: 0` burns always. */
export interface Hazard {
  /** gaze: hurts whoever can be seen from `from`, or everyone in the zone without it. The level draws it. */
  id: string; zone: Zone; kind: 'jet' | 'sand' | 'gaze'; from?: V3; warn: number; on: number; rest: number; phase: number; dps: number;
  /** Only hurts feet on the floor: leaping and climbing are safe. */
  ground?: boolean;
  /** Shelters inside `zone`: whoever stands in one is outside the hazard. */
  lee?: Zone[];
  /** It burns whoever else stands in it, not only him. */ foes?: boolean;
  /** What is told him when it kills him, if the words for its kind do not fit: what happened, and what would have saved him. */ words?: [string, string];
  off?: boolean;
}
/** What the floor does to you inside `zone`, while your feet are on it. */
export interface Surface {
  id: string; zone: Zone; kind: 'mire' | 'ice' | 'river';
  /** Speed multiplier. Defaults: mire 0.5, river 0.65, ice 1. */
  slow?: number;
  /** Mire: seconds of standing still until you drown. Default 4. 0 never sinks you. */
  sink?: number;
  /** River: current in metres per second. */
  flow?: V3;
  /** What it leaves of a foe's pace. Unset, only he is slowed. Where a jet with `foes` breathes over it, it sets hard and holds them by the feet. */ foes?: number;
  off?: boolean;
}
/** Cold builds up in `zone` over `secs`, taking sprint, then attack, then the aimed leap. `warm` zones thaw. `max` caps it (0 to 1). */
export interface Cold { id: string; zone: Zone; secs: number; warm: Zone[]; max?: number; off?: boolean }
/** Endless waves drawn from a dormant enemy group. Starts when switched on; when `secs` run out its id counts as fired, so use `after: id`. */
export interface Siege { id: string; group: string; secs: number; every: number; size: number; max: number }
/** A pursuer on a path. Starts when switched on, `lead` metres behind the player. Its id counts as fired once the player reaches the end. */
export interface Chase {
  id: string; kind: 'wall' | 'beast'; path: V3[]; speed: number; lead: number;
  /** It hurries when it is further behind than this. Default lead + 8. */
  slack?: number;
  /** Catches within this many metres. Default 1.5. */
  reach?: number;
  /** Wall only: half width across the path. Default 12. */
  width?: number;
}
/** Things that can be taken from the player by the story or by cold. `assist` is the aimed freerun leap. */
export type Verb = 'sprint' | 'attack' | 'assist' | 'jump' | 'parry' | 'dodge' | 'climb' | 'sense';

/** How heavy the player is in the air inside `zone`: `g` from 0.25 to 1. The lightest zone wins. Runs and jumps start as fast as ever, so leaps go higher and further. */
export interface Gravity { id: string; zone: Zone; g: number; off?: boolean }
/** Wind blows for `on` seconds out of every `period`, inside `zone`. */
export interface Wind { /** With a name it can be switched, and may begin `off`. */ id?: string; off?: boolean; zone: Zone; dir: V3; strength: number; period: number; on: number; phase: number }
/** Leap of faith: jump while inside `zone` to dive to `to`. */
/** A ring he can throw the chain to. `p`: the ring itself. */ export interface Ring { id: string; p: V3 }
export interface Leap { zone: Zone; to: V3; /** Where something hangs over the landing: he goes out by here, falls clear of it, and is carried back in under it. Only x and z count. */ by?: V3; /** What he comes down in. Leaves, unless it says otherwise. */ into?: 'leaves' | 'snow' | 'water' | 'straw' | 'dust' | 'ash' }
/** Repeating ground strikes aimed at the player while enabled. */
export interface Strikes {
  /** What comes down: fire out of the sky unless it says `weight`, a body or a stone, which raises dust and no light; `shaft`, arrows. */
  what?: 'fire' | 'weight' | 'shaft'; id: string; every: number; warn: number; radius: number; damage: number; zone: Zone; /** It strikes the many under its mark as well as him. */ all?: boolean; /** It is aimed at one of the many, not at him. */ hunts?: boolean;
  /** How many seconds ahead of him it is aimed, as he runs now. Default 0.5, which misses whoever keeps running; as long as `warn`, it meets him, and he must turn or go through it. */ lead?: number; /** It is the spring of a beast, which snarls as it leaves the ground, and not of a stone. */ beast?: true }
/** Something that comes at him once, when he runs into `zone` (with `chase`: only while that chase is on): `spring`, she leaps at his back; `trunk`, a tree comes down across him; `boulder`, a great stone off the height at his side. `secs` after that it lands on him, unless in the last breath of it he does what is asked. See src/sim/perils.ts. */
export interface Peril { id: string; chase?: string; zone: Zone; kind: 'spring' | 'trunk' | 'boulder' | /** The edge itself: he leaps off it as she lunges. */ 'brink'; ask: 'dodge' | 'jump'; secs: number; damage: number; /** From which side of him, -1 or 1. */ side: number; /** Of a `brink`: the way over it. */ yaw?: number }
/** What a place teaches of fighting, and on whom: while one of the group `foes` is awake only these lessons are given, as often as it takes. See src/teach/lessons.ts. */
export interface Teaching { foes: string; only: string[] }

export type EnemyKind = 'umbra' | 'brute' | 'archer' | 'hound' | FoeId;
export interface EnemySpawn { /** Of the Clasped: the floors they go up to, one after the other, to mend whenever they have found each other again. Only whoever comes up after them stops it. */ nests?: V3[]; id: string; kind: EnemyKind; p: V3; yaw: number; group: string; dormant?: boolean; patrol?: V3[]; /** Who he was, if one finisher is kept for him (`named`). */ name?: string; /** Not one of the many, but he goes back with them when they do (`horde.ebb`). */ ebbs?: true; /** An umbra under the punishment of its circle. */ guise?: GuiseId; /** One of those met in this circle and nowhere else: src/sim/breeds. `pair`: the two who share it go together. */ breed?: BreedId; pair?: string; /** Of the Entombed: whose lid is his (`Level.tombs`). */ tomb?: string; /** 'common' falls in one to three blows and comes in numbers; 'elite' has to be fought. Unset: the level's `foes`, and a brute or demon is always elite. */ rank?: Rank }
export type Rank = 'common' | 'elite';
/** What a killing blow took off a body. 'half': cut through at the waist. */
export type Lost = 'head' | 'armL' | 'armR' | 'legL' | 'legR' | 'half';

export type Action =
  | { do: 'cutscene'; id: string } /** A scene that is only heard, while he goes on walking. */ | { do: 'talk'; id: string } | { do: 'checkpoint' } | { do: 'objective'; text: string }
  | { do: 'hint'; text: string } | { do: 'spawn'; group: string } | { do: 'strikes'; id: string; on: boolean }
  | { do: 'next'; level: string; /** The door he comes in by: see `Level.doors`. */ at?: string } | { do: 'heal' }
  /** Takes the player off their feet in a long fall to `to`, as a leap of faith does. */
  | { do: 'dive'; to: V3 }
  /** Turns anything with an `id` on or off: solid, mover, hazard, surface, cold, siege or chase. */
  | { do: 'switch'; id: string; on: boolean }
  | { do: 'verb'; verb: Verb; on: boolean } | { do: 'ire'; to: number } /** He wins a weapon, or its next step. */ | { do: 'win'; weapon: WeaponId; form: number } /** He is given a prayer. */ | { do: 'pray'; power: PowerId } /** He learns a new way to move. */ | { do: 'way'; way: WayId } /** What he will wear, for ever. */ | { do: 'wear'; set: SetId } | { do: 'hurt'; damage: number }
  /** The story is over. */
  | { do: 'ending'; id: string };
/** Fires once when every stated condition holds. `after` names one thing or several that must all be done: a trigger, a finished cutscene, a survived siege or an escaped chase. */
export interface Trigger {
  id: string; zone?: Zone; cleared?: string; /** So many of the horde are dead. */ slain?: number; after?: string | string[]; interact?: string;
  /** Holds when the player gave this answer in a scene, in this level or an earlier one. `option: null`: never asked. */
  chose?: { scene: string; option: string | null };
  /** He has done this so many times since the last such trigger: 'parry', 'finish', 'hit:rise', 'special:answer'. Any of several. See `Sim.count`. */ did?: string | string[]; times?: number;
  /** Seconds to wait once the other conditions have been met. They need not go on holding. */
  delay?: number;
  /** A false prompt: vanishes while sense is held. Its actions are the punishment. */
  lie?: boolean;
  actions: Action[];
}

/** ride: get onto solid `on` and stay until its top reaches `p`. fly: ride the wind past `p`, getting on where a stream is near; the first point of another kind after it is where to leap out to. wait: stand at `p` until trigger, siege or chase `until` has fired. warm: stand at `p` until thawed. */
export type RouteMode = 'run' | 'climb' | 'leap' | 'fight' | 'interact' | 'gust' | 'ride' | 'wait' | 'warm' | 'fly';
/** The authored critical path. The bot must finish the level by following it with ordinary input. */
export interface RoutePoint { /** A moving climbable surface for someone stranded below this point. */ ladder?: string; p: V3; mode: RouteMode; /** Out through the midst of them: there is no end to these, and he does not stay to fight. */ past?: boolean; /** Too wide for a leap alone: he dashes in the air on the way here. */ dash?: boolean; r?: number; on?: string; until?: string }

export interface Prop { kind: string; p: V3; yaw?: number; s?: number }
export interface Mood { sky: number; fog: number; fogDensity: number; key: number; keyDir: V3; ambient: number; accent: number; weather: 'none' | 'storm' | 'ash' | 'snow'; /** Key light strength. Default 3.4. */ sun?: number; /** How much of the shared mist lies on its ground, 1 as usual. Less where a level brings its own air. */ mist?: number }
/** Standing here with the view at rest, the camera turns to look at `at`, once the player stops steering it. Only in front: it never whips round. `after`: nothing to see before then. The first that fits wins. */
export interface View { id: string; zone: Zone; /** What there is to see. */ at?: V3; after?: string; /** The lens stands this far off, opened to `fov` degrees, so that the wall he is on and the drop below it are in the picture. */ dist?: number; fov?: number }
export interface Level {
  id: string; title: string; canto: string; mood: Mood; /** A place to learn in: grace comes back by itself, and nobody dies of it. */ yard?: boolean; /** What its umbrae, hounds and archers are unless they say otherwise. Default 'elite'. */ foes?: Rank; /** Fought by a crowd that keeps coming. */ horde?: HordeSpec; /** Men he has killed here may come back for him. See docs/RIVALS.md. */ rivals?: RivalSpec; /** Its umbrae take up the fire, water, ice and stone that lie about, as Dante does, and throw them at him. */ turners?: boolean; /** Someone sent from Heaven walks through this fight, once. See arsenal/sent.ts. */ sent?: Passage;
  spawn: V3; yaw: number; killY: number; ire: boolean;
  /** Places where the second leap and the wall run fail him, because they would carry him past what locks the way. As small as they can be. */ heavy?: Zone[];
  /** Here a jump in the air does something: a second leap, a run along or up a wall, and a longer spring up a climb (sim/soar.ts). Unset: only what he has won by then (sim/ways.ts). False: no second leap and no walls here yet, because he could get past what holds the level together; a test says what. */ soar?: boolean;
  solids: Solid[]; props: Prop[]; winds: Wind[]; leaps: Leap[]; strikes: Strikes[]; perils?: Peril[];
  enemies: EnemySpawn[]; triggers: Trigger[]; route: RoutePoint[];
  /** Where he can come in besides the beginning, out of the ground of a guardian that lies within this circle (levels/order.ts, sim/passage.ts). The door's name is then as a trigger that has fired, for others to come `after`. `i`: the point of the route it stands before. `was`: what a save from before there was this door had in its place. */ doors?: Record<string, { p: V3; yaw: number; i: number; was?: string }>;
  /** Where Dante's hand can take fire, water, ice and stone from. */ springs?: Spring[];
  /** Water that runs, and can be dammed with stones or ice. */ water?: Brook[];
  /** Ice that a fight can break: see sim/ice.ts. */ lake?: LakeSpec;
  /** Ground that burns. A `switch` action on its id sets the spark. */ tinder?: Tinder[];
  movers: Mover[]; hazards: Hazard[]; surfaces: Surface[]; colds: Cold[]; sieges: Siege[]; chases: Chase[]; gravities?: Gravity[]; views?: View[]; streams?: Stream[]; /** Rings of the gate's iron, for the chain. */ rings?: Ring[];
  /** One lesson to each foe, in this order. */ teaches?: Teaching[];
  /** Elements that are there to be turned, and what he has been given by now. */
  wells?: Well[]; gifts?: Gifts;
  /** Heresy's open tombs, out of which the Entombed climb until the lid is shut. */ tombs?: readonly Tomb[];
  /** Drawn from scans and baked light instead of boxes: see docs/PLACES.md. */ place?: 'arena';
}

/** Player intent for one tick. Move is in world space, so replays do not depend on the camera. Buttons are held state. */
export interface Input {
  mx: number; mz: number; sprint: boolean; jump: boolean; attack: boolean; parry: boolean;
  dodge: boolean; interact: boolean; sense: boolean;
  /** Camera yaw, if known. Only used for fairness: foes the player cannot see hold back. Falls back to the way the body faces. */
  look?: number;
  /** The strong blow. Hold it to gather strength. */
  heavy?: boolean;
  /** Fix on a foe, or let go. `swap`: move to the next foe on the left (-1) or right (1), for one tick. */
  lock?: boolean; swap?: number;
  /** Ask for the first, second, third or fourth thing given him. `arm`: take up the next weapon. */
  ask?: number; arm?: boolean; /** The one before it. */ armBack?: boolean;
  /** The hand. Hold it to take up fire, stone, water, an arrow or a foe in the air; let go to throw it. */
  hand?: boolean;
  /** Call down the wrath of God. What is nearest decides its element; with nothing near, the wind; from the air, the ground. */
  judge?: boolean;
}
export const NO_INPUT: Input = { mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false };

export type PlayerState = 'ground' | 'air' | 'fly' | 'climb' | 'move' | 'dive' | 'dodge' | 'attack' | 'parry' | 'guard' | 'ask' | 'finish' | 'hurt' | 'dead';
export type MoveKind = /** After his spear, or along his chain. */ 'pursue' | /** In a Harpy's claws. */ 'borne' | 'vault' | 'hop' | 'mantle' | 'wallrun' | 'takedown' | /** Up out of the heap he leapt into. */ 'emerge';
export type EnemyState = 'dormant' | 'idle' | 'chase' | 'circle' | 'windup' | 'strike' | 'recover' | 'stagger' | 'launch' | 'down' | 'broken' | 'kneel' | 'held' | 'fall' | 'vault' | 'dead';
export type IreBand = 'sullen' | 'calm' | 'righteous' | 'wrath';

export type SimpleEvent = 'aim' | 'step' | 'jump' | 'leap' | 'dive' | 'splash' | 'emerge' | /** The cloak opens under him, and shuts. */ 'spread' | 'furl' | /** Down a slope on his back foot. */ 'slide' | /** On the ice: he begins to glide, goes through it, and comes up. */ 'skate' | 'sunder' | 'upburst' | /** Through fire, and it has caught on his steel. */ 'ablaze' | /** Off a man's head or chest. */ 'spring' | /** He comes down like a stone. */ 'hail' | /** The chain has a ring, and has let it go. */ 'ring' | 'unhook' | 'grab' | 'vault' | 'mantle' | 'swing' | 'parry' | 'dodge' | 'hurt' | 'death' | 'respawn' | 'checkpoint' | 'takedown' | 'wrath' | 'gust' | /** He goes up after a foe he has thrown. */ 'soar' | /** The air of this place bears no second leap. */ 'heavy' | 'alert' | 'windup' | 'shoot' | 'burn' | 'knock' | 'evade' | 'fly' /* a dash in the air; the one blow in a fight that does not kill him */ | 'dash' | 'last' | 'pursue';
/** Where a wound came from: a move of the hero's, or: brute: a brute's blow landing on its own side. slam: driven into stone or a friend. ledge: a fall. */
export type Blow = HeroMoveId | 'arrow' | 'takedown' | 'brute' | 'finish' | 'slam' | 'ledge' | 'cast' | 'burn';
export type SimEvent = CastEvent | StatusEvent | { p: V3 } & (RivalEvent
  /** The wind and those who ride it (grappled: two of the Claws have hold of each other): up from the ground, thrown by the giant, parted, whole again, and taken by the storm. */ | { t: 'wing'; by: string; as: 'up' | 'thrown' | 'parted' | 'whole' | 'taken' | 'grappled' | /** She has him, he cuts at her, she can't hold the height, she lets him fall. */ 'dive' | 'seized' | 'cut' | 'broken' | 'driven' | 'dropped' }
  /** The mad of the tenth ditch: one of her that was nothing goes up in dust, or its teeth go through him; she changes, and they stand up elsewhere; he has him by the neck. */ | { t: 'mad'; id: string; as: 'burst' | 'through' | 'change' | 'stand' | 'seized' }
  /** A weight of the hoarders: he has it, sends it; Dante sends it back, goes over it, strikes stone, shakes him behind it; it meets a wall, another weight, the floor, or somebody. */ | { t: 'roll'; id: string; as: 'grab' | 'shove' | 'back' | 'over' | 'wall' | 'clash' | 'stone' | 'fall' | 'crush' | 'jolt'; speed: number }
  /** A squanderer's purse: he throws it, it bursts, Dante sends it back, it comes home to him; a hoarder has seen the gold. */ | { t: 'purse'; id: string; as: 'throw' | 'burst' | 'back' | 'home' | 'greed' }
  /** The Gorged: a bite, he swells, he can hold no more, he groans before it, he bursts. `had`: how many are in him. */ | { t: 'gorge'; id: string; as: 'bite' | 'swell' | 'full' | 'groan' | 'burst'; had: number; /** Whom he has just finished. */ meal?: string }
  /** The Tearers: two have each other, one bites, they come apart, a hand meant for Dante has found one of them. */ | { t: 'tear'; id: string; as: 'grip' | 'bite' | 'apart' | 'clawed' }
  /** The Leaden: a blade rings off him, he goes over, he comes down, the cloak cracks, it is in pieces. */ | { t: 'lead'; id: string; as: 'ring' | 'topple' | 'land' | 'crack' | 'split'; yaw: number }
  /** The Cloven: he goes his round, is cut on it, is whole. */ | { t: 'cleft'; id: string; as: 'walk' | 'torn' | 'shut' }
  /** Hornets: they leave him, sting, turn to another, are driven apart. */ | { t: 'swarm'; id: string; as: 'loose' | 'sting' | 'turn' | 'scatter' }
  /** The Sullen: the mire bubbles, a hand comes up, shuts on his ankle or on nothing, pulls, and is hauled out with its man, who goes down again. */ | { t: 'sullen'; id: string; as: 'stir' | 'reach' | 'seize' | 'miss' | 'pull' | 'haul' | 'sink' }
  /** The Neutral: they see who is winning and are his (`to`), one of them strikes a demon for him, they go. */ | { t: 'neutral'; id: string; as: 'side' | 'strike' | 'leave'; to?: 'hero' | 'foe' }
  /** The Locked: his teeth are heard, he has one of his own side by the leg, Dante has come down on him, the ice has let go of him. */ | { t: 'locked'; id: string; as: 'chatter' | 'gnaw' | 'trod' | 'out' }
  /** The Thief: his teeth in him, or smoke out of his wound, up in his shape, down out of it, Dante has his own again, or never will. */ | { t: 'thief'; id: string; as: 'bite' | 'smoke' | 'rise' | 'fall' | 'back' | 'keep' }
  /** The Ruled: up the wall, off it, down on the floor, knocked off it, let go of, pulled up again, and rid of what wore him. */ | { t: 'ruled'; id: string; as: 'climb' | 'loose' | 'land' | 'shaken' | 'limp' | 'jerk' | 'free' }
  /** The Curs: the mire stirs over one, he comes up, goes down, howls. */ | { t: 'cur'; id: string; as: 'stir' | 'rise' | 'dive' | 'howl' }
  /** Two in one piece of ice: a blow falls on the ice, goes in between and cracks it, they part, the ice melts; they go at him; they butt each other. */ | { t: 'ram'; id: string; as: 'ice' | 'crack' | 'part' | 'ram' | 'butt' | 'melt' }
  /** A tomb (`id`: whose, or which Far-seer): he burns away, stirs in his fire, climbs, is beaten back; the lid is pushed, falls shut, or on him; the fire throws Dante up, or is fed with somebody. foreseen: a Far-seer is no longer where the thing was sent. grope: he strikes about him, blind. */ | { t: 'tomb'; id: string; as: 'ash' | 'stir' | 'climb' | 'beaten' | 'push' | 'shut' | 'crush' | 'blast' | 'fed' | 'foreseen' }
 
  /** He asks for something, and is answered or not. A weapon is taken up. The spear closes the wound it made. A frozen body breaks. */
  | { t: 'ask'; power: PowerId; answer: Answer } | { t: 'arm'; weapon: WeaponId } /** One of the ten is called, lands, is answered in time or too soon. */ | { t: 'special'; id: SpecialId; phase: SpecialPhase; n: number } /** He has one more to choose from. `key`: where it went, or -1. */ | { t: 'given'; id: SpecialId; key: number } | { t: 'healed'; target: string; hp: number; move: string } | { t: 'shatter'; target: string }
  /** A weapon is won, or a further step with it. The spear leaves him, stands in something, is called, comes home. The chain has hold of someone. */
  | { t: 'way'; way: WayId } | { t: 'won'; weapon: WeaponId; form: number } /** He has won a set of armour: the player's book keeps it. */ | { t: 'set'; id: SetId } | { t: 'spear'; phase: 'thrown' | 'stuck' | 'called' | 'caught'; in?: string } | { t: 'hooked'; target: string; draws: boolean }
  /** The measure of his blows: a line rhymes; three close a triangle; ten are whole; or it is broken off. `voices`: how many different sounds are in it. `r`: how far it reaches. */
  | { t: 'verse'; kind: 'line' | 'tercet' | 'canto' | 'broken'; n: number; was: number; voice?: Voice; voices: number; r: number }
  /** God's wrath falls on all of them. `let`: it begins. `fall`: the ground comes down, or the frozen one is thrown. `burst`: it breaks. */
  | { t: 'doom'; id: number; kind: DoomKind; phase: DoomPhase; yaw: number } | { t: 'unheard' }
  /** The wind has crossed fire, or water. `strike`: one thrown out alight, or one leap of the lightning, the `n`th. */ | { t: 'meet'; id: number; kind: MeetKind; phase: 'let' | 'strike' | 'end'; n: number }
  /** A foe's sin has met its answer. `left`: how many more it needs. */
  | { t: 'answered'; target: string; sin: SinId; by: Answered; left: number }
  /** `by` and `dmg` come with a `hurt` dealt by an enemy: its id, and the health lost. */
  | { t: SimpleEvent; by?: string; dmg?: number; move?: string; n?: number; tell?: Tell; way?: Way; react?: React; side?: Side; stop?: number }
  /** Turned by the hero's guard; the guard gives way; a foe loses its poise; a finisher begins; a body meets stone or another body. */
  | { t: 'clash'; by: string; way: Way } | { t: 'guardbreak' } | { t: 'broken'; target: string } | { t: 'slam'; target: string; on: 'wall' | 'foe' | 'floor'; speed: number }
  /** Something is taken into the hand, or leaves it. `sweep`: off the blade. `burst`: it turned on him. */
  | { t: 'grasp'; element: Element | 'arrow' | 'foe'; size: number } | { t: 'cast'; element: Element | 'arrow' | 'foe'; size: number; how: 'throw' | 'sweep' | 'set' | 'burst' }
  /** A beaten foe kneels to be judged; its sin is named and it is let go. */
  | { t: 'kneel'; target: string } | { t: 'spare'; target: string }
  /** A blow cut off before its next hit could land. `by`: a foe's id, or 'hero'. */
  | { t: 'cease'; by: string; move: string } | { t: 'finish'; target: string; id: FinishId; /** Times faster than for an elite, and a second foe caught by the same blade. */ rate?: number; also?: string } | { t: 'land'; speed: number }
  /** `blocked`: turned by a guard, so it wants steel and sparks. `move` and `dmg`: what did it, and the health it took. */
  | { t: 'hit'; target: string; heavy: boolean; blocked?: boolean; move?: Blow; n?: number; stop?: number; dmg?: number; react?: React; side?: Side; way?: Way } | { t: 'kill'; target: string; move?: Blow; dmg?: number; react?: React; /** What came off, which way the blade went, and how many he has now killed in one breath. */ lost?: Lost[]; way?: Way; streak?: number }
  /** The lake. `crack`: `n` plates are cracked within `r`. `open`: so many went. `shut`: one has frozen over. `in`, `out`: somebody goes into the water, or climbs out. */ | { t: 'ice'; phase: 'crack' | 'open' | 'shut' | 'in' | 'out'; n: number; r: number; by?: string }
  /** He is down out of the Hail, and all within `r` are thrown. */ | { t: 'hailed'; r: number }
  /** One of the many goes under water. */ | { t: 'plunge'; by: string }
  /** One of them comes apart altogether. `n`: how many bursts lie between this one and the blow that began it. */ | { t: 'burst'; target: string; n: number }
  /** Thrown on to a stake, and he stays there. `i`: which of the horde's things. */ | { t: 'spit'; target: string; i: number } | /** He went into a brazier, and its fire flies on along `f`. */ { t: 'spill'; target: string; f: { x: number; z: number } }
  /** A standing pier is struck and goes over along `f`, `long` metres of it; and again when it is `down`. */ | { t: 'topple'; f: { x: number; z: number }; long: number; down: boolean }
  /** The killing streak: it grew by a step, or it was lost. */
  /** The one sent from Heaven (9.64-105): the sound before him, his coming, the rod, and his going. */ | { t: 'sent'; cue: SentCue }
  | { t: 'streak'; n: number; tier: number; was: number } | { t: 'roar' } /* The many: a side of them rushes in; one leaps; some lose heart. */ | { t: 'surge'; n: number } | { t: 'pounce'; by: string; to: V3; secs: number } | { t: 'rout'; by: string }
  | { t: 'warn'; r: number; dur: number; beast?: true } | { t: 'strike'; r: number; what?: 'fire' | 'weight' | 'shaft' }
  | { t: 'matter'; m: MatterEvent }
  | { t: 'cutscene' | 'talk'; id: string } | { t: 'objective' | 'hint'; text: string } | { t: 'next'; level: string; /** The canto goes on there. */ on?: boolean }
  | { t: 'ending'; id: string } | { t: 'verb'; verb: Verb; on: boolean } | { t: 'switch'; id: string; on: boolean }
  | { t: 'hazard'; id: string; phase: HazardPhase } | { t: 'crumble'; id: string; gone: boolean } | { t: 'peril'; id: string; kind: Peril['kind']; phase: 'start' | 'clear' | 'hit' }
  | { t: 'siege'; id: string; phase: 'start' | 'wave' | 'over' } | { t: 'chase'; id: string; phase: 'start' | 'caught' | 'escaped' });
export type HazardPhase = 'rest' | 'warn' | 'on';
export type DeathCause = '' | 'fall' | 'blow' | 'crush' | 'burn' | 'mire' | 'caught' | 'gaze' | 'script';
