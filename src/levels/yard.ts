import type { Action, Level, Trigger } from '../sim/types.ts';
import { at, level, zone } from './kit.ts';
import { World } from '../sim/world.ts';
import arena, { court } from './arena.ts';
/**
 * The training yard: the Court of Dis, where every move is learned on men who hit back. One step at a time; each goes on once he has DONE it, not when he has read it. Then all of it at once.
 * Not part of the story order. From the title page, or ?level=yard. See docs/SPECIALS.md.
 */
const k = court();
/** What each step asks. `did`: see `Trigger.did`. `foes`: who is there to do it to, sent again as long as it takes. */
interface Step { id: string; goal: string; say: string; did: string | string[]; times: number; foes: 'pair' | 'three' | 'crowd' | 'giant' | 'far' | 'mixed' }
export const STEPS: readonly Step[] = [
  { id: 'rise', goal: 'Lift three of them', say: '{attack}, and as it bites, {heavy}. He leaves the ground.', did: 'hit:rise', times: 3, foes: 'pair' },
  { id: 'wheel', goal: 'Cut the ring about you', say: '{attack} {attack} {heavy}. All of them at once.', did: 'hit:wheel', times: 3, foes: 'three' },
  { id: 'turn', goal: 'Turn three blows', say: 'A pale ring closes on the blade. {parry} as it shuts, and {attack} into the opening.', did: 'parry', times: 3, foes: 'pair' },
  { id: 'through', goal: 'Go through a red blow', say: 'Red cannot be turned. {dodge} at the last instant and time gives way.', did: ['evade', 'dodge'], times: 2, foes: 'giant' },
  { id: 'end', goal: 'End two of them', say: 'Break his poise, and {attack} once he stands open.', did: 'finish', times: 2, foes: 'pair' },
  { id: 'call', goal: 'Call a special', say: '{ask1}, {ask2}, {ask3}, {ask4}. Each costs a bar of grace. Here it comes back by itself.', did: 'special:call', times: 3, foes: 'crowd' },
  { id: 'answer', goal: 'Answer it three times', say: 'The same key again, at the instant it lands. That is the second blow, and it pays half the bar back, unless it is the one you answered last.', did: 'special:answer', times: 3, foes: 'crowd' },
  { id: 'cast', goal: 'Throw the spear and call it home', say: '{arm} until you hold it. {parry} held, {attack}. The same again brings it back through them.', did: 'spear:called', times: 2, foes: 'far' },
  { id: 'hook', goal: 'Hook two of them', say: '{arm} to the chain. {parry} held, {attack}. He comes to you.', did: 'hooked', times: 2, foes: 'far' },
  { id: 'judge', goal: 'Call down the wrath of God', say: '{judge}. And again, as it falls.', did: 'doom', times: 1, foes: 'crowd' },
  { id: 'all', goal: 'Now all of it', say: 'Choose your four in the pause page. They do not hold back.', did: 'kill', times: 30, foes: 'mixed' },
];
const ring = (n: number, r: number, i: number): [number, number] => { const a = i / n * Math.PI * 2 + 0.3; return [Math.sin(a) * r, Math.cos(a) * r - 0.5]; };
/** On a ring, or as far in as the stones about the court make him stand. */ const court1 = new World(k.solids);
const put = (g: string, i: number, n: number, r: number, rank: 'elite' | 'common') => { let [x, z] = ring(n, r, i); for (let q = r; q > 4 && court1.blocked(x, 0.35, z, 0.45, 1.2); [x, z] = ring(n, q -= 0.4, i)); k.enemy(`${g}${i}`, 'umbra', x, 0, z, g, { dormant: true, rank }); };
for (let i = 0; i < 4; i++) put('pair', i, 4, 8, 'elite');
for (let i = 0; i < 5; i++) put('three', i, 5, 6, 'elite');
for (let i = 0; i < 14; i++) put('crowd', i, 14, 8.6, 'common');
k.enemy('giant0', 'brute', 0, 0, -5.6, 'giant', { dormant: true });
for (let i = 0; i < 6; i++) k.enemy(`far${i}`, 'umbra', (i - 2.5) * 2.4, 0, i % 2 ? -5.4 : 10.5, 'far', { dormant: true, rank: i % 3 ? 'common' : 'elite' });
for (let i = 0; i < 18; i++) put('mixed', i, 18, 9.2, i % 6 ? 'common' : 'elite'); k.enemy('mixed-giant', 'brute', 0, 0, -5.6, 'mixed', { dormant: true });
const MANY: Record<Step['foes'], { size: number; max: number; every: number }> = { pair: { size: 2, max: 2, every: 2.5 }, three: { size: 3, max: 3, every: 2 }, crowd: { size: 6, max: 10, every: 2 }, giant: { size: 1, max: 1, every: 3 }, far: { size: 3, max: 4, every: 3 }, mixed: { size: 6, max: 14, every: 2 } };
for (const s of STEPS) k.siege(`men-${s.id}`, s.foes, 9999, MANY[s.foes]);
const set = (s: Step | Drill): Action[] => [{ do: 'heal' }, { do: 'checkpoint' }, { do: 'objective', text: s.goal }, { do: 'hint', text: s.say }, { do: 'switch', id: `men-${s.id}`, on: true }];
const triggers: Trigger[] = [{ id: 'start', actions: set(STEPS[0]!) }];
STEPS.forEach((s, i) => { const next = STEPS[i + 1]; triggers.push({ id: `did-${s.id}`, after: i ? `did-${STEPS[i - 1]!.id}` : 'start', did: s.did, times: s.times, actions: [{ do: 'switch', id: `men-${s.id}`, on: false }, ...(next ? set(next) : [{ do: 'heal' }, { do: 'objective', text: 'You are ready' }] as Action[])] }); k.wait(0, 0, 1, `did-${s.id}`); });
triggers.push({ id: 'again', zone: zone(0, 1.8, -8.2, 8, 3, 3), after: `did-${STEPS.at(-1)!.id}`, interact: 'Again, from the first', actions: [{ do: 'next', level: 'yard' }] }); k.go('interact', 0, 0.8, -8.4);

