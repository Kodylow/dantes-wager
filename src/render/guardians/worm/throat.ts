import { Group, Mesh, MeshStandardNodeMaterial, PointLight, Vector4, BufferAttribute, type BufferGeometry, type Material } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { M } from '../../../sim/guardians/worm/plan.ts';
import { K, type Worm } from '../../../sim/guardians/worm.ts';
import { rng } from '../../../sim/math.ts';
import type { Sim } from '../../../sim/sim.ts';
import { mx_noise_float } from '../../noise.ts';
import { finish, merge, noise, sheet, tube } from '../../props/gate/shape.ts';
import { loadScans, readScan } from '../../skins/scans.ts';
import { arm, Things } from '../minos/storm.ts';
import type { WormPart } from '../worm.ts';
import { cl, rgb, sm, V, WORM } from './shared.ts';
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { dot, exp, float, Fn, mix, normalize, sin, smoothstep, step, uniform, uniformArray, varying, vec3 } = T;
const H = M.throat, WIDE = H.w + 0.35, TALL = 3.6;

/** Inside the middle one: a wet red pipe that closes behind whatever goes down it, and everybody he has eaten standing in the walls of it. */
class Throat implements WormPart {
  readonly root = new Group(); private g: Worm; private wave = uniform(new Vector4(9, 0, 0, 0)) as N; private bile = uniform(-H.l) as N; private holes = [0, 1, 2].map(() => new Vector4(0, 0, 0, 0)); private hits: N; private meshes: Mesh[]; private arms: Things; private fangs: Mesh; private bite = uniform(new Vector4(0, 0, 0, 0)) as N; private lamps = [new PointLight(0xd8e6ff, 0, 17, 1.6), new PointLight(0xd8e6ff, 0, 17, 1.6), new PointLight(0xd8e6ff, 0, 24, 1.5)]; private coal = new PointLight(0xff3a1c, 0, 15, 1.7); private ax = V(); private sides: { a: number; z: number; s: number; r: number; l: number }[];
  constructor(g: Worm) {
    this.g = g; this.hits = uniformArray(this.holes, 'vec4'); const wall = new Mesh(this.pipe(), this.flesh()), sour = new Mesh(sheet(24, 90, (u, v) => [(u * 2 - 1) * (WIDE + 0.4), 0, -v * (H.l + 2)]), this.sick()); this.fangs = new Mesh(this.teeth(), this.ivory()); this.arms = new Things('arm', arm(), 170); const R = rng(633); this.sides = Array.from({ length: 170 }, () => { const s = R() < 0.5 ? -1 : 1; return { a: s * (0.42 + R() * 1.75), z: -1 - R() * (H.l - 2), s: 1 + R() * 0.55, r: R() * 6.28, l: R() }; });
    this.meshes = [wall, sour, this.fangs, this.arms.mesh]; wall.name = 'worm-throat'; sour.name = 'worm-bile'; this.fangs.name = 'worm-fangs'; for (const m of this.meshes) { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; this.root.add(m); } this.root.add(...this.lamps, this.coal); this.root.position.y = H.y; this.root.name = 'worm-throat';
  }
  dispose() { for (const m of this.meshes) { m.geometry.dispose(); (m.material as Material).dispose(); } for (const l of [...this.lamps, this.coal]) l.dispose(); }
  /** The floor stays flat enough to stand on; all the rest is round, folded, and closed at both ends. */
  private pipe(): BufferGeometry { return sheet(96, 330, (u, v) => { const a = -Math.PI / 2 + u * Math.PI * 2, z = 1.4 - v * (H.l + 4), c = Math.cos(a), s = Math.sin(a), end = sm(cl((z + H.l + 0.4) / 1.8)) * sm(cl((1.1 - z) / 1.6)), low = s < -0.35 ? 1 : 0, fold = 0.24 * noise(c * 2.4, s * 2.4, z * 0.55) + 0.16 * Math.sin(z * 2.1 + Math.sin(a * 3) * 0.8 + noise(c, s, z * 0.2) * 3), r = 1 + (low ? 0.02 : fold * 0.42 * sm((s + 0.35) / 0.4)); const x = Math.sign(c) * Math.abs(c) ** 0.72 * WIDE * r * end, y0 = TALL * 0.92 + s * TALL * r; return [x, Math.max(-0.03 + (low ? noise(x * 1.1, 2, z * 1.1) * 0.05 : 0), y0) * (end * 0.9 + 0.1), z]; }); }
  private flesh(): MeshStandardNodeMaterial {
    void loadScans(); const m = new MeshStandardNodeMaterial({ side: 2 }), P = varying(vec3(0)) as N, NN = varying(vec3(0, 1, 0)) as N, hole = varying(float(0)) as N, t = WORM.time;
    m.positionNode = Fn(() => {
      const p = T.positionGeometry, n = T.normalGeometry, up = smoothstep(0.15, 1.6, p.y), d = p.z.sub(this.wave.x), squeeze = exp(d.div(1.5).pow(2).negate()).mul(this.wave.y), slow = sin(p.z.mul(0.55).add(t.mul(1.7))).mul(0.14).add(sin(p.z.mul(0.21).sub(t.mul(0.9))).mul(0.12)), in0 = vec3(p.x.mul(-1), float(2.6).sub(p.y), 0).toVar(), o = p.add(in0.mul(squeeze.mul(0.42).add(slow.mul(0.32))).mul(up)).toVar(), wide = float(0).toVar();
      T.Loop(3, ({ i }: N) => { const h = this.hits.element(i), q = p.sub(vec3(h.x, 3.1, h.z)).mul(vec3(1, 0.8, 1)); wide.addAssign(smoothstep(1.9, 0.7, T.length(q)).mul(h.w)); }); o.addAssign(normalize(vec3(p.x, 0.4, 0)).mul(wide.mul(1.5))); hole.assign(wide); P.assign(p); NN.assign(n); return o; })();
    const n = normalize(NN), w0 = T.pow(T.abs(n), vec3(4)), w = w0.div(w0.x.add(w0.y).add(w0.z)), slow = mx_noise_float(P.mul(0.5)).mul(0.5).add(0.5), a = readScan('rock', P, w, slow, 1.7), lum = dot(a.c, vec3(0.3, 0.59, 0.11)), veins = (k: number, w: number): N => { const q = P.mul(vec3(k, k, k * 0.6)).add(mx_noise_float(P.mul(k * 1.9)).mul(0.35)), thick = mx_noise_float(P.mul(k * 0.45).add(9)).mul(0.5).add(0.45); return smoothstep(float(w).mul(thick), 0, T.abs(mx_noise_float(q))).mul(smoothstep(0.35, 0.7, thick)); }, vein = veins(0.75, 0.13).max(veins(2.3, 0.12).mul(0.6)), fold = mx_noise_float(P.mul(vec3(0.5, 0.5, 2.1))).mul(0.5).add(0.5), slime = smoothstep(0.1, 0.5, mx_noise_float(P.mul(0.8).add(vec3(0, t.mul(0.1), 0)))), deep = smoothstep(0.5, 0.1, lum);
    const c = mix(mix(rgb(0x0e0202), rgb(0x431510), lum.mul(0.9).add(slow.mul(0.35)).mul(fold.mul(0.8).add(0.35)).clamp(0, 1)), rgb(0x1d0410), vein.mul(0.75)); m.colorNode = mix(mix(c, rgb(0x130302), deep.mul(0.7)), rgb(0x3a2c22), slime.mul(0.16)); m.aoNode = fold.mul(0.7).add(0.3); m.roughnessNode = mix(float(0.52), float(0.2), slime); m.normalNode = T.transformNormalToView(normalize(n.sub(a.g.mul(0.9)))).mul(T.faceDirection);
    // What light there is comes through where they have bitten; near the holes the flesh itself is lit through, as a hand is before a lamp.
    const lit = float(0).toVar(); m.emissiveNode = Fn(() => { T.Loop(3, ({ i }: N) => { const h = this.hits.element(i), q = P.sub(vec3(h.x, 3.1, h.z)); lit.addAssign(exp(T.length(q).mul(-0.75)).mul(h.w)); }); return vec3(0.85, 0.16, 0.07).mul(lit.mul(0.5)).mul(lum.mul(1.4).add(0.2)).add(vec3(0.75, 0.88, 1).mul(smoothstep(0.82, 1, hole)).mul(2.6)).add(vec3(0.055, 0.008, 0.005).mul(lum)); })(); m.name = 'worm:throat'; return m;
  }
  /** What he has drunk, coming up after. */
  private sick(): MeshStandardNodeMaterial {
    const m = new MeshStandardNodeMaterial({ side: 2, roughness: 0.08 }), P = varying(vec3(0)) as N, t = WORM.time, front = (z: N): N => smoothstep(0.4, -7, z.sub(this.bile)); m.positionNode = Fn(() => { const p = T.positionGeometry, h = front(p.z), y = h.mul(1.5).sub(0.35).add(sin(p.z.mul(0.9).add(t.mul(2.3)).add(p.x)).mul(0.09)).add(mx_noise_float(vec3(p.x.mul(0.7), p.z.mul(0.7), t)).mul(0.2)); P.assign(vec3(p.x, y, p.z)); return P; })();
    const e = 0.2, f = (q: N): N => mx_noise_float(vec3(q.x.mul(1.3), q.z.mul(1.3), t.mul(0.9))).add(mx_noise_float(vec3(q.x.mul(4), q.z.mul(4), t.mul(1.7))).mul(0.3)), h0 = f(P).toVar(), n = normalize(vec3(h0.sub(f(P.add(vec3(e, 0, 0)))).mul(1.4), 1, h0.sub(f(P.add(vec3(0, 0, e)))).mul(1.4))), scum = smoothstep(0.35, 0.7, h0.add(smoothstep(-3, 0, P.z.sub(this.bile)).mul(0.5))); m.colorNode = mix(rgb(0x0d0b03), rgb(0x9a8a3c), scum); m.roughnessNode = mix(float(0.07), float(0.6), scum); m.emissiveNode = vec3(0.1, 0.085, 0.01).mul(scum.mul(0.5).add(0.12)); m.normalNode = T.transformNormalToView(n); m.name = 'worm:bile'; return m;
  }
  /** The teeth of the other two, coming through the wall: four and four, crooked, each longer than a man. */
  private teeth(): BufferGeometry {
    const out: BufferGeometry[] = []; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z = (i - 2) * 1.02 + s * 0.3, l = [2.2, 3.9, 2.6, 3.4, 1.8][i], x = s * 5.4, g = tube([[x, 3.4 + (i % 2) * 0.5, z, 0.5], [x - s * l * 0.4, 3.3 + (i % 2) * 0.3, z + 0.06, 0.44], [x - s * l * 0.75, 2.85, z + 0.14, 0.3], [x - s * l, 2.1, z + 0.2, 0.03]], 12), n = g.getAttribute('position').count; const f = finish(g); f.setAttribute('ao', new BufferAttribute(new Float32Array(f.getAttribute('position').count).fill(s), 1)); void n; out.push(f); } return merge(out);
  }
  private ivory(): MeshStandardNodeMaterial { const m = new MeshStandardNodeMaterial({ roughness: 0.28 }), P = varying(T.positionGeometry) as N, s = T.attribute('ao', 'float'), B = this.bite; m.positionNode = Fn(() => { const p = T.positionGeometry; return p.add(vec3(s.mul(B.y.oneMinus()).mul(4.6).add(B.x), 0, B.z)); })(); const grain = mx_noise_float(P.mul(vec3(1.5, 9, 9))).mul(0.5).add(0.5), root = smoothstep(2, 4.6, T.abs(P.x)); m.colorNode = mix(mix(rgb(0xb9a988), rgb(0x6d5a3c), grain), rgb(0x3a0f0a), root.mul(0.8)); m.name = 'worm:fang'; return m; }

  update(_sim: Sim, dt: number) {
    const g = this.g, on = g.phase === 'throat' || g.ride?.id === 'gulp' && g.ride.step === 2; this.root.visible = on; for (const l of this.lamps) if (!on) l.intensity = 0; if (!on) { this.coal.intensity = 0; return; }
    const S = g.acts.find(a => a.kind === 'swallow'), F = g.acts.find(a => a.kind === 'fangs'), w = this.wave.value as Vector4, t = g.since; w.x = S ? S.u : 9; w.y += ((S ? S.t < K.swallow.tell ? 0.35 : 1 : 0) - w.y) * Math.min(1, dt * 8); this.bile.value = g.bile;
    this.holes.forEach((h, i) => { h.x = i % 2 ? -WIDE : WIDE; if (i === 2) h.x = WIDE; h.z = g.gaps[i]; h.w += ((g.holes[i] ? 1 : 0) - h.w) * Math.min(1, dt * 9); const l = this.lamps[i], k = i === 2 && g.ride?.id === 'burst' ? 2 : 1; l.position.set(h.x * 0.72, 3.2, h.z); l.intensity = h.w * (i === 2 ? 60 : 40) * k * (0.9 + 0.1 * Math.sin(t * 13 + i)); });
    const b = this.bite.value as Vector4; if (F) { const u = F.t - K.fangs.tell; b.x = 0; b.z = F.at.z; b.y = u < 0 ? 0.3 * sm(F.t / K.fangs.tell) + 0.03 * Math.sin(F.t * 40) : u < K.fangs.lie - 0.4 ? 1 : cl(1 - (u - K.fangs.lie + 0.4) / 0.4); } else b.y = 0; this.fangs.visible = !!F;
    const P = g.mine(_sim.player.p); this.coal.position.set(P.x * 0.4, 2.7, P.z - 3); this.coal.intensity = 7 + 2 * Math.sin(t * 1.7);
    // They stand in the walls to the armpits and take hold of whatever goes by.
    this.arms.begin(); for (const q of this.sides) { if (g.holes[2] && q.a > 0 && Math.abs(q.z - g.gap) < 3) continue; const c = Math.cos(q.a - Math.PI / 2 + Math.PI), s = Math.sin(q.a + Math.PI / 2 - Math.PI * 0), x0 = Math.sign(Math.sin(q.a)) * Math.abs(Math.sin(q.a)) ** 0.72 * WIDE, y0 = TALL * 0.92 + Math.cos(q.a) * TALL * -1, near = cl(1 - Math.abs(q.z - P.z) / 5), sq = Math.exp(-(((q.z - w.x) / 1.5) ** 2)) * w.y; void c; void s; const out = 0.35 - 0.2 * near - 0.8 * sq + 0.12 * Math.sin(t * (1 + q.l) + q.r), x = x0 * (1.07 + out * 0.12), y = Math.max(0.1, y0 + (y0 - TALL * 0.92) * 0.07); this.ax.set(-Math.sin(q.a) * (0.9 + near * 0.6) + 0.35 * Math.sin(t * 1.3 + q.r), Math.cos(q.a) * 0.55 + 0.3 * Math.sin(t * 0.9 + q.r), (P.z - q.z) * 0.22 * near + 0.4 * Math.sin(t * 1.1 + q.r * 2)).normalize(); this.arms.aim(x, y, q.z, this.ax, q.r + Math.sin(t * 2 + q.r) * 0.4, q.s * (q.z < P.z - 1.5 && q.z > P.z - 9 && Math.abs(x0) > 1.6 ? 0.75 : 1.25)); } this.arms.end(); void step;
  }
}
export const wormThroat = (g: Worm): WormPart => new Throat(g);
