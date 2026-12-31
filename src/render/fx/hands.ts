import { Box3, Sphere, Vector3, DataTexture, DoubleSide, InstancedBufferAttribute, LinearFilter, LinearMipmapLinearFilter, MeshStandardNodeMaterial, RGFormat, type Mesh } from 'three/webgpu';
import { attribute, cameraPosition, Fn, mix, normalize, positionGeometry, texture, transformNormalToView, uv, varying, vec2, vec3, float } from 'three/tsl';
import type { Sim } from '../../sim/sim.ts';
import type { Solid } from '../../sim/types.ts';
import { rng } from '../../sim/math.ts';
import { drawn, type Env, ramp, strip } from './env.ts';

/** Metres between two prints going up, between two trails side by side, and as many as a level may have. */
const STEP = 0.62, APART = 5.5, MOST = 14000, SIZE = 96;
/** An open hand, as white dust leaves it: the heel and ball of the palm, four fingers and a thumb; and round it the soot it pressed aside, so that it shows on pale stone as on dark. Drawn once by measure, 0 to 1. */
function print(): DataTexture {
  const d = new Uint8Array(SIZE * SIZE * 2), bar = (x: number, y: number, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number) => { const vx = x1 - x0, vy = y1 - y0, t = Math.min(1, Math.max(0, ((x - x0) * vx + (y - y0) * vy) / (vx * vx + vy * vy))); return Math.hypot(x - x0 - vx * t, y - y0 - vy * t) - (r0 + (r1 - r0) * t); };
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const x = i / SIZE * 2 - 1, y = j / SIZE * 2 - 1, palm = Math.min(bar(x, y, -0.16, -0.5, -0.2, -0.12, 0.2, 0.17), bar(x, y, 0.14, -0.52, 0.16, -0.12, 0.2, 0.16), bar(x, y, -0.2, -0.1, 0.2, -0.1, 0.15, 0.15));
    let s = palm; for (const f of [[-0.31, 0.12, -0.44, 0.52, 0.075, 0.06], [-0.11, 0.17, -0.15, 0.74, 0.085, 0.07], [0.09, 0.17, 0.11, 0.8, 0.085, 0.07], [0.27, 0.11, 0.36, 0.64, 0.08, 0.065], [0.34, -0.36, 0.7, 0.02, 0.11, 0.075]] as const) s = Math.min(s, bar(x, y, f[0], f[1], f[2], f[3], f[4], f[5]));
    const hollow = Math.max(0, 1 - Math.hypot(x, (y + 0.3) * 1.3) / 0.16) * 0.55; const o = (j * SIZE + i) * 2; d[o] = 255 * Math.min(1, Math.max(0, 0.5 - s / 0.05)) * (1 - hollow); d[o + 1] = 255 * Math.max(0, 1 - Math.max(0, s) / 0.24) ** 1.5 * Math.min(1, (1 - Math.max(Math.abs(x), Math.abs(y))) * 9);
  }
  const t = new DataTexture(d, SIZE, SIZE, RGFormat); t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/** Where the prints of a level lie: four numbers of place and size for each, four of how it is turned, whose wall each is on, and from which to which. */
