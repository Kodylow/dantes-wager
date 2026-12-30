/** node tools/lab/cuts.ts <level> [scene]: the cutting of a level's scenes, measured. Seconds, shots, the middling shot, and how large the largest head stands in the picture. */
import type { Scene } from '../../src/story/types.ts';
import { frame, headOf, placeOf, project, shotLength } from '../../src/render/cine/film.ts';
const [level, only] = process.argv.slice(2), { SCENES } = await import('../../src/story/index.ts');
const scenes = Object.values(SCENES as Record<string, Scene>).filter(s => /^[^.-]*/.exec(s.id)![0] === level && !s.talk && (!only || s.id.includes(only)));
let all: number[] = [], close = 0, cast = 0;
for (const s of scenes) {
  const d = s.shots.map(shotLength), big = s.shots.map(x => Math.max(0, ...(x.cast ?? []).map(c => { const h = headOf(c); if (!h) return 0; const p = placeOf(c, 0.5), q = project(frame(x, 0.5), x.fov ?? 42, 16 / 9, { x: p.x, y: p.y + h, z: p.z }); return q.z < 0.2 || Math.abs(q.x) > 1 || Math.abs(q.y) > 1 ? 0 : 0.24 / (q.z * Math.tan((x.fov ?? 42) * Math.PI / 360)) / 2; })));
  all.push(...d); cast += s.shots.filter(x => x.cast?.length).length; close += big.filter(b => b > 0.3).length;
  console.log(`${s.id.padEnd(24)} ${d.reduce((a, b) => a + b, 0).toFixed(1).padStart(6)} s  ${String(d.length).padStart(2)} shots  ${d.map((x, i) => `${x.toFixed(1)}${big[i] ? `/${Math.round(big[i] * 100)}%` : ''}`).join(' ')}`);
}
all.sort((a, b) => a - b); console.log(`${all.reduce((a, b) => a + b, 0).toFixed(0)} s in ${all.length} shots, the middling one ${all[all.length >> 1]?.toFixed(1)} s; ${close} of ${cast} with somebody in them show a head over 30% of the height`);
