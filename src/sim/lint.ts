import type { Level, V3, Zone } from './types.ts';
import type { GuardianKind } from './guardians/types.ts';
import { make } from './guardians/index.ts';
import { A, ROOMS } from './guardians/cacus/plan.ts';
import { World } from './world.ts';
import { Track } from './movers.ts';
import { v } from './math.ts';

/** Flags a guardian raises besides `awake` and `won`: see docs/GUARDIANS.md. */
const GUARDIAN_FLAGS: Record<GuardianKind, string[]> = { cacus: ['road', 'theft', 'blade', 'haul', 'tip', 'cave', 'sky', 'roof', 'back', 'end', 'after'], cerberus: ['fed1', 'fed2'], minotaur: ['bar1', 'bar2', 'bar3'], malebranche: ['betrayed', 'grappled', 'bank'], geryon: ['mounted'], 'geryon-fall': ['lie', 'seat', 'hang', 'fall', 'skin', 'blind', 'pale', 'walls', 'neck', 'end'], lucifer: ['turned'], emperor: ['mill', 'gales', 'eyes', 'bone', 'healed', 'lift', 'beast', 'jaws', 'wound', 'disarmed', 'descent', 'sphere', 'rise', 'turn'], nimrod: ['rise', 'hunt', 'flay', 'flayedL', 'flayedR', 'heaven', 'pierce', 'babel', 'horn', 'strap', 'ruin'], minos: ['wake', 'court', 'seam', 'judge', 'grade3', 'grade6', 'weigh', 'coils', 'duel', 'gorge'], charon: ['wake', 'deck', 'rise', 'hull', 'stave', 'halves', 'over', 'keel', 'vex', 'raise', 'lower', 'word', 'quiet', 'quake', 'sleep'], worm: ['wake', 'field', 'gulp', 'throat', 'burst', 'chain', 'back', 'earth', 'scoop', 'first', 'leap', 'whirl', 'miss', 'dive', 'ram', 'sinks', 'quiet'], asterion: ['cow', 'maze', 'horns', 'neck', 'fists', 'bout', 'slide', 'taken'] };

