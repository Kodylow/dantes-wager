/** Contracts for guardians: creatures met as the poem meets them, won by the right act and never by draining a health bar. */
import type { Input, Level, Solid, V3, Zone } from '../types.ts';
import type { Player } from '../sim.ts';
import type { World } from '../world.ts';
import type { Matter } from '../elements/matter.ts';

interface Base {
  /** Also the prefix of every flag this guardian raises: `<id>.awake`, `<id>.won` and its beats. */
  id: string;
  /** Trigger or cutscene id that rouses it. Left out, it is awake from the first tick. */
  wake?: string;
}
/** Gluttony. Three heads that hunt by sound, sight and smell; fill all three throats with earth (6.25-27). */
export interface CerberusSpec extends Base { kind: 'cerberus'; p: V3; yaw: number; /** Flat ground he may roam. */ arena: Zone; /** Mounds the player can take earth from. */ earth: V3[] }
/** Violence. He is undone by his own anger: bait his charges through the bars, then run to the passage while he is wroth (12.26). */
export interface MinotaurSpec extends Base { kind: 'minotaur'; p: V3; yaw: number; arena: Zone; /** Stone slabs shutting the passage. Each falls to one charge. `p` is the base centre. */ bars: { p: V3; yaw: number; w: number; h: number; d: number }[]; /** Reaching this while he reels wins. */ passage: Zone }
/** Malebolge. The false escort, the chase, and Virgil's arms (21.127-139, 23.34-57). */
export interface MalebrancheSpec extends Base { kind: 'malebranche'; /** Dike the escort walks and the chase runs: player-height ground points, in order. */ path: V3[]; /** Index in `path` where they turn on you. */ betray: number; /** The last bank, where Virgil takes Dante up. */ ledge: Zone; /** Where the slide ends, down in the next ditch. */ foot: V3 }
/** Violence into Malebolge. You ride him down in circles; his face lies and his tail does not. */
export interface GeryonSpec extends Base { kind: 'geryon'; /** Where the player stands to mount. */ mount: Zone; /** Where he lies along the brink. */ p: V3; yaw: number; /** Axis of the spiral, at the bottom. */ centre: V3; radius: number; turns: number; /** Where the player is set down. */ land: V3 }
/** The Emperor. He does nothing. The level builds his body; this is only his wind, the holding fast, and the turn (34.46-81). */
export interface LuciferSpec extends Base {
  kind: 'lucifer';
  /** Seconds of stillness, of the wings opening (the warning), and of wind. */
  clock: { still: number; opening: number; wind: number };
  gusts: { zone: Zone; /** Unit vector the wind blows toward. */ dir: V3; /** Metres per second it drives whoever stands in the open. */ strength: number }[];
  /** At the hip, where down becomes up: inside `zone` the player turns round and comes out at `to`. */
  turn: {
    zone: Zone; to: V3; yaw: number;
    /** The level rolls the visible world itself, by `rolled`: the camera stays level, and the player stays where they stood (`to` and `yaw` are not used). */
    world?: true;
    /** Length of the roll. Default 3.6. */
    seconds?: number;
    /** Camera distance to ask for at the height of the roll. */
    dist?: number;
    /** The turn is a labour: it goes on only while *interact* is held, and sinks back a third as fast when it is let go. At 0 the player is free. */
    hold?: true;
    /** Boxes that are solid until the turn is complete, and again if a death undoes it. Give the level's own mesh for the picture. */
    bar?: { c: V3; h: V3 } | { c: V3; h: V3 }[];
  };
  /** Reaching this after the turn ends it. */
  end: Zone;
}
/** The builder of Babel, risen from the well to the waist. Rules and measures: `nimrod/plan.ts`. */
export interface NimrodSpec extends Base {
  kind: 'nimrod';
  /** Where his spine meets the floor of the court, and the way he faces: at yaw 0 he looks to +Z. */
  p: V3; yaw: number;
}
/** The Minotaur at his full size: the cow, the Labyrinth, the horn, the bare fists and the slide. Rules and measures: `asterion/plan.ts`. */
export interface AsterionSpec extends Base {
  kind: 'asterion';
  /** The middle of his court. At yaw 0 Dante comes in from +Z and the slide goes down towards -Z. */
  p: V3; yaw: number;
}
/** Lucifer as a fight that cannot be won: five times he heaves himself out of the ice. Rules and measures: `emperor/plan.ts`; design: docs/LUCIFER.md. */
export interface EmperorSpec extends Base {
  kind: 'emperor';
  /** Where he stands in the ice (y 0 is the lake), and the way he faces: at yaw 0 he looks to +Z. */
  p: V3; yaw: number;
}
/** Geryon as a fall (Inferno 16.106 to 17.136): the seat, the hide, the second body, the walls, one thrust. Rules and measures: `fall/plan.ts`; design: docs/GERYON.md. */
export interface GeryonFallSpec extends Base {
  kind: 'geryon-fall';
  /** The middle of the shaft at the height of the brink. At yaw 0 Dante comes in from +Z, and the river falls on his right. */
  p: V3; yaw: number;
}
/** Cacus, among the thieves (25.16-33): the road he gallops, the sword he steals, his cave under it, the ride and the count. Rules and measures: `cacus/plan.ts`; design: docs/CACUS.md. */
export interface CacusSpec extends Base {
  kind: 'cacus';
  /** The middle of the dike, on its top. At yaw 0 it runs along Z, and he comes from -Z. */
  p: V3; yaw: number;
  /** The ditches are the level's own, and lie so far under the road and run so far out from its middle, metres: the serpents come up in them when he wakes, and go down again when it is over. Left out, he brings ditches of his own. */ ditch?: { deep: number; wide: number };
  /** What of the level's stands by the edge of the road: from `z0` to `z1` along it, `side` 1 or -1 of X, so high. The lens keeps off it. */ beside?: { side: 1 | -1; z0: number; z1: number; top: number }[];
}
/** The judge of Hell, whose tail is the pillars of his hall (5.4-24). Rules and measures: `minos/plan.ts`. */
export interface MinosSpec extends Base {
  kind: 'minos';
  /** Under his seat, on the floor of the hall, and the way he faces: at yaw 0 he looks to +Z, and Dante comes in at z 88. */
  p: V3; yaw: number;
}
/** The ferryman, who breaks his own ship in two with Dante aboard, and is stopped by a word (3.82-136). Rules and measures: `charon/plan.ts`. */
export interface CharonSpec extends Base {
  kind: 'charon';
  /** The middle of his ship at the height of her deck. At yaw 0 she lies along Z, he has the bow at -Z, and Dante comes aboard over the stern at z 24. The river is 3.2 m below and its bed 15. */
  p: V3; yaw: number;
  /** She is under way and Dante stands on her already: her stern is shut, and the shore lies far behind. */ aboard?: true;
}
/** Cerberus as the ground itself: the hill is his back, and he gets up under the fight (6.13-33, 9.97-99). Rules and measures: `worm/plan.ts`. The hound of the Gluttony level is `cerberus`. */
export interface WormSpec extends Base {
  kind: 'worm';
  /** The middle of the field, at the height of its ground. At yaw 0 Dante comes in from +Z, 44 m out. The field has to be made by him alone, for he takes it up with him; and there must be nothing of the level's for 50 m under it. */
  p: V3; yaw: number;
}
export type GuardianSpec = WormSpec | GeryonFallSpec | CacusSpec | CharonSpec | MinosSpec | EmperorSpec | AsterionSpec | NimrodSpec | CerberusSpec | MinotaurSpec | MalebrancheSpec | GeryonSpec | LuciferSpec;
export type GuardianKind = GuardianSpec['kind'];

