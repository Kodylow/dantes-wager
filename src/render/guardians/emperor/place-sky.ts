import { BackSide, MeshBasicNodeMaterial, SphereGeometry, Vector4, type Mesh, type Object3D } from 'three/webgpu';
import type { Emperor } from '../../../sim/guardians/emperor.ts';
import { clamp } from '../../../sim/math.ts';
import { drawn, noise as pictured } from '../../fx/env.ts';
import { halo, haze, roof, T, type Q } from './place-stuff.ts';
const { atan, cameraPosition, exp, float, Fn, length, log, mix, modelWorldMatrixInverse, normalize, positionGeometry, smoothstep, uniform, varying, vec2, vec3, vec4 } = T, noise = pictured as unknown as () => Q;

/** Where the storm has its middle: far behind him, so that its banks come over his head and his crown. The light stands nearer. */
const EYE = [0, -330], LIGHT = -70, /** Layers of the cloud, and metres between them. */ DEEP = 3, RISE = 46;
/** The roof of Cocytus: one ceiling of cloud that his wings have turned round him and torn. It is a storm seen from inside: banks that wind out from over his head, six rents in it where the six wings stroke, and what light there is comes from behind him and lies along their undersides.
 *  Its pattern is laid on the logarithm of the way from him, so that a bank is as long as it is broad wherever it hangs, and so that all of it can be driven outward for ever. */
