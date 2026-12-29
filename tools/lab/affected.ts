/** git diff --name-only --no-renames <base>... | node tools/lab/affected.ts : prints the levels a change can affect, as a JSON list.
 *  A file that belongs to one level picks that level; prose picks none; anything else picks them all. */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { LEVELS } from '../../src/levels/index.ts';
export function affected(files: string[]): string[] {
  const every = Object.keys(LEVELS), hit = new Set<string>();
  for (const f of files) {
    if (/^(docs\/|[^/]+\.md$)/.test(f)) continue;
    const id = /^(?:src\/(?:levels|story|render\/props)|tests\/levels)\/([a-z]+)(?:\.test)?(?:\.ts$|\/)/.exec(f)?.[1];
    if (id && every.includes(id)) hit.add(id); else return every;
  }
  return every.filter(i => hit.has(i));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(affected(readFileSync(0, 'utf8').split('\n').filter(Boolean))));
