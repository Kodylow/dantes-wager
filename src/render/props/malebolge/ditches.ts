import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import { color, mix, uniform, uv } from 'three/tsl';
import { mx_noise_float } from '../../noise.ts';
import { Many } from '../../assets/crowd.ts';
import type { PropSet, Tick } from '../types.ts';
import { HALT } from '../../../story/malebolge/ditches.ts';
import { PITCH_Y } from '../../../levels/malebolge/layout.ts';
import { lonely, phoenix } from './west-low.ts';

/** What moves in the scenes of story/malebolge/ditches.ts and is not a figure of the cast. */
const smooth = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

/** The Navarrese, pulled up out of the pitch by the hair (22.35) and black with it. He sits, he talks, and he is gone. */
function grafter() {
  const root = new Group(), man = new Many([{ x: HALT.x, y: HALT.y, z: HALT.z + 5, clip: 'shade/seat', yaw: 0 }], { body: 'shade', clips: ['shade/seat', 'shade/run', 'shade/plead', 'shade/reach'], coat: [0x14100e, 0.82], rough: 0.5, shadow: true }); root.add(man.root); root.visible = false;
  root.userData.tick = ((time, _dt, _sim, on) => {
    root.visible = on?.id === 'malebolge-grafter' && on.shot < 5; if (!root.visible) return; const { shot, u } = on!, edge = HALT.z + 7, leap = shot === 3 ? smooth(0.42, 1, u) : 0, run = shot === 3 ? smooth(0.24, 0.46, u) : 0;
    if (shot === 4) { const k = Math.min(1, u / 0.24); man.move(0, { clip: 'shade/reach', yaw: Math.PI, x: HALT.x, y: PITCH_Y + 5 * (1 - k * k) - 2.4 * k, z: HALT.z + 11 + 0.4 * k }); }
    else man.move(0, { clip: shot < 2 ? 'shade/plead' : shot === 3 && u > 0.22 ? leap ? 'shade/reach' : 'shade/run' : 'shade/seat', yaw: shot === 3 && u > 0.2 ? Math.PI : 0.25, y: HALT.y + leap * 1.1 * (1 - leap * 3.6), z: HALT.z + 5 + run * (edge - HALT.z - 5) + leap * 3.2 });
    man.live(time % 3600);
  }) satisfies Tick; return root;
}

