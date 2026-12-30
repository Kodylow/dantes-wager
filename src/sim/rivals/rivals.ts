/** Men who come back for him, each with what was done to him the last time. docs/RIVALS.md says why it works the way it does.
 *  The rule this file keeps: a man's record changes only by what Dante and that same man do to each other. Nothing here reads one man's record to write another's. */
import { circle } from '../../levels/order.ts';
import type { Blow, Lost, V3 } from '../types.ts';
import type { Enemy, Sim } from '../sim.ts';
import type { CastMove, Element, Nature } from '../arsenal/types.ts';
import type { Hit } from '../combat/moves.ts';
import type { Pain } from '../combat/fight.ts';
import { DT, angDiff, fwd, hdist, turn, yawOf } from '../math.ts';
import { T } from '../tuning.ts';
import { BODIES, formOf, MARKS, movesFor, THROWN } from './forms.ts';
import { born, KINDS, type Brand, type Cut, type Kind, type Rival } from './record.ts';
import { DOGS, NAMES, say, type Why } from './words.ts';

/** Every number of theirs. Metres and seconds. */
export const RIVAL = {
  /** Deaths after which he does not get up. */ ends: 4,
  /** How he comes: how far off he lands, how long he walks before he fights, whom his landing throws down and how wide the many stand from him. */
  enter: { near: 5.5, far: 8.5, walk: 1.9, pace: 1.9, shock: 4.6, room: 3.8, /** Metres to each side of the way between him and Dante that are cleared of the many. */ lane: 1.9 }, room: 2.2,
  /** How far his turn goes before the turns of the many. */ first: 7,
  /** Blows he has foreseen: how many he may name, how often each will fail, and what it costs him to be wrong. */
  read: { most: 2, times: 3, shaken: 55 },
  /** His head out of his hand: how far it goes, how long he looks for it, how fast he gropes. */
  blind: { far: 3.4, secs: 5.5, pace: 2.9, reach: 0.85, up: 3.2, /** Seconds he holds it fast once he has it back. */ firm: 5 },
  /** Upon one leg: seconds between leaps, metres in one, how high. */ hop: { every: 0.85, most: 3.4, arc: 0.7, secs: 0.42 },
  /** Seconds he is kept from striking, by a wall or a cart or the many, before he leaps to where he can; and how near Dante he then lands. */ kept: { secs: 5, near: 2.6, far: 4 },
  /** Seconds it takes him to pluck an arrow out of the air and send it back. */ snatch: 0.7,
  /** The one who owes him his life: how much of it he gives back, how wide the crowd is thrown, how long he stays. */ saves: { hp: 45, shock: 5.5, stay: 2.2 },
  /** Seconds between one being made and the next. */ gap: [16, 34],
} as const;
/** What a level asks for. `first`: seconds before the first comes. `back`: seconds until a man just killed may come again. `most`: how many may be abroad at once. */
export interface RivalSpec { first: number; back: number; most: number; /** Seconds between one of them going and the next coming, whoever he is. With it, none comes while Dante is being let off lightly after dying, nor beside anyone bigger than a man; and no archer comes while another is awake. For levels with a story to tell. */ apart?: number; /** Groups of the level who are to be met alone: with `apart`, none comes while one of them is awake. */ alone?: string[] }
/** What a level of the story asks for: one now and then. */
export const NOW_AND_THEN: RivalSpec = { first: 45, back: 100, most: 2, apart: 60 };
export type RivalPhase = /** Killed in a way he will not forget, or he has killed Dante: he has a name now. */ 'marked' | /** On his way in. */ 'enter' | /** His feet are on the ground. */ 'stand' | 'foresee' | 'turned' | 'unforeseen' | 'deny' | 'blind' | 'found' | /** Has thrown his own head. */ 'sent' | /** Has caught the arrow that killed him. */ 'caught' | 'through' | 'fell' | 'final' | 'spared' | 'saves' | 'leaves' | 'slew';
export interface RivalEvent { t: 'rival'; phase: RivalPhase; rival: string; target: string; /** Ours, never the poem's. */ words?: string; move?: string }
/** A blow he has foreseen, and how many more times he will be right. */
export interface Read { move: string; left: number }
/** One of them in the field. */
export interface Body {
  r: Rival; cut: Cut; brand: Brand | null; moves: Record<string, CastMove>; takes: Nature; element?: Element; reads: Read[]; now: Record<string, number>;
  /** Seconds since his feet touched the ground; negative while he is still in the air. */ t: number; denied: boolean; turned: number; /** He has come to pay a debt, and cannot be fought. */ friend: boolean;
  /** Where his head is when it is not in his hand, and how it flies. */ head: { p: V3; v: V3; t: number } | null; pain: Pain | null; hop: number; told: boolean; passed: number; /** Seconds he has been ready and has not struck. */ kept: number; /** The fire he brought has been put out. */ out: boolean; /** Until he can lose his head again. */ firm: number; /** Health when he came, and the weight of his stance. */ full: number; stance: number; /** Seconds he walks before he fights. */ walk: number; /** He has shown what only he does. */ begun: boolean; /** He sent his head himself, and it has not met anyone yet: the blow it was, and seconds it still rolls. */ sent: { move: string; roll: number } | null; /** The throw it came from, so that one throw is one head. */ threw: Enemy['act']; /** What is left of the moment in which he sends an arrow back. */ snatch: number;
}
export const SLOT_IDS = ['rival-a', 'rival-b'] as const;
/** The place in the field for one of this body. Fiends have a second, for the friend who comes while another is there. */
export const slotOf = (k: Kind, friend = false) => k === 'umbra' ? SLOT_IDS[friend ? 1 : 0] : `rival-${k}`;
const LEVEL = new Set(['left', 'right', 'round']), HARD = new Set(['stagger', 'launch', 'down', 'broken']);
/** Those no bigger than he is. */
const MEN = new Set<string>(['umbra', 'archer', 'hound']), OTHER = new Set<string>(['brute', 'hound', 'archer']);
const LOSE: Record<Cut, Lost[]> = { head: ['head'], armL: ['armL'], armR: ['armR'], leg: ['legL'], half: ['half'], whole: [] };
const cutOf = (l: readonly Lost[]): Cut => l.includes('head') ? 'head' : l.includes('half') ? 'half' : l.includes('armR') ? 'armR' : l.includes('armL') ? 'armL' : l.some(x => x === 'legL' || x === 'legR') ? 'leg' : 'whole';
/** Blows he can foresee. What the ground or a prayer did to him is remembered in his body, not in his eyes. */
const SEEN = new Set(['light1', 'light2', 'light3', 'light4', 'heavy', 'gathered', 'rise', 'wheel', 'drive', 'dash', 'turn', 'plunge', 'riposte', 'sky1', 'sky2', 'sky3', 'smash', 'lash1', 'lash2', 'haul', 'sling', 'pierce1', 'pierce2', 'pelian', 'haft']);

