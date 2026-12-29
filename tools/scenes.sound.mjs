/** node tools/scenes.sound.mjs OUT_DIR scene [scene ...]   e.g. gate.inscription limbo.poets
 *  Renders the sound of whole cutscenes, shot by shot, as the game would play them: voices, music and place. Writes a .wav for each and says how loud it is under each line. */
import { createServer } from 'vite'; import { createRequire } from 'node:module'; import { mkdirSync, writeFileSync } from 'node:fs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const [out, ...ids] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const srv = await createServer({ server: { port: 5378, hmr: false, watch: null }, logLevel: 'error', plugins: [{ name: 'blank', configureServer(s) { s.middlewares.use('/blank', (_, r) => { r.setHeader('content-type', 'text/html'); r.end('<!doctype html>'); }); } }] }); await srv.listen();
const b = await pw.chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', String(e))); p.on('console', m => { if (m.type() !== 'debug' && !/vite/.test(m.text())) console.log(m.text()); }); await p.goto(srv.resolvedUrls.local[0] + 'blank');
for (const id of ids) {
  const r = await p.evaluate(async id => {
    const { Audio } = await import('/src/audio/audio.ts'), { wav } = await import('/src/audio/score/check.dev.ts'), { LEVELS } = await import('/src/levels/index.ts'), { SCENES } = await import('/src/story/index.ts'), { spoken, before } = await import('/src/story/spoken.ts'), { Sim } = await import('/src/sim/sim.ts');
    const scene = SCENES[id], level = Object.values(LEVELS).find(l => l.triggers.some(t => t.actions.some(a => a.do === 'cutscene' && a.id === id))) ?? LEVELS[id.split('.')[0]], SR = 48000, FPS = 30, lead = 1, sec = lead + scene.shots.reduce((a, s) => a + s.dur, 0) + 2;
    const c = new OfflineAudioContext(2, Math.ceil(sec * SR), SR), a = new Audio(), s = new Sim(level, 1); a.level(level.id); a.start(c); s.cutscene = id; a.update(s, 1 / 60); await a.k.music.ready; await a.bank?.record?.(c); await new Promise(r => setTimeout(r, 3000));
    let at = lead; const starts = scene.shots.map(x => { const t = at; at += x.dur; return t; }); let shot = -1;
    for (let i = 1; i < (sec - 0.1) * FPS; i++) void c.suspend(i / FPS).then(() => { const t = i / FPS, k = starts.findLastIndex(q => q <= t + 1e-6); if (k !== shot && t < at) { shot = k; const l = scene.shots[k]?.line; if (l) a.line(l.who, l.text); } if (t >= at) s.cutscene = null; a.update(s, 1 / FPS); }).catch(e => console.log(String(e?.stack ?? e))).then(() => c.resume());
    const o = await c.startRendering(), x = o.getChannelData(0), db = (f, g) => { let q = 0; const i = Math.floor(f * SR), j = Math.min(x.length, Math.floor(g * SR)); for (let n = i; n < j; n++) q += x[n] * x[n]; return +(10 * Math.log10(q / (j - i) + 1e-12)).toFixed(1); };
    return { wav: wav(o), rows: scene.shots.map((h, k) => { const n = h.line ? spoken(h.line) : 0, t = starts[k] + (h.line ? before(h.line) : 0); return { shot: k, from: +starts[k].toFixed(2), dur: h.dur, who: h.line?.who ?? '', said: n, before: n ? db(starts[k], t) : db(starts[k], starts[k] + h.dur), voice: n ? db(t, t + n) : '', after: n ? db(t + n, starts[k] + h.dur) : '' }; }) };
  }, id); const d = Buffer.from(r.wav, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); [[16, 4], [1, 2], [2, 2], [48000, 4], [192000, 4], [4, 2], [16, 2]].reduce((o, [v, n]) => h.writeUIntLE(v, o, n) , 16); h.write('data', 36); h.writeUInt32LE(d.length, 40); writeFileSync(`${out}/${id}.wav`, Buffer.concat([h, d])); console.log(id); console.table(r.rows);
}
await b.close(); await srv.close();
