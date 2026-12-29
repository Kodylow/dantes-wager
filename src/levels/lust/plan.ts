import type { EnemySpawn, Leap, Strikes, Trigger, V3, Wind } from '../../sim/types.ts';
import { Kit, at, zone } from '../kit.ts';
/** Everything one level needs while its beats are being laid out. */
export class Plan {
  k = new Kit(); winds: Wind[] = []; leaps: Leap[] = []; strikes: Strikes[] = []; enemies: EnemySpawn[] = []; triggers: Trigger[] = [];
  /** Wind over the gap a->b, reaching `pad` metres past both edges. It always blows from a to b. */
  gust(a: V3, b: V3, o: { strength?: number; period?: number; on?: number; phase?: number; pad?: number; dir?: V3 } = {}) {
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), pad = o.pad ?? 2.5;
    this.winds.push({ zone: zone((a.x + b.x) / 2, (a.y + b.y) / 2 + 3, (a.z + b.z) / 2, Math.abs(dx) + pad * 2, Math.abs(a.y - b.y) + 14, Math.abs(dz) + pad * 2),
      dir: o.dir ?? at(dx / l, 0, dz / l), strength: o.strength ?? 12, period: o.period ?? 4.5, on: o.on ?? 2, phase: o.phase ?? 0 });
  }
  /** Checkpoints stay well inside a ledge, so nobody respawns over a gap. */
  check(id: string, x: number, y: number, z: number, w = 4, d = 4, more: Trigger['actions'] = []) { this.triggers.push({ id, zone: zone(x, y + 1, z, w, 3, d), actions: [{ do: 'checkpoint' }, ...more] }); }
}
/** The storm turns about this axis. The rim, the tower, the river of bodies and the funnel all share it. */
export const AXIS = at(-4, 0, -272);
/** Francesca speaks here, and nothing moves. */
export const SUMMIT = at(-17, 30, -285);
/** Minos, seated on the floor of his hall with his back to the way out. */
export const MINOS = at(-10, -60, -158);
/** The pillar his tail has wound itself around, twice: the second circle. */
export const PILLAR = at(14, -34, -150);
export const COILS = { r: 6.5, per: 16, turns: 2, rise: 0.38, from: 50 * Math.PI / 180 };
/** The stone each solid is made of. The level draws its own merged stone, so `skin` itself is 'none' (see `Solid.hidden` in docs/BUILD.md). */
export const STONE = new Map<string, string>();
