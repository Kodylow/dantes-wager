import { BufferAttribute, Color, FrontSide, MeshStandardMaterial, MeshStandardNodeMaterial, SkinnedMesh, type Node, type Object3D } from 'three/webgpu';
import { attribute, float, mix, mx_worley_noise_vec2, positionGeometry, pow, smoothstep, texture, uniform, vec3, vec4 } from 'three/tsl';
import { mx_noise_float } from '../noise.ts';

/** Ember: a shadow of Dante's own that has taken the fire. The armour is burnt black over a body that is still alight, and shows it at every crack, seam and eye.
 *  A material over the umbra's body, so it costs what an umbra costs: one mesh, one draw. */
export interface Burning {
  /** 0 banked coal, 1 white in the cracks. Raise it through a wind-up, so the light is the warning. */
  heat: number;
  /** 0 to 1: how far water has put it out. The cracks close from the feet up and the crust goes dull. */
  quench: number;
  update(dt: number): void; dispose(): void;
}
/** Iron heated in the dark: red, orange, straw. `k` 0 to 1. */
const glow = (k: Node<'float'>) => vec3(smoothstep(0, 0.32, k), pow(smoothstep(0.12, 0.95, k), float(1.5)).mul(0.62), pow(smoothstep(0.5, 1.15, k), float(2)).mul(0.34));

