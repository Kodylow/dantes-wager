import { Kit } from '../kit.ts';
import { at, zone } from '../kit.ts';
import type { EnemyKind, EnemySpawn, Leap, RouteMode, Strikes, Trigger, V3, Wind } from '../../sim/types.ts';
import { dikeTop, FIRST, lieId, LIES, STOLEN, type Ditch } from './layout.ts';

/** Everything one stretch of the level adds to. */
export class Build extends Kit {
  /** Added to every x while one ditch is being built. */
  dx = 0;
  override slab(x: number, top: number, z: number, w: number, d: number, h: number, o: Parameters<Kit['slab']>[6] = {}) { return super.slab(x + this.dx, top, z, w, d, h, o); }
  override go(mode: RouteMode, x: number, y: number, z: number, r?: number) { super.go(mode, x + this.dx, y, z, r); }
  override wait(x: number, y: number, z: number, until: string, r?: number) { super.wait(x + this.dx, y, z, until, r); }
  override prop(kind: string, x: number, y: number, z: number, yaw = 0, s = 1) { super.prop(kind, x + this.dx, y, z, yaw, s); }
  /** Full extent of beds built in pieces, so that the cliffs still close their ends. */
  spans: { c: V3; h: V3 }[] = [];
  triggers: Trigger[] = []; leaps: Leap[] = []; strikes: Strikes[] = []; winds: Wind[] = [];
  /** A block on the critical path: build it and walk onto it. */
  step(x: number, top: number, z: number, w = 3, d = 3, h = 14, skin = 'rock', mode: RouteMode = 'run') { const deep = h > 3; this.slab(x, top, z, w, d, deep ? Math.max(h, top - this.low) : h, { skin, climb: deep }); this.go(mode, x, top, z); }
  /** Floor of the ditch being built. Every stepping stone stands on it and can be climbed, so that a fall costs time and never the way on. */
  low = 0;
  /** A stone that lies under the mist, too deep to be a road, until trigger `on`, then comes up to its place. Fired in groups by `rise`. */
  private sunk: string[] = [];
  sleeper(x: number, top: number, z: number, w = 3, d = 3) { const s = this.slab(x, top - 23, z, w, d, 3, { skin: 'masonry' }); this.sunk.push(this.mover(s, [at(0, 0, 0), at(0, 23, 0)], { id: `sleep${this.movers.length}`, mode: 'once', speed: 14, off: true }).id); }
  /** Raises every stone laid since the last call, once the player is inside the zone (and `after` and `cleared` hold). The route waits for them at p. */
  rise(id: string, p: V3, w: number, d: number, o: Partial<Trigger> = {}, more: Trigger['actions'] = []) {
    this.triggers.push({ id, zone: zone(p.x, p.y + 1.5, p.z, w, 4, d), ...o, actions: [...this.sunk.map(m => ({ do: 'switch', id: m, on: true } as const)), ...more] }, { id: id + '-up', after: id, delay: 1.7, actions: [] }); this.sunk = [];
  }
  /** A tower on the critical path, climbed to its top. */
  up(x: number, top: number, z: number, w: number, d: number, h: number, skin = 'masonry') { this.slab(x, top, z, w, d, h, { climb: true, skin }); this.go('climb', x, top, z); }
  /** A ledge that lies: it bears you for a breath and is gone. Fair until the tenth ditch, where the plain ones lie. The level draws it itself. */
  falseStone(x: number, top: number, z: number, w = 3, d = 3, plain = false, delay = 0.6) {
    LIES.push([x + this.dx, top, z, w, d]); this.lie(x, top, z, w, d, 1.2, { id: lieId(x + this.dx, z), skin: plain ? 'rock' : 'marble', hidden: true, delay }); this.prop(plain ? 'malebolge:lie-plain' : 'malebolge:lie', x, top, z);
  }
  /** A stone the thieves can move: true or false now, and the other after `steal`. Nothing to see but by sense. */
  stolen(x: number, top: number, z: number, real: boolean, climb = false, w = 3, d = 3) {
    const id = `true:${x + this.dx}:${z}`; this.falseStone(x, top, z, w, d, true); if (real) this.solids.at(-1)!.off = true;
    this.slab(x, top, z, w, d, Math.max(14, top - this.low), { id, hidden: true, off: !real, climb }); STOLEN.push([id, x + this.dx, top, z, w, d]);
  }
  /** Actions that make a stolen stone true or false. */
  steal(x: number, z: number, real: boolean) { return [{ do: 'switch', id: `true:${x + this.dx}:${z}`, on: real }, { do: 'switch', id: lieId(x + this.dx, z), on: !real }] as const; }
  foe(id: string, kind: EnemyKind, x: number, y: number, z: number, group: string, o: { dormant?: boolean; patrol?: V3[]; yaw?: number; guise?: EnemySpawn['guise']; breed?: EnemySpawn['breed']; pair?: string } = {}) { this.enemies.push({ id, guise: o.guise, breed: o.breed, pair: o.pair, kind, p: at(x + this.dx, y, z), yaw: o.yaw ?? Math.PI, group, dormant: o.dormant, patrol: o.patrol?.map(q => at(q.x + this.dx, q.y, q.z)) }); }
  /** Checkpoint across the full width of a dike, with the next objective. */
  rest(id: string, x: number, y: number, z: number, text?: string, w = 24, d = 12) { this.triggers.push({ id, zone: zone(x + this.dx, y + 1.5, z, w, 4, d), actions: [{ do: 'checkpoint' }, { do: 'heal' }, ...(text ? [{ do: 'objective', text } as const] : [])] }); }
  hint(id: string, x: number, y: number, z: number, text: string, w = 8, d = 8) { this.triggers.push({ id, zone: zone(x + this.dx, y + 1.5, z, w, 4, d), actions: [{ do: 'hint', text }] }); }
  scene(id: string, x: number, y: number, z: number, w = 8, d = 8, o: Partial<Trigger> = {}) { this.triggers.push({ id: 't-' + id, zone: zone(x + this.dx, y + 1.5, z, w, 4, d), actions: [{ do: 'cutscene', id }], ...o }); }
  /** Ditch bed, plus a climbable rib up the bank you came from, so that nobody who survives a fall is trapped and nobody walks under a set piece. The first ditch has one on the far side too. */
  bed(t: Ditch, ribs: [number, number?] | null) {
    this.low = t.floor;
    this.slab((t.x0 + t.x1) / 2, t.floor, (t.za + t.zb) / 2, t.x1 - t.x0, t.za - t.zb, 3, { skin: 'earth' });
    if (ribs) { this.slab(ribs[0], t.outer, t.za - 0.5, 4, 1, t.outer - t.floor, { climb: true }); if (ribs[1] !== undefined) this.slab(ribs[1], t.inner, t.zb + 0.5, 4, 1, t.inner - t.floor, { climb: true }); }
  }
  dike(n: number, z: number, x0: number, x1: number, cuts: [number, number][] = []) {
    let a = x0; for (const [c, w] of [...cuts].sort((p, q) => p[0] - q[0])) { this.slab((a + c - w / 2) / 2, dikeTop(n), z, c - w / 2 - a, 14, 26); a = c + w / 2; }
    this.slab((a + x1) / 2, dikeTop(n), z, x1 - a, 14, 26);
  }
  /** Parapets along both edges of a dike, so that a blow does not mean the drop. */
  parapet(n: number, x0: number, x1: number, outer = true, inner = true) { const z = FIRST - n * 44 + 7; for (const [on, o] of [[outer, 6.7], [inner, -6.7]] as const) if (on) this.wall((x0 + x1) / 2, dikeTop(n), z + o, x1 - x0, 0.6, 1.1); }
  /** Ruined street along a dike, from x in direction s. Each letter is one idea, and each dike has its own (docs: the ditch ahead decides).
   *  . open ground; w low wall; a arch of lintels; h two houses, roofs above and a lane below; b a tower that is only a ladder from behind;
   *  p a trench crossed on pillar tops (the dike must be cut there); l roofs joined by a fair lie; L the same with the lie plain and the truth fair;
   *  t a watchtower with a brute asleep under it; s three walls, each open at the other end. Returns where it ended. */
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
        this.slab(X(22), y + 2.4, z + 1, 3, 5, 3.4, { skin: 'masonry' }); this.go('run', X(22), y + 2.4, z + 1); this.go('run', X(25.5), y, z);
        if (foes) { this.foe(id + 'a', 'umbra', X(11), y, z + 5, id, { patrol: [at(X(11), y, z + 5), at(X(11), y, z - 5)] }); }
        q = X(27);
      } else if (m === 'a') {
        this.slab(X(3), y + 1, z + 2, 3, 3, 2, { skin: 'masonry' }); this.go('run', X(3), y + 1, z + 2);
        this.slab(X(8.5), y + 2, z - 1, 2.6, 2.6, 3, { skin: 'masonry' }); this.go('run', X(8.5), y + 2, z - 1);
        this.slab(X(14), y + 2.8, z + 1, 2.6, 2.6, 4, { skin: 'masonry' }); this.go('run', X(14), y + 2.8, z + 1); this.go('run', X(18.5), y, z); q = X(19);
      } else if (m === 'b') {
        this.slab(X(4), y + 6.4, z, 0.7, 5, 6.4, { skin: 'marble' }); this.slab(X(5.9), y + 6.4, z, 3, 5, 6.4, { climb: true, skin: 'masonry' });
        this.slab(X(13.6), y + 5.2, z, 1.2, 14, 6, { skin: 'masonry' }); this.slab(X(17.6), y + 2.4, z - 2, 3, 4, 3, { skin: 'masonry' });
        this.go('run', X(3), y, z + 5); this.go('run', X(9.6), y, z + 4); this.go('run', X(9.8), y, z); this.go('climb', X(6), y + 6.4, z); this.go('run', X(13.6), y + 5.2, z); this.go('run', X(17.6), y + 2.4, z - 2); this.go('run', X(22), y, z);
        if (foes) { this.foe(id + 'a', 'umbra', X(25), y, z + 2, id); this.go('fight', X(24.5), y, z); }
        q = X(28);
      } else if (m === 'p') {
        this.slab(X(13), y - 7, z, 24, 14, 2, { skin: 'earth' }); this.slab(X(1.6), y, z, 1, 14, 8, { climb: true }); this.slab(X(24.4), y, z, 1, 14, 8, { climb: true });
        this.go('run', X(1), y, z);
        for (const [d, h, o, w] of [[5, 0.6, 1, 2.2], [10, 1.4, -2, 2], [15, 1.8, 1.5, 2], [20, 0.8, -1, 2.2]]) { this.slab(X(d), y + h, z + o, w, w, h + 8, { climb: true, skin: 'masonry' }); this.go('run', X(d), y + h, z + o); }
        this.go('run', X(26), y, z); q = X(26);
      } else if (m === 'l' || m === 'L') {
        const plain = m === 'L', real = plain ? 'marble' : 'masonry';
        this.go('run', X(1), y, z); this.slab(X(5.5), y + 5.2, z, 6, 8, 6.2, { climb: true, skin: 'masonry' }); this.go('climb', X(5), y + 5.2, z);
        this.falseStone(X(12.6), y + 5, z + 1.5, 3, 3, plain); this.slab(X(12.2), y + 4.4, z - 4, 2.6, 2.6, 5.4, { skin: real }); this.go('run', X(7.4), y + 5.2, z - 2.6); this.go('run', X(12.2), y + 4.4, z - 4);
        this.slab(X(19), y + 4.6, z, 6, 8, 5.6, { climb: true, skin: 'masonry' }); this.go('run', X(19), y + 4.6, z - 1.5);
        this.falseStone(X(26), y + 4.2, z - 2.5, 3, 3, plain); this.slab(X(25.6), y + 2.6, z + 2.6, 2.8, 2.8, 3.6, { skin: real }); this.go('run', X(20.8), y + 4.6, z + 2); this.go('run', X(25.6), y + 2.6, z + 2.6); this.go('run', X(30), y, z);
        if (foes) this.foe(id + 'a', 'umbra', X(13), y, z + 3, id, { patrol: [at(X(13), y, z + 5), at(X(13), y, z - 1)] });
        q = X(32);
      } else if (m === 't') {
        this.go('run', X(1), y, z); this.slab(X(6), y + 9, z, 5, 5, 10, { climb: true, skin: 'masonry' }); this.go('climb', X(6), y + 9, z);
        this.slab(X(13.6), y + 5, z - 2.5, 3.4, 4, 6, { skin: 'masonry' }); this.go('run', X(13.6), y + 5, z - 2.5);
        if (foes) this.foe(id + 'a', 'archer', X(33), y, z + 1, id, { yaw: s > 0 ? Math.PI / 2 : -Math.PI / 2 });
        this.go('run', X(18.6), y, z + 1); q = X(24);
      } else if (m === 's') {
        for (let j = 0; j < 3; j++) { const e = j % 2 ? -1 : 1, d = 3 + j * 7; this.slab(X(d), y + 5.2, z - e * 2, 1, 10, 6.2, { skin: 'masonry' }); this.go('run', X(d - 2), y, z + e * 5); this.go('run', X(d + 2), y, z + e * 5); }
        this.go('run', X(19.5), y, z + 5); q = X(20);
      }
    }
    return q;
  }
}
