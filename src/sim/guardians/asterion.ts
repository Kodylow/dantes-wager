import type { Input, Solid, V3 } from '../types.ts';
import { NO_INPUT } from '../types.ts';
import { angDiff, clamp, DT, fwd, hdist, lerp, turn, v, yawOf } from '../math.ts';
import { Being } from './base.ts';
import type { AsterionSpec, Carry, Host } from './types.ts';
import { lens } from './asterion/lens.ts';
import { A, alongOf, between, box, cellAt, cellOf, CELLS, CLIPS, ISLE, ISLES, isleOf, onIsle, PASSAGE, PIERS, PITCH, riftNow, ROW, SAID, STEPS, toIsle, WALLS, wayAt, wayYaw, WOUNDS, type ClipId, type Isle, type Lean, type RideId, type Soul, type Stand, type Wall, type Wound } from './asterion/plan.ts';

/** Seconds, metres and wounds. */
export const K = {
  /** "On the border of the broken chasm the infamy of Crete was stretched along." Seconds in which he sees Dante and gets up; from when he goes, and how fast; and how far off the wooden cow he begins to be hidden in her. */
  wake: { see: 1, up: 0.95, go: 3.6, speed: 13, into: 3.4 },
  /** What he leaves of his arm: at the sight of Dante, and at the end of each movement. */
  bites: [0.34, 0.56, 0.78, 1],
  /** The wooden cow: it creaks, it rolls at him, it stands, it bursts. */
  cow: { creak: 1.1, roll: 1.7, speed: 10.5, half: 1.9, dmg: 16, burst: 0.62, shards: 5.5 },
  run: { speed: 14, acc: 60, gallop: 12.5, turn: 5 },
  /** He holds the line of a charge until `lock` metres away, then nothing turns him. */
  charge: { tell: 0.8, half: 1.95, dmg: 28, lock: 6.5, bend: 1.5, most: 2.6, over: 2.5, blind: 3 },
  /** Dante on his horns: how long, how he is thrown, and what the stones he goes through do to him. */
  horned: { hold: 0.85, vx: 13, vy: 5.5, wall: 5, flight: 0.9 },
  /** Panting after a charge, by movement; stunned by a pier; held fast in one. */
  pant: { cow: 1.15, maze: 1.25, horns: 0.55 }, dazed: 1.5, stuck: 4.2, reel: 4.2,
  /** Blows it takes: a light one counts 1, a heavy one 2, one on a guarded hide `chip`. */
  need: { cow: 20, maze: 24, horn: 14 }, chip: 0.12, patience: 3, lull: 0.3,
  souls: { n: 14, speed: 3.8, reach: 4.2, herd: 4 }, grab: { hold: 3, tugs: 5, dmg: 28 },
  /** The bout: blows to the first, second and third stagger. */
  bout: [8, 17, 26],
  /** The slide. Speeds in metres a second; `near`: from here he lunges. */
  slide: { pace: 7, hurry: 10.5, slack: 13, start: 11, near: 9, tell: 0.7, surge: 14, secs: 0.75, rest: 1.9, half: 1.7, dmg: 26, rock: 2.5, warn: 1.1, r: 2.1, rockDmg: 16 },
  /** He has his death blow. He lurches off (`first`), goes down (`knee`), gets up and lurches the other way into the stone (`stone`), and then he sees Dante (`sees`). `reach`: from here he has him. */
  mortal: { first: 0.35, knee: 1.55, second: 2.75, stone: 4, sees: 4.6, speed: 5.2, run: 13, reach: 4.6, dmg: 6 },
  /** He leaps over Dante, comes down before him on the island, and sweeps it with his arm. */
  bound: { crouch: 0.5, air: 1.05, high: 8, r: 2.8, dmg: 20, wait: 0.12, reach: 4.7 },
  /** On an island with him. `need`: blows that drive him off it; `most`: seconds that it holds them both. `rush`: he goes for him across it. */
  duel: { need: 6, warn: 13, most: 25, reel: 1.9, lull: 0.35 }, rush: { tell: 0.8, speed: 13, acc: 50, half: 1.6, dmg: 22 },
  /** Driven off it he springs to the next, which swings in under him. How long the one he leaves still holds; and how fast one swings, a second. */
  spring: { /** Seconds he hangs at the brink when he has run past Dante there. */ brink: 1.5, crouch: 0.45, air: 1.15, high: 5, holds: 1.9, row: 0.42 }, swing: 0.85,
  /** Seconds he may stand about on the way down before the stone under him begins to go. */
  dawdle: 3.5,
  /** The fire out of the seams, and below. */
  fire: { dmg: 13, again: 0.8, half: 0.95, deep: 6.5 },
  /** The end of it, on the lip of the passage. `over`: seconds in which he makes his leap; `reach`: from then until Dante has him by the horn; `edge`: how far below the lip his hooves hang; `climb`: metres a second by which he gets up while nobody stops him; `up`: when Dante is on his feet again. */
  taken: { over: 0.66, reach: 0.3, edge: 5.05, climb: 0.22, up: 1.45 },
  answer: 1.7, slip: 14, /** Seconds into the death blow at which the horn is in. */ entry: 0.26,
} as const;
/** Blows that fall in front of him. `at` and `r`: a ring on the ground instead of an arc. `next`: the second of the clip at which the following blow may begin. */
const BLOWS = {
  gore: { rate: 0.85, dmg: 22, reach: 6.4, arc: 0.75, turn: 2.6, next: 1.3, parry: true, push: 9 },
  rear: { rate: 1, dmg: 26, reach: 0, arc: 0, at: 3.4, r: 5.4, turn: 2.2, next: 2.1, parry: false, push: 8 },
  backhandL: { rate: 1, dmg: 20, reach: 5.4, arc: 1.5, turn: 3.2, next: 1.12, parry: true, push: 8 }, backhandR: { rate: 1, dmg: 20, reach: 5.4, arc: 1.5, turn: 3.2, next: 1.12, parry: true, push: 8 },
  slam: { rate: 1, dmg: 26, reach: 0, arc: 0, at: 3, r: 4.2, turn: 2.6, next: 1.8, parry: false, push: 7 },
  grab: { rate: 1, dmg: 0, reach: 4.8, arc: 0.7, turn: 3, next: 1.5, parry: false, push: 0 },
  hook: { rate: 1, dmg: 17, reach: 4.9, arc: 1.2, turn: 3.6, next: 1.05, parry: true, push: 6 }, straight: { rate: 1, dmg: 13, reach: 5.6, arc: 0.5, turn: 3.6, next: 0.85, parry: true, push: 6 }, headbutt: { rate: 1, dmg: 20, reach: 4.4, arc: 0.7, turn: 3.6, next: 1.3, parry: true, push: 9 },
} as const;
export type BlowKind = keyof typeof BLOWS;
export type Phase = 'sleep' | 'cow' | 'maze' | 'horns' | 'fists' | 'slide' | 'won';
export type ActKind = BlowKind | 'roll' | 'birth' | 'charge' | 'skid' | 'open' | 'roam' | 'feed' | 'tear' | 'fury' | 'stuck' | 'unhorn' | 'lunge' | 'bound' | 'wake' | 'mortal' | 'rush' | 'spring';
/** What he is doing. */
export interface Act { kind: ActKind; t: number; dur: number; /** Where it is meant for, in his frame. */ to: V3; /** The blow has fallen. */ hit: boolean; got: 'hit' | 'miss' | 'parried' | 'blocked' | null; mark: 'horned' | 'held' | null; tugs: number; /** Blows still to come in this combination. */ more: BlowKind[]; /** Drawn afresh for each act: what the bot rolls against. */ roll: number; /** How far a run has gone, and which lane a lunge takes. */ far: number; /** The way he takes through the Labyrinth. */ way: V3[] }
export interface Beat { dur: number; /** The button that carries it. */ ask?: 'attack' | 'interact' | 'jump'; cue: string; /** What is heard as it runs, if not the beat's own name. */ said?: string; wound?: Wound; to?: number; hint?: string; clip?: ClipId }
/** So many slabs down he comes to rest when he is thrown out through the gate: clear of what comes down from it behind him. */
const FAR = 3.2, LANDS = wayAt(FAR), LEVEL = (): Lean => ({ x: 0, y: 0, pitch: 0, roll: 0, off: 0 });
/** What Dante does on him, step by step. A step that asks waits for the button, then runs. */
export const RIDES: Record<RideId, Beat[]> = {
  neck: [{ dur: 0.95, cue: 'leap' }, { dur: 0.7, ask: 'interact', cue: 'grip', hint: '{interact} Hold on' }, { dur: 0.85, ask: 'attack', cue: 'drive', wound: 'hump', to: 0.5, hint: '{attack} His own horn' }, { dur: 0.8, ask: 'interact', cue: 'hold', hint: '{interact} Hold on' }, { dur: 1, ask: 'attack', cue: 'home', wound: 'hump', to: 1, hint: '{attack} Drive it in' }, { dur: 0.9, ask: 'attack', cue: 'sword', wound: 'shoulder', to: 1, hint: '{attack} The sword' }, { dur: 1, cue: 'thrown' }],
  bout: [{ dur: 0.7, cue: 'close', clip: 'kneel' }, { dur: 0.5, ask: 'attack', cue: 'rib', wound: 'ribs', to: 1, hint: '{attack} Break him' }, { dur: 0.5, ask: 'attack', cue: 'jaw', wound: 'cheek', to: 1, hint: '{attack} Again' }, { dur: 0.95, ask: 'interact', cue: 'seize', hint: '{interact} Take him by the horn' }, { dur: 1.9, ask: 'attack', cue: 'mortal', hint: '{attack} The death blow', clip: 'stagger3' }, { dur: 1.9, cue: 'hurl', clip: 'backhandR' }],
  taken: [{ dur: 0.96, cue: 'leap', clip: 'charge' }, { dur: 0.55, ask: 'attack', cue: 'lip', said: 'horn-cracks', hint: '{attack} Break it off', clip: 'stuck' }, { dur: 1.95, cue: 'gone', clip: 'stagger3' }],
};
const mix = (a: V3, b: V3, k: number) => v(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)), smooth = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const ahead = (p: V3, yaw: number, f: number, x = 0, y = 0) => { const c = Math.cos(yaw), s = Math.sin(yaw); return v(p.x + x * c - f * s, p.y + y, p.z - x * s - f * c); };
const isBlow = (k: ActKind): k is BlowKind => k in BLOWS;
/** Where Dante stands when a movement begins again. */
const START: Record<Exclude<Phase, 'sleep' | 'won' | 'slide'>, V3> = { cow: v(0, 0.05, 15.6), maze: v(A.cell / 2, 0.05, A.cell * 1.5), horns: v(0, 0.05, 6), fists: v(0, 0.05, 4) };
/** How near the edges of an island the middle of him goes, forward of its own middle and across. */
const EDGE = { f: 6.4, r: 3.8 };
/** Half the height of the box that stands for him: so tall that nobody comes down on his back but by the horn. */
const BODY = 4.5;
const HOME = v(0, 0, -11), COW = v(0, 0, -7), /** Where he lies, along the edge of the chasm, his head towards whoever comes. */ LAIR = v(-8, 0, -14.4), LIES = -Math.PI / 2 - 0.3;

/** "The infamy of Crete ... he bit himself, even as one whom anger racks within" (12.12-15). Conceived in a wooden cow, kept in a maze, killed with bare hands, and brought down by the mountain that Christ shook. */
export class Asterion extends Being<AsterionSpec> {
  phase: Phase = 'sleep'; /** Seconds in the phase. */ pt = 0;
  /** In the fight's frame. */ p: V3 = { ...LAIR }; yaw = LIES; speed = 0; /** Stretched on the ground, 1, to on his feet, 0; and 0 to 1 how far he has gone into her who bore him. */ lies = 1; into = 0; /** On all fours, or on two legs. */ stance: 'four' | 'two' = 'four';
  /** With fists: 0 on his feet, 1 on one knee. First it gives when he is hurt; at the last he fights from it. */ low = 0;
  act: Act | null = null; ride: { id: RideId; step: number; t: number; go: boolean; wait: number; from: V3; /** The side with more room to see from: 1 his right, -1 his left. */ side: number; /** Seconds since it began, waiting and all; where he was then, and which way he stood. */ age: number; at: V3; yaw: number } | null = null;
  /** The clip to play, the second of it, and how fast it runs. Its strike is the sim's strike. */ clip: { id: ClipId; t: number; rate: number } = { id: 'quad-idle', t: 0, rate: 1 };
  wounds: Record<Wound, number> = Object.fromEntries(WOUNDS.map(w => [w, 0])) as Record<Wound, number>;
  /** The right horn is on his head. Off, it lies at `hornAt` until Dante takes it up. */ hornR = true; /** The left one is, until the very end. */ hornL = true; /** It is in Dante's hand. */ trophy = false; /** The way out to the slide has been burst open. */ gate = false; hornAt: V3 | null = null; /** The sword is gone in his shoulder: Dante has his hands. */ bare = false;
  /** The wooden cow. `burst` 0 to 1; `worn`: how much of it still hangs on him. */ cow = { p: { ...COW }, yaw: Math.PI, burst: 0, worn: 1 };
  walls = new Map<string, Stand>(WALLS.map(w => [w.id, { up: w.of === 'ruin' ? 1 : 0, broken: null }])); piers = new Map<string, { up: number; cracks: number }>(PIERS.map(p => [p.id, { up: 0, cracks: 0 }]));
  /** How far the Labyrinth has risen, 0 to 1. */ risen = 0; souls: Soul[] = [];
  /** Slabs of the slide that have gone, counted from the court; how far Dante has come down it, 0 to 1; how far the mountain has him. */ fallen = -1; slide = 0; taken = 0; /** Where he is on it, in slabs, and how far to one side. */ down = 0; lane = 0;
  /** What each island is doing; the one they fight on, for how long, and how often he has been hit there; whether he waits on the next one. */ leans: Lean[] = ISLES.map(LEVEL); duel: { k: number; t: number; hits: number } | null = null; waits: number | null = null; /** The last island he turned on Dante on, and the one that has swung off. */ met = 0; private gone = -1; private near = 0; private cells = ISLES.map(s => this.pave(s)); private burnt = 0; private going = 0; /** Seconds since Dante was last farther down than ever. */ private idle = 0;
  /** For the ear: where he is in the world, 0 to 1 how loud, what is heard, and whether stone stands between. */ heard: { p: V3; loud: number; what: 'breath' | 'hooves' | 'bellow' | 'none'; hidden: boolean } = { p: v(), loud: 0, what: 'none', hidden: false };
  /** Blows taken in this movement, and by the horn while it is stuck. */ wear = 0; horn = 0; /** 0 to 3: which stagger he has been beaten to. */ stage = 0;
  private lull = 0.6; /** His body is in the way of feet now. */ private there = true; private n = 0; private glance = 0; private again = 0; private flung = 0; private stride = 0; private told = new Set<string>(); private sayRide = -1; private was = v(); private vel = v(); private rock = 0; /** Which side of the way the last stone was let fall on. */ private aim = 0; private surge = 0; private best = 0; private off = false; private soulT = 0; private raised = 0; /** Times he has met a pier and Dante has made nothing of it. */ private balked = 0; /** Runs with the horn still on that met no stone. After a few, the blood is in his eyes and he runs at the stone itself. */ private wild = 0; /** Seconds since Dante last did him any harm. */ private spared = 0; /** Radians round from behind Dante that the lens stands while they fight with fists: where the piers and the cliff leave it room. */ swing = 0.4; /** Ways he has gone through the Labyrinth: every other one is where Dante can see it. */ private ways = 0;
  private body: Solid;
  /** Where Dante sat last tick, in the fight's frame; what is left of the way he was brought there, which dies away; and whether he sits at all. */ private on: V3 | null = null; private owed = v(); private owedV = v(); private owedYaw = 0; private onYaw = 0; private pace = v(); private sat = false;
  /** Slabs gone when he leapt. */ private fell = 0;
  /** Let go of, he is set down there first. */ private setting: { to: V3; yaw: number; t: number; v: V3 } | null = null;
  /** Stone has stopped him: where, and facing which way. */ private stop: { p: V3; yaw: number } | null = null;
  constructor(s: AsterionSpec) { super(s); this.body = box(`${s.id}.body`, v(0, -500, 0), A.size.half, BODY, A.size.long); this.body.skin = 'none'; this.solids = this.build(); }

