import { AdditiveBlending, BoxGeometry, Color, Group, InstancedMesh, Matrix4, MeshBasicNodeMaterial, Quaternion, Vector3 } from 'three/webgpu';
import { float, positionView, smoothstep, uniform, uv } from 'three/tsl';
import level from '../../../levels/cocytus.ts';
import { LAKE, SAILS, yawAt } from '../../../levels/cocytus/plan.ts';
import type { Tick } from '../types.ts';
import { hide, solid } from './giants.ts';
import { berg } from './matter.ts';
import { add, block, cut, join, limb, skinField } from './sculpt.ts';
type N = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** The breath of the wings, seen as what it carries: ice dust in long lines from where it comes to whatever stops it. Behind a wall there are none, and that is how shelter reads. */
export function wind(rand: () => number): Group {
  const G = new Group(), up = new Vector3(0, 0, 1), M = new Matrix4(), q = new Quaternion(), v = new Vector3(), d = new Vector3(), size = new Vector3();
  const blows = level.hazards.filter(h => h.kind === 'gaze').map(h => {
    const n = h.id === 'blast' ? 420 : h.id === 'crack' ? 220 : 520, show = uniform(0), m = new MeshBasicNodeMaterial(); m.transparent = true; m.depthWrite = false; m.blending = AdditiveBlending; m.fog = false;
    m.color = new Color(0xb9d6ea); m.opacityNode = float(show as N).mul(smoothstep(0, 0.35, (uv() as N).x)).mul(smoothstep(1.2, 6, float((positionView as N).z).negate())).mul(h.id === 'blast' ? 0.5 : 0.36); // none of it across the lens
    const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), m, n); mesh.frustumCulled = false; mesh.visible = false; G.add(mesh);
    return { h, mesh, show, mouth: h.id === 'blast' ? 0 : 1, dust: Array.from({ length: n }, () => ({ o: new Vector3(), to: new Vector3(), way: 0, len: 0, stop: 0, at: 0, speed: 0 })) };
  });
  // The slab that sails.
  const s = SAILS[0], sled = new Group(); sled.rotation.y = yawAt(s.face);
  sled.add(solid(skinField(hide(join([add(block([0, -0.05, 0], [s.w / 2, 0.24, 1.8], 0.12), 0.2), add(block([0, 1.9, -1.5], [s.w / 2, 1.75, 0.34], 0.22), 0.35), add(block([-1.2, 3.4, -1.5], [0.7, 0.7, 0.26], 0.2), 0.3), cut(limb([1.4, 4, -1.5], [2.9, 2.9, -1.5], 0.42), 0.3)]), 0.09, 0.05), [-3.3, -0.5, -2.4], [3.3, 4.5, 2.3], 0.16), berg)); G.add(sled);
  G.userData.tick = ((_time, dt, sim) => {
    const P = sim.player.p; sled.visible = P.y < LAKE + 16;
    const deck = sim.movers.find(m => m.id === 'sled0'); if (deck) sled.position.set(deck.c.x, deck.c.y, deck.c.z);
    for (const b of blows) {
      const h = sim.hazards.find(x => x.id === b.h.id), close = Math.hypot(P.x - b.h.zone.c.x, P.y - b.h.zone.c.y, P.z - b.h.zone.c.z) < 55, live = !!h && close && sim.isOn(b.h.id), want = !live ? 0 : h!.phase === 'on' ? 1 : h!.phase === 'warn' ? 0.28 : 0;
      b.show.value += (want - b.show.value) * (1 - Math.exp(-dt * (want ? 7 : 4))); b.mesh.visible = b.show.value > 0.01; if (!b.mesh.visible) continue;
      const f = b.h.from!, z = b.h.zone;
      b.dust.forEach((o, i) => {
        o.at += o.speed * dt * (0.35 + 0.65 * b.show.value);
        if (o.at >= o.stop) {
          o.to.set(z.c.x + (rand() * 2 - 1) * z.h.x, z.c.y - z.h.y + rand() ** 1.6 * z.h.y * 1.4 + 0.5, z.c.z + (rand() * 2 - 1) * z.h.z).sub(v.set(f.x, f.y, f.z)); const far = o.to.length(); o.to.normalize();
          // Out of the whole height of the split, not out of one point.
          o.o.set(f.x + (rand() - 0.5) * b.mouth * 0.9, f.y + (rand() - 0.5) * b.mouth * 2.6, f.z + (rand() - 0.5) * b.mouth * 0.9); o.way = rand() * 6.28;
          const t = sim.world.ray(o.o, { x: o.o.x + o.to.x * far, y: o.o.y + o.to.y * far, z: o.o.z + o.to.z * far }); o.stop = Math.min(1, t) * far; o.at = o.stop ? rand() * o.stop * 0.5 : 0; o.speed = 26 + rand() * 16; o.len = 1.4 + rand() * 2.6;
        }
        const len = Math.max(0.01, Math.min(o.len, o.at, o.stop - o.at)); d.copy(o.to); v.copy(o.o).addScaledVector(d, o.at); if (b.mouth) { const u = o.at * 0.8 + o.way, w = Math.min(1, o.at / 5) * 0.22; v.y += Math.sin(u) * w; v.x += Math.cos(u) * w * d.z; v.z -= Math.cos(u) * w * d.x; d.y += Math.cos(u) * w * 0.7; d.normalize(); } q.setFromUnitVectors(up, d); M.compose(v, q, size.set(b.mouth ? 0.013 : 0.022, b.mouth ? 0.013 : 0.022, b.mouth ? len * 0.6 : len)); b.mesh.setMatrixAt(i, M);
      });
      b.mesh.instanceMatrix.needsUpdate = true;
    }
  }) as Tick;
  return G;
}
