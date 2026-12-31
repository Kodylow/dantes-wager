/** INFERNO_BROWSER=chrome node tools/check-wager.mjs dist
 * Use an isolated browser profile and real menu actions. Exercise a loss,
 * retry, clean win, and return to the original Journey. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { preview } from 'vite';
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('playwright-core'); } })();
const server = await preview({ configFile: false, build: { outDir: resolve(process.argv[2] ?? 'dist') },
  preview: { host: '127.0.0.1', port: 0, open: false, cors: false } });
let browser;
try {
  browser = await chromium.launch({ channel: process.env.INFERNO_BROWSER, args: ['--enable-gpu'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(180000);
  const errors = [];
  page.on('pageerror', e => { console.error(e); errors.push(e.message); });
  await page.addInitScript(() => {
    localStorage.setItem('inferno.ui', JSON.stringify({ reached: 11, finished: true }));
    localStorage.setItem('inferno.save', JSON.stringify({ level: 'limbo', kept: null }));
  });
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/?open');
  await page.waitForSelector('.home.ready');
  await page.keyboard.press('Enter');
  const click = label => page.locator('[data-key="' + label + '"]').click();
  await click('Choose a canto');
  await page.evaluate(() => { window.__g.warms = false; });
  await click('Guardian trials');
  await page.waitForTimeout(400); await page.screenshot({ path: 'shots/trials.png' });
  await click('The broken oar');
  const ready = () => page.waitForFunction(() => window.__g.id === 'arena-charon' && !window.__g.opening && !window.__g.paused);
  await ready();
  const story = () => page.evaluate(() => ['save', 'book', 'rivals', 'choices', 'known'].map(k => localStorage.getItem('inferno.' + k)));
  const before = await story();
  assert.equal(JSON.parse(before[0]).level, 'limbo');
  console.log('On the keel, Journey still in Limbo');
  await page.waitForSelector('.menu.wager');
  assert.match(await page.locator('.menu.wager').innerText(), /wounded/i);
  assert.deepEqual(await story(), before);
  await click('Retry the wager');
  await ready();
  await page.evaluate(() => {
    const g = window.__g;
    g.ff(0);
    const think = g.bot.think.bind(g.bot);
    g.bot.think = () => {
      const input = think(), a = g.sim.guardians.all[0].act;
      if (a?.kind === 'rake') input.jump = a.t > 1.06;
      return input;
    };
  });
  await page.waitForSelector('.menu.wager');
  console.log(await page.locator('.menu.wager').innerText());
  await page.screenshot({ path: 'shots/wager.png' });
  assert.match(await page.locator('.menu.wager').innerText(), /wager won/i);
  assert.deepEqual(await story(), before);
  await click('Return to the story');
  await page.waitForSelector('.home.open');
  assert.equal(await page.evaluate(() => window.__g.id), 'limbo');
  assert.deepEqual(await story(), before);
  await click('Choose a canto');
  await click('Guardian trials');
  await click('The four trials');
  for (const phase of ['keel', 'field', 'throat', 'chain']) {
    await page.waitForFunction(phase => {
      const g = window.__g;
      return !g.opening && !g.paused && g.sim.guardians.all[0]?.phase === phase;
    }, phase);
    await page.evaluate(() => {
      const g = window.__g;
      g.ff(0);
      for (let tick = 0; g.onStep && tick < 6000; tick++) {
        const input = g.bot.think(), act = g.sim.guardians.all[0].act;
        if (act?.kind === 'rake') input.jump = act.t > 1.06;
        g.sim.step(input);
        g.onStep(g.sim);
      }
      if (g.onStep) throw new Error('Trial stalled');
    });
    assert.deepEqual(await story(), before);
    console.log(phase, 'complete');
  }
  await page.waitForSelector('.menu.wager');
  assert.match(await page.locator('.menu.wager').innerText(), /wager won/i);
  assert(await page.evaluate(() => ['keel', 'field', 'throat', 'chain', 'crossing'].every(id =>
    Number(localStorage.getItem('inferno.' + id + '.best')) > 0)));
  await click('Return to the story');
  await page.waitForSelector('.home.open');
  for (const [label, id] of [['Charon', 'arena-charon'], ['Cerberus', 'arena-worm'],
    ['Minos', 'arena-minos'], ['The Minotaur', 'arena-asterion'], ['Geryon', 'arena-geryon'],
    ['Cacus', 'arena-cacus'], ['Nimrod', 'arena-nimrod'], ['Lucifer', 'arena-emperor']]) {
    await click('Choose a canto');
    await click('Guardian trials');
    assert.match(await page.locator('.menu.rematch').innerText(), /Best/i);
    await click(label);
    await page.waitForFunction(id => window.__g.id === id && !window.__g.opening && !window.__g.paused, id);
    assert.equal(await page.evaluate(() => window.__g.saves), false);
    await page.waitForTimeout(350);
    await page.keyboard.press('p');
    await page.waitForSelector('.menu.pause');
    await click('Return to the story');
    await page.waitForSelector('.home.open');
    assert.equal(await page.evaluate(() => window.__g.id), 'limbo');
    assert.deepEqual(await story(), before);
    console.log(label, 'practice and return preserved the Journey');
  }
  assert.deepEqual(errors, []);
  console.log('Story and Book preserved after loss, retry, win and return');
} finally {
  await browser?.close();
  await server.close();
}