export class Rivals {
  /** Everyone there is a record of, in the order they were made. The game keeps this. */ readonly list: Rival[];
  private s: Sim; private due = new Map<string, number>(); private next = 5; private kills = 0; /** When one was last here. */ private seen = -99;
  constructor(s: Sim, kept: Rival[] = []) { this.s = s; this.list = structuredClone(kept); const o = s.level.rivals; if (o) { let n = 0; for (const r of this.list) if (r.state === 'abroad') this.due.set(r.id, o.first + n++ * o.back); } }
  /** Bodies for them to come back in, asleep until one does. */
  spawns() { const l = this.s.level, here = l.rivals ? KINDS.filter(k => k === 'umbra' || l.enemies.some(e => e.kind === k)) : []; return here.flatMap(k => (k === 'umbra' ? [...SLOT_IDS] : [slotOf(k)]).map(id => ({ id, kind: k, p: { ...l.spawn }, yaw: 0, group: 'rivals', dormant: true, rank: 'elite' as const }))); }
  private slot(id: string) { return this.places.find(e => e.id === id); }
  /** The few bodies kept for them, so that nobody has to look through the whole horde for one. */
  private get places(): readonly Enemy[] { const all = this.s.enemies; if (this.of !== all) { this.of = all; this.mine = all.filter(e => e.spawn.group === 'rivals'); } return this.mine; }
  private of: readonly Enemy[] | null = null; private mine: Enemy[] = [];
  /** The one he is fighting now. */
  get here(): Enemy | null { return this.places.find(e => e.rival && !e.rival.friend && e.state !== 'dead' && e.state !== 'dormant') ?? null; }
  private tell(e: { id: string; p: V3 }, r: Rival, phase: RivalPhase, why?: Why, move?: string) { this.s.emit({ t: 'rival', p: { ...e.p }, phase, rival: r.id, target: e.id, words: why && say(r, why), move }); }

  /** The first of all is the one in the poem, so that one must lose his head: from the third death on, a level cut goes through the neck until it has happened. */
  get neck() { return !!this.s.level.rivals && this.kills > 1 && this.s.time >= this.next && !this.list.some(r => r.kind === 'umbra'); }

