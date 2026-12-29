/** The way down: "Down upon the shaggy flank he clambered, between the thick hair and the frozen crust" (34.74-75). And two legs that stand in the air. */
import { DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import type { Emperor } from '../../../sim/guardians/emperor.ts';
import { E } from '../../../sim/guardians/emperor/plan.ts';
import { section, trunk } from '../../../levels/dis/shape.ts';
import { fbm, limb, noise, ridge, skinOf, smin, type Field } from '../../props/dis/geo.ts';
import { calm, cl, dice, fog, hide, mesh, mixn, near, pic, ramp, sm, told, tsl, V, type N } from './body-kit.ts';
import { Soup } from './body-soup.ts';
const { abs, attribute, float, Fn, max, mix, normalGeometry, normalLocal, normalize, positionGeometry, sin, cos, texture, transformNormalToView, uniform, varying, vec2, vec3 } = tsl;

const FOOT = E.hip - 6; /** How far out his skin is beside Dante's way; `z` across it from the middle. */
const wayX = (y: number) => E.flank.x + 1.2 * Math.sin(y * 0.09) - 0.95, bend = (z: number) => { const d = Math.max(0, Math.abs(z) - 9); return -d * d * 0.028; };
export class Flank {
  readonly root = new Group(); private side: Mesh; private hair: Mesh; private legs = new Group(); private at = uniform(V(0, 40, 0)) as N & { value: Vector3 }; private wind = uniform(0) as N & { value: number }; private whole = uniform(0) as N & { value: number };
  constructor() {
    this.root.name = 'emperor-flank'; const s = new Soup({}); s.sheet(150, 150, (u, v, to) => {
      // More of the grid goes to the side that is seen from a hand's breadth.
      const t = ((u - 0.5) * 2) * Math.PI, w = t - 0.72 * Math.sin(t), y = mixn(62, -98, v), { a, b } = trunk(Math.min(46, Math.max(E.hip, y))), r = section(a, b, w), x = Math.cos(w) * r, z = Math.sin(w) * r, k = x > 0 ? sm((25 - Math.abs(z - E.flank.z)) / 9) : 0;
      // Ribs down to the last of them, then the pinch of the waist and the crest of the hip.
      const ribs = Math.max(0, Math.sin(y * 0.52 + z * 0.12 + 0.8 * noise(z * 0.09, y * 0.05, 2))) * sm((y + 16) / 10) * 0.75, crest = 1.5 * Math.exp(-(((y + 68 - z * 0.12) / 6) ** 2)), cut = 0.45 * ridge(z * 0.09, y * 0.055, 4) + 0.22 * fbm(z * 0.4, y * 0.4, 3); const near_ = wayX(y) + bend(z - E.flank.z) - 0.55 + Math.min(0.5, ribs * 0.6 + cut * 0.6) + crest * sm((Math.abs(z - E.flank.z) - 5) / 6); to.set(mixn(x + cut, near_, k), y, z);
    }, {}, true); this.side = mesh(s.done(), hide({ size: 0.8, white: 0.45, mask: p => (this.whole as N).greaterThan(0.5).or(p.y.lessThan(1)) }), 'flank'); this.hair = this.hanks(); this.root.add(this.side, this.hair, this.legs); this.stand(); this.legs.visible = this.hair.visible = false;
  }
  /** Matted hair in hanks, drawn only about Dante: as he goes down, what is left above is hung again below. */
  private hanks() {
    const r = dice(4711), s = new Soup({ aRope: 3 }), COUNT = 620, SPAN = 66; for (let i = 0; i < 10; i++) { const x = (r() - 0.5) * 0.6, z = (r() - 0.5) * 1.1, w = r() * 6, k = 0.038 + r() * 0.045, l = 0.72 + r() * 0.28; s.tube((v, to) => { const c = 1 - 0.55 * v; to.set(0.06 + x * 0.4 * c + 0.1 * Math.sin(v * 7 + w), -v * l, z * c + 0.11 * Math.sin(v * 9 + w * 2)); }, (v, a) => k * (0.75 + 0.5 * Math.sin(Math.min(1, v * 1.4) * Math.PI * 0.72)) * (v > 0.9 ? 0.75 : 1) * (1 + 0.28 * Math.sin(a * 3 + v * 11 + w)) * (v > 0.985 ? 0.15 : 1) * (1 - 0.45 * v), 3, 10, { aRope: (u, v) => [v, i + w, u] }); }
    const f = s.done(), g = new InstancedBufferGeometry(); for (const k of Object.keys(f.attributes)) g.setAttribute(k, f.getAttribute(k)); g.setIndex(f.index); g.instanceCount = COUNT; const A = new Float32Array(COUNT * 4), B = new Float32Array(COUNT * 2); for (let i = 0; i < COUNT; i++) { const side = r() < 0.72; A.set([(side ? (r() - 0.5) * 22 : (r() - 0.5) * 46), (i + r()) / COUNT * SPAN, 4.2 + r() * r() * 6.5, r()], i * 4); B.set([(r() - 0.5) * 0.9, 0.7 + r() * 0.9], i * 2); } g.setAttribute('aRoot', new InstancedBufferAttribute(A, 4)); g.setAttribute('aLie', new InstancedBufferAttribute(B, 2));
    const m = new MeshStandardNodeMaterial({ side: DoubleSide }), Q = attribute('aRoot', 'vec4') as N, L = attribute('aLie', 'vec2') as N, C = attribute('aRope', 'vec3') as N, c = varying(C) as N, q = varying(Q) as N, base = (this.at as N).y.sub(SPAN / 2 + 12), y0 = Q.y.add(base.sub(Q.y).div(SPAN).ceil().mul(SPAN)), v = C.x;
    m.positionNode = Fn(() => {
      const p = positionGeometry, a = L.x.add(sin(told.time.mul(0.8).add(Q.w.mul(20))).mul(0.035)).add((this.wind as N).mul(sin(told.time.mul(5.2).add(Q.w.mul(30)).add(y0)).mul(0.22).sub(0.55)).mul(v)), wide = L.y, hx = p.x.mul(wide), hz = p.z.mul(wide), down = p.y.mul(Q.z), z = Q.x.add(hz.mul(cos(a))).sub(down.mul(sin(a))), y = y0.add(down.mul(cos(a))).add(hz.mul(sin(a))), d = abs(z).sub(9).max(0), skin = sin(y.mul(0.09)).mul(1.2).add(E.flank.x - 1.35).sub(d.mul(d).mul(0.028)), lift = v.mul(v.oneMinus()).mul(1.1).add((this.wind as N).mul(v).mul(0.8)).add(v.mul(0.14)), n0 = normalGeometry;
      normalLocal.assign(normalize(vec3(n0.x, n0.y.mul(cos(a)).add(n0.z.mul(sin(a))), n0.z.mul(cos(a)).sub(n0.y.mul(sin(a)))).add(vec3(0.35, 0, z.mul(0.02))))); return vec3(skin.add(hx).add(lift.mul(mix(float(0.5), float(1), Q.w))), y, z.add(E.flank.z));
    })();
    const u = vec2(c.z.mul(3).add(c.y), c.x.mul(0.35).add(q.w)), strand = texture(pic('scar'), vec2(c.z.mul(1.7).add(c.y.mul(0.3)), c.x.mul(0.22).add(q.w.mul(3)))), n = fog(u.mul(0.9)), tip = ramp(0.74, 1.02, c.x.add(n.g.sub(0.5).mul(0.35))), rime = ramp(0.52, 0.72, n.r.add(q.w.mul(0.12)).add(c.x.mul(0.1))).mul(0.5), col = mix(vec3(0.013, 0.009, 0.0085), vec3(0.095, 0.062, 0.044), strand.b.mul(0.9).mul(q.w.mul(0.6).add(0.5)));
    m.colorNode = mix(mix(col, vec3(0.4, 0.47, 0.53), rime), vec3(0.27, 0.35, 0.4), tip.mul(0.7)); m.roughnessNode = mix(mix(float(0.52), float(0.85), rime), float(0.12), tip); m.metalnessNode = float(0); m.emissiveNode = vec3(0.03, 0.07, 0.085).mul(tip); m.normalNode = normalize(transformNormalToView(normalize((varying(normalLocal) as N).add(vec3(strand.x.sub(0.5), strand.y.sub(0.5), strand.x.sub(0.5)).mul(1.1))))); void max; const o = new Mesh(g, calm(m)); o.name = 'emperor-hair'; o.frustumCulled = false; o.receiveShadow = true; return o;
  }
  /** "I beheld him upward hold his legs" (34.90). Here the world has turned: they grow out of the floor of the cave. */
  private stand() {
    const s = new Soup({}), path = [[18.5, -10, 0, 18, 23], [19.5, 4, 0, 18.6, 23.5], [21, 24, 1.5, 17.6, 21.5], [23.5, 42, 5, 14.6, 17], [25.5, 56, 9.5, 12.4, 14], [26.5, 66, 11, 12.6, 14.2], [28, 78, 7, 11.4, 13.4], [29.5, 96, 0, 9.4, 11.4], [31, 114, -5, 6.4, 8], [31.5, 124, -6, 6.6, 8.4]];
    for (const k of [-1, 1]) s.sheet(60, 70, (u, v, to) => { const f = v * (path.length - 1.0001), i = Math.floor(f), e = sm(f - i), q = (j: number) => mixn(path[i][j], path[i + 1][j], e), t = u * 6.2832, c = Math.cos(t), z = Math.sin(t), r = section(q(3), q(4), t, 2.6) * (1 + 0.06 * fbm(c * 3 + k * 9, v * 9, z * 3) + 0.035 * ridge(c * 2, v * 5, z * 2)); to.set(k * q(0) + c * r, FOOT + q(1), -q(2) + z * r); }, {}, false);
    const legs = mesh(s.done(), hide({ size: 0.7, white: 0.5 }), 'legs'), foot = (k: number) => { const x = k * 31.5, y = FOOT + 124, parts: Field[] = [limb(x, y - 6, 5, x, y + 5, -3, 7.4, 6.4), limb(x, y + 4, 4, x + k * 3, y + 9, -26, 6, 4.4), limb(x, y + 3, 7, x, y + 8, 15, 5.2, 4.2)], toes = [-2, -1, 0, 1, 2].map(i => limb(x + k * 3 + i * 2.5, y + 8.5, -24, x + k * 3 + i * 4.1, y + 7 - Math.abs(i), -37 + Math.abs(i) * 2, 2.5, 0.8)); return skinOf((a, b, c) => { let d = 1e9; for (const p of parts) d = smin(d, p(a, b, c), 4); for (const p of toes) d = smin(d, p(a, b, c), 1.4); return d + 0.3 * ridge(a * 0.3, b * 0.4, c * 0.3); }, [x - 17, y - 16, -44], [x + 17, y + 18, 24], 1.3); };
    this.legs.add(legs, ...[-1, 1].map(k => mesh(foot(k), legs.material as MeshStandardNodeMaterial, 'foot'))); this.legs.name = 'emperor-legs';
  }
  update(g: Emperor, dt: number, lift: number) {
    const down = g.phase === 'descent', won = g.phase === 'won'; this.whole.value = down ? 1 : 0; this.side.visible = !won && (down || lift > 1); this.hair.visible = down; this.legs.visible = won; this.at.value.y = g.drop.y; this.wind.value += (g.wind - this.wind.value) * near(dt, 8);
    this.side.position.set(down ? 0.12 * Math.sin(told.time.value * 1.3) : 0, down ? 0 : lift, 0); this.legs.rotation.z = Math.sin(told.time.value * 0.21) * 0.004;
  }
}
void cl;