  /** `neck-drive`, `bout-jaw` and so on (see RIDES); `horned` on his horns, `held` in his fist, `flung` through the air. */
  get carry(): Carry | null { const R = this.ride; if (R) { const B = RIDES[R.id][R.step] ?? RIDES[R.id].at(-1)!; return { id: `${R.id}-${B.cue}`, t: R.t, dur: B.dur, waits: !R.go }; } if (this.setting) return { id: 'flung', t: this.setting.t, dur: 0.3, waits: false }; const m = this.act?.mark; if (m) return { id: m, t: this.act!.t, dur: m === 'horned' ? K.horned.hold : K.grab.hold, waits: true }; return this.flung > 0 ? { id: 'flung', t: K.horned.flight - this.flung, dur: K.horned.flight, waits: false } : null; }
  /** Is he open? A blow now goes in. */
  get tender() { const a = this.act; return !!a && !a.mark && (a.kind === 'open' || a.kind === 'stuck' || a.kind === 'unhorn' || a.kind === 'fury' || a.kind === 'feed' || a.kind === 'skid' && a.t > 0.35 && a.got !== 'hit' || isBlow(a.kind) && a.hit && a.got !== 'hit' && a.got !== 'blocked' && !a.more.length); }
  /** Where his head is, and the horns. */
  get head() { return this.stance === 'four' ? ahead(this.p, this.yaw, A.size.head, 0, 3.4) : ahead(this.p, this.yaw, 1.1, 0, 6.6 - 1.5 * this.low); }

  /** Shut in the wooden cow. */
  get within() { const k = this.act?.kind; return this.phase === 'cow' && this.cow.burst <= 0 && (k === 'roll' || k === 'birth'); }

