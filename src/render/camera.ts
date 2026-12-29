import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import type { Sim } from '../sim/sim.ts';
import { clamp } from '../sim/math.ts';
import type { Shot } from '../story/types.ts';
export class Rail {
  cam = new PerspectiveCamera(62, 16 / 9, 0.08, 600); yaw = 0; pitch = -0.22; private at = new Vector3(); private dist = 5; private shake = 0; private idle = 9;
  look(dx: number, dy: number) { this.yaw -= dx; this.pitch = clamp(this.pitch - dy, -1.2, 0.7); this.idle = 0; }
  kick(k: number) { this.shake = Math.min(1, this.shake + k); }
  snap(p: { x: number; y: number; z: number }, yaw: number) { this.yaw = yaw; this.pitch = -0.22; this.at.set(p.x, p.y + 1.5, p.z); }
  follow(sim: Sim, p: Vector3, dt: number) {
    this.idle += dt; const P = sim.player, sp = Math.hypot(P.vel.x, P.vel.z);
    this.at.lerp(new Vector3(p.x, p.y + 1.55, p.z), 1 - Math.exp(-dt * 14));
    const want = sim.inCombat ? 5.6 : P.state === 'climb' ? 5.2 : 4.4 + sp * 0.1, d = new Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    const hit = sim.world.ray(this.at, this.at.clone().addScaledVector(d, want + 0.3), 0.15), len = Math.max(0.8, (want + 0.3) * hit - 0.2);
    this.dist += (len - this.dist) * (len < this.dist ? 1 : 1 - Math.exp(-dt * 4));
    this.cam.position.copy(this.at).addScaledVector(d, this.dist); this.cam.lookAt(this.at);
    this.shake = Math.max(0, this.shake - dt * 3); const s = this.shake * this.shake * 0.25; this.cam.position.x += (Math.random() - 0.5) * s; this.cam.position.y += (Math.random() - 0.5) * s;
    const fov = 62 + clamp((sp - 4.6) * 2, 0, 9); this.cam.fov += (fov - this.cam.fov) * (1 - Math.exp(-dt * 5)); this.cam.updateProjectionMatrix();
  }
  shot(s: Shot, u: number) { const e = u * u * (3 - 2 * u), L = (a: { x: number; y: number; z: number }, b = a) => new Vector3(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e, a.z + (b.z - a.z) * e); this.cam.position.copy(L(s.from, s.to)); this.cam.fov = s.fov ?? 42; this.cam.updateProjectionMatrix(); this.cam.lookAt(L(s.look, s.lookTo)); }
}
