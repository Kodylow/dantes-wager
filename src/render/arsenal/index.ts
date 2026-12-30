import { Vector3, type Object3D, type Scene } from 'three/webgpu';
import type { Enemy, Sim } from '../../sim/sim.ts';
import type { Hit } from '../../sim/combat/moves.ts';
import type { SimEvent, V3 } from '../../sim/types.ts';
import { ARMS, FOES } from '../../sim/arsenal/index.ts';
import { heroMove } from '../../sim/combat/moves.ts';
import { CHAIN, Lash, LASHES, SCOURGE } from './lash.ts';
import { ledBy, TAIL_END } from './led.ts';
import { heroNow } from '../body/flow.ts';
import { HERO } from '../body/scene.ts';
import { SPEAR } from './spear.ts';
import { Javelin } from '../warrior/javelin.ts';
import { Aim } from '../warrior/aim.ts';
import { Aura } from '../warrior/aura.ts';
import { Star } from '../warrior/star.ts';
import { bracer } from '../warrior/links.ts';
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
/** Blows whose chain is worked out beforehand; once it is let go, it is let go. */
const LED = { ring1: 1, ring2: 1, ring3: 1, mill: 1, crash: 1, peel: 1, airring1: 1, airring2: 1, airring3: 1, aircrash: 1 };
const at = new Vector3(), HAND: V3 = { x: 0, y: 0, z: 0 };

