import { circle } from '../../levels/order.ts';
import type { Sim } from '../../sim/sim.ts';
import type { GuardianKind } from '../../sim/guardians/types.ts';

/** What should be playing, read from the story so far. Pure, and looked up afresh every frame, so that dying, reloading or skipping always lands on the right music. */
export interface Want { /** A key of SCORES. */ score: string; /** Least intensity: a chase is a chase even with nobody near. */ floor: number; /** How much of the place itself is heard: wind, fire, far voices. */ air: number; /** dB the music gives up, so that something can be listened for. */ quiet: number }
/** From the moment `from` has happened until `until` has. Both are ids of triggers, scenes or guardian flags. Later entries win. */
interface Passage { from: string; until?: string; score?: string; floor?: number; air?: number }

const STORY: Record<string, Passage[]> = {
  wood: [{ from: 'wood.lion', until: 'cp-rest', floor: 0.7 }, { from: 'wood.wolf', until: 'virgil', score: 'wolf', floor: 0.9 }, { from: 'wood.virgil', air: 0.5 }],
  gate: [{ from: 'enter', until: 'west', score: 'banner', floor: 0.55 }, { from: 'ride', until: 'shore', score: 'banner', floor: 0.75 }, { from: 'aboard', until: 'answer', score: 'charon', floor: 0.6 }],
  // Seven walls, and each adds a voice. Then the summit takes them away again.
  limbo: [{ from: 'g1', floor: 0.12 }, { from: 'c2', floor: 0.2 }, { from: 'c3', floor: 0.27 }, { from: 'c4', floor: 0.34 }, { from: 'c5', floor: 0.42 }, { from: 'c6', floor: 0.52 }, { from: 'limbo.summit', floor: 0, air: 0.6 }],
  lust: [{ from: 'hush', until: 'cp-land', score: 'lull', air: 0.05 }],
  gluttony: [{ from: 'gluttony-wakes-no-more', until: 'trumpet', air: 0.3 }],
  avarice: [{ from: 'avarice-plutus', until: 'avarice-plutus-falls', score: 'plutus', floor: 0.75 }, { from: 'cp11', until: 'clash', floor: 0.7 }],
  styx: [{ from: 'aboard', until: 'quay', score: 'phlegyas', floor: 0.65 }, { from: 'styx.refused', until: 'styx.furies', score: 'siege', floor: 0.75 }, { from: 'styx.furies', until: 'eyes', score: 'furies', floor: 0.95 }, { from: 'eyes', air: 0.1 }],
  heresy: [{ from: 'court', until: 'heresy.farinata', air: 0.3 }, { from: 'heresy.farinata', until: 'stand', score: 'pride', floor: 0.55 }, { from: 'closing', until: 'bank', floor: 0.8 }],
  violence: [{ from: 'violence.minotaur', until: 'foot', score: 'minotaur', floor: 0.8 }, { from: 'violence.pier', until: 'confine', air: 0.7 }, { from: 'violence.cord', until: 'violence.mount', air: 0.4 }, { from: 'violence.mount', until: 'violence.landed', score: 'geryon', floor: 0.35 }],
  malebolge: [{ from: 'malebolge-malacoda', until: 'hunt', score: 'escort', floor: 0.3 }, { from: 'hunt', until: 'malebolge-rim', score: 'malebranche', floor: 0.92 }],
  cocytus: [{ from: 'cocytus-nimrod', until: 'cocytus-antaeus', score: 'giants', floor: 0.4 }, { from: 'cocytus-ugolino', air: 0.5 }],
};
/** A guardian brings his music wherever he is put. Least intensity, awake. */
/** Geryon's fight in five parts. The kind tune carries him down; when he rolls over it falls with him, a step with every line; and while the blind one listens there is next to nothing, for the player has to listen too. */
export interface Falls { phase: string; ride: { id: string; step: number } | null }
export function falling(g: Falls): [string, number] {
  const R = g.ride; if (R?.id === 'seat') return ['geryon', 0.3]; if (R?.id === 'end') return R.step < 3 ? ['hundred', 1] : ['geryon', R.step < 5 ? 0.15 : 0.45]; if (R) return ['hundred', 1];
  return g.phase === 'hang' ? ['hundred', 0.75] : g.phase === 'fall' ? ['hundred', 0.9] : g.phase === 'blind' ? ['geryon', 0.12] : g.phase === 'walls' || g.phase === 'neck' ? ['hundred', 1] : ['geryon', 0.2];
}
const GUARD: Partial<Record<GuardianKind, [string, number]>> = { cerberus: ['cerberus', 0.7], minotaur: ['minotaur', 0.75], malebranche: ['escort', 0.3], geryon: ['geryon', 0.35], nimrod: ['nimrod', 0.75], asterion: ['minotaur', 0.75], minos: ['minos', 0.75], charon: ['charon', 0.75], worm: ['cerberus', 0.8], 'geryon-fall': ['geryon', 0.3], cacus: ['cacus', 0.8] };
/** Minos' fight. In his first sentence the light goes, and the music with it, so that the tail can be heard. While he smells what Dante has done, nothing sounds at all. */
export function judge(g: { phase: string; sin: string | null; hall: number; ride: { id: string; step: number } | null }): [score: string, floor: number] {
  const R = g.ride; if (R?.id === 'gorge') return R.step < 5 ? ['minos', 1] : R.step < 9 ? ['verdict', 1] : ['level', 0]; if (R?.id === 'weigh') return R.step === 2 ? ['minos', 0] : ['verdict', 0.9]; if (R?.id === 'seam') return ['minos', 1];
  switch (g.phase) { case 'sleep': case 'wake': return ['minos', 0.2]; case 'court': return ['minos', 0.8]; case 'judge': return g.sin === 'dark' ? ['level', 0] : ['verdict', g.sin ? 0.95 : 0.7]; case 'coils': return ['verdict', 1]; case 'duel': return ['minos', 1]; default: return ['level', 0]; }
}
/** Charon's fight. The oar beats the time, and he is on every beat of it; when he breaks his ship the reckoning is another. From the moment Dante puts up his sword there is no music, only Virgil. */
export function ferry(g: { phase: string; ride: { id: string; step: number } | null }): [score: string, floor: number] {
  const R = g.ride; if (R?.id === 'vex') return ['level', 0]; if (R?.id === 'stave') return ['charon', 1]; if (R?.id === 'over') return ['verdict', 1];
  switch (g.phase) { case 'sleep': case 'wake': return ['charon', 0.25]; case 'deck': return ['charon', 0.75]; case 'rise': return ['charon', 0.3]; case 'hull': return ['charon', 0.95]; case 'halves': case 'keel': return ['verdict', 1]; default: return ['level', 0]; }
}
/** Cerberus. Three entries of one subject while he hunts; under his skin nothing but his heart and his own tune gone deep; a climb that will not wait; and from the moment he has earth in the last mouth, only rain. */
export function dog(g: { phase: string; ride: { id: string; step: number } | null }): [score: string, floor: number] {
  const R = g.ride; if (R?.id === 'gulp') return ['cerberus', R.step < 2 ? 1 : 0]; if (R?.id === 'burst') return R.step < 1 ? ['verdict', 0.6] : ['verdict', 1]; if (R?.id === 'earth') return R.step < 2 ? ['cerberus', 0.35] : R.step < 7 ? ['verdict', 1] : ['level', 0];
  switch (g.phase) { case 'sleep': return ['level', 0]; case 'wake': return ['cerberus', 0.2]; case 'field': return ['cerberus', 0.8]; case 'throat': return ['cerberus', 0.5]; case 'stand': case 'chain': return ['verdict', 1]; case 'back': return ['cerberus', 1]; default: return ['level', 0]; }
}
/** Nimrod's fight in five parts. He rises to almost nothing; he hunts; he makes war on heaven; the tower climbs and the tune climbs with it; and on the crown the music holds its breath whenever he draws his. */
interface Part { phase: string; hornState: string; ride: { id: string; step: number } | null }
function hunter(g: Part): [string, number] {
  const R = g.ride; if (R?.id === 'ruin') return R.step < 2 ? ['babel', 0.9] : R.step < 3 ? ['babel', 0] : R.step < 5 ? ['babel', 1] : ['level', 0];
  if (g.phase === 'rise' || g.phase === 'sleep') return ['nimrod', 0.1]; if (g.phase === 'hunt') return ['nimrod', R ? 0.95 : 0.75]; if (g.phase === 'heaven') return ['nimrod', 0.95];
  return ['babel', g.phase === 'horn' ? g.hornState === 'breathe' || g.hornState === 'blow' ? 0.3 : 0.9 : 1];
}
/** The Minotaur's fight in five parts. In the Labyrinth the music is on his side: while stone hides him and he goes softly it stops, so that he can be listened for, and it comes back when he does. */
interface Bull { phase: string; risen: number; cow: { burst: number }; ride: { id: string; step: number } | null; heard: { what: string; hidden: boolean } }
export function bull(g: Bull): [score: string, floor: number, air: number] {
  const R = g.ride; if (R?.id === 'neck') return ['minotaur', 1, 1]; if (R?.id === 'taken') return R.step < 2 ? ['downfall', 1, 1] : ['level', 0, 0.4]; if (R?.id === 'bout') return R.step < 4 ? ['fists', 0.95, 0.5] : ['level', 0, 0.2];
  switch (g.phase) {
    case 'sleep': return ['minotaur', 0, 0.5]; case 'cow': return g.cow.burst < 0.2 ? ['minotaur', 0.05, 0.4] : ['minotaur', 0.8, 1];
    case 'maze': return g.risen < 1 ? ['labyrinth', 0.85, 1] : g.heard.what !== 'breath' ? ['labyrinth', 1, 0.8] : g.heard.hidden ? ['labyrinth', 0.04, 0.35] : ['labyrinth', 0.7, 0.7];
    case 'horns': return ['minotaur', 0.95, 1]; case 'fists': return ['fists', 0.8, 0.6]; case 'slide': return ['downfall', 1, 1]; default: return ['level', 0, 1];
  }
}
/** Cacus: the gallop; the same with Dante's own steel in it; the cave, where it all but stops so that he can be heard; and the ride. Then the count, which needs no music, and after it none. */
interface Thief { phase: string; tip: number; ride: { id: string; step: number } | null; act: { kind: string } | null }
export function thief(g: Thief): [score: string, floor: number, air: number] {
  const R = g.ride; if (R) switch (R.id) { case 'theft': return ['cacus', R.step < 4 ? 0.8 : 0.1, R.step < 4 ? 1 : 0.4]; case 'haul': case 'tip': return ['cacus', 1, 1]; case 'sky': return ['gallop', R.step ? 0.7 : 0.2, 1]; case 'back': return ['gallop', 1, 1]; case 'end': return R.step < 5 ? ['gallop', 1, 1] : ['level', 0, 0.3]; default: return ['level', 0, 0.15]; }
  switch (g.phase) { case 'road': return ['cacus', 0.8, 1]; case 'blade': return ['cacus', 0.95, 1]; case 'cave': return g.act && g.act.kind !== 'lurk' ? ['lair', 0.8, 0.8] : ['lair', 0.06, 0.35]; case 'roof': return ['gallop', 0.9, 1]; default: return ['level', 0, 0.5]; }
}
/** Scores a level may turn to, so their instruments can be built while it is still quiet. */
export const scoresOf = (id: string, kinds: GuardianKind[] = []) => [...new Set([...(STORY[id] ?? []).flatMap(p => p.score ?? []), ...kinds.flatMap(k => k === 'malebranche' ? ['escort', 'malebranche'] : k === 'nimrod' ? ['nimrod', 'babel'] : k === 'minos' ? ['minos', 'verdict'] : k === 'charon' ? ['charon', 'verdict'] : k === 'worm' ? ['cerberus', 'verdict'] : k === 'geryon-fall' ? ['geryon', 'hundred'] : k === 'asterion' ? ['minotaur', 'labyrinth', 'fists', 'downfall'] : k === 'cacus' ? ['cacus', 'lair', 'gallop'] : GUARD[k]?.[0] ?? []), ...(id === 'dis' ? ['ascend'] : [])])];
/** Every id the music listens for, for checking against the levels. */
export const heard = (id: string) => [...new Set((STORY[id] ?? []).flatMap(p => p.until ? [p.from, p.until] : [p.from]))];
/** Each passage that has an end: what starts it, and what stops it. */
export const ends = (id: string) => (STORY[id] ?? []).flatMap(p => p.until ? [[p.from, p.until] as const] : []);

