/** Powers, weapons, foes and the one sent: content, and the runtime that the sim drives. See docs/POWERS.md. */
import type { Cast, CastEvent, Foe, Out, PowerId, Status, StatusEvent } from './types.ts';
import type { World } from '../world.ts';
import type { IreBand, V3 } from '../types.ts';
import { Casts, type Target } from './casts.ts';
import { Afflicted, S } from './status.ts';
import { Grace, type Answer } from './grace.ts';
import { POWERS } from './powers.ts';
import { FLAKE, FOES } from './foes.ts';
import { DT } from '../math.ts';
import { Taking, type Give, type Held, type Well } from './take.ts';
export { Taking, GIVES, H, type Give, type Held, type Reach, type Well, type WellState } from './take.ts';
export * from './types.ts';
export { Casts, C, type Target } from './casts.ts';
export { Afflicted, S } from './status.ts';
export { Grace, G, type Answer } from './grace.ts';
export { POWERS } from './powers.ts';
export { WEAPONS, ARMS, type ArmsMoveId } from './weapons.ts';
export { FOES, FLAKE } from './foes.ts';
export { GUISES, guiseOf, type Guise, type GuiseId } from './guises.ts';
export { DOOM, DOOMS, Dooms, type Doom, type DoomKind, type DoomPhase } from './doom.ts';
export { MEET, MEETS, Meets, type Leap, type Meet, type MeetKind } from './meet.ts';
export { Sent, SENT, type Passage, type SentCue, type SentPhase } from './sent.ts';

/** The sim's side. It keeps health, poise, parries, reactions and death; the arsenal keeps what is in the air and what clings to bodies. */
export interface Keeper {
  world: World; rand: () => number; targets(): readonly Target[];
  /** A cast has reached a body. `dir`: the way it was going. `beat`: one beat of a thing that lasts. Return false if it was dodged or parried: then no charge clings. */
  struck(target: string, cast: Cast, by: string, dir: V3, beat: boolean, power: string): boolean | 'home';
  /** Health lost to a status this tick, already scaled. */
  ail(target: string, dmg: number, kind: Status): void;
  /** Something is let go where a cast ended. True if the place has taken it up as loose matter, and no cast is needed. */
  leave?(cast: Cast, by: string, p: V3): boolean;
  /** Where the holder of a beam stands and what it looks at, or null if it is dead, broken or has let go. */
  holds(by: string): { p: V3; aim: V3 } | null;
  /** How a body takes an element: its kind's `takes`. 1 is plain. */
  nature(target: string, element: Cast['element']): number;
}
export class Arsenal {
  casts: Casts; grace = new Grace(); ails = new Map<string, Afflicted>(); private events: (CastEvent | StatusEvent)[] = []; private k: Keeper;
  /** Seconds the blade still burns. */
  lit = 0; imbued: PowerId | null = null;
  /** What the place holds that can be turned. */
  taking: Taking;
  constructor(k: Keeper, wells: readonly Well[] = []) {
    this.k = k;
    this.casts = new Casts({ world: k.world, rand: k.rand, targets: () => k.targets(), emit: e => { this.events.push(e); }, leave: (c, by, p) => k.leave?.(c, by, p) ?? false, struck: (q, o, c, dir, beat) => { const got = k.struck(q.id, c, o.by, dir, beat, o.power); if (got === 'home') return got; if (got) this.cling(q.id, c.element, c.charge); } });
    this.taking = new Taking(this.casts, k.world, wells);
  }
  get live(): readonly Out[] { return this.casts.live; }
  of(id: string): Afflicted { let a = this.ails.get(id); if (!a) { a = new Afflicted((kind, on) => { const q = this.k.targets().find(x => x.id === id); this.events.push({ t: 'status', target: id, kind, on, p: { ...(q?.p ?? { x: 0, y: 0, z: 0 }) } }); }); this.ails.set(id, a); } return a; }
  /** An element touches a body: from a cast, or from a charged blow. */
  cling(id: string, element: Cast['element'], charge: number) { this.of(id).feel(element, charge * this.k.nature(id, element)); }
  /** May this be asked now? If given, the grace is spent, and `release` follows at `POWERS[id].at`. */
  ask(id: PowerId, band: IreBand): Answer { return this.grace.ask(POWERS[id], band, this.of('hero').has('dread')); }
  release(id: PowerId, p: V3, yaw: number) {
    const w = POWERS[id]; for (const c of w.casts) this.casts.let(c, id, 'hero', p, yaw);
    if (w.imbue) { this.lit = w.imbue.secs; this.imbued = id; if (w.imbue.element === 'fire') this.of('hero').warm(); }
  }
  /** His steel has caught fire by itself: what is on it already stays. */
  light(secs: number) { if (this.imbued && this.imbued !== 'fire') return; this.lit = Math.max(this.lit, secs); this.imbued = 'fire'; this.of('hero').warm(); }
  /** What the hero's next blow carries besides steel. */
  get edge() { return this.lit > 0 && this.imbued ? POWERS[this.imbued].imbue! : null; }
  foe(cast: Cast, name: string, by: string, p: V3, yaw: number, aim: V3) { this.casts.let(cast, name, by, p, yaw, aim); }
  /** The hand (combat/grasp.ts): what could be taken from here, one measure of it, and letting it go. */
  reach(p: V3, yaw: number, far?: number) { return this.taking.reach(p, yaw, far); }
  take(p: V3, yaw: number, far?: number, only?: Held['element']) { return this.taking.take(p, yaw, far, only); }
  give(h: Held, how: Give, by: string, p: V3, yaw: number, aim?: V3 | null) { return this.taking.give(h, how, by, p, yaw, aim); }
  /** Speed share, and whether it may begin anything. */
  slow(id: string) { return this.ails.get(id)?.slow ?? 1; }
  held(id: string) { return this.ails.get(id)?.has('frozen') ?? false; }
  /** A blow that staggers or worse has landed. On a frozen body it shatters: add this. */
  shatter(id: string) { return this.ails.get(id)?.shatter() ? S.shatter : null; }
  /** A foe is dead: what it held ends, and an ember bursts where it falls. */
  dead(id: string, kind = '', p?: V3) { this.casts.loose(id); this.ails.get(id)?.clear(); this.ails.delete(id); if (p && foeOf(kind)?.trait === 'embers') this.casts.leave(FLAKE, 'burst', id, p, 0); }
  /** The Cherub turns the same move twice running. `last`: what landed or was turned before this. */
  static answers(foe: Foe, move: string, last: string | null) { return foe.trait === 'logician' && move === last; }
  /** What has happened since this was last asked. */
  drain() { const e = this.events; this.events = []; return e; }
  /** Once a tick, after the bodies have moved. */
  step() {
    if (this.lit > 0 && (this.lit -= DT) <= 0) this.imbued = null;
    this.taking.tick(); this.casts.tick(by => this.k.holds(by));
    for (const [id, a] of [...this.ails]) { if (a.has('burning')) this.k.ail(id, (id === 'hero' ? S.burn.hero : S.burn.foe) * (id === 'hero' ? 1 : this.k.nature(id, 'fire')) * DT, 'burning'); a.tick(); }
  }
  /** Back to a checkpoint. Grace is kept: it was a gift. */
  reset() { this.casts.clear(); this.taking.reset(); for (const a of this.ails.values()) a.clear(); this.ails.clear(); this.lit = 0; this.imbued = null; this.events = []; }
}
export const foeOf = (id: string): Foe | undefined => (FOES as Record<string, Foe>)[id];