const N = 96, R = 9;
/** A snake that comes over the ground, up the back and round the neck of a standing man, and draws tight. */
export class Serpent {
  readonly mesh: Mesh; private pos = new Float32Array((N + 1) * (R + 1) * 3); private g = new BufferGeometry(); private side: number; private turns: number; private low: number; private top: number; private from: number;
  constructor(o: { side: number; turns: number; low: number; top: number; from: number }, mat: MeshStandardNodeMaterial) {
    this.side = o.side; this.turns = o.turns; this.low = o.low; this.top = o.top; this.from = o.from; const ix: number[] = [], t = new Float32Array((N + 1) * (R + 1) * 2);
    for (let i = 0; i <= N; i++) for (let j = 0; j <= R; j++) { t.set([i / N * 34, j / R * 7], (i * (R + 1) + j) * 2); if (i < N && j < R) { const a = i * (R + 1) + j, b = a + R + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } }
    this.g.setAttribute('position', new BufferAttribute(this.pos, 3)); this.g.setAttribute('uv', new BufferAttribute(t, 2)); this.g.setIndex(ix); this.mesh = new Mesh(this.g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
  }
  /** The road, by metres from where the climb begins. */
  private road(d: number, time: number, tight: number, out: Vector3) {
    if (d < 0) { const a = this.from; return out.set(Math.cos(a) * (0.33 - d) + Math.sin(-d * 3.4 + time * 2) * 0.16 * Math.min(1, -d) * -Math.sin(a), 0.055, Math.sin(a) * (0.33 - d) + Math.sin(-d * 3.4 + time * 2) * 0.16 * Math.min(1, -d) * Math.cos(a)); }
    const long = this.turns * 1.9, k = Math.min(1, d / long), a = this.from + this.side * k * this.turns * Math.PI * 2, y = 0.055 + (this.low + (this.top - this.low) * k - 0.055) * Math.min(1, d / 0.7), r = (0.33 - 0.17 * k * k) * (1 - tight * 0.2) + 0.02 * Math.sin(time * 1.6 + d * 2);
    return out.set(Math.cos(a) * r, y, Math.sin(a) * r + 0.02);
  }
  pose(head: number, time: number, tight: number) {
    const c = new Vector3(), q = new Vector3(), t = new Vector3(), b = new Vector3(), n = new Vector3(), up = new Vector3(0, 1, 0), LEN = 4.4;
    for (let i = 0; i <= N; i++) { const s = i / N, d = head - s * LEN; this.road(d, time, tight, c); this.road(d + 0.03, time, tight, q); t.subVectors(q, c).normalize(); b.crossVectors(t, up).normalize(); n.crossVectors(b, t);
      const r = s < 0.03 ? 0.016 + 0.036 * Math.sin(s / 0.03 * Math.PI / 2) : s < 0.07 ? 0.052 - 0.016 * (s - 0.03) / 0.04 : 0.036 + 0.018 * Math.sin(Math.min(1, s * 1.5) * Math.PI) - 0.032 * smooth(0.6, 1, s);
      for (let j = 0; j <= R; j++) { const a = j / R * Math.PI * 2, x = Math.cos(a) * r * 1.1, y = Math.sin(a) * r * 0.85; this.pos.set([c.x + b.x * x + n.x * y, c.y + b.y * x + n.y * y, c.z + b.z * x + n.z * y], (i * (R + 1) + j) * 3); } }
    this.g.attributes.position!.needsUpdate = true; this.g.computeVertexNormals();
  }
}
/** Scaled back, pale belly. `uv`: along him and round him. */
export function serpentHide() { const hide = new MeshStandardNodeMaterial({ roughness: 0.42 }), scale = mx_noise_float(uv().mul(6)).mul(0.5).add(0.5), belly = uv().y.div(7).sub(0.75).abs().mul(5).clamp(0, 1); hide.colorNode = mix(color(0x6b6248), mix(color(0x10170f), color(0x3c4526), scale), belly); return hide; }
function fucci(rand: () => number) {
  const root = new Group(); root.visible = false;
  const when = uniform(0.42), ash = phoenix(rand, when, '-scene'); root.add(ash);
  // His steel does not come back with him the last time. It is the man who curses.
  const man = new Many([{ x: 0, y: 0, z: 0, clip: 'shade/kneel', yaw: -2 }], { body: 'shade', clips: ['shade/kneel', 'shade/watch', 'shade/reach', 'shade/idle', 'shade/stoop'], shadow: true }); root.add(man.root);
  const hide = serpentHide();
  const snakes = [new Serpent({ side: 1, turns: 1.7, low: 0.8, top: 1.52, from: 2.4 }, hide), new Serpent({ side: -1, turns: 1.6, low: 0.45, top: 1.25, from: 0.5 }, hide)]; root.add(...snakes.map(s => s.mesh));
  const CLIP = ['shade/stoop', 'shade/kneel', 'shade/watch', 'shade/watch', 'shade/reach', 'shade/idle'];
  root.userData.tick = ((time, _dt, _sim, on) => {
    const burn = on?.id === 'malebolge-ashes', curse = on?.id === 'malebolge-fucci';
    root.visible = burn && on.shot === 1 || curse; if (!on || !root.visible) return;
    ash.visible = burn; man.root.visible = curse; snakes.forEach(s => { s.mesh.visible = curse && on.shot === 5; });
    if (burn) when.value = 0.43 + 0.19 * smooth(0, 0.4, on.u) + 0.3 * smooth(0.5, 1, on.u);
    if (curse) { man.move(0, { clip: CLIP[on.shot]! }); man.live(time % 3600); snakes.forEach((s, i) => s.pose(-1.6 + (4.9 - i * 0.5) * smooth(0, 0.62 + i * 0.1, on.u), time % 3600, smooth(0.6, 0.85, on.u))); }
  }) satisfies Tick; return root;
}
/** Guido beside the road, for as long as he is telling it (27.67-123). At the end the wind of a wing puts him down to an ember. */
function guido() {
  const root = lonely('malebolge-logician'), own = root.userData.tick as Tick;
  root.userData.tick = ((t, dt, sim, on) => { root.visible = on?.id === 'malebolge-logician'; if (!on || !root.visible) return; own(t, dt, sim, on); root.scale.y = 1 - 0.75 * (on.shot === 3 ? smooth(0.5, 0.62, on.u) : 0); }) satisfies Tick; return root;
}
export const ditches: PropSet = { 'malebolge:guido-road': guido, 'malebolge:grafter': grafter, 'malebolge:fucci': fucci };
