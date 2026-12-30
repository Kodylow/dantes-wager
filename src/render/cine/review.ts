/** node src/render/cine/review.ts [level,...]: reads every shot against the level's solids and lists what a script supervisor would stop the take for.
 *  Solids are taken as they are when the level starts, and stone drawn only by set dressing is not seen, so each line is a thing to look at, not a verdict. */
import type { Scene } from '../../story/types.ts';
import type { Level, V3 } from '../../sim/types.ts';
import { World } from '../../sim/world.ts';
import { angDiff } from '../../sim/math.ts';
import { alike, frame, headOf, PAGE, placeOf, project, shotLength, speaker, unbroken } from './film.ts';

export interface Note { scene: string; shot: number; what: string }
const FLOAT = new Set(['francesca', 'paolo', 'geryon', 'semiramis', 'lucifer', 'antaeus', 'pier', 'vigna', 'ulysses', 'diomed']), MASKED = new Set(['dante', 'charon', 'hound', 'geryon', 'pier', 'vigna', 'ulysses', 'diomed', 'lucifer', 'plutus', 'malacoda', 'minos', 'shade', 'umbra', 'brute', 'archer', 'bertran']);
export function review(l: Level, scenes: Scene[]): Note[] {
  const w = new World(l.solids), out: Note[] = [], asp = 16 / 9;
  const inside = (p: V3) => l.solids.find(q => { if (!w.present(q.id)) return false; const x = p.x - q.c.x, z = p.z - q.c.z, c = Math.cos(q.yaw), n = Math.sin(q.yaw); return Math.abs(p.y - q.c.y) < q.h.y && Math.abs(x * c - z * n) < q.h.x && Math.abs(x * n + z * c) < q.h.z; });
  for (const s of scenes) if (!s.talk) s.shots.forEach((x, i) => {
    const say = (what: string) => out.push({ scene: s.id, shot: i, what }), fov = x.fov ?? 42, mid = frame(x, 0.5);
    for (const u of [0, 0.5, 1]) { const q = inside(frame(x, u).eye); if (q) { say(`camera inside ${q.hidden ? 'hidden ' : ''}solid ${q.id} at ${u}${q.hidden ? '' : '; the director steps it out'}`); break; } }
    if (x.line && shotLength(x) > x.dur + 0.3) say(`line needs ${shotLength(x).toFixed(1)} s, shot has ${x.dur}; the director holds it longer`);
    for (const c of x.cast ?? []) {
      const who = c.who.toLowerCase(), h = headOf(c), p = placeOf(c, 0.5), g = w.ground(p.x, p.z, p.y + 1);
      if (!FLOAT.has(who) && h) { if (!g || p.y - g.y > 0.25) say(`${c.who} stands ${g ? (p.y - g.y).toFixed(1) + ' m above the ground' : 'over nothing'}`); else if (g.y - p.y > 0.25) say(`${c.who} is ${(g.y - p.y).toFixed(1)} m deep in ${g.s.id}`); }
      if (h && h < 2 && !MASKED.has(who)) for (const u of [0, 1]) {
        const f = frame(x, u), a = placeOf(c, u), e = { x: a.x, y: a.y + h, z: a.z }, v = project(f, fov, asp, e), tall = 0.24 / (v.z * Math.tan(fov * Math.PI / 360)) / 2, front = Math.abs(angDiff(Math.atan2(-(f.eye.x - e.x), -(f.eye.z - e.z)), c.yaw)) < 1.2;
        if (v.z > 0.1 && Math.abs(v.x) < 0.9 && v.y < 1 && v.y > PAGE.bottom && front && tall > 0.17) { say(`${c.who}'s face fills ${Math.round(tall * 100)}% of the picture's height`); break; }
      }
    }
    const who = speaker(x); if (who) {
      const p = placeOf(who, 0.5), h = headOf(who) ?? 1.2, e = { x: p.x, y: p.y + h, z: p.z }, v = project(mid, fov, asp, e), seen = v.z > 0 && Math.abs(v.x) < 1 && v.y < PAGE.top + 0.1 && v.y > PAGE.bottom;
      if (seen && w.ray(mid.eye, e) < 0.97) say(`${who.who} speaks from behind a solid`);
    }
    if (x.cast?.length && !x.cast.some(c => { const p = placeOf(c, 0.5), v = project(mid, fov, asp, { x: p.x, y: p.y + (headOf(c) ?? 1), z: p.z }); return v.z > 0 && Math.abs(v.x) < 1.05 && v.y < 1.05 && v.y > -1; })) say('none of the cast is in the picture');
    const b = s.shots[i - 1], j = b && x.film?.cut !== 'dip' ? alike(b, x) : null;
    if (j && (Math.hypot(frame(b, 1).eye.x - x.from.x, frame(b, 1).eye.y - x.from.y, frame(b, 1).eye.z - x.from.z) > 0.4)) say(`nearly the same picture as shot ${i - 1} (${Math.round(j.turn)} degrees round, ${j.size.toFixed(2)} times the size); ${x.film?.cut === 'cut' || !unbroken(b, x) ? "it will jump: change the angle or size, or use cut: 'dip' if time has passed" : 'the director joins them into one take'}`);
  });
  return out;
}
const proc = (globalThis as { process?: { argv: string[] } }).process;
if (proc?.argv[1]?.endsWith('cine/review.ts')) {
  const { LEVELS } = await import('../../levels/index.ts'), ids = proc.argv[2]?.split(',') ?? Object.keys(LEVELS).filter(k => k !== 'gym');
  for (const id of ids) { const scenes: Scene[] = (await import(`../../story/${id}.ts`)).default, n = review(LEVELS[id], scenes); console.log(`\n${id}: ${scenes.reduce((a, s) => a + s.shots.length, 0)} shots, ${n.length} notes`); for (const x of n) console.log(`  ${x.scene}:${x.shot}  ${x.what}`); }
}
