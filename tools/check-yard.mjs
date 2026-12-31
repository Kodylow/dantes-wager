/** Verify the player-facing sound controls, transcript and training transitions.
 * INFERNO_BROWSER=chrome node tools/check-yard.mjs dist */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { preview } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require('playwright-core'); } })();
const server = await preview({ configFile: false, build: { outDir: resolve(process.argv[2] ?? 'dist') },
  preview: { host: '127.0.0.1', port: 0, open: false, cors: false } });
let browser;
try {
  browser = await chromium.launch({ channel: process.env.INFERNO_BROWSER, args: ['--enable-gpu'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e); });
  await mkdir('shots/yard', { recursive: true });
  const shot = async name => {
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'shots/yard/' + name + '.png' });
  };
  await page.addInitScript(() => {
    localStorage.setItem('inferno.save', JSON.stringify({ level: 'limbo', kept: null }));
  });
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/?open');
  await page.waitForSelector('.home.ready', { timeout: 180000 });
  await page.keyboard.press('Enter');
  const item = label => page.locator('.menu [data-key="' + label + '"]');
  const click = label => item(label).click();
  const story = () => page.evaluate(() => localStorage.getItem('inferno.save'));

  await page.evaluate(() => { window.__g.warms = false; });
  await click('Settings');
  for (const name of ['Dialogue focus', 'Night listening']) await page.locator('.row', { hasText: name }).click();
  for (const name of ['Music', 'Effects', 'Voices', 'Ambience']) {
    const slider = page.locator('.row').filter({ has: page.getByText(name, { exact: true }) }).locator('input');
    await slider.focus();
    await page.keyboard.press('ArrowLeft');
  }
  const mix = await page.evaluate(() => JSON.parse(localStorage.getItem('inferno.ui')).mix);
  assert.deepEqual(mix, { night: true, focus: true, music: .95, effects: .95, amb: .95, voice: .95 });
  await shot('sound');
  await page.waitForFunction(() => window.__g.audio.k.mix.limiter.threshold.value < -22);
  await click('Back');
  await click('The training yard');
  // Compare a materialized checkpoint, as the yard shelves the live story on entry.
  await page.evaluate(() => window.__g.save());
  const before = await story();
  assert.equal(JSON.parse(before).kept.level, 'limbo');
  await item('riposte').hover();
  assert.equal(await page.locator('.drill-list button').count(), 16);
  await shot('drills');
  console.log('Personal mix, night compressor and drill index verified');
  for (const id of ['riposte', 'evade', 'arrow', 'drive', 'turn', 'course']) {
    await click(id);
    await page.waitForFunction(id => {
      const g = window.__g;
      return g.id === 'yard' && g.yardDrill === (id === 'course' ? '' : id) && !g.opening && !g.paused && g.sim.tick > 2;
    }, id);
    assert.equal(await page.evaluate(() => window.__g.saves), false);
    if (id === 'riposte') {
      await page.evaluate(() => {
        const g = window.__g;
        for (let i = 0; i < 12; i++) g.hud.subtitle({ who: 'Speaker ' + i, text: 'Example caption ' + i, ours: true });
        g.hud.subtitle(null);
        window.dispatchEvent(new Event('blur'));
      });
      await click('Field notes');
      await click('Recent dialogue');
      assert.match(await page.locator('.transcript li').first().innerText(), /Example caption 11/);
      await click('Older');
      assert.ok(await page.locator('.transcript').evaluate(e => e.scrollTop > 0));
      await click('Newer');
      await click('Back');
      await click('Back');
      console.log('Focus loss stopped play and retained the recent dialogue');
    } else await page.keyboard.press('Escape');
    await page.waitForSelector('.menu.pause');
    if (id === 'arrow') await shot('pause');
    assert.equal(await story(), before);
    console.log('Entered and paused', id);
    await click(id === 'course' ? 'Return to the story' : 'Choose a drill');
  }
  await page.waitForSelector('.home.open');
  assert.equal(await story(), before);
  assert.equal(await page.evaluate(() => window.__g.id), 'limbo');
  assert.deepEqual(errors, []);
  console.log('Returned to Limbo with the original checkpoint');
} finally {
  await browser?.close();
  await server.close();
}