export function kindle(body: Object3D, seed = 0): Burning {
  let mesh: SkinnedMesh | undefined; body.traverse(o => { if (o instanceof SkinnedMesh) mesh ??= o; }); if (!mesh) throw new Error('Ember needs a skinned body');
  const old = mesh.material as MeshStandardMaterial, g = mesh.geometry, heat = uniform(0), wet = uniform(0), clock = uniform(seed * 7.3);
  // Which of it is cloth: only cloth burns away at the hem.
  if (!g.getAttribute('cloth')) {
    const cloth = mesh.skeleton.bones.map(b => /^(Skirt|Cape)/.test(b.name) ? 1 : 0), ix = g.getAttribute('skinIndex'), w = g.getAttribute('skinWeight'), a = new Float32Array(ix.count);
    for (let i = 0; i < ix.count; i++) for (let k = 0; k < 4; k++) a[i] += cloth[ix.getComponent(i, k)] * w.getComponent(i, k);
    g.setAttribute('cloth', new BufferAttribute(a, 1));
  }
  const p = positionGeometry.add(seed * 3.1), cloth = attribute<'float'>('cloth', 'float'), m = new MeshStandardNodeMaterial(); m.side = old.side ?? FrontSide;
  const skin = old.map ? texture(old.map) : vec4(0.05, 0.05, 0.05, 1), lum = skin.rgb.dot(vec3(0.3, 0.59, 0.11));
  // Plates of crust, with fire between them. Two sizes, so that it reads from ten metres and from one.
  const warp = vec3(mx_noise_float(p.mul(5)), mx_noise_float(p.mul(5).add(9)), mx_noise_float(p.mul(5).add(21))).mul(0.07), q = p.add(warp), big = mx_worley_noise_vec2(q.mul(5.5)), small = mx_worley_noise_vec2(q.mul(15)), gapBig = big.y.sub(big.x), gapSmall = small.y.sub(small.x);
  // Heat wanders through it and climbs, as it does through a coal when somebody blows on it.
  const drift = mx_noise_float(vec3(p.x.mul(2.6), p.y.mul(2.6).sub(clock.mul(0.55)), p.z.mul(2.6).add(clock.mul(0.13)))).mul(0.5).add(0.5), flick = mx_noise_float(vec3(clock.mul(3.1), p.y.mul(1.4), float(seed))).mul(0.16).add(0.92);
  const out = smoothstep(-0.25, 0.25, wet.mul(2.6).sub(1.3).sub(positionGeometry.y).add(drift.sub(0.5).mul(0.5))).mul(smoothstep(0, 0.05, wet)), alive = out.oneMinus();
  const core = smoothstep(0.35, -0.35, positionGeometry.y.sub(0.35).abs().sub(0.2)), hot = drift.mul(0.75).add(core.mul(0.28)).add(heat.mul(0.55));
  // Most of it is sound black iron. The splits come in runs, where the fire has worked longest, and spread as it draws breath.
  const run = mx_noise_float(p.mul(1.9).add(4)).mul(0.5).add(0.5).add(mx_noise_float(p.mul(6.5)).mul(0.14)), split = smoothstep(mix(float(0.56), float(0.36), heat), mix(float(0.74), float(0.62), heat), run), deep = smoothstep(0.25, 1, split);
  const crack = smoothstep(mix(float(0.028), float(0.07), heat).mul(split.add(0.25)), float(0), gapBig).mul(smoothstep(0.02, 0.4, split)).add(smoothstep(mix(float(0.03), float(0.075), heat), float(0), gapSmall).mul(deep).mul(0.75)).clamp(0, 1);
  // What the plates do not cover is the coal itself: dull, mottled, skinned over with ash, and brightest where the plate has just let it breathe.
  const mottle = smoothstep(0.42, 0.95, mx_noise_float(q.mul(14)).mul(0.5).add(0.5).add(mx_noise_float(q.mul(42)).mul(0.22)).add(mx_noise_float(p.mul(3.5)).mul(0.3)));
  const seam = smoothstep(0.022, 0.004, lum).mul(mottle).mul(split.mul(0.3).add(0.32)).mul(heat.mul(0.45).add(0.75));
  // Two slits behind the visor. Never a face.
  const side = positionGeometry.x.abs().sub(0.041), slit = vec3(side, positionGeometry.y.sub(0.85).add(side.mul(-0.35)).mul(2.1), 0).length(), eye = smoothstep(0.02, 0.006, slit).mul(smoothstep(0.12, 0.03, lum).mul(0.7).add(0.3)).mul(smoothstep(-0.02, -0.06, positionGeometry.z));
  // The heat under the plates shows through them before it splits them.
  const under = deep.mul(smoothstep(0.7, 1.4, hot)).mul(mottle).mul(0.3), t = crack.mul(hot).add(seam.mul(hot)).add(under).mul(flick).add(eye.mul(heat.mul(0.3).add(0.5))).mul(alive).mul(cloth.mul(0.85).oneMinus());
  // The hem: eaten upwards, and never the same twice.
  const eaten = positionGeometry.y.add(0.52).add(mx_noise_float(p.mul(9)).mul(0.13)).add(mx_noise_float(p.mul(27)).mul(0.05)), edge = smoothstep(0.055, 0.0, eaten).mul(cloth).mul(drift.mul(0.8).add(0.35)).mul(alive);
  m.opacityNode = mix(float(1), smoothstep(-0.002, 0.002, eaten), smoothstep(0.35, 0.5, cloth)); m.alphaTest = 0.5;
  const ash = smoothstep(0.5, 0.85, mx_noise_float(p.mul(11)).mul(0.5).add(0.5).add(mx_noise_float(p.mul(60)).mul(0.18))).mul(crack.oneMinus()), char = vec3(0.016, 0.0145, 0.0135).add(skin.rgb.mul(0.16));
  m.colorNode = mix(char, vec3(0.17, 0.16, 0.15), ash.mul(0.55)).mul(mix(float(1), float(0.55), out));
  m.roughnessNode = mix(float(0.62).add(ash.mul(0.35)).sub(lum.mul(0.4)), float(0.28), out.mul(0.8)); m.metalnessNode = float(0.12);
  if (old.normalMap) { m.normalMap = old.normalMap; m.normalScale.copy(old.normalScale); }
  const strength = pow(t, float(1.6)).mul(mix(float(6), float(11), heat));
  m.emissiveNode = glow(t).mul(strength).add(glow(edge.mul(0.8)).mul(edge).mul(5)); m.emissive = new Color(0xffffff);
  const skinOf = mesh, gone = uniform(0).onObjectUpdate(() => (skinOf.userData.look as { dissolve?: number } | undefined)?.dissolve ?? 0), ashes = mx_noise_float(q.mul(9)).mul(0.5).add(mx_noise_float(q.mul(27)).mul(0.2)).add(0.5).clamp(0.02, 0.98); m.maskNode = ashes.sub(gone.mul(1.05)).greaterThan(0);
  mesh.material = m;
  return {
    get heat() { return heat.value; }, set heat(v) { heat.value = v; }, get quench() { return wet.value; }, set quench(v) { wet.value = v; },
    update(dt) { clock.value += dt * (1 + heat.value * 2.5); }, dispose() { m.dispose(); },
  };
}
