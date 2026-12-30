import * as TSL from 'three/tsl';
import { Vector3 } from 'three/webgpu';
import type { Asterion } from '../../../sim/guardians/asterion.ts';
import type { V3 } from '../../../sim/types.ts';
import { STAGED } from '../../camera.ts';
type N = any; const { cameraViewMatrix, float, interleavedGradientNoise, length, max, min, mix, positionView, positionWorld, screenCoordinate, smoothstep, uniform, vec4 } = TSL as unknown as Record<keyof typeof TSL, N>;

/** Dante's breast and the bull's, in the world; how much of the bull there is to show, 0 to 1: nothing while he goes unseen behind his walls. */
const man = uniform(new Vector3()) as N, bull = uniform(new Vector3()) as N, both = uniform(0) as N, /** 1 while a staged shot has the picture. */ held = uniform(0) as N, /** 1 once it is won, and stone is stone again. */ over = uniform(0) as N, /** 0 to 1: the lens hangs high over the court, and the cliff it has gone up is not to stand in half the picture. */ aloft = uniform(0) as N;
/** Each frame, before anything is drawn. */
export function thinning(g: Asterion, p: V3, dt: number) {
  const m = g.head, b = g.world({ x: (m.x + g.p.x) / 2, y: g.stance === 'four' ? 2.6 : 4, z: (m.z + g.p.z) / 2 }), to = g.phase === 'cow' && g.cow.burst < 1 && g.act?.kind !== 'birth' || g.heard.hidden && g.phase === 'maze' || g.phase === 'won' ? 0 : 1; man.value.set(p.x, p.y + 1.15, p.z); bull.value.set(b.x, b.y, b.z); both.value += (to - both.value) * Math.min(1, dt * 5); held.value = STAGED.k; { const e = g.camera?.shot?.eye, k = g.phase === 'maze' && e ? Math.min(1, Math.max(0, (e.y - p.y - 5) / 4)) : 0; aloft.value += (k - aloft.value) * Math.min(1, dt * 4); } over.value = g.phase === 'won' ? 1 : 0;
}
/** Where `P`, in the lens's own space, is seen, measured in metres at the distance of `C`; how far that is from the middle of `C`; and how much nearer the lens it is. */
const from = (C: N) => { const c = cameraViewMatrix.mul(vec4(C, 1)).xyz.toVar(), z = c.z.negate().max(0.5), P = positionView, s = P.xy.div(P.z.negate().max(0.02)).sub(c.xy.div(z)).mul(z).toVar(); return { s, nearer: z.add(P.z) }; };
export const grain = () => interleavedGradientNoise(screenCoordinate.xy).mul(0.92).add(0.04), whole = (o: { s: N }, near: N | number, wide: N | number, sole: number) => /* What is seen below his soles hides nothing of him: walls keep their feet, and floors are floors. */ max(smoothstep(near, wide, length(o.s)), smoothstep(-sole, -sole - 0.35, o.s.y));
/** True where a stone is to be drawn. What stands between the lens and the two of them is let through round them, grain by grain; the light and the shadows know nothing of it. */
export function clear(): N {
  const a = from(man), b = from(bull), seen = min(max(whole(a, mix(1.5, 0.6, held), mix(3.1, 1.3, held), 1.2), smoothstep(0.7, 0.2, a.nearer)), max(whole(b, 3.2, 6, 3), smoothstep(2.2, 1.4, b.nearer), float(1).sub(both), held)), depth = positionView.z.negate(), /* A wall's foot close before the lens goes too; a floor stays, also one that slopes. */ rise = positionWorld.y.sub(man.y).add(1.15).sub(length(positionWorld.xz.sub(man.xz)).mul(0.16)), lens = min(max(smoothstep(mix(1.8, 11, aloft), mix(4.2, 17, aloft), depth), smoothstep(mix(0.45, 7.6, aloft), mix(0.2, 6.6, aloft), rise), over), smoothstep(0.3, 0.9, depth));
  return min(max(seen, over), lens).greaterThan(grain());
}
/** The same for the bull's own hide and hair, before Dante only, and not in a staged shot, where he may do as he likes. `wider`: for the inside of his hide, which goes sooner than the outside. */
export function through(wider = 1): N { const a = from(man); return max(whole(a, 0.75 * wider, 1.5 * wider, 1.35 * wider), smoothstep(0.7, 0.35, a.nearer), held).greaterThan(grain()); }
/** Gives a stuff that hole. Its shadow keeps the shape it had. */
export function thin(m: { maskNode: N; maskShadowNode?: N }, hole: N) { m.maskShadowNode = m.maskNode ?? (TSL as N).bool(true); m.maskNode = m.maskNode ? m.maskNode.and(hole) : hole; }
