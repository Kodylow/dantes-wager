import { type Material, type Node, AddEquation, BufferAttribute, Color, CustomBlending, DoubleSide, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, OneFactor, OneMinusSrcAlphaFactor, Vector3, type BufferGeometry } from 'three/webgpu';
import { cameraPosition, cameraWorldMatrix, exp, float, positionWorld, texture, uniform, vec4 } from 'three/tsl';
import type { Mood } from '../../sim/types.ts';
import { noiseTexture } from './noise.ts';

/** Uniforms every effect in a level shares. `clock` always runs; `sim` is sim.time, so it stops with hitstop and cutscenes.
 *  `beat` is sim.clock, which times winds and is wound back on respawn. */
export class Env {
  /** The last few that were made, so that a place whose light changes in play can carry them with it: those whose `mood` is its level's. */ static readonly made: Env[] = [];
  clock = uniform(0); sim = uniform(0); beat = uniform(0);
  mood: Mood; fog; density; key; keyDir; accent; sky; ambient; eye = uniform(new Vector3());
  constructor(mood: Mood) {
    this.mood = mood; Env.made.push(this); if (Env.made.length > 12) Env.made.shift();
    this.fog = uniform(new Color(mood.fog)); this.density = uniform(mood.fogDensity); this.sky = uniform(new Color(mood.sky));
    this.key = uniform(new Color(mood.key)); this.accent = uniform(new Color(mood.accent)); this.ambient = uniform(new Color(mood.ambient));
    this.keyDir = uniform(new Vector3(mood.keyDir.x, mood.keyDir.y, mood.keyDir.z).normalize());
  }
  /** 1 near the eye, 0 where the level's own fog has swallowed everything. */
  clear() { const d = positionWorld.distance(cameraPosition).mul(this.density); return exp(d.mul(d).negate()); }
}
type F = number | Node<'float'>;
const F = (x: F) => typeof x === 'number' ? float(x) : x;
/** Smooth ramp from 0 at `a` to 1 at `b`. Unlike the built-in smoothstep it is defined for a > b, which GLSL and WGSL leave open. */
export const ramp = (a: F, b: F, x: F) => { const t = F(x).sub(a).div(F(b).sub(a)).clamp(0, 1); return t.mul(t).mul(t.mul(-2).add(3)); };
export const noise = () => texture(noiseTexture());
export const camRight = () => cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz;
export const camUp = () => cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz;

/** Unlit, premultiplied output: alpha 0 adds light, alpha 1 covers. Smoke and sparks can therefore share one draw. */
export function glaze(): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial(); m.transparent = true; m.depthWrite = false; m.fog = false; m.side = DoubleSide; m.toneMapped = false;
  m.blending = CustomBlending; m.blendEquation = AddEquation; m.blendSrc = OneFactor; m.blendDst = OneMinusSrcAlphaFactor; return m;
}
/** A strip of quads, x and y in -0.5..0.5, ready to carry instanced attributes. */
export function strip(nx = 1, ny = 1): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry(); g.instanceCount = 1; const p: number[] = [], uv: number[] = [], ix: number[] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { p.push(i / nx - 0.5, j / ny - 0.5, 0); uv.push(i / nx, j / ny); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); return g;
}
/** Effect meshes are placed by their shaders in world space, so they never move, cull or cast. */
export function drawn(g: BufferGeometry, m: Material, order: number): Mesh {
  const q = new Mesh(g, m); q.frustumCulled = false; q.castShadow = q.receiveShadow = false; q.matrixAutoUpdate = false; q.renderOrder = order; return q;
}
