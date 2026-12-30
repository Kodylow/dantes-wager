import { AnimationMixer, Quaternion, Vector3, type AnimationAction, type Group, type Object3D } from 'three/webgpu';
import { COATS, dressed } from './fur.ts';
import { clipIds, makeRig, marksOf, ready, type CreatureId } from './index.ts';

/** `spring`: in the air; then `speed` says how far through the leap she is, 0 to 1. `burst` and `land` are played through once, from the moment they are asked for. The wolf alone has `stalk` and all that follow it; the others do the nearest thing they know. */
export type Gait = 'stand' | 'prowl' | 'run' | 'crouch' | 'roar' | 'sit' | 'spring' | 'stalk' | 'snap' | 'gather' | 'scramble' | 'howl' | 'burst' | 'land';
/** Anything on four feet, one unit from chest to rump, facing -Z. Scale the root. `speed` in body lengths a second, `look` turns the head, in radians. */
export interface FourFooted { root: Group; update(g: Gait, dt: number, t: number, speed?: number, look?: number): void; /** How far the jaws stand open, 0 to 1, for sound and breath. */ gape?(): number; /** Where breath and spit leave her, in the world. */ mouth?(out: Vector3): Vector3 }
const NEAREST: Partial<Record<Gait, Gait>> = { stalk: 'prowl', snap: 'run', gather: 'crouch', scramble: 'run', howl: 'roar', burst: 'run', land: 'crouch' }, ONCE = new Set<string>(['burst', 'land']), UP = new Vector3(0, 1, 0), Q = new Quaternion(), A = new Vector3(), B = new Vector3();
/** One of the three beasts of the Dark Wood, grown, haired and moved (tools/assets/greatbeast.py, paws.py; its fur: fur.ts). Null when its file did not come. `stone`: a statue has no hair, and the Greyhound of the prophecy is a hound and not the wolf he hunts. */
export function beast(id: CreatureId, stone = false): FourFooted | null {
  if (stone && id === 'wolf' && ready('hound')) id = 'hound'; if (!ready(id)) return null;
  const rig = makeRig(id), mix = new AnimationMixer(rig.root), acts = new Map<string, { a: AnimationAction; pace: number; w: number; dur: number }>(), bones: Object3D[] = ['Neck1', 'Neck2', 'Head'].map(rig.bone); let turned = 0, last = '', since = 0;
  if (stone) rig.root.traverse(o => { if (o.name === 'hair' || o.name === 'pelt') o.visible = false; });
  const furs = stone || !COATS[id] ? [] : dressed(rig.root, COATS[id]), jaw = rig.bone('Jaw'), rest = jaw.quaternion.clone();
  for (const k of clipIds()) { if (!k.startsWith(`${id}/`)) continue; const g = k.slice(id.length + 1), c = rig.clip(k).clone(), m = marksOf(k)!; c.tracks = c.tracks.filter(q => q.name !== 'Root.position'); const a = mix.clipAction(c); a.play(); a.setEffectiveWeight(0); acts.set(g, { a, pace: Math.abs(m.travel[2]) / m.dur, w: g === 'stand' ? 1 : 0, dur: m.dur }); }
  return { root: rig.root,
    update(g, dt, _t, speed = 0, look = 0) {
      const want = g === 'spring' ? 'pounce' : acts.has(g) ? g : NEAREST[g] ?? 'stand', fast = g === 'spring' || ONCE.has(want), k = 1 - Math.exp(-dt * (fast ? 22 : 8)); if (want !== last) { since = 0; last = want; } else since += dt; let sum = 0;
      for (const [n, s] of acts) { s.w += ((n === want ? 1 : 0) - s.w) * k; if (s.w < 0.004 && n !== want) s.w = 0; sum += s.w; }
      for (const [n, s] of acts) { const held = n === 'pounce' || n === 'skid' || ONCE.has(n); s.a.enabled = true; s.a.setEffectiveWeight(s.w / sum); s.a.setEffectiveTimeScale(held ? 0 : s.pace ? Math.max(0.5, Math.min(1.5, speed / s.pace)) : 1); if (n === 'pounce' && g === 'spring') s.a.time = 0.42 + speed * 0.5; else if (ONCE.has(n) && n === want) s.a.time = Math.min(s.dur - 0.001, since); }
      mix.update(dt); turned += (look - turned) * (1 - Math.exp(-dt * 5)); if (Math.abs(turned) > 0.002) for (const b of bones) b.quaternion.premultiply(Q.setFromAxisAngle(UP, turned / 3)); for (const f of furs) f.update(dt);
    },
    gape: () => Math.min(1, Math.max(0, jaw.quaternion.angleTo(shut(rest, id)) / 1)), mouth(out) { rig.bone('Head').getWorldPosition(A); jaw.getWorldPosition(B); return out.copy(B).add(A.sub(B).multiplyScalar(-0.1)).add(A.set(0, -0.03, -0.24).applyQuaternion(rig.bone('Head').getWorldQuaternion(Q)).multiplyScalar(jaw.getWorldScale(B).x)); },
  };
}
/** The angle at which these jaws meet: they were grown open. */
const OPEN: Partial<Record<CreatureId, number>> = { wolf: 0.44, lion: 0.45, leopard: 0.47 }, N = new Quaternion(), ACROSS = new Vector3(1, 0, 0);
const shut = (rest: Quaternion, id: CreatureId) => N.copy(rest).multiply(Q.setFromAxisAngle(ACROSS, OPEN[id] ?? 0));
