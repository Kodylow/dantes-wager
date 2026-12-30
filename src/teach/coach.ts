import type { Sim } from '../sim/sim.ts';
import type { SimEvent } from '../sim/types.ts';
import { T } from '../sim/tuning.ts';
import { LOST, type Way } from './way.ts';

/** What the coach has counted since the level began. Seconds, and times. */
export interface Seen { walked: number; fought: number; swings: number; kills: number; bled: number; great: number; fell: number; quiet: number }
/** One thing his body can do. It is told when it would help, and never again once he has done it. */
export interface Skill { id: string; say: string; /** In the middle of a fight, or only outside of one. */ fight: boolean; when(s: Sim, n: Seen): boolean; did(e: SimEvent, s: Sim): boolean }
/** What belongs to a fight is taught in the fight, by lessons.ts. In the order in which he needs them. Ours, all of it. `{jump}` and the like become the key or button in use. */
export const SKILLS: Skill[] = [
  { id: 'sprint', fight: false, say: 'Hold {sprint} to run. You climb, vault and leap by running at things.', when: (_, n) => n.walked > 9, did: (_, s) => s.player.state === 'ground' && Math.hypot(s.player.vel.x, s.player.vel.z) > T.walk + 1.5 },
  { id: 'map', fight: false, say: 'Press {map} to see all the ground you have covered.', when: (_, n) => n.quiet > 70, did: () => false },
  { id: 'sense', fight: false, say: 'Hold {sense} to see where the way leads, and to be told again what you were told.', when: (s, n) => n.quiet > 30 && s.can('sense'), did: (_, s) => s.sensing },
  { id: 'dash', fight: false, say: 'Fallen short? Press {dodge} in the air, once, to be thrown forward.', when: (_, n) => n.fell >= 1, did: e => e.t === 'dash' },
];
/** Times a thing is told before he is left in peace about it, the seconds between any two things the coach says, before the first, and before the same thing is said again. */
export const COACH = { times: 2, gap: 20, fightGap: 9, begin: 5, again: 60 };
const fresh = (): Seen => ({ walked: 0, fought: 0, swings: 0, kills: 0, bled: 0, great: 0, fell: 0, quiet: 0 });

const FAITHS = ['faith.1', 'faith.2', 'faith.3'];
/** Decides what help to give and when. Two kinds: how a thing is done, when he could use it and has never done it; and how to get on, when he does not. */
export class Coach {
  on = true; /** What he has done of himself, or been told often enough. Kept from day to day by the page. */ readonly known: Set<string>;
  private readonly told = new Map<string, { n: number; at: number }>(); private clock = 0; private n = fresh(); private wait = COACH.begin; private said = 0; private point = -1; private readonly learned: () => void;
  constructor(known: Iterable<string> = [], learned: () => void = () => {}) { this.known = new Set(known); this.learned = learned; }
  /** Another level. What he knows, he knows. */ begin() { this.n = fresh(); this.wait = COACH.begin; this.said = 0; this.point = -1; }
  private learn(id: string) { if (!this.known.has(id)) { this.known.add(id); this.learned(); } }
  /** He has opened the map, which the game itself never hears of. */ mapped() { this.learn('map'); }
  /** Leaps of faith he has made, as far as they matter: one mark each, so that it is kept with the rest. */ get dives() { return FAITHS.filter(k => this.known.has(k)).length; }
  event(e: SimEvent, s: Sim) {
    if (e.t === 'dive') { const k = FAITHS.find(k => !this.known.has(k)); if (k) this.learn(k); }
    const n = this.n; if (e.t === 'swing') n.swings++; else if (e.t === 'kill') n.kills++;
    else if (e.t === 'hurt' && e.by) { n.bled++; const f = s.enemies.find(x => x.id === e.by); if (f?.spawn.kind === 'brute') n.great++; } else if (e.t === 'death' && s.cause === 'fall') n.fell++;
    for (const k of SKILLS) if (!this.known.has(k.id) && k.did(e, s)) this.learn(k.id);
  }
  /** What to say now, or nothing. `free`: nothing else is being said to him. */
  update(s: Sim, way: Way, free: boolean, dt: number): string {
    const P = s.player, n = this.n, fight = s.inCombat || !!s.guardians.active; this.wait -= dt; this.clock += dt; if (P.state === 'dead' || s.cutscene) return '';
    if (fight) n.fought += dt; else { n.fought = 0; n.quiet += dt; if (P.state === 'ground') { const v = Math.hypot(P.vel.x, P.vel.z); if (v > 1 && v < T.walk + 1) n.walked += dt; } }
    for (const k of SKILLS) if (!this.known.has(k.id) && k.did({ t: 'step', p: P.p }, s)) this.learn(k.id);
    if (way.i !== this.point) { this.point = way.i; this.said = 0; }
    if (!this.on || !free) return '';
    // He does not get on: how the next piece of the way is taken. Said sooner to one who has died of it twice.
    const slow = LOST.hint + this.said * LOST.again; if (!fight && !s.guardians.active && this.wait < COACH.gap - 6 && way.lost > (way.falls >= 2 && !this.said ? 4 : slow)) { const t = way.tip(s); if (t) { this.said++; this.wait = COACH.gap; return t; } }
    if (this.wait > (fight ? COACH.gap - COACH.fightGap : 0)) return '';
    const k = SKILLS.find(k => !this.known.has(k.id) && k.fight === fight && this.clock - (this.told.get(k.id)?.at ?? -99) > COACH.again && k.when(s, n)); if (!k) return '';
    const t = (this.told.get(k.id)?.n ?? 0) + 1; this.told.set(k.id, { n: t, at: this.clock }); if (t >= COACH.times) this.learn(k.id); if (k.id === 'parry' || k.id === 'guard') n.bled = 0; if (k.id === 'dodge') n.great = 0; this.wait = COACH.gap; return k.say;
  }
}
