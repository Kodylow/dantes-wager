import { BackSide, BufferAttribute, BufferGeometry, Color, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, SphereGeometry, Vector3, Vector4, type Material } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Charon } from '../../../sim/guardians/charon.ts';
import { M, SOULS } from '../../../sim/guardians/charon/plan.ts';
import { rng } from '../../../sim/math.ts';
import type { Sim } from '../../../sim/sim.ts';
import type { CharonPart } from '../charon.ts';
import { BARE, filmed } from '../../assets/crowd.ts';
import { ready } from '../../assets/index.ts';
import { mx_fractal_noise_float, mx_noise_float } from '../../noise.ts';
import { U as CROWD, waiting } from '../../props/gate/crowd.ts';
import { fbm, finish, merge, noise, sheet, tube } from '../../props/gate/shape.ts';
import { loadScans, readScan } from '../../skins/scans.ts';
import { heeled, SHIP } from './ship.ts';
type N = any; const T = TSL as unknown as Record<keyof typeof TSL, N>;
const { abs, attribute, dot, exp, float, Fn, fract, max, min, mix, normalize, sin, cos, smoothstep, step, uniform, uniformArray, varying, vec2, vec3 } = T;
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

/** How high this shore is: a shelf of trodden mud at the foot of a cliff, and nothing behind it but the way they came. */
const landY = (x: number, z: number) => { const edge = z - 40 - 5 * noise(x * 0.05, 1, 3) - 2 * noise(x * 0.19, 4, 3), k = Math.min(1, Math.max(0, (edge + 4) / 8)), back = Math.max(0, edge - 34 - 9 * noise(x * 0.04, 9, 1)); return -9 + 8.4 * k * k * (3 - 2 * k) + 0.5 * fbm(x * 0.12, 0, z * 0.12) + back * 1.7 + back * 0.6 * fbm(x * 0.05, 2, z * 0.05); };

/** Acheron: black, slow and thick; it breaks white on whatever stands in it, it boils up between the halves of the ship, and at the end the whole bed of it shakes. */
class River implements CharonPart {
  readonly root = new Group(); private g: Charon; private meshes: Mesh[] = []; private him = uniform(new Vector4(0, -33, 1, 0)) as N; private oar = uniform(new Vector4(0, 0, 0, 0)) as N; private gone = Array.from({ length: SOULS.length }, () => new Vector4()); private crowd: ReturnType<typeof waiting>; private aboard: Mesh | null; private near = V(); private way = V(); private shed = 0;
  constructor(g: Charon) {
    this.g = g; const r = rng(383); const sky = this.sky(), water = this.water(), land = this.land(r); this.meshes.push(sky, water, ...land);
    const spots: [number, number, number, number, number][] = []; for (let i = 0; i < 620; i++) { const s = r() < 0.5 ? -1 : 1, x = s * (i < 200 ? 4.5 + r() * 20 : 6 + r() ** 0.8 * 78), z = 43 + r() ** 1.5 * 30 + Math.abs(x) * 0.03, y = landY(x, z); if (y > -1.4 && y < 3) spots.push([x, y, z, (r() - 0.5) * 0.9 + x * 0.006, i % 9 === 0 && z < 50 ? r() : -1]); } this.crowd = waiting(spots, r); this.meshes.push(...this.crowd.o); this.aboard = this.souls(); if (this.aboard) this.meshes.push(this.aboard); this.root.add(...this.meshes); this.root.name = 'charon-river';
  }
  dispose() { for (const m of this.meshes) { m.geometry.dispose(); (m.material as Material).dispose(); } }

