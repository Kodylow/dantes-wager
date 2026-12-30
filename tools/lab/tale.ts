/** node tools/lab/tale.ts [level...]: the whole story as it is told, in the order of the triggers: scenes line by line, objectives and hints. Read it through to hear whether it holds together. */
import { LEVELS, ORDER } from '../../src/levels/index.ts';
import { SCENES } from '../../src/story/index.ts';
import type { Action } from '../../src/sim/types.ts';
const want = process.argv.slice(2), seen = new Set<string>();
for (const id of want.length ? want : ORDER) {
  const L = LEVELS[id]; console.log(`\n######## ${L.canto}. ${L.title} (${id})`);
  for (const t of L.triggers) for (const a of t.actions as Action[]) {
    if (a.do === 'objective' || a.do === 'hint') console.log(`   ${a.do === 'objective' ? 'GOAL' : 'hint'} [${t.id}] ${a.text}`);
    if (a.do !== 'cutscene' && a.do !== 'talk') continue;
    const s = SCENES[a.id]; if (!s) { console.log(`   MISSING ${a.id}`); continue; } seen.add(a.id);
    console.log(`\n-- ${a.id} [${t.id}${t.interact ? `, "${t.interact}"` : ''}] ${s.shots.reduce((n, x) => n + x.dur, 0).toFixed(0)} s`);
    for (const x of s.shots) if (x.line) console.log(`   ${x.line.who} ${x.line.ref ? `${x.line.ref[0]}.${x.line.ref[1]}` : '(ours)'}: ${x.line.text.replace(/\n/g, ' / ')}`);
    if (s.choice) console.log(`   ? ${s.choice.prompt} ${s.choice.options.map(o => `| ${o.text} => ${o.note}`).join(' ')}`);
    console.log(`   = ${s.teach.point}`);
  }
}
const lost = Object.keys(SCENES).filter(x => !seen.has(x)); if (!want.length && lost.length) console.log(`\nNever shown: ${lost.join(', ')}`);
