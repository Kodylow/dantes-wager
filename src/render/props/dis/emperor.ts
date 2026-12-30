/** Lucifer as the level wears him: the same creature as in his fight (src/render/guardians/emperor), so that whoever has seen one knows the other. The grown faces, the men in his mouths, his wings, his free hand and his neck are the fight's own; the laid arm and the breast stay the level's, for Dante climbs them.
 *  Here he takes no notice of anybody: he weeps, chews, and beats his wings (34.46-57). */
import { type BufferGeometry, DoubleSide, FogExp2, Group, type Mesh, Quaternion, type Scene } from 'three/webgpu';
import type { Emperor } from '../../../sim/guardians/emperor.ts';
import type { Sim } from '../../../sim/sim.ts';
import { coat, sculpture, wearFaces, wearHand, wearMen } from '../../guardians/emperor/body-grown.ts';
import { Arm, Hand } from '../../guardians/emperor/body-hand.ts';
import { inn, out } from '../../guardians/emperor/body-face.ts';
import { Heads } from '../../guardians/emperor/body-head.ts';
import { facing, fog, hide, mesh, part, pic, piece, ramp, told, tri, tsl, V, type N, type Warp } from '../../guardians/emperor/body-kit.ts';
import { torn } from './wounds.ts';
import { Wings } from '../../guardians/emperor/body-wings.ts';

const { abs, attribute, float, mix, vec2, vec3, vec4 } = tsl;
/** The road up his arm: hide, cracked and corded, with black veins under it and the hair frozen flat along it; snow only where the wind leaves it, in the lee of the folds and down the hollows. All of it white, it was a ski slope, and Dante a hole in it. */
function road() {
  return hide({ baked: true, white: 0.95, size: 0.8, bounce: 0.3, over: ({ c, rough, glow, p, w, white }) => {
    // Along the arm, across it: he lies from hand to shoulder a little askew of z.
    const along = p.z.mul(0.97).sub(p.x.mul(0.24)), over = p.x.mul(0.97).add(p.z.mul(0.24)), drift = fog(vec2(over.mul(0.047), along.mul(0.013))).r.mul(0.5).add(fog(vec2(over.mul(0.13), along.mul(0.041))).g.mul(0.38)).add(fog(p.xz.mul(0.31)).r.mul(0.16)), bare = ramp(0.68, 0.57, drift).toVar();
    const a = tri(pic('hide'), p.div(7.3), w).b, b = tri(pic('pelt'), p.div(2.6), w).b, big = fog(p.xz.mul(0.017)).g, skin = mix(vec3(0.085, 0.07, 0.072), vec3(0.24, 0.2, 0.19), big).mul(a.mul(1.1).add(0.3)).mul(b.mul(0.9).add(0.45)).toVar();
    const q = vec2(over, along).add(vec2(fog(p.xz.mul(0.033)).r, fog(p.xz.mul(0.029)).g).sub(0.5).mul(9)), vein = ramp(0.05, 0.004, abs(fog(q.mul(vec2(0.024, 0.0095))).r.sub(0.5))).max(ramp(0.022, 0.004, abs(fog(q.mul(vec2(0.052, 0.02)).add(0.4)).g.sub(0.5))).mul(0.7));
    skin.assign(mix(skin, vec3(0.022, 0.03, 0.045), vein.mul(0.7))); const hair = fog(vec2(q.x.mul(2.9), q.y.mul(0.23))).r.mul(0.4).add(fog(vec2(q.x.mul(7.1), q.y.mul(0.41))).g.mul(0.35)).add(fog(vec2(over.mul(0.83), along.mul(0.31))).b.mul(0.25)), fell = ramp(0.52, 0.68, fog(p.xz.mul(0.037).add(0.7)).r); skin.assign(mix(skin, vec3(0.03, 0.025, 0.025).mul(hair.mul(2.2)).add(vec3(0.06, 0.07, 0.085).mul(ramp(0.54, 0.74, hair))), fell.mul(0.85)));
    const k = bare.mul(white.mul(0.45).add(0.55)), rime = ramp(0.62, 0.9, fog(p.xz.mul(0.8)).g.add(b.mul(0.3))).mul(0.16); c.assign(mix(c.mul(mix(float(1), vec3(0.42, 0.48, 0.56), white)), mix(skin, vec3(0.4, 0.47, 0.54), rime), k)); rough.assign(mix(rough, mix(float(0.52), float(0.6), vein), k)); void glow;
    // Where he is split (wounds.ts): dark flesh frozen in ropes, fat and sinew pale in it, and ice over all.
    const raw = attribute('color', 'vec4').w.oneMinus().toVar(), rope = fog(vec2(over.mul(0.42).add(p.y.mul(0.13)), p.y.mul(0.06))).r.mul(0.55).add(fog(vec2(over.mul(1.7), p.y.mul(0.31))).g.mul(0.45)), fat = ramp(0.57, 0.66, rope), wet = b.mul(1.1).add(0.35), flesh = mix(mix(vec3(0.1, 0.018, 0.02), vec3(0.42, 0.085, 0.07), ramp(0.3, 0.6, rope)), vec3(0.6, 0.47, 0.4), fat.mul(0.6)).mul(wet), glaze = ramp(0.6, 0.78, fog(vec2(over.mul(0.21), p.y.mul(0.27))).g.add(a.mul(0.12))).mul(0.55), open = ramp(0.12, 0.6, raw);
    c.assign(mix(c, mix(flesh, vec3(0.3, 0.4, 0.47), glaze), open)); rough.assign(mix(rough, float(0.34), open));
  } });
}

