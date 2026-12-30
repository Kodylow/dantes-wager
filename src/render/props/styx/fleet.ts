import { Group, Mesh, PointLight, type Vector3 } from 'three/webgpu';
import level, { CHAINS, LIST, PLACE } from '../../../levels/styx.ts';
import { ID, Soup, V } from './build.ts';
import { prow } from './hulls.ts';
import { listing, wrecked } from './sculpt.ts';
import { ironMat, woodMat } from './mats.ts';
import { Many } from '../../assets/crowd.ts';
import { MIRE } from './souls.ts';
import { flame } from './marsh.ts';
import { bank, meshes, stone, wood } from './world.ts';
import { blender, type Cue } from './cue.ts';
import type { Tick } from '../types.ts';

const PALE = 0x6d5a4b, DARK = 0x5f4d40;
/** A chain hung between two points, link by link, each turned a quarter from the last. */
function hang(b: Soup, a: Vector3, z: Vector3, sag: number) {
  const at = (u: number) => { const p = a.clone().lerp(z, u); p.y -= sag * 4 * u * (1 - u); return p; }, n = Math.round(a.distanceTo(z) / 0.42);
  for (let i = 0; i < n; i++) {
    const p = at(i / n), q = at((i + 1.35) / n), d = q.clone().sub(p).normalize(), side = V(-d.z, 0, d.x).normalize(), o = (i % 2 ? side : side.clone().cross(d)).multiplyScalar(0.13);
    for (const s of [-1, 1]) b.bar(p.clone().addScaledVector(o, s), q.clone().addScaledVector(o, s), 0.05, 0.05, 0x8d8790, 1, 4);
    b.bar(p.clone().sub(o), p.clone().add(o), 0.05, 0.05, 0x8d8790, 1, 4);
  }
}