  // --- how one is made ----------------------------------------------------------
  /** Dante has just killed someone. Called for every death there is, so it asks the cheap questions first. */
  fell(e: Enemy, move: Blow) {
    const s = this.s, o = s.level.rivals; if (e.rival) { if (!e.rival.friend) this.down(e, e.rival, move); return; }
    if (!o) return; this.kills++; if (OTHER.has(e.spawn.kind)) { this.other(e, move, o); return; } if (s.time < this.next || e.spawn.kind !== 'umbra' || this.list.filter(r => r.state === 'abroad' && r.kind === 'umbra').length >= o.most) return;
    const cut = cutOf(e.lost), brand = this.brandOf(e, move); if (cut === 'whole' && !brand) return;
    // The first of all is the one in the poem. After that, no two alike.
    if (!this.list.some(r => r.kind === 'umbra') ? (cut !== 'head' || brand) && this.kills < 150 : this.list.some(r => r.kind === 'umbra' && r.state === 'abroad' && r.cut === cut && (r.brand === brand || cut !== 'whole'))) return;
    const r = this.make(); r.cut = cut; r.brand = brand; r.deaths = 1; r.last = move; if (SEEN.has(move)) r.past[move] = 3; r.deeds.push({ at: circle(s.level.id), what: 'slew', cut, brand, move }); this.due.set(r.id, s.time + (this.list.length > 1 ? o.back : o.first)); this.tell(e, r, 'marked');
  }
  /** A giant, a dog or an archer. There are few of them, so each that falls to him is remembered, one of a kind at a time. */
  private other(e: Enemy, move: Blow, o: RivalSpec) {
    const s = this.s, kind = e.spawn.kind as Exclude<Kind, 'umbra'>; if (!this.slot(slotOf(kind)) || this.list.some(r => r.kind === kind && r.state === 'abroad')) return; const brand = this.brandOf(e, move), was = cutOf(e.lost), can = BODIES[kind].cuts, had = this.list.filter(r => r.kind === kind).length;
    const cut = can.includes(was) ? was : was === 'armR' && can.includes('armL') ? 'armR' : brand ? 'whole' : can[had % can.length]!; if (cut !== 'whole' && !e.lost.length) e.lost = [...LOSE[cut]];
    const next = this.next, r = this.make(kind); this.next = next; r.cut = cut; r.brand = brand; r.deaths = 1; r.last = move; if (SEEN.has(move)) r.past[move] = 3; r.deeds.push({ at: circle(s.level.id), what: 'slew', cut, brand, move }); this.due.set(r.id, s.time + o.back); this.tell(e, r, 'marked');
  }
  private make(kind: Kind = 'umbra'): Rival {
    const s = this.s, n = this.list.length, dog = kind === 'hound', of = dog ? DOGS.length : NAMES.length, taken = new Set(this.list.filter(r => r.kind === 'hound' === dog).map(r => r.name)); let name = Math.floor(s.rand() * of); while (taken.has(name) && taken.size < of) name = (name + 5) % of;
    const r = born(n, name, Math.floor(s.rand() * 1e6), kind); this.list.push(r); this.next = s.time + RIVAL.gap[0] + s.rand() * (RIVAL.gap[1] - RIVAL.gap[0]); return r;
  }
  private brandOf(e: Enemy, move: Blow): Brand | null { const a = this.s.arsenal.ails.get(e.id); return a?.has('frozen') ? 'ice' : a?.has('burning') || move === 'burn' ? 'fire' : a?.has('soaked') ? 'water' : move === 'slam' && !e.lost.length ? 'earth' : move === 'ledge' ? 'wind' : null; }
  /** He has died again. */
  private down(e: Enemy, B: Body, move: Blow) {
    const s = this.s, r = B.r; r.deaths++; r.last = move; r.brand = this.brandOf(e, move); if (SEEN.has(move)) B.now[move] = (B.now[move] ?? 0) + 2; this.close(B); const end = r.deaths >= RIVAL.ends;
    // The body he came in had closed. This time something else is taken.
    let cut = cutOf(e.lost); if (cut === 'whole' && !r.brand || cut === B.cut || r.kind !== 'umbra' && !BODIES[r.kind].cuts.includes(cut === 'armR' ? 'armL' : cut)) { const had = new Set([B.cut, ...r.deeds.map(d => d.cut)]), left = (r.kind === 'umbra' ? ['head', 'half', 'armL', 'leg', 'armR'] as Cut[] : BODIES[r.kind].cuts).filter(c => !had.has(c)); cut = left.length ? left[Math.floor(s.rand() * left.length)]! : 'whole'; e.lost = [...LOSE[cut]]; }
    r.cut = cut; r.deeds.push({ at: circle(s.level.id), what: end ? 'ended' : 'slew', cut, brand: r.brand, move }); if (end) r.state = 'ended'; else this.due.set(r.id, s.time + s.level.rivals!.back * (0.85 + s.rand() * 0.5)); this.tell(e, r, end ? 'final' : 'fell', end ? 'last' : 'fell');
  }
  /** What he saw in this meeting is now the past. Old habits fade as new ones come. */
  private close(B: Body) { const p = B.r.past; if (Object.keys(B.now).length) for (const k of Object.keys(p)) if (!(p[k] = Math.floor(p[k]! * 0.6))) delete p[k]; for (const [k, n] of Object.entries(B.now)) p[k] = (p[k] ?? 0) + n; B.now = {}; }
  /** Named, and let go. */
  spared(e: Enemy) { const B = e.rival; if (!B) return; this.close(B); B.r.state = 'spared'; B.r.deeds.push({ at: circle(this.s.level.id), what: 'spared' }); this.tell(e, B.r, 'spared'); }
  /** Dante is dead by this hand. */
  slew(by?: string) {
    const s = this.s, o = s.level.rivals, e = s.enemies.find(q => q.id === by); if (!o || !e) return; let r = e.rival?.r; if (!r) { const kind = e.spawn.kind as Kind; if (!KINDS.includes(kind) || !this.slot(slotOf(kind)) || (kind === 'umbra' ? this.list.filter(q => q.state === 'abroad' && q.kind === 'umbra').length > o.most : this.list.some(q => q.kind === kind && q.state === 'abroad'))) return; r = this.make(kind); }
    r.wins++; r.deeds.push({ at: circle(s.level.id), what: 'slain' }); this.due.set(r.id, s.time + o.first); this.tell(e, r, 'slew', 'slew');
  }
  /** After a death everything begins again but them. */
  reset() { for (const e of this.places) { const B = e.rival; if (!B || B.friend) continue; this.close(B); if (B.r.state === 'abroad') this.due.set(B.r.id, Math.max(this.due.get(B.r.id) ?? 0, this.s.time + 9)); } this.next = Math.max(this.next, this.s.time + 4); }

