import type { EnemySpawn, Leap, Strikes, Trigger, V3, Wind } from '../../sim/types.ts';
import { Kit, at, zone } from '../kit.ts';
/** Everything one level needs while its beats are being laid out. */
export class Plan {
  k = new Kit(); winds: Wind[] = []; leaps: Leap[] = []; strikes: Strikes[] = []; enemies: EnemySpawn[] = []; triggers: Trigger[] = [];
  /** Wind over the gap a->b, blowing from a to b. It reaches `back` metres onto the near ledge and stops at the far one, so the middle of every ledge is shelter. */
  gust(a: V3, b: V3, o: { strength?: number; period?: number; on?: number; phase?: number; back?: number; dir?: V3 } = {}) {
    const l = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, back = o.back ?? 2.5, x = a.x - ux * back, z = a.z - uz * back, side = 1.4;
    this.winds.push({ zone: zone((x + b.x) / 2, (a.y + b.y) / 2 + 3, (z + b.z) / 2, Math.abs(b.x - x) + Math.abs(uz) * side * 2, Math.abs(a.y - b.y) + 14, Math.abs(b.z - z) + Math.abs(ux) * side * 2),
      dir: o.dir ?? at(ux, 0, uz), strength: o.strength ?? 12, period: o.period ?? 4.5, on: o.on ?? 2, phase: o.phase ?? 0 });
  }
  /** Checkpoints stay well inside a ledge, so nobody respawns over a gap. */
  check(id: string, x: number, y: number, z: number, w = 4, d = 4, more: Trigger['actions'] = []) { this.triggers.push({ id, zone: zone(x, y + 1, z, w, 3, d), actions: [{ do: 'checkpoint' }, ...more] }); }
}
/** The storm turns about this axis. The rim, the tower, the river of bodies and the funnel all share it. */
export const AXIS = at(-4, 0, -272);
/** Francesca speaks here, and nothing moves. */
export const SUMMIT = at(-17, 44, -285);
/** Minos, seated on the floor of his hall with his back to the way out. */
export const MINOS = at(-10, -60, -158);
/** The pillar his tail has wound itself around, twice: the second circle. */
export const PILLAR = at(14, -34, -150);
export const COILS = { r: 7.1, per: 16, turns: 2, rise: 0.38, from: 50 * Math.PI / 180, /** Where a coil hangs slack, out of reach: two leaps, and the bracket between the first circle and the second. */ slack: [9, 10, 15, 16, 21, 22] };
/** Where he flings the judged: two shafts down the outside of the coils, as angles about the pillar. */
export const FLUNG = [140, 322];
/** Where coil step `i` stands about the pillar. */
export const coilA = (i: number) => COILS.from + i * 2 * Math.PI / COILS.per;
/** Height of coil step `i`. It dips a little past each slack stretch, so the leap up is fair. */
export const coilY = (i: number) => PILLAR.y + 0.3 + i * COILS.rise - 0.2 * (+(i > 10) + +(i > 22));
/** Where the loose end of his tail goes, from beside the pillar's head to his raised hand. Offsets from where it waits. */
export const TIP_PATH = [at(0, 0, 0), at(-6, -4.4, 5), at(-18, -8.4, 8.4), at(-29.2, -9.8, 3.2)];
/** The plates of his mantle, from Minos's own place: far shoulder, over the nape, to the near side. None is within a leap of the pillar. */
export const PLATES: [number, number, number][] = [[-9, 33.4, 0.8], [-4.6, 34.3, -2.4], [0, 34.7, -4], [4.4, 34.3, -3]];
/** Bands on the arm that sends them down: the way up to his shoulder. */
export const BANDS: [number, number, number, number][] = [[-14.8, 28.4, 18.6, 4.4], [-15.4, 28.6, 13, 4.2], [-16.8, 26.4, 7.6, 4.6]];
