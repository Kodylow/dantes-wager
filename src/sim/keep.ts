import { NEVER } from './elements/ground.ts';
import { POWERS } from './arsenal/powers.ts';
import { WAYS, type WayId } from './ways.ts';
import type { PowerId } from './arsenal/types.ts';
import type { Player, Snap } from './sim.ts';
import type { Level, Verb } from './types.ts';

/** A checkpoint as plain JSON, to be read on another day and perhaps by a newer build. Everything goes by name, never by place in a list, and what the level no longer has is passed over. */
export const KEEP = 1;
export interface Kept {
  v: number; level: string; p: [number, number, number]; yaw: number; clock: number; fired: string[]; seen: string[]; armed: [string, number][]; off: string[]; strikes: [string, number][]; woken: string[]; taken: string[]; objective: string;
  movers: Record<string, [number, number]>; sieges: Record<string, [number, number]>; wells: [number, boolean][]; /** Burning ground: seconds, then for each patch the cells that had caught and when. */ burnt: { now: number; patches: { lit: [number, number][]; front: number[] }[] };
  viewed: string[]; dead: string[]; slain: number; grace: number; weapon: string; /** How far he has come with each weapon. */ forms: Record<string, number>; /** Prayers he has been given. */ prayers: string[]; /** Ways to move that he has won. */ ways: string[]; guardians: Record<string, object>;
}
/** What he has on him wherever he goes. His armour, his gifts and his choices are in the player's book and need no carrying. */
export interface Bears { grace: number; weapon: string; forms: Record<string, number>; prayers: string[]; ways?: string[] }
export interface Rest { viewed: string[]; dead: string[]; slain: number; grace: number; weapon: Weapon; guardians: Record<string, unknown> }
type Weapon = Player['weapon'];
const cm = (n: number) => Math.round(n * 1000) / 1000;
export function pack(level: Level, s: Snap, rest: Rest): Kept {
  const some = (a: ArrayLike<number>, blank: (n: number) => boolean) => { const out: [number, number][] = []; for (let i = 0; i < a.length; i++) if (!blank(a[i]!)) out.push([i, cm(a[i]!)]); return out; };
  return {
    v: KEEP, level: level.id, p: [cm(s.p.x), cm(s.p.y + (s.raised ? 0 : 0.001)), cm(s.p.z)], yaw: cm(s.yaw), clock: cm(s.clock), fired: [...s.fired], seen: [...s.seen], armed: [...s.armed], off: [...s.off], strikes: [...s.strikes], woken: [...s.woken], taken: [...s.taken], objective: s.objective, forms: { ...s.forms }, prayers: [...s.prayers], ways: [...s.ways],
    movers: Object.fromEntries(level.movers.map((m, i) => [m.id, s.movers[i]!])), sieges: Object.fromEntries(level.sieges.map((x, i) => [x.id, s.sieges[i]!])), wells: s.matter.wells.map(w => [cm(w.m), w.lit]),
    burnt: { now: s.ground.now, patches: s.ground.patches.map(q => ({ lit: some(q.lit, n => n >= NEVER), front: q.front })) }, ...rest, guardians: rest.guardians as Record<string, object>,
  };
}
const strings = (x: unknown): string[] => Array.isArray(x) ? x.filter((q): q is string => typeof q === 'string') : [];
const num = (x: unknown, d: number) => typeof x === 'number' && Number.isFinite(x) ? x : d;
const pairs = (x: unknown): [string, number][] => Array.isArray(x) ? x.filter((q): q is [string, number] => Array.isArray(q) && typeof q[0] === 'string' && Number.isFinite(q[1])) : [];
const two = (x: unknown): [number, number] | null => Array.isArray(x) && Number.isFinite(x[0]) && Number.isFinite(x[1]) ? [x[0], x[1]] : null;
/** A save from before a door was made has done what now lies behind it. */
const came = (level: Level, fired: string[]) => { const f = new Set(fired); for (const [id, d] of Object.entries(level.doors ?? {})) if (d.was && f.has(d.was)) f.add(id); return f; };
/** Reads a save against the level as it is now. `base` is the untouched checkpoint the level opens with: whatever the save does not say is taken from there. Null if it is no save of this level. */
export function unpack(x: unknown, level: Level, base: Snap): { snap: Snap; rest: Rest } | null {
  if (!x || typeof x !== 'object') return null; const k = x as Partial<Record<keyof Kept, unknown>>, p = k.p as number[]; if (k.v !== KEEP || k.level !== level.id || !Array.isArray(p) || p.length !== 3 || !p.every(Number.isFinite)) return null;
  const by = (q: unknown) => (q && typeof q === 'object' ? q : {}) as Record<string, unknown>, movers = by(k.movers), sieges = by(k.sieges), has = new Set(level.triggers.map(t => t.id)), wells = Array.isArray(k.wells) ? k.wells : [], burnt = by(k.burnt), patches = Array.isArray(burnt.patches) ? burnt.patches : [];
  // What the level no longer has is dropped.
  const known = [...level.solids, ...level.movers, ...level.hazards, ...level.surfaces, ...level.colds, ...level.gravities ?? [], ...level.streams ?? [], ...level.winds.flatMap(w => w.id ? [{ id: w.id }] : []), ...level.sieges, ...level.chases, ...level.tinder ?? []], names = new Set(known.map(o => o.id));
  const forms = by(k.forms), form = (w: keyof Snap['forms']) => Math.max(base.forms[w], Math.min(3, Math.floor(num(forms[w], 0))));
  const snap: Snap = {
    ...base, raised: true, forms: { blade: form('blade'), spear: form('spear'), chain: form('chain') }, ways: [...new Set([...base.ways, ...strings(k.ways).filter((w): w is WayId => w in WAYS)])], prayers: [...new Set([...base.prayers, ...strings(k.prayers).filter((p): p is PowerId => p in POWERS)])], p: { x: p[0]!, y: p[1]!, z: p[2]! }, yaw: num(k.yaw, base.yaw), clock: num(k.clock, 0), fired: came(level, strings(k.fired)), seen: new Set(strings(k.seen)), armed: new Map(pairs(k.armed).filter(q => has.has(q[0]))), off: new Set(strings(k.off).filter(q => names.has(q))),
    strikes: new Map(pairs(k.strikes)), woken: new Set(strings(k.woken)), taken: new Set(strings(k.taken) as Verb[]), objective: typeof k.objective === 'string' ? k.objective : '',
    movers: level.movers.map((m, i) => two(movers[m.id]) ?? base.movers[i]!), sieges: level.sieges.map((m, i) => two(sieges[m.id]) ?? base.sieges[i]!),
    matter: { ...base.matter, wells: base.matter.wells.map((w, i) => { const q = wells.length === base.matter.wells.length ? wells[i] as unknown[] : null; return Array.isArray(q) ? { m: num(q[0], w.m), lit: q[1] === true } : w; }) },
    ground: patches.length !== base.ground.patches.length ? base.ground : { now: num(burnt.now, 0), patches: base.ground.patches.map((q, i) => { const r = by(patches[i]), lit = q.lit.slice().fill(NEVER); if (Array.isArray(r.lit)) for (const c of r.lit) { const t = two(c); if (t && t[0] >= 0 && t[0] < lit.length) lit[t[0]] = t[1]; } return { lit, wet: q.wet.slice().fill(0), front: Array.isArray(r.front) ? r.front.filter(c => Number.isInteger(c) && c >= 0 && c < lit.length) : [] }; }) },
  };
  const w = k.weapon; return { snap, rest: { viewed: strings(k.viewed), dead: strings(k.dead), slain: num(k.slain, 0), grace: Math.min(100, Math.max(0, num(k.grace, 0))), weapon: (typeof w === 'string' ? w : 'blade') as Weapon, guardians: by(k.guardians) } };
}
