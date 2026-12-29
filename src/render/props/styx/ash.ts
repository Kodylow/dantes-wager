import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector4 } from 'three/webgpu';
import { attribute, cameraPosition, color, cross, float, max, mix, positionGeometry, pow, smoothstep, uniformArray, uv, vec3 } from 'three/tsl';
import { mx_noise_vec3 } from '../../noise.ts';

/** What is left of them: each body gives off so many flakes, white with light at first, then gold, then grey, and they rise and do not come down.
 *  One draw for all, worked out on the card from where each body stood and how many seconds ago it began to burn. */
export class Ash {
  readonly mesh: Mesh; private at: Vector4[];
  constructor(r: () => number, bodies: number, each = 100) {
    this.at = Array.from({ length: bodies }, () => new Vector4(0, -90, 0, -1)); const n = bodies * each, g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1), a = new Float32Array(n * 4), b = new Float32Array(n * 4);
    g.index = q.index; for (const k of ['position', 'uv', 'normal']) g.setAttribute(k, q.attributes[k]!); g.instanceCount = n;
    for (let i = 0; i < n; i++) { a.set([i % bodies, r() * 6.283, r(), r()], i * 4); b.set([r(), r(), r(), r()], i * 4); } g.setAttribute('flakeA', new InstancedBufferAttribute(a, 4)); g.setAttribute('flakeB', new InstancedBufferAttribute(b, 4));
    const A = attribute<'vec4'>('flakeA', 'vec4'), B = attribute<'vec4'>('flakeB', 'vec4'), body = uniformArray<'vec4'>(this.at, 'vec4').element(A.x.toInt()), m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
    // The breast goes first and the hands and feet last, as on the bodies themselves (assets/crowd.ts).
    const h = A.z.mul(2.35), born = h.sub(1.35).abs().mul(0.42).add(B.x.mul(0.35)).add(0.15), age = body.w.sub(born), life = B.y.mul(2.2).add(1.3), u = age.div(life), on = age.greaterThan(0).and(u.lessThan(1)).and(body.w.greaterThan(0));
    const out = vec3(A.y.cos(), 0, A.y.sin()), t = max(age, 0), puff = t.mul(-2.4).exp().oneMinus(), start = body.xyz.add(out.mul(B.z.mul(0.3).add(0.12))).add(vec3(0, h, 0));
    const p = start.add(out.mul(puff.mul(B.w.mul(1.1).add(0.15)))).add(vec3(0, t.mul(0.35).add(t.mul(t).mul(B.w.mul(0.35).add(0.12))), 0)).add(mx_noise_vec3(start.mul(0.7).add(vec3(0, t.mul(0.5), B.x.mul(3)))).mul(t).mul(0.55));
    const to = cameraPosition.sub(p).normalize(), side = cross(vec3(0, 1, 0), to).normalize(), up = cross(to, side), spin = t.mul(B.x.mul(5).add(1)).add(A.y), c = spin.cos(), s = spin.sin(), x = positionGeometry.x, y = positionGeometry.y.mul(B.y.mul(0.7).add(0.35));
    const size = on.select(pow(B.z, 3).mul(0.1).add(0.018).mul(smoothstep(1, 0.6, u)), float(0)); m.positionNode = p.add(side.mul(x.mul(c).sub(y.mul(s)).mul(size))).add(up.mul(x.mul(s).add(y.mul(c)).mul(size)));
    const cool = u.toVarying(), d = uv().sub(0.5).length(); m.colorNode = mix(mix(color(0xfff3d2).mul(2.6), color(0xffa648).mul(1.6), smoothstep(0, 0.22, cool)), color(0x8d8478).mul(0.55), smoothstep(0.18, 0.6, cool)); m.opacityNode = smoothstep(0.5, 0.36, d).mul(smoothstep(1, 0.7, cool));
    this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  /** Body `i` stands at `x, y, z` and began to burn `age` seconds ago; below nought not yet. */
  set(i: number, x: number, y: number, z: number, age: number) { this.at[i]?.set(x, y, z, age); }
}