/** The three men were placed for the carved lips, and the grown ones stand further out: Brutus and Cassius hung inside the chins, out of sight. Each is drawn out over the lip that bears him, the more the lower he hangs, and made a third larger, for here they are seen from the far side of a scene. `at` is where he is held and `on` how far he comes out, in the measures of his own face. */
const HUNG = [{ at: [0.3, -11.4, 12.6], on: 1.6, low: 0.7, up: 1 }, { at: [-0.6, -11.6, 12.9], on: 0.9, low: 3.3, up: 0.7 }, { at: [0.8, -11.6, 12.9], on: 0.9, low: 2.7, up: 0.7 }];
function hung(heads: Heads) {
  HUNG.forEach(({ at: [x, y, z], on, low, up }, i) => { const p = (heads.root.getObjectByName(`emperor-man-${i}`) as Mesh).geometry.getAttribute('position'), v = V(); for (let k = 0; k < p.count; k++) { inn(i, v.fromBufferAttribute(p, k)); v.set(x + (v.x - x) * 1.35, y + (v.y - y) * 1.35 + up, z + (v.z - z) * 1.35); const d = Math.min(1, Math.max(0, (y + 1.6 - v.y) / 2.2)); v.z += on + low * d * d * (3 - 2 * d); out(i, v); p.setXYZ(k, v.x, v.y, v.z); } p.needsUpdate = true; });
}

const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Under his shoulder there is a hollow, where the hair has kept the ice off his side: there Dante goes down. The flesh was carved to the ice, over a hole that the rules leave open; here what hung in the way is drawn up to where the shoulder is solid. */
function lifted(g: BufferGeometry): BufferGeometry {
  const p = g.getAttribute('position'), ROOF = 16.5; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = ease(-43.5, -48.5, x) * ease(27, 20, z); if (k <= 0 || y >= ROOF) continue; const roof = ROOF + 1.1 * Math.sin(x * 0.7 + z * 0.4) + 0.8 * Math.sin(z * 0.9 - x * 0.3); p.setY(i, y + (roof - y) * 0.92 * k); }
  p.needsUpdate = true; return g;
}