  private water(): Mesh {
    const P: number[] = [], I: number[] = [], A = 150, B = 120; for (let j = 0; j <= B; j++) { const r = j ? 0.5 + 58 * (j / B) + 560 * (j / B) ** 5 : 0; for (let i = 0; i <= A; i++) { const a = i / A * Math.PI * 2; P.push(Math.cos(a) * r, 0, Math.sin(a) * r - 4); } } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(P.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
    const m = new MeshPhysicalNodeMaterial({ metalness: 0, specularIntensity: 0.9 }), U = SHIP, t = U.time, W = varying(vec3(0)) as N, vF = varying(float(0)) as N, H = this.him, O = this.oar;
    // Long low swells going by, with others across them; when the ground shakes they stand up all at once.
    const swell = (q: N): N => sin(q.x.mul(0.11).add(q.y.mul(0.05)).add(t.mul(0.7))).mul(0.24).add(sin(q.y.mul(0.17).sub(q.x.mul(0.09)).add(t.mul(0.93))).mul(0.17)).add(mx_noise_float(vec3(q.x.mul(0.13), q.y.mul(0.13), t.mul(0.21))).mul(0.55)).mul(U.quake.mul(1.9).add(1)).add(mx_noise_float(vec3(q.x.mul(0.5), q.y.mul(0.5), t.mul(3.4))).mul(U.quake).mul(0.8));
    const boil = (q: N): N => { const r2 = dot(q.mul(vec2(0.12, 0.13)), q.mul(vec2(0.12, 0.13))); return U.flood.sub(M.water).mul(exp(r2.negate())).mul(mx_noise_float(vec3(q.x.mul(0.45), q.y.mul(0.45), t.mul(1.6))).mul(0.16).add(1)); };
    const about = (q: N, c: N, r: number): N => q.sub(c).length().sub(r);
    const high = (q: N): N => { const d = about(q, H.xy, 4.6), bow = exp(d.max(0).mul(-0.5)).mul(H.z).mul(sin(d.mul(1.3).sub(t.mul(4))).mul(0.4).add(0.9)); return float(M.water).add(swell(q)).add(boil(q)).add(bow.mul(0.7)); };
    m.positionNode = Fn(() => { const p = T.positionGeometry, q = p.xz, h = high(q).toVar(); W.assign(vec3(p.x, h, p.z)); vF.assign(boil(q)); return vec3(p.x, h, p.z); })();
    const q = W.xz, e = 0.35, fine = (a: N) => mx_noise_float(vec3(a.x.mul(0.9), a.y.mul(0.55), t.mul(0.55))).mul(0.55).add(mx_noise_float(vec3(a.x.mul(2.6), a.y.mul(2), t.mul(0.95))).mul(0.2)), hi = (a: N) => high(a).add(fine(a).mul(0.32)), h0 = hi(q).toVar(), near = smoothstep(150, 25, T.length(T.cameraPosition.sub(T.positionWorld))), nx = hi(q.add(vec2(e, 0))).sub(h0).div(e), nz = hi(q.add(vec2(0, e))).sub(h0).div(e), n = normalize(vec3(nx.negate().mul(near.mul(0.8).add(0.2)), 1, nz.negate().mul(near.mul(0.8).add(0.2))));
    // White: along her sides while she floats, round the two halves, round his waist, where the oar goes in, and out of what boils.
    const whole = smoothstep(0.15, 0, U.broken), box = (a: N, c: N, b: N): N => { const d = abs(a.sub(c)).sub(b); return T.length(max(d, 0)).add(min(max(d.x, d.y), 0)); }, side = min(box(q, vec2(0, 0), vec2(6.9, 26)).add(whole.oneMinus().mul(50)), min(box(q, vec2(0, -9.6), vec2(7, 2.6)), box(q, vec2(0, 9.6), vec2(7, 2.6))).add(smoothstep(0.4, 0.8, U.broken).oneMinus().mul(50)).add(U.over.mul(60))), keel = box(q, vec2(0, 0), vec2(6.6, 13)).add(smoothstep(0.7, 1, U.over).oneMinus().mul(60));
    const lace = mx_noise_float(vec3(q.x.mul(1.1), q.y.mul(1.1), t.mul(0.5))).add(mx_noise_float(vec3(q.x.mul(3.1), q.y.mul(3.1), t.mul(0.8))).mul(0.5)).toVar(), rim = (d: N, w: number): N => smoothstep(w, 0, d.max(0).add(lace.mul(w * 0.45))), foam = max(max(rim(side, 1.7), rim(keel, 1.9)), max(rim(about(q, H.xy, 4.2), 2.6).mul(H.z.mul(0.75).add(0.25)), rim(about(q, O.xy, 0.4), 2.4).mul(O.z))).add(smoothstep(0.35, 0.8, lace.add(vF.mul(0.16))).mul(smoothstep(0.4, 3, vF)).mul(0.7)).add(smoothstep(0.45, 0.8, lace).mul(U.quake).mul(0.6)).clamp(0, 1).toVar(), streak = smoothstep(0.5, 0.75, mx_noise_float(vec3(q.x.mul(0.5), q.y.mul(0.09), t.mul(0.12))).add(lace.mul(0.25))).mul(0.16);
    const body = mix(vec3(0.004, 0.0065, 0.007), vec3(0.03, 0.041, 0.034), smoothstep(-0.7, 1.1, h0.sub(M.water).sub(vF))); m.colorNode = mix(body, vec3(0.36, 0.38, 0.35), max(foam.mul(smoothstep(-0.55, 0.35, lace).mul(0.75).add(0.25)), streak)); m.roughnessNode = mix(float(0.13), float(0.75), max(foam, streak)); m.normalNode = T.transformNormalToView(n);
    // Red light comes up off it, and his two coals lie on it in a broken path.
    const coal = exp(abs(q.x.sub(H.x).sub(n.x.mul(9))).mul(-0.4)).mul(exp(abs(q.y.sub(H.y)).mul(-0.06))).mul(H.w); m.emissiveNode = vec3(0.5, 0.03, 0.008).mul(U.flash).mul(smoothstep(-0.2, 0.9, n.x.mul(2).add(n.z).add(0.4))).mul(0.6).add(vec3(0.5, 0.11, 0.025).mul(coal).mul(smoothstep(0.02, 0.3, n.x.add(n.z).abs())).mul(0.35));
    m.name = 'charon:river'; const o = new Mesh(g, m); o.name = 'charon-water'; o.frustumCulled = false; o.receiveShadow = true; return o;
  }

  /** "That air for ever black" (3.29), low and slowly turning, and a redness under the edge of it on the side where everybody has to go. */
  private sky(): Mesh {
    const m = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, fog: false }), p = T.positionGeometry, U = SHIP, t = U.time, up = p.y, a = t.mul(0.01), q = vec3(p.x.mul(cos(a)).sub(p.z.mul(sin(a))), up.mul(2.6), p.x.mul(sin(a)).add(p.z.mul(cos(a)))).div(up.max(0).add(0.24)).mul(0.5), warp = mx_fractal_noise_float(q.mul(1.1).add(vec3(0, t.mul(0.012), 0)), 3), n = mx_fractal_noise_float(q.mul(1.9).add(warp.mul(0.9)), 4).toVar(), n2 = mx_fractal_noise_float(q.mul(1.9).add(warp.mul(0.9)).add(vec3(0.09, 0.05, 0)), 3), lit = n.sub(n2).mul(2.4).add(0.45).clamp(0, 1.4), rgb = (h: number) => uniform(new Color(h)) as N;
    const cloud = mix(rgb(0x050609), rgb(0x3d464e), smoothstep(-0.3, 0.6, n).mul(lit)), low = smoothstep(0.34, 0.0, up).mul(smoothstep(-0.05, 0.05, up)), far = smoothstep(0.1, 0.98, p.z.negate()), fire = vec3(0.75, 0.13, 0.035).mul(low.mul(far)).mul(n.mul(0.9).add(0.6).clamp(0.05, 1.5)).mul(0.5), bolt = vec3(1.5, 0.12, 0.04).mul(U.flash).mul(smoothstep(-0.25, 0.7, n).mul(lit).add(0.12)).mul(smoothstep(1, -0.05, up));
    m.colorNode = mix(rgb(0x191c24), cloud, smoothstep(0.0, 0.2, up)).add(fire).add(bolt); m.name = 'charon:sky'; const o = new Mesh(new SphereGeometry(640, 40, 24), m); o.name = 'charon-sky'; o.frustumCulled = false; o.renderOrder = -10; return o;
  }

  /** This shore, and teeth of rock out in the river. */
  private land(r: () => number): Mesh[] {
    const shore = sheet(110, 46, (u, v) => { const x = (u - 0.5) * 420, z = 33 + v * v * 130 + v * 14; return [x, landY(x, z), z]; }, true), teeth: BufferGeometry[] = [];
    for (let i = 0; i < 26; i++) { const a = (i / 26 + r() * 0.03) * Math.PI * 2, d = 46 + r() ** 1.4 * 120, x = Math.sin(a) * d, z = Math.cos(a) * d - 10; if (z > 28) continue; const k = 0.7 + r() * 1.7, h = 4 + r() * 13, g = tube([[0, -14, 0, 4 * k], [r() - 0.5, -3, r() - 0.5, 3 * k], [r() * 2 - 1, h * 0.4, r() - 0.5, 2 * k], [r() * 3 - 1.5, h * 0.8, r(), 1 * k], [r() * 3 - 1.5, h, r(), 0.12]], 12), p = g.getAttribute('position'), v = V(); for (let j = 0; j < p.count; j++) { v.fromBufferAttribute(p, j); const w = fbm(v.x * 0.5 + i, v.y * 0.35, v.z * 0.5) * 1.6; p.setXYZ(j, v.x + w + x, v.y, v.z - w + z); } g.computeVertexNormals(); teeth.push(g); }
    void loadScans(); const m = new MeshStandardNodeMaterial({ side: 2 }), P = T.positionGeometry, n = T.normalGeometry, w0 = T.pow(abs(n), vec3(4)), w = w0.div(w0.x.add(w0.y).add(w0.z).max(1e-4)), slow = mx_noise_float(P.mul(0.08)).mul(0.5).add(0.5).toVar(), rock = readScan('rock', P, w, slow, 4.2), mud = readScan('earth', P, w, slow, 2.4), flat = smoothstep(0.72, 0.93, n.y), lum = dot(rock.c, vec3(0.3, 0.59, 0.11)), wet = smoothstep(1.6, -1.6, P.y.add(mx_noise_float(P.mul(0.6)).mul(0.8))), rgb = (h: number) => uniform(new Color(h)) as N;
    m.colorNode = mix(mix(rgb(0x23262a), rgb(0x7a7f82), lum.mul(slow.mul(0.6).add(0.6)).clamp(0, 1)), mix(rgb(0x15120f), rgb(0x4d453b), dot(mud.c, vec3(0.33))), flat).mul(wet.mul(-0.55).add(1)); m.roughnessNode = mix(float(0.92), float(0.28), wet); m.normalNode = T.transformNormalToView(normalize(n.sub(mix(rock.g, mud.g, flat).mul(0.9)))); m.name = 'charon:shore';
    const o = new Mesh(merge([finish(shore), ...teeth.map(g => finish(g))]), m); o.name = 'charon-shore'; o.frustumCulled = false; o.receiveShadow = true; return [o];
  }

  /** "With the eyes / of glede" he has beaten them aboard (3.109-111). They stand packed to the rails till something takes them off her. */
  private souls(): Mesh | null {
    if (!ready('shade-far')) return null; const clips = ['shade/idle', 'shade/weep', 'shade/stoop', 'shade/plead', 'shade/watch', 'shade/kneel'], man = filmed('shade-far', clips), g = new InstancedBufferGeometry(), r = rng(111), n = SOULS.length; g.setIndex(man.geometry.index); for (const [k, v] of Object.entries(man.geometry.attributes)) if (k !== 'color') g.setAttribute(k, v as never);
    const at = new Float32Array(n * 4), sd = new Float32Array(n * 4); SOULS.forEach((s, i) => { at.set([s.x, 0.02, s.z, i], i * 4); sd.set([r() * 6.28, r(), r(), r()], i * 4); }); g.setAttribute('spot', new InstancedBufferAttribute(at, 4)); g.setAttribute('seed', new InstancedBufferAttribute(sd, 4)); g.instanceCount = n;
    const gone = uniformArray(this.gone, 'vec4') as N, S = attribute('spot', 'vec4'), D = attribute('seed', 'vec4'), pick = (l: number[]): N => l.slice(1).reduce((v: N, x, i) => T.select(D.y.greaterThan((i + 1) / l.length), float(x), v), float(l[0]) as N), q = man.stand(pick(man.rows.map(x => x[0])), pick(man.rows.map(x => x[1])), SHIP.time.mul(D.w.mul(0.3).add(0.85)).div(pick(man.seconds)).add(D.z.mul(9)) as never) as unknown as { p: N; n: N };
    const m = new MeshStandardNodeMaterial({ roughness: 0.75, ...man.look.map ? { side: 2, alphaTest: 0.5 } as const : {} }), rotY = (v: N, a: N): N => vec3(v.x.mul(cos(a)).add(v.z.mul(sin(a))), v.y, v.z.mul(cos(a)).sub(v.x.mul(sin(a)))), turn = (v: N, k: N, a: N): N => { const c = cos(a), s = sin(a); return v.mul(c).add(T.cross(k, v).mul(s)).add(k.mul(dot(k, v)).mul(c.oneMinus())); };
    m.positionNode = Fn(() => {
      const G = gone.element(S.w.add(0.5).toInt()).toVar(), t = max(0, SHIP.since.sub(G.x)).mul(step(0.001, G.x)).toVar(), size = D.w.mul(0.16).add(0.92), yaw = D.x, axis = normalize(vec3(G.w.negate().add(0.01), D.y.sub(0.5), G.y.add(0.01))), spin = t.mul(D.z.mul(5).add(3)), hip = vec3(0, 0.95, 0), b = rotY(q.p.mul(size), yaw), nb = rotY(q.n, yaw);
      const p = turn(b.sub(hip), axis, spin).add(hip), fly = vec3(G.y.mul(t), t.mul(D.y.mul(3).add(4.5)).sub(t.mul(t).mul(9.8)), G.w.mul(t)), stood = vec3(S.x.add(b.x), b.y.add(0.02), S.z.add(b.z)), o = mix(heeled(stood), vec3(S.x.add(p.x), p.y, S.z.add(p.z)).add(fly), step(0.0001, t)).toVar(); T.normalLocal.assign(mix(nb, turn(nb, axis, spin), step(0.0001, t))); return mix(o, vec3(0, -300, 0), step(o.y, -9));
    })();
    const tone = mix(vec3(1.25, 1.42, 1.65), vec3(0.6, 0.6, 0.64), fract(D.w.mul(13.3))); m.colorNode = (man.look.map ? T.texture(man.look.map, T.uv()).rgb : vec3(...BARE)).mul(tone); if (man.look.map) m.opacityNode = T.texture(man.look.map, T.uv()).a; m.normalMap = man.look.normalMap; m.name = 'charon:souls'; const o = new Mesh(g as BufferGeometry, m); o.name = 'charon-souls'; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; return o;
  }

  update(sim: Sim, dt: number) {
    const g = this.g, B = g.frame.base, H = this.him.value as Vector4, O = this.oar.value as Vector4, v = Math.min(1, Math.hypot(B.x - H.x, B.z - H.y) / Math.max(dt, 0.004) / 14); H.x = B.x; H.y = B.z; H.z += (0.3 + v - H.z) * (1 - Math.exp(-dt * 4)); H.w = g.wheels * 0.5 * (1 - 0.7 * g.stilled); const y = g.tip.p.y - M.water, d = g.tip.d, k = y < 0 && d.y < -0.1 ? -y / d.y : 0; O.x = g.tip.p.x + d.x * k; O.y = g.tip.p.z + d.z * k; O.z += ((y < 0.3 ? 1 : 0) - O.z) * (1 - Math.exp(-dt * 6));
    // Whoever was still aboard when she parted went with the deck.
    if (g.broken > 0.02 && !this.shed) this.shed = g.since; else if (g.broken < 0.01) this.shed = 0; g.souls.forEach((s, i) => { const q = this.gone[i]; if (s.t) q.set(s.t, s.x, 0, s.z); else if (this.shed) q.set(this.shed + (i % 7) * 0.05, Math.sin(i) * 3, 0, SOULS[i].z < 0 ? 5 : -5); else q.set(0, 0, 0, 0); });
    CROWD.time.value += dt; CROWD.hero.value.set(0, 999, 0); CROWD.eye.value.set(0, 999, 0); const P = g.mine(sim.player.p); this.near.set(P.x, P.y + 2, P.z); this.crowd.tick(this.near, this.way.set(0, 0, 1));
  }
}
export const charonRiver = (g: Charon): CharonPart => new River(g);
