/** What the lamps over the seven gates throw on the walls and floors under them. They stand still and there are few, so each surface works them out for itself, and no light is added to the scene. */
import { Vector3 } from 'three/webgpu';
import { pol, PORTALS, R, ROSTRA, wallTop } from '../../../levels/limbo/castle.ts';
import { ramp } from '../../elements/gpu.ts';
import { tsl, type N } from '../../post/nodes.ts';
const { cameraPosition, dot, float, max, reflect, vec3 } = tsl;
const LAMPS = PORTALS.filter(([n]) => n !== 7).map(([n, a, r, t]) => { const p = n === 3 ? pol(ROSTRA.a, R[3] - 1.6, ROSTRA.t - 1.8, wallTop(3)) : pol(a, r, t, wallTop(n)); return new Vector3(p.x, p.y + 8, p.z); });
const WARM = vec3(0.95, 0.56, 0.2), REACH = 36;

/** Light that falls on a place `w` whose face looks along `n`; `gleam` (0 to 1) is how wet it is, and gives the lamps back as streaks. */
export function lamplight(w: N, n: N, gleam?: N): { fall: N; shine: N } {
  let fall: N = float(0), shine: N = float(0); const back = gleam ? reflect(w.sub(cameraPosition).normalize(), n).toVar() : null;
  for (const at of LAMPS) {
    const d = vec3(at.x, at.y, at.z).sub(w).toVar(), l = d.length().toVar(), u = d.div(l), k = ramp(REACH, 8, l); // a lamp hung high: near its wall the light grazes, and shows every joint
    fall = fall.add(max(dot(n, u).mul(0.85).add(0.15), 0).mul(k).mul(float(1.75).div(l.mul(l).div(230).add(1)))); if (back) shine = shine.add(max(dot(back, u), 0).pow(90).mul(ramp(70, 12, l)));
  }
  return { fall: WARM.mul(fall), shine: WARM.mul(gleam ? shine.mul(gleam) : shine) };
}