declare module '../types.ts' { interface Level { guardians?: GuardianSpec[] } }

/** What the camera would like, as a request. `roll` in radians; `look` a world point to favour. */
export interface CameraHint { dist?: number; height?: number; fov?: number; roll?: number; look?: V3;
  /** A staged shot: where the lens is and what it looks at, in the world. While given, it takes the picture from the play camera and gives it back smoothly. `cut`: a new number is a hard cut. `glance`: a look aside in the middle of play, cut in and out; the stick goes on meaning what it meant. */
  /** What the play camera may not go through or see him through: upright posts, metres. */ keep?: { p: V3[]; r: number; h: number; /** 0 to 1: how much lies about on the ground that would hide him, so that he has to be looked down on. */ high?: number };
  shot?: { eye: V3; at: V3; fov: number; cut?: number; /** The horizon turned over, radians; it is come to slowly. */ roll?: number; glance?: boolean; /** With `glance`: the play camera is left looking the way the shot did. */ turn?: boolean; /** The lens goes with Dante's body as it is drawn, wherever his hands have pulled it. */ rider?: boolean ; /** This is play, not a staged shot, and the lens is led all the same: what stands before Dante thins out, and the stick leans the view round him. It goes back by itself, unless `free`: then there is nothing it has to show. */ play?: { free: boolean } } }
/** What the player's body is doing while a guardian carries it: the id of a beat, seconds into it, how long it runs, and whether it still waits for a button. */
export interface Carry { id: string; t: number; dur: number; waits: boolean }
/** Beats for sound, effects and picture. `what` is listed per guardian in docs/GUARDIANS.md. */
export interface GuardianEvent { id: string; kind: GuardianKind; what: string; p: V3; k?: number }