  // --- frames ----
  world(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw); return v(p.x + q.x * c + q.z * s, p.y + q.y, p.z - q.x * s + q.z * c); }
  mine(q: V3): V3 { const { p, yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw), x = q.x - p.x, z = q.z - p.z; return v(x * c - z * s, q.y - p.y, x * s + z * c); }
  private dir(x: number, z: number) { const { yaw } = this.spec, c = Math.cos(yaw), s = Math.sin(yaw); return { x: x * c + z * s, z: -x * s + z * c }; }
  private solid(id: string, c: V3, hx: number, hy: number, hz: number, yaw = 0): Solid { return box(`${this.spec.id}.${id}`, this.world(c), hx, hy, hz, yaw + this.spec.yaw); }
  private build(): Solid[] {
    const out: Solid[] = [this.body], C = A.court.half;
    for (const w of WALLS) { const s = this.walls.get(w.id)!; if (s.up > 0 && !s.broken) out.push(this.solid(w.id, v(w.p.x, w.h / 2 - 0.5, w.p.z), w.w / 2, w.h / 2 + 0.5, w.d / 2, w.yaw)); }
    for (const p of PIERS) if (this.piers.get(p.id)!.up > 0) out.push(this.solid(p.id, v(p.p.x, A.pier.tall / 2, p.p.z), A.pier.half, A.pier.tall / 2, A.pier.half));
    if (this.phase !== 'sleep') out.push(this.solid('shut', v(0, 4, C + 1.6), 4.5, 5, 1.2));
    if (!this.gate) out.push(this.solid('gate', v(0, 4, -C - 1.6), 5.5, 5, 1.2));
    if (this.phase === 'slide' || this.phase === 'won') for (const s of ISLES) if (Math.abs(s.k - this.near) < 3) for (const c of this.cells[s.k]) if (c.i > this.fallen) out.push(c.s);
    return out;
  }
  /** The floor of an island in small squares, each as high as it lies there; and the column across it. */
  private pave(s: Isle): { s: Solid; i: number; f: number; r: number; up: number }[] {
    const n = CELLS.along, w = A.slide.wide / CELLS.across, d = ROW / n, L = LEVEL(), out: { s: Solid; i: number; f: number; r: number; up: number }[] = [], add = (id: string, i: number, f: number, r: number, up: number, hx: number, hy: number, hz: number) => { const c = onIsle(s, L, f, r); out.push({ s: this.solid(id, v(c.x, c.y + up, c.z), hx, hy, hz, s.yaw), i, f, r, up }); };
    for (let i = s.a; i <= s.b; i++) { const f = (i - s.a + 0.5) * ROW - ISLE.long; for (let j = 0; j < n; j++) for (let k = 0; k < CELLS.across; k++) add(`isle${i}.${j}.${k}`, i, f + (j + 0.5) * d - ROW / 2, (k + 0.5) * w - ISLE.wide, -1.5, w / 2, 1.5, d / 2); if (STEPS[i].bar) add(`bar${i}`, i, f, 0, 0.5, ISLE.wide, 0.5, 0.4); } return out;
  }
  private renew(h: Host) { this.solids = this.build(); h.rebuild(); }
  private hint(h: Host, key: string, text: string) { if (!this.told.has(key)) { this.told.add(key); h.say('hint', text); } }
  private play(id: ClipId, rate = 1) { if (this.clip.id !== id || !('loop' in CLIPS[id])) this.clip = { id, t: 0, rate }; else this.clip.rate = rate; }

  // --- a tick ----
  tick(h: Host, inp: Input) {
    this.pt += DT; h.rouse(); const P = this.mine(h.player.p); this.vel = v((P.x - this.was.x) / DT, 0, (P.z - this.was.z) / DT); if (Math.hypot(this.vel.x, this.vel.z) > 14) this.vel = v(); this.was = P;
    const C = CLIPS[this.clip.id]; this.clip.t += DT * this.clip.rate; if ('loop' in C) this.clip.t %= C.dur; else this.clip.t = Math.min(this.clip.t, C.dur);
    for (const w of this.walls.values()) if (w.broken) w.broken.t += DT;
    if (this.phase === 'sleep') { this.go(h, 'cow'); this.begin('wake', {}, 'quad-idle'); h.cue('stirs', this.world(this.p)); h.say('objective', SAID.breathes.text); }
    if (!this.sat || h.player.state === 'dead') this.on = null; this.sat = false; if (h.player.state === 'dead') this.setting = null; if (this.setting) this.sets(h, this.setting);
    if (this.stop) { const d = hdist(this.p, this.stop.p), k = Math.min(1, 0.26 / (d || 1)); this.p = mix(this.p, this.stop.p, k); this.yaw = turn(this.yaw, this.stop.yaw, 12 * DT); if (k === 1 && Math.abs(angDiff(this.yaw, this.stop.yaw)) < 0.001) this.stop = null; }
    if (this.flung > 0) this.fly(h);
    // Nobody gets his breath back by keeping out of it.
    this.spared = this.ride ? 0 : this.spared + DT; if (this.spared > 5 && this.phase !== 'slide') h.wear(0);
    if (this.ride) this.riding(h);
    else if (this.phase === 'slide') this.sliding(h, P);
    else { this.feel(h); if (!this.ride) { if (this.act) this.doing(h, P, this.act); else if ((this.lull -= DT) <= 0) this.choose(h, P); else this.stand(P); } }
    if (this.phase === 'maze' || this.phase === 'horns') this.labyrinth(h);
    { const to = this.phase !== 'fists' || this.ride ? 0 : this.stage > 1 ? this.speed > 1 ? 0.3 : 1 : this.stage ? this.act?.kind === 'open' ? 1 : 0.14 : 0; this.low += clamp(to - this.low, -2.2 * DT, 3.4 * DT); }
    this.listen(h, P); this.place(h); this.camera = lens(this, h.player.p); this.parting = this.won ? this.camera : null; void inp;
  }
  private go(h: Host, p: Phase) {
    this.phase = p; this.to(p); this.pt = 0; this.act = null; this.lull = 0.4; this.wear = this.glance = this.spared = this.again = this.horn = this.stage = this.balked = this.wild = 0; this.stance = p === 'fists' ? 'two' : 'four';
    if (p === 'maze') { for (const w of WALLS) if (w.of === 'ruin') this.shatter(h, w, w.p, v(0, 0, 1)); this.people(h); this.raised = 0; this.soulT = -1; }
    if (p === 'horns') for (const w of WALLS) if (w.of === 'maze' && !this.walls.get(w.id)!.broken) this.shatter(h, w, w.p, this.away(this.p, w.p));
    if (p === 'horns') for (const s of this.souls) if (s.dead < 0) this.slay(h, s, 3); // the walls come down on whoever is left
    if (p === 'slide') { this.leans = ISLES.map(LEVEL); this.duel = this.waits = null; this.met = this.near = this.burnt = this.going = this.idle = 0; this.gone = -1; this.gate = true; this.fallen = -1; this.slide = this.taken = this.best = 0; this.down = FAR - K.slide.start / A.slide.stride; this.lane = 0; this.rock = 2.2; this.surge = 2.6; this.play('stagger-run'); }
    h.flag(`${this.spec.id}.${p}`); h.cue(`phase-${p}`, this.world(this.p)); this.renew(h);
  }
  private begin(kind: ActKind, o: Partial<Act> = {}, clip?: ClipId): Act {
    this.n++; const a: Act = { kind, t: 0, dur: 0, to: v(), hit: false, got: null, mark: null, tugs: 0, more: [], roll: 0, far: 0, way: [], ...o }; if (isBlow(kind)) { this.play(kind, BLOWS[kind].rate); this.stance = kind === 'gore' || kind === 'rear' ? 'four' : 'two'; } else if (clip) this.play(clip); return this.act = a;
  }
  private blow(h: Host, kind: BlowKind, more: BlowKind[] = []) { const a = this.begin(kind, { more, roll: h.rand(), to: this.mine(h.player.p) }); this.speed = 0; this.glance = 0; h.cue(`${kind}-tell`, this.world(this.head)); return a; }
  private open(clip: ClipId, dur: number) { this.speed = 0; return this.begin('open', { dur }, clip); }
  private done(lull: number = K.lull) { this.act = null; this.lull = lull; this.speed = 0; }
  /** Dante is held there, facing that way. However far off that is, he is brought to it and not put there: what he lacks of it runs out in a third of a second. */
  private seat(h: Host, q: V3, yaw: number) {
    const w = 16, o = this.owed, u = this.owedV, e = Math.exp(-w * DT), P = this.on ?? this.mine(h.player.p), goal = this.on ? v(this.on.x + this.pace.x, this.on.y + this.pace.y, this.on.z + this.pace.z) : null;
    if (!goal) { o.x = P.x - q.x; o.y = P.y - q.y; o.z = P.z - q.z; u.x = u.y = u.z = 0; this.owedYaw = angDiff(h.player.yaw - this.spec.yaw, yaw); }
    else { if (Math.hypot(q.x - goal.x, q.y - goal.y, q.z - goal.z) > 0.3) { o.x += goal.x - q.x; o.y += goal.y - q.y; o.z += goal.z - q.z; } const d = angDiff(this.onYaw, yaw); if (Math.abs(d) > 0.4) this.owedYaw = angDiff(this.owedYaw + d, 0); }
    if (this.on) { const far = Math.hypot(q.x - this.on.x, q.y - this.on.y, q.z - this.on.z), k = far > 0.7 ? 0 : 1; this.pace = v((q.x - this.on.x) * k, (q.y - this.on.y) * k, (q.z - this.on.z) * k); } else this.pace = v();
    for (const c of ['x', 'y', 'z'] as const) { const k = (u[c] + w * o[c]) * DT; u[c] = (u[c] - w * k) * e; o[c] = (o[c] + k) * e; } this.owedYaw *= Math.exp(-14 * DT);
    this.on = { ...q }; this.onYaw = yaw; this.sat = true; h.seat(this.world(v(q.x + o.x, q.y + o.y, q.z + o.z)), yaw + this.owedYaw + this.spec.yaw);
  }
  /** Lets him go there, with that speed. */
  private lets(h: Host, to: V3, x = 0, y = 0, z = 0) { this.setting = { to, yaw: this.onYaw, t: 0, v: v(x, y, z) }; this.sets(h, this.setting); }
  private sets(h: Host, s: NonNullable<Asterion['setting']>) { s.t += DT; this.seat(h, s.to, s.yaw); if (Math.hypot(this.owed.x, this.owed.y, this.owed.z) < 0.12 || s.t > 0.4) { this.setting = null; this.on = null; h.release(s.v.x, s.v.y, s.v.z); } }
  private away(a: V3, b: V3) { const d = hdist(a, b) || 1; return v((b.x - a.x) / d, 0, (b.z - a.z) / d); }
  private face(q: V3, rate: number) { this.yaw = turn(this.yaw, yawOf(q.x - this.p.x, q.z - this.p.z), rate * DT); }
  /** Between two acts he turns to him, and comes on. */
  private stand(P: V3) { this.face(P, 3); const d = hdist(P, this.p); if (this.phase === 'fists') { this.play('walk', 1.2); if (d > 3.6) this.move(3.4); } else this.play('quad-idle', 1.3); }
  /** Go forward. True if the edge of the court stopped him. */
  private move(sp: number) { this.speed = sp; const f = fwd(this.yaw), x = this.p.x + f.x * sp * DT, z = this.p.z + f.z * sp * DT, k = A.court.keep; this.p.x = clamp(x, -k, k); this.p.z = clamp(z, -k, k); return Math.abs(x) > k || Math.abs(z) > k; }
  /** His body is in the way of feet, unless it is running or carried off them. Coming to rest over Dante, or turning on him, it does not throw him out from under it in one tick: it shoulders him aside, and is in the way again when he is clear. */
  private place(h: Host) {
    const four = this.stance === 'four', hx = four ? A.size.half : 1.15, hz = four ? A.size.long : 1.15; let away = this.off || this.speed > 6 || !!this.ride || !!this.act?.mark || this.act?.kind === 'roll' || this.act?.kind === 'mortal' || this.phase === 'slide' && (!this.duel || this.act?.kind === 'bound' || this.act?.kind === 'spring') || this.phase === 'won';
    if (away) this.there = false; else {
      const P = this.mine(h.player.p), c = Math.cos(this.yaw), n = Math.sin(this.yaw), x = P.x - this.p.x, z = P.z - this.p.z, r = x * c - z * n, f = x * n + z * c, side = hx + 0.36 - Math.abs(r), end = hz + 0.36 - Math.abs(f),
      /* leaning on it, or in it: when he turns, or comes down on four feet */ least = this.there ? 0.3 : 0; if (side > least && end > least && P.y < this.p.y + 5) { away = true; this.there = false; const go = Math.min(7 * DT, Math.min(side, end) + 0.01), a = side < end ? (r < 0 ? -go : go) : 0, b = side < end ? 0 : f < 0 ? -go : go, o = v(clamp(P.x + a * c + b * n, 0.4 - A.court.half, A.court.half - 0.4), P.y, P.z - a * n + b * c), q = this.world(o); if (h.world.ray(v(h.player.p.x, h.player.p.y + 1, h.player.p.z), v(q.x, q.y + 1, q.z)) >= 1) { h.player.p.x = q.x; h.player.p.z = q.z; } } else this.there = true;
    }
    this.body.h.x = hx; this.body.h.z = hz; h.move(this.body, this.world(v(this.p.x, away ? -500 : this.p.y + BODY, this.p.z)), this.yaw + this.spec.yaw);
  }
  private listen(h: Host, P: V3) {
    const a = this.act, q = this.world(v(this.p.x, this.p.y + 3, this.p.z)), e = h.player.p, d = hdist(P, this.p), run = this.speed > 6;
    this.heard = { p: q, what: this.within ? 'none' : a?.kind === 'fury' || a?.kind === 'charge' && this.speed < 1 ? 'bellow' : run ? 'hooves' : 'breath', loud: clamp((run || a?.kind === 'charge' ? 1.3 : 0.6) - d / 45, 0.1, 1), hidden: h.world.ray(v(e.x, e.y + 1.5, e.z), mix(q, v(e.x, e.y + 1.5, e.z), Math.min(0.9, 5.4 / Math.max(1, d)))) < 1 };
    if (this.speed > 1) { this.stride += this.speed * DT; if (this.stride > (run ? 3.6 : 2.2)) { this.stride = 0; h.cue('hoof', q, run ? 1 : 0.45); } }
  }

  // --- blows given ----
  /** Is that point of a blade in his body? */
  private touches(q: V3) { const f = fwd(this.yaw), x = q.x - this.p.x, z = q.z - this.p.z, lz = x * f.x + z * f.z, lx = x * -f.z + z * f.x; return this.stance === 'four' ? Math.abs(lx) < A.size.half + 1 && lz > -A.size.long - 1 && lz < A.size.front + 1 : Math.hypot(x, z) < 2.7; }
  private feel(h: Host) {
    const b = h.blow; if (!b || this.phase === 'won' || this.cow.burst < 0.3 || this.act?.kind === 'mortal') return; const q = this.mine(b.p); if (!this.touches(q)) return; const n = b.heavy ? 2 : 1, a = this.act;
    if (!this.tender) { this.wear += n * K.chip; h.cue('glance', b.p); if (a && isBlow(a.kind) || a?.kind === 'charge') return; this.glance += n; return; }
    this.balked = this.spared = 0; h.cue(this.bare ? 'fist' : 'cut', b.p, n / 2); h.addIre(3); if (this.cow.worn > 0 && this.phase === 'cow') { this.cow.worn = Math.max(0, 1 - this.wear / K.need.cow * 1.2); if (this.cow.worn === 0) h.cue('shell-falls', this.world(this.p)); }
    if (a!.kind === 'stuck') { this.horn += n; h.cue('horn-cut', this.world(this.head), this.horn / K.need.horn); if (this.horn >= K.need.horn) { this.begin('unhorn', { dur: CLIPS.unhorn.dur }, 'unhorn'); h.cue('horn-cracks', this.world(this.head)); } return; }
    this.wear += n; if (this.duel) this.duel.hits += n; if (this.phase === 'cow') this.wounds.ribs = Math.max(this.wounds.ribs, Math.min(0.3, this.wear / K.need.cow * 0.3)); else if (this.phase === 'maze') this.wounds.ribs = Math.max(this.wounds.ribs, 0.3 + Math.min(0.2, this.wear / K.need.maze * 0.2));
    if (this.phase === 'fists' && a!.kind !== 'fury') { const to = K.bout.filter(k => this.wear >= k).length; if (to > this.stage) { this.stage = to; if (to === 1) this.wounds.cheek = 0.5; if (to === 2) this.wounds.ribs = Math.max(this.wounds.ribs, 0.75); h.cue(`stagger${to}`, this.world(this.head), to); if (to === 3) { this.start(h, 'bout'); return; } h.cue('knee', this.world(this.p)); this.open(to === 1 ? 'stagger1' : 'stagger2', to === 1 ? 1.4 : 1.7); } }
  }

  // --- what he does next ----
  private choose(h: Host, P: V3) {
    const d = hdist(P, this.p), hand = this.n % 2 ? 'backhandL' : 'backhandR';
    if (this.phase === 'cow' && this.wear >= K.need.cow || this.phase === 'maze' && this.wear >= K.need.maze) { this.rage(h); return; }
    if (d < 7.5 && this.phase !== 'fists' && Math.abs(angDiff(yawOf(P.x - this.p.x, P.z - this.p.z), this.yaw)) > 1) { this.face(P, 6); this.play('quad-idle', 2); return; }
    if (this.glance >= K.patience) { this.blow(h, this.stance === 'two' ? hand : this.n % 3 ? 'gore' : 'rear'); return; }
    // He is a brute and no fool: a pier that has cheated him is gone round, and then he comes at him on foot.
    // Nor does he run at one that he can see is between them, but goes round.
    if (!this.balked && this.phase === 'maze' && this.raised > 1 && this.shut(this.p, P)) this.balked = 1;
    if (this.balked > 0 && (this.phase === 'maze' && this.raised > 1 || this.phase === 'horns') && this.shut(this.p, P)) { if (this.balked++ < 3) { this.roam(h, P); return; } if (Math.hypot(this.vel.x, this.vel.z) > 3) { this.balked = 1; this.charge(h, 0); return; } if (d > 4.6) { this.balked--; this.stand(P); this.play('walk', 1.8); this.stance = 'two'; const q = { ...this.p }; this.move(5.5); if (PIERS.some(p => hdist(p.p, this.p) < 2.4)) { this.p = q; this.yaw += 0.9; this.move(5.5); } this.speed = 5.5; return; } this.balked = 1; this.blow(h, hand); return; }
    if (this.phase === 'cow' || this.phase === 'horns') { if (d < 7.5) { const turnN = this.told.size + this.n; if (this.again++ % 2 === 0) { this.blow(h, turnN % 3 === 1 ? 'rear' : 'gore'); return; } this.roam(h, P); return; } this.charge(h, this.phase === 'cow' && this.wear > K.need.cow * 0.5 || this.phase === 'horns' && this.n % 3 === 0 ? 1 : 0); return; }
    if (this.phase === 'maze') {
      if (this.raised < 2) { this.begin('tear', { dur: CLIPS.slam.dur }, 'slam'); this.stance = 'two'; h.cue('tear-tell', this.world(this.head)); return; }
      // Backed against the wall of the court no charge can reach Dante: he is walked down there, on foot.
      if (d >= 6.5 && d < 13 && Math.max(Math.abs(P.x), Math.abs(P.z)) > A.court.keep + 1) { this.stand(P); this.stance = 'two'; this.breaks(h); this.move(5.5); this.play('walk', 1.8); this.again += this.again % 2; return; }
      if (d < 7 && this.again % 2 === 0) { this.again++; const k = this.again % 6; this.hint(h, 'hands', 'He is a man from the shoulders down. {parry} or {dodge}'); this.blow(h, k === 5 ? 'grab' : k === 3 ? 'slam' : hand, k === 1 ? [hand === 'backhandL' ? 'backhandR' : 'backhandL'] : []); return; }
      if ((d < 10 || this.soulT < 0) && this.soulT <= 0) { this.soulT = 1; this.roam(h, P); return; } this.soulT = 0; this.again += this.again % 2; this.hint(h, 'hear', 'Listen. He comes through the walls'); this.charge(h, this.wear > K.need.maze * 0.6 ? 1 : 0); return;
    }
    if (this.phase === 'fists') {
      if (d > 5.6) { this.stand(P); this.move(5.5); this.play('walk', 1.8); if (this.pt > 0.5 && d > 9) this.charge(h, 0); return; }
      this.hint(h, 'fists', 'Bare hands. Turn his blow with {parry}, then strike'); const other = hand === 'backhandL' ? 'backhandR' : 'backhandL', sets: BlowKind[][] = [['hook'], ['straight', 'straight'], ['hook', 'headbutt'], ['slam'], ['straight', 'hook'], [hand, other], ['headbutt'], ['straight', 'straight', 'hook'], ['grab'], ['hook', 'straight', 'headbutt']], s = sets[this.again++ % sets.length];
      this.blow(h, s[0], s.slice(1));
    }
  }
  /** Is there a pier between two places? */
  private shut(a: V3, b: V3) { const l = hdist(a, b) || 1, f = this.away(a, b); return PIERS.some(p => { if (this.piers.get(p.id)!.up < 0.5) return false; const x = p.p.x - a.x, z = p.p.z - a.z, q = x * f.x + z * f.z; return q > 0 && q < l + 1 && Math.abs(x * -f.z + z * f.x) < 2.3; }); }
  /** "He bit himself." Each time deeper; and while his teeth are in his own arm he sees nothing. */
  private rage(h: Host) { this.speed = 0; this.begin('fury', { dur: CLIPS.bite.dur + 0.5 }, 'bite'); h.cue('fury', this.world(this.head)); }
  /** Off round the corners and out of sight, by the ways that are open: to where somebody hides, if he can. Every other time straight through the walls, where Dante can see it, at whoever is left. */
  private prowl(h: Host, P: V3): boolean {
    const N = A.cells, from = cellOf(this.p), his = cellOf(P), key = (i: number, j: number) => j * N + i, prev = new Map<number, number>([[key(from.i, from.j), -1]]), q = [key(from.i, from.j)], dist = new Map([[q[0], 0]]); let best = -1, b = -99; const show = this.ways++ % 2 === 0 && this.souls.some(s => s.dead < 0), far = show ? 3 : 4;
    while (q.length) {
      const k = q.shift()!, i = k % N, j = Math.floor(k / N), n = dist.get(k)!, c = cellAt(i, j), d = hdist(c, P); if (n > 0 && d > 9) { const e = h.player.p, o = this.world(v(c.x, 2.5, c.z)), dark = h.world.ray(v(e.x, e.y + 1.5, e.z), o) < 1, near = this.souls.filter(s => s.dead < 0 && hdist(s.p, c) < 4).length, s = (dark !== show ? 8 : 0) + (near ? show ? 14 : 8 : 0) + Math.min(near, 4) * 3.5 - Math.abs(n - far) * 1.2 - (d > 18 ? 12 : 0) - (this.balked > 0 && this.shut(c, P) ? 9 : 0) + h.rand() * 2; if (s > b) { b = s; best = k; } }
      if (n < 7) for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + x, o = j + z; if (a < 0 || o < 0 || a >= N || o >= N || a === his.i && o === his.j || prev.has(key(a, o)) || !show && this.barred(i, j, a, o)) continue; prev.set(key(a, o), k); dist.set(key(a, o), n + 1); q.push(key(a, o)); }
    }
    if (best < 0) return false; const way: V3[] = []; for (let k = best; k >= 0; k = prev.get(k)!) way.unshift(cellAt(k % N, Math.floor(k / N))); if (way.length > 1 && hdist(this.p, way[1]) < hdist(way[0], way[1])) way.shift();
    this.stance = 'four'; this.begin('roam', { dur: 4, tugs: +show, way, to: way[way.length - 1] }, 'charge'); this.speed = 5; h.cue('snort', this.world(this.head)); return true;
  }
  /** Does a wall of the Labyrinth stand between two neighbouring cells? */
  private barred(i: number, j: number, x: number, z: number) { const w = this.walls.get(between(i, j, x, z)); return !!w && w.up > 0 && !w.broken; }
  private roam(h: Host, P: V3) {
    if (this.phase === 'maze' && this.prowl(h, P)) return;
    // To the furthest he can get without going over Dante; in the maze, by way of somebody.
    let to = v(), b = -99; const kill = this.phase === 'maze' ? this.souls.filter(s => s.dead < 0) : [], pts = [...kill.map(s => s.p), ...[-13, 0, 13].flatMap(x => [-13, 0, 13].map(z => v(x, 0, z)))];
    pts.forEach((q, i) => { const d = hdist(q, P), u = clamp(((P.x - this.p.x) * (q.x - this.p.x) + (P.z - this.p.z) * (q.z - this.p.z)) / (hdist(q, this.p) ** 2 || 1), 0, 1), pass = hdist(mix(this.p, q, u), P), k = Math.min(d, 17) + Math.min(pass, 4) * 2 + (i < kill.length ? 7 : 0) - (d > 23 ? 5 : 0) - (hdist(q, this.p) < 5 ? 9 : 0) - (this.balked > 0 && this.shut(q, P) ? 12 : 0) + h.rand() * 2; if (d > 8 && k > b) { b = k; to = { ...q }; } });
    this.stance = 'four'; this.begin('roam', { dur: 2.6, to }, 'charge'); this.speed = 4; h.cue('snort', this.world(this.head));
  }
  private charge(h: Host, again: number) { this.stance = 'four'; this.speed = 0; this.begin('charge', { dur: K.charge.tell, tugs: again, roll: h.rand() }, 'charge-in'); h.cue('charge-tell', this.world(this.head)); }

  // --- doing it ----
  private doing(h: Host, P: V3, a: Act) {
    a.t += DT;
    if (isBlow(a.kind)) { this.deal(h, P, a, a.kind); return; }
    switch (a.kind) {
      case 'wake': this.wakes(h, P, a); return;
      case 'mortal': this.staggers(h, P, a); return;
      case 'rush': this.rushes(h, P, a); return;
      case 'roll': this.rolls(h, P, a); return;
      case 'birth': { const B = K.cow; this.p = { ...this.cow.p }; this.cow.burst = clamp((a.t - B.burst + 0.3) / 0.6, 0, 1); if (!a.hit && a.t >= B.burst) { a.hit = true; h.cue('burst', this.world(this.p)); h.say('objective', 'The infamy of Crete'); if (hdist(P, this.p) < B.shards) this.wound(h, B.dmg, this.p, 8); } if (a.t >= CLIPS.birth.dur) this.done(0.05); else if (a.t > 1.6) this.face(P, 2); return; }
      case 'charge': this.charging(h, P, a); return;
      case 'skid': { const u = a.t / CLIPS.skid.dur; this.breaks(h); if (this.move(K.run.speed * Math.max(0, 1 - a.t / 0.7) ** 1.3)) this.speed = 0; if (a.t < DT * 1.5) h.cue('skid', this.world(this.p)); if (u > 0.3 && u < 0.92) this.yaw += Math.PI / (0.62 * CLIPS.skid.dur) * DT * a.far; if (u >= 1) { this.p.y = 0; if (a.tugs > 0 && hdist(P, this.p) > 6.5) this.charge(h, a.tugs - 1); else if (a.got === 'hit') this.done(0.2); else this.open('quad-idle', this.phase === 'cow' || this.phase === 'maze' || this.phase === 'horns' ? K.pant[this.phase] : 0.5); } return; }
      case 'open': if (a.t > a.dur) { this.done(this.phase === 'fists' ? 0.25 : K.lull); return; } if (!this.hornR && this.phase === 'horns' && a.far === 1) this.mountable(h, P); return;
      case 'roam': {
        if (a.way.length) {
          this.speed = Math.min(K.run.gallop, this.speed + 22 * DT); let left = this.speed * DT; while (left > 0 && a.way.length) { const q = a.way[0], d = hdist(q, this.p), k = Math.min(left, d); if (d > 0.01) { this.p.x += (q.x - this.p.x) / d * k; this.p.z += (q.z - this.p.z) / d * k; } left -= k; if (d <= k + 0.01) a.way.shift(); }
          const look = a.way[0] && hdist(a.way[0], this.p) < 2.5 && a.way[1] ? a.way[1] : a.way[0]; if (look) this.face(look, 7); this.trample(h); if (a.tugs) this.breaks(h);
          // Whoever he comes upon on the way he stops for.
          const s = this.souls.filter(s => s.dead < 0 && hdist(s.p, this.p) < (a.way.length ? 5 : 6.5) && h.world.ray(this.world(v(this.p.x, 1, this.p.z)), this.world(v(s.p.x, 1, s.p.z))) >= 1).sort((x, y) => hdist(x.p, this.p) - hdist(y.p, this.p))[0]; if (a.way.length && !(s && a.t > 0.6) && a.t < 2.4) return; this.speed = 0; if (s) this.feeds(h, s); else this.done(this.heard.hidden ? 0.8 : 0.1); /* Out of sight he stands and listens, and is listened to. */ return;
        }
        this.face(a.to, K.run.turn); const near = hdist(this.p, a.to), v0 = near < 3 || a.t > a.dur ? 0 : K.run.gallop; this.speed = v0 > this.speed ? Math.min(v0, this.speed + 22 * DT) : Math.max(v0, this.speed - 40 * DT); this.breaks(h); this.trample(h); this.move(this.speed);
        const s = this.phase === 'maze' ? this.souls.find(s => s.dead < 0 && hdist(s.p, this.p) < 5.5) : undefined; if (s) { this.feeds(h, s); return; }
        if (this.speed <= 0.5 && a.t > 0.3) this.done(0.12); return;
      }
      case 'feed': { const s = this.souls[a.far]; if (!a.hit) { this.face(s.p, 7); s.to = { ...s.p }; if (a.t >= CLIPS.gore.hit) { a.hit = true; for (const o of this.souls) if (o.dead < 0 && (o === s || hdist(o.p, s.p) < 7)) this.slay(h, o, 7); } } if (a.t > a.dur) this.done(0.1); return; }
      case 'tear': { const T = CLIPS.slam; this.face(P, 2); if (!a.hit && a.t >= T.hit) { a.hit = true; this.raised++; const at = ahead(this.p, this.yaw, 3); h.cue('tear', this.world(at), this.raised); this.ring(h, P, at, 5, 20); if (this.raised === 2) { h.say('objective', 'The Labyrinth'); } } if (a.t > a.dur) this.done(0.1); return; }
      case 'fury': {
        if (!a.hit && a.t >= CLIPS.bite.hit) { a.hit = true; const k = this.phase === 'cow' ? 1 : this.phase === 'maze' ? 2 : 3; this.wounds.forearm = K.bites[k]; h.cue('bite', this.world(this.head), k); }
        if (a.t > a.dur) { if (this.phase === 'cow') { this.cow.worn = 0; this.wounds.ribs = 0.3; this.go(h, 'maze'); } else if (this.phase === 'maze') { this.wounds.ribs = 0.5; this.go(h, 'horns'); h.say('objective', 'Let him break himself on the piers'); } else { this.go(h, 'fists'); h.say('objective', 'As Theseus did, with bare hands'); } } return;
      }
      case 'stuck': if (a.t > a.dur) { h.cue('wrench', this.world(this.head)); this.blow(h, 'gore'); } return;
      case 'unhorn': if (!a.hit && a.t >= CLIPS.unhorn.hit) { a.hit = true; this.hornR = false; this.hornAt = ahead(this.p, this.yaw, A.size.front, 1.2, 0.2); h.cue('horn-breaks', this.world(this.head)); h.addIre(12); h.say('objective', 'Take the horn. Leap the bull'); } if (a.hit) { this.mountable(h, P); if (this.ride) return; } if (a.t > a.dur) { this.open('stagger2', K.reel).far = 1; } return;
    }
  }
  private feeds(h: Host, s: Soul) { this.begin('feed', { dur: CLIPS.gore.dur + 0.15, to: { ...s.p }, far: this.souls.indexOf(s) }, 'gore'); this.speed = 0; h.cue('feed-tell', this.world(s.p)); }
  /** Stretched along the edge, he hears a step, lifts his head, and sees who it is. He gets up, and bites himself; Virgil sends him off; and he goes, through the first thing in his way, which is his mother. */
  private wakes(h: Host, P: V3, a: Act) {
    const W = K.wake, c = this.cow, f = fwd(c.yaw), up = W.see + W.up; this.lies = 1 - smooth((a.t - W.see) / W.up);
    if (a.t < W.go) {
      if (a.t > W.see) this.face(P, 1.9); if (a.t >= up && a.t - DT < up) { this.play('bite'); h.cue('fury', this.world(this.head)); } if (!a.hit && a.t >= up && this.clip.id === 'bite' && this.clip.t >= CLIPS.bite.hit) { a.hit = true; this.wounds.forearm = K.bites[0]; h.cue('bite', this.world(this.head), 1); }
      if (a.t >= up + 0.75 && a.t - DT < up + 0.75) h.say('objective', SAID.sent.text); return;
    }
    if (a.t - DT < W.go) { this.play('charge'); h.cue('charge', this.world(this.p)); a.way = [v(c.p.x - f.x * 5.4, 0, c.p.z - f.z * 5.4)]; }
    const to = a.way[0] ?? c.p, d = hdist(to, this.p), step = (this.speed = Math.min(W.speed, this.speed + 34 * DT)) * DT; this.face(to, 6.5); const o = this.away(this.p, to); if (d > step) { this.p.x += o.x * step; this.p.z += o.z * step; }
    if (a.way.length) { if (d < 1.4) a.way = []; return; } this.into = smooth(1 - (d - 0.5) / W.into); if (d < 0.6) { this.into = 1; this.speed = this.n = 0; this.begin('roll', { t: 0.35 }); h.cue('creak', this.world(c.p)); }
  }
  private rolls(h: Host, P: V3, a: Act) {
    const B = K.cow, c = this.cow; if (a.t < B.creak) { c.yaw = turn(c.yaw, yawOf(P.x - c.p.x, P.z - c.p.z), 0.9 * DT); this.p = { ...c.p }; this.yaw = c.yaw; return; }
    const u = (a.t - B.creak) / B.roll, sp = B.speed * Math.sin(Math.min(1, u) * Math.PI) * 1.3, f = fwd(c.yaw); if (a.t - DT < B.creak) h.cue('roll', this.world(c.p)); c.p.x += f.x * sp * DT; c.p.z += f.z * sp * DT; this.p = { ...c.p }; this.yaw = c.yaw; this.breaks(h);
    if (!a.hit && sp > 2) { const x = P.x - c.p.x, z = P.z - c.p.z, lz = x * f.x + z * f.z, lx = x * -f.z + z * f.x; if (Math.abs(lx) < B.half && Math.abs(lz) < 3.4 && !h.untouchable) { a.hit = true; this.wound(h, B.dmg, c.p, 8); } }
    if (u >= 1) { this.into = 0; this.begin('birth', {}, 'birth'); h.cue('split', this.world(c.p)); }
  }
  /** A blow that throws him off his feet. */
  private wound(h: Host, dmg: number, from: V3, push: number): boolean {
    const P = h.player, hp = P.hp; if (h.untouchable) return false; h.hurt(dmg, this.world(from)); if (P.hp >= hp) return false;
    if (P.hp > 0 && P.state !== 'dead' && push > 0) { const q = this.mine(P.p), o = this.inward(q, this.away(from, q)), d = this.dir(o.x, o.z); if (this.phase === 'slide') push *= 0.7; h.fling(d.x * push, push * 0.55, d.z * push); } return true;
  }
  private ring(h: Host, P: V3, at: V3, r: number, dmg: number, push = 8) { h.cue('slam', this.world(at), r / 6); h.crush(this.world(at), r); for (const s of this.souls) if (s.dead < 0 && hdist(s.p, at) < r) this.slay(h, s, 6); return hdist(P, at) < r && P.y < 2 ? this.wound(h, dmg, at, push) : false; }
  private deal(h: Host, P: V3, a: Act, k: BlowKind) {
    const B = BLOWS[k], C = CLIPS[k], ct = this.clip.t;
    if (a.mark === 'held') { this.holding(h, a); return; }
    if (!a.hit) {
      if (ct < C.hit - 0.16) { this.face(P, B.turn); if (this.phase === 'fists' && hdist(P, this.p) > 3.2) { this.move(2.6); this.speed = 0; } }
      if (ct >= C.hit) {
        a.hit = true; const d = hdist(P, this.p), off = Math.abs(angDiff(yawOf(P.x - this.p.x, P.z - this.p.z), this.yaw)); this.strikeWalls(h, k); if (!('r' in B)) for (const s of this.souls) if (s.dead < 0 && hdist(s.p, this.p) < B.reach && Math.abs(angDiff(yawOf(s.p.x - this.p.x, s.p.z - this.p.z), this.yaw)) < B.arc) this.slay(h, s, 9);
        if ('r' in B) { const at = ahead(this.p, this.yaw, B.at); a.got = this.ring(h, P, at, B.r, B.dmg, B.push) ? 'hit' : 'miss'; }
        else if (d > B.reach || off > B.arc || P.y > 3.5) a.got = 'miss';
        else if (B.parry && h.parrying) a.got = 'parried';
        else if (h.untouchable) a.got = 'miss';
        else if (k === 'grab') { a.got = 'hit'; a.mark = 'held'; a.t = 0; h.cue('caught', h.player.p); h.say('hint', '{attack} Cut yourself out'); return; }
        else if (B.parry && h.player.state === 'guard') { a.got = 'blocked'; h.wear(B.dmg * 0.35); h.cue('blocked', h.player.p); }
        else a.got = this.wound(h, B.dmg, this.p, B.push) ? 'hit' : 'miss';
        if (a.got === 'miss') h.cue('whiff', this.world(this.head)); if (a.got === 'hit') h.cue('struck', h.player.p);
        if (a.got === 'parried') { this.spared = 0; h.cue('parried', h.player.p); h.addIre(8); if (a.more.length) this.wear += 1; else this.open('stagger1', this.phase === 'fists' ? 1.35 : 1.6); }
      }
      return;
    }
    if (ct >= B.next && a.more.length) { this.blow(h, a.more[0], a.more.slice(1)); return; }
    if (ct >= C.dur) this.done(this.phase === 'fists' ? 0.35 : 0.15);
  }
  /** Fists and horns go through whatever stone is in front of him. */
  private strikeWalls(h: Host, k: BlowKind) { if (this.phase === 'fists') return; const r = k === 'rear' || k === 'slam' ? 4 : 5; for (const x of [-1.5, 0, 1.5]) for (let f = 1; f <= r; f++) this.breakAt(h, ahead(this.p, this.yaw, f, x), fwd(this.yaw)); }
  private holding(h: Host, a: Act) {
    const G = K.grab, q = ahead(this.p, this.yaw, 2.2, 0.8 * Math.sin(a.t * 9), 4.2 + 0.3 * Math.sin(a.t * 5)); this.seat(h, q, this.yaw + Math.PI);
    if (h.pressed('attack')) { a.tugs++; h.cue('cut', h.player.p, 0.5); }
    if (a.tugs >= G.tugs) { h.cue('loosed', h.player.p); this.lets(h, ahead(this.p, this.yaw, 3.4, 0, 0.1)); this.wear += 2; this.open('stagger1', 1.3); }
    else if (a.t > G.hold) { h.cue('crushed', h.player.p); h.hurt(G.dmg, null); if (h.player.hp > 0) { const f = this.dir(fwd(this.yaw).x, fwd(this.yaw).z); h.release(f.x * 9, 5, f.z * 9); } this.done(0.8); }
  }

  // --- the charge ----
  private charging(h: Host, P: V3, a: Act) {
    const C = K.charge, d = hdist(P, this.p), blind = this.phase === 'horns' && this.wild >= C.blind ? PIERS.filter(p => this.piers.get(p.id)!.up >= 0.5 && hdist(p.p, this.p) > A.size.front + 1).sort((p, q) => hdist(p.p, P) - hdist(q.p, P))[0]?.p : undefined;
    if (a.mark === 'horned') { this.horned(h, a); return; }
    if (a.t < C.tell) { const s = Math.max(0, d - A.size.front) / K.run.speed, q = blind ?? v(P.x + this.vel.x * s, 0, P.z + this.vel.z * s); this.face(q, a.t < 0.2 ? 12 : 7); a.to = q; if (a.t > 0.3 && a.t - DT <= 0.3) this.warn(h); return; }
    if (!a.hit) { a.hit = true; this.speed = K.run.speed * 0.5; this.play('charge'); h.cue('charge', this.world(this.p)); }
    this.speed = Math.min(K.run.speed, this.speed + K.run.acc * DT); const f = fwd(this.yaw), x = P.x - this.p.x, z = P.z - this.p.z, lz = x * f.x + z * f.z, lx = x * -f.z + z * f.x;
    if (blind) { a.far = Math.max(a.far, 0.001); this.face(blind, C.bend * 2); } else if (a.far === 0) { if (lz < C.lock) a.far = 0.001; else { const s = (lz - A.size.front) / K.run.speed; this.face(v(P.x + this.vel.x * s, 0, P.z + this.vel.z * s), C.bend); } }
    const edge = this.move(this.speed); if (a.far > 0) a.far += this.speed * DT; this.trample(h);
    const pier = PIERS.find(p => { const s = this.piers.get(p.id)!; if (s.up < 0.5) return false; const px = p.p.x - this.p.x, pz = p.p.z - this.p.z, l = px * f.x + pz * f.z, w = Math.abs(px * -f.z + pz * f.x); return w < 1.9 && l > 0 && l < A.size.front + A.pier.half; });
    if (pier) { this.meets(h, pier.id, pier.p); return; }
    this.breaks(h);
    // The cliff is no shelter either: against it the horns reach further.
    if (Math.abs(lx) < C.half && lz > -1.5 && lz < A.size.front + (edge ? 2.2 : 0) && P.y < 3.5 && !h.untouchable && h.player.state !== 'dead') {
      const hp = h.player.hp; h.hurt(C.dmg, this.world(this.p)); if (h.player.hp < hp) { h.cue('gored', h.player.p); if (h.player.hp > 0) { a.mark = 'horned'; a.t = 0; this.hint(h, 'horned', '{attack} Wrench free'); } else this.skid(a, lx, 'hit'); return; }
    }
    if (edge || lz < -C.over && !blind || a.t > C.tell + C.most) this.skid(a, lx);
  }
  private skid(a: Act, lx: number, got: Act['got'] = null) { /* He who was thrown from the neck is given his second leap as he was given the first. */ if (this.phase === 'horns' && got !== 'hit') this.wild++; this.begin('skid', { tugs: a.tugs, far: lx > 0 ? -1 : 1, got }, 'skid'); }
  /** On the horns, through whatever is in the way, and then thrown through more of it. */
  private horned(h: Host, a: Act) {
    const f = fwd(this.yaw), O = K.horned; this.speed = K.run.speed; const edge = this.move(this.speed); this.trample(h); if (this.breaks(h)) h.wear(O.wall);
    if (h.player.state === 'dead') { this.skid(a, 0, 'hit'); return; }
    this.seat(h, ahead(this.p, this.yaw, A.size.front - 0.6, 0.3 * Math.sin(a.t * 17), 3.6), this.yaw + Math.PI);
    if (h.pressed('attack') && a.t > 0.12) { h.cue('wrenched', h.player.p); this.lets(h, this.clear(ahead(this.p, this.yaw, 0.5, 2.6, 0.1))); this.skid(a, 1); this.act!.t = 0.1; return; }
    if (edge || a.t > O.hold) { const d = this.dir(f.x, f.z), at = this.clear(this.mine(h.player.p)); h.place(this.world(at)); this.on = null; h.release(d.x * O.vx, O.vy, d.z * O.vx); this.flung = O.flight; h.cue('thrown', h.player.p); this.skid(a, 0, 'hit'); this.act!.tugs = 0; }
  }
  private clear(q: V3) { const k = A.court.half - 0.8; return v(clamp(q.x, -k, k), q.y, clamp(q.z, -k, k)); }
  /** Dante goes through the scenery, not back from it. */
  private fly(h: Host) { this.flung -= DT; const P = h.player; if (P.state !== 'air') { if (this.flung < K.horned.flight - 0.15) this.flung = 0; return; } const q = this.mine(P.p), s = Math.hypot(P.vel.x, P.vel.z) || 1, w = this.mine(v(P.p.x + P.vel.x / s, P.p.y, P.p.z + P.vel.z / s)), f = this.away(q, w); for (const k of [0.3, 0.9]) if (this.breakAt(h, v(q.x + f.x * k, 0, q.z + f.z * k), f, 0.4)) { h.cue('through', P.p); h.wear(K.horned.wall); } }
  /** The wall he is about to come through shakes. */
  private warn(h: Host) { const f = fwd(this.yaw); for (let k = 3; k < 24; k++) { const q = v(this.p.x + f.x * k, 0, this.p.z + f.z * k), w = this.wallAt(q, 0.3); if (w) { h.cue('burst-tell', this.world(v(q.x, 2, q.z))); } if (hdist(q, this.p) > hdist(this.act!.to, this.p)) return; } }
  /** Stone that does not give. */
  private meets(h: Host, id: string, at: V3) {
    const o = this.away(this.p, at); this.stop = { p: v(clamp(at.x - o.x * (A.size.front + 0.35), -A.court.keep, A.court.keep), 0, clamp(at.z - o.z * (A.size.front + 0.35), -A.court.keep, A.court.keep)), yaw: yawOf(o.x, o.z) }; this.speed = 0; const s = this.piers.get(id)!; s.cracks = Math.min(3, s.cracks + 1); this.balked++; this.wild = 0; h.cue('pier', this.world(at), s.cracks);
    if (this.phase === 'horns' && this.hornR) { this.begin('stuck', { dur: K.stuck }, 'stuck'); h.cue('stuck', this.world(this.head)); this.hint(h, 'stuck', 'His horn is fast in the stone. Cut it'); } else if (this.phase === 'horns') this.open('stagger2', K.reel).far = 1; else this.open('stagger2', K.dazed + 0.6);
  }
  private wallAt(q: V3, pad: number): Wall | null { for (const w of WALLS) { const s = this.walls.get(w.id)!; if (s.up < 0.3 || s.broken) continue; const c = Math.cos(w.yaw), n = Math.sin(w.yaw), x = q.x - w.p.x, z = q.z - w.p.z; if (Math.abs(x * c - z * n) < w.w / 2 + pad && Math.abs(x * n + z * c) < w.d / 2 + pad) return w; } return null; }
  private breakAt(h: Host, q: V3, dir: { x: number; z: number }, pad = 0.35) { const w = this.wallAt(q, pad); if (!w) return false; this.shatter(h, w, q, dir); this.renew(h); return true; }
  private shatter(h: Host, w: Wall, at: V3, dir: { x: number; z: number }) { const s = this.walls.get(w.id)!; if (s.broken) return; const was = s.up; s.broken = { at: v(at.x, 1.5, at.z), dir: v(dir.x, 0, dir.z), t: 0 }; if (was > 0) { h.cue('wall', this.world(v(at.x, 2, at.z)), w.h / 7); /* Whoever hid behind it is under it. */ for (const o of this.souls) if (o.dead < 0 && hdist(o.p, ahead(at, yawOf(dir.x, dir.z), 2.5)) < 4.5) this.slay(h, o, 8); } }
  private breaks(h: Host) { let n = false; const f = fwd(this.yaw); for (const k of [0, 2.2, A.size.front]) for (const x of [-1.6, 0, 1.6]) n = this.breakAt(h, ahead(this.p, this.yaw, k, x), f) || n; return n; }

  // --- II. The Labyrinth ----
  /** They come up out of the ground with the walls: half of them about Dante, the rest across the court, and all of them run to him. */
  private people(h: Host) { const him = this.mine(h.player.p), own = cellOf(him), all = Array.from({ length: A.cells ** 2 }, (_, k) => ({ i: k % A.cells, j: Math.floor(k / A.cells) })).filter(c => c.i !== own.i || c.j !== own.j).sort((a, b) => hdist(cellAt(a.i, a.j), him) - hdist(cellAt(b.i, b.j), him)), at = [all[1], all[3], all[8], all[14]]; this.souls = Array.from({ length: K.souls.n }, (_, i) => { const { i: x, j: z } = at[i % K.souls.herd], c = cellAt(x, z), p = v(c.x + (h.rand() - 0.5) * 2.4, 0, c.z + (h.rand() - 0.5) * 2.4); return { p, yaw: 0, dead: -1, vel: v(), to: { ...p } }; }); }
  private slay(h: Host, s: Soul, push: number) { const o = this.away(this.p, s.p); s.dead = 0; s.vel = v(o.x * push, 5, o.z * push); h.cue('slain', this.world(s.p), this.souls.filter(q => q.dead < 0).length); }
  private trample(h: Host) { for (const s of this.souls) if (s.dead < 0 && hdist(s.p, ahead(this.p, this.yaw, 1.8)) < K.souls.reach) this.slay(h, s, 9); }
  private labyrinth(h: Host) {
    if (this.phase === 'maze' && this.raised > 0 && this.risen < 1) {
      this.risen = Math.min(this.raised < 2 ? 0.5 : 1, this.risen + DT / 2.6); const t = this.risen * 2.6, P = this.mine(h.player.p); let fresh = false;
      const clear = (p: V3, yaw: number, w: number, d: number) => { const c = Math.cos(yaw), n = Math.sin(yaw), hit = (q: V3, r: number) => { const x = q.x - p.x, z = q.z - p.z; return Math.abs(x * c - z * n) < w / 2 + r && Math.abs(x * n + z * c) < d / 2 + r; }; return !hit(P, 0.7) && ![-2.5, 0, 2.5].some(k => hit(ahead(this.p, this.yaw, k), 1.6)); };
      for (const w of WALLS) { const s = this.walls.get(w.id)!; if (w.of !== 'maze' || s.broken || s.up >= 1) continue; if (s.up === 0) { if (t < w.at) continue; if (!clear(w.p, w.yaw, w.w, w.d)) { if (this.risen >= 1) this.shatter(h, w, w.p, v(0, 0, 1)); continue; } fresh = true; h.cue('wall-rises', this.world(w.p)); } s.up = Math.min(1, s.up + DT / 0.5); }
      for (const p of PIERS) { const s = this.piers.get(p.id)!; if (s.up >= 1) continue; if (s.up === 0) { if (t < p.at || !clear(p.p, 0, 1.9, 1.9)) continue; fresh = true; } s.up = Math.min(1, s.up + DT / 0.5); }
      if (fresh) this.renew(h);
    } else if (this.risen >= 1) for (const o of [...this.walls.values(), ...this.piers.values()]) if (o.up > 0 && o.up < 1) o.up = Math.min(1, o.up + DT / 0.5);
    // They run from the sound of him to the only man there with a sword, cell by cell, by whatever way is open: and so into the charge that is meant for Dante.
    const him = this.mine(h.player.p);
    this.souls.forEach((s, n) => {
      if (s.dead >= 0) { s.dead += DT; if (s.p.y > 0 || s.vel.y > 0) { s.vel.y -= 18 * DT; s.p.x += s.vel.x * DT; s.p.y = Math.max(0, s.p.y + s.vel.y * DT); s.p.z += s.vel.z * DT; if (s.p.y === 0) s.vel = v(); } const k = A.court.half - 0.5; s.p.x = clamp(s.p.x, -k, k); s.p.z = clamp(s.p.z, -k, k); return; }
      if (this.phase !== 'maze' || this.risen < 0.5) return; const d = hdist(s.p, s.to);
      if (d < 0.4) { const first = this.souls.find((o, i) => o.dead < 0 && i % K.souls.herd === n % K.souls.herd)!, f = cellOf(first.to), own = cellOf(s.p); if (first !== s && Math.abs(f.i - own.i) + Math.abs(f.j - own.j) < 2 && hdist(first.p, s.p) < 7) { if (f.i === own.i && f.j === own.j || !this.barred(own.i, own.j, f.i, f.j)) { const q = cellAt(f.i, f.j); s.to = v(q.x + (h.rand() - 0.5) * 2.4, 0, q.z + (h.rand() - 0.5) * 2.4); return; } } const c = cellOf(s.p); let b = -99, to = s.to; for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = c.i + x, j = c.j + z; if (i < 0 || j < 0 || i >= A.cells || j >= A.cells || this.barred(c.i, c.j, i, j)) continue; const q = cellAt(i, j), k = Math.min(12, hdist(q, this.p)) - hdist(q, him) * 0.8 + h.rand() * 6; if (k > b) { b = k; to = v(q.x + (h.rand() - 0.5) * 2.4, 0, q.z + (h.rand() - 0.5) * 2.4); } } s.to = to; }
      else { const sp = Math.min(d, K.souls.speed * DT * (hdist(s.p, this.p) < 7 ? 0.7 : hdist(s.p, this.p) < 14 ? 1.2 : 0.8)); s.vel = v((s.to.x - s.p.x) / d * sp / DT, 0, (s.to.z - s.p.z) / d * sp / DT); s.p.x += s.vel.x * DT; s.p.z += s.vel.z * DT; s.yaw = yawOf(s.vel.x, s.vel.z); s.vel.y = 0; }
    });
  }

  // --- III. The horn, and the leap ----
  private canLeap(P: V3) { const a = this.act; return this.phase === 'horns' && !this.hornR && !!a && (a.kind === 'unhorn' && a.hit || a.kind === 'open' && a.far === 1) && hdist(P, this.p) < 7; }
  private mountable(h: Host, P: V3) { if (this.canLeap(P) && h.pressed('interact')) this.start(h, 'neck'); }

  // --- on him ----
  private start(h: Host, id: RideId) { this.ride = { id, step: 0, t: 0, go: true, wait: 0, from: this.mine(h.player.p), side: Math.cos(this.yaw) * -this.p.x + Math.sin(this.yaw) * this.p.z >= 0 ? 1 : -1, age: 0, at: { ...this.p }, yaw: this.yaw }; this.setting = this.stop = null; this.sayRide = -1; this.act = null; this.speed = 0; if (id === 'taken') this.fell = this.fallen; if (id === 'neck') { this.hornAt = null; this.play('buck'); } h.flag(`${this.spec.id}.${id}`); }
  /** The neck under him: thrown up, down and round. */
  private bucks() { const t = this.pt * Math.PI * 2 / 0.75; return { y: 0.7 * Math.max(0, Math.sin(t)), roll: 0.35 * Math.sin(t * 0.5), yaw: 0.9 * DT * Math.sin(this.pt * 2.6) }; }
  private saddle(): { p: V3; yaw: number } {
    const R = this.ride!, B = RIDES[R.id][R.step], u = clamp(R.t / B.dur, 0, 1), S = A.size.hump;
    if (R.id === 'neck') {
      // Away from the pier, and round towards the open court.
      const b = this.bucks(), mid = v(); this.yaw += b.yaw; const l = hdist(this.p, mid); if (l > 3) { this.face(mid, 0.7); const o = this.away(this.p, mid); this.p.x += o.x * 1.7 * DT; this.p.z += o.z * 1.7 * DT; }
      const on = ahead(this.p, this.yaw, S.f + (R.step === 5 ? -0.4 : 0), b.roll + (R.step === 5 ? 0.7 : 0), S.y + b.y);
      if (R.step === 0) { const q = mix(R.from, on, smooth(u)); q.y += Math.sin(u * Math.PI) * 2.6; return { p: q, yaw: this.yaw }; }
      if (R.step === 6) { const q = mix(on, this.clear(ahead(this.p, this.yaw, 6.5, 2)), u); q.y = lerp(on.y, 0.1, u * u) + Math.sin(u * Math.PI) * 1.6; return { p: q, yaw: this.yaw + Math.PI }; }
      return { p: on, yaw: this.yaw };
    }
    if (R.id === 'bout') {
      const s = R.age, near = ahead(this.p, this.yaw, 1.9 + 0.1 * Math.sin(s * 5.3), 0.2 * Math.sin(s * 3.7 + 1), 0.05), up = ahead(this.p, this.yaw, 1.3, 0.5 + 0.16 * Math.sin(s * 4.6), 2.3 + 0.2 * Math.sin(s * 6.1)); if (R.step === 0) return { p: mix(R.from, near, smooth(u * 1.4)), yaw: this.yaw + Math.PI }; if (R.step < 3) return { p: near, yaw: this.yaw + Math.PI };
      if (R.step === 3) return { p: mix(near, up, smooth(u)), yaw: this.yaw + Math.PI }; if (R.step === 4) return { p: up, yaw: this.yaw + Math.PI };
      // Through the shut gate and out on to the mountain.
      const to = LANDS, c = clamp((R.t - 0.06) / clamp(hdist(R.from, to) / 32, 1.05, 1.5), 0, 1), k = c < 0.12 ? c * c / 0.2112 : c > 0.88 ? 1 - (1 - c) ** 2 / 0.2112 : (c - 0.06) / 0.88, q = mix(R.from, v(to.x, to.y + 0.05, to.z + 1.3), k); q.y += Math.sin(k * Math.PI) * 2.4; q.z -= 1.3 * smooth((R.t - 1) / 0.85); return { p: q, yaw: 0 };
    }
    // On past the lip as he came, round, and back for the horn as it comes over the edge. It takes him with it. Then it breaks, and all he pulled with throws him on his back; and he is up, and turns to go.
    const m = PASSAGE.p, lip = m.z + PASSAGE.d / 2, H = ahead(this.p, this.yaw, 1.1, 0, 6.6), horn = v(H.x - 1.15 + (H.x - m.x) * 0.3, m.y + 0.02, Math.min(lip - 0.5, H.z - 1.05 - 0.35 * Math.max(0, H.y - m.y - 1.6))), grips = -2.3;
    if (R.step === 0) { const on = v(lerp(R.from.x, m.x - 0.8, smooth(R.t / 0.5)), m.y + 0.02, Math.max(lip - 4.2, R.from.z - 3.6 * (1 - (1 - clamp(R.t / 0.5, 0, 1)) ** 2) * 0.72)), k = smooth((R.t - K.taken.over + 0.16) / 0.46); return { p: mix(on, horn, k), yaw: lerp(0, grips, smooth((R.t - 0.2) / 0.5)) }; }
    if (R.step === 1) { const p = R.go ? 0.55 * smooth(u) : 0.12 * Math.sin(R.age * 7); return { p: v(horn.x - p * 0.5, horn.y, horn.z - p), yaw: grips - 0.25 * Math.sin(R.age * 4.4) }; }
    const T = K.taken, f = clamp(R.t / 0.62, 0, 1), k = 1 - (1 - f) ** 2, up = smooth((R.t - 0.7) / (T.up - 0.7)), end = v(m.x, m.y + 0.02, lip - 4.6), q = mix(v(R.from.x, m.y + 0.02, R.from.z), v(m.x - 0.7, m.y + 0.02, lip - 3.5), k); q.y += Math.sin(f * Math.PI) * 0.45;
    return { p: mix(q, end, up), yaw: lerp(grips, -5.6, smooth((R.t - 0.85) / (B.dur - 0.85))) };
  }
  private riding(h: Host) {
    const R = this.ride!, L = RIDES[R.id], B = L[R.step]; if (h.player.state === 'dead') return;
    if (this.sayRide !== R.step) { this.sayRide = R.step; R.go = !B.ask; R.wait = 0; R.t = 0; if (B.hint) h.say('hint', B.hint); if (!B.ask) this.beat(h, B); }
    R.age += DT; if (!R.go) { R.wait += DT; if (h.pressed(B.ask!)) { R.go = true; this.beat(h, B); } else if (R.wait > K.answer) { if (R.id !== 'taken') { this.slips(h); return; } R.wait = 0; h.cue('slipped', h.player.p); h.hurt(K.slip, null); if (h.player.hp <= 0) return; } } else R.t += DT;
    // The horn goes in a moment after the button: he rears on to it.
    if (R.id === 'bout' && B.cue === 'mortal' && R.go && R.t >= K.entry && R.t - DT < K.entry) h.cue('bout-entry', this.world(this.head));
    if (R.id === 'taken') this.swallowed(h); else if (R.id === 'bout') this.wrestles(R);
    const s = this.saddle(); if (R.id === 'bout' && !this.gate && s.p.z < -A.court.half + 0.6) { this.gate = true; h.cue('gate', this.world(v(s.p.x, 2, -A.court.half - 1))); this.renew(h); } this.seat(h, s.p, s.yaw); if (R.go && R.t < B.dur || !R.go) return;
    if (R.id === 'bout' && B.cue === 'mortal') { this.breaksLoose(h); return; }
    if (++R.step < L.length) { /* The new beat at the old clock would throw him, the hand and the lens far off for one tick. */ R.go = !L[R.step].ask; R.t = R.wait = 0; if (R.id === 'taken' && R.step === 2 || R.id === 'bout' && R.step === 5) R.from = { ...s.p }; if (R.id === 'taken' && R.step === 2) this.breaksOff(h); return; } const id = R.id; this.ride = null;
    if (id === 'neck') { this.bare = true; h.release(); h.cue('unarmed', h.player.p); this.rage(h); }
    else if (id === 'bout') { h.release(); this.go(h, 'slide'); h.place(this.world(v(LANDS.x, LANDS.y + 0.05, LANDS.z)), this.spec.yaw); h.say('objective', 'Run to the passage'); }
    else { h.release(); h.place(h.player.p); this.taken = 1; this.off = true; this.phase = 'won'; this.pt = 0; this.win(); this.renew(h); h.say('objective', 'Go down while he is in his fury'); }
  }
  /** Chest to chest neither of them stands still. On his knees he sways and is driven back by every blow; held by the horn he hauls his head round and gives ground, and Dante with it; and when he has thrown him he goes after him, through the gate. */
  private wrestles(R: NonNullable<Asterion['ride']>) {
    const s = R.step, t = R.age, base = R.at, held = s === 3 || s === 4, f = fwd(R.yaw);
    if (s === 5) { if (R.t < 0.42) return; const to = v(0, 0, 6 - A.court.half); if (this.clip.id !== 'stagger-run') this.play('stagger-run'); this.speed = Math.min(K.run.speed, this.speed + 30 * DT); if (hdist(to, this.p) > 0.6) { this.face(to, 7); const o = this.away(this.p, to), k = Math.min(this.speed * DT, hdist(to, this.p)); this.p.x += o.x * k; this.p.z += o.z * k; } else this.yaw = turn(this.yaw, 0, 7 * DT); return; }
    const back = held ? s === 3 || !R.go || R.t < K.entry ? 1.25 : 0.5 * Math.max(0, 1 - (R.t - K.entry) / 1.4) : R.go && s > 0 && R.t > 0.1 && R.t < 0.38 ? 2.1 : 0.12, q = v(base.x - f.x * back * DT, 0, base.z - f.z * back * DT), k = A.court.keep;
    if (Math.abs(q.x) < k && Math.abs(q.z) < k && !PIERS.some(p => hdist(p.p, q) < 3.4 && hdist(p.p, q) < hdist(p.p, base))) R.at = q; const grow = smooth(t / 0.7);
    this.p = ahead(R.at, R.yaw, 0.16 * Math.sin(t * 3.1) * grow, (held ? 0.34 : 0.24) * Math.sin(t * 2.3) * grow); this.yaw = R.yaw + (held ? 0.26 : 0.13) * Math.sin(t * (held ? 2.7 : 1.9)) * grow;
  }
  /** "As is that bull who breaks loose at the moment in which he has received the mortal blow, who cannot walk, but staggers here and there" (12.22-24). */
  private breaksLoose(h: Host) {
    const f = fwd(this.yaw), P = this.mine(h.player.p), k = A.court.keep - 2, in_ = (q: V3) => v(clamp(q.x, -k, k), 0, clamp(q.z, -k, k)), side = this.ride!.side, o = this.away(P, this.p), first = in_(v(this.p.x + o.x * 3 + f.z * side * 5, 0, this.p.z + o.z * 3 - f.x * side * 5));
    // The pier he will go into: the nearest that is not behind Dante.
    const pier = [...PIERS].sort((a, b) => hdist(a.p, first) - hdist(b.p, first) + (hdist(a.p, P) < 5 ? 20 : 0) - (hdist(b.p, P) < 5 ? 20 : 0))[0], away = this.away(first, pier.p);
    this.ride = null; this.lets(h, v(P.x + (P.x - this.p.x) * 0.2, 0.1, P.z + (P.z - this.p.z) * 0.2), -this.dir(o.x, o.z).x * 3.4, 3, -this.dir(o.x, o.z).z * 3.4);
    this.begin('mortal', { way: [first, v(pier.p.x - away.x * 3.1, 0, pier.p.z - away.z * 3.1)], tugs: PIERS.indexOf(pier) }); h.cue('mortal', this.world(this.head)); h.say('objective', SAID.staggers.text);
  }
  private staggers(h: Host, P: V3, a: Act) {
    const M = K.mortal, t = a.t, on = (x: number) => t >= x && t - DT < x, lurch = (to: V3, sp: number) => { const d = hdist(to, this.p), u = Math.min(d, sp * DT), o = this.away(this.p, to); this.speed = d > 0.3 ? sp : 0; this.yaw = turn(this.yaw, yawOf(o.x, o.z) + 0.55 * Math.sin(t * 5.2), 3.4 * DT); if (d > 0.1) { this.p.x += o.x * u; this.p.z += o.z * u; } return d; };
    if (t < M.first) { this.speed = 0; return; }
    if (t < M.knee) { if (on(M.first)) this.play('stagger-run'); lurch(a.way[0], M.speed * (0.6 + 0.4 * Math.sin(t * 7))); }
    else if (t < M.second) { this.speed = 0; if (on(M.knee)) { this.play('stagger2'); h.cue('knee', this.world(this.p)); } }
    else if (t < M.stone) { if (on(M.second)) this.play('stagger-run'); const d = lurch(a.way[1], M.speed * 1.7 * (0.75 + 0.25 * Math.sin(t * 8))); if (d < 0.4 && !a.hit) { a.hit = true; const p = PIERS[a.tugs]; this.piers.get(p.id)!.cracks = 3; h.cue('pier', this.world(p.p), 3); this.play('stagger1'); } }
    else if (t < M.sees) { this.speed = 0; this.face(P, 3.5); if (on(M.stone) && this.clip.id !== 'stagger1') this.play('stagger1'); }
    else { if (this.clip.id !== 'stagger-run') { this.play('stagger-run'); h.cue('charge-tell', this.world(this.head)); } this.speed = Math.min(M.run, this.speed + 26 * DT); this.face(P, 7); const o = this.away(this.p, P), d = hdist(P, this.p); this.p.x += o.x * Math.min(d, this.speed * DT); this.p.z += o.z * Math.min(d, this.speed * DT); if (d < M.reach && h.player.state !== 'dead') { this.start(h, 'bout'); this.ride!.step = 5; } return; }
    if (a.got === null && this.speed > 2 && hdist(P, this.p) < 2.5 && this.wound(h, M.dmg, this.p, 7)) a.got = 'hit';
  }
  private beat(h: Host, B: Beat) { const R = this.ride!; if (B.said) h.cue(B.said, this.world(this.head)); else h.cue(`${R.id}-${B.cue}`, h.player.p, R.step); if (B.clip) this.play(B.clip); if (B.wound) this.wounds[B.wound] = Math.max(this.wounds[B.wound], B.to ?? 1); if (B.ask) h.addIre(6); }
  /** Too slow: he throws him. What went in stays in. */
  private slips(h: Host) {
    const R = this.ride!; this.ride = null; h.cue('slipped', h.player.p); const f = fwd(this.yaw), d = this.dir(-f.z, f.x); this.lets(h, this.clear(ahead(this.p, this.yaw, R.id === 'bout' ? 3 : 0.5, R.id === 'bout' ? 0 : 3, 0.4)), d.x * 6, 5, d.z * 6); h.hurt(K.slip, null);
    if (R.id === 'bout') { this.stage = 2; this.wear = K.bout[2] - 4; this.done(0.6); } else { this.done(0.8); this.stance = 'four'; }
  }

  // --- V. "As is that bull who breaks loose at the moment in which he has received the mortal blow" (12.22) ----
  /** How high the stone is there, or the way where there is none. */
  floorAt(q: { x: number; z: number }) { const u = alongOf(q as V3), s = isleOf(u), l = this.leans[s.k], { f, r } = toIsle(s, l, q); if (Math.abs(f) <= ISLE.long + 0.2) return onIsle(s, l, f, clamp(r, -ISLE.wide, ISLE.wide)).y; const n = ISLES[s.k + 1]; if (f < 0 || !n) return wayAt(u).y; const w = clamp((f - ISLE.long) / (PITCH * A.slide.stride - 2 * ISLE.long), 0, 1); return lerp(onIsle(s, l, ISLE.long, 0).y, n.k === this.gone ? n.c.y : onIsle(n, this.leans[n.k], -ISLE.long, 0).y, w); }
  /** Down there he goes with whatever island he is on, over the gaps in a bound. `u`: slabs down, `lane`: metres to one side. */
  private onWay(u: number, lane: number): V3 { const at = wayAt(u), q = ahead(at, wayYaw(u), 0, lane), s = isleOf(u), k = (u - s.b - 0.5) / (PITCH - (s.b - s.a + 1)); q.y = this.floorAt(q) + (k > 0 && k < 1 && u > 0 ? 2.4 * 4 * k * (1 - k) : 0); return q; }
  /** Every island rides what carries it, and leans to the side where the weight is. Slow: what comes up under a foot must be a floor to it and no blow. */
  private heaves(h: Host, u: number) {
    const t = this.pt, on = isleOf(alongOf(this.p)).k, w = Math.min(1, t / 3), ease = 1 - Math.exp(-2.2 * DT);
    for (const s of ISLES) { const l = this.leans[s.k], q = s.k * 1.9, b = on === s.k ? toIsle(s, l, this.p) : null; l.x = 0.55 * Math.sin(t * 0.45 + q) * w; l.y = 0.32 * Math.sin(t * 0.7 + q * 1.3) * w; const pitch = 0.05 * Math.sin(t * 0.55 + q) * w - (b ? clamp(b.f / ISLE.long, -1, 1) * 0.045 : 0), roll = 0.05 * Math.sin(t * 0.8 + q * 2.1) * w - (b ? clamp(b.r / ISLE.wide, -1, 1) * 0.05 : 0); l.pitch += (pitch - l.pitch) * ease; l.roll += (roll - l.roll) * ease; const go = (this.gone === s.k ? 1 : 0) - l.off; l.off += clamp(go, -K.swing * DT, K.swing * DT) * clamp(Math.abs(go) * 4 + 0.15, 0, 1); }
    const k = isleOf(u).k; if (k !== this.near) { this.near = k; this.renew(h); }
    for (const s of ISLES) if (Math.abs(s.k - this.near) < 3) for (const c of this.cells[s.k]) { const q = onIsle(s, this.leans[s.k], c.f, c.r); q.y += c.up; h.move(c.s, this.world(q)); }
  }
  /** The fire comes up through the seams, by the clock. */
  private burns(h: Host, P: V3) {
    this.burnt -= DT; const s = isleOf(alongOf(P)), l = this.leans[s.k], at = toIsle(s, l, P);
    for (const n of [s, ISLES[s.k + 1]]) if (n) for (const r of n.rifts) { const now = riftNow(this.pt, r.at), was = riftNow(this.pt - DT, r.at); if (now >= 0 && was < 0) h.cue('rift-tell', this.world(onIsle(n, this.leans[n.k], r.f, (r.r0 + r.r1) / 2))); if (now >= 1 && was < 1) h.cue('rift', this.world(onIsle(n, this.leans[n.k], r.f, (r.r0 + r.r1) / 2))); }
    if (this.burnt > 0 || h.untouchable || P.y > onIsle(s, l, at.f, at.r).y + 2.2) return;
    for (const r of s.rifts) if (riftNow(this.pt, r.at) >= 1 && Math.abs(at.f - r.f) < K.fire.half && at.r > r.r0 - 0.3 && at.r < r.r1 + 0.3) { this.burnt = K.fire.again; h.cue('seared', h.player.p); h.hurt(K.fire.dmg, null); }
  }
  private sliding(h: Host, P: V3) {
    const S = K.slide, w = A.slide.stride, u = alongOf(P), n = STEPS.length; if (h.player.state === 'dead') return; this.idle = u > this.best + 0.02 ? 0 : this.idle + DT; this.best = Math.max(this.best, u); this.slide = clamp(this.best / n, 0, 1);
    this.heaves(h, u); this.burns(h, P); if (h.player.hp <= 0) return;
    if (P.y < wayAt(clamp(u, 0, n)).y - K.fire.deep - 0.4) { h.cue('burnt', h.player.p); h.kill(); return; }
    if (u > n - 0.2 && h.player.state === 'ground' && P.y > PASSAGE.p.y - 1) { this.slide = 1; this.start(h, 'taken'); return; }
    if (this.pt < 0.2) this.hint(h, 'run', 'Run. The mountain is going with him');
    let a = this.act; const gap = (u - this.down) * w, here = isleOf(u), stands = h.player.state !== 'air' && u >= here.a - 0.5 && u <= here.b + 0.5; let sp: number = gap > S.slack ? S.hurry : S.pace;
    if (a?.kind === 'bound') { this.bounding(h, P, u, a); return; } if (a?.kind === 'spring') { this.springs(h, a); return; }
    if (this.duel) { this.dueling(h, P, this.duel); return; } if (this.waits !== null) { this.meeting(h, P, u, this.waits); return; }
    if (here.duel && here.k > this.met && stands && u > here.a + 0.3) { this.met = here.k; this.gone = here.k + 1; this.lane = this.side(P, u) >= 0 ? 2.3 : -2.3; this.begin('bound', { to: v(5.4, 0, this.lane), tugs: here.k, way: [{ ...this.p }] }, 'charge-in'); h.cue('bound-tell', this.world(this.p)); this.speed = 0; return; }
    if (a?.kind === 'lunge') {
      a.t += DT; if (a.t < S.tell) { sp = S.pace + 1; if (a.t < S.tell - 0.2) a.far = this.side(P, u); this.lane += clamp(a.far - this.lane, -7 * DT, 7 * DT); }
      else if (a.t < S.tell + S.secs) { sp = S.surge; if (!a.hit) { a.hit = true; this.play('charge'); h.cue('charge', this.world(this.p)); } if (!a.got && stands && Math.abs(this.side(P, u) - this.lane) < S.half && gap > -1 && gap < A.size.front && P.y < this.p.y + 2.6 && this.strikeOnWay(h, S.dmg)) { a.got = 'hit'; this.act = a = null; this.down = u - 3.4; this.surge = 2.4; this.play('stagger-run'); } }
      else { this.act = a = null; this.surge = S.rest; this.play('stagger1'); }
    } else {
      if (this.lull > 0) { this.lull -= DT; sp = 0.4; } else this.surge -= DT; if (this.lull > 0) { /* He gets his feet under him. */ } else if (this.surge > S.rest - 1.4 && this.surge <= S.rest) sp = 2; else if (this.clip.id !== 'stagger-run') this.play('stagger-run'); this.lane += clamp(1.8 * Math.sin(this.pt * 1.1) - this.lane, -2 * DT, 2 * DT);
      if (gap < 3.4 && gap > -2 && stands && u >= 0 && this.surge < S.rest - 1.4 && Math.abs(this.side(P, u) - this.lane) < 2.6) { if (this.strikeOnWay(h, S.dmg)) { this.down = u - 3.2; this.surge = 2.4; } }
      else if (gap < S.near && gap > 2 && this.surge <= 0 && u < n - 5 && !here.duel && stands && u < here.b - 0.5 && this.pt > 1.5) { a = this.begin('lunge', { roll: h.rand(), far: this.side(P, u) }, 'charge-in'); h.cue('lunge-tell', this.world(this.p)); this.hint(h, 'lunge', 'He lunges. Out of his way'); }
    }
    this.down = Math.min(n - 3, Math.max(this.down, Math.min(this.down + sp / w * DT, u + 0.5))); /* He does not run on without him. */ if (gap < 1.5 && !a) this.lane += clamp(this.side(P, u) - this.lane, -3 * DT, 3 * DT); this.speed = sp; this.yaw = turn(this.yaw, wayYaw(this.down), 7 * DT); let q = this.onWay(this.down, this.lane); if (this.down < 0) q = mix(v(0, 0, -A.court.half + 6), ahead(wayAt(this.down), 0, 0, this.lane), clamp(1 + this.down / 4, 0, 1)); this.comes(q, 0.32);
    this.sheds(h, Math.min(this.down, u - 1)); if (this.idle > K.dawdle) { this.idle -= 0.5; this.drops(h, Math.min(here.b, this.fallen + 1)); } // The stone waits for nobody.
    if ((this.rock -= DT) <= 0 && this.pt > 1.5) { this.rock = S.rock; const lead = u + Math.max(3, Math.hypot(this.vel.x, this.vel.z)) * S.warn / w, i = Math.round(lead); if (i < n - 3 && !isleOf(i).duel && ![-1, 0, 1].some(k => STEPS[i + k]?.gap || STEPS[i + k]?.bar)) { const q = this.onWay(lead, this.aim = clamp(this.side(P, u), -4, 4)); h.strike(this.world(q), S.r, S.warn, S.rockDmg); h.cue('rock-tell', this.world(v(q.x, q.y + 12, q.z))); } else this.rock = 0.5; }
  }
  /** To there, but no further in a tick than he can go. */
  private comes(q: V3, most: number) { const d = Math.hypot(q.x - this.p.x, q.y - this.p.y, q.z - this.p.z); this.p = d > most ? mix(this.p, q, most / d) : { ...q }; }
  /** What he has trodden on goes, and the mountain lets go above. */
  private sheds(h: Host, to: number) { this.drops(h, Math.floor(to) - 2); }
  private drops(h: Host, gone: number) { if (gone > this.fallen) { for (let i = Math.max(0, this.fallen + 1); i <= gone; i++) if (STEPS[i] && !STEPS[i].gap) h.cue('slab-falls', this.world(this.onWay(i, 0)), i); this.fallen = gone; this.renew(h); } }

  // --- on an island, he and Dante ----
  /** Over Dante's head, down before him at the far end of it, and round with his arm. The next one has swung away: there is no going on but through him. */
  private bounding(h: Host, P: V3, u: number, a: Act) {
    const B = K.bound, t0 = a.t, s = ISLES[a.tugs], l = this.leans[s.k], to = onIsle(s, l, a.to.x, a.to.z); a.t += DT; const t = a.t - B.crouch - B.air; this.sheds(h, Math.min(this.down, u, s.a + 1));
    if (t < 0) {
      const k = clamp((a.t - B.crouch) / B.air, 0, 1); this.p = mix(a.way[0], to, k); this.p.y += B.high * 4 * k * (1 - k); this.speed = k > 0 ? 20 : 0;
      if (t0 < B.crouch && a.t >= B.crouch) { this.play('charge'); h.cue('charge', this.world(this.p)); h.strike(this.world(to), B.r, B.air, B.dmg); this.hint(h, 'bound', 'Under his arm, or out of its reach'); } return;
    }
    this.p = to; this.down = s.a - 1; this.speed = 0; this.stance = 'two'; this.face(P, a.hit ? 2 : 9);
    if (t - DT < 0) h.cue('slam', this.world(this.p)); const swing = B.wait + CLIPS.backhandL.hit;
    if (a.far !== 9 && t >= B.wait) { a.far = 9; const c = this.lane > 0 ? 'backhandR' : 'backhandL'; this.play(c); h.cue(`${c}-tell`, this.world(this.head)); }
    if (!a.hit && t >= swing) { a.hit = true; h.cue('whiff', this.world(this.head)); if (hdist(P, this.p) < B.reach && P.y < this.p.y + 3 && this.strikeOnWay(h, B.dmg)) a.got = 'hit'; }
    if (t > swing + 0.45) { this.act = null; this.stance = 'four'; this.duel = { k: s.k, t: 0, hits: 0 }; this.lull = K.duel.lull; this.again = this.glance = 0; this.going = 0; h.say('objective', 'Drive him off the stone'); }
  }
  private dueling(h: Host, P: V3, D: NonNullable<Asterion['duel']>) {
    const s = ISLES[D.k], l = this.leans[s.k], O = K.duel; D.t += DT; const was = toIsle(s, l, this.p); this.feel(h); const a = this.act, d = hdist(P, this.p);
    if (D.hits >= O.need && !(a && isBlow(a.kind) && !a.hit)) { this.duel = null; this.begin('spring', { tugs: s.k + 1, way: [{ ...this.p }] }, 'charge-in'); this.stance = 'four'; this.speed = 0; h.cue('driven', this.world(this.head)); this.hint(h, 'after', 'It swings back. Leap after him'); return; }
    if (a) this.doing(h, P, a);
    else if ((this.lull -= DT) > 0) { this.face(P, 4); this.play('quad-idle', 1.6); }
    else { const hand: BlowKind = this.n % 2 ? 'backhandL' : 'backhandR'; if (d < 5.4 && this.again++ % 3 !== 0) this.blow(h, hand, this.again % 3 === 0 ? [hand === 'backhandL' ? 'backhandR' : 'backhandL'] : []); else { if (d >= 5.4) this.again = 1; this.stance = 'four'; this.speed = 0; this.begin('rush', { roll: h.rand() }, 'charge-in'); h.cue('charge-tell', this.world(this.head)); this.hint(h, 'rush', 'Let him run to the edge. Then strike'); } }
    if (this.duel) this.keeps(s, was); this.sheds(h, s.a + 1);
    // It was never made to carry both.
    if (D.t > O.warn && D.t - DT <= O.warn) { h.cue('groans', this.world(s.c)); this.hint(h, 'groans', 'The stone is going'); } if (D.t > O.most) this.crumbles(h, s);
  }
  /** He goes with it as it swings; and not off it. */
  private keeps(s: Isle, _was: { f: number; r: number }) { const l = this.leans[s.k], q = toIsle(s, l, this.p); this.p = onIsle(s, l, clamp(q.f, -EDGE.f, EDGE.f), clamp(q.r, -EDGE.r, EDGE.r)); }
  /** Row by row, from the end that he came by. */
  private crumbles(h: Host, s: Isle) { this.going -= DT; if (this.going <= 0 && this.fallen < s.b) { this.going = K.spring.row; this.drops(h, Math.max(s.a, this.fallen + 1)); } }
  /** Across it with his horns down; and if nobody is there, to the very edge, where he can hardly stop himself. */
  private rushes(h: Host, P: V3, a: Act) {
    const O = K.rush, s = isleOf(alongOf(this.p)), l = this.leans[s.k]; if (a.t < O.tell) { this.speed = 0; this.face(P, a.t < O.tell - 0.22 ? 6 : 1.5); return; }
    if (!a.hit) { a.hit = true; this.play('charge'); h.cue('charge', this.world(this.p)); } this.speed = Math.min(O.speed, this.speed + O.acc * DT); const f = fwd(this.yaw); this.p.x += f.x * this.speed * DT; this.p.z += f.z * this.speed * DT; a.far += this.speed * DT;
    const x = P.x - this.p.x, z = P.z - this.p.z, lz = x * f.x + z * f.z, lx = x * -f.z + z * f.x; if (!a.got && Math.abs(lx) < O.half && lz > -1 && lz < A.size.front && P.y < this.p.y + 2.6 && this.strikeOnWay(h, O.dmg)) { a.got = 'hit'; h.cue('struck', h.player.p); }
    const q = toIsle(s, l, this.p), n = toIsle(s, l, v(this.p.x + f.x, 0, this.p.z + f.z)), out = q.f > EDGE.f && n.f > q.f || q.f < -EDGE.f && n.f < q.f || q.r > EDGE.r && n.r > q.r || q.r < -EDGE.r && n.r < q.r;
    if (out || a.far > 17) { h.cue('skid', this.world(this.p)); if (this.waits !== null) { this.waits = null; this.act = null; this.speed = 4; this.down = alongOf(this.p); this.lane = clamp(q.r, -3, 3); this.surge = K.slide.rest; this.lull = K.spring.brink; this.play('stagger2'); h.cue('teeters', this.world(this.head)); } else if (a.got === 'hit') this.done(0.9); else { this.open('stagger2', K.duel.reel); h.cue('teeters', this.world(this.head)); } }
  }
  /** Beaten off it he springs to the next, and his weight brings that one in. */
  private springs(h: Host, a: Act) {
    const S = K.spring, s = ISLES[a.tugs], t0 = a.t; a.t += DT; const k = clamp((a.t - S.crouch) / S.air, 0, 1), to = onIsle(s, this.leans[s.k], 4.6, 0); if (t0 < S.crouch && a.t >= S.crouch) { this.gone = -1; this.play('charge'); h.cue('charge', this.world(this.p)); a.way[0] = { ...this.p }; }
    if (k > 0) { this.p = mix(a.way[0], to, k); this.p.y += S.high * 4 * k * (1 - k); this.speed = 14; this.face(to, 8); } else { const e = ISLES[s.k - 1], q = toIsle(e, this.leans[e.k], this.p); this.p = onIsle(e, this.leans[e.k], q.f, q.r); this.face(to, 7); }
    if (k >= 1) { this.act = null; this.waits = s.k; this.speed = 0; this.going = S.holds; h.cue('slam', this.world(this.p)); this.play('quad-idle', 1.5); h.say('objective', SAID.run.text); }
  }
  /** There he waits, turned round, for whoever comes across; and what they fought on goes down. */
  private meeting(h: Host, P: V3, u: number, k: number) {
    const s = ISLES[k], l = this.leans[k], q = toIsle(s, l, this.p); if (this.act) this.doing(h, P, this.act); else { this.p = onIsle(s, l, q.f, q.r); this.face(P, 4); this.play('quad-idle', 1.5); if (u > s.a - 0.3 && h.player.state === 'ground') { this.begin('rush', { roll: h.rand() }, 'charge-in'); h.cue('charge-tell', this.world(this.head)); } }
    if (this.waits !== null || this.act?.kind === 'rush') { const e = toIsle(s, l, this.p); this.p = onIsle(s, l, clamp(e.f, -ISLE.long, ISLE.long), clamp(e.r, -ISLE.wide, ISLE.wide)); }
    this.crumbles(h, ISLES[k - 1]);
  }
  private side(P: V3, u: number) { const c = wayAt(u); return clamp((P.x - c.x) * Math.cos(wayYaw(u)), -5.2, 5.2); }
  private strikeOnWay(h: Host, dmg: number) { if (h.untouchable) return false; const P = h.player, hp = P.hp; h.hurt(dmg, this.world(this.p)); if (P.hp >= hp) return false; h.cue('gored', P.p); if (P.hp > 0) { const o = this.inward(this.mine(P.p), fwd(this.yaw)), f = this.dir(o.x, o.z); h.fling(f.x * 6.5, 4.6, f.z * 6.5); } return true; }
  /** On an island a blow throws him along it and in over it, not off it: he has the fire to thank himself for. */
  private inward(q: V3, o: { x: number; z: number }) { if (this.phase !== 'slide') return o; const s = isleOf(alongOf(q)), l = this.leans[s.k], m = onIsle(s, l, 0, 0), at = toIsle(s, l, q), k = Math.max(Math.abs(at.f) / ISLE.long, Math.abs(at.r) / ISLE.wide), x = lerp(o.x, (m.x - q.x) / 3, clamp(k * 1.3, 0, 1)), z = lerp(o.z, (m.z - q.z) / 3, clamp(k * 1.3, 0, 1)), n = Math.max(1, Math.hypot(x, z)); return { x: x / n, z: z / n }; }
  /** He leaps after Dante and gets his arms over the lip. Hauling himself up by them he shakes Dante at the end of his one horn; and when it breaks there is nothing left to hold him. */
  private swallowed(h: Host) {
    const R = this.ride!, T = K.taken, t = R.age, m = PASSAGE.p, lip = m.z + PASSAGE.d / 2 + 1.6; this.speed = 0;
    if (R.step < 2) {
      const c = clamp(t / T.over, 0, 1), k = c * (2 - c) * 0.5 + c * 0.5, hung = Math.max(0, t - T.over), fall = 0.5 * Math.exp(-hung * 5) * Math.sin(hung * 9), pull = R.step === 1 && R.go ? smooth(R.t / 0.55) : 0;
      const at = v(m.x + 0.34 * Math.sin(hung * 4.4) * smooth(hung / 0.3) - 0.5 * pull, m.y - T.edge - fall + Math.min(0.55, T.climb * hung) + 0.16 * Math.sin(hung * 6.2) * smooth(hung / 0.3), lip);
      this.p = mix(R.at, at, k); this.p.y += Math.sin(c * Math.PI) * 3.2; this.yaw = turn(this.yaw, 0.2 * Math.sin(hung * 5.1) * smooth(hung / 0.3) + 0.35 * pull, 6 * DT);
      if (t >= T.over && t - DT < T.over) { h.cue('taken-lip', this.world(v(m.x, m.y, lip)), 1); this.stance = 'two'; this.play('stuck'); }
    } else { const g = R.t; /* Over backwards, slowly at first, and then very fast. */ this.p = v(R.at.x, R.at.y - 0.3 * g - 5.5 * g * g - 3 * g ** 3, R.at.z + 1.2 * g + 4 * Math.min(g, 1) ** 2 + 4 * Math.max(0, g - 1)); this.yaw += 0.5 * DT; }
    if (R.step < 2) return this.goes(h, clamp((t - 0.7) / 3, 0, 1) ** 2 * 0.6); this.goes(h, 0.6 + 0.4 * smooth(R.t / 1.2)); this.taken = Math.max(this.taken, clamp(0.5 + R.t / 3.6, 0, 1));
  }
  /** So much of what is left of the way is gone, 0 to 1. */
  private goes(h: Host, k: number) { this.taken = Math.max(this.taken, k * 0.6); const gone = Math.floor(lerp(this.fell, STEPS.length - 1, k)); if (gone > this.fallen) { for (let i = this.fallen + 1; i <= gone; i++) if (!STEPS[i].gap) h.cue('slab-falls', this.world(STEPS[i].p), i); this.fallen = gone; this.renew(h); } }
  /** The left horn, and with it the last thing he held by. It stays in Dante's hands. */
  private breaksOff(h: Host) { const R = this.ride!; this.hornL = false; this.trophy = true; R.at = { ...this.p }; h.cue('horn-breaks', this.world(this.head), -1); h.addIre(12); }

  reset(h: Host) {
    const p = this.phase === 'sleep' || this.phase === 'won' ? 'cow' : this.phase, from = Math.max(0, this.met - 1); this.lies = this.into = 0; this.ride = null; this.act = null; this.gate = false; this.flung = 0; this.on = this.setting = this.stop = null; this.hornL = true; this.trophy = false; this.off = false; this.hornAt = null; this.souls = []; this.told.delete('horned');
    const wall = (of: Wall['of'], up: number) => { for (const w of WALLS) if (w.of === of) { const s = this.walls.get(w.id)!; s.up = up; s.broken = null; } };
    if (p === 'cow') { wall('ruin', 1); this.wounds.ribs = 0; this.wounds.forearm = 0; this.cow.worn = 1; this.cow.burst = 1; }
    const horns = p === 'horns'; if (horns) { this.hornR = true; this.bare = false; this.wounds.hump = this.wounds.shoulder = 0; } if (p === 'fists') { this.wounds.cheek = 0; this.wounds.ribs = 0.5; }
    this.go(h, p); this.was = v(); this.clip = { id: 'quad-idle', t: 0, rate: 1 };
    if (p === 'maze') { wall('maze', 1); for (const s of this.piers.values()) s.up = 1; this.risen = 1; this.raised = 2; this.soulT = 1; }
    if (p === 'slide') {
      // What he has come past he need not come past again: from the island before the one he fell on.
      const s = ISLES[from], q = from ? onIsle(s, this.leans[from], -5.5, 0) : LANDS; if (from) { this.met = this.near = from; this.fallen = s.a - 1; this.best = s.a; this.down = s.a - 3.4; this.p = this.onWay(this.down, 0); this.yaw = wayYaw(this.down); } else { this.p = v(0, 0, -A.court.half + 6); this.yaw = 0; } h.place(this.world(v(q.x, q.y + 0.05, q.z)), this.spec.yaw + (from ? s.yaw : 0)); this.play('stagger-run'); }
    else { this.p = p === 'maze' ? cellAt(2, 1) : { ...HOME }; this.yaw = Math.PI; h.place(this.world(START[p]), this.spec.yaw); this.lull = 0.9; if (p === 'cow') this.cow.p = { ...HOME }; }
    this.was = this.mine(h.player.p); this.renew(h);
  }
  override prompt(h: Host) { if (this.ride) { const B = RIDES[this.ride.id][this.ride.step]; return B.ask === 'interact' && !this.ride.go ? B.cue === 'seize' ? 'Take him by the horn' : 'Hold on' : null; } return this.canLeap(this.mine(h.player.p)) ? 'Leap the bull' : null; }

  // --- how to win ----
  override advise(h: Host, skill: number, n: number): Input | null {
    if (this.won || this.phase === 'sleep') return null; const inp: Input = { ...NO_INPUT }, P = this.mine(h.player.p), a = this.act, late = a && a.roll > skill + 0.12 ? 0.22 : 0, tap = n % 4 < 2, d = hdist(P, this.p);
    const go = (x: number, z: number, sprint = true) => { const l = Math.hypot(x, z) || 1, q = this.dir(x / l, z / l); inp.mx = q.x; inp.mz = q.z; inp.sprint = sprint; return inp; }, run = (q: V3, sprint = true) => go(q.x - P.x, q.z - P.z, sprint);
    if (this.ride) { const R = this.ride, B = RIDES[R.id][R.step]; if (B.ask && !R.go && R.wait > 0.15 + (1 - skill) * 0.9 && (skill > 0.7 || h.time % 7 > 1)) inp[B.ask] = n % 14 < 3; return inp; }
    if (this.phase === 'slide' && !(this.duel && a && a.kind !== 'rush' && a.kind !== 'bound')) return this.flee(h, P, late, n, inp, go);
    if (a?.mark) { inp.attack = n % (skill > 0.7 ? 12 : 24) < 3 && a.t > (1 - skill) * 0.8; return inp; }
    // Which way is there room to go, across his line?
    const aside = (yaw: number) => { const f = fwd(yaw), x = P.x - this.p.x, z = P.z - this.p.z, s0 = x * -f.z + z * f.x >= 0 ? 1 : -1, room = (s: number) => { const e = h.player.p, q = this.dir(-f.z * s, f.x * s); return h.world.ray(v(e.x, e.y + 1, e.z), v(e.x + q.x * 4, e.y + 1, e.z + q.z * 4)); }, s = room(s0) >= 0.95 || room(s0) >= room(-s0) ? s0 : -s0; return go(-f.z * s, f.x * s); };
    const cut = () => { const f = fwd(this.yaw), l = clamp((P.x - this.p.x) * f.x + (P.z - this.p.z) * f.z, -A.size.long + 0.5, A.size.front - 0.6), at = this.stance === 'four' ? (a?.kind === 'stuck' ? this.head : v(this.p.x + f.x * l, 0, this.p.z + f.z * l)) : this.p, near = hdist(at, P); run(at, near > 4.5); if (near < 3) { inp.mx *= 0.3; inp.mz *= 0.3; inp.sprint = false; inp.attack = skill > 0.7 ? tap : n % 26 < 3; } return inp; };
    if (a?.kind === 'wake' || a?.kind === 'mortal') return inp;
    if (!a) return this.phase === 'fists' ? d > 4 ? run(this.p) : inp : d > 8 ? inp : inp;
    if (a.kind === 'roll') { if (a.t > K.cow.creak - 0.1 + late && Math.abs(angDiff(yawOf(P.x - this.p.x, P.z - this.p.z), this.yaw)) < 0.6) return aside(this.yaw); return inp; }
    if (a.kind === 'birth') return d < K.cow.shards + 1.5 && a.t < 0.7 ? go(P.x - this.p.x, P.z - this.p.z) : inp;
    if (a.kind === 'charge') {
      const f = fwd(this.yaw), lz = (P.x - this.p.x) * f.x + (P.z - this.p.z) * f.z, lx = Math.abs((P.x - this.p.x) * -f.z + (P.z - this.p.z) * f.x), due = a.t < K.charge.tell ? 9 : (lz - A.size.front) / K.run.speed;
      if (due > 0.14 - late) { if (this.phase !== 'horns' || due < 0.35) return inp; const at = PIERS.map(p => p.p).sort((q, r) => hdist(q, P) - hdist(r, P))[0], o = this.away(at, this.p), t = v(at.x + o.x * 2.4, 0, at.z + o.z * 2.4); return hdist(t, P) > 0.8 ? run(t, hdist(t, P) > 3) : inp; }
      if (lz > -1.5 && lx < K.charge.half + 1.2) { aside(this.yaw); inp.dodge = tap; } return inp;
    }
    if (a.kind === 'tear' && !a.hit) { return a.t > 0.3 && hdist(P, ahead(this.p, this.yaw, 3)) < 6 ? go(P.x - this.p.x, P.z - this.p.z) : inp; }
    if (this.canLeap(P)) { inp.interact = n % 16 < 3; return inp; }
    if (a.kind === 'open' && a.far === 1 && !this.hornR) return run(this.p);
    if (isBlow(a.kind) && !a.hit) {
      const B = BLOWS[a.kind], left = (CLIPS[a.kind].hit - this.clip.t) / B.rate;
      if ('r' in B) { const at = ahead(this.p, this.yaw, B.at); if (hdist(P, at) < B.r + 0.8 && left < 0.75 - late * 2) { go(P.x - at.x || 0.1, P.z - at.z); inp.dodge = left < 0.12 && tap; } return inp; }
      if (d > B.reach + 0.5) return this.phase === 'fists' ? run(this.p, false) : inp;
      if (B.parry && skill > 0.3) { if (left < 0.11 - late) inp.parry = tap; return inp; } if (left < 0.14 - late) { go(P.x - this.p.x, P.z - this.p.z); inp.dodge = tap; } return inp;
    }
    if (this.tender) return cut();
    if (a.kind === 'skid') return run(this.p); if (this.phase === 'horns' && a.kind === 'roam') { const at = PIERS.map(p => p.p).sort((q, r) => hdist(q, P) - hdist(r, P))[0]; return hdist(at, P) > 3.2 ? run(at) : inp; }
    return inp;
  }
  private flee(h: Host, P: V3, late: number, n: number, inp: Input, go: (x: number, z: number, s?: boolean) => Input): Input {
    const u = alongOf(P), a = this.act, here = isleOf(u), L = this.leans[here.k], at = toIsle(here, L, P), side = this.side(P, u), tap = n % 4 < 2, dodge = () => { inp.dodge = tap; return inp; }; let want = 0;
    if (u > STEPS.length - 0.6) return go(PASSAGE.p.x - P.x, PASSAGE.p.z - P.z);
    const to = (f: number, r: number, sprint = true) => { const q = onIsle(here, L, f, r); return go(q.x - P.x, q.z - P.z, sprint); };
    // Out of the way of his horns, to whichever side has more stone left.
    if (a?.kind === 'rush') { const f = fwd(this.yaw), x = P.x - this.p.x, z = P.z - this.p.z, lz = x * f.x + z * f.z, lx = x * -f.z + z * f.x, due = a.t < K.rush.tell ? K.rush.tell - a.t + 0.2 : (lz - A.size.front) / K.rush.speed; if (due > 0.42 - late || lz < -1.5) return this.waits !== null && Math.abs(at.f) > 7.5 ? to(-5, at.r) : inp; const room = (s: number) => { const q = toIsle(here, L, v(P.x - f.z * s * 3, 0, P.z + f.x * s * 3)); return Math.min(ISLE.long - Math.abs(q.f), ISLE.wide - Math.abs(q.r)) + (Math.sign(lx) === s ? 0.6 : 0); }, s = room(1) > room(-1) ? 1 : -1; if (Math.abs(lx) > K.rush.half + 0.7) return inp; go(-f.z * s, f.x * s); return due < 0.3 - late ? dodge() : inp; }
    if (a?.kind === 'bound' || this.duel) {
      if (a?.kind === 'bound') { const left = K.bound.crouch + K.bound.air + K.bound.wait + CLIPS.backhandL.hit - a.t; if (!a.hit && left < 0.14 - late && left > -0.05 && hdist(P, this.p) < K.bound.reach + 1) { to(at.f - 3, at.r); return dodge(); } }
      const hot = here.rifts.find(r => riftNow(this.pt, r.at) >= late * 3 && Math.abs(at.f - r.f) < 1.8); const f = hot ? hot.f + (at.f > hot.f ? 2.6 : -2.6) : clamp(at.f, -4, 2); return Math.hypot(at.f - f, at.r * 0.7) > 0.7 ? to(f, 0, false) : inp;
    }
    // No leaping at an island that has not come back yet.
    const next = ISLES[here.k + 1]; if (next && this.leans[next.k].off > 0.08 && at.f > 2 || a?.kind === 'spring') return Math.abs(at.f - 3) > 1 || Math.abs(at.r) > 1.5 ? to(3, 0) : inp;
    if (this.waits !== null && here.k === this.waits) return Math.abs(at.f + 6) > 1 ? to(-6, at.r) : inp;
    const way = u > here.b + 0.5 || at.f > ISLE.long - 4 ? next : here, q = way ? onIsle(way, this.leans[way.k], way === here ? Math.min(at.f + 4.5, ISLE.long + 1) : -ISLE.long + 1.5, 0) : PASSAGE.p, near = !!next && at.f > ISLE.long - 5.5 || at.f < -ISLE.long;
    if (a?.kind === 'lunge' && a.t > 0.3 + late * 2) { want = a.far > 0 ? -3.4 : 3.4; if (a.t > K.slide.tell - 0.02 + late && a.t < K.slide.tell + 0.5 && Math.abs(side - this.lane) < K.slide.half + 0.3) inp.dodge = tap; }
    else if (K.slide.rock - this.rock < K.slide.warn && K.slide.rock - this.rock > 0.15 + late * 2) want = this.aim >= 0 ? this.aim - 3.4 : this.aim + 3.4;
    else { const r = here.rifts.find(r => r.f > at.f - 1 && r.f < at.f + 9); if (r) want = r.r0 + r.r1 > 0 ? -3 : 3; }
    if (near) { want = clamp(side, -3, 3); inp.dodge = false; }
    const dx = q.x - P.x, dz = q.z - P.z, y = here.yaw, k = clamp((want - at.r) * 0.35, -0.75, 0.75), l = Math.hypot(dx, dz) || 1, c = near ? 0 : (dx * Math.cos(y) - dz * Math.sin(y)) / l, d = inp.dodge; go(dx / l + Math.cos(y) * (near ? 0 : k - c), dz / l - Math.sin(y) * (near ? 0 : k - c)); inp.dodge = d; return inp;
  }
  override hash() { return [this.pt, this.phase.length, this.p.x, this.p.z, this.yaw, this.clip.t, this.wear, this.horn, this.fallen, this.down, this.risen, this.lies, this.duel?.hits ?? -1, ...this.leans.flatMap(l => [l.y, l.pitch, l.off]), +this.hornL, this.ride?.step ?? -1, ...this.souls.flatMap(s => [s.p.x, s.p.z])]; }
}
