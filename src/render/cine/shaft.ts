import { AdditiveBlending, BackSide, Color, CylinderGeometry, Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clamp } from '../../sim/math.ts';
import { mx_noise_float } from '../noise.ts';
import type { Shaft as Lit } from './beats.ts';
// TSL's published types do not follow long chains; see post/nodes.ts.
type A = any; const T = TSL as unknown as Record<keyof typeof TSL, A>;

/** Light that comes down from above and stands on one spot: a column of it, and inside, if asked, the sign of victory (4.54). Nobody is drawn there. Made with the level and hidden until it is needed. */
export class Shaft {
  readonly root = new Group(); private column: Mesh; private sign: Mesh; private lit: Lit | null = null; private age = 0;
  private on = T.uniform(0); private fall = T.uniform(0); private hot = T.uniform(0); private t = T.uniform(0); private tint = T.uniform(new Color(1, 1, 1));
  constructor() {
    const m = () => { const q = new MeshBasicNodeMaterial(); q.transparent = true; q.blending = AdditiveBlending; q.depthWrite = false; q.fog = false; return q; }, h = T.uv().y, beam = m(); beam.side = BackSide;
    const edge = T.normalView.z.abs().pow(1.7), streak = mx_noise_float(T.vec3(T.positionLocal.x.mul(5), h.mul(3).add(this.t.mul(0.5)), T.positionLocal.z.mul(5))).mul(0.5).add(0.6) as A, down = T.smoothstep(this.fall.oneMinus().sub(0.02), this.fall.oneMinus().add(0.12), h);
    beam.colorNode = this.tint.mul(edge).mul(streak).mul(down).mul(T.mix(1.7, 0.45, T.smoothstep(0, 0.6, h))).mul(this.on).mul(0.8); this.column = new Mesh(new CylinderGeometry(0.8, 1, 1, 48, 1, true).translate(0, 0.5, 0), beam);
    const p = T.uv().sub(0.5).mul(T.vec2(2, 2)), bar = (x: A, y: A, w: number, l: number) => T.exp(T.max(x.abs().sub(w), 0).add(T.max(y.abs().sub(l), 0)).mul(-26)), cross = T.max(bar(p.x, p.y, 0.022, 0.72), bar(p.y.sub(0.24), p.x, 0.022, 0.42)), halo = T.exp(T.length(p.sub(T.vec2(0, 0.24))).mul(-3.4)).mul(0.55).mul(T.smoothstep(1, 0.6, T.length(p))), light = m();
    light.colorNode = T.vec3(1, 0.97, 0.9).mul(cross.mul(3.2).add(halo)).mul(this.hot); this.sign = new Mesh(new PlaneGeometry(1, 1), light); this.root.name = 'cine:shaft'; for (const o of [this.column, this.sign]) { o.frustumCulled = false; o.renderOrder = 6; this.root.add(o); } this.root.visible = false;
  }
  shine(b: Lit, age = 0) { this.lit = b; this.age = age; this.root.visible = true; this.root.position.set(b.p.x, b.p.y, b.p.z); this.column.rotation.z = b.tilt ?? 0; this.column.scale.set(b.wide / 2, b.high ?? 90, b.wide / 2); (this.tint.value as Color).setHex(b.colour ?? 0xfff0cc); this.sign.visible = !!b.sign; this.sign.scale.setScalar(b.sign ?? 1); this.update(0, null); }
  clear() { this.lit = null; this.root.visible = false; }
  update(dt: number, eye: { x: number; z: number } | null) {
    const b = this.lit; if (!b) return; this.age += dt; this.t.value = this.age; const a = this.age, rise = b.rise ?? 0.35, out = clamp((b.secs - a) / 1.4, 0, 1), hit = Math.exp(-Math.max(0, a - rise) * 2.2); if (a > b.secs) return this.clear();
    this.fall.value = clamp(a / rise, 0, 1) ** 2 * 1.14; this.on.value = b.strength === undefined ? (1 + (a > rise ? hit * 2.2 : 0)) * out : b.strength * out * clamp(a / rise, 0, 1); const k = clamp((a - rise - 0.25) / 1.6, 0, 1); this.hot.value = k * k * (3 - 2 * k) * out; const s = b.sign ?? 1; this.sign.position.y = s * (0.62 + 0.9 * (1 - k) ** 2); if (eye) this.sign.rotation.y = Math.atan2(eye.x - b.p.x, eye.z - b.p.z);
  }
  dispose() { this.root.removeFromParent(); for (const o of [this.column, this.sign]) { o.geometry.dispose(); (o.material as MeshBasicNodeMaterial).dispose(); } }
}
