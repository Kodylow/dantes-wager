import { CircleGeometry, Group, Mesh, PlaneGeometry, PointLight, type Vector3 } from 'three/webgpu';
import { boat, bank, meshes } from './world.ts';
import { Soup, V } from './build.ts';
import { bodyMat, dial, graceMat, haloMat, ringMat, wakeMat } from './mats.ts';
import { draped } from './bodies.ts';
import type { Cue } from './cue.ts';
import { ease } from './cue.ts';

const figure = (h: number, col: number, hands: [Vector3, Vector3], o = {}) => { const b = new Soup(); draped(b, h, col, hands, o); return b.geometry(); };

export function actors(r: () => number, cue: Cue): Group {
  const g = new Group();
  // Virgil waits wherever the road turns. In a scene the cast plays him instead.
  const vg = figure(1.86, 0xb9b2a0, [V(-0.3, 0.98, -0.2), V(0.26, 1.1, -0.24)], { seed: 2 }), virgils: Mesh[] = [];
  for (const [x, y, z, yaw] of [[-3.6, 42, 45, 0], [8.4, 0.6, -28.4, 0.6], [27.6, 4, -134.4, 0], [33.6, -5.2, -121.5, 1.2], [36, 0.8, -145, 0.4], [18, 1.2, -180, 0.3], [15.2, 1.2, -231, 0.4], [18, 1, -264, 1.2], [-95, 3, -294, -0.9]] as const) { const m = new Mesh(vg, bodyMat); m.position.set(x, y, z); m.rotation.y = yaw; m.castShadow = true; g.add(m); virgils.push(m); }

  // Phlegyas and his boat (8.15–24).
  const hull = bank(); boat(hull, r); const ship = new Group(); ship.add(...meshes(hull)); const pole = new Soup(); draped(pole, 2.15, 0x3d3634, [V(-0.2, 1.05, -0.5), V(0.18, 1.5, -0.52)], { flare: 1.2, seed: 5, stoop: 0.5 }); pole.bar(V(-0.45, -2.4, 0.2), V(0.62, 4.1, -1.35), 0.05, 0.035, 0x5b4a3b, 1, 6);
  const him = new Mesh(pole.geometry(), bodyMat); him.position.set(0, 1, 11); him.castShadow = true; ship.add(him); g.add(ship);
  const wake = new Mesh(new PlaneGeometry(40, 74).rotateX(-Math.PI / 2), wakeMat); wake.position.set(12, 0.06, -236); wake.renderOrder = 1; g.add(wake);

  // The one sent from Heaven (9.80–89).
  const sent = new Group(), body = new Mesh(figure(1.9, 0xffffff, [V(-0.42, 1.42, -0.42), V(0.3, 1.02, -0.3)], { folds: 13, flare: 1.15, seed: 8 }), graceMat), rod = new Soup(); rod.bar(V(0.3, 0.9, -0.24), V(0.34, 1.3, -0.95), 0.014, 0.009, 0xffffff, 1, 6);
  const halo = new Mesh(new CircleGeometry(4.6, 32), haloMat), ring = new Mesh(new CircleGeometry(2.3, 40).rotateX(-Math.PI / 2), ringMat), glow = new PointLight(0xffe3b8, 0, 46, 1.4);
  halo.position.y = 1.2; halo.renderOrder = 4; ring.position.y = 0.05; glow.position.set(0, 2.2, 0.3); sent.add(body, new Mesh(rod.geometry(), graceMat), halo, ring, glow); sent.visible = false; g.add(sent);
  /** Where he is in each shot of the scene: from, to. */
  const walk: ([Vector3, Vector3] | null)[] = [null, [V(-126, 0, -204), V(-122, 0, -218)], null, [V(-118, 0, -240), V(-111.6, 0, -256)], [V(-109.4, 0, -259), V(-107.3, 0, -263.4)], [V(-90.4, 3, -298.6), V(-86, 3, -305)], [V(-84, 3, -311), V(-84, 3, -319.4)], [V(-84, 3, -319.6), V(-84, 3, -319.6)], null];

  g.userData.tick = (t: number) => {
    const scene = cue.id !== ''; for (const m of virgils) m.visible = !scene;
    const inHaste = cue.id === 'styx.phlegyas' ? cue.shot < 1 ? 0 : cue.shot > 1 ? 1 : cue.u : 1; ship.position.set(12, 1.2 + Math.sin(t * 1.1) * 0.02, -236 - (1 - ease(inHaste)) * 92); ship.rotation.z = Math.sin(t * 0.8) * 0.006; him.rotation.x = Math.sin(t * 1.4) * 0.05; wake.position.z = ship.position.z;
    wake.visible = inHaste < 1 || cue.seen.has('styx.phlegyas') || cue.id === 'styx.argenti';
    const w = cue.id === 'styx.messenger' ? walk[cue.shot] : null; sent.visible = !!w; dial.lampOn.value = w ? 1 : 0; glow.intensity = w ? 170 : 0;
    if (!w) { dial.lamp.value.set(0, -50, 0); return; }
    // Walks at one pace through each shot, except at the gate, where he arrives and stands.
    const u = cue.shot === 6 ? Math.min(1, cue.u / 0.3) : cue.u; sent.position.lerpVectors(w[0], w[1], u); const y = Math.atan2(w[0].x - w[1].x, w[0].z - w[1].z) || 0; sent.rotation.y = cue.shot === 7 ? 0 : y; body.position.y = u < 1 ? Math.abs(Math.sin(t * 3.4)) * 0.03 : 0;
    ring.visible = w[0].y === 0; ring.rotation.y = -sent.rotation.y; if (cue.cam) halo.rotation.y = Math.atan2(cue.cam.position.x - sent.position.x, cue.cam.position.z - sent.position.z) - sent.rotation.y; dial.lamp.value.set(sent.position.x, sent.position.y + 1.3, sent.position.z);
  };
  return g;
}