/** Puts the other weapons in the hands that carry them, and fire in the bodies that are made of it. It only reads the sim, and touches bodies from outside: it hides the sword they were made with and hangs its own thing on the same grip. */
export class Arms {
  private scene: Scene; private hero: Fist | null = null; private worn = 'blade'; private herald: Herald | null = null; private cherubs = new Map<string, Cherub>(); private spear: Javelin; private chain: Lash | null = null; private wound: Object3D | null = null; private star: Star; private aim: Aim; private aura: Aura;
  private foes = new Map<string, { fist: Fist | null; lash: Lash | null; fire: Burning | null }>();
  constructor(scene: Scene, sim: Sim, me: Object3D, foes: ReadonlyMap<string, { root: Object3D }>) {
    this.scene = scene; if (Herald.fits(sim)) this.herald = new Herald(scene, sim); this.hero = fistOf(me); this.spear = new Javelin(scene, me); this.star = new Star(scene); this.aim = new Aim(scene); this.aura = new Aura(scene);
    let n = 0; for (const e of sim.enemies) {
      const root = foes.get(e.id)?.root; if (!root) continue; const k = e.spawn.kind; if (k === 'cherub') { if (Cherub.fits(root)) this.cherubs.set(e.id, new Cherub(root)); continue; } if (k !== 'scourger' && k !== 'ember') continue; const fist = fistOf(root), lash = k === 'scourger' && fist ? new Lash(SCOURGE) : null; let fire: Burning | null = null;
      if (k === 'ember' && fist) fire = kindle(root, ++n); if (lash) { LASHES.set(e.id, lash); this.bare(fist!, true); root.userData.blade = undefined; root.userData.lashed = true; scene.add(lash.root); } this.foes.set(e.id, { fist, lash, fire });
    }
  }
  /** Hides or shows the sword a body was made with. */
  private bare(f: Fist, on: boolean) { for (const o of f.sword.bone.children) o.visible = !on; }
  private swap(to: string) {
    const f = this.hero; this.worn = to; if (!f) return; this.bare(f, to !== 'blade'); f.root.userData.blade = to === 'blade' ? f.sword : to === 'spear' ? { bone: this.spear.body, base: 1.12, tip: SPEAR.tip } : undefined;
  }
  private palm(f: Fist): V3 { f.grip.updateWorldMatrix(true, false); at.setFromMatrixPosition(f.grip.matrixWorld); HAND.x = at.x; HAND.y = at.y; HAND.z = at.z; return HAND; }
  /** His weapons go over to another body of his. */
  pass(me: Object3D) { this.hero = fistOf(me); this.worn = 'blade'; this.spear.dispose(); this.spear = new Javelin(this.scene, me); if (this.wound) this.hero?.root.getObjectByName('LeftForeArm')?.add(this.wound); }
  event(e: SimEvent) { this.star.hear(e); this.aura.event(e); }
  update(sim: Sim, dt: number, eye: Object3D | null = null) {
    this.herald?.update(dt, !!sim.cutscene); const P = sim.player, W = sim.warrior, w = W.armed, idle = P.weapon === 'spear' && w === 'blade' && P.state !== 'guard' && P.state !== 'parry' && !P.fin && (!P.act || P.act.id === 'hurl' || P.act.id === 'recall'), hangs = P.air.swing, held = hangs ? 'none' /* the chain has his sword hand */ : P.fin ? 'blade' : idle ? 'none' : w; /* Every finisher is the sword's: whatever he fought with, that is what goes in. */ if (held !== this.worn) this.swap(held); /* With the spear away his hand is empty until he strikes or guards. */ const away = !!sim.cutscene, floor = (y: number) => (x: number, z: number) => sim.world.ground(x, z, y + 0.6, 0)?.y ?? y - 6;
    HERO.spear = this.worn === 'spear' && !away; if (this.hero) this.spear.update(sim, this.hero.grip, this.hero.root.visible, dt); this.star.update(sim, dt); this.aim.update(sim, dt); this.aura.update(sim, dt, eye); if ((W.forms.chain || hangs) && !this.chain) { this.chain = new Lash(CHAIN); this.scene.add(this.chain.root); const fore = this.hero?.root.getObjectByName('LeftForeArm'), hand = this.hero?.root.getObjectByName('LeftHand'); this.wound = bracer(hand ? fore!.worldToLocal(hand.getWorldPosition(at)).clone() : new Vector3(0, 0, 0.26)); fore?.add(this.wound); }
    TAIL_END.on = false; if (this.chain && this.hero) {
      const on = this.chain.root.visible = this.hero.root.visible && !away && (w === 'chain' && !P.fin || !!hangs); if (on) {
        const A = P.act, C = W.chain, still = P.still > 0 || sim.hitstop > 0 ? 0 : dt; if (hangs) this.chain.taut(dt, this.palm(this.hero), hangs.p, floor(P.p.y)); else if (C.phase === 'out' || C.phase === 'taut') this.chain.taut(still, this.palm(this.hero), C.p, floor(P.p.y));
        else { const led = ledBy(heroNow(P)), R = this.hero.root; if (led) this.chain.led(still, this.palm(this.hero), R.position, R.rotation.y, led, floor(P.p.y)); else { const m = A && A.id in ARMS && A.id !== 'hook' ? heroMove(A.id) : null, h = m?.hits[Math.min(A!.n, m.hits.length - 1)], pull = h && h.push < 0 && A!.t >= h.from ? this.hauled(sim, h) : null; this.chain.update(still, this.palm(this.hero), P.yaw, floor(P.p.y), h && !(A!.id in LED) ? crack(h) : null, A?.t ?? 0, pull); } } const { p, n } = this.chain.strand, z = (n - 1) * 3, a = Math.floor((n - 1) * 0.88) * 3, b = z - 9; TAIL_END.on = true; for (let j = 0; j < 3; j++) { TAIL_END.e[j] = p[a + j]!; TAIL_END.tip[j] = p[b + j]!; TAIL_END.e[j + 3] = TAIL_END.tip[j + 3] = p[z + j]!; } TAIL_END.tip[4] -= 0.02;
      }
    }
    for (const e of sim.enemies) { this.cherubs.get(e.id)?.update(e, dt); const f = this.foes.get(e.id); if (f) this.foe(sim, e, f, dt, floor(e.p.y)); }
  }
  /** Whom the cord has taken hold of. */
  private hauled(sim: Sim, h: Hit): V3 | null { const P = sim.player, o = sim.fight.live().filter(e => e.push.x * (P.p.x - e.p.x) + e.push.z * (P.p.z - e.p.z) > 0 && Math.hypot(e.p.x - P.p.x, e.p.z - P.p.z) < h.reach + 0.6)[0]; return o ? { x: o.p.x, y: o.p.y + 1.1, z: o.p.z } : null; }
  private foe(sim: Sim, e: Enemy, f: { fist: Fist | null; lash: Lash | null; fire: Burning | null }, dt: number, floor: (x: number, z: number) => number) {
    if (f.lash && f.fist) {
      if (f.lash.loose) { /* It has been taken from him: it lies where it fell till he is gone. */ f.lash.root.visible = f.fist.root.visible && !(e.state === 'dead' && e.t > 4 && !sim.player.fin); return; }
      f.lash.root.visible = f.fist.root.visible && e.state !== 'dormant' && !(e.state === 'dead' && e.t > 1.2); if (!f.lash.root.visible) return; const m = e.act ? FOES.scourger.moves[e.act.id as 'crack'] as { hits: readonly Hit[] } | undefined : undefined, h = m?.hits[Math.min(e.act!.n, m.hits.length - 1)];
      f.lash.update(e.still > 0 || sim.hitstop > 0 ? 0 : dt, this.palm(f.fist), e.yaw, floor, h && e.act!.id !== 'butt' ? crack(h) : null, e.act?.t ?? 0);
    }
    // The light in the cracks is the warning: it rises through the wind-up. Water shuts it from the feet up.
    if (f.fire) { const a = sim.arsenal.ails.get(e.id), hot = e.state === 'windup' ? 1 : e.state === 'strike' ? 0.8 : 0.12, k = 1 - Math.exp(-dt * (e.state === 'windup' ? 3 : 5)); f.fire.heat += (hot - f.fire.heat) * k; const wet = e.state === 'dead' ? 1 : a?.amount('soaked') ?? 0; f.fire.quench += (wet - f.fire.quench) * (1 - Math.exp(-dt * 4)); f.fire.update(dt); }
  }
  dispose() { LASHES.clear(); this.herald?.dispose(); for (const c of this.cherubs.values()) c.dispose(); this.spear.dispose(); this.aim.dispose(); this.aura.dispose(); this.star.dispose(); this.wound?.removeFromParent(); for (const l of [this.chain, ...[...this.foes.values()].map(f => f.lash)]) if (l) { this.scene.remove(l.root); l.dispose(); } for (const f of this.foes.values()) f.fire?.dispose(); this.foes.clear(); }
}