  // --- how he comes ---------------------------------------------------------------
  private body(r: Rival, friend = false): Enemy | null {
    const s = this.s, e = this.slot(slotOf(r.kind, friend)); if (!e || friend && e.rival && e.state !== 'dead' && e.state !== 'dormant') return null; const M = r.brand ? MARKS[r.brand] : null; Object.assign(e, s.freshEnemy(e.spawn)); s.arsenal.ails.delete(e.id); if (r.kind === 'umbra') e.spawn.guise = M?.guise ?? undefined; else { e.hp = BODIES[r.kind].hp; e.poise = BODIES[r.kind].poise; }
    const reads = friend ? [] : Object.entries(r.past).filter(([k]) => SEEN.has(k)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, Math.min(RIVAL.read.most, Math.max(1, r.met))).map(([move]) => ({ move, left: RIVAL.read.times }));
    e.rival = { r, cut: r.cut, brand: r.brand, moves: movesFor(r.cut, r.brand, r.kind), takes: M?.takes ?? {}, element: M?.element, reads, now: {}, t: -1, denied: false, turned: 0, friend, head: null, pain: null, hop: 0, told: false, passed: 0, kept: 0, out: false, firm: 0, full: e.hp, stance: e.poise, walk: r.kind === 'umbra' ? RIVAL.enter.walk : BODIES[r.kind].walk ?? RIVAL.enter.walk, begun: false, sent: null, threw: null, snatch: 0 }; e.seen = 1; return e;
  }
  /** Open ground before him, in sight, with nothing between. */
  private ground(near: number, far: number, r = 0.45): V3 | null {
    const s = this.s, P = s.player.p, W = s.world; for (let i = 0; i < 24; i++) { const a = s.gaze + (s.rand() * 2 - 1) * (0.35 + i * 0.07), d = near + s.rand() * (far - near) * (1 - i / 40), f = fwd(a), x = P.x + f.x * d, z = P.z + f.z * d, g = W.ground(x, z, P.y + T.step, 0.4); if (!g || Math.abs(g.y - P.y) > 0.6 || W.blocked(x, g.y + 0.05, z, r, 1.8) || W.ray({ x: P.x, y: P.y + 1.4, z: P.z }, { x, y: g.y + 1.4, z }) < 1) continue; return { x, y: g.y, z }; } return null;
  }
  /** Someone bigger than a man is up, and has a claim on Dante already. */
  /** Whether someone else is already shooting at him. Two from two sides, with men at his throat, is not a fight he can read. */
  private shotAt() { return this.s.enemies.some(e => e.spawn.kind === 'archer' && e.state !== 'idle' && e.state !== 'dormant' && e.state !== 'dead'); }
  private claimed() { const o = this.s.level.horde; return !!o?.closed && this.s.horde.on && !(o.until && this.s.fired.has(o.until)) || this.s.enemies.some(e => (!MEN.has(e.spawn.kind) || this.s.level.rivals?.alone?.includes(e.spawn.group)) && e.state !== 'idle' && e.state !== 'dormant' && e.state !== 'dead'); }
  private come(r: Rival): boolean {
    const s = this.s, R = RIVAL.enter, off = r.kind === 'umbra' ? null : BODIES[r.kind], to = this.ground(off?.near ?? R.near, off?.far ?? R.far, Math.max(0.45, T.enemy[r.kind].r + 0.1)); if (!to) return false; const e = this.body(r); if (!e) return false; r.met++; const P = s.player.p, back = fwd(yawOf(to.x - P.x, to.z - P.z)), M = s.level.horde?.mouths;
    // Whoever was given to the air comes out of it. The rest come over the wall, or from behind the many.
    let from: V3 = { x: to.x + back.x * 1.5, y: to.y + 13, z: to.z + back.z * 1.5 }, secs = 0.95; if (r.brand !== 'wind') { const m = M?.map(q => q.from).sort((a, b) => hdist(a, to) - hdist(b, to))[0]; if (m) { from = { ...m }; secs = 0.85 + hdist(m, to) * 0.03; } else { const g = s.world.ground(to.x + back.x * 6, to.z + back.z * 6, to.y + 1, 0.3); if (g && Math.abs(g.y - to.y) < 2.5) { from = { x: to.x + back.x * 6, y: g.y, z: to.z + back.z * 6 }; secs = 0.8; } } }
    e.p = { ...from }; e.yaw = yawOf(P.x - from.x, P.z - from.z); e.state = 'vault'; e.t = secs; e.vault = { from: { ...from }, to: { ...to }, arc: from.y > to.y + 6 ? 0.6 : 2.4, secs }; const last = r.deeds[r.deeds.length - 1]?.what; this.tell(e, r, 'enter', last === 'slain' ? 'won' : r.cut === 'whole' && r.brand ? r.brand : r.cut); return true;
  }
  /** Bodies thrown down round a place. */
  private shock(p: V3, r: number, but: Enemy, elite = false) { const s = this.s; for (const o of s.fight.live()) { const d = hdist(o.p, p); if (o === but || o.state === 'held' || o.state === 'vault' || d > r || Math.abs(o.p.y - p.y) > 1.6 || !o.common && !elite) continue; s.fight.smite(o, { dmg: 0, poise: 0, react: 'down', push: 3.4 * (1.2 - d / r) }, fwd(yawOf(o.p.x - p.x, o.p.z - p.z || 0.01))); } }