export function prints(sim: Sim) {
  const at: number[] = [], way: number[] = [], of: Solid[] = [], runs: [number, number][] = [], R = rng(714), rides = new Set(sim.movers.map(m => m.solid));
  // The walls by the way come first, for a level may have more stone to climb than prints.
  const far = (s: Solid) => { let d = 1e9; for (const r of sim.level.route) d = Math.min(d, Math.hypot(Math.max(0, Math.abs(r.p.x - s.c.x) - s.h.x), Math.max(0, Math.abs(r.p.y - s.c.y) - s.h.y), Math.max(0, Math.abs(r.p.z - s.c.z) - s.h.z))); return d; }, walls = sim.level.solids.filter(s => s.climb).map(s => ({ s, d: far(s) })).sort((a, b) => a.d - b.d);
  for (const { s } of walls) {
    if (rides.has(s.id) || at.length / 4 >= MOST) continue; const first = at.length / 4, c = Math.cos(s.yaw), n = Math.sin(s.yaw), top = s.c.y + s.h.y, foot = s.c.y - s.h.y;
    for (const [lx, lz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const deep = lx ? s.h.x : s.h.z, half = lx ? s.h.z : s.h.x, nx = lx * c + lz * n, nz = lz * c - lx * n, tx = nz, tz = -nx, trails = Math.max(1, Math.min(3, Math.round(half * 2 / APART)));
      for (let k = 0; k < trails; k++) { /* Where one man went up, with bare wall between him and the next: never evenly, or they are a pattern. */ const mid = trails > 1 ? ((k + 0.5 + (R() - 0.5) * 0.5) / trails) * 2 - 1 : (R() - 0.5) * 0.4; let left = R() < 0.5; const sway = R() * 9;
        for (let y = top - 0.24; y > foot + 0.3; y -= STEP * (0.6 + R() * 0.8)) {
          left = !left; if (R() < 0.2 && y < top - 1) continue; const a = mid * (half - 0.35) + Math.sin(y * 0.6 + sway) * 0.16 + (left ? -0.23 : 0.23) + (R() - 0.5) * 0.26, x = s.c.x + nx * deep + tx * a, z = s.c.z + nz * deep + tz * a;
          // Nobody has climbed where there is no room for a body.
          if (sim.world.blocked(x + nx * 0.45, y - 0.9, z + nz * 0.45, 0.25, 0.9)) continue; if (at.length / 4 >= MOST) break;
          at.push(x + nx * 0.03, y, z + nz * 0.03, (0.17 + R() * 0.03) * (left ? -1 : 1)); way.push(nx, nz, (R() - 0.5) * 0.9 + (left ? 0.16 : -0.16), R());
        } }
    }
    if (at.length / 4 > first) { of.push(s); runs.push([first, at.length / 4]); }
  }
  return { at, way, of, runs };
}
/** The sign of a wall that can be climbed, one for the whole of Hell: pale prints of the hands that went up it before him, left and right, from as low as one can reach to the lip. They show from some way off, and those within his own reach take the light. Placed at load; a wall that is taken away takes its prints with it. */
export class Hands {
  mesh: Mesh | null = null; private at: InstancedBufferAttribute | null = null; private of: Solid[] = []; private here: boolean[] = []; private runs: [number, number][] = []; private all = { at: new Float32Array(), way: new Float32Array() }; private way: InstancedBufferAttribute | null = null; private shape: ReturnType<typeof strip> | null = null; private n = 0; private pic: DataTexture | null = null;
  constructor(env: Env, sim: Sim) {
    const { at, way, of, runs } = prints(sim); this.of = of; this.runs = runs; this.here = of.map(() => false);
    const count = at.length / 4; if (!count) return; this.all = { at: new Float32Array(at), way: new Float32Array(way) }; const g = this.shape = strip(1, 1); this.at = new InstancedBufferAttribute(new Float32Array(at), 4); g.setAttribute('hAt', this.at); g.setAttribute('hWay', this.way = new InstancedBufferAttribute(new Float32Array(way), 4));
    this.pic = print(); this.mesh = drawn(g, this.material(env), 1); this.mesh.receiveShadow = true; this.look(sim, true);
  }
  /** Only the walls about him are drawn, and of those only what still stands. */
  private look(sim: Sim, all = false) {
    const P = sim.player.p; let moved = all; this.of.forEach((s, i) => { const r = Math.hypot(s.h.x, s.h.z), d = Math.hypot(P.x - s.c.x, P.z - s.c.z, Math.max(0, Math.abs(P.y - s.c.y) - s.h.y)), on = sim.world.present(s.id) && d < r + (this.here[i] ? 44 : 40); if (on !== this.here[i]) { this.here[i] = on; moved = true; } });
    if (!moved) return; let n = 0; const at = this.at!, way = this.way!; this.runs.forEach(([a, b], i) => { if (!this.here[i]) return; at.array.set(this.all.at.subarray(a * 4, b * 4), n * 4); way.array.set(this.all.way.subarray(a * 4, b * 4), n * 4); n += b - a; });
    this.mesh!.visible = n > 0; this.shape!.instanceCount = n;
    if (!n) return;
    // Only rebuild when the active wall set changes. At most 0.8m across
    // after distance scaling, then shifted up to 0.95m toward the viewer.
    const box = new Box3(), handPoint = new Vector3();
    for (let i = 0; i < n; i++) box.expandByPoint(handPoint.fromBufferAttribute(at, i));
    const sphere = box.getBoundingSphere(this.shape!.boundingSphere ??= new Sphere());
    sphere.radius += 1.55; this.mesh!.frustumCulled = true;
    at.needsUpdate = way.needsUpdate = true;
  }
  update(sim: Sim) { if (this.at && this.n++ % 20 === 0) this.look(sim); }
  private material(E: Env) {
    const m = new MeshStandardNodeMaterial({ roughness: 1, side: DoubleSide, transparent: true, depthWrite: false }), at = attribute('hAt', 'vec4'), way = attribute('hWay', 'vec4'), near = varying(float(0), 'vHandNear'), seen = varying(float(0), 'vHandSeen'), n = varying(vec3(0, 0, 1), 'vHandN'), rub = varying(float(0), 'vHandRub'), calm = varying(float(1), 'vHandCalm');
    m.positionNode = Fn(() => {
      const nrm = vec3(way.x, 0, way.y), side = vec3(way.y, 0, way.x.negate()), q = positionGeometry, c = way.z.cos(), s = way.z.sin(), size = at.w.abs().mul(2).mul(cameraPosition.distance(at.xyz).div(8).clamp(1, 2)) /* from afar a hand is a speck: it is drawn up to twice as large */, x = q.x.mul(size).mul(at.w.sign()), y = q.y.mul(size), p = at.xyz.add(side.mul(x.mul(c).sub(y.mul(s)))).add(vec3(0, 1, 0).mul(x.mul(s).add(y.mul(c)))).toVar(), eye = cameraPosition.sub(p), d = eye.length();
      seen.assign(ramp(34, 22, at.xyz.distance(E.eye)).mul(at.w.abs().sign()).mul(ramp(0.02, 0.15, nrm.dot(cameraPosition.sub(at.xyz).normalize()))) /* none on the far side of a brow: it is drawn nearer the eye and would stand over the edge */); near.assign(ramp(2.6, 1.3, at.xyz.distance(E.eye))); n.assign(nrm); rub.assign(way.w); calm.assign(ramp(9, 15, at.xyz.distance(E.eye)).max(ramp(3.6, 2, at.xyz.distance(E.eye))).mul(0.5).add(0.5));
      // Rough stone and bark stand out from the wall that he climbs in truth: the print is drawn so much nearer the eye that it lies on them and not in them, and less so by his own body, or it would lie on him.
      return p.add(eye.div(d).mul(d.mul(0.2).min(mix(0.95, 0.28, ramp(3.4, 2, at.xyz.distance(E.eye))))));
    })();
    m.normalNode = transformNormalToView(normalize(n)); const grit = texture(this.pic!, uv().mul(0.31).add(vec2(rub.mul(3), rub.mul(7)))).r, pic = texture(this.pic!, uv()), k = pic.r, soot = pic.g.mul(0.55).mul(near.oneMinus().mul(0.4).add(0.6));
    m.colorNode = mix(vec3(0.03, 0.027, 0.025), mix(vec3(0.62, 0.58, 0.5), vec3(0.8, 0.74, 0.62), near), k); m.emissiveNode = vec3(0.6, 0.5, 0.34).mul(near.mul(0.7).add(0.14)).mul(k); /* From afar they call him, within reach they lead his hand; between the two they stand back. */ m.opacityNode = k.max(soot).mul(calm).mul(seen).mul(mix(rub.mul(0.65).add(0.3), rub.mul(0.25).add(0.75), near)).mul(grit.mul(0.25).oneMinus()).mul(E.clear()); return m;
  }
}