export class Ceiling {
  readonly mesh: Mesh; /** How far it has been driven out, how far its rents stand open, and the ring that the last stroke sends through it: metres out, strength. */ private w = uniform(new Vector4(0, 0.2, 0, 0)) as Q; private fast = 0; private world: Object3D[] | null = null;
  constructor() {
    const m = new MeshBasicNodeMaterial(), W = this.w, dir = varying(positionGeometry) as Q, eye = varying(modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz) as Q; m.side = BackSide; m.fog = false; m.depthWrite = false; m.name = 'emperor:ceiling';
    m.positionNode = Fn(() => positionGeometry.mul(vec3(585, 585, 585)).add(modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz))();
    m.colorNode = Fn(() => {
      const d = normalize(dir).toVar(), up = d.y.max(0.012).toVar(), low = eye.y.add(64).max(128).toVar(), left = float(1).toVar(), sum = vec3(0).toVar(), light = halo.mul(1.35).add(haze.mul(0.35)).toVar();
      /** Of a point of the ceiling: [turn round the middle, logarithm of the way from there, metres from the light, metres from the lens]. */
      const place = (h: Q): Q => { const w = eye.xz.add(d.xz.mul(h.sub(eye.y).div(up).min(1500))).toVar(), p = w.sub(vec2(EYE[0], EYE[1])); return vec4(atan(p.x, p.y), log(length(p).max(30)), length(w.sub(vec2(0, LIGHT))), h.sub(eye.y).div(up)); };
      // Four turns of the pattern to the round; it winds as it goes out.
      const lay = (a: Q, l: Q, k: number, o: number): Q => noise().sample(vec2(a.add(l.mul(0.62)).mul(4 * k / (Math.PI * 2)), l.mul(4 * k / (Math.PI * 2)).sub(W.x.mul(k)).add(o)));
      for (let i = 0; i < DEEP; i++) {
        const h = low.add(i * RISE).toVar(), q = place(h).toVar(), a = q.x.toVar(), l = q.y.toVar(), r = q.z.toVar(), o = i * 0.37, k0 = i ? 2 : 1, n = lay(a, l, k0, 0.13 + o).toVar(), f = lay(a, l, 3 + i, 0.41 + o).toVar(), g = lay(a, l, 8, 0.77 + o).g;
        const from = a.abs(), way = (at0: number): Q => from.sub(at0).add(n.g.sub(0.5).mul(0.34)).add(f.r.sub(0.5).mul(0.2)).abs(), rent = smoothstep(W.y.mul(0.13).add(0.04), 0.0, way(0.16).min(way(0.52)).min(way(1.0))).mul(smoothstep(1100, 300, r)).mul(W.y.mul(0.65).add(0.35)), ring = smoothstep(90, 0, r.sub(W.z).abs()).mul(W.w);
        // The bellies hang: the lowest layers are only in the thickest of it.
        const thick = n.r.mul(0.76).add(f.g.mul(0.17)).add(g.mul(0.07)).toVar(), hang = float([0.5, 0.45, 0.4][i]).sub(ring.mul(0.09)).add(rent.mul(0.3)), body = smoothstep(hang, hang.add(0.17), thick).toVar();
        // Lit from him: what turns to him is bright, what is behind another bank is not.
        const nearer = lay(a, l.sub(0.06), k0, 0.13 + o).r.mul(0.76).add(lay(a, l.sub(0.025), 3 + i, 0.41 + o).g.mul(0.17)).add(g.mul(0.07)), edge = thick.sub(nearer).mul(5).add(0.34).clamp(0.04, 1.5), reach = exp(r.div(-250)).mul(1.15).add(0.13), lit = light.mul(edge).mul(reach).mul(0.5 + i * 0.25).add(light.mul(ring).mul(edge).mul(0.35)).add(haze.mul(0.42)).add(vec3(1.1, 0.24, 0.05).mul(roof).mul(smoothstep(0.55, 0.1, body)).mul(0.5));
        const far = exp(q.w.div(-620)).oneMinus(), c = mix(lit, haze, far.mul(0.85)), k = body.mul(0.88).mul(left); sum.addAssign(c.mul(k)); left.mulAssign(body.mul(0.88).oneMinus());
      }
      // Through the rents: a higher sky of the same wind, drawn out thin, that has more of his light in it than the storm has.
      const q = place(low.add(330)).toVar(), thin = lay(q.x, q.y.mul(0.45), 4, 0.2).r.mul(0.6).add(lay(q.x, q.y.mul(0.3), 9, 0.6).b.mul(0.5)), behind = light.mul(exp(q.z.div(-420))).mul(smoothstep(0.3, 0.8, thin).mul(0.75).add(0.2)).add(haze.mul(0.5)).add(vec3(1.5, 0.26, 0.04).mul(roof).mul(smoothstep(0.4, 0.75, thin)).mul(0.6)); sum.addAssign(mix(behind, haze, exp(q.w.div(-900)).oneMinus().mul(0.8)).mul(left));
      return vec4(mix(sum, haze, smoothstep(0.1, 0.0, d.y)), 1);
    })();
    this.mesh = drawn(new SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.54), m, 60); this.mesh.name = 'emperor-ceiling';
  }
  /** The level's own walls and roof stand where these do, and came through them in pieces with hard edges. Under the last sky there are none at all. */
  private clear(top: boolean) { if (!this.world) { let o: Object3D = this.mesh; while (o.parent) o = o.parent; const w = o.children.filter(c => c.userData.common); if (!w.length) return; this.world = w; } for (const o of this.world) o.visible = !top && !!((o as Mesh).material as MeshBasicNodeMaterial).transparent; }
  update(g: Emperor, dt: number, top: boolean) {
    const W = this.w.value as Vector4, blow = g.beat === 'blow', open = g.beat === 'opening', go = blow ? 0.05 + 0.11 * g.wind : open ? 0.022 : 0.0065; this.fast += (go - this.fast) * (1 - Math.exp(-dt * (go > this.fast ? 7 : 0.9))); W.x = (W.x + this.fast * dt) % 1; W.y += ((g.phase === 'gales' || g.phase === 'wound' ? 0.25 + 0.75 * clamp(g.spread, 0, 1) : 0.4) - W.y) * (1 - Math.exp(-dt * 2.2));
    if (open) { W.z = 60; W.w = Math.min(1, W.w + dt / 1.2); } else { W.z += dt * 210; W.w = Math.max(0, W.w - dt / 2.6); } this.clear(top);
  }
}