  /** Nobody is left standing between him and Dante. */
  private part(e: Enemy) {
    const s = this.s, P = s.player.p, dx = P.x - e.p.x, dz = P.z - e.p.z, l = Math.hypot(dx, dz) || 1, x = dx / l, z = dz / l; for (const o of s.fight.live()) { if (!o.common || o.state === 'held' || o.state === 'vault' || o.state === 'down') continue; const ox = o.p.x - e.p.x, oz = o.p.z - e.p.z, on = ox * x + oz * z, off = ox * z - oz * x, side = off < 0 ? -1 : 1; if (on < 0 || on > l || Math.abs(off) > RIVAL.enter.lane) continue; s.fight.smite(o, { dmg: 0, poise: 0, react: 'down', push: 3.2 }, { x: z * side, z: -x * side }); }
  }

  /** Once a tick, after the foes have moved. */
  step() {
    const s = this.s, o = s.level.rivals, P = s.player; if (!o || P.state === 'dead') return; const e = this.here;
    if (e) this.seen = s.time; if (!e) { if (o.apart && (s.time - this.seen < o.apart || s.ease < 1 || this.claimed()) || s.time < 4 || !s.inCombat || P.state === 'finish' || P.state !== 'ground' && P.state !== 'attack' && P.state !== 'guard' && P.state !== 'parry' || s.tick % 15) return; const r = this.list.filter(q => q.state === 'abroad' && this.slot(slotOf(q.kind)) && s.time >= (this.due.get(q.id) ?? 0) && !(o.apart && q.kind === 'archer' && this.shotAt())).sort((a, b) => (this.due.get(a.id) ?? 0) - (this.due.get(b.id) ?? 0))[0]; if (r) this.come(r); return; }
    const B = e.rival!, R = RIVAL.enter; if (B.t < 0) { if (e.state === 'vault') { this.hush(); return; } B.t = 0; this.shock(e.p, R.shock, e); this.part(e); this.tell(e, B.r, 'stand'); }
    B.t += DT; B.hop -= DT; B.firm -= DT; B.snatch -= DT; this.burn(e, B); const walking = B.t < B.walk; if (walking) this.hush(); if (!B.told && B.t > B.walk + 0.2) { B.told = true; if (B.reads.length) this.tell(e, B.r, 'foresee', undefined, B.reads[0]!.move); }
    // The many keep out of his way.
    const room = walking ? R.room : RIVAL.room; for (const q of s.fight.live()) if (q.common && q.state !== 'held' && q.state !== 'vault') { const d = hdist(q.p, e.p); if (d < room && d > 0.01 && Math.abs(q.p.y - e.p.y) < 1.5) { const k = 4.2 * (1 - d / room) * DT; s.fight.nudge(q, (q.p.x - e.p.x) / d * k, (q.p.z - e.p.z) / d * k); } }
    // And out of the way between them, until the first blow.
    if (walking) { const dx = P.p.x - e.p.x, dz = P.p.z - e.p.z, l = Math.hypot(dx, dz) || 1, x = dx / l, z = dz / l; for (const q of s.fight.live()) if (q.common && q.state !== 'held' && q.state !== 'vault') { const ox = q.p.x - e.p.x, oz = q.p.z - e.p.z, on = ox * x + oz * z, off = ox * z - oz * x; if (on > 0 && on < l + 0.5 && Math.abs(off) < R.lane) { const k = (off < 0 ? -1 : 1) * 3.4 * DT; s.fight.nudge(q, z * k, -x * k); } } }
    this.lantern(e, B);
    // First, the thing that nobody else does.
    if (!B.begun && !walking && !B.head && B.r.kind !== 'archer') { // an archer waits his turn like any other, and what he looses is his own already
      const F = formOf(B.r), id = F.moves[F.own] && B.moves[F.own] ? F.own : '', M = B.moves[id], d = hdist(e.p, P.p); if (e.act || B.t > B.walk + 3) B.begun = true; else if (M && (e.state === 'chase' || e.state === 'circle') && d >= M.near && d <= M.far && P.state !== 'finish' && s.world.ray({ ...e.p, y: e.p.y + 1 }, { ...P.p, y: P.p.y + 1 }) >= 1) { B.begun = true; s.fight.start(e, id); } }
    // Nothing keeps him off for long.
    if (walking || B.head || e.state !== 'chase' && e.state !== 'circle') B.kept = 0; /* An archer does not wait to be cut down where he stands. */ else if ((B.kept += e.spawn.kind === 'archer' && hdist(e.p, P.p) < 4 ? DT * 5 : DT) > RIVAL.kept.secs && P.state !== 'finish') { B.kept = 0; const to = this.ground(RIVAL.kept.near + (e.spawn.kind === 'archer' ? 3 : 0), RIVAL.kept.far + (e.spawn.kind === 'archer' ? 4 : 0), Math.max(0.45, T.enemy[e.spawn.kind].r + 0.1)); if (to) { const secs = 0.5 + hdist(e.p, to) * 0.03; e.state = 'vault'; e.t = secs; e.vault = { from: { ...e.p }, to, arc: 2.2, secs }; e.push.x = e.push.z = 0; } }
    if (e.state === 'idle' || hdist(e.p, P.p) > 36) { this.close(B); this.due.set(B.r.id, s.time + 12); this.tell(e, B.r, 'leaves'); e.state = 'dormant'; e.rival = null; }
  }
  /** What he died of goes on, until its contrary ends it. */
  private burn(e: Enemy, B: Body) {
    if (B.out || B.brand !== 'fire' && B.brand !== 'water') return; const a = this.s.arsenal.of(e.id); if (B.brand === 'water') { a.feel('water', 1); return; }
    if (a.amount('soaked') > 0.2 || a.has('frozen')) { B.out = true; B.element = undefined; B.takes = {}; B.moves = movesFor(B.cut, null, B.r.kind); e.act = null; e.poise = 0; this.s.fight.shatter(e); return; } if (a.amount('burning') < 1) a.feel('fire', 1);
  }
  /** Everyone waits to see it. */
  private hush() { this.s.fight.token = Math.max(this.s.fight.token, 0.5); }

