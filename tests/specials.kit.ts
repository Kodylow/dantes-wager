import { arena } from '../tools/combat.ts';
import { Sim } from '../src/sim/sim.ts';
import { NO_INPUT, type Input, type SimEvent } from '../src/sim/types.ts';
import type { Gifts } from '../src/sim/arsenal/keeper.ts';
import type { SpecialId } from '../src/sim/warrior/specials.ts';

export type Foe = [id: string, x: number, z: number, kind?: 'elite' | 'brute' | 'common'];
/** Dante, everything won, and these round him, where they are put. They do not strike. */
export function crowdOf(foes: readonly Foe[], slots: SpecialId[], gifts: Gifts = { weapons: ['blade', 'spear', 'chain'], forms: { blade: 3, spear: 3, chain: 3 }, powers: ['lucia', 'fire', 'bulwark', 'hand'], grace: 100 }) {
  const L = arena([...foes.map(f => f[3] === 'brute' ? 'brute' as const : 'umbra' as const), 'umbra']); /* the last stands far off, so that the fight is never over */ L.gifts = gifts; const s = new Sim(L), heard: SimEvent[] = []; for (let i = 0; i < 40; i++) s.step(NO_INPUT); s.known.slay('umbra'); s.known.slay('throng'); s.known.slay('brute'); /* not the first of their sort, which have ends of their own */ s.player.yaw = 0; s.player.ire = 20;
  const P = s.player.p; foes.forEach(([id, x, z, kind], i) => { const e = s.enemies[i]!; Object.assign(e, { id, p: { x: P.x + x, y: P.y, z: P.z + z }, yaw: Math.atan2(x, z), state: 'chase', t: 0, landed: false, last: 99, common: kind === 'common' || kind === undefined }); if (e.common) e.hp = 26; }); { const o = s.enemies.at(-1)!; o.id = 'far'; o.p = { x: P.x + 11, y: P.y, z: P.z + 11 }; o.state = 'idle'; } if (slots.length) s.calling.wear(slots); const start = new Map(s.enemies.map(e => [e.id, e.hp]));
  const powers = new Set<string>(), run = (n: number, i: Partial<Input> = {}) => { for (let k = 0; k < n; k++) { s.fight.token = Math.max(s.fight.token, 1); heard.push(...s.step({ ...NO_INPUT, look: 0, ...i })); for (const o of s.arsenal.live) powers.add(o.power); } };
  return { s, heard, powers, run, foe: (id: string) => s.enemies.find(e => e.id === id)!, said: (id: SpecialId, phase: string) => heard.some(e => e.t === 'special' && e.id === id && e.phase === phase), calls: (id: SpecialId) => heard.filter(e => e.t === 'special' && e.id === id && e.phase === 'call').length,
    /** Health taken, and metres they were moved about: some of them wound nobody. */ harm: () => heard.reduce((n, e) => n + (e.t === 'hit' || e.t === 'kill' ? (e.dmg ?? 0) + 1 : 0), 0), start };
}