/** All that a guardian may do to the world. Everything goes through here, so the sim can change underneath. */
export interface Host {
  /** Loose elements: `offer`, `withdraw`, `blocks`, `crush`, `targets`, `struck`, `blow`. */ readonly matter: Matter;
  readonly level: Level; readonly world: World; readonly player: Player; readonly time: number;
  /** Where the player will respawn. A new object each time a checkpoint is taken. */
  readonly checkpoint: V3;
  /** Seeded, so every run replays exactly. */
  rand(): number;
  /** True only on the tick the button goes down. */
  pressed(b: 'jump' | 'attack' | 'parry' | 'dodge' | 'interact'): boolean;
  /** 0 silent to 1 loud: sprinting, landing, swinging. */
  readonly noise: number;
  /** On the tick the player's swing connects: where the blade is and how hard. Null otherwise. */
  readonly blow: { p: V3; heavy: boolean } | null;
  /** The solid the player stands on, climbs, or is mantling to. */
  readonly support: Solid | null;
  /** True within the first instants of a parry. */
  readonly parrying: boolean;
  hurt(dmg: number, from: V3 | null): void;
  kill(): void;
  /** Throw the player: breaks any hold. */
  fling(vx: number, vy: number, vz: number): void;
  /** Hold the player at a place, out of their own control, this tick. Call every tick; `release` ends it. */
  seat(p: V3, yaw: number): void;
  release(vx?: number, vy?: number, vz?: number): void;
  /** Take hold of the climbable face the player looks at, within arm's reach. False if there is none. */
  cling(): boolean;
  /** Move the player elsewhere, still seated or standing. */
  place(p: V3, yaw?: number): void;
  /** Move a solid, taking along whoever stands on it or clings to it. */
  move(s: Solid, c: V3, yaw?: number): void;
  /** Call after adding to or removing from `solids`. `move` does it itself. */
  rebuild(): void;
  /** Ring telegraph, then the blow lands: hurts the player inside unless they dodge. */
  strike(p: V3, r: number, dur: number, dmg: number, /** What lands: fire if nothing is said. */ what?: 'fire' | 'weight' | 'shaft'): void;
  /** Kills whoever of the level's foes stands within `r`: a guardian's weight spares nobody. */
  crush(p: V3, r: number): void;
  /** Calls up as many of a sleeping group as there are places, and sets them there. */
  raise(group: string, at: V3[]): void;
  /** Wears health away without a blow. */
  wear(dmg: number): void;
  /** Nothing can touch the player now: a dodge, a leap, a finisher. */
  readonly untouchable: boolean;
  /** One of the level's foes is on the player. For the bot. */
  readonly pressing: boolean;
  flag(name: string): void;
  has(name: string): boolean;
  say(e: 'hint' | 'objective', text: string): void;
  /** Tell the picture and the sound. */
  cue(what: string, p: V3, k?: number): void;
  /** Nobody is dull with this before him: anger stays out of the sullen band, which would grey the picture and blunt his blows. */
  rouse(): void;
  addIre(d: number): void;
}

export interface Guardian {
  readonly spec: GuardianSpec;
  state: string;
  /** Seconds in `state`. */
  t: number;
  won: boolean;
  camera: CameraHint | null;
  /** Set while it carries the player through a staged beat. */
  carry?: Carry | null;
  /** True while it sets the player's place in the air every tick, on a flight with an end of its own. */
  readonly flying?: boolean;
  /** Its body as collision. Skin 'none': the rig draws it. Present even while it sleeps. */
  solids: Solid[];
  /** One tick, after the player has moved. Only called while awake, and not during cutscenes, hit-stop or death. */
  tick(h: Host, inp: Input): void;
  /** The player has just respawned at the level's checkpoint. Go back to a fair place, keeping what is honestly won. */
  reset(h: Host): void;
  /** What a save from this moment has to hold of him, as plain JSON, or null if the fight could not be taken up from it. */
  keep(h: Host): object | null;
  /** Directions for a restart that can differ from the live fight or the last checkpoint. */
  readonly restartDirections?: Readonly<Record<string, string>>;
  /** Newly made, and read back from a save. */
  restore(h: Host, was: Record<string, unknown>): void;
  /** Text for the interact button, when this guardian offers one here. */
  prompt(h: Host): string | null;
  /** Bot policy: how to win, by ordinary input. Reads only. Null hands control back to the route. `skill` 0..1; `n` counts ticks. */
  advise(h: Host, skill: number, n: number): Input | null;
  /** Numbers that must match when a replay is identical. */
  hash(): number[];
}