  // --- his head -------------------------------------------------------------------
  /** Bowled, or loosed: it goes on before him, and he is left without it. */
  private send(e: Enemy, B: Body) {
    const A = e.act, T1 = A && THROWN[A.id]; if (!A || !T1 || B.head || B.threw === A || A.t < T1.at) return; const P = this.s.player.p, f = fwd(e.yaw), d = Math.max(1.5, hdist(P, e.p)), up = T1.up; B.threw = A; B.sent = { move: A.id, roll: T1.roll };
    B.head = { p: { x: e.p.x + f.x * 0.8, y: e.p.y + T1.from, z: e.p.z + f.z * 0.8 }, v: { x: f.x * T1.speed, y: Math.min(up, 8 * d / T1.speed), z: f.z * T1.speed }, t: 0 }; this.tell(e, B.r, 'sent', B.passed++ ? undefined : 'bowl');
  }
  /** What it does on its way. Whoever stands in it is struck; a white one can be turned, and any blow of his sends it off, as when it lies. */
  private meets(e: Enemy, B: Body, H: NonNullable<Body['head']>) {
    const S = B.sent; if (!S) return; const s = this.s, P = s.player, K = THROWN[S.move]!, h = K.hit; S.roll -= DT; if (H.t > 0.2 && Math.hypot(H.v.x, H.v.z) < 3) { B.sent = null; return; }
    const o = { x: H.p.x - H.v.x * 0.1, y: H.p.y, z: H.p.z - H.v.z * 0.1 }; for (const q of s.fight.live()) if (q.common && q.state !== 'held' && q.state !== 'vault' && q.state !== 'down' && hdist(q.p, H.p) < K.r && Math.abs(q.p.y - H.p.y) < 1.4) s.fight.smite(q, { dmg: 8, poise: 40, react: 'down', push: 2.4 }, fwd(yawOf(H.v.x, H.v.z)));
    if (hdist(H.p, P.p) > K.r + T.radius * 0.5 || H.p.y - P.p.y > 1.7 || P.p.y - H.p.y > 0.55 || P.state === 'dodge' && P.t > T.iFrom && P.t < s.dodgeTo) return; const f = fwd(yawOf(H.v.x, H.v.z)), away = (m: number) => { H.v = { x: f.x * -m, y: 3, z: f.z * -m }; H.p.y += 0.05; B.sent = null; };
    const faces = Math.abs(angDiff(yawOf(o.x - P.p.x, o.z - P.p.z), P.yaw)) < T.block.arc; if (B.moves[S.move]!.tell === 'white' && faces && P.state === 'parry' && P.t <= s.parryWindow) { s.parried(o, 'thrust', e.id); e.poise -= T.parryPoise; away(5); H.v.x *= -1.6; H.v.z *= -1.6; return; }
    if (B.moves[S.move]!.tell === 'white' && faces && P.state === 'guard') { s.bruise(h.dmg * T.block.chip, e.id); s.emit({ t: 'clash', p: { ...P.p }, by: e.id, way: 'thrust' }); away(4); return; }
    s.hurt(h.dmg, o, 'blow', e.id, h, { move: S.move, n: 0 }); away(2.5);
  }
  /** The arrow that killed him last time does not find him again: once. He has it out of the air, and it goes back. */
  catches(e: Enemy) { const B = e.rival; if (!B || B.r.kind !== 'archer' || B.denied || B.r.last !== 'arrow' || e.state === 'broken' || e.state === 'kneel') return false; B.denied = true; B.snatch = RIVAL.snatch; this.tell(e, B.r, 'caught', 'caught', 'arrow'); return true; }
  blind(e: Enemy) { return !!e.rival?.head; }
  /** Whether he sees what is behind him. */
  sees(e: Enemy) { return e.rival?.cut === 'head' && !e.rival.head; }
  private lantern(e: Enemy, B: Body) {
    const s = this.s, C = RIVAL.blind, P = s.player; if (B.cut !== 'head') return; this.send(e, B); const H = B.head;
    if (!H) { if (e.pain && e.pain !== B.pain && B.t > 0.3 && B.firm <= 0 && HARD.has(e.pain.react)) { const f = fwd(yawOf(e.p.x - P.p.x, e.p.z - P.p.z) + (s.rand() - 0.5) * 1.6), v = C.far / 0.62; B.head = { p: { x: e.p.x, y: e.p.y + 1.2, z: e.p.z }, v: { x: f.x * v, y: C.up, z: f.z * v }, t: 0 }; this.tell(e, B.r, 'blind', B.passed++ ? undefined : 'blind'); } B.pain = e.pain; return; }
    H.t += DT; const g = s.world.ground(H.p.x, H.p.z, H.p.y + 0.4, 0.05)?.y ?? e.p.y; if (H.p.y > g + 0.13 || H.v.y > 0) { H.v.y -= 16 * DT; const n = { x: H.p.x + H.v.x * DT, y: H.p.y + 0.3, z: H.p.z + H.v.z * DT }; if (s.world.ray({ ...H.p, y: H.p.y + 0.3 }, n) < 1 || !s.world.ground(n.x, n.z, H.p.y + 0.5, 0.05)) { H.v.x *= -0.4; H.v.z *= -0.4; } else { H.p.x = n.x; H.p.z = n.z; } H.p.y = Math.max(g + 0.13, H.p.y + H.v.y * DT); if (H.p.y <= g + 0.131 && H.v.y < -1.5) { H.v.y *= -0.35; H.v.x *= 0.6; H.v.z *= 0.6; } } else if (B.sent && B.sent.roll > 0) { H.v.y = 0; H.p.x += H.v.x * DT; H.p.z += H.v.z * DT; } else H.v.x = H.v.y = H.v.z = 0;
    this.meets(e, B, H);
    // Any blow of his that passes near sends it further off.
    const A = P.act; if (A && H.t > 0.5 && P.state === 'attack' && P.attackHit && hdist(H.p, P.p) < 1.9 && Math.abs(angDiff(yawOf(H.p.x - P.p.x, H.p.z - P.p.z), P.yaw)) < 1.1) { const f = fwd(P.yaw); H.v = { x: f.x * 6.5, y: C.up, z: f.z * 6.5 }; H.p.y += 0.05; H.t = 0.1; }
    if ((H.t > C.secs || hdist(e.p, H.p) < C.reach && H.t > 0.8) && !['stagger', 'launch', 'down', 'broken', 'kneel', 'held', 'fall'].includes(e.state)) { B.head = null; B.sent = null; B.pain = e.pain; e.act = null; e.state = 'recover'; e.landed = false; e.t = 0.55; B.firm = RIVAL.blind.firm; this.tell(e, B.r, 'found', B.passed === 1 ? 'found' : undefined); }
  }

