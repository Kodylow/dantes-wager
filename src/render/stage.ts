import { BoxGeometry, Color, DirectionalLight, FogExp2, Group, HemisphereLight, Mesh, Scene, type Object3D } from 'three/webgpu';
import type { Sim } from '../sim/sim.ts';
import type { Level } from '../sim/types.ts';
import type { OnScreen, Tick } from './props/types.ts';
import { rng } from '../sim/math.ts';
import { skin } from './materials.ts';
import { PROPS } from './props/index.ts';
/** Static world for one level: solids, props, lights, fog. */
export class Stage {
  scene = new Scene(); sun: DirectionalLight; private ticks: Tick[] = [];
  constructor(l: Level) {
    const m = l.mood; this.scene.background = new Color(m.sky); this.scene.fog = new FogExp2(m.fog, m.fogDensity);
    this.scene.add(new HemisphereLight(m.ambient, m.accent, 1.6));
    this.sun = new DirectionalLight(m.key, m.sun ?? 2.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    const c = this.sun.shadow.camera; c.left = c.bottom = -28; c.right = c.top = 28; c.far = 120; this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.05; this.scene.add(this.sun, this.sun.target);
    const g = new Group();
    for (const s of l.solids) { if (s.hidden || s.skin === 'none') continue; const b = new Mesh(new BoxGeometry(s.h.x * 2, s.h.y * 2, s.h.z * 2), skin(s.skin, s.climb)); b.position.set(s.c.x, s.c.y, s.c.z); b.rotation.y = s.yaw; b.castShadow = b.receiveShadow = true; g.add(b); }
    l.props.forEach((p, i) => { const f = PROPS[p.kind]; if (!f) { console.warn('unknown prop', p.kind); return; } const o: Object3D = f(rng(i * 7919 + 13)); o.position.set(p.p.x, p.p.y, p.p.z); o.rotation.y = p.yaw ?? 0; o.scale.setScalar(p.s ?? 1); g.add(o); o.traverse(q => { if (q.userData.tick) this.ticks.push(q.userData.tick); }); });
    this.scene.add(g);
  }
  update(p: { x: number; y: number; z: number }, l: Level, time: number, dt: number, sim: Sim, scene: OnScreen | null = null) { const d = l.mood.keyDir; this.sun.position.set(p.x + d.x * 60, p.y + d.y * 60, p.z + d.z * 60); this.sun.target.position.set(p.x, p.y, p.z); for (const t of this.ticks) t(time, dt, sim, scene); }
  dispose() { this.scene.traverse(o => { if ((o as Mesh).isMesh) (o as Mesh).geometry.dispose(); }); }
}