const yard = level(k, {
  id: 'yard', place: 'arena', title: 'The Training Yard', canto: '', spawn: at(0, 0, 9), yaw: 0, yard: true, mood: arena.mood, triggers,
  gifts: { powers: ['lucia', 'fire', 'bulwark', 'hand'], slots: ['rise', 'nine', 'mill', 'lucia'], weapons: ['blade', 'spear', 'chain'], forms: { blade: 3, spear: 3, chain: 3 }, grace: 100 },
});
export default yard;

/** Isolated practice keeps the original eleven-step course and its checkpoints intact.
 * The bowman fights alone, so every parry in that lesson sends an arrow back. */
interface Drill extends Omit<Step, 'foes'> { foes: Step['foes'] | 'bow'; only: string[] }
const focus: Record<string, string[]> = {
  rise: ['strike', 'rise'], wheel: ['strike', 'wheel'], turn: ['parry', 'riposte'], through: ['dodge'],
  end: ['break', 'finish'], call: ['special'], answer: ['special', 'answer'], cast: ['cast', 'recall'],
  hook: ['chain'], judge: ['judge'],
};
export const DRILLS: readonly Drill[] = [
  ...STEPS.map(s => ({
    ...s, only: focus[s.id] ?? [],
    // A perfect dodge emits both dodge and evade. Count the press only in the basic drill.
    ...(s.id === 'through' ? { did: 'dodge', goal: 'Dodge twice', say: 'Red blows cannot be turned. Use {dodge} to slip past the giant.' } : {}),
    ...(s.id === 'all' ? { goal: 'Defeat thirty foes' } : {}),
  })),
  { id: 'riposte', goal: 'Land two ripostes', say: 'Tap {parry} as the pale ring closes. Release it and strike {attack} at once. The thrust must land.', did: 'hit:riposte', times: 2, foes: 'pair', only: ['parry', 'riposte'] },
  { id: 'evade', goal: 'Make two perfect dodges', say: 'Wait for the giant’s blow. Use {dodge} toward him just before contact. Only the instant when time stops counts.', did: 'evade', times: 2, foes: 'giant', only: ['perfect'] },
  { id: 'arrow', goal: 'Send three arrows back', say: 'Stand your ground. Tap {parry} as the shaft reaches you, then release between shots.', did: 'parry', times: 3, foes: 'bow', only: ['arrow'] },
  { id: 'drive', goal: 'Land the driving thrust', say: 'With the sword, press {attack} three times. As the third cut lands, press {heavy} to drive through him.', did: 'hit:drive', times: 1, foes: 'pair', only: ['strike', 'drive'] },
];

/** Give one goal its own court. Restrict the slow-motion lessons to this move
 * and its setup so another prompt cannot steal the opening. */
export function trainingYard(id: string): Level {
  const drill = DRILLS.find(s => s.id === id);
  if (!drill) return yard;
  const { foes, only, did, times } = drill, end = 'did-' + id, wave = 'men-' + id;
  const enemies = foes === 'bow' ? [
    { id: 'bow0', kind: 'archer' as const, p: at(0, 0, -4), yaw: Math.PI, group: foes, dormant: true },
  ] : yard.enemies.filter(e => e.group === foes);
  const waveSize = foes === 'bow' || id === 'riposte' || id === 'drive' ? { size: 1, max: 1, every: 2 } : MANY[foes];
  return {
    ...yard, enemies,
    // Start inside the giant's charge range. His standing swipes have a
    // distinct instant of contact, while a charge can connect throughout its run.
    spawn: id === 'evade' ? at(0, 0, -2) : yard.spawn,
    teaches: [{ foes, only }], sieges: [{ id: wave, group: foes, secs: 9999, ...waveSize }],
    route: [{ p: at(0, 0, 1), mode: 'wait', until: end }],
    triggers: [
      { id: 'start', actions: set(drill) },
      { id: end, after: 'start', did, times, actions: [
        { do: 'switch', id: wave, on: false }, { do: 'heal' }, { do: 'objective', text: 'Drill complete' },
        { do: 'hint', text: 'Pause and choose a drill to repeat it or learn another move.' },
      ] },
    ],
  };
}