/** Mistakes in level data that would otherwise show up as a stuck bot or a silent nothing. Empty means none found. */
export function lint(l: Level): string[] {
  const bad: string[] = [], say = (s: string) => bad.push(`${l.id}: ${s}`), at = (p: V3) => `(${p.x}, ${p.y}, ${p.z})`;
  const things = [...l.solids, ...l.movers, ...l.hazards, ...l.surfaces, ...l.colds, ...l.sieges, ...l.chases, ...l.gravities ?? [], ...l.streams ?? [], ...l.tinder ?? [], ...l.springs ?? [], ...l.water ?? [], ...l.winds.flatMap(w => w.id ? [{ id: w.id }] : [])], ids = new Set<string>();
  for (const o of [...things, ...l.triggers]) { if (ids.has(o.id)) say(`id "${o.id}" is used twice`); ids.add(o.id); }
  const foes = new Set<string>(); for (const e of l.enemies) { if (foes.has(e.id)) say(`enemy id "${e.id}" is used twice`); foes.add(e.id); }
  const switchable = new Set(things.map(o => o.id)), groups = new Set(l.enemies.map(e => e.group)), acts = l.triggers.flatMap(t => t.actions.map(a => ({ t, a })));
  const ends = new Set([...l.triggers, ...l.sieges, ...l.chases].map(o => o.id)); for (const { a } of acts) if (a.do === 'cutscene' || a.do === 'talk') ends.add(a.id); if (l.sent) ends.add(l.sent.id);
  for (const d of Object.keys(l.doors ?? {})) { if (ends.has(d)) say(`door "${d}" has the name of something else`); ends.add(d); }
  for (const g of l.guardians ?? []) for (const f of ['awake', 'won', ...GUARDIAN_FLAGS[g.kind], ...(g.kind === 'geryon' ? Array.from({ length: Math.floor(g.turns) }, (_, i) => `circle${i + 1}`) : [])]) ends.add(`${g.id}.${f}`);
  const sieged = new Set(l.sieges.map(s => s.group)), ok = (...n: number[]) => n.every(Number.isFinite), zoneOk = (z: Zone) => ok(z.c.x, z.c.y, z.c.z) && z.h.x > 0 && z.h.y > 0 && z.h.z > 0;

  for (const s of l.solids) if (!ok(s.c.x, s.c.y, s.c.z, s.yaw) || !(s.h.x > 0 && s.h.y > 0 && s.h.z > 0)) say(`solid "${s.id}" has a bad centre or size`);
  const moved = new Set<string>();
  for (const m of l.movers) {
    if (!l.solids.some(s => s.id === m.solid)) { say(`mover "${m.id}" names unknown solid "${m.solid}"`); return bad; }
    if (moved.has(m.solid)) say(`solid "${m.solid}" has two movers`); moved.add(m.solid);
    if (m.path.length < 2) say(`mover "${m.id}" needs two path points`); if (!(m.speed > 0 && m.speed <= 15)) say(`mover "${m.id}" speed must be above 0 and at most 15`);
    if ((m.phase ?? 0) < 0) say(`mover "${m.id}" has a negative phase`);
  }
  for (const h of l.hazards) { if (!zoneOk(h.zone)) say(`hazard "${h.id}" has a bad zone`); if (!(h.on > 0) || h.phase < 0) say(`hazard "${h.id}" needs on above 0 and phase of 0 or more`); if (h.rest > 0 && h.warn < 0.4) say(`hazard "${h.id}" warns for under 0.4 s`); }
  for (const s of l.surfaces) if (!zoneOk(s.zone)) say(`surface "${s.id}" has a bad zone`);
  for (const c of l.colds) { if (!zoneOk(c.zone) || !(c.secs > 0)) say(`cold "${c.id}" has a bad zone or secs`); if (!c.warm.length && (c.max ?? 1) >= 0.8) say(`cold "${c.id}" takes the leap and offers nowhere warm: give it a warm zone or max below 0.8`); }
  for (const z of l.gravities ?? []) if (!zoneOk(z.zone) || !(z.g >= 0.25 && z.g <= 1)) say(`gravity "${z.id}" needs a zone, and g from 0.25 to 1`);
  for (const w of l.views ?? []) if (!zoneOk(w.zone)) say(`view "${w.id}" has a bad zone`);
  for (const s of l.streams ?? []) if (s.path.length < 2 || !((s.radius ?? 3) > 0.5) || !((s.speed ?? 11) > 0)) say(`stream "${s.id}" needs two path points, a radius and a speed`);
  for (const s of l.sieges) { const g = l.enemies.filter(e => e.group === s.group); if (!g.length || g.some(e => !e.dormant)) say(`siege "${s.id}" needs a group of dormant enemies`); }
  for (const c of l.chases) if (c.path.length < 2 || !(c.speed > 0)) say(`chase "${c.id}" needs two path points and a speed`);
  for (const q of l.perils ?? []) if (q.chase ? !l.chases.some(c => c.id === q.chase) : q.kind !== 'trunk' && q.kind !== 'boulder') say(`peril "${q.id}" belongs to no chase`); // only what falls can fall unprompted
  for (const s of [...l.sieges, ...l.chases]) if (!acts.some(({ a }) => a.do === 'switch' && a.id === s.id && a.on)) say(`nothing switches on "${s.id}"`);

  for (const t of l.triggers) {
    for (const a of [t.after ?? []].flat()) if (!ends.has(a)) say(`trigger "${t.id}" waits for unknown "${a}"`);
    if (t.cleared && !groups.has(t.cleared)) say(`trigger "${t.id}" waits for unknown group "${t.cleared}"`); if (t.cleared && sieged.has(t.cleared)) say(`trigger "${t.id}": a siege group is never cleared, use after`);
    if (t.lie && !t.interact) say(`trigger "${t.id}" is a lie but has no prompt`);
  }
  for (const { t, a } of acts) {
    if (a.do === 'switch' && !switchable.has(a.id)) say(`trigger "${t.id}" switches unknown "${a.id}"`);
    if (a.do === 'spawn' && !groups.has(a.group)) say(`trigger "${t.id}" spawns unknown group "${a.group}"`);
    if (a.do === 'strikes' && !l.strikes.some(s => s.id === a.id)) say(`trigger "${t.id}" names unknown strikes "${a.id}"`);
  }
  if (!acts.some(({ a }) => a.do === 'next' || a.do === 'ending')) say('has no way out: no next or ending action');

  { const ids = new Set<string>(); /* A foe is looked up by his name, so a second of the same name can never be struck down. */ for (const e of l.enemies) { if (ids.has(e.id)) say(`two enemies are called "${e.id}"`); ids.add(e.id); } }
  // The Clasped are two, and Myrrha is three (src/sim/breeds/mad.ts). Nobody else has a `pair`.
  for (const e of l.enemies) { const all = e.breed === 'clasped' ? 2 : e.breed === 'myrrha' ? 3 : 0, n = e.pair ? l.enemies.filter(o => o.breed === e.breed && o.pair === e.pair && o.group === e.group).length : 0; if (n !== all) say(`enemy "${e.id}" ${all ? `is one of ${all} and has ${n ? n - 1 : 'none'} beside it` : 'has a pair, and only the Clasped and Myrrha do'}`); }

  // What a guardian brings with it is ground from the first tick: the ferryman's deck, and there is no other in the river.
  const w = new World([...l.solids.map(s => s.off ? { ...s, off: false } : s), ...(l.guardians ?? []).flatMap(g => make(g).solids)]), stands = (p: V3, slack: number) => { const g = w.ground(p.x, p.z, p.y + 0.3); return !!g && p.y - g.y < slack; };
  if (!stands(l.spawn, 3)) say(`spawn ${at(l.spawn)} is not over ground`);
  // Cacus opens a cave under his dike, and whatever the level had there would stand in it.
  for (const g of l.guardians ?? []) if (g.kind === 'cacus') {
    const c = Math.cos(g.yaw), s = Math.sin(g.yaw); if (l.killY > g.p.y - A.cave.deep - 4) say(`killY ${l.killY} is over the floor of the cave of "${g.id}" (${g.p.y - A.cave.deep}), or too near it`);
    for (const o of l.solids) { const x = o.c.x - g.p.x, z = o.c.z - g.p.z, q = v(x * c - z * s, o.c.y - g.p.y, x * s + z * c), a = o.yaw - g.yaw, ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a)), hx = o.h.x * ca + o.h.z * sa, hz = o.h.x * sa + o.h.z * ca; if (ROOMS.some(r => Math.abs(q.x - r.c.x) < r.h.x + hx - 0.02 && Math.abs(q.y - r.c.y) < r.h.y + o.h.y - 0.02 && Math.abs(q.z - r.c.z) < r.h.z + hz - 0.02)) say(`solid "${o.id}" stands in the road or the cave of "${g.id}"`); }
  }
  for (const [id, d] of Object.entries(l.doors ?? {})) { if (!stands(d.p, 0.3) || w.blocked(d.p.x, d.p.y + 0.35, d.p.z, 0.3, 1.2)) say(`door "${id}" ${at(d.p)} is not on free ground`); if (!(d.i > 0 && d.i < l.route.length)) say(`door "${id}" stands at no point of the route`); }
  // A sleeping enemy may be placed where a boat or lift will carry its deck.
  const decks = l.movers.map(m => { const s = l.solids.find(o => o.id === m.solid); return s && { s, t: new Track(m, s) }; }).filter(x => !!x);
  const aboard = (p: V3) => decks.some(({ s, t }) => { for (let k = 0; k < 3600; k++) { const c = t.at(k / 4); if (Math.abs(c.x - p.x) < Math.hypot(s.h.x, s.h.z) && Math.abs(c.z - p.z) < Math.hypot(s.h.x, s.h.z) && Math.abs(c.y + s.h.y - p.y) < 0.3) return true; } return false; });
  for (const e of l.enemies) if (!stands(e.p, 0.3) && !(e.dormant && aboard(e.p))) say(`enemy "${e.id}" ${at(e.p)} is not standing on anything`); else if (w.blocked(e.p.x, e.p.y + 0.35, e.p.z, 0.3, 1.2)) say(`enemy "${e.id}" ${at(e.p)} is inside a solid`);
  for (const p of l.leaps) if (!stands(p.to, 1)) say(`leap lands at ${at(p.to)}, where there is no ground`);
  if (!l.route.length) say('has no route');
  l.route.forEach((r, i) => {
    if (r.mode === 'ride' && !moved.has(r.on ?? '')) say(`route ${i} rides "${r.on}", which does not move`);
    if (r.mode === 'wait' && !ends.has(r.until ?? '')) say(`route ${i} waits for unknown "${r.until}"`);
    if (r.mode === 'fly' && !l.streams?.length) say(`route ${i} flies, but there is no stream`);
    if (r.mode !== 'ride' && r.mode !== 'fly' && !stands(r.p, 0.8) && !aboard(r.p)) say(`route ${i} (${r.mode}) ${at(r.p)} is not on ground: use the height of the floor`);
  });
  return bad;
}
