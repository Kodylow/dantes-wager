/** A player on a fresh origin. No developer controls, preloaded saves or bot.
 *  INFERNO_BROWSER=chrome node tools/check-friends.mjs dist [folder for pictures]
 *  INFERNO_SLOW=1 also tests an early key press on a 20 Mbps first visit.
 *  Requires Playwright or playwright-core and a local browser. */
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { preview } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('playwright-core'); } })();
const [dir = 'dist', shots = 'shots/playtest'] = process.argv.slice(2);
await mkdir(shots, { recursive: true });
const server = await preview({
  configFile: false, base: '/playtest/', build: { outDir: resolve(dir) }, logLevel: 'error',
  preview: { host: '127.0.0.1', port: 0, open: false, cors: false },
});
const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/playtest/';
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const channel = process.env.INFERNO_BROWSER;
const slow = process.env.INFERNO_SLOW === '1';
let browser, page;
const shot = name => page.screenshot({ path: join(shots, name + '.png'), timeout: 45000 });
const item = key => page.locator('.menu [data-key="' + key + '"]');
const press = key => page.keyboard.press(key);
const failures = [], requests = [];
async function start(context, path = '', throttle = false) {
  page = await context.newPage();
  page.setDefaultTimeout(60000);
  if (throttle) {
    const network = await context.newCDPSession(page);
    await network.send('Network.enable');
    await network.send('Network.emulateNetworkConditions', {
      offline: false, latency: 70, downloadThroughput: 2_500_000, uploadThroughput: 500_000,
    });
  }
  page.on('pageerror', e => { failures.push(e.message); say('Page error', e.message.slice(0, 200)); });
  page.on('console', m => { if (m.text().startsWith('No voice for')) failures.push(m.text().slice(0, 200)); });
  page.on('response', r => { if (r.status() >= 400) failures.push(r.status() + ' ' + r.url()); });
  page.on('request', r => {
    if (!/^https?:/.test(r.url())) return;
    requests.push(r.url());
    if (!r.url().startsWith(url) || !['GET', 'HEAD'].includes(r.method())) failures.push(r.method() + ' ' + r.url());
  });
  await page.goto(url + path, { waitUntil: 'domcontentloaded', timeout: 120000 });
  if (throttle) {
    await page.waitForSelector('.home.shut');
    say('Title visible at', await page.evaluate(() => Math.round(performance.now())), 'ms');
    await press('Enter');
    await page.waitForSelector('.home .got[aria-valuenow]');
    assert.match(await page.locator('.home-tip').textContent(), /open automatically/);
    await shot('loading');
  }
  await page.waitForSelector('.home.ready, #opening.failed', { timeout: 300000 });
  if (throttle) {
    assert(!requests.some(r => r.includes('/home/reel.mp4')), 'Movie competed with a slow first download');
    assert.equal(await page.locator('.reel video').getAttribute('src'), null);
  }
  assert.equal(await page.locator('#opening.failed').count(), 0, 'Startup failed');
  assert.equal(await page.evaluate(() => !!window.__g || !!window.__ui), false, 'Unexpected developer mode');
  assert(await page.locator('#opening').isHidden());
  const id = await page.locator('meta[name="game-build"]').getAttribute('content');
  assert.match(id, /^friends-\d+T\d+Z$/);
  say('Ready', id, path || 'default');
  return id;
}
async function menu(first) {
  await press('Enter');
  await page.waitForSelector('.home.open .item');
  await page.waitForTimeout(500); // The press that opened it cannot choose the first entry.
  assert.equal(await page.locator('.home [data-first]').getAttribute('data-key'), first);
  assert.equal(await item('Choose a canto').count(), 0, 'Fresh menu should gate later cantos');
}
async function descend(first) {
  await item(first).click();
  await page.waitForSelector('.menu', { state: 'detached' });
  await page.waitForTimeout(1500);
}
async function note(words) {
  await press('b');
  await page.locator('.note textarea').waitFor();
  assert(await page.locator('.note-local').isVisible());
  await page.locator('.note textarea').fill(words);
  await shot(words);
  await press('Enter');
  await page.waitForSelector('.note', { state: 'detached' });
  await page.waitForFunction(() => document.querySelector('.noted')?.textContent.includes('kept in this browser'));
}
async function download(link) {
  const [d] = await Promise.all([page.waitForEvent('download'), link.click()]);
  const buffer = await readFile(await d.path());
  return { data: JSON.parse(buffer.toString('utf8')), file: { name: d.suggestedFilename(), mimeType: 'application/json', buffer } };
}