  // --- what the fight asks ----------------------------------------------------------
  /** Whether he walks as he does, and not as others do. Called where any foe would close in. True when it is done. */
  stray(e: Enemy, d: number, to: number, walk: (yaw: number, sp: number) => string): boolean {
    const s = this.s, B = e.rival!, R = RIVAL; if (B.head) { const H = B.head.p, way = yawOf(H.x - e.p.x, H.z - e.p.z) + Math.sin(B.t * 5) * 0.5; e.state = 'chase'; /* Any other foe has just been turned to face Dante. He cannot see him. */ e.yaw = turn(e.yaw, way, (6.5 + 5) * DT); walk(e.yaw, R.blind.pace); return true; }
    if (B.t < B.walk) { e.state = 'chase'; if (d > 3.2 && B.cut !== 'leg') walk(to, R.enter.pace); return true; }
    const keep = formOf(B.r).keep; if (B.cut !== 'leg') return false; e.state = d < keep + 1.4 ? 'circle' : 'chase'; if (B.hop > 0) return true;
    // Round him or at him, never still.
    const want = keep - 0.6, P = s.player.p, side = (s.rand() < 0.5 ? -1 : 1) * (d < want + 1 ? 0.8 : 0.25), a = yawOf(e.p.x - P.x, e.p.z - P.z) + side, f = fwd(a), l = Math.max(want, d - R.hop.most), to3 = { x: P.x + f.x * l, y: e.p.y, z: P.z + f.z * l }, g = s.world.ground(to3.x, to3.z, e.p.y + 1, 0.3); B.hop = R.hop.every * (0.8 + s.rand() * 0.5);
    if (!g || Math.abs(g.y - e.p.y) > 0.8 || s.world.blocked(to3.x, g.y + 0.05, to3.z, 0.4, 1.7) || s.world.ray({ ...e.p, y: e.p.y + 1 }, { ...to3, y: g.y + 1 }) < 1) return true; to3.y = g.y; e.state = 'vault'; e.t = R.hop.secs; e.vault = { from: { ...e.p }, to: to3, arc: R.hop.arc, secs: R.hop.secs }; e.push.x = e.push.z = 0; return true;
  }
  /** A level stroke through the place where he was cut in two. */
  through(e: Enemy, h: Hit, open: boolean): boolean { const B = e.rival; if (!B || B.cut !== 'half' || open || !LEVEL.has(h.way)) return false; if (B.passed++ % 3 === 0) this.tell(e, B.r, 'through'); return true; }
  /** Whether he has foreseen this blow. He is right only so many times. */
  foresaw(e: Enemy, move: string): boolean { const B = e.rival, q = B?.reads.find(x => x.move === move && x.left > 0); if (!B || !q || B.head || B.t < 0.3) return false; q.left--; B.turned++; this.tell(e, B.r, 'turned', B.turned === 1 ? 'foretold' : undefined, move); return true; }
  /** A blow has bitten him. One that he has never had from Dante, after one that he foresaw, undoes him. */
  bitten(e: Enemy, move: string) { const B = e.rival; if (!B) return; B.now[move] = (B.now[move] ?? 0) + 1; if (B.turned && !(move in B.r.past) && B.now[move] === 1) { B.turned = 0; e.poise -= RIVAL.read.shaken; for (const q of B.reads) q.left = Math.max(0, q.left - 1); this.tell(e, B.r, 'unforeseen', 'unforeseen', move); } }
  /** The way he was finished last time does not work again: once. True when he has broken it. */
  denies(e: Enemy): boolean {
    const s = this.s, B = e.rival, P = s.player; if (!B || B.denied || B.r.last !== 'finish' || B.head) return false; const f = fwd(yawOf(P.p.x - e.p.x, P.p.z - e.p.z)); B.denied = true; e.hp = Math.max(e.hp, B.full * 0.3); e.poise = B.stance * 0.55; e.mercy = 0; e.pain = null; e.yaw = yawOf(f.x, f.z); P.act = null; P.pain = { react: 'stagger', side: 'front', way: 'thrust', t: 0, dur: 0.42 }; s.set('hurt'); P.vel.x = f.x * 8; P.vel.z = f.z * 8; P.still = 7; e.still = 5; e.state = 'recover'; e.t = 0.35; e.landed = true; this.tell(e, B.r, 'deny', 'denied'); return true;
  }

