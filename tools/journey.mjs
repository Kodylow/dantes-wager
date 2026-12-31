/** node tools/journey.mjs <folder of a build> [from]: the whole way in one page, as a player goes it. From the title through all twelve cantos, closing the page in the middle of each and going on from the save. Where a guardian has ground of his own, into it and out again, and the page is closed in there too, and once more behind it.
 *  The bot plays without the picture; menus, loading, saving and the way to the next canto are the game's own. Says what the page holds in memory on arrival in each.
 *  CONTINUOUS=1 keeps the same page all the way to the end, without the checkpoint reloads.
 *  INFERNO_BROWSER=chrome uses installed Chrome with the machine's GPU instead of software Chromium.
 *  A build packed with `--store` (tools/store.mjs) needs STORE=<folder that stands for the store, a file an id>; LOSE=0.3 loses that share of what is asked of it. */
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join } from 'node:path'; import { createRequire } from 'node:module'; import { once } from 'node:events';
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('playwright-core'); } })();
const [dir, from = 'wood', out = 'shots/journey'] = process.argv.slice(2), KIND = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.vtt': 'text/vtt' };
const server = createServer(async (q, r) => { try { const path = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (path.startsWith('/_blob/') && Math.random() < +(process.env.LOSE ?? 0)) throw 0; const f = path.startsWith('/_blob/') ? join(process.env.STORE, path.slice(7)) : join(dir, path.replace(/\/$/, '/index.html')); const b = await readFile(f); r.writeHead(200, { 'content-type': KIND[extname(f)] ?? 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0, '127.0.0.1');
await once(server, 'listening');
const url = `http://127.0.0.1:${server.address().port}/?open`, channel = process.env.INFERNO_BROWSER;
const browser = await chromium.launch(channel
  ? { channel, args: ['--enable-gpu', '--js-flags=--expose-gc'] }
  : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc'] });
const ctx = await browser.newContext({ viewport: channel ? { width: 1280, height: 720 } : { width: 640, height: 360 } }); let page, bad = 0;
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a), fail = (...a) => { bad++; say('FAIL', ...a); };
const open = async () => { page = await ctx.newPage(); page.setDefaultTimeout(400000); page.on('response', r => { if (r.status() >= 400 && !process.env.LOSE) fail('resource', r.status(), new URL(r.url()).pathname); }); page.on('pageerror', e => fail('error', e.message)); page.on('console', m => { if (m.type() === 'error' && !/WebGPU|GL Driver|GPU stall/.test(m.text()) && !(process.env.LOSE && /Failed to load resource/.test(m.text()))) fail('console', m.text().slice(0, 300), m.location().url); }); await page.goto(url); await page.waitForFunction(() => document.querySelector('#opening.failed') || window.__g && document.querySelector('.home.ready')); if (await page.locator('#opening.failed').count()) throw Error('The title failed to load'); await page.keyboard.press('Enter'); await page.waitForFunction(() => document.querySelector('.home.open .item')); };
const words = () => page.evaluate(() => [...document.querySelectorAll('.menu .item')].map(b => b.innerText.replace(/\s+/g, ' ').trim()));
const press = async t => { await page.evaluate(() => { __g.warms = false; }); await page.locator('.menu .item', { hasText: t }).first().click(); await page.waitForFunction(() => !__g.paused && !document.querySelector('.menu')); };
/** Between which points of the route he is: from the door he came in by, to the next one. */
const SPAN = `(g => { const s = g.sim, d = Object.entries(s.level.doors ?? {}); return [Math.max(0, ...d.filter(([k]) => s.fired.has(k)).map(([, x]) => x.i)), Math.min(s.level.route.length, ...d.filter(([k]) => !s.fired.has(k)).map(([, x]) => x.i))]; })(__g)`;
/** The bot goes to a share of the route, or to the end; in a guardian's ground, where the way is short and the fight long, to the first save that can be made.
 * What the game does on a checkpoint and at the end is done by the game. */
const go = async share => page.evaluate(([share, [from, to], own]) => {
  const g = __g, s = g.sim, stop = share > 1 ? Infinity : from + share * (to - from);
  const kept = () => own && share < 1 && JSON.parse(localStorage.getItem('inferno.save')).kept;
  g.ff(0);
  const b = g.bot;
  if (from && share < 1) b.at(from);
  window.__was = s;
  g.paused = true;
  let k = 0, retry = 0, saved = 0;
  const label = document.querySelector('.saved span');
  while (!s.done && (own && share < 1 || b.i < stop) && !kept() && k++ < 60 * 1800) {
    if (s.cutscene) s.endCutscene();
    let crossed = false;
    for (const e of s.step(b.think())) {
      if (e.t === 'checkpoint') crossed = true;
      if (e.t === 'checkpoint' || e.t === 'next') g.tell(e);
      else g.book.read(e, g.look);
    }
    if (!g.owed) continue;
    g.save();
    if (s.time <= 1 || s.done || !crossed && g.owed) continue;
    const stored = !g.retryOnly && !g.checkpoints.pending;
    if (stored) saved++; else retry++;
    if (label?.textContent !== (stored ? 'Your place is kept' : 'Retry point · this visit only'))
      throw new Error(`Wrong save notice in ${g.id} at ${s.time}, stored=${stored}, label=${label?.textContent}`);
  }
  g.paused = false;
  return { i: b.i, cp: b.cpI, of: to, done: s.done, at: s.checkpoint, id: g.id, retry, saved };
}, [share, await page.evaluate(SPAN), await page.evaluate(() => __g.id !== __g.circle)]);
const holds = () => page.evaluate(() => { globalThis.gc?.(); const m = __g.r.info.memory; return { heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6), textures: m.textures, geometries: m.geometries }; });
if (from !== 'wood') { const seed = await ctx.newPage(); await seed.route('**/*', r => r.fulfill({ contentType: 'text/html', body: '' })); await seed.goto(url); await seed.evaluate(l => localStorage.setItem('inferno.level', l), from); await seed.close(); }
await open(); say('title', JSON.stringify(await words()), await page.evaluate(() => [document.querySelector('meta[name=game-build]')?.content ?? 'unlabelled', __g.r.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL'])); await press(from === 'wood' ? 'Descend' : 'Continue').catch(e => fail(e.message));
const seen = new Set();
for (;;) {
  const id = await page.evaluate(() => __g.id), circle = await page.evaluate(() => __g.circle), own = await page.evaluate(() => __g.id !== __g.circle), from = (await page.evaluate(SPAN))[0], name = from ? `${id}-behind` : id; await page.waitForTimeout(3000); await page.screenshot({ path: `${out}-${name}.png` }); say(name, 'holds', JSON.stringify(await holds()));
  if (seen.has(name)) { fail('returned to', name, 'twice'); break; }
  seen.add(name);
  let early;
  if (process.env.CONTINUOUS === '1') {
    if (from) await page.evaluate(i => { __g.ff(0); __g.bot.at(i); }, from);
  } else {
    const half = await go(0.5); if (half.done) fail(id, 'was over at half way'); await page.evaluate(() => __g.save()); await page.close(); await open(); const w = await words(); if (!w[0].startsWith('Continue')) fail(id, 'title says', JSON.stringify(w));
    const back = await page.evaluate(() => ({ id: __g.id, resumed: __g.resumed, p: __g.sim.player.p, kept: JSON.parse(localStorage.getItem('inferno.save')).kept?.p })); if (back.id !== id || !back.resumed || !back.kept || Math.hypot(back.p.x - back.kept[0], back.p.z - back.kept[2]) > 1.5) fail(id, 'came back wrong', JSON.stringify({ half, back })); else say(id, `closed at ${half.i} of ${half.of} and taken up there`);
    await press('Continue'); await page.waitForTimeout(3000); await page.screenshot({ path: `${out}-${name}-again.png` });
    // The bot is made anew half way: it starts from the route point nearest to where he stands, which is the last checkpoint and may be some points back.
    await page.evaluate(([half, from]) => { __g.ff(0); const p = __g.sim.player.p, off = r => Math.hypot(r.p.x - p.x, r.p.y - p.y, r.p.z - p.z); let i = half; __g.sim.level.route.forEach((r, k) => { if (k >= from && k <= half && off(r) < off(__g.sim.level.route[i])) i = k; }); __g.bot.i = i; __g.bot.cpI = i; __g.bot.won = __g.sim.guardians.all.filter(x => x.won).length; }, [half.i, from]);
    early = half;
  }
  const end = await go(9);
  if (!end.done) { fail(id, 'did not end', JSON.stringify(end)); break; }
  const retry = end.retry + (early?.retry ?? 0), saved = end.saved + (early?.saved ?? 0);
  if (retry || saved) say(name, 'save notices', { saved, retry });
  if (name === 'malebolge' && !retry) fail('no temporary retry points in the chase');
  if (id === 'dis') {
    await page.waitForSelector('.menu.end.all');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${out}-end.png` });
    say('the end', JSON.stringify(await words()));
    await page.locator('.menu.end [data-key="Return to the title"]').click();
    await page.waitForSelector('.home.open .item');
    await page.waitForTimeout(1300);
    if (!await page.locator('.home [data-key="Descend again"]').count() || await page.locator('.home [data-key="Go on with the story"]').count())
      fail('ambiguous choice after the ending', JSON.stringify(await words()));
    await page.screenshot({ path: `${out}-returned.png` });
    if (channel && !await page.evaluate(() => {
      const nav = document.querySelector('.home > nav');
      const last = nav.querySelector('[data-key="Settings"]');
      return last && last.getBoundingClientRect().bottom <= nav.getBoundingClientRect().bottom + 1;
    })) fail('Settings is clipped on the 720p title screen');
    await page.close();
    await open();
    const after = await page.evaluate(() => {
      const prefs = JSON.parse(localStorage.getItem('inferno.ui'));
      const save = JSON.parse(localStorage.getItem('inferno.save'));
      return { finished: prefs?.finished, reached: prefs?.reached, start: save?.level, level: __g.id, lines: __g.book.written };
    });
    if (!after.finished || after.reached !== 11 || after.start !== 'wood' || after.level !== 'wood' || !after.lines)
      fail('completion did not survive a new visit', JSON.stringify(after));
    else say('completion survived a new visit', JSON.stringify(after));
    await page.locator('.home [data-key="Read the book"]').click();
    await page.waitForSelector('.menu.book');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${out}-book.png` });
    await page.keyboard.press('Escape');
    await page.waitForSelector('.home [data-key="Descend again"]');
    await press('Descend again');
    if (await page.evaluate(() => __g.id !== 'wood' || __g.sim.done || !__g.saves))
      fail('could not start a second descent');
    else say('opened the book and started a second descent');
    break;
  }
  await page.waitForFunction(() => __g.sim !== __was || document.querySelector('.menu.written'));
  if (await page.evaluate(() => __g.sim !== __was)) { if (await page.evaluate(() => !!document.querySelector('.menu.written'))) fail(id, 'was reckoned up before its end'); await page.waitForFunction(() => __g.sim !== __was && !__g.opening && !document.querySelector('.menu')); say(name, 'leads into', await page.evaluate(() => `${__g.id}, reached ${__g.circle}`)); if (own && await page.evaluate(was => __g.id === was, circle) && !(await page.evaluate(SPAN))[0]) { fail(id, 'led back to the beginning of', circle); break; } continue; }
  await page.waitForFunction(() => document.querySelector('.menu.written')); await page.waitForTimeout(800); await page.screenshot({ path: `${out}-${id}-written.png` }); say(id, 'wrote', await page.evaluate(() => `${__g.book.lines(__g.circle)} lines, ${__g.book.written} in all`)); await page.keyboard.press('Enter');
  await page.evaluate(() => { __g.warms = false; }); await page.waitForFunction(was => __g.id !== was && !__g.opening, id);
}
if (from === 'wood') {
  const route = 'wood gate arena-charon limbo lust gluttony arena-worm gluttony-behind avarice styx heresy violence malebolge cocytus dis';
  if ([...seen].join(' ') !== route) fail('unexpected route', [...seen].join(' '));
}
say(bad ? `${bad} things wrong` : from === 'wood' ? 'all twelve in one go' : `finished from ${from}`);
await browser.close(); server.close(); process.exit(bad ? 1 : 0);
