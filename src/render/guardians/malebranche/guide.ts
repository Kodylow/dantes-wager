import { Group, Quaternion, Vector3, type SkinnedMesh } from 'three/webgpu';
import { ready } from '../../assets/index.ts';
import { makeFigure, type Rig } from '../../characters.ts';
import { noise3, sculpt, type Blob, type BoneDef } from '../sculpt.ts';
import { rng } from '../../../sim/math.ts';
/** The guide who carries you: the marble Virgil of the cutscenes, or, if his body has not loaded, a robe with a dark hood. */
type P3 = [number, number, number];
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), UP = new Vector3(0, 1, 0);
export class Guide {
  /** What to put in the scene. */
  readonly root = new Group(); private man: Rig | null = null; mesh: SkinnedMesh; tris: number; private bone; private hold = 0; private lie = 0; private life = 0;
  constructor() {
    const B: BoneDef[] = [{ name: 'hips', at: [0, 0.95, 0] }, { name: 'knees', at: [0, 0.52, -0.02], parent: 'hips' }, { name: 'chest', at: [0, 1.25, 0], parent: 'hips' }, { name: 'head', at: [0, 1.58, 0], parent: 'chest' }], o: Blob[] = [], add = (bone: string, a: P3, b: P3, ra: number, rb: number, k = 0.08, e: Partial<Blob> = {}) => o.push({ bone, a, b, ra, rb, k, ...e });
    for (const s of [-1, 1]) B.push({ name: `a${s}`, at: [s * 0.21, 1.47, 0], parent: 'chest' }, { name: `f${s}`, at: [s * 0.3, 1.18, 0.02], parent: `a${s}` });
    add('knees', [0, 0.12, 0.02], [0, 0.5, 0], 0.27, 0.21, 0.1, { flat: [1, 1, 0.8] }); add('hips', [0, 0.5, 0], [0, 1.02, 0], 0.21, 0.165, 0.1, { flat: [1, 1, 0.8] }); add('chest', [0, 1.02, 0], [0, 1.4, 0], 0.165, 0.18, 0.1, { flat: [1.1, 1, 0.8] });
    for (const s of [-1, 1]) { add('chest', [s * 0.06, 1.45, 0], [s * 0.2, 1.44, 0], 0.09, 0.085); add(`a${s}`, [s * 0.21, 1.44, 0], [s * 0.3, 1.18, 0.02], 0.08, 0.085, 0.06); add(`f${s}`, [s * 0.3, 1.18, 0.02], [s * 0.33, 0.93, -0.06], 0.085, 0.115, 0.05); add(`f${s}`, [s * 0.33, 0.84, -0.09], [s * 0.33, 0.78, -0.11], 0.034, 0.026, 0.02, { tint: 0x3a3029 }); o.push({ bone: `f${s}`, a: [s * 0.335, 0.86, -0.08], ra: 0.075, k: 0.02, cut: true }); }
    add('head', [0, 1.5, 0.03], [0, 1.68, 0.02], 0.13, 0.145, 0.08); add('head', [0, 1.74, 0.0], [0, 1.72, 0.14], 0.11, 0.05, 0.08); add('head', [0, 1.8, -0.06], [0, 1.77, -0.13], 0.055, 0.04, 0.06); o.push({ bone: 'head', a: [0, 1.655, -0.13], b: [0, 1.6, -0.14], ra: 0.088, rb: 0.07, k: 0.03, cut: true }); add('head', [0, 1.64, -0.02], [0, 1.6, -0.02], 0.07, 0.07, 0.01, { tint: 0x020202 });
    const fold = (x: number, y: number, z: number) => { const a = Math.atan2(z, x), low = Math.max(0, Math.min(1, (1.35 - y) / 1.1)); return (Math.abs(Math.sin(a * 7 + noise3(x * 3, y * 1.6, z * 3) * 2.2)) - 0.5) * 0.04 * low + noise3(x * 8, y * 4, z * 8) * 0.009; };
    const s = sculpt({ bones: B, blobs: o, relief: fold, cell: 0.03, colour: 0xa39c8c, roughness: 0.95, grain: 0.1, grainScale: 40, rand: rng(3) }); this.mesh = s.mesh; this.bone = s.bone; this.tris = s.tris; this.root.visible = false; if (ready('virgil')) { this.man = makeFigure('virgil'); this.tris = 0; } this.root.add(this.man?.root ?? this.mesh);
  }
  /** `slope` is the fall of the rock in radians below level. */
  update(v: { p: { x: number; y: number; z: number }; yaw: number; on: boolean; lie: number; hold: number }, slope: number, dt: number) {
    const m = this.root, k = 1 - Math.exp(-dt * 10); m.visible = v.on; if (!v.on) return; this.life += dt; this.lie += (v.lie - this.lie) * k; this.hold += (v.hold - this.hold) * k; const l = this.lie, back = l * (Math.PI / 2 - slope + 0.16), f = { x: -Math.sin(v.yaw), z: -Math.cos(v.yaw) };
    // Feet first down the rock, his back to it, you above his breast.
    m.position.set(v.p.x + f.x * 1.0 * l, v.p.y + (0.2 - 1.0 * Math.sin(slope)) * l, v.p.z + f.z * 1.0 * l); m.quaternion.setFromAxisAngle(UP, v.yaw).multiply(new Quaternion().setFromAxisAngle(X, back));
    if (this.man) { this.man.pose(this.hold > 0.5 ? 'embrace' : 'reach', this.life); return; }
    const b = this.bone, sway = Math.sin(this.life * 1.3) * 0.02, q = (n: string, x: number, y = 0) => b[n].quaternion.setFromAxisAngle(X, x).multiply(new Quaternion().setFromAxisAngle(Y, y)); q('hips', sway); q('knees', -0.35 * l + Math.sin(this.life * 19) * 0.05 * l); q('chest', -0.14 * l - this.hold * 0.12 + sway); q('head', -0.3 * l - this.hold * 0.25, Math.sin(this.life * 0.7) * 0.12 * (1 - l));
    // Arms open toward you while he waits; then they close.
    const wait = 0.55 + Math.sin(this.life * 1.1) * 0.06; for (const s of [-1, 1]) { q(`a${s}`, wait + this.hold * 0.15, s * (0.1 + 0.3 * this.hold)); q(`f${s}`, 0.45 + this.hold * 0.2, s * (this.hold * 1.05 - 0.25 * (1 - this.hold))); }
  }
}
