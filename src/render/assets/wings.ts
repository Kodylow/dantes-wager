import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, Group, MeshStandardNodeMaterial, Quaternion, Vector3, type MeshStandardMaterial, type Node, type Object3D, type SkinnedMesh } from 'three/webgpu';
import { attribute, color, float, interleavedGradientNoise, mix, normalView, normalWorld, output, positionGeometry, positionViewDirection, screenCoordinate, smoothstep, texture, time, uniform, uv, vec3, vec4 } from 'three/tsl';
import { FIGURE } from '../body/sever.ts';
import { part } from './index.ts';
import { mx_noise_float } from '../noise.ts';

/** black: burnt, blue where the light grazes them, and their ends still alight. white: their own light, too bright to read. */
/* kite: a carrion bird's, brown and filthy. */ export type Plumage = 'black' | 'white' | 'kite' | /** What is left of white when the light is taken out of it. */ 'ash';
const D = Math.PI / 180, NP = 10, NS = 12, NT = 3, X = new Vector3(), QA = new Quaternion(), QB = new Quaternion(), Z = new Vector3(0, 0, 1), clamp = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v, mixN = (a: number, b: number, t: number) => a + (b - a) * t;
/** How the rest pose in tools/assets/wings.py has each feather pointing: degrees above straight out from the body. */
const REST = { T: (i: number) => -Math.atan2(1, -0.1 + 0.05 * i) / D, S: (i: number) => -Math.atan2(1, 0.02 + 0.006 * i) / D, P: (i: number) => -84 + 92 * ((i + 0.5) / NP) ** 0.92 };
interface Vane { o: Object3D; rest: number; shut: number; open: number; soft: number; arm: 0 | 1 | 2; bend: number; vel: number; seed: number }
interface Side { k: number; arm: Object3D[]; vanes: Vane[]; was: number }
const made = new Map<Plumage, { m: MeshStandardNodeMaterial; heat: { value: number }; here: { value: number } }>();
function plumage(p: Plumage, src: MeshStandardMaterial) {
  const had = made.get(p); if (had) return had; const m = new MeshStandardNodeMaterial({ side: DoubleSide }), t = texture(src.map!), tone = t.r.mul(attribute<'vec3'>('color', 'vec3').r), end = uv().y, rim = float(1).sub(normalView.dot(positionViewDirection).abs()), heat = uniform(0.25), here = uniform(1);
  m.normalMap = src.normalMap; m.alphaTest = 0.45; m.roughness = p === 'black' ? 0.72 : 0.7; m.metalness = p === 'black' ? 0.8 : 0; /* black takes no white shine from a lamp */ m.envMapIntensity = p === 'black' ? 0.6 : 1;
  let own: Node<'vec3'> | null = null;
  if (p === 'black') {
    m.colorNode = vec4(mix(color(0x020203), color(0x3a373d), tone.mul(tone)).add(color(0x101a33).mul(rim.pow(3)).mul(0.5)), t.a);
    const coal = mx_noise_float(vec3(uv().mul(vec3(34, 46, 0).xy), time.mul(0.35))).add(0.5), lit = smoothstep(0.86, 1.02, end.add(coal.sub(0.5).mul(0.2))).mul(smoothstep(0.5, 0.95, coal)).mul(uv().x.lessThan(0.5).select(1, 0)); m.emissiveNode = mix(color(0x8a1402), color(0xff7a1c), lit).mul(lit).mul(heat).mul(55);
  } else if (p === 'ash') {
    const dirt = mx_noise_float(vec3(uv().mul(vec3(17, 29, 0).xy), 7)).mul(0.4).add(0.7).clamp(0.35, 1); m.colorNode = vec4(mix(color(0x24262a), color(0x9a9c9e), tone.mul(end.mul(0.4).add(0.6))).mul(dirt), t.a);
  } else if (p === 'kite') {
    const broad = smoothstep(0.55, 0.95, end), dirt = mx_noise_float(vec3(uv().mul(vec3(21, 33, 0).xy), 3)).mul(0.5).add(0.6).clamp(0.25, 1); m.colorNode = vec4(mix(mix(color(0x1c120c), color(0x6d4a30), tone.mul(tone)), color(0x8f857a), broad.mul(tone).mul(0.45)).mul(dirt), t.a);
  } else {
    // His own light and not the place's: under the red of Dis they stay white. Shade lies between the feathers so that they can still be read.
    const side = normalWorld.dot(vec3(-0.45, 0.75, 0.48)).mul(0.5).add(0.5), vane = tone.mul(end.mul(0.35).add(0.75)).clamp(0, 1); own = mix(color(0x9a8a6c), color(0xfff6e4), vane).mul(side.mul(side).mul(0.7).add(0.85)).add(color(0xfff0d2).mul(rim.pow(3)).mul(0.5)).mul(heat.mul(1.5).add(0.75)); m.colorNode = vec4(color(0x8d877c), t.a);
  }
  /* Any surface throws back a twentieth of a lamp, and a lamp close by then turns black feathers brown. Soot does not. */ m.outputNode = vec4(own ? own.add(output.rgb.mul(0.05)) : output.rgb.mul(p === 'kite' || p === 'ash' ? 0.9 : 0.24), FIGURE); if (p === 'white') m.maskNode = interleavedGradientNoise(screenCoordinate.xy).lessThan(here.mul(1.02)); const out = { m, heat, here }; made.set(p, out); return out;
}
let raw: BufferGeometry | null = null, wet: MeshStandardNodeMaterial | null = null;
/** Where a wing came away: torn meat with the knuckle of the bone in it, along -X from the origin, in arms' lengths. */
export function stump(): Mesh {
  if (!raw) {
    const N = 44, M = 10, p: number[] = [], c: number[] = [], f: number[] = [], rag = (a: number, k: number) => Math.sin(a * 3 + k) * 0.5 + Math.sin(a * 7 + k * 2.3) * 0.32 + Math.sin(a * 17 + k * 5) * 0.34;
    for (let part = 0; part < 2; part++) for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, t = j / M; let r: number, x: number, col: number[];
      if (part === 0) { const lip = Math.max(0, 1 - Math.abs(t - 0.55) * 4); r = t < 0.55 ? 0.046 - 0.012 * t : 0.040 * (1 - (t - 0.55) / 0.45); x = t < 0.55 ? t * 0.075 : 0.041 - (t - 0.55) * 0.03; x += lip * (0.006 + 0.017 * rag(a, 1)); r *= 0.84 * (1 + 0.20 * rag(a, 2 + t * 3)); const d = t > 0.55 ? 1 : t; col = [0.05 + 0.34 * d, 0.012 + 0.018 * d, 0.012 + 0.014 * d]; }   // skin, lip, and in to the bone
      else { r = t < 0.7 ? 0.014 + 0.007 * Math.sin(t * Math.PI * 1.35) : 0.017 * Math.sqrt(Math.max(0, 1 - ((t - 0.7) / 0.3) ** 2)); r *= 1 + 0.10 * rag(a, 6); x = 0.015 + t * 0.062; const b = 0.55 + 0.45 * t; col = [0.62 * b, 0.50 * b * b, 0.38 * b * b]; }
      p.push(-x, Math.cos(a) * r, Math.sin(a) * r); c.push(...col); const o = part * (M + 1) * N; if (j < M) { const q = o + j * N + i, w = o + j * N + (i + 1) % N; f.push(q, w, q + N, w, w + N, q + N); }
    }
    raw = new BufferGeometry(); raw.setAttribute('position', new Float32BufferAttribute(p, 3)); raw.setAttribute('color', new Float32BufferAttribute(c, 3)); raw.setIndex(f); raw.computeVertexNormals();
    wet = new MeshStandardNodeMaterial({ side: DoubleSide }); const at = positionGeometry, fibre = mx_noise_float(at.mul(vec3(40, 330, 330))), clot = mx_noise_float(at.mul(95)), base = attribute<'vec3'>('color', 'vec3');
    wet.colorNode = vec4(base.mul(fibre.mul(0.9).add(0.75).clamp(0.12, 1.5)).mul(smoothstep(-0.35, 0.3, clot).mul(0.8).add(0.2)).mul(0.5), 1); wet.roughnessNode = clot.mul(0.5).add(0.42).clamp(0.2, 0.9); wet.normalNode = normalView.add(vec3(fibre, clot, 0).mul(0.45)).normalize(); wet.outputNode = vec4(output.rgb, FIGURE);
  }
  const m = new Mesh(raw, wet!); m.castShadow = true; return m;
}
/** One pair of wings, worn on a bone (the chest) and moved by numbers, so that they go with any clip.
 *  `open`: 0 shut behind the body, 1 at full stretch. `lift`: degrees the arms are raised beyond that. `sweep`: degrees the whole wing is carried back; below 0 it comes round in front and covers the body. `beat`: 0 still to 1 flying. */