/** The harbour of wrecks: the ship that goes down, the road the chains hold under, the chains, and the great mast. */
export function fleet(r: () => number, cue: Cue): Group {
  const g = new Group(), made = level.solids.filter(s => s.id.startsWith('hulk:')), deck = made.slice(0, -2), extra = made.slice(-2, -1)[0], pole = made[made.length - 1];
  // One hull over nine strakes: it is drawn as a single tilted deck, which the strakes follow in steps.
  const ship = new Group(), b = bank(), F = V(LIST.x, LIST.top, LIST.z), hx = LIST.w / 2, hz = LIST.d / 2;
  wood(b, { id: 'hull', c: { x: LIST.x, y: LIST.top - 3.4, z: LIST.z }, h: { x: hx, y: 3.4, z: hz }, yaw: 0 }, r); wood(b, extra, r);
  for (const sd of [-1, 1]) for (let z = -hz + 0.4; z < hz; z += 1.7) { const h = 0.35 + r() * 0.75; b.wood.box(ID, LIST.x + sd * (hx - 0.1), LIST.top + h / 2, LIST.z + z, 0.09, h / 2, 0.12, PALE, 0.8); if (r() < 0.6) b.wood.bar(V(LIST.x + sd * (hx - 0.1), LIST.top + h * 0.8, LIST.z + z), V(LIST.x + sd * (hx - 0.1), LIST.top + 0.4 + r() * 0.4, LIST.z + z + 1.7), 0.06, 0.05, DARK, 0.8, 4); }
  if (!wrecked()) prow(b.wood, LIST.x, LIST.z + hz - 0.1, 0, LIST.w + 0.3, LIST.top, 9.5, 3.4, r);
  const m0 = V(pole.c.x, LIST.top - 1, pole.c.z), m1 = V(pole.c.x - 1.6, LIST.top + 18, pole.c.z + 0.8); b.wood.bar(m0, m1, 0.3, 0.1, PALE, 0.9, 8);
  const y = m0.clone().lerp(m1, 0.66), y0 = y.clone().add(V(-5, 0.7, 0.3)), y1 = y.clone().add(V(5, -0.9, -0.3)); b.wood.bar(y0, y1, 0.13, 0.09, PALE, 0.8, 5);
  if (!wrecked()) for (let k = 0; k < 7; k++) { const p = y0.clone().lerp(y1, k / 7), q = y0.clone().lerp(y1, k / 7 + 0.13), l = p.clone().add(V(r() - 0.5, -2 - r() * 4, r() * 1.5)); b.wood.tri(p, q, l, 0x8d7f70, 0.5); b.wood.tri(l, q, p, 0x8d7f70, 0.5); }
  for (const [x, z] of [[-7.6, -4], [7.6, -4], [-7.6, 5.5], [7.6, 5.5]]) b.wood.bar(m0.clone().lerp(m1, 0.8), V(LIST.x + x, LIST.top + 0.3, LIST.z + z), 0.025, 0.025, 0x8d7f70, 0.7, 3);
  const inner = new Group(); inner.add(...meshes(b)); const own = listing(LIST, [y.x, y.y + 0.35, y.z]); if (own) inner.add(own); inner.position.copy(F).negate(); ship.add(inner); ship.position.copy(F); g.add(ship);

  // The road under water: each stone rises when its chain is cut.
  const stones = level.solids.filter(s => s.id.startsWith('rise:')).map(s => { const k = bank(), o = new Group(); stone(k, s, r); o.add(...meshes(k)); g.add(o); return { id: s.id, home: s.c.y, o }; });
  const chains = CHAINS.map(({ id, post, stone: s }) => {
    const c = new Soup(), k = new Soup(), top = V(post.x, post.y + 0.85, post.z); hang(c, top, V(s.x, -1.2, s.z), 1.1);
    k.box(ID, post.x, post.y + 0.5, post.z, 0.24, 0.5, 0.24, 0x77727b, 1); k.box(ID, post.x, post.y + 0.98, post.z, 0.42, 0.09, 0.42, 0x8d8790, 1); for (let i = 0; i < 5; i++) k.bar(V(post.x - 0.36, post.y + 0.25 + i * 0.12, post.z - 0.3), V(post.x + 0.36, post.y + 0.27 + i * 0.12, post.z - 0.3), 0.05, 0.05, 0x8d8790, 0.9, 4);
    const m = new Mesh(c.geometry(), ironMat), p = new Mesh(k.geometry(), ironMat); m.castShadow = p.castShadow = true; g.add(m, p); 
    const f = flame(1.5); f.position.set(post.x, post.y + 1.05, post.z); g.add(f); return { id, m, f, fall: 0 };   // a fire burns at each until it is cut, so that all three can be found from anywhere in the harbour
  });

  // The great mast that lies from ship to ship, and what still hangs from it.
  const t = new Soup(); t.bar(V(94, 6, -180), V(68.5, 6.1, -180), 0.95, 0.7, PALE, 0.75, 10); for (let x = 73; x < 91; x += 3.1) { t.box(ID, x, 7.12, -180, 0.16, 0.05, 1.54, DARK, 0.9); const l = 1.5 + r() * 3.4, z = -180 + (r() < 0.5 ? -1.5 : 1.5); t.bar(V(x, 6.9, z), V(x + 0.3, 6.9 - l, z + 0.2), 0.03, 0.02, 0x8d7f70, 0.8, 3); if (!wrecked() && r() < 0.6) { const p = V(x, 6.8, z), q = V(x + 1.9, 6.8, z), e = V(x + 0.7, 6.5 - l, z + 0.3); t.tri(p, q, e, 0x8d7f70, 0.45); t.tri(e, q, p, 0x8d7f70, 0.45); } }
  // Ribs of the drowned ship, standing out of the water round the fight.
  if (!wrecked()) for (const z of [-162.4, -177.6]) for (let x = 67; x < 88; x += 2.6) { const h = 1 + r() * 2.2, s = z > -170 ? 1 : -1; let p = V(x, -1, z); for (let j = 1; j <= 3; j++) { const q = V(x + (r() - 0.5) * 0.2, -1 + (h + 1) * j / 3, z + s * 0.5 * Math.sin(j)); t.bar(p, q, 0.2 - j * 0.035, 0.17 - j * 0.035, PALE, 0.8, 5); p = q; } }
  if (!wrecked()) { prow(t, 66.2, -170, -Math.PI / 2, 14, 0.3, 8.5, 5.2, r, 0.24); prow(t, 64, -188.4, Math.PI, 12, 6.4, 7.5, 2.6, r); prow(t, 8, -325.2, 0, 10, 2.2, 7.5, 3.4, r); }
  const lying = new Mesh(t.geometry(), woodMat); lying.castShadow = lying.receiveShadow = true; g.add(lying);
  const glow = new PointLight(0x9fb0cc, 240, 46, 1.5); glow.position.set(80, 13, -171); g.add(glow);

  // The one who sings, sunk to the chest in the bilge of a bow.
  const { x: sx, y: sy, z: sz } = PLACE.bow, singer = new Many([{ x: 0, y: -0.86, z: 0, yaw: 0.5, clip: 'shade/sunk', rate: 0.6 }], { ...MIRE, shadow: true, end: 60 }); singer.root.position.set(sx + 0.8, sy - 0.35, sz + 1.4); g.add(singer.root);
  // The chain across the channel, from the windlass on the wreck to the hulk on the other side.
  const far = new Group(), c2 = new Soup(), w = new Soup(), W = V(10.6, 3.1, -339.4); hang(c2, W, V(27.6, 4.2, -339.6), 1.5); const shut = new Mesh(c2.geometry(), ironMat); shut.castShadow = true;
  for (const s of [-1, 1]) w.box(ID, W.x - 0.6, 2.9, W.z + s * 0.75, 0.5, 0.7, 0.1, 0x77727b, 0.9); w.bar(V(W.x - 0.6, 3.1, W.z - 0.9), V(W.x - 0.6, 3.1, W.z + 0.9), 0.3, 0.3, 0x8d8790, 0.9, 8); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; w.bar(V(W.x - 0.6, 3.1, W.z + 1), V(W.x - 0.6 + Math.cos(a) * 0.9, 3.1 + Math.sin(a) * 0.9, W.z + 1), 0.05, 0.05, 0x8d8790, 1, 4); }
  const winch = new Mesh(w.geometry(), ironMat), lit = flame(1.4); winch.castShadow = true; lit.position.set(W.x - 2.2, 2.3, W.z); far.add(shut, winch, lit); let slack = 0;
  const between = blender(), first = deck[0], last = deck[deck.length - 1];
  const root = new Group(); root.add(g, far);
  root.userData.tick = ((time, dt, sim) => {
    const k = between(dt, sim); far.visible = Math.abs(cue.z + 330) < 150; slack = sim.fired.has('letgo') ? slack + dt : 0; shut.visible = slack < 1.2; shut.position.y = -6 * slack * slack; lit.visible = slack === 0;
    g.visible = Math.abs(cue.z + 170) < 150; if (!g.visible) return;
    const y = (id: string) => { const m = sim.moverOf(id)!; return m.prev.y + (m.c.y - m.prev.y) * k; }, a = y(first.id) + first.h.y, z = y(last.id) + last.h.y, sway = Math.sin(time * 0.7) * 0.004;
    singer.root.position.y = sy - 0.35 + Math.sin(time * 0.9) * 0.05; singer.live(time);
    ship.position.y = (a + z) / 2; ship.rotation.x = Math.atan2(z - a, first.c.z - last.c.z) + sway;
    for (const s of stones) s.o.position.y = y(s.id) - s.home;
    for (const c of chains) { if (sim.fired.has(c.id)) c.fall += dt; else c.fall = 0; c.m.visible = c.fall < 1.2; c.f.visible = c.fall === 0; c.m.position.y = -6 * c.fall * c.fall; }
  }) satisfies Tick;
  return root;
}