try {
  browser = await chromium.launch({
    channel, timeout: 150000, args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling',
      ...channel ? ['--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']],
  });
  const viewport = { width: 1280, height: 720 };
  const context = await browser.newContext({ viewport, reducedMotion: 'no-preference' });
  const build = await start(context, '', slow);
  const firstVisit = await page.evaluate(() => {
    const entries = performance.getEntriesByType('resource');
    return { ms: Math.round(performance.now()), files: entries.length,
      bytes: entries.reduce((n, r) => n + r.transferSize, 0) };
  });
  say('Cold title on loopback', firstVisit);
  if (slow) {
    await page.waitForSelector('.home.open .item');
    await page.waitForTimeout(500);
    assert.equal(await page.locator('.home [data-first]').getAttribute('data-key'), 'Descend');
    assert.equal(await item('Choose a canto').count(), 0);
  } else {
    await shot('title');
    await menu('Descend');
  }
  await shot('menu');
  await descend('Descend');
  await page.waitForSelector('#ui.scene');
  await shot('intro');
  assert(requests.some(r => /\/voices\/1\.bin$/.test(r)), 'Missing first canto voice pack');
  await page.keyboard.down('Enter');
  await page.waitForSelector('#ui:not(.scene)');
  await page.keyboard.up('Enter');
  await page.waitForTimeout(1300);
  await shot('playing');
  await note('Standing');
  await page.keyboard.down('w');
  await page.waitForTimeout(1700);
  await page.keyboard.up('w');
  await note('Walked');
  await press('m');
  await page.waitForSelector('.menu.map');
  await shot('map');
  await item('Higher').click();
  assert.match(await page.locator('.menu.map .where').innerText(), /6 metres above/i);
  await item('My floor').click();
  assert.match(await page.locator('.menu.map .where').innerText(), /floor you stand on/i);
  await page.waitForTimeout(400);
  await press('m');
  await page.waitForSelector('.menu', { state: 'detached' });
  await press('p');
  await page.waitForSelector('.menu.pause');
  await page.waitForTimeout(420);
  await shot('paused');
  await item('Field notes').click();
  await page.waitForSelector('.menu.field');
  await page.waitForTimeout(420);
  await shot('field-notes');
  assert.equal(await page.locator('.field-counts dd').count(), 6);
  await item('Show the way').click();
  // The guide itself is a zero-size positioning anchor. Its SVG is the visible star.
  await page.waitForSelector('.guide.on svg');
  await page.waitForFunction(() => Number(document.querySelector('.guide').style.opacity) > 0.5);
  await press('p');
  await page.waitForSelector('.menu.pause');
  await page.waitForTimeout(420);
  assert(await page.evaluate(() => {
    const note = document.querySelector('.noted.on');
    return !note || note.getBoundingClientRect().top >= document.querySelector('.tabs').getBoundingClientRect().bottom;
  }), 'Feedback must leave the tabs visible');
  const progress = () => page.evaluate(() => JSON.parse(localStorage.getItem('inferno.save')));
  const kept = await progress();
  assert.equal(kept?.level, 'wood');
  assert(kept.kept, 'Missing first checkpoint');
  say('Skipped the opening, made notes, walked, opened the map and paused');
  await page.close();
  assert.equal(await start(context), build);
  await menu('Continue');
  await shot('resume');
  await descend('Continue');
  await press('p');
  await page.waitForSelector('.menu.pause');
  const { data: report } = await download(item('Save my notes to a file'));
  assert.equal(report.inferno, 'notes');
  assert.deepEqual(report.notes.map(n => n.words), ['Standing', 'Walked']);
  for (const n of report.notes) {
    assert.equal(n.build, build);
    assert.equal(n.moment.level, 'wood');
    assert(n.pictures.now && n.pictures.before, 'Missing in-game captures');
  }
  const [a, b] = report.notes.map(n => n.moment.dante.p);
  const distance = Math.hypot(a[0] - b[0], a[2] - b[2]);
  assert(distance > 0.5, 'W should move the player');
  say('Restored progress and both notes with pictures, walked', distance.toFixed(1), 'm');
  await item('tab-saves').click();
  await page.waitForSelector('.journeys');
  await shot('journeys');
  const backup = await download(page.locator('.journeys [aria-label$="to a file"]').first());
  assert.equal(backup.data.format, 'dantes-wager-journey');
  const saved = JSON.parse(backup.data.keys['inferno.save']);
  assert.deepEqual(saved.kept.p, kept.kept.p);
  await context.close();

  const second = await browser.newContext({ viewport, reducedMotion: 'reduce' });
  const before = requests.length;
  assert.equal(await start(second, '?test&level=dis&gl'), build);
  assert.equal(await page.locator('.reel video').getAttribute('src'), null);
  await menu('Descend');
  await shot('reduced');
  assert(!requests.slice(before).some(r => r.includes('/home/reel.mp4')), 'Still title fetched the film');
  await item('Watch the trailer').click();
  await page.waitForSelector('.home.showing');
  await page.waitForFunction(() => [...document.querySelectorAll('video')].some(v => v.currentTime > 0.1));
  await press('Escape');
  await page.waitForSelector('.home:not(.showing)');
  say('Dismissed the trailer');
  await item('Journeys').click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), item('Bring one in from a file').click()]);
  await chooser.setFiles(backup.file);
  await page.waitForSelector('.journey:not(.here):not(.new)');
  await page.waitForTimeout(500);
  await shot('imported');
  await page.locator('.journey:not(.here):not(.new)').click();
  await page.waitForSelector('.menu', { state: 'detached' });
  await page.waitForSelector('.curtain.on', { state: 'hidden', timeout: 210000 });
  assert.deepEqual(await progress(), saved);
  await shot('restored');
  say('WebGL, still title, manual trailer and save import in another browser profile');
  await second.close();

  const broken = await browser.newPage({ viewport });
  page = broken;
  await page.route('**/assets/index-*.js', r => r.abort());
  await page.goto(url);
  await page.waitForSelector('#opening.failed');
  await shot('recovery');
  await page.unroute('**/assets/index-*.js');
  // In this disposable profile the first play session cannot store a single
  // key. The backup must use the live checkpoint, with no old save to read.
  await page.addInitScript(() => {
    const put = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage && key.startsWith('inferno.')) throw new DOMException('Full', 'QuotaExceededError');
      return put.call(this, key, value);
    };
    window.makeRoom = () => { Storage.prototype.setItem = put; };
  });
  await page.click('#retry-opening');
  await page.waitForSelector('.home.ready', { timeout: 300000 });
  say('Recovered from a missing entry script');
  await page.waitForSelector('.save-warning:not([hidden])');
  await menu('Descend');
  await descend('Descend');
  await page.waitForSelector('#ui.scene');
  await page.keyboard.down('Enter');
  await page.waitForSelector('#ui:not(.scene)');
  await page.keyboard.up('Enter');
  await page.waitForTimeout(1900);
  await press('p');
  await page.waitForSelector('.menu.pause');
  await item('tab-saves').click();
  await page.waitForSelector('.journeys');
  await page.waitForTimeout(450);
  await shot('quota');
  assert.notEqual(await page.locator('.saved span').textContent(), 'Your place is kept');
  assert(await page.evaluate(() => {
    const box = document.querySelector('.save-warning').getBoundingClientRect();
    const items = [...document.querySelectorAll('.menu.saves .foot .item')];
    return items.length >= 2 && items.every(item => {
      const r = item.getBoundingClientRect();
      return r.right < box.left || r.bottom < box.top || r.top > box.bottom;
    });
  }), 'Storage warning must leave the Journeys controls visible');
  const rescue = await download(page.locator('.journeys [aria-label$="to a file"]').first());
  const checkpoint = JSON.parse(rescue.data.keys['inferno.save']);
  assert.equal(checkpoint.level, 'wood');
  assert(checkpoint.kept?.p?.length === 3 && rescue.data.keys['inferno.book']);
  assert.equal(await progress(), null);
  assert(await page.locator('.save-warning').isVisible(), 'Backup should not stop retries');
  await page.evaluate(() => window.makeRoom());
  await page.waitForSelector('.save-warning', { state: 'hidden', timeout: 45000 });
  assert.deepEqual(await progress(), checkpoint);
  say('Recovered a checkpoint by file with storage full, then saved it on retry');
  assert.deepEqual([...new Set(failures)], []);
  say('Player smoke passed', build);
} catch (e) {
  if (page && !page.isClosed()) {
    await shot('failure').catch(() => {});
    console.error((await page.locator('body').innerText({ timeout: 5000 }).catch(() => '')).slice(-650));
  }
  throw e;
} finally {
  await browser?.close();
  await server.close();
}
