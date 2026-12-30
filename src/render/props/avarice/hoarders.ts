import * as tsl from 'three/tsl';
import { Group, Mesh, Quaternion, TorusGeometry, Vector3, type MeshStandardNodeMaterial, type Object3D } from 'three/webgpu';
import type { Tick } from '../types.ts';
import { has, single, sizeOf } from '../pieces.ts';
import { join, put, WEIGHT, worn } from './geo.ts';
import { scanned } from './place.ts';

const { bool, cameraPosition, float, interleavedGradientNoise, positionWorld, screenCoordinate, smoothstep, uniform } = tsl;
/** Dante's breast, for the stone that comes between him and the eye: it is let through there, and only there. */
const him = uniform(new Vector3());
const through = <M extends MeshStandardNodeMaterial>(m: M): M => {
  const way = him.sub(cameraPosition).toVar(), far = way.length().max(0.01).toVar(), dir = way.div(far).toVar(), at = positionWorld.sub(cameraPosition).toVar(), t = at.dot(dir).toVar(), off = at.sub(dir.mul(t)).length(), wide = t.div(far).mul(0.9).add(0.25);
  const open = smoothstep(1, 0.6, off.div(wide)).mul(smoothstep(float(-0.2), float(-0.7), t.sub(far))).mul(0.86); m.maskNode = interleavedGradientNoise(screenCoordinate.xy).greaterThan(open); m.maskShadowNode = bool(true); return m;
};

/** The weights of the hoarders who fight (`src/sim/breeds/roll.ts`): each lies and rolls where the sim has it, hooped with iron as if somebody could steal it. */
export function hoarders(): Object3D {
  const root = new Group(), got = new Map<string, { g: Group; spin: number }>(), up = new Vector3(0, 1, 0), ax = new Vector3(), q = new Quaternion();
  const hoops = join([0, 1.25, 2.3].map((a, i) => put(new TorusGeometry(1.03, 0.05, 6, 44), 0, 0, 0, a, 0.3 * i)));
  const band = /* A tint of its own makes it a material of its own. */ through(scanned('iron', 1, [0.99, 1, 1])), rock = new Map<unknown, MeshStandardNodeMaterial>();
  const make = (r: number) => {
    const g = new Group(), iron = new Mesh(hoops, band); iron.scale.setScalar(r); iron.castShadow = iron.receiveShadow = true;
    if (has('weight')) { const s = single('weight', { tint: [1.02, 0.86, 0.62], grey: 0.2 }), z = sizeOf('weight'); s.scale.set(1.92 * r / z.x, 1.92 * r / z.y, 1.92 * r / z.z); s.position.y = -0.96 * r; s.traverse(o => { const m = o as Mesh; if (m.isMesh) { const was = m.material as MeshStandardNodeMaterial; if (!rock.has(was)) rock.set(was, through(was.clone())); m.material = rock.get(was)!; } }); g.add(s); } else { const m = new Mesh(worn(7, 3.1, 0.16), WEIGHT(2)); m.scale.setScalar(r); m.castShadow = m.receiveShadow = true; g.add(m); }
    g.add(iron); root.add(g); return g;
  };
  const tick: Tick = (_t, _dt, sim) => {
    const seen = new Set<string>(), P = sim.player.p; him.value.set(P.x, P.y + 1.1, P.z);
    for (const w of sim.breeds.rolls.all) {
      const e = sim.enemies.find(o => o.id === w.who); if (w.mode === 'lost' || !e || e.state === 'dormant') continue; seen.add(w.id); let k = got.get(w.id); if (!k) got.set(w.id, k = { g: make(w.r), spin: w.spin });
      ax.set(-Math.sin(w.axis), 0, -Math.cos(w.axis)).cross(up).negate(); k.g.quaternion.premultiply(q.setFromAxisAngle(ax, w.spin - k.spin)); k.spin = w.spin; k.g.position.set(w.p.x, w.p.y + w.r, w.p.z); k.g.visible = true;
    }
    for (const [id, k] of got) if (!seen.has(id)) k.g.visible = false;
  };
  root.userData.tick = tick; return root;
}