export class Wings {
  readonly root = new Group(); open = 0; lift = 0; sweep = 0; beat = 0; /** How fast they reach what is asked: 3 stately, 14 a blow. */ rate = 5;
  /** Added to the angles for a pair that is worn below another. */ low = 0;
  private sides: Side[] = []; private now = { open: 0, lift: 0, sweep: 0, beat: 0 }; private t = Math.random() * 9; private phase = 0; private heat: { value: number }; private here!: { value: number };
  constructor(on: Object3D | null, look: Plumage, reach = 1.5, at: [number, number, number] = [0, 0.12, 0.1]) {
    const g = part('wings'), b = (n: string) => g.getObjectByName(n)!; this.root.add(g); this.root.scale.setScalar(reach); this.root.position.set(...at); on?.add(this.root);
    let heat!: { value: number }; g.traverse(o => { const m = o as SkinnedMesh; if (m.isSkinnedMesh) { const p = plumage(look, m.material as MeshStandardMaterial); m.material = p.m; heat = p.heat; this.here = p.here; m.castShadow = look !== 'white'; m.frustumCulled = false; } }); this.heat = heat;
    for (const [s, k] of [['L', -1], ['R', 1]] as const) {
      const v = (n: string, i: number, rest: number, shut: number, open: number, soft: number, arm: 0 | 1 | 2): Vane => ({ o: b(`${s}${n}${i}`), rest, shut, open, soft, arm, bend: 0, vel: 0, seed: Math.random() * 7 });
      this.sides.push({ k, was: 0, arm: [b(`${s}Up`), b(`${s}Fore`), b(`${s}Hand`)], vanes: [
        ...Array.from({ length: NT }, (_, i) => v('T', i, REST.T(i), -101 + i, -104 + 3 * i, 0.5, 0)), ...Array.from({ length: NS }, (_, i) => v('S', i, REST.S(i), -98 + 0.3 * i, -96 + 1.5 * i, 0.7, 1)),
        ...Array.from({ length: NP }, (_, i) => v('P', i, REST.P(i), -95 + 1.1 * i, -78 + 94 * ((i + 0.5) / NP) ** 0.95, 1 + i * 0.09, 2))] });
    }
    this.update(0); this.snap();
  }
  /** Goes at once to what is asked. */
  snap() { Object.assign(this.now, { open: this.open, lift: this.lift, sweep: this.sweep, beat: this.beat }); for (const s of this.sides) for (const v of s.vanes) v.bend = v.vel = 0; this.update(0); }
  /** Takes a wing off the body, or puts it back. `raw` leaves the wound to be seen. The bones are `LUp` and `RUp`, then `LFore`, `LHand` and a bone for every flight feather. */
  tear(side: 'L' | 'R', off = true, raw = true) {
    const b = this.root.getObjectByName(`${side}Up`)!, had = this.wounds[side]; b.scale.setScalar(off ? 1e-4 : 1); if (had) { had.removeFromParent(); delete this.wounds[side]; }
    if (off && raw) { const w = this.wounds[side] = stump(); if (side === 'R') w.rotation.y = Math.PI; w.rotation.z = (side === 'L' ? -1 : 1) * 0.6; w.layers.mask = this.root.layers.mask; this.root.add(w); }
  }
  private wounds: { L?: Mesh; R?: Mesh } = {};
  /** One wing by itself, torn out: its shoulder is at the origin of `root` with the raw end there, so it hangs from whatever holds it. Moved by the same numbers as a pair. */
  static loose(side: 'L' | 'R', look: Plumage, reach = 2.3) {
    const w = new Wings(null, look, reach, [0, 0, 0]); w.tear(side === 'L' ? 'R' : 'L', true, false); const s = stump(); if (side === 'L') s.rotation.y = Math.PI; w.root.getObjectByName(`${side}Up`)!.add(s); return w;
  }
  /** How brightly the ends burn, or the whole wing shines. All pairs of one plumage share it. */
  glow(k: number) { this.heat.value = k; }
  /** White wings only: 0 not there to 1 wholly there. */
  fade(k: number) { this.here.value = k; }
  update(dt: number) {
    const n = this.now, e = 1 - Math.exp(-dt * this.rate); this.t += dt; n.open += (clamp(this.open) - n.open) * e; n.lift += (this.lift - n.lift) * e; n.sweep += (this.sweep - n.sweep) * e; n.beat += (this.beat - n.beat) * (1 - Math.exp(-dt * 6)); this.phase += dt * (5 + 5 * n.beat);
    // A wing goes down slower than it comes up, and the wrist follows the arm.
    const w = this.phase + 0.35 * Math.sin(this.phase), up = Math.sin(w), late = Math.sin(w - 0.9), air = Math.sin(this.t * 1.3) * 0.5 + Math.sin(this.t * 0.71 + 1) * 0.5, o = n.open, part = Math.sin(o * Math.PI);
    const A = mixN(52, 30, o) + n.lift + air * 1.4 + up * 38 * n.beat - this.low, F = mixN(76, 11, o) + n.lift * 0.8 + air * 1.1 + (up * 22 + late * 14) * n.beat - this.low + part * 9, H = mixN(-70, 4, o) + n.lift * 0.7 + late * 34 * n.beat - this.low - (1 - late) * 8 * n.beat, back = mixN(58, 16, o) + n.sweep + air * 1.2 - Math.cos(w) * 26 * n.beat, vel = dt > 0 ? (back - this.sides[0].was) / dt : 0;
    for (const s of this.sides) {
      s.was = back; const k = s.k, abs = [A, F, H], [a, f, h] = s.arm; a.rotation.set(0, -k * back * D, k * A * D, 'YXZ'); f.rotation.set(0, k * mixN(6, -9, o) * D, k * (F - A) * D, 'YXZ'); h.rotation.set(0, k * mixN(4, -7, o) * D, k * (H - F) * D, 'YXZ');
      for (const v of s.vanes) {
        // They stream behind the arm and spring back past it.
        const want = -vel * 0.045 * v.soft + Math.sin(this.t * 2.1 + v.seed) * 1.2 * v.soft + up * 9 * n.beat * v.soft; if (dt > 0) { const st = Math.min(dt, 1 / 30); v.vel += ((Math.max(-30, Math.min(30, want)) - v.bend) * 150 - v.vel * 14) * st; v.bend += v.vel * st; }
        const r = v.rest * D, dir = mixN(v.shut, v.open, o) - this.low * mixN(0, 0.8, o) + n.lift * (v.arm === 2 ? 0.7 : 0.35) * o + (v.arm === 2 ? late * 26 : late * 8) * n.beat; QA.setFromAxisAngle(Z, k * (dir - v.rest - (abs[v.arm] - 0)) * D); QB.setFromAxisAngle(X.set(Math.sin(r), -k * Math.cos(r), 0), v.bend * D); v.o.quaternion.copy(QA).multiply(QB);
      }
    }
  }
  dispose() { this.root.removeFromParent(); }
}
