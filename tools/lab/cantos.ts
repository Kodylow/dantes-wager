/** node tools/lab/cantos.ts: how many lines of each canto are heard in the game, and in which scenes. */
import { readFileSync } from 'node:fs';
import { LEVELS, ORDER } from '../../src/levels/index.ts';
import { SCENES } from '../../src/story/index.ts';
import { CANTOS } from '../../src/teach/cantos.ts';
const poem = JSON.parse(readFileSync('content/poem/longfellow.json', 'utf8')) as Record<string, string[]>, placed = new Set(ORDER.flatMap(id => LEVELS[id].triggers.flatMap(t => t.actions.flatMap(a => a.do === 'cutscene' || a.do === 'talk' ? [a.id] : []))));
let sum = 0, all = 0;
for (const { n, title } of CANTOS) {
  const heard = new Set<number>(), from = new Set<string>(); for (const s of Object.values(SCENES)) if (placed.has(s.id)) for (const { line } of s.shots) if (line?.ref?.[0] === n) { from.add(s.id); for (let i = line.ref[1]; i <= line.ref[2]; i++) heard.add(i); }
  sum += heard.size; all += poem[n].length; console.log(`${String(n).padStart(2)}  ${String(heard.size).padStart(3)} of ${poem[n].length}  ${title}: ${[...from].join(', ') || 'NOTHING'}`);
}
console.log(`\n${sum} of ${all} lines, ${(sum / all * 100).toFixed(0)}%`);
