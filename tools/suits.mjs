/** node tools/suits.mjs [--want hawk,ember] [--port 54xx] [--out shots/suits] [--soft 0.32] [--wait 7]: the pictures of the armour page. Dante is stood in the Dark Wood in each suit, all but him is hidden, and the light is turned down so that his face keeps its shape, and he is drawn as the game draws him (<suit>-0.png), then with nothing done to the picture before black (-1) and before white (-2): what differs between those two is not him. tools/suits.py cuts them out. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph } from './lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, out = opt('out', 'shots/suits'); mkdirSync(out, { recursive: true });
let port = +opt('port', 5470); const wrong = [];
for (const suit of opt('want', 'hawk,strider,ember,florentine,hound,messenger,labyrinth,weaver,claws,tower,stars').split(',')) {
  process.env.INFERNO_ADDRESS = `&suit=${suit}&soft=${opt('soft', 0.32)}`; const { page: p, errors, load, close } = await openGame({ port: port++, width: 1920 });
  try { if (await load('gym')) {
    await p.evaluate(async () => {
      const g = window.__g, { LEVELS } = await import('/src/levels/index.ts'), T = await import('/tools/duel/hand.ts'); g.r.setAnimationLoop?.(null); g.paused = true; LEVELS.duel = { ...T.staged(LEVELS.wood), id: 'wood' }; await g.load('duel'); const s = g.sim; while (s.cutscene) s.endCutscene(); const hand = new T.Hand(s); g.ctl.read = () => hand.think(g.rail.yaw);
      document.querySelectorAll('body > :not(#view):not(script)').forEach(e => { if (!e.querySelector?.('#view')) e.style.visibility = 'hidden'; }); let clock = performance.now(); performance.now = () => clock; const draw = g.post.render.bind(g.post); g.post.render = () => {};
      window.__run = n => { for (let i = 0; i < n; i++) { clock += 1000 / 60; g.paused = false; g.frame(1 / 60 + 1e-7); g.paused = true; } };
      window.__cut = (bright, bare) => { const P = s.player, c = g.rail?.cam ?? g.cam ?? g.camera, sn = Math.sin(P.yaw), cs = Math.cos(P.yaw), at = q => new c.position.constructor(P.p.x + q[0] * cs + q[2] * sn, P.p.y + q[1], P.p.z - q[0] * sn + q[2] * cs); c.position.copy(at([-1.1, 1.3, -4.3])); c.up.set(0, 1, 0); c.lookAt(at([0, 1.03, 0])); c.fov = 26; c.updateProjectionMatrix(); c.updateMatrixWorld(true);
        const scene = g.stage.scene ?? g.scene; let him = null; scene.traverse(o => { if (o.name === 'body-hero') him = o; }); scene.traverse(o => { if (o.isLight) o.intensity *= o.dimmed ? 1 : +(new URLSearchParams(location.search).get('soft') ?? 0.32), o.dimmed = true; }); const mine = new Set(); him.traverse(o => mine.add(o)); scene.traverse(o => { if ((o.isMesh || o.isSprite || o.isPoints || o.isLine) && !mine.has(o)) o.visible = false; }); scene.fog = null; scene.fogNode = null; scene.backgroundNode = null; scene.background = new g.stage.sun.color.constructor(bright, bright, bright); bare ? g.r.render(scene, c) : draw(s, 0); return [mine.size, scene.children.length]; };
    });
    for (let n = 0; n < +opt('wait', 7); n++) await p.evaluate(() => window.__run(20));
    for (const b of [0, 1, 2]) { await p.evaluate(([q, bare]) => window.__cut(q, bare), [b === 2 ? 1 : 0, b > 0]); writeFileSync(`${out}/${suit}-${b}.png`, await photograph(p, 'png')); }
  } } catch (e) { errors.push(String(e.stack ?? e)); } wrong.push(...errors); await close();
}
if (wrong.length) { console.error('ERRORS\n' + [...new Set(wrong)].slice(0, 8).join('\n').slice(0, 3000)); process.exit(1); }
