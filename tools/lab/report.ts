/** node tools/lab/report.ts [level,level|all] [--in shots/lab]
 *  Reads runs-*.json, drill-*.json and pictures-*.json and writes report.md, problems.json and a self-contained index.html beside them.
 *  Exits 1 when anything is broken or when a level asked for has no results: missing evidence is not a pass. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { LEVELS } from '../../src/levels/index.ts';
import type { Level } from '../../src/sim/types.ts';
import { ABOUT, KINDS } from './players.ts';
import type { Run } from './observe.ts';
import { BUDGET, NEED, problems, spots, standIn, type Pictures, type Problem } from './problems.ts';
import { flag, levelsFrom } from './args.ts';
import { clock, facts, pace, type Pace } from './pace.ts';

const ids = levelsFrom(process.argv[2]?.startsWith('--') ? 'all' : process.argv[2]), dir = flag('in', 'shots/lab');
const read = <X>(f: string): X | undefined => existsSync(`${dir}/${f}`) ? JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) : undefined;
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const median = (a: number[]) => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0;
const card = (runs: Run[], k: string) => { const r = runs.filter(x => x.kind === k), ok = r.filter(x => x.ok); return { n: r.length, ok: ok.length, time: median(ok.map(x => x.time)), deaths: r.length ? r.reduce((a, x) => a + x.deaths.length, 0) / r.length : 0 }; };

/** Seen from above, north (-Z) up: paler stone is higher. */
function map(l: Level, runs: Run[]): string {
  const xs = l.route.map(w => w.p.x).concat(l.spawn.x), zs = l.route.map(w => w.p.z).concat(l.spawn.z), pad = 22, x0 = Math.min(...xs) - pad, z0 = Math.min(...zs) - pad, w = Math.max(...xs) + pad - x0, h = Math.max(...zs) + pad - z0, u = Math.max(w, h) / 100;
  const tops = l.solids.map(s => s.c.y + s.h.y), lo = Math.min(...tops), hi = Math.max(...tops);
  const f = (n: number) => n.toFixed(2), stone = [...l.solids].sort((a, b) => a.c.y + a.h.y - b.c.y - b.h.y).map(s => `<rect x="${f(-s.h.x)}" y="${f(-s.h.z)}" width="${f(s.h.x * 2)}" height="${f(s.h.z * 2)}" transform="translate(${f(s.c.x)} ${f(s.c.z)}) rotate(${f(-s.yaw * 180 / Math.PI)})" fill="hsl(25 8% ${f(18 + 42 * (hi > lo ? (s.c.y + s.h.y - lo) / (hi - lo) : 0.5))}%)"/>`);
  const dots = (pick: Parameters<typeof spots>[1], c: string) => spots(runs, pick, 2).map(s => `<circle cx="${f(s.p.x)}" cy="${f(s.p.z)}" r="${f(u * (0.7 + Math.sqrt(s.runs) * 0.35))}" class="${c}"><title>${esc(`${s.n} at ${s.p.x}, ${s.p.y}, ${s.p.z}: ${s.whys.join(', ')}`)}</title></circle>`).join('');
  return `<svg viewBox="${f(x0)} ${f(z0)} ${f(w)} ${f(h)}" role="img" aria-label="Map of ${esc(l.title)}">${stone.join('')}<polyline points="${[l.spawn, ...l.route.map(r => r.p)].map(p => `${f(p.x)},${f(p.z)}`).join(' ')}" fill="none" stroke="#e8c27a" stroke-width="${f(u * 0.4)}" stroke-dasharray="${f(u)}"/>${dots(r => r.stalls, 'stall')}${dots(r => r.deaths, 'death')}${dots(r => r.ok ? [] : [{ p: r.end, time: r.time, point: r.reached, why: `${r.kind} ${r.why}` }], 'end')}</svg>`;
}
/** How the level is paced: what a builder needs in order to lengthen it without padding. */
const pacing = (p: Pace) => `<details open><summary>Pacing</summary><ul>${facts(p).map(f => `<li class="fact">${esc(f)}</li>`).join('')}</ul><div class="scroll"><table><tr><th>Objective on screen<th>Expert<th>Novice<th>Novice deaths a run</tr>${p.beats.map(b => `<tr><td>${esc(b.name)}<td>${clock(b.secs.expert)}<td>${clock(b.secs.novice)}<td>${b.deaths.novice.toFixed(1)}</tr>`).join('')}</table></div></details>`;
const paced: string[] = [], all: Problem[] = [], rows: string[] = [], cards: string[] = [], bits: string[] = [];
for (const id of ids) {
  const l = LEVELS[id], runs = read<Run[]>(`runs-${id}.json`) ?? [], pics = read<Pictures>(`pictures-${id}.json`), mine: Problem[] = [];
  const drill = read<Run>(`drill-${id}.json`);
  for (const k of KINDS) { const n = runs.filter(r => r.kind === k).length; if (n < NEED[k]) mine.push({ level: id, severity: 'broken', text: `only ${n} ${k} runs were recorded, and ${NEED[k]} are needed to prove a level` }); }
  if (!drill) mine.push({ level: id, severity: 'broken', text: 'the checkpoints were not tested' });
  if (!pics) mine.push({ level: id, severity: 'broken', text: 'no pictures were recorded, so draw calls are unknown' });
  mine.push(...problems(l, runs, pics, drill)); all.push(...mine);
  const worst = pics ? Math.max(0, ...pics.views.map(v => v.calls)) : null, broken = mine.some(p => p.severity === 'broken'), stub = standIn(l), tempo = stub || !runs.some(r => r.kind === 'expert' && r.ok) ? null : pace(l, runs);
  if (tempo) paced.push(`| ${id} | ${clock(tempo.time.expert)} | ${clock(tempo.time.novice)} | ${clock(tempo.scenes.secs)} | ${tempo.beats.length} | ${tempo.quiet.expert ? `${Math.round(tempo.quiet.expert.secs)} s` : '?'} | ${tempo.fights} | ${tempo.climbs} | ${tempo.leaps} | ${tempo.scenes.seen} | ${tempo.secrets.length} |`);
  rows.push(`| ${broken ? '❌' : stub ? '⬜ not built:' : mine.length ? '⚠️' : '✅'} ${id} | ${KINDS.map(k => { const c = card(runs, k); return `${c.ok}/${c.n}`; }).join(' | ')} | ${clock(card(runs, 'expert').time)} | ${runs.reduce((a, r) => a + r.deaths.length, 0)} | ${worst ?? '?'} |`);
  bits.push(`<a href="#${id}" class="${broken ? 'bad' : stub ? 'stub' : mine.length ? 'look' : 'ok'}">${esc(id)}</a>`);
  const sheet = pics?.sheet && existsSync(`${dir}/${pics.sheet}`) ? readFileSync(`${dir}/${pics.sheet}`).toString('base64') : null;
  cards.push(`<section id="${id}"><h2>${esc(l.title)} <small>${esc(id)}${stub ? ', not built yet' : ''}</small></h2>${stub ? `<p>This level is still a stand-in with ${l.route.length} route points. Finishing it proves nothing.</p>` : ''}<div class="two"><div><div class="scroll"><table><tr><th>Player<th>Finished<th>Median time<th>Deaths a run</tr>${KINDS.map(k => { const c = card(runs, k); return `<tr><td title="${esc(ABOUT[k])}">${k}<td class="${c.ok < c.n || !c.n ? 'bad' : ''}">${c.ok} of ${c.n}<td>${c.ok ? clock(c.time) : 'none'}<td>${c.deaths.toFixed(1)}</tr>`; }).join('')}</table></div><p>${pics ? `${worst} draw calls in the heaviest of ${pics.views.length} views; the budget is ${BUDGET.calls}.` : 'No pictures.'}</p>${mine.length ? `<ul>${mine.map(p => `<li class="${p.severity}">${esc(p.text)}${p.repro ? `<code>${esc(p.repro)}</code>` : ''}</li>`).join('')}</ul>` : stub ? '' : '<p>No problems found.</p>'}</div>${map(l, runs)}</div>${tempo ? pacing(tempo) : ''}${sheet ? `<img src="data:image/jpeg;base64,${sheet}" alt="Pictures along the route of ${esc(l.title)}">` : ''}</section>`);
}
const broken = all.filter(p => p.severity === 'broken'), list = (ps: Problem[]) => ps.map(p => `- **${p.level}**: ${p.text.replace(/[<>|\r\n]/g, ' ')}${p.repro ? `\n  \`${p.repro}\`` : ''}`).join('\n');
const stubs = ids.filter(i => standIn(LEVELS[i])).length, looks = all.length - broken.length;
const verdict = [broken.length ? `${broken.length} broken` : 'nothing broken', looks && `${looks} to look at`, stubs && `${stubs} of ${ids.length} levels not built yet`].filter(Boolean).join(', ').replace(/^n/, 'N');
const md = `# Playtest lab: ${verdict}\n\n| Level | ${KINDS.join(' | ')} | Expert time | Deaths | Most draw calls |\n|---|${KINDS.map(() => '---|').join('')}---|---|---|\n${rows.join('\n')}\n${broken.length ? `\n## Broken\n${list(broken)}\n` : ''}${all.length > broken.length ? `\n## To look at\n${list(all.filter(p => p.severity === 'look'))}\n` : ''}${paced.length ? `\n## Pacing\n| Level | Expert | Novice | Scenes add | Beats | Longest with nothing new | Fights | Climbs | Leaps | Scenes | Scenes off the route |\n|---|---|---|---|---|---|---|---|---|---|---|\n${paced.join('\n')}\n\nEach beat, and where the quiet stretch is, are on the page and in \`node tools/lab/pace.ts <level>\`.\n` : ''}\nThe lab shows whether a level can be finished and where players come to grief. It cannot say whether it is fun.\n`;
writeFileSync(`${dir}/report.md`, md); writeFileSync(`${dir}/problems.json`, JSON.stringify(all, null, 1));
writeFileSync(`${dir}/index.html`, `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Inferno playtest lab</title><style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0 auto;padding:24px 16px 80px;max-width:1240px;background:#121011;color:#e6dfd8;font:16px/1.5 system-ui,sans-serif}h1,h2{font-family:Georgia,serif;font-weight:400;line-height:1.2}h1{font-size:34px;margin:0 0 4px}h2{font-size:26px;margin:0 0 14px}small{color:#a0958b;font:14px system-ui}
nav{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0}nav a{padding:6px 12px;border-radius:4px;background:#221e1f;color:inherit;text-decoration:none;border-bottom:3px solid #7fa36b}nav a.look{border-color:#d9a441}nav a.stub{border-color:#5a5253}nav a.bad{border-color:#e2573b}
section{padding:30px 0;border-top:1px solid #352f30}.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px}@media(max-width:800px){.two{grid-template-columns:minmax(0,1fr)}}.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{text-align:left;padding:6px 14px 6px 0;border-bottom:1px solid #2a2526}th{font-weight:500;color:#a0958b}td.bad{color:#ff8a6e}
ul{padding:0;list-style:none}li{margin:0 0 12px;padding-left:16px;text-indent:-16px}li::before{content:'● ';color:#d9a441}li.broken::before{color:#e2573b}li.fact::before{color:#7fa36b}details{margin-top:22px}summary{cursor:pointer;font:20px Georgia,serif;margin-bottom:10px}code{display:block;text-indent:0;font-size:13px;color:#a0958b;overflow-wrap:anywhere}svg{width:100%;max-height:560px;background:#0b0a0a;border-radius:4px}img{width:100%;margin-top:22px;border-radius:4px}
.death{fill:#e2573bcc}.stall{fill:#d9a441aa}.end{fill:none;stroke:#fff;stroke-width:.5}.key i{display:inline-block;width:11px;height:11px;border-radius:50%;margin:0 5px 0 14px}</style>
<h1>${esc(verdict)}</h1><p>${KINDS.map(k => `<b>${k}</b> ${esc(ABOUT[k])}`).join('. ')}.</p><p class="key">On the maps, higher stone is paler and the dashed line is the route.<i style="background:#e2573b"></i>death<i style="background:#d9a441"></i>over 5 s without progress<i style="border:2px solid #fff"></i>run ended unfinished</p><nav>${bits.join('')}</nav>${cards.join('')}</html>`);
console.log(md); process.exit(broken.length ? 1 : 0);