  // --- the one who owes him ------------------------------------------------------------
  /** Dante would die of this. If someone he let go is still in his debt, he does not. */
  saves(): boolean {
    const s = this.s, P = s.player, r = s.level.rivals && this.list.find(q => q.state === 'spared' && this.slot(slotOf(q.kind, true)) && this.here?.id !== slotOf(q.kind, true)); if (!r) return false; const e = this.body(r, true); if (!e) return false; r.state = 'quit'; r.deeds.push({ at: circle(s.level.id), what: 'saved' }); P.hp = RIVAL.saves.hp;
    const f = fwd(s.gaze + 0.9), to = { x: P.p.x + f.x * 1.7, y: P.p.y, z: P.p.z + f.z * 1.7 }, g = s.world.ground(to.x, to.z, P.p.y + T.step, 0.3); if (!g || Math.abs(g.y - P.p.y) > 0.8 || s.world.blocked(to.x, g.y + 0.05, to.z, 0.35, 1.7)) { to.x = P.p.x; to.z = P.p.z; } else to.y = g.y;
    e.p = { x: to.x + f.x * 3, y: to.y + 7, z: to.z + f.z * 3 }; e.yaw = yawOf(f.x, f.z); e.state = 'vault'; e.t = 0.3; e.vault = { from: { ...e.p }, to, arc: 0.2, secs: 0.3 }; s.hitstop = 10; this.tell(e, r, 'saves', 'saves'); return true;
  }
  /** One tick of him. He lands, the crowd goes down, he stands over Dante, and he goes. */
  friend(e: Enemy) {
    const s = this.s, B = e.rival!, V = e.vault; if (V) { e.t -= DT; const u = Math.min(1, 1 - e.t / V.secs!); for (const k of ['x', 'y', 'z'] as const) e.p[k] = V.from[k] + (V.to[k] - V.from[k]) * u; e.p.y += V.arc! * 4 * u * (1 - u); if (e.t > 0) return; e.vault = null; if (B.t < 0) { B.t = 0; e.state = 'chase'; this.shock(e.p, RIVAL.saves.shock, e, true); this.tell(e, B.r, 'stand'); } else { e.state = 'dormant'; e.rival = null; } return; }
    B.t += DT; this.hush(); const P = s.player.p, away = yawOf(e.p.x - P.x, e.p.z - P.z); e.yaw = turn(e.yaw, B.t < 1.2 ? away : away + Math.PI, 4 * DT); if (B.t < RIVAL.saves.stay) return; const f = fwd(away); e.state = 'vault'; e.t = 0.9; e.vault = { from: { ...e.p }, to: { x: e.p.x + f.x * 9, y: e.p.y + 12, z: e.p.z + f.z * 9 }, arc: 1, secs: 0.9 }; this.tell(e, B.r, 'leaves');
  }
}
