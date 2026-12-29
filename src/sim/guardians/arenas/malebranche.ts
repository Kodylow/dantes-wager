import type {} from '../types.ts';
import type { Mood, V3 } from '../../types.ts';
import { at, Kit, level } from '../../../levels/kit.ts';
import { v } from '../../math.ts';
/** Proving ground for the Malebranche, and the reference for placing them: a dike under a cliff, pitch on the other hand, a broken bridge, and a bank with nothing beyond. */
const k = new Kit(), path: V3[] = [], mood: Mood = { sky: 0x0b0809, fog: 0x1a0f0e, fogDensity: 0.014, key: 0xffe2c4, keyDir: v(0.62, 0.55, 0.3), ambient: 0x2e2c34, accent: 0x3a120a, weather: 'ash' };
/** A turtle that lays the dike as it walks. Yaw 0 goes toward -Z; `R` is the runner's right. */
let x = 0, y = 0, z = 6, yaw = 0, length = 0;
const F = () => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) }), go = (d: number) => { const f = F(); x += f.x * d; z += f.z * d; length += d; }, mark = () => path.push(at(x, y, z));
/** `cliff` raises the bank on the left. Slabs run on a little under the next, so that corners have no holes. */
const run = (len: number, w: number, o: { cliff?: boolean; lap?: number } = {}) => {
  const f = F(), lap = o.lap ?? 0.9, m = len / 2; k.slab(x + f.x * m, y, z + f.z * m, w, len + lap * 2, 26, { yaw });
  if (o.cliff !== false) { const l = -(w / 2 + 2.6); for (const [u, up, inn] of [[0.25, 9, 0], [0.75, 11.5, 0.5]] as const) k.slab(x + f.x * len * u - f.z * -1 * (l + inn - 0.5) * -1, y + up, z + f.z * len * u + f.x * -1 * (l + inn - 0.5) * -1, 5, len / 2 + 0.6, 34, { yaw }); }
  go(len);
}, gap = (d: number, dy = 0) => { go(d); y += dy; }, bend = (deg: number) => { yaw += deg * Math.PI / 180; };
const vault = () => { const f = F(); k.wall(x + f.x * 0.01, y, z + f.z * 0.01, 4.4, 0.5, 0.95, { yaw }); };

// The escort: 46 m of broad dike.
z = 12; run(4, 6); mark(); for (let i = 0; i < 4; i++) { run(11, 5.6); mark(); } const betray = path.length - 1, from = length;
// The chase.
run(12, 3.8); mark(); run(12, 3.6); mark(); bend(-32); run(13, 3.6); mark(); gap(3.6); mark(); run(9, 3.4); mark(); vault(); run(10, 3.6); mark(); bend(48); run(14, 3.6, {}); mark();
gap(4.2, -0.6); go(1); mark(); go(-1); run(13, 3.6); mark(); bend(-22);
// The sixth arch "lying all shattered": three stumps of a bridge.
gap(3.6); go(1.6); mark(); go(-1.6); run(4, 3.4, { cliff: false, lap: 0 }); gap(4.4, 0.6); go(1.6); mark(); go(-1.6); run(4, 3.2, { cliff: false, lap: 0 }); gap(4, -0.4); go(1.4); mark(); go(-1.4);
run(14, 3.6); mark(); bend(-34); run(13, 3.6); mark(); { const f = F(); y += 1; x += f.x * 0.4; z += f.z * 0.4; length += 0.4; } run(12, 3.6, { lap: 0 }); mark(); vault(); run(13, 3.6); mark(); bend(40); run(14, 3.6); mark(); run(13, 3.6, { cliff: false }); mark();
// The bank, open to the sky, so that the ten can be seen spreading round it.
{ const q = Math.round(yaw / (Math.PI / 2)) * Math.PI / 2; yaw = q; } const f = F(); go(2.6); const ledge = at(x, y, z); path.push(ledge); k.slab(x, y, z, 7, 7, 24);
const foot = at(x + f.x * 21, y - 20, z + f.z * 21);
// The hard bank the pack stands on, and the rock that slopes to the next ditch.
k.slab(x - f.x * 1.5 + 11, y - 0.02, z - f.z * 1.5 - f.z * 1, 15.2, 12, 24); k.slab(x - f.x * 1.5 - 11, y - 0.02, z - f.z * 2.5, 15.2, 12, 24);
k.slab(x + 8.8, y - 0.04, z - f.z * 7.6, 14, 9, 24);
for (let i = 0; i < 22; i++) { const u = (i + 0.5) / 22, r = 3.5 + u * 15; k.slab(x + f.x * r, y - 0.55 - u * 19.4, z + f.z * r, 9 + (i * 7 % 5) * 1.4, 0.85, 3 + (i % 3)); }
k.slab(foot.x + f.x * 12, foot.y, foot.z + f.z * 12, 70, 42, 2);
k.go('run', 0, 0, path[0].z, 1.4); k.go('run', foot.x, foot.y, foot.z, 1.6); k.go('run', foot.x + f.x * 7, foot.y, foot.z + f.z * 7);
/** Metres of the chase, for the test that the ground is what the brief asks. */
export const CHASE = length - from;
/** Where the pitch lies; the rig fills it when it is on this ground. */
export const PITCH_Y = -9;
const id = 'malebranche', end = at(foot.x + f.x * 7, foot.y + 1, foot.z + f.z * 7);
export default level(k, {
  id: 'arena-malebranche', title: 'Malebranche', canto: 'Cantos XXI–XXIII', mood, spawn: at(0, 0, 11.6), yaw: 0, killY: -45,
  guardians: [{ kind: 'malebranche', id, wake: 'meet', path, betray, ledge: { c: at(ledge.x, ledge.y + 1, ledge.z), h: v(3.4, 3, 3.4) }, foot }],
  triggers: [
    { id: 'meet', zone: { c: at(0, 1, 9), h: v(3, 3, 3) }, actions: [{ do: 'checkpoint' }] },
    { id: 'run', after: `${id}.betrayed`, actions: [{ do: 'checkpoint' }] },
    { id: 'edge', after: `${id}.bank`, actions: [{ do: 'checkpoint' }] },
    { id: 'end', after: `${id}.won`, zone: { c: end, h: v(6, 4, 3) }, actions: [{ do: 'next', level: 'gym' }] },
  ],
});
