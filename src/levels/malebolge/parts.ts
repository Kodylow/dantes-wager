import { Kit } from '../kit.ts';
import { at, zone } from '../kit.ts';
import type { EnemyKind, EnemySpawn, Leap, RouteMode, Strikes, Trigger, V3 } from '../../sim/types.ts';
import { dikeTop, LIES, type Ditch } from './layout.ts';

/** Everything one stretch of the level adds to. */
export class Build extends Kit {
  enemies: EnemySpawn[] = []; triggers: Trigger[] = []; leaps: Leap[] = []; strikes: Strikes[] = [];
  /** A block on the critical path: build it and walk onto it. */
  step(x: number, top: number, z: number, w = 3, d = 3, h = 14, mode: RouteMode = 'run') { this.slab(x, top, z, w, d, h); this.go(mode, x, top, z); }
  /** A tower on the critical path, climbed to its top. */
  up(x: number, top: number, z: number, w: number, d: number, h: number, skin = 'masonry') { this.slab(x, top, z, w, d, h, { climb: true, skin }); this.go('climb', x, top, z); }
  /** A ledge that is not there. */
  lie(x: number, top: number, z: number, w = 3, d = 3) { LIES.push([x, top, z, w, d]); this.prop('malebolge:lie', x, top, z); }
  foe(id: string, kind: EnemyKind, x: number, y: number, z: number, group: string, o: { dormant?: boolean; patrol?: V3[]; yaw?: number } = {}) { this.enemies.push({ id, kind, p: at(x, y, z), yaw: o.yaw ?? Math.PI, group, dormant: o.dormant, patrol: o.patrol }); }
  /** Checkpoint across the full width of a dike, with the next objective. */
  rest(id: string, x: number, y: number, z: number, text?: string, w = 24, d = 12) { this.triggers.push({ id, zone: zone(x, y + 1.5, z, w, 4, d), actions: [{ do: 'checkpoint' }, { do: 'heal' }, ...(text ? [{ do: 'objective', text } as const] : [])] }); }
  hint(id: string, x: number, y: number, z: number, text: string, w = 8, d = 8) { this.triggers.push({ id, zone: zone(x, y + 1.5, z, w, 4, d), actions: [{ do: 'hint', text }] }); }
  scene(id: string, x: number, y: number, z: number, w = 8, d = 8, o: Partial<Trigger> = {}) { this.triggers.push({ id: 't-' + id, zone: zone(x, y + 1.5, z, w, 4, d), actions: [{ do: 'cutscene', id }], ...o }); }
  /** Ditch bed, plus a climbable rib up each bank so nobody who survives a fall is trapped. */
  bed(t: Ditch, ribs: [number, number] | null) {
    this.slab((t.x0 + t.x1) / 2, t.floor, (t.za + t.zb) / 2, t.x1 - t.x0, t.za - t.zb, 3, { skin: 'earth' });
    if (ribs) { this.slab(ribs[0], t.outer, t.za - 0.5, 4, 1, t.outer - t.floor, { climb: true }); this.slab(ribs[1], t.inner, t.zb + 0.5, 4, 1, t.inner - t.floor, { climb: true }); }
  }
  dike(n: number, z: number, x0: number, x1: number) { this.slab((x0 + x1) / 2, dikeTop(n), z, x1 - x0, 14, 26); }
}
