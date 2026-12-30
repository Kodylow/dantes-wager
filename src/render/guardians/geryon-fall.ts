/** The picture of the fall with Geryon (docs/GERYON.md). Everything is read from the rules; nothing is made after the level has loaded. */
import { Group, Quaternion, Vector3, type InstancedMesh, type Material, type Mesh, type MeshStandardNodeMaterial } from 'three/webgpu';
import type { GeryonFall } from '../../sim/guardians/geryon-fall.ts';
import { back, F } from '../../sim/guardians/fall/plan.ts';
import type { GuardianEvent } from '../../sim/guardians/types.ts';
import type { V3 } from '../../sim/types.ts';
import type { Sim } from '../../sim/sim.ts';
import { DT } from '../../sim/math.ts';
import { NOW } from '../body/flow.ts';
import { QUAKE } from '../camera.ts';
import { makeFigure } from '../characters.ts';
import type { GuardianRig } from './index.ts';
import { Air } from './fall/air.ts';
import { Bodies, Forks } from './fall/body.ts';
import { cl, mixn, sm, tsl, U, V, type N } from './fall/kit.ts';
import { Light } from './fall/light.ts';
import { geryon } from './fall/load.ts';
import { river } from './fall/blood.ts';
import { Near } from './fall/near.ts';
import { brink, crags, fires, shaft } from './fall/place-shaft.ts';
import { Seat } from './fall/seat.ts';
import { Sheet } from './fall/sheet.ts';
import { Smooth } from './fall/smooth.ts';
import { Coil, Neck } from './fall/third.ts';

