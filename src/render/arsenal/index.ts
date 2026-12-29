import { Vector3, type Object3D, type Scene } from 'three/webgpu';
import type { Enemy, Sim } from '../../sim/sim.ts';
import type { Hit } from '../../sim/combat/moves.ts';
import type { V3 } from '../../sim/types.ts';
import { ARMS, FOES } from '../../sim/arsenal/index.ts';
import { heroMove } from '../../sim/combat/moves.ts';
import { CORD, Lash, SCOURGE } from './lash.ts';
import { spear, SPEAR } from './spear.ts';
import { kindle, type Burning } from './ember.ts';
import type { Crack } from './strand.ts';
import { Herald } from './herald.ts';
import { Cherub } from './cherub.ts';

/** The one hit of a lash's move as a throw of the rope. */
const crackOf = (h: Hit): Crack => ({ way: h.way, at: (h.from + h.to) / 2, reach: h.reach, pulls: h.push < 0 && h.way !== 'round' });
const cracks = new Map<Hit, Crack>(), crack = (h: Hit) => { let c = cracks.get(h); if (!c) cracks.set(h, c = crackOf(h)); return c; };
interface Said { bone: Object3D; base: number; tip: number }
/** A hand, and the sword the body was made with. */
interface Fist { root: Object3D; grip: Object3D; sword: Said }
const fistOf = (root: Object3D): Fist | null => { const grip = root.getObjectByName('RightGrip'), sword = root.userData.blade as Said | undefined; return grip && sword ? { root, grip, sword } : null; };
const at = new Vector3(), HAND: V3 = { x: 0, y: 0, z: 0 };

/** Puts the other weapons in the hands that carry them, and fire in the bodies that are made of it. It only reads the sim, and touches bodies from outside: it hides the sword they were made with and hangs its own thing on the same grip. */
export class Arms {
  private scene: Scene; private hero: Fist | null = null; private worn = 'blade'; private herald: Herald | null = null; private cherubs = new Map<string, Cherub>(); private spear = spear(); private cord: Lash | null = null;
  private foes = new Map<string, { fist: Fist | null; lash: Lash | null; fire: Burning | null }>();
  constructor(scene: Scene, sim: Sim, me: Object3D, foes: ReadonlyMap<string, { root: Object3D }>) {
    this.scene = scene; if (Herald.fits(sim)) this.herald = new Herald(scene, sim); this.hero = fistOf(me); if (sim.level.gifts?.weapons?.includes('cord')) { this.cord = new Lash(CORD); this.cord.root.visible = false; scene.add(this.cord.root); }
    let n = 0; for (const e of sim.enemies) {
      const root = foes.get(e.id)?.root; if (!root) continue; const k = e.spawn.kind; if (k === 'cherub') { if (Cherub.fits(root)) this.cherubs.set(e.id, new Cherub(root)); continue; } if (k !== 'scourger' && k !== 'ember') continue; const fist = fistOf(root), lash = k === 'scourger' && fist ? new Lash(SCOURGE) : null; let fire: Burning | null = null;
      if (k === 'ember' && fist) fire = kindle(root, ++n); if (lash) { this.bare(fist!, true); root.userData.blade = undefined; scene.add(lash.root); } this.foes.set(e.id, { fist, lash, fire });
    }
  }
  /** Hides or shows the sword a body was made with. */
  private bare(f: Fist, on: boolean) { for (const o of f.sword.bone.children) o.visible = !on; }
  private swap(to: string) {
    const f = this.hero; this.worn = to; if (!f) return; this.bare(f, to !== 'blade'); this.spear.removeFromParent(); if (this.cord) this.cord.root.visible = to === 'cord';
    if (to === 'spear') { f.grip.add(this.spear); f.root.userData.blade = { bone: f.grip, base: 1.12, tip: SPEAR.tip }; } else f.root.userData.blade = to === 'blade' ? f.sword : undefined;
  }
  private palm(f: Fist): V3 { f.grip.updateWorldMatrix(true, false); at.setFromMatrixPosition(f.grip.matrixWorld); HAND.x = at.x; HAND.y = at.y; HAND.z = at.z; return HAND; }
  update(sim: Sim, dt: number) {
    this.herald?.update(dt, !!sim.cutscene); const P = sim.player, w = P.weapon; if (w !== this.worn) this.swap(w); const away = !!sim.cutscene, floor = (y: number) => (x: number, z: number) => sim.world.ground(x, z, y + 0.6, 0)?.y ?? y - 6;
    if (this.cord && this.hero && w === 'cord') {
      this.cord.root.visible = this.hero.root.visible && !away; const A = P.act, m = A && A.id in ARMS ? heroMove(A.id) : null, h = m?.hits[0], pull = h && h.push < 0 && A!.t >= h.from ? this.hauled(sim, h) : null;
      this.cord.update(P.still > 0 || sim.hitstop > 0 ? 0 : dt, this.palm(this.hero), P.yaw, floor(P.p.y), h ? crack(h) : null, A?.t ?? 0, pull);
    }
    for (const e of sim.enemies) { this.cherubs.get(e.id)?.update(e, dt); const f = this.foes.get(e.id); if (f) this.foe(sim, e, f, dt, floor(e.p.y)); }
  }
  /** Whom the cord has taken hold of. */
  private hauled(sim: Sim, h: Hit): V3 | null { const P = sim.player, o = sim.fight.live().filter(e => e.push.x * (P.p.x - e.p.x) + e.push.z * (P.p.z - e.p.z) > 0 && Math.hypot(e.p.x - P.p.x, e.p.z - P.p.z) < h.reach + 0.6)[0]; return o ? { x: o.p.x, y: o.p.y + 1.1, z: o.p.z } : null; }
  private foe(sim: Sim, e: Enemy, f: { fist: Fist | null; lash: Lash | null; fire: Burning | null }, dt: number, floor: (x: number, z: number) => number) {
    if (f.lash && f.fist) {
      f.lash.root.visible = f.fist.root.visible && e.state !== 'dormant' && !(e.state === 'dead' && e.t > 1.2); if (!f.lash.root.visible) return; const m = e.act ? FOES.scourger.moves[e.act.id as 'crack'] as { hits: readonly Hit[] } | undefined : undefined, h = m?.hits[Math.min(e.act!.n, m.hits.length - 1)];
      f.lash.update(e.still > 0 || sim.hitstop > 0 ? 0 : dt, this.palm(f.fist), e.yaw, floor, h && e.act!.id !== 'butt' ? crack(h) : null, e.act?.t ?? 0);
    }
    // The light in the cracks is the warning: it rises through the wind-up. Water shuts it from the feet up.
    if (f.fire) { const a = sim.arsenal.ails.get(e.id), hot = e.state === 'windup' ? 1 : e.state === 'strike' ? 0.8 : 0.12, k = 1 - Math.exp(-dt * (e.state === 'windup' ? 3 : 5)); f.fire.heat += (hot - f.fire.heat) * k; const wet = e.state === 'dead' ? 1 : a?.amount('soaked') ?? 0; f.fire.quench += (wet - f.fire.quench) * (1 - Math.exp(-dt * 4)); f.fire.update(dt); }
  }
  dispose() { this.herald?.dispose(); for (const c of this.cherubs.values()) c.dispose(); this.spear.removeFromParent(); for (const l of [this.cord, ...[...this.foes.values()].map(f => f.lash)]) if (l) { this.scene.remove(l.root); l.dispose(); } for (const f of this.foes.values()) f.fire?.dispose(); this.foes.clear(); }
}
