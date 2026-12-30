import type { Gifts } from '../sim/arsenal/keeper.ts';
import type { PowerId, WeaponId } from '../sim/arsenal/types.ts';
import type { WayId } from '../sim/ways.ts';
import type { Trigger } from '../sim/types.ts';
import { NEEDS } from '../sim/warrior/calling.ts';
import type { SpecialId } from '../sim/warrior/specials.ts';
import { SETS } from '../sim/warrior/sets.ts';
import { circle, ORDER } from './order.ts';

/** What he wins, and where: one new thing at a time, and always just before there is somebody to use it on. This table is the only place that says so; `level()` in kit.ts turns it into triggers, and gives every later level all that was won before it.
 *  `when`: any of these will do. The moments are ours; the reasons are the poem's. */
export interface Won { weapon: WeaponId; form: number; when: { after?: string; cleared?: string; delay?: number }[] }
export const WON: Record<string, Won> = {
  /** The five poets make him the sixth of their company (4.102), and his blows begin to rhyme. */
  limbo: { weapon: 'blade', form: 2, when: [{ after: 'limbo.poets' }] },
  /** Achilles, who at the last hour combated with Love (5.66). Whoever never finds his island is handed it when the last of the keepers is down. */
  lust: { weapon: 'spear', form: 1, when: [{ cleared: 'achilles', delay: 0.8 }, { after: 'keepers-gone', delay: 0.8 }] },
  /** Three throats fed: he goes after what he has thrown. `beyond` is the door he comes back by from Cerberus's field. */
  gluttony: { weapon: 'spear', form: 2, when: [{ after: 'beyond', delay: 1 }] },
  /** Fortune turns her sphere (7.96), and the three triangles have a circle about them. */
  avarice: { weapon: 'blade', form: 3, when: [{ after: 'avarice-fortune' }] },
  /** The gate is shut in their faces. What Cerberus was dragged up by (9.99) lies broken before it. */
  styx: { weapon: 'chain', form: 1, when: [{ after: 'styx.refused' }] },
  /** Among the burning tombs it takes fire. */
  heresy: { weapon: 'chain', form: 2, when: [{ after: 'heresy.farinata' }] },
  /** Chiron, who reared Achilles (12.71), knows what that spear can do. */
  violence: { weapon: 'spear', form: 3, when: [{ after: 'violence.chiron' }] },
  /** The devils fish with hooks (22.139-150). Now he has three. */
  malebolge: { weapon: 'chain', form: 3, when: [{ after: 'malebranche.won' }] },
};
/** The four prayers, given one at a time beside the weapons, and each where the poem speaks of it. */
export const GIVEN: Record<string, { power: PowerId; after: string }> = {
  /** Virgil has told him who sent for him (2.97-108), and the first fight is ahead. */
  gate: { power: 'lucia', after: 'gate.neutrals' },
  /** The fire that overcame a hemisphere of darkness (4.69). */
  limbo: { power: 'fire', after: 'limbo.sighs' },
  /** Before Cerberus, whom two fistfuls of earth will quiet (6.26). */
  gluttony: { power: 'bulwark', after: 'gluttony-cerberus' },
  /** The one sent has passed through, fanning the air with his left hand (9.82). */
  styx: { power: 'hand', after: 'styx.messenger' },
};
/** New ways to move, one a circle, and his from then on (docs/WAYS.md). There is always an older way round for whoever does not see it. */
export interface Learnt { way: WayId; after: string; delay?: number }
/** One to a circle; the Styx holds two, as Dante walks through the Avaricious on his way down to it. */
export const LEARNT: Record<string, Learnt[]> = {
  /** Charon will not have him: 'A lighter vessel needs must carry thee' (3.93). */
  gate: [{ way: 'leap', after: 'gate.charon', delay: 1.5 }],
  /** At the top of the castle seven times encompassed with lofty walls (4.107). */
  limbo: [{ way: 'walls', after: 'limbo.summit', delay: 4 }],
  /** The crown of the tower is won, and the storm lies open that drives them hither, thither, downward, upward (5.43). */
  lust: [{ way: 'storm', after: 'brute-out', delay: 2 }],
  /** The feast in the yard is over, under the hail that never stops (6.10); next he hangs from hooks over a man who does not look up. */
  gluttony: [{ way: 'hail', after: 'feast-done', delay: 3 }],
  /** Out of the fen where the wrathful smote each other with head and breast and feet (7.112-113), over their heads. Then what Cerberus still bears the mark of (9.99) goes round his arm, and four rings hang over the thousand. */
  styx: [{ way: 'force', after: 'isletB', delay: 1.5 }, { way: 'chain', after: 'siege1', delay: 3 }],
  /** Out of the loft, and back over two rows of tombs that burn by turns (9.118). */
  heresy: [{ way: 'flame', after: 'loft-out', delay: 2 }],
  /** As his guide went down it with him, out of reach of the Malebranche (23.43-45). */
  malebolge: [{ way: 'slide', after: 'safe2', delay: 3 }],
  /** The giant has set him down on the frozen lake (32.22-24). */
  cocytus: [{ way: 'glass', after: 'down', delay: 4 }],
  // Geryon has set him down, and he has felt how it is done (17.115-117).
  violence: [{ way: 'wheel', after: 'down', delay: 2.5 }],
};
/** Everything won before he comes to this level. At the bottom, in Dis, he has nothing but what he came with. */
export function carried(id: string): Gifts | undefined {
  id = circle(id); const n = ORDER.indexOf(id); if (n < 0) return undefined; const forms: Partial<Record<WeaponId, number>> = { blade: 1 }; if (id !== 'dis') for (const l of ORDER.slice(0, n)) { const w = WON[l]; if (w) forms[w.weapon] = w.form; }
  /* What his own body has learnt goes with him to the bottom. */ const ways = ORDER.slice(0, n).flatMap(l => (LEARNT[l] ?? []).map(q => q.way));
  const powers = id === 'dis' ? [] : ORDER.slice(0, n).flatMap(l => GIVEN[l] ? [GIVEN[l]!.power] : []); return { weapons: Object.keys(forms) as WeaponId[], forms, ...powers.length ? { powers } : {}, ...ways.length ? { ways } : {}, slots: ['rise', ...ORDER.slice(0, id === 'dis' ? 0 : n).flatMap(l => { const w = WON[l], a = w && (Object.keys(NEEDS) as SpecialId[]).find(s => NEEDS[s]!.weapon === w.weapon && NEEDS[s]!.form === w.form); return [...GIVEN[l] ? [GIVEN[l]!.power] : [], ...a ? [a] : []]; })] };
}
/** His armour comes from SETS, the same way: whatever gives it, once. */
const wearing = (id: string): Trigger[] => SETS.flatMap(s => s.at?.level === id ? s.at.after.map((after, i) => ({ id: `set-${s.id}${i || ''}`, after, actions: [{ do: 'wear' as const, set: s.id }] })) : []);
export const winning = (id: string): Trigger[] => { const w = WON[id], g = GIVEN[id], l = LEARNT[id] ?? []; return [...wearing(id), ...l.map(q => ({ id: `learnt-${q.way}`, after: q.after, ...q.delay ? { delay: q.delay } : {}, actions: [{ do: 'way' as const, way: q.way }] })), ...g ? [{ id: `given-${g.power}`, after: g.after, actions: [{ do: 'pray' as const, power: g.power }] }] : [], ...w ? w.when.map((q, i) => ({ id: `won-${w.weapon}${i || ''}`, ...q, actions: [{ do: 'win' as const, weapon: w.weapon, form: w.form }] })) : []]; };
