import { CircleGeometry, Group, Mesh, PlaneGeometry, PointLight, Sprite, type Vector3 } from 'three/webgpu';
import { boat, bank, meshes } from './world.ts';
import { ID, noise, Soup, V } from './build.ts';
import { bodyMat, dial, graceMat, haloMat, ringMat, wakeMat } from './mats.ts';
import { blob, draped } from './bodies.ts';
import { Many } from '../../assets/crowd.ts';
import { MIRE } from './souls.ts';
import { phlegyas } from './phlegyas.ts';
import { ready } from '../../assets/index.ts';
import { makeFigure } from '../../characters.ts';
import type { Cue } from './cue.ts';
import { blender, ease } from './cue.ts';
import { MID, SEA, WEST } from '../../../levels/styx.ts';
import type { Tick } from '../types.ts';
import { Angel } from '../../assets/angel.ts';

const figure = (h: number, col: number, hands: [Vector3, Vector3], o = {}) => { const b = new Soup(); draped(b, h, col, hands, o); return b.geometry(true); };

export function actors(r: () => number, cue: Cue): Group {
  const g = new Group(), shore = new Group(); shore.position.set(-WEST, 0, -SEA); g.add(shore);
  // Virgil waits wherever the road turns. In a scene the cast plays him instead.
  const vg = figure(1.86, 0xb9b2a0, [V(-0.3, 0.98, -0.2), V(0.26, 1.1, -0.24)], { seed: 2 }), virgils: Mesh[] = [];
  for (const [x, y, z, yaw] of [[-3.6, 42, 45, 0], [8.4, 0.6, -28.4, 0.6], [27.6, 4, -134.4, 0], [33.6, -5.2, -121.5, 1.2], [36, 0.8, -145, 0.4], [18, 1.2, -180, 0.3], [18, 1, -264 - SEA, 1.2], [-92 - WEST, 3, -262 - SEA, -0.6]] as const) { const m = new Mesh(vg, bodyMat); m.position.set(x, y, z); m.rotation.y = yaw; m.castShadow = true; g.add(m); virgils.push(m); }
  // One marble man for all of those places: he stands in the one nearest to the player.
  const guide = ready('virgil') ? makeFigure('virgil') : null; if (guide) { guide.root.visible = false; g.add(guide.root); }

  // Phlegyas and his boat (8.15–24).
  const hull = bank(); boat(hull, r); const ship = new Group(); ship.add(...meshes(hull)); const pole = new Soup(); draped(pole, 2.15, 0x3d3634, [V(-0.2, 1.05, -0.5), V(0.18, 1.5, -0.52)], { flare: 1.2, seed: 5, stoop: 0.5 }); pole.bar(V(-0.45, -2.4, 0.2), V(0.62, 4.1, -1.35), 0.05, 0.035, 0x5b4a3b, 1, 6);
  const him = new Mesh(pole.geometry(true), bodyMat); him.position.set(0, 0.7, 11); him.castShadow = true; ship.add(him); const king = phlegyas(ship, V(0, 0.7, 11)); if (king) { him.visible = false; g.add(king.root); } const red = new PointLight(0xff6a3c, 60, 26, 1.4); red.position.set(-2.5, 5, 3); ship.add(red); g.add(ship);
  const rider = new Mesh(vg, bodyMat); rider.position.set(3.2, 0, 5); rider.rotation.y = 0.4; rider.castShadow = true; ship.add(rider); virgils.push(rider);
  const wake = new Mesh(new PlaneGeometry(40, 74).rotateX(-Math.PI / 2), wakeMat); wake.position.set(12, 0.06, -236); wake.renderOrder = 1; g.add(wake);

  // The iron that shuts the causeway behind him while the siege lasts.
  const bars = bank(); for (let x = -4.6; x <= 4.61; x += 0.46) { bars.iron.box(ID, x, 3.1, 0, 0.06, 3.2, 0.06, 0x6a656d, 0.7 + r() * 0.3); bars.iron.bar(V(x, 6.2, 0), V(x, 7, 0), 0.085, 0.01, 0x77727b, 1, 4); } for (const y of [0.9, 3, 5.2]) bars.iron.box(ID, 0, y, 0, 4.7, 0.11, 0.1, 0x5a565e, 0.9); const grate = new Group(); grate.add(...meshes(bars)); grate.position.set(-86, -5, -286.6); shore.add(grate); let shut = 0;
  // The one sent from Heaven (9.80–89).
  const sent = new Group(), body = new Mesh(figure(1.9, 0xffffff, [V(-0.42, 1.42, -0.42), V(0.3, 1.02, -0.3)], { folds: 13, flare: 1.15, seed: 8 }), graceMat), rod = new Soup(); rod.bar(V(0.3, 0.9, -0.24), V(0.34, 1.3, -0.95), 0.014, 0.009, 0xffffff, 1, 6);
  const halo = new Sprite(haloMat), ring = new Mesh(new CircleGeometry(2.3, 40).rotateX(-Math.PI / 2), ringMat), glow = new PointLight(0xffe3b8, 0, 46, 1.4);
  halo.position.y = 1.2; halo.scale.setScalar(8); halo.renderOrder = 4; ring.position.y = 0.05; glow.position.set(0, 2.2, 0.3); sent.add(body, new Mesh(rod.geometry(), graceMat), halo, ring, glow); sent.visible = false; shore.add(sent);
  // "With soles unwet" (9.81).
  const feet = [-1, 1].map(s => { const b = new Soup(); blob(b, V(0, 0.045, -0.05), 0.05, 0.045, 0.13, 0xffffff, 1, 10, 0.08); b.bar(V(0, 0.05, 0.03), V(0, 0.3, 0.05), 0.045, 0.05, 0xffffff, 1, 8); const m = new Mesh(b.geometry(true), graceMat); m.position.x = s * 0.12; sent.add(m); return m; });
  // A sculpted body with wings where one has loaded; the drawn one stands in for it.
  const angel = Angel.fits() ? new Angel(1.12) : null; const drawn = sent.children.filter(o => o instanceof Mesh && o !== ring); if (angel) sent.add(angel.rig.root);
  // The ruined souls who scatter before him like frogs before the snake (9.76–80).
  const R = Array.from({ length: 125 }, (): [number, number, number, number, number] => { const a = r() * 6.28, d = 3.5 + Math.sqrt(r()) * 22; return [-114.5 + Math.cos(a) * d, 0, -249 + Math.sin(a) * d, 0, 1 + r() * 0.3]; }).filter(([x, , z]) => x < -97 && Math.hypot(x + 131, z + 263) > 4), frogs = new Many(R.map(([x, , z, , s]) => ({ x, y: 0, z, size: s, clip: 'shade/flee' })), { ...MIRE, clips: ['shade/flee'] }); shore.add(frogs.root);
  // Filippo Argenti, "one full of mire" (8.32).
  const mired = new Group(), filthy = new Many([{ x: 0, y: -0.9, z: 0, clip: 'shade/reach' }], { ...MIRE, coat: [0x120d08, 0.72], shadow: true, clips: ['shade/drown'] }); mired.scale.setScalar(1.25); mired.add(filthy.root); mired.visible = false; g.add(mired);
  /** Where he is in each shot of the two scenes, 'messenger' and then 'opened': from, to. */
  const walk: ([Vector3, Vector3] | null)[] = [null, [V(-126, 0, -204), V(-122, 0, -218)], null, [V(-118, 0, -240), V(-111.6, 0, -256)], [V(-109.4, 0, -259), V(-107.3, 0, -263.4)], [V(-90.6, 3, -264.4), V(-85, 3, -270)], [V(-84, 3, -311), V(-84, 3, -319.4)], [V(-84, 3, -319.6), V(-84, 3, -319.6)], null];

  const spot = V(0, 0, 0); let shotWas = -1; const between = blender();
  g.userData.tick = ((t, dt, sim) => {
    // The deck is where the simulation has it, blended between ticks just as the player's body is.
    const lag = between(dt, sim), m = sim.movers.find(o => o.id.startsWith('run:'))!, blend = cue.id ? 1 : lag, aside = cue.id ? 0 : m.prev.x + (m.c.x - m.prev.x) * blend - 12, run = cue.id === 'styx.argenti' ? -MID : cue.id === 'styx.phlegyas' ? 0 : m.prev.z + (m.c.z - m.prev.z) * blend + 236;
    const scene = cue.id !== ''; for (const m of virgils) m.visible = !scene && !guide;
    if (guide) { guide.root.visible = !scene; if (!scene) { const P = sim.player.p; let best = virgils[0], far = 1e9; for (const m of virgils) { m.getWorldPosition(spot); const d = Math.hypot(spot.x - P.x, spot.y - P.y, spot.z - P.z); if (d < far) { far = d; best = m; } } best.getWorldPosition(guide.root.position); guide.root.rotation.y = best.rotation.y; guide.pose('stand', t); } }
    const inHaste = cue.id === 'styx.phlegyas' ? cue.shot < 1 ? 0 : cue.shot > 1 ? 1 : cue.u : 1; const q = 1 - ease(inHaste, -0.4, 1); ship.position.set(12 + 98 * q + aside, 1.2 + Math.sin(t * 1.1) * 0.02, -236 - 30 * q * q + run); ship.rotation.y = Math.PI / 2 * ease(q, 0, 0.12); ship.rotation.z = Math.sin(t * 0.8) * 0.006 - m.vel.x * 0.012; him.rotation.x = Math.sin(t * 1.4) * 0.05; wake.position.set(ship.position.x, 0.06, ship.position.z);
    const rowing = cue.id === 'styx.argenti' || inHaste < 1 ? 1 : Math.min(1, Math.abs(m.vel.z) / 6); if (cue.id === 'styx.argenti') dial.flow.value += dt * 7; dial.run.value = rowing; wake.visible = rowing > 0.01; if (king) king.root.visible = scene || sim.player.p.z > -440; /* The wall of the yard hides him. */ king?.tick(t, dt, rowing, cue.id === 'styx.phlegyas' && cue.shot === 2 ? 1 : 0);
    const A = cue.id === 'styx.argenti' ? cue.shot : -1, a = cue.u; shut += ((sim.hidden.has('bars:way') || cue.id ? 0 : 1) - shut) * Math.min(1, dt * 7); grate.position.y = -5 + shut * 8; grate.visible = shut > 0.01; mired.visible = A === 1 || A === 2 || A === 3 || A === 5; if (mired.visible) { filthy.move(0, { clip: A === 5 ? 'shade/drown' : 'shade/reach' }); filthy.live(t); } mired.rotation.y = A === 5 ? t * 1.5 : -Math.PI / 2;
    if (A === 1) mired.position.set(6.5, 0.1 + ease(a, 0.05, 0.4) * 1.15, -237.2 - MID); else if (A === 2) mired.position.set(6.5, 1.25 + Math.sin(t * 2) * 0.03, -237.2 - MID); else if (A === 3) { const f = ease(a, 0.5, 0.95); mired.position.set(6.5 - f * 2.4, 1.25 - f * 2.9, -237.6 - MID); mired.rotation.x = 0; } else if (A === 5) mired.position.set(-8, 0.25 - a * 1.4, -220 - MID);
    frogs.root.visible = cue.id === 'styx.messenger' && (cue.shot === 3 || cue.shot === 1);
    if (frogs.root.visible) { const f = cue.shot === 3 ? cue.u : 0, hx = -118 + f * 6.4, hz = -240 - f * 16; R.forEach(([x, , z, , s], i) => { const dx = x - hx, dz = z - hz, d = Math.hypot(dx, dz) || 1, fear = ease(1 - (d - 5) / 11), run = fear * 6 * noise(i, 4, 9), n = noise(i * 3.3, 1, 7); frogs.move(i, { x: x + dx / d * run, y: -0.35 - 0.62 * s - fear * 1.1 * n - (d < 4 ? 2 : 0), z: z + dz / d * run, yaw: Math.atan2(-dx, -dz) }); }); frogs.live(t); }
    const shot = cue.id === 'styx.messenger' ? cue.shot : cue.id === 'styx.opened' ? 6 + cue.shot : -1, w = walk[shot] ?? null; sent.visible = !!w; dial.lampOn.value = w ? 1 : 0; glow.intensity = w ? 70 : 0;
    if (!w) { dial.lamp.value.set(0, -50, 0); return; }
    // Walks at one pace through each shot, except at the gate, where he arrives and stands.
    const u = shot === 6 ? Math.min(1, cue.u / 0.3) : cue.u; sent.position.lerpVectors(w[0], w[1], u); const y = Math.atan2(w[0].x - w[1].x, w[0].z - w[1].z) || 0; sent.rotation.y = shot === 7 ? 0 : y; body.position.y = 0.1 + (u < 1 ? Math.abs(Math.sin(t * 3.4)) * 0.03 : 0); feet.forEach((f, i) => { const p = u < 1 ? Math.sin(t * 3.4 + i * Math.PI) : 0; f.position.z = -0.14 - p * 0.2; f.position.y = u < 1 ? Math.max(0, Math.cos(t * 3.4 + i * Math.PI)) * 0.07 : 0; });
    if (angel) { const L = angel.lift; angel.pace = u < 1 && shot !== 7 ? 1.5 : 0; const up = shot === 6 && u >= 1 || shot === 7 ? 1 : 0; if (shot !== shotWas) { shotWas = shot; if (shot !== 7) L.value = 0; } L.value += (up - L.value) * (1 - Math.exp(-dt * 1.6)); angel.update(dt); /* Close on his feet he is the drawn one, who goes barefoot. */ const bare = shot === 4; angel.rig.root.visible = !bare; for (const o of drawn) o.visible = bare; }
    ring.visible = w[0].y === 0; ring.rotation.y = -sent.rotation.y; dial.lamp.value.set(sent.position.x - WEST, sent.position.y + 1.3, sent.position.z - SEA);
  }) satisfies Tick;
  return g;
}
