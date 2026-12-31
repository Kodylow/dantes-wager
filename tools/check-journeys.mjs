/** INFERNO_BROWSER=chrome node tools/check-journeys.mjs dist
 * Use a temporary browser profile and the same menu actions as a player. */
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
  page.on('pageerror', e => { errors.push(e.message); console.error(e); });
  await page.addInitScript(() => {
    if (localStorage.getItem('inferno.journeys')) return;
    localStorage.setItem('inferno.ui', JSON.stringify({ reached: 5 }));
    localStorage.setItem('inferno.save', JSON.stringify({ level: 'limbo', kept: null }));
  });
  const item = key => page.locator('[data-key="' + key + '"]');
  const click = key => item(key).click();
  const read = key => page.evaluate(k => JSON.parse(localStorage.getItem('inferno.' + k)), key);
  const enter = async () => {
    await page.waitForSelector('.home.ready');
    await page.keyboard.press('Enter');
    await click('Journeys');
    await page.waitForSelector('.journeys');
    assert.equal(await item('j1').locator('.reach').innerText(), '6 / 12 open');
  };
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/');
  await enter();
  await click('j1m');
  await click('j1n');
  await page.locator('.journeys textarea').fill('The quiet road');
  await click('j1s');
  assert.equal(await item('j1').locator('.title').innerText(), 'The quiet road');
  await click('j1d');
  assert.equal(await item('j2').locator('.title').innerText(), 'Copy of The quiet road');
  const branch = await read('journey.j2');
  assert.equal(branch.reach.reached, 5);
  assert.deepEqual(JSON.parse(branch.keys['inferno.save']), await read('save'));
  await click('j2m');
  await click('j2p');
  assert.equal(await item('j2x').count(), 0);
  await page.reload();
  await enter();
  assert.equal(await item('j1').locator('.title').innerText(), 'The quiet road');
  assert.equal(await item('j2').locator('.protected').innerText(), 'Protected');
  await click('j2m');
  assert.equal(await item('j2x').count(), 0);
  await click('j2p');
  const original = await read('save');
  await click('j2x');
  assert.deepEqual(await read('journey.j2'), branch);
  await click('j2x');
  assert.equal(await read('journey.j2'), null);
  await click('Undo erase');
  assert.deepEqual(await read('journey.j2'), branch);
  assert.equal((await read('journeys')).now, 'j1');
  assert.deepEqual(await read('save'), original);
  assert.deepEqual(errors, []);
  console.log('Journey previews, naming, copying, protection after reload and undo passed');
} finally {
  await browser?.close();
  await server.close();
}
