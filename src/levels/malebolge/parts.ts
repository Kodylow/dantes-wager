import { Kit } from '../kit.ts';
import { at, zone } from '../kit.ts';
import type { EnemyKind, EnemySpawn, Leap, RouteMode, Strikes, Trigger, V3 } from '../../sim/types.ts';
import { dikeTop, FIRST, LIES, type Ditch } from './layout.ts';

/** Everything one stretch of the level adds to. */
export class Build extends Kit {
  /** Added to every x while one ditch is being built. */
  dx = 0;
  override slab(x: number, top: number, z: number, w: number, d: number, h: number, o: Parameters<Kit['slab']>[6] = {}) { return super.slab(x + this.dx, top, z, w, d, h, o); }
  override go(mode: RouteMode, x: number, y: number, z: number, r?: number) { super.go(mode, x + this.dx, y, z, r); }
  override prop(kind: string, x: number, y: number, z: number, yaw = 0, s = 1) { super.prop(kind, x + this.dx, y, z, yaw, s); }
  enemies: EnemySpawn[] = []; triggers: Trigger[] = []; leaps: Leap[] = []; strikes: Strikes[] = [];
  /** A block on the critical path: build it and walk onto it. */
  step(x: number, top: number, z: number, w = 3, d = 3, h = 14, skin = 'rock', mode: RouteMode = 'run') { this.slab(x, top, z, w, d, h, { skin }); this.go(mode, x, top, z); }
  /** A tower on the critical path, climbed to its top. */
  up(x: number, top: number, z: number, w: number, d: number, h: number, skin = 'masonry') { this.slab(x, top, z, w, d, h, { climb: true, skin }); this.go('climb', x, top, z); }
  /** A ledge that is not there. Fair until the tenth ditch, where the plain ones lie. */
  lie(x: number, top: number, z: number, w = 3, d = 3, plain = false) { LIES.push([x + this.dx, top, z, w, d]); this.prop(plain ? 'malebolge:lie-plain' : 'malebolge:lie', x, top, z); }
  foe(id: string, kind: EnemyKind, x: number, y: number, z: number, group: string, o: { dormant?: boolean; patrol?: V3[]; yaw?: number } = {}) { this.enemies.push({ id, kind, p: at(x + this.dx, y, z), yaw: o.yaw ?? Math.PI, group, dormant: o.dormant, patrol: o.patrol?.map(q => at(q.x + this.dx, q.y, q.z)) }); }
  /** Checkpoint across the full width of a dike, with the next objective. */
  rest(id: string, x: number, y: number, z: number, text?: string, w = 24, d = 12) { this.triggers.push({ id, zone: zone(x + this.dx, y + 1.5, z, w, 4, d), actions: [{ do: 'checkpoint' }, { do: 'heal' }, ...(text ? [{ do: 'objective', text } as const] : [])] }); }
  hint(id: string, x: number, y: number, z: number, text: string, w = 8, d = 8) { this.triggers.push({ id, zone: zone(x + this.dx, y + 1.5, z, w, 4, d), actions: [{ do: 'hint', text }] }); }
  scene(id: string, x: number, y: number, z: number, w = 8, d = 8, o: Partial<Trigger> = {}) { this.triggers.push({ id: 't-' + id, zone: zone(x + this.dx, y + 1.5, z, w, 4, d), actions: [{ do: 'cutscene', id }], ...o }); }
  /** Ditch bed, plus a climbable rib up each bank so nobody who survives a fall is trapped. */
  bed(t: Ditch, ribs: [number, number] | null) {
    this.slab((t.x0 + t.x1) / 2, t.floor, (t.za + t.zb) / 2, t.x1 - t.x0, t.za - t.zb, 3, { skin: 'earth' });
    if (ribs) { this.slab(ribs[0], t.outer, t.za - 0.5, 4, 1, t.outer - t.floor, { climb: true }); this.slab(ribs[1], t.inner, t.zb + 0.5, 4, 1, t.inner - t.floor, { climb: true }); }
  }
  dike(n: number, z: number, x0: number, x1: number, cuts: [number, number][] = []) {
    let a = x0; for (const [c, w] of [...cuts].sort((p, q) => p[0] - q[0])) { this.slab((a + c - w / 2) / 2, dikeTop(n), z, c - w / 2 - a, 14, 26); a = c + w / 2; }
    this.slab((a + x1) / 2, dikeTop(n), z, x1 - a, 14, 26);
  }
  /** Ruined street along a dike, from x in direction s. Roofs carry the route; lanes run under them on both sides.
   *  Modules: w low wall, h two houses with a gap between their roofs, a an arch of stepping lintels, . open ground. Returns where it ended. */
  street(n: number, x: number, s: 1 | -1, plan: string, foes?: string) {
    const y = dikeTop(n), z = FIRST - n * 44 + 7; let q = x, i = 0;
    const X = (d: number) => q + s * d;
    for (const m of plan) {
      const id = `${foes}${n}${i++}`;
      if (m === '.') { q = X(3); }
      else if (m === 'w') { this.wall(X(2), y, z, 0.7, 14, 0.9 + (i % 3) * 0.1); this.go('run', X(5), y, z); q = X(6); }
      else if (m === 'h') {
        this.go('run', X(1), y, z);
        this.slab(X(5.5), y + 5.4, z + 0.6, 6, 8, 6.4, { climb: true, skin: 'masonry' }); this.go('climb', X(5), y + 5.4, z + 0.6);
        this.slab(X(15), y + 4.8, z - 0.8, 5, 7, 5.8, { climb: true, skin: 'masonry' }); this.go('run', X(15.6), y + 4.8, z - 0.8);
        this.slab(X(21), y + 2.4, z + 1, 3, 5, 3.4, { skin: 'masonry' }); this.go('run', X(21), y + 2.4, z + 1); this.go('run', X(25.5), y, z);
        if (foes) { this.foe(id + 'a', 'umbra', X(11), y, z + 5, id, { patrol: [at(X(11), y, z + 5), at(X(11), y, z - 5)] }); }
        q = X(27);
      } else if (m === 'a') {
        this.slab(X(3), y + 1, z + 2, 3, 3, 2, { skin: 'masonry' }); this.go('run', X(3), y + 1, z + 2);
        this.slab(X(8.5), y + 2, z - 1, 2.6, 2.6, 3, { skin: 'masonry' }); this.go('run', X(8.5), y + 2, z - 1);
        this.slab(X(14), y + 2.8, z + 1, 2.6, 2.6, 4, { skin: 'masonry' }); this.go('run', X(14), y + 2.8, z + 1); this.go('run', X(18.5), y, z); q = X(19);
      }
    }
    return q;
  }
}
