/** Browser contracts independent of loading the renderer. Uses a fresh browser context. */
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const srv = await createServer({server:{port:5398,hmr:false,watch:null},logLevel:'error'});
await srv.listen();
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  await page.route('**/checks.html', r=>r.fulfill({contentType:'text/html',body:'<nav><button>A</button><br><button>B</button></nav>'}));
  await page.goto(srv.resolvedUrls.local[0]+'checks.html');
  await page.evaluate(async () => {
    const { Nav }=await import('/src/ui/nav.ts');
    const { CheckpointWriter, readSave }=await import('/src/save.ts');
    const writer=new CheckpointWriter();
    Object.assign(window,{writer,readSave,clicks:[],pad:null});
    const nav=new Nav(), menu=document.querySelector('nav');
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]});
    menu.onclick=e=>window.clicks.push(e.target.textContent);
    nav.enter(menu,{guard:0});
  });
  const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  await page.evaluate(()=>{window.pad={connected:true,index:0,timestamp:1,axes:[0,1],buttons:Array.from({length:16},()=>({pressed:false,value:0}))}});
  await frames();
  assert.equal(await page.evaluate(()=>document.activeElement.textContent),'B');
  await page.evaluate(()=>{window.pad=null}); await frames(); await page.keyboard.press('Enter');
  assert.deepEqual(await page.evaluate(()=>window.clicks),['B']);
  await page.evaluate(()=>{window.pad={connected:true,index:0,timestamp:2,axes:[0,0],buttons:[{pressed:true,value:1}]}});
  await frames();
  const confirm=async pressed=>{
    await page.evaluate(p=>{window.pad.buttons[0]={pressed:p,value:Number(p)}},pressed);
    await frames();
  };
  await confirm(false);
  assert.deepEqual(await page.evaluate(()=>window.clicks),['B']);
  await confirm(true); await confirm(false);
  assert.deepEqual(await page.evaluate(()=>window.clicks),['B','B']);
  await page.context().setOffline(true);
  assert.equal(await page.evaluate(()=>{
    window.writer.submit({level:'wood',kept:{hp:8}},0);
    const write=Storage.prototype.setItem;
    try {
      Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError')};
      window.writer.submit({level:'gate',kept:{hp:4}},1);
      return window.writer.pending && window.readSave().level==='wood';
    } finally { Storage.prototype.setItem=write; }
  }),true);
  await page.evaluate(()=>window.writer.retry(1001));
  await page.context().setOffline(false);
  await page.reload();
  assert.deepEqual(await page.evaluate(async()=> (await import('/src/save.ts')).readSave()),{level:'gate',kept:{hp:4}});
  assert.deepEqual(errors,[]);
  console.log('Passed simulated pad disconnect → Enter, offline quota failure, retry and reload');
} finally { await browser?.close(); await srv.close(); }
