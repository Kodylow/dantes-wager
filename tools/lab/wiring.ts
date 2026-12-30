/** Mistakes in a level's data that a bot walks straight past but a person would hit. */
import { charon } from '../../src/story/charon.ts';
import { worm } from '../../src/story/worm.ts';
import { LEVELS, ORDER } from '../../src/levels/index.ts';
import type { Scene } from '../../src/story/types.ts';
import type { Level } from '../../src/sim/types.ts';
/** Read file by file: the joined table in src/story/index.ts silently keeps only the last of two scenes with one id. */
export const STORIES: Record<string, Scene[]> = ({ /* told in a fight, in files of their own */ charon, worm, ...Object.fromEntries(await Promise.all(ORDER.map(async id => [id, ((await import(`../../src/story/${id}.ts`)) as { default: Scene[] }).default]))) });
export function wiring(l: Level, stories = STORIES): string[] {
  const out: string[] = [], scenes = new Set<string>();
  for (const t of l.triggers) for (const a of t.actions) {
    if (a.do === 'next' && a.level !== 'end' && !Object.hasOwn(LEVELS, a.level)) out.push(`trigger ${t.id} leads to "${a.level}", which is not a level`);
    if (a.do === 'cutscene' || a.do === 'talk') scenes.add(a.id);
  }
  for (const s of stories[l.id] ?? []) scenes.add(s.id);
  for (const id of scenes) {
    const found = Object.entries(stories).flatMap(([file, ss]) => ss.filter(s => s.id === id).map(s => ({ file, s })));
    if (!found.length) out.push(`cutscene "${id}" does not exist`);
    if (found.length > 1) out.push(`cutscene "${id}" is written ${found.length} times (${found.map(f => f.file).join(', ')}), so only one can play`);
    if (found.some(f => !f.s.shots.length)) out.push(`cutscene "${id}" has no shots, which crashes the game`);
  }
  return out;
}
