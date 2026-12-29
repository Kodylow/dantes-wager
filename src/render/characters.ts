import { BoxGeometry, CapsuleGeometry, ConeGeometry, Group, Mesh, MeshStandardNodeMaterial, SphereGeometry, type Object3D } from 'three/webgpu';
import type { Enemy, Player } from '../sim/sim.ts';
import type { EnemyKind } from '../sim/types.ts';
import type { Pose } from '../story/types.ts';
import { T } from '../sim/tuning.ts';

/** Every body on screen is a Rig. Animation is a pure function of sim state, so it can never change gameplay. */
export interface Rig { root: Object3D; player?(p: Player, dt: number): void; enemy?(e: Enemy, dt: number): void; pose(p: Pose, time: number): void }

class Body implements Rig {
  root = new Group(); hips = new Group(); torso = new Group(); head = new Group(); arm: Group[] = []; leg: Group[] = []; private ph = 0;
  constructor(color: number, eye: number, scale = 1, blade = false) {
    const cloth = new MeshStandardNodeMaterial({ color, roughness: 0.9 }), dark = new MeshStandardNodeMaterial({ color: 0x0a0708 }), glow = new MeshStandardNodeMaterial({ color: 0, emissive: eye, emissiveIntensity: 3 });
    const add = (g: Group, m: Mesh, x: number, y: number, z: number) => { m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    this.root.add(this.hips); this.hips.position.y = 0.92; this.hips.add(this.torso);
    add(this.torso, new Mesh(new CapsuleGeometry(0.2, 0.4, 4, 10), cloth), 0, 0.34, 0);
    add(this.torso, new Mesh(new ConeGeometry(0.36, 0.9, 10, 1, true), cloth), 0, -0.1, 0);
    this.torso.add(this.head); this.head.position.y = 0.72;
    add(this.head, new Mesh(new SphereGeometry(0.17, 12, 10), cloth), 0, 0.06, 0.02); add(this.head, new Mesh(new SphereGeometry(0.13, 10, 8), dark), 0, 0.04, -0.08);
    for (const s of [-1, 1]) {
      add(this.head, new Mesh(new SphereGeometry(0.016, 6, 4), glow), s * 0.05, 0.06, -0.2);
      const a = new Group(); a.position.set(s * 0.27, 0.56, 0); add(a, new Mesh(new CapsuleGeometry(0.07, 0.5, 3, 8), cloth), 0, -0.28, 0); this.torso.add(a); this.arm.push(a);
      const l = new Group(); l.position.set(s * 0.12, 0, 0); add(l, new Mesh(new CapsuleGeometry(0.09, 0.66, 3, 8), dark), 0, -0.45, 0); this.hips.add(l); this.leg.push(l);
    }
    if (blade) add(this.arm[1], new Mesh(new BoxGeometry(0.03, 0.05, 0.9), new MeshStandardNodeMaterial({ color: 0xcfd6de, metalness: 0.9, roughness: 0.25 })), 0, -0.6, -0.45);
    this.root.scale.setScalar(scale);
  }
  private set(lean: number, aL: number, aR: number, lL: number, lR: number, y = 0.92) { this.torso.rotation.x = lean; this.arm[0].rotation.x = aL; this.arm[1].rotation.x = aR; this.leg[0].rotation.x = lL; this.leg[1].rotation.x = lR; this.hips.position.y = y; this.hips.rotation.set(0, 0, 0); }
  private walk(speed: number, dt: number) { this.ph += speed * dt * 2.1; const a = Math.min(1, speed / 6), s = Math.sin(this.ph) * a; this.set(-0.05 - a * 0.25, s, -s, -s * 0.95, s * 0.95, 0.92 + Math.abs(Math.cos(this.ph)) * 0.05 * a); }
  player(p: Player, dt: number) {
    const u = p.move ? p.t / p.move.dur : 0;
    switch (p.state) {
      case 'air': this.set(-0.35, -2, -1.4, 0.9, -0.6); break;
      case 'climb': { const s = Math.sin((p.p.y + p.p.x + p.p.z) * 3.2) * 0.5; this.set(-0.05, 2.7 + s * 0.6, 2.7 - s * 0.6, 0.7 - s, 0.7 + s); break; }
      case 'move': p.move?.kind === 'mantle' ? this.set(-0.4, 2.6 - u * 2, 2.6 - u * 2, 0.4 + u, 0.2) : p.move?.kind === 'takedown' ? this.set(-0.5, 0.5, 2 - u * 2.6, 0.6, -0.4) : this.set(-0.3, 0.9, 0.4, 1.4, 1.1); break;
      case 'dive': this.set(-0.1, 2.9, 2.9, 0, 0.1); this.hips.rotation.x = -1.3 - Math.min(1, u) * 1.2; break;
      case 'dodge': this.set(-0.7, 0.8, 0.8, 1, -0.5, 0.6); break;
      case 'attack': { const a = T.attack[p.combo], w = Math.min(1, p.t / a.hit), f = Math.max(0, (p.t - a.hit) / (a.dur - a.hit)); this.set(-0.2, 0.6, p.t < a.hit ? 0.5 + w * 2.2 : 1.6 - f * 1.4, 0.5, -0.5); this.torso.rotation.y = (p.combo % 2 ? -1 : 1) * (p.t < a.hit ? -w * 0.8 : 0.9 - f); return; }
      case 'parry': this.set(0.05, 1.9, 1.9, 0.2, -0.3); break;
      case 'hurt': this.set(0.4, 0.6, 0.6, 0.3, -0.3); break;
      case 'dead': this.set(0, 0.2, 0.2, 0, 0, Math.max(0.2, 0.92 - p.t)); this.hips.rotation.x = Math.min(1.5, p.t * 2.5); break;
      default: this.walk(Math.hypot(p.vel.x, p.vel.z), dt);
    }
    this.torso.rotation.y = 0;
  }
  enemy(e: Enemy, dt: number) {
    const w = T.enemy[e.spawn.kind].windup;
    if (e.state === 'windup') this.set(0.1, 0.4, 0.5 + (1 - e.t / w) * 2.4, 0.3, -0.3);
    else if (e.state === 'strike' || e.state === 'recover') this.set(-0.45, 0.3, 0.5, 0.6, -0.5);
    else if (e.state === 'stagger') this.set(0.4, -0.4, -0.4, 0.3, 0.1, 0.8);
    else if (e.state === 'dead') { this.set(0, 0, 0, 0, 0, Math.max(0.15, 0.92 - e.t * 1.5)); this.hips.rotation.x = Math.min(1.5, e.t * 3); }
    else this.walk(e.speed, dt);
  }
  pose(p: Pose, time: number) {
    const b = Math.sin(time * 1.4) * 0.02;
    if (p === 'kneel' || p === 'weep') this.set(-0.4, p === 'weep' ? 2.2 : 0.5, p === 'weep' ? 2.2 : 0.5, 1.4, -0.2, 0.55); else if (p === 'point' || p === 'reach') this.set(0, 0, 1.5, 0, 0);
    else if (p === 'fallen') { this.set(0, 0.2, 0.2, 0, 0, 0.2); this.hips.rotation.x = 1.5; } else if (p === 'sit') this.set(b, 0.4, 0.4, 1.5, 1.5, 0.5); else if (p === 'embrace') this.set(-0.1, 1.3, 1.3, 0, 0); else this.set(b, 0.05, 0.05, 0, 0);
  }
}
export const makePlayer = (): Rig => new Body(0x7a1f1c, 0x000000, 1, true);
export const makeEnemy = (k: EnemyKind): Rig => k === 'brute' ? new Body(0x2b2024, 0xff3300, 1.45) : new Body(0x3b3a42, 0xff8844, 1.02, true);
const FIGURES: Record<string, [number, number, number]> = { dante: [0x7a1f1c, 0, 1], virgil: [0xb9b2a0, 0, 1.03] };
/** Cutscene cast by name. Unknown names give a pale shade. */
export const makeFigure = (who: string): Rig => new Body(...(FIGURES[who] ?? [0x8d93a0, 0, 1]));
