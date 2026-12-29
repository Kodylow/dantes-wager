/** Shared contracts. Everything in src/sim is pure and deterministic: no DOM, three.js, Date or Math.random. */
export interface V3 { x: number; y: number; z: number }

/** A yaw-rotated box: the only collision primitive. `c` centre, `h` half extents. */
export interface Solid {
  id: string; c: V3; h: V3; yaw: number;
  /** Whole face can be climbed. Otherwise only its top lip can be grabbed. */
  climb?: boolean;
  /** Visual material key; no effect on simulation. */
  skin?: string;
  /** Collides and keeps its `skin` for footsteps, but the level draws it itself. */
  hidden?: boolean;
}
export interface Zone { c: V3; h: V3 }

/** Wind blows for `on` seconds out of every `period`, inside `zone`. */
export interface Wind { zone: Zone; dir: V3; strength: number; period: number; on: number; phase: number }
/** Leap of faith: jump while inside `zone` to dive to `to`. */
export interface Leap { zone: Zone; to: V3 }
/** Repeating ground strikes aimed at the player while enabled. */
export interface Strikes { id: string; every: number; warn: number; radius: number; damage: number; zone: Zone }

export type EnemyKind = 'umbra' | 'brute';
export interface EnemySpawn { id: string; kind: EnemyKind; p: V3; yaw: number; group: string; dormant?: boolean; patrol?: V3[] }

export type Action =
  | { do: 'cutscene'; id: string } | { do: 'checkpoint' } | { do: 'objective'; text: string }
  | { do: 'hint'; text: string } | { do: 'spawn'; group: string } | { do: 'strikes'; id: string; on: boolean }
  | { do: 'next'; level: string } | { do: 'heal' };
/** Fires once when every stated condition holds. */
export interface Trigger {
  id: string; zone?: Zone; cleared?: string; after?: string;
  /** Holds when the player gave this answer in a scene, in this level or an earlier one. `option: null`: never asked. */
  chose?: { scene: string; option: string | null };
  interact?: string; actions: Action[];
}

export type RouteMode = 'run' | 'climb' | 'leap' | 'fight' | 'interact' | 'gust';
/** The authored critical path. The bot must finish the level by following it with ordinary input. */
export interface RoutePoint { p: V3; mode: RouteMode; r?: number }

export interface Prop { kind: string; p: V3; yaw?: number; s?: number }
export interface Mood { sky: number; fog: number; fogDensity: number; key: number; keyDir: V3; ambient: number; accent: number; weather: 'none' | 'storm' | 'ash' | 'snow'; /** Key light strength. Default 2.6. */ sun?: number }
export interface Level {
  id: string; title: string; canto: string; mood: Mood;
  spawn: V3; yaw: number; killY: number; ire: boolean;
  solids: Solid[]; props: Prop[]; winds: Wind[]; leaps: Leap[]; strikes: Strikes[];
  enemies: EnemySpawn[]; triggers: Trigger[]; route: RoutePoint[];
}

/** Player intent for one tick. Move is in world space, so replays do not depend on the camera. Buttons are held state. */
export interface Input {
  mx: number; mz: number; sprint: boolean; jump: boolean; attack: boolean; parry: boolean;
  dodge: boolean; interact: boolean; sense: boolean;
}
export const NO_INPUT: Input = { mx: 0, mz: 0, sprint: false, jump: false, attack: false, parry: false, dodge: false, interact: false, sense: false };

export type PlayerState = 'ground' | 'air' | 'climb' | 'move' | 'dive' | 'dodge' | 'attack' | 'parry' | 'hurt' | 'dead';
export type MoveKind = 'vault' | 'hop' | 'mantle' | 'wallrun' | 'takedown';
export type EnemyState = 'dormant' | 'idle' | 'chase' | 'circle' | 'windup' | 'strike' | 'recover' | 'stagger' | 'dead';
export type IreBand = 'sullen' | 'calm' | 'righteous' | 'wrath';

export type SimpleEvent = 'step' | 'jump' | 'leap' | 'dive' | 'splash' | 'grab' | 'vault' | 'mantle' | 'swing' | 'parry' | 'dodge' | 'hurt' | 'death' | 'respawn' | 'checkpoint' | 'takedown' | 'wrath' | 'gust' | 'alert' | 'windup';
export type SimEvent = { p: V3 } & (
  | { t: SimpleEvent } | { t: 'land'; speed: number } | { t: 'hit'; target: string; heavy: boolean } | { t: 'kill'; target: string }
  | { t: 'warn'; r: number; dur: number } | { t: 'strike'; r: number }
  | { t: 'cutscene'; id: string } | { t: 'objective' | 'hint'; text: string } | { t: 'next'; level: string });
