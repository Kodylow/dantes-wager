/** node tools/gpu/variants.mjs <level> [--points 8] : plays the route and says when shaders are built after loading, and which lights came or went just then. Works in software. */
import { LEVELS } from '../../src/levels/index.ts'; import { whole, levelsFrom, flag } from '../lab/args.ts'; import { openGame, playTo } from '../lab/page.mjs';
const [id] = levelsFrom(process.argv[2]), most = whole('points', 8), n = LEVELS[id].route.length, g = await openGame({ port: whole('port', 5600), width: 160, warm: true });
await g.page.addInitScript(() => { const o = WebGL2RenderingContext.prototype.linkProgram; window.__links = 0; WebGL2RenderingContext.prototype.linkProgram = function (p) { window.__links++; return o.call(this, p); }; });
if (!await g.load(id)) { console.error(g.errors); process.exit(1); }
await g.page.evaluate(() => {
  const g = window.__g, b = g.r.backend, make = b.createRenderPipeline, path = o => { const l = []; for (; o; o = o.parent) l.push(o.name || o.type); return l.reverse().slice(1).join('/'); }; window.__path = path; window.__made = [];
  b.createRenderPipeline = function (o, ...a) { window.__made.push(`${path(o.object)} [${o.material.name || o.material.type}]`); return make.call(this, o, ...a); };
});
const step = async () => {
  const key = l => l.map(x => x.split(' ')[0]).join(), g = window.__g, s = g.sim, out = []; let was = null, links = window.__links; g.paused = false; g.r.setPixelRatio(0.25);
  for (let k = 0; k < 12; k++) {
    while (s.cutscene) s.endCutscene(); g.frame(1 / 10); const on = []; g.stage.scene.traverseVisible(o => { if (o.isLight) on.push(`${o.id} ${window.__path(o)} (${o.intensity.toFixed(1)})`); }); on.sort();
    if (window.__links !== links || was && key(was) !== key(on)) out.push({ frame: k, built: window.__links - links, lights: on.length, came: was ? on.filter(x => !was.some(y => y.split(' ')[0] === x.split(' ')[0])) : [], went: was ? was.filter(x => !on.some(y => y.split(' ')[0] === x.split(' ')[0])) : [], made: window.__made.splice(0) }); window.__made.length = 0; links = window.__links; was = on;
  } return { out, lights: was };
};
for (let k = 0; k < most; k++) { const i = Math.round(k * (n - 1) / Math.max(1, most - 1)); if (!(await g.page.evaluate(playTo, [i, false])).ok) break; const r = await g.page.evaluate(step); console.log(`${id} ${i}: ${r.lights.length} lights; ${r.out.map(o => `\n  frame ${o.frame}: ${o.built} shaders, ${o.lights} lights${o.came.map(x => `\n    + ${x}`).join('')}${o.went.map(x => `\n    - ${x}`).join('')}${[...new Set(o.made)].slice(0, 30).map(x => `\n    shader for ${x}`).join('')}`).join('')}`); }
for (const e of new Set(g.errors)) console.log(`  ! ${e}`); await g.close();
