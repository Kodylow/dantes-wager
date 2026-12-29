import type { Sim } from '../sim/sim.ts';
import type { SimEvent } from '../sim/types.ts';
import { hdist } from '../sim/math.ts';
import { T } from '../sim/tuning.ts';
import { DOOM } from '../sim/arsenal/doom.ts';
import { LOST, type Way } from './way.ts';

/** What the coach has counted since the level began. Seconds, and times. */
export interface Seen { walked: number; fought: number; swings: number; kills: number; bled: number; great: number; fell: number; quiet: number }
/** One thing his body can do. It is told when it would help, and never again once he has done it. */
export interface Skill { id: string; say: string; /** In the middle of a fight, or only outside of one. */ fight: boolean; when(s: Sim, n: Seen): boolean; did(e: SimEvent, s: Sim): boolean }
const near = (s: Sim, r: number) => s.enemies.filter(e => e.state !== 'dead' && e.state !== 'dormant' && Math.abs(e.p.y - s.player.p.y) < 2.5 && hdist(e.p, s.player.p) < r);
/** In the order in which he needs them. Ours, all of it. `{jump}` and the like become the key or button in use. */
export const SKILLS: Skill[] = [
  { id: 'strike', fight: true, say: 'Strike with {attack}. Press it again as each blow lands, and they run together.', when: (s, n) => n.fought > 2.5 && n.swings === 0 && near(s, 6).length > 0, did: e => e.t === 'swing' },
  { id: 'parry', fight: true, say: 'Press {parry} as the pale ring closes: his blow is turned, and he lies open.', when: (_, n) => n.bled >= 2, did: e => e.t === 'parry' },
  { id: 'dodge', fight: true, say: 'A red mark cannot be turned. Press {dodge}, and be elsewhere.', when: (_, n) => n.great >= 1, did: e => e.t === 'dodge' || e.t === 'evade' },
  { id: 'guard', fight: true, say: 'Hold {parry} to keep your guard up. It wears, so do not hide behind it long.', when: (_, n) => n.bled >= 5, did: (_, s) => s.player.state === 'guard' && s.player.t > 0.4 },
  { id: 'heavy', fight: true, say: 'Hold {heavy} for the strong blow. It breaks a guard that light ones cannot.', when: (_, n) => n.kills >= 3 && n.swings > 14, did: (e, s) => e.t === 'swing' && !!s.player.act?.id.startsWith('heavy') },
  { id: 'judge', fight: true, say: 'You are heard. Press {judge}, and the ground, the fire or the wind answers for you.', when: (s, n) => n.fought > 4 && s.level.gifts?.wrath !== false && s.arsenal.grace.have >= DOOM.cost && near(s, 9).length > 1, did: e => e.t === 'doom' },
  { id: 'lock', fight: true, say: '{lock} fixes your eyes on one of them, however many there are.', when: (s, n) => n.kills >= 6 && near(s, 12).length > 2, did: (_, s) => !!s.player.lock },
  { id: 'sprint', fight: false, say: 'Hold {sprint} to run. You climb, vault and leap by running at things.', when: (_, n) => n.walked > 9, did: (_, s) => s.player.state === 'ground' && Math.hypot(s.player.vel.x, s.player.vel.z) > T.walk + 1.5 },
  { id: 'map', fight: false, say: 'Press {map} to see all the ground you have covered.', when: (_, n) => n.quiet > 70, did: () => false },
  { id: 'sense', fight: false, say: 'Hold {sense} to see where the way leads, and to be told again what you were told.', when: (s, n) => n.quiet > 30 && s.can('sense'), did: (_, s) => s.sensing },
  { id: 'dash', fight: false, say: 'Fallen short? Press {dodge} in the air, once, to be thrown forward.', when: (_, n) => n.fell >= 1, did: e => e.t === 'dash' },
];
/** Times a thing is told before he is left in peace about it, the seconds between any two things the coach says, before the first, and before the same thing is said again. */
export const COACH = { times: 2, gap: 20, fightGap: 9, begin: 5, again: 60 };
const fresh = (): Seen => ({ walked: 0, fought: 0, swings: 0, kills: 0, bled: 0, great: 0, fell: 0, quiet: 0 });

/** Decides what help to give and when. Two kinds: how a thing is done, when he could use it and has never done it; and how to get on, when he does not. */
export class Coach {
  on = true; /** What he has done of himself, or been told often enough. Kept from day to day by the page. */ readonly known: Set<string>;
  private readonly told = new Map<string, { n: number; at: number }>(); private clock = 0; private n = fresh(); private wait = COACH.begin; private said = 0; private point = -1; private readonly learned: () => void;
  constructor(known: Iterable<string> = [], learned: () => void = () => {}) { this.known = new Set(known); this.learned = learned; }
  /** Another level. What he knows, he knows. */ begin() { this.n = fresh(); this.wait = COACH.begin; this.said = 0; this.point = -1; }
  private learn(id: string) { if (!this.known.has(id)) { this.known.add(id); this.learned(); } }
  /** He has opened the map, which the game itself never hears of. */ mapped() { this.learn('map'); }
  event(e: SimEvent, s: Sim) {
    const n = this.n; if (e.t === 'swing') n.swings++; else if (e.t === 'kill') n.kills++;
    else if (e.t === 'hurt' && e.by) { n.bled++; const f = s.enemies.find(x => x.id === e.by); if (f?.spawn.kind === 'brute') n.great++; } else if (e.t === 'death' && s.cause === 'fall') n.fell++;
    for (const k of SKILLS) if (!this.known.has(k.id) && k.did(e, s)) this.learn(k.id);
  }
  /** What to say now, or nothing. `free`: nothing else is being said to him. */
  update(s: Sim, way: Way, free: boolean, dt: number): string {
    const P = s.player, n = this.n, fight = s.inCombat; this.wait -= dt; this.clock += dt; if (P.state === 'dead' || s.cutscene) return '';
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
