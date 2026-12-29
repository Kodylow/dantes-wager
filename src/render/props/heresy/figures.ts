import { CanvasTexture, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, SRGBColorSpace, type BufferGeometry, type Material, type Object3D } from 'three/webgpu';
import { abs, float, mix, normalWorld, positionWorld, sin, smoothstep, vec3 } from 'three/tsl';
import { clamp, rng } from '../../../sim/math.ts';
import { ANASTASIUS, FARINATA } from '../../../levels/heresy/plan.ts';
import type { Tick } from '../types.ts';
import { Bag, block, boulder, loft, noise, tube } from './geo.ts';
import { EMBER, MATTER, U, VOID } from './matter.ts';
import { mx_noise_float } from '../../noise.ts';

/** Cloth that falls in deep vertical folds, breaking as it nears the ground. */
const drape = (n: number, deep: number, seed: number) => (a: number, u: number) => { const k = 1 - u; return (Math.abs(Math.sin(a * n * 0.5 + Math.sin(u * 3 + seed) * 0.8 + noise(a * 1.3, u * 2, seed) * 2.2)) - 0.55) * deep * (0.25 + k) + noise(Math.cos(a) * 2, u * 5, Math.sin(a) * 2 + seed) * deep * 0.5; };

/** Farinata, from the waist upward, twelve metres of him: a captain of his party in helm and surcoat, arms folded. He never bends. */
function giant(): Object3D {
  const bag = new Bag(), C = MATTER.char, P = MATTER.plate, one = 'f', add = (m: Material, g: BufferGeometry, x = 0, y = 0, z = 0) => bag.add(m, g, x, y, z, 0, m !== VOID && m !== EMBER, one);
  const cloth = (n: number, deep: number) => (a: number, u: number) => (Math.abs(Math.sin(a * n * 0.5 + noise(a * 2, u * 1.5, n) * 2.4)) - 0.6) * deep * (1.15 - u * 0.75);
  // Surcoat, straight-backed, drawn in by a belt.
  add(C, loft([{ y: -8, rx: 3.6, rz: 2.7, sq: 2.3 }, { y: -0.4, rx: 2.95, rz: 2.05, sq: 2.3 }, { y: 0.8, rx: 2.7, rz: 1.8, sq: 2.3 }, { y: 2.4, rx: 3.05, rz: 1.95, z: 0.1, sq: 2.4 }, { y: 4.4, rx: 3.6, rz: 2.2, z: 0.25, sq: 2.6 }, { y: 6, rx: 3.55, rz: 2.05, z: 0.15, sq: 2.6 }, { y: 6.9, rx: 2.7, rz: 1.6, sq: 2.3 }, { y: 7.5, rx: 1.5, rz: 1.25 }, { y: 8.2, rx: 1.15, rz: 1.1 }], 144, 9, cloth(34, 0.07)));
  add(P, loft([{ y: 0.35, rx: 2.86, rz: 1.96, sq: 2.3 }, { y: 0.55, rx: 2.98, rz: 2.08, sq: 2.3 }, { y: 1.05, rx: 2.98, rz: 2.08, sq: 2.3 }, { y: 1.25, rx: 2.86, rz: 1.96, sq: 2.3 }], 64, 3)); add(P, block(1.1, 1.05, 0.3, 0.12), 0, 0.8, 2.1);
  // The eagle's colours are gone; only the cross-strap and a plain gorget remain.
  add(P, loft([{ y: 6.7, rx: 2.75, rz: 1.75, sq: 2.3 }, { y: 7.1, rx: 2.35, rz: 1.72, sq: 2.2 }, { y: 7.8, rx: 1.5, rz: 1.45 }, { y: 8.5, rx: 1.35, rz: 1.35 }], 64, 5));
  // Cloak, hung from the shoulders and falling behind him into the fire.
  add(C, loft([{ y: -8, rx: 5.4, rz: 1.9, z: -2, sq: 2.2 }, { y: 0, rx: 4.75, rz: 1.65, z: -1.7, sq: 2.3 }, { y: 4, rx: 4.3, rz: 1.4, z: -1.25, sq: 2.5 }, { y: 6.2, rx: 3.9, rz: 1.25, z: -0.75, sq: 2.5 }, { y: 7.2, rx: 2.7, rz: 1.1, z: -0.5, sq: 2.3 }, { y: 7.7, rx: 1.2, rz: 0.8, z: -0.4 }], 144, 9, cloth(40, 0.16)));
  // Pauldrons in three lames, plate arms, elbows out.
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add(P, dome(1.62 - i * 0.12, 1.25 - i * 0.05, 1.55 - i * 0.1).rotateZ(-s * (0.35 + i * 0.36)), s * (3.55 + i * 0.36), 5.75 - i * 0.62, 0.05);
  const arm = (s: number, y: number, z: number, reach: number) => {
    add(P, tube([[s * 3.95, 5.8, 0, 0.86], [s * 4.5, 4.7, 0.25, 0.9], [s * 4.65, 3.6, 0.85, 0.8]], 36, 10)); add(P, dome(0.98, 0.8, 0.98).rotateZ(-s * 1.25), s * 4.6, 3.45, 0.95); add(P, dome(0.5, 0.95, 0.5).rotateZ(-s * 1.35), s * 5.1, 3.35, 0.95);
    add(P, tube([[s * 4.5, 3.45, 1.05, 0.78], [s * 3.1, y - 0.15, z - 0.25, 0.86], [s * 1.3, y, z, 0.74], [s * -0.4, y + 0.1, z, 0.6]], 36, 10)); for (const u of [2.9, 1.5]) add(P, tube([[s * (u + 0.13), y - 0.1, z - 0.12, 0.92], [s * (u - 0.13), y - 0.1, z - 0.1, 0.92]], 36, 2));
    add(P, tube([[s * -0.2, y + 0.1, z, 0.78], [s * -0.7, y + 0.12, z, 0.66], [s * -reach, y + 0.2, z - 0.35, 0.5], [s * (-reach - 0.6), y + 0.15, z - 0.8, 0.3]], 28, 6));
    for (let f = 0; f < 4; f++) add(P, tube([[s * (-reach + 0.3), y + 0.52 - f * 0.31, z + 0.22, 0.19], [s * (-reach - 0.45), y + 0.55 - f * 0.31, z + 0.05, 0.18], [s * (-reach - 0.95), y + 0.5 - f * 0.3, z - 0.55, 0.13]], 12, 5));
  };
  arm(1, 3.45, 2.95, 1.7); arm(-1, 4.2, 2.65, 1.5);
  // The great helm. Nothing behind the sight but a low fire.
  const H = 8.15; add(P, loft([{ y: H - 0.55, rx: 1.38, rz: 1.5, z: 0.12, sq: 2.2 }, { y: H + 0.4, rx: 1.42, rz: 1.6, z: 0.12, sq: 2.3 }, { y: H + 1.7, rx: 1.46, rz: 1.62, z: 0.08, sq: 2.4 }, { y: H + 2.7, rx: 1.36, rz: 1.5, z: 0.04, sq: 2.4 }, { y: H + 3.25, rx: 1.1, rz: 1.22, z: 0, sq: 2.4 }, { y: H + 3.45, rx: 0.55, rz: 0.6, sq: 2.2 }], 80, 8, (a, u) => Math.max(0, Math.sin(a)) ** 14 * 0.09 * (1 - u * 0.5)));
  for (const [y, k] of [[H - 0.5, 1.03], [H + 1.72, 1.035], [H + 2.72, 1.03]]) add(P, loft([{ y: y - 0.13, rx: 1.42 * k, rz: 1.58 * k, z: 0.1, sq: 2.35 }, { y: y + 0.13, rx: 1.42 * k, rz: 1.58 * k, z: 0.1, sq: 2.35 }], 80, 2));
  add(P, block(0.3, 3.2, 0.24, 0.07), 0, H + 1.05, 1.83); for (const s of [-1, 1]) { add(VOID, block(1.02, 0.2, 0.5, 0.05).rotateY(s * 0.3), s * 0.68, H + 2, 1.42); add(EMBER, block(0.5, 0.05, 0.5, 0.02).rotateY(s * 0.3), s * 0.62, H + 1.99, 1.435); for (let i = 0; i < 9; i++) add(VOID, block(0.09, 0.2, 0.3, 0.02).rotateY(s * 0.3), s * (0.42 + i % 3 * 0.24), H + 0.95 - Math.floor(i / 3) * 0.36, 1.58 - i % 3 * 0.07); }
  const g = new Group(); bag.into(g); g.traverse(o => { o.frustumCulled = false; }); return g;
}
/** Half an ellipsoid with a rolled edge: one lame of a pauldron, or the cup of an elbow. */
const dome = (rx: number, ry: number, rz: number) => loft([{ y: -ry * 0.55, rx: rx * 0.96, rz: rz * 0.96 }, { y: -ry * 0.5, rx: rx * 1.05, rz: rz * 1.05 }, { y: -ry * 0.3, rx, rz }, { y: ry * 0.2, rx: rx * 0.97, rz: rz * 0.97 }, { y: ry * 0.65, rx: rx * 0.74, rz: rz * 0.74 }, { y: ry * 0.92, rx: rx * 0.38, rz: rz * 0.38 }, { y: ry, rx: 0.03, rz: 0.03 }], 40, 4);
const smooth = (x: number, a: number, b: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const DOWN = -15;
/** He rises in his scene, stands over the fight without moving, and goes down when he has finished speaking.
 *  The same hand stops and starts every flame in the circle. */
export function farinata(): Object3D {
  const g = giant(); g.position.set(FARINATA.x, FARINATA.y, FARINATA.z); const root = new Group(); root.add(g); let up = 0;
  root.userData.tick = ((_time, dt, sim, scene) => {
    const now = scene?.id ?? sim.cutscene, seen = (id: string) => sim.seenScenes.has(id), gone = seen('heresy.cavalcante') && now !== 'heresy.cavalcante';
    // The rise belongs to the third shot of his scene, so skipping or slowing a shot can never leave him half out of the tomb.
    if (now === 'heresy.farinata') up = !scene ? 0 : scene.shot < 2 ? 0 : scene.shot > 2 ? 1 : smooth(scene.u, 0.04, 0.94);
    else if (now === 'heresy.cavalcante') up = 1; else up += clamp((seen('heresy.farinata') && !gone ? 1 : 0) - up, -dt / 5, dt / 2);
    g.position.y = FARINATA.y + DOWN * (1 - up); g.visible = up > 0.01;
    const hush = !gone && (up > 0 || now === 'heresy.farinata') ? 1 : now === 'heresy.guido' ? 0.8 : 0, last = gone && sim.player.p.x < -112 && sim.player.p.x > -222;
    U.still.value += (hush - U.still.value) * (1 - Math.exp(-dt * 0.9)); U.blind.value += ((gone ? 1 : 0) - U.blind.value) * (1 - Math.exp(-dt)); U.flare.value += ((last ? 1 : 0) - U.flare.value) * (1 - Math.exp(-dt * 1.5));
    U.fire.value += dt * Math.max(0, 1 - U.still.value * 1.03) * (1 + U.flare.value * 0.6);
  }) satisfies Tick;
  return root;
}
/** Hooded stone mourners, the only witnesses here. "No one keepeth guard" (10.9). */
export function mourners(): Object3D {
  const bag = new Bag(), at: [number, number, number, number, number][] = [
    [-19.6, 20, -135, Math.PI, 1.25], [7.6, 20, -135, Math.PI, 1.25], [-6, 20, -135, Math.PI, 1.5], [-21.4, 4, -298.4, 0.25, 1.3], [1.4, 4, -298.4, -0.25, 1.3], [-74, -9, -304, 0, 4.2], [-118, -11, -228, Math.PI, 4.6], [-60.6, 9, -245.2, 0.5, 0.55], [-30, -11, -226, 1.4, 5.5], [24, -11, -232, -1.3, 5.5], [-171, -11, -304, 0, 5], [-203, -11, -256, Math.PI, 5.4], [-162, -11, -250, Math.PI, 4.4], [-20, -11, -178, Math.PI, 4.6], [-32, -11, -96, 1.5, 4.4],
  ];
  at.forEach(([x, y, z, ry, s], i) => {
    const fold = drape(18 + i % 5, 0.11, i * 3.1), body = loft([{ y: 0, rx: 1.35, rz: 1.25, z: -0.1 }, { y: 0.5, rx: 1.15, rz: 1.1 }, { y: 1.8, rx: 0.95, rz: 0.85, z: -0.05 }, { y: 2.9, rx: 0.98, rz: 0.72, z: 0, sq: 2.4 }, { y: 3.4, rx: 0.8, rz: 0.62, z: 0.08, sq: 2.3 }, { y: 3.75, rx: 0.48, rz: 0.5, z: 0.18 }, { y: 4.2, rx: 0.46, rz: 0.56, z: 0.34 }, { y: 4.65, rx: 0.43, rz: 0.55, z: 0.36 }, { y: 4.95, rx: 0.27, rz: 0.36, z: 0.3 }, { y: 5.05, rx: 0.05, rz: 0.08, z: 0.2 }], 52, 6, fold);
    const arms = tube([[-0.85, 3.05, 0.1, 0.3], [-0.95, 2.3, 0.45, 0.36], [-0.35, 2.05, 0.95, 0.36], [0.35, 2.05, 0.95, 0.36], [0.95, 2.3, 0.45, 0.36], [0.85, 3.05, 0.1, 0.3]], 18, 6, (a, u) => Math.sin(u * 40 + a) * 0.06), face = loft([{ y: 3.72, rx: 0.2, rz: 0.16, z: 0.72 }, { y: 4.15, rx: 0.29, rz: 0.2, z: 0.78 }, { y: 4.62, rx: 0.15, rz: 0.14, z: 0.76 }], 18, 5);
    // The cowl: a heavy roll of cloth round the emptiness, drooping over it.
    const cowl = tube([[-0.36, 3.55, 0.56, 0.12], [-0.38, 4.05, 0.74, 0.13], [-0.27, 4.52, 0.83, 0.14], [0, 4.72, 0.86, 0.16], [0.27, 4.52, 0.83, 0.14], [0.38, 4.05, 0.74, 0.13], [0.36, 3.55, 0.56, 0.12]], 14, 6);
    const big = s > 3, m = big ? MATTER.char : MATTER.slab, chunk = `${Math.round(x / 130)},${Math.round(z / 125)}`; for (const [geo, mat] of [[body, m], [arms, m], [cowl, m], [face, VOID]] as const) bag.add(mat, geo.scale(s, s, s), x, y, z, ry, !big, chunk);
    if (big) bag.add(MATTER.tomb, block(3.4 * s, 1.5, 3.2 * s, 0.2), x, y - 0.7, z, ry, false, chunk);
  });
  return bag.into(new Group());
}

/** Letters are cut with code: a canvas drawn at load, laid on the stone as dark incisions with a hot edge. */
function inscription(lines: string[], w: number, h: number, size: number, lit = false): Mesh {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d')!; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${size}px Georgia, 'Times New Roman', serif`;
  lines.forEach((l, i) => { const y = c.height * (i + 0.5) / lines.length; x.fillStyle = 'rgba(255,190,130,.4)'; x.fillText(l, 514, y + 3); x.fillStyle = lit ? '#ffb060' : 'rgba(10,4,3,.95)'; x.fillText(l, 512, y); });
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return new Mesh(new PlaneGeometry(w, h), new MeshStandardNodeMaterial({ map: t, ...(lit ? { emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.3 } : {}), transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
}
/** The two inscriptions, in Dante's own Italian: 10.14 over the house of Epicurus, 11.8-9 on the tomb of Anastasius. */
export function words(): Object3D {
  const g = new Group(), a = inscription(['CON EPICURO', 'TUTTI SUOI SEGUACI'], 4.6, 1.5, 78); a.position.set(-6, 10.7, -133.62); g.add(a);
  const b = inscription(['ANASTASIO PAPA GUARDO', 'LO QUAL TRASSE FOTIN', 'DE LA VIA DRITTA'], 4.6, 1.7, 72); b.position.set(ANASTASIUS.x, 2.5, -271.86); b.rotation.y = Math.PI; g.add(b);
  // The field's stones. The names are Farinata's (10.119-120); the last is left as he left it.
  const c = inscription(['FRIDERICVS', 'SECVNDVS'], 2.9, 1.3, 150, true); c.position.set(-74, 28.4, -237.67); c.rotation.y = Math.PI; g.add(c);
  const d = inscription(['CARDINALIS'], 3.6, 0.9, 150, true); d.position.set(-142.86, -3.6, -258); d.rotation.y = Math.PI / 2; g.add(d);
  const e = inscription(['EPICVRVS'], 3.6, 0.9, 150, true); e.position.set(-25.22, 4.55, -197); e.rotation.y = -Math.PI / 2; g.add(e);
  const bag = new Bag(), T = MATTER.slab; bag.add(T, block(0.3, 1, 4, 0.05), -143.02, -3.6, -258); bag.add(T, block(5.6, 2.2, 0.4, 0.08), -6, 10.7, -133.86); bag.add(T, block(5.2, 2.1, 0.3, 0.06), ANASTASIUS.x, 2.5, -271.68); bag.into(g); return g;
}
/** Past the bank, the three circles still to come: blood, thorn-dark ash, and ice at the bottom, where the light is wrong. */
export function abyss(): Object3D {
  const g = new Group(), m = new MeshBasicNodeMaterial(), x = -318, z = -281, p = positionWorld, d = p.xz.sub(vec3(x, z, 0).xy).length(), n = mx_noise_float(vec3(p.x.mul(0.07), p.y.mul(0.2), p.z.mul(0.07))).mul(0.5).add(0.5);
  // Each floor is told by its own light: a river of blood, black thorn and falling fire, then ice. The walls between are bare rock.
  const floor = smoothstep(0.55, 0.9, normalWorld.y.abs()), grit = mx_noise_float(vec3(p.x.mul(0.5), p.y.mul(0.9), p.z.mul(0.5))).mul(0.5).add(0.5), band = smoothstep(0.2, 0.75, sin(p.y.mul(1.5).add(n.mul(7))).mul(0.5).add(0.5));
  const river = smoothstep(3.4, 1.2, abs(d.sub(60).add(n.sub(0.5).mul(5)))), wood = smoothstep(35.5, 37, d).mul(smoothstep(46, 43, d)), sparks = smoothstep(0.3, 0.5, mx_noise_float(vec3(p.x.mul(0.9), U.fire.mul(0.35), p.z.mul(0.9)))).mul(smoothstep(27, 29, d)).mul(smoothstep(36, 34, d)), ice = smoothstep(20, 3, d);
  const rock = vec3(0.05, 0.026, 0.021).mul(band.mul(0.6).add(0.4)).mul(grit.add(0.3)).mul(smoothstep(-118, -22, p.y).mul(0.85).add(0.3));
  m.colorNode = rock.add(vec3(0.7, 0.03, 0.012).mul(river).mul(grit.mul(0.7).add(0.5)).mul(floor)).add(vec3(0.012, 0.016, 0.01).mul(wood).mul(grit)).add(vec3(0.95, 0.3, 0.06).mul(sparks).mul(floor)).add(vec3(0.2, 0.36, 0.45).mul(ice).mul(grit.mul(0.5).add(0.5))); m.fog = false;
  const bowl = loft([{ y: 0, rx: 78, rz: 78 }, { y: -26, rx: 70, rz: 70 }, { y: -27, rx: 50, rz: 50 }, { y: -52, rx: 45, rz: 45 }, { y: -53, rx: 27, rz: 27 }, { y: -84, rx: 20, rz: 20 }, { y: -85, rx: 8, rz: 8 }, { y: -85.2, rx: 0.2, rz: 0.2 }], 96, 3, (a, u) => noise(Math.cos(a) * 3, u * 14, Math.sin(a) * 3) * 0.12).translate(x, -20, z); m.side = 2; g.add(new Mesh(bowl, m));
  // The lip of the pit hides the sea of fire, so it reads as a hole and not a painting.
  const bag = new Bag(), r = rng(3); for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, q = 76 + r() * 8; bag.add(MATTER.crag, boulder(8 + r() * 7, i + 50, 2), x + Math.cos(a) * q, -26 + r() * 5, z + Math.sin(a) * q, 0, false); } bag.into(g); return g;
}
/** The rest of the circle: the cavern's far wall, lit from its foot, and the furnaces of Dis standing up against it. */
export function horizon(): Object3D {
  const g = new Group(), m = new MeshBasicNodeMaterial({ side: 2 }), p = positionWorld, x = -130, z = -170, h = smoothstep(-15, 150, p.y);
  const rib = mx_noise_float(vec3(p.x.mul(0.045), p.y.mul(0.012), p.z.mul(0.045))).mul(0.5).add(0.5), fine = mx_noise_float(vec3(p.x.mul(0.2), p.y.mul(0.03), p.z.mul(0.2))).mul(0.5).add(0.5), smoke = mx_noise_float(vec3(p.x.mul(0.011), p.y.mul(0.022).sub(U.fire.mul(0.02)), p.z.mul(0.011))).mul(0.5).add(0.5);
  m.colorNode = mix(vec3(0.2, 0.042, 0.02), vec3(0.0065, 0.005, 0.007), h.pow(0.42)).mul(rib.mul(0.9).add(0.3)).mul(fine.mul(0.5).add(0.7)).mul(smoke.mul(1.1).add(0.4)).mul(float(1).sub(U.still.mul(0.45))); m.fog = false;
  g.add(new Mesh(loft([{ y: -40, rx: 470, rz: 470 }, { y: 30, rx: 440, rz: 440 }, { y: 110, rx: 400, rz: 400 }, { y: 210, rx: 260, rz: 260 }, { y: 250, rx: 5, rz: 5 }], 160, 6, (a, u) => noise(Math.cos(a) * 9, u * 3, Math.sin(a) * 9) * 0.16 * (1 - u)).translate(x, 0, z), m));
  const t = new MeshBasicNodeMaterial(); t.fog = false; const slit = smoothstep(0.985, 1, sin(p.x.add(p.z).mul(0.5)).mul(0.5).add(0.5)).mul(smoothstep(0.25, 0.6, mx_noise_float(vec3(p.x.mul(0.05), p.y.mul(0.035), p.z.mul(0.05))))); t.colorNode = mix(vec3(0.07, 0.014, 0.008), vec3(0.008, 0.005, 0.007), smoothstep(-15, 70, p.y)).add(vec3(1, 0.2, 0.03).mul(slit));
  const bag = new Bag(), r = rng(19); for (let i = 0; i < 13; i++) { const a = Math.PI * (0.62 + (i + r() * 0.8) / 13 * 1.5), q = 300 + r() * 80, w = 11 + r() * 20, tall = 55 + r() * 85, tx = x + Math.cos(a) * q, tz = z - Math.sin(a) * q; bag.add(t, loft([{ y: 0, rx: w * 0.95, rz: w * 0.95, sq: 5 }, { y: tall * 0.3, rx: w * 0.66, rz: w * 0.66, sq: 5 }, { y: tall, rx: w * 0.5, rz: w * 0.5, sq: 5 }], 20, 3), tx, -20, tz, 0, false, 'far'); bag.add(t, block(w + 4, 7, w + 4, 0.4), tx, tall - 20, tz, 0, false, 'far'); for (const [e, f] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bag.add(t, block(w * 0.28, 6, w * 0.28, 0.2), tx + e * w * 0.5, tall - 14, tz + f * w * 0.5, 0, false, 'far'); }
  bag.into(g); g.traverse(o => { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; }); return g;
}
