import { BackSide, BufferAttribute, BufferGeometry, FrontSide, InstancedBufferAttribute, MeshBasicNodeMaterial, SphereGeometry, Vector3, type Mesh, type Scene } from 'three/webgpu';
import { attribute, cameraPosition, float, Fn, max, mix, dFdx, dFdy, normalize, normalGeometry, positionGeometry, positionWorld, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { readScan } from './skins/scans.ts';
import { split } from './split.ts';
import { ENGRAVE, engraved, lines } from './post/ink.ts';
import type { Level } from '../sim/types.ts';
import { rng } from '../sim/math.ts';
import { camRight, drawn, Env, glaze, noise, ramp, strip } from './fx/env.ts';

const SEG = 288, ROWS = 96, FOLLOW = 0.93, WALKERS = 1500;
/** Levels above ground, under a real sky. */ const OPEN = new Set(['wood']);
/** Levels too deep, or too still, for processions on the terraces. */ const EMPTY = new Set(['gym', 'cocytus', 'dis']);
/** Profile of the pit, bottom to top: radius and height. Hell is a funnel cut in steps, closed above by the vault of the earth. */
function profile(rand: () => number) {
  const out: [number, number, number][] = [[0, -224, 0], [130, -219, 0], [250, -210, 0], [300, -196, 0]]; let r = 330, y = -190;
  for (let i = 0; i < 7; i++) { const h = 34 + rand() * 30, lean = 5 + rand() * 8, step = 13 + rand() * 14; out.push([r, y, 1], [r + lean, y + h * 0.8, 1], [r + lean - 3, y + h, 1]); r += lean + step; y += h + 3; out.push([r, y, 0]); }
  out.push([r + 4, y + 60, 1], [r - 60, y + 130, 0.8], [r - 190, y + 185, 0.6], [r - 330, y + 215, 0.5], [0, y + 225, 0.5]); return out;
}
/** Hills against the last of the night, for the one level that is still on earth. */
const HILLS: [number, number, number][] = [[0, -120, 0], [190, -110, 0], [250, -70, 0.3], [285, -30, 0.45], [310, 22, 0.6], [330, 58, 0.8], [348, 76, 0.7], [380, 40, 0.4], [420, -60, 0.4]];
/** Hell seen from inside: stepped cliffs, broken stacks, smoke hung between them, and fire far below.
 *  It trails the eye at 93%, so it has parallax yet can never be reached. Processions of the damned walk its terraces, to give it size. Four draws. */
export class Sky {
  meshes: Mesh[]; private ledges: number[] = []; private ground: BufferAttribute | null = null; private env: Env; private scene: Scene;
  constructor(scene: Scene, env: Env, level: Level) {
    this.scene = scene; this.env = env; let seed = 7; for (const c of level.id) seed = Math.imul(seed, 31) + c.charCodeAt(0);
    let low = Infinity; for (const s of level.solids) low = Math.min(low, s.c.y + s.h.y); if (!Number.isFinite(low)) low = level.spawn.y;
    const open = OPEN.has(level.id); this.meshes = [this.cliffs(rng(seed), open), this.smoke()]; this.meshes.push(open ? this.dawn() : this.abyss(low - 14)); if (!open && !EMPTY.has(level.id)) this.meshes.push(this.walkers(rng(seed + 5))); scene.add(...this.meshes);
    // They stand round the eye, so three.js would draw them first, every pixel of them, and then the level over the top. Last, they cost only what is seen.
    // A level that hides them finds them by `common`: their order has changed once and may again.
    for (const m of this.meshes) m.userData.common = true;
    for (const m of this.meshes) if (!(m.material as MeshBasicNodeMaterial).transparent) m.renderOrder = 50;
    this.lots(this.meshes[0]);
  }
  /** The cliffs in lumps, each left out when the camera looks elsewhere. Their shader carries them along with the eye, so where they stand has to be told before each picture. */
  private lots(m: Mesh) {
    const parts = split(m, 22000, 60), at = parts.map(q => q.geometry.boundingSphere!.center.clone()), eye = new Vector3(); if (!parts.length) return; for (const q of parts) q.frustumCulled = true;
    this.scene.onBeforeRender = (_r, _s, c) => { if (!(c as { isPerspectiveCamera?: boolean }).isPerspectiveCamera) return; eye.setFromMatrixPosition(c.matrixWorld).multiplyScalar(FOLLOW); parts.forEach((q, i) => q.geometry.boundingSphere!.center.copy(at[i]).add(eye)); };
  }
  dispose() { this.scene.onBeforeRender = () => {}; for (const q of this.meshes[0].children) (q as Mesh).geometry.dispose(); for (const m of this.meshes) { this.scene.remove(m); m.geometry.dispose(); (m.material as MeshBasicNodeMaterial).dispose(); } }

  private cliffs(rand: () => number, open: boolean) {
    const pos: number[] = [], ao: number[] = [], ix: number[] = [], P = 64, cell = Float32Array.from({ length: P * P }, rand);
    /** Value noise that repeats every P in x, so the ring has no seam. */
    const vn = (x: number, y: number) => { const a = Math.floor(x), b = Math.floor(y), s = (t: number) => t * t * (3 - 2 * t), u = s(x - a), w = s(y - b), at = (i: number, j: number) => cell[(((j % P) + P) % P) * P + (((i % P) + P) % P)], l = at(a, b) + (at(a + 1, b) - at(a, b)) * u, h = at(a, b + 1) + (at(a + 1, b + 1) - at(a, b + 1)) * u; return l + (h - l) * w; };
    const ridge = (x: number, y: number) => 1 - Math.abs(vn(x, y) * 2 - 1), prof = open ? HILLS : profile(rand);
    const lens = [0]; for (let i = 1; i < prof.length; i++) lens.push(lens[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
    const push = (x: number, y: number, z: number, c: number) => { pos.push(x, y, z); ao.push(c); };
    for (let j = 0; j <= ROWS; j++) {
      const d = j / ROWS * lens[lens.length - 1]; let k = 1; while (k < prof.length - 1 && lens[k] < d) k++;
      const t = (d - lens[k - 1]) / (lens[k] - lens[k - 1] || 1), r0 = prof[k - 1][0] + (prof[k][0] - prof[k - 1][0]) * t, y0 = prof[k - 1][1] + (prof[k][1] - prof[k - 1][1]) * t, wall = prof[k - 1][2] + (prof[k][2] - prof[k - 1][2]) * t;
      for (let i = 0; i <= SEG; i++) {
        // Buttresses, ribs on the buttresses, cracks in the ribs. Whole reaches of each ledge have fallen away.
        const u = i / SEG, a = u * Math.PI * 2, warp = u * 32 + vn(u * 16, y0 * 0.012) * 1.6, butt = ridge(warp, y0 * 0.004) ** 1.5, rib = ridge(warp * 3.0, y0 * 0.011 + 9), crack = vn(warp * 8, y0 * 0.03), fallen = Math.max(0, vn(u * 32, 40 + k * 3) - 0.5) * 2;
        const cut = (butt * 62 + rib * 19 + crack * 9) * (0.3 + wall * 0.7), close = Math.min(1, r0 / 260), r = r0 - (cut - 30) * close + (vn(u * 8, y0 * 0.004 + 20) - 0.5) * 90 * close, y = y0 - (1 - wall) * fallen * 34 + (vn(u * 16, 11) - 0.5) * 46 * close + (rib - 0.5) * 9 * close;
        push(Math.sin(a) * r, y, Math.cos(a) * r, Math.min(1, 0.12 + butt * 0.5 + rib * 0.42));
      }
    }
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < SEG; i++) { const a = j * (SEG + 1) + i, b = a + SEG + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    // Free-standing stacks: the middle distance that gives the far wall its size.
    if (!open) for (let n = 0; n < 34; n++) {
      const a = (n + rand() * 0.8) / 34 * Math.PI * 2, R = 225 + rand() * 110, foot = -215, top = -60 + rand() ** 2 * 230, wide = 10 + rand() * 20, bx = Math.sin(a) * R, bz = Math.cos(a) * R, lx = (rand() - 0.5) * 30, lz = (rand() - 0.5) * 30, S = 18, H = 26, base = pos.length / 3, s0 = rand() * 50;
      for (let j = 0; j <= H; j++) for (let i = 0; i <= S; i++) {
        const v = j / H, q = (i % S) / S * Math.PI * 2, cx = Math.cos(q), cz = Math.sin(q), flute = ridge(cx * 2.6 + s0, cz * 2.6 + v * 1.4), jag = vn(cx * 1.3 + s0, cz * 1.3 + v * 5), step = Math.floor(v * 5 + vn(cx + s0, cz + 7) * 1.5) / 5;
        // Straight sheer sides that lose a bite at every step, and a crown of several broken teeth.
        const r = wide * (1.75 - step * 1.2) * (0.62 + flute * 0.45 + jag * 0.35) * (j === H ? 0.02 : 1), crown = Math.min(1, v * 1.06) * (0.78 + 0.22 * vn(cx * 1.7 + s0, cz * 1.7 + 3) * (v > 0.5 ? 1.4 : 1));
        push(bx + lx * v * v + cx * r, foot + (top - foot) * crown, bz + lz * v * v - cz * r, 0.15 + flute * 0.55 + jag * 0.3);
      }
      for (let j = 0; j < H; j++) for (let i = 0; i < S; i++) { const c = base + j * (S + 1) + i, d = c + S + 1; ix.push(c, c + 1, d, d, c + 1, d + 1); }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('cave', new BufferAttribute(new Float32Array(ao), 1)); g.setIndex(ix); g.computeVertexNormals();
    // Weld the lighting across the seam where the ring meets itself.
    const nr = g.getAttribute('normal'); for (let j = 0; j <= ROWS; j++) { const a = j * (SEG + 1), b = a + SEG, x = nr.getX(a) + nr.getX(b), y = nr.getY(a) + nr.getY(b), z = nr.getZ(a) + nr.getZ(b), l = Math.hypot(x, y, z) || 1; nr.setXYZ(a, x / l, y / l, z / l); nr.setXYZ(b, x / l, y / l, z / l); }
    // Where someone could stand on a terrace.
    if (!open) { const P0 = g.getAttribute('position'); for (let j = 1; j < ROWS; j++) for (let i = 0; i < SEG; i++) { const v = j * (SEG + 1) + i; if (P0.getY(v) > -170 && P0.getY(v) < 190 && nr.getY(v) > 0.55 && Math.hypot(P0.getX(v), P0.getZ(v)) > 230) this.ledges.push(v); } this.ground = P0 as BufferAttribute; }
    const E = this.env, m = new MeshBasicNodeMaterial(); m.fog = false; m.side = FrontSide;
    const cave = varying(attribute('cave', 'float')), nrm = varying(normalGeometry), l = varying(positionGeometry);
    m.positionNode = Fn(() => positionGeometry.add(cameraPosition.mul(FOLLOW)))();
    m.colorNode = Fn(() => {
      // Projected on whichever axis the face looks along, so strokes never smear.
      const onX = nrm.z.abs().sub(nrm.x.abs()).mul(2.5).add(0.5).clamp(0, 1).toVar();
      const cut = (kx: number, ky: number) => mix(noise().sample(vec2(l.z.mul(kx), l.y.mul(ky))), noise().sample(vec2(l.x.mul(kx).add(0.5), l.y.mul(ky))), onX);
      const grain = cut(0.0085, 0.0062).toVar(), beds = cut(0.0022, 0.019).toVar(), fine = cut(0.034, 0.027).toVar();
      // Real broken rock, scanned a few metres wide and laid on at the size of cliffs. Its slopes are what the light strikes, so no facet of the mesh shows.
      const side3 = nrm.abs().pow(4), w3 = side3.div(side3.x.add(side3.y).add(side3.z)).toVar(), broad = readScan('rock', l, w3, grain.r, 74), near = readScan('rock', l, w3, grain.g, 21), slope = broad.g.add(near.g.mul(0.55)).toVar(), face = slope.sub(nrm.mul(slope.dot(nrm))).mul(0.95) as any, stain = float((broad.c.g as any).mul((near.c.g as any).mul(0.5).add(0.5)).clamp(0.35, 1.7));
      const n = normalize(nrm.add(vec3(grain.r.add(fine.r).sub(1), beds.r.sub(0.5).mul(1.1), grain.g.add(fine.g).sub(1)).mul(0.3)).add(face)).toVar(), sun = float(max(n.dot(E.keyDir), 0)).toVar(), under = float(max(n.y.negate().mul(0.5).add(0.45), 0));
      const crack = ramp(0.62, 0.95, cut(0.019, 0.0042).b.mul(0.7).add(fine.b.mul(0.35)));
      // Form first, in broad light and shade; then the same burin that cuts the near stone, following the beds round every buttress.
      const tone = sun.mul(cave.mul(0.75).add(0.25)).mul(1.1).add(cave.mul(0.12)).mul(beds.b.mul(0.5).add(0.6)).mul(float(1).sub(crack.mul(0.35))).mul(stain).add(0.03).toVar();
      const cuts = () => { const run = l.y.mul(0.93).add(l.x.mul(0.2)).add(l.z.mul(0.24)).add(grain.g.sub(0.5).mul(9)).toVar(), foot = max(vec2(dFdx(run), dFdy(run)).length(), 0.12), ink = lines(run, foot, ramp(0.8, 0.05, tone.add(fine.r.sub(0.5).mul(0.22))), float(4.6)).toVar(); return float(1).sub(ink.x.sub(ink.y).mul(0.75).mul(engraved)); };
      const rock = mix(E.sky.mul(0.22).add(E.fog.mul(0.1)), E.fog.mul(0.55).add(E.key.mul(0.24)), tone).mul(ENGRAVE ? cuts() : 1);
      const fire = E.accent.mul(under).mul(ramp(-60, -205, l.y)).mul(cave).mul(grain.b.mul(0.8).add(0.35)).mul(0.5);
      // Air between: thicker with distance and depth, and lying in banks. The vault goes to black.
      const d = positionWorld.distance(cameraPosition), haze = d.div(400).pow(2).negate().exp().oneMinus().mul(ramp(240, -60, l.y).mul(0.65).add(0.35)), dark = open ? float(0) : ramp(90, 330, l.y);
      return vec4(mix(mix(rock.add(fire), E.fog.mul(0.92), haze.mul(open ? 0.55 : 1)), E.sky.mul(0.5), dark.mul(0.88)), 1);
    })();
    return drawn(g, m, -10);
  }
  /** Files of tiny souls on the terraces, half lost in the haze. Two triangles each. */
  private walkers(rand: () => number) {
    const E = this.env, g = strip(), m = new MeshBasicNodeMaterial(), n = this.ledges.length ? WALKERS : 0, at = new Float32Array(Math.max(1, n) * 4), to = new Float32Array(Math.max(1, n) * 4), G = this.ground!; let v = 0, u = 0; g.instanceCount = n; m.fog = false;
    for (let i = 0; i < n; i++) {
      if (i % 38 === 0) v = this.ledges[Math.floor(rand() * this.ledges.length)]; else v++; // a file of them, along one ledge
      const w = Math.min(v, G.count - 2); u = rand(); const mixAt = (k: 'getX' | 'getY' | 'getZ') => G[k](w) + (G[k](w + 1) - G[k](w)) * u, steep = Math.abs(G.getY(w + 1) - G.getY(w)) > 9;
      at.set([mixAt('getX'), mixAt('getY') + 0.4, mixAt('getZ'), steep ? 0 : 0.75 + rand() * 0.6], i * 4); to.set([G.getX(w + 1) - G.getX(w), 0, G.getZ(w + 1) - G.getZ(w), rand()], i * 4);
    }
    g.setAttribute('kAt', new InstancedBufferAttribute(at, 4)); g.setAttribute('kTo', new InstancedBufferAttribute(to, 4));
    const a = attribute('kAt', 'vec4'), b = attribute('kTo', 'vec4'), seed = varying(b.w), high = varying(a.y);
    m.positionNode = Fn(() => { const walk = b.xyz.mul(E.clock.mul(0.05).add(b.w.mul(7)).sin().mul(0.35)), q = positionGeometry.xy, bob = E.clock.mul(2.6).add(b.w.mul(40)).sin().abs().mul(0.25); return a.xyz.add(walk).add(cameraPosition.mul(FOLLOW)).add(camRight().mul(q.x.mul(2.3).mul(a.w))).add(vec3(0, q.y.add(0.5).mul(5).mul(a.w).add(bob.mul(a.w)), 0)); })();
    m.maskNode = Fn(() => { const p = uv(), x = p.x.sub(0.5).abs(), y = p.y, cloak = mix(float(0.44), float(0.17), ramp(0, 0.78, y)), head = vec2(p.x.sub(0.5).mul(1.1), y.sub(0.86).mul(1.4)).length(); return x.lessThan(cloak).and(y.lessThan(0.8)).or(head.lessThan(0.16)); })();
    m.colorNode = Fn(() => { const d = positionWorld.distance(cameraPosition), haze = d.div(400).pow(2).negate().exp().oneMinus().mul(ramp(240, -60, high).mul(0.65).add(0.35)), side = uv().x.mul(0.8).add(0.2); return vec4(mix(mix(E.sky.mul(0.15), E.key.mul(0.42).add(E.fog.mul(0.4)), side.mul(seed.mul(0.6).add(0.4))), E.fog.mul(0.92), haze.mul(0.85)).mul(ramp(330, 60, high).mul(0.8).add(0.2)), 1); })();
    return drawn(g, m, -9);
  }
  /** Open sky before sunrise: "the time was the beginning of the morning", with the stars still out. */
  private dawn() {
    const E = this.env, m = new MeshBasicNodeMaterial(), dir = varying(positionGeometry); m.fog = false; m.side = BackSide; m.depthWrite = false; m.positionNode = Fn(() => positionGeometry.mul(540).add(cameraPosition))();
    m.colorNode = Fn(() => {
      const d = normalize(dir).toVar(), h = d.y.max(0).toVar(), flat = normalize(vec3(E.keyDir.x, 0, E.keyDir.z)), east = d.dot(flat).mul(0.5).add(0.5).toVar(), warm = east.pow(5).mul(ramp(0.62, 0, h)).toVar();
      const night = mix(E.ambient.mul(0.55).add(E.sky), E.sky.mul(1.2), ramp(0, 0.75, h)), base = mix(night, E.key.mul(0.85), warm), at = vec2(d.x, d.z).div(d.y.add(0.28)).toVar();
      const c = noise().sample(at.mul(0.16).add(E.clock.mul(0.0008))).toVar(), c2 = noise().sample(at.mul(vec2(0.5, 0.31))).toVar(), cloud = ramp(0.42, 0.78, c.r.mul(0.7).add(c2.r.mul(0.3))).mul(ramp(0, 0.12, h)).toVar(), edge = noise().sample(at.add(flat.xz.mul(0.1)).mul(0.16).add(E.clock.mul(0.0008))).r;
      const lit = c.r.sub(edge).mul(2.4).add(0.35).clamp(0, 1), star = ramp(0.985, 1, noise().sample(at.mul(1.9)).a).mul(ramp(0.12, 0.5, h)).mul(warm.mul(1.6).oneMinus().max(0)).mul(cloud.oneMinus());
      return vec4(mix(base, mix(E.sky.mul(0.9).add(E.ambient.mul(0.2)), E.key.mul(east.pow(2).mul(0.75).add(0.12)), lit), cloud.mul(0.8)).add(star.mul(0.8)), 1);
    })();
    return drawn(new SphereGeometry(1, 40, 24), m, -12);
  }
  /** Smoke and ember light hanging between the eye and the cliffs. */
  private smoke() {
    const E = this.env, m = glaze(), dir = varying(positionGeometry); m.positionNode = Fn(() => positionGeometry.mul(215).add(cameraPosition))();
    m.colorNode = Fn(() => {
      const d = normalize(dir).toVar(), h = d.y, t = E.clock, U = uv(), lay = (kx: number, ky: number, vx: number, vy: number, o: number) => noise().sample(vec2(U.x.mul(kx).add(t.mul(vx)), U.y.mul(ky).add(t.mul(vy)).add(o)));
      const a = lay(3, 2.2, 0.0022, 0.0006, 0).toVar(), b = lay(5, 5, -0.0035, 0.0012, 0.37).toVar(), rim = noise().sample(vec2(U.x.mul(3).add(t.mul(0.0022)).add(0.02), U.y.mul(2.2).add(t.mul(0.0006)).add(0.05))).r;
      // Long banks lying near the horizon, and a pall under the vault.
      const bank = ramp(0.42, 0.85, a.r.mul(0.65).add(b.r.mul(0.35)).add(ramp(0.3, 0, h.abs()).mul(0.14))).mul(ramp(-0.75, -0.1, h)).mul(ramp(0.75, 0.05, h)), pall = ramp(0.4, 0.9, a.g.mul(0.5).add(b.g.mul(0.5))).mul(ramp(0.25, 0.8, h)).mul(0.8);
      const facing = d.dot(E.keyDir).max(0).toVar(), lit = a.r.sub(rim).mul(2.2).add(0.45).clamp(0, 1.3), breach = facing.pow(7), body = mix(E.fog.mul(0.5), E.fog.mul(0.95).add(E.key.mul(0.16)), lit).add(E.key.mul(breach).mul(lit).mul(0.45));
      const cover = bank.mul(0.62).add(pall.mul(0.55)).min(0.9);
      // Fire in the depth, seen as light on smoke. One great shaft of the level's key light.
      const coal = E.accent.mul(ramp(0.02, -0.55, h)).mul(ramp(0.35, 0.85, b.r)).mul(0.2), shaft = E.key.mul(breach.mul(0.16).add(facing.pow(28).mul(0.4))).mul(a.g.mul(0.7).add(0.5)), level = E.fog.mul(ramp(0.16, 0, h.abs())).mul(0.25);
      return vec4(mix(body, E.sky.mul(0.6), pall.mul(ramp(0.2, 0.7, h))).mul(cover).add(coal).add(shaft).add(level), cover);
    })();
    return drawn(new SphereGeometry(1, 40, 24), m, -8);
  }
  /** The floor that is not there: a slow sea of smoke below the lowest footing, with fire in its cracks. */
  private abyss(y: number) {
    const E = this.env, m = glaze(), pos: number[] = [], ix: number[] = [], S = 48, R = [0, 12, 40, 100, 205];
    for (let layer = 0; layer < 3; layer++) { const b = pos.length / 3; for (const r of R) for (let i = 0; i <= S; i++) pos.push(Math.cos(i / S * 6.2831853) * r, layer, Math.sin(i / S * 6.2831853) * r); for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < S; i++) { const a = b + j * (S + 1) + i, c = a + S + 1; ix.push(a, c, a + 1, a + 1, c, c + 1); } }
    ix.reverse(); // deepest sheet first
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); const sheet = varying(positionGeometry.y);
    // Sheet 0 is the highest. Index order draws 2, 1, 0.
    m.positionNode = Fn(() => vec3(positionGeometry.x.add(cameraPosition.x), float(y).sub(positionGeometry.y.mul(15)), positionGeometry.z.add(cameraPosition.z)))();
    m.colorNode = Fn(() => {
      const p = positionWorld.xz, t = E.clock, k = sheet, at = p.mul(k.mul(-0.0016).add(0.0085)).add(vec2(t.mul(0.004).mul(k.sub(1.3)), t.mul(0.0025))).add(k.mul(0.37)), n = noise().sample(at).toVar(), fine = noise().sample(at.mul(3.1).sub(t.mul(0.003))).toVar(), up = noise().sample(at.add(vec2(E.keyDir.x, E.keyDir.z).mul(0.03))).r;
      const d = p.distance(cameraPosition.xz), far = ramp(150, 55, d), body = ramp(0.3, 0.75, n.r.mul(0.7).add(fine.r.mul(0.3))), cover = body.mul(far).mul(ramp(2, 14, positionWorld.distance(cameraPosition))).mul(0.85).toVar();
      const lit = n.r.sub(up).mul(2).add(0.4).clamp(0, 1.2), glow = E.accent.mul(ramp(0.5, 0.15, n.r)).mul(ramp(0.35, 0.8, fine.b)).mul(k.mul(0.15).add(0.02)).mul(far);
      return vec4(mix(E.fog.mul(0.55), E.fog.mul(1).add(E.key.mul(0.1)), lit).mul(cover).add(glow), cover);
    })();
    return drawn(g, m, -6);
  }
}
