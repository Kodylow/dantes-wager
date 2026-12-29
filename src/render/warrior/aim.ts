import { AdditiveBlending, Color, DoubleSide, InstancedMesh, Mesh, MeshBasicNodeMaterial, Object3D, PlaneGeometry, type Scene } from 'three/webgpu';
import { length, smoothstep, time, uniform, uv } from 'three/tsl';
import type { Sim } from '../../sim/sim.ts';
import { T } from '../../sim/tuning.ts';
import { HUE } from './star.ts';

const MOST = 9, O = new Object3D();
/** What a held throw will do: its line along the floor, and a ring round everyone it meets, in the colour of the weapon. */
export class Aim {
  private line: Mesh; private rings: InstancedMesh; private k = 0; private show = uniform(0); private len = uniform(1); private hue = uniform(new Color(HUE.spear!)); private scene: Scene;
  constructor(scene: Scene) {
    this.scene = scene; const make = () => new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const a = make(), u = uv(), off = u.x.sub(0.5).abs().mul(2), along = u.y.mul(this.len), core = smoothstep(0.22, 0.05, off).mul(1.5).add(off.oneMinus().pow(3).mul(0.35)), run = along.mul(1.4).sub(time.mul(5)).fract().pow(3).mul(0.9).add(0.45); a.colorNode = this.hue.mul(core).mul(run).mul(smoothstep(0, 0.06, u.y)).mul(smoothstep(1, 0.86, u.y)).mul(this.show);
    this.line = new Mesh(new PlaneGeometry(0.6, 1).rotateX(-Math.PI / 2), a); const b = make(), r = length(uv().sub(0.5)).mul(1.4); b.colorNode = this.hue.mul(smoothstep(0.035, 0.008, r.sub(0.62).abs()).mul(1.8).add(smoothstep(0.62, 0.2, r).mul(0.12))).mul(this.show);
    this.rings = new InstancedMesh(new PlaneGeometry(1.4, 1.4).rotateX(-Math.PI / 2), b, MOST); for (const m of [this.line, this.rings]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 3; scene.add(m); }
  }
  update(sim: Sim, dt: number) {
    const W = sim.warrior, on = W.aiming && !sim.cutscene; this.k += ((on ? 1 : 0) - this.k) * (1 - Math.exp(-dt * (on ? 16 : 26))); this.show.value = this.k; this.line.visible = this.rings.visible = this.k > 0.02; if (!on) return;
    const P = sim.player, w = W.line0, far = P.weapon === 'chain' ? T.far.chain.far : T.far.spear.far, last = sim.enemies.find(e => e.id === W.marks[W.marks.length - 1]), l = last && (P.weapon === 'chain' || !last.common) ? Math.hypot(last.p.x - P.p.x, last.p.z - P.p.z) : far, from = { ...P.p, y: P.p.y + T.far.high }, k = sim.world.ray(from, { x: from.x + w.x * l, y: from.y + w.y * l, z: from.z + w.z * l }), long = Math.max(0.5, l * k - 0.5), y = (sim.world.ground(P.p.x, P.p.z, P.p.y + 0.4, 0.1)?.y ?? P.p.y) + 0.03, end = (sim.world.ground(P.p.x + w.x * long, P.p.z + w.z * long, P.p.y + 1, 0.1)?.y ?? y) + 0.03;
    this.hue.value.setHex(HUE[P.weapon]!); this.len.value = long; const flat = Math.hypot(w.x, w.z) || 1, m = this.line; m.position.set(P.p.x + w.x / flat * (0.5 + long / 2), (y + end) / 2, P.p.z + w.z / flat * (0.5 + long / 2)); m.rotation.set(Math.atan2(end - y, long), Math.atan2(-w.x, -w.z), 0, 'YXZ'); m.scale.set(1, 1, long);
    let n = 0; for (const id of W.marks.slice(0, MOST)) { const e = sim.enemies.find(q => q.id === id); if (!e) continue; O.position.set(e.p.x, e.p.y + 0.04, e.p.z); O.scale.setScalar(T.enemy[e.spawn.kind].r / 0.45); O.updateMatrix(); this.rings.setMatrixAt(n++, O.matrix); } this.rings.count = n; this.rings.instanceMatrix.needsUpdate = true;
  }
  dispose() { for (const m of [this.line, this.rings]) { this.scene.remove(m); m.geometry.dispose(); } }
}
