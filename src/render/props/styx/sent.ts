import { CircleGeometry, Group, Mesh, PointLight, Sprite, Vector3 } from 'three/webgpu';
import { rng } from '../../../sim/math.ts';
import { SEA, WEST } from '../../../levels/styx.ts';
import { DOORSTEP as D } from '../../../story/styx.ts';
import { Angel } from '../../assets/angel.ts';
import { Crowd, type Soul } from '../../assets/crowd.ts';
import { ready } from '../../assets/index.ts';
import { Ash } from './ash.ts';
import { V } from './build.ts';
import { ease, type Cue } from './cue.ts';
import { dial, haloMat, ringMat } from './mats.ts';

const DOORSTEP = V(D.x, D.y, D.z);
/** Where he goes in each shot, from and to, in the two scenes. He keeps one pace from first to last, whatever comes at him. */
const WAY: Record<string, ([Vector3, Vector3] | null)[]> = {
  'styx.messenger': [null, [V(-126, 0, -206), V(-122, 0, -218)], [V(-121, 0, -232), V(-114.4, 0, -245)], [V(-111, 0, -256.4), V(-107.3, 0, -263.6)], [V(-84.9, 3, -260.4), V(-84.9, 3, -276.4)], [V(-84.9, 3, -276.8), V(-85.6, 3, -286)]],
  'styx.opened': [[V(-84, 3, -304), V(-84, 3, -319)], [DOORSTEP, DOORSTEP], [DOORSTEP, DOORSTEP], [DOORSTEP, DOORSTEP], [DOORSTEP, DOORSTEP], [DOORSTEP, DOORSTEP], [DOORSTEP, DOORSTEP], [V(-84, 3, -316), V(-85.2, 3, -304.6)], null].map(w => w as [Vector3, Vector3] | null),
};
/** One of the fallen. He comes on at `speed` until, `when` seconds into the shot, the light opens him: he never gets nearer than that. Those who only stand and dread it have no speed. */
interface Fallen { shot: string; body: 0 | 1 | 2; x: number; z: number; dx: number; dz: number; speed: number; when: number; clip: string; size: number; leap: number; seed: number }
const BODY = ['horned', 'fiend', 'fiend-far'] as const, MANY = [8, 12, 24] as const, CLIPS = ['umbra/charge', 'umbra/sprint', 'umbra/rush', 'umbra/fear', 'umbra/idle', 'umbra/broken', 'umbra/flee', 'fiend/leap', 'fiend/scramble', 'fiend/claw'];
const LAST = 1.25;   // seconds from the first crack to nothing
/** The stone he stands on: the landing, the bridge and the court. Off it they come up out of the moat. */
const ground = (x: number, z: number) => { const off = z < -289 ? Math.max(-102 - x, x + 66, 0) : z < -274 ? Math.max(-93.6 - x, x + 78.4, 0) : Math.max(-97 - x, x + 73, z + 257, 0); return 3 - Math.min(4.6, off * 1.7); };

function muster(): Fallen[] {
  const R = rng(964), out: Fallen[] = [], left: Record<string, number[]> = {};
  const add = (shot: string, body: 0 | 1 | 2, f: Omit<Fallen, 'shot' | 'body' | 'seed'>) => { const n = left[shot] ??= [...MANY]; for (const b of [body, 1, 2, 0] as const) if (n[b]! > 0) { n[b]!--; out.push({ shot, body: b, seed: R(), ...f }); return; } };
  const charge = (key: string, i: number, n: number, secs: number, t0: number) => {
    const [a, b] = WAY[key.split('/')[0]!]![+key.split('/')[1]!]!, when = t0 + (secs - t0 - 0.4) * ((i + R() * 0.7) / n), k = when / secs, at = a.clone().lerp(b, k), go = Math.atan2(b.x - a.x, b.z - a.z);
    // Most from ahead, passing close on each side of the lens; some from behind and over the edges.
    const ahead = R() < 0.66, turn = (i % 2 ? 1 : -1) * (ahead ? 1.0 + R() * 0.5 : 1.4 + R() * 1.3), near = i % 5 < 2 ? 2.4 + R() * 0.5 : 3 + R() * 2.4, w = go + turn, leap = near < 2.9 ? 0.35 + R() * 0.35 : 0;
    add(key, near < 2.9 ? (R() < 0.5 ? 0 : 1) : R() < 0.4 ? 1 : 2, { x: at.x + Math.sin(w) * near, z: at.z + Math.cos(w) * near, dx: -Math.sin(w), dz: -Math.cos(w), speed: 4.6 + R() * 1.8, when, clip: leap ? 'fiend/leap' : ['umbra/charge', 'umbra/sprint', 'umbra/rush', 'fiend/scramble'][Math.floor(R() * 4)]!, size: 1.02 + R() * 0.25, leap });
  };
  for (let i = 0; i < 38; i++) charge('styx.messenger/4', i, 38, 11.4, 0.7);
  for (let i = 0; i < 8; i++) charge('styx.messenger/5', i, 8, 5.4, -0.6);
  // The guard before the gate. They have their weapons and nobody lifts one.
  for (let i = 0; i < 40; i++) { const side = i % 2 ? 1 : -1, row = Math.floor(i / 10), x = -84 + side * (1.7 + (Math.floor(i / 2) % 5) * 1.75 + R() * 0.7), z = -318.8 + row * 3.1 + R(), d = Math.atan2(-84 - x, -304 - z), reach = 3.2 + R() * 3.4 + Math.abs(x + 84) * 0.3; let when = 99; for (let t = 0; t < 11; t += 0.05) if (Math.hypot(x + 84, z + 304 + 15 * t / 10.6) < reach) { when = t; break; } add('styx.opened/0', i < 8 ? 0 : i < 20 ? 1 : 2, { x, z, dx: Math.sin(d), dz: Math.cos(d), speed: 0, when: when > 90 ? 9.6 + R() : when, clip: ['umbra/fear', 'umbra/idle', 'umbra/broken', 'umbra/fear'][Math.floor(R() * 4)]!, size: 1.05 + R() * 0.25, leap: 0 }); }
  return out;
}
export interface Sent { root: Group; update(t: number, dt: number, cue: Cue): void }

