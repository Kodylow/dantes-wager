import { TOUCH } from '../../../story/styx.ts';
import { Group, type InstancedMesh, type Matrix4, Mesh, PlaneGeometry, PointLight } from 'three/webgpu';
import { bank, meshes, type Bank } from './world.ts';
import { ID, V } from './build.ts';
import { beyondMat, cityMat, dial, furyMat, gore, hazeMat, hostMat } from './mats.ts';
import { erinys, fallen, fury } from './bodies.ts';
import { flame, many } from './marsh.ts';
import { Copies, has, stood } from '../pieces.ts';
import { ease, type Cue } from './cue.ts';
import { shatter } from './shatter.ts';
import { host } from './host.ts';
import { FROM, SHUT } from '../../../story/styx/refused.ts';

const X = -84, FACE = -322;
/** The city: iron walls with the fire behind them, and red-hot towers. No domes, no minarets, nothing of 8.70. */
export function dis(r: () => number, cue: Cue): Group {
  const g = new Group(), b = bank(), far = bank();
  const face = (k: Bank, x0: number, x1: number, y0: number, y1: number, z: number, s: number, gap: number) => {
    k.hot.box(ID, (x0 + x1) / 2, (y0 + y1) / 2, z - 0.75, (x1 - x0) / 2, (y1 - y0) / 2, 0.4, 0);
    const nx = Math.max(1, Math.round((x1 - x0) / s)), ny = Math.max(1, Math.round((y1 - y0) / (s * 0.8))), w = (x1 - x0) / nx / 2, h = (y1 - y0) / ny / 2;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) k.iron.box(ID, x0 + (2 * i + 1) * w, y0 + (2 * j + 1) * h, z - 0.2 + r() * 0.12, w - gap * (0.3 + r()), h - gap * (0.3 + r()), 0.18, 0x47444b, 0.45 + r() * 0.5, (r() - 0.5) * 0.02);
  };
  face(b, -202, X - 5, -2, 48, FACE, 3.6, 0.05); face(b, X + 5, 215, -2, 48, FACE, 3.6, 0.05); face(b, X - 5, X + 5, 19, 48, FACE, 3, 0.05);
  face(far, -520, -202, -2, 46, FACE - 4, 9, 0.1); face(far, 215, 530, -2, 46, FACE - 4, 9, 0.1);
  for (let x = -196; x < 212; x += 17.5) { if (Math.abs(x - X) < 9) continue; b.iron.box(ID, x, 22, FACE + 0.05, 1.5, 24.5, 0.28, 0x3c3940, 0.8); b.iron.box(ID, x, 47, FACE + 0.9, 2.2, 1.5, 1.4, 0x47444b, 0.9); for (let y = 2; y < 46; y += 3.4) b.iron.box(ID, x, y, FACE + 0.36, 1.6, 0.18, 0.08, 0x5a565e, 0.9); }
  if (has('merlon')) { const at: Matrix4[] = []; for (let x = -200; x < 214; x += 5.2) at.push(stood('merlon', [x, 47.8, FACE - 0.5], [5.3, 3.4, 2.2], r() < 0.5 ? 0 : Math.PI)); const c = new Copies('merlon', at, { grey: 0.3, tint: [1.2, 1.1, 1.1] }, 12, false); c.name = 'styx:merlon'; g.add(c); }
  else for (let x = -201; x < 214; x += 3.2) { b.iron.box(ID, x, 49.2, FACE - 0.6, 1, 1.4, 0.5, 0x3c3940, 0.7 + r() * 0.3); if (r() < 0.6) b.iron.bar(V(x, 50, FACE - 0.6), V(x + (r() - 0.5) * 0.5, 53 + r() * 1.5, FACE - 0.3), 0.12, 0.01, 0x3c3940, 0.9, 4); }
  // Galleries over the gate, where the thousand stand.
  for (const [y, a, d] of [[21.6, 30, 2.2], [32, 44, 1.8]]) { if (y > 22) b.iron.box(ID, X, y, FACE + d / 2, a, 0.28, d / 2, 0x4c484f, 0.9); else for (const q of [-1, 1]) b.iron.box(ID, X + q * (a + 5.6) / 2, y, FACE + d / 2, (a - 5.6) / 2, 0.28, d / 2, 0x4c484f, 0.9); for (let x = -a; x <= a; x += 2.5) { if (y > 22 || Math.abs(x) > 5.5) b.iron.bar(V(X + x, y - 2.4, FACE), V(X + x, y - 0.2, FACE + d - 0.2), 0.13, 0.13, 0x3c3940, 0.8, 4); if (y > 22 || Math.abs(x) > 5.5) b.iron.bar(V(X + x, y, FACE + d - 0.1), V(X + x, y + 1.3, FACE + d - 0.02), 0.06, 0.015, 0x3c3940, 1, 4); } }
  // Gate towers: warm at the joints, hotter towards the top.
  const tower = (k: Bank, x: number, z: number, R: number, y0: number, H: number, gap: number, n = 10) => {
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, c = Math.cos(a), s = Math.sin(a), nxt = (i + 1) / n * 6.283; for (let y = y0; y < H; y += 3.1) { const t = (y - y0) / (H - y0), q = R * (1 - t * 0.16), P = (w: number, yy: number, rr: number) => V(x + Math.cos(w) * rr, yy, z + Math.sin(w) * rr), e = gap * (0.4 + t * 2) / R; const A = P(a + e, y + gap, q), B = P(nxt - e, y + gap, q), C = P(nxt - e, y + 3.1 - gap, q), D = P(a + e, y + 3.1 - gap, q), v = 0.45 + r() * 0.4; k.iron.tri(C, B, A, 0x4a464d, v); k.iron.tri(D, C, A, 0x4a464d, v); const u = R * (1 - t * 0.16) * 0.93, E = P(a, y, u), F = P(nxt, y, u), G = P(nxt, y + 3.1, u), I = P(a, y + 3.1, u); k.hot.tri(G, F, E, 0); k.hot.tri(I, G, E, 0); }
      k.iron.bar(V(x + c * R * 0.86, H, z + s * R * 0.86), V(x + c * R * 1.02, H + 3.4, z + s * R * 1.02), 0.5, 0.05, 0x3c3940, 0.8, 4); }
    k.iron.bar(V(x, H - 0.4, z), V(x, H + 0.6, z), R * 0.95, R * 1.02, 0x3c3940, 0.8, n);
  };
  tower(b, X - 12.5, FACE - 6.2, 6, 0, 58, 0.06, 12); tower(b, X + 12.5, FACE - 6.2, 6, 0, 58, 0.06, 12);
  for (const [x, z, R, H] of [[-176, -352, 9, 84], [-128, -366, 7, 104], [-52, -350, 8, 82], [-30, -384, 11, 126], [8, -356, 7, 90], [52, -372, 10, 112], [96, -350, 8, 78], [134, -378, 9, 98], [-100, -396, 13, 142]]) tower(far, x, z, R, 30, H, 0.16, 9);
  g.add(...meshes(b, true, cityMat), ...meshes(far, false, cityMat));
  // Inside of the gate passage.
  const inn = bank(); for (const s of [-1, 1]) inn.iron.box(ID, X + s * 5.1, 11, -328, 0.15, 8.2, 6, 0x4a464d, 0.7); inn.iron.box(ID, X, 19.1, -328, 5, 0.2, 6, 0x4a464d, 0.6); inn.iron.box(ID, X, 2.93, -332, 5, 0.06, 4, 0x4a464d, 0.6);
  for (const s of [-1, 1]) for (let y = 4; y < 20; y += 2.2) inn.iron.box(ID, X + s * 5.6, y, FACE + 0.3, 0.75, 1, 0.4, 0x5a565e, 0.8 + r() * 0.2); inn.iron.box(ID, X, 19.6, FACE + 0.35, 6.4, 0.8, 0.5, 0x5a565e, 0.9);
  g.add(...meshes(inn, true, cityMat)); const beyond = new Mesh(new PlaneGeometry(10, 16.4), beyondMat); beyond.position.set(X, 11.1, -334); g.add(beyond);
  // Two leaves, hung on the outer edge, opening inwards.
  const leaves = [-1, 1].map(s => {
    const d = bank(); d.iron.box(ID, -s * 2.48, 8, -0.1, 2.46, 7.98, 0.14, 0x201e23, 1);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 8; j++) { const x = -s * (0.85 + i * 1.63), y = 1 + j * 2; d.iron.box(ID, x, y, 0.1, 0.77, 0.94, 0.1, 0x4c484f, 0.5 + r() * 0.5, (r() - 0.5) * 0.02); for (const a of [-1, 1]) for (const c of [-1, 1]) d.iron.bar(V(x + a * 0.58, y + c * 0.74, 0.18), V(x + a * 0.58, y + c * 0.74, 0.34), 0.09, 0.02, 0x77727b, 0.9, 5); }
    for (const y of [2, 8, 14]) d.iron.box(ID, -s * 2.4, y, 0.24, 2.35, 0.2, 0.07, 0x6a656d, 0.95);
    d.iron.bar(V(-s * 4.5, 6.4, 0.35), V(-s * 4.5, 8.9, 0.35), 0.1, 0.1, 0x77727b, 1, 6);
    const l = new Group(); l.add(...meshes(d, true, cityMat)); l.position.set(X + s * 4.98, 3, -324.6); g.add(l); return l;
  });
  // The same iron, in the pieces it breaks into.
  const broken = shatter(r, { x: X, z: -324.4, floor: 3, wide: 4.96, high: 16, touch: V(TOUCH.x, TOUCH.y, TOUCH.z), mouth: 4.3, deep: 8.4, reach: 17 }); g.add(broken.mesh, broken.cracks);
  const mouth = new PointLight(0xff5a22, 0, 70, 1.4); mouth.position.set(X, 10, -331); g.add(mouth);
  const brow = new PointLight(0xff4a1c, 300, 46, 1.6); brow.position.set(X, 25, -317); g.add(brow);
  // More than a thousand (8.82).
  const crowd = Array.from({ length: 1040 }, (_, i): [number, number, number, number, number] => i < 200 ? [X + (r() < 0.5 ? -1 : 1) * (6 + r() * 23), 21.8, FACE + 0.4 + r() * 1.3, Math.PI + (r() - 0.5) * 0.7, 1.05 + r() * 0.4] : i < 460 ? [X - 43 + r() * 86, 32.2, FACE + 0.3 + r() * 1.1, Math.PI + (r() - 0.5) * 0.7, 1.1 + r() * 0.5] : [X - 70 + r() * 140, 48.4, FACE - 0.2 - r() * 3, Math.PI + (r() - 0.5) * 0.7, 1.4 + r() * 0.7]);
  // From across the lake a third of them, spread as thickly, look the same.
  // Each stands in four lengths of the wall, so that those out of view cost nothing. As the fallen die in the yard they come down to it, out of the wall here and there.
  const [few, rest] = [0, 1].map(q => { const o = new Group(), one = fallen(), some = crowd.filter((_, i) => (i % 3 === 0) === (q === 0)).sort((a, b) => a[0] - b[0]), n = Math.ceil(some.length / 4); for (let i = 0; i < 4; i++) o.add(many(one, hostMat, some.slice(i * n, i * n + n).map((p, j) => [j * 0.618 % 1, p] as const).sort((a, b) => a[0] - b[0]).map(p => p[1]))); g.add(o); return o; });
  // The three (9.46–48): Megaera, Tisiphone, Alecto, over the lintel with the fire behind them.
  const three = [0, 1, 2].map(i => { const own = erinys(i), f = new Mesh(own?.snakes ?? fury(i), furyMat); if (own) { const robe = new Mesh(own.cloth, gore(own.paint)); robe.castShadow = true; f.add(robe); } f.position.set(X + (i - 1) * 3.4, 20.4, FACE + 0.75); f.rotation.y = Math.PI + (1 - i) * 0.16; f.scale.setScalar(3.1); f.castShadow = true; g.add(f); return f; });
  const fires = [-1, 0, 1].map(i => { const f = flame(7.5, true); f.position.set(X + i * 3.6 + 1.7, 20.2, FACE + 0.1); g.add(f); return f; });
  const haze = new Mesh(new PlaneGeometry(1100, 190), hazeMat); haze.position.set(-60, 92, -430); g.add(haze);
  const near = host(cue); g.add(near);
  g.userData.tick = (t: number) => {
    const shut = cue.id === 'styx.furies' || cue.id === 'styx.messenger' || cue.id === 'styx.opened' ? 1 : cue.seen('styx.refused') || cue.shot > SHUT.shot && cue.id === 'styx.refused' ? 1 : cue.id === 'styx.refused' && cue.shot === SHUT.shot ? Math.min(1, Math.max(0, cue.secs - SHUT.at + 0.4) / 0.4) ** 2 : 0, ajar = cue.id === 'styx.refused' ? 0.92 : 0.3, blast = cue.blast, blown = blast >= 0, up = ease(cue.at('styx.furies', 0), 0.25, 0.8);
    dial.gate.value = blown ? 1.45 : ajar * (1 - shut); leaves[0].rotation.y = dial.gate.value; leaves[1].rotation.y = -dial.gate.value; for (const l of leaves) l.visible = !blown; broken.mesh.visible = blown; broken.split.value = cue.crack; broken.cracks.visible = !blown && cue.crack > 0; broken.age.value = dial.blast.value = blast;
    mouth.intensity = 900 * (blown ? cue.id === 'styx.opened' && (cue.shot === 4 || cue.shot === 5) ? 0.3 : 1 + 5 * Math.exp(-blast * 1.6) : (ajar > 0.5 ? 0.7 : 0.35) * (1 - shut)); beyond.visible = dial.gate.value > 0.004;
    // As he comes up to the gate those nearest above it go first. The rest go with it.
    dial.reach.value = blown ? 14 + blast * 45 : ease(cue.id === 'styx.opened' ? 0.6 + 0.4 * (cue.shot ? 1 : cue.u) : cue.sent, 0.3, 1) * 14; dial.undone.value = blown ? ease(blast, 0.1, 1.5) : 0;
    const left = dial.reach.value < 260 && !(cue.id === 'styx.refused' && FROM.includes(cue.shot)); /* seen from among them, only the grown ones stand up to it */ few.visible = left && cue.z < -120; rest.visible = left && cue.z < -320; for (const o of rest.children as InstancedMesh[]) o.count = Math.max(1, Math.round((o.userData.all ??= o.count) * (1 - cue.down * 0.8))); const k = dial.undone.value < 1 ? up : 0;
    three.forEach((f, i) => { f.visible = k > 0.01; f.scale.y = 3.1 * Math.max(0.01, k) * (1 + Math.sin(t * 1.7 + i * 2) * 0.012); f.rotation.z = Math.sin(t * 1.3 + i) * 0.05; }); fires.forEach((f, i) => { f.visible = k > 0.01; const z = k * (1 + Math.sin(t * 6 + i) * 0.05) + 0.001; f.scale.set(3.4 * z, 5 * z, 3.4 * z); }); brow.intensity = 170 + 430 * k;
  };
  return g;
}
