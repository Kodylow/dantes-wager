import { AnimationMixer, Quaternion, Vector3, type AnimationAction, type Group, type Object3D } from 'three/webgpu';
import { makeRig, marksOf, ready, type CreatureId } from './index.ts';

/** `spring`: in the air; then `speed` says how far through the leap she is, 0 to 1. */
export type Gait = 'stand' | 'prowl' | 'run' | 'crouch' | 'roar' | 'sit' | 'spring';
/** Anything on four feet, one unit from chest to rump, facing -Z. Scale the root. `speed` in body lengths a second, `look` turns the head, in radians. */
export interface FourFooted { root: Group; update(g: Gait, dt: number, t: number, speed?: number, look?: number): void }
const GAITS = ['stand', 'prowl', 'run', 'crouch', 'roar', 'sit'] as const, UP = new Vector3(0, 1, 0), Q = new Quaternion();
/** One of the three beasts of the Dark Wood, sculpted, haired and moved (tools/assets/beasts.py, paws.py). Null when its file did not come. `stone`: a statue has no loose hair. */
export function beast(id: CreatureId, stone = false): FourFooted | null {
  if (!ready(id)) return null; const rig = makeRig(id), mix = new AnimationMixer(rig.root), acts = new Map<string, { a: AnimationAction; pace: number; w: number }>(), bones: Object3D[] = ['Neck1', 'Neck2', 'Head'].map(rig.bone); let turned = 0;
  if (stone) rig.root.traverse(o => { if (o.name === 'hair') o.visible = false; });
  for (const g of [...GAITS, 'pounce']) { const k = `${id}/${g}`, c = rig.clip(k).clone(), m = marksOf(k)!; c.tracks = c.tracks.filter(q => q.name !== 'Root.position'); const a = mix.clipAction(c); a.play(); a.setEffectiveWeight(0); acts.set(g, { a, pace: Math.abs(m.travel[2]) / m.dur, w: g === 'stand' ? 1 : 0 }); }
  return { root: rig.root, update(g, dt, _t, speed = 0, look = 0) {
    const want = g === 'spring' ? 'pounce' : g, k = 1 - Math.exp(-dt * (g === 'spring' ? 22 : 8)); let sum = 0; for (const [n, s] of acts) { s.w += ((n === want ? 1 : 0) - s.w) * k; if (s.w < 0.004 && n !== want) s.w = 0; sum += s.w; }
    for (const [n, s] of acts) { s.a.enabled = true; s.a.setEffectiveWeight(s.w / sum); s.a.setEffectiveTimeScale(n === 'pounce' ? 0 : s.pace ? Math.max(0.5, Math.min(1.5, speed / s.pace)) : 1); if (n === 'pounce' && g === 'spring') s.a.time = 0.42 + speed * 0.5; }
    mix.update(dt); turned += (look - turned) * (1 - Math.exp(-dt * 5)); if (Math.abs(turned) > 0.002) for (const b of bones) b.quaternion.premultiply(Q.setFromAxisAngle(UP, turned / 3));
  } };
}