/** The one sent from Heaven in his two scenes, and what becomes of whatever is near him. He never fights: evil is a lack, and where the light is it is not there any more. */
export function sent(r: () => number): Sent {
  const root = new Group(), him = new Group(), angel = Angel.fits() ? new Angel() : null; root.add(him); if (angel) him.add(angel.rig.root); him.visible = false;
  const halo = new Sprite(haloMat), ring = new Mesh(new CircleGeometry(3.4, 48).rotateX(-Math.PI / 2), ringMat), lamp = new PointLight(0xffe9c8, 0, 52, 1.25); halo.position.y = 1.9; halo.scale.setScalar(11); halo.renderOrder = 4; ring.position.y = 0.05; lamp.position.set(0, 2.5, -0.2); him.add(halo, ring, lamp);
  const all = muster(), most = MANY[0] + MANY[1] + MANY[2], ash = new Ash(r, most, 110), hosts = BODY.map((b, i) => ready(b) ? new Crowd(Array.from({ length: MANY[i]! }, (): Soul => ({ x: 0, y: -60, z: 0, clip: 'umbra/idle' })), { body: b, clips: CLIPS, ash: true }) : null);
  for (const h of hosts) if (h) { h.mesh.castShadow = true; h.mesh.visible = false; root.add(h.mesh); } root.add(ash.mesh); ash.mesh.visible = false;
  const p = V(0, 0, 0); let was = '';
  const demons = (key: string, T: number, t: number) => {
    const here = all.filter(f => f.shot === key), used = [0, 0, 0]; let n = 0, live = false;
    for (const f of here) {
      const h = hosts[f.body], i = used[f.body]!++, u = T - f.when, burn = u <= 0 ? 0 : Math.min(1, u / LAST), k = n++;
      // His own speed carries him on a little after he has begun to go.
      const run = u < 0 ? u * f.speed : f.speed * 0.3 * (1 - Math.exp(-u * 3.4)), x = f.x + f.dx * run, z = f.z + f.dz * run, hop = f.leap ? Math.max(0, f.leap - 4.9 * (u + 0.06) ** 2) : 0, y = u > LAST ? -60 : ground(x, z) + hop; live ||= burn > 0 && u < 6;
      h?.move(i, { x, y, z, yaw: Math.atan2(-f.dx, -f.dz), size: f.size, clip: f.clip, burn, at: f.leap ? Math.max(0, 0.78 + Math.max(-0.7, Math.min(u, 0.6))) : u > 0 ? f.seed * 2 : undefined, rate: f.leap || u > 0 ? 0 : 0.95 + f.seed * 0.2 }); ash.set(k, x, ground(x, z) + hop, z, u > 0 ? u : -1);
    }
    hosts.forEach((h, b) => { if (!h) return; h.mesh.visible = used[b]! > 0; for (let i = used[b]!; i < MANY[b]!; i++) h.move(i, { y: -60, burn: 0 }); h.update(t); }); for (; n < most; n++) ash.set(n, 0, -90, 0, -1); ash.mesh.visible = live;
  };
  return { root, update(t, dt, cue) {
    const key = `${cue.id}/${cue.shot}`, way = WAY[cue.id]?.[cue.shot] ?? null, T = cue.secs, len = cue.length, fresh = key !== was; was = key; dial.lampOn.value = way ? 1 : 0; him.visible = !!way; lamp.intensity = way ? 105 : 0;
    if (WAY[cue.id]) demons(key, T, t); else if (fresh) { for (const h of hosts) if (h) h.mesh.visible = false; ash.mesh.visible = false; }
    if (!way) { dial.lamp.value.set(0, -50, 0); return; }
    him.position.copy(p.lerpVectors(way[0], way[1], cue.u)); const long = way[0].distanceTo(way[1]); him.rotation.y = long > 0.1 ? Math.atan2(way[0].x - way[1].x, way[0].z - way[1].z) : 0;
    ring.visible = way[0].y === 0; ring.rotation.y = -him.rotation.y; dial.lamp.value.set(him.position.x - WEST, him.position.y + 1.9, him.position.z - SEA); if (!angel) return;
    angel.pace = long / Math.max(0.1, len);
    // The left hand (9.82-83): three slow waves, and then he is done with it. He does not look.
    angel.fan = key === 'styx.messenger/4' ? ease(T, 1.4, 2.3) * (1 - ease(T, 8.2, 9.2)) : 0; angel.beat = T * 0.42;
    const O = cue.id === 'styx.opened' ? cue.shot : -1; angel.rod = O === 1 ? ease(cue.u, 0.12, 0.62) : O === 2 || O === 3 || O === 4 ? 1 : O === 5 ? 1 - ease(T, 0.3, 2.2) : 0; angel.spread = O === 1 ? 0.1 * ease(cue.u, 0.3, 1) : O === 2 ? 0.1 + 0.9 * ease(T, 0.1, 2) : O === 3 || O === 4 ? 1 : O === 5 ? 1 : O === 6 ? 1 - 0.6 * ease(cue.u, 0.5, 1) : 0;
    if (fresh) { angel.update(0); angel.snap(); } angel.update(dt, him.position.y);
  } };
}