/** The free hand has broken out of the lake and holds on to it, arched, each finger driven down through the ice: where its palm is, which way the fingers go, and which way its back looks. */
const PALM = V(67, 7.4, 92), FINGERS = V(-0.12, 0.27, 1), BACK = V(0, 1, 0), SHOULDER = V(51, 21, 2);
export class Worn {
  readonly root = new Group(); readonly ready: Promise<unknown>; private heads = new Heads(); private wings = new Wings(); private arm = new Arm(); private hand = new Hand(false, 'free'); private turn: Quaternion; private jaw = { red: 0.4, pale: 0.4, black: 0.4 };
  /** What the parts ask of the rules of his fight, held still where he is a mill in the fog. */
  private rule = { phase: 'mill', beat: 'still', ride: null, act: null, carry: null, faces: ['red'], jaw: this.jaw, gaze: V(0, 60, 200), heave: 0, light: 0, pt: 0, spread: 0, wind: 0, mine: (p: { x: number; y: number; z: number }) => p } as unknown as Emperor;
  constructor() {
    this.root.name = 'lucifer'; this.root.add(this.heads.root, this.wings.mesh, this.arm.mesh, this.hand.root); this.turn = facing(FINGERS.clone().normalize(), BACK.clone().normalize());
    const men = ['man-red', 'man-pale', 'man-black'].map(sculpture), faces = ['face-red', 'face-pale', 'face-black'].map(sculpture);
    this.ready = Promise.all([this.heads.ready.then(async () => { wearFaces(this.heads, await Promise.all(faces)); wearMen(this.heads, await Promise.all(men)); hung(this.heads); }), sculpture('hand').then(p => wearHand(this.hand, p, null)), Promise.all([piece('him'), sculpture('trunk')]).then(([[him], breast]) => {
      // Of the carving only what Dante climbs is kept: the laid arm, and the shoulder he stands on.
      const p = part(him, q => q.y > -3 && (q.x < -36 || q.z > 45 && q.x < 0) ? 'arm' : 'gone'), own: Warp = { turn: vec4(0, 0, 0, 1), put: (q: N) => q };
      const chest = coat(breast, { warp: own, frost: 0.85, grain: 3.4, bounce: 0.34, grey: 0.25, tint: vec3(0.82, 0.86, 0.94) }); chest.side = DoubleSide; this.root.add(mesh(lifted(breast.geometry), chest, 'trunk'), mesh(lifted(torn(p.arm)), road(), 'laid'));
    })]);
  }
  /** `spread` 0 folded to 1 "opened wide apart" (34.72); `wind` what they stir up. */
  step(sim: Sim, time: number, dt: number, spread: number, wind: number, scene: Scene) {
    const g = this.rule as unknown as { spread: number; wind: number; pt: number }; told.time.value = time; g.spread = spread; g.wind = wind; g.pt = time;
    const f = scene.fog; if (f instanceof FogExp2) { told.air.value.copy(f.color); told.thick.value = f.density * 0.82; }   // he is the one thing that must be seen from far
    // Each mouth chews by itself: slow to open, quick to shut, and then it grinds.
    (['red', 'pale', 'black'] as const).forEach((k, i) => { const c = (time * [0.31, 0.23, 0.27][i] + i * 0.37) % 1, up = Math.min(1, c / 0.55), shut = Math.min(1, Math.max(0, (c - 0.6) / 0.07)); this.jaw[k] = 0.3 + 0.45 * up * up * (3 - 2 * up) * (1 - shut) + 0.06 * Math.sin(time * 5.3 + i) * shut; });
    this.heads.update(this.rule, sim, dt, 0); this.heads.shelf.visible = false; this.wings.update(this.rule, sim, dt, 0);
    this.hand.pose(PALM, this.turn, 0.6 + 0.02 * Math.sin(time * 0.6) + 0.05 * wind, dt, 1.4, 0.1, 0.5); this.arm.update(SHOULDER, this.hand.wrist, dt, true);
  }
}