export function geryonFallRig(g: GeryonFall, sim: Sim): GuardianRig {
  const root = new Group(), P = geryon(); if (!P) { console.error('Geryon was not fetched before his level was built'); return { root, update() {} }; }
  const wall = shaft(), rocks = crags(), near = new Near(), blood = river(), pit = fires(), edge = brink(), bodies = new Bodies(P.all, P.second, P.skull), forks = new Forks(P.all), sheet = new Sheet(), coil = new Coil(), neck = new Neck(P.just), air = new Air(), light = new Light(sim.level.mood), seat = new Seat(), virgil = makeFigure('virgil'), man = new Group(); man.add(virgil.root);
  /* A shade, and not the one the eye must find: greyer than elsewhere, and only here, so these are copies. */ virgil.root.traverse(o => { const k = o as Mesh; if (!k.isMesh) return; const dim = (m: Material) => { const c = m.clone() as MeshStandardNodeMaterial, out = c.outputNode as N | null; if (out) c.outputNode = tsl.vec4(tsl.mix(out.rgb, tsl.vec3(tsl.luminance(out.rgb)), 0.5).mul(tsl.vec3(0.4, 0.43, 0.48)), out.a); return c; }; k.material = Array.isArray(k.material) ? k.material.map(dim) : dim(k.material); });
  root.add(wall.root, rocks.root, near.root, blood.root, pit.root, edge.root, bodies.root, forks.root, sheet.mesh, coil.mesh, neck.root, air.root, light.lamps, man); root.traverse(o => { if ((o as Mesh).isMesh && !(o as InstancedMesh).isInstancedMesh && !o.name.startsWith('fall-brink')) o.receiveShadow = false; });
  const a = new Smooth(), b = new Smooth(), eye = V(0, 6, 66), d = V(), vp = V(), vq = new Quaternion(), q = new Quaternion(), way = V(), x = V(), y = V(), z = V(), tip = V(); /** As the rules have him, but as deep as this very picture. */ const shown = Object.create(g) as GeryonFall; Object.defineProperty(shown, 'depth', { value: 0, writable: true }); let tick = -1, time = 0, hum = 0; const thrust = { tip, way: V(1, 0, 0), k: 0 }; let from = V();
  const kick = (k: number, w: V3 | null = null) => QUAKE.kicks.push({ k, dir: w });
  /** The end: where the fork is, and what it goes through: past them, the throat, the pale one, the hide. */
  const last = () => { const R = g.ride; if (R?.id !== 'end' || R.step > 3) return null; const f = g.ahead, e = way.set(-f.z, 0, f.x), c = R.step, t = R.t; if (c === 0) { const s = g.sting(); if (t < 0.03) from.set(s.x, s.y, s.z); } const near = V(g.d.x + f.x * 1.9, g.d.y + 1.1, g.d.z + f.z * 1.9), T = neck.throat, /* On from the throat in one line across before him, seven metres off: never through Dante, nor between him and the lens. */ on = (r: number, u: number, l: number) => V(g.d.x + e.x * r + f.x * l, g.d.y + u, g.d.z + e.z * r + f.z * l), B = on(23, 3.6, 7), A = on(40, 4.6, 6.4); let u: number; const line = [from, near, T, B, A];
    if (c === 0) u = 0.55 * sm(t); else if (c === 1) u = t < 0.45 ? mixn(0.55, 1, (t / 0.45) ** 2) : mixn(1, 2.06, sm((t - 0.45) / 0.4)) + 0.06 * sm((t - 0.85) / 0.6); else if (c === 2) u = 2.12 + 1.96 * sm((t - 0.15) / 1.5); else u = 4.08; const i = Math.min(3, Math.floor(u)), k = u - i; thrust.tip.lerpVectors(line[i], line[i + 1], k); z.subVectors(line[Math.min(4, i + 1)], line[i]).normalize(); if (i < 3) z.lerp(x.subVectors(line[i + 2], line[i + 1]).normalize(), k * 0.5).normalize(); thrust.way.lerp(z, c === 0 && t < 0.03 ? 1 : 0.25).normalize(); thrust.k = c === 0 ? 0.35 * (1 - sm(t)) + 0.1 : 0.06; if (c === 3) thrust.tip.y += Math.sin(t * 23) * 0.12 * (1 - t / 2.6); return thrust; };
  return {
    root,
    update(s, dt) {
      const passed = tick < 0 ? 9 : s.tick - tick; tick = s.tick; const k = NOW.held ? 1 : NOW.k; time += dt; U.time.value = time % 3600; U.wake.value += (g.wake - U.wake.value) * (dt > 0 ? 1 - Math.exp(-dt * 6) : 1); a.update(g.a, k, passed); b.update(g.b, k, passed);
      const p = s.player.p; shown.depth = g.depth + g.v * DT * (k - 1); d.set(p.x, p.y, p.z); const shot = g.camera?.shot; if (shot) eye.set(shot.eye.x, shot.eye.y, shot.eye.z); else { const f = g.ahead; eye.set(d.x - f.x * 8, d.y + 4, d.z - f.z * 8); }
      wall.update(shown); rocks.update(shown, dt); near.update(shown, a, b, d, eye); blood.update(shown); pit.update(shown); edge.update(shown); coil.update(g, shown.depth); light.update(g, root, dt, eye, p); neck.update(g, dt); bodies.update(g, a, b, dt); sheet.update(g, b, dt, eye);
      forks.update(shown, last()); const falling = g.phase !== 'lie' && g.phase !== 'sleep' && g.phase !== 'won'; air.update(g, d, dt, falling ? cl(g.v / 22) * (g.floor < 8 ? 0 : 1) : 0);
      // Virgil, midway (17.83-84): behind him in the seat; in the air between him and the sting; and set down at his side.
      { const R = g.ride, end = R?.id === 'end' ? R.step : -1, sits = g.phase === 'lie' || R?.id === 'seat' && R.step < 4 || end > 4 && end < 7, stands = g.phase === 'won' || end >= 7; let how: 'embrace' | 'reach' | 'stand' = 'embrace';
        if (sits) { a.at(F.virgil, 0, back(F.virgil) - 0.42, vp); a.axes(F.virgil, x, y, z); vq.setFromAxisAngle(y.set(0, 1, 0), Math.atan2(z.x, z.z)); } else if (stands) { vp.set(g.virgil.x, g.virgil.y, g.virgil.z); vq.setFromAxisAngle(y.set(0, 1, 0), Math.atan2(vp.x, vp.z + 40)); how = 'stand'; }
        else { vp.set(g.virgil.x, g.virgil.y, g.virgil.z); const to = Math.atan2(-(d.x - vp.x), -(d.z - vp.z)); vq.setFromAxisAngle(y.set(0, 1, 0), to); const lean = end >= 0 && end < 2 ? -0.45 : -0.85 + 0.12 * Math.sin(time * 1.7); vq.multiply(q.setFromAxisAngle(x.set(1, 0, 0), lean)); vq.multiply(q.setFromAxisAngle(z.set(0, 0, 1), 0.16 * Math.sin(time * 1.1))); /* About his middle, not his soles. */ vp.y += 1; x.set(0, -1, 0).applyQuaternion(vq); vp.add(x); how = 'reach'; if (end < 0) { /* Never between the lens and Dante. */ x.set(d.x, d.y + 1, d.z).sub(eye); const D = x.length(); x.divideScalar(D || 1); y.copy(vp).sub(eye); const t = y.dot(x); y.addScaledVector(x, -t); const l = y.length(), want = 2.6 * Math.min(1, t / D); if (t < D + 1.5 && l < want) vp.addScaledVector(l > 0.05 ? y.divideScalar(l) : y.set(x.z, 0, -x.x).normalize(), want - l); } }
        man.position.lerp(vp, man.position.distanceToSquared(vp) > 60 ? 1 : 1 - Math.exp(-dt * 24)); man.quaternion.slerp(vq, 1 - Math.exp(-dt * 7)); virgil.pose(how, time); man.visible = !(g.phase === 'won' && g.t > 30); }
      seat.update(g, a, b, man.position); hum = falling ? 0.03 + 0.1 * cl((g.v - 20) / 16) + (g.ring && !g.ring.past ? 0.1 : 0) + (g.ride?.id === 'pale' ? 0.12 : 0) + (g.steel.k > 0.05 ? 0.2 : 0) : 0; QUAKE.hum = hum;
    },
    event(e) {
      const p = g.d, up = { x: p.x, y: p.y + 1, z: p.z }, S = g.steel.p, f = g.ahead, W = e.what;
      switch (W) {
        case 'cord': kick(0.9); air.burst(S, 70, { fast: 15, hot: true, big: 0.09, life: 0.9 }); air.burst(S, 34, { fast: 7, big: 0.13 }); light.flash = 0.6; break;
        case 'clang': kick(0.7, { x: -f.x, y: 0.2, z: -f.z }); air.burst(up, 40, { fast: 14, hot: true, life: 0.5 }); break;
        case 'wound': case 'pale-neck': kick(0.8); air.burst(W === 'wound' ? S : up, 60, { fast: 9, big: 0.16 }); break;
        case 'pale-slit': kick(0.6); break;
        case 'spur': kick(2.2, { x: 1, y: 0, z: 0 }); light.flash = 0.5; break;
        case 'rake': kick(0.6, { x: 0, y: 1, z: 0 }); break; case 'gale': kick(1.2, { x: -f.x, y: 0.4, z: -f.z }); break; case 'stab': kick(2.4); air.burst(e.p, 30, { fast: 18, hot: true, life: 0.7 }); break; case 'pinned': kick(1.6); air.burst(e.p, 50, { fast: 14, big: 0.3 }); break; case 'coil': kick(2.4, { x: 0, y: 1, z: 0 }); break; case 'through': kick(0.7); break;
        case 'struck': case 'mauled': case 'stung': case 'blown': case 'overtaken': case 'dashed': case 'crushed': kick(1.6); air.burst(up, 16, { fast: 6, big: 0.07 }); break; case 'locust-cut': air.burst(e.p, 22, { fast: 10, hot: true, life: 0.5 }); break; case 'noose-cut': air.burst({ x: p.x, y: p.y + 2.1, z: p.z }, 10, { fast: 5, hot: true, life: 0.5 }); break;
        case 'pale-blood': kick(1.4); break; case 'pale-arch': kick(1); break; case 'end-throat': kick(1.2); break; case 'end-three': kick(2); light.flash = 0.6; break; case 'end-groan': kick(1.5); break; case 'arrow': kick(3, { x: 0, y: 1, z: 0 }); light.flash = 1; break; case 'skin-cut': kick(0.5); break; case 'breathe': kick(1.4); break;
      }
    },
    dispose() { seat.dispose(); light.dispose(); QUAKE.hum = 0; root.traverse(o => { const m = o as Mesh; if (m.isMesh && m.name.startsWith('fall-')) { if (!['fall-painted', 'fall-pale', 'fall-fork', 'fall-face'].includes(m.name)) m.geometry.dispose(); (m.material as Material).dispose(); } }); },
  };
}
export type { GuardianEvent, Vector3 };
