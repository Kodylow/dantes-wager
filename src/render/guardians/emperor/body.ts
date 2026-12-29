/** The body of Lucifer (34.28-57), joined from its parts. Each part is a mesh and its pivot behind one small class, so that a better carving can take its place: heads (body-head), free arm and hand (body-hand), the arm that is laid and rises (body-laid), wings (body-wings), flank and legs (body-flank). */
import { Group, Quaternion, Vector3, type FogExp2, type Mesh, type Object3D, type Scene } from 'three/webgpu';
import type { Emperor } from '../../../sim/guardians/emperor.ts';
import type { Sim } from '../../../sim/sim.ts';
import type { EmperorPart } from '../emperor.ts';
import { Flank } from './body-flank.ts';
import { Pain } from './body-pain.ts';
import { grown, wear } from './body-grown.ts';
import { Arm, Hand } from './body-hand.ts';
import { Heads } from './body-head.ts';
import { cl, hide, mesh, mixn, near, part, piece, sm, told, UP, V } from './body-kit.ts';
import { bears, Laid } from './body-laid.ts';
import { necked } from './body-skull.ts';
import { Wings } from './body-wings.ts';

export class Body implements EmperorPart {
  readonly root = new Group(); /** The carvings have come. */ readonly ready: Promise<unknown>; private g: Emperor; private heads = new Heads(); private wings = new Wings(); private arm = new Arm(); private hand = new Hand(true, 'hand'); private laid = new Laid(); private flank = new Flank(); readonly pain = new Pain(); private trunk: Mesh | null = null; private lift = 0; private turn = new Quaternion(); private at = V(64, -12, 84); private curl = 0.6; private heal = 0; private thick = 0.0046; /** How far the free hand is held off his other arm. */ private over = 0;
  constructor(g: Emperor) {
    this.g = g; this.root.name = 'emperor-body'; this.root.add(this.heads.root, this.heads.shelf, this.wings.mesh, this.arm.mesh, this.hand.root, this.laid.root, this.flank.root); const stone = hide({ baked: true });
    this.ready = Promise.all([grown(), this.heads.ready, piece('him').then(([him]) => { const p = part(him, q => q.x > 47 && (q.z > 14 || q.x > 52) ? 'free' : q.z > 150 && q.x < 0 ? 'hand' : q.x < -42 && q.z > 8 || q.z > 30 && q.x < 0 ? 'arm' : q.y > 49 && Math.hypot(q.x, q.z) < 24 || q.y > 39.5 && Math.abs(q.x) < 14.5 && q.z > 5 ? 'post' : 'trunk'); this.trunk = mesh(necked(p.trunk), stone, 'trunk'); this.root.add(this.trunk); this.laid.give(p.arm, p.hand); })]).then(([G]) => wear({ heads: this.heads, hand: this.hand, laid: this.laid, trunk: this.trunk, flank: this.flank }, G));
  }
  update(sim: Sim, dt: number) {
    const g = this.g, R = g.ride, p = g.phase; told.time.value += dt; this.breathe(g, dt); this.pain.update(g, dt); this.heads.hurt = this.wings.hurt = this.pain;
    // The rules put the shoulder of the raised arm at 46 and the faces at 84, whatever he has heaved; the picture keeps to that.
    const jaws = R?.id === 'jaws', want = p === 'beast' || R?.id === 'lift' ? (jaws ? 0 : 5.95) : g.heave; this.lift = p === 'wound' ? want : this.lift + (want - this.lift) * (dt > 0 ? near(dt, 2.2) : 1); const lift = this.lift, low = p === 'descent', won = p === 'won';
    this.heads.root.visible = this.wings.mesh.visible = !won && !(low && g.pt > 1.2); if (this.trunk) { this.trunk.visible = !won && !low; this.trunk.position.y = lift; } const grabs = low && g.drop.snatch >= 0 && g.drop.snatch < 9; this.laid.root.visible = this.arm.mesh.visible = this.hand.root.visible = !won && !low; if (low || won) this.heads.shelf.visible = false; this.flank.update(g, dt, lift); if (won) return;
    if (this.heads.root.visible) { this.heads.update(g, sim, dt, jaws || p === 'wound' ? (p === 'wound' ? g.heave : 0) : lift); this.wings.update(g, sim, dt, lift); } if (low) { this.heads.shelf.visible = false; if (grabs) this.reach(g, sim, dt, lift); return; } this.laid.update(g, dt, lift); this.reach(g, sim, dt, lift);
  }
  /** First a shape in the fog, then with every gale more of a body, and once he looks at Dante there is nothing between them. */
  private breathe(g: Emperor, dt: number) {
    let o: Object3D = this.root; while (o.parent) o = o.parent; const f = (o as Scene).fog as FogExp2 | null; if (f) told.air.value.copy(f.color); const want = g.phase === 'sleep' || g.phase === 'mill' ? 0.0046 : g.phase === 'gales' ? mixn(0.0046, 0.0037, cl(g.pt / 40)) : g.phase === 'won' ? 0.004 : 0.0029; this.thick += (want - this.thick) * (dt > 0 ? near(dt, 0.7) : 1); told.thick.value = this.thick;
  }
  /** The free hand where the rules have it. The point they give is the middle of the palm; he strikes with it flat, and holds it up to look at. */
  /** Flat on the ice he lays the thumb along the hand: Dante works at that side of it. */ private tuck = 0; /** Fingers dug into the ice, and where he is in his heaving. */ private claw = 0; private tug = 0; /** Seconds since fire was thrown at his hand. */ private burnt = 9;
  private reach(g: Emperor, sim: Sim, dt: number, lift: number) {
    const H = g.hand, a = g.act, R = g.ride, bone = R?.id === 'bone', seen = g.phase !== 'mill' && g.phase !== 'gales' && g.phase !== 'sleep'; this.arm.mesh.visible = true; this.hand.root.visible = seen; /* in the gales his hand is under the ice, but the arm goes down to it */
    const at = this.at.set(H.p.x, H.p.y, H.p.z), low = sm((11 - H.p.y) / 9) * (g.phase === 'eyes' ? 1 : 0), up = V(0, 1, 0), fore = V(Math.sin(H.yaw), 0, Math.cos(H.yaw));
    // Raised, the fingers hang from it; about to fall, it leans back. On his other arm and on the brow it comes down like a bird's foot.
    let tilt = (1 - low) * 0.35; if (a?.kind === 'sweep') tilt = -0.05; if (bone && R!.step >= 4 && R!.step < 7) tilt = -0.12; else if (bone) tilt = 0; if (g.phase === 'descent') { /* Head down along his side, the palm to the hair. */ fore.set(-0.12, -1, 0).normalize(); up.set(1, -0.12, 0).normalize(); tilt = 0; } if (g.phase === 'beast' || g.phase === 'wound') { fore.set(-0.75, 0, g.phase === 'wound' ? -0.25 : 0.35).normalize(); tilt = a ? 0.25 : 0.5; } const side = V().crossVectors(up, fore).normalize(); this.turn.setFromAxisAngle(side, tilt); fore.applyQuaternion(this.turn); up.applyQuaternion(this.turn);
    if (a?.kind === 'sweep') { const k = Math.sign(a.n % 2 ? 1 : -1) * 0.95; up.applyAxisAngle(fore, k * 0.75 * (a.t > 0.6 ? 1 : a.t / 0.6)); }
    if (g.phase === 'descent') { at.addScaledVector(fore, -13.5); at.x += 2.5; }
    /* Fire he feels: the hand is snatched up and back, shut, and shaken. */ if (sim.guardians.events.some(e => e.what === 'hand-burns')) this.burnt = 0; this.burnt += dt; const pain = this.burnt < 1.8 ? sm(this.burnt / 0.13) * (1 - sm((this.burnt - 0.7) / 1.1)) : 0; if (pain > 0) { at.y += pain * 9; at.z -= pain * 11; at.x += Math.sin(this.burnt * 26) * 0.9 * pain * Math.exp(-this.burnt * 1.6); }
    /* Cut, it starts under Dante's feet: back along the arm, up, and over. */ if (bone && R!.step < 6 || a?.stuck) { const w = this.pain.throw, z = this.pain.side; at.addScaledVector(fore, -0.75 * w); at.y += 0.42 * Math.abs(w) - 0.1 * w; at.addScaledVector(side, 0.3 * w * z); fore.addScaledVector(side, 0.035 * w * z).normalize(); up.addScaledVector(side, 0.06 * w * z).addScaledVector(fore, -0.05 * w).normalize(); up.addScaledVector(fore, -up.dot(fore)).normalize(); }
    /* His own wind freezes it down. While it can he heaves at it from the wrist, the nails dragging in the ice; then it is stone, and only shivers. */ this.claw = 0; if (g.fast > 0 && !bone && g.phase === 'eyes') { const f = g.fast >= 1 ? 0 : 1 - g.fast * 0.75, pull = Math.max(0, Math.sin(this.tug += dt * (g.fast < 1 ? 8.5 : 0))) ** 1.5 * f, n = Math.sin(told.time.value * 53) * 0.03; at.y += pull * 1.1 + n * (f + 0.15); at.addScaledVector(fore, -pull * 0.7); up.addScaledVector(side, Math.sin(this.tug * 0.5) * 0.12 * f).normalize(); fore.y += pull * -0.12; fore.normalize(); up.addScaledVector(fore, -up.dot(fore)).normalize(); this.claw = 0.16 + 0.34 * (1 - pull) * f + (g.fast >= 1 ? 0.1 : 0); }
    const X = V().crossVectors(up, fore).normalize(), q = new Quaternion(); q.setFromUnitVectors(V(0, 0, 1), fore); const y0 = V(0, 1, 0).applyQuaternion(q), s = Math.atan2(V().crossVectors(y0, up).dot(fore), y0.dot(up)); void X; q.premultiply(new Quaternion().setFromAxisAngle(fore, s)); this.turn.copy(q);
    if (g.phase === 'beast' || g.phase === 'wound') { at.addScaledVector(fore, g.phase === 'wound' ? -12.5 : -8).y += 3; /* On the brow he picks at Dante with the ends of his fingers, and the lens is not among them. */ /* His own arm is as solid to this hand as to Dante: it comes down on it and stays there. */ let need = 0; if (g.phase === 'beast') for (let k = -9; k <= 14; k += 4.6) for (const e of [-5, 0, 5]) { const x = at.x + fore.x * k + side.x * e, z = at.z + fore.z * k + side.z * e, y = at.y + fore.y * k, top = bears(x, z, 1.5), low_ = 2.3 + Math.max(0, k) / 14 * 8.5 * this.curl; if (top > -1e8 && y > top - 16) need = Math.max(need, top + low_ - y); } this.over += (need - this.over) * (dt > 0 ? near(dt, need > this.over ? 30 : 6) : 1); at.y += this.over; } this.curl += (cl(H.curl) - this.curl) * near(dt, 14);
    /* A third of a second, and it is as if nothing had been. */ if (bone && R!.step >= 6) this.heal = R!.step > 6 ? 1 : cl((R!.t - 0.06) / 0.33); else this.heal *= 1 - near(dt, 0.35); if (R?.id === 'lift' || g.phase !== 'eyes') this.heal = 0; this.hand.heal.value = this.heal < 0.01 ? 0 : this.heal; this.hand.bare.value = bone && R!.step === 6 ? 1 - sm((R!.t - 0.3) / 0.2) : H.bare; const agony = this.hand.tear(dt, bone && R!.step < 6 ? H.bare : 0); this.hand.pose(at, this.turn, Math.min(1.1, this.curl + this.claw + Math.max(agony, bone && R!.step < 6 || g.phase === 'wound' ? this.pain.clench * (g.phase === 'wound' ? 0.5 : 0.62) : 0) + pain * 0.8), dt, a?.kind === 'sweep' || bone ? 0.9 : 0.4, undefined, this.tuck += ((a?.kind === 'slam' && a.stuck || bone ? 1 : 0) - this.tuck) * near(dt, 7)); void UP;
    this.arm.update(V(50, 33 + lift, 3), this.hand.wrist, dt, g.phase === 'eyes');
  }
  dispose() { this.root.traverse(o => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => x.dispose()); } }); }
}
export function emperorBody(g: Emperor, _sim: Sim): Body { return new Body(g); }
void Vector3;
