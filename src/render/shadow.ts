import { Matrix4, type DirectionalLight } from 'three/webgpu';
import { Fn, If, Loop, dot, float, int, interleavedGradientNoise, ivec2, max, min, normalWorldGeometry, pow, screenCoordinate, texture, uniform, vec2, vogelDiskSample } from 'three/tsl';
import { TURN } from './post/past.ts';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;
/** A frame counter from whoever gathers past frames; the pattern below stands still while it is 0. */
export const SHADOW_TURN = uniform(0) as N;
/** Half the width of the sun, as an angle. The real one is 0.0047; haze round a low sun makes it wider. */
export const DISC = 0.0085;
const LOOKS = 8, TAPS = 12, FAR = 45, MOST = DISC * FAR;

/** Shadows as a sun with a width throws them: sharp at the foot of a thing and softer the further it falls from what casts it.
 *  First it looks about for what stands between here and the sun, and how far off; then it gathers light over a disc of the size that distance gives.
 *  Each look is held to the plane of the ground it stands on, or a low sun would have every floor shade itself. */
export function softSun(sun: DirectionalLight, wide: number, deep: number) {
  const axes = uniform(new Matrix4()).onRenderUpdate((_: unknown, self: N) => { self.value.copy(sun.shadow.camera.matrixWorld); }) as N;
  (sun.shadow as unknown as { filterNode: unknown }).filterNode = Fn(({ depthTexture, shadowCoord }: N, builder: N) => {
    const map = texture(depthTexture) as N, size = depthTexture.image.width as number, gl = !!builder.renderer.backend.isWebGLBackend, at = shadowCoord.toVar();
    const n = normalWorldGeometry as N, tilt = vec2(dot(axes.element(0).xyz, n), dot(axes.element(1).xyz, n).negate()).div(max(dot(axes.element(2).xyz, n), 0.12)).clamp(-6, 6).toVar();
    // How much nearer the sun this ground is, at a step of `o` metres across the map.
    const plane = (o: N) => at.z.add(dot(o, tilt).div(deep)), uv = (o: N) => at.xy.add(o.div(wide)), lit = (o: N, z: N) => map.sample(uv(o)).compare(z).r;
    const phi = interleavedGradientNoise(screenCoordinate.xy.add(SHADOW_TURN.mul(5.588238))).mul(6.2831853).toVar(), found = float(0).toVar(), far = float(0).toVar(), out = float(1).toVar();
    Loop({ start: int(0), end: int(LOOKS), type: 'int', condition: '<' }, ({ i }: N) => {
      const o = vogelDiskSample(i, int(LOOKS), phi).mul(MOST).toVar(), z = plane(o).toVar();
      if (gl) { // No plain reading of a shadow map there, only yes or no: a second question at a distance of its own for each look says how far off, over all of them.
        const no = float(1).sub(lit(o, z)).toVar(), t = float(i).add(0.5).div(LOOKS), d = float(0.3).mul(pow(float(150), t)); found.addAssign(no); far.addAssign(float(1).sub(lit(o, z.sub(d.div(deep)))).min(no)); }
      else { const d = z.sub(map.load(ivec2(uv(o).clamp(0, 0.9999).mul(size))).r).toVar(); If(d.greaterThan(0), () => { found.addAssign(1); far.addAssign(d.mul(deep)); }); }
    });
    If(found.greaterThan(0.01), () => {
      const mean = gl ? float(0.3).mul(pow(float(150), far.div(found))) : far.div(found), r = max(min(mean, FAR).mul(DISC), 1.3 * wide / size).toVar(), sum = float(0).toVar();
      Loop({ start: int(0), end: int(TAPS), type: 'int', condition: '<' }, ({ i }: N) => { const o = vogelDiskSample(i, int(TAPS), phi).mul(r).toVar(); sum.addAssign(lit(o, plane(o))); });
      out.assign(sum.div(TAPS));
    });
    return out;
  });
}

/** How many metres across the lamp's shadow map is. It may change from shot to shot. */
export interface Wide { wide: { value: number } }
/** The same for a lamp hung close to a figure: `disc` is its width as a slope, so the edge of a shadow is as soft as `disc` times what lies between. Nothing further off than half a metre makes it softer. */
export function softLamp(lamp: DirectionalLight, deep: number, disc: number): Wide {
  const wide = uniform(2) as N, axes = uniform(new Matrix4()).onRenderUpdate((_: unknown, self: N) => { self.value.copy(lamp.shadow.camera.matrixWorld); }) as N, near = 0.5;
  (lamp.shadow as unknown as { filterNode: unknown }).filterNode = Fn(({ depthTexture, shadowCoord }: N, builder: N) => {
    const map = texture(depthTexture) as N, size = depthTexture.image.width as number, gl = !!builder.renderer.backend.isWebGLBackend, at = shadowCoord.toVar(), n = normalWorldGeometry as N;
    const tilt = vec2(dot(axes.element(0).xyz, n), dot(axes.element(1).xyz, n).negate()).div(max(dot(axes.element(2).xyz, n), 0.2)).clamp(-4, 4).toVar(), plane = (o: N) => at.z.add(dot(o, tilt).div(deep)), uv = (o: N) => at.xy.add(o.div(wide));
    const phi = interleavedGradientNoise(screenCoordinate.xy.add(TURN.mul(5.588238))).mul(6.2831853).toVar(), found = float(0).toVar(), far = float(0).toVar(), out = float(1).toVar();
    if (gl) { found.assign(1); far.assign(0.08); } // Only yes or no can be read there: one softness for all.
    else Loop({ start: int(0), end: int(12), type: 'int', condition: '<' }, ({ i }: N) => { const o = vogelDiskSample(i, int(12), phi).mul(disc * near).toVar(), d = plane(o).sub(map.load(ivec2(uv(o).clamp(0, 0.9999).mul(size))).r).toVar(); If(d.greaterThan(0), () => { found.addAssign(1); far.addAssign(d.mul(deep)); }); });
    If(found.greaterThan(0.01), () => {
      const r = max(min(far.div(found), near).mul(disc), wide.mul(1.4 / size)).toVar(), sum = float(0).toVar();
      Loop({ start: int(0), end: int(16), type: 'int', condition: '<' }, ({ i }: N) => { const o = vogelDiskSample(i, int(16), phi).mul(r).toVar(); sum.addAssign(map.sample(uv(o)).compare(plane(o)).r); });
      out.assign(sum.div(16));
    });
    return out;
  });
  return { wide };
}
