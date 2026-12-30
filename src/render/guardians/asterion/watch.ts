import { Vector3 } from 'three';
import type { GuardedSim } from '../../../sim/guardians/index.ts';
import type { Asterion } from '../../../sim/guardians/asterion.ts';
import { Rail } from '../../camera.ts';

/** One tick of what the player saw. */
export interface Seen { t: number; phase: string; act: string; /** No staged shot has the picture. */ play: boolean; /** From Dante to the bull, metres. */ gap: number; /** Height of Dante in the picture, 0 to 1. */ tall: number; /** His breast, his feet, the bull's eyes and the points of his horns, where in the picture: -1 to 1 across and up; null behind the lens. */ man: V2; feet: V2; eyes: V2; horns: V2; /** How far the lens went, and turned, in this tick: metres, radians. */ went: number; turned: number; /** From the lens to Dante's head. */ far: number }
type V2 = { x: number; y: number } | null;
export const inside = (p: V2, edge = 1) => !!p && Math.abs(p.x) < edge && Math.abs(p.y) < edge;
/** Stands where the player sits: follows a fight with the real lens and says what is in the picture. No renderer, so a test can ask. */
export class Watch {
  rail = new Rail(); private was = new Vector3(); private look = new Vector3(); private v = new Vector3(); private deaths = 0; private first = true;
  private s: GuardedSim; private g: Asterion;
  constructor(s: GuardedSim, g: Asterion) { this.s = s; this.g = g; this.rail.snap(s.player.p, s.player.yaw); }
  private at(x: number, y: number, z: number): V2 { const c = this.rail.cam, v = this.v.set(x, y, z).applyMatrix4(c.matrixWorldInverse); if (v.z > -0.05) return null; v.applyMatrix4(c.projectionMatrix); return { x: v.x, y: v.y }; }
  /** Call after every step. */
  see(): Seen {
    const { s, g, rail } = this, p = s.player.p, c = rail.cam; if (s.deaths > this.deaths) { this.deaths = s.deaths; this.first = true; rail.snap(p, s.player.yaw); }
    const q = s.guardians.camera?.shot, shot = !!q && !q.play; rail.follow(s, p, 1 / 60); c.updateMatrixWorld(); c.updateProjectionMatrix();
    const h = g.world(g.head), up = g.stance === 'four' ? 1.5 : 1.1, d = c.getWorldDirection(new Vector3()), feet = this.at(p.x, p.y, p.z), top = this.at(p.x, p.y + 1.8, p.z), b = g.world(g.p);
    const o: Seen = { t: s.time, phase: g.phase, act: g.ride?.id ?? g.act?.kind ?? '', play: !shot, gap: Math.hypot(b.x - p.x, b.z - p.z), tall: feet && top ? (top.y - feet.y) / 2 : 0, man: this.at(p.x, p.y + 1.25, p.z), feet, eyes: this.at(h.x, h.y, h.z), horns: this.at(h.x, h.y + up, h.z), went: this.first ? 0 : c.position.distanceTo(this.was), turned: this.first ? 0 : d.angleTo(this.look), far: Math.hypot(c.position.x - p.x, c.position.y - p.y - 1.6, c.position.z - p.z) };
    this.was.copy(c.position); this.look.copy(d); this.first = false; return o;
  }
}
