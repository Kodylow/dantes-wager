import type { Cerberus, Clod, Head } from '../../../sim/guardians/cerberus.ts';
import { local } from '../../../sim/guardians/base.ts';
import { clamp, lerp, v } from '../../../sim/math.ts';
import { G } from '../../../levels/gluttony/plan.ts';
import type { V3 } from '../../../sim/types.ts';
import type { OnScreen } from '../../props/types.ts';

/** Out fast and settling, as muscle does: 0 before `a`, 1 from `b`, a little past it on the way. */
const whip = (u: number, a: number, b: number, over = 0.12) => { const x = clamp((u - a) / (b - a), 0, 1); return 1 - (1 - x) ** 3 + over * Math.sin(Math.PI * x) * x; };
const soft = (u: number, a: number, b: number) => { const x = clamp((u - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const pulse = (u: number, a: number, b: number, c: number, d: number) => Math.min(soft(u, a, b), 1 - soft(u, c, d));
type P3 = [number, number, number];
const mix3 = (a: P3, b: P3, k: number): P3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
/** Heads by side, -1 0 1, in his own frame: he looks down -z. Asleep on the floor; up and over whoever has come; thrown forward in the roar; low between two bites. */
const LAID = (s: number): P3 => [s * 1.6 + s * 0.9, 0.62, -4.3], HIGH: P3[] = [[-2.1, 4.9, -3.7], [0, 5.7, -3.9], [2.2, 5.2, -3.6]], ROAR: P3[] = [[-2.3, 3.3, -5.6], [0, 4.2, -6.2], [2.4, 3.6, -5.5]], LOW: P3[] = [[-1.9, 2.4, -5], [0, 1.7, -5.4], [1.9, 2.7, -4.9]];

interface Pose { p?: V3; lie: number; rear: number; bow: number; state: string; clods?: Clod[]; at: P3[]; yaw: number[]; pitch: number[]; jaw: number[]; sure: number[] }
/** When each head wakes in the first shot of his waking: the nose has them first, then the ears, then the eyes. The beats in src/story/gluttony.ts keep this time. */
export const WAKES = [0.26, 0.17, 0.34], STRIKE = 0.54;

/** He finds them. Three heads tear up out of the mud one after another, the body comes up under them, he rears, comes down with both hands and roars in their faces (6.22-24). */
function waking(u: number): Pose {
  const roar = pulse(u, STRIKE - 0.01, STRIKE + 0.03, 0.86, 0.97), low = soft(u, 0.9, 1), stand = soft(u, 0.3, 0.46), rear = pulse(u, 0.4, 0.49, STRIKE - 0.035, STRIKE);
  return { lie: 1 - stand, rear, bow: pulse(u, STRIKE - 0.02, STRIKE + 0.01, 0.8, 0.95) * 0.7, state: 'rise', at: [0, 1, 2].map(i => {
    const up = whip(u, WAKES[i], WAKES[i] + 0.09), a = mix3(LAID(i - 1), HIGH[i], up), t = u * 60 + i * 2; a[1] += rear * 1.1 - (1 - stand) * up * 1.3; a[2] += rear * 0.9; const b = mix3(a, ROAR[i], roar), c = mix3(b, LOW[i], low);
    const sniff = i === 1 ? pulse(u, 0.03, 0.06, 0.17, 0.2) : 0; c[1] += sniff * (0.18 + 0.05 * Math.sin(u * 150)); c[0] += Math.sin(t * 0.5) * 0.12 * up; if (roar > 0) { c[0] += Math.sin(t * 6) * 0.05 * roar; c[1] += Math.sin(t * 7.3) * 0.05 * roar; } return c;
  }), yaw: [0, 1, 2].map(i => { const up = whip(u, WAKES[i], WAKES[i] + 0.12); return (i - 1) * (lerp(-0.4, 0.5, up) - 0.33 * soft(u, STRIKE - 0.1, STRIKE)) + Math.sin(u * 23 + i) * 0.12 * up * (1 - roar); }),
  pitch: [0, 1, 2].map(i => 0.75 * pulse(u, WAKES[i], WAKES[i] + 0.04, WAKES[i] + 0.07, WAKES[i] + 0.14) - 0.32 * soft(u, WAKES[i] + 0.1, WAKES[i] + 0.18) + roar * 0.3), jaw: [0, 1, 2].map(i => Math.max(pulse(u, WAKES[i] + 0.01, WAKES[i] + 0.05, WAKES[i] + 0.09, WAKES[i] + 0.15) * 0.8, roar, 0.22 * whip(u, WAKES[i], WAKES[i] + 0.1))),
  sure: [0, 1, 2].map(i => soft(u, WAKES[i] - (i === 1 ? 0.12 : 0.05), WAKES[i] + 0.02) * 1.6 + roar) };
}
/** Up on his hands, waiting: what he does while the picture is on somebody else. */
const waiting = (u: number): Pose => ({ lie: 0, rear: 0, bow: 0.1, state: 'hunt', at: LOW.map((a, i) => [a[0] + Math.sin(u * 9 + i * 2) * 0.3, a[1] + 0.8 + Math.sin(u * 7 + i) * 0.25, a[2]] as P3), yaw: [0.1, 0, -0.1], pitch: [-0.2, -0.15, -0.2], jaw: [0, 1, 2].map(i => 0.35 + 0.15 * Math.sin(u * 14 + i * 2)), sure: [1, 1, 1] });
/** The earth. All three go for the man with his hands full, and all three get it in the throat; they gag, they bolt it, and they come up wanting more. */
export const CAST = 0.36, SWALLOW = 0.48;
function earth(g: Cerberus, u: number, hand: V3): Pose {
  const back = pulse(u, 0.1, 0.24, 0.29, 0.35), go = pulse(u, 0.29, SWALLOW, 0.5, 0.62), gag = pulse(u, SWALLOW, SWALLOW + 0.03, 0.82, 0.92), f = local(g.p, g.yaw, 0, 0, -3.4 * go), t = u * 60, p = { x: f.x, y: g.p.y, z: f.z }, bearing = clamp(Math.atan2(-(hand.x - g.p.x), -(hand.z - g.p.z)) - g.yaw, -9, 9), aim = Math.atan2(Math.sin(bearing), Math.cos(bearing));
  const at = [0, 1, 2].map(i => { const a = mix3(LOW[i], HIGH[i], back), b = mix3(a, [ROAR[i][0] * 0.8 - Math.sin(aim) * 3, 2.1 + i * 0.25, -6.4], go), c = mix3(b, [(i - 1) * 1.7, 1.5, -4.6], gag); c[1] += gag * Math.sin(t * 2.2 + i * 2) * 0.35; c[0] += gag * Math.sin(t * 1.7 + i) * 0.25; return c; });
  const q: Pose = { p, lie: 0, rear: back * 0.35, bow: Math.max(go * 0.8, gag * 0.5), state: 'hunt', at, yaw: [0, 1, 2].map(i => aim * (0.5 + 0.5 * go) * (1 - gag * 0.6) + gag * Math.sin(t * 2.6 + i) * 0.4), pitch: [0, 1, 2].map(i => -0.1 - back * 0.3 + gag * (0.45 * Math.sin(t * 2.2 + i * 2) - 0.1)), jaw: [0, 1, 2].map(i => Math.max(back * 0.6, go * (1 - gag), gag * (0.35 + 0.35 * Math.sin(t * 3 + i * 2)), 0.3)), sure: [1.3, 1.3, 1.3] };
  const k = (u - CAST) / (SWALLOW - CAST); if (k > 0 && k < 1) q.clods = [0, 1, 2].map(i => { const m = local(p, g.yaw, at[i][0], at[i][1], at[i][2] - 1.1); return { from: hand, to: m, t: clamp(k * 1.15 - i * 0.05, 0, 1), dur: 1 }; }); return q;
}

/** Where Virgil's two hands are when he throws, from where Cerberus lies. */
const HANDS: V3 = v(G.nave.x - 4, G.nave.y + 1.5, G.nave.z + 6.9);
/** Cerberus as an actor. The rig draws a guardian; in his scenes it is handed this one, who has the same body and does what the shot asks. Null when he is not on. */
export function cerberusAct(g: Cerberus, scene: OnScreen): Cerberus | null {
  const u = scene.u; let q: Pose;
  if (scene.id === 'gluttony-cerberus') { const e = scene.shot === 1 ? soft(u, 0.55, 0.62) : 0; q = { lie: 0.94, rear: 0, bow: 0, state: 'sleep', at: [0, 1, 2].map(i => { const a = LAID(i - 1); a[1] += e * (i === 1 ? 0.35 : 0.1) * soft(u, 0.55, 0.8); return a; }), yaw: [0.4, 0, -0.4], pitch: [0, 0, 0], jaw: [0.06, 0.06 + e * 0.12, 0.06], sure: [e, e * 1.4, e] }; }
  else if (scene.id === 'gluttony-earth') q = scene.shot === 0 ? waking(u) : scene.shot === 1 ? waiting(u) : earth(g, u, HANDS);
  else return null;
  const a = Object.create(g) as Cerberus; Object.assign(a, { p: q.p ?? g.p, lie: q.lie, rear: q.rear, bow: q.bow, slump: 0, speed: 0, state: q.state, clods: q.clods ?? [], waves: [], lash: null, ride: null, lead: -1 });
  a.heads = g.heads.map((h, i): Head => ({ ...h, state: 'track', fed: false, filled: 0, at: local(a.p, g.yaw, ...q.at[i]), yaw: g.yaw + q.yaw[i], pitch: q.pitch[i], jaw: q.jaw[i], sure: q.sure[i] })); return a;
}
