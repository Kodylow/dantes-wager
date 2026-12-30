import type { Gifts } from '../sim/arsenal/keeper.ts';
import type { PowerId, WeaponId } from '../sim/arsenal/types.ts';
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
/** Everything won before he comes to this level. At the bottom, in Dis, he has nothing but what he came with. */
export function carried(id: string): Gifts | undefined {
  id = circle(id); const n = ORDER.indexOf(id); if (n < 0) return undefined; const forms: Partial<Record<WeaponId, number>> = { blade: 1 }; if (id !== 'dis') for (const l of ORDER.slice(0, n)) { const w = WON[l]; if (w) forms[w.weapon] = w.form; }
  const powers = id === 'dis' ? [] : ORDER.slice(0, n).flatMap(l => GIVEN[l] ? [GIVEN[l]!.power] : []); return { weapons: Object.keys(forms) as WeaponId[], forms, ...powers.length ? { powers } : {}, slots: ['rise', ...ORDER.slice(0, id === 'dis' ? 0 : n).flatMap(l => { const w = WON[l], a = w && (Object.keys(NEEDS) as SpecialId[]).find(s => NEEDS[s]!.weapon === w.weapon && NEEDS[s]!.form === w.form); return [...GIVEN[l] ? [GIVEN[l]!.power] : [], ...a ? [a] : []]; })] };
}
/** His armour comes from SETS, the same way: whatever gives it, once. */
const wearing = (id: string): Trigger[] => SETS.flatMap(s => s.at?.level === id ? s.at.after.map((after, i) => ({ id: `set-${s.id}${i || ''}`, after, actions: [{ do: 'wear' as const, set: s.id }] })) : []);
export const winning = (id: string): Trigger[] => { const w = WON[id], g = GIVEN[id]; return [...wearing(id), ...g ? [{ id: `given-${g.power}`, after: g.after, actions: [{ do: 'pray' as const, power: g.power }] }] : [], ...w ? w.when.map((q, i) => ({ id: `won-${w.weapon}${i || ''}`, ...q, actions: [{ do: 'win' as const, weapon: w.weapon, form: w.form }] })) : []]; };