export function direct(s: Sim): Want {
  const id = circle(s.level.id), has = (x: string) => s.fired.has(x) || s.seenScenes.has(x), w: Want = { score: id, floor: 0, air: 1, quiet: 0 };
  for (const p of STORY[id] ?? []) if (has(p.from) && !(p.until && has(p.until))) { w.score = p.score ?? w.score; w.floor = p.floor ?? w.floor; w.air = p.air ?? w.air; }
  const g = s.guardians.active, k = g && GUARD[g.spec.kind]; if (g && k) { [w.score, w.floor] = k; if (g.spec.kind === 'malebranche' && has(`${g.spec.id}.betrayed`)) { w.score = 'malebranche'; w.floor = 0.92; } if (g.spec.kind === 'cerberus' && has(`${g.spec.id}.fed2`)) w.floor = 0.92; if (g.spec.kind === 'asterion') { const [n, f, a] = bull(g as unknown as Bull); w.score = n === 'level' ? id : n; w.floor = f; w.air = a; if (f < 0.1) w.quiet = 13; } if (g.spec.kind === 'cacus') { const [n, f, a] = thief(g as unknown as Thief); w.score = n === 'level' ? id : n; w.floor = f; w.air = a; if (f < 0.1) w.quiet = 13; } if (g.spec.kind === 'minos') { const [n, f] = judge(g as unknown as Parameters<typeof judge>[0]); w.score = n === 'level' ? id : n; w.floor = f; if (f < 0.1) w.quiet = 4; } if (g.spec.kind === 'charon') { const [n, f] = ferry(g as unknown as Parameters<typeof ferry>[0]); w.score = n === 'level' ? id : n; w.floor = f; if (f < 0.1) w.quiet = 20; } if (g.spec.kind === 'worm') { const [n, f] = dog(g as unknown as Parameters<typeof dog>[0]); w.score = n === 'level' ? id : n; w.floor = f; if (f < 0.1) w.quiet = 20; } if (g.spec.kind === 'geryon-fall') [w.score, w.floor] = falling(g as unknown as Falls); if (g.spec.kind === 'nimrod') { const [n, f] = hunter(g as unknown as Part); w.score = n === 'level' ? id : n; w.floor = f; } }
  // "Turned round his head where he had had his legs" (34.79): from that moment the tune is upside down too, and it gathers as you climb.
  for (const l of s.guardians.all) if (l.spec.kind === 'lucifer' && (l as unknown as { turned: boolean }).turned) { const top = s.level.route.at(-1)?.p.y ?? 0, y0 = l.spec.turn.world ? l.spec.turn.zone.c.y : l.spec.turn.to.y, u = top > y0 + 1 ? (s.player.p.y - y0) / (top - y0) : 0; w.score = 'ascend'; w.floor = 0.92 * Math.min(1, Math.max(0, u)) ** 1.2; w.air = 0.6; }
  return w;
}
