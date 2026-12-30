import cocytus from './cocytus.ts';
import { LAKE, polar } from './cocytus/plan.ts';
import { SHOAL_ENDS, YARD } from './cocytus/yard.ts';
import type { Level } from '../sim/types.ts';
import { at, zone } from './kit.ts';

/** The fight on the frozen lake by itself, as the slaughter is the court's. Not part of the story order. Open it with ?level=lake. */
const L = LAKE, own = new Set(['mirror', 'mirror1', 'mirror2']);
const level: Level = {
  ...cocytus, id: 'lake', title: 'The Frozen Lake', canto: 'Canto XXXII', spawn: polar(156, 91, L), yaw: -Math.PI / 2, rivals: undefined, gifts: { weapons: ['blade', 'spear', 'chain'], forms: { blade: 3, spear: 3, chain: 3 } }, colds: [], winds: [], strikes: [], leaps: [], movers: cocytus.movers.filter(m => m.id === 'roll'),
  enemies: cocytus.enemies.filter(e => e.group.startsWith('mirror')), horde: { ...cocytus.horde!, until: undefined },
  route: [{ mode: 'run', p: at(YARD.x - 6, L, YARD.z) }, { mode: 'fight', p: at(YARD.x, L, YARD.z) }, { mode: 'interact', p: at(YARD.x, L, YARD.z) }] as Level['route'],
  triggers: [...cocytus.triggers.filter(t => own.has(t.id)).map(t => t.id === 'mirror' ? { ...t, zone: undefined, actions: [{ do: 'checkpoint' as const }, ...t.actions.filter(a => a.do !== 'switch' && a.do !== 'checkpoint')] } : t),
    { id: 'mirrored', after: 'mirror2', slain: SHOAL_ENDS, actions: [{ do: 'objective', text: 'The lake is still' }] }, { id: 'again', after: 'mirrored', zone: zone(YARD.x, L + 1, YARD.z, 60, 4, 60), interact: 'Fight again', actions: [{ do: 'next', level: 'lake' }] }],
};
export default level;
